# ⚡ Lemonade OmniPulse Studio

> **Built for the AMD Lemonade Developer Challenge** — The first local-first open-source **Omni-Model Workbench, 8-Slot Parallel Agent Arena, `x_lemonade_context` KV-Cache Telemetry Lab, Multimodal 3D/Video/Audio Forge & Native MCP Gateway Explorer** engineered specifically for **AMD Lemonade Server `v2026.52.0+`**.  
> **Live Interactive Web Preview**: https://lemonade-omnipulse.sicimzuhal.workers.dev *(connects live when running Lemonade locally on `:13305`)*  
> **Published DEV.to Technical Deep-Dive**: https://dev.to/zuhalsicim/unlocking-amd-lemonade-v2026520-427-toks-8-slot-parallel-arena-987-kv-cache-reuse-on-radeon-1b2f  
> **Live RX 6950 XT Demo Video (`v1.0.0` Release)**: https://github.com/zuhalsicim/lemonade-omnipulse-studio/releases/tag/v1.0.0

[![License: MIT](https://img.shields.io/badge/License-MIT-red.svg)](LICENSE)
[![Lemonade Server](https://img.shields.io/badge/AMD%20Lemonade-v2026.52.0-ED1C24.svg)](https://lemonade-server.ai)
[![Python 3.12+](https://img.shields.io/badge/Python-3.12+-3776AB.svg)](backend/)
[![React 19 + Vite](https://img.shields.io/badge/Frontend-React%2019%20%2B%20TypeScript-22d3ee.svg)](frontend/)

---

## Why We Built OmniPulse Studio

AMD's **Lemonade Server `v2026.52.0`** introduced a massive leap for local AI on PCs:
1. **`collection.omni` Models (`LMX-Omni-5.5B-Lite`, `LMX-Omni-52B-Halo`)** with server-side multimodal tool execution (inline base64 images + Kokoro speech) AND **client-side tool merge semantics**.
2. **8-Way Parallel Inference Slots** per loaded model across `llama.cpp`, `Gufo`, and `Loom`.
3. **`x_lemonade_context` Per-Request Token Accounting** (`slot_id`, `cached_prompt_tokens`, `uncached_prompt_tokens`, `capacity_tokens`, `retained_context_tokens`).
4. **Native `reasoning_effort` Control** across backends.
5. **Multimodal Native Endpoints**: `/v1/images/generations`, `/v1/audio/speech`, `/v1/audio/generations`, `/v1/videos` (Wan 2.2), `/v1/3d/generations` (Hunyuan3D-2.1 STL/OBJ), `/v1/routing/validate`, and the **Streamable HTTP MCP Gateway (`POST /mcp`)**.

Yet standard OpenAI chat UIs ignore `x_lemonade_context`, drop inline `<audio>` tags, cannot dispatch 8 parallel slots with prefix-cache telemetry, and have zero visibility into AMD GPU/VRAM/NPU utilization. **Lemonade OmniPulse Studio** unlocks **every single `v2026.52.0` capability** in one zero-cloud, MIT-licensed workbench + reproducible CLI benchmark harness.

---

## Architecture

```mermaid
flowchart LR
    UI["React 19 + TypeScript Studio UI<br/>(Omni Workbench · 8-Slot Arena · 3D Viewer · Charts)"] --> API["FastAPI Async Orchestrator<br/>(:8765)"]
    CLI["bench_cli.py<br/>(Reproducible CLI Benchmark)"] --> API
    API -->|POST /v1/chat/completions<br/>collection.omni + tools merge + reasoning_effort| LEM["AMD Lemonade Server v2026.52.0<br/>(:13305)"]
    API -->|8x asyncio.gather<br/>x_lemonade_context KV Telemetry| LEM
    API -->|GET /v1/system-info, /v1/system-stats, /v1/health| LEM
    API -->|POST /v1/images, /v1/audio, /v1/videos, /v1/3d| LEM
    API -->|POST /mcp JSON-RPC 2.0 & /v1/routing/validate| LEM
    LEM --> HW["AMD Ryzen CPU · Radeon GPU · Ryzen AI XDNA NPU"]
```

---

## Core Capabilities

| Module | What It Does | Lemonade `v2026.52.0` APIs Used |
|---|---|---|
| **Omni-Model Workbench** | Full multimodal chat for `LMX-Omni-5.5B-Lite` / `LMX-Omni-52B-Halo` / `LFM3-Omni-2B-Loom`. Automatically extracts inline `![generated image](data:image/...)` & `<audio>data:audio/...</audio>` media, merges 3 local client tools (`inspect_local_amd_telemetry`, `estimate_kv_cache_budget`, `recommend_lemonade_omni_stack`) with Lemonade's server-side Omni loop, and renders live `x_lemonade_context` KV-cache gauges. | `POST /v1/chat/completions`, `GET /v1/health`, `POST /v1/load`, `POST /v1/unload` |
| **8-Slot Parallel Agent Arena** | Dispatches 1–8 true concurrent `asyncio.gather` specialist prompts to a single resident model, comparing **Cold vs. Warm shared-prefix KV-cache hit rates**, distinct `slot_id` assignments, per-slot tok/s, and aggregate throughput scaling. | `POST /v1/chat/completions` (8 parallel slots), `x_lemonade_context` |
| **Multimodal Forge + 3D Viewer** | Generate local images (`SDXL-Turbo` / `Flux-2-Klein-4B`), speech (`kokoro-v1`), Wan 2.2 videos (`/v1/videos`), and Hunyuan3D-2.1 meshes (`/v1/3d/generations`) inspected live in a built-in 60fps HTML5 Canvas 3D wireframe OBJ viewer. | `/v1/images/generations`, `/v1/audio/speech`, `/v1/audio/generations`, `/v1/videos`, `/v1/3d/generations` |
| **Reasoning & Benchmark Lab** | Sweeps `enable_thinking: false` and `reasoning_effort` (`low`/`medium`/`high`) side-by-side AND runs a full 1→2→4→8 slot scaling benchmark exporting publishable Markdown + JSON reports. | `reasoning_effort`, `x_lemonade_context`, `GET /v1/system-info` |
| **Native MCP & Router Lab** | Speaks JSON-RPC 2.0 Streamable HTTP (`2025-06-18`) to Lemonade's built-in `POST /mcp` gateway (`tools/list`, `tools/call`) and validates `collection.router` JSON policies against `POST /v1/routing/validate`. | `POST /mcp`, `POST /v1/routing/validate` |
| **Live AMD Hardware HUD** | Continuously polls AMD CPU, Radeon discrete/integrated GPU utilization, dedicated VRAM usage, and Ryzen AI NPU (`amdxdna` / Windows DXCore PDH) counters. | `GET /v1/system-info`, `GET /v1/system-stats`, `GET /v1/stats` |

---

## Verified Live Hardware Benchmarks (Measured on Real AMD Hardware)

Executed live against **AMD Lemonade Server `v2026.52.0`** (`llamacpp` Vulkan backend, `Qwen3-0.6B-GGUF` Q4_0) on:
- **CPU**: AMD Ryzen 5 7600X (6 Cores / 12 Threads)
- **GPU**: AMD Radeon RX 6950 XT (16 GB GDDR6, `gfx103X`, HIP Index 0)
- **RAM**: 32 GB DDR5 | **OS**: Windows 11 x64 | **Measured**: `2026-12-26 11:17:58 UTC`

| Parallel Requests | Wall Time (ms) | Aggregate tok/s | Mean Slot tok/s | Scaling vs 1 | Cold KV Hit % | Warm KV Hit % (`x_lemonade_context`) |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 253.7 | **378.40** | 401.17 | 1.00x | 0.0% | **98.7%** |
| 2 | 449.0 | **427.64** | 445.06 | **1.13x** | 82.0% | **98.7%** |
| 4 | 904.4 | **424.58** | 442.34 | **1.12x** | 81.0% | **98.7%** |
| 8 | 2023.5 | **379.53** | 401.83 | 1.00x | 80.9% | **91.3%** |

**Live `reasoning_effort` Trade-Off Discovery (256-token budget on `Qwen3-0.6B-GGUF`):**
- `enable_thinking: false` (`off`): **432.19 tok/s**, 623.9 ms, **661 answer chars** (0 thinking overhead).
- `low / medium / high`: **370.9–432.1 tok/s**, 971–1,018 reasoning chars — proving why tight-budget local agents must either set `enable_thinking: false` or allocate `max_tokens >= 512` when enabling chain-of-thought.

![Lemonade OmniPulse Studio UI](docs/screenshot.png)

See [`benchmarks/latest_report.md`](benchmarks/latest_report.md) for raw measured output and [`ARTICLE_DEEPDIVE.md`](ARTICLE_DEEPDIVE.md) for the full technical write-up.

---

## Quickstart (2 Minutes)

### 1. Start AMD Lemonade Server (`v2026.52.0+`)
Install from [lemonade-server.ai](https://lemonade-server.ai) (Windows `.msi`, Ubuntu PPA, macOS `.pkg`, or Embeddable ZIP) so Lemonade runs on `http://127.0.0.1:13305`.
*(OmniPulse Studio also includes a clearly labeled Replay Sandbox if you launch the UI before starting Lemonade.)*

### 2. Install & Run Backend + Built UI
```bash
cd backend
pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8765
```
Open **`http://127.0.0.1:8765`**!

### 3. Run the Reproducible CLI Benchmark Suite
```bash
cd backend
python bench_cli.py --model Qwen3-0.6B-GGUF --slots 1,2,4,8 --reasoning-sweep
```

### 4. Run Automated Tests
```bash
cd backend
pytest -v
```

---

## License

Released under the [MIT License](LICENSE) — 100% open source for the AMD Lemonade local AI community.
