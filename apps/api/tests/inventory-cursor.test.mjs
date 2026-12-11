import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InventoryCursor } from '../dist/inventory-check/modules/inventory/application/inventory-cursor.js';

test('cursor survives restart and rejects tampering, scope and key changes', () => {
  const key = Buffer.alloc(32, 9), scope = { businessId: 'business', branchId: 'branch' };
  const first = new InventoryCursor(key), second = new InventoryCursor(key);
  const token = first.issue('123', scope, 'movements:item', 50);
  assert.equal(second.read(token, scope, 'movements:item', 50), '123');
  assert.throws(() => second.read(token, { ...scope, branchId: 'other' }, 'movements:item', 50));
  assert.throws(() => second.read(token, scope, 'items', 50));
  assert.throws(() => second.read(token, scope, 'movements:item', 51));
  assert.throws(() => new InventoryCursor(Buffer.alloc(32, 8)).read(token, scope, 'movements:item', 50));
  assert.throws(() => second.read(`${token}x`, scope, 'movements:item', 50));
});
