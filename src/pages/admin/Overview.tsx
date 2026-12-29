import { Link } from 'react-router';
import { CircleCheck } from 'lucide-react';
import { ClinicBoard } from '../../components/ClinicBoard';
import { DayBars, RankBars } from '../../components/Charts';
import { useToast } from '../../components/Toast';
import { Async, Button, PageHeader } from '../../components/ui';
import { useAction, useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import { api } from '../../services/api';
import type { Appointment } from '../../types';
import { friendlyDay, longDate, time, today } from '../../utils/format';

type Data = { totals: Record<'patients' | 'today' | 'upcoming' | 'completed' | 'cancelled' | 'waiting', number>; trend: { date: string; n: number }[]; departments: { name: string; n: number }[]; today: Appointment[]; waiting: Appointment[] };

export function Overview() {
  useTitle('Overview');
  const q = useApi<Data>('/admin/overview'), act = useAction(), toast = useToast();
  const approve = async (a: Appointment) => { const err = await act.run(async () => { await api(`/admin/appointments/${a.id}/status`, 'POST', { status: 'confirmed' }); await q.reload(); toast(`Visit confirmed for ${a.patient_name}.`); }); if (err) { toast(err.message, 'error'); void q.reload(); } };
  return (
    <>
      <PageHeader title="Overview" intro={longDate(today())} />
      <Async q={q}>{d => { const t = d.totals; return <div className="space-y-12">
        <dl className="grid grid-cols-2 border-y border-line sm:grid-cols-5 sm:divide-x sm:divide-line">{([['Today', t.today, 'visits', `/admin/appointments?date=${today()}`], ['Upcoming', t.upcoming, 'visits', '/admin/appointments?status=upcoming'], ['Completed', t.completed, 'all time', '/admin/appointments?status=completed'], ['Cancelled', t.cancelled, 'all time', '/admin/appointments?status=cancelled'], ['Patients', t.patients, 'registered', '/admin/patients']] as const).map(([label, n, unit, to], i) => <div key={label} className={`relative py-4 transition-colors hover:bg-white sm:px-5 sm:first:pl-0 ${i === 0 ? 'max-sm:col-span-2' : ''}`}><dt><Link to={to} className="text-sm text-muted after:absolute after:inset-0">{label}</Link></dt><dd className={`tabular font-display font-semibold text-3xl ${i === 0 ? 'text-primary' : ''}`}>{n}</dd><dd className="text-sm text-muted">{unit}</dd></div>)}</dl>

        <section><div className="mb-4 flex items-end justify-between gap-4"><h2 className="text-xl">Today’s clinic</h2>{d.today.length > 0 && <Link to={`/admin/appointments?date=${today()}`} className="link py-1 text-sm">See as a list</Link>}</div>{d.today.length ? <ClinicBoard visits={d.today} /> : <p className="text-muted">No visits today.</p>}</section>

        <div className="grid items-start gap-12 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <section><div className="mb-4 flex items-end justify-between gap-4"><h2 className="text-xl">Waiting for approval <span className="tabular font-normal text-muted">{d.waiting.length}</span></h2>{d.waiting.length > 5 && <Link className="link py-1 text-sm" to="/admin/appointments?status=requested">See all</Link>}</div>
            {d.waiting.length ? <ul className="card divide-y divide-line">{d.waiting.slice(0, 5).map(a => <li key={a.id} className="flex items-center gap-x-5 px-5 py-4"><div className="min-w-0 flex-1"><p className="font-medium">{a.patient_name}</p><p className="text-sm text-muted">{friendlyDay(a.starts_at)}, {time(a.starts_at)} with {a.doctor_name}</p>{a.answer && <p className="mt-1 text-sm break-words">“{a.answer}”</p>}</div><Button small look="secondary" disabled={act.busy} aria-label={`Confirm ${a.patient_name}, ${friendlyDay(a.starts_at)}`} onClick={() => void approve(a)}>Confirm</Button></li>)}</ul> : <p className="flex items-center gap-2 text-muted"><CircleCheck className="size-5 text-success" aria-hidden />No requests are waiting.</p>}</section>
          <div className="space-y-12"><section><h2 className="mb-4 text-xl">Last 14 days</h2><DayBars data={d.trend} /></section><section><h2 className="mb-5 text-xl">By department, last 30 days</h2><RankBars data={d.departments} /></section></div>
        </div>
      </div>; }}</Async>
    </>
  );
}
