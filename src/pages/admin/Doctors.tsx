import { useState } from 'react';
import { useParams } from 'react-router';
import { Plus } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { HoursEditor } from '../../components/HoursEditor';
import { Portrait } from '../../components/Portrait';
import { useToast } from '../../components/Toast';
import { Async, Button, Dialog, DialogActions, FormError, LinkButton, PageHeader, SelectField, TextArea, TextField, Toggle } from '../../components/ui';
import { useAction, useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import { api } from '../../services/api';
import type { Department, Doctor } from '../../types';
import { rupees, today } from '../../utils/format';

export function AdminDoctors() {
  useTitle('Doctors');
  const q = useApi<Doctor[]>('/admin/doctors'), [edit, setEdit] = useState<Doctor | 'new' | null>(null);
  return (
    <>
      <PageHeader title="Doctors" action={<Button onClick={() => setEdit('new')}><Plus className="size-5" aria-hidden />Add doctor</Button>} />
      <Async q={q}>{list => <ul className="card divide-y divide-line">{list.map(d => <li key={d.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 p-5"><Portrait name={d.name} look={d.portrait} className="w-12" /><div className="min-w-0 flex-1 basis-56"><p className="font-medium">{d.name}{!d.active && <span className="ml-2 rounded-full bg-line px-2.5 py-0.5 text-sm">Not taking bookings</span>}</p><p className="text-sm text-muted">{d.department_name}, {d.specialization}, {rupees(d.fee)}</p></div><div className="flex gap-2"><LinkButton to={`/admin/doctors/${d.id}`} look="secondary" small>Hours and leave</LinkButton><Button look="quiet" small aria-label={`Edit ${d.name}`} onClick={() => setEdit(d)}>Edit</Button></div></li>)}</ul>}</Async>
      {edit && <DoctorDialog d={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); void q.reload(); }} />}
    </>
  );
}
export function AdminDoctorHours() {
  const { id } = useParams(), q = useApi<Doctor[]>('/admin/doctors'), name = q.data?.find(d => d.id === +id!)?.name ?? 'Doctor';
  useTitle(name);
  return <div className="max-w-3xl"><PageHeader title={name} trail={[['/admin/doctors', 'Doctors']]} intro="Clinic hours and leave" /><HoursEditor base={`/admin/doctors/${Number(id) || 0}`} /></div>;
}

function DoctorDialog({ d, onClose, onDone }: { d: Doctor | null; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ name: d?.name ?? 'Dr. ', email: '', department_id: String(d?.department_id ?? ''), specialization: d?.specialization ?? '', qualifications: d?.qualifications ?? '', practising_since: String(d?.practising_since ?? ''), fee: String(d?.fee ?? ''), languages: d?.languages ?? '', bio: d?.bio ?? '' }), [active, setActive] = useState(d?.active ?? true);
  const departments = useApi<Department[]>('/admin/departments'), act = useAction(), toast = useToast(), { demo } = useAuth();
  const bind = (k: keyof typeof f) => ({ value: f[k], onChange: (v: string) => setF(o => ({ ...o, [k]: v })), error: act.fields[k] });
  const num = (v: string) => v.trim() ? Number(v) : undefined;
  const save = () => act.run(async () => {
    const { email, ...rest } = f, body = { ...rest, department_id: num(f.department_id), practising_since: num(f.practising_since), fee: num(f.fee), active };
    if (d) await api(`/admin/doctors/${d.id}`, 'PUT', body); else await api('/admin/doctors', 'POST', { ...body, email });
    toast(d ? 'Doctor saved.' : demo ? 'Doctor added. Their sign-in link is in data/outbox/outbox.txt.' : 'Doctor added.'); onDone();
  });
  return (
    <Dialog open onClose={onClose} title={d ? `Edit ${d.name}` : 'Add a doctor'} wide><form noValidate onSubmit={e => { e.preventDefault(); void save(); }}>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Name" {...bind('name')} />{!d && <TextField label="Email" type="email" hint="They choose their own password from a link." {...bind('email')} />}
        <SelectField label="Department" {...bind('department_id')}><option value="">Choose</option>{departments.data?.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</SelectField>
        <TextField label="Specialization" {...bind('specialization')} /><TextField label="Qualifications" {...bind('qualifications')} /><TextField label="Practising since" type="number" min={1950} max={+today().slice(0, 4)} {...bind('practising_since')} /><TextField label="Fee in rupees" type="number" min={0} {...bind('fee')} /><TextField label="Languages" {...bind('languages')} />
        <TextArea className="sm:col-span-2" label="Introduction" maxLength={600} {...bind('bio')} /><div className="sm:col-span-2"><Toggle label="Taking bookings" checked={active} onChange={setActive} /></div>
      </div>{!d && <p className="mt-5 text-sm text-muted">New doctors start with Monday to Friday, 9 am to 1 pm. You can change this under Hours and leave.</p>}
      <div className="mt-5"><FormError>{act.error}</FormError></div><DialogActions><Button look="secondary" onClick={onClose}>Close without saving</Button><Button type="submit" busy={act.busy}>{d ? 'Save doctor' : 'Add doctor'}</Button></DialogActions></form></Dialog>
  );
}
