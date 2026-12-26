export interface LemonadeContext {
  slot_id: number | null;
  last_prompt_tokens: number;
  evaluated_prompt_tokens: number;
  cached_prompt_tokens: number;
  uncached_prompt_tokens: number;
  capacity_tokens: number;
  retained_context_tokens: number;
}

export interface ExtractedMedia {
  kind: "image" | "audio";
  mime_type: string;
  data_uri: string;
  label: string;
}

export interface ToolExecution {
  tool_name: string;
  arguments: Record<string, unknown>;
  result: Record<string, unknown>;
  origin: "client_merged" | "omni_server";
  duration_ms: number;
}

export interface OmniChatResponse {
  mode: "live" | "replay";
  model: string;
  content: string;
  clean_text: string;
  reasoning_content?: string | null;
  media: ExtractedMedia[];
  tool_executions: ToolExecution[];
  x_lemonade_context?: LemonadeContext | null;
  usage: Record<string, number>;
  timings: Record<string, number>;
  latency_ms: number;
  kv_cache_hit_rate: number;
  context_utilization_pct: number;
}

export interface ParallelSlotResult {
  index: number;
  label: string;
  slot_id: number | null;
  status: "ok" | "error";
  content: string;
  error?: string | null;
  latency_ms: number;
  tokens_generated: number;
  tokens_per_second: number;
  prompt_per_second: number;
  cached_prompt_tokens: number;
  uncached_prompt_tokens: number;
  kv_cache_hit_rate: number;
  capacity_tokens: number;
  retained_context_tokens: number;
}

export interface ParallelArenaResponse {
  mode: "live" | "replay";
  model: string;
  concurrency: number;
  warm_prefix_first: boolean;
  wall_time_ms: number;
  aggregate_tokens_per_second: number;
  mean_kv_cache_hit_rate: number;
  distinct_slot_ids: number[];
  results: ParallelSlotResult[];
}

export interface ReasoningSweepItem {
  effort: string;
  latency_ms: number;
  tokens_generated: number;
  tokens_per_second: number;
  reasoning_chars: number;
  answer_chars: number;
  preview: string;
  x_lemonade_context?: LemonadeContext | null;
  status: "ok" | "error";
  error?: string | null;
}

export interface BenchmarkLevel {
  concurrency: number;
  wall_time_ms: number;
  aggregate_tok_s: number;
  mean_slot_tok_s: number;
  speedup_vs_1: number;
  cold_kv_hit_pct: number;
  warm_kv_hit_pct: number;
  distinct_slots: number;
}

export interface BenchmarkSuiteResponse {
  mode: "live" | "replay";
  timestamp_utc: string;
  lemonade_version: string;
  model: string;
  hardware_summary: Record<string, unknown>;
  levels: BenchmarkLevel[];
  markdown_report: string;
}

async function reqJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`${res.status}: ${txt}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getStatus: (url?: string) => reqJson<any>(`/api/status${url ? `?lemonade_url=${encodeURIComponent(url)}` : ""}`),
  getModels: (url?: string) => reqJson<any>(`/api/models${url ? `?lemonade_url=${encodeURIComponent(url)}` : ""}`),
  modelAction: (action: "load" | "unload" | "pull", model_name: string, url?: string) =>
    reqJson<any>(`/api/models/${action}${url ? `?lemonade_url=${encodeURIComponent(url)}` : ""}`, {
      method: "POST",
      body: JSON.stringify({ model_name }),
    }),
  omniChat: (body: Record<string, unknown>, url?: string) =>
    reqJson<OmniChatResponse>(`/api/omni/chat${url ? `?lemonade_url=${encodeURIComponent(url)}` : ""}`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  runParallel: (body: Record<string, unknown>, url?: string) =>
    reqJson<ParallelArenaResponse>(`/api/parallel/run${url ? `?lemonade_url=${encodeURIComponent(url)}` : ""}`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  runReasoningSweep: (body: Record<string, unknown>, url?: string) =>
    reqJson<{ mode: string; model: string; prompt: string; items: ReasoningSweepItem[] }>(
      `/api/reasoning/sweep${url ? `?lemonade_url=${encodeURIComponent(url)}` : ""}`,
      { method: "POST", body: JSON.stringify(body) },
    ),
  runBenchmark: (body: Record<string, unknown>, url?: string) =>
    reqJson<BenchmarkSuiteResponse>(`/api/benchmark/run${url ? `?lemonade_url=${encodeURIComponent(url)}` : ""}`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  forgeImage: (body: Record<string, unknown>, url?: string) =>
    reqJson<any>(`/api/forge/image${url ? `?lemonade_url=${encodeURIComponent(url)}` : ""}`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  forgeSpeech: (body: Record<string, unknown>, url?: string) =>
    reqJson<any>(`/api/forge/speech${url ? `?lemonade_url=${encodeURIComponent(url)}` : ""}`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  forgeVideo: (body: Record<string, unknown>, url?: string) =>
    reqJson<any>(`/api/forge/video${url ? `?lemonade_url=${encodeURIComponent(url)}` : ""}`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  forge3d: (body: Record<string, unknown>, url?: string) =>
    reqJson<any>(`/api/forge/3d${url ? `?lemonade_url=${encodeURIComponent(url)}` : ""}`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  mcpRpc: (method: string, params: Record<string, unknown>, url?: string) =>
    reqJson<any>(`/api/mcp/rpc${url ? `?lemonade_url=${encodeURIComponent(url)}` : ""}`, {
      method: "POST",
      body: JSON.stringify({ method, params }),
    }),
  validateRouter: (config: Record<string, unknown>, url?: string) =>
    reqJson<any>(`/api/router/validate${url ? `?lemonade_url=${encodeURIComponent(url)}` : ""}`, {
      method: "POST",
      body: JSON.stringify({ config }),
    }),
};
