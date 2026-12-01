import { useCallback, useEffect, useState } from 'react';
import { useBlocker } from '@tanstack/react-router';
import { Alert, Button, InputNumber, Radio, Space, Spin, Typography } from 'antd';
import { AccessLayout } from '../../app/app';
import { HttpRequestError, request, write } from '../../shared/api/http-client';

type Setting = { idleMinutes: number | null };
function setting(value: unknown): Setting {
  if (typeof value !== 'object' || value === null || !('data' in value) || typeof value.data !== 'object' || value.data === null || !('idleMinutes' in value.data)) throw new Error('Unexpected settings');
  const minutes = value.data.idleMinutes;
  if (minutes !== null && (typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes < 1 || minutes > 720)) throw new Error('Unexpected settings');
  return { idleMinutes: minutes };
}
export function SessionSettings({ onBack }: { onBack: () => void }) {
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [minutes, setMinutes] = useState<number | null>(30);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  useBlocker({ shouldBlockFn: () => busy, enableBeforeUnload: busy });
  const load = useCallback(async () => {
    setBusy(true); setMessage(''); setFailed(false);
    try {
      const current = setting(await request('business/session-settings'));
      setEnabled(current.idleMinutes !== null); setMinutes(current.idleMinutes ?? 30); setLoaded(true); setUncertain(false);
    } catch { setFailed(true); setMessage('Could not load session settings. Try again.'); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function save() {
    if (enabled && (minutes === null || !Number.isInteger(minutes) || minutes < 1 || minutes > 720)) { setFailed(true); setMessage('Enter a whole number from 1 to 720 minutes.'); return; }
    setBusy(true); setMessage(''); setFailed(false);
    try {
      const current = setting(await write('business/session-settings', 'PUT', { idleMinutes: enabled ? minutes : null }));
      setEnabled(current.idleMinutes !== null); setMinutes(current.idleMinutes ?? 30); setMessage('Session settings saved.');
    } catch (error) {
      setFailed(true);
      if (error instanceof HttpRequestError && error.status >= 400 && error.status < 500 && error.status !== 408) setMessage('The settings were not saved. Check your access and the entered time, then try again.');
      else { setUncertain(true); setMessage('The save may have completed. Reload settings to check the current value before trying again.'); }
    }
    finally { setBusy(false); }
  }
  return <AccessLayout><Space direction="vertical" size="middle" style={{ width: '100%', fontSize: 16 }}>
    <Button size="large" style={{ minHeight: 48 }} onClick={onBack} disabled={busy}>Back to workspace</Button>
    <Typography.Title level={2}>Session settings</Typography.Title>
    <Typography.Paragraph>Choose when staff are signed out after inactivity. A shorter time may sign out inactive staff on their next action. All sessions end after 12 hours, even when inactivity sign-out is off.</Typography.Paragraph>
    <Alert type="warning" showIcon title="Shared terminal risk" description="A longer timeout, or turning inactivity sign-out off, leaves an unattended signed-in terminal accessible for longer. Staff should sign out when leaving it." />
    {message && <Alert type={failed ? 'error' : 'success'} showIcon title={message}/>}
    {busy && !loaded ? <Spin/> : loaded ? <>
      <Radio.Group aria-label="Inactivity sign-out" value={enabled ? 'on' : 'off'} onChange={event => { setEnabled(event.target.value === 'on'); if (!uncertain) setMessage(''); }} disabled={busy}>
        <Space direction="vertical"><Radio value="on">Sign out after inactivity</Radio><Radio value="off">Turn inactivity sign-out off</Radio></Space>
      </Radio.Group>
      {enabled && <label>Inactivity time (minutes)<br/><InputNumber aria-label="Inactivity time in minutes" size="large" min={1} max={720} precision={0} value={minutes} onChange={value => { setMinutes(value); if (!uncertain) setMessage(''); }} disabled={busy}/></label>}
      <Space><Button size="large" style={{ minHeight: 48 }} type="primary" onClick={() => void save()} loading={busy} disabled={uncertain}>Save settings</Button>{uncertain && <Button size="large" style={{ minHeight: 48 }} onClick={() => void load()} disabled={busy}>Reload saved settings</Button>}</Space>
    </> : <Button size="large" style={{ minHeight: 48 }} onClick={() => void load()} loading={busy}>Reload settings</Button>}
  </Space></AccessLayout>;
}
