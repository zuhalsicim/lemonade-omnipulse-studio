import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Box,
  Cpu,
  Download,
  Gauge,
  Image as ImageIcon,
  Layers,
  Play,
  RefreshCw,
  Send,
  Sliders,
  Sparkles,
  Terminal,
  Volume2,
  Wrench,
  Zap,
} from "lucide-react";
import {
  api,
  type BenchmarkSuiteResponse,
  type OmniChatResponse,
  type ParallelArenaResponse,
  type ReasoningSweepItem,
} from "./lib/api";
import { MeshViewer3D } from "./components/MeshViewer3D";
import { ScalingChart } from "./components/Charts";

type TabId = "omni" | "parallel" | "forge" | "bench" | "mcp";

interface ConversationEntry {
  role: "user" | "assistant";
  text: string;
  response?: OmniChatResponse;
}

const DEFAULT_ROUTER_CONFIG = JSON.stringify(
  {
    name: "amd-hybrid-router",
    routes: [
      { model: "LFM3-Omni-2B-Loom", keywords_any: ["quick", "summarize", "hello"] },
      { model: "LMX-Omni-5.5B-Lite", keywords_any: ["draw", "image", "speak", "voice", "omni"] },
      { model: "Qwen4-35B-A3B-Loom", min_chars: 250 },
    ],
  },
  null,
  2,
);

