import { useCallback, useState } from 'react';
import { useBlocker, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Alert, Button, Card, Space, Typography } from 'antd';
import { BillingSetup } from './billing-setup';
import { loadCashierMenu } from './cashier-menu-api';
import { billingPolicy, closePolicy, configureSelfClose } from './settlement-api';

export function SettingsScreen({ onBack, onDrawers, onPayment }: { onBack: () => void; onDrawers: () => void; onPayment: () => void }) {
  return <div className="access-page menu-page"><header className="access-header"><span className="brand-mark" aria-hidden="true">s</span><span>Restaurant workspace</span></header><main style={{ maxWidth: 1000, margin: '0 auto', padding: '32px 24px' }}><Space direction="vertical" size="large" style={{ width: '100%' }}>
    <Button onClick={onBack}>Back to workspace</Button><Typography.Title level={2}>Settings</Typography.Title>
    <Card title="Cashier and drawers"><p>Manage cash drawers and shift closing.</p><Button onClick={onDrawers}>Cash drawer settings</Button></Card>
    <Card title="Payment"><p>Configure the billing policy used to calculate payments.</p><Button onClick={onPayment}>Payment settings</Button></Card>
  </Space></main></div>;
}

export function PaymentSettings({ onBack }: { onBack: () => void }) {
  const navigate = useNavigate();
  const policy = useQuery({ queryKey: ['cashier-billing-policy'], queryFn: billingPolicy });
  const menu = useQuery({ queryKey: ['cashier-settings-menu'], queryFn: loadCashierMenu });
  const [pending, setPending] = useState(false), [dirty, setDirty] = useState(false);
  const updatePending = useCallback((value: boolean) => setPending(value), []);
  const updateDirty = useCallback((value: boolean) => setDirty(value), []);
  useBlocker({ shouldBlockFn: () => (pending || dirty) && !window.confirm(pending ? 'The settings result may be unknown. Leaving loses recovery information. Leave anyway?' : 'Discard unsaved payment settings?'), enableBeforeUnload: pending || dirty });
  const currency = menu.data?.[0];
  return <div className="access-page menu-page"><header className="access-header"><span className="brand-mark" aria-hidden="true">s</span><span>Restaurant workspace</span></header><main style={{ maxWidth: 800, margin: '0 auto', padding: '32px 24px' }}><Space direction="vertical" size="large" style={{ width: '100%' }}>
    <Button onClick={onBack}>Back to settings</Button><Typography.Title level={2}>Payment settings</Typography.Title>
    {policy.isLoading || menu.isLoading ? <p>Loading settings…</p> : policy.isError || menu.isError ? <Alert type="error" message="Could not load payment settings or currency." action={<Button onClick={() => { void policy.refetch(); void menu.refetch(); }}>Retry</Button>}/> : policy.data?.status === 'configured' ? <Alert type="info" message="Billing policy is configured" description="Editing an existing policy is not available yet. Contact an administrator if it needs to change."/> : !currency ? <Alert type="warning" message="Currency is unavailable" description="An active menu item is needed to provide the currency and precision for initial setup." action={<Button onClick={() => void navigate({ to: '/menu' })}>Manage menu</Button>}/> : <BillingSetup currencyCode={currency.currencyCode} scale={currency.scale} revision={policy.data?.revision ?? 0} onPendingChange={updatePending} onDirtyChange={updateDirty}/>}
  </Space></main></div>;
}

export function ClosePolicySettings() {
  const policy = useQuery({ queryKey: ['cashier-close-policy'], queryFn: closePolicy });
  const [unknown, setUnknown] = useState(false);
  const mutation = useMutation({ mutationFn: configureSelfClose, onSuccess: () => { setUnknown(false); void policy.refetch(); }, onError: () => { setUnknown(true); void policy.refetch(); } });
  return <Card title="Shift closing">{policy.isLoading ? <p>Loading close policy…</p> : policy.isError ? <Alert type="error" message="Could not load close policy." action={<Button onClick={() => void policy.refetch()}>Retry</Button>}/> : policy.data?.configured ? <p>A close policy is configured.</p> : unknown ? <Alert type="warning" message="The update could not be confirmed." description="Refresh the policy before attempting another update." action={<Button onClick={() => void policy.refetch()}>Refresh policy</Button>}/> : <Space direction="vertical"><p>Enable self-close to allow cashiers to close their own shifts.</p><Button loading={mutation.isPending} onClick={() => { if (policy.data) mutation.mutate(policy.data.revision); }}>Enable self-close</Button></Space>}</Card>;
}
