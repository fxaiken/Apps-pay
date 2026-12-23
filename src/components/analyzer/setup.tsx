"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "./ui";

interface Status {
  instagram: boolean;
  ai: boolean;
  password: boolean;
}

interface SetupResult {
  token: string;
  expiresInDays: number | null;
  pagesFound: number;
  accounts: { page: string; igUserId: string; username: string; followers: number | null }[];
}

const PERMISSIONS = ["instagram_basic", "instagram_manage_insights", "pages_show_list", "pages_read_engagement", "business_management"];

function Dot({ ok }: { ok: boolean }) {
  return ok ? (
    <span className="inline-flex size-5 items-center justify-center rounded-full bg-emerald-600 text-white"><Check className="size-3" /></span>
  ) : (
    <span className="inline-flex size-5 items-center justify-center rounded-full bg-muted text-muted-foreground"><X className="size-3" /></span>
  );
}

function CopyBox({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="flex gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg border bg-muted/50 px-3 py-2 font-mono text-xs">{value}</code>
        <Button
          variant="outline"
          size="lg"
          onClick={() => navigator.clipboard.writeText(value).then(() => setCopied(true), () => setCopied(false))}
        >
          <Copy /> {copied ? "Copiado" : "Copiar"}
        </Button>
      </div>
    </div>
  );
}

export function SetupWizard() {
  const [status, setStatus] = useState<Status | null>(null);
  const [appId, setAppId] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SetupResult | null>(null);

  useEffect(() => {
    fetch("/api/setup").then((r) => r.json() as Promise<Status>).then(setStatus, () => setStatus(null));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/setup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ appId, appSecret, token }),
      });
      const data = (await res.json()) as SetupResult & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Falhou.");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falhou.");
    } finally {
      setLoading(false);
    }
  }

  const input = "h-9 w-full rounded-lg border bg-background px-3 text-sm";

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-6 sm:px-6">
      <Link href="/analisador" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Voltar ao analisador
      </Link>
      <h1 className="text-2xl font-semibold">Ligar ao Instagram de verdade</h1>
      <p className="text-sm text-muted-foreground">
        O app usa a API oficial da Meta. Faça isto uma vez; depois é só colar o link de qualquer perfil Profissional.
      </p>

      <Card>
        <CardTitle>Situação deste site</CardTitle>
        {status ? (
          <ul className="space-y-2 text-sm">
            <li className="flex items-center gap-2"><Dot ok={status.instagram} /> Instagram conectado (IG_USER_ID e IG_ACCESS_TOKEN)</li>
            <li className="flex items-center gap-2"><Dot ok={status.ai} /> IA para ideias (ANTHROPIC_API_KEY)</li>
            <li className="flex items-center gap-2"><Dot ok={status.password} /> Site protegido por senha (APP_PASSWORD, recomendado)</li>
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Verificando…</p>
        )}
      </Card>

      <Card>
        <CardTitle hint="Uma vez só, uns 10 minutos">1. Prepare sua conta</CardTitle>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          <li>No app do Instagram: <b>Configurações → Tipo de conta → Mudar para conta profissional</b> (Criador de conteúdo ou Empresa).</li>
          <li>Ligue o Instagram a uma <b>Página do Facebook</b> (Central de Contas, ou Configurações da Página → Instagram).</li>
          <li>
            Entre em <a className="underline" href="https://developers.facebook.com/apps" target="_blank" rel="noreferrer">developers.facebook.com/apps</a>, clique em <b>Criar app</b>, escolha o tipo <b>Empresa</b> e, dentro do app, adicione o produto <b>Instagram</b> (API com login do Facebook).
          </li>
          <li>Em <b>Configurações do app → Básico</b>, copie o <b>ID do app</b> e a <b>Chave secreta do app</b>.</li>
          <li>
            Abra o <a className="underline" href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noreferrer">Graph API Explorer</a>, escolha seu app, clique em <b>Generate Access Token</b> e marque as permissões:{" "}
            <span className="my-1 flex flex-wrap gap-1">
              {PERMISSIONS.map((p) => <code key={p} className="rounded bg-muted px-1 font-mono text-xs break-all">{p}</code>)}
            </span>
            Copie o token gerado.
          </li>
        </ol>
      </Card>

      <Card>
        <CardTitle hint="O token curto vira um token de ~60 dias. Nada fica salvo neste servidor.">2. Gere as chaves</CardTitle>
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">ID do app</span>
            <input id="appId" className={input} value={appId} onChange={(e) => setAppId(e.target.value)} inputMode="numeric" required />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Chave secreta do app</span>
            <input id="appSecret" className={input} type="password" value={appSecret} onChange={(e) => setAppSecret(e.target.value)} required />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Token do Graph API Explorer</span>
            <input id="token" className={input} type="password" value={token} onChange={(e) => setToken(e.target.value)} required />
          </label>
          <Button type="submit" size="lg" disabled={loading}>{loading ? "Conectando ao Facebook…" : "Gerar chaves"}</Button>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </form>
      </Card>

      {result && (
        <Card>
          <CardTitle hint="Cole na Vercel: Settings → Environment Variables. Depois clique em Redeploy.">3. Copie para o servidor</CardTitle>
          {result.accounts.length === 0 ? (
            <p className="text-sm text-destructive">
              Encontrei {result.pagesFound} Página(s), mas nenhuma tem um Instagram Profissional ligado. Volte ao passo 1.2 e gere o token de novo marcando todas as permissões.
            </p>
          ) : (
            <div className="space-y-4">
              {result.accounts.map((a) => (
                <div key={a.igUserId} className="space-y-3 rounded-lg border p-3">
                  <p className="text-sm font-medium">@{a.username} <span className="font-normal text-muted-foreground">(Página: {a.page})</span></p>
                  <CopyBox label="IG_USER_ID" value={a.igUserId} />
                </div>
              ))}
              <CopyBox label="IG_ACCESS_TOKEN" value={result.token} />
              <p className="text-xs text-muted-foreground">
                {result.expiresInDays ? `Este token vale por cerca de ${result.expiresInDays} dias. ` : ""}
                Quando vencer, repita o passo 2 e atualize IG_ACCESS_TOKEN. Não compartilhe o token com ninguém.
              </p>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
