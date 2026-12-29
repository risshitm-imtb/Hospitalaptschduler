import { useState } from 'react';
import { Link } from 'react-router';
import type { Appointment, Status } from '../types';
import { STATUS, now, time } from '../utils/format';
import { Portrait } from './Portrait';

const FILL: Partial<Record<Status, string>> = { requested: 'border-2 border-dashed border-warning bg-warning-soft', confirmed: 'bg-accent', in_progress: 'bg-primary-deep', completed: 'bg-sage', no_show: 'bg-line' };
const mins = (s: string) => +s.slice(11, 13) * 60 + +s.slice(14, 16);

/** Today's clinic: one line per doctor, one block per visit, set along the day. */
export function ClinicBoard({ visits }: { visits: Appointment[] }) {
  const [on, setOn] = useState<Appointment | null>(null);
  const from = Math.floor(Math.min(...visits.map(v => mins(v.starts_at)), 540) / 60), to = Math.ceil(Math.max(...visits.map(v => mins(v.ends_at)), 1080) / 60);
  const at = (m: number) => (m - from * 60) / ((to - from) * 60) * 100, clock = mins(now()), open = clock > from * 60 && clock < to * 60;
  const doctors = [...new Map(visits.map(v => [v.doctor_id, v])).values()], hours = Array.from({ length: to - from + 1 }, (_, i) => from + i), kinds = [...new Set(visits.map(v => v.status))];
  return (
    <div className="card p-5 sm:p-6">
      <div className="mb-4 flex min-h-12 flex-wrap max-sm:hidden items-center justify-between gap-x-6 gap-y-2 text-sm">
        <p aria-live="polite">{on ? <><span className="font-semibold">{time(on.starts_at)}, {on.patient_name}</span><span className="block text-muted">{on.doctor_name}, {STATUS[on.status].toLowerCase()}</span></> : <span className="text-muted">Point at a visit to see who is coming.</span>}</p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">{kinds.map(k => <li key={k} className="flex items-center gap-1.5"><span className={`size-3.5 rounded-sm ${FILL[k]}`} aria-hidden />{STATUS[k]}</li>)}</ul>
      </div>
      <div className="grid gap-x-5 sm:grid-cols-[11rem_minmax(0,1fr)]" onMouseLeave={() => setOn(null)}>
        <span className="max-sm:hidden" />
        <div className="tabular relative h-6 text-sm text-muted max-sm:hidden" aria-hidden>{hours.map((h, i) => <span key={h} style={{ left: `${at(h * 60)}%` }} className={`absolute ${i === 0 ? '' : i === hours.length - 1 ? '-translate-x-full' : '-translate-x-1/2'}`}>{h % 12 || 12}</span>)}</div>
        {doctors.map(d => (
          <div key={d.doctor_id} className="grid items-center gap-x-5 border-t border-line py-2.5 max-sm:nth-3:border-t-0 sm:col-span-2 max-sm:last:pb-0 sm:grid-cols-subgrid">
            <p className="flex min-w-0 items-center gap-2.5 text-sm"><Portrait name={d.doctor_name} look={d.portrait} className="w-7" /><span className="min-w-0"><span className="block truncate font-medium">{d.doctor_name}</span><span className="block truncate text-muted">{d.department_name}</span><span className="tabular block sm:hidden">{visits.filter(v => v.doctor_id === d.doctor_id).map(v => time(v.starts_at).replace(' ', '\u00a0')).join(', ')}</span></span></p>
            <ul className="relative h-10 rounded-sm bg-ivory max-sm:hidden" aria-label={d.doctor_name}>
              {hours.slice(1, -1).map(h => <li key={h} aria-hidden style={{ left: `${at(h * 60)}%` }} className="absolute inset-y-0 border-l border-line" />)}
              {visits.filter(v => v.doctor_id === d.doctor_id).map(v => <li key={v.id} style={{ left: `${at(mins(v.starts_at))}%`, width: `${(mins(v.ends_at) - mins(v.starts_at)) / ((to - from) * 60) * 100}%` }} className="absolute inset-y-1 pr-0.5"><Link to={`/admin/appointments?q=${v.ref}`} aria-label={`${time(v.starts_at)}, ${v.patient_name}, ${STATUS[v.status]}`} onMouseEnter={() => setOn(v)} onFocus={() => setOn(v)} onBlur={() => setOn(null)} className={`block h-full rounded-sm transition-opacity ${FILL[v.status]} ${on && on.id !== v.id ? 'opacity-45' : ''}`} /></li>)}
              {open && <li aria-hidden style={{ left: `${at(clock)}%` }} className="pointer-events-none absolute -inset-y-2.5 border-l-2 border-danger" />}
            </ul>
          </div>))}
      </div>
    </div>
  );
}
