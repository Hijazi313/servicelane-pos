import { parseQuantity, formatQuantity, type StockUnit } from './quantity.js';

export class InventoryInputError extends Error {
  // Expose a stable validation category without including submitted values.
  constructor() { super('INVALID_INVENTORY_INPUT'); }
}

// Reject arrays, null and unknown properties before examining inputs.
export function object(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !keys.includes(key))) throw new InventoryInputError();
  return Object.fromEntries(Object.entries(value));
}

// Accept UUID identifiers without treating client-supplied scope as authorization.
export function identifier(value: unknown): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw new InventoryInputError();
  return value.toLowerCase();
}

// Normalize human-entered labels and reject empty or control-character values.
export function label(value: unknown, maximum: number): string {
  if (typeof value !== 'string') throw new InventoryInputError();
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maximum || /[\p{Cc}\p{Cs}]/u.test(trimmed)) throw new InventoryInputError();
  return trimmed;
}

// Limit measurements to the approved base-unit set.
export function stockUnit(value: unknown): StockUnit {
  if (value === 'g' || value === 'kg' || value === 'ml' || value === 'l' || value === 'each') return value;
  throw new InventoryInputError();
}

// Normalize equivalent decimal inputs before checking retry identity.
export function quantity(value: unknown, unit: StockUnit, allowZero: boolean): string {
  return formatQuantity(parseQuantity(value, unit, allowZero));
}

// Validate the bounded list request before accepting its cursor.
export function page(value: unknown): { limit: number; cursor?: string } {
  const request = object(value, ['limit', 'cursor']);
  const limit = request.limit === undefined ? 50 : typeof request.limit === 'string' && /^(?:[1-9]|[1-9]\d|100)$/.test(request.limit) ? Number(request.limit) : 0;
  if (!limit || (request.cursor !== undefined && (typeof request.cursor !== 'string' || request.cursor.length === 0 || request.cursor.length > 1024))) throw new InventoryInputError();
  return { limit, ...(typeof request.cursor === 'string' ? { cursor: request.cursor } : {}) };
}
