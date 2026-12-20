import "server-only";

// Anbindung an OpenRouter (Responses-API). Im Machbarkeitstest erprobt.

export type AiResult = {
  text: string;
  citations: string[];
  costUsd: number;
  searches: number | null;
  model: string;
  error?: string;
};

export const DEFAULT_MODEL = process.env.OPENROUTER_MODEL || "openai/gpt-6.1-terra";

type CallOptions = {
  model?: string;
  webSearch?: boolean;
  maxToolCalls?: number;
  timeoutMs?: number;
};

// Kurze Verbindungsabbrüche (z. B. „terminated“) einmal wiederholen – aber nur bei Aufrufen ohne Websuche,
// damit eine teure Suche nicht doppelt bezahlt wird.
const TRANSIENT = /terminated|fetch failed|ECONNRESET|socket hang up|UND_ERR/i;

export async function callAi(prompt: string, opts: CallOptions = {}): Promise<AiResult> {
  const first = await callAiOnce(prompt, opts);
  if (first.error && !opts.webSearch && TRANSIENT.test(first.error)) return callAiOnce(prompt, opts);
  return first;
}

async function callAiOnce(prompt: string, opts: CallOptions): Promise<AiResult> {
  const model = opts.model || DEFAULT_MODEL;
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return { text: "", citations: [], costUsd: 0, searches: null, model, error: "OPENROUTER_API_KEY fehlt" };

  const body: Record<string, unknown> = { model, input: prompt };
  if (opts.webSearch) {
    body.tools = [{ type: "openrouter:web_search", parameters: { engine: "auto", max_results: 8 } }];
    body.max_tool_calls = opts.maxToolCalls ?? 6;
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 150_000);
  try {
    const res = await fetch("https://openrouter.ai/api/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "X-Title": "Final Touch",
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const raw = await res.text();
    if (!res.ok) return { text: "", citations: [], costUsd: 0, searches: null, model, error: `HTTP ${res.status}: ${raw.slice(0, 300)}` };
    return { ...extractFromResponse(JSON.parse(raw)), model };
  } catch (e) {
    const msg = e instanceof Error && e.name === "AbortError" ? "Zeitüberschreitung" : String(e);
    return { text: "", citations: [], costUsd: 0, searches: null, model, error: msg };
  } finally {
    clearTimeout(timer);
  }
}

// Antwort defensiv auslesen: Text, Quellen (url_citation bzw. web_search_call), Kosten.
function extractFromResponse(data: unknown) {
  const texts: string[] = [];
  const citations = new Set<string>();
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== "object") return;
    const n = node as Record<string, unknown>;
    if (n.type === "output_text" && typeof n.text === "string") texts.push(n.text);
    if (n.type === "url_citation") {
      const u = (n.url as string) || ((n.url_citation as Record<string, unknown>)?.url as string);
      if (u) citations.add(u);
    }
    if (n.type === "web_search_call") {
      const action = n.action as Record<string, unknown> | undefined;
      if (typeof action?.url === "string") citations.add(action.url);
    }
    Object.values(n).forEach(walk);
  };
  const d = data as Record<string, unknown>;
  walk(d.output ?? d);
  if (!texts.length && typeof d.output_text === "string") texts.push(d.output_text);
  const usage = (d.usage || {}) as Record<string, unknown>;
  const details = usage.server_tool_use_details as Record<string, unknown> | undefined;
  return {
    text: texts.join("\n"),
    citations: [...citations],
    costUsd: typeof usage.cost === "number" ? usage.cost : 0,
    searches: typeof details?.web_search_requests === "number" ? details.web_search_requests : null,
  };
}

// Ersten JSON-Block (Array oder Objekt) aus einer KI-Antwort lesen.
export function parseJson<T = unknown>(text: string): T | null {
  if (!text) return null;
  const fenced = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map((m) => m[1]).reverse();
  const candidates = [...fenced];
  for (const [open, close] of [["[", "]"], ["{", "}"]] as const) {
    const a = text.indexOf(open), b = text.lastIndexOf(close);
    if (a !== -1 && b > a) candidates.push(text.slice(a, b + 1));
  }
  for (const c of candidates) {
    try {
      return JSON.parse(c.trim()) as T;
    } catch {}
  }
  return null;
}
