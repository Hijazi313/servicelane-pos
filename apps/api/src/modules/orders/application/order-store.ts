import type { TransactionContext } from '../../../infrastructure/database/transaction.js';
import type { OrderSelection, ResolvedOrderUnit } from '../../menu/public.js';
import type { Customer, LimitPolicy } from '../domain/capture.js';
import type { ConsumptionEvent } from '../../business/public.js';
export interface CaptureLine { selection: OrderSelection; quantity: number; expectedUnitMinor: string; instructions?: string }
export interface CaptureRequest { currencyCode: string; scale: number; lines: CaptureLine[]; customer?: Customer; instructions?: string }
export interface OrderSnapshot {
  orderNumber: string; id: string; createdAt: string; state: 'captured'; fulfillment: 'takeaway'; amountKind: 'merchandise';
  currencyCode: string; scale: number; totalMinor: string; policy: LimitPolicy; customer?: Customer; instructions?: string;
  lines: { selection: OrderSelection; quantity: number; instructions?: string; unit: ResolvedOrderUnit; lineMinor: string }[];
}
export interface OrderSummary { orderNumber: string; id: string; createdAt: string; state: 'captured'; fulfillment: 'takeaway'; currencyCode: string; scale: number; totalMinor: string }
export interface OrderPosition { createdAt: string; id: string }
export interface StoredOrder { snapshot: OrderSnapshot; request: CaptureRequest }
export interface NewStoredOrder { snapshot: Omit<OrderSnapshot, 'orderNumber'>; request: CaptureRequest; consumptionEvent: ConsumptionEvent }
export abstract class OrderStore {
  abstract policy(businessId: string, transaction?: TransactionContext): Promise<LimitPolicy>;
  abstract updatePolicy(businessId: string, policy: LimitPolicy, expectedRevision: number, transaction: TransactionContext): Promise<void>;
  abstract replay(businessId: string, branchId: string, key: string, transaction: TransactionContext): Promise<StoredOrder | undefined>;
  abstract get(businessId: string, branchId: string, orderId: string, transaction?: TransactionContext): Promise<OrderSnapshot | undefined>;
  abstract consumptionEvent(businessId: string, branchId: string, orderId: string, transaction: TransactionContext): Promise<ConsumptionEvent | undefined>;
  abstract list(businessId: string, branchId: string, limit: number, after?: OrderPosition): Promise<OrderSummary[]>;
  abstract save(businessId: string, branchId: string, key: string, order: NewStoredOrder, transaction: TransactionContext): Promise<OrderSnapshot>;
}
