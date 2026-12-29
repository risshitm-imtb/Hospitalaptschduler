import { useEffect, useState } from 'react';
import { CalendarOff, Plus, Trash2 } from 'lucide-react';
import { useAction, useApi } from '../hooks/useApi';
import { api } from '../services/api';
import type { Hours, Leave } from '../types';
import { WEEKDAYS, longDate, plural, today } from '../utils/format';
import { useToast } from './Toast';
import { Async, Button, Dialog, DialogActions, FormError, TextField } from './ui';

/** Clinic hours and leave. Doctors use it for themselves, administrators for any doctor. */
export function HoursEditor({ base }: { base: string }) {
  const q = useApi<{ hours: Hours[]; leave: Leave[] }>(`${base}/availability`);
  return <Async q={q}>{d => <div className="space-y-12"><HoursForm base={base} hours={d.hours} onSaved={q.reload} /><LeaveForm base={base} leave={d.leave} onSaved={q.reload} /></div>}</Async>;
}

function HoursForm({ base, hours, onSaved }: { base: string; hours: Hours[]; onSaved: () => Promise<void> }) {
  const [list, setList] = useState(hours), act = useAction(), toast = useToast();
  useEffect(() => setList(hours), [JSON.stringify(hours)]);
  const dirty = JSON.stringify(list) !== JSON.stringify(hours);
  const edit = (i: number, k: 'start_time' | 'end_time', v: string) => setList(l => l.map((h, n) => n === i ? { ...h, [k]: v } : h));
  const add = (weekday: number) => setList(l => { const last = l.filter(h => h.weekday === weekday).at(-1); return [...l, last ? { weekday, start_time: '14:00', end_time: '17:00' } : { weekday, start_time: '09:00', end_time: '13:00' }]; });
  const save = () => act.run(async () => { await api(`${base}/hours`, 'PUT', { hours: list }); await onSaved(); toast('Clinic hours saved.'); });
  const time = 'control tabular w-40';
  return (
    <section><h2 className="text-xl">Weekly clinic hours</h2><p className="mt-1 mb-4 text-muted">New bookings follow these hours. Visits already booked stay as they are.</p>
      <ul className="card divide-y divide-line px-5">{[1, 2, 3, 4, 5, 6, 0].map(w => { const rows = list.map((h, i) => ({ ...h, i })).filter(h => h.weekday === w); return (
        <li key={w} className="flex flex-wrap items-start gap-x-6 gap-y-2 py-4"><span className="w-28 pt-2.5 font-medium">{WEEKDAYS[w]}</span>
          <div className="flex-1 space-y-2">{!rows.length && <p className="pt-2.5 text-muted">Closed</p>}{rows.map(h => <div key={h.i}><div className="flex flex-wrap items-center gap-2"><input type="time" aria-label={`${WEEKDAYS[w]} start`} value={h.start_time} onChange={e => edit(h.i, 'start_time', e.target.value)} className={time} /><span className="text-muted">to</span><input type="time" aria-label={`${WEEKDAYS[w]} end`} aria-invalid={act.fields[`hours.${h.i}.end_time`] ? true : undefined} value={h.end_time} onChange={e => edit(h.i, 'end_time', e.target.value)} className={time} /><Button look="quiet" small aria-label={`Remove ${WEEKDAYS[w]} session`} onClick={() => setList(l => l.filter((_, n) => n !== h.i))}><Trash2 className="size-4" /></Button></div>{(act.fields[`hours.${h.i}.end_time`] ?? act.fields[`hours.${h.i}.start_time`]) && <p className="mt-1 text-sm text-danger">{act.fields[`hours.${h.i}.end_time`] ?? act.fields[`hours.${h.i}.start_time`]}</p>}</div>)}</div>
          <Button look="quiet" small onClick={() => add(w)} aria-label={`Add ${WEEKDAYS[w]} session`}><Plus className="size-4" aria-hidden />Add</Button></li>); })}</ul>
      <div className="mt-4 space-y-4"><FormError>{act.fields.hours ?? act.error}</FormError><div className="flex gap-3"><Button disabled={!dirty} busy={act.busy} onClick={save}>Save hours</Button>{dirty && <Button look="secondary" onClick={() => { setList(hours); act.reset(); }}>Undo changes</Button>}</div></div>
    </section>
  );
}

function LeaveForm({ base, leave, onSaved }: { base: string; leave: Leave[]; onSaved: () => Promise<void> }) {
  const [f, setF] = useState({ start: '', end: '', note: '' }), [affected, setAffected] = useState(0), act = useAction(), remove = useAction(), toast = useToast();
  const save = async (cancelVisits = false) => {
    const err = await act.run(async () => { await api(`${base}/leave`, 'POST', { ...f, end: f.end || f.start, cancelVisits }); setF({ start: '', end: '', note: '' }); setAffected(0); await onSaved(); toast('Leave added. Those days are closed for booking.'); });
    if (err?.body.affected) setAffected(err.body.affected as number);
  };
  const del = (l: Leave) => remove.run(async () => { await api(`${base}/leave/${l.id}`, 'DELETE'); await onSaved(); toast('Leave removed. Those days are open again.'); });
  return (
    <section><h2 className="text-xl">Leave</h2><p className="mt-1 mb-4 text-muted">Patients cannot book on these days.</p>
      {leave.length > 0 && <ul className="mb-6 divide-y divide-line border-y border-line">{leave.map(l => <li key={l.id} className="flex items-center gap-4 py-3.5"><CalendarOff className="size-5 shrink-0 text-primary" aria-hidden /><span className="flex-1"><span className="font-medium">{longDate(l.start_date)}{l.end_date !== l.start_date && ` to ${longDate(l.end_date)}`}</span>{l.note && <span className="block text-sm text-muted">{l.note}</span>}</span><Button look="quiet" small disabled={remove.busy} onClick={() => void del(l)}>Remove</Button></li>)}</ul>}
      <FormError>{remove.error}</FormError>
      <form noValidate onSubmit={e => { e.preventDefault(); void save(); }} className="card grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
        <TextField label="First day" type="date" min={today()} value={f.start} onChange={v => setF({ ...f, start: v })} error={act.fields.start} /><TextField label="Last day" type="date" min={f.start || today()} optional value={f.end} onChange={v => setF({ ...f, end: v })} error={act.fields.start ? undefined : act.fields.end} />
        <TextField className="sm:col-span-2" label="Note for staff" optional value={f.note} onChange={v => setF({ ...f, note: v })} maxLength={200} error={act.fields.note} />
        <div className="space-y-4 sm:col-span-2">{!affected && <FormError>{act.error}</FormError>}<Button type="submit" busy={act.busy}>Add leave</Button></div></form>
      <Dialog open={affected > 0} onClose={() => setAffected(0)} title="Patients are booked on these days"><p>{plural(affected, 'visit')} will be cancelled. Each patient gets a notification asking them to choose another time.</p><DialogActions><Button look="secondary" onClick={() => setAffected(0)}>Go back</Button><Button look="danger" busy={act.busy} onClick={() => void save(true)}>Cancel visits and add leave</Button></DialogActions></Dialog>
    </section>
  );
}
