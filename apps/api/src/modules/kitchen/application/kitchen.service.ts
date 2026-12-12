import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AccessService, type Proof } from '../../authentication/public.js';
import { OrderPreparationService } from '../../orders/public.js';
import { ConsumptionError, ConsumptionService, type ConsumptionRecord } from '../../inventory/public.js';
import { KitchenStore, ticketView, type KitchenScope, type TicketRecord, type TicketSummary, type TicketView } from './kitchen-store.js';
import { KitchenQueueCursor } from './kitchen-queue-cursor.js';
import { KitchenError, identifier, object, queueRequest, transition, TICKET_RESPONSE_BYTES } from '../domain/preparation.js';

export function ticketFits(ticket: TicketRecord, consumption?: ConsumptionRecord): boolean {
  // Reserve both future timestamps and the standard envelope with a UUID request ID.
  return Buffer.byteLength(JSON.stringify({ data: { ...ticketView(ticket), state: 'ready', revision: 2,
    preparingAt: '9999-12-31T23:59:59.999Z', readyAt: '9999-12-31T23:59:59.999Z',
    ...(consumption ? { stockWarning: { items: consumption.snapshot.map(item => ({ stockItemId: item.stockItemId, name: item.name, balanceAfter: '-999999999999.999' })) } } : {}) },
    meta: { requestId: '00000000-0000-0000-0000-000000000000' } }), 'utf8') <= TICKET_RESPONSE_BYTES;
}
@Injectable()
export class KitchenService {
  private readonly cursors = new KitchenQueueCursor();
  constructor(private readonly access: AccessService, private readonly orders: OrderPreparationService, private readonly store: KitchenStore, private readonly consumption: ConsumptionService) {}
  private async context(proof: Proof): Promise<KitchenScope> {
    const context = (await this.access.identify(proof)).installation;
    if (!('business' in context)) throw new KitchenError('KITCHEN_UNAVAILABLE');
    return { businessId: context.businessId, branchId: context.branchId };
  }
  async dispatch(proof: Proof, value: unknown): Promise<TicketView> {
    const row = object(value, ['orderId']), orderId = identifier(row.orderId);
    return this.access.runIdentified(proof, async scope => {
      const existing = await this.store.forOrder(scope.installation, orderId, scope.transaction);
      if (existing) {
        const saved = await this.consumption.get(scope, orderId);
        if (!saved) throw new ConsumptionError('CONSUMPTION_SETTING_UNAVAILABLE');
        return { ...ticketView(existing), ...(saved?.event === 'dispatch' && saved.warning ? { stockWarning: saved.warning } : {}) };
      }
      const preparation = await this.orders.get(scope, orderId);
      if (!preparation) throw new KitchenError('ORDER_NOT_FOUND');
      const event = await this.orders.consumptionEvent(scope, orderId);
      const consumption = await this.consumption.prepare(scope, preparation, event);
      const ticket: TicketRecord = { id: randomUUID(), orderId, orderNumber: preparation.orderNumber, capturedAt: preparation.capturedAt,
        dispatchedAt: new Date().toISOString(), dispatchedBy: scope.actorId, state: 'queued', revision: 0, preparation };
      if (!ticketFits(ticket, consumption)) throw new KitchenError('TICKET_CAPACITY');
      const saved = await this.store.insert(scope.installation, ticket, scope.transaction);
      const stockWarning = event === 'dispatch' ? await this.consumption.consume(scope, orderId, consumption) : undefined;
      return { ...ticketView(saved), ...(stockWarning ? { stockWarning } : {}) };
    });
  }
  async get(proof: Proof, value: unknown, verified?: KitchenScope): Promise<TicketView> {
    const id = identifier(value), scope = verified ?? await this.context(proof);
    const ticket = await this.store.get(scope, id);
    if (!ticket) throw new KitchenError('TICKET_NOT_FOUND');
    return ticketView(ticket);
  }
  async advance(proof: Proof, value: unknown, body: unknown): Promise<TicketView> {
    const id = identifier(value), { target, expectedRevision } = transition(body);
    return this.access.runIdentified(proof, async scope => {
      const current = await this.store.get(scope.installation, id, scope.transaction);
      if (!current) throw new KitchenError('TICKET_NOT_FOUND');
      if (current.state === target && current.revision === expectedRevision + 1) {
        const saved = target === 'preparing' ? await this.consumption.get(scope, current.orderId) : undefined;
        return { ...ticketView(current), ...(saved?.event === 'preparation-start' && saved.warning ? { stockWarning: saved.warning } : {}) };
      }
      const allowed = current.revision === expectedRevision && ((current.state === 'queued' && target === 'preparing') || (current.state === 'preparing' && target === 'ready'));
      if (!allowed) throw new KitchenError('STALE_TICKET', { state: current.state, revision: current.revision });
      const consumption = target === 'preparing' ? await this.consumption.get(scope, current.orderId) : undefined;
      if (target === 'preparing' && !consumption) throw new Error('Consumption snapshot unavailable');
      const stockWarning = consumption?.event === 'preparation-start' ? await this.consumption.consume(scope, current.orderId, consumption) : undefined;
      const updated = await this.store.advance(scope.installation, id, expectedRevision, target, scope.actorId, new Date().toISOString(), scope.transaction);
      if (!updated) throw new KitchenError('STALE_TICKET', { state: current.state, revision: current.revision });
      return { ...ticketView(updated), ...(stockWarning ? { stockWarning } : {}) };
    });
  }
  async orderStatuses(value: string, scope: KitchenScope) {
    const ids = value.split(',');
    if (ids.length < 1 || ids.length > 100) throw new KitchenError('INVALID_KITCHEN_INPUT');
    const normalized = ids.map(identifier);
    if (new Set(normalized).size !== normalized.length) throw new KitchenError('INVALID_KITCHEN_INPUT');
    return this.store.statuses(scope, normalized);
  }
  async list(proof: Proof, value: unknown, verified?: KitchenScope): Promise<{ tickets: TicketSummary[]; nextCursor?: string }> {
    const request = queueRequest(value), scope = verified ?? await this.context(proof);
    const continuation = request.cursor === undefined ? undefined : this.cursors.read(request.cursor, scope, request.limit);
    const maximum = await this.store.maximum(scope), fence = continuation?.fence ?? maximum;
    if (BigInt(fence) > BigInt(maximum)) throw new KitchenError('INVALID_KITCHEN_CURSOR');
    const rows = await this.store.page(scope, continuation?.after ?? '0', fence, request.limit + 1);
    const visible = rows.slice(0, request.limit), last = visible.at(-1);
    return { tickets: visible.map(row => row.summary), ...(rows.length > request.limit && last
      ? { nextCursor: this.cursors.issue({ after: last.position, fence }, scope, request.limit) } : {}) };
  }
}
