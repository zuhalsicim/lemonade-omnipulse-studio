# 🏆 AMD Lemonade Developer Challenge — Ready-to-Submit Package

**Prize**: AMD HP Ryzen™ AI Max+ 395 (Strix Halo) Laptop (~$3,000+)  
**Official Page**: https://www.amd.com/en/developer/resources/technical-articles/2026/join-the-lemonade-developer-challenge.html  
**Status**: Rolling ("until supplies are exhausted") — **Submit IMMEDIATELY after joining AMD AI Developer Program & checking `#AMDDevChallenge` on Lemonade Discord!**

---

## Step-by-Step Submission Checklist (10 Minutes)

1. **Join AMD AI Developer Program (Free — ALSO enters you into monthly Radeon/Ryzen AI hardware sweepstakes + $100 cloud credits!)**:
   - Visit https://www.amd.com/en/developer/resources/ai-developer-program.html and register.
2. **Join the Lemonade Discord & check `#AMDDevChallenge`**:
   - Confirm submissions are still being accepted and post a short demo preview in `#AMDDevChallenge` so AMD's Victoria Godsoe & Jeremy Fowers see it immediately!
3. **Push This Repo Publicly to GitHub (MIT License already included!)**:
   ```powershell
   cd "c:\Users\7600X PC\Downloads\TheUltimateGamingSetup\01-amd-lemonade-omni-studio"
   git init
   git add .
   git commit -m "feat: Lemonade OmniPulse Studio for AMD Lemonade v2026.52.0"
   gh repo create lemonade-omnipulse-studio --public --source=. --push
   ```
4. **Record a Punchy 2-Minute Demo Video (YouTube Unlisted/Public)**:
   - Use OBS / Xbox Game Bar (`Win + G`) while running `.\start_studio.ps1` + opening `http://127.0.0.1:8765`.
   - Follow the exact script below!
5. **Cross-Post `ARTICLE_DEEPDIVE.md`** to Dev.to / Hashnode / Medium (adds "Blog + Deep-Dive Performance Eval" bonus points!).
6. **Submit the Official Form** inside the AMD AI Developer Program Member Portal!

---

## Copy-Paste Submission Form Answers

**Project Title:**  
`Lemonade OmniPulse Studio — Local Omni-Model Workbench, 8-Slot Parallel Arena & x_lemonade_context KV-Cache Profiler for Lemonade v2026.52.0`

**Short Summary (for Form & `#AMDDevChallenge` Discord):**  
> Built on an AMD Ryzen 5 7600X + Radeon RX 6950 XT (16 GB), **Lemonade OmniPulse Studio** is an MIT-licensed developer studio & reproducible benchmark harness showcasing every headline capability of **Lemonade v2026.52.0**:
> - **Omni-Model Workbench** (`LMX-Omni-5.5B-Lite` / `LMX-Omni-52B-Halo`) with inline base64 PNG & Kokoro `<audio>` rendering AND **client-side + server-side Omni tool merge** (`inspect_local_amd_telemetry`, `estimate_kv_cache_budget`, `recommend_lemonade_omni_stack`).
> - **8-Slot Parallel Agent Arena** firing 1–8 true concurrent requests with live `x_lemonade_context` KV-cache hit rate & distinct `slot_id` telemetry.
> - **Multimodal Forge** covering `/v1/images/generations`, `/v1/audio/speech`, `/v1/videos` (Wan 2.2), and `/v1/3d/generations` (Hunyuan3D-2.1) with an interactive 60fps Canvas 3D OBJ viewer.
> - **Reasoning Effort Sweeper & CLI Benchmark Suite** (`bench_cli.py`) exporting publishable Markdown throughput & KV-cache scaling reports.
> - **Native MCP Gateway Explorer (`POST /mcp`) & Router Policy Validator (`POST /v1/routing/validate`)**.

**Why a Ryzen AI Max+ 395 (Strix Halo) Laptop Unlocks Our Roadmap:**  
> On our current 16 GB Radeon RX 6950 XT we built and verified `LMX-Omni-5.5B-Lite` and 8-slot parallel scaling. A **Ryzen AI Max+ 395 (Strix Halo)** unlocks full unified-memory testing and open-source benchmarking of `LMX-Omni-52B-Halo` (44.77 GB), `Qwen4-35B-A3B-Loom`, simultaneous `Hunyuan3D-2.1` + `Wan 2.2` pipelines, and live XDNA 2 NPU hybrid telemetry (`npu_percent` + FLM v1.0.15) — which we will publish back to the Lemonade community as reproducible open-source benchmarks and PRs.

---

## Exact 2-Minute Demo Video Script

- **0:00–0:20 (Hook + Live AMD Hardware HUD)**: Open `http://127.0.0.1:8765`. Point to the green `LIVE · Lemonade v2026.52.0` badge and the live AMD Ryzen 5 7600X + Radeon RX 6950 XT 16 GB telemetry strip pulled straight from `/v1/system-info` & `/v1/system-stats`.
- **0:20–0:55 (Omni-Model Workbench + Tool Merge)**: Send an Omni prompt. Show the client-merged tools firing (`inspect_local_amd_telemetry` & `estimate_kv_cache_budget`), inline generated visual/audio card, and the right-hand `x_lemonade_context` KV-cache gauge.
- **0:55–1:25 (8-Slot Parallel Arena)**: Click Tab 2 → select `8 Slots` + `Warm KV Prefix` → click **Launch 8 Parallel Slots**. Highlight aggregate tok/s, distinct `slot_id`s `[0..7]`, and per-slot KV cache hit bars.
- **1:25–1:45 (Multimodal Forge 3D + MCP)**: Show the rotating interactive 3D OBJ mesh preview (`/v1/3d/generations`) and click **Discover MCP Tools** (`POST /mcp`) showing live Lemonade MCP tools.
- **1:45–2:00 (Benchmark Report & Open Source CTA)**: Click **Export .md Report** on Tab 4, flash the MIT GitHub repo + `ARTICLE_DEEPDIVE.md`, and close!
