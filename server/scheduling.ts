import { randomInt } from 'node:crypto';
import { all, one, type Db, type Row } from './db.ts';
import { HttpError, notFound } from './http.ts';
import { addDays, addMinutes, clock, hospitalNow, longDate, weekday } from './time.ts';

export type Day = { date: string; slots: string[]; closed: 'day_off' | 'leave' | 'full' | null };

/** Every open slot for a doctor across the department's booking window. */
export async function availability(db: Db, doctorId: number, opts: { ignore?: number; patientId?: number } = {}): Promise<Day[]> {
  const rule = await one(db, `SELECT d.active AND p.active AS open, p.* FROM doctors d JOIN departments p ON p.id = d.department_id WHERE d.id = $1`, [doctorId]);
  if (!rule) throw notFound('doctor');
  if (!rule.open) return [];
  const now = hospitalNow(), first = now.slice(0, 10), last = addDays(first, rule.window_days);
  const earliest = addMinutes(now, rule.notice_hours * 60);
  const [hours, leave, busy] = [
    await all(db, `SELECT weekday, start_time, end_time FROM doctor_hours WHERE doctor_id = $1 ORDER BY start_time`, [doctorId]),
    await all(db, `SELECT start_date, end_date FROM doctor_leave WHERE doctor_id = $1 AND end_date >= $2`, [doctorId, first]),
    await all(db, `SELECT starts_at, ends_at FROM appointments WHERE (doctor_id = $1 OR patient_id = $2) AND id <> $3 AND status NOT IN ('cancelled', 'no_show') AND ends_at > $4`, [doctorId, opts.patientId ?? 0, opts.ignore ?? 0, now]),
  ];
  const days: Day[] = [];
  for (let date = first; date <= last; date = addDays(date, 1)) {
    const shifts = hours.filter(h => h.weekday === weekday(date));
    if (!shifts.length) { days.push({ date, slots: [], closed: 'day_off' }); continue; }
    if (leave.some(l => l.start_date <= date && date <= l.end_date)) { days.push({ date, slots: [], closed: 'leave' }); continue; }
    const slots: string[] = [];
    for (const s of shifts) {
      const end = `${date}T${s.end_time}`;
      for (let at = `${date}T${s.start_time}`; addMinutes(at, rule.duration_min) <= end; at = addMinutes(at, rule.duration_min + rule.gap_min)) {
        const until = addMinutes(at, rule.duration_min);
        if (at >= earliest && !busy.some(b => b.starts_at < until && b.ends_at > at)) slots.push(at);
      }
    }
    days.push({ date, slots, closed: slots.length ? null : 'full' });
  }
  return days;
}

async function assertOpen(db: Db, doctorId: number, startsAt: string, opts: { ignore?: number; patientId?: number }) {
  const day = (await availability(db, doctorId, opts)).find(d => d.date === startsAt.slice(0, 10));
  if (!day?.slots.includes(startsAt)) throw new HttpError(409, 'That time is no longer available. Please choose another.');
}

export const notify = (db: Db, userId: number, kind: string, title: string, body: string, link: string | null = null) =>
  db.query(`INSERT INTO notifications (user_id, kind, title, body, link) VALUES ($1, $2, $3, $4, $5)`, [userId, kind, title, body, link]);
export const audit = (db: Db, actorId: number, action: string, patientId: number | null, detail: string | null = null) =>
  db.query(`INSERT INTO audit_log (actor_id, action, patient_id, detail) VALUES ($1, $2, $3, $4)`, [actorId, action, patientId, detail]);

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newRef = () => 'NH-' + Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
const when = (s: string) => `${longDate(s)} at ${clock(s)}`;

export const APPOINTMENT = `SELECT a.id, a.ref, a.starts_at, a.ends_at, a.status, a.reason, a.answer, a.cancel_note, a.patient_id, a.doctor_id, a.department_id,
  du.name AS doctor_name, pu.name AS patient_name, d.specialization, d.portrait, d.fee, p.name AS department_name, p.question, p.preparation,
  EXISTS (SELECT 1 FROM summaries s WHERE s.appointment_id = a.id) AS has_summary
  FROM appointments a JOIN users du ON du.id = a.doctor_id JOIN users pu ON pu.id = a.patient_id JOIN doctors d ON d.id = a.doctor_id JOIN departments p ON p.id = a.department_id`;
/** What administrators may see of a visit: who and when. The reason and answer are for the care team. */
export const withoutReason = ({ reason: _r, answer: _a, ...visit }: Row): Row => visit;
export const getAppointment = (db: Db, id: number) => one(db, `${APPOINTMENT} WHERE a.id = $1`, [id]);

