import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { Eye, EyeOff, Lock, MailCheck } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { Button, FormError, LinkButton, SelectField, TextField } from '../../components/ui';
import { Door } from '../../components/Doors';
import { useToast } from '../../components/Toast';
import { useAction } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import { api } from '../../services/api';
import type { User } from '../../types';
import { homeFor, safeNext, today } from '../../utils/format';

const Shell = ({ title, intro, children, wide }: { title: string; intro: ReactNode; children: ReactNode; wide?: boolean }) => (
  <div className={`grid items-stretch gap-x-16 pt-10 sm:pt-14 ${wide ? 'lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]' : 'lg:grid-cols-2'}`}>
    <div className={wide ? '' : 'mx-auto w-full max-w-md'}><h1 className="text-3xl">{title}</h1><p className="mt-2 text-muted">{intro}</p><div className="mt-7">{children}</div></div>
    <div aria-hidden className="sticky top-28 flex h-[min(38rem,calc(100dvh-10rem))] items-end justify-center gap-5 overflow-hidden rounded-xl bg-sage-soft px-8 max-lg:hidden">{(wide ? [1] : [0, 1, 2]).map(i => <Door key={i} i={i} open={i === 1} className={`max-w-60 flex-1 ${i === 1 ? 'h-4/5' : 'h-3/5'}`} />)}</div>
  </div>
);
function PasswordField({ label, value, onChange, error, hint, fresh }: { label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string; fresh?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative"><TextField label={label} type={show ? 'text' : 'password'} value={value} onChange={onChange} error={error} hint={hint} autoComplete={fresh ? 'new-password' : 'current-password'} />
      <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute top-7.5 right-1 grid size-11 place-items-center rounded-md bg-white text-muted hover:text-primary">{show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</button></div>
  );
}
const nextPart = (n: string | null) => n ? `?next=${encodeURIComponent(n)}` : '';

export function Login() {
  useTitle('Sign in');
  const { user, demo, setUser } = useAuth(), [params] = useSearchParams(), go = useNavigate(), act = useAction();
  const next = safeNext(params.get('next')), [login, setLogin] = useState(''), [password, setPassword] = useState('');
  const enter = (body: { login: string; password: string }) => act.run(async () => {
    const r = await api<{ user: User }>('/auth/login', 'POST', body);
    setUser(r.user); go(r.user.role === 'patient' && next ? next : homeFor[r.user.role], { replace: true });
  });
  if (user && !act.busy) return <Navigate to={user.role === 'patient' && next ? next : homeFor[user.role]} replace />;
  return (
    <Shell title="Sign in" intro={next?.startsWith('/book') ? 'Sign in to finish booking. Your chosen time is kept on this page.' : 'Use the email or phone number you registered with.'}>
      <form noValidate className="space-y-5" onSubmit={e => { e.preventDefault(); void enter({ login, password }); }}>
        <FormError>{!Object.keys(act.fields).length && act.error}</FormError>
        <TextField label="Email or phone number" value={login} onChange={setLogin} autoComplete="username" error={act.fields.login} />
        <PasswordField label="Password" value={password} onChange={setPassword} error={act.fields.password} />
        <Button type="submit" className="w-full" busy={act.busy}>Sign in</Button>
        <div className="flex flex-wrap justify-between gap-x-6"><Link to="/forgot-password" className="link py-2">Forgot password?</Link><Link to={`/register${nextPart(next)}`} className="link py-2">Create an account</Link></div>
      </form>
      {demo && <div className="mt-6 border-t border-line pt-5"><h2 className="text-base">Try the demonstration</h2><p className="mb-3 text-sm text-muted">These people are invented. Choose one to sign in.</p>
        <div className="grid gap-2">{demo.map(d => <Button key={d.role} look="secondary" small disabled={act.busy} onClick={() => void enter(d)} className="justify-between!"><span>{{ patient: 'Patient', doctor: 'Doctor', admin: 'Administrator' }[d.role]}</span><span className="font-normal text-muted">{d.name}</span></Button>)}</div></div>}
    </Shell>
  );
}

