import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HttpRequestError } from '../../shared/api/http-client';
import { billingPolicy, closePolicy, currentSession, drawerWrite, drawers, parseCash } from './settlement-api';
import { money } from './cashier-money';

type Pending = { path: string; body: object };
function knownRejection(error: unknown): boolean { return error instanceof HttpRequestError && error.status >= 400 && error.status < 500 && error.status !== 408 && error.status !== 429; }
function rejectionMessage(error: unknown): string {
  if (!(error instanceof HttpRequestError)) return 'The action was rejected. Check the details and try again.';
  const problem = error.problem;
  const code = typeof problem === 'object' && problem !== null && 'code' in problem ? problem.code : undefined;
  switch (code) {
    case 'STALE_DRAWER': return 'The drawer changed. Review the refreshed balance and confirm your action again.';
    case 'INSUFFICIENT_CASH': return 'Cash out exceeds the expected drawer balance. Check the amount.';
    case 'HANDOVER_PENDING': return 'A handover is pending. Resolve it before recording cash or closing.';
    case 'DRAWER_BUSY': return 'That drawer is already open. Refresh and select another drawer.';
    case 'DRAWER_EXISTS': return 'A drawer with that name already exists. Choose another name.';
    case 'POLICY_UNCONFIGURED': return 'The close policy needs setup before this action.';
    case 'NOT_CUSTODIAN': case 'FORBIDDEN': return 'You cannot perform this action with the current drawer or permissions.';
    default: return 'The action was rejected. Check the details and refresh the drawer before trying again.';
  }
}
export function useShift(onPendingChange: (pending: boolean) => void, menuCurrency?: { currencyCode: string; scale: number }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false), [drawerId, setDrawerId] = useState('');
  const [opening, setOpening] = useState(''), [count, setCount] = useState(''), [movementReason, setMovementReason] = useState(''), [varianceReason, setVarianceReason] = useState(''), [movement, setMovement] = useState('');
  const [pending, setPending] = useState<Pending>(), [message, setMessage] = useState('');
  const [closedSummary, setClosedSummary] = useState('');
  const uncertain = useRef(false);
  useEffect(() => { onPendingChange(!!pending); return () => onPendingChange(false); }, [pending, onPendingChange]);
  const session = useQuery({ queryKey: ['cashier-shift'], queryFn: currentSession, enabled: open });
  const available = useQuery({ queryKey: ['cashier-drawers'], queryFn: drawers, enabled: open });
  const billing = useQuery({ queryKey: ['cashier-billing-policy'], queryFn: billingPolicy, enabled: open });
  const policy = useQuery({ queryKey: ['cashier-close-policy'], queryFn: closePolicy, enabled: open });
  const mutation = useMutation({ mutationFn: (request: Pending) => drawerWrite(request.path, request.body), onSuccess: (result, action) => {
    if (action.path.endsWith('/close') && typeof result === 'object' && result !== null && 'closed' in result && typeof result.closed === 'object' && result.closed !== null && 'countedMinor' in result.closed && 'expectedMinor' in result.closed && 'varianceMinor' in result.closed && typeof result.closed.countedMinor === 'string' && typeof result.closed.expectedMinor === 'string' && typeof result.closed.varianceMinor === 'string' && current && /^(0|[1-9]\d*)$/.test(result.closed.countedMinor) && /^(0|[1-9]\d*)$/.test(result.closed.expectedMinor) && /^-?(0|[1-9]\d*)$/.test(result.closed.varianceMinor)) {
      const variance = BigInt(result.closed.varianceMinor);
      setClosedSummary(`Counted ${money(result.closed.countedMinor, current.currencyCode, current.scale)}; expected ${money(result.closed.expectedMinor, current.currencyCode, current.scale)}; difference ${variance < 0n ? 'short ' : 'over '}${money((variance < 0n ? -variance : variance).toString(), current.currencyCode, current.scale)}.`);
    }
    uncertain.current = false; setPending(undefined); setMessage('Saved.'); setOpening(''); setMovement(''); setCount(''); setMovementReason(''); setVarianceReason('');
    void queryClient.invalidateQueries({ queryKey: ['cashier-shift'] }); void queryClient.invalidateQueries({ queryKey: ['cashier-drawers'] });
  }, onError: error => { if (!uncertain.current && knownRejection(error)) { setPending(undefined); setMessage(rejectionMessage(error)); void session.refetch(); } else { uncertain.current = true; setMessage('The result is unknown. Retry this same action before continuing.'); } } });
  const current = session.data;
  const scale = current?.scale ?? billing.data?.scale ?? menuCurrency?.scale;
  const currency = current?.currencyCode ?? billing.data?.currencyCode ?? menuCurrency?.currencyCode;
  const parse = (value: string) => scale === null || scale === undefined ? undefined : parseCash(value, scale);
  function submit(path: string, body: object) { const action = { path, body: { ...body, retryKey: crypto.randomUUID() } }; uncertain.current = false; setPending(action); setMessage(''); mutation.mutate(action); }
  const busy = !!pending || mutation.isPending || session.isFetching;
  const close = () => { if (!busy) setOpen(false); };
  return { open, setOpen, drawerId, setDrawerId, opening, setOpening, count, setCount, movementReason, setMovementReason, varianceReason, setVarianceReason, movement, setMovement, pending, message, closedSummary, session, available, billing, policy, mutation, current, scale, currency, parse, submit, busy, close };
}
