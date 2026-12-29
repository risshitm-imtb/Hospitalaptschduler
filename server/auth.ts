import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { appendFileSync, mkdirSync } from 'node:fs';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { all, one, type Db } from './db.ts';
import { HttpError, dateText, emailText, optionalText, parse, phoneText, text } from './http.ts';
import { today } from './time.ts';
import type { PGlite } from '@electric-sql/pglite';

export type User = { id: number; role: 'patient' | 'doctor' | 'admin'; name: string; email: string };
declare global { namespace Express { interface Request { user?: User } } }

const derive = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(pw, salt, 64)).toString('hex')}`;
}
async function checkPassword(pw: string, stored: string) {
  const [salt, key] = stored.split(':').map(p => Buffer.from(p, 'hex'));
  return timingSafeEqual(await derive(pw, salt, 64), key);
}
const sha = (t: string) => createHash('sha256').update(t).digest('hex');

const COOKIE = 'nandi_session', HOURS = 8;
const cookie = (req: Request) => ({ httpOnly: true, sameSite: 'strict' as const, secure: req.secure, path: '/' });
const readToken = (req: Request) => req.headers.cookie?.split(/;\s*/).find(c => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);

async function startSession(db: Db, req: Request, res: Response, userId: number) {
  const token = randomBytes(32).toString('base64url');
  await db.query(`DELETE FROM sessions WHERE expires_at < now()`);
  await db.query(`INSERT INTO sessions VALUES ($1, $2, now() + make_interval(hours => $3))`, [sha(token), userId, HOURS]);
  res.cookie(COOKIE, token, { ...cookie(req), maxAge: HOURS * 3_600_000 });
}

export const loadUser = (db: PGlite) => async (req: Request, _res: Response, next: NextFunction) => {
  const token = readToken(req);
  if (token) req.user = await one(db, `SELECT u.id, u.role, u.name, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()`, [sha(token)]) as User | undefined;
  next();
};
export const requireRole = (...roles: User['role'][]) => (req: Request, _res: Response, next: NextFunction) => {
  if (!req.user) throw new HttpError(401, 'Please sign in to continue.');
  if (!roles.includes(req.user.role)) throw new HttpError(403, 'Your account does not have access to this.');
  next();
};

// shortcut: attempts are counted in memory for one server; use a shared store when there are several.
export function limiter(max: number, minutes: number) {
  const hits = new Map<string, { n: number; until: number }>();
  return {
    check(key: string) {
      const h = hits.get(key);
      if (h && h.until > Date.now() && h.n >= max) throw new HttpError(429, 'Too many attempts. Please wait a few minutes and try again.');
    },
    fail(key: string) {
      if (hits.size > 10_000) for (const [k, v] of hits) if (v.until < Date.now()) hits.delete(k);
      const h = hits.get(key);
      if (h && h.until > Date.now()) h.n++;
      else hits.set(key, { n: 1, until: Date.now() + minutes * 60_000 });
    },
    clear: (key: string) => void hits.delete(key),
  };
}

const password = z.string({ error: 'Enter a password.' }).min(10, 'Use at least 10 characters.').max(200)
  .regex(/[A-Za-z]/, 'Include at least one letter.').regex(/\d/, 'Include at least one number.');

// No mail service is connected, so messages go to a file on the server instead of being sent.
export async function sendPasswordLink(db: Db, userId: number, email: string, outbox: string | null, hours = 1) {
  const token = randomBytes(32).toString('base64url');
  await db.query(`DELETE FROM password_resets WHERE user_id = $1`, [userId]);
  await db.query(`INSERT INTO password_resets VALUES ($1, $2, now() + make_interval(hours => $3))`, [sha(token), userId, hours]);
  if (!outbox) return;
  mkdirSync(outbox, { recursive: true });
  appendFileSync(`${outbox}/outbox.txt`, `To: ${email}\nSubject: Choose a password for Nandi Hospital\nOpen /reset-password#${token}\n\n`, { mode: 0o600 });
}

