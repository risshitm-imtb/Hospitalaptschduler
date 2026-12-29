import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { SummaryView } from '../../components/SummaryView';
import { useToast } from '../../components/Toast';
import { Async, Button, Detail, Dialog, DialogActions, FormError, PageHeader, Skeleton, StatusBadge, TextArea, TextField } from '../../components/ui';
import { useAction, useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import { api } from '../../services/api';
import type { Appointment, Medical, Medicine, Summary, SummaryText } from '../../types';
import { age, longDate, mediumDate, now, time, today } from '../../utils/format';

type Visit = Appointment & { summary: SummaryText | null };
type Patient = Medical & { id: number; name: string; phone: string; dob: string; gender: string | null; emergency_name: string | null; emergency_phone: string | null; share_history: boolean; summaries: Summary[] };

export function DoctorVisit() {
  useTitle('Visit');
  const { id } = useParams(), q = useApi<Visit>(`/doctor/appointments/${id}`), act = useAction(), toast = useToast(), [missed, setMissed] = useState(false), [editing, setEditing] = useState(false);
  const setStatus = (status: string) => act.run(async () => { await api(`/doctor/appointments/${id}/status`, 'POST', { status }); setMissed(false); await q.reload(); toast(status === 'in_progress' ? 'Visit started.' : 'Marked as missed.'); });
  return (
    <Async q={q}>{v => { const shut = ['cancelled', 'no_show'].includes(v.status); return (
      <>
        <PageHeader title={v.patient_name} trail={[[v.starts_at.startsWith(today()) ? '/doctor' : `/doctor?date=${v.starts_at.slice(0, 10)}`, 'Schedule']]} intro={`${longDate(v.starts_at)}, ${time(v.starts_at)} to ${time(v.ends_at)}`} action={<StatusBadge status={v.status} />} />
        <div className="grid items-start gap-10 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="space-y-8">
            <dl className="space-y-4 rounded-xl bg-sage-soft p-6"><Detail label="Reason for visit">{v.reason}</Detail>{v.answer && <Detail label={v.question ?? 'Department question'}>{v.answer}</Detail>}</dl>
            <FormError>{act.error}</FormError>
            {v.status === 'requested' && <p className="text-muted">The department has not confirmed this request yet.</p>}
            {v.status === 'confirmed' && (v.starts_at.slice(0, 10) > today() ? <p className="text-muted">You can start this visit on the day.</p> : <div className="flex flex-wrap gap-3"><Button busy={act.busy} onClick={() => void setStatus('in_progress')}>Start visit</Button>{v.starts_at <= now() && <Button look="secondary" onClick={() => setMissed(true)}>Patient did not come</Button>}</div>)}
            {(v.status === 'in_progress' || editing) && <SummaryForm id={v.id} start={v.summary} onDone={async () => { setEditing(false); await q.reload(); }} onCancel={v.summary ? () => setEditing(false) : undefined} />}
            {v.summary && !editing && <section className="card p-6"><div className="mb-5 flex items-center justify-between gap-4"><h2 className="text-xl">Visit summary</h2><Button look="secondary" small onClick={() => setEditing(true)}>Edit summary</Button></div><SummaryView s={v.summary} /></section>}
          </div>
          {!shut && <PatientPanel id={v.patient_id} current={v.id} />}
        </div>
        <Dialog open={missed} onClose={() => setMissed(false)} title="Mark as missed?"><p>Use this when {v.patient_name} did not come. It cannot be undone here.</p><DialogActions><Button look="secondary" onClick={() => setMissed(false)}>Go back</Button><Button busy={act.busy} onClick={() => void setStatus('no_show')}>Mark as missed</Button></DialogActions></Dialog>
      </>); }}</Async>
  );
}

function PatientPanel({ id, current }: { id: number; current: number }) {
  const q = useApi<Patient>(`/doctor/patients/${id}`), [all, setAll] = useState(false);
  return (
    <aside aria-label="Patient information"><Async q={q} skeleton={<Skeleton className="h-96" />}>{p => { const past = p.summaries.filter(s => s.id !== current); return <div className="space-y-8">
      <div className="card p-6"><p className={`mb-5 flex gap-3 rounded-lg px-4 py-3 ${p.allergies ? 'bg-danger-soft text-danger' : 'bg-ivory text-muted'}`}><ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden /><span><span className="block text-sm">Allergies</span><span className="font-semibold">{p.allergies ?? 'None recorded'}</span></span></p>
        <dl className="grid grid-cols-2 gap-5"><Detail label="Age">{age(p.dob)}</Detail><Detail label="Gender">{p.gender}</Detail><Detail label="Blood group">{p.blood_group}</Detail><Detail label="Phone">{p.phone}</Detail><div className="col-span-2"><Detail label="Ongoing conditions">{p.conditions}</Detail></div><div className="col-span-2"><Detail label="Regular medicines">{p.medicines}</Detail></div>{p.emergency_name && <div className="col-span-2"><Detail label="Emergency contact">{p.emergency_name}, {p.emergency_phone}</Detail></div>}</dl></div>
      <section><h2 className="mb-3 text-lg">Earlier summaries</h2>{!p.share_history && <p className="mb-3 text-sm text-muted">This patient shares only the summaries you wrote.</p>}
        {past.length ? <div className="divide-y divide-line border-y border-line">{(all ? past : past.slice(0, 5)).map(s => <details key={s.id} className="group py-1"><summary className="flex min-h-12 flex-col justify-center py-2"><span className="font-medium group-open:text-primary">{s.diagnosis}</span><span className="text-sm text-muted">{mediumDate(s.starts_at)}, {s.doctor_name}</span></summary><div className="pt-2 pb-5"><SummaryView s={s} reason={s.reason} /></div></details>)}{!all && past.length > 5 && <Button look="quiet" small className="my-1 -ml-4" onClick={() => setAll(true)}>Show all {past.length}</Button>}</div> : <p className="text-muted">No earlier summaries.</p>}</section>
      <p className="text-sm text-muted">Opening this record was logged, and the patient can see it.</p></div>; }}</Async></aside>
  );
}

const BLANK: Medicine = { name: '', dose: '', duration: '' };
function SummaryForm({ id, start, onDone, onCancel }: { id: number; start: SummaryText | null; onDone: () => Promise<void>; onCancel?: () => void }) {
  const [f, setF] = useState({ diagnosis: start?.diagnosis ?? '', treatment: start?.treatment ?? '', advice: start?.advice ?? '' }), [meds, setMeds] = useState<Medicine[]>(start?.medicines ?? []), act = useAction(), toast = useToast();
  const dirty = !!(f.diagnosis || f.treatment || f.advice || meds.length);
  useEffect(() => { if (!dirty) return; const warn = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', warn); return () => removeEventListener('beforeunload', warn); }, [dirty]);
  const bind = (k: keyof typeof f) => ({ value: f[k], onChange: (v: string) => setF(o => ({ ...o, [k]: v })), error: act.fields[k] });
  const med = (i: number, k: keyof Medicine) => ({ value: meds[i][k], onChange: (v: string) => setMeds(l => l.map((m, n) => n === i ? { ...m, [k]: v } : m)), error: act.fields[`medicines.${i}.${k}`] });
  const save = () => act.run(async () => { await api(`/doctor/appointments/${id}/summary`, 'PUT', { ...f, medicines: meds }); toast(start ? 'Summary updated.' : 'Visit completed. The patient can read the summary now.'); await onDone(); });
  return (
    <form noValidate onSubmit={e => { e.preventDefault(); void save(); }} className="card space-y-5 p-5 sm:p-7">
      <div><h2 className="text-xl">{start ? 'Edit summary' : 'Write the visit summary'}</h2><p className="mt-1 text-sm text-muted">The patient reads this, so use plain words.</p></div>
      <TextField label="Diagnosis" maxLength={1000} {...bind('diagnosis')} /><TextArea label="Treatment" maxLength={2000} {...bind('treatment')} />
      <fieldset><legend className="mb-2 text-sm font-medium">Medicines <span className="font-normal text-muted">(optional)</span></legend>
        <div className="space-y-3">{meds.map((_, i) => <div key={i} className="rounded-lg bg-ivory p-4"><div className="grid gap-3 sm:grid-cols-2"><TextField className="sm:col-span-2" label="Medicine" {...med(i, 'name')} /><TextField label="How to take it" {...med(i, 'dose')} /><TextField label="For how long" {...med(i, 'duration')} /></div><Button look="remove" small className="mt-2" onClick={() => setMeds(l => l.filter((_, n) => n !== i))}><Trash2 className="size-4" aria-hidden />Remove</Button></div>)}</div>
        <Button look="secondary" small className="mt-3" disabled={meds.length >= 20} onClick={() => setMeds(l => [...l, BLANK])}><Plus className="size-4" aria-hidden />Add medicine</Button></fieldset>
      <TextArea label="Advice" optional maxLength={2000} {...bind('advice')} />
      <FormError>{act.error}</FormError>
      <div className="flex flex-wrap gap-3"><Button type="submit" busy={act.busy}>{start ? 'Save summary' : 'Complete visit'}</Button>{onCancel && <Button look="secondary" onClick={onCancel}>Discard changes</Button>}</div>
    </form>
  );
}
