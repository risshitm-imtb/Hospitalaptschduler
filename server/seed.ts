import type { PGlite } from '@electric-sql/pglite';
import { hashPassword } from './auth.ts';
import { all, one } from './db.ts';
import { availability, newRef, notify } from './scheduling.ts';
import { HOSPITAL_TZ, addDays, addMinutes, clock, longDate, today, weekday } from './time.ts';

// Published on the sign-in page in demonstration mode. Every person here is invented.
export const DEMO_ACCOUNTS = [
  { role: 'patient', name: 'Asha Verma', login: 'asha@example.com', password: 'demo-patient-1' },
  { role: 'doctor', name: 'Dr. Meera Iyer', login: 'meera.iyer@nandi.example', password: 'demo-doctor-1' },
  { role: 'admin', name: 'Kiran Joseph', login: 'admin@nandi.example', password: 'demo-admin-1' },
];

const DEPARTMENTS: [string, string, string, number, number, number, number, boolean, string | null, string | null][] = [
  ['General medicine', 'Fever, check-ups and ongoing conditions', 'stethoscope', 20, 0, 1, 30, false, null, 'Bring any recent reports, and a list of your medicines.'],
  ['Cardiology', 'Heart and blood pressure', 'heart', 30, 10, 24, 45, true, 'Who referred you, and why?', 'Bring recent ECG or blood test reports, and a list of your medicines.'],
  ['Orthopedics', 'Bones, joints and sports injuries', 'bone', 25, 5, 4, 30, false, 'Which part of the body needs attention?', 'Wear loose clothing. Bring any X-rays you have.'],
  ['Dermatology', 'Skin, hair and nails', 'sparkles', 15, 0, 2, 30, false, null, 'Please come without make-up or creams on the affected area.'],
  ['Pediatrics', 'Babies, children and teenagers', 'baby', 25, 5, 1, 30, false, 'What are the child’s name and age?', 'Bring the child’s vaccination card. A parent or guardian must stay with them.'],
  ['Neurology', 'Headaches, nerves and memory', 'brain', 45, 15, 48, 60, true, 'Have you had a brain scan? If so, when?', 'Bring earlier scan reports. A companion is welcome.'],
  ['ENT', 'Ear, nose and throat', 'ear', 20, 5, 2, 30, false, null, 'Bring any earlier hearing tests or reports.'],
];
type Shift = [days: number[], start: string, end: string];
const AM: Shift = [[1, 2, 3, 4, 5, 6], '09:00', '13:00'], PM: Shift = [[1, 2, 3, 4, 5], '14:00', '17:30'];
const DOCTORS: [string, number, string, string, number, number, string, number, string, Shift[]][] = [
  ['Dr. Meera Iyer', 1, 'Internal medicine', 'MBBS, MD (General Medicine)', 2009, 600, 'English, Kannada, Tamil', 0, 'Looks after adults with everyday illness and long-term conditions such as diabetes. Explains every test before ordering it.', [AM, PM]],
  ['Dr. Arjun Rao', 1, 'Family medicine', 'MBBS, DNB (Family Medicine)', 2014, 500, 'English, Kannada, Hindi', 1, 'Sees whole families, from routine check-ups to follow-up care after a hospital stay.', [AM]],
  ['Dr. Kavya Menon', 2, 'Heart failure and prevention', 'MBBS, MD, DM (Cardiology)', 2006, 1200, 'English, Malayalam, Hindi', 2, 'Works with patients on blood pressure, heart failure and recovery after a heart attack.', [[[1, 3, 5], '10:00', '16:00']]],
  ['Dr. Sameer Kulkarni', 2, 'Heart rhythm', 'MBBS, MD, DM (Cardiology)', 2011, 1100, 'English, Marathi, Hindi', 3, 'Treats palpitations and irregular heartbeat, and reviews pacemakers.', [[[2, 4, 6], '09:30', '13:30']]],
  ['Dr. Rohan Shetty', 3, 'Knee and sports injury', 'MBBS, MS (Orthopedics)', 2010, 900, 'English, Kannada, Tulu', 4, 'Helps people return to walking, work and sport, using surgery only when it is needed.', [AM]],
  ['Dr. Leela Nair', 3, 'Spine and joint pain', 'MBBS, MS (Orthopedics)', 2004, 950, 'English, Malayalam', 5, 'Cares for back pain, arthritis and bone health in older adults.', [PM]],
  ['Dr. Nisha Gowda', 4, 'Skin allergy and acne', 'MBBS, MD (Dermatology)', 2013, 700, 'English, Kannada', 6, 'Treats eczema, acne and allergic rashes in adults and teenagers.', [[[1, 2, 4, 5], '10:00', '13:00'], [[1, 2, 4, 5], '15:00', '18:00']]],
  ['Dr. Ananya Bhat', 5, 'Child health', 'MBBS, MD (Pediatrics)', 2008, 650, 'English, Kannada, Hindi', 7, 'Covers growth checks, vaccinations and childhood illness, with patience for nervous children.', [AM, PM]],
  ['Dr. Farhan Ali', 5, 'Childhood asthma', 'MBBS, DCH, DNB (Pediatrics)', 2012, 650, 'English, Urdu, Hindi', 8, 'Supports children with asthma and allergies, and the families who look after them.', [PM]],
  ['Dr. Vikram Das', 6, 'Headache and epilepsy', 'MBBS, MD, DM (Neurology)', 2005, 1400, 'English, Bengali, Hindi', 9, 'Investigates headaches, seizures and numbness, with time set aside for questions.', [[[1, 2, 4], '10:00', '16:00']]],
  ['Dr. Priya Hegde', 7, 'Hearing and sinus', 'MBBS, MS (ENT)', 2015, 600, 'English, Kannada', 10, 'Treats sinus trouble, ear infections and hearing loss.', [AM, [[1, 3, 5], '14:00', '17:00']]],
];
const CHILDREN = 3;
const PATIENTS: [string, string, string | null, string | null, string | null, string | null][] = [
  ['Asha Verma', '1988-04-12', 'Woman', 'Penicillin', 'Mild asthma', 'Salbutamol inhaler when needed'],
  ['Joseph Mathew', '1954-11-02', 'Man', null, 'High blood pressure', 'Amlodipine 5 mg daily'],
  ['Lakshmi Prasad', '1961-07-23', 'Woman', 'Sulfa medicines', 'Type 2 diabetes', 'Metformin 500 mg twice daily'],
  ['Imran Sheikh', '1995-01-30', 'Man', null, null, null], ['Neha Kapoor', '2000-09-14', 'Woman', 'Peanuts', null, null],
  ['Suresh Babu', '1972-03-08', 'Man', null, 'Knee osteoarthritis', null], ['Divya Reddy', '1990-12-19', 'Woman', null, 'Migraine', null],
  ['Thomas Pinto', '1948-05-27', 'Man', 'Aspirin', 'Irregular heartbeat', 'Apixaban 5 mg twice daily'], ['Fatima Khan', '1983-08-05', 'Woman', null, null, null],
  ['Rahul Deshmukh', '1998-02-17', 'Man', null, null, null], ['Geetha Murthy', '1966-10-10', 'Woman', null, 'Underactive thyroid', 'Thyroxine 50 mcg daily'], ['Arun Selvam', '1979-06-21', 'Man', 'Dust mites', null, null],
  // Children come last: only pediatrics sees them.
  ['Aarav Reddy', '2022-08-16', null, null, null, null], ['Meenal Joshi', '2019-03-11', null, 'Eggs', null, null], ['Kabir Shah', '2016-11-25', null, null, 'Childhood asthma', 'Salbutamol inhaler when needed'],
];
type Case = { reason: string; diagnosis: string; treatment: string; advice: string; medicines: { name: string; dose: string; duration: string }[] };
const CASES: Record<number, Case[]> = {
  1: [
    { reason: 'Fever and sore throat for three days', diagnosis: 'Viral throat infection', treatment: 'Examined throat and chest. No antibiotics needed.', advice: 'Rest and drink plenty of fluids. Come back if the fever lasts beyond three more days.', medicines: [{ name: 'Paracetamol 500 mg', dose: '1 tablet up to three times a day', duration: '3 days' }] },
    { reason: 'Yearly health check', diagnosis: 'Good general health', treatment: 'Blood pressure, weight and routine blood tests reviewed. All within the normal range.', advice: 'Walk for 30 minutes most days. Next check in one year.', medicines: [] },
  ],
  2: [{ reason: 'Blood pressure review', diagnosis: 'High blood pressure, well controlled', treatment: 'ECG normal. Current medicine continued.', advice: 'Record your blood pressure twice a week and cut down on salt.', medicines: [{ name: 'Amlodipine 5 mg', dose: '1 tablet each morning', duration: '3 months' }] }],
  3: [{ reason: 'Knee pain when climbing stairs', diagnosis: 'Strained knee ligament', treatment: 'Knee examined and taped. Exercises shown.', advice: 'Do the exercises daily and avoid running for four weeks.', medicines: [{ name: 'Ibuprofen gel', dose: 'Apply twice a day', duration: '10 days' }] }],
  4: [{ reason: 'Itchy rash on both arms', diagnosis: 'Contact eczema', treatment: 'Likely trigger found: a new detergent.', advice: 'Switch to a fragrance-free detergent and moisturise daily.', medicines: [{ name: 'Hydrocortisone 1% cream', dose: 'Thin layer twice a day', duration: '7 days' }] }],
  5: [{ reason: 'Vaccination and growth check', diagnosis: 'Healthy growth for age', treatment: 'Vaccination given. Height and weight recorded.', advice: 'Mild fever is common for a day. Next visit in six months.', medicines: [] }],
  6: [{ reason: 'Frequent headaches', diagnosis: 'Migraine without aura', treatment: 'Nerve examination normal. Headache diary started.', advice: 'Note sleep, meals and headaches each day until the next visit.', medicines: [{ name: 'Sumatriptan 50 mg', dose: '1 tablet when a headache starts', duration: 'As needed' }] }],
  7: [{ reason: 'Blocked nose and face pain', diagnosis: 'Sinus infection', treatment: 'Nose examined. Saline rinse shown.', advice: 'Use the rinse twice a day. Return if pain worsens.', medicines: [{ name: 'Saline nasal spray', dose: '2 sprays each side, twice a day', duration: '14 days' }] }],
};
const ANSWERS: Record<number, string> = { 2: 'Family doctor, for a blood pressure review', 3: 'Left knee', 6: 'No scan so far' };

