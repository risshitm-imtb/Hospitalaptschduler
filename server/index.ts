import express from 'express';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.ts';
import { createApp } from './app.ts';
import { seed } from './seed.ts';
import { sendReminders } from './scheduling.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const production = process.env.NODE_ENV === 'production';
const demo = process.env.DEMO_MODE !== 'off';
const port = Number(process.env.PORT ?? 5180);

const db = await openDb(`${root}/data/pg`);
if (demo) await seed(db);
const app = createApp(db, { demo, outbox: `${root}/data/outbox` });
const server = createServer(app);

if (production) {
  app.use((_req, res, next) => {
    res.set('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    next();
  });
  app.use(express.static(`${root}/dist`));
  app.get('/{*path}', (_req, res) => res.sendFile(`${root}/dist/index.html`));
} else {
  const { createServer: createVite } = await import('vite');
  const vite = await createVite({ root, server: { middlewareMode: true, hmr: { server } } });
  app.use(vite.middlewares);
}

const remind = () => sendReminders(db).catch(e => console.error('Reminders failed:', e?.name));
await remind();
setInterval(remind, 10 * 60_000).unref();

// This computer only, unless HOST says otherwise.
server.listen(port, process.env.HOST ?? '127.0.0.1', () => console.log(`Nandi Hospital portal: http://localhost:${port}${demo ? ' (demonstration data)' : ''}`));
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, async () => { server.close(); await db.close(); process.exit(0); });
