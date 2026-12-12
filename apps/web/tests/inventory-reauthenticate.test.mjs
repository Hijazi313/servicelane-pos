import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { reauthenticate } from '../src/features/inventory/reauthenticate.ts';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });
const expected = { id: 'staff-1', businessId: 'business-1', displayName: 'Staff', passwordChangeRequired: false };
function responses(account, logoutFails = false) {
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(url);
    if (url.endsWith('/auth/csrf')) return Response.json({ csrfToken: 'proof' });
    if (url.endsWith('/auth/login')) return Response.json({ account });
    if (url.endsWith('/auth/logout')) return logoutFails ? new Response(null, { status: 503 }) : new Response(null, { status: 204 });
    throw new Error('unexpected request');
  };
  return calls;
}
test('same staff and business can resume, without persisting credentials', async () => {
  const calls = responses(expected);
  await reauthenticate(expected, 'staff', 'password');
  assert.deepEqual(calls, ['/api/v1/auth/csrf', '/api/v1/auth/login']);
});
test('different staff or business and restricted accounts cannot resume, even if logout fails', async () => {
  for (const account of [{ ...expected, id: 'other' }, { ...expected, businessId: 'other' }, { ...expected, passwordChangeRequired: true }]) {
    const calls = responses(account, true);
    await assert.rejects(reauthenticate(expected, 'staff', 'password'), /identity-mismatch/);
    assert.ok(calls.includes('/api/v1/auth/logout'));
  }
});
test('missing original identity prevents sign-in and leaves the request unresolved', async () => {
  const calls = responses(expected);
  await assert.rejects(reauthenticate({ displayName: 'Staff', passwordChangeRequired: false }, 'staff', 'password'), /identity-unavailable/);
  assert.equal(calls.length, 0);
});

test('only the documented stale-count response resolves an uncertain count for recount', async () => {
  const { staleCount } = await import('../src/features/inventory/recovery.ts');
  const { HttpRequestError } = await import('../src/shared/api/http-client.ts');
  assert.equal(staleCount(new HttpRequestError(409, { code: 'STALE_STOCK_COUNT' })), true);
  assert.equal(staleCount(new HttpRequestError(409, { code: 'IDEMPOTENCY_CONFLICT' })), false);
  assert.equal(staleCount(new HttpRequestError(401, { code: 'STALE_STOCK_COUNT' })), false);
  assert.equal(staleCount(new Error('connection lost')), false);
});
