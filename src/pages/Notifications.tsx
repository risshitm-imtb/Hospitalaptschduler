import { useState } from 'react';
import { BellOff } from 'lucide-react';
import { NOTICE_EVENT, NoticeList } from '../components/Notices';
import { useToast } from '../components/Toast';
import { Async, Button, Empty, PageHeader, Tabs } from '../components/ui';
import { useAction, useApi } from '../hooks/useApi';
import { useTitle } from '../hooks/useTitle';
import { api } from '../services/api';
import type { Notice } from '../types';

export function Notifications() {
  useTitle('Notifications');
  const q = useApi<Notice[]>('/notifications'), [tab, setTab] = useState<'all' | 'new'>('all'), act = useAction(), toast = useToast();
  const unread = q.data?.filter(n => !n.read_at) ?? [];
  const readAll = async () => { const err = await act.run(async () => { await api('/notifications/read', 'POST'); await q.reload(); dispatchEvent(new Event(NOTICE_EVENT)); }); if (err) toast(err.message, 'error'); };
  return (
    <div className="max-w-3xl">
      <PageHeader title="Notifications" action={unread.length > 0 && <Button look="secondary" small busy={act.busy} onClick={readAll}>Mark all as read</Button>} />
      <div className="mb-5 max-w-xs"><Tabs label="Show notifications" value={tab} onChange={setTab} items={[['all', 'All'], ['new', `New (${unread.length})`]]} /></div>
      <Async q={q}>{list => { const shown = tab === 'new' ? unread : list; return shown.length ? <div className="card overflow-hidden"><NoticeList items={shown} /></div> : <Empty icon={BellOff} title="You are all caught up">Bookings, changes and reminders appear here.</Empty>; }}</Async>
    </div>
  );
}
