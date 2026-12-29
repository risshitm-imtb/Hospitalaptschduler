import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Phone, Search } from 'lucide-react';
import street1600 from '../../assets/photos/bengaluru-street-1600.jpg';
import street900 from '../../assets/photos/bengaluru-street-900.jpg';
import hands from '../../assets/photos/hands.webp';
import hills1200 from '../../assets/photos/nandi-hills-1200.jpg';
import hills2400 from '../../assets/photos/nandi-hills-2400.jpg';
import stethoscope from '../../assets/photos/stethoscope.webp';
import { DoctorRow } from '../../components/DoctorRow';
import { Arcade, ArcadeSkeleton } from '../../components/Doors';
import { Async, Button, LinkButton, Skeleton } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import type { Department, Doctor } from '../../types';
import { plural } from '../../utils/format';

/** A sample of the patient's own access log, as it looks in their profile. */
const OPENED: [string, string, string][] = [['Dr. Meera Iyer', 'Opened patient record', '5 Dec, 10:21 am'], ['Dr. Nisha Gowda', 'Wrote a visit summary', '29 Oct, 10:52 am'], ['Kiran Joseph', 'Opened medical records', '14 Oct, 4:05 pm']];
const call = 'flex min-h-14 items-center gap-2.5 rounded-md bg-danger px-6 text-lg font-semibold text-white transition-colors hover:bg-danger/90';

const link = 'link inline-flex min-h-11 items-center';
/** What a patient does here, in the order it happens. */
const JOURNEY: [string, string, string, string][] = [
  ['Register once', 'Start with your contact details. Then add allergies and medicines to your profile, so your doctors see them.', 'Create an account', '/register'],
  ['Book a time', 'See each doctor’s open times. Change or cancel a visit yourself.', 'Book a visit', '/book'],
  ['Get a reminder', 'The day before, your notifications say when to come and what to bring.', 'See my notifications', '/portal/notifications'],
  ['Read your summary', 'What the doctor found, your medicines, and what to do next.', 'Open my records', '/portal/records'],
];
const ahead = (hours: number) => hours < 24 ? plural(hours, 'hour') : plural(hours / 24, 'day');

