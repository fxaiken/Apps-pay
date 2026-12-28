import { toast } from "./ui";
import { t } from "./i18n";

type Bridge = { begin(name: string, mime: string): string; chunk(id: string, b64: string): void; save(id: string): void; share(ids: string, text: string): void; shareText(text: string): void; open(url: string): void; takeShared(): string };
declare global { interface Window { AlinhavoNative?: Bridge; alinhavoBack?: () => boolean; alinhavoShared?: () => void; alinhavoSaved?: (ok: boolean) => void } }
export type OutFile = { name: string; blob: Blob };
const N = () => window.AlinhavoNative;

const b64 = (b: Blob) => new Promise<string>((r) => { const f = new FileReader(); f.onload = () => r((f.result as string).split(",")[1] ?? ""); f.readAsDataURL(b); });
async function send(f: OutFile): Promise<string> {
  const n = N()!, id = n.begin(f.name, f.blob.type || "application/octet-stream"), step = 3 * 256 * 1024;
  for (let i = 0; i < f.blob.size; i += step) n.chunk(id, await b64(f.blob.slice(i, i + step)));
  return id;
}
export async function saveFile(f: OutFile) {
  if (N()) return N()!.save(await send(f)); // a confirmação vem do lado Android
  const a = document.createElement("a"); a.href = URL.createObjectURL(f.blob); a.download = f.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  toast(t("Ficheiro guardado", "File saved"));
}
window.alinhavoSaved = (ok) => toast(ok ? t("Guardado no telemóvel", "Saved to your phone") : t("Não foi possível guardar o ficheiro", "Could not save the file"));
export async function shareFiles(files: OutFile[], text = "") {
  if (N()) { const ids: string[] = []; for (const f of files) ids.push(await send(f)); return N()!.share(ids.join(","), text); }
  const list = files.map((f) => new File([f.blob], f.name, { type: f.blob.type }));
  if (navigator.canShare?.({ files: list })) { try { await navigator.share({ files: list, text }); } catch { /* cancelado */ } return; }
  for (const f of files) await saveFile(f);
}
export function shareText(text: string) {
  if (N()) return N()!.shareText(text);
  void navigator.clipboard?.writeText(text); toast(t("Texto copiado", "Text copied"));
}
export const openUrl = (u: string) => { if (N()) N()!.open(u); else window.open(u, "_blank", "noopener"); };
export const whatsapp = (phone: string, text: string) => openUrl(`https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`);
/** Imagem recebida pelo menu "Partilhar" de outra app. */
export function takeShared(): Blob | null {
  const s = N()?.takeShared(); if (!s) return null;
  const [mime, data] = s.split(";", 2), bin = atob(data), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Blob([u], { type: mime });
}

// ---- botão "voltar" ----
const stack: (() => void)[] = [];
export function pushBack(fn: () => void) { stack.push(fn); return () => { const i = stack.lastIndexOf(fn); if (i >= 0) stack.splice(i, 1); }; }
window.alinhavoBack = () => { const f = stack[stack.length - 1]; if (!f) return false; f(); return true; };