const CHILD_ANSWERS = ['Aarav, 4 years old', 'Meenal, 7 years old', 'Kabir, 10 years old'];

export async function seed(db: PGlite) {
  if (await one(db, `SELECT 1 FROM users LIMIT 1`)) return;
  let s = 42;
  const rand = (n: number) => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor(s / 2147483648 * n); };
  const [patientHash, doctorHash, adminHash] = await Promise.all(DEMO_ACCOUNTS.map(a => hashPassword(a.password)));
  const t = today();
  await db.transaction(async tx => {
    for (const d of DEPARTMENTS) await tx.query(`INSERT INTO departments (name, about, icon, duration_min, gap_min, notice_hours, window_days, needs_approval, question, preparation) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, d);
    const user = async (role: string, name: string, email: string, phone: string | null, hash: string) => (await one(tx, `INSERT INTO users (role, name, email, phone, password_hash) VALUES ($1,$2,$3,$4,$5) RETURNING id`, [role, name, email, phone, hash]))!.id as number;
    const admin = await user('admin', 'Kiran Joseph', DEMO_ACCOUNTS[2].login, null, adminHash);
    const doctors: { id: number; dep: number; shifts: Shift[] }[] = [], patients: number[] = [];
    for (const [name, dep, spec, quals, since, fee, langs, portrait, bio, shifts] of DOCTORS) {
      const id = await user('doctor', name, name.replace('Dr. ', '').toLowerCase().replace(' ', '.') + '@nandi.example', null, doctorHash);
      await tx.query(`INSERT INTO doctors (id, department_id, specialization, qualifications, practising_since, fee, languages, bio, portrait) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`, [id, dep, spec, quals, since, fee, langs, bio, portrait]);
      for (const [days, a, b] of shifts) for (const d of days) await tx.query(`INSERT INTO doctor_hours (doctor_id, weekday, start_time, end_time) VALUES ($1,$2,$3,$4)`, [id, d, a, b]);
      doctors.push({ id, dep, shifts });
    }
    for (const [i, [name, dob, gender, allergies, conditions, medicines]] of PATIENTS.entries()) {
      const id = await user('patient', name, `${name.split(' ')[0].toLowerCase()}@example.com`, `+9155500${String(10001 + i)}`, patientHash);
      await tx.query(`INSERT INTO patients (id, dob, gender, address, allergies, conditions, medicines, blood_group, emergency_name, emergency_phone) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [id, dob, gender, `${12 + i} Lake View Road, Bengaluru`, allergies, conditions, medicines, ['O+', 'B+', 'A+', 'AB+'][i % 4], i ? null : 'Nikhil Verma', i ? null : '+915550020001']);
      patients.push(id);
    }

    const put = async (patient: number, doc: typeof doctors[number], at: string, status: string, c: Case) => {
      const dur = DEPARTMENTS[doc.dep - 1][3], end = addMinutes(at, dur);
      if (await one(tx, `SELECT 1 FROM appointments WHERE (doctor_id = $1 OR patient_id = $2) AND status NOT IN ('cancelled','no_show') AND starts_at < $4 AND ends_at > $3`, [doc.id, patient, at, end])) return;
      const a = await one(tx, `INSERT INTO appointments (ref, patient_id, doctor_id, department_id, starts_at, ends_at, status, reason, answer, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, now() - interval '3 days') RETURNING id`, [newRef(), patient, doc.id, doc.dep, at, end, status, c.reason, doc.dep === 5 ? CHILD_ANSWERS[patients.indexOf(patient) - (patients.length - CHILDREN)] : ANSWERS[doc.dep] ?? null]);
      if (status === 'completed') await tx.query(`INSERT INTO summaries (appointment_id, diagnosis, treatment, advice, medicines) VALUES ($1,$2,$3,$4,$5)`, [a!.id, c.diagnosis, c.treatment, c.advice, JSON.stringify(c.medicines)]);
    };
    /** Any suitable patient except the main demo one, whose history is fixed below. */
    const someone = (dep: number, n: number) => dep === 5 ? patients[patients.length - CHILDREN + n % CHILDREN] : patients[1 + n % (patients.length - 1 - CHILDREN)];
    const pick = (dep: number) => CASES[dep][rand(CASES[dep].length)];
    // The main demo patient gets a fixed, readable history.
    for (const [doc, ago, c] of [[0, 24, CASES[1][0]], [6, 61, CASES[4][0]], [4, 118, CASES[3][0]]] as const) {
      let day = addDays(t, -ago);
      while (!doctors[doc].shifts[0][0].includes(weekday(day))) day = addDays(day, -1);
      await put(patients[0], doctors[doc], `${day}T10:30`, 'completed', c);
    }
    for (let ago = 34; ago >= 1; ago--) {
      const date = addDays(t, -ago);
      for (const doc of doctors) for (const [days, start] of doc.shifts) {
        if (!days.includes(weekday(date)) ) continue;
        const [, , , dur, gap] = DEPARTMENTS[doc.dep - 1];
        for (let k = rand(3); k >= 0; k--) await put(someone(doc.dep, rand(1000)), doc, addMinutes(`${date}T${start}`, (dur + gap) * rand(5)), ['completed', 'completed', 'completed', 'completed', 'completed', 'cancelled', 'no_show'][rand(7)], pick(doc.dep));
      }
    }
    // Upcoming visits go through the same availability rules as real bookings.
    for (const [i, doc] of doctors.entries()) {
      const open = (await availability(tx, doc.id)).filter(d => d.slots.length).slice(0, 5);
      for (const [n, day] of open.entries()) for (let k = 0; k < (i === 0 && n < 2 ? 6 : 2); k++)
        await put(someone(doc.dep, i + n * 3 + k), doc, day.slots[Math.min(day.slots.length - 1, k * 2 + rand(2))], DEPARTMENTS[doc.dep - 1][7] && k ? 'requested' : 'confirmed', pick(doc.dep));
    }
    const next = (await availability(tx, doctors[0].id, { patientId: patients[0] })).filter(d => d.slots.length)[2];
    await put(patients[0], doctors[0], next.slots[1], 'confirmed', { ...CASES[1][1], reason: 'Asthma review and inhaler check' });

    const mine = await all(tx, `SELECT a.*, u.name FROM appointments a JOIN users u ON u.id = a.doctor_id WHERE patient_id = $1 ORDER BY starts_at DESC`, [patients[0]]);
    await notify(tx, patients[0], 'announcement', 'Winter flu vaccines are available', 'Ask at the general medicine desk, any weekday from 9 am to 1 pm.');
    await notify(tx, patients[0], 'record', 'Your visit summary is ready', `${mine[1].name} has shared a summary of your visit.`, `/portal/records?open=${mine[1].id}`);
    await notify(tx, patients[0], 'booking', 'Appointment confirmed', `${mine[0].name}, ${longDate(mine[0].starts_at)} at ${clock(mine[0].starts_at)}.`, '/portal/appointments');
    await tx.query(`INSERT INTO audit_log (actor_id, action, patient_id, created_at) VALUES ($1, 'Opened patient record', $2, ($3::timestamp AT TIME ZONE '${HOSPITAL_TZ}') - interval '10 minutes')`, [doctors[0].id, patients[0], mine.find(a => a.status === 'completed' && a.doctor_id === doctors[0].id)!.starts_at]);
    await tx.query(`INSERT INTO audit_log (actor_id, action) VALUES ($1, 'Created the demonstration data')`, [admin]);
  });
}
