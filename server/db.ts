import { readFileSync, mkdirSync } from 'node:fs';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';

export type Db = PGlite | Transaction;
export type Row = Record<string, any>;

// shortcut: PGlite is PostgreSQL inside this process, one server only; move to a hosted
// PostgreSQL (same schema and SQL) when more than one server must share the data.
export async function openDb(dir?: string): Promise<PGlite> {
  if (dir) mkdirSync(dir, { recursive: true });
  const db = await PGlite.create({
    dataDir: dir,
    extensions: { btree_gist },
    parsers: { 1082: v => v, 1114: v => v.slice(0, 16).replace(' ', 'T') },
  });
  await db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  return db;
}

export const all = async (db: Db, sql: string, args: unknown[] = []) => (await db.query<Row>(sql, args)).rows;
export const one = async (db: Db, sql: string, args: unknown[] = []): Promise<Row | undefined> => (await all(db, sql, args))[0];
