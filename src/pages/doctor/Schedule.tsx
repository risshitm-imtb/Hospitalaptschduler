import { Link, useSearchParams } from 'react-router';
import { CalendarCheck, ChevronLeft, ChevronRight, CircleAlert } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { Async, Button, Empty, PageHeader, StatusBadge } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import type { Appointment } from '../../types';
import { addDays, friendlyDay, longDate, now, plural, time, today } from '../../utils/format';

const Row = ({ a, showDay, next }: { a: Appointment; showDay?: boolean; next?: boolean }) => (
  <li><Link to={`/doctor/visits/${a.id}`} className={`group flex items-center gap-x-4 px-5 py-4 transition-colors hover:bg-primary-soft sm:px-6 ${next ? 'bg-primary-soft' : ''} ${['cancelled', 'no_show'].includes(a.status) ? 'text-muted' : ''}`}>
    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-6 gap-y-2"><span className="tabular w-32 shrink-0"><span className="block font-display text-lg font-semibold">{time(a.starts_at)}</span><span className="block text-sm text-muted">{showDay ? friendlyDay(a.starts_at) : `to ${time(a.ends_at)}`}</span></span>
    <span className="min-w-0 flex-1 basis-48"><span className="block font-medium">{a.patient_name}</span><span className="block text-sm break-words text-muted">{a.reason}</span></span>{next && <span className="text-sm font-semibold text-primary">Next</span>}{a.status !== 'confirmed' && <StatusBadge status={a.status} />}</span>
    <ChevronRight className="size-5 shrink-0 text-edge transition-transform group-hover:translate-x-1 group-hover:text-primary" aria-hidden /></Link></li>
);

export function Schedule() {
  useTitle('Schedule');
  const { user } = useAuth(), [params, setParams] = useSearchParams(), asked = params.get('date') ?? '', date = /^\d{4}-\d{2}-\d{2}$/.test(asked) && !isNaN(+new Date(asked)) ? asked : today();
  const q = useApi<Appointment[]>(`/doctor/schedule?date=${date}`), go = (d: string) => setParams(d === today() ? {} : { date: d });
  const late = (l: Appointment[]) => l.filter(a => a.status === 'confirmed' && a.ends_at < now()).length;
  return (
    <>
      <PageHeader title={date === today() ? `Hello, ${user!.name}` : longDate(date)} intro={date === today() ? longDate(date) : undefined} action={
        <div className="flex items-center gap-2"><Button look="secondary" small aria-label="Previous day" onClick={() => go(addDays(date, -1))}><ChevronLeft className="size-5" /></Button><input type="date" aria-label="Choose a day" value={date} onChange={e => e.target.value && go(e.target.value)} className="control tabular w-44" /><Button look="secondary" small aria-label="Next day" onClick={() => go(addDays(date, 1))}><ChevronRight className="size-5" /></Button></div>} />
      <Async q={q}>{list => { const active = list.filter(a => !['cancelled', 'no_show'].includes(a.status)), next = date === today() ? list.find(a => a.status === 'confirmed' && a.ends_at >= now()) : undefined; return list.length ? <>
        <p className="mb-4 text-muted">{plural(active.length, 'visit')}, {active.filter(a => a.status === 'completed').length} completed</p>
        {late(list) > 0 && <p className="mb-5 flex gap-3 rounded-lg bg-warning-soft px-4 py-3 text-sm"><CircleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />{plural(late(list), 'visit')} past the end time. Open each one to start it or mark it as missed.</p>}
        <ul className="card divide-y divide-line overflow-hidden">{list.map(a => <Row key={a.id} a={a} next={a === next} />)}</ul></> : <Empty icon={CalendarCheck} title="No visits on this day">New bookings appear here as patients make them.</Empty>; }}</Async>
    </>
  );
}
export function Upcoming() {
  useTitle('Upcoming visits');
  const q = useApi<Appointment[]>('/doctor/upcoming');
  return <><PageHeader title="Upcoming visits" intro="Booked visits from tomorrow onwards." /><Async q={q}>{list => list.length ? <ul className="card divide-y divide-line overflow-hidden">{list.map(a => <Row key={a.id} a={a} showDay />)}</ul> : <Empty icon={CalendarCheck} title="Nothing booked yet">Visits from tomorrow onwards appear here.</Empty>}</Async></>;
}
