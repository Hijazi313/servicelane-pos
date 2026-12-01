import { request, write } from '../../shared/api/http-client.ts';

function object(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null && !Array.isArray(value); }
function amount(value: unknown): value is string { return typeof value === 'string' && /^(0|[1-9][0-9]{0,23})$/.test(value); }
function integer(value: unknown): value is number { return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0; }
function data(value: unknown): unknown { if (!object(value) || !('data' in value)) throw new Error('Unexpected response'); return value.data; }

export interface Session { id: string; drawerId: string; currencyCode: string; scale: number; revision: number; expectedMinor: string; pendingHandover: unknown; status: 'open' | 'closed' }
export interface Drawer { id: string; label: string }
export interface Policy { revision: number; status: 'configured' | 'unconfigured'; currencyCode: string | null; scale: number | null; charges: { id: string; label: string; enabled: boolean; application: 'automatic' | 'optional' }[] }
export interface Assessment { orderId: string; currencyCode: string; scale: number; payableMinor: string; merchandiseMinor: string; chargesMinor: string; includedTaxMinor: string; addedTaxMinor: string; billingPolicy: { revision: number; charges: { id: string; label: string }[]; taxes: { id: string; label: string }[] }; charges: { ruleId: string; payableMinor: string }[]; taxSummary: { ruleId: string; amountMinor: string }[]; businessDisplay: { revision: number }; optionalChargeIds: string[] }
export interface Bill extends Assessment { id: string; settledAt: string; payment: { method: 'cash'; amountMinor: string } }
export interface SettlementRequest { orderId: string; optionalChargeIds: string[]; sessionId: string; retryKey: string; expectedCurrencyCode: string; expectedScale: number; expectedPayableMinor: string; expectedPolicyRevision: number; expectedDisplayRevision: number }

function session(value: unknown): value is Session {
  return object(value) && typeof value.id === 'string' && typeof value.drawerId === 'string' && typeof value.currencyCode === 'string' && integer(value.scale) && value.scale <= 4 && integer(value.revision) && amount(value.expectedMinor) && (value.status === 'open' || value.status === 'closed') && 'pendingHandover' in value;
}
function assessment(value: unknown): value is Assessment {
  const rules = (rules: unknown) => Array.isArray(rules) && rules.every(r => object(r) && typeof r.id === 'string' && typeof r.label === 'string');
  return object(value) && typeof value.orderId === 'string' && typeof value.currencyCode === 'string' && integer(value.scale) && value.scale <= 4 && amount(value.payableMinor) && amount(value.merchandiseMinor) && amount(value.chargesMinor) && amount(value.includedTaxMinor) && amount(value.addedTaxMinor) && object(value.billingPolicy) && integer(value.billingPolicy.revision) && rules(value.billingPolicy.charges) && rules(value.billingPolicy.taxes) && Array.isArray(value.charges) && value.charges.every(c => object(c) && typeof c.ruleId === 'string' && amount(c.payableMinor)) && Array.isArray(value.taxSummary) && value.taxSummary.every(t => object(t) && typeof t.ruleId === 'string' && amount(t.amountMinor)) && object(value.businessDisplay) && integer(value.businessDisplay.revision) && Array.isArray(value.optionalChargeIds) && value.optionalChargeIds.every(id => typeof id === 'string');
}
function bill(value: unknown): value is Bill { return assessment(value) && object(value) && typeof value.id === 'string' && typeof value.settledAt === 'string' && object(value.payment) && value.payment.method === 'cash' && amount(value.payment.amountMinor) && value.payment.amountMinor === value.payableMinor; }

export async function currentSession(): Promise<Session | null> { const result = data(await request('cash-drawer-sessions/current')); if (result !== null && !session(result)) throw new Error('Unexpected drawer response'); return result; }
export async function drawers(): Promise<Drawer[]> { const result = data(await request('cash-drawers')); if (!Array.isArray(result) || !result.every(item => object(item) && typeof item.id === 'string' && typeof item.label === 'string')) throw new Error('Unexpected drawers'); return result; }
export async function billingPolicy(): Promise<Policy> {
  const result = data(await request('billing/policy'));
  if (!object(result) || !integer(result.revision) || (result.status !== 'configured' && result.status !== 'unconfigured') || !(result.currencyCode === null || typeof result.currencyCode === 'string') || !(result.scale === null || (integer(result.scale) && result.scale <= 4)) || !Array.isArray(result.charges) || !result.charges.every(c => object(c) && typeof c.id === 'string' && typeof c.label === 'string' && typeof c.enabled === 'boolean' && (c.application === 'automatic' || c.application === 'optional'))) throw new Error('Unexpected billing policy');
  return { revision: result.revision, status: result.status, currencyCode: result.currencyCode, scale: result.scale, charges: result.charges };
}
export async function assess(orderId: string, optionalChargeIds: string[]): Promise<Assessment> { const result = data(await write('billing/assessments', 'POST', { orderId, optionalChargeIds })); if (!assessment(result)) throw new Error('Unexpected assessment'); return result; }
export async function getBill(orderId: string): Promise<Bill> { const result = data(await request(`billing/orders/${encodeURIComponent(orderId)}/bill`)); if (!bill(result)) throw new Error('Unexpected bill'); return result; }
export async function settle(body: SettlementRequest): Promise<Bill> { const result = data(await write('billing/bills', 'POST', body)); if (!bill(result)) throw new Error('Unexpected bill'); return result; }
export async function drawerWrite(path: string, body: object): Promise<unknown> {
  const result = data(await write(path, 'POST', body));
  if (!object(result) || typeof result.id !== 'string') throw new Error('Unexpected drawer action response');
  if (path.endsWith('/close') && (!object(result.closed) || !amount(result.closed.countedMinor) || !amount(result.closed.expectedMinor) || typeof result.closed.varianceMinor !== 'string' || !/^-?(0|[1-9]\d{0,23})$/.test(result.closed.varianceMinor))) throw new Error('Unexpected close response');
  return result;
}
export async function closePolicy(): Promise<{ configured: boolean; revision: number }> { const result = data(await request('cash-drawer-policy')); if (!object(result) || typeof result.configured !== 'boolean' || !integer(result.revision)) throw new Error('Unexpected close policy'); return { configured: result.configured, revision: result.revision }; }
export async function configureSelfClose(revision: number): Promise<void> { data(await write('cash-drawer-policy', 'PUT', { selfClose: true, replacementClose: false, replacementStaffIds: [], expectedRevision: revision, note: 'Enable cashier self-close' })); }

export function parseCash(input: string, scale: number): string | undefined {
  if (!Number.isInteger(scale) || scale < 0 || scale > 4 || !/^(0|[1-9]\d*)(?:\.\d+)?$/.test(input)) return undefined;
  const [whole = '', fraction = ''] = input.split('.');
  if (fraction.length > scale) return undefined;
  const minor = (whole + fraction.padEnd(scale, '0')).replace(/^0+(?=\d)/, '');
  return minor.length <= 24 ? minor : undefined;
}
