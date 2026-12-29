import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import { Activity, Bell, Phone, Building2, CalendarClock, CalendarDays, CalendarPlus, Ellipsis, FileText, House, LogOut, Settings, SlidersHorizontal, Stethoscope, User as UserIcon, Users, type LucideIcon } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { Brand, EmergencyBar } from '../components/Brand';
import { NOTICE_EVENT } from '../components/Notices';
import { Button, Dialog } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { useToast } from '../components/Toast';
import type { Notice, Role } from '../types';
import { homeFor, initials } from '../utils/format';
import { Outage } from './Outage';
import { PageFade, SkipLink } from './PageFade';

type Item = [to: string, label: string, icon: LucideIcon];
const NAV: Record<Role, Item[]> = {
  patient: [['/portal', 'Home', House], ['/portal/appointments', 'Visits', CalendarDays], ['/book', 'Book', CalendarPlus], ['/portal/records', 'Records', FileText], ['/portal/profile', 'Profile', UserIcon]],
  doctor: [['/doctor', 'Today', CalendarClock], ['/doctor/upcoming', 'Upcoming', CalendarDays], ['/doctor/availability', 'My hours', SlidersHorizontal]],
  admin: [['/admin', 'Overview', House], ['/admin/appointments?status=upcoming', 'Visits', CalendarDays], ['/admin/patients', 'Patients', Users], ['/admin/doctors', 'Doctors', Stethoscope], ['/admin/departments', 'Departments', Building2], ['/admin/activity', 'Activity log', Activity], ['/admin/settings', 'Portal settings', Settings]],
};
const AREA: Record<Role, string> = { patient: 'Patient', doctor: 'Doctor', admin: 'Administrator' };
const PORTAL: Record<Role, string> = { patient: 'Patient portal', doctor: 'Doctor’s schedule', admin: 'Administration' };

export function PortalLayout() {
  const { user, online, signOut } = useAuth(), go = useNavigate(), toast = useToast();
  const [more, setMore] = useState(false), [leaving, setLeaving] = useState(false);
  const role = user!.role, items = NAV[role], home = homeFor[role], noticesAt = `${home}/notifications`;
  const notices = useApi<Notice[]>('/notifications'), unread = notices.data?.filter(n => !n.read_at).length ?? 0;
  useEffect(() => {
    const refresh = () => void notices.reload(), t = setInterval(refresh, 60_000);
    addEventListener(NOTICE_EVENT, refresh);
    return () => { clearInterval(t); removeEventListener(NOTICE_EVENT, refresh); };
  }, [notices.reload]);
  const leave = async () => {
    setLeaving(true);
    try { await signOut(); go('/'); } catch { toast('We could not sign you out. Please try again.', 'error'); setLeaving(false); }
  };
  const bottom = items.length > 5 ? items.slice(0, 4) : items;
  const bell = <Link to={noticesAt} aria-label={`Notifications${unread ? `, ${unread} new` : ''}`} className="relative grid size-11 place-items-center rounded-full text-primary transition-colors hover:bg-primary-soft"><Bell className="size-5" aria-hidden />{unread > 0 && <span className="tabular absolute top-0.5 right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-sm leading-none font-semibold text-white" aria-hidden>{unread > 9 ? '9+' : unread}</span>}</Link>;
  const side = ({ isActive }: { isActive: boolean }) => `flex min-h-12 items-center gap-3 rounded-md px-3.5 font-medium transition-colors ${isActive ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-white hover:text-ink'}`;

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <SkipLink />
      <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto border-r border-line px-4 py-6 lg:flex">
        <div className="px-2"><Brand to={home} area={PORTAL[user!.role]} /></div>
        <nav aria-label="Main" className="mt-9 flex flex-col gap-1">{items.map(([to, t, I]) => <NavLink key={to} to={to} end={to === home} className={side}><I className="size-5" strokeWidth={1.7} aria-hidden />{t}</NavLink>)}
          <NavLink to={noticesAt} className={side}><Bell className="size-5" strokeWidth={1.7} aria-hidden />Notifications{unread > 0 && <span className="tabular ml-auto rounded-full bg-primary px-2 text-sm font-semibold text-white">{unread}<span className="sr-only"> new</span></span>}</NavLink></nav>
        <div className="mt-auto pt-6">
          <aside aria-label="Emergency" className="mb-5 rounded-lg bg-danger-soft p-3.5 text-sm"><p className="flex items-center gap-2 font-semibold text-danger"><Phone className="size-4" aria-hidden />Emergency <a href="tel:112" className="py-1 underline underline-offset-4">112</a> or <a href="tel:108" className="py-1 underline underline-offset-4">108</a></p><a href="/emergency.html" className="inline-block py-1 underline underline-offset-4">Where to come</a></aside>
          <div className="flex items-center gap-3 px-2"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-sage-soft text-sm font-semibold text-primary" aria-hidden>{initials(user!.name)}</span><span className="min-w-0"><span className="block leading-snug font-medium">{user!.name}</span><span className="block text-sm text-muted">{AREA[role]}</span></span><button type="button" onClick={leave} disabled={leaving} aria-label="Sign out" title="Sign out" className="ml-auto grid size-11 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-white hover:text-ink"><LogOut className="size-5" strokeWidth={1.7} aria-hidden /></button></div>
        </div>
      </aside>
      <div className="flex min-h-dvh min-w-0 flex-col">
        <EmergencyBar className="lg:hidden" />
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-line bg-ivory px-4 sm:px-8 lg:hidden">
          <Brand to={home} area={PORTAL[user!.role]} />{bell}
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-32 sm:px-8 lg:pt-10 lg:pb-16">{online || role !== 'patient' ? <PageFade /> : <Outage />}</main>
      </div>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {bottom.map(([to, t, I]) => <NavLink key={to} to={to} end={to === home} className={({ isActive }) => `flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-sm font-medium ${isActive ? 'text-primary' : 'text-muted'}`}>{({ isActive }) => <><span className={`rounded-full px-4 py-0.5 transition-colors ${isActive ? 'bg-primary-soft' : ''}`}><I className="size-5" strokeWidth={1.7} aria-hidden /></span>{t}</>}</NavLink>)}
        <button type="button" onClick={() => setMore(true)} className="flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-sm font-medium text-muted"><span className="py-0.5"><Ellipsis className="size-5" aria-hidden /></span>More</button>
      </nav>
      <Dialog open={more} onClose={() => setMore(false)} title={user!.name}>
        <div className="flex flex-col">{items.slice(bottom.length).map(([to, t, I]) => <Link key={to} to={to} onClick={() => setMore(false)} className="flex items-center gap-3 border-b border-line py-3.5 font-medium"><I className="size-5 text-primary" strokeWidth={1.7} aria-hidden />{t}</Link>)}</div>
        <Button look="secondary" className="mt-5 w-full" busy={leaving} onClick={leave}><LogOut className="size-4" aria-hidden />Sign out</Button>
      </Dialog>
    </div>
  );
}
