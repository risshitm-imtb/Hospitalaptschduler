import { useNavigate } from 'react-router';
import { Bell, CalendarCheck, CalendarX, Clock, FileText, Megaphone, RefreshCw, type LucideIcon } from 'lucide-react';
import { api } from '../services/api';
import type { Notice } from '../types';
import { stamp } from '../utils/format';

const LOOK: Record<Notice['kind'], [LucideIcon, string]> = {
  booking: [CalendarCheck, 'bg-success-soft text-success'], reminder: [Clock, 'bg-warning-soft text-warning'], change: [RefreshCw, 'bg-accent-soft text-primary'],
  cancellation: [CalendarX, 'bg-danger-soft text-danger'], record: [FileText, 'bg-primary-soft text-primary'], announcement: [Megaphone, 'bg-sage-soft text-primary'],
};
export const NOTICE_EVENT = 'portal:notices-changed';

export function NoticeList({ items }: { items: Notice[] }) {
  const go = useNavigate();
  const open = async (n: Notice) => {
    if (!n.read_at) { await api('/notifications/read', 'POST', { id: n.id }).catch(() => {}); dispatchEvent(new Event(NOTICE_EVENT)); }
    if (n.link) go(n.link);
  };
  return (
    <ul className="divide-y divide-line">
      {items.map(n => {
        const [I, tone] = LOOK[n.kind] ?? [Bell, ''];
        return (
          <li key={n.id}>
            <button type="button" onClick={() => void open(n)} className="flex w-full gap-4 px-5 py-4 text-left transition-colors hover:bg-ivory">
              <span className={`grid size-11 shrink-0 place-items-center rounded-full ${tone}`}><I className="size-5" strokeWidth={1.7} aria-hidden /></span>
              <span className="min-w-0 flex-1"><span className={`block ${n.read_at ? 'font-medium' : 'font-semibold'}`}>{n.title}</span><span className="block text-sm text-muted">{n.body}</span><span className="mt-1 block text-sm text-muted">{stamp(n.created_at)}</span></span>
              {!n.read_at && <span className="mt-2 flex items-center gap-1.5 self-start text-sm font-medium text-primary"><span className="size-2 rounded-full bg-accent" aria-hidden />New</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
