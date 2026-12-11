import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { inventoryFixture } from './inventory-fixture.mjs';

// Build an opening item through the real application service.
async function create(h, name = 'Chicken', unit = 'kg', openingQuantity = '10') {
  return h.service.createItem(h.proof, randomUUID(), { name, unit, openingQuantity });
}

test('item, receipt, waste, count and stale-count rollback retain attributed history', async () => {
  const h = inventoryFixture(), item = await create(h), receiveKey = randomUUID();
  const receipt = await h.service.createMovement(h.proof, item.id, receiveKey, { type: 'receipt', quantity: '5.000' });
  assert.equal(receipt.balanceAfter, '15'); assert.equal(receipt.actorId, h.actorId);
  const waste = await h.service.createMovement(h.proof, item.id, randomUUID(), { type: 'waste', quantity: '1', reason: ' spoiled ' });
  assert.equal(waste.balanceAfter, '14'); assert.equal(waste.reason, 'spoiled');
  const count = await h.service.createMovement(h.proof, item.id, randomUUID(), { type: 'count', quantity: '13', reason: 'counted', expectedRevision: waste.revision });
  assert.equal(count.delta, '-1'); assert.equal(count.balanceAfter, '13');
  await assert.rejects(h.service.createMovement(h.proof, item.id, randomUUID(), { type: 'count', quantity: '12', reason: 'old', expectedRevision: waste.revision }), /STALE_STOCK_COUNT/);
  assert.equal(h.store.state.movements.length, 4);
  const zero = await h.service.createMovement(h.proof, item.id, randomUUID(), { type: 'count', quantity: '13', reason: 'recount', expectedRevision: count.revision });
  assert.equal(zero.delta, '0'); assert.equal(h.store.state.movements.length, 5);
});

test('retry identity survives JSON key ordering, later writes and concurrent requests', async () => {
  const h = inventoryFixture(), key = randomUUID(), body = { name: 'Milk', unit: 'l', openingQuantity: '1.000' };
  const [item, duplicate] = await Promise.all([h.service.createItem(h.proof, key, body), h.service.createItem(h.proof, key, { ...body, openingQuantity: '1' })]);
  assert.deepEqual(item, duplicate); assert.equal(h.store.state.items.length, 1);
  await assert.rejects(h.service.createItem(h.proof, key, { ...body, name: 'Other' }), /IDEMPOTENCY_CONFLICT/);
  const receiptKey = randomUUID();
  const [one, replay] = await Promise.all([h.service.createMovement(h.proof, item.id, receiptKey, { type: 'receipt', quantity: '2.0' }),
    h.service.createMovement(h.proof, item.id, receiptKey, { type: 'receipt', quantity: '2' })]);
  assert.deepEqual(one, replay);
  await Promise.all([h.service.createMovement(h.proof, item.id, randomUUID(), { type: 'receipt', quantity: '3' }),
    h.service.createMovement(h.proof, item.id, randomUUID(), { type: 'receipt', quantity: '4' })]);
  assert.deepEqual(await h.service.createMovement(h.proof, item.id, receiptKey, { type: 'receipt', quantity: '2' }), one);
  assert.equal((await h.service.getItem(h.installation, item.id)).balance, '10');
  await assert.rejects(h.service.createMovement(h.proof, item.id, receiptKey, { type: 'receipt', quantity: '9' }), /IDEMPOTENCY_CONFLICT/);
});

test('packages, negative stock, pagination and foreign scopes follow the contract', async () => {
  const h = inventoryFixture(), item = await create(h, 'Eggs', 'each', '0'), key = randomUUID();
  const itemPackage = await h.service.createPackage(h.proof, item.id, key, { label: 'dozen', baseQuantity: '12' });
  assert.deepEqual(await h.service.createPackage(h.proof, item.id, key, { label: 'dozen', baseQuantity: '12.000' }), itemPackage);
  const receipt = await h.service.createMovement(h.proof, item.id, randomUUID(), { type: 'receipt', packageId: itemPackage.id, packageCount: '2' });
  assert.equal(receipt.balanceAfter, '24'); assert.deepEqual(receipt.package, { ...itemPackage, count: '2' });
  h.store.state.movements.find(row => row.id === receipt.id).package.internalSecret = 'not-public';
  assert.deepEqual((await h.service.getMovement(h.installation, item.id, receipt.id)).package, { ...itemPackage, count: '2' });
  const negative = await h.service.createMovement(h.proof, item.id, randomUUID(), { type: 'waste', quantity: '25', reason: 'damaged' });
  assert.equal(negative.balanceAfter, '-1'); assert.equal(negative.negativeBalance, true);
  const first = await h.service.listMovements(h.installation, item.id, { limit: '2' });
  assert.equal(first.items.length, 2); assert.ok(first.nextCursor);
  const second = await h.service.listMovements(h.installation, item.id, { limit: '2', cursor: first.nextCursor });
  assert.equal(second.items.length, 1); assert.equal(second.nextCursor, null);
  await assert.rejects(h.service.listMovements({ ...h.installation, branchId: randomUUID() }, item.id, { limit: '2', cursor: first.nextCursor }), /INVENTORY_ITEM_NOT_FOUND/);
  await assert.rejects(h.service.createMovement(h.proof, item.id, randomUUID(), { type: 'receipt', packageId: randomUUID(), packageCount: '1' }), /INVENTORY_PACKAGE_NOT_FOUND/);
  await assert.rejects(h.service.createMovement(h.proof, item.id, randomUUID(), { type: 'receipt', quantity: '1', packageId: itemPackage.id, packageCount: '1' }), /INVALID_INVENTORY_INPUT/);
  await assert.rejects(h.service.createMovement(h.proof, item.id, randomUUID(), { type: 'receipt', packageId: itemPackage.id, packageCount: '1.5' }), /INVALID_INVENTORY_INPUT/);
  assert.equal(h.store.state.movements.length, 3);
});

