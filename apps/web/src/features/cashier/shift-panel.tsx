import { Alert, Button, Input, Modal, Popconfirm, Select, Space, Typography } from 'antd';
import { useEffect, useRef, useState } from 'react';
import type { InputRef } from 'antd';
import { useNavigate } from '@tanstack/react-router';
import { money } from './cashier-money';
import { useShift } from './use-shift';

export function ShiftPanel({ onPendingChange, menuCurrency }: { onPendingChange: (pending: boolean) => void; menuCurrency?: { currencyCode: string; scale: number } }) {
  const navigate = useNavigate();
  const [action, setAction] = useState<'movement' | 'close'>();
  const movementInput = useRef<InputRef>(null), countInput = useRef<InputRef>(null);
  const movementAction = useRef<HTMLButtonElement>(null), closeAction = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<'movement' | 'close' | undefined>(undefined);
  useEffect(() => {
    if (action === 'movement') movementInput.current?.focus();
    else if (action === 'close') countInput.current?.focus();
    else if (returnFocus.current) { (returnFocus.current === 'movement' ? movementAction : closeAction).current?.focus(); returnFocus.current = undefined; }
  }, [action]);
  const { open, setOpen, drawerId, setDrawerId, opening, setOpening, count, setCount, movementReason, setMovementReason, varianceReason, setVarianceReason, movement, setMovement, pending, message, closedSummary, session, available, billing, policy, mutation, current, scale, currency, parse, submit, busy, close } = useShift(onPendingChange, menuCurrency);
  return <><Button onClick={() => { setAction(undefined); setOpen(true); }}>Cash drawer</Button><Modal rootClassName="cashier-settlement" title="Cash drawer" open={open} onCancel={close} closable={!busy} mask={{ closable: !busy }} footer={<Button disabled={busy} onClick={close}>Close</Button>}>
    <Space direction="vertical" style={{ width: '100%' }}>
      {message && <Alert type={pending ? 'warning' : 'info'} message={message} action={pending ? <Button loading={mutation.isPending} onClick={() => mutation.mutate(pending)}>Retry same action</Button> : undefined}/>}
      {closedSummary && <Alert type="success" message="Shift closed" description={closedSummary}/>}
      {(session.isError || available.isError || billing.isError || policy.isError) && <Alert type="error" message="Could not load drawer information." action={<Button onClick={() => { void session.refetch(); void available.refetch(); void billing.refetch(); void policy.refetch(); }}>Retry</Button>}/>}
      {session.isLoading || billing.isLoading || policy.isLoading ? <p>Loading drawer…</p> : session.isError ? <Alert type="warning" message="Drawer status is unknown. Refresh before taking action."/> : current ? <>
        <Typography.Text strong>Open drawer · expected {money(current.expectedMinor, current.currencyCode, current.scale)}</Typography.Text>
        {current.pendingHandover !== null && <Alert type="warning" message="A handover is pending. Cash actions are unavailable."/>}
        {!action && <><Typography.Text>Choose an action. A cash movement is only needed when cash is added to or removed from the drawer. Unsubmitted entries remain until saved or the page is reloaded; check them when you return.</Typography.Text><Space wrap><Button ref={movementAction} disabled={busy || !!current.pendingHandover} onClick={() => setAction('movement')}>Record cash movement</Button><Button ref={closeAction} disabled={busy || !!current.pendingHandover} onClick={() => setAction('close')}>Close shift</Button></Space></>}
        {action && <Button disabled={busy} onClick={() => { returnFocus.current = action; setAction(undefined); }}>Back to drawer actions</Button>}
        {action === 'movement' && <><Typography.Title level={5}>Record cash movement</Typography.Title>
        <Typography.Text>Record cash added to or removed from the drawer outside a sale.</Typography.Text>
        <label>Cash movement amount<Input ref={movementInput} aria-invalid={!!movement && (parse(movement) === undefined || parse(movement) === '0')} aria-describedby={movement && (parse(movement) === undefined || parse(movement) === '0') ? 'movement-error' : undefined} inputMode="decimal" value={movement} onChange={e => setMovement(e.target.value)} disabled={busy}/></label>
        {movement && (parse(movement) === undefined || parse(movement) === '0') && <Typography.Text id="movement-error" type="danger">Enter a positive amount with at most {scale} decimal places.</Typography.Text>}
        <label>Movement reason<Input aria-invalid={!!movement && parse(movement) !== undefined && !movementReason.trim()} aria-describedby={movement && parse(movement) !== undefined && !movementReason.trim() ? 'movement-reason-error' : undefined} value={movementReason} onChange={e => setMovementReason(e.target.value)} disabled={busy}/></label>
        {movement && parse(movement) !== undefined && !movementReason.trim() && <Typography.Text id="movement-reason-error" type="warning">Enter a reason for the cash movement.</Typography.Text>}
        <Space><Button disabled={busy || !!current.pendingHandover || !parse(movement) || parse(movement) === '0' || !movementReason.trim()} onClick={() => submit(`cash-drawer-sessions/${current.id}/movements`, { direction: 'in', amountMinor: parse(movement), reason: movementReason.trim(), expectedRevision: current.revision })}>Cash in</Button><Button disabled={busy || !!current.pendingHandover || !parse(movement) || parse(movement) === '0' || !movementReason.trim()} onClick={() => submit(`cash-drawer-sessions/${current.id}/movements`, { direction: 'out', amountMinor: parse(movement), reason: movementReason.trim(), expectedRevision: current.revision })}>Cash out</Button></Space>
        </>}
        {action === 'close' && <><Typography.Title level={5}>Close shift</Typography.Title>
        <Typography.Text>Count the cash in the drawer. You do not need to record a cash movement to close.</Typography.Text>
        <label>Counted cash at close<Input ref={countInput} aria-invalid={!!count && parse(count) === undefined} aria-describedby={count && parse(count) === undefined ? 'count-error' : undefined} inputMode="decimal" value={count} onChange={e => setCount(e.target.value)} disabled={busy}/></label>
        {parse(count) !== undefined && <Typography.Text>Difference: {money((BigInt(parse(count) ?? '0') >= BigInt(current.expectedMinor) ? BigInt(parse(count) ?? '0') - BigInt(current.expectedMinor) : BigInt(current.expectedMinor) - BigInt(parse(count) ?? '0')).toString(), current.currencyCode, current.scale)} {BigInt(parse(count) ?? '0') < BigInt(current.expectedMinor) ? 'short' : 'over'}</Typography.Text>}
        {count && parse(count) === undefined && <Typography.Text id="count-error" type="danger">Enter a valid count with at most {scale} decimal places.</Typography.Text>}
        {parse(count) !== undefined && parse(count) !== current.expectedMinor && !varianceReason.trim() && <Typography.Text id="variance-reason-error" type="warning">A reason is required when the count differs from expected cash.</Typography.Text>}
        <label>Reason for difference (if different)<Input aria-invalid={parse(count) !== undefined && parse(count) !== current.expectedMinor && !varianceReason.trim()} aria-describedby={parse(count) !== undefined && parse(count) !== current.expectedMinor && !varianceReason.trim() ? 'variance-reason-error' : undefined} value={varianceReason} onChange={e => setVarianceReason(e.target.value)} disabled={busy}/></label>
        <Popconfirm title="Close this shift?" description="The final count cannot be edited after closing." okText="Close shift" cancelText="Go back" onConfirm={() => submit(`cash-drawer-sessions/${current.id}/close`, { countedMinor: parse(count), varianceReason: varianceReason.trim() || null, expectedRevision: current.revision })}><Button danger disabled={busy || !!current.pendingHandover || parse(count) === undefined || (parse(count) !== current.expectedMinor && !varianceReason.trim())}>Close shift</Button></Popconfirm></>}
      </> : <>
        <Typography.Text>No open drawer. Select a drawer and enter the opening cash to start a shift.</Typography.Text>
        {policy.data && !policy.data.configured && <Alert type="warning" message="Close policy needs setup before opening a shift." action={<Button disabled={busy} onClick={() => void navigate({ to: '/settings/cash-drawers' })}>Cash drawer settings</Button>}/>}
        {(!currency || scale === null || scale === undefined) && <Alert type="warning" message="Currency precision is unavailable. Configure an active menu item or billing policy first." action={<Button disabled={busy} onClick={() => void navigate({ to: '/settings/payment' })}>Payment settings</Button>}/>}
        {available.data?.length === 0 && <Alert type="warning" message="Create a cash drawer before opening a shift." action={<Button disabled={busy} onClick={() => void navigate({ to: '/settings/cash-drawers' })}>Cash drawer settings</Button>}/>}
        <label>Drawer<Select style={{ width: '100%' }} value={drawerId || undefined} options={available.data?.map(item => ({ value: item.id, label: item.label }))} onChange={setDrawerId} disabled={busy}/></label>
        <label>Opening cash {currency && `(${currency})`}<Input aria-invalid={!!opening && parse(opening) === undefined} aria-describedby={opening && parse(opening) === undefined ? 'opening-error' : undefined} inputMode="decimal" value={opening} onChange={e => setOpening(e.target.value)} disabled={busy}/></label>
        {opening && parse(opening) === undefined && <Typography.Text id="opening-error" type="danger">Enter a valid opening amount with at most {scale} decimal places.</Typography.Text>}
        <Button type="primary" disabled={busy || !drawerId || parse(opening) === undefined || !policy.data?.configured} onClick={() => submit(`cash-drawers/${drawerId}/sessions`, { openingMinor: parse(opening) })}>Open shift</Button>

      </>}
      <Button disabled={busy} onClick={() => { void session.refetch(); void policy.refetch(); void billing.refetch(); void available.refetch(); }}>Refresh</Button>
    </Space>
  </Modal></>;
}
