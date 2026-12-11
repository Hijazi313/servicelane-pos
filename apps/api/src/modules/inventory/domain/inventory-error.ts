export type InventoryErrorCode = 'INVENTORY_ITEM_NOT_FOUND' | 'INVENTORY_PACKAGE_NOT_FOUND' | 'INVENTORY_MOVEMENT_NOT_FOUND' |
  'DUPLICATE_STOCK_ITEM' | 'DUPLICATE_STOCK_PACKAGE' | 'PACKAGE_LIMIT_REACHED' | 'IDEMPOTENCY_CONFLICT';
export class InventoryError extends Error {
  // Keep business outcomes independent of HTTP status codes.
  constructor(readonly code: InventoryErrorCode) { super(code); }
}
