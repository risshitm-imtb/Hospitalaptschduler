import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { openDb } from '../server/db.ts';
import { createApp } from '../server/app.ts';
import { DEMO_ACCOUNTS, seed } from '../server/seed.ts';
import { sendReminders } from '../server/scheduling.ts';
import { addMinutes, hospitalNow } from '../server/time.ts';

let base = '', server: Server, db: Awaited<ReturnType<typeof openDb>>;
type Client = (method: string, path: string, body?: unknown) => Promise<{ status: number; body: any; res: Response }>;
function client(): Client {
  let cookie = '';
  return async (method, path, body) => {
    const res = await fetch(base + path, { method, headers: { cookie, ...(method === 'GET' ? {} : { 'content-type': 'application/json' }) }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const type = res.headers.get('content-type') ?? '';
    return { status: res.status, body: type.includes('json') ? await res.json() : await res.arrayBuffer(), res };
  };
}
const signIn = async (role: string) => { const c = client(), a = DEMO_ACCOUNTS.find(x => x.role === role)!; assert.equal((await c('POST', '/auth/login', a)).status, 200); return c; };
let n = 0;
const person = () => ({ name: `Test Person ${++n}`, email: `t${n}@example.com`, phone: `+91555100000${n}`, dob: '1990-02-03', address: '1 Test Road', gender: '', password: 'long-enough-1', consent: true });
const newPatient = async () => { const c = client(); const r = await c('POST', '/auth/register', person()); assert.equal(r.status, 201); return Object.assign(c, { id: r.body.user.id as number }); };
const openSlots = async (c: Client, doctorId: number) => ((await c('GET', `/doctors/${doctorId}/availability`)).body as { slots: string[] }[]).flatMap(d => d.slots);
let doctorId = 0;

before(async () => {
  db = await openDb();
  await seed(db);
  server = createApp(db, { demo: true }).listen(0);
  await new Promise(r => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api`;
  doctorId = (await client()('GET', '/doctors')).body.find((d: any) => d.name === 'Dr. Meera Iyer').id;
});
after(async () => { server.close(); await db.close(); });

test('registration validates, hashes passwords and sets a protected cookie', async () => {
  const c = client();
  const bad = await c('POST', '/auth/register', { ...person(), email: 'nope', password: 'short', consent: false });
  assert.equal(bad.status, 400);
  assert.deepEqual(Object.keys(bad.body.fields).sort(), ['consent', 'email', 'password']);
  const p = person(), ok = await c('POST', '/auth/register', p);
  assert.match(ok.res.headers.get('set-cookie')!, /HttpOnly; SameSite=Strict/);
  const row = (await db.query<any>('SELECT password_hash FROM users WHERE email = $1', [p.email])).rows[0];
  assert.ok(!row.password_hash.includes(p.password));
  assert.equal((await client()('POST', '/auth/register', p)).status, 409);
  await c('POST', '/auth/logout');
  assert.equal((await c('GET', '/patient/profile')).status, 401);
  assert.equal((await c('POST', '/auth/login', { login: p.phone, password: p.password })).status, 200);
});

test('repeated wrong passwords are blocked', async () => {
  const c = client(); let last = 0;
  for (let i = 0; i < 7; i++) last = (await c('POST', '/auth/login', { login: 'joseph@example.com', password: 'wrong' })).status;
  assert.equal(last, 429);
});

test('each role is kept to its own area', async () => {
  const areas = { patient: '/patient/profile', doctor: '/doctor/upcoming', admin: '/admin/overview' } as const;
  for (const role of Object.keys(areas)) {
    const c = await signIn(role);
    for (const [area, path] of Object.entries(areas)) assert.equal((await c('GET', path)).status, role === area ? 200 : 403, `${role} on ${path}`);
  }
  for (const path of Object.values(areas)) assert.equal((await client()('GET', path)).status, 401);
});

test('only one of two people racing for a slot gets it', async () => {
  const [a, b] = [await newPatient(), await newPatient()], slot = (await openSlots(a, doctorId))[3];
  const body = { doctorId, startsAt: slot, reason: 'Check-up' };
  const got = await Promise.all([a('POST', '/patient/appointments', body), b('POST', '/patient/appointments', body)]);
  assert.deepEqual(got.map(r => r.status).sort(), [201, 409]);
  assert.ok(!(await openSlots(b, doctorId)).includes(slot));
});

test('the database itself refuses overlapping visits', async () => {
  const row = (await db.query<any>(`SELECT * FROM appointments WHERE status = 'confirmed' LIMIT 1`)).rows[0];
  await assert.rejects(db.query(`INSERT INTO appointments (ref, patient_id, doctor_id, department_id, starts_at, ends_at, status, reason) VALUES ('X', $1, $2, $3, $4, $5, 'confirmed', 'x')`,
    [row.patient_id, row.doctor_id, row.department_id, addMinutes(row.starts_at, 5), addMinutes(row.ends_at, 5)]), { code: '23P01' });
});

test('times outside the schedule are refused', async () => {
  const c = await newPatient();
  for (const startsAt of ['2020-01-01T10:00', hospitalNow().slice(0, 11) + '03:00', '2099-01-01T10:00']) assert.equal((await c('POST', '/patient/appointments', { doctorId, startsAt, reason: 'x' })).status, 409);
});

test('a booking reaches the doctor and admin, and can be moved and cancelled by its owner only', async () => {
  const [owner, other, doctor, admin] = [await newPatient(), await newPatient(), await signIn('doctor'), await signIn('admin')];
  const slots = await openSlots(owner, doctorId);
  const appt = (await owner('POST', '/patient/appointments', { doctorId, startsAt: slots[8], reason: 'Cough' })).body;
  assert.equal(appt.status, 'confirmed');
  const seen = async () => (await doctor('GET', `/doctor/schedule?date=${slots[8].slice(0, 10)}`)).body.find((a: any) => a.id === appt.id);
  assert.equal((await seen()).patient_name, appt.patient_name);
  assert.equal((await admin('GET', `/admin/appointments?q=${appt.ref}`)).body.total, 1);
  assert.equal((await other('POST', `/appointments/${appt.id}/cancel`)).status, 404);
  assert.equal((await other('GET', `/doctors/${doctorId}/availability?moving=${appt.id}`)).status, 404);
  assert.equal((await admin('GET', `/admin/appointments?q=${appt.ref}&status=upcoming`)).body.total, 1);
  assert.equal((await admin('GET', `/admin/appointments?q=${appt.ref}&status=completed`)).body.total, 0);
  const target = (await openSlots(owner, doctorId)).at(-1)!;
  assert.equal((await owner('POST', `/appointments/${appt.id}/reschedule`, { startsAt: target })).body.starts_at, target);
  assert.ok((await openSlots(owner, doctorId)).includes(slots[8]));
  assert.equal((await owner('POST', `/appointments/${appt.id}/cancel`)).body.status, 'cancelled');
  assert.deepEqual((await owner('GET', '/notifications')).body.slice(0, 3).map((x: any) => x.kind), ['cancellation', 'change', 'booking']);
});

test('departments apply their own rules', async () => {
  const [c, admin] = [await newPatient(), await signIn('admin')];
  const heart = (await c('GET', '/doctors')).body.find((d: any) => d.department_name === 'Cardiology');
  const slots = await openSlots(c, heart.id);
  assert.ok(slots[0] >= addMinutes(hospitalNow(), 24 * 60 - 1));
  assert.ok((await c('POST', '/patient/appointments', { doctorId: heart.id, startsAt: slots[0], reason: 'x' })).body.fields.answer);
  const a = (await c('POST', '/patient/appointments', { doctorId: heart.id, startsAt: slots[0], reason: 'x', answer: 'Family doctor' })).body;
  assert.equal(a.status, 'requested');
  assert.equal((await admin('POST', `/admin/appointments/${a.id}/status`, { status: 'confirmed' })).body.status, 'confirmed');
});

test('doctors open only their own patients, and sharing choices are respected', async () => {
  const [patient, doctor] = [await signIn('patient'), await signIn('doctor')];
  const stranger = await newPatient(), me = (await patient('GET', '/auth/me')).body.user.id;
  assert.equal((await doctor('GET', `/doctor/patients/${stranger.id}`)).status, 404);
  const before = (await doctor('GET', `/doctor/patients/${me}`)).body.summaries.length;
  await patient('PUT', '/patient/privacy', { share_history: false });
  const after = (await doctor('GET', `/doctor/patients/${me}`)).body.summaries;
  assert.ok(before > after.length && after.every((s: any) => s.doctor_id === doctorId));
  assert.ok((await patient('GET', '/patient/access-log')).body.some((l: any) => l.actor_name === 'Dr. Meera Iyer'));
});

test('a visit is completed with a summary only its patient can download', async () => {
  const [p, other, doctor] = [await newPatient(), await newPatient(), await signIn('doctor')];
  const now = hospitalNow(), row = (await db.query<any>(`INSERT INTO appointments (ref, patient_id, doctor_id, department_id, starts_at, ends_at, status, reason) VALUES ('NH-TEST', $1, $2, 1, $3, $4, 'confirmed', 'x') RETURNING id`, [p.id, doctorId, now.slice(0, 11) + '00:01', now.slice(0, 11) + '00:02'])).rows[0];
  const summary = { diagnosis: 'Cold', treatment: 'Rest', advice: '', medicines: [{ name: 'A', dose: '1', duration: '1 day' }] };
  assert.equal((await doctor('PUT', `/doctor/appointments/${row.id}/summary`, summary)).status, 409);
  await doctor('POST', `/doctor/appointments/${row.id}/status`, { status: 'in_progress' });
  assert.equal((await doctor('PUT', `/doctor/appointments/${row.id}/summary`, summary)).status, 200);
  const pdf = await p('GET', `/patient/records/${row.id}/pdf`);
  assert.equal(Buffer.from(pdf.body).subarray(0, 5).toString(), '%PDF-');
  assert.equal((await other('GET', `/patient/records/${row.id}/pdf`)).status, 404);
});

test('a visit is marked missed only once its time has come', async () => {
  const patient = await newPatient(), doctor = await signIn('doctor'), slots = await openSlots(patient, doctorId);
  const v = (await patient('POST', '/patient/appointments', { doctorId, startsAt: slots.at(-1), reason: 'Check-up' })).body;
  const miss = () => doctor('POST', `/doctor/appointments/${v.id}/status`, { status: 'no_show' });
  assert.equal((await miss()).status, 409);
  await db.query(`UPDATE appointments SET starts_at = '2020-01-01T09:00', ends_at = '2020-01-01T09:20' WHERE id = $1`, [v.id]);
  assert.equal((await miss()).status, 200);
  assert.equal((await patient('GET', '/patient/appointments')).body[0].status, 'no_show');
});

test('leave warns about booked visits, then cancels them and closes the days', async () => {
  const [p, doctor] = [await newPatient(), await signIn('doctor')];
  const slot = (await openSlots(p, doctorId)).at(-2)!, date = slot.slice(0, 10);
  await p('POST', '/patient/appointments', { doctorId, startsAt: slot, reason: 'x' });
  assert.ok((await doctor('POST', '/doctor/me/leave', { start: date, end: date })).body.affected >= 1);
  assert.equal((await doctor('POST', '/doctor/me/leave', { start: date, end: date, cancelVisits: true })).status, 201);
  assert.equal((await p('GET', '/patient/appointments')).body[0].status, 'cancelled');
  assert.ok(!(await openSlots(p, doctorId)).some(s => s.startsWith(date)));
});

test('admins must give a reason to open medical records, and it is logged', async () => {
  const admin = await signIn('admin'), id = (await admin('GET', '/admin/patients?q=asha')).body[0].id;
  const plain = (await admin('GET', `/admin/patients/${id}`)).body;
  assert.ok(!('allergies' in plain) && !('reason' in plain.appointments[0]));
  assert.equal((await admin('POST', `/admin/patients/${id}/records`, { reason: '' })).status, 400);
  assert.equal((await admin('POST', `/admin/patients/${id}/records`, { reason: 'Patient asked for a copy' })).body.medical.allergies, 'Penicillin');
  assert.equal((await admin('GET', '/admin/audit')).body[0].detail, 'Patient asked for a copy');
});

test('administrators never receive the reason for a visit', async () => {
  const [p, admin] = [await newPatient(), await signIn('admin')], heart = (await p('GET', '/doctors')).body.find((d: any) => d.department_name === 'Cardiology');
  const slots = await openSlots(p, heart.id), a = (await p('POST', '/patient/appointments', { doctorId: heart.id, startsAt: slots[0], reason: 'PRIVATE-REASON', answer: 'Family doctor' })).body;
  const overview = (await admin('GET', '/admin/overview')).body;
  assert.equal(overview.waiting.find((v: any) => v.id === a.id).answer, 'Family doctor');
  assert.ok(overview.today.length && overview.today.every((v: any) => !('reason' in v) && !('answer' in v)));
  const seen = [overview, (await admin('GET', `/admin/appointments?q=${a.ref}`)).body, (await admin('POST', `/admin/appointments/${a.id}/status`, { status: 'confirmed' })).body,
    (await admin('POST', `/appointments/${a.id}/reschedule`, { startsAt: (await openSlots(p, heart.id)).at(-1) })).body, (await admin('POST', `/appointments/${a.id}/cancel`, {})).body];
  assert.equal(seen[4].status, 'cancelled');
  assert.ok(!JSON.stringify(seen).includes('PRIVATE-REASON'));
});

test('a doctor with upcoming visits cannot be switched off', async () => {
  const admin = await signIn('admin'), d = (await admin('GET', '/admin/doctors')).body.find((x: any) => x.id === doctorId);
  assert.equal((await admin('PUT', `/admin/doctors/${doctorId}`, { ...d, active: false })).status, 409);
});

test('reminders are sent once', async () => {
  const p = await newPatient(), at = addMinutes(hospitalNow(), 60);
  await db.query(`INSERT INTO appointments (ref, patient_id, doctor_id, department_id, starts_at, ends_at, status, reason) SELECT 'NH-SOON', $1, max(id), 7, $2, $3, 'confirmed', 'x' FROM doctors`, [p.id, at, addMinutes(at, 1)]);
  await sendReminders(db); await sendReminders(db);
  assert.equal((await p('GET', '/notifications')).body.filter((x: any) => x.kind === 'reminder').length, 1);
});

test('pausing the portal stops patients but not staff', async () => {
  const [admin, doctor, patient] = [await signIn('admin'), await signIn('doctor'), await signIn('patient')];
  await admin('PUT', '/admin/portal', { online: false });
  assert.equal((await patient('GET', '/patient/appointments')).body.offline, true);
  assert.equal((await client()('GET', '/doctors')).status, 503);
  assert.equal((await doctor('GET', '/doctor/upcoming')).status, 200);
  await admin('PUT', '/admin/portal', { online: true });
  assert.equal((await patient('GET', '/patient/appointments')).status, 200);
});

test('cross-site style form posts are refused', async () => {
  const res = await fetch(base + '/auth/login', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' });
  assert.equal(res.status, 415);
});
