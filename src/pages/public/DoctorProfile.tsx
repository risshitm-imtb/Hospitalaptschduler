import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Portrait } from '../../components/Portrait';
import { SlotPicker } from '../../components/SlotPicker';
import { Async, Button, Detail, PageHeader } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import type { Doctor } from '../../types';
import { WEEKDAYS, clock, friendlyDay, plural, rupees, time, today } from '../../utils/format';

/** Neighbouring days with the same hours share a line: "Monday to Friday". */
function hoursByDays(hours: NonNullable<Doctor['hours']>) {
  const runs: { from: number; to: number; times: string }[] = [];
  for (let i = 0; i < 7; i++) {
    const times = hours.filter(h => h.weekday === i).map(h => `${clock(h.start_time)} to ${clock(h.end_time)}`.replaceAll(' ', '\u00a0')).join(', '), last = runs.at(-1);
    if (times && last?.times === times && last.to === i - 1) last.to = i; else if (times) runs.push({ from: i, to: i, times });
  }
  return runs.map(r => [r.from === r.to ? WEEKDAYS[r.from] : `${WEEKDAYS[r.from]} to ${WEEKDAYS[r.to]}`, r.times]);
}

export function DoctorProfile() {
  const { id } = useParams(), q = useApi<Doctor>(`/doctors/${id}`), go = useNavigate(), [slot, setSlot] = useState('');
  useTitle(q.data?.name ?? 'Doctor');
  return (
    <div className="pt-10"><Async q={q}>{d => (
      <>
        <PageHeader title={d.name} trail={[['/doctors', 'Find a doctor']]} />
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-y-6">
            <div className="flex items-end gap-5"><Portrait name={d.name} look={d.portrait} className="w-24 lg:w-36" /><div className="pb-1"><p className="font-semibold">{d.specialization}</p><p className="text-muted">{d.department_name}</p><p className="text-muted">{rupees(d.fee)}, paid at the hospital</p></div></div>
          <section className="card lg:col-start-2 lg:row-span-2 lg:row-start-1 p-5 sm:p-8" aria-label="Open times">
            <h2 className="mb-5 text-xl">Choose a day and time</h2>
            <SlotPicker doctorId={d.id} value={slot} onPick={setSlot} />
            <Button className="mt-8 w-full" disabled={!slot} onClick={() => go(`/book?doctor=${d.id}&at=${slot}`)}>{slot ? `Book ${friendlyDay(slot)}, ${time(slot)}` : 'Choose a time to continue'}</Button>
          </section>
          <div>
            <p>{d.bio}</p>
            <dl className="mt-6 space-y-4 border-t border-line pt-6"><Detail label="Qualifications">{d.qualifications}</Detail><Detail label="Experience">{plural(+today().slice(0, 4) - d.practising_since, 'year')}</Detail><Detail label="Languages">{d.languages}</Detail>
              <div><dt className="text-sm text-muted">Clinic hours</dt><dd className="mt-1">{d.hours!.length ? <ul className="space-y-3">{hoursByDays(d.hours!).map(([days, times]) => <li key={days}><span className="block">{days}</span><span className="tabular block text-muted">{times}</span></li>)}</ul> : 'No clinic hours set'}</dd></div></dl>
          </div>
        </div>
      </>)}</Async></div>
  );
}