export function Register() {
  useTitle('Register');
  const { user, setUser } = useAuth(), [params] = useSearchParams(), go = useNavigate(), act = useAction(), toast = useToast();
  const next = safeNext(params.get('next')), [f, setF] = useState({ name: '', email: '', phone: '', dob: '', gender: '', address: '', password: '', again: '' }), [consent, setConsent] = useState(false), [mismatch, setMismatch] = useState('');
  const bind = (k: keyof typeof f) => ({ value: f[k], onChange: (v: string) => setF(o => ({ ...o, [k]: v })), error: act.fields[k] });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setMismatch(f.password !== f.again ? 'The two passwords do not match.' : '');
    if (f.password !== f.again) return;
    const { again: _, ...body } = f;
    void act.run(async () => { const r = await api<{ user: User }>('/auth/register', 'POST', { ...body, consent }); setUser(r.user); toast('Registration complete.'); go(next ?? '/portal', { replace: true }); });
  };
  if (user && !act.busy) return <Navigate to={next ?? homeFor[user.role]} replace />;
  return (
    <Shell wide title="Create your account" intro={<>Already registered? <Link to={`/login${nextPart(next)}`} className="link">Sign in</Link></>}>
      <p className="mb-6 rounded-lg bg-warning-soft px-4 py-3 text-sm">This is a student prototype. Please use made-up details, not your own.</p>
      <form noValidate onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
        <TextField className="sm:col-span-2" label="Full name" autoComplete="name" {...bind('name')} />
        <TextField label="Email" type="email" autoComplete="email" {...bind('email')} />
        <TextField label="Phone number" type="tel" autoComplete="tel" {...bind('phone')} />
        <TextField label="Date of birth" type="date" max={today()} autoComplete="bday" {...bind('dob')} />
        <SelectField label="Gender" optional {...bind('gender')}><option value="">Prefer not to say</option><option>Woman</option><option>Man</option><option>Non-binary</option><option>Another gender</option></SelectField>
        <TextField className="sm:col-span-2" label="Address" autoComplete="street-address" {...bind('address')} />
        <PasswordField fresh label="Password" hint="At least 10 characters, with a letter and a number." {...bind('password')} />
        <PasswordField fresh label="Password again" value={f.again} onChange={v => { setMismatch(''); setF(o => ({ ...o, again: v })); }} error={mismatch} />
        <div className="rounded-lg bg-primary-soft p-4 text-sm sm:col-span-2"><p className="flex gap-3"><Lock className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden /><span>Your details are used to arrange your care. Doctors see them only if you have a visit together, and you can see who opened your record. <Link to="/privacy" className="link">Read the privacy notice</Link></span></p>
          <label className="mt-3 flex min-h-11 items-center gap-3 font-medium"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} aria-invalid={act.fields.consent ? true : undefined} className="size-5 accent-primary" />I have read the privacy notice</label>{act.fields.consent && <p className="text-danger">{act.fields.consent}</p>}</div>
        <div className="space-y-4 sm:col-span-2"><FormError>{act.error}</FormError><Button type="submit" className="w-full" busy={act.busy}>Create account</Button></div>
      </form>
    </Shell>
  );
}

export function Forgot() {
  useTitle('Forgot password');
  const { demo } = useAuth(), [email, setEmail] = useState(''), [sent, setSent] = useState(false), act = useAction();
  return (
    <Shell title="Forgot your password?" intro="Enter your email and we will prepare a link to choose a new one.">
      {sent ? <div role="status"><MailCheck className="size-10 text-success" strokeWidth={1.4} aria-hidden /><h2 className="mt-3 text-xl">Request received</h2><p className="mt-2 text-muted">If an account uses that email, a link is on its way. It works once, for one hour.</p>{demo && <p className="mt-4 rounded-lg bg-warning-soft px-4 py-3 text-sm">Demonstration mode does not send email. The message is saved on the server in <code>data/outbox/outbox.txt</code>.</p>}<LinkButton to="/login" look="secondary" className="mt-5">Back to sign in</LinkButton></div>
        : <form noValidate className="space-y-5" onSubmit={e => { e.preventDefault(); void act.run(async () => { await api('/auth/forgot', 'POST', { email }); setSent(true); }); }}><FormError>{!act.fields.email && act.error}</FormError><TextField label="Email" type="email" autoComplete="email" value={email} onChange={setEmail} error={act.fields.email} /><Button type="submit" className="w-full" busy={act.busy}>Send link</Button></form>}
    </Shell>
  );
}

export function Reset() {
  useTitle('Choose a new password');
  // The token sits after "#", which browsers never send to the server or write to its logs.
  const [token] = useState(() => location.hash.slice(1)), [password, setPassword] = useState(''), act = useAction(), toast = useToast(), go = useNavigate();
  return (
    <Shell title="Choose a new password" intro="You will be signed out everywhere else.">
      <form noValidate className="space-y-5" onSubmit={e => { e.preventDefault(); void act.run(async () => { await api('/auth/reset', 'POST', { token, password }); toast('Password saved. You can sign in now.'); go('/login', { replace: true }); }); }}>
        <FormError>{!act.fields.password && act.error}</FormError><PasswordField fresh label="New password" hint="At least 10 characters, with a letter and a number." value={password} onChange={setPassword} error={act.fields.password} /><Button type="submit" className="w-full" busy={act.busy}>Save password</Button>
      </form>
    </Shell>
  );
}