test('invalid quantities and package definitions do not alter stock or reserve retries', async () => {
  const h = inventoryFixture(), item = await create(h, 'Bottles', 'each', '1'), key = randomUUID();
  await assert.rejects(h.service.createPackage(h.proof, item.id, key, { label: 'case', baseQuantity: '1.5' }), /INVALID_QUANTITY/);
  const pack = await h.service.createPackage(h.proof, item.id, key, { label: 'case', baseQuantity: '24' });
  await assert.rejects(h.service.createPackage(h.proof, item.id, randomUUID(), { label: 'CASE', baseQuantity: '12' }), /DUPLICATE_STOCK_PACKAGE/);
  await assert.rejects(h.service.createMovement(h.proof, item.id, randomUUID(), { type: 'receipt', packageId: pack.id, packageCount: '999999999999' }), /STOCK_BALANCE_OVERFLOW/);
  await assert.rejects(h.service.createMovement(h.proof, item.id, randomUUID(), { type: 'waste', quantity: '0', reason: 'empty' }), /INVALID_QUANTITY/);
  const staleKey = randomUUID();
  await assert.rejects(h.service.createMovement(h.proof, item.id, staleKey, { type: 'count', quantity: '0', reason: 'count', expectedRevision: '2' }), /STALE_STOCK_COUNT/);
  const corrected = await h.service.createMovement(h.proof, item.id, staleKey, { type: 'count', quantity: '0', reason: 'count', expectedRevision: '1' });
  assert.equal(corrected.balanceAfter, '0'); assert.equal(h.store.state.movements.length, 2);
});

test('item listing is bounded and cursors cannot cross business or change page size', async () => {
  const h = inventoryFixture();
  await create(h, 'One'); await create(h, 'Two'); await create(h, 'Three');
  const first = await h.service.listItems(h.installation, { limit: '2' });
  assert.equal(first.items.length, 2); assert.ok(first.nextCursor);
  const last = await h.service.listItems(h.installation, { limit: '2', cursor: first.nextCursor });
  assert.equal(last.items.length, 1); assert.equal(last.nextCursor, null);
  assert.equal(new Set([...first.items, ...last.items].map(item => item.id)).size, 3);
  await assert.rejects(h.service.listItems(h.installation, { limit: '1', cursor: first.nextCursor }), /INVALID_INVENTORY_CURSOR/);
  await assert.rejects(h.service.listItems({ ...h.installation, businessId: randomUUID() }, { limit: '2', cursor: first.nextCursor }), /INVALID_INVENTORY_CURSOR/);
});

test('corrupt stored retry results fail safely instead of exposing extra fields', async () => {
  const h = inventoryFixture(), key = randomUUID(), body = { name: 'Milk', unit: 'l', openingQuantity: '0' };
  await h.service.createItem(h.proof, key, body);
  h.store.state.retries[0].result.internalSecret = 'not-public';
  await assert.rejects(h.service.createItem(h.proof, key, body), /Invalid stored inventory retry/);
  assert.equal(h.store.state.items.length, 1);
});

test('a failed retry-record write rolls back the synthetic movement and balance', async () => {
  const h = inventoryFixture(), item = await create(h), saveRetry = h.store.saveRetry.bind(h.store);
  h.store.saveRetry = async () => { throw new Error('synthetic retry failure'); };
  await assert.rejects(h.service.createMovement(h.proof, item.id, randomUUID(), { type: 'receipt', quantity: '5' }), /synthetic retry failure/);
  h.store.saveRetry = saveRetry;
  assert.equal((await h.service.getItem(h.installation, item.id)).balance, '10');
  assert.equal(h.store.state.movements.length, 1);
});

test('item names and per-item package limits are enforced within the business', async () => {
  const h = inventoryFixture(), item = await create(h, 'Stock');
  await assert.rejects(create(h, 'stock'), /DUPLICATE_STOCK_ITEM/);
  for (let index = 0; index < 50; index++) {
    await h.service.createPackage(h.proof, item.id, randomUUID(), { label: `Pack ${index}`, baseQuantity: '1' });
  }
  await assert.rejects(h.service.createPackage(h.proof, item.id, randomUUID(), { label: 'Pack 51', baseQuantity: '1' }), /PACKAGE_LIMIT_REACHED/);
  assert.equal(h.store.state.packages.length, 50);
});
