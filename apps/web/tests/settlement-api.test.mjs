import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCash, currentSession, settle } from '../src/features/cashier/settlement-api.ts';

test('cash amounts use exact minor units and reject excess precision and capacity', () => {
  assert.equal(parseCash('1000.05', 2), '100005');
  assert.equal(parseCash('0.01', 2), '1');
  assert.equal(parseCash('9999999999999999999999.99', 2), '999999999999999999999999');
  for (const value of ['1.001', '-1', '1e3', '01', '99999999999999999999999.99']) assert.equal(parseCash(value, 2), undefined);
});

test('drawer response requires an expected amount and rejects malformed data', async () => {
  const previous = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json({ data: { id: 'session', drawerId: 'drawer', status: 'open', currencyCode: 'PKR', scale: 2, revision: 1, expectedMinor: '900', pendingHandover: null } });
    assert.equal((await currentSession()).expectedMinor, '900');
    globalThis.fetch = async () => Response.json({ data: { id: 'session', expectedMinor: '-1' } });
    await assert.rejects(currentSession(), /Unexpected drawer response/);
  } finally { globalThis.fetch = previous; }
});

test('settlement sends the supplied identity unchanged', async () => {
  const previous = globalThis.fetch, requests = [];
  const body = { orderId: 'order', sessionId: 'session', optionalChargeIds: [], retryKey: 'same-key', expectedCurrencyCode: 'PKR', expectedScale: 2, expectedPayableMinor: '100', expectedPolicyRevision: 1, expectedDisplayRevision: 0 };
  try {
    globalThis.fetch = async (url, options) => {
      if (url.endsWith('/auth/csrf')) return Response.json({ csrfToken: 'synthetic' });
      requests.push(JSON.parse(options.body));
      throw new Error('connection lost');
    };
    await assert.rejects(settle(body)); await assert.rejects(settle(body));
    assert.deepEqual(requests, [body, body]);
  } finally { globalThis.fetch = previous; }
});
