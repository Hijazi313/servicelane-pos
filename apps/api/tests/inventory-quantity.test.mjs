import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuantity, formatQuantity, checkedBalance, packageQuantity } from '../dist/inventory-check/modules/inventory/domain/quantity.js';

test('quantities use exact arithmetic and canonical strings', () => {
  assert.equal(formatQuantity(parseQuantity('0001.200', 'kg', false)), '1.2');
  assert.equal(formatQuantity(parseQuantity('0.1', 'kg', false) + parseQuantity('0.2', 'kg', false)), '0.3');
  assert.equal(formatQuantity(-1001n), '-1.001');
  assert.equal(formatQuantity(0n), '0');
});
test('invalid input, units, package counts and overflow are rejected', () => {
  for (const value of ['-1', '1e3', '1.0001', '', '0']) assert.throws(() => parseQuantity(value, 'kg', false));
  assert.throws(() => parseQuantity('1.5', 'each', true));
  assert.equal(parseQuantity('0', 'each', true), 0n);
  assert.equal(packageQuantity(parseQuantity('24', 'each', false), '2'), 48000n);
  assert.throws(() => packageQuantity(1000n, '1.5'));
  assert.throws(() => packageQuantity(999999999999999n, '2'));
  assert.throws(() => checkedBalance(-1000000000000000n));
});

test('movements keep negative balances and reject stale counts', async () => {
  const { calculateMovement } = await import('../dist/inventory-check/modules/inventory/domain/quantity.js');
  assert.deepEqual(calculateMovement(10000n, '1', { type: 'receipt', quantity: 5000n }), { delta: 5000n, balanceAfter: 15000n });
  assert.deepEqual(calculateMovement(1000n, '2', { type: 'waste', quantity: 2000n }), { delta: -2000n, balanceAfter: -1000n });
  assert.deepEqual(calculateMovement(-1000n, '3', { type: 'count', quantity: 0n, expectedRevision: '3' }), { delta: 1000n, balanceAfter: 0n });
  assert.throws(() => calculateMovement(1000n, '4', { type: 'count', quantity: 0n, expectedRevision: '3' }), /STALE_STOCK_COUNT/);
});

test('request normalization rejects unknown fields and preserves precise equivalence', async () => {
  const { object, label, stockUnit, quantity, page } = await import('../dist/inventory-check/modules/inventory/domain/input.js');
  assert.equal(label('  milk  ', 120), 'milk');
  assert.equal(quantity('001.200', stockUnit('kg'), false), '1.2');
  assert.throws(() => object({ name: 'x', branchId: 'other' }, ['name']));
  assert.throws(() => label(' ', 120));
  assert.throws(() => stockUnit('box'));
  assert.deepEqual(page({}), { limit: 50 });
  assert.throws(() => page({ limit: '101' }));
});
