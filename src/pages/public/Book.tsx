import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Check, ChevronRight, CircleCheck, Info } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { DoctorRow } from '../../components/DoctorRow';
import { Door } from '../../components/Doors';
import { Portrait } from '../../components/Portrait';
import { SlotPicker } from '../../components/SlotPicker';
import { Async, Button, Detail, FormError, LinkButton, StatusBadge, TextArea, TextField } from '../../components/ui';
import { NOTICE_EVENT } from '../../components/Notices';
import { useAction, useApi, type Query } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import { api } from '../../services/api';
import type { Appointment, Department, Doctor } from '../../types';
import { friendlyDay, longDate, rupees, time, today } from '../../utils/format';

const STEPS = ['Department', 'Doctor', 'Day and time', 'Reason', 'Review'];

/** Choices live in the address, so Back, refresh and signing in midway all keep them. The reason is private and does not. */
export function Book() {
  useTitle('Book a visit');
  const [params, setParams] = useSearchParams(), go = useNavigate(), { user } = useAuth();
  const doctorId = +(params.get('doctor') ?? 0), at = params.get('at') ?? '';
  const departments = useApi<Department[]>('/departments'), doctors = useApi<Doctor[]>('/doctors');
  const doctor = doctors.data?.find(d => d.id === doctorId), dep = departments.data?.find(d => d.id === (doctor?.department_id ?? +(params.get('department') ?? 0)));
  const [slot, setSlot] = useState(at), [reason, setReason] = useState(''), [answer, setAnswer] = useState(''), [review, setReview] = useState(false), [missing, setMissing] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Appointment | null>(null), act = useAction(), top = useRef<HTMLHeadingElement>(null);
  const [round, setRound] = useState(0);
  const step = !dep ? 0 : !doctor ? 1 : !at ? 2 : review ? 4 : 3;
  const seen = useRef(step);
  useEffect(() => { if (seen.current !== step || done) { seen.current = step; scrollTo({ top: 0 }); top.current?.focus({ preventScroll: true }); } }, [step, done]);
  useEffect(() => setSlot(at), [at]);

  const put = (p: Record<string, string>) => { act.reset(); setReview(false); setParams(p); };
  const goTo = (n: number) => { if (n === 0) put({}); if (n === 1) put({ department: String(dep!.id) }); if (n === 2) put({ doctor: String(doctorId) }); if (n === 3) setReview(false); };
  const toDetails = () => { const path = `/book?doctor=${doctorId}&at=${slot}`; if (user) put({ doctor: String(doctorId), at: slot }); else go(`/login?next=${encodeURIComponent(path)}`); };
  useEffect(() => { if (at && !user) go(`/login?next=${encodeURIComponent(`/book?${params}`)}`, { replace: true }); }, [at, user]);
  const toReview = () => {
    const m: Record<string, string> = {};
    if (!reason.trim()) m.reason = 'Tell the doctor briefly why you are coming.';
    if (dep!.question && !answer.trim()) m.answer = 'Please answer this so the department can prepare.';
    setMissing(m);
    if (!Object.keys(m).length) setReview(true); else setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  };
  const confirm = async () => {
    const err = await act.run(async () => { setDone(await api<Appointment>('/patient/appointments', 'POST', { doctorId, startsAt: at, reason, answer })); dispatchEvent(new Event(NOTICE_EVENT)); });
    if (err?.status === 409) { setParams({ doctor: String(doctorId) }); setReview(false); setSlot(''); setRound(r => r + 1); }
  };

  if (user && user.role !== 'patient') return <div className="mx-auto max-w-xl pt-10"><h1 className="text-3xl">Booking is for patient accounts</h1><p className="mt-3 text-muted">Sign in as a patient to book a visit.</p></div>;
  if (done) return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-xl pt-8 sm:pt-12">
      <CircleCheck className="size-14 text-success" strokeWidth={1.3} aria-hidden />
      <h1 ref={top} tabIndex={-1} className="mt-4 text-3xl sm:text-4xl">{done.status === 'confirmed' ? 'Your visit is booked' : 'We have your request'}</h1>
      <p className="mt-3 text-lg text-muted">{done.status === 'confirmed' ? 'We have saved your time. A reminder will appear in your notifications the day before.' : 'Your time is held. The department will confirm it, and you will see that in your notifications.'}</p>
      <div className="card mt-8 overflow-hidden"><div className="flex items-center gap-4 bg-primary p-6 text-white"><Portrait name={done.doctor_name} look={done.portrait} className="w-14" /><div><p className="font-display text-xl font-semibold">{longDate(done.starts_at)}</p><p>{time(done.starts_at)} to {time(done.ends_at)}</p></div></div>
        <dl className="grid gap-5 p-6 sm:grid-cols-2"><Detail label="Doctor">{done.doctor_name}</Detail><Detail label="Department">{done.department_name}</Detail><Detail label="Reference"><span className="tabular">{done.ref}</span></Detail><Detail label="Status"><StatusBadge status={done.status} /></Detail></dl>
        {done.preparation && <p className="flex gap-3 border-t border-line bg-ivory px-6 py-4 text-sm"><Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />{done.preparation}</p>}</div>
      <div className="mt-7 flex flex-wrap gap-3"><LinkButton to="/portal/appointments">See my visits</LinkButton><LinkButton to="/portal" look="secondary">Go to home</LinkButton></div>
    </motion.div>);

  // Someone arriving partway needs both lists before we know which step they are on.
  const waiting = params.size > 0 ? [departments, doctors].find(q => !q.data) : undefined;
  if (waiting) return <div className={user ? '' : 'pt-10'}><Async q={waiting as Query<unknown>}>{() => null}</Async></div>;

  return (
    <div className={user ? '' : 'pt-10'}>
      <h1 className="text-3xl">Book a visit</h1>
      <p className="mt-2 text-sm text-muted">For planned care only. In an emergency, call 112 or 108.</p>
      <p className="mt-6 text-sm font-medium text-primary sm:hidden" aria-hidden>Step {step + 1} of 5: {STEPS[step]}</p>
      <ol className="mt-3 mb-5 grid grid-cols-5 gap-2 sm:mt-6 sm:mb-8" aria-label="Booking steps">{STEPS.map((s, i) => (
        <li key={s}><button type="button" disabled={i >= step} aria-current={i === step ? 'step' : undefined} onClick={() => goTo(i)} className={`w-full border-t-4 text-left max-sm:min-h-6 sm:pt-2.5 sm:pb-2 text-sm font-medium transition-colors ${i === step ? 'border-primary text-primary' : i < step ? 'border-accent text-ink hover:text-primary' : 'border-line text-muted'}`}>
          <span className="flex items-center gap-1.5 max-sm:sr-only">{i < step && <Check className="size-4 text-primary" aria-hidden />}{s}</span></button></li>))}</ol>

      {act.error && <div className="mb-6"><FormError>{act.error}</FormError></div>}
      <div className="grid items-start gap-x-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <AnimatePresence mode="wait" initial={false}>
        <motion.section key={step} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          {step > 0 && <button type="button" onClick={() => goTo(step - 1)} className="link mb-3 inline-flex min-h-11 items-center gap-1.5"><ArrowLeft className="size-4" aria-hidden />Back</button>}
          <h2 ref={top} tabIndex={-1} className={`text-2xl ${step === 2 || step === 3 ? 'mb-6 max-lg:mb-2' : 'mb-6'}`}>{['Which department do you need?', `Choose a doctor in ${dep?.name}`, 'Choose a day and time', 'Why are you coming in?', 'Check and confirm'][step]}</h2>

          {(step === 2 || step === 3) && <p className="mb-6 text-muted lg:hidden">With {doctor!.name}, {rupees(doctor!.fee)}{step > 2 && `. ${friendlyDay(at)}, ${time(at)}`}</p>}

          {step === 0 && <Async q={departments}>{list => <ul className="card divide-y divide-line overflow-hidden">{list.map((d, i) => { const next = doctors.data?.filter(x => x.department_id === d.id && x.next_slot).map(x => x.next_slot!).sort()[0]; return (
            <li key={d.id}><button type="button" onClick={() => put({ department: String(d.id) })} className="group grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-4 text-left transition-colors hover:bg-primary-soft sm:gap-x-6 sm:px-6"><Door i={i} icon={d.icon} open={next?.slice(0, 10) === today()} className="h-16 w-13" />
              <span className="grid min-w-0 gap-x-6 gap-y-1 sm:grid-cols-[minmax(0,1fr)_10rem] sm:items-center"><span><span className="block font-display text-lg font-semibold tracking-tight">{d.name}</span><span className="block text-sm text-muted">{d.about}</span></span><span className="text-sm">{next ? <><span className="font-semibold text-primary">{friendlyDay(next)}, {time(next)}</span><span className="block text-muted">{d.needs_approval ? 'Needs approval' : 'Confirmed at once'}</span></> : <span className="text-muted">No open times</span>}</span></span>
              <ChevronRight className="size-5 text-edge transition-transform group-hover:translate-x-1 group-hover:text-primary" aria-hidden /></button></li>); })}</ul>}</Async>}

          {step === 1 && <Async q={doctors}>{list => { const here = list.filter(d => d.department_id === dep!.id); return here.length ? <ul className="card divide-y divide-line overflow-hidden">{here.map(d => <li key={d.id}><DoctorRow d={d} to={`/book?doctor=${d.id}`}>{d.bio} Speaks {d.languages}.</DoctorRow></li>)}</ul> : <p className="text-muted">No doctors are taking bookings here yet. Please choose another department.</p>; }}</Async>}

          {step === 2 && <><div className="card p-5 sm:p-7"><SlotPicker key={round} doctorId={doctorId} value={slot} onPick={setSlot} /></div>
            <div className={`mt-5 ${slot ? `sticky z-10 ${user ? 'bottom-20 lg:bottom-6' : 'bottom-4'}` : ''}`}><Button className={`min-h-14 w-full ${slot ? 'shadow-float' : ''}`} disabled={!slot} onClick={toDetails}>{slot ? `Continue with ${friendlyDay(slot)}, ${time(slot)}` : 'Choose a time to continue'}</Button></div></>}

          {step === 3 && <form noValidate onSubmit={e => { e.preventDefault(); toReview(); }} className="card space-y-6 p-5 sm:p-8">
            <TextArea label="Reason for your visit" hint="A sentence or two is enough. Only your care team sees this." value={reason} onChange={setReason} maxLength={500} rows={4} error={missing.reason ?? act.fields.reason} />
            {dep!.question && <TextField label={dep!.question} hint={dep!.needs_approval ? 'Booking staff read this answer to approve your visit.' : undefined} value={answer} onChange={setAnswer} maxLength={300} error={missing.answer ?? act.fields.answer} />}
            {dep!.preparation && <p className="flex gap-3 rounded-lg bg-accent-soft px-4 py-3 text-sm"><Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />{dep!.preparation}</p>}
            <Button type="submit" className="w-full sm:w-auto">Review booking</Button></form>}

          {step === 4 && <div className="card p-5 sm:p-8">
            <div className="flex items-center gap-4 border-b border-line pb-6"><Portrait name={doctor!.name} look={doctor!.portrait} className="w-16" /><div><p className="font-display text-xl font-semibold">{longDate(at)}, {time(at)}</p><p className="text-muted">{doctor!.name}, {dep!.name}</p></div></div>
            <dl className="grid gap-5 py-6 sm:grid-cols-2"><Detail label="Patient">{user?.name}</Detail><Detail label="Length">{dep!.duration_min} minutes</Detail><Detail label="Fee">{rupees(doctor!.fee)}, paid at the hospital</Detail><Detail label="Where">Nandi Hospital, 14 Hill View Road</Detail><div className="sm:col-span-2"><Detail label="Reason">{reason}</Detail></div>{dep!.question && <div className="sm:col-span-2"><Detail label={dep!.question}>{answer}</Detail></div>}</dl>
            {dep!.needs_approval && <p className="mb-6 flex gap-3 rounded-lg bg-warning-soft px-4 py-3 text-sm"><Info className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />{dep!.name} checks each request. We hold your time until they confirm.</p>}
            <div className="flex flex-col gap-3 sm:flex-row"><Button busy={act.busy} onClick={confirm}>{dep!.needs_approval ? 'Send request' : 'Confirm visit'}</Button><Button look="secondary" onClick={() => goTo(2)}>Change time</Button></div></div>}
        </motion.section>
      </AnimatePresence>
        {/* What has been chosen so far. A line under the heading says the same on phones. */}
        {step < 4 && <aside aria-label="Your visit so far" className="sticky top-28 rounded-xl bg-sage-soft p-6 max-lg:hidden"><h2 className="text-lg">Your visit</h2>
          {doctor && <Portrait name={doctor.name} look={doctor.portrait} className="mt-4 w-24" />}
          {!dep ? <p className="mt-2 text-sm text-muted">Your choices appear here as you go.</p> : <dl className="mt-4 space-y-4">{([['Department', dep?.name], ['Doctor', doctor?.name], ['When', step === 2 && slot ? `${friendlyDay(slot)}, ${time(slot)}` : at && `${longDate(at)}, ${time(at)}`], ['Fee', doctor && `${rupees(doctor.fee)}, paid at the hospital`]] as const).map(([label, v]) => <div key={label}><dt className="text-sm text-muted">{label}</dt><dd className={v ? 'font-medium' : 'text-muted'}>{v || 'Not chosen yet'}</dd></div>)}</dl>}</aside>}
      </div>
      {step === 0 && <p className="mt-6 text-muted">Not sure? <Link to="/book?department=1" className="link">Start with general medicine</Link>. They can refer you on.</p>}
    </div>
  );
}