export async function book(db: Db, patientId: number, b: { doctorId: number; startsAt: string; reason: string; answer: string | null }): Promise<Row> {
  const doc = await one(db, `SELECT p.*, u.name AS doctor_name FROM doctors d JOIN users u ON u.id = d.id JOIN departments p ON p.id = d.department_id WHERE d.id = $1`, [b.doctorId]);
  if (!doc) throw notFound('doctor');
  if (doc.question && !b.answer) throw new HttpError(400, 'Please check the highlighted details.', { fields: { answer: 'This department needs an answer before you can book.' } });
  await assertOpen(db, b.doctorId, b.startsAt, { patientId });
  const status = doc.needs_approval ? 'requested' : 'confirmed';
  const row = await one(db, `INSERT INTO appointments (ref, patient_id, doctor_id, department_id, starts_at, ends_at, status, reason, answer)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [newRef(), patientId, b.doctorId, doc.id, b.startsAt, addMinutes(b.startsAt, doc.duration_min), status, b.reason, doc.question ? b.answer : null]);
  const appt = (await getAppointment(db, row!.id))!;
  if (status === 'confirmed') await notify(db, patientId, 'booking', 'Appointment confirmed', `${doc.doctor_name}, ${when(b.startsAt)}.`, '/portal/appointments');
  else await notify(db, patientId, 'booking', 'Request received', `${doc.doctor_name}, ${when(b.startsAt)}. The department will confirm it soon.`, '/portal/appointments');
  await notify(db, b.doctorId, 'booking', 'New appointment', `${appt.patient_name}, ${when(b.startsAt)}.`, `/doctor?date=${b.startsAt.slice(0, 10)}`);
  return appt;
}

export async function reschedule(db: Db, appt: Row, startsAt: string, by: 'patient' | 'admin') {
  if (!['requested', 'confirmed'].includes(appt.status) || appt.starts_at <= hospitalNow()) throw new HttpError(409, 'This appointment can no longer be moved.');
  await assertOpen(db, appt.doctor_id, startsAt, { ignore: appt.id, patientId: appt.patient_id });
  const rule = (await one(db, `SELECT duration_min, needs_approval FROM departments WHERE id = $1`, [appt.department_id]))!;
  const status = rule.needs_approval && by === 'patient' ? 'requested' : 'confirmed';
  await db.query(`UPDATE appointments SET starts_at = $1, ends_at = $2, status = $3, reminded = false WHERE id = $4`, [startsAt, addMinutes(startsAt, rule.duration_min), status, appt.id]);
  await notify(db, appt.patient_id, 'change', status === 'requested' ? 'New time requested' : 'Appointment moved', `${appt.doctor_name}, now ${when(startsAt)}.`, '/portal/appointments');
  await notify(db, appt.doctor_id, 'change', 'Appointment moved', `${appt.patient_name}, now ${when(startsAt)}.`, `/doctor?date=${startsAt.slice(0, 10)}`);
  return getAppointment(db, appt.id);
}

export async function cancel(db: Db, appt: Row, by: 'patient' | 'hospital', note: string | null) {
  if (!['requested', 'confirmed'].includes(appt.status)) throw new HttpError(409, 'This appointment can no longer be cancelled.');
  if (by === 'patient' && appt.starts_at <= hospitalNow()) throw new HttpError(409, 'This appointment has already started.');
  await db.query(`UPDATE appointments SET status = 'cancelled', cancel_note = $1 WHERE id = $2`, [note, appt.id]);
  const text = `${when(appt.starts_at)}.${note ? ` ${note}` : ''}`;
  await notify(db, appt.patient_id, 'cancellation', by === 'patient' ? 'Appointment cancelled' : 'The hospital cancelled your appointment', `${appt.doctor_name}, ${text}`, by === 'patient' ? '/portal/appointments' : `/book?doctor=${appt.doctor_id}`);
  await notify(db, appt.doctor_id, 'cancellation', 'Appointment cancelled', `${appt.patient_name}, ${when(appt.starts_at)}.`, `/doctor?date=${appt.starts_at.slice(0, 10)}`);
  return getAppointment(db, appt.id);
}

/** Leave with booked patients is refused until the caller agrees to cancel those visits. */
export async function addLeave(db: Db, doctorId: number, b: { start: string; end: string; note: string | null; cancelVisits: boolean }) {
  const hit = await all(db, `${APPOINTMENT} WHERE a.doctor_id = $1 AND a.status IN ('requested', 'confirmed') AND a.starts_at >= $2 AND a.starts_at::date BETWEEN $3 AND $4`, [doctorId, hospitalNow(), b.start, b.end]);
  if (hit.length && !b.cancelVisits) throw new HttpError(409, `${hit.length} booked ${hit.length === 1 ? 'visit falls' : 'visits fall'} in this leave.`, { affected: hit.length });
  await db.query(`INSERT INTO doctor_leave (doctor_id, start_date, end_date, note) VALUES ($1, $2, $3, $4)`, [doctorId, b.start, b.end, b.note]);
  for (const a of hit) await cancel(db, a, 'hospital', 'The doctor is away that day. Please choose another time.');
}

export async function sendReminders(db: Db) {
  const now = hospitalNow();
  const due = await all(db, `UPDATE appointments SET reminded = true WHERE status = 'confirmed' AND NOT reminded AND starts_at > $1 AND starts_at <= $2 RETURNING id`, [now, addMinutes(now, 24 * 60)]);
  for (const { id } of due) {
    const a = (await getAppointment(db, id))!;
    await notify(db, a.patient_id, 'reminder', 'Your visit is coming up', `${a.doctor_name}, ${when(a.starts_at)}.${a.preparation ? ` ${a.preparation}` : ''}`, '/portal/appointments');
  }
}
