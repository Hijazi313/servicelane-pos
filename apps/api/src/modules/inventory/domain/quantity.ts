/** Exact quantities are thousandths of a base unit. */
export type StockUnit = 'g' | 'kg' | 'ml' | 'l' | 'each';
export const MAX_QUANTITY = 999_999_999_999_999n;

export class QuantityError extends Error {
  // Preserve a safe reason for the API boundary.
  constructor(readonly code: 'INVALID_QUANTITY' | 'STOCK_BALANCE_OVERFLOW') { super(code); }
}

// Parse decimal input into thousandths without rounding.
export function parseQuantity(value: unknown, unit: StockUnit, allowZero: boolean): bigint {
  if (typeof value !== 'string' || !/^\d{1,12}(?:\.\d{1,3})?$/.test(value)) throw new QuantityError('INVALID_QUANTITY');
  const [whole, fraction = ''] = value.split('.');
  if (whole === undefined) throw new QuantityError('INVALID_QUANTITY');
  const amount = BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, '0'));
  if ((!allowZero && amount === 0n) || (unit === 'each' && amount % 1000n !== 0n)) throw new QuantityError('INVALID_QUANTITY');
  return amount;
}

// Render an exact amount without unnecessary trailing zeros.
export function formatQuantity(value: bigint): string {
  const negative = value < 0n;
  const magnitude = negative ? -value : value;
  const fraction = (magnitude % 1000n).toString().padStart(3, '0').replace(/0+$/, '');
  return `${negative ? '-' : ''}${magnitude / 1000n}${fraction ? `.${fraction}` : ''}`;
}

// Reject values outside the supported stock range.
export function checkedBalance(value: bigint): bigint {
  if (value > MAX_QUANTITY || value < -MAX_QUANTITY) throw new QuantityError('STOCK_BALANCE_OVERFLOW');
  return value;
}

// Convert whole packages to base units without overflow.
export function packageQuantity(factor: bigint, count: unknown): bigint {
  if (typeof count !== 'string' || !/^\d{1,12}$/.test(count) || BigInt(count) === 0n) throw new QuantityError('INVALID_QUANTITY');
  return checkedBalance(factor * BigInt(count));
}

export type ManualMovement =
  | { type: 'receipt'; quantity: bigint }
  | { type: 'waste'; quantity: bigint }
  | { type: 'count'; quantity: bigint; expectedRevision: string };

export class StaleCountError extends Error {
  // Signal that the observed balance changed before the count was saved.
  constructor() { super('STALE_STOCK_COUNT'); }
}

/** Returns the exact delta and resulting balance; persistence owns atomic revision checks. */
export function calculateMovement(balance: bigint, revision: string, movement: ManualMovement): { delta: bigint; balanceAfter: bigint } {
  if (movement.quantity < 0n || (movement.type !== 'count' && movement.quantity === 0n)) throw new QuantityError('INVALID_QUANTITY');
  if (movement.type === 'count' && movement.expectedRevision !== revision) throw new StaleCountError();
  const delta = movement.type === 'count' ? movement.quantity - balance : movement.type === 'waste' ? -movement.quantity : movement.quantity;
  return { delta, balanceAfter: checkedBalance(balance + delta) };
}
