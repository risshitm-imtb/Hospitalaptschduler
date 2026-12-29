import express, { Router, type NextFunction, type Request, type Response } from 'express';
import type { PGlite } from '@electric-sql/pglite';
import { z } from 'zod';
import { authRoutes, hashPassword, loadUser, requireRole, sendPasswordLink } from './auth.ts';
import { all, one, type Row } from './db.ts';
import { HttpError, dateText, emailText, errorHandler, idParam, notFound, optionalText, parse, phoneText, stampText, text } from './http.ts';
import { sendSummaryPdf } from './pdf.ts';
import { APPOINTMENT, addLeave, audit, availability, book, cancel, getAppointment, notify, reschedule, withoutReason } from './scheduling.ts';
import { addDays, hospitalNow, today } from './time.ts';
import { randomBytes } from 'node:crypto';
import { DEMO_ACCOUNTS } from './seed.ts';

const DOCTOR = `SELECT d.id, u.name, d.department_id, p.name AS department_name, d.specialization, d.qualifications, d.practising_since, d.fee, d.languages, d.bio, d.portrait, d.active
  FROM doctors d JOIN users u ON u.id = d.id JOIN departments p ON p.id = d.department_id`;
const SUMMARY = `SELECT a.id, a.ref, a.starts_at, a.reason, a.patient_id, a.doctor_id, pu.name AS patient_name, du.name AS doctor_name, d.portrait, p.name AS department_name, s.diagnosis, s.treatment, s.advice, s.medicines
  FROM summaries s JOIN appointments a ON a.id = s.appointment_id JOIN users pu ON pu.id = a.patient_id JOIN users du ON du.id = a.doctor_id JOIN doctors d ON d.id = a.doctor_id JOIN departments p ON p.id = a.department_id`;

const hoursBody = z.object({ hours: z.array(z.object({
  weekday: z.number().int().min(0).max(6),
  start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Choose a start time.'),
  end_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Choose an end time.'),
}).refine(h => h.start_time < h.end_time, { error: 'The end time must be after the start time.', path: ['end_time'] })).max(21) })
  .refine(b => { const s = [...b.hours].sort((x, y) => x.weekday - y.weekday || x.start_time.localeCompare(y.start_time)); return s.every((h, i) => !i || h.weekday !== s[i - 1].weekday || h.start_time >= s[i - 1].end_time); }, { error: 'Two sessions on the same day overlap.', path: ['hours'] });
const leaveBody = z.object({ start: dateText.refine(d => d >= today(), 'Choose today or a later date.'), end: dateText, note: optionalText(200), cancelVisits: z.boolean().default(false) })
  .refine(b => b.start <= b.end, { error: 'The last day must be on or after the first day.', path: ['end'] });

