import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { advanceTicket, dispatchOrder, listTickets } from '../src/features/kitchen/kitchen-api.ts';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });
const ticket = { orderNumber: '1', id: 'ticket', orderId: 'order', capturedAt: '2026-12-01', dispatchedAt: '2026-12-01', state: 'queued', revision: 0, preparation: { lines: [{ position: 0, quantity: 2, name: 'Meal', components: [{ itemName: 'Item', variantName: 'Large', quantity: 1 }], addOns: [], choices: [] }] } };

test('dispatch and transition use the order identity and observed revision', async () => {
  const writes = [];
  globalThis.fetch = async (url, options) => {
    if (url.endsWith('/auth/csrf')) return Response.json({ csrfToken: 'proof' });
    writes.push([url, options.method, JSON.parse(options.body)]);
    return Response.json({ data: ticket });
  };
  await dispatchOrder('order');
  await advanceTicket(ticket);
  assert.deepEqual(writes, [['/api/v1/kitchen/tickets', 'POST', { orderId: 'order' }], ['/api/v1/kitchen/tickets/ticket/state', 'PUT', { state: 'preparing', expectedRevision: 0 }]]);
});

test('queue uses opaque cursor and rejects incomplete pages', async () => {
  globalThis.fetch = async url => { assert.equal(url, '/api/v1/kitchen/tickets?cursor=a%2Bb'); return Response.json({ data: [ticket], meta: { page: { nextCursor: null } } }); };
  assert.equal((await listTickets('a+b')).tickets.length, 1);
  globalThis.fetch = async () => Response.json({ data: [], meta: { page: {} } });
  await assert.rejects(listTickets(), /Unexpected kitchen queue/);
});

test('order status lookup validates returned identities and states', async () => {
  const { orderStatuses } = await import('../src/features/kitchen/kitchen-api.ts');
  globalThis.fetch = async () => Response.json({ data: [{ orderId: 'order', state: 'preparing' }] });
  assert.deepEqual(await orderStatuses(['order', 'unsent']), [{ orderId: 'order', state: 'preparing' }]);
  globalThis.fetch = async () => Response.json({ data: [{ orderId: 'other', state: 'ready' }] });
  await assert.rejects(orderStatuses(['order']), /Unexpected kitchen status/);
});
