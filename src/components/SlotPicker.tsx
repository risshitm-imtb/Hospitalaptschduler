import { useEffect, useState } from 'react';
import { CalendarX, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { addDays, daysBetween, friendlyDay, longDate, monthYear, part, plural, time, weekday } from '../utils/format';
import type { Day } from '../types';
import { Async, Button, Empty, Skeleton } from './ui';

const REASON = { day_off: 'not a clinic day', leave: 'doctor away', full: 'fully booked' };

/** Calendar and times for one doctor. `moving` frees up the visit being rescheduled. */
export function SlotPicker({ doctorId, moving, current, value, onPick }: { doctorId: number; moving?: number; current?: string; value: string; onPick: (slot: string) => void }) {
  const q = useApi<Day[]>(`/doctors/${doctorId}/availability${moving ? `?moving=${moving}` : ''}`);
  return <Async q={q} skeleton={<div className="space-y-4" role="status" aria-label="Loading times"><Skeleton className="h-12" /><Skeleton className="h-72" /></div>}>{days => <Picker days={current ? days.map(d => ({ ...d, slots: d.slots.filter(s => s !== current) })) : days} value={value} onPick={onPick} />}</Async>;
}

function Picker({ days, value, onPick }: { days: Day[]; value: string; onPick: (s: string) => void }) {
  const first = days.find(d => d.slots.length);
  const [date, setDate] = useState(value.slice(0, 10) || first?.date || '');
  // Four weeks at a time from this week, so the end of a month never leaves an almost empty page.
  const week = days.length ? addDays(days[0].date, -weekday(days[0].date)) : '';
  const pageOf = (d: string) => d && week ? Math.floor(daysBetween(week, d) / 28) : 0;
  const [page, setPage] = useState(() => pageOf(date));
  useEffect(() => { if (value) { setDate(value.slice(0, 10)); setPage(pageOf(value.slice(0, 10))); } }, [value]);
  if (!first) return <Empty icon={CalendarX} title="No open times right now">Please try another doctor in this department, or check again tomorrow.</Empty>;

  const start = addDays(week, page * 28), end = addDays(start, 27), last = pageOf(days.at(-1)!.date), cells = Array.from({ length: 28 }, (_, i) => addDays(start, i));
  const byDate = new Map(days.map(d => [d.date, d])), slots = byDate.get(date)?.slots ?? [];
  const group = (label: string, list: string[]) => list.length > 0 && (
    <div className="mt-4"><h4 className="mb-2 text-sm text-muted">{label}</h4>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">{list.map(s => (
        <button key={s} type="button" aria-pressed={value === s} onClick={() => onPick(s)} className={`tabular min-h-12 rounded-md whitespace-nowrap border text-sm font-medium transition-colors ${value === s ? 'border-primary bg-primary text-white' : 'border-edge bg-white text-primary hover:border-primary hover:bg-primary-soft'}`}>{time(s)}</button>))}</div></div>);
  const jump = () => { setDate(first.date); setPage(pageOf(first.date)); onPick(first.slots[0]); };

  return (
    <div>
      <button type="button" onClick={jump} className="mb-6 flex w-full items-center gap-3 rounded-lg bg-accent-soft px-4 py-3 text-left transition-colors hover:bg-primary-soft">
        <Clock className="size-5 shrink-0 text-primary" aria-hidden /><span><span className="block text-sm text-muted">Earliest time</span><span className="font-medium">{friendlyDay(first.date)}, {time(first.slots[0])}</span></span><ChevronRight className="ml-auto size-5 text-primary" aria-hidden />
      </button>
      <div className="grid gap-8 xl:grid-cols-2">
        <div>
          <div className="mb-3 flex items-center justify-between"><h3 className="text-lg" aria-live="polite">{monthYear(start) === monthYear(end) ? monthYear(start) : `${part(start, { month: 'short' })} to ${part(end, { month: 'short', year: 'numeric' })}`}</h3>
            <div className="flex"><Button look="quiet" small disabled={page <= 0} onClick={() => setPage(page - 1)} aria-label="Earlier weeks"><ChevronLeft className="size-5" /></Button><Button look="quiet" small disabled={page >= last} onClick={() => setPage(page + 1)} aria-label="Later weeks"><ChevronRight className="size-5" /></Button></div></div>
          <div className="grid grid-cols-7 gap-1 text-center text-sm text-muted" aria-hidden>{['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => <span key={d} className="py-1">{d}</span>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map(d => {
              const day = byDate.get(d), open = !!day?.slots.length, on = d === date;
              return <button key={d} type="button" disabled={!open} aria-pressed={on} aria-label={`${longDate(d)}, ${open ? plural(day!.slots.length, 'open time') : day?.closed ? REASON[day.closed] : 'not open for booking'}`} onClick={() => setDate(d)}
                className={`tabular aspect-square max-h-14 min-h-10 w-full leading-tight rounded-md font-medium transition-colors ${on ? 'bg-primary text-white' : open ? 'bg-sage-soft text-primary hover:bg-accent-soft' : 'font-normal text-muted/70'}`}>{d.endsWith('-01') && <span className="block text-sm leading-none font-normal">{part(d, { month: 'short' })}</span>}{+d.slice(8)}</button>;
            })}
          </div>
          <p className="mt-3 flex items-center gap-2 text-sm text-muted"><span className="size-4 rounded-sm bg-sage-soft" aria-hidden />Days with open times</p>
        </div>
        <div aria-live="polite">
          <h3 className="text-lg">{date ? longDate(date) : 'Choose a day'}</h3>
          {group('Morning', slots.filter(s => s.slice(11) < '12:00'))}{group('Afternoon', slots.filter(s => s.slice(11) >= '12:00'))}
        </div>
      </div>
    </div>
  );
}
