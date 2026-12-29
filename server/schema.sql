CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('patient', 'doctor', 'admin')),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Only hashes of tokens are stored, so a copy of the database cannot be used to sign in.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS departments (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  about TEXT NOT NULL,
  icon TEXT NOT NULL,
  duration_min INT NOT NULL CHECK (duration_min BETWEEN 5 AND 180),
  gap_min INT NOT NULL DEFAULT 0 CHECK (gap_min BETWEEN 0 AND 60),
  notice_hours INT NOT NULL DEFAULT 1 CHECK (notice_hours BETWEEN 0 AND 336),
  window_days INT NOT NULL DEFAULT 30 CHECK (window_days BETWEEN 1 AND 90),
  needs_approval BOOLEAN NOT NULL DEFAULT false,
  question TEXT,
  preparation TEXT,
  active BOOLEAN NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS doctors (
  id INT PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  department_id INT NOT NULL REFERENCES departments,
  specialization TEXT NOT NULL,
  qualifications TEXT NOT NULL,
  practising_since INT NOT NULL,
  fee INT NOT NULL CHECK (fee >= 0),
  languages TEXT NOT NULL,
  bio TEXT NOT NULL,
  portrait INT,
  active BOOLEAN NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS doctor_hours (
  id SERIAL PRIMARY KEY,
  doctor_id INT NOT NULL REFERENCES doctors ON DELETE CASCADE,
  weekday INT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  CHECK (start_time < end_time)
);
CREATE TABLE IF NOT EXISTS doctor_leave (
  id SERIAL PRIMARY KEY,
  doctor_id INT NOT NULL REFERENCES doctors ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  note TEXT,
  CHECK (start_date <= end_date)
);
CREATE TABLE IF NOT EXISTS patients (
  id INT PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  dob DATE NOT NULL,
  gender TEXT,
  address TEXT NOT NULL,
  emergency_name TEXT,
  emergency_phone TEXT,
  blood_group TEXT,
  allergies TEXT,
  conditions TEXT,
  medicines TEXT,
  share_history BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS appointments (
  id SERIAL PRIMARY KEY,
  ref TEXT NOT NULL UNIQUE,
  patient_id INT NOT NULL REFERENCES patients,
  doctor_id INT NOT NULL REFERENCES doctors,
  department_id INT NOT NULL REFERENCES departments,
  starts_at TIMESTAMP NOT NULL,
  ends_at TIMESTAMP NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('requested', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show')),
  reason TEXT NOT NULL,
  answer TEXT,
  cancel_note TEXT,
  reminded BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- The last word on double booking: two requests racing for one slot cannot both win.
  CONSTRAINT doctor_free EXCLUDE USING gist (doctor_id WITH =, tsrange(starts_at, ends_at) WITH &&)
    WHERE (status NOT IN ('cancelled', 'no_show')),
  CONSTRAINT patient_free EXCLUDE USING gist (patient_id WITH =, tsrange(starts_at, ends_at) WITH &&)
    WHERE (status NOT IN ('cancelled', 'no_show'))
);
CREATE INDEX IF NOT EXISTS appointments_by_time ON appointments (starts_at);

CREATE TABLE IF NOT EXISTS summaries (
  appointment_id INT PRIMARY KEY REFERENCES appointments ON DELETE CASCADE,
  diagnosis TEXT NOT NULL,
  treatment TEXT NOT NULL,
  advice TEXT,
  medicines JSONB NOT NULL DEFAULT '[]',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('booking', 'reminder', 'change', 'cancellation', 'record', 'announcement')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_by_user ON notifications (user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS audit_log (
  id SERIAL PRIMARY KEY,
  actor_id INT REFERENCES users ON DELETE SET NULL,
  action TEXT NOT NULL,
  patient_id INT REFERENCES patients ON DELETE SET NULL,
  detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO settings VALUES ('portal_online', 'yes') ON CONFLICT DO NOTHING;
