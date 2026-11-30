import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { NestFactory, Reflector, APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { createHttpAdapter } from '../dist/orders-check/infrastructure/http/http-adapter.js';
import { HttpContractGuard } from '../dist/orders-check/infrastructure/http/http-contract.guard.js';
import { HttpResponseInterceptor } from '../dist/orders-check/infrastructure/http/http-response.interceptor.js';
import { OrdersController } from '../dist/orders-check/modules/orders/http/orders.controller.js';
import { OrdersService } from '../dist/orders-check/modules/orders/application/orders.service.js';
import { AccessService } from '../dist/orders-check/modules/authentication/public.js';
import { AccessBoundaryGuard } from '../dist/orders-check/modules/authentication/http/access-boundary.guard.js';
import { AccessExceptionFilter } from '../dist/orders-check/modules/authentication/http/access-exception.filter.js';
import { AccessHttpConfiguration } from '../dist/orders-check/modules/authentication/http/configuration.js';
import { fixture } from './orders-fixture.mjs';
async function harness() {
  const h = fixture(); class TestModule {}
  Module({ controllers: [OrdersController], providers: [
    { provide: OrdersService, useValue: h.service }, { provide: AccessService, useValue: h.access },
    { provide: AccessHttpConfiguration, useValue: new AccessHttpConfiguration('https://pos.test', 'pos.test', ['127.0.0.1']) },
    { provide: APP_GUARD, useClass: HttpContractGuard }, { provide: APP_INTERCEPTOR, useClass: HttpResponseInterceptor },
    { provide: APP_GUARD, useFactory: (reflector, config, service) => new AccessBoundaryGuard(reflector, config, service), inject: [Reflector, AccessHttpConfiguration, AccessService] },
    { provide: APP_FILTER, useClass: AccessExceptionFilter },
  ] })(TestModule);
  const app = await NestFactory.create(TestModule, createHttpAdapter({ trustedProxies: ['127.0.0.1'], bodyLimit: 16_384 }, () => {}), { logger: false, abortOnError: false });
  await app.init(); await app.getHttpAdapter().getInstance().ready();
  const request = (method, path, payload, overrides = {}) => app.inject({ method, url: '/api/v1/orders' + path, ...(payload === undefined ? {} : { payload }), headers: {
    host: 'pos.test', 'x-forwarded-proto': 'https', origin: 'https://pos.test', cookie: `__Host-session=${h.sessionToken}`, 'x-csrf-token': h.csrf, ...overrides,
  } });
  return { ...h, app, request };
}

test('actual HTTP capture/read, reconfirmation details, safe errors and existing access boundary', async () => {
  const h = await harness();
  try {
    const normalize = h.menu.normalize.bind(h.menu); let normalizations = 0;
    h.menu.normalize = value => { normalizations++; return normalize(value); };
    h.state().account.role = 'staff'; const body = h.body();
    const created = await h.request('POST', '', body); assert.equal(created.statusCode, 201);
    assert.equal(created.headers['cache-control'], 'no-store'); const saved = created.json().data;
    assert.equal(created.headers.location, `/api/v1/orders/${saved.id}`);
    assert.equal(created.json().meta.requestId, created.headers['x-request-id']);
    assert.equal(normalizations, 1);
    assert.deepEqual((await h.request('GET', '/' + saved.id)).json(), saved);
    const wrong = h.body(); wrong.lines[0].expectedUnitMinor = '0';
    const conflict = await h.request('POST', '', wrong); assert.equal(conflict.statusCode, 409);
    assert.equal(conflict.json().code, 'PRICE_CONFIRMATION_REQUIRED'); assert.equal(conflict.json().details.lines[0].unitMinor, '1234');
    assert.equal((await h.request('PUT', '/capture-policy', { maxLines: 1, maxQuantity: 1, expectedRevision: 0 })).statusCode, 403);
    assert.equal((await h.request('POST', '', body, { 'x-csrf-token': 'wrong' })).statusCode, 403);
    assert.equal((await h.request('POST', '', body, { origin: 'https://foreign.test' })).statusCode, 403);
    assert.equal((await h.request('GET', '/' + randomUUID())).statusCode, 404);
    assert.equal((await h.request('GET', '/capture-policy')).json().maxLines, 50);
    h.state().account.role = 'administrator';
    const policy = await h.request('PUT', '/capture-policy', { maxLines: 500, maxQuantity: 1000, expectedRevision: 0 }); assert.equal(policy.statusCode, 200);
    assert.equal((await h.request('PUT', '/capture-policy', { maxLines: 1, maxQuantity: 1, expectedRevision: 0 })).json().code, 'STALE_ORDER_POLICY');
    const privateBody = h.body({ customer: { name: 'SyntheticPrivateGuest' }, instructions: 'SyntheticPrivateInstruction' });
    h.failSave(); const failed = await h.request('POST', '', privateBody); assert.equal(failed.statusCode, 500);
    assert.doesNotMatch(failed.body, /SyntheticPrivate|driver|SQL/); assert.equal(h.state().orders.length, 1);
  } finally { await h.app.close(); }
});

test('HTTP denies revoked/disabled/grantless callers; Menu errors and actual input boundary stay safe', async () => {
  const h = await harness();
  try {
    h.state().session.revokedAt = new Date(); assert.equal((await h.request('POST', '', h.body())).statusCode, 401);
    h.state().session.revokedAt = null; h.state().account.status = 'disabled'; assert.equal((await h.request('POST', '', h.body())).statusCode, 401);
    h.state().account.status = 'active'; h.state().account.branchIds = []; assert.equal((await h.request('POST', '', h.body())).statusCode, 403);
    h.state().account.branchIds = [h.installation.branchId];
    const missing = h.body(); missing.lines[0].selection.offeringId = randomUUID(); assert.equal((await h.request('POST', '', missing)).statusCode, 404);
    h.state().catalogue[0].active = false; assert.equal((await h.request('POST', '', h.body())).json().code, 'MENU_SELECTION_CONFLICT');
    assert.equal((await h.request('POST', '', { instructions: 'x'.repeat(16_384) })).statusCode, 413);
    assert.equal(h.state().orders.length, 0);
  } finally { await h.app.close(); }
});

test('Orders filter preserves Menu and Orders error contracts without domain HTTP statuses', async () => {
  const { MenuError } = await import('../dist/orders-check/modules/menu/public.js');
  const { OrdersError } = await import('../dist/orders-check/modules/orders/domain/capture.js');
  const h = await harness();
  try {
    for (const [reason, status, code] of [ ['INVALID_INPUT', 400, 'INVALID_MENU_SELECTION'], ['NOT_FOUND', 404, 'MENU_OFFERING_NOT_FOUND'], ['SELECTION_UNAVAILABLE', 409, 'MENU_SELECTION_CONFLICT'], ['UNSUPPORTED_CURRENCY', 503, 'MENU_UNAVAILABLE'] ]) {
      h.menu.resolve = async () => { throw new MenuError(reason, 'SyntheticPrivateFailure'); };
      const response = await h.request('POST', '', h.body());
      assert.equal(response.json().status, status); assert.equal(response.json().code, code); assert.match(response.json().type, /^\/problems\//); assert.match(response.headers['content-type'], /^application\/problem\+json/); assert.equal(response.statusCode, status);
    }
    for (const [code, status] of [ ['INVALID_ORDER_INPUT', 400], ['INVALID_RETRY_KEY', 400], ['INVALID_CURRENCY', 400], ['INVALID_LINES', 400], ['ORDER_LIMIT_EXCEEDED', 400], ['ORDER_NOT_FOUND', 404], ['ORDER_AMOUNT_CAPACITY', 409], ['RETRY_CONTENT_CONFLICT', 409], ['PRICE_CONFIRMATION_REQUIRED', 409], ['ORDER_RESPONSE_CAPACITY', 409], ['STALE_ORDER_POLICY', 409], ['MENU_RESULT_UNAVAILABLE', 503], ['INSTALLATION_UNAVAILABLE', 503] ]) {
      h.menu.resolve = async () => { throw new OrdersError(code); };
      const response = await h.request('POST', '', h.body());
      assert.equal(response.json().status, status); assert.equal(response.json().code, code); assert.match(response.json().type, /^\/problems\//); assert.match(response.headers['content-type'], /^application\/problem\+json/); assert.equal(response.statusCode, status);
    }
    assert.equal(h.state().orders.length, 0);
  } finally { await h.app.close(); }
});


test('DTO validation rejects nested unknowns, nulls and coercion without leaking input', async () => {
  const h = await harness();
  try {
    const mutations = [
      body => ({ ...body, scale: '2' }),
      body => ({ ...body, customer: null }),
      body => ({ ...body, customer: { name: null } }),
      body => ({ ...body, lines: [{ ...body.lines[0], quantity: '2' }] }),
      body => ({ ...body, lines: [{ ...body.lines[0], selection: { offeringId: h.item.id, injected: 'SyntheticSecret' } }] }),
      body => ({ ...body, lines: [{ ...body.lines[0], selection: { offeringId: h.item.id, choices: [{ groupId: h.item.id, optionIds: [], extra: true }] } }] }),
      body => ({ ...body, constructor: { secret: 'SyntheticSecret' } }),
    ];
    for (const change of mutations) {
      const response = await h.request('POST', '', change(h.body()));
      assert.equal(response.statusCode, 400); assert.equal(response.json().code, 'VALIDATION_FAILED');
      assert.equal(response.json().type, '/problems/validation-failed');
      assert.ok(response.json().errors.every(issue => issue.location === 'body' && typeof issue.field === 'string' && typeof issue.code === 'string'));
      assert.doesNotMatch(response.body, /SyntheticSecret|target|constraints/);
      assert.equal(h.state().orders.length, 0); assert.equal(h.reads(), 0);
    }
    const badQuantity = await h.request('POST', '', { ...h.body(), lines: [{ ...h.body().lines[0], quantity: '2' }] });
    assert.ok(badQuantity.json().errors.some(issue => issue.field === '/lines/0/quantity'));
    const compatible = h.body({ instructions: ' '.repeat(600) });
    compatible.lines[0].selection.addOnIds = null; compatible.lines[0].selection.choices = null;
    const accepted = await h.request('POST', '', compatible);
    assert.equal(accepted.statusCode, 201); assert.equal(accepted.json().data.instructions, undefined);
    const replay = await h.request('POST', '', compatible);
    assert.deepEqual(replay.json().data, accepted.json().data); assert.equal(h.state().orders.length, 1);
  } finally { await h.app.close(); }
});

test('order listing validates queries, scopes pages and excludes private snapshot fields', async () => {
  const h = await harness();
  try {
    const ids = [randomUUID(), randomUUID(), randomUUID()].sort().reverse();
    const rows = ids.map(id => ({ id, createdAt: '2026-01-01T00:00:00.000Z', state: 'captured', fulfillment: 'takeaway', currencyCode: 'PKR', scale: 2, totalMinor: '100' }));
    h.store.list = async (businessId, branchId, limit, after) => {
      assert.equal(businessId, h.installation.businessId); assert.equal(branchId, h.installation.branchId);
      return rows.filter(row => !after || row.id < after.id).slice(0, limit);
    };
    const first = await h.request('GET', '?limit=2');
    assert.equal(first.statusCode, 200); assert.deepEqual(first.json().data, rows.slice(0, 2));
    assert.equal(first.headers['cache-control'], 'no-store');
    const cursor = first.json().meta.page.nextCursor; assert.ok(cursor);
    const next = await h.request('GET', `?limit=2&cursor=${cursor}`);
    assert.deepEqual(next.json().data, rows.slice(2)); assert.equal(next.json().meta.page.nextCursor, null);
    for (const query of ['?limit=0', '?limit=101', '?limit=2oops', '?limit=1&limit=2', '?other=x', '?cursor=bad', `?limit=1&cursor=${cursor}`]) {
      assert.equal((await h.request('GET', query)).statusCode, 400, query);
    }
    h.installation.branchId = randomUUID(); h.state().account.branchIds = [h.installation.branchId];
    assert.equal((await h.request('GET', `?limit=2&cursor=${cursor}`)).statusCode, 400);
    h.state().session.revokedAt = new Date(); assert.equal((await h.request('GET', '')).statusCode, 401);
  } finally { await h.app.close(); }
});

test('order listing checks current authority once before validation and never lists for denied staff', async () => {
  const h = await harness();
  try {
    let checks = 0, lists = 0, genericChecks = 0;
    const readContext = h.access.cashierReadContext.bind(h.access);
    const authorize = h.access.authorize.bind(h.access);
    h.access.cashierReadContext = async proof => { checks++; return readContext(proof); };
    h.access.authorize = async (...args) => { genericChecks++; return authorize(...args); };
    h.store.list = async (business, branch) => {
      lists++; assert.equal(business, h.installation.businessId); assert.equal(branch, h.installation.branchId); return [];
    };
    assert.equal((await h.request('GET', '')).statusCode, 200);
    assert.equal(checks, 1); assert.equal(genericChecks, 0); assert.equal(lists, 1);
    h.state().session.revokedAt = new Date();
    assert.equal((await h.request('GET', '?limit=0')).statusCode, 401);
    h.state().session.revokedAt = null; h.state().account.status = 'disabled';
    assert.equal((await h.request('GET', '')).statusCode, 401);
    h.state().account.status = 'active'; h.state().account.branchIds = [];
    assert.equal((await h.request('GET', '')).statusCode, 403);
    h.state().account.branchIds = [h.installation.branchId]; h.state().account.passwordChangeRequired = true;
    assert.equal((await h.request('GET', '')).statusCode, 403);
    h.state().account.passwordChangeRequired = false;
    assert.equal((await h.request('GET', '', undefined, { cookie: '' })).statusCode, 401);
    assert.equal((await h.request('GET', '', undefined, { origin: 'https://foreign.test' })).statusCode, 403);
    assert.equal(lists, 1);
  } finally { await h.app.close(); }
});

test('order cursors survive independent instances with the same key and reject other keys', async () => {
  const { OrderListCursor } = await import('../dist/orders-check/modules/orders/application/order-list-cursor.js');
  const { readOrderCursorKey } = await import('../dist/orders-check/modules/orders/infrastructure/order-cursor-configuration.js');
  const key = readOrderCursorKey({ ORDER_CURSOR_SIGNING_KEY: 'ab'.repeat(32) });
  const first = new OrderListCursor(key), restarted = new OrderListCursor(readOrderCursorKey({ ORDER_CURSOR_SIGNING_KEY: 'ab'.repeat(32) }));
  const position = { id: randomUUID(), createdAt: '2026-01-01T00:00:00.000Z' }, business = randomUUID(), branch = randomUUID();
  const cursor = first.issue(position, business, branch, 50);
  assert.deepEqual(restarted.read(cursor, business, branch, 50), position);
  assert.throws(() => new OrderListCursor(Buffer.alloc(32, 43)).read(cursor, business, branch, 50), { code: 'INVALID_ORDER_CURSOR' });
  assert.throws(() => restarted.read(cursor, business, randomUUID(), 50), { code: 'INVALID_ORDER_CURSOR' });
  for (const value of [undefined, '', 'ab'.repeat(31), 'zz'.repeat(32)]) {
    assert.throws(() => readOrderCursorKey({ ORDER_CURSOR_SIGNING_KEY: value }), /ORDER_CURSOR_SIGNING_KEY/);
  }
});
