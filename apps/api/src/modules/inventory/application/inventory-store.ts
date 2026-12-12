import type { TransactionContext } from '../../../infrastructure/database/transaction.js';
import type { StockUnit } from '../domain/quantity.js';

export interface InventoryScope { businessId: string; branchId: string }
export interface PackageView { id: string; label: string; baseQuantity: string }
export interface ItemView { id: string; name: string; unit: StockUnit; balance: string; revision: string; negativeBalance: boolean; packages: PackageView[] }
export interface MovementView {
  id: string; itemId: string; type: 'opening' | 'receipt' | 'waste' | 'count' | 'consumption'; delta: string;
  balanceAfter: string; revision: string; negativeBalance: boolean; createdAt: string; actorId: string;
  reason: string | null; countedQuantity: string | null; package: (PackageView & { count: string }) | null;
  orderId?: string; consumptionEvent?: 'dispatch' | 'preparation-start';
}
export interface ItemRecord { id: string; name: string; unit: StockUnit; amount: bigint; revision: bigint }
export interface PackageRecord { id: string; label: string; factor: bigint }
export interface MovementRecord {
  id: string; itemId: string; type: MovementView['type']; delta: bigint; balanceAfter: bigint; revision: bigint;
  createdAt: string; actorId: string; reason: string | null; countedQuantity: bigint | null;
  package: MovementView['package'];
  orderId?: string; consumptionEvent?: 'dispatch' | 'preparation-start';
}
export interface RetryRecord { request: unknown; result: unknown }

export abstract class InventoryStore {
  // Read one item and its balance in the trusted branch.
  abstract item(scope: InventoryScope, id: string, transaction?: TransactionContext, lock?: boolean): Promise<ItemRecord | undefined>;
  // Read a bounded page ordered by immutable item ID.
  abstract items(scope: InventoryScope, after: string | undefined, limit: number): Promise<ItemRecord[]>;
  // Read package definitions belonging to the item and business.
  abstract packages(scope: InventoryScope, itemId: string, transaction?: TransactionContext): Promise<PackageRecord[]>;
  // Read package definitions for one bounded page of items in one query.
  abstract packagesForItems(scope: InventoryScope, itemIds: string[]): Promise<(PackageRecord & { itemId: string })[]>;
  // Read an item-scoped package without exposing foreign definitions.
  abstract package(scope: InventoryScope, itemId: string, id: string, transaction?: TransactionContext): Promise<PackageRecord | undefined>;
  // Read an item-scoped movement from the trusted branch.
  abstract movement(scope: InventoryScope, itemId: string, id: string): Promise<MovementRecord | undefined>;
  // Read a bounded history page ordered by descending movement sequence.
  abstract movements(scope: InventoryScope, itemId: string, before: bigint | undefined, limit: number): Promise<MovementRecord[]>;
  // Find a previously committed retry result inside the authorized transaction.
  abstract retry(scope: InventoryScope, operation: string, target: string, key: string, tx: TransactionContext): Promise<RetryRecord | undefined>;
  // Persist the normalized request and public result in the same transaction.
  abstract saveRetry(scope: InventoryScope, operation: string, target: string, key: string, request: unknown, result: unknown, tx: TransactionContext): Promise<void>;
  // Check the normalized name in the same serialized transaction.
  abstract itemNameExists(scope: InventoryScope, name: string, tx: TransactionContext): Promise<boolean>;
  // Create the item, initial balance and opening movement atomically.
  abstract createItem(scope: InventoryScope, item: ItemRecord, opening: MovementRecord, tx: TransactionContext): Promise<void>;
  // Add an immutable package to its existing item.
  abstract createPackage(scope: InventoryScope, itemId: string, itemPackage: PackageRecord, tx: TransactionContext): Promise<void>;
  // Append a movement and advance the locked balance together.
  abstract appendMovement(scope: InventoryScope, movement: MovementRecord, tx: TransactionContext): Promise<void>;
}
