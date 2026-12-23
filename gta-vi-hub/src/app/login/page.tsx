"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp } from "@/components/app-context";
import { api, useErr } from "@/components/api";
import { Button, Chip, Input, Page, Row } from "@/components/ui";
function Login() {
  const { L, refresh } = useApp(); const err = useErr(); const router = useRouter(); const reset = useSearchParams().get("reset");
  const [mode, setMode] = useState<"login" | "register">("login"); const [f, setF] = useState({ email: "", password: "", name: "" }); const [e, setE] = useState(""); const [busy, setBusy] = useState(false);
  const go = async (x: React.FormEvent) => { x.preventDefault(); setBusy(true); setE(""); try { if (reset) await api("/api/auth/reset", { token: reset, password: f.password }); else await api(`/api/auth/${mode}`, mode === "login" ? { email: f.email, password: f.password } : f); await refresh(); router.replace("/profile"); } catch (er) { setE(err(er)); setBusy(false); } };
  const isNew = mode === "register" || !!reset;
  return <Page title={reset ? L("Nova palavra-passe", "New password", "Nueva contraseña") : L("A tua conta", "Your account", "Tu cuenta")} sub={L("Serve para sincronizar entre dispositivos e publicar. Não uses a palavra-passe da Rockstar nem da PlayStation.", "Used to sync devices and post. Do not use your Rockstar or PlayStation password.", "Sirve para sincronizar dispositivos y publicar. No uses tu contraseña de Rockstar ni de PlayStation.")}>
    {!reset && <Row className="mb-5"><Chip on={mode === "login"} onClick={() => setMode("login")}>{L("Entrar", "Sign in", "Entrar")}</Chip><Chip on={mode === "register"} onClick={() => setMode("register")}>{L("Criar conta", "Create account", "Crear cuenta")}</Chip></Row>}
    <form className="max-w-md space-y-4" onSubmit={(x) => void go(x)}>
      {mode === "register" && !reset && <Input label={L("Nome público", "Public name", "Nombre público")} required minLength={2} maxLength={30} autoComplete="nickname" value={f.name} onChange={(x) => setF({ ...f, name: x.target.value })} />}
      {!reset && <Input label="Email" type="email" required autoComplete="email" value={f.email} onChange={(x) => setF({ ...f, email: x.target.value })} />}
      <Input label={isNew ? L("Palavra-passe, 10 caracteres ou mais", "Password, 10 characters or more", "Contraseña, 10 caracteres o más") : L("Palavra-passe", "Password", "Contraseña")} type="password" required minLength={isNew ? 10 : 1} maxLength={200} autoComplete={isNew ? "new-password" : "current-password"} value={f.password} onChange={(x) => setF({ ...f, password: x.target.value })} />
      {e && <p role="alert" className="text-red-300">{e}</p>}
      <Button v="primary" type="submit" disabled={busy}>{reset ? L("Guardar", "Save", "Guardar") : mode === "login" ? L("Entrar", "Sign in", "Entrar") : L("Criar conta", "Create account", "Crear cuenta")}</Button>
      {!reset && <p className="text-sm text-dim">{L("Esqueceste a palavra-passe? Pede uma ligação de recuperação a um administrador.", "Forgot your password? Ask an administrator for a reset link.", "¿Olvidaste la contraseña? Pide un enlace de recuperación a un administrador.")}</p>}
    </form></Page>;
}
export default function LoginPage() { return <Suspense><Login /></Suspense>; }
