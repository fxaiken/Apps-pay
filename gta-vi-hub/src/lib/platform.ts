/** Diferenças entre o servidor próprio e a versão alojada no Claude (hosted/platform.ts substitui este ficheiro). */
export const HOSTED: boolean = false;

let depth = 0;
export function openEntity(id: string) {
  const u = new URL(location.href);
  if (u.searchParams.get("e") === id) return;
  u.searchParams.set("e", id);
  depth++;
  window.history.pushState(null, "", u);
}
export function closeEntity() {
  if (depth > 0) { const n = depth; depth = 0; window.history.go(-n); return; }
  const u = new URL(location.href); u.searchParams.delete("e"); window.history.replaceState(null, "", u);
}
export const resetDepth = () => { depth = 0; };

export const replaceUrl = (path: string) => window.history.replaceState(null, "", path);
export async function saveFile(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