export function createApp(db: PGlite, opts: { demo?: boolean; outbox?: string | null } = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY) app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()' });
    next();
  });

  const api = Router();
  app.use('/api', api);
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    // Blocks cross-site form posts, on top of the SameSite=Strict session cookie.
    if (req.method !== 'GET' && !req.is('application/json')) throw new HttpError(415, 'Send this request as JSON.');
    next();
  });
  api.use(express.json({ limit: '50kb' }), loadUser(db));

  const online = async () => (await one(db, `SELECT value FROM settings WHERE key = 'portal_online'`))?.value === 'yes';
  const whenOnline = async (_req: Request, _res: Response, next: NextFunction) => {
    if (!await online()) throw new HttpError(503, 'Online services are paused.', { offline: true });
    next();
  };
  const patientOnly = [requireRole('patient'), whenOnline], doctorOnly = requireRole('doctor'), adminOnly = requireRole('admin');

  api.get('/status', async (_req, res) => void res.json({ online: await online(), demo: opts.demo ? DEMO_ACCOUNTS : null }));
  api.use('/auth/register', whenOnline);
  api.use('/auth', authRoutes(db, opts.outbox ?? null));

  /* Public */
  api.get('/departments', whenOnline, async (_req, res) => void res.json(await all(db, `SELECT p.*, (SELECT count(*)::int FROM doctors d WHERE d.department_id = p.id AND d.active) AS doctors FROM departments p WHERE p.active ORDER BY p.id`)));
  api.get('/doctors', whenOnline, async (_req, res) => {
    const list = await all(db, `${DOCTOR} WHERE d.active AND p.active ORDER BY u.name`);
    for (const d of list) d.next_slot = (await availability(db, d.id)).find(x => x.slots.length)?.slots[0] ?? null;
    res.json(list);
  });
  api.get('/doctors/:id', whenOnline, async (req, res) => {
    const d = await one(db, `${DOCTOR} WHERE d.id = $1 AND d.active AND p.active`, [idParam(req)]);
    if (!d) throw notFound('doctor');
    d.hours = await all(db, `SELECT weekday, start_time, end_time FROM doctor_hours WHERE doctor_id = $1 ORDER BY weekday, start_time`, [d.id]);
    res.json(d);
  });
  api.get('/doctors/:id/availability', async (req, res) => {
    if (req.user?.role !== 'admin' && !await online()) throw new HttpError(503, 'Online services are paused.', { offline: true });
    let ignore: number | undefined, patientId = req.user?.role === 'patient' ? req.user.id : undefined;
    if (req.query.moving) {
      const a = await ownAppointment(req, Number(req.query.moving) || 0);
      ignore = a.id; patientId = a.patient_id;
    }
    res.json(await availability(db, idParam(req), { ignore, patientId }));
  });

  /* Shared by patients (their own visits) and administrators */
  async function ownAppointment(req: Request, id: number): Promise<Row> {
    const a = await getAppointment(db, id);
    if (!a || (req.user?.role !== 'admin' && a.patient_id !== req.user?.id)) throw notFound('appointment');
    return a;
  }
  const patientOrAdmin = [requireRole('patient', 'admin'), async (req: Request, res: Response, next: NextFunction) => req.user!.role === 'admin' ? next() : whenOnline(req, res, next)];
  api.post('/appointments/:id/reschedule', ...patientOrAdmin, async (req, res) => {
    const a = await ownAppointment(req, idParam(req));
    const { startsAt } = parse(z.object({ startsAt: stampText }), req.body);
    const moved = (await db.transaction(tx => reschedule(tx, a, startsAt, req.user!.role as 'patient' | 'admin')))!;
    res.json(req.user!.role === 'admin' ? withoutReason(moved) : moved);
  });
  api.post('/appointments/:id/cancel', ...patientOrAdmin, async (req, res) => {
    const a = await ownAppointment(req, idParam(req));
    const { note } = parse(z.object({ note: optionalText(300) }), req.body);
    const gone = (await db.transaction(tx => cancel(tx, a, req.user!.role === 'admin' ? 'hospital' : 'patient', note)))!;
    res.json(req.user!.role === 'admin' ? withoutReason(gone) : gone);
  });

  /* Notifications, for every signed-in role */
  const signedIn = requireRole('patient', 'doctor', 'admin');
  api.get('/notifications', signedIn, async (req, res) => void res.json(await all(db, `SELECT id, kind, title, body, link, read_at, created_at FROM notifications WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT 100`, [req.user!.id])));
  api.post('/notifications/read', signedIn, async (req, res) => {
    const { id } = parse(z.object({ id: z.number().int().optional() }), req.body);
    await db.query(`UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL AND ($2::int IS NULL OR id = $2)`, [req.user!.id, id ?? null]);
    res.json({ ok: true });
  });

  /* Patient */
  const patient = Router();
  api.use('/patient', ...patientOnly, patient);
  patient.get('/appointments', async (req, res) => void res.json(await all(db, `${APPOINTMENT} WHERE a.patient_id = $1 ORDER BY a.starts_at DESC`, [req.user!.id])));
  patient.post('/appointments', async (req, res) => {
    const b = parse(z.object({ doctorId: z.number().int(), startsAt: stampText, reason: text('the reason for your visit', 500), answer: optionalText(300) }), req.body);
    res.status(201).json(await db.transaction(tx => book(tx, req.user!.id, b)));
  });
  patient.get('/records', async (req, res) => void res.json(await all(db, `${SUMMARY} WHERE a.patient_id = $1 ORDER BY a.starts_at DESC`, [req.user!.id])));
  patient.get('/records/:id/pdf', async (req, res) => {
    const s = await one(db, `${SUMMARY} WHERE a.id = $1 AND a.patient_id = $2`, [idParam(req), req.user!.id]);
    if (!s) throw notFound('visit summary');
    await audit(db, req.user!.id, 'Downloaded a visit summary', req.user!.id, s.ref);
    sendSummaryPdf(res, s);
  });
  patient.get('/profile', async (req, res) => void res.json(await one(db, `SELECT u.name, u.email, u.phone, p.* FROM patients p JOIN users u ON u.id = p.id WHERE p.id = $1`, [req.user!.id])));
  patient.put('/profile', async (req, res) => {
    const b = parse(z.object({
      name: text('your full name', 100), phone: phoneText, address: text('your address', 300), gender: optionalText(40),
      dob: dateText.refine(d => d <= today() && d > '1900-01-01', 'Enter your date of birth.'),
      emergency_name: optionalText(100), emergency_phone: z.union([z.literal('').transform(() => null), z.null(), phoneText]),
      blood_group: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', '']).nullable().transform(v => v || null),
      allergies: optionalText(), conditions: optionalText(), medicines: optionalText(),
    }), req.body);
    if (await one(db, `SELECT 1 FROM users WHERE phone = $1 AND id <> $2`, [b.phone, req.user!.id])) throw new HttpError(409, 'Please check the highlighted details.', { fields: { phone: 'Another account uses this number.' } });
    await db.transaction(async tx => {
      await tx.query(`UPDATE users SET name = $1, phone = $2 WHERE id = $3`, [b.name, b.phone, req.user!.id]);
      await tx.query(`UPDATE patients SET dob = $1, gender = $2, address = $3, emergency_name = $4, emergency_phone = $5, blood_group = $6, allergies = $7, conditions = $8, medicines = $9 WHERE id = $10`,
        [b.dob, b.gender, b.address, b.emergency_name, b.emergency_phone, b.blood_group, b.allergies, b.conditions, b.medicines, req.user!.id]);
    });
    res.json({ ok: true });
  });
  patient.put('/privacy', async (req, res) => {
    const { share_history } = parse(z.object({ share_history: z.boolean() }), req.body);
    await db.query(`UPDATE patients SET share_history = $1 WHERE id = $2`, [share_history, req.user!.id]);
    await audit(db, req.user!.id, share_history ? 'Turned on sharing of past summaries' : 'Turned off sharing of past summaries', req.user!.id);
    res.json({ ok: true });
  });
  patient.get('/access-log', async (req, res) => void res.json(await all(db, `SELECT l.id, l.action, l.created_at, u.name AS actor_name, u.role AS actor_role FROM audit_log l LEFT JOIN users u ON u.id = l.actor_id WHERE l.patient_id = $1 ORDER BY l.id DESC LIMIT 50`, [req.user!.id])));

  /* Doctor */
  const doctor = Router();
  api.use('/doctor', doctorOnly, doctor);
  doctor.get('/schedule', async (req, res) => {
    const { date } = parse(z.object({ date: dateText }), req.query);
    res.json(await all(db, `${APPOINTMENT} WHERE a.doctor_id = $1 AND a.starts_at::date = $2 ORDER BY a.starts_at`, [req.user!.id, date]));
  });
  doctor.get('/upcoming', async (req, res) => void res.json(await all(db, `${APPOINTMENT} WHERE a.doctor_id = $1 AND a.starts_at::date > $2 AND a.status IN ('requested', 'confirmed') ORDER BY a.starts_at LIMIT 100`, [req.user!.id, today()])));
  /** A doctor may open a patient only while they share a visit that was not cancelled. */
  doctor.get('/patients/:id', async (req, res) => {
    const id = idParam(req);
    const linked = await one(db, `SELECT 1 FROM appointments WHERE doctor_id = $1 AND patient_id = $2 AND status NOT IN ('cancelled', 'no_show')`, [req.user!.id, id]);
    if (!linked) throw notFound('patient');
    const p = (await one(db, `SELECT u.name, u.phone, p.id, p.dob, p.gender, p.blood_group, p.allergies, p.conditions, p.medicines, p.emergency_name, p.emergency_phone, p.share_history FROM patients p JOIN users u ON u.id = p.id WHERE p.id = $1`, [id]))!;
    p.summaries = await all(db, `${SUMMARY} WHERE a.patient_id = $1 AND (a.doctor_id = $2 OR $3::boolean) ORDER BY a.starts_at DESC`, [id, req.user!.id, p.share_history]);
    await audit(db, req.user!.id, 'Opened patient record', id);
    res.json(p);
  });
  const doctorVisit = async (req: Request) => {
    const a = await getAppointment(db, idParam(req));
    if (!a || a.doctor_id !== req.user!.id) throw notFound('appointment');
    return a;
  };
  doctor.get('/appointments/:id', async (req, res) => {
    const a = await doctorVisit(req);
    a.summary = await one(db, `SELECT diagnosis, treatment, advice, medicines FROM summaries WHERE appointment_id = $1`, [a.id]) ?? null;
    res.json(a);
  });
  doctor.post('/appointments/:id/status', async (req, res) => {
    const a = await doctorVisit(req);
    const { status } = parse(z.object({ status: z.enum(['in_progress', 'no_show']) }), req.body);
    if (a.status !== 'confirmed') throw new HttpError(409, 'Only a confirmed visit can be changed.');
    if (a.starts_at.slice(0, 10) > today()) throw new HttpError(409, 'This visit is on a later day.');
    if (status === 'no_show' && a.starts_at > hospitalNow()) throw new HttpError(409, 'Wait until the visit time before marking it as missed.');
    await db.query(`UPDATE appointments SET status = $1 WHERE id = $2`, [status, a.id]);
    res.json(await getAppointment(db, a.id));
  });
  doctor.put('/appointments/:id/summary', async (req, res) => {
    const a = await doctorVisit(req);
    if (!['in_progress', 'completed'].includes(a.status)) throw new HttpError(409, 'Start the visit before writing a summary.');
    const b = parse(z.object({
      diagnosis: text('a diagnosis', 1000), treatment: text('the treatment', 2000), advice: optionalText(2000),
      medicines: z.array(z.object({ name: text('the medicine name', 100), dose: text('the dose', 100), duration: text('the duration', 100) })).max(20),
    }), req.body);
    await db.transaction(async tx => {
      await tx.query(`INSERT INTO summaries (appointment_id, diagnosis, treatment, advice, medicines) VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (appointment_id) DO UPDATE SET diagnosis = $2, treatment = $3, advice = $4, medicines = $5, updated_at = now()`, [a.id, b.diagnosis, b.treatment, b.advice, JSON.stringify(b.medicines)]);
      await tx.query(`UPDATE appointments SET status = 'completed' WHERE id = $1`, [a.id]);
      await audit(tx, req.user!.id, a.status === 'completed' ? 'Edited a visit summary' : 'Wrote a visit summary', a.patient_id, a.ref);
      if (a.status !== 'completed') await notify(tx, a.patient_id, 'record', 'Your visit summary is ready', `${a.doctor_name} has shared a summary of your visit.`, `/portal/records?open=${a.id}`);
    });
    res.json({ ok: true });
  });
  const getSchedule = async (doctorId: number) => ({
    hours: await all(db, `SELECT weekday, start_time, end_time FROM doctor_hours WHERE doctor_id = $1 ORDER BY weekday, start_time`, [doctorId]),
    leave: await all(db, `SELECT id, start_date, end_date, note FROM doctor_leave WHERE doctor_id = $1 AND end_date >= $2 ORDER BY start_date`, [doctorId, today()]),
  });
  /** Hours and leave: a doctor edits their own, an administrator edits anyone's. */
  const scheduleRoutes = (r: Router, base: string, who: (req: Request) => number) => {
    const known = async (req: Request) => {
      const id = who(req);
      if (!await one(db, `SELECT 1 FROM doctors WHERE id = $1`, [id])) throw notFound('doctor');
      return id;
    };
    r.get(`${base}/availability`, async (req, res) => void res.json(await getSchedule(await known(req))));
    r.put(`${base}/hours`, async (req, res) => {
      const id = await known(req), { hours } = parse(hoursBody, req.body);
      await db.transaction(async tx => {
        await tx.query(`DELETE FROM doctor_hours WHERE doctor_id = $1`, [id]);
        for (const h of hours) await tx.query(`INSERT INTO doctor_hours (doctor_id, weekday, start_time, end_time) VALUES ($1, $2, $3, $4)`, [id, h.weekday, h.start_time, h.end_time]);
      });
      res.json({ ok: true });
    });
    r.post(`${base}/leave`, async (req, res) => {
      const id = await known(req), b = parse(leaveBody, req.body);
      await db.transaction(tx => addLeave(tx, id, b));
      res.status(201).json({ ok: true });
    });
    r.delete(`${base}/leave/:leaveId`, async (req, res) => {
      await db.query(`DELETE FROM doctor_leave WHERE id = $1 AND doctor_id = $2`, [idParam(req, 'leaveId'), await known(req)]);
      res.json({ ok: true });
    });
  };
  scheduleRoutes(doctor, '/me', req => req.user!.id);

  /* Administrator */
  const admin = Router();
  api.use('/admin', adminOnly, admin);
  admin.get('/overview', async (_req, res) => {
    const t = today(), from = addDays(t, -13);
    const totals = await one(db, `SELECT (SELECT count(*)::int FROM patients) AS patients,
      count(*) FILTER (WHERE starts_at::date = $1 AND status <> 'cancelled')::int AS today,
      count(*) FILTER (WHERE starts_at > $2 AND status IN ('requested', 'confirmed'))::int AS upcoming,
      count(*) FILTER (WHERE status = 'completed')::int AS completed,
      count(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
      count(*) FILTER (WHERE status = 'requested' AND starts_at > $2)::int AS waiting FROM appointments`, [t, hospitalNow()]);
    const counts = await all(db, `SELECT starts_at::date AS date, count(*)::int AS n FROM appointments WHERE status <> 'cancelled' AND starts_at::date BETWEEN $1 AND $2 GROUP BY 1`, [from, t]);
    res.json({
      totals,
      trend: Array.from({ length: 14 }, (_, i) => { const date = addDays(from, i); return { date, n: counts.find(c => c.date === date)?.n ?? 0 }; }),
      departments: await all(db, `SELECT p.name, count(a.id)::int AS n FROM departments p LEFT JOIN appointments a ON a.department_id = p.id AND a.status <> 'cancelled' AND a.starts_at::date BETWEEN $1 AND $2 GROUP BY p.id ORDER BY n DESC, p.name`, [addDays(t, -29), t]),
      today: (await all(db, `${APPOINTMENT} WHERE a.starts_at::date = $1 AND a.status <> 'cancelled' ORDER BY a.starts_at`, [t])).map(withoutReason),
      // Approving a request needs the department's question answered, so that one answer is shown here.
      waiting: (await all(db, `${APPOINTMENT} WHERE a.status = 'requested' AND a.starts_at > $1 ORDER BY a.starts_at`, [hospitalNow()])).map(({ reason: _r, ...visit }) => visit),
    });
  });
  admin.get('/appointments', async (req, res) => {
    const f = parse(z.object({
      department: z.coerce.number().int().optional(), doctor: z.coerce.number().int().optional(), date: dateText.optional(), q: z.string().trim().max(100).optional(),
      status: z.enum(['upcoming', 'requested', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show']).optional(),
      page: z.coerce.number().int().min(1).max(10000).default(1),
    }), req.query);
    const where = `WHERE ($1::int IS NULL OR a.department_id = $1) AND ($2::int IS NULL OR a.doctor_id = $2) AND ($3::date IS NULL OR a.starts_at::date = $3) AND ($4::text IS NULL OR a.status = $4 OR ($4 = 'upcoming' AND a.status IN ('requested', 'confirmed') AND a.starts_at > $6::timestamp))
      AND ($5::text IS NULL OR position(lower($5) IN lower(pu.name || ' ' || a.ref)) > 0)`;
    const args = [f.department ?? null, f.doctor ?? null, f.date ?? null, f.status ?? null, f.q || null, hospitalNow()];
    res.json({
      total: (await one(db, `SELECT count(*)::int AS n FROM appointments a JOIN users pu ON pu.id = a.patient_id ${where}`, args))!.n,
      rows: (await all(db, `${APPOINTMENT} ${where} ORDER BY ${f.status === 'upcoming' || f.status === 'requested' ? 'a.starts_at' : 'a.starts_at DESC'}, a.id LIMIT 20 OFFSET $7`, [...args, (f.page - 1) * 20])).map(withoutReason),
    });
  });
  admin.post('/appointments/:id/status', async (req, res) => {
    const a = await getAppointment(db, idParam(req));
    if (!a) throw notFound('appointment');
    const { status } = parse(z.object({ status: z.enum(['confirmed', 'no_show']) }), req.body);
    if (status === 'confirmed' ? a.status !== 'requested' : a.status !== 'confirmed') throw new HttpError(409, 'This visit has already changed. Refresh to see it.');
    if (status === 'no_show' && a.starts_at > hospitalNow()) throw new HttpError(409, 'Wait until the visit time before marking it as missed.');
    await db.query(`UPDATE appointments SET status = $1 WHERE id = $2`, [status, a.id]);
    if (status === 'confirmed') await notify(db, a.patient_id, 'booking', 'Appointment confirmed', `Your visit with ${a.doctor_name} is confirmed.`, '/portal/appointments');
    res.json(withoutReason((await getAppointment(db, a.id))!));
  });

  const doctorBody = z.object({
    name: text('the doctor’s name', 100), department_id: z.number({ error: 'Choose a department.' }).int(), specialization: text('a specialization', 100), qualifications: text('qualifications', 200),
    practising_since: z.number({ error: 'Enter a year.' }).int().min(1950, 'Enter a year from 1950.').max(new Date().getFullYear(), 'Enter a year up to this one.'),
    fee: z.number({ error: 'Enter a fee.' }).int('Use whole rupees.').min(0, 'Enter 0 or more.').max(100000, 'Enter a smaller fee.'), languages: text('languages', 200), bio: text('a short introduction', 600), active: z.boolean(),
  });
  admin.get('/doctors', async (_req, res) => void res.json(await all(db, `${DOCTOR.replace('u.name,', 'u.name, u.email,')} ORDER BY d.active DESC, u.name`)));
  const knownDepartment = async (id: number) => { if (!await one(db, `SELECT 1 FROM departments WHERE id = $1`, [id])) throw notFound('department'); };
  admin.post('/doctors', async (req, res) => {
    const b = parse(doctorBody.extend({ email: emailText }), req.body);
    await knownDepartment(b.department_id);
    if (await one(db, `SELECT 1 FROM users WHERE email = $1`, [b.email])) throw new HttpError(409, 'Please check the highlighted details.', { fields: { email: 'Another account uses this email.' } });
    // Nobody knows this password: the doctor chooses their own from the link.
    const hash = await hashPassword(randomBytes(24).toString('hex'));
    const id = await db.transaction(async tx => {
      const u = await one(tx, `INSERT INTO users (role, name, email, password_hash) VALUES ('doctor', $1, $2, $3) RETURNING id`, [b.name, b.email, hash]);
      await tx.query(`INSERT INTO doctors (id, department_id, specialization, qualifications, practising_since, fee, languages, bio, active) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`, [u!.id, b.department_id, b.specialization, b.qualifications, b.practising_since, b.fee, b.languages, b.bio, b.active]);
      for (const day of [1, 2, 3, 4, 5]) await tx.query(`INSERT INTO doctor_hours (doctor_id, weekday, start_time, end_time) VALUES ($1, $2, '09:00', '13:00')`, [u!.id, day]);
      return u!.id;
    });
    await sendPasswordLink(db, id, b.email, opts.outbox ?? null, 72);
    res.status(201).json({ id });
  });
  admin.put('/doctors/:id', async (req, res) => {
    const id = idParam(req), b = parse(doctorBody, req.body);
    await knownDepartment(b.department_id);
    const old = await one(db, `SELECT department_id FROM doctors WHERE id = $1`, [id]);
    if (!old) throw notFound('doctor');
    const ahead = (await one(db, `SELECT count(*)::int AS n FROM appointments WHERE doctor_id = $1 AND status IN ('requested', 'confirmed') AND starts_at > $2`, [id, hospitalNow()]))!.n;
    if (ahead && (!b.active || old.department_id !== b.department_id)) throw new HttpError(409, `This doctor has ${ahead} upcoming ${ahead === 1 ? 'visit' : 'visits'}. Move or cancel them first.`);
    await db.transaction(async tx => {
      await tx.query(`UPDATE users SET name = $1 WHERE id = $2`, [b.name, id]);
      await tx.query(`UPDATE doctors SET department_id = $1, specialization = $2, qualifications = $3, practising_since = $4, fee = $5, languages = $6, bio = $7, active = $8 WHERE id = $9`, [b.department_id, b.specialization, b.qualifications, b.practising_since, b.fee, b.languages, b.bio, b.active, id]);
    });
    res.json({ ok: true });
  });
  scheduleRoutes(admin, '/doctors/:id', req => idParam(req));

  const departmentBody = z.object({
    name: text('a name', 60), about: text('a short description', 120), icon: z.enum(['stethoscope', 'heart', 'bone', 'sparkles', 'baby', 'brain', 'ear', 'eye', 'activity']),
    duration_min: z.number({ error: 'Enter minutes.' }).int().min(5, 'Use 5 to 180 minutes.').max(180, 'Use 5 to 180 minutes.'), gap_min: z.number({ error: 'Enter minutes.' }).int().min(0, 'Use 0 to 60 minutes.').max(60, 'Use 0 to 60 minutes.'),
    notice_hours: z.number({ error: 'Enter hours.' }).int().min(0, 'Use 0 to 336 hours.').max(336, 'Use 0 to 336 hours.'), window_days: z.number({ error: 'Enter days.' }).int().min(1, 'Use 1 to 90 days.').max(90, 'Use 1 to 90 days.'),
    needs_approval: z.boolean(), question: optionalText(200), preparation: optionalText(300), active: z.boolean(),
  });
  const saveDepartment = async (req: Request, id: number | null) => {
    const b = parse(departmentBody, req.body);
    if (await one(db, `SELECT 1 FROM departments WHERE lower(name) = lower($1) AND id <> $2`, [b.name, id ?? 0])) throw new HttpError(409, 'Please check the highlighted details.', { fields: { name: 'A department already has this name.' } });
    const args = [b.name, b.about, b.icon, b.duration_min, b.gap_min, b.notice_hours, b.window_days, b.needs_approval, b.question, b.preparation, b.active];
    const row = id
      ? await one(db, `UPDATE departments SET name=$1, about=$2, icon=$3, duration_min=$4, gap_min=$5, notice_hours=$6, window_days=$7, needs_approval=$8, question=$9, preparation=$10, active=$11 WHERE id=$12 RETURNING id`, [...args, id])
      : await one(db, `INSERT INTO departments (name, about, icon, duration_min, gap_min, notice_hours, window_days, needs_approval, question, preparation, active) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`, args);
    if (!row) throw notFound('department');
    return row;
  };
  admin.get('/departments', async (_req, res) => void res.json(await all(db, `SELECT p.*, (SELECT count(*)::int FROM doctors d WHERE d.department_id = p.id AND d.active) AS doctors FROM departments p ORDER BY p.active DESC, p.id`)));
  admin.post('/departments', async (req, res) => void res.status(201).json(await saveDepartment(req, null)));
  admin.put('/departments/:id', async (req, res) => void res.json(await saveDepartment(req, idParam(req))));

  // The directory holds contact details only. Medical details need a stated reason, below.
  admin.get('/patients', async (req, res) => {
    const { q } = parse(z.object({ q: z.string().trim().max(100).optional() }), req.query);
    res.json(await all(db, `SELECT u.id, u.name, u.email, u.phone, p.dob, count(a.id)::int AS visits, max(a.starts_at) FILTER (WHERE a.status = 'completed') AS last_visit
      FROM patients p JOIN users u ON u.id = p.id LEFT JOIN appointments a ON a.patient_id = p.id
      WHERE $1::text IS NULL OR position(lower($1) IN lower(u.name || ' ' || u.email || ' ' || coalesce(u.phone, ''))) > 0 GROUP BY u.id, p.id ORDER BY u.name LIMIT 200`, [q || null]));
  });
  const contactOf = async (id: number) => {
    const p = await one(db, `SELECT u.id, u.name, u.email, u.phone, u.created_at, p.dob, p.gender, p.address, p.emergency_name, p.emergency_phone FROM patients p JOIN users u ON u.id = p.id WHERE p.id = $1`, [id]);
    if (!p) throw notFound('patient');
    return p;
  };
  admin.get('/patients/:id', async (req, res) => {
    const p = await contactOf(idParam(req));
    p.appointments = (await all(db, `${APPOINTMENT} WHERE a.patient_id = $1 ORDER BY a.starts_at DESC`, [p.id])).map(withoutReason);
    res.json(p);
  });
  admin.post('/patients/:id/records', async (req, res) => {
    const p = await contactOf(idParam(req));
    const { reason } = parse(z.object({ reason: z.string({ error: 'Enter a reason.' }).trim().min(10, 'Give a reason of at least 10 characters.').max(300) }), req.body);
    await audit(db, req.user!.id, 'Opened medical records', p.id, reason);
    res.json({
      medical: await one(db, `SELECT blood_group, allergies, conditions, medicines FROM patients WHERE id = $1`, [p.id]),
      summaries: await all(db, `${SUMMARY} WHERE a.patient_id = $1 ORDER BY a.starts_at DESC`, [p.id]),
    });
  });
  admin.get('/audit', async (_req, res) => void res.json(await all(db, `SELECT l.id, l.action, l.detail, l.created_at, u.name AS actor_name, u.role AS actor_role, pu.name AS patient_name FROM audit_log l LEFT JOIN users u ON u.id = l.actor_id LEFT JOIN users pu ON pu.id = l.patient_id ORDER BY l.id DESC LIMIT 200`)));
  admin.put('/portal', async (req, res) => {
    const { online: on } = parse(z.object({ online: z.boolean() }), req.body);
    await db.query(`UPDATE settings SET value = $1 WHERE key = 'portal_online'`, [on ? 'yes' : 'no']);
    await audit(db, req.user!.id, on ? 'Resumed online services' : 'Paused online services', null);
    res.json({ ok: true });
  });
  admin.post('/announcements', async (req, res) => {
    const b = parse(z.object({ title: text('a title', 100), body: text('a message', 500) }), req.body);
    const sent = await all(db, `INSERT INTO notifications (user_id, kind, title, body) SELECT id, 'announcement', $1, $2 FROM patients RETURNING id`, [b.title, b.body]);
    await audit(db, req.user!.id, 'Sent an announcement', null, b.title);
    res.status(201).json({ sent: sent.length });
  });

  api.use((_req, _res) => { throw new HttpError(404, 'We could not find that.'); });
  app.use(errorHandler);
  return app;
}
