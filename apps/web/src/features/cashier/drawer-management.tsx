import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useBlocker } from '@tanstack/react-router';
import { Alert, Button, Card, Drawer, Form, Input, Modal, Space, Table, Typography } from 'antd';
import { HttpRequestError, write } from '../../shared/api/http-client';
import { ClosePolicySettings } from './settings-screen';
import { drawers, type Drawer as CashDrawer } from './settlement-api';

type Pending = { path: string; method: 'POST' | 'PUT'; body: { label: string; retryKey: string; expectedLabel?: string } };

export function DrawerManagement({ onBack }: { onBack: () => void }) {
  const client = useQueryClient();
  const list = useQuery({ queryKey: ['cashier-drawers'], queryFn: drawers });
  const [form] = Form.useForm<{ label: string }>();
  const [editing, setEditing] = useState<CashDrawer | null>();
  const [pending, setPending] = useState<Pending>();
  const [uncertain, setUncertain] = useState(false);
  const [message, setMessage] = useState('');
  const [dirty, setDirty] = useState(false);
  const open = editing !== undefined;
  useBlocker({ shouldBlockFn: () => (dirty || !!pending) && !window.confirm(pending ? 'The result may be unknown. Leaving loses retry information. Leave anyway?' : 'Discard the unsaved drawer name?'), enableBeforeUnload: dirty || !!pending });
  const mutation = useMutation({ mutationFn: async (action: Pending) => {
    const response = await write(action.path, action.method, action.body);
    if (typeof response !== 'object' || response === null || !('data' in response) || typeof response.data !== 'object' || response.data === null || !('id' in response.data) || typeof response.data.id !== 'string' || !('label' in response.data) || response.data.label !== action.body.label || (editing && response.data.id !== editing.id)) throw new Error('Unexpected drawer response');
    return response.data;
  },
    onSuccess: () => { setPending(undefined); setUncertain(false); setEditing(undefined); setDirty(false); setMessage('Drawer saved.'); void client.invalidateQueries({ queryKey: ['cashier-drawers'] }); },
    onError: error => {
      if (!uncertain && error instanceof HttpRequestError && error.status >= 400 && error.status < 500 && error.status !== 408 && error.status !== 429) {
        setPending(undefined);
        const problem = error.problem;
        const code = typeof problem === 'object' && problem !== null && 'code' in problem ? problem.code : undefined;
        setMessage(code === 'DRAWER_EXISTS' ? 'That drawer name already exists. Choose another name.' : code === 'STALE_DRAWER' ? 'This drawer changed. Close this form, refresh the list, and review the current name.' : 'The drawer could not be saved. Check the name and try again.');
        void list.refetch();
      } else { setUncertain(true); setMessage('The result is unknown. Retry the same request before making another change.'); }
    },
  });
  function start(row: CashDrawer | null) { setEditing(row); setMessage(''); setDirty(false); form.setFieldsValue({ label: row?.label ?? '' }); }
  function close() {
    if (pending || mutation.isPending) return;
    if (dirty) { Modal.confirm({ title: 'Discard unsaved drawer name?', okText: 'Discard', cancelText: 'Keep editing', onOk: () => { setEditing(undefined); setDirty(false); setMessage(''); } }); return; }
    setEditing(undefined); setMessage('');
  }
  function save(values: { label: string }) {
    const label = values.label.trim();
    const action: Pending = editing ? { path: `cash-drawers/${editing.id}`, method: 'PUT', body: { label, expectedLabel: editing.label, retryKey: crypto.randomUUID() } } : { path: 'cash-drawers', method: 'POST', body: { label, retryKey: crypto.randomUUID() } };
    setMessage(''); setPending(action); setUncertain(false); mutation.mutate(action);
  }
  return <div className="access-page menu-page">
    <header className="access-header"><span className="brand-mark" aria-hidden="true">s</span><span>Restaurant workspace</span></header>
    <main style={{ maxWidth: 1200, margin: '0 auto', padding: '32px 24px' }}><Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Button onClick={onBack}>Back to settings</Button>
      <div><Typography.Title level={2}>Cash drawers</Typography.Title><Typography.Paragraph type="secondary">Manage the drawers available for cashier shifts.</Typography.Paragraph></div>
      {!open && message && <Alert type="success" message={message}/>}
      {list.isError && <Alert type="error" message="Could not load cash drawers." action={<Button onClick={() => void list.refetch()}>Retry</Button>}/>}
      <ClosePolicySettings/>
      <Card title="Cash drawers" extra={<Button type="primary" disabled={list.isFetching || list.isError || !!pending} onClick={() => start(null)}>Add drawer</Button>}>
        <Table rowKey="id" loading={list.isLoading} dataSource={list.data ?? []} pagination={false} locale={{ emptyText: 'No cash drawers yet. Add a drawer to get started.' }} columns={[
          { title: 'Name', dataIndex: 'label', key: 'label' },
          { title: '', key: 'edit', render: (_: unknown, row: CashDrawer) => <Button disabled={list.isFetching || list.isError || !!pending} onClick={() => start(row)}>Edit</Button> },
        ]}/>
      </Card>
    </Space></main>
    <Drawer rootClassName="menu-drawer" title={editing ? 'Edit cash drawer' : 'Add cash drawer'} open={open} onClose={close} closable={!pending} mask={{ closable: !pending }} width="min(680px, 100%)" footer={<Space style={{ display: 'flex', justifyContent: 'flex-end' }}><Button disabled={!!pending} onClick={close}>Cancel</Button><Button type="primary" htmlType="submit" form="cash-drawer-form" loading={mutation.isPending} disabled={!!pending}>Save</Button></Space>}>
      {message && <Alert type={uncertain ? 'warning' : 'error'} message={message} action={pending && uncertain ? <Button loading={mutation.isPending} onClick={() => mutation.mutate(pending)}>Retry same request</Button> : undefined} />}
      <Form id="cash-drawer-form" form={form} layout="vertical" onValuesChange={() => setDirty(true)} onFinish={save} onFinishFailed={({ errorFields }) => { if (errorFields[0]) form.scrollToField(errorFields[0].name, { focus: true }); }}>
        <Form.Item label="Drawer name" name="label" rules={[{ required: true, whitespace: true, message: 'Enter a drawer name.' }, { max: 120, message: 'Use at most 120 characters.' }]}><Input disabled={!!pending} autoComplete="off" /></Form.Item>
      </Form>
    </Drawer>
  </div>;
}
