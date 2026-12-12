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

test('recipe consumption aggregates exact component and add-on quantities in item order', async () => {
  const { aggregateConsumption } = await import('../dist/inventory-check/modules/inventory/domain/recipe-consumption.js');
  assert.deepEqual(aggregateConsumption([
    { count: 6, ingredients: [{ stockItemId: 'b', unit: 'g', quantity: '0.15' }, { stockItemId: 'a', unit: 'each', quantity: '1' }] },
    { count: 2, ingredients: [{ stockItemId: 'b', unit: 'g', quantity: '0.05' }] },
    { count: 2, ingredients: [] },
  ]), [{ stockItemId: 'a', amount: 6000n }, { stockItemId: 'b', amount: 1000n }]);
  assert.throws(() => aggregateConsumption([{ count: 1, ingredients: [{ stockItemId: 'a', unit: 'each', quantity: '0.5' }] }]));
  assert.throws(() => aggregateConsumption([{ count: 2, ingredients: [{ stockItemId: 'a', unit: 'g', quantity: '999999999999.999' }] }]));
  assert.throws(() => aggregateConsumption([{ count: 0, ingredients: [] }]));
});

test('consumption setting defaults, detects stale edits, and preserves no-op revision', async () => {
  const { ConsumptionSettingService } = await import('../dist/inventory-check/modules/business/application/consumption-setting.service.js');
  let saved = { event: 'dispatch', revision: 0 };
  const store = { get: async () => saved, replace: async (_id, before, after) => {
    if (saved.revision !== before.revision) return false;
    saved = after;
    return true;
  } };
  const service = new ConsumptionSettingService(store);
  const scope = { installation: { businessId: 'business' }, transaction: {} };
  assert.deepEqual(await service.replace(scope, { event: 'dispatch', expectedRevision: 0 }), { event: 'dispatch', revision: 0 });
  assert.deepEqual(await service.replace(scope, { event: 'preparation-start', expectedRevision: 0 }), { event: 'preparation-start', revision: 1 });
  await assert.rejects(() => service.replace(scope, { event: 'dispatch', expectedRevision: 0 }), /STALE_CONSUMPTION_SETTING/);
  await assert.rejects(() => service.replace(scope, { event: 'dispatch', expectedRevision: 1, extra: true }), /INVALID_CONSUMPTION_SETTING/);
});

test('dispatch snapshots recipes and consumes once with a stable negative warning', async () => {
  const { ConsumptionService } = await import('../dist/inventory-check/modules/inventory/application/consumption.service.js');
  const recipes = new Map([
    ['variant:v', { state: 'tracked', revision: 1, ingredients: [{ stockItemId: 'stock', quantity: '0.15' }] }],
    ['add-on:a', { state: 'tracked', revision: 1, ingredients: [{ stockItemId: 'stock', quantity: '0.05' }] }],
  ]);
  let item = { id: 'stock', name: 'Flour', unit: 'kg', amount: 500n, revision: 1n }, record;
  const recipeStore = { get: async (_business, kind, id) => recipes.get(`${kind}:${id}`) };
  const inventory = { item: async () => ({ ...item }), appendMovement: async (_scope, movement) => { item.amount = movement.balanceAfter; item.revision = movement.revision; } };
  const persistence = { get: async () => record, save: async (_scope, _orderId, value) => { record = structuredClone(value); },
    setWarning: async (_scope, _orderId, warning) => { record.warning = structuredClone(warning); } };
  const service = new ConsumptionService(recipeStore, inventory, persistence);
  const scope = { installation: { businessId: 'business', branchId: 'branch' }, actorId: 'actor', transaction: {} };
  const order = { orderId: 'order', lines: [{ quantity: 2, components: [{ variantId: 'v', variantName: 'Meal', quantity: 2 }], addOns: [{ id: 'a', name: 'Extra' }] }] };
  const snapshot = await service.prepare(scope, order, 'preparation-start');
  assert.deepEqual(snapshot.snapshot, [{ stockItemId: 'stock', name: 'Flour', amount: '0.7' }]);
  recipes.get('variant:v').ingredients[0].quantity = '1';
  assert.equal(snapshot.recipes[0].ingredients[0].quantity, '0.15');
  const warning = await service.consume(scope, order.orderId, snapshot);
  assert.deepEqual(warning, { items: [{ stockItemId: 'stock', name: 'Flour', balanceAfter: '-0.2' }] });
  assert.equal(item.revision, 2n);
  assert.deepEqual(await service.consume(scope, order.orderId, record), warning);
  assert.equal(item.revision, 2n);
  recipes.delete('add-on:a');
  await assert.rejects(() => service.prepare(scope, order, 'dispatch'), error => error.code === 'RECIPE_SETUP_REQUIRED' && error.missing[0].id === 'a');
  await assert.rejects(() => service.prepare(scope, order, undefined), /CONSUMPTION_SETTING_UNAVAILABLE/);
});

test('recipe setup checks scoped identities, units, duplicate ingredients and revisions', async () => {
  const { RecipeService } = await import('../dist/inventory-check/modules/inventory/application/recipe.service.js');
  const id = '10000000-0000-0000-0000-000000000001', stock = '20000000-0000-0000-0000-000000000002', source = '30000000-0000-0000-0000-000000000003';
  const scope = { installation: { businessId: 'business', branchId: 'branch' }, transaction: {} };
  let saved;
  const recipes = { get: async () => saved, save: async (_business, recipe) => { saved = recipe; return true; } };
  const inventory = { item: async (_scope, itemId) => itemId === stock ? { unit: 'each' } : undefined };
  const service = new RecipeService({ runIdentified: async (_proof, work) => work(scope) }, recipes, inventory,
    { exists: async () => false }, { hasCapturedAddOn: async (context, orderId, addOnId) => context.branchId === 'branch' && orderId === source && addOnId === id });
  await assert.rejects(() => service.get(scope.installation, 'add-on', id), /RECIPE_NOT_FOUND/);
  assert.equal((await service.get(scope.installation, 'add-on', id, source)).state, 'missing');
  const body = { state: 'tracked', ingredients: [{ stockItemId: stock, quantity: '2' }], expectedRevision: 0, sourceOrderId: source };
  assert.equal((await service.replace({}, 'add-on', id, body)).revision, 1);
  await assert.rejects(() => service.replace({}, 'add-on', id, body), /STALE_RECIPE/);
  await assert.rejects(() => service.replace({}, 'add-on', id, { ...body, expectedRevision: 1, ingredients: [{ stockItemId: stock, quantity: '0.5' }] }), /INVALID_QUANTITY/);
  await assert.rejects(() => service.replace({}, 'add-on', id, { ...body, expectedRevision: 1, ingredients: [body.ingredients[0], body.ingredients[0]] }), /INVALID_INVENTORY_INPUT/);
  assert.equal((await service.replace({}, 'add-on', id, { state: 'untracked', ingredients: [], expectedRevision: 1 })).revision, 2);
});
