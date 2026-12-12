import 'reflect-metadata';
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../dist/inventory-check/app.module.js';
import { createHttpAdapter } from '../dist/inventory-check/infrastructure/http/http-adapter.js';
import { AccessService } from '../dist/inventory-check/modules/authentication/public.js';
import { InventoryService } from '../dist/inventory-check/modules/inventory/application/inventory.service.js';
import { ConsumptionSettingService } from '../dist/inventory-check/modules/business/public.js';
import { RecipeService } from '../dist/inventory-check/modules/inventory/application/recipe.service.js';

test('application composition mounts the authorized inventory collection route', async () => {
  process.env.DATABASE_URL = 'postgres://test:test@127.0.0.1:1/test';
  process.env.CLIENT_ORIGIN = 'https://pos.test';
  process.env.ORDER_CURSOR_SIGNING_KEY = 'ab'.repeat(32);
  process.env.NODE_ENV = 'test';
  const app = await NestFactory.create(AppModule, createHttpAdapter({ trustedProxies: ['127.0.0.1'], bodyLimit: 16_384 }, () => {}), { logger: false, abortOnError: false });
  try {
    mock.method(app.get(AccessService), 'identify', async () => ({ actorId: 'synthetic', actorRole: 'staff', installation: { businessId: 'business', branchId: 'branch' } }));
    const list = mock.method(app.get(InventoryService), 'listItems', async () => ({ items: [], nextCursor: null }));
    mock.method(app.get(ConsumptionSettingService), 'read', async () => ({ event: 'dispatch', revision: 0 }));
    mock.method(app.get(AccessService), 'runIdentified', async (_proof, work) => work({ installation: { businessId: 'business', branchId: 'branch' }, transaction: {} }));
    mock.method(app.get(ConsumptionSettingService), 'replace', async (_scope, body) => ({ event: body.event, revision: 1 }));
    mock.method(app.get(RecipeService), 'get', async (_scope, kind, id) => ({ kind, id, state: 'missing', ingredients: [], revision: 0 }));
    mock.method(app.get(RecipeService), 'replace', async (_proof, kind, id, body) => ({ kind, id, state: body.state, ingredients: body.ingredients, revision: 1 }));
    await app.init(); await app.getHttpAdapter().getInstance().ready();
    const response = await app.inject({ method: 'GET', url: '/api/v1/inventory/stock-items', headers: { host: 'pos.test', 'x-forwarded-proto': 'https',
      origin: 'https://pos.test', cookie: '__Host-session=synthetic' } });
    assert.equal(response.statusCode, 200, response.body); assert.deepEqual(response.json().data, []); assert.equal(list.mock.calls.length, 1);
    const headers = { host: 'pos.test', 'x-forwarded-proto': 'https', origin: 'https://pos.test', cookie: '__Host-session=synthetic' };
    const setting = await app.inject({ method: 'GET', url: '/api/v1/inventory/consumption-setting', headers });
    assert.equal(setting.statusCode, 200, setting.body); assert.deepEqual(setting.json().data, { event: 'dispatch', revision: 0 });
    const id = '10000000-0000-0000-0000-000000000001';
    const recipe = await app.inject({ method: 'GET', url: `/api/v1/inventory/recipes/variant/${id}`, headers });
    assert.equal(recipe.statusCode, 200, recipe.body); assert.equal(recipe.json().data.state, 'missing');
    const unknown = await app.inject({ method: 'GET', url: `/api/v1/inventory/recipes/variant/${id}?extra=1`, headers });
    assert.equal(unknown.statusCode, 400, unknown.body);
    const mutationHeaders = { ...headers, 'content-type': 'application/json', 'x-csrf-token': 'synthetic' };
    const updated = await app.inject({ method: 'PUT', url: '/api/v1/inventory/consumption-setting', headers: mutationHeaders, payload: { event: 'preparation-start', expectedRevision: 0 } });
    assert.equal(updated.statusCode, 200, updated.body); assert.equal(updated.json().data.event, 'preparation-start');
    const badSetting = await app.inject({ method: 'PUT', url: '/api/v1/inventory/consumption-setting', headers: mutationHeaders, payload: { event: 'dispatch', expectedRevision: '0' } });
    assert.equal(badSetting.statusCode, 400, badSetting.body); assert.equal(badSetting.json().code, 'VALIDATION_FAILED');
    const badRecipe = await app.inject({ method: 'PUT', url: `/api/v1/inventory/recipes/variant/${id}`, headers: mutationHeaders, payload: { state: 'tracked', expectedRevision: 0, ingredients: [{ stockItemId: id, quantity: '1', extra: true }] } });
    assert.equal(badRecipe.statusCode, 400, badRecipe.body); assert.equal(badRecipe.json().code, 'VALIDATION_FAILED');
  } finally { mock.restoreAll(); await app.close(); }
});
