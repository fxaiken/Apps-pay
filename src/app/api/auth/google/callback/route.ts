import { NextResponse, type NextRequest } from "next/server";
import { googleReady, newId, startSession } from "@/lib/store/auth";
import { siteUrl } from "@/lib/store/content";
import { one, run } from "@/lib/store/db";

interface Profile {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

export async function GET(request: NextRequest) {
  const site = process.env.SITE_URL ? siteUrl() : request.nextUrl.origin;
  const [state, verifier, lang] = (request.cookies.get("nr_oauth")?.value ?? "").split(".");
  const base = lang === "en" ? `${site}/en` : site;
  const back = (path: string) => {
    const response = NextResponse.redirect(`${base}${path}`);
    response.cookies.set("nr_oauth", "", { path: "/api/auth/google", maxAge: 0 });
    return response;
  };
  const code = request.nextUrl.searchParams.get("code");
  if (!googleReady() || !code || !state || request.nextUrl.searchParams.get("state") !== state) return back("/account/login?e=google");
  try {
    const token = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        code, client_id: process.env.GOOGLE_CLIENT_ID ?? "", client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        redirect_uri: `${site}/api/auth/google/callback`, grant_type: "authorization_code", code_verifier: verifier,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const { access_token: access } = (await token.json()) as { access_token?: string };
    const res = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${access}` }, signal: AbortSignal.timeout(10_000) });
    const profile = (await res.json()) as Profile;
    if (!res.ok || !profile.sub || !profile.email || profile.email_verified !== true) return back("/account/login?e=google");
    const email = profile.email.toLowerCase();
    let user = await one("SELECT id,verified FROM users WHERE google_id=?", [profile.sub]);
    if (!user) {
      user = await one("SELECT id,verified FROM users WHERE email=?", [email]);
      if (user && !user.verified) {
        // A conta foi criada por alguém que nunca provou ter este email: a senha e as sessões dela deixam de valer.
        await run("UPDATE users SET password=NULL WHERE id=?", [user.id]);
        await run("DELETE FROM sessions WHERE user_id=? AND realm='user'", [user.id]);
      }
      if (user) await run("UPDATE users SET google_id=?, verified=1, name=COALESCE(NULLIF(name,''),?) WHERE id=?", [profile.sub, profile.name ?? "", user.id]);
    }
    const id = user ? String(user.id) : newId();
    if (!user) await run("INSERT INTO users(id,email,name,google_id,verified,lang,created_at) VALUES(?,?,?,?,1,?,?)", [id, email, profile.name ?? "", profile.sub, lang === "en" ? "en" : "pt", new Date().toISOString()]);
    await startSession("user", id);
    return back("/account");
  } catch (error) {
    console.error("[google]", error);
    return back("/account/login?e=google");
  }
}
