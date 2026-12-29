import type { Status } from '../types';

// Appointment times are the hospital's own clock time, so they are read and shown without conversion.
const utc = (s: string) => new Date(s.length === 10 ? `${s}T00:00Z` : `${s}Z`);
const fmt = (s: string, o: Intl.DateTimeFormatOptions) => utc(s).toLocaleString('en-IN', { timeZone: 'UTC', ...o });

export const today = () => new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }).slice(0, 10);
export const now = () => new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }).slice(0, 16).replace(' ', 'T');
export const addDays = (d: string, n: number) => new Date(+utc(d) + n * 86_400_000).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((+utc(b) - +utc(a)) / 86_400_000);
export const weekday = (d: string) => utc(d).getUTCDay();
export const time = (s: string) => fmt(s, { hour: 'numeric', minute: '2-digit' });
export const clock = (t: string) => time(`2026-01-01T${t}`);
export const longDate = (s: string) => fmt(s, { weekday: 'long', day: 'numeric', month: 'long' });
export const mediumDate = (s: string) => fmt(s, { day: 'numeric', month: 'short', year: 'numeric' });
export const shortDate = (s: string) => fmt(s, { weekday: 'short', day: 'numeric', month: 'short' });
export const monthYear = (s: string) => fmt(s, { month: 'long', year: 'numeric' });
export const part = (s: string, o: Intl.DateTimeFormatOptions) => fmt(s, o);
export const friendlyDay = (s: string) => { const d = s.slice(0, 10); return d === today() ? 'Today' : d === addDays(today(), 1) ? 'Tomorrow' : shortDate(s); };
export const stamp = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const rupees = (n: number) => n ? `₹${n.toLocaleString('en-IN')}` : 'Free';
export const age = (dob: string) => { const t = today(); return +t.slice(0, 4) - +dob.slice(0, 4) - (t.slice(5) < dob.slice(5) ? 1 : 0); };
export const firstName = (n: string) => n.replace(/^Dr\. /, '').split(' ')[0];
export const initials = (n: string) => n.replace(/^Dr\. /, '').split(/\s+/).map(w => [...w][0]).slice(0, 2).join('').toUpperCase();
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const STATUS: Record<Status, string> = { requested: 'Waiting for approval', confirmed: 'Confirmed', in_progress: 'In progress', completed: 'Completed', cancelled: 'Cancelled', no_show: 'Missed' };
export const isUpcoming = (a: { status: Status; ends_at: string }) => a.status === 'in_progress' || (['requested', 'confirmed'].includes(a.status) && a.ends_at > now());
export const canChange = (a: { status: Status; starts_at: string }) => ['requested', 'confirmed'].includes(a.status) && a.starts_at > now();
/** Only paths inside this site are followed after signing in. */
export const safeNext = (n: string | null) => n && /^\/(?![/\\])/.test(n) ? n : null;
export const homeFor = { patient: '/portal', doctor: '/doctor', admin: '/admin' } as const;
