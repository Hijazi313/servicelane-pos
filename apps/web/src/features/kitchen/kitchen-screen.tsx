import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Drawer, Space, Spin, Tag, Typography } from 'antd';
import { advanceTicket, getTicket, listTickets } from './kitchen-api';

export function KitchenScreen({ onBack }: { onBack: () => void }) {
  const client = useQueryClient();
  const [cursors, setCursors] = useState<string[]>([]);
  const [selected, setSelected] = useState<string>();
  const [message, setMessage] = useState<string>();
  const cursor = cursors.at(-1);
  const queue = useQuery({ queryKey: ['kitchen', 'queue', cursor], queryFn: () => listTickets(cursor) });
  const detail = useQuery({ queryKey: ['kitchen', 'ticket', selected], queryFn: () => getTicket(selected ?? ''), enabled: !!selected });
  const advance = useMutation({ mutationFn: advanceTicket, onSuccess: async ticket => {
    client.setQueryData(['kitchen', 'ticket', ticket.id], ticket);
    setMessage(`Order marked ${ticket.state}.`);
    await client.invalidateQueries({ queryKey: ['kitchen', 'queue'] });
  }, onError: async () => {
    setMessage('The update may not have completed or another staff member changed it. Refresh the order before trying again.');
    await client.invalidateQueries({ queryKey: ['kitchen'] });
  } });
  function refresh() { setCursors([]); void client.invalidateQueries({ queryKey: ['kitchen'] }); }
  return <div className="access-page cashier-page"><header className="access-header"><span className="brand-mark" aria-hidden="true">s</span><span>Restaurant workspace</span></header><main className="cashier-main">
    <div className="cashier-toolbar"><Button onClick={onBack}>Back to workspace</Button><Button onClick={refresh}>Refresh queue</Button></div>
    <Typography.Title level={2}>Kitchen queue</Typography.Title><Typography.Paragraph type="secondary">Open an order to see its items and update preparation. Ready orders remain here.</Typography.Paragraph>
    {queue.isLoading ? <Spin/> : queue.isError ? <Alert type="error" message="Could not load the queue. The page may have expired." action={<Button onClick={refresh}>Start again</Button>}/> : !queue.data?.tickets.length ? <p>No orders on this page.</p> : <Space direction="vertical" style={{ width: '100%' }}>{queue.data.tickets.map(ticket => <Card key={ticket.id} size="small"><Space wrap><Tag>{ticket.state.toUpperCase()}</Tag><Typography.Text>Sent {new Date(ticket.dispatchedAt).toLocaleString()}</Typography.Text><Typography.Text>Order #{ticket.orderNumber}</Typography.Text><Button onClick={() => { advance.reset(); setMessage(undefined); setSelected(ticket.id); }}>Open order</Button></Space></Card>)}</Space>}
    <Space style={{ marginTop: 16 }}><Button disabled={!cursors.length} onClick={() => setCursors(cursors.slice(0, -1))}>Previous</Button><Button disabled={!queue.data?.nextCursor} onClick={() => { if (queue.data?.nextCursor) setCursors([...cursors, queue.data.nextCursor]); }}>Next</Button></Space>
  </main><Drawer rootClassName="cashier-history" title="Kitchen order" open={!!selected} closable={!advance.isPending} maskClosable={!advance.isPending} keyboard={!advance.isPending} onClose={() => { if (!advance.isPending) { setSelected(undefined); advance.reset(); setMessage(undefined); } }} size="large">
    {message && <Alert showIcon type={advance.isError ? "warning" : "success"} message={message} style={{ marginBottom: 16 }}/>}
    {detail.isLoading ? <Spin/> : detail.isError ? <Alert type="error" message="Could not load this order." action={<Button onClick={() => void detail.refetch()}>Try again</Button>}/> : detail.data && <Space direction="vertical" style={{ width: '100%' }}>
      <Typography.Text>Order #{detail.data.orderNumber}</Typography.Text><Tag>{detail.data.state.toUpperCase()}</Tag>
      {detail.data.preparation.instructions && <Alert type="info" message={`Order instructions: ${detail.data.preparation.instructions}`}/>}
      {detail.data.preparation.lines.map(line => <Card key={line.position} size="small" title={`${line.quantity} × ${line.name}`}>
        {line.components.map((component, i) => <p key={i}>{component.itemName} {component.variantName} × {component.quantity * line.quantity}</p>)}
        {line.addOns.length > 0 && <p>Add-ons: {line.addOns.map(addOn => addOn.name).join(', ')}</p>}
        {line.choices.length > 0 && <p>Choices: {line.choices.map(choice => choice.name).join(', ')}</p>}
        {line.instructions && <p>Instructions: {line.instructions}</p>}
      </Card>)}
      {detail.data.state !== 'ready' && <Button type="primary" size="large" loading={advance.isPending} disabled={detail.isFetching || advance.isError} onClick={() => advance.mutate(detail.data)}>{detail.data.state === 'queued' ? 'Start preparing' : 'Mark ready'}</Button>}
      {advance.isError && <Button onClick={() => { advance.reset(); void detail.refetch(); }}>Refresh order</Button>}
    </Space>}
  </Drawer></div>;
}
