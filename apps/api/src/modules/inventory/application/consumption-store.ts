import type { TransactionContext } from '../../../infrastructure/database/transaction.js';
import type { ConsumptionEvent } from '../../business/public.js';
import type { InventoryScope } from './inventory-store.js';
export interface ConsumptionSnapshot { stockItemId: string; amount: string; name: string }
export interface SnapshotRecipe { kind: 'variant' | 'add-on'; id: string; count: number; state: 'tracked' | 'untracked'; revision: number; ingredients: { stockItemId: string; quantity: string }[] }
export interface StockWarning { items: { stockItemId: string; name: string; balanceAfter: string }[] }
export interface ConsumptionRecord { event: ConsumptionEvent; snapshot: ConsumptionSnapshot[]; recipes: SnapshotRecipe[]; warning: StockWarning | null }
export abstract class ConsumptionStore {
  abstract get(scope: InventoryScope, orderId: string, transaction: TransactionContext): Promise<ConsumptionRecord | undefined>;
  abstract save(scope: InventoryScope, orderId: string, value: ConsumptionRecord, transaction: TransactionContext): Promise<void>;
  abstract setWarning(scope: InventoryScope, orderId: string, warning: StockWarning, transaction: TransactionContext): Promise<void>;
}
