import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Lang } from "@/lib/types";
import { derive, type KV } from "@/lib/store";
import { assistantKit, systemPrompt, TOOL_TEXT } from "@/lib/assistant-kit";
import { dataset } from "./dataset";

/** A IA só liga com credencial explícita no servidor; sem ela a app usa o motor local. */
export const aiEnabled = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE);

const DOMAINS = ["rockstargames.com", "powerpyx.com", "game8.co", "gtabase.com", "gamesradar.com", "pushsquare.com", "pcgamer.com", "godisageek.com", "gta.fandom.com", "gtaforums.com"];
const client = () => new Anthropic({ timeout: 120_000, maxRetries: 2 });

let modelId: string | undefined;
/** ASSISTANT_MODEL tem prioridade; senão usa o Opus mais recente que a conta oferece. */
async function model(c: Anthropic): Promise<string> {
  if (process.env.ASSISTANT_MODEL) return process.env.ASSISTANT_MODEL;
  if (modelId) return modelId;
  for await (const m of c.models.list({ limit: 100 })) if (m.id.startsWith("claude-opus-")) return (modelId = m.id);
  throw new Error("Nenhum modelo Opus disponível; define ASSISTANT_MODEL.");
}


export interface AskInput { messages: { role: "user" | "assistant"; text: string }[]; kv: KV; lang: Lang; image?: { type: "image/png" | "image/jpeg" | "image/webp"; data: string } }
export type AskEvent = { t: "text"; v: string } | { t: "tool"; v: string } | { t: "done"; refs: string[] } | { t: "error"; v: "refusal" | "failed" | "incomplete" };

export async function* ask(input: AskInput, signal: AbortSignal): AsyncGenerator<AskEvent> {
  const { ix } = dataset();
  const p = derive(input.kv);
  const kit = assistantKit(p, ix, input.lang);
  const tools = [
    betaZodTool({
      name: "search_database", eager_input_streaming: true,
      description: TOOL_TEXT.search_database,
      inputSchema: z.object({ query: z.string().max(120), type: z.enum(["mission", "operation", "place", "vehicle", "item", "character", "secret", "trophy", "activity", "guide"]).optional() }),
      run: ({ query, type }) => JSON.stringify(kit.search(query, type)),
    }),
    betaZodTool({
      name: "get_entity", eager_input_streaming: true,
      description: TOOL_TEXT.get_entity,
      inputSchema: z.object({ id: z.string().max(80) }),
      run: ({ id }) => JSON.stringify(kit.entity(id)),
    }),
    betaZodTool({
      name: "plan_money", eager_input_streaming: true,
      description: TOOL_TEXT.plan_money,
      inputSchema: z.object({ target: z.number().positive(), without_story: z.boolean().optional() }),
      run: ({ target, without_story }) => JSON.stringify(kit.plan(target, without_story)),
    }),
    { type: "web_search_20260318" as const, name: "web_search" as const, max_uses: 3, allowed_domains: DOMAINS },
  ];
  const last = input.messages.at(-1)!;
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [
    ...input.messages.slice(0, -1).map((m) => ({ role: m.role, content: m.text })),
    { role: "user", content: [
      ...(input.image ? [{ type: "image" as const, source: { type: "base64" as const, media_type: input.image.type, data: input.image.data } }] : []),
      { type: "text", text: `<player_state>${JSON.stringify(kit.state)}</player_state>\n\n${last.text}` },
    ] },
  ];
  const c = client();
  const runner = c.beta.messages.toolRunner({
    model: await model(c), max_tokens: 16000, max_iterations: 8, stream: true,
    // Sem thread: é o que garante que o modelo alternativo é mesmo tentado após uma recusa.
    thread: false,
    thinking: { type: "adaptive" }, output_config: { effort: "medium" },
    betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
    system: [{ type: "text", text: systemPrompt(true), cache_control: { type: "ephemeral" } }], tools, messages,
  }, { signal });

  let text = "";
  let stop: string | null = null;
  for await (const stream of runner) {
    for await (const ev of stream) {
      if (ev.type === "content_block_start" && (ev.content_block.type === "tool_use" || ev.content_block.type === "server_tool_use")) yield { t: "tool", v: ev.content_block.name };
      if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") { text += ev.delta.text; yield { t: "text", v: ev.delta.text }; }
      if (ev.type === "message_delta") stop = ev.delta.stop_reason;
    }
  }
  if (stop === "refusal") { yield { t: "error", v: "refusal" }; return; }
  if (stop !== "end_turn" && stop !== "stop_sequence") { yield { t: "error", v: "incomplete" }; return; }
  const refs = [...new Set([...text.matchAll(/\[\[([a-z0-9-]+)\]\]/g)].map((m) => m[1]))].filter((id) => ix.byId.has(id));
  yield { t: "done", refs };
}
