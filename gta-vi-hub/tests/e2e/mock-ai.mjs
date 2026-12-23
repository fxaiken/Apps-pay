/** Servidor local que imita a Messages API: 1.ª resposta pede uma ferramenta, 2.ª responde com citações. */
import http from "node:http";
export const seen = [];
export function mockAi(port) {
  const s = http.createServer((req, res) => {
    let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
      if (req.method === "GET") { res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ data: [{ type: "model", id: "claude-opus-test", display_name: "t", created_at: "2026-01-01T00:00:00Z" }], has_more: false, first_id: null, last_id: null })); return; }
      const q = JSON.parse(b); seen.push({ body: q, beta: req.headers["anthropic-beta"] });
      const last = JSON.stringify(q.messages.at(-1));
      if (last.includes("FALHA")) { res.writeHead(400, { "content-type": "application/json" }); res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "x" } })); return; }
      const refuse = last.includes("RECUSA"), second = last.includes("tool_result");
      res.writeHead(200, { "content-type": "text/event-stream" });
      const ev = (o) => res.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`);
      ev({ type: "message_start", message: { id: "msg_1", type: "message", role: "assistant", model: q.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } });
      if (!refuse && !second) {
        ev({ type: "content_block_start", index: 0, content_block: { type: "tool_use", id: "toolu_1", name: "search_database", input: {} } });
        ev({ type: "content_block_delta", index: 0, delta: { type: "input_json_delta", partial_json: '{"query":"urus"}' } });
        ev({ type: "content_block_stop", index: 0 });
      } else if (second) {
        ev({ type: "content_block_start", index: 0, content_block: { type: "text", text: "" } });
        for (const t of ["É o **Pegassi Toros** ", "[[car-pegassi-", "toros]] [[inventado]]."]) ev({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: t } });
        ev({ type: "content_block_stop", index: 0 });
      }
      ev({ type: "message_delta", delta: { stop_reason: refuse ? "refusal" : second ? "end_turn" : "tool_use", stop_sequence: null }, usage: { output_tokens: 5 } });
      ev({ type: "message_stop" }); res.end();
    });
  });
  return new Promise((r) => s.listen(port, () => r(s)));
}
