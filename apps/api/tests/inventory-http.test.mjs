import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { NestFactory, Reflector, APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { createHttpAdapter } from '../dist/inventory-check/infrastructure/http/http-adapter.js';
import { HttpContractGuard } from '../dist/inventory-check/infrastructure/http/http-contract.guard.js';
import { HttpResponseInterceptor } from '../dist/inventory-check/infrastructure/http/http-response.interceptor.js';
import { InventoryController } from '../dist/inventory-check/modules/inventory/http/inventory.controller.js';
import { InventoryService } from '../dist/inventory-check/modules/inventory/application/inventory.service.js';
import { AccessService } from '../dist/inventory-check/modules/authentication/public.js';
import { AccessBoundaryGuard } from '../dist/inventory-check/modules/authentication/http/access-boundary.guard.js';
import { AccessExceptionFilter } from '../dist/inventory-check/modules/authentication/http/access-exception.filter.js';
import { AccessHttpConfiguration } from '../dist/inventory-check/modules/authentication/http/configuration.js';
import { inventoryFixture } from './inventory-fixture.mjs';

// Start the production HTTP boundary with synthetic inventory and access stores.
async function harness() {
  const fixture = inventoryFixture(); class TestModule {}
  Module({ controllers: [InventoryController], providers: [
    { provide: InventoryService, useValue: fixture.service }, { provide: AccessService, useValue: fixture.access },
    { provide: AccessHttpConfiguration, useValue: new AccessHttpConfiguration('https://pos.test', 'pos.test', ['127.0.0.1']) },
    { provide: APP_GUARD, useClass: HttpContractGuard }, { provide: APP_INTERCEPTOR, useClass: HttpResponseInterceptor },
    { provide: APP_GUARD, useFactory: (reflector, config, access) => new AccessBoundaryGuard(reflector, config, access), inject: [Reflector, AccessHttpConfiguration, AccessService] },
    { provide: APP_FILTER, useClass: AccessExceptionFilter },
  ] })(TestModule);
  const app = await NestFactory.create(TestModule, createHttpAdapter({ trustedProxies: ['127.0.0.1'], bodyLimit: 16_384 }, () => {}), { logger: false, abortOnError: false });
  await app.init(); await app.getHttpAdapter().getInstance().ready();
  // Send requests through guards, validation, filters and the standard envelope.
  const request = (method, path = '', payload, overrides = {}) => app.inject({ method, url: '/api/v1/inventory/stock-items' + path,
    ...(payload === undefined ? {} : { payload }), headers: { host: 'pos.test', 'x-forwarded-proto': 'https', origin: 'https://pos.test',
      cookie: '__Host-session=session', 'x-csrf-token': 'csrf', ...overrides } });
  return { ...fixture, app, request };
}

// Check status, safe problem type, correlation and no-store headers together.
function problem(response, status, code) {
  assert.equal(response.statusCode, status, response.body);
  assert.match(response.headers['content-type'], /^application\/problem\+json/);
  assert.equal(response.json().code, code);
  assert.equal(response.json().type, `/problems/${code.toLowerCase().replaceAll('_', '-')}`);
  assert.equal(response.json().meta.requestId, response.headers['x-request-id']);
  assert.equal(response.headers['cache-control'], 'no-store');
}

test('actual inventory HTTP routes create, replay and page scoped history', async () => {
  const h = await harness();
  try {
    const createKey = randomUUID(), body = { name: 'Eggs', unit: 'each', openingQuantity: '0' };
    const response = await h.request('POST', '', body, { 'idempotency-key': createKey });
    assert.equal(response.statusCode, 201, response.body); const item = response.json().data;
    assert.equal(response.headers.location, `/api/v1/inventory/stock-items/${item.id}`);
    assert.equal(response.json().meta.requestId, response.headers['x-request-id']);
    const repeated = await h.request('POST', '', body, { 'idempotency-key': createKey });
    assert.deepEqual(repeated.json().data, item); assert.equal(repeated.headers.location, response.headers.location);
    assert.notEqual(repeated.headers['x-request-id'], response.headers['x-request-id']);
    const pack = await h.request('POST', `/${item.id}/packages`, { label: 'dozen', baseQuantity: '12' }, { 'idempotency-key': randomUUID() });
    assert.equal(pack.statusCode, 201, pack.body); const packageId = pack.json().data.id;
    assert.equal((await h.request('GET', `/${item.id}/packages/${packageId}`)).json().data.label, 'dozen');
    const moveKey = randomUUID(), payload = { type: 'receipt', packageId, packageCount: '2' };
    const movement = await h.request('POST', `/${item.id}/movements`, payload, { 'idempotency-key': moveKey });
    assert.equal(movement.statusCode, 201, movement.body); assert.equal(movement.json().data.balanceAfter, '24');
    const replay = await h.request('POST', `/${item.id}/movements`, payload, { 'idempotency-key': moveKey });
    assert.deepEqual(replay.json().data, movement.json().data); assert.equal(replay.headers.location, movement.headers.location);
    assert.equal((await h.request('GET', `/${item.id}/movements/${movement.json().data.id}`)).json().data.delta, '24');
    const first = await h.request('GET', `/${item.id}/movements?limit=1`);
    assert.equal(first.json().data.length, 1); assert.ok(first.json().meta.page.nextCursor);
    const last = await h.request('GET', `/${item.id}/movements?limit=1&cursor=${encodeURIComponent(first.json().meta.page.nextCursor)}`);
    assert.equal(last.json().data.length, 1); assert.equal(last.json().meta.page.nextCursor, null);
    assert.equal((await h.request('GET', '')).json().data[0].balance, '24');
    assert.equal((await h.request('GET', `/${item.id}`)).json().data.packages.length, 1);
  } finally { await h.app.close(); }
});

test('HTTP boundary rejects invalid bodies, retry conflicts, stale counts and unauthenticated writes', async () => {
  const h = await harness();
  try {
    const body = { name: 'Flour', unit: 'kg', openingQuantity: '1' };
    problem(await h.request('POST', '', body), 400, 'INVALID_INVENTORY_INPUT');
    problem(await h.request('POST', '', { ...body, branchId: randomUUID() }, { 'idempotency-key': randomUUID() }), 400, 'VALIDATION_FAILED');
    problem(await h.request('POST', '', { ...body, openingQuantity: null }, { 'idempotency-key': randomUUID() }), 400, 'VALIDATION_FAILED');
    problem(await h.request('POST', '', body, { cookie: '', 'idempotency-key': randomUUID() }), 401, 'ACCESS_UNAUTHENTICATED');
    problem(await h.request('POST', '', body, { 'x-csrf-token': 'wrong', 'idempotency-key': randomUUID() }), 403, 'ACCESS_FORBIDDEN');
    const key = randomUUID(), created = await h.request('POST', '', body, { 'idempotency-key': key });
    assert.equal(created.statusCode, 201, created.body); const item = created.json().data;
    problem(await h.request('POST', '', { ...body, name: 'Rice' }, { 'idempotency-key': key }), 409, 'IDEMPOTENCY_CONFLICT');
    problem(await h.request('POST', `/${item.id}/movements`, { type: 'waste', quantity: '1' }, { 'idempotency-key': randomUUID() }), 400, 'INVALID_INVENTORY_INPUT');
    const receipt = await h.request('POST', `/${item.id}/movements`, { type: 'receipt', quantity: '1' }, { 'idempotency-key': randomUUID() });
    assert.equal(receipt.statusCode, 201);
    problem(await h.request('POST', `/${item.id}/movements`, { type: 'count', quantity: '0', reason: 'count', expectedRevision: item.revision }, { 'idempotency-key': randomUUID() }), 409, 'STALE_STOCK_COUNT');
    problem(await h.request('GET', '?limit=1&limit=2'), 400, 'VALIDATION_FAILED');
    problem(await h.request('GET', `/${randomUUID()}`), 404, 'INVENTORY_ITEM_NOT_FOUND');
    assert.equal(h.store.state.movements.length, 2);
  } finally { await h.app.close(); }
});

test('HTTP rejects invalid movement forms and bounds package conversions', async () => {
  const h = await harness();
  try {
    const created = await h.request('POST', '', { name: 'Oil', unit: 'l', openingQuantity: '0' }, { 'idempotency-key': randomUUID() });
    const id = created.json().data.id;
    for (const body of [
      { type: 'receipt', quantity: '1', packageId: randomUUID(), packageCount: '1' },
      { type: 'waste', quantity: '0', reason: 'waste' },
      { type: 'count', quantity: '0', reason: ' ', expectedRevision: '1' },
      { type: 'receipt', quantity: '1.0001' },
    ]) {
      const response = await h.request('POST', `/${id}/movements`, body, { 'idempotency-key': randomUUID() });
      assert.equal(response.statusCode, 400, response.body);
    }
    const response = await h.request('GET', `/${id}/movements?cursor=bad`);
    problem(response, 400, 'INVALID_INVENTORY_CURSOR');
    assert.equal(h.store.state.movements.length, 1);
  } finally { await h.app.close(); }
});

test('mutation bodies reject unsupported media types', async () => {
  const h = await harness();
  try {
    const response = await h.request('POST', '', 'not json', { 'idempotency-key': randomUUID(), 'content-type': 'text/plain' });
    assert.equal(response.statusCode, 415, response.body);
  } finally { await h.app.close(); }
});

test('malformed JSON and unsupported parser media types fail without a write', async () => {
  const h = await harness();
  try {
    const malformed = await h.request('POST', '', '{"name":', { 'idempotency-key': randomUUID(), 'content-type': 'application/json' });
    const unsupported = await h.request('POST', '', '<item/>', { 'idempotency-key': randomUUID(), 'content-type': 'application/xml' });
    assert.equal(malformed.statusCode, 400, malformed.body);
    assert.equal(unsupported.statusCode, 415, unsupported.body);
    assert.equal(h.store.state.items.length, 0);
  } finally { await h.app.close(); }
});
