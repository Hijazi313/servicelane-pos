import { Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { transactionDatabase, type TransactionContext } from '../../../infrastructure/database/transaction.js';
import { ConsumptionStore, type ConsumptionRecord, type StockWarning } from '../application/consumption-store.js';
import type { InventoryScope } from '../application/inventory-store.js';
import { inventoryConsumptions } from './schema.js';
@Injectable()
export class PostgresConsumptionStore extends ConsumptionStore {
  async get(scope: InventoryScope, orderId: string, transaction: TransactionContext): Promise<ConsumptionRecord | undefined> {
    const [row] = await transactionDatabase(transaction).select().from(inventoryConsumptions).where(and(eq(inventoryConsumptions.businessId, scope.businessId), eq(inventoryConsumptions.branchId, scope.branchId), eq(inventoryConsumptions.orderId, orderId)));
    if (!row) return undefined;
    if (row.event !== 'dispatch' && row.event !== 'preparation-start') throw new Error('Invalid stored consumption event');
    if (!row.snapshot || !Array.isArray(row.snapshot.items) || !Array.isArray(row.snapshot.recipes)) throw new Error('Invalid stored consumption snapshot');
    let warning: StockWarning | null = null;
    if (row.warning !== null) {
      if (!Array.isArray(row.warning.items) || row.warning.items.length > row.snapshot.items.length) throw new Error('Invalid stored consumption warning');
      warning = { items: row.warning.items.map(item => {
        if (!item || typeof item.stockItemId !== 'string' || !/^[0-9a-f-]{36}$/.test(item.stockItemId) || typeof item.name !== 'string' || item.name.length > 120 || typeof item.balanceAfter !== 'string' || !/^-\d{1,12}(?:\.\d{1,3})?$/.test(item.balanceAfter)) throw new Error('Invalid stored consumption warning');
        return { stockItemId: item.stockItemId, name: item.name, balanceAfter: item.balanceAfter };
      }) };
    }
    return { event: row.event, snapshot: row.snapshot.items, recipes: row.snapshot.recipes, warning };
  }
  async save(scope: InventoryScope, orderId: string, value: ConsumptionRecord, transaction: TransactionContext): Promise<void> {
    await transactionDatabase(transaction).insert(inventoryConsumptions).values({ ...scope, orderId, event: value.event, snapshot: { items: value.snapshot, recipes: value.recipes }, warning: value.warning });
  }
  async setWarning(scope: InventoryScope, orderId: string, warning: StockWarning, transaction: TransactionContext): Promise<void> {
    const rows = await transactionDatabase(transaction).update(inventoryConsumptions).set({ warning }).where(and(eq(inventoryConsumptions.businessId, scope.businessId), eq(inventoryConsumptions.branchId, scope.branchId), eq(inventoryConsumptions.orderId, orderId), isNull(inventoryConsumptions.warning))).returning({ orderId: inventoryConsumptions.orderId });
    if (rows.length !== 1) throw new Error('Consumption already applied');
  }
}
