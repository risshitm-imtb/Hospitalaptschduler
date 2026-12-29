import { Link } from 'react-router';
import { CalendarPlus } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { DoctorRow } from '../../components/DoctorRow';
import { Portrait } from '../../components/Portrait';
import { Async, Detail, Empty, LinkButton, Skeleton, StatusBadge } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import type { Appointment, Doctor, Notice, Profile, Summary } from '../../types';
import { daysBetween, firstName, isUpcoming, mediumDate, part, time, today } from '../../utils/format';

const Heading = ({ children, to, more }: { children: string; to?: string; more?: string }) => <div className="mb-4 flex items-center justify-between gap-4"><h2 className="text-xl">{children}</h2>{to && <Link to={to} className="link py-2 text-sm">{more}</Link>}</div>;

export function PatientHome() {
  useTitle('Home');
  const { user } = useAuth(), visits = useApi<Appointment[]>('/patient/appointments'), records = useApi<Summary[]>('/patient/records'), profile = useApi<Profile>('/patient/profile'), notices = useApi<Notice[]>('/notifications'), doctors = useApi<Doctor[]>('/doctors');
  const next = visits.data?.filter(isUpcoming).sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
  // Doctors seen before come first, then whoever is free soonest.
  const seen = new Set(visits.data?.filter(v => v.status === 'completed').map(v => v.doctor_id));
  const suggested = doctors.data?.filter(d => d.next_slot).sort((a, b) => +seen.has(b.id) - +seen.has(a.id) || a.next_slot!.localeCompare(b.next_slot!)).slice(0, 3);
  const away = next ? daysBetween(today(), next.starts_at.slice(0, 10)) : 0;
  return (
    <div className="space-y-12">
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-3xl">Hello, {firstName(user!.name)}</h1><LinkButton to="/book"><CalendarPlus className="size-5" aria-hidden />Book a visit</LinkButton></div>

      <Async q={visits} skeleton={<Skeleton className="h-72" />}>{() => next ? (
        <section aria-labelledby="next" className="overflow-hidden rounded-xl bg-primary text-white lg:grid lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex items-end gap-5 pl-6 max-sm:flex-col-reverse max-sm:items-start max-sm:pr-6 max-sm:pb-6 sm:gap-8 sm:pl-8">
            <Portrait name={next.doctor_name} look={next.portrait} className="w-44 rounded-b-none max-sm:hidden" />
            <div className="pt-7 sm:self-center sm:py-8"><h2 id="next" className="text-base font-medium text-primary-soft">Your next visit is {away === 0 ? 'today' : away === 1 ? 'tomorrow' : `in ${away} days`}</h2>
              <p className="mt-2 font-display text-4xl font-medium tracking-tighter sm:text-5xl">{part(next.starts_at, { day: 'numeric', month: 'long' })}</p><p className="mt-2 text-xl">{part(next.starts_at, { weekday: 'long' })}, {time(next.starts_at)}</p>
              <p className="mt-4">{next.doctor_name}, {next.department_name}</p>{next.status !== 'confirmed' && <div className="mt-3"><StatusBadge status={next.status} /></div>}</div>
          </div>
          <div className="flex flex-col gap-5 bg-primary-deep p-6 sm:p-8">
            <dl className="space-y-4"><div><dt className="text-sm text-primary-soft">Where</dt><dd>14 Hill View Road, Bengaluru</dd></div>{next.preparation && <div><dt className="text-sm text-primary-soft">Before you come</dt><dd>{next.preparation}</dd></div>}{next.status === 'confirmed' && away > 1 && <div><dt className="text-sm text-primary-soft">Reminder</dt><dd>In your notifications, the day before</dd></div>}</dl>
            <Link to="/portal/appointments" className="mt-auto inline-flex min-h-12 items-center justify-center rounded-md bg-white px-5 font-medium text-primary transition-colors hover:bg-primary-soft">Change or cancel</Link>
          </div>
        </section>) : <Empty icon={CalendarPlus} title="No visits coming up" action={<LinkButton to="/book">Choose a department</LinkButton>}>Pick a time that suits you. It takes a few minutes.</Empty>}</Async>

      <div className="grid items-start gap-x-12 gap-y-12 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-12">
          <section><Heading to="/doctors" more="All doctors">{seen.size ? 'See a doctor again' : 'Who can see you soonest'}</Heading><Async q={doctors} skeleton={<Skeleton className="h-52" />}>{() => <ul className="card divide-y divide-line overflow-hidden">{suggested!.map(d => <li key={d.id}><DoctorRow d={d} to={`/book?doctor=${d.id}`} /></li>)}</ul>}</Async></section>
          <section><Heading to="/portal/records" more="All records">Visit summaries</Heading>
            <Async q={records} skeleton={<Skeleton className="h-40" />}>{list => list.length ? <ul className="divide-y divide-line border-y border-line">{list.slice(0, 3).map(s => <li key={s.id}><Link to={`/portal/records?open=${s.id}`} className="group grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 py-4"><span><span className="block font-medium group-hover:text-primary group-hover:underline group-hover:underline-offset-4">{s.diagnosis}</span><span className="block text-sm text-muted">{s.doctor_name}</span></span><span className="tabular text-sm text-muted">{mediumDate(s.starts_at)}</span></Link></li>)}</ul> : <p className="text-muted">Summaries appear here after your first visit.</p>}</Async></section>
        </div>
        <div className="space-y-12">
          <section><Heading to="/portal/profile" more="Update">Your health details</Heading><Async q={profile} skeleton={<Skeleton className="h-40" />}>{p => <dl className="space-y-4 rounded-xl bg-sage-soft p-6"><Detail label="Allergies">{p.allergies}</Detail><Detail label="Blood group">{p.blood_group}</Detail><Detail label="Emergency contact">{p.emergency_name}</Detail></dl>}</Async></section>
          <section><Heading to="/portal/notifications" more="See all">Latest</Heading><Async q={notices} skeleton={<Skeleton className="h-40" />}>{list => list.length ? <ul className="divide-y divide-line border-y border-line">{list.slice(0, 3).map(n => <li key={n.id}><Link to={n.link ?? '/portal/notifications'} className="group block py-4"><span className={`block group-hover:text-primary group-hover:underline group-hover:underline-offset-4 ${n.read_at ? '' : 'font-semibold'}`}>{n.title}</span><span className="block text-sm text-muted">{n.body}</span></Link></li>)}</ul> : <p className="text-muted">Nothing new.</p>}</Async></section>
        </div>
      </div>
    </div>
  );
}
