import { useState } from 'react';
import { ScrollText } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../components/Toast';
import { Async, Button, Dialog, DialogActions, Empty, FormError, PageHeader, TextArea, TextField, Toggle } from '../../components/ui';
import { useAction, useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import { api } from '../../services/api';
import type { LogEntry } from '../../types';
import { plural, stamp } from '../../utils/format';

export function ActivityLog() {
  useTitle('Activity log');
  const q = useApi<LogEntry[]>('/admin/audit');
  return <><PageHeader title="Activity log" intro="Who opened or changed sensitive records. The latest 200 entries, which cannot be edited here." /><Async q={q}>{list => list.length ? <ul className="divide-y divide-line border-y border-line">{list.map(l => <li key={l.id} className="grid gap-x-6 py-3.5 md:grid-cols-[10rem_minmax(0,1fr)_minmax(0,1.4fr)]"><span className="tabular text-sm text-muted">{stamp(l.created_at)}</span><span className="font-medium">{l.actor_name ?? 'Former user'}</span><span>{l.action}{l.patient_name && `, ${l.patient_name}`}{l.detail && <span className="block text-sm break-words text-muted">{l.detail}</span>}</span></li>)}</ul> : <Empty icon={ScrollText} title="Nothing logged yet" />}</Async></>;
}

export function PortalSettings() {
  useTitle('Portal settings');
  const { online, checkStatus } = useAuth(), act = useAction(), toast = useToast(), [ask, setAsk] = useState(false);
  const setOnline = (v: boolean) => act.run(async () => { await api('/admin/portal', 'PUT', { online: v }); await checkStatus(); setAsk(false); toast(v ? 'Online services are back.' : 'Online services are paused for patients.'); });
  const send = useAction(), [f, setF] = useState({ title: '', body: '' });
  return (
    <div className="max-w-3xl"><PageHeader title="Portal settings" />
      <section className="border-t border-line py-8"><Toggle label="Online services for patients" hint="When off, patients see emergency information in place of booking. Doctors and administrators keep working." checked={online} disabled={act.busy} onChange={v => v ? void setOnline(true) : setAsk(true)} /><div className="mt-4"><FormError>{act.error}</FormError></div><p className="mt-4 text-sm text-muted">Emergency care never depends on this. The <a href="/emergency.html" className="link">emergency page</a> is separate and always available.</p></section>
      <section className="border-t border-line py-8"><h2 className="mb-1 text-xl">Send an announcement</h2><p className="mb-5 text-muted">Goes to every patient’s notifications.</p>
        <form noValidate className="space-y-5" onSubmit={e => { e.preventDefault(); void send.run(async () => { const r = await api<{ sent: number }>('/admin/announcements', 'POST', f); setF({ title: '', body: '' }); toast(`Sent to ${plural(r.sent, 'patient')}.`); }); }}><TextField label="Title" maxLength={100} value={f.title} onChange={title => setF({ ...f, title })} error={send.fields.title} /><TextArea label="Message" maxLength={500} value={f.body} onChange={body => setF({ ...f, body })} error={send.fields.body} /><FormError>{!Object.keys(send.fields).length && send.error}</FormError><Button type="submit" busy={send.busy}>Send to all patients</Button></form></section>
      <Dialog open={ask} onClose={() => setAsk(false)} title="Pause online services?"><p>Patients will not be able to book, change or read visits until you turn this back on. Booked visits still stand.</p><DialogActions><Button look="secondary" onClick={() => setAsk(false)}>Keep running</Button><Button look="danger" busy={act.busy} onClick={() => void setOnline(false)}>Pause services</Button></DialogActions></Dialog>
    </div>
  );
}
