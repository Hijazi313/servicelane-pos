import { Injectable } from '@nestjs/common';
import { ConsumptionSettingService, type InstallationContext } from '../../business/public.js';
import { randomUUID } from 'node:crypto';
import { AccessService, type Proof } from '../../authentication/public.js';
import { MenuOrderResolver } from '../../menu/public.js';
import { OrderStore, type OrderSnapshot } from './order-store.js';
import { OrderListCursor } from './order-list-cursor.js';
import { parseOrderCapture } from './parse-order-capture.js';
import { canonical, OrdersError, MAX_LINES, MAX_QUANTITY, RESPONSE_BYTES, object, integer, identifier, checkedAmount } from '../domain/capture.js';

export function snapshotFits(snapshot: OrderSnapshot): boolean {
  return Buffer.byteLength(JSON.stringify(snapshot), 'utf8') <= RESPONSE_BYTES;
}
@Injectable()
export class OrdersService {
  constructor(private readonly access: AccessService, private readonly menu: MenuOrderResolver, private readonly store: OrderStore, private readonly cursors: OrderListCursor, private readonly consumptionSetting: ConsumptionSettingService) {}
  async create(proof: Proof, value: unknown): Promise<OrderSnapshot> {
    const { key, request } = parseOrderCapture(value, selection => this.menu.normalize(selection));
    return this.access.runIdentified(proof, async scope => {
      const { businessId, branchId } = scope.installation;
      const existing = await this.store.replay(businessId, branchId, key, scope.transaction);
      if (existing) {
        if (canonical(existing.request) !== canonical(request)) throw new OrdersError('RETRY_CONTENT_CONFLICT');
        return existing.snapshot;
      }
      const policy = await this.store.policy(businessId, scope.transaction);
      if (request.lines.length > policy.maxLines || request.lines.some(line => line.quantity > policy.maxQuantity)) throw new OrdersError('ORDER_LIMIT_EXCEEDED');
      const units = await this.menu.resolve(scope, request.lines.map(line => line.selection));
      const first = units[0];
      if (!first || units.length !== request.lines.length) throw new OrdersError('MENU_RESULT_UNAVAILABLE');
      const changed = units.flatMap((unit, index) => unit.unitMinor !== request.lines[index]?.expectedUnitMinor || unit.currencyCode !== request.currencyCode || unit.scale !== request.scale
        ? [{ line: index, unitMinor: unit.unitMinor }] : []);
      if (changed.length) throw new OrdersError('PRICE_CONFIRMATION_REQUIRED', { currencyCode: first.currencyCode, scale: first.scale, lines: changed });
      let total = 0n;
      const lines = request.lines.map((line, index) => {
        const unit = units[index];
        if (!unit) throw new OrdersError('MENU_RESULT_UNAVAILABLE');
        const amount = BigInt(unit.unitMinor) * BigInt(line.quantity); total += amount;
        return { selection: line.selection, quantity: line.quantity, ...(line.instructions ? { instructions: line.instructions } : {}), unit, lineMinor: checkedAmount(amount) };
      });
      const snapshot: Omit<OrderSnapshot, 'orderNumber'> = { id: randomUUID(), createdAt: new Date().toISOString(), state: 'captured', fulfillment: 'takeaway', amountKind: 'merchandise',
        currencyCode: first.currencyCode, scale: first.scale, totalMinor: checkedAmount(total), policy,
        ...(request.customer ? { customer: request.customer } : {}), ...(request.instructions ? { instructions: request.instructions } : {}), lines };
      if (!snapshotFits({ ...snapshot, orderNumber: '9223372036854775807' })) throw new OrdersError('ORDER_RESPONSE_CAPACITY');
      const { event: consumptionEvent } = await this.consumptionSetting.get(scope);
      return this.store.save(businessId, branchId, key, { snapshot, request, consumptionEvent }, scope.transaction);
    });
  }
  private async context(proof: Proof) {
    const context = (await this.access.identify(proof)).installation;
    if (!('business' in context)) throw new OrdersError('INSTALLATION_UNAVAILABLE');
    return context;
  }
  async get(proof: Proof, value: unknown, verified?: InstallationContext): Promise<OrderSnapshot> {
    const orderId = identifier(value), context = verified ?? await this.context(proof);
    const snapshot = await this.store.get(context.businessId, context.branchId, orderId);
    if (!snapshot) throw new OrdersError('ORDER_NOT_FOUND');
    return snapshot;
  }
  async list(proof: Proof, query: { limit: string; cursor?: string }) {
    if (!/^(?:[1-9]|[1-9][0-9]|100)$/.test(query.limit) || (query.cursor !== undefined && typeof query.cursor !== 'string')) throw new OrdersError('INVALID_ORDER_INPUT');
    return this.listForContext(await this.context(proof), query);
  }
  async listForContext(context: InstallationContext, query: { limit: string; cursor?: string }) {
    if (!/^(?:[1-9]|[1-9][0-9]|100)$/.test(query.limit) || (query.cursor !== undefined && typeof query.cursor !== 'string')) throw new OrdersError('INVALID_ORDER_INPUT');
    const limit = Number(query.limit);
    const { businessId, branchId } = context;
    const after = query.cursor === undefined ? undefined : this.cursors.read(query.cursor, businessId, branchId, limit);
    const rows = await this.store.list(businessId, branchId, limit + 1, after);
    const items = rows.slice(0, limit), last = items.at(-1);
    return { items, nextCursor: rows.length > limit && last ? this.cursors.issue(last, businessId, branchId, limit) : null };
  }
  async policy(proof: Proof, verified?: InstallationContext) { return this.store.policy((verified ?? await this.context(proof)).businessId); }
  async updatePolicy(proof: Proof, value: unknown) {
    const input = object(value, ['maxLines', 'maxQuantity', 'expectedRevision']);
    const expected = integer(input.expectedRevision, 0, 2147483646);
    const policy = { maxLines: integer(input.maxLines, 1, MAX_LINES), maxQuantity: integer(input.maxQuantity, 1, MAX_QUANTITY), revision: expected + 1 };
    return this.access.runIdentified(proof, async scope => {
      await this.store.updatePolicy(scope.installation.businessId, policy, expected, scope.transaction);
      return policy;
    });
  }
}
