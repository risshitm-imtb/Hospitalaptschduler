import { useState } from 'react';
import { CalendarDays, CalendarPlus, Info } from 'lucide-react';
import { NOTICE_EVENT } from '../../components/Notices';
import { Portrait } from '../../components/Portrait';
import { CancelDialog, MoveDialog } from '../../components/VisitDialogs';
import { Async, Button, Empty, LinkButton, PageHeader, StatusBadge, Tabs } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import type { Appointment } from '../../types';
import { canChange, friendlyDay, isUpcoming, mediumDate, time } from '../../utils/format';

type Tab = 'upcoming' | 'past' | 'cancelled';
const EMPTY: Record<Tab, string> = { upcoming: 'No visits coming up', past: 'No past visits yet', cancelled: 'No cancelled visits' };

export function PatientAppointments() {
  useTitle('My visits');
  const q = useApi<Appointment[]>('/patient/appointments'), [tab, setTab] = useState<Tab>('upcoming'), [dialog, setDialog] = useState<{ kind: 'move' | 'cancel'; visit: Appointment } | null>(null);
  const sort = (a: Appointment): Tab => a.status === 'cancelled' ? 'cancelled' : isUpcoming(a) ? 'upcoming' : 'past';
  const done = () => { setDialog(null); void q.reload(); dispatchEvent(new Event(NOTICE_EVENT)); };
  return (
    <>
      <PageHeader title="My visits" action={<LinkButton to="/book"><CalendarPlus className="size-5" aria-hidden />Book a visit</LinkButton>} />
      <Async q={q}>{list => {
        const n = (t: Tab) => list.filter(a => sort(a) === t).length, shown = list.filter(a => sort(a) === tab);
        if (tab === 'upcoming') shown.reverse();
        return <>
          <div className="mb-6 sm:max-w-md"><Tabs label="Show visits" value={tab} onChange={setTab} items={[['upcoming', `Upcoming (${n('upcoming')})`], ['past', `Past (${n('past')})`], ['cancelled', `Cancelled (${n('cancelled')})`]]} /></div>
          {!shown.length && <Empty icon={CalendarDays} title={EMPTY[tab]} action={tab === 'upcoming' && <LinkButton to="/book">Book a visit</LinkButton>} />}
          <ul className="space-y-4">{shown.map(a => (
            <li key={a.id} className="card p-5 sm:p-6">
              <div className="flex flex-wrap items-start gap-x-5 gap-y-4"><Portrait name={a.doctor_name} look={a.portrait} className="w-16" />
                <div className="min-w-0 flex-1"><p className="font-display text-lg font-semibold tracking-tight">{tab === 'upcoming' ? friendlyDay(a.starts_at) : mediumDate(a.starts_at)}, {time(a.starts_at)}</p><p>{a.doctor_name}</p><p className="text-sm text-muted">{a.department_name}, ref <span className="tabular">{a.ref}</span></p></div><StatusBadge status={a.status} /></div>
              <p className="mt-4 text-sm break-words"><span className="text-muted">Reason: </span>{a.reason}</p>
              {a.cancel_note && <p className="mt-1 text-sm break-words"><span className="text-muted">Cancellation note: </span>{a.cancel_note}</p>}
              {tab === 'upcoming' && a.preparation && <p className="mt-3 flex gap-2.5 text-sm"><Info className="mt-0.5 size-4.5 shrink-0 text-primary" aria-hidden />{a.preparation}</p>}
              {canChange(a) && <div className="mt-5 flex flex-wrap gap-3 border-t border-line pt-5"><Button look="secondary" small onClick={() => setDialog({ kind: 'move', visit: a })}>Change time</Button><Button look="remove" small onClick={() => setDialog({ kind: 'cancel', visit: a })}>Cancel visit</Button></div>}
              {(a.has_summary || a.status === 'cancelled') && <div className="mt-5 flex flex-wrap gap-3 border-t border-line pt-5">{a.has_summary && <LinkButton to={`/portal/records?open=${a.id}`} look="secondary" small>Read summary</LinkButton>}<LinkButton to={`/book?doctor=${a.doctor_id}`} look="quiet" small>Book again</LinkButton></div>}
            </li>))}</ul></>;
      }}</Async>
      {dialog?.kind === 'move' && <MoveDialog visit={dialog.visit} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'cancel' && <CancelDialog visit={dialog.visit} onClose={() => setDialog(null)} onDone={done} />}
    </>
  );
}