export function authRoutes(db: PGlite, outbox: string | null) {
  const r = Router(), byAccount = limiter(6, 10), byAddress = limiter(40, 10);
  let decoy = '';

  r.get('/me', (req, res) => void res.json({ user: req.user ?? null }));

  r.post('/register', async (req, res) => {
    byAddress.check(req.ip!);
    const b = parse(z.object({
      name: text('your full name', 100), email: emailText, phone: phoneText,
      dob: dateText.refine(d => d <= today() && d > '1900-01-01', 'Enter your date of birth.'),
      gender: optionalText(40), address: text('your address', 300), password,
      consent: z.literal(true, { error: 'Please confirm you have read the privacy notice.' }),
    }), req.body);
    const hash = await hashPassword(b.password);
    const taken = await one(db, `SELECT 1 FROM users WHERE email = $1 OR phone = $2`, [b.email, b.phone]);
    if (taken) { byAddress.fail(req.ip!); throw new HttpError(409, 'An account already uses that email or phone number. Try signing in instead.'); }
    const id = await db.transaction(async tx => {
      const u = await one(tx, `INSERT INTO users (role, name, email, phone, password_hash) VALUES ('patient', $1, $2, $3, $4) RETURNING id`, [b.name, b.email, b.phone, hash]);
      await tx.query(`INSERT INTO patients (id, dob, gender, address) VALUES ($1, $2, $3, $4)`, [u!.id, b.dob, b.gender, b.address]);
      await tx.query(`INSERT INTO notifications (user_id, kind, title, body, link) VALUES ($1, 'announcement', 'Welcome to Nandi Hospital', 'Add an emergency contact and any allergies so your doctor has them ready.', '/portal/profile')`, [u!.id]);
      return u!.id as number;
    });
    await startSession(db, req, res, id);
    res.status(201).json({ user: { id, role: 'patient', name: b.name, email: b.email } });
  });

  r.post('/login', async (req, res) => {
    const b = parse(z.object({ login: text('your email or phone number'), password: z.string().min(1, 'Enter your password.').max(200) }), req.body);
    const login = b.login.toLowerCase(), phone = login.replace(/[\s()-]/g, '');
    byAccount.check(login); byAddress.check(req.ip!);
    const u = await one(db, `SELECT id, role, name, email, password_hash FROM users WHERE email = $1 OR phone = $2`, [login, phone]);
    // Always do the same work, so response time does not reveal which accounts exist.
    const ok = await checkPassword(b.password, u?.password_hash ?? (decoy ||= await hashPassword('decoy')));
    if (!u || !ok) {
      byAccount.fail(login); byAddress.fail(req.ip!);
      throw new HttpError(401, 'That email or phone and password do not match.');
    }
    byAccount.clear(login);
    await startSession(db, req, res, u.id);
    res.json({ user: { id: u.id, role: u.role, name: u.name, email: u.email } });
  });

  r.post('/logout', async (req, res) => {
    const token = readToken(req);
    if (token) await db.query(`DELETE FROM sessions WHERE token_hash = $1`, [sha(token)]);
    res.clearCookie(COOKIE, cookie(req)).json({ ok: true });
  });

  r.post('/forgot', async (req, res) => {
    byAddress.check(req.ip!); byAddress.fail(req.ip!);
    const { email } = parse(z.object({ email: emailText }), req.body);
    const u = await one(db, `SELECT id FROM users WHERE email = $1`, [email]);
    if (u) await sendPasswordLink(db, u.id, email, outbox);
    res.json({ ok: true });
  });

  r.post('/reset', async (req, res) => {
    byAddress.check(req.ip!);
    const b = parse(z.object({ token: z.string().max(200), password }), req.body);
    const hash = await hashPassword(b.password);
    const row = (await all(db, `DELETE FROM password_resets WHERE token_hash = $1 AND expires_at > now() RETURNING user_id`, [sha(b.token)]))[0];
    if (!row) { byAddress.fail(req.ip!); throw new HttpError(400, 'This link has expired or was already used. Please ask for a new one.'); }
    await db.query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [hash, row.user_id]);
    await db.query(`DELETE FROM sessions WHERE user_id = $1`, [row.user_id]);
    res.json({ ok: true });
  });
  return r;
}