export default function App() {
  const [tab, setTab] = useState<TabId>("omni");
  const [lemonadeUrl, setLemonadeUrl] = useState("http://127.0.0.1:13305");
  const [status, setStatus] = useState<any>(null);
  const [models, setModels] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Omni Workbench state
  const [omniModel, setOmniModel] = useState("LMX-Omni-5.5B-Lite");
  const [effort, setEffort] = useState("default");
  const [enableClientTools, setEnableClientTools] = useState(true);
  const [promptInput, setPromptInput] = useState(
    "Inspect my local AMD hardware telemetry, compute an 8-slot Q8_0 KV-cache budget for 16K context, and generate a visual concept for a local Omni workstation.",
  );
  const [chatLog, setChatLog] = useState<ConversationEntry[]>([]);

  // 8-Slot Parallel Arena state
  const [parallelModel, setParallelModel] = useState("Qwen3-0.6B-GGUF");
  const [concurrency, setConcurrency] = useState(8);
  const [warmPrefix, setWarmPrefix] = useState(true);
  const [parallelRes, setParallelRes] = useState<ParallelArenaResponse | null>(null);

  // Multimodal Forge state
  const [imgPrompt, setImgPrompt] = useState("Futuristic AMD Ryzen AI Strix Halo glass cyber-workstation, volumetric crimson glow");
  const [imgResult, setImgResult] = useState<any>(null);
  const [speechText, setSpeechText] = useState("Welcome to Lemonade OmniPulse Studio running 100 percent locally on AMD hardware.");
  const [speechResult, setSpeechResult] = useState<any>(null);
  const [videoPrompt, setVideoPrompt] = useState("Slow orbit around an illuminated crimson silicon wafer with holographic telemetry");
  const [videoResult, setVideoResult] = useState<any>(null);
  const [meshResult, setMeshResult] = useState<any>(null);

  // Reasoning + Benchmark Lab state
  const [sweepModel, setSweepModel] = useState("Qwen3-0.6B-GGUF");
  const [sweepItems, setSweepItems] = useState<ReasoningSweepItem[]>([]);
  const [benchRes, setBenchRes] = useState<BenchmarkSuiteResponse | null>(null);

  // MCP + Router Lab state
  const [mcpTools, setMcpTools] = useState<any[]>([]);
  const [mcpOut, setMcpOut] = useState<string>("");
  const [routerJson, setRouterJson] = useState(DEFAULT_ROUTER_CONFIG);
  const [routerValidation, setRouterValidation] = useState<any>(null);

  const refreshTelemetry = async () => {
    try {
      const [st, md] = await Promise.all([api.getStatus(lemonadeUrl), api.getModels(lemonadeUrl)]);
      setStatus(st);
      setModels(md?.data || []);
      setBannerError(null);
    } catch (e: any) {
      setBannerError(e?.message || "Backend unreachable");
    }
  };

  useEffect(() => {
    refreshTelemetry();
    const id = setInterval(refreshTelemetry, 7000);
    return () => clearInterval(id);
  }, [lemonadeUrl]);

  const isLive = Boolean(status?.lemonade?.connected);
  const primaryGpu = useMemo(() => {
    const gpus = status?.system_stats?.gpus || [];
    return gpus[0] || { name: "AMD Radeon GPU", gpu_percent: 0, memory_used_gb: 0, memory_total_gb: 16 };
  }, [status]);

  const loadedModels: any[] = status?.lemonade?.health?.all_models_loaded || [];

  const handleOmniSend = async () => {
    if (!promptInput.trim() || busy) return;
    setBusy(true);
    setBannerError(null);
    const nextMessages = [
      ...chatLog.map((c) => ({ role: c.role, content: c.text })),
      { role: "user", content: promptInput.trim() },
    ];
    setChatLog((prev) => [...prev, { role: "user", text: promptInput.trim() }]);
    try {
      const res = await api.omniChat(
        {
          model: omniModel,
          messages: nextMessages,
          reasoning_effort: effort === "default" ? null : effort,
          enable_client_tools: enableClientTools,
          max_tokens: 768,
        },
        lemonadeUrl,
      );
      setChatLog((prev) => [...prev, { role: "assistant", text: res.clean_text, response: res }]);
      setPromptInput("");
    } catch (e: any) {
      setBannerError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRunParallel = async () => {
    setBusy(true);
    setBannerError(null);
    try {
      const res = await api.runParallel(
        {
          model: parallelModel,
          concurrency,
          warm_prefix_first: warmPrefix,
          max_tokens: 160,
        },
        lemonadeUrl,
      );
      setParallelRes(res);
    } catch (e: any) {
      setBannerError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRunSweep = async () => {
    setBusy(true);
    setBannerError(null);
    try {
      const res = await api.runReasoningSweep({ model: sweepModel, efforts: ["off", "low", "medium", "high"] }, lemonadeUrl);
      setSweepItems(res.items);
    } catch (e: any) {
      setBannerError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRunBenchmark = async () => {
    setBusy(true);
    setBannerError(null);
    try {
      const res = await api.runBenchmark({ model: sweepModel, concurrency_levels: [1, 2, 4, 8], max_tokens: 128 }, lemonadeUrl);
      setBenchRes(res);
    } catch (e: any) {
      setBannerError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const downloadMarkdown = () => {
    if (!benchRes) return;
    const blob = new Blob([benchRes.markdown_report], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lemonade-benchmark-${benchRes.model.replace(/[^a-zA-Z0-9_-]/g, "_")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleMcpList = async () => {
    setBusy(true);
    try {
      const r = await api.mcpRpc("tools/list", {}, lemonadeUrl);
      setMcpTools(r?.result?.tools || []);
      setMcpOut(JSON.stringify(r, null, 2));
    } catch (e: any) {
      setMcpOut(String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleMcpCall = async (toolName: string) => {
    setBusy(true);
    try {
      const r = await api.mcpRpc("tools/call", { name: toolName, arguments: {} }, lemonadeUrl);
      setMcpOut(JSON.stringify(r, null, 2));
    } catch (e: any) {
      setMcpOut(String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleValidateRouter = async () => {
    try {
      const parsed = JSON.parse(routerJson);
      const r = await api.validateRouter(parsed, lemonadeUrl);
      setRouterValidation(r);
    } catch (e: any) {
      setRouterValidation({ error: e.message });
    }
  };

  const handleModelAction = async (action: "load" | "unload" | "pull", modelName: string) => {
    setBusy(true);
    setBannerError(null);
    try {
      await api.modelAction(action, modelName, lemonadeUrl);
      await refreshTelemetry();
    } catch (e: any) {
      setBannerError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="shell">
      {/* Top Bar */}
      <header className="topbar">
        <div className="brand">
          <div className="brand-badge">⚡</div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h1 style={{ margin: 0, fontSize: 19, letterSpacing: "-0.02em" }}>Lemonade OmniPulse Studio</h1>
              <span className={`pill ${isLive ? "pill-live" : "pill-replay"}`}>
                {isLive ? `LIVE · Lemonade v${status?.lemonade?.health?.version || "2026.52.0"}` : "REPLAY SANDBOX · Start :13305 for Live"}
              </span>
              <span className="pill pill-crimson">AMD Lemonade Developer Challenge</span>
            </div>
            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 3 }}>
              Omni-Model Workbench · 8-Slot Parallel Arena · <span className="mono">x_lemonade_context</span> KV-Cache Lab · 3D / Video / MCP Gateway
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input
            className="input mono"
            style={{ width: 225 }}
            value={lemonadeUrl}
            onChange={(e) => setLemonadeUrl(e.target.value)}
            aria-label="Lemonade Server URL"
          />
          <button className="btn" onClick={refreshTelemetry} title="Refresh telemetry">
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </header>

      {bannerError && (
        <div
          style={{
            marginTop: 10,
            padding: "10px 14px",
            borderRadius: 10,
            background: "rgba(237, 28, 36, 0.14)",
            border: "1px solid rgba(237, 28, 36, 0.5)",
            fontSize: 13,
          }}
        >
          <strong>Notice:</strong> {bannerError}
        </div>
      )}

      {/* Hardware Telemetry HUD */}
      <section className="hud-strip">
        <div className="stat-card">
          <div className="stat-label"><Cpu size={13} /> Host Processor</div>
          <div className="stat-value" style={{ fontSize: 15 }}>
            {(status?.system_info?.Processor || "AMD Ryzen CPU").split("(")[0].trim()}
          </div>
          <div className="stat-sub">
            RAM: {status?.system_stats?.memory_gb ?? "--"} GB used / {status?.system_info?.["Physical Memory"] || "32 GB"}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label"><Zap size={13} /> Primary AMD GPU</div>
          <div className="stat-value" style={{ fontSize: 15 }}>{primaryGpu.name}</div>
          <div className="stat-sub">
            Util: {Number(primaryGpu.gpu_percent || 0).toFixed(1)}% · VRAM: {Number(primaryGpu.memory_used_gb || status?.system_stats?.vram_gb || 0).toFixed(2)} / {Number(primaryGpu.memory_total_gb || 16).toFixed(1)} GB
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label"><Activity size={13} /> Ryzen AI NPU</div>
          <div className="stat-value" style={{ fontSize: 15 }}>
            {status?.system_stats?.npu_percent != null ? `${status.system_stats.npu_percent}% Active` : "Ready for XDNA 2"}
          </div>
          <div className="stat-sub">
            {status?.system_info?.devices?.amd_npu?.available ? "NPU Accelerated" : "Auto-detects Strix Point / Strix Halo"}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label"><Layers size={13} /> Resident Models</div>
          <div className="stat-value">{loadedModels.length}</div>
          <div className="stat-sub mono" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {loadedModels.length > 0 ? loadedModels.map((m: any) => m.model_name || m).join(", ") : "Idle — load via Omni or CLI"}
          </div>
        </div>
      </section>

      {/* Navigation Tabs */}
      <nav className="tabs">
        <button className={`tab-btn ${tab === "omni" ? "active" : ""}`} onClick={() => setTab("omni")}>
          <Sparkles size={15} /> Omni-Model Workbench
        </button>
        <button className={`tab-btn ${tab === "parallel" ? "active" : ""}`} onClick={() => setTab("parallel")}>
          <Layers size={15} /> 8-Slot Parallel Arena
        </button>
        <button className={`tab-btn ${tab === "forge" ? "active" : ""}`} onClick={() => setTab("forge")}>
          <Box size={15} /> Multimodal Forge (Img / TTS / Video / 3D)
        </button>
        <button className={`tab-btn ${tab === "bench" ? "active" : ""}`} onClick={() => setTab("bench")}>
          <Gauge size={15} /> Reasoning &amp; Benchmark Lab
        </button>
        <button className={`tab-btn ${tab === "mcp" ? "active" : ""}`} onClick={() => setTab("mcp")}>
          <Terminal size={15} /> MCP Gateway &amp; Router
        </button>
      </nav>

      {/* TAB 1: OMNI-MODEL WORKBENCH */}
      {tab === "omni" && (
        <div className="grid-2">
          <div className="panel">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 16 }}>Lemonade Omni-Model Chat + Client Tool Merge</h2>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>
                  Parses server-side <span className="mono">collection.omni</span> inline PNG &amp; Kokoro audio while merging local client tools.
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <select className="select mono" style={{ width: 215 }} value={omniModel} onChange={(e) => setOmniModel(e.target.value)}>
                  <option value="LMX-Omni-5.5B-Lite">LMX-Omni-5.5B-Lite (9.3 GB)</option>
                  <option value="LMX-Omni-52B-Halo">LMX-Omni-52B-Halo (Strix Halo)</option>
                  <option value="LFM3-Omni-2B-Loom">LFM3-Omni-2B-Loom (Fast Omni)</option>
                  <option value="Qwen3-0.6B-GGUF">Qwen3-0.6B-GGUF (Ultra-fast)</option>
                  <option value="Qwen4-35B-A3B-Loom">Qwen4-35B-A3B-Loom (MoE)</option>
                  {models
                    .filter((m) => !["LMX-Omni-5.5B-Lite", "LMX-Omni-52B-Halo", "LFM3-Omni-2B-Loom", "Qwen3-0.6B-GGUF", "Qwen4-35B-A3B-Loom"].includes(m.id))
                    .slice(0, 12)
                    .map((m) => (
                      <option key={m.id} value={m.id}>{m.id}</option>
                    ))}
                </select>
                <select className="select" style={{ width: 125 }} value={effort} onChange={(e) => setEffort(e.target.value)}>
                  <option value="default">Effort: Auto</option>
                  <option value="off">Thinking Off</option>
                  <option value="low">Effort: Low</option>
                  <option value="medium">Effort: Med</option>
                  <option value="high">Effort: High</option>
                </select>
              </div>
            </div>

            <div style={{ minHeight: 330, maxHeight: 480, overflowY: "auto", paddingRight: 4 }}>
              {chatLog.length === 0 && (
                <div style={{ padding: 28, textAlign: "center", color: "var(--muted)", border: "1px dashed var(--border)", borderRadius: 12 }}>
                  <Sparkles size={26} style={{ marginBottom: 8, color: "var(--crimson)" }} />
                  <div style={{ fontWeight: 600, color: "var(--text)" }}>Ready for Multimodal Local Omni Inference</div>
                  <div style={{ fontSize: 13, marginTop: 4 }}>
                    Send a prompt below to inspect merged client tools, inline generated images/audio, and <span className="mono">x_lemonade_context</span> KV-cache telemetry.
                  </div>
                </div>
              )}

              {chatLog.map((entry, idx) => (
                <div key={idx} className={`msg-bubble ${entry.role === "user" ? "msg-user" : ""}`}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                    <span style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", color: entry.role === "user" ? "#ff8589" : "var(--cyan)" }}>
                      {entry.role === "user" ? "Developer Prompt" : `${entry.response?.model || omniModel} · ${entry.response?.mode.toUpperCase()}`}
                    </span>
                    {entry.response && (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <span className="pill pill-cyan mono">slot #{entry.response.x_lemonade_context?.slot_id ?? 0}</span>
                        <span className="pill pill-live mono">KV Hit {entry.response.kv_cache_hit_rate}%</span>
                        <span className="pill pill-crimson mono">{entry.response.latency_ms} ms</span>
                      </div>
                    )}
                  </div>

                  <div style={{ whiteSpace: "pre-wrap", fontSize: 13.5, lineHeight: 1.55 }}>{entry.text}</div>

                  {entry.response?.reasoning_content && (
                    <details style={{ marginTop: 10 }}>
                      <summary style={{ cursor: "pointer", fontSize: 12, color: "var(--violet)" }}>Inspect Chain-of-Thought Reasoning</summary>
                      <pre className="code-box mono" style={{ marginTop: 6 }}>{entry.response.reasoning_content}</pre>
                    </details>
                  )}

                  {entry.response?.media && entry.response.media.length > 0 && (
                    <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
                      {entry.response.media.map((m, mi) =>
                        m.kind === "image" ? (
                          <img key={mi} src={m.data_uri} alt={m.label} style={{ maxWidth: "100%", borderRadius: 10, border: "1px solid var(--border)" }} />
                        ) : (
                          <div key={mi} style={{ padding: 10, background: "#090c14", borderRadius: 10 }}>
                            <div style={{ fontSize: 12, marginBottom: 4 }}>{m.label}</div>
                            <audio controls src={m.data_uri} style={{ width: "100%" }} />
                          </div>
                        ),
                      )}
                    </div>
                  )}

                  {entry.response?.tool_executions && entry.response.tool_executions.length > 0 && (
                    <div style={{ marginTop: 10, display: "grid", gap: 6 }}>
                      {entry.response.tool_executions.map((t, ti) => (
                        <div key={ti} style={{ padding: "8px 10px", background: "#090c14", borderRadius: 8, border: "1px solid #1f2b42", fontSize: 12 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span className="mono" style={{ color: "var(--cyan)", fontWeight: 700 }}><Wrench size={12} /> {t.tool_name}()</span>
                            <span className="mono" style={{ color: "var(--muted)" }}>{t.origin} · {t.duration_ms} ms</span>
                          </div>
                          <pre className="mono" style={{ margin: "6px 0 0", fontSize: 11, color: "#94a3b8", overflowX: "auto" }}>
                            {JSON.stringify(t.result, null, 2)}
                          </pre>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
              <textarea
                className="textarea"
                rows={3}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="Ask Lemonade Omni to reason, execute local AMD telemetry tools, generate an image, or speak..."
              />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <label style={{ fontSize: 12.5, display: "flex", alignItems: "center", gap: 6, color: "var(--muted)" }}>
                  <input type="checkbox" checked={enableClientTools} onChange={(e) => setEnableClientTools(e.target.checked)} />
                  Enable Omni Client-Merged Tools (<span className="mono">inspect_local_amd_telemetry</span>, <span className="mono">estimate_kv_cache_budget</span>)
                </label>
                <button className="btn btn-primary" onClick={handleOmniSend} disabled={busy}>
                  <Send size={14} /> {busy ? "Running Local Inference..." : "Run Omni Request"}
                </button>
              </div>
            </div>
          </div>

          {/* Right column: x_lemonade_context + Model Lifecycle */}
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div className="panel">
              <h3 style={{ margin: "0 0 10px", fontSize: 15 }}>Live <span className="mono">x_lemonade_context</span> Inspector</h3>
              {(() => {
                const lastCtx = [...chatLog].reverse().find((c) => c.response?.x_lemonade_context)?.response;
                if (!lastCtx?.x_lemonade_context) {
                  return <div style={{ fontSize: 13, color: "var(--muted)" }}>Run an Omni request to inspect slot ID, cached vs uncached prompt tokens, and KV capacity gauge.</div>;
                }
                const c = lastCtx.x_lemonade_context;
                return (
                  <div style={{ display: "grid", gap: 10 }}>
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
                        <span>KV Prefix Cache Hit Rate</span>
                        <span className="mono" style={{ color: "var(--emerald)", fontWeight: 700 }}>{lastCtx.kv_cache_hit_rate}%</span>
                      </div>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${Math.min(100, lastCtx.kv_cache_hit_rate)}%`, background: "var(--emerald)" }} />
                      </div>
                    </div>
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
                        <span>Context Window Retained ({c.retained_context_tokens} / {c.capacity_tokens})</span>
                        <span className="mono" style={{ color: "var(--cyan)" }}>{lastCtx.context_utilization_pct}%</span>
                      </div>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${Math.min(100, Math.max(2, lastCtx.context_utilization_pct))}%`, background: "var(--cyan)" }} />
                      </div>
                    </div>
                    <pre className="code-box mono" style={{ margin: 0 }}>{JSON.stringify(c, null, 2)}</pre>
                  </div>
                );
              })()}
            </div>

            <div className="panel">
              <h3 style={{ margin: "0 0 8px", fontSize: 15 }}>One-Click Model Residency</h3>
              <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 10 }}>
                Pre-load or unload models directly on <span className="mono">/v1/load</span> &amp; <span className="mono">/v1/unload</span>.
              </div>
              <div style={{ display: "grid", gap: 8, maxHeight: 260, overflowY: "auto" }}>
                {["LMX-Omni-5.5B-Lite", "LFM3-Omni-2B-Loom", "Qwen3-0.6B-GGUF", "SDXL-Turbo", "kokoro-v1", "Hunyuan3D-2.1"].map((m) => (
                  <div key={m} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 10px", background: "var(--panel-2)", borderRadius: 9, border: "1px solid var(--border)" }}>
                    <span className="mono" style={{ fontSize: 12 }}>{m}</span>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button className="btn" style={{ padding: "4px 9px", fontSize: 11 }} disabled={busy || !isLive} onClick={() => handleModelAction("load", m)}>Load</button>
                      <button className="btn" style={{ padding: "4px 9px", fontSize: 11 }} disabled={busy || !isLive} onClick={() => handleModelAction("unload", m)}>Unload</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 8-SLOT PARALLEL ARENA */}
      {tab === "parallel" && (
        <div className="panel">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 17 }}>8-Slot Parallel Agent Arena (Lemonade v2026.52.0)</h2>
              <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>
                Fires up to 8 true concurrent inference calls against one resident model and tracks per-slot <span className="mono">slot_id</span> + shared KV prefix reuse.
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <input className="input mono" style={{ width: 190 }} value={parallelModel} onChange={(e) => setParallelModel(e.target.value)} />
              <select className="select" style={{ width: 120 }} value={concurrency} onChange={(e) => setConcurrency(Number(e.target.value))}>
                {[1, 2, 4, 6, 8].map((n) => (
                  <option key={n} value={n}>{n} Slots</option>
                ))}
              </select>
              <label style={{ fontSize: 12.5, display: "flex", alignItems: "center", gap: 5 }}>
                <input type="checkbox" checked={warmPrefix} onChange={(e) => setWarmPrefix(e.target.checked)} /> Warm KV Prefix
              </label>
              <button className="btn btn-primary" onClick={handleRunParallel} disabled={busy}>
                <Play size={14} /> {busy ? "Dispatching Slots..." : `Launch ${concurrency} Parallel Slots`}
              </button>
            </div>
          </div>

          {parallelRes && (
            <>
              <div className="hud-strip" style={{ marginTop: 14 }}>
                <div className="stat-card">
                  <div className="stat-label">Aggregate Throughput</div>
                  <div className="stat-value" style={{ color: "var(--crimson)" }}>{parallelRes.aggregate_tokens_per_second} tok/s</div>
                  <div className="stat-sub">Mode: {parallelRes.mode.toUpperCase()}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-label">Wall-Clock Latency</div>
                  <div className="stat-value">{parallelRes.wall_time_ms} ms</div>
                  <div className="stat-sub">{parallelRes.concurrency} concurrent requests</div>
                </div>
                <div className="stat-card">
                  <div className="stat-label">Mean KV Cache Hit Rate</div>
                  <div className="stat-value" style={{ color: "var(--emerald)" }}>{parallelRes.mean_kv_cache_hit_rate}%</div>
                  <div className="stat-sub">Warm prefix: {parallelRes.warm_prefix_first ? "Enabled" : "Cold"}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-label">Active Lemonade Slot IDs</div>
                  <div className="stat-value mono" style={{ fontSize: 16 }}>
                    [{parallelRes.distinct_slot_ids.join(", ")}]
                  </div>
                  <div className="stat-sub">{parallelRes.distinct_slot_ids.length} distinct hardware slots</div>
                </div>
              </div>

              <div className="slot-grid">
                {parallelRes.results.map((r) => (
                  <div key={r.index} className="slot-card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <strong style={{ fontSize: 13 }}>{r.label}</strong>
                      <span className="pill pill-cyan mono">slot #{r.slot_id ?? r.index}</span>
                    </div>
                    <div style={{ display: "flex", gap: 10, fontSize: 12, color: "var(--muted)" }} className="mono">
                      <span>{r.tokens_per_second} t/s</span>
                      <span>{r.latency_ms} ms</span>
                      <span style={{ color: "var(--emerald)" }}>KV {r.kv_cache_hit_rate}%</span>
                    </div>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${Math.min(100, r.kv_cache_hit_rate)}%`, background: "var(--emerald)" }} />
                    </div>
                    <div style={{ fontSize: 12.5, color: "#cbd5e1", lineHeight: 1.45, maxHeight: 115, overflowY: "auto" }}>
                      {r.status === "ok" ? r.content : `Error: ${r.error}`}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: MULTIMODAL FORGE */}
      {tab === "forge" && (
        <div className="grid-equal">
          <div className="panel">
            <h3 style={{ margin: "0 0 8px", display: "flex", alignItems: "center", gap: 7 }}><ImageIcon size={16} /> Image Forge (<span className="mono">/v1/images/generations</span>)</h3>
            <textarea className="textarea" rows={2} value={imgPrompt} onChange={(e) => setImgPrompt(e.target.value)} />
            <button
              className="btn btn-primary"
              style={{ marginTop: 10 }}
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  setImgResult(await api.forgeImage({ model: "SDXL-Turbo", prompt: imgPrompt }, lemonadeUrl));
                } finally {
                  setBusy(false);
                }
              }}
            >
              Generate Local Image
            </button>
            {imgResult?.data_uri && (
              <div style={{ marginTop: 12 }}>
                <img src={imgResult.data_uri} alt="Generated" style={{ width: "100%", borderRadius: 10, border: "1px solid var(--border)" }} />
                {imgResult.note && <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 6 }}>{imgResult.note}</div>}
              </div>
            )}
          </div>

          <div className="panel">
            <h3 style={{ margin: "0 0 8px", display: "flex", alignItems: "center", gap: 7 }}><Box size={16} /> 3D Mesh Forge (<span className="mono">/v1/3d/generations</span>)</h3>
            <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 10 }}>
              Hunyuan3D-2.1 Wavefront OBJ / STL mesh generation with live 60fps Canvas wireframe inspector.
            </div>
            <button
              className="btn btn-primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  setMeshResult(await api.forge3d({ model: "Hunyuan3D-2.1", prompt: "AMD Radeon heatsink prism" }, lemonadeUrl));
                } finally {
                  setBusy(false);
                }
              }}
            >
              Synthesize &amp; Inspect 3D OBJ Mesh
            </button>
            {meshResult?.obj_data && (
              <div style={{ marginTop: 12 }}>
                <MeshViewer3D objData={meshResult.obj_data} />
                <div className="mono" style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 6 }}>
                  Vertices: {meshResult.vertices} · Faces: {meshResult.faces} · Format: {meshResult.format.toUpperCase()}
                </div>
              </div>
            )}
          </div>

          <div className="panel">
            <h3 style={{ margin: "0 0 8px", display: "flex", alignItems: "center", gap: 7 }}><Volume2 size={16} /> Kokoro Speech &amp; Wan 2.2 Video</h3>
            <textarea className="textarea" rows={2} value={speechText} onChange={(e) => setSpeechText(e.target.value)} />
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
              <button
                className="btn"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    setSpeechResult(await api.forgeSpeech({ model: "kokoro-v1", input: speechText }, lemonadeUrl));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Synthesize Kokoro TTS
              </button>
              <button
                className="btn"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    setVideoResult(await api.forgeVideo({ model: "Wan2.2-TI2V-5B-GGUF", prompt: videoPrompt }, lemonadeUrl));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Queue Wan 2.2 Video Job
              </button>
            </div>
            {speechResult?.audio_data_uri && <audio controls src={speechResult.audio_data_uri} style={{ width: "100%", marginTop: 10 }} />}
            {speechResult?.note && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8 }}>{speechResult.note}</div>}
            {videoResult && <pre className="code-box mono" style={{ marginTop: 10 }}>{JSON.stringify(videoResult, null, 2)}</pre>}
          </div>
        </div>
      )}

      {/* TAB 4: REASONING & BENCHMARK LAB */}
      {tab === "bench" && (
        <div style={{ display: "grid", gap: 16 }}>
          <div className="panel">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 16 }}>Deep-Dive Benchmark Suite &amp; <span className="mono">reasoning_effort</span> Profiler</h2>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>
                  Measures 1 / 2 / 4 / 8 slot scaling, cold vs warm KV prefix reuse, and exports a publishable Markdown report.
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input className="input mono" style={{ width: 190 }} value={sweepModel} onChange={(e) => setSweepModel(e.target.value)} />
                <button className="btn" onClick={handleRunSweep} disabled={busy}>
                  <Sliders size={14} /> Run Reasoning Sweep
                </button>
                <button className="btn btn-primary" onClick={handleRunBenchmark} disabled={busy}>
                  <Gauge size={14} /> Run 1-to-8 Slot Benchmark
                </button>
                {benchRes && (
                  <button className="btn" onClick={downloadMarkdown}>
                    <Download size={14} /> Export .md Report
                  </button>
                )}
              </div>
            </div>

            {benchRes && (
              <div style={{ marginTop: 16, display: "grid", gap: 14 }}>
                <ScalingChart levels={benchRes.levels} />
                <pre className="code-box mono">{benchRes.markdown_report}</pre>
              </div>
            )}

            {sweepItems.length > 0 && (
              <div className="slot-grid" style={{ marginTop: 16 }}>
                {sweepItems.map((it) => (
                  <div key={it.effort} className="slot-card">
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <strong className="mono">effort = {it.effort}</strong>
                      <span className="pill pill-cyan mono">{it.latency_ms} ms</span>
                    </div>
                    <div className="mono" style={{ fontSize: 12, color: "var(--muted)" }}>
                      {it.tokens_generated} tok · {it.tokens_per_second} t/s · CoT {it.reasoning_chars} ch
                    </div>
                    <div style={{ fontSize: 12.5, color: "#cbd5e1" }}>{it.preview}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: MCP GATEWAY & ROUTER */}
      {tab === "mcp" && (
        <div className="grid-equal">
          <div className="panel">
            <h3 style={{ margin: "0 0 8px" }}>Lemonade Native MCP Gateway (<span className="mono">POST /mcp</span>)</h3>
            <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 10 }}>
              Speaks Streamable HTTP JSON-RPC 2.0 (spec <span className="mono">2025-06-18</span>) directly with Lemonade's built-in MCP server.
            </div>
            <button className="btn btn-primary" onClick={handleMcpList} disabled={busy}>Discover MCP Tools (tools/list)</button>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
              {mcpTools.map((t) => (
                <button key={t.name} className="btn mono" style={{ fontSize: 11.5 }} onClick={() => handleMcpCall(t.name)}>
                  {t.name}
                </button>
              ))}
            </div>
            {mcpOut && <pre className="code-box mono" style={{ marginTop: 12, maxHeight: 340 }}>{mcpOut}</pre>}
          </div>

          <div className="panel">
            <h3 style={{ margin: "0 0 8px" }}>Collection Router Validator (<span className="mono">POST /v1/routing/validate</span>)</h3>
            <textarea className="textarea mono" rows={11} value={routerJson} onChange={(e) => setRouterJson(e.target.value)} />
            <button className="btn btn-primary" style={{ marginTop: 10 }} onClick={handleValidateRouter}>Validate Router Policy</button>
            {routerValidation && <pre className="code-box mono" style={{ marginTop: 12 }}>{JSON.stringify(routerValidation, null, 2)}</pre>}
          </div>
        </div>
      )}
    </div>
  );
}
