import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { getDb, one, run } from "./db";
import type { Currency, Lang } from "./types";

export interface User {
  id: string;
  email: string;
  name: string;
  verified: boolean;
  hasPassword: boolean;
  lang: Lang;
  currency: Currency;
  notify: boolean;
  createdAt: string;
}

export const PERMS = ["content", "orders", "customers", "marketing", "settings", "team"] as const;
export type Perm = (typeof PERMS)[number];

export interface Staff {
  id: string;
  name: string;
  email: string;
  perms: Perm[];
  owner: boolean;
}

type Realm = "user" | "staff";
const COOKIE: Record<Realm, string> = { user: "nr_session", staff: "nr_staff" };
const TTL: Record<Realm, number> = { user: 60 * 60 * 24 * 60, staff: 60 * 60 * 12 };

export const sha = (value: string) => createHash("sha256").update(value).digest("hex");
export const newId = (bytes = 9) => randomBytes(bytes).toString("base64url").replace(/[-_]/g, "x");

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password.normalize("NFKC"), salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, key) => (e ? reject(e) : resolve(key))));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("base64")}.${(await derive(password, salt)).toString("base64")}`;
}

const DUMMY = `${Buffer.alloc(16).toString("base64")}.${Buffer.alloc(32).toString("base64")}`;

/** Com `stored` vazio faz o mesmo trabalho, para o tempo de resposta não revelar que contas existem. */
export async function checkPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  const [salt, key] = (stored || DUMMY).split(".").map((part) => Buffer.from(part, "base64"));
  const got = await derive(password, salt);
  return got.length === key.length && timingSafeEqual(got, key) && Boolean(stored);
}

export function sameSecret(a: string, b: string): boolean {
  return timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
}

export async function startSession(realm: Realm, userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  await run("DELETE FROM sessions WHERE expires < ?", [Date.now()]);
  await run("INSERT INTO sessions VALUES(?,?,?,?)", [sha(token), userId, realm, Date.now() + TTL[realm] * 1000]);
  (await cookies()).set(COOKIE[realm], token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && !process.env.INSECURE_COOKIES, path: "/", maxAge: TTL[realm],
  });
}

export async function endSession(realm: Realm): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE[realm])?.value;
  if (token) await run("DELETE FROM sessions WHERE hash=?", [sha(token)]);
  jar.delete(COOKIE[realm]);
}

async function sessionId(realm: Realm): Promise<string | null> {
  const token = (await cookies()).get(COOKIE[realm])?.value;
  if (!token || !(await getDb())) return null;
  const row = await one("SELECT user_id FROM sessions WHERE hash=? AND realm=? AND expires>?", [sha(token), realm, Date.now()]);
  return row ? String(row.user_id) : null;
}

export const getUser = cache(async (): Promise<User | null> => {
  const id = await sessionId("user");
  const row = id ? await one("SELECT * FROM users WHERE id=?", [id]) : undefined;
  if (!row) return null;
  return {
    id: String(row.id), email: String(row.email), name: String(row.name ?? ""), verified: Boolean(row.verified), hasPassword: Boolean(row.password),
    lang: row.lang === "en" ? "en" : "pt", currency: (row.currency as Currency) || "MZN", notify: Boolean(row.notify), createdAt: String(row.created_at),
  };
});

/** O dono é definido por ADMIN_EMAIL e ADMIN_PASSWORD; mudar a senha termina as sessões dele. */
export const ownerId = () => (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD ? `owner:${sha(process.env.ADMIN_PASSWORD).slice(0, 24)}` : null);

export const getStaff = cache(async (): Promise<Staff | null> => {
  const id = await sessionId("staff");
  if (!id) return null;
  if (id.startsWith("owner:")) return id === ownerId() ? { id: "owner", name: "Dono", email: process.env.ADMIN_EMAIL ?? "", perms: [...PERMS], owner: true } : null;
  const row = await one("SELECT * FROM staff WHERE id=? AND active=1", [id]);
  if (!row) return null;
  const perms = JSON.parse(String(row.perms || "[]")) as Perm[];
  return { id, name: String(row.name ?? ""), email: String(row.email), perms: PERMS.filter((p) => perms.includes(p)), owner: false };
});

export async function requireStaff(perm: Perm): Promise<Staff> {
  const staff = await getStaff();
  if (!staff?.perms.includes(perm)) throw new Error("Sem permissão.");
  return staff;
}

export async function audit(staff: Staff, action: string): Promise<void> {
  await run("INSERT INTO audit VALUES(?,?,?)", [new Date().toISOString(), staff.email, action]);
}

export async function createToken(userId: string, purpose: "reset" | "verify", hours: number): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await run("DELETE FROM tokens WHERE user_id=? AND purpose=?", [userId, purpose]);
  await run("INSERT INTO tokens VALUES(?,?,?,?)", [sha(token), userId, purpose, Date.now() + hours * 3_600_000]);
  return token;
}

/** Uso único. */
export async function consumeToken(token: string, purpose: "reset" | "verify"): Promise<string | null> {
  const row = await one("DELETE FROM tokens WHERE hash=? AND purpose=? RETURNING user_id, expires", [sha(token), purpose]);
  return row && Number(row.expires) > Date.now() ? String(row.user_id) : null;
}

export const googleReady = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
