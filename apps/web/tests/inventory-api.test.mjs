import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { items, movements, submit } from '../src/features/inventory/inventory-api.ts';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });
const movement = { id: 'move', type: 'receipt', delta: '2', balanceAfter: '2', revision: '2', createdAt: '2026-12-12T00:00:00.000Z', actorId: 'staff', reason: null, countedQuantity: null, package: null };

test('retries preserve the same key and request body with fresh CSRF proof', async () => {
  const calls = [];
  globalThis.fetch = async (url, options) => {
    if (url.endsWith('/auth/csrf')) return Response.json({ csrfToken: 'proof' });
    calls.push({ url, key: options.headers['Idempotency-Key'], body: options.body });
    if (calls.length === 1) throw new Error('connection lost');
    return Response.json({ data: movement });
  };
  const action = { path: 'inventory/stock-items/item/movements', body: { type: 'receipt', quantity: '2' }, key: 'retry-key' };
  await assert.rejects(submit(action), /connection lost/);
  await submit(action);
  assert.deepEqual(calls[0], calls[1]);
});

test('pages validate data and preserve opaque cursors', async () => {
  globalThis.fetch = async url => {
    assert.match(url, /cursor=a%2Bb/);
    return Response.json({ data: [movement], meta: { page: { nextCursor: null } } });
  };
  assert.equal((await movements('item', 'a+b')).rows[0].balanceAfter, '2');
  globalThis.fetch = async () => Response.json({ data: [], meta: { page: {} } });
  await assert.rejects(items(), /Unexpected inventory page/);
});
