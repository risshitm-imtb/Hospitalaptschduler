import { useState } from 'react';
import { Link } from 'react-router';
import { Pencil } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../components/Toast';
import { Async, Button, Detail, FormError, PageHeader, SelectField, TextArea, TextField, Toggle } from '../../components/ui';
import { useAction, useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import { api } from '../../services/api';
import type { LogEntry, Profile } from '../../types';
import { age, mediumDate, stamp, today } from '../../utils/format';

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="grid gap-5 border-t border-line py-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10"><h2 className="text-lg">{title}</h2>{children}</section>;

export function ProfilePage() {
  useTitle('Profile');
  const q = useApi<Profile>('/patient/profile'), [edit, setEdit] = useState(false);
  return (
    <>
      <PageHeader title="Profile" intro="Keep this up to date so your doctor has the right information." action={!edit && q.data && <Button look="secondary" onClick={() => setEdit(true)}><Pencil className="size-4" aria-hidden />Edit details</Button>} />
      <Async q={q}>{p => edit ? <EditForm p={p} onDone={saved => { setEdit(false); if (saved) void q.reload(); }} /> : <>
        <Section title="Personal"><dl className="grid gap-5 sm:grid-cols-2"><Detail label="Full name">{p.name}</Detail><Detail label="Date of birth">{mediumDate(p.dob)} ({age(p.dob)} years)</Detail><Detail label="Gender">{p.gender}</Detail></dl></Section>
        <Section title="Contact"><dl className="grid gap-5 sm:grid-cols-2"><Detail label="Email">{p.email}</Detail><Detail label="Phone">{p.phone}</Detail><Detail label="Address">{p.address}</Detail></dl></Section>
        <Section title="Emergency contact"><dl className="grid gap-5 sm:grid-cols-2"><Detail label="Name">{p.emergency_name}</Detail><Detail label="Phone">{p.emergency_phone}</Detail></dl></Section>
        <Section title="Medical"><dl className="grid gap-5 sm:grid-cols-2"><Detail label="Blood group">{p.blood_group}</Detail><Detail label="Allergies">{p.allergies}</Detail><Detail label="Ongoing conditions">{p.conditions}</Detail><Detail label="Regular medicines">{p.medicines}</Detail></dl></Section>
        <PrivacySection p={p} reload={q.reload} />
      </>}</Async>
    </>
  );
}

function PrivacySection({ p, reload }: { p: Profile; reload: () => Promise<void> }) {
  const act = useAction(), toast = useToast(), log = useApi<LogEntry[]>('/patient/access-log');
  const change = (v: boolean) => act.run(async () => { await api('/patient/privacy', 'PUT', { share_history: v }); await reload(); void log.reload(); toast('Privacy choice saved.'); });
  return (
    <Section title="Privacy"><div className="space-y-8">
      <Toggle label="Share past summaries with all my doctors" hint="When off, each doctor sees only the summaries they wrote. Allergies and medicines are always shown to your doctor." checked={p.share_history} disabled={act.busy} onChange={v => void change(v)} />
      <FormError>{act.error}</FormError>
      <div><h3 className="mb-3 text-base">Who has opened your record</h3><Async q={log}>{list => list.length ? <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-lg border border-line bg-white" tabIndex={0} aria-label="Access history">{list.map(l => <li key={l.id} className="flex flex-wrap justify-between gap-x-6 px-4 py-3"><span><span className="font-medium">{l.actor_role === 'patient' ? 'You' : l.actor_name ?? 'Former staff'}</span><span className="block text-sm text-muted">{l.action}</span></span><span className="text-sm text-muted">{stamp(l.created_at)}</span></li>)}</ul> : <p className="text-muted">Nobody has opened your record.</p>}</Async></div>
      <Link to="/privacy" className="link">Read the privacy notice</Link>
    </div></Section>
  );
}

function EditForm({ p, onDone }: { p: Profile; onDone: (saved: boolean) => void }) {
  const [f, setF] = useState(() => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v ?? ''])) as Record<string, string>), act = useAction(), toast = useToast(), { user, setUser } = useAuth();
  const bind = (k: string) => ({ value: f[k], onChange: (v: string) => setF(o => ({ ...o, [k]: v })), error: act.fields[k] });
  const save = () => act.run(async () => { await api('/patient/profile', 'PUT', f); setUser({ ...user!, name: f.name.trim() }); toast('Profile saved.'); onDone(true); });
  return (
    <form noValidate onSubmit={e => { e.preventDefault(); void save(); }}>
      <Section title="Personal"><div className="grid gap-5 sm:grid-cols-2"><TextField label="Full name" {...bind('name')} /><TextField label="Date of birth" type="date" max={today()} {...bind('dob')} /><SelectField label="Gender" optional {...bind('gender')}><option value="">Prefer not to say</option>{['Woman', 'Man', 'Non-binary', 'Another gender'].map(g => <option key={g}>{g}</option>)}</SelectField></div></Section>
      <Section title="Contact"><div className="grid gap-5 sm:grid-cols-2"><TextField label="Phone number" type="tel" {...bind('phone')} /><TextField label="Address" {...bind('address')} /><p className="text-sm text-muted sm:col-span-2">Your email, {p.email}, is used to sign in and cannot be changed here.</p></div></Section>
      <Section title="Emergency contact"><div className="grid gap-5 sm:grid-cols-2"><TextField label="Name" optional {...bind('emergency_name')} /><TextField label="Phone number" type="tel" optional {...bind('emergency_phone')} /></div></Section>
      <Section title="Medical"><div className="grid gap-5 sm:grid-cols-2"><SelectField label="Blood group" optional {...bind('blood_group')}><option value="">Not sure</option>{['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(g => <option key={g}>{g}</option>)}</SelectField><TextArea label="Allergies" optional {...bind('allergies')} /><TextArea label="Ongoing conditions" optional {...bind('conditions')} /><TextArea label="Regular medicines" optional {...bind('medicines')} /></div></Section>
      <FormError>{act.error}</FormError>
      <div className="mt-5 flex flex-wrap gap-3"><Button type="submit" busy={act.busy}>Save changes</Button><Button look="secondary" onClick={() => onDone(false)}>Discard changes</Button></div>
    </form>
  );
}