export function Landing() {
  useTitle('');
  const go = useNavigate(), [q, setQ] = useState('');
  const doctors = useApi<Doctor[]>('/doctors'), departments = useApi<Department[]>('/departments');
  const soonest = doctors.data?.filter(d => d.next_slot).sort((a, b) => a.next_slot!.localeCompare(b.next_slot!)).slice(0, 5);
  return (
    <>
      <section className="pt-10 lg:pt-14">
        <div className="grid items-end gap-x-14 gap-y-7 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <h1 className="text-4xl font-medium tracking-tighter sm:text-5xl xl:text-6xl">Appointments and patient portal</h1>
          <div><p className="text-lg">Book a visit at Nandi Hospital, Bengaluru. Get a reminder before you come, and read your doctor’s summary afterwards.</p>
            <form role="search" onSubmit={e => { e.preventDefault(); go(`/doctors${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`); }} className="mt-5 flex gap-2.5">
              <label className="relative min-w-0 flex-1"><span className="sr-only">Search by doctor, department or problem area</span><Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" aria-hidden /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Doctor or problem" className="control min-h-14 pl-12" /></label>
              <Button type="submit" className="min-h-14">Search</Button>
            </form></div>
        </div>
        <h2 className="mt-10 text-xl lg:mt-14">An open door means a doctor is free today</h2>
        <div className="mt-4 lg:mt-6"><Async q={departments} skeleton={<ArcadeSkeleton />}>{list => <Arcade departments={list} doctors={doctors.data} />}</Async></div>
        <p className="mt-8 text-muted">Not sure which door? <Link to="/book?department=1" className="link">Start with general medicine</Link>. They can refer you on.</p>
      </section>

      <section className="mt-20 lg:mt-28" aria-labelledby="how">
        <h2 id="how" className="text-3xl sm:text-4xl">Your visit, start to finish</h2>
        <ol className="mt-9 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">{JOURNEY.map(([title, body, action, to]) => <li key={title} className="flex flex-col items-start"><h3 className="text-xl">{title}</h3><p className="mt-2 mb-2 text-muted">{body}</p><Link to={to} className={`${link} mt-auto`}>{action}</Link></li>)}</ol>
      </section>

      <figure className="mx-[calc(50%-50vw)] mt-20 lg:mt-28">
        <img src={hills2400} srcSet={`${hills1200} 1200w, ${hills2400} 2400w`} sizes="100vw" width={2400} height={1094} loading="lazy" alt="The sun rising over a sea of cloud, seen from a grassy hillside" className="h-72 w-full object-cover sm:h-96 lg:h-[26rem]" />
        <figcaption className="mx-auto max-w-7xl px-4 pt-3 text-sm text-muted sm:px-8">Sunrise from Nandi Hills, north of Bengaluru</figcaption>
      </figure>

      <section className="mt-24 grid gap-x-14 gap-y-10 sm:grid-cols-2 lg:mt-32 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)] lg:grid-rows-[auto_1fr]" aria-labelledby="docs">
        <div><h2 id="docs" className="text-3xl sm:text-4xl">Who can see you soonest</h2><p className="mt-4 max-w-sm text-lg text-muted">Pick a doctor and a time first. You only need an account to confirm.</p><LinkButton to="/doctors" look="secondary" className="mt-6">See all doctors</LinkButton></div>
          <div className="grid max-w-sm grid-cols-2 items-end gap-4 max-sm:hidden lg:self-end">
            <img src={hands} width={1024} height={685} loading="lazy" alt="One person’s hand resting on another’s" className="h-64 w-full rounded-t-full object-cover object-[62%_50%] saturate-[.6] sm:h-72" />
            <img src={stethoscope} width={1024} height={768} loading="lazy" alt="A stethoscope and a blood pressure gauge" className="h-52 w-full rounded-t-full object-cover object-[72%_50%] sepia-[.35] sm:h-56" />
          </div>
        <div className="sm:col-span-2 lg:col-span-1 lg:col-start-2 lg:row-span-2 lg:row-start-1"><Async q={doctors} skeleton={<Skeleton className="h-112" />}>{() => <ul className="card divide-y divide-line overflow-hidden">{soonest!.map(d => <li key={d.id}><DoctorRow d={d} to={`/book?doctor=${d.id}`}>{d.department_name}. Speaks {d.languages}.</DoctorRow></li>)}</ul>}</Async></div>
      </section>

      <section className="mt-24 lg:mt-32" aria-labelledby="rules">
        <h2 id="rules" className="text-3xl sm:text-4xl">How each department books</h2>
        <p className="mt-4 max-w-2xl text-lg text-muted">Some visits are confirmed at once. Others need the department to check your request first.</p>
        <Async q={departments} skeleton={<Skeleton className="mt-9 h-112" />}>{list => <table className="mt-9 w-full text-left max-lg:block">
          <thead className="text-sm text-muted max-lg:sr-only"><tr>{['Department', 'Confirmed', 'Book at least', 'Visit length', 'Before you come'].map(h => <th key={h} scope="col" className="pr-6 pb-3 font-normal">{h}</th>)}</tr></thead>
          <tbody className="max-lg:grid max-lg:gap-x-10 sm:max-lg:grid-cols-2">{list.map(d => <tr key={d.id} className="border-t border-line align-top max-lg:block max-lg:py-5 lg:*:py-4 lg:*:pr-6">
            <th scope="row" className="font-display text-lg font-semibold tracking-tight max-lg:block"><Link to={`/book?department=${d.id}`} className="decoration-2 underline-offset-4 hover:text-primary hover:underline">{d.name}</Link></th>
            <td className="max-lg:block"><span className="lg:hidden">Confirmed </span><span className={`lg:inline-block lg:first-letter:uppercase ${d.needs_approval ? 'font-semibold text-warning' : ''}`}>{d.needs_approval ? 'after the department approves' : 'at once'}</span></td>
            <td className="max-lg:block"><span className="lg:hidden">Book at least </span>{ahead(d.notice_hours)} ahead</td>
            <td className="max-lg:block"><span className="lg:hidden">Visit lasts </span>{d.duration_min} minutes</td>
            <td className="text-muted max-lg:mt-1 max-lg:block lg:w-[36%]">{d.preparation ?? 'Nothing to prepare'}</td></tr>)}</tbody>
        </table>}</Async>
      </section>

      <section className="mx-[calc(50%-50vw)] mt-24 bg-sage-soft lg:mt-32" aria-labelledby="own">
        <div className="mx-auto grid max-w-7xl items-center gap-x-20 gap-y-10 px-4 py-20 sm:px-8 lg:grid-cols-2 lg:py-28">
          <div><h2 id="own" className="text-3xl sm:text-4xl">Your record stays yours</h2><p className="mt-5 max-w-lg text-lg">After each visit your doctor writes a summary in plain words. Read it here, or save it as a PDF.</p><p className="mt-4 max-w-lg text-lg">Doctors you have a visit with can open your record. Office staff must write down a reason first. You can check who did, and when.</p></div>
          <figure data-ui className="rounded-xl bg-white"><figcaption className="px-6 pt-6 font-display text-lg font-semibold">Who has opened your record <span className="font-sans text-sm font-normal text-muted">(example)</span></figcaption><ul className="divide-y divide-line px-6 py-2">{OPENED.map(([who, what, when]) => <li key={when} className="flex flex-wrap justify-between gap-x-6 py-4"><span><span className="block font-medium">{who}</span><span className="text-sm text-muted">{what}</span></span><span className="tabular text-sm text-muted">{when}</span></li>)}</ul></figure>
        </div>
      </section>

      <section className="mx-[calc(50%-50vw)] grid bg-primary text-white lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]" aria-labelledby="visit">
        <img src={street1600} srcSet={`${street900} 900w, ${street1600} 1600w`} sizes="(min-width: 64rem) 58vw, 100vw" width={1600} height={1067} loading="lazy" alt="An auto-rickshaw waiting under banyan trees on a Bengaluru street" className="h-72 w-full object-cover object-[50%_70%] sm:h-96 lg:h-full lg:min-h-[36rem]" />
        <div className="self-center px-4 py-16 sm:px-8 lg:px-14"><h2 id="visit" className="text-3xl sm:text-4xl">Coming for a visit</h2>
          <dl className="mt-7 space-y-5 text-lg"><div><dt className="text-base text-primary-soft">Address</dt><dd>14 Hill View Road, Bengaluru</dd></div><div><dt className="text-base text-primary-soft">Outpatient hours</dt><dd>Monday to Saturday, 9 am to 6 pm</dd></div><div><dt className="text-base text-primary-soft">Payment</dt><dd>At the hospital, after your visit</dd></div></dl></div>
      </section>

      <section className="mx-[calc(50%-50vw)] bg-danger-soft" aria-labelledby="em">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-14 gap-y-8 px-4 py-16 sm:px-8 lg:py-20">
          <div><h2 id="em" className="text-3xl text-danger sm:text-4xl">In an emergency, do not book</h2><p className="mt-4 max-w-xl text-lg">For chest pain, trouble breathing, heavy bleeding or a serious injury, call or come straight to Gate 2. It is open even when this website is not.</p></div>
          <div className="flex flex-wrap gap-3">{['112', '108'].map(n => <a key={n} href={`tel:${n}`} className={call}><Phone className="size-5" aria-hidden />Call {n}</a>)}</div></div>
      </section>
    </>
  );
}
