// All appointment times are hospital wall-clock strings: "YYYY-MM-DD" and "YYYY-MM-DDTHH:MM".
export const HOSPITAL_TZ = 'Asia/Kolkata';

export function hospitalNow(at = new Date()): string {
  return at.toLocaleString('sv-SE', { timeZone: HOSPITAL_TZ }).slice(0, 16).replace(' ', 'T');
}
export const today = () => hospitalNow().slice(0, 10);

const utc = (s: string) => Date.parse(s.length === 10 ? `${s}T00:00Z` : `${s}Z`);
export const addMinutes = (stamp: string, n: number) => new Date(utc(stamp) + n * 60_000).toISOString().slice(0, 16);
export const addDays = (date: string, n: number) => new Date(utc(date) + n * 86_400_000).toISOString().slice(0, 10);
export const weekday = (date: string) => new Date(utc(date)).getUTCDay();

export const longDate = (s: string) =>
  new Date(utc(s)).toLocaleDateString('en-IN', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
export const clock = (s: string) =>
  new Date(utc(s)).toLocaleTimeString('en-IN', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' });
