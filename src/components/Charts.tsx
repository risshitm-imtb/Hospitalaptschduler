import { useState } from 'react';
import { plural, shortDate, part } from '../utils/format';

/** Visits per day. One series, so one colour and no legend; the table carries the same numbers. */
export function DayBars({ data }: { data: { date: string; n: number }[] }) {
  const [on, setOn] = useState<number | null>(null), max = Math.max(4, Math.ceil(Math.max(...data.map(d => d.n)) / 4) * 4), show = on ?? data.length - 1;
  return (
    <figure>
      <p className="mb-4" aria-live="polite"><span className="tabular font-display text-2xl font-semibold">{data[show].n}</span> <span className="text-muted">{data[show].n === 1 ? 'visit' : 'visits'}, {show === data.length - 1 ? 'today' : shortDate(data[show].date)}</span></p>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3" onMouseLeave={() => setOn(null)}>
        <div className="tabular flex h-52 flex-col justify-between text-right text-sm leading-none text-muted" aria-hidden>{[max, max / 2, 0].map(n => <span key={n}>{n}</span>)}</div>
        <div className="relative flex h-52 border-b border-edge" role="list" aria-label="Visits per day">
          <span className="absolute inset-x-0 top-0 border-t border-line" /><span className="absolute inset-x-0 top-1/2 border-t border-line" />
          {data.map((d, i) => <button key={d.date} type="button" role="listitem" aria-label={`${shortDate(d.date)}: ${plural(d.n, 'visit')}`} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} onClick={() => setOn(i)} className="group relative flex h-full flex-1 items-end justify-center"><span style={{ height: `${d.n / max * 100}%` }} className={`w-3/5 max-w-6 rounded-t-sm transition-colors ${i === show ? 'bg-primary' : 'bg-sage'}`} /></button>)}
        </div>
        <span /><div className="tabular mt-2 flex text-center text-sm text-muted" aria-hidden>{data.map((d, i) => <span key={d.date} className={`flex-1 ${i % 2 === data.length % 2 ? 'max-sm:invisible' : ''}`}>{part(d.date, { day: 'numeric' })}</span>)}</div>
      </div>
      <details className="mt-4 text-sm"><summary className="inline-block py-1 text-primary">Show as a table</summary><table className="mt-2 w-full max-w-xs"><thead><tr className="text-left text-muted"><th className="py-1 font-medium">Day</th><th className="text-right font-medium">Visits</th></tr></thead><tbody>{data.map(d => <tr key={d.date} className="border-t border-line"><td className="py-1">{shortDate(d.date)}</td><td className="tabular text-right">{d.n}</td></tr>)}</tbody></table></details>
    </figure>
  );
}
export function RankBars({ data }: { data: { name: string; n: number }[] }) {
  const max = Math.max(1, ...data.map(d => d.n));
  return <ul className="space-y-3">{data.map(d => <li key={d.name} className="grid grid-cols-[9rem_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm"><span>{d.name}</span><span className="h-4"><span className="block h-full rounded-r-sm bg-primary" style={{ width: `${d.n / max * 100}%` }} /></span><span className="tabular text-right font-medium">{d.n}</span></li>)}</ul>;
}
