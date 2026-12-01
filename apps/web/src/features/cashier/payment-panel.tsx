import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Checkbox, Input, Modal, Space, Typography } from 'antd';
import { HttpRequestError } from '../../shared/api/http-client';
import { assess, billingPolicy, currentSession, getBill, parseCash, settle, type SettlementRequest } from './settlement-api';
import { money } from './cashier-money';
import { useNavigate } from '@tanstack/react-router';

function code(error: unknown): string | undefined { return error instanceof HttpRequestError && typeof error.problem === 'object' && error.problem !== null && 'code' in error.problem && typeof error.problem.code === 'string' ? error.problem.code : undefined; }
function knownRejection(error: unknown): boolean { return error instanceof HttpRequestError && error.status >= 400 && error.status < 500 && error.status !== 408 && error.status !== 429; }

export function PaymentPanel({ orderId, orderNumber, onOpenChange, onPendingChange }: { orderId: string; orderNumber: string; onOpenChange: (open: boolean) => void; onPendingChange: (pending: boolean) => void }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false), [selected, setSelected] = useState<string[]>([]), [tender, setTender] = useState('');
  const [confirmedChange, setConfirmedChange] = useState<string>();
  const [pending, setPending] = useState<SettlementRequest>(), [notice, setNotice] = useState('');
  const uncertain = useRef(false);
  const retryRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { onOpenChange(open); return () => onOpenChange(false); }, [open, onOpenChange]);
  useEffect(() => { onPendingChange(!!pending); return () => onPendingChange(false); }, [pending, onPendingChange]);
  const session = useQuery({ queryKey: ['cashier-shift'], queryFn: currentSession, enabled: open });
  const policy = useQuery({ queryKey: ['cashier-billing-policy'], queryFn: billingPolicy, enabled: open });
  const bill = useQuery({ queryKey: ['cashier-bill', orderId], queryFn: () => getBill(orderId), enabled: open, retry: false });
  const isUnpaid = bill.isError && code(bill.error) === 'BILL_NOT_FOUND';
  const assessment = useQuery({ queryKey: ['cashier-assessment', orderId, selected], queryFn: () => assess(orderId, selected), enabled: open && isUnpaid && policy.data?.status === 'configured' && !pending });
  const payment = useMutation({ mutationFn: settle, onSuccess: result => { const received = parseCash(tender, result.scale); setConfirmedChange(received !== undefined && BigInt(received) >= BigInt(result.payableMinor) ? (BigInt(received) - BigInt(result.payableMinor)).toString() : undefined); client.setQueryData(['cashier-bill', orderId], result); uncertain.current = false; setPending(undefined); setNotice('Payment recorded.'); void client.invalidateQueries({ queryKey: ['cashier-shift'] }); }, onError: error => {
    if (!uncertain.current && knownRejection(error)) { setPending(undefined); setNotice(code(error) === 'ORDER_ALREADY_SETTLED' ? 'This order is already paid. Checking the payment record.' : code(error) === 'STALE_ASSESSMENT' ? 'The payable amount or settings changed. Review the updated amount before confirming again.' : code(error) === 'CASH_DRAWER_CONFLICT' || code(error) === 'CASH_DRAWER_NOT_FOUND' ? 'The cash drawer is no longer available for this payment. Check the current drawer before confirming again.' : 'Payment was rejected. Check the amount and drawer before confirming again.'); void bill.refetch(); void session.refetch(); void client.invalidateQueries({ queryKey: ['cashier-assessment', orderId] }); }
    else { uncertain.current = true; setNotice('Payment may have completed. Retry the same payment before making another payment.'); }
  } });
  useEffect(() => { if (open && bill.data && !pending && !payment.isPending) closeRef.current?.focus(); }, [open, bill.data, pending, payment.isPending]);
  useEffect(() => { if (pending && !payment.isPending) retryRef.current?.focus(); }, [pending, payment.isPending]);
  useEffect(() => { if (!pending) return; const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); }; window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn); }, [pending]);
  const price = assessment.data, shift = session.data, entered = price ? parseCash(tender, price.scale) : undefined;
  const enough = entered !== undefined && price !== undefined && BigInt(entered) >= BigInt(price.payableMinor);
  function submit() {
    if (!price || !shift || !enough) return;
    const body: SettlementRequest = { orderId, optionalChargeIds: price.optionalChargeIds, sessionId: shift.id, retryKey: crypto.randomUUID(), expectedCurrencyCode: price.currencyCode, expectedScale: price.scale, expectedPayableMinor: price.payableMinor, expectedPolicyRevision: price.billingPolicy.revision, expectedDisplayRevision: price.businessDisplay.revision };
    uncertain.current = false; setPending(body); setNotice(''); payment.mutate(body);
  }
  const busy = !!pending || payment.isPending;
  return <><Button onClick={() => setOpen(true)}>Payment</Button><Modal rootClassName="cashier-settlement" title={`Payment · Order #${orderNumber}`} open={open} onCancel={() => { if (!busy) { setOpen(false); setTender(''); setConfirmedChange(undefined); } }} closable={!busy} mask={{ closable: !busy }} footer={<Button ref={closeRef} disabled={busy} onClick={() => { setOpen(false); setTender(''); setConfirmedChange(undefined); }}>Close</Button>}>
    <Space direction="vertical" style={{ width: '100%' }}>
      {notice && <Alert type={pending ? 'warning' : 'info'} message={notice} action={pending ? <Button ref={retryRef} loading={payment.isPending} onClick={() => payment.mutate(pending)}>Retry same payment</Button> : undefined}/>}
      {bill.isLoading ? <p>Checking payment…</p> : bill.data ? <><Alert type="success" message="Cash payment recorded" description={money(bill.data.payableMinor, bill.data.currencyCode, bill.data.scale)}/>{confirmedChange !== undefined && <Typography.Text strong>Change {money(confirmedChange, bill.data.currencyCode, bill.data.scale)} (not saved)</Typography.Text>}</> : !isUnpaid ? <Alert type="error" message="Could not check payment status." action={<Button onClick={() => void bill.refetch()}>Retry</Button>}/> : <>
        {session.isError && <Alert type="error" message="Could not check the drawer." action={<Button onClick={() => void session.refetch()}>Retry</Button>}/>}
        {session.data === null && <Alert type="warning" message="Open a cash drawer before taking payment."/>}
        {shift && price && (shift.currencyCode !== price.currencyCode || shift.scale !== price.scale) && <Alert type="warning" message="The drawer currency does not match this order. Open a compatible drawer before taking payment."/>}
        {shift?.pendingHandover && <Alert type="warning" message="The drawer has a pending handover."/>}
        {policy.isError && <Alert type="error" message="Could not load billing policy." action={<Button onClick={() => void policy.refetch()}>Retry</Button>}/>}
        {policy.data?.status === 'unconfigured' && <Alert type="warning" message="Payment settings are required" description="An administrator must configure the billing policy before payment can be calculated. Return to this saved order after setup." action={<Button onClick={() => void navigate({ to: '/settings/payment' })}>Payment settings</Button>}/>}
        {policy.data?.charges.filter(c => c.enabled && c.application === 'optional').map(charge => <Checkbox key={charge.id} disabled={busy} checked={selected.includes(charge.id)} onChange={e => setSelected(e.target.checked ? [...selected, charge.id].sort() : selected.filter(id => id !== charge.id))}>{charge.label}</Checkbox>)}
        {assessment.isFetching && <p>Calculating payable…</p>}
        {assessment.isError && <Alert type="error" message="Could not calculate the payable amount." action={<Button onClick={() => { void assessment.refetch(); void bill.refetch(); }}>Retry</Button>}/>}
        {price && !assessment.isFetching && <><Typography.Text>Merchandise: {money(price.merchandiseMinor, price.currencyCode, price.scale)}</Typography.Text>{price.charges.map(charge => <Typography.Text key={charge.ruleId}>{price.billingPolicy.charges.find(rule => rule.id === charge.ruleId)?.label ?? 'Charge'}: {money(charge.payableMinor, price.currencyCode, price.scale)}</Typography.Text>)}{price.taxSummary.map(tax => <Typography.Text key={tax.ruleId}>{price.billingPolicy.taxes.find(rule => rule.id === tax.ruleId)?.label ?? 'Tax'}: {money(tax.amountMinor, price.currencyCode, price.scale)}</Typography.Text>)}<Typography.Text>Tax included: {money(price.includedTaxMinor, price.currencyCode, price.scale)} · Tax added: {money(price.addedTaxMinor, price.currencyCode, price.scale)}</Typography.Text><Typography.Title level={4}>Payable {money(price.payableMinor, price.currencyCode, price.scale)}</Typography.Title>
          <label>Cash received<Input aria-invalid={!!tender && (!enough)} aria-describedby={tender && !enough ? 'tender-error' : undefined} inputMode="decimal" value={tender} disabled={busy} onChange={e => setTender(e.target.value)}/></label>
          {tender && entered === undefined && <Typography.Text id="tender-error" type="danger">Enter a valid cash amount with at most {price.scale} decimal places.</Typography.Text>}
          {entered !== undefined && !enough && <Typography.Text id="tender-error" type="warning">Cash received must cover the payable amount.</Typography.Text>}
          {enough && <Typography.Text strong>Change {money((BigInt(entered) - BigInt(price.payableMinor)).toString(), price.currencyCode, price.scale)}</Typography.Text>}
          <Typography.Text type="secondary">Cash received and change are shown here but are not saved in the payment record.</Typography.Text>
          <Button type="primary" loading={payment.isPending} disabled={busy || bill.isFetching || policy.isFetching || policy.isError || session.isFetching || session.isError || assessment.isError || !shift || !!shift.pendingHandover || !enough || shift.currencyCode !== price.currencyCode || shift.scale !== price.scale} onClick={submit}>Confirm cash payment</Button></>}
      </>}
    </Space>
  </Modal></>;
}
