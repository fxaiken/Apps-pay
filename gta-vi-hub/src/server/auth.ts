import "server-only";
import { APP_ORIGIN } from "@/server/env";
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { all, one, run } from "./db";
import { HttpError } from "./http";

const scrypt = promisify(scryptCb) as (p: string, s: Buffer, n: number, o: { N: number; r: number; p: number; maxmem: number }) => Promise<Buffer>;
const PARAMS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const COOKIE = "hub_session";
const TTL = 60 * 24 * 3600 * 1000;

export interface User { id: string; email: string; name: string; role: "user" | "mod" | "admin" }
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const newId = () => randomBytes(12).toString("base64url");

export async function hashPassword(p: string) {
  const salt = randomBytes(16);
  return `${salt.toString("base64")}:${(await scrypt(p, salt, 32, PARAMS)).toString("base64")}`;
}
const DUMMY = `${Buffer.alloc(16).toString("base64")}:${Buffer.alloc(32).toString("base64")}`;
export async function checkPassword(p: string, stored: string | undefined) {
  const [s, h] = (stored ?? DUMMY).split(":");
  const got = await scrypt(p, Buffer.from(s, "base64"), 32, PARAMS);
  return timingSafeEqual(got, Buffer.from(h, "base64")) && !!stored;
}
export const safeEqual = (a: string, b: string) => timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));

export async function startSession(userId: string) {
  run("DELETE FROM sessions WHERE expires<?", Date.now());
  const token = randomBytes(32).toString("base64url");
  run("INSERT INTO sessions VALUES(?,?,?)", sha(token), userId, Date.now() + TTL);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: APP_ORIGIN.startsWith("https://"), path: "/", maxAge: TTL / 1000 });
}
export async function endSession() {
  const c = await cookies();
  const t = c.get(COOKIE)?.value;
  if (t) run("DELETE FROM sessions WHERE hash=?", sha(t));
  c.delete(COOKIE);
}
export async function currentUser(): Promise<User | null> {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  return one<User>("SELECT u.id,u.email,u.name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.hash=? AND s.expires>? AND u.banned=0", sha(t), Date.now()) ?? null;
}
export async function requireUser(): Promise<User> {
  const u = await currentUser();
  if (!u) throw new HttpError(401, "login_required");
  return u;
}
export async function requireStaff(role: "mod" | "admin" = "mod"): Promise<User> {
  const u = await requireUser();
  if (u.role !== "admin" && !(role === "mod" && u.role === "mod")) throw new HttpError(403, "forbidden");
  return u;
}
export const hasAdmin = () => all("SELECT 1 FROM users WHERE role='admin' LIMIT 1").length > 0;
