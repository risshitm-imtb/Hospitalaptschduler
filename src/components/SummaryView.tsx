import type { SummaryText } from '../types';
import { Detail } from './ui';

export const SummaryView = ({ s, reason }: { s: SummaryText; reason?: string }) => (
  <dl className="space-y-4">
    {reason && <Detail label="Reason for visit"><span className="font-normal">{reason}</span></Detail>}
    <Detail label="Diagnosis">{s.diagnosis}</Detail>
    <Detail label="Treatment"><span className="font-normal whitespace-pre-line">{s.treatment}</span></Detail>
    {s.medicines.length > 0 && (
      <div><dt className="mb-2 text-sm text-muted">Medicines</dt><dd><ul className="divide-y divide-line rounded-lg border border-line">
        {s.medicines.map((m, i) => <li key={i} className="px-4 py-3"><span className="font-medium">{m.name}</span><span className="block text-sm text-muted">{m.dose}, {m.duration}</span></li>)}</ul></dd></div>)}
    {s.advice && <Detail label="Advice"><span className="font-normal whitespace-pre-line">{s.advice}</span></Detail>}
  </dl>
);
