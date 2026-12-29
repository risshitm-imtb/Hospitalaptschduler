import { Fragment, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { CalendarX, Search } from 'lucide-react';
import { useToast } from '../../components/Toast';
import { CancelDialog, MoveDialog } from '../../components/VisitDialogs';
import { Async, Button, Empty, PageHeader, SelectField, StatusBadge, TextField } from '../../components/ui';
import { useAction, useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import { api } from '../../services/api';
import type { Appointment, Department, Doctor, Status } from '../../types';
import { STATUS, canChange, friendlyDay, mediumDate, now, plural, time } from '../../utils/format';

export function AdminAppointments() {
  useTitle('Visits');
  const [params, setParams] = useSearchParams(), get = (k: string) => params.get(k) ?? '', page = +(params.get('page') ?? 1) || 1;
  const set = (k: string, v: string) => setParams(old => { const p = new URLSearchParams(old); if (v) p.set(k, v); else p.delete(k); if (k !== 'page') p.delete('page'); return p; }, { replace: true });
  const [find, setFind] = useState(get('q'));
  useEffect(() => { if (find === get('q')) return; const t = setTimeout(() => set('q', find), 300); return () => clearTimeout(t); }, [find]);
  const q = useApi<{ total: number; rows: Appointment[] }>(`/admin/appointments?${params}`), departments = useApi<Department[]>('/admin/departments'), doctors = useApi<Doctor[]>('/admin/doctors');
  const [dialog, setDialog] = useState<{ kind: 'move' | 'cancel'; visit: Appointment } | null>(null), act = useAction(), toast = useToast();
  const setStatus = async (a: Appointment, status: Status) => { const err = await act.run(async () => { await api(`/admin/appointments/${a.id}/status`, 'POST', { status }); toast(status === 'confirmed' ? 'Visit confirmed.' : 'Marked as missed.'); }); if (err) toast(err.message, 'error'); void q.reload(); };
  const done = () => { setDialog(null); void q.reload(); }, dep = get('department');
  return (
    <>
      <PageHeader title="Visits" intro="Every booking in the hospital. Changes are sent to the patient and doctor." />
      <div className="mb-6 grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)]">
        <label className="col-span-2 xl:col-span-1"><span className="mb-1.5 block text-sm font-medium">Patient or reference</span><span className="relative block"><Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" aria-hidden /><input type="search" value={find} onChange={e => setFind(e.target.value)} className="control pl-11" /></span></label>
        <SelectField label="Department" value={dep} onChange={v => setParams(old => { const p = new URLSearchParams(old); if (v) p.set('department', v); else p.delete('department'); p.delete('doctor'); p.delete('page'); return p; }, { replace: true })}><option value="">All</option>{departments.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</SelectField>
        <SelectField label="Doctor" value={get('doctor')} onChange={v => set('doctor', v)}><option value="">All</option>{doctors.data?.filter(d => !dep || d.department_id === +dep).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</SelectField>
        <SelectField label="Status" value={get('status')} onChange={v => set('status', v)}><option value="">All</option><option value="upcoming">All upcoming</option>{Object.entries(STATUS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</SelectField>
        <TextField label="Date" type="date" value={get('date')} onChange={v => set('date', v)} />
      </div>
      <Async q={q}>{({ total, rows }) => <>
        <div className="mb-3 flex min-h-11 items-center justify-between gap-4"><p role="status" className="text-sm text-muted">{plural(total, 'visit')}</p>{[...params].some(([k, v]) => k !== 'page' && !(k === 'status' && v === 'upcoming')) && <Button look="quiet" small onClick={() => { setFind(''); setParams({ status: 'upcoming' }); }}>Clear filters</Button>}</div>
        {rows.length ? <ul className="card divide-y divide-line">{rows.map((a, i) => <Fragment key={a.id}>
          {a.starts_at.slice(0, 10) !== rows[i - 1]?.starts_at.slice(0, 10) && <li className="bg-ivory px-5 py-2.5 text-sm font-semibold first:rounded-t-xl xl:px-6">{['Today', 'Tomorrow'].includes(friendlyDay(a.starts_at)) ? `${friendlyDay(a.starts_at)}, ` : ''}{mediumDate(a.starts_at)}</li>}
          <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2.5 p-5 md:grid-cols-[7.5rem_minmax(0,1fr)_auto] xl:grid-cols-[7.5rem_minmax(0,1fr)_11.5rem_19.5rem] xl:px-6 xl:py-3.5">
            <p className="tabular font-medium">{time(a.starts_at)}</p>
            <div className="max-md:order-1 max-md:col-span-2"><p className="font-medium">{a.patient_name}</p><p className="text-sm text-muted">{a.doctor_name}, {a.department_name}, <span className="tabular whitespace-nowrap">{a.ref}</span></p></div><StatusBadge status={a.status} />
            {(canChange(a) || (a.status === 'confirmed' && a.starts_at <= now())) && <div className="flex flex-wrap gap-1.5 max-md:order-2 max-md:col-span-2 md:col-start-2 md:col-end-4 xl:col-auto xl:justify-end">{canChange(a) ? <>{a.status === 'requested' && <Button small look="secondary" disabled={act.busy} onClick={() => void setStatus(a, 'confirmed')}>Confirm</Button>}<Button look="quiet" small onClick={() => setDialog({ kind: 'move', visit: a })}>Change time</Button><Button look="remove" small onClick={() => setDialog({ kind: 'cancel', visit: a })}>Cancel<span className="sr-only"> visit</span></Button></> : <Button look="secondary" small disabled={act.busy} onClick={() => void setStatus(a, 'no_show')}>Mark as missed</Button>}</div>}
          </li></Fragment>)}</ul> : <Empty icon={CalendarX} title="No visits match">Try removing a filter.</Empty>}
        {total > 20 && <nav aria-label="Pages" className="mt-6 flex items-center justify-center gap-4"><Button look="secondary" small disabled={page <= 1} onClick={() => set('page', String(page - 1))}>Previous</Button><span className="tabular text-sm">Page {page} of {Math.ceil(total / 20)}</span><Button look="secondary" small disabled={page * 20 >= total} onClick={() => set('page', String(page + 1))}>Next</Button></nav>}
      </>}</Async>
      {dialog?.kind === 'move' && <MoveDialog visit={dialog.visit} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'cancel' && <CancelDialog staff visit={dialog.visit} onClose={() => setDialog(null)} onDone={done} />}
    </>
  );
}
