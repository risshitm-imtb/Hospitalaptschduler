import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Download, FileText, Search } from 'lucide-react';
import { SummaryView } from '../../components/SummaryView';
import { Async, Empty, LinkButton, PageHeader } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import type { Summary } from '../../types';
import { mediumDate } from '../../utils/format';

export function Records() {
  useTitle('Medical records');
  const q = useApi<Summary[]>('/patient/records'), [params, setParams] = useSearchParams(), open = +(params.get('open') ?? 0), [find, setFind] = useState('');
  const ref = useRef<HTMLLIElement>(null), first = useRef(open);
  useEffect(() => { if (q.data && first.current) { ref.current?.scrollIntoView({ block: 'start' }); first.current = 0; } }, [q.data]);
  return (
    <>
      <PageHeader title="Medical records" intro="Summaries your doctors wrote after each visit." />
      <Async q={q}>{list => {
        if (!list.length) return <Empty icon={FileText} title="No summaries yet" action={<LinkButton to="/book">Book a visit</LinkButton>}>After a visit, your doctor’s summary appears here.</Empty>;
        const shown = list.filter(s => `${s.diagnosis} ${s.doctor_name} ${s.department_name}`.toLowerCase().includes(find.trim().toLowerCase()));
        return <>
          <label className="relative mb-6 block max-w-md"><span className="sr-only">Search records</span><Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" aria-hidden /><input type="search" value={find} onChange={e => setFind(e.target.value)} placeholder="Doctor, department or diagnosis" className="control pl-11" /></label>
          {!shown.length && <p role="status" className="text-muted">No records match “{find}”.</p>}
          <ul className="space-y-4">{shown.map(s => { const on = s.id === open; return (
            <li key={s.id} ref={on ? ref : undefined} className="card scroll-mt-24 overflow-hidden">
              <h2 className="font-sans tracking-normal"><button type="button" aria-expanded={on} aria-controls={`record-${s.id}`} onClick={() => setParams(on ? {} : { open: String(s.id) }, { replace: true })} className="flex w-full items-center gap-4 p-5 text-left hover:bg-ivory sm:px-6"><span className="grid h-13 w-11 shrink-0 place-items-center rounded-t-full rounded-b-lg bg-sage-soft text-primary"><FileText className="size-5" strokeWidth={1.6} aria-hidden /></span><span className="min-w-0"><span className="block font-semibold">{s.diagnosis}</span><span className="block text-sm font-normal text-muted">{mediumDate(s.starts_at)}, {s.doctor_name}, {s.department_name}</span></span><ChevronDown className={`ml-auto size-5 shrink-0 text-primary transition-transform ${on ? 'rotate-180' : ''}`} aria-hidden /></button></h2>
              <AnimatePresence initial={false}>{on && <motion.div id={`record-${s.id}`} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }}><div className="border-t border-line p-5 sm:p-6"><SummaryView s={s} reason={s.reason} /><a href={`/api/patient/records/${s.id}/pdf`} download className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-md border border-edge px-5 font-medium hover:border-primary hover:bg-primary-soft"><Download className="size-5" aria-hidden />Download summary (PDF)</a></div></motion.div>}</AnimatePresence>
            </li>); })}</ul></>;
      }}</Async>
    </>
  );
}
