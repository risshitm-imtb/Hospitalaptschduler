import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useToast } from '../../components/Toast';
import { Async, Button, DepartmentIcon, Detail, Dialog, DialogActions, FormError, ICONS, PageHeader, TextArea, TextField, Toggle } from '../../components/ui';
import { useAction, useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import { api } from '../../services/api';
import type { Department } from '../../types';
import { plural } from '../../utils/format';

const NAMES: Record<string, string> = { stethoscope: 'Stethoscope', heart: 'Heart', bone: 'Bone', sparkles: 'Skin', baby: 'Baby', brain: 'Brain', ear: 'Ear', eye: 'Eye', activity: 'Pulse' };

export function AdminDepartments() {
  useTitle('Departments');
  const q = useApi<Department[]>('/admin/departments'), [edit, setEdit] = useState<Department | 'new' | null>(null);
  return (
    <>
      <PageHeader title="Departments" intro="Each department sets its own visit length, booking rules and questions." action={<Button onClick={() => setEdit('new')}><Plus className="size-5" aria-hidden />Add department</Button>} />
      <Async q={q}>{list => <ul className="border-b border-line">{list.map(d => (
        <li key={d.id} className="grid gap-5 border-t border-line py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_auto]">
          <div className="flex gap-4"><DepartmentIcon name={d.icon} className="mt-1 size-6 shrink-0 text-primary" /><div><h2 className="text-lg">{d.name}</h2><p className="text-sm text-muted">{d.about}</p><p className="mt-1 text-sm">{plural(d.doctors, 'doctor')}{!d.active && ', closed for booking'}</p></div></div>
          <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4"><Detail label="Visit">{d.duration_min} min</Detail><Detail label="Gap between">{d.gap_min} min</Detail><Detail label="Notice">{plural(d.notice_hours, 'hour')}</Detail><Detail label="Booked">{d.needs_approval ? 'After approval' : 'At once'}</Detail>{d.question && <div className="col-span-2 sm:col-span-4"><Detail label="Question for patients">{d.question}</Detail></div>}</dl>
          <Button look="secondary" small className="self-start justify-self-start" aria-label={`Edit ${d.name}`} onClick={() => setEdit(d)}>Edit</Button></li>))}</ul>}</Async>
      {edit && <DepartmentDialog d={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); void q.reload(); }} />}
    </>
  );
}

function DepartmentDialog({ d, onClose, onDone }: { d: Department | null; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ name: d?.name ?? '', about: d?.about ?? '', duration_min: String(d?.duration_min ?? 20), gap_min: String(d?.gap_min ?? 0), notice_hours: String(d?.notice_hours ?? 2), window_days: String(d?.window_days ?? 30), question: d?.question ?? '', preparation: d?.preparation ?? '' });
  const [icon, setIcon] = useState(d?.icon ?? 'activity'), [approval, setApproval] = useState(d?.needs_approval ?? false), [active, setActive] = useState(d?.active ?? true), act = useAction(), toast = useToast();
  const bind = (k: keyof typeof f) => ({ value: f[k], onChange: (v: string) => setF(o => ({ ...o, [k]: v })), error: act.fields[k] }), num = (v: string) => v.trim() ? Number(v) : undefined;
  const save = () => act.run(async () => { await api(d ? `/admin/departments/${d.id}` : '/admin/departments', d ? 'PUT' : 'POST', { ...f, icon, needs_approval: approval, active, duration_min: num(f.duration_min), gap_min: num(f.gap_min), notice_hours: num(f.notice_hours), window_days: num(f.window_days) }); toast('Department saved.'); onDone(); });
  return (
    <Dialog open onClose={onClose} title={d ? `Edit ${d.name}` : 'Add a department'} wide><form noValidate onSubmit={e => { e.preventDefault(); void save(); }} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2"><TextField label="Name" {...bind('name')} /><TextField label="Short description" {...bind('about')} /></div>
      <fieldset><legend className="mb-1.5 text-sm font-medium">Icon</legend><div className="flex flex-wrap gap-2">{Object.keys(ICONS).map(k => <button key={k} type="button" aria-label={NAMES[k]} aria-pressed={icon === k} onClick={() => setIcon(k)} className={`grid size-12 place-items-center rounded-md border transition-colors ${icon === k ? 'border-primary bg-primary text-white' : 'border-line text-primary hover:border-primary'}`}><DepartmentIcon name={k} /></button>)}</div></fieldset>
      <div className="grid gap-5 sm:grid-cols-2"><TextField label="Visit length, in minutes" type="number" {...bind('duration_min')} /><TextField label="Gap between visits, in minutes" type="number" {...bind('gap_min')} /><TextField label="Notice needed, in hours" type="number" {...bind('notice_hours')} /><TextField label="Book up to, in days ahead" type="number" {...bind('window_days')} /></div>
      <TextField label="Question patients must answer" optional {...bind('question')} /><TextArea label="How patients should prepare" optional {...bind('preparation')} />
      <Toggle label="Staff confirm each request" hint="When off, visits are booked at once." checked={approval} onChange={setApproval} /><Toggle label="Open for booking" checked={active} onChange={setActive} />
      {d && <p className="text-sm text-muted">Changes affect new bookings only. Booked visits keep their time and length.</p>}
      <FormError>{act.error}</FormError><DialogActions><Button look="secondary" onClick={onClose}>Close without saving</Button><Button type="submit" busy={act.busy}>Save department</Button></DialogActions></form></Dialog>
  );
}
