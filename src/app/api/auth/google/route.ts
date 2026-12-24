import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { googleReady } from "@/lib/store/auth";
import { siteUrl } from "@/lib/store/content";

export async function GET(request: Request) {
  const site = process.env.SITE_URL ? siteUrl() : new URL(request.url).origin;
  if (!googleReady()) return NextResponse.redirect(`${site}/account/login`);
  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const lang = new URL(request.url).searchParams.get("lang") === "en" ? "en" : "pt";
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "", redirect_uri: `${site}/api/auth/google/callback`, response_type: "code", scope: "openid email profile",
    state, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", prompt: "select_account",
  }).toString();
  const response = NextResponse.redirect(url);
  response.cookies.set("nr_oauth", `${state}.${verifier}.${lang}`, { httpOnly: true, sameSite: "lax", secure: site.startsWith("https:"), path: "/api/auth/google", maxAge: 600 });
  return response;
}
