import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import type { Doctor } from '../types';
import { friendlyDay, rupees, time } from '../utils/format';
import { Portrait } from './Portrait';

/** One doctor per line, so people can compare times and fees down the column. */
export const DoctorRow = ({ d, to, children }: { d: Doctor; to: string; children?: ReactNode }) => (
  <Link to={to} className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-4 transition-colors hover:bg-primary-soft sm:gap-x-6 sm:px-6">
    <Portrait name={d.name} look={d.portrait} className="w-14 self-start sm:w-16" />
    <span className="grid min-w-0 gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,1fr)_7.5rem] sm:items-center">
      <span><span className="block font-display text-lg font-semibold tracking-tight">{d.name}</span><span className="block text-sm text-muted">{d.specialization}, {rupees(d.fee)}</span></span>
      <span className="tabular text-sm sm:text-base">{d.next_slot ? <><span className="font-semibold text-primary">{time(d.next_slot)}</span><span className="text-muted sm:block sm:text-sm"><span className="sm:hidden">, </span>{friendlyDay(d.next_slot)}</span></> : <span className="text-muted">No open times</span>}</span>
      {children && <span className="text-sm text-muted sm:col-span-2">{children}</span>}
    </span>
    <ChevronRight className="size-5 text-edge transition-transform group-hover:translate-x-1 group-hover:text-primary" aria-hidden />
  </Link>
);
