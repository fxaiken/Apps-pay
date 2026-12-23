import "server-only";
import { DATA_PATH } from "@/server/env";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";

export const DATA_DIR = path.resolve(/* turbopackIgnore: true */ DATA_PATH);
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, pass TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user', banned INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS resets(hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS profiles(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, kv TEXT NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS overrides(id TEXT PRIMARY KEY, json TEXT NOT NULL, updated INTEGER NOT NULL, by_user TEXT);
CREATE TABLE IF NOT EXISTS posts(id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id) ON DELETE SET NULL, author TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, entity TEXT, region TEXT, image TEXT, image_ok INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL DEFAULT 'open', created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS posts_created ON posts(created);
CREATE TABLE IF NOT EXISTS comments(id TEXT PRIMARY KEY, post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, user_id TEXT REFERENCES users(id) ON DELETE SET NULL, author TEXT NOT NULL, body TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'open', created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS comments_post ON comments(post_id);
CREATE TABLE IF NOT EXISTS votes(post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, v INTEGER NOT NULL, PRIMARY KEY(post_id,user_id));
CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY, target TEXT NOT NULL, target_id TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, reason TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'open', created INTEGER NOT NULL, UNIQUE(target,target_id,user_id));
CREATE TABLE IF NOT EXISTS durations(mission TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, ms INTEGER NOT NULL, PRIMARY KEY(mission,user_id));
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, t INTEGER NOT NULL, user_id TEXT, action TEXT NOT NULL, detail TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS usage(day TEXT NOT NULL, who TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(day,who));
`;

const g = globalThis as unknown as { __hubDb?: DatabaseSync };
export function db(): DatabaseSync {
  if (g.__hubDb) return g.__hubDb;
  mkdirSync(UPLOAD_DIR, { recursive: true });
  const d = new DatabaseSync(path.join(DATA_DIR, "hub.db"));
  d.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;");
  d.exec(SCHEMA);
  g.__hubDb = d;
  return d;
}
type Param = string | number | null;
export const all = <T>(sql: string, ...p: Param[]) => db().prepare(sql).all(...p) as T[];
export const one = <T>(sql: string, ...p: Param[]) => db().prepare(sql).get(...p) as T | undefined;
export const run = (sql: string, ...p: Param[]) => db().prepare(sql).run(...p);
export function tx<T>(fn: () => T): T {
  db().exec("BEGIN IMMEDIATE");
  try { const r = fn(); db().exec("COMMIT"); return r; } catch (e) { db().exec("ROLLBACK"); throw e; }
}
export const audit = (user: string | null, action: string, detail: string) =>
  run("INSERT INTO audit(t,user_id,action,detail) VALUES(?,?,?,?)", Date.now(), user, action, detail.slice(0, 500));
