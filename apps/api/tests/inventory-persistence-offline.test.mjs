import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { drizzle } from 'drizzle-orm/pg-proxy';
import { PostgresInventoryStore } from '../dist/inventory-check/modules/inventory/infrastructure/postgres-inventory-store.service.js';
import { inTransaction } from '../dist/inventory-check/infrastructure/database/transaction.js';

test('persistence adapter generates scoped locking, ledger and retry SQL without a database', async () => {
  const calls = [], scope = { businessId: randomUUID(), branchId: randomUUID() }, itemId = randomUUID(), movementId = randomUUID(), actorId = randomUUID();
  const db = drizzle(async (sql, params, method) => {
    calls.push({ sql, params, method });
    if (/^insert into "inventory_items"/.test(sql)) return { rows: [[itemId]] };
    if (/^update "inventory_balances"/.test(sql)) return { rows: [[itemId]] };
    return { rows: [] };
  });
  const store = new PostgresInventoryStore({ db });
  const host = { transaction: async work => work(db) };
  await inTransaction(host, async tx => {
    await store.item(scope, itemId, tx, true);
    await store.createItem(scope, { id: itemId, name: 'Oil', unit: 'l', amount: 1000n, revision: 1n },
      { id: movementId, itemId, type: 'opening', delta: 1000n, balanceAfter: 1000n, revision: 1n,
        createdAt: '2026-12-11T00:00:00.000Z', actorId, reason: null, countedQuantity: null, package: null }, tx);
    await store.appendMovement(scope, { id: randomUUID(), itemId, type: 'receipt', delta: 2000n, balanceAfter: 3000n, revision: 2n,
      createdAt: '2026-12-11T00:00:01.000Z', actorId, reason: null, countedQuantity: null, package: null }, tx);
    await store.saveRetry(scope, 'create-movement', itemId, randomUUID(), { type: 'receipt' }, { balanceAfter: '3' }, tx);
  });
  const lock = calls.find(call => /for update/.test(call.sql));
  assert.ok(lock, 'item lookup must lock the balance');
  assert.match(lock.sql, /for update of "inventory_balances"/);
  assert.ok(lock.params.includes(scope.businessId)); assert.ok(lock.params.includes(scope.branchId)); assert.ok(lock.params.includes(itemId));
  const update = calls.find(call => /^update "inventory_balances"/.test(call.sql));
  assert.ok(update); assert.match(update.sql, /"revision" =/); assert.ok(update.params.includes(scope.branchId));
  assert.equal(calls.filter(call => /^insert into "inventory_movements"/.test(call.sql)).length, 2);
  assert.equal(calls.filter(call => /^insert into "inventory_retries"/.test(call.sql)).length, 1);
});

test('persistence listings retain scope, ordering and bounded continuation in generated SQL', async () => {
  const calls = [], scope = { businessId: randomUUID(), branchId: randomUUID() }, itemId = randomUUID(), after = randomUUID();
  const db = drizzle(async (sql, params) => { calls.push({ sql, params }); return { rows: [] }; });
  const store = new PostgresInventoryStore({ db });
  await store.items(scope, after, 3);
  await store.movements(scope, itemId, 8n, 4);
  await store.package(scope, itemId, randomUUID());
  await store.packagesForItems(scope, [itemId, after]);
  assert.equal(calls.length, 4);
  for (const call of calls.slice(0, 2)) {
    assert.ok(call.params.includes(scope.businessId)); assert.ok(call.params.includes(scope.branchId));
    assert.match(call.sql, /order by/); assert.match(call.sql, /limit/);
  }
  assert.ok(calls[0].params.includes(after)); assert.ok(calls[0].params.includes(3));
  assert.ok(calls[1].params.includes(itemId)); assert.ok(calls[1].params.includes(4));
  assert.match(calls[1].sql, /"sequence" < /); assert.match(calls[1].sql, /"sequence" desc/);
  assert.ok(calls[2].params.includes(scope.businessId)); assert.ok(calls[2].params.includes(itemId));
  assert.ok(calls[3].params.includes(scope.businessId)); assert.ok(calls[3].params.includes(itemId));
  assert.match(calls[3].sql, /"item_id" in /);
});
