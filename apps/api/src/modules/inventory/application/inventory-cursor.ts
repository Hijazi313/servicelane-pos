import { createHmac, timingSafeEqual } from 'node:crypto';

export class InventoryCursorError extends Error {
  // Distinguish an invalid continuation from an internal failure.
  constructor() { super('INVALID_INVENTORY_CURSOR'); }
}

export class InventoryCursor {
  // The stable key must be shared across installation instances and restarts.
  constructor(private readonly key: Buffer) {}

  // Bind pagination to trusted scope and the selected collection.
  issue(position: string, scope: { businessId: string; branchId: string }, collection: string, limit: number): string {
    const value = Buffer.from(JSON.stringify({ position, businessId: scope.businessId, branchId: scope.branchId, collection, limit })).toString('base64url');
    const signature = createHmac('sha256', this.key).update(`inventory-v1:${value}`).digest('base64url');
    return `${value}.${signature}`;
  }

  // Reject altered, malformed or differently scoped continuation tokens.
  read(token: string, scope: { businessId: string; branchId: string }, collection: string, limit: number): string {
    try {
      if (token.length > 1024 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(token)) throw new Error();
      const [value, signature] = token.split('.');
      if (!value || !signature) throw new Error();
      const given = Buffer.from(signature, 'base64url');
      const expected = createHmac('sha256', this.key).update(`inventory-v1:${value}`).digest();
      if (given.toString('base64url') !== signature || given.length !== expected.length || !timingSafeEqual(given, expected)) throw new Error();
      const payload: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
      if (typeof payload !== 'object' || payload === null || Array.isArray(payload) || Object.keys(payload).length !== 5 ||
          !('position' in payload) || typeof payload.position !== 'string' || payload.position.length > 36 ||
          !('businessId' in payload) || payload.businessId !== scope.businessId || !('branchId' in payload) || payload.branchId !== scope.branchId ||
          !('collection' in payload) || payload.collection !== collection || !('limit' in payload) || payload.limit !== limit) throw new Error();
      return payload.position;
    } catch { throw new InventoryCursorError(); }
  }
}
