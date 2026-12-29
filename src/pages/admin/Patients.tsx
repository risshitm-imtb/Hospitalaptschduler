import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { ChevronRight, Lock, Search, UserSearch } from 'lucide-react';
import { SummaryView } from '../../components/SummaryView';
import { Async, Button, Detail, Empty, FormError, PageHeader, StatusBadge, TextArea } from '../../components/ui';
import { useAction, useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import { api } from '../../services/api';
import type { Appointment, Medical, Summary } from '../../types';
import { age, mediumDate, plural, time } from '../../utils/format';

type Entry = { id: number; name: string; email: string; phone: string; dob: string; visits: number; last_visit: string | null };
export function AdminPatients() {
  useTitle('Patients');
  const [params, setParams] = useSearchParams(), q = params.get('q') ?? '', [find, setFind] = useState(q);
  useEffect(() => { if (find === q) return; const t = setTimeout(() => setParams(find ? { q: find } : {}, { replace: true }), 300); return () => clearTimeout(t); }, [find]);
  const list = useApi<Entry[]>(`/admin/patients${q ? `?q=${encodeURIComponent(q)}` : ''}`);
  return (
    <>
      <PageHeader title="Patients" intro="Contact details and visit history. Medical records stay closed until you give a reason." />
      <label className="mb-5 block max-w-md"><span className="mb-1.5 block text-sm font-medium">Search by name, email or phone</span><span className="relative block"><Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" aria-hidden /><input type="search" value={find} onChange={e => setFind(e.target.value)} className="control pl-11" /></span></label>
      <Async q={list}>{rows => rows.length ? <><p role="status" className="mb-3 text-sm text-muted">{plural(rows.length, 'patient')}</p><ul className="card divide-y divide-line overflow-hidden">{rows.map(p => <li key={p.id}><Link to={`/admin/patients/${p.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 px-5 py-4 transition-colors hover:bg-ivory md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,1fr)_auto]"><span className="font-medium">{p.name}<span className="block text-sm font-normal text-muted">{age(p.dob)} years</span></span><span className="text-sm break-words text-muted max-md:col-start-1">{p.email}<br />{p.phone}</span><span className="text-sm text-muted max-md:col-start-1">{plural(p.visits, 'visit')}{p.last_visit && <><br />Last seen {mediumDate(p.last_visit)}</>}</span><ChevronRight className="size-5 text-sage max-md:col-start-2 max-md:row-start-1" aria-hidden /></Link></li>)}</ul></> : <Empty icon={UserSearch} title="No patients match">Check the spelling or try a phone number.</Empty>}</Async>
    </>
  );
}

type Contact = { id: number; name: string; email: string; phone: string; dob: string; gender: string | null; address: string; emergency_name: string | null; emergency_phone: string | null; appointments: Appointment[] };
export function AdminPatient() {
  const { id } = useParams(), q = useApi<Contact>(`/admin/patients/${id}`);
  useTitle(q.data?.name ?? 'Patient');
  return (
    <Async q={q}>{p => <>
      <PageHeader title={p.name} trail={[['/admin/patients', 'Patients']]} />
      <div className="grid items-start gap-12 xl:grid-cols-2">
        <div className="space-y-12"><section><h2 className="mb-4 text-xl">Contact</h2><dl className="grid gap-5 border-t border-line pt-5 sm:grid-cols-2"><Detail label="Email">{p.email}</Detail><Detail label="Phone">{p.phone}</Detail><Detail label="Date of birth">{mediumDate(p.dob)}</Detail><Detail label="Gender">{p.gender}</Detail><Detail label="Address">{p.address}</Detail><Detail label="Emergency contact">{p.emergency_name && `${p.emergency_name}, ${p.emergency_phone ?? 'no number'}`}</Detail></dl></section><MedicalGate key={p.id} id={p.id} /></div>
        <section><h2 className="mb-4 text-xl">Visits</h2>{p.appointments.length ? <ul className="divide-y divide-line border-y border-line">{p.appointments.map(a => <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><span><span className="font-medium">{mediumDate(a.starts_at)}, {time(a.starts_at)}</span><span className="block text-sm text-muted">{a.doctor_name}, {a.department_name}</span></span><StatusBadge status={a.status} /></li>)}</ul> : <p className="text-muted">No visits yet.</p>}</section>
      </div></>}</Async>
  );
}
function MedicalGate({ id }: { id: number }) {
  const [reason, setReason] = useState(''), [data, setData] = useState<{ medical: Medical; summaries: Summary[] } | null>(null), act = useAction();
  const open = () => act.run(async () => setData(await api(`/admin/patients/${id}/records`, 'POST', { reason })));
  return (
    <section><h2 className="mb-4 text-xl">Medical records</h2>
      {data ? <div className="space-y-6"><div className="flex items-center justify-between gap-4 rounded-lg bg-warning-soft px-4 py-2 text-sm"><span>Open for this view only. This was logged.</span><Button look="quiet" small onClick={() => { setData(null); setReason(''); }}>Close records</Button></div>
        <dl className="grid gap-5 sm:grid-cols-2"><Detail label="Allergies">{data.medical.allergies}</Detail><Detail label="Blood group">{data.medical.blood_group}</Detail><Detail label="Ongoing conditions">{data.medical.conditions}</Detail><Detail label="Regular medicines">{data.medical.medicines}</Detail></dl>
        {data.summaries.length ? data.summaries.map(s => <details key={s.id} className="border-t border-line"><summary className="py-3 font-medium">{mediumDate(s.starts_at)}, {s.department_name}</summary><div className="pb-5"><SummaryView s={s} reason={s.reason} /></div></details>) : <p className="text-muted">No visit summaries.</p>}</div>
        : <form noValidate onSubmit={e => { e.preventDefault(); void open(); }} className="card space-y-4 p-5 sm:p-6"><p className="flex gap-3"><Lock className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />Closed. Open only when your work needs it. Your name and reason are logged, and the patient sees that you opened it.</p><TextArea label="Reason for opening" rows={2} maxLength={300} value={reason} onChange={setReason} error={act.fields.reason} /><FormError>{!act.fields.reason && act.error}</FormError><Button type="submit" look="secondary" busy={act.busy}>Open medical records</Button></form>}
    </section>
  );
}
