import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AccessService, type Proof, type AuthorizedScope } from '../../authentication/public.js';
import { InventoryInputError, identifier, label, object, page, quantity, stockUnit } from '../domain/input.js';
import { calculateMovement, formatQuantity, packageQuantity, parseQuantity } from '../domain/quantity.js';
import { InventoryError } from '../domain/inventory-error.js';
import { InventoryCursor, InventoryCursorError } from './inventory-cursor.js';
import { InventoryStore, type InventoryScope, type ItemRecord, type ItemView, type MovementRecord, type MovementView, type PackageRecord, type PackageView } from './inventory-store.js';

// Return only the public package fields and exact base-unit quantity.
function packageView(value: PackageRecord): PackageView {
  return { id: value.id, label: value.label, baseQuantity: formatQuantity(value.factor) };
}

// Return a stable movement representation without exposing persistence records.
function movementView(value: MovementRecord): MovementView {
  return { id: value.id, itemId: value.itemId, type: value.type, delta: formatQuantity(value.delta), balanceAfter: formatQuantity(value.balanceAfter),
    revision: value.revision.toString(), negativeBalance: value.balanceAfter < 0n, createdAt: value.createdAt, actorId: value.actorId,
    reason: value.reason, countedQuantity: value.countedQuantity === null ? null : formatQuantity(value.countedQuantity),
    package: value.package === null ? null : { id: value.package.id, label: value.package.label, baseQuantity: value.package.baseQuantity, count: value.package.count },
    ...(value.orderId ? { orderId: value.orderId } : {}), ...(value.consumptionEvent ? { consumptionEvent: value.consumptionEvent } : {}) };
}

// Inspect a stored JSON object without trusting its shape.
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Compare normalized flat request fields independently of PostgreSQL JSON key order.
function sameRequest(stored: unknown, expected: Record<string, string>): boolean {
  if (!isRecord(stored)) return false;
  const keys = Object.keys(expected);
  return Object.keys(stored).length === keys.length && keys.every(key => stored[key] === expected[key]);
}

// Reject stored fields that are not part of the public response.
function hasKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

// Accept only the package representation saved by this feature.
function isPackageView(value: unknown): value is PackageView {
  return isRecord(value) && hasKeys(value, ['id', 'label', 'baseQuantity']) && typeof value.id === 'string' && typeof value.label === 'string' && typeof value.baseQuantity === 'string';
}

// Validate a stored item result before replaying it to a client.
function isItemView(value: unknown): value is ItemView {
  return isRecord(value) && hasKeys(value, ['id', 'name', 'unit', 'balance', 'revision', 'negativeBalance', 'packages']) && typeof value.id === 'string' && typeof value.name === 'string' &&
    (value.unit === 'g' || value.unit === 'kg' || value.unit === 'ml' || value.unit === 'l' || value.unit === 'each') &&
    typeof value.balance === 'string' && typeof value.revision === 'string' && typeof value.negativeBalance === 'boolean' &&
    Array.isArray(value.packages) && value.packages.every(isPackageView);
}

// Validate an immutable movement result before replaying it to a client.
function isMovementView(value: unknown): value is MovementView {
  if (!isRecord(value)) return false;
  return hasKeys(value, ['id', 'itemId', 'type', 'delta', 'balanceAfter', 'revision', 'negativeBalance', 'createdAt', 'actorId', 'reason', 'countedQuantity', 'package']) &&
    typeof value.id === 'string' && typeof value.itemId === 'string' &&
    (value.type === 'opening' || value.type === 'receipt' || value.type === 'waste' || value.type === 'count') &&
    typeof value.delta === 'string' && typeof value.balanceAfter === 'string' && typeof value.revision === 'string' &&
    typeof value.negativeBalance === 'boolean' && typeof value.createdAt === 'string' && typeof value.actorId === 'string' &&
    (value.reason === null || typeof value.reason === 'string') && (value.countedQuantity === null || typeof value.countedQuantity === 'string') &&
    (value.package === null || (isRecord(value.package) && hasKeys(value.package, ['id', 'label', 'baseQuantity', 'count']) &&
      typeof value.package.id === 'string' && typeof value.package.label === 'string' && typeof value.package.baseQuantity === 'string' && typeof value.package.count === 'string'));
}

@Injectable()
export class InventoryService {
  // Coordinate scoped transactions, inventory persistence and signed pages.
  constructor(private readonly access: AccessService, private readonly store: InventoryStore, private readonly cursor: InventoryCursor) {}

  // Build the public item view from its branch balance and package definitions.
  private async itemView(scope: InventoryScope, item: ItemRecord, tx?: AuthorizedScope['transaction'], supplied?: PackageRecord[]): Promise<ItemView> {
    const packages = supplied ?? await this.store.packages(scope, item.id, tx);
    return { id: item.id, name: item.name, unit: item.unit, balance: formatQuantity(item.amount), revision: item.revision.toString(),
      negativeBalance: item.amount < 0n, packages: packages.map(packageView) };
  }

