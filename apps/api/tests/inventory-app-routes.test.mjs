import 'reflect-metadata';
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../dist/inventory-check/app.module.js';
import { createHttpAdapter } from '../dist/inventory-check/infrastructure/http/http-adapter.js';
import { AccessService } from '../dist/inventory-check/modules/authentication/public.js';
import { InventoryService } from '../dist/inventory-check/modules/inventory/application/inventory.service.js';

test('application composition mounts the authorized inventory collection route', async () => {
  process.env.DATABASE_URL = 'postgres://test:test@127.0.0.1:1/test';
  process.env.CLIENT_ORIGIN = 'https://pos.test';
  process.env.ORDER_CURSOR_SIGNING_KEY = 'ab'.repeat(32);
  process.env.NODE_ENV = 'test';
  const app = await NestFactory.create(AppModule, createHttpAdapter({ trustedProxies: ['127.0.0.1'], bodyLimit: 16_384 }, () => {}), { logger: false, abortOnError: false });
  try {
    mock.method(app.get(AccessService), 'identify', async () => ({ actorId: 'synthetic', actorRole: 'staff', installation: { businessId: 'business', branchId: 'branch' } }));
    const list = mock.method(app.get(InventoryService), 'listItems', async () => ({ items: [], nextCursor: null }));
    await app.init(); await app.getHttpAdapter().getInstance().ready();
    const response = await app.inject({ method: 'GET', url: '/api/v1/inventory/stock-items', headers: { host: 'pos.test', 'x-forwarded-proto': 'https',
      origin: 'https://pos.test', cookie: '__Host-session=synthetic' } });
    assert.equal(response.statusCode, 200, response.body); assert.deepEqual(response.json().data, []); assert.equal(list.mock.calls.length, 1);
  } finally { mock.restoreAll(); await app.close(); }
});
