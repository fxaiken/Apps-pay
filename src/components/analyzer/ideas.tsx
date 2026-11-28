"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { summarizeForAI } from "@/lib/insta/analyze";
import type { Analysis, Profile } from "@/lib/insta/types";
import { Card, CardTitle } from "./ui";

interface Result {
  text: string;
  sources: { url: string; title: string }[];
  truncated: boolean;
}

export function IdeasPanel({ main, others }: { main: { profile: Profile; a: Analysis }; others: { profile: Profile; a: Analysis }[] }) {
  const [goal, setGoal] = useState("Aumentar o alcance e ganhar seguidores qualificados");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ideas", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          goal,
          summary: summarizeForAI(main.profile, main.a),
          competitors: others.map((o) => summarizeForAI(o.profile, o.a)),
        }),
      });
      const data = (await res.json()) as Result & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Falha ao gerar ideias.");
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao gerar ideias.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardTitle hint="A IA pesquisa tendências atuais na internet e cruza com os números do perfil (e dos concorrentes, se houver)">
          Ideias de conteúdo com IA
        </CardTitle>
        <label className="text-sm font-medium" htmlFor="goal">Objetivo</label>
        <textarea
          id="goal"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          rows={2}
          className="mt-1 w-full rounded-lg border bg-background p-2 text-sm"
          placeholder="Ex.: vender mais meu curso de confeitaria, atrair clientes locais…"
        />
        <div className="mt-3 flex items-center gap-3">
          <Button onClick={generate} disabled={loading}>
            <Sparkles /> {loading ? "Pesquisando e pensando… (pode levar 1–2 min)" : "Gerar ideias e calendário"}
          </Button>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
      </Card>

      {result && (
        <Card>
          <article className="prose-ideas max-w-none text-sm leading-relaxed">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{result.text}</ReactMarkdown>
          </article>
          {result.truncated && <p className="mt-3 text-xs text-muted-foreground">A resposta foi cortada por tamanho.</p>}
          {result.sources.length > 0 && (
            <div className="mt-6 border-t pt-4">
              <h3 className="mb-2 text-sm font-semibold">Fontes pesquisadas</h3>
              <ul className="space-y-1 text-sm">
                {result.sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noreferrer" className="text-[var(--viz-series)] underline-offset-2 hover:underline">
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
