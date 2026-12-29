import PDFDocument from 'pdfkit';
import type { Response } from 'express';
import type { Row } from './db.ts';
import { clock, longDate } from './time.ts';

// shortcut: built-in Helvetica covers Latin letters only; embed a Noto font before storing names in other scripts.
export function sendSummaryPdf(res: Response, s: Row) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="visit-summary-${s.ref}.pdf"`);
  const doc = new PDFDocument({ size: 'A4', margin: 56, info: { Title: `Visit summary ${s.ref}` } });
  doc.pipe(res);
  doc.fillColor('#0f4a4c').font('Helvetica-Bold').fontSize(20).text('Nandi Hospital');
  doc.fillColor('#5b6766').font('Helvetica').fontSize(10).text('Fictional hospital. Demonstration data only.').moveDown(1.5);
  doc.fillColor('#1c2b2b').font('Helvetica-Bold').fontSize(16).text('Visit summary').moveDown(0.5);
  const part = (label: string, body: string | null) => {
    if (!body) return;
    doc.moveDown(0.7).font('Helvetica-Bold').fontSize(10).fillColor('#5b6766').text(label);
    doc.font('Helvetica').fontSize(12).fillColor('#1c2b2b').text(body, { lineGap: 3 });
  };
  part('Patient', s.patient_name);
  part('Visit', `${longDate(s.starts_at)} ${s.starts_at.slice(0, 4)}, ${clock(s.starts_at)}   Ref ${s.ref}`);
  part('Doctor', `${s.doctor_name}, ${s.department_name}`);
  part('Reason for visit', s.reason);
  part('Diagnosis', s.diagnosis);
  part('Treatment', s.treatment);
  part('Medicines', s.medicines.map((m: Row) => `${m.name}: ${m.dose}, ${m.duration}`).join('\n'));
  part('Advice', s.advice);
  doc.end();
}
