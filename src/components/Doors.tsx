import { Link } from 'react-router';
import { Plus } from 'lucide-react';
import type { Department, Doctor } from '../types';
import { friendlyDay, time, today } from '../utils/format';
import { DepartmentIcon } from './ui';

/** Wall and door colours, in the order the doors stand. */
const PAINT = [['bg-primary', 'bg-accent'], ['bg-sand', 'bg-primary'], ['bg-sage', 'bg-primary-deep'], ['bg-accent-soft', 'bg-primary'], ['bg-primary-deep', 'bg-sage'], ['bg-sand', 'bg-accent'], ['bg-sage', 'bg-primary']];

/** One doorway of the hospital. An open door shows the lit room behind it. */
export function Door({ i, open, icon, className = '' }: { i: number; open?: boolean; icon?: string; className?: string }) {
  const [wall, leaf] = PAINT[i % PAINT.length];
  return (
    <span aria-hidden className={`relative block overflow-hidden rounded-t-full ${wall} ${className}`}>
      <span className="absolute inset-x-[17%] top-[15%] bottom-0 block overflow-hidden rounded-t-full bg-lamp perspective-midrange">
        {icon && <span className="absolute inset-y-0 right-0 left-[34%] grid place-items-center pt-[20%] text-primary-deep"><DepartmentIcon name={icon} className="size-1/2 max-h-9 max-w-9" /></span>}
        <span className={`absolute inset-0 block origin-left transition-transform duration-500 ease-out ${leaf} ${open ? '-rotate-y-68 group-hover:-rotate-y-82' : ''}`}><span className="absolute top-3/5 right-[10%] block size-1.5 rounded-full bg-lamp" /></span>
      </span>
    </span>
  );
}

const doorway = 'group flex items-center gap-4 rounded-md py-2.5 sm:block sm:py-0';
const arch = 'h-20 w-16 shrink-0 sm:h-52 sm:w-full lg:h-64 xl:h-72';

/** The hospital's front: a door for each department, open when a doctor there still has a time today. */
export function Arcade({ departments, doctors }: { departments: Department[]; doctors: Doctor[] | null }) {
  return (
    <ul className="grid gap-x-4 sm:grid-cols-4 sm:gap-y-10 lg:grid-cols-8 lg:gap-x-3 xl:gap-x-4">
      {departments.map((d, i) => {
        const next = doctors?.filter(x => x.department_id === d.id && x.next_slot).map(x => x.next_slot!).sort()[0];
        return (
          <li key={d.id} className="animate-rise" style={{ animationDelay: `${i * 45}ms` }}><Link to={`/book?department=${d.id}`} className={doorway}>
            <Door i={i} icon={d.icon} open={next?.slice(0, 10) === today()} className={arch} />
            <span className="block sm:border-t-2 sm:border-primary-deep sm:pt-3"><span className="block font-display text-lg leading-snug font-semibold xl:text-base tracking-tight decoration-2 underline-offset-4 group-hover:text-primary group-hover:underline">{d.name}</span><span className="block text-sm text-muted">{next ? <>{friendlyDay(next)},<br className="max-sm:hidden" /> {time(next)}</> : doctors ? 'No open times' : <>&nbsp;</>}</span></span>
          </Link></li>);
      })}
      <li className="animate-rise" style={{ animationDelay: `${departments.length * 45}ms` }}><a href="/emergency.html" className={doorway}>
        <span aria-hidden className={`relative block overflow-hidden rounded-t-full bg-danger ${arch}`}><span className="absolute inset-x-[17%] top-[15%] bottom-0 grid place-items-center rounded-t-full bg-white text-danger"><Plus className="size-3/5 max-w-16" strokeWidth={5} /></span></span>
        <span className="block sm:border-t-2 sm:border-primary-deep sm:pt-3"><span className="block font-display text-lg leading-snug font-semibold xl:text-base tracking-tight text-danger">Emergency</span><span className="block text-sm text-muted">Always open,<br className="max-sm:hidden" /> no booking</span></span>
      </a></li>
    </ul>
  );
}

/** The same front while it loads, so nothing jumps when the doors arrive. */
export const ArcadeSkeleton = () => (
  <div role="status" aria-label="Loading departments" className="grid gap-x-4 sm:grid-cols-4 sm:gap-y-10 lg:grid-cols-8 lg:gap-x-3 xl:gap-x-4">
    {Array.from({ length: 8 }, (_, i) => <div key={i} className="flex animate-shimmer items-center gap-4 py-2.5 sm:block sm:py-0"><div className={`rounded-t-full bg-line ${arch}`} /><div className="h-5 w-24 rounded-sm bg-line sm:mt-4 sm:mb-10" /></div>)}
  </div>
);