  // Hide both absent items and items outside the trusted business and branch.
  private async requireItem(scope: InventoryScope, id: string, tx?: AuthorizedScope['transaction'], lock = false): Promise<ItemRecord> {
    const item = await this.store.item(scope, id, tx, lock);
    if (!item) throw new InventoryError('INVENTORY_ITEM_NOT_FOUND');
    return item;
  }

  // Return a successful prior result or reject reuse with a different request.
  private async replay<T>(scope: AuthorizedScope, operation: string, target: string, key: string, request: Record<string, string>, valid: (value: unknown) => value is T): Promise<T | undefined> {
    const previous = await this.store.retry(scope.installation, operation, target, key, scope.transaction);
    if (!previous) return undefined;
    if (!sameRequest(previous.request, request)) throw new InventoryError('IDEMPOTENCY_CONFLICT');
    if (!valid(previous.result)) throw new Error('Invalid stored inventory retry');
    return previous.result;
  }

  // Save an item, opening movement and retry result under one authorization transaction.
  async createItem(proof: Proof, keyValue: unknown, value: unknown): Promise<ItemView> {
    const key = identifier(keyValue), input = object(value, ['name', 'unit', 'openingQuantity']);
    const name = label(input.name, 120), unit = stockUnit(input.unit), openingQuantity = quantity(input.openingQuantity, unit, true);
    return this.access.runIdentified(proof, async scope => {
      const request = { branchId: scope.installation.branchId, name, unit, openingQuantity };
      const existing = await this.replay<ItemView>(scope, 'create-item', '', key, request, isItemView);
      if (existing) return existing;
      if (await this.store.itemNameExists(scope.installation, name, scope.transaction)) throw new InventoryError('DUPLICATE_STOCK_ITEM');
      const amount = parseQuantity(openingQuantity, unit, true), item: ItemRecord = { id: randomUUID(), name, unit, amount, revision: 1n };
      const opening: MovementRecord = { id: randomUUID(), itemId: item.id, type: 'opening', delta: amount, balanceAfter: amount, revision: 1n,
        createdAt: new Date().toISOString(), actorId: scope.actorId, reason: null, countedQuantity: null, package: null };
      await this.store.createItem(scope.installation, item, opening, scope.transaction);
      const result = await this.itemView(scope.installation, item, scope.transaction);
      await this.store.saveRetry(scope.installation, 'create-item', '', key, request, result, scope.transaction);
      return result;
    });
  }

  // Read one item using the already verified installation context.
  async getItem(scope: InventoryScope, idValue: unknown): Promise<ItemView> {
    const item = await this.requireItem(scope, identifier(idValue));
    return this.itemView(scope, item);
  }

  // Read an authorized item page using a scope-bound continuation.
  async listItems(scope: InventoryScope, value: unknown): Promise<{ items: ItemView[]; nextCursor: string | null }> {
    const request = page(value), after = request.cursor ? this.cursor.read(request.cursor, scope, 'items', request.limit) : undefined;
    if (after !== undefined) { try { identifier(after); } catch { throw new InventoryCursorError(); } }
    const rows = await this.store.items(scope, after, request.limit + 1), visible = rows.slice(0, request.limit), last = visible.at(-1);
    const packages = await this.store.packagesForItems(scope, visible.map(item => item.id));
    return { items: await Promise.all(visible.map(item => this.itemView(scope, item, undefined, packages.filter(entry => entry.itemId === item.id)))),
      nextCursor: rows.length > request.limit && last ? this.cursor.issue(last.id, scope, 'items', request.limit) : null };
  }

  // Add a reusable package without changing the branch balance.
  async createPackage(proof: Proof, itemValue: unknown, keyValue: unknown, value: unknown): Promise<PackageView> {
    const itemId = identifier(itemValue), key = identifier(keyValue), input = object(value, ['label', 'baseQuantity']), name = label(input.label, 80);
    return this.access.runIdentified(proof, async scope => {
      const item = await this.requireItem(scope.installation, itemId, scope.transaction, true);
      const baseQuantity = quantity(input.baseQuantity, item.unit, false), request = { branchId: scope.installation.branchId, label: name, baseQuantity };
      const existing = await this.replay<PackageView>(scope, 'create-package', itemId, key, request, isPackageView);
      if (existing) return existing;
      const packages = await this.store.packages(scope.installation, itemId, scope.transaction);
      if (packages.some(entry => entry.label.toLowerCase() === name.toLowerCase())) throw new InventoryError('DUPLICATE_STOCK_PACKAGE');
      if (packages.length >= 50) throw new InventoryError('PACKAGE_LIMIT_REACHED');
      const record = { id: randomUUID(), label: name, factor: parseQuantity(baseQuantity, item.unit, false) };
      await this.store.createPackage(scope.installation, itemId, record, scope.transaction);
      const result = packageView(record);
      await this.store.saveRetry(scope.installation, 'create-package', itemId, key, request, result, scope.transaction);
      return result;
    });
  }

  // Read an item-owned package without disclosing foreign items or packages.
  async getPackage(scope: InventoryScope, itemValue: unknown, packageValue: unknown): Promise<PackageView> {
    const itemId = identifier(itemValue), packageId = identifier(packageValue);
    await this.requireItem(scope, itemId);
    const result = await this.store.package(scope, itemId, packageId);
    if (!result) throw new InventoryError('INVENTORY_PACKAGE_NOT_FOUND');
    return packageView(result);
  }

