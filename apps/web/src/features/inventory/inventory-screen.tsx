import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useBlocker } from '@tanstack/react-router';
import { Alert, Button, Card, Col, ConfigProvider, Drawer, Form, Input, Row, Select, Space, Table, Typography } from 'antd';
import { HttpRequestError } from '../../shared/api/http-client';
import { useSession } from '../../app/app';
import { itemDetail, items, movements, submit, type Action, type Item, type Movement } from './inventory-api';
import { reauthenticate } from './reauthenticate';
import { problemCode, staleCount } from './recovery';

type Mode = 'item' | 'package' | 'receipt' | 'waste' | 'count';
type Fields = { name: string; unit: string; openingQuantity: string; label: string; baseQuantity: string; quantity: string; reason: string; packageId?: string; packageCount?: string };
const decimal = /^\d{1,12}(?:\.\d{1,3})?$/;
const quantityRules = [{ required: true, message: 'Enter a quantity.' }, { pattern: decimal, message: 'Use up to 12 digits and 3 decimal places.' }];

export function InventoryScreen({ onBack }: { onBack: () => void }) {
  const client = useQueryClient();
  const detailTrigger = useRef<HTMLButtonElement | HTMLAnchorElement | null>(null);
  const { account, refresh: refreshSession } = useSession();
  const [selected, setSelected] = useState<string>();
  const [lastSelected, setLastSelected] = useState<string>();
  const [cursor, setCursor] = useState<string>();
  const [historyCursor, setHistoryCursor] = useState<string>();
  const [mode, setMode] = useState<Mode>();
  const [countRevision, setCountRevision] = useState('');
  const [pending, setPending] = useState<Action>();
  const [uncertain, setUncertain] = useState(false);
  const [saving, setSaving] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [showSignIn, setShowSignIn] = useState(false);
  const [mustSignIn, setMustSignIn] = useState(false);
  const [signInMessage, setSignInMessage] = useState('');
  const [signInForm] = Form.useForm<{ username: string; password: string }>();
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [dirty, setDirty] = useState(false);
  const [form] = Form.useForm<Fields>();
  const readsAllowed = !showSignIn && !mustSignIn;
  const list = useQuery({ queryKey: ['inventory', 'items', cursor], queryFn: () => items(cursor), enabled: readsAllowed, refetchOnMount: 'always' });
  const detail = useQuery({ queryKey: ['inventory', 'item', selected], queryFn: () => itemDetail(selected!), enabled: !!selected && readsAllowed, refetchOnMount: 'always' });
  const history = useQuery({ queryKey: ['inventory', 'history', selected, historyCursor], queryFn: () => movements(selected!, historyCursor), enabled: !!selected && readsAllowed });
  const item = detail.isError ? undefined : detail.data;
  const packageId = Form.useWatch('packageId', form);
  useBlocker({ shouldBlockFn: () => mustSignIn || ((dirty || !!pending) && !window.confirm(pending ? 'The result may be unknown. Leaving loses the safe retry. Leave anyway?' : 'Discard the unsaved changes?')), enableBeforeUnload: dirty || !!pending || mustSignIn });
  function open(next: Mode) { if (next === 'count') setCountRevision(item?.revision ?? ''); setMode(next); setDirty(false); setMessage(''); setNotice(''); form.resetFields(); }
  function close() { if (saving || pending) return; if (dirty && !window.confirm('Discard the unsaved changes?')) return; setMode(undefined); setDirty(false); setMessage(''); }
  async function run(action: Action) {
    setSaving(true); setMessage('');
    try {
      await submit(action); setPending(undefined); setUncertain(false); setShowSignIn(false); setMustSignIn(false); setMode(undefined); setDirty(false); setNotice('Saved.');
      await client.invalidateQueries({ queryKey: ['inventory'] });
    } catch (error) {
      if (staleCount(error)) {
        setPending(undefined); setUncertain(false); setShowSignIn(false); setMustSignIn(false); setMode(undefined); setDirty(false);
        setNotice('The balance changed. Refresh it, physically recount, and submit a new count.'); void client.invalidateQueries({ queryKey: ['inventory'] });
      } else if (!uncertain && error instanceof HttpRequestError && error.status >= 400 && error.status < 500 && error.status !== 408 && error.status !== 429) {
        setPending(undefined);
        const code = problemCode(error);
        setMessage(code === 'DUPLICATE_STOCK_ITEM' || code === 'DUPLICATE_STOCK_PACKAGE' ? 'That name already exists. Choose another.' : code === 'PACKAGE_LIMIT_REACHED' ? 'This item already has 50 packages.' : code === 'STOCK_BALANCE_OVERFLOW' ? 'This quantity exceeds the supported balance.' : error.status === 401 || error.status === 403 ? 'Your session or permission could not be confirmed.' : 'The request was not accepted. Check the details and try again.');
      } else { setUncertain(true); if (error instanceof HttpRequestError && (error.status === 401 || error.status === 403)) { setMustSignIn(true); setShowSignIn(true); } setMessage('The result is unknown. Retry the same request before making another change. If your session expired, sign in again here first.'); }
    } finally { setSaving(false); }
  }
  async function signInAgain(values: { username: string; password: string }) {
    setSigningIn(true); setMustSignIn(true); setSignInMessage('');
    try {
      await client.cancelQueries(); client.clear();
      await reauthenticate(account, values.username, values.password);
      setMustSignIn(false); setShowSignIn(false); setMessage('Signed in. Retry the same request to find out whether it was saved.');
    } catch (error) {
      setSignInMessage(error instanceof Error && error.message === 'identity-unavailable' ? 'Your original staff identity could not be confirmed. Keep this page open and ask an administrator for help.' : error instanceof Error && error.message === 'identity-mismatch' ? 'Sign in with the same staff account. Accounts requiring a password change cannot resume this request here.' : 'Sign-in could not be completed. Check your details and try again.');
    } finally { signInForm.resetFields(['password']); setSigningIn(false); }
  }
  function leaveAndCheckSession() {
    if (window.confirm('Leaving loses the safe retry. The stock change may already be saved. Check the item and history before submitting another change. Continue?')) void refreshSession();
  }
  function save(values: Fields) {
    if (!mode || (mode !== 'item' && !item)) return;
    let path = 'inventory/stock-items'; let body: object;
    if (mode === 'item') body = { name: values.name, unit: values.unit, openingQuantity: values.openingQuantity };
    else if (mode === 'package' && item) { path += `/${item.id}/packages`; body = { label: values.label, baseQuantity: values.baseQuantity }; }
    else if (item) {
      path += `/${item.id}/movements`;
      if (mode === 'receipt') body = values.packageId ? { type: 'receipt', packageId: values.packageId, packageCount: values.packageCount } : { type: 'receipt', quantity: values.quantity };
      else if (mode === 'waste') body = { type: 'waste', quantity: values.quantity, reason: values.reason };
      else body = { type: 'count', quantity: values.quantity, reason: values.reason, expectedRevision: countRevision };
    } else return;
    const action = { path, body, key: crypto.randomUUID() }; setPending(action); setUncertain(false); void run(action);
  }
  const title = mode === 'item' ? 'Add stock item' : mode === 'package' ? 'Add purchase package' : mode === 'receipt' ? 'Receive stock' : mode === 'waste' ? 'Record waste' : 'Record physical count';
  return <ConfigProvider theme={{ token: { fontSize: 16, controlHeight: 48, colorBorder: '#767676', colorError: '#a82325', colorTextDescription: '#595959', colorTextPlaceholder: '#666666' } }}><div className="access-page menu-page inventory-page"><header className="access-header"><span className="brand-mark" aria-hidden="true">s</span><span>Restaurant workspace</span></header><main style={{ maxWidth: 1200, margin: '0 auto', padding: '32px 24px' }}><Space direction="vertical" size="large" style={{ width: '100%' }}>
    <Button onClick={onBack}>Back to workspace</Button><div><Typography.Title level={2}>Inventory</Typography.Title><Typography.Paragraph type="secondary">Manage stock items and record manual movements.</Typography.Paragraph></div>
    {notice && <Alert type="info" message={notice} showIcon/>}
    {list.isError && <Alert type="error" message="Stock items could not be loaded." action={<Button onClick={() => void list.refetch()}>Retry</Button>}/>}
    <Card title="Stock items" extra={<Space><Button onClick={() => void list.refetch()}>Refresh</Button><Button type="primary" disabled={list.isError || list.isLoading} onClick={() => open('item')}>Add item</Button></Space>}>
      <Table<Item> rowKey="id" loading={list.isLoading} dataSource={list.isError ? [] : list.data?.rows ?? []} pagination={false} locale={{ emptyText: 'No stock items on this page.' }} columns={[{ title: 'Item', dataIndex: 'name' }, { title: 'Balance', render: (_, row) => `${row.balance} ${row.unit}${row.negativeBalance ? ' — negative' : ''}` }, { title: '', render: (_, row) => <Button ref={row.id === lastSelected ? detailTrigger : undefined} onClick={() => { setLastSelected(row.id); setSelected(row.id); setHistoryCursor(undefined); setNotice(''); }}>View {row.name}</Button> }]}/>
      <Space style={{ marginTop: 16 }}><Button disabled={!cursor} onClick={() => setCursor(undefined)}>First page</Button><Button disabled={!list.data?.next} onClick={() => setCursor(list.data?.next ?? undefined)}>Next page</Button></Space>
    </Card>
    <Drawer rootClassName="inventory-drawer" title={item ? `${item.name} — ${item.balance} ${item.unit}` : 'Stock item'} open={!!selected} onClose={() => { setSelected(undefined); setHistoryCursor(undefined); }} afterOpenChange={open => { if (!open) detailTrigger.current?.focus(); }} width="min(900px, 100%)">
      {detail.isError && <Alert type="error" message="The item could not be loaded." action={<Button onClick={() => void detail.refetch()}>Retry</Button>}/>}
      {item && <Space direction="vertical" style={{ width: '100%' }}><Button onClick={() => void detail.refetch()}>Refresh balance</Button>{item.negativeBalance && <Alert type="warning" message="Recorded stock is negative." showIcon/>}<Space wrap><Button onClick={() => open('receipt')}>Receive stock</Button><Button onClick={() => open('waste')}>Record waste</Button><Button onClick={() => open('count')}>Physical count</Button><Button onClick={() => open('package')}>Add package</Button></Space>
      <Typography.Text>Packages: {item.packages.length ? item.packages.map(p => `${p.label} (${p.baseQuantity} ${item.unit})`).join(', ') : 'None defined'}</Typography.Text>
      <Typography.Title level={4}>Movement history</Typography.Title>{history.isError && <Alert type="error" message="Movement history could not be loaded." action={<Button onClick={() => void history.refetch()}>Retry</Button>}/>}
      <Table<Movement> rowKey="id" loading={history.isLoading} dataSource={history.isError ? [] : history.data?.rows ?? []} pagination={false} columns={[{ title: 'When', dataIndex: 'createdAt' }, { title: 'Type', dataIndex: 'type' }, { title: 'Change', dataIndex: 'delta' }, { title: 'Balance', dataIndex: 'balanceAfter' }, { title: 'Details', render: (_, row) => [row.reason, row.package ? `${row.package.count} × ${row.package.label} (${row.package.baseQuantity})` : null, `Staff: ${row.actorId}`].filter(Boolean).join(' · ') }]}/>
      <Space><Button disabled={!historyCursor} onClick={() => setHistoryCursor(undefined)}>First page</Button><Button disabled={!history.data?.next} onClick={() => setHistoryCursor(history.data?.next ?? undefined)}>Next page</Button></Space></Space>}
    </Drawer>
  </Space></main>
  <Drawer rootClassName="inventory-drawer" title={title} open={!!mode} onClose={close} closable={!pending} mask={{ closable: !pending }} zIndex={1100} width="min(680px, 100%)" footer={<Space style={{ display: 'flex', justifyContent: 'flex-end' }}><Button disabled={!!pending || saving} onClick={close}>Cancel</Button><Button type="primary" htmlType="submit" form="inventory-form" loading={saving} disabled={!!pending}>Save</Button></Space>}>
    {message && <Alert type={uncertain ? 'warning' : 'error'} message={message} action={uncertain && pending && !showSignIn ? <Space wrap><Button loading={saving} onClick={() => void run(pending)}>Retry same request</Button><Button disabled={saving} onClick={() => setShowSignIn(true)}>Sign in again</Button></Space> : undefined}/>}
    {uncertain && showSignIn && <><Typography.Title level={5}>Sign in again</Typography.Title><Typography.Paragraph>Use the same staff account. Your pending change stays on this page.</Typography.Paragraph>{signInMessage && <Alert type="error" message={signInMessage} showIcon/>}<Form form={signInForm} layout="vertical" onFinish={signInAgain} onFinishFailed={({ errorFields }) => { if (errorFields[0]) signInForm.scrollToField(errorFields[0].name, { focus: true }); }} autoComplete="on"><Form.Item name="username" label="Username" rules={[{ required: true }]}><Input autoComplete="username"/></Form.Item><Form.Item name="password" label="Password" rules={[{ required: true }]}><Input.Password autoComplete="current-password" visibilityToggle={false}/></Form.Item><Space wrap><Button type="primary" htmlType="submit" loading={signingIn}>Sign in</Button>{!mustSignIn ? <Button disabled={signingIn} onClick={() => setShowSignIn(false)}>Back to retry</Button> : <Button disabled={signingIn} onClick={leaveAndCheckSession}>Leave and check session</Button>}</Space></Form></>}
    {mode === 'count' && <Alert type="info" message={`Physically count ${item?.name ?? 'this item'} now. If its balance changes before saving, you will need to recount.`}/>}
    <Form<Fields> id="inventory-form" form={form} layout="vertical" disabled={!!pending || saving} onValuesChange={() => setDirty(true)} onFinish={save} onFinishFailed={({ errorFields }) => { if (errorFields[0]) form.scrollToField(errorFields[0].name, { focus: true }); }}>
      {mode === 'item' && <><Form.Item label="Item name" name="name" rules={[{ required: true, whitespace: true }, { max: 120 }]}><Input/></Form.Item><Row gutter={16}><Col xs={24} sm={10}><Form.Item label="Base unit" name="unit" rules={[{ required: true }]}><Select options={['g','kg','ml','l','each'].map(value => ({ value, label: value }))}/></Form.Item></Col><Col xs={24} sm={14}><Form.Item label="Opening quantity" name="openingQuantity" rules={quantityRules}><Input inputMode="decimal"/></Form.Item></Col></Row></>}
      {mode === 'package' && <Row gutter={16}><Col xs={24} sm={14}><Form.Item label="Package label" name="label" rules={[{ required: true, whitespace: true }, { max: 80 }]}><Input/></Form.Item></Col><Col xs={24} sm={10}><Form.Item label={`Base quantity per package (${item?.unit ?? ''})`} name="baseQuantity" rules={quantityRules}><Input inputMode="decimal"/></Form.Item></Col></Row>}
      {mode === 'receipt' && <Form.Item label="Purchase package (optional)" name="packageId"><Select placeholder="Enter base units" options={[{ value: '', label: 'Enter base units' }, ...(item?.packages.map(p => ({ value: p.id, label: `${p.label} (${p.baseQuantity} ${item.unit})` })) ?? [])]}/></Form.Item>}
      {(mode === 'receipt' || mode === 'waste' || mode === 'count') && (mode === 'receipt' && packageId ? <Form.Item label="Number of packages" name="packageCount" rules={[{ required: true }, { pattern: /^\d{1,12}$/, message: 'Enter a whole number.' }]}><Input inputMode="numeric"/></Form.Item> : <Form.Item label={`Quantity (${item?.unit ?? ''})`} name="quantity" rules={quantityRules}><Input inputMode="decimal"/></Form.Item>)}
      {(mode === 'waste' || mode === 'count') && <Form.Item label="Reason" name="reason" rules={[{ required: true, whitespace: true }, { max: 500 }]}><Input.TextArea/></Form.Item>}
    </Form>
  </Drawer></div></ConfigProvider>;
}
