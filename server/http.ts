import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

export class HttpError extends Error {
  status: number;
  extra: object;
  constructor(status: number, message: string, extra: object = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}
export const notFound = (what: string) => new HttpError(404, `We could not find that ${what}.`);

export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) fields[issue.path.join('.')] ??= issue.message;
  throw new HttpError(400, 'Please check the highlighted details.', { fields });
}
export const idParam = (req: Request, name = 'id') => parse(z.object({ [name]: z.coerce.number().int().positive().max(2147483647) }), req.params)[name] as number;

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) return void res.status(err.status).json({ error: err.message, ...err.extra });
  if (err?.code === '23P01') {
    const mine = err.constraint === 'patient_free';
    return void res.status(409).json({ error: mine ? 'You already have an appointment at that time.' : 'That time has just been taken. Please choose another.' });
  }
  if (err?.type === 'entity.parse.failed' || err?.type === 'entity.too.large') return void res.status(400).json({ error: 'That request could not be read.' });
  // Log the error type only: database messages can contain patient details.
  console.error('Unhandled error:', err?.name, err?.code ?? '');
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
}

export const text = (label: string, max = 200) => z.string({ error: `Enter ${label}.` }).trim().min(1, `Enter ${label}.`).max(max, `Keep this under ${max} characters.`);
export const optionalText = (max = 500) => z.string().trim().max(max, `Keep this under ${max} characters.`).nullish().transform(v => v || null);
export const dateText = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date.').refine(s => { const d = new Date(`${s}T00:00Z`); return !isNaN(+d) && d.toISOString().startsWith(s); }, 'Choose a real date.');
export const stampText = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Choose a time.');
export const phoneText = z.string({ error: 'Enter a phone number.' }).transform(s => s.replace(/[\s()-]/g, '')).pipe(z.string().regex(/^\+?\d{8,15}$/, 'Enter a phone number with 8 to 15 digits.'));
export const emailText = z.string({ error: 'Enter an email address.' }).trim().toLowerCase().max(200).pipe(z.email('Enter an email address like name@example.com.'));