  // Apply a receipt, waste or count and retain its retry result atomically.
  async createMovement(proof: Proof, itemValue: unknown, keyValue: unknown, value: unknown): Promise<MovementView> {
    const itemId = identifier(itemValue), key = identifier(keyValue), input = object(value, ['type', 'quantity', 'packageId', 'packageCount', 'reason', 'expectedRevision']);
    if (input.type !== 'receipt' && input.type !== 'waste' && input.type !== 'count') throw new InventoryInputError();
    const type = input.type;
    return this.access.runIdentified(proof, async scope => {
      const item = await this.requireItem(scope.installation, itemId, scope.transaction, true);
      let amount: bigint, reason: string | null = null, snapshot: MovementView['package'] = null, expectedRevision = '';
      let normalized: Record<string, string>;
      if (type === 'receipt' && input.packageId !== undefined) {
        if (input.quantity !== undefined || input.reason !== undefined || input.expectedRevision !== undefined) throw new InventoryInputError();
        const packageId = identifier(input.packageId), count = input.packageCount;
        if (typeof count !== 'string' || !/^\d{1,12}$/.test(count) || BigInt(count) === 0n) throw new InventoryInputError();
        const itemPackage = await this.store.package(scope.installation, itemId, packageId, scope.transaction);
        if (!itemPackage) throw new InventoryError('INVENTORY_PACKAGE_NOT_FOUND');
        const canonicalCount = BigInt(count).toString();
        amount = packageQuantity(itemPackage.factor, canonicalCount);
        snapshot = { ...packageView(itemPackage), count: canonicalCount };
        normalized = { type, packageId, packageCount: canonicalCount };
      } else {
        if (input.packageId !== undefined || input.packageCount !== undefined) throw new InventoryInputError();
        if (type === 'receipt' && (input.reason !== undefined || input.expectedRevision !== undefined)) throw new InventoryInputError();
        if (type === 'waste' && input.expectedRevision !== undefined) throw new InventoryInputError();
        const canonical = quantity(input.quantity, item.unit, type === 'count');
        amount = parseQuantity(canonical, item.unit, type === 'count');
        normalized = { type, quantity: canonical };
        if (type !== 'receipt') { reason = label(input.reason, 500); normalized.reason = reason; }
        if (type === 'count') {
          if (typeof input.expectedRevision !== 'string' || !/^[1-9]\d{0,18}$/.test(input.expectedRevision)) throw new InventoryInputError();
          expectedRevision = input.expectedRevision; normalized.expectedRevision = expectedRevision;
        }
      }
      const request = { branchId: scope.installation.branchId, ...normalized };
      const existing = await this.replay<MovementView>(scope, 'create-movement', itemId, key, request, isMovementView);
      if (existing) return existing;
      const change = type === 'count' ? calculateMovement(item.amount, item.revision.toString(), { type, quantity: amount, expectedRevision }) :
        calculateMovement(item.amount, item.revision.toString(), { type, quantity: amount });
      const movement: MovementRecord = { id: randomUUID(), itemId, type, delta: change.delta, balanceAfter: change.balanceAfter, revision: item.revision + 1n,
        createdAt: new Date().toISOString(), actorId: scope.actorId, reason, countedQuantity: type === 'count' ? amount : null, package: snapshot };
      await this.store.appendMovement(scope.installation, movement, scope.transaction);
      const result = movementView(movement);
      await this.store.saveRetry(scope.installation, 'create-movement', itemId, key, request, result, scope.transaction);
      return result;
    });
  }

  // Read one immutable movement within the authorized branch and item.
  async getMovement(scope: InventoryScope, itemValue: unknown, movementValue: unknown): Promise<MovementView> {
    const itemId = identifier(itemValue), movementId = identifier(movementValue);
    await this.requireItem(scope, itemId);
    const movement = await this.store.movement(scope, itemId, movementId);
    if (!movement) throw new InventoryError('INVENTORY_MOVEMENT_NOT_FOUND');
    return movementView(movement);
  }

  // Read newest movements first with a scope-bound sequence cursor.
  async listMovements(scope: InventoryScope, itemValue: unknown, value: unknown): Promise<{ items: MovementView[]; nextCursor: string | null }> {
    const itemId = identifier(itemValue), request = page(value), collection = `movements:${itemId}`;
    await this.requireItem(scope, itemId);
    const before = request.cursor ? this.cursor.read(request.cursor, scope, collection, request.limit) : undefined;
    if (before !== undefined && (!/^[1-9]\d{0,18}$/.test(before) || BigInt(before) > 9223372036854775807n)) throw new InventoryCursorError();
    const rows = await this.store.movements(scope, itemId, before === undefined ? undefined : BigInt(before), request.limit + 1);
    const visible = rows.slice(0, request.limit), last = visible.at(-1);
    return { items: visible.map(movementView), nextCursor: rows.length > request.limit && last ? this.cursor.issue(last.revision.toString(), scope, collection, request.limit) : null };
  }
}
