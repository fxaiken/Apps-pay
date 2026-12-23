interface HubSnap { exists: boolean; data(): Record<string, unknown> | undefined; metadata?: { fromCache?: boolean } }
interface HubDoc { get(): Promise<HubSnap>; set(v: Record<string, unknown>): Promise<unknown> }
interface HubTool { name: string; description: string; inputSchema: object; execute(i: Record<string, unknown>): unknown }
interface HubSample {
  (input: { role: "user" | "assistant"; content: string }[], opts: { onText?: (x: { text: string }) => void; signal?: AbortSignal; tools?: HubTool[]; images?: Blob[]; cache?: boolean }): Promise<{ text: string; truncated: boolean }>;
  limits(): Promise<{ images?: unknown }>;
}
interface HubCaps { db: { doc(path: string): HubDoc }; user: { id(): Promise<string> }; sample: HubSample; downloads: { save(x: { filename: string; data: string }): Promise<unknown> } }
interface Window { claude?: { use<K extends keyof HubCaps>(name: K): Promise<HubCaps[K] | null> } }
