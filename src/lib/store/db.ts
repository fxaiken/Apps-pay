import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { createClient, type Client, type InValue, type Row } from "@libsql/client";
import { seed } from "./seed";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS docs(kind TEXT, id TEXT, data TEXT NOT NULL, sort INTEGER DEFAULT 0, updated_at TEXT, PRIMARY KEY(kind,id));
CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY, name TEXT, mime TEXT, bytes BLOB, w INTEGER, h INTEGER, created_at TEXT);
CREATE TABLE IF NOT EXISTS stock(key TEXT PRIMARY KEY, qty INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT, password TEXT, google_id TEXT, verified INTEGER DEFAULT 0, lang TEXT, currency TEXT, notify INTEGER DEFAULT 0, created_at TEXT);
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, realm TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tokens(hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, purpose TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS staff(id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT, password TEXT, perms TEXT, active INTEGER DEFAULT 1, created_at TEXT);
CREATE TABLE IF NOT EXISTS favorites(user_id TEXT, product_id TEXT, created_at TEXT, PRIMARY KEY(user_id,product_id));
CREATE TABLE IF NOT EXISTS addresses(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, user_id TEXT, email TEXT, payment_id TEXT, payment TEXT NOT NULL, status TEXT NOT NULL, tracking TEXT, total INTEGER NOT NULL, promo TEXT, reserved INTEGER DEFAULT 0, data TEXT NOT NULL, created_at TEXT, updated_at TEXT);
CREATE INDEX IF NOT EXISTS orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS orders_created ON orders(created_at);
CREATE TABLE IF NOT EXISTS returns(id TEXT PRIMARY KEY, order_id TEXT NOT NULL, user_id TEXT, items TEXT, reason TEXT, status TEXT NOT NULL, note TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS reviews(id TEXT PRIMARY KEY, product_id TEXT NOT NULL, user_id TEXT NOT NULL, order_id TEXT NOT NULL, name TEXT, rating INTEGER NOT NULL, body TEXT, photos TEXT, status TEXT NOT NULL, created_at TEXT, UNIQUE(product_id,user_id));
CREATE TABLE IF NOT EXISTS subscribers(email TEXT, topic TEXT, lang TEXT, token TEXT, created_at TEXT, sent_at TEXT, PRIMARY KEY(email,topic));
CREATE TABLE IF NOT EXISTS carts(id TEXT PRIMARY KEY, email TEXT, lang TEXT, items TEXT, total INTEGER, order_id TEXT, reminded_at TEXT, updated_at TEXT);
CREATE TABLE IF NOT EXISTS events(day TEXT, at TEXT, type TEXT, path TEXT, ref TEXT, visitor TEXT);
CREATE INDEX IF NOT EXISTS events_day ON events(day);
CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY, user_id TEXT, name TEXT, email TEXT, order_id TEXT, body TEXT, status TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS limits(key TEXT PRIMARY KEY, n INTEGER, reset INTEGER);
CREATE TABLE IF NOT EXISTS audit(at TEXT, who TEXT, action TEXT)`;

const holder = globalThis as unknown as { nrDb?: Promise<Client | null>; nrDbRetry?: number };

async function open(): Promise<Client | null> {
  let url = process.env.DATABASE_URL;
  if (!url) {
    // Na Vercel não há disco permanente: sem base de dados alojada, a loja mostra só o conteúdo inicial.
    if (process.env.VERCEL) return null;
    const dir = path.join(/* turbopackIgnore: true */ process.cwd(), "data");
    mkdirSync(dir, { recursive: true });
    url = `file:${path.join(dir, "nightraid.db")}`;
  }
  const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN });
  if (url.startsWith("file:")) await client.executeMultiple("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;");
  await client.executeMultiple(SCHEMA);
  const seeded = await client.execute("SELECT 1 FROM meta WHERE key='seeded'");
  if (!seeded.rows.length) {
    const now = new Date().toISOString();
    const rows = Object.entries(seed).flatMap(([kind, docs]) =>
      docs.map((doc, index) => ({ sql: "INSERT OR IGNORE INTO docs VALUES(?,?,?,?,?)", args: [kind, doc.id, JSON.stringify(doc), index, now] as InValue[] })),
    );
    await client.batch([...rows, { sql: "INSERT OR IGNORE INTO meta VALUES('seeded',?)", args: [now] }], "write");
  }
  return client;
}

/** null quando não há base de dados configurada ou acessível. */
export async function getDb(): Promise<Client | null> {
  if (!holder.nrDb || (holder.nrDbRetry && Date.now() > holder.nrDbRetry)) {
    holder.nrDbRetry = undefined;
    holder.nrDb = open().catch((error) => {
      console.error("[db]", error);
      holder.nrDbRetry = Date.now() + 10_000;
      return null;
    });
  }
  return holder.nrDb;
}

export class NoDatabase extends Error {}

export async function rows(sql: string, args: InValue[] = []): Promise<Row[]> {
  const db = await getDb();
  if (!db) throw new NoDatabase("Base de dados não configurada (DATABASE_URL).");
  return (await db.execute({ sql, args })).rows;
}

export async function one(sql: string, args: InValue[] = []): Promise<Row | undefined> {
  return (await rows(sql, args))[0];
}

/** Devolve o número de linhas alteradas. */
export async function run(sql: string, args: InValue[] = []): Promise<number> {
  const db = await getDb();
  if (!db) throw new NoDatabase("Base de dados não configurada (DATABASE_URL).");
  return (await db.execute({ sql, args })).rowsAffected;
}

/** true se ainda está dentro do limite. */
export async function allow(key: string, max: number, seconds: number): Promise<boolean> {
  if (!(await getDb())) return true;
  const now = Date.now();
  const row = await one(
    `INSERT INTO limits VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET
       n = CASE WHEN reset < ? THEN 1 ELSE n + 1 END,
       reset = CASE WHEN reset < ? THEN excluded.reset ELSE reset END
     RETURNING n`,
    [key, now + seconds * 1000, now, now],
  );
  return Number(row?.n ?? 0) <= max;
}
