import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Checkbox, Col, Form, Input, Row, Select, Space, Typography } from 'antd';
import { HttpRequestError, request, write } from '../../shared/api/http-client';
import { parseCash } from './settlement-api';

type Tax = { id: string; label: string; ratePercent: string; priceMode: 'inclusive' | 'exclusive' };
type Charge = { id: string; label: string; application: 'automatic' | 'optional'; kind: 'fixed' | 'percentage'; value: string };
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).sort().join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
  return JSON.stringify(value) ?? '';
}
export function BillingSetup({ currencyCode, scale, revision, onPendingChange, onDirtyChange }: { currencyCode: string; scale: number; revision: number; onPendingChange: (pending: boolean) => void; onDirtyChange: (dirty: boolean) => void }) {
  const client = useQueryClient();
  const [taxes, setTaxes] = useState<Tax[]>([]), [confirmed, setConfirmed] = useState(false), [note, setNote] = useState('');
  const [charges, setCharges] = useState<Charge[]>([]);
  const [unknown, setUnknown] = useState(false), [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<{ currencyCode: string; scale: number; taxes: object[]; charges: object[] }>();
  const [original, setOriginal] = useState<object>();
  const payload = () => ({ currencyCode, scale, charges: charges.map(charge => ({ id: charge.id, label: charge.label.trim(), enabled: true, application: charge.application, kind: charge.kind, fixedMinor: charge.kind === 'fixed' ? parseCash(charge.value, scale) : null, ratePercent: charge.kind === 'percentage' ? charge.value : null })), taxes: taxes.map(tax => ({ ...tax, label: tax.label.trim(), enabled: true, targets: { merchandise: true, chargeIds: [] } })) });
  const mutation = useMutation({ mutationFn: async (body: object) => write('billing/policy', 'PUT', body),
    onSuccess: () => { setUnknown(false); void client.invalidateQueries({ queryKey: ['cashier-billing-policy'] }); },
    onError: error => { if (!unknown && error instanceof HttpRequestError && error.status >= 400 && error.status < 500 && error.status !== 408 && error.status !== 429) setError('The settings were rejected. Check the details and refresh if the policy changed.'); else setUnknown(true); } });
  useEffect(() => { onPendingChange(unknown || mutation.isPending); return () => onPendingChange(false); }, [unknown, mutation.isPending, onPendingChange]);
  useEffect(() => { onDirtyChange(taxes.length > 0 || charges.length > 0 || confirmed || !!note); return () => onDirtyChange(false); }, [taxes, charges, confirmed, note, onDirtyChange]);
  function update(id: string, change: Partial<Tax>) { setTaxes(current => current.map(tax => tax.id === id ? { ...tax, ...change } : tax)); }
  const validRate = /^(?:0|[1-9][0-9]?|100)(?:\.[0-9]{0,3}[1-9])?$/;
  return <Space direction="vertical" style={{ width: '100%' }}>
    <Alert type="warning" message="Billing setup" description="Enter only approved policy values. This setup supports merchandise taxes and per-order charges; taxes on charges and other complex rules require separate configuration. Confirm real fiscal rules with your accountant before live use."/>
    <Typography.Text>Currency: {currencyCode} · precision: {scale}. Rounding: half up.</Typography.Text>
    <fieldset disabled={unknown || mutation.isPending} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, width: '100%' }}>
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
    {taxes.map((tax, index) => {
      const invalidRate = !!tax.ratePercent && !validRate.test(tax.ratePercent);
      return <Card key={tax.id} size="small" title={`Tax ${index + 1}`} extra={<Button onClick={() => setTaxes(current => current.filter(row => row.id !== tax.id))} aria-label={`Remove tax ${index + 1}`}>Remove</Button>}>
        <Form layout="vertical" component={false}><Row gutter={[16, 0]}>
          <Col xs={24} md={10}><Form.Item label="Tax name" htmlFor={`tax-name-${tax.id}`}><Input id={`tax-name-${tax.id}`} value={tax.label} onChange={e => update(tax.id, { label: e.target.value })}/></Form.Item></Col>
          <Col xs={24} md={6}><Form.Item label="Rate percent" htmlFor={`tax-rate-${tax.id}`} validateStatus={invalidRate ? 'error' : undefined} help={invalidRate ? <span id={`tax-rate-error-${tax.id}`}>Enter 0–100 with up to four decimals and no trailing zeros.</span> : undefined}><Input id={`tax-rate-${tax.id}`} aria-invalid={invalidRate} aria-describedby={invalidRate ? `tax-rate-error-${tax.id}` : undefined} inputMode="decimal" value={tax.ratePercent} onChange={e => update(tax.id, { ratePercent: e.target.value })}/></Form.Item></Col>
          <Col xs={24} md={8}><Form.Item label="Price treatment" htmlFor={`tax-mode-${tax.id}`}><Select id={`tax-mode-${tax.id}`} disabled={unknown || mutation.isPending} value={tax.priceMode} options={[{ value: 'inclusive', label: 'Included in price' }, { value: 'exclusive', label: 'Added to price' }]} onChange={value => update(tax.id, { priceMode: value })}/></Form.Item></Col>
        </Row></Form>
      </Card>;
    })}
    <Button disabled={taxes.length >= 8} onClick={() => setTaxes(current => [...current, { id: crypto.randomUUID(), label: '', ratePercent: '', priceMode: 'exclusive' }])}>Add tax</Button>
    {charges.map((charge, index) => {
      const invalidValue = !!charge.value && (charge.kind === 'percentage' ? !validRate.test(charge.value) || Number(charge.value) === 0 : !parseCash(charge.value, scale) || parseCash(charge.value, scale) === '0');
      const updateCharge = (change: Partial<Charge>) => setCharges(current => current.map(row => row.id === charge.id ? { ...row, ...change } : row));
      return <Card key={charge.id} size="small" title={`Charge ${index + 1}`} extra={<Button onClick={() => setCharges(current => current.filter(row => row.id !== charge.id))} aria-label={`Remove charge ${index + 1}`}>Remove</Button>}>
        <Form layout="vertical" component={false}><Row gutter={[16, 0]}>
          <Col xs={24} md={12}><Form.Item label="Charge name" htmlFor={`charge-name-${charge.id}`}><Input id={`charge-name-${charge.id}`} value={charge.label} onChange={e => updateCharge({ label: e.target.value })}/></Form.Item></Col>
          <Col xs={24} md={12}><Form.Item label="Application" htmlFor={`charge-application-${charge.id}`}><Select id={`charge-application-${charge.id}`} disabled={unknown || mutation.isPending} value={charge.application} options={[{ value: 'automatic', label: 'Automatic' }, { value: 'optional', label: 'Cashier selects' }]} onChange={value => updateCharge({ application: value })}/></Form.Item></Col>
          <Col xs={24} md={12}><Form.Item label="Charge type" htmlFor={`charge-kind-${charge.id}`}><Select id={`charge-kind-${charge.id}`} disabled={unknown || mutation.isPending} value={charge.kind} options={[{ value: 'fixed', label: 'Fixed amount' }, { value: 'percentage', label: 'Percent of net merchandise' }]} onChange={value => updateCharge({ kind: value, value: '' })}/></Form.Item></Col>
          <Col xs={24} md={12}><Form.Item label={charge.kind === 'fixed' ? `Amount (${currencyCode})` : 'Rate percent'} htmlFor={`charge-value-${charge.id}`} validateStatus={invalidValue ? 'error' : undefined} help={invalidValue ? <span id={`charge-value-error-${charge.id}`}>{charge.kind === 'percentage' ? 'Enter a positive rate up to 100, with up to four decimals and no trailing zeros.' : `Enter a positive amount with at most ${scale} decimal places.`}</span> : undefined}><Input id={`charge-value-${charge.id}`} aria-invalid={invalidValue} aria-describedby={invalidValue ? `charge-value-error-${charge.id}` : undefined} inputMode="decimal" value={charge.value} onChange={e => updateCharge({ value: e.target.value })}/></Form.Item></Col>
        </Row></Form>
      </Card>;
    })}
    <Button disabled={charges.length >= 8} onClick={() => setCharges(current => [...current, { id: crypto.randomUUID(), label: '', application: 'automatic', kind: 'fixed', value: '' }])}>Add charge</Button>
    <Checkbox checked={confirmed} onChange={e => setConfirmed(e.target.checked)}>I confirm these settings{taxes.length === 0 ? ', including no taxes' : ''}{charges.length === 0 ? ', including no charges' : ''}.</Checkbox>
    <label>Reason for configuration<Input value={note} onChange={e => setNote(e.target.value)}/></label>
    </Space>
    </fieldset>
    <Typography.Text type="secondary">To save, confirm the policy, provide a reason, and complete each tax and charge name and valid amount or rate.</Typography.Text>
    {error && <Alert type="error" message={error}/>}
    {unknown && <Alert type="warning" message="The update could not be confirmed. Retry the original settings or check the saved policy; if it differs, ask an administrator to review it." action={<Space><Button disabled={!original} loading={mutation.isPending} onClick={() => { if (original) mutation.mutate(original); }}>Retry original</Button><Button onClick={() => void (async () => { try { const response = await request('billing/policy'); if (typeof response !== 'object' || response === null || !('data' in response) || typeof response.data !== 'object' || response.data === null) return; const policy = response.data; if (!submitted || !('status' in policy) || policy.status !== 'configured' || !('currencyCode' in policy) || policy.currencyCode !== submitted.currencyCode || !('scale' in policy) || policy.scale !== submitted.scale || !('rounding' in policy) || policy.rounding !== 'halfUp' || !('charges' in policy) || !Array.isArray(policy.charges) || !('taxes' in policy) || !Array.isArray(policy.taxes)) return; if (canonical(policy.taxes) === canonical(submitted.taxes) && canonical(policy.charges) === canonical(submitted.charges)) { setUnknown(false); await client.invalidateQueries({ queryKey: ['cashier-billing-policy'] }); } } catch { /* Keep the outcome unknown until readback succeeds. */ } })()}>Check saved policy</Button></Space>}/>}
    <Button type="primary" loading={mutation.isPending} disabled={unknown || !confirmed || !note.trim() || taxes.some(tax => !tax.label.trim() || !validRate.test(tax.ratePercent)) || charges.some(charge => !charge.label.trim() || (charge.kind === 'fixed' ? !parseCash(charge.value, scale) || parseCash(charge.value, scale) === '0' : !validRate.test(charge.value) || Number(charge.value) === 0))} onClick={() => { const body = { expectedRevision: revision, status: 'configured', ...payload(), rounding: 'halfUp', configurationNote: note.trim() }; setError(''); setSubmitted(payload()); setOriginal(body); mutation.mutate(body); }}>Save billing settings</Button>
  </Space>;
}
