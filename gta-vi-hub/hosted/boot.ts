/** Se o navegador negar o armazenamento, usa memória para a app abrir na mesma. */
try { localStorage.setItem("hub.t", "1"); localStorage.removeItem("hub.t"); } catch {
  const m = new Map<string, string>();
  Object.defineProperty(window, "localStorage", { value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } });
}
export {};
