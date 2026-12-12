import { Injectable } from "@nestjs/common";
import { and, asc, desc, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { DatabaseService } from "../../../infrastructure/database/database.service.js";
import {
  transactionDatabase,
  type TransactionContext,
} from "../../../infrastructure/database/transaction.js";
import {
  InventoryStore,
  type InventoryScope,
  type ItemRecord,
  type MovementRecord,
  type PackageRecord,
} from "../application/inventory-store.js";
import { InventoryError } from "../domain/inventory-error.js";
import { stockUnit } from "../domain/input.js";
import {
  stockBalances,
  stockItems,
  stockMovements,
  stockPackages,
  stockRetries,
} from "./schema.js";

// Map only the fields needed by the application from a joined item and balance.
function itemRecord(row: {
  id: string;
  name: string;
  unit: string;
  amount: bigint;
  revision: bigint;
}): ItemRecord {
  return { ...row, unit: stockUnit(row.unit) };
}

// Convert a stored movement to the application representation.
function movementRecord(
  row: typeof stockMovements.$inferSelect,
): MovementRecord {
  if (
    row.type !== "opening" &&
    row.type !== "receipt" &&
    row.type !== "waste" &&
    row.type !== "count" &&
    row.type !== "consumption"
  )
    throw new Error("Invalid inventory movement");
  return {
    id: row.id,
    itemId: row.itemId,
    type: row.type,
    delta: row.delta,
    balanceAfter: row.balanceAfter,
    revision: row.sequence,
    createdAt: row.createdAt,
    actorId: row.actorId,
    reason: row.reason,
    countedQuantity: row.countedQuantity,
    package: row.packageSnapshot,
    ...(row.orderId ? { orderId: row.orderId } : {}),
    ...(row.consumptionEvent === 'dispatch' || row.consumptionEvent === 'preparation-start' ? { consumptionEvent: row.consumptionEvent } : {}),
  };
}

@Injectable()
export class PostgresInventoryStore extends InventoryStore {
  // Use the shared pool for scoped reads and supplied transactions for writes.
  constructor(private readonly database: DatabaseService) {
    super();
  }

  // Read or lock the branch balance alongside its business-owned item.
  async item(
    scope: InventoryScope,
    id: string,
    tx?: TransactionContext,
    lock = false,
  ): Promise<ItemRecord | undefined> {
    const db = tx ? transactionDatabase(tx) : this.database.db;
    const query = db
      .select({
        id: stockItems.id,
        name: stockItems.name,
        unit: stockItems.unit,
        amount: stockBalances.amount,
        revision: stockBalances.revision,
      })
      .from(stockItems)
      .innerJoin(
        stockBalances,
        and(
          eq(stockBalances.businessId, stockItems.businessId),
          eq(stockBalances.itemId, stockItems.id),
        ),
      )
      .where(
        and(
          eq(stockItems.businessId, scope.businessId),
          eq(stockBalances.branchId, scope.branchId),
          eq(stockItems.id, id),
        ),
      );
    const rows = lock
      ? await query.for("update", { of: stockBalances })
      : await query;
    return rows[0] ? itemRecord(rows[0]) : undefined;
  }

  // Page branch items using their immutable IDs as deterministic positions.
  async items(
    scope: InventoryScope,
    after: string | undefined,
    limit: number,
  ): Promise<ItemRecord[]> {
    const rows = await this.database.db
      .select({
        id: stockItems.id,
        name: stockItems.name,
        unit: stockItems.unit,
        amount: stockBalances.amount,
        revision: stockBalances.revision,
      })
      .from(stockItems)
      .innerJoin(
        stockBalances,
        and(
          eq(stockBalances.businessId, stockItems.businessId),
          eq(stockBalances.itemId, stockItems.id),
        ),
      )
      .where(
        and(
          eq(stockItems.businessId, scope.businessId),
          eq(stockBalances.branchId, scope.branchId),
          after ? gt(stockItems.id, after) : undefined,
        ),
      )
      .orderBy(asc(stockItems.id))
      .limit(limit);
    return rows.map(itemRecord);
  }

  // Return an item's packages in stable label and ID order.
  async packages(
    scope: InventoryScope,
    itemId: string,
    tx?: TransactionContext,
  ): Promise<PackageRecord[]> {
    const db = tx ? transactionDatabase(tx) : this.database.db;
    return db
      .select({
        id: stockPackages.id,
        label: stockPackages.label,
        factor: stockPackages.factor,
      })
      .from(stockPackages)
      .where(
        and(
          eq(stockPackages.businessId, scope.businessId),
          eq(stockPackages.itemId, itemId),
        ),
      )
      .orderBy(asc(stockPackages.label), asc(stockPackages.id));
  }

  // Fetch packages for the current bounded page without one query per item.
  async packagesForItems(scope: InventoryScope, itemIds: string[]): Promise<(PackageRecord & { itemId: string })[]> {
    if (!itemIds.length) return [];
    return this.database.db.select({ itemId: stockPackages.itemId, id: stockPackages.id, label: stockPackages.label, factor: stockPackages.factor })
      .from(stockPackages).where(and(eq(stockPackages.businessId, scope.businessId), inArray(stockPackages.itemId, itemIds)))
      .orderBy(asc(stockPackages.label), asc(stockPackages.id));
  }

  // Resolve one package only within its owning business and item.
  async package(
    scope: InventoryScope,
    itemId: string,
    id: string,
    tx?: TransactionContext,
  ): Promise<PackageRecord | undefined> {
    const db = tx ? transactionDatabase(tx) : this.database.db;
    const [row] = await db
      .select({
        id: stockPackages.id,
        label: stockPackages.label,
        factor: stockPackages.factor,
      })
      .from(stockPackages)
      .where(
        and(
          eq(stockPackages.businessId, scope.businessId),
          eq(stockPackages.itemId, itemId),
          eq(stockPackages.id, id),
        ),
      );
    return row;
  }

  // Fetch one immutable movement in the trusted branch and item.
  async movement(
    scope: InventoryScope,
    itemId: string,
    id: string,
  ): Promise<MovementRecord | undefined> {
    const [row] = await this.database.db
      .select()
      .from(stockMovements)
      .where(
        and(
          eq(stockMovements.businessId, scope.businessId),
          eq(stockMovements.branchId, scope.branchId),
          eq(stockMovements.itemId, itemId),
          eq(stockMovements.id, id),
        ),
      );
    return row ? movementRecord(row) : undefined;
  }

  // Return a bounded history page with newer sequence numbers first.
  async movements(
    scope: InventoryScope,
    itemId: string,
    before: bigint | undefined,
    limit: number,
  ): Promise<MovementRecord[]> {
    const rows = await this.database.db
      .select()
      .from(stockMovements)
      .where(
        and(
          eq(stockMovements.businessId, scope.businessId),
          eq(stockMovements.branchId, scope.branchId),
          eq(stockMovements.itemId, itemId),
          before === undefined
            ? undefined
            : lt(stockMovements.sequence, before),
        ),
      )
      .orderBy(desc(stockMovements.sequence))
      .limit(limit);
    return rows.map(movementRecord);
  }

  // Read the result stored for a logical mutation inside the current transaction.
  async retry(
    scope: InventoryScope,
    operation: string,
    target: string,
    key: string,
    tx: TransactionContext,
  ) {
    const [row] = await transactionDatabase(tx)
      .select({ request: stockRetries.request, result: stockRetries.result })
      .from(stockRetries)
      .where(
        and(
          eq(stockRetries.businessId, scope.businessId),
          eq(stockRetries.operation, operation),
          eq(stockRetries.target, target),
          eq(stockRetries.key, key),
        ),
      );
    return row;
  }

  // Persist the normalized request and public result before the transaction commits.
  async saveRetry(
    scope: InventoryScope,
    operation: string,
    target: string,
    key: string,
    request: unknown,
    result: unknown,
    tx: TransactionContext,
  ): Promise<void> {
    await transactionDatabase(tx)
      .insert(stockRetries)
      .values({
        businessId: scope.businessId,
        operation,
        target,
        key,
        request,
        result,
      });
  }

  // Check a name using the same database comparison as the unique index.
  async itemNameExists(
    scope: InventoryScope,
    name: string,
    tx: TransactionContext,
  ): Promise<boolean> {
    const [row] = await transactionDatabase(tx)
      .select({ id: stockItems.id })
      .from(stockItems)
      .where(
        and(
          eq(stockItems.businessId, scope.businessId),
          sql`lower(${stockItems.name}) = lower(${name})`,
        ),
      );
    return Boolean(row);
  }

  // Insert the item and its opening ledger entry inside the caller's transaction.
  async createItem(
    scope: InventoryScope,
    item: ItemRecord,
    opening: MovementRecord,
    tx: TransactionContext,
  ): Promise<void> {
    const db = transactionDatabase(tx);
    const inserted = await db
      .insert(stockItems)
      .values({
        id: item.id,
        businessId: scope.businessId,
        name: item.name,
        unit: item.unit,
      })
      .onConflictDoNothing()
      .returning({ id: stockItems.id });
    if (!inserted.length) throw new InventoryError("DUPLICATE_STOCK_ITEM");
    await db
      .insert(stockBalances)
      .values({
        businessId: scope.businessId,
        branchId: scope.branchId,
        itemId: item.id,
        amount: item.amount,
        revision: item.revision,
      });
    await db
      .insert(stockMovements)
      .values({
        id: opening.id,
        businessId: scope.businessId,
        branchId: scope.branchId,
        itemId: item.id,
        sequence: opening.revision,
        type: opening.type,
        delta: opening.delta,
        balanceAfter: opening.balanceAfter,
        actorId: opening.actorId,
        createdAt: opening.createdAt,
      });
  }

  // Insert an immutable definition while preserving case-insensitive uniqueness.
  async createPackage(
    scope: InventoryScope,
    itemId: string,
    itemPackage: PackageRecord,
    tx: TransactionContext,
  ): Promise<void> {
    const rows = await transactionDatabase(tx)
      .insert(stockPackages)
      .values({ businessId: scope.businessId, itemId, ...itemPackage })
      .onConflictDoNothing()
      .returning({ id: stockPackages.id });
    if (!rows.length) throw new InventoryError("DUPLICATE_STOCK_PACKAGE");
  }

  // Append the history record and update the locked balance in one transaction.
  async appendMovement(
    scope: InventoryScope,
    movement: MovementRecord,
    tx: TransactionContext,
  ): Promise<void> {
    const db = transactionDatabase(tx);
    const updated = await db
      .update(stockBalances)
      .set({ amount: movement.balanceAfter, revision: movement.revision })
      .where(
        and(
          eq(stockBalances.businessId, scope.businessId),
          eq(stockBalances.branchId, scope.branchId),
          eq(stockBalances.itemId, movement.itemId),
          eq(stockBalances.revision, movement.revision - 1n),
        ),
      )
      .returning({ itemId: stockBalances.itemId });
    if (!updated.length)
      throw new Error("Inventory balance changed without lock");
    await db
      .insert(stockMovements)
      .values({
        id: movement.id,
        businessId: scope.businessId,
        branchId: scope.branchId,
        itemId: movement.itemId,
        sequence: movement.revision,
        type: movement.type,
        delta: movement.delta,
        balanceAfter: movement.balanceAfter,
        actorId: movement.actorId,
        createdAt: movement.createdAt,
        reason: movement.reason,
        countedQuantity: movement.countedQuantity,
        packageSnapshot: movement.package,
        orderId: movement.orderId,
        consumptionEvent: movement.consumptionEvent,
      });
  }
}
