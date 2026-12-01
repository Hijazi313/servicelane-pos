import { request, write } from '../../shared/api/http-client.ts';

export interface TicketSummary { orderNumber: string; id: string; orderId: string; capturedAt: string; dispatchedAt: string; state: 'queued' | 'preparing' | 'ready'; revision: number }
export interface Ticket extends TicketSummary {
  preparation: { instructions?: string; lines: { position: number; quantity: number; name: string; instructions?: string; components: { itemName: string; variantName: string; quantity: number }[]; addOns: { name: string }[]; choices: { name: string }[] }[] };
}
function record(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null && !Array.isArray(value); }
function optionalString(value: unknown): boolean { return value === undefined || typeof value === 'string'; }
function summary(value: unknown): value is TicketSummary {
  return record(value) && typeof value.orderNumber === 'string' && /^[1-9][0-9]*$/.test(value.orderNumber) && typeof value.id === 'string' && typeof value.orderId === 'string' && typeof value.capturedAt === 'string' && typeof value.dispatchedAt === 'string' &&
    (value.state === 'queued' || value.state === 'preparing' || value.state === 'ready') && Number.isSafeInteger(value.revision) && typeof value.revision === 'number' && value.revision >= 0;
}
function ticket(value: unknown): value is Ticket {
  if (!summary(value) || !record(value) || !record(value.preparation) || !optionalString(value.preparation.instructions) || !Array.isArray(value.preparation.lines)) return false;
  return value.preparation.lines.every(line => record(line) && typeof line.position === 'number' && Number.isSafeInteger(line.position) && typeof line.quantity === 'number' && Number.isSafeInteger(line.quantity) && line.quantity > 0 && typeof line.name === 'string' && optionalString(line.instructions) &&
    Array.isArray(line.components) && line.components.every((c: unknown) => record(c) && typeof c.itemName === 'string' && typeof c.variantName === 'string' && typeof c.quantity === 'number' && Number.isSafeInteger(c.quantity) && c.quantity > 0) &&
    Array.isArray(line.addOns) && line.addOns.every((a: unknown) => record(a) && typeof a.name === 'string') && Array.isArray(line.choices) && line.choices.every((c: unknown) => record(c) && typeof c.name === 'string'));
}
function unwrap(value: unknown): Ticket { if (!record(value) || !ticket(value.data)) throw new Error('Unexpected kitchen response'); return value.data; }
export async function listTickets(cursor?: string): Promise<{ tickets: TicketSummary[]; nextCursor: string | null }> {
  const query = cursor ? `?${new URLSearchParams({ cursor })}` : '';
  const response = await request(`kitchen/tickets${query}`);
  if (!record(response) || !Array.isArray(response.data) || !response.data.every(summary) || !record(response.meta) || !record(response.meta.page) || !(response.meta.page.nextCursor === null || typeof response.meta.page.nextCursor === 'string')) throw new Error('Unexpected kitchen queue');
  return { tickets: response.data, nextCursor: response.meta.page.nextCursor };
}
export async function getTicket(id: string): Promise<Ticket> { return unwrap(await request(`kitchen/tickets/${encodeURIComponent(id)}`)); }
export async function dispatchOrder(orderId: string): Promise<Ticket> { return unwrap(await write('kitchen/tickets', 'POST', { orderId })); }
export async function advanceTicket(ticket: TicketSummary): Promise<Ticket> {
  return unwrap(await write(`kitchen/tickets/${encodeURIComponent(ticket.id)}/state`, 'PUT', { state: ticket.state === 'queued' ? 'preparing' : 'ready', expectedRevision: ticket.revision }));
}
export type PreparationStatus = 'queued' | 'preparing' | 'ready';
export async function orderStatuses(orderIds: string[]): Promise<{ orderId: string; state: PreparationStatus }[]> {
  const response = await request(`kitchen/tickets/order-status?${new URLSearchParams({ orderIds: orderIds.join(',') })}`);
  if (!record(response) || !Array.isArray(response.data)) throw new Error('Unexpected kitchen statuses');
  const seen = new Set<string>();
  return response.data.map((entry: unknown) => {
    if (!record(entry) || typeof entry.orderId !== 'string' || !orderIds.includes(entry.orderId) || seen.has(entry.orderId) || !(entry.state === 'queued' || entry.state === 'preparing' || entry.state === 'ready')) throw new Error('Unexpected kitchen status');
    seen.add(entry.orderId);
    return { orderId: entry.orderId, state: entry.state };
  });
}
