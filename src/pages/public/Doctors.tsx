import { useSearchParams } from 'react-router';
import { Search, UserSearch } from 'lucide-react';
import { DoctorRow } from '../../components/DoctorRow';
import { Async, Button, Empty, PageHeader, SelectField } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import type { Department, Doctor } from '../../types';
import { plural } from '../../utils/format';

export function Doctors() {
  useTitle('Find a doctor');
  const [params, setParams] = useSearchParams(), q = params.get('q') ?? '', dep = params.get('department') ?? '', sort = params.get('sort') ?? 'soonest';
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); setParams(p, { replace: true }); };
  const doctors = useApi<Doctor[]>('/doctors'), departments = useApi<Department[]>('/departments');
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const about = (id: number) => departments.data?.find(d => d.id === id)?.about ?? '';
  const match = (d: Doctor) => (!dep || d.department_id === +dep) && words.every(w => `${d.name} ${d.specialization} ${d.department_name} ${d.languages} ${about(d.department_id)} ${d.bio}`.toLowerCase().includes(w));
  const order = (a: Doctor, b: Doctor) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'fee' ? a.fee - b.fee : (a.next_slot ?? '9').localeCompare(b.next_slot ?? '9');
  return (
    <div className="pt-10">
      <PageHeader title="Find a doctor" intro="Search by name, department, language or what you need help with." />
      <div className="mb-8 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <label className="sm:max-lg:col-span-2"><span className="mb-1.5 block text-sm font-medium">Search</span><span className="relative block"><Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" aria-hidden /><input type="search" value={q} onChange={e => set('q', e.target.value)} placeholder="For example, knee or Kannada" className="control pl-11" /></span></label>
        <SelectField label="Department" value={dep} onChange={v => set('department', v)}><option value="">All departments</option>{departments.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</SelectField>
        <SelectField label="Sort by" value={sort} onChange={v => set('sort', v)}><option value="soonest">Soonest open time</option><option value="fee">Lowest fee</option><option value="name">Name</option></SelectField>
      </div>
      <Async q={doctors}>{list => {
        const found = list.filter(match).sort(order);
        return <><p role="status" className="mb-4 text-sm text-muted">{plural(found.length, 'doctor')}</p>
          {found.length ? <ul className="card overflow-hidden lg:grid lg:grid-cols-2 lg:gap-px lg:bg-line max-lg:divide-y max-lg:divide-line">{found.map(d => <li key={d.id} className="bg-white"><DoctorRow d={d} to={`/doctors/${d.id}`}>{d.department_name}. Speaks {d.languages}.</DoctorRow></li>)}{found.length % 2 > 0 && <li aria-hidden className="bg-white max-lg:hidden" />}</ul>
            : <Empty icon={UserSearch} title="No doctors match" action={<Button look="secondary" onClick={() => setParams({})}>Clear search</Button>}>Try fewer words, or choose a department.</Empty>}</>;
      }}</Async>
    </div>
  );
}
