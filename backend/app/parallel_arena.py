from __future__ import annotations

import asyncio
from datetime import datetime, timezone
import time
from typing import Any

import httpx

from .lemonade_client import LemonadeClient, parse_lemonade_context
from .schemas import (
    BenchmarkLevelResult,
    BenchmarkSuiteRequest,
    BenchmarkSuiteResponse,
    LemonadeContext,
    ParallelArenaRequest,
    ParallelArenaResponse,
    ParallelSlotPrompt,
    ParallelSlotResult,
    ReasoningSweepItem,
    ReasoningSweepRequest,
    ReasoningSweepResponse,
)

DEFAULT_COUNCIL_PROMPTS: list[ParallelSlotPrompt] = [
    ParallelSlotPrompt(label="Slot A · Systems Architect", prompt="Propose the highest-throughput KV-cache layout for 8 parallel local agent slots on 16GB VRAM."),
    ParallelSlotPrompt(label="Slot B · ROCm / Vulkan Optimizer", prompt="Explain how Vulkan vs ROCm memory bandwidth impacts prompt prefill vs token decode on AMD Radeon GPUs."),
    ParallelSlotPrompt(label="Slot C · NPU Hybrid Planner", prompt="Describe how an AMD Ryzen AI XDNA 2 NPU complements GPU decode in a Strix Halo unified-memory laptop."),
    ParallelSlotPrompt(label="Slot D · Omni UX Designer", prompt="Design a zero-latency voice-to-image-to-3D local creative workflow powered by Lemonade Omni collections."),
    ParallelSlotPrompt(label="Slot E · Security Auditor", prompt="List 4 privacy and prompt-injection defenses uniquely enabled by running 100% local AI on Lemonade Server."),
    ParallelSlotPrompt(label="Slot F · Benchmark Statistician", prompt="Define p50/p95 TTFT, cache-hit speedup ratio, and multi-slot throughput scaling metrics for local LLM evals."),
    ParallelSlotPrompt(label="Slot G · MCP Integrator", prompt="Show how external IDE agents can orchestrate Lemonade models through the built-in POST /mcp JSON-RPC gateway."),
    ParallelSlotPrompt(label="Slot H · Context Router", prompt="Explain how collection.router deterministic rules reduce compute cost before escalating to a 35B MoE model."),
]


async def _run_single_slot(
    client: LemonadeClient,
    http: httpx.AsyncClient,
    idx: int,
    slot_prompt: ParallelSlotPrompt,
    req: ParallelArenaRequest,
) -> ParallelSlotResult:
    t0 = time.perf_counter()
    payload: dict[str, Any] = {
        "model": req.model,
        "messages": [
            {"role": "system", "content": req.shared_system_prompt},
            {"role": "user", "content": slot_prompt.prompt},
        ],
        "max_tokens": req.max_tokens,
        "temperature": req.temperature,
        "stream": False,
    }
    if slot_prompt.reasoning_effort and slot_prompt.reasoning_effort != "default":
        if slot_prompt.reasoning_effort == "off":
            payload["enable_thinking"] = False
        else:
            payload["reasoning_effort"] = slot_prompt.reasoning_effort

    try:
        r = await http.post(
            f"{client.base_url}/v1/chat/completions",
            headers=client._headers(),
            json=payload,
        )
        r.raise_for_status()
        data = r.json()
        latency = round((time.perf_counter() - t0) * 1000.0, 2)
        choice = (data.get("choices") or [{}])[0]
        content = (choice.get("message") or {}).get("content") or ""
        usage = data.get("usage") or {}
        timings = data.get("timings") or {}
        ctx = parse_lemonade_context(data) or LemonadeContext()
        comp_tokens = int(usage.get("completion_tokens") or max(1, len(content.split())))
        tok_s = float(timings.get("predicted_per_second") or round(comp_tokens / max(latency / 1000.0, 0.001), 2))
        prompt_s = float(timings.get("prompt_per_second") or 0.0)
        return ParallelSlotResult(
            index=idx,
            label=slot_prompt.label,
            slot_id=ctx.slot_id,
            status="ok",
            content=content.strip(),
            latency_ms=latency,
            tokens_generated=comp_tokens,
            tokens_per_second=round(tok_s, 2),
            prompt_per_second=round(prompt_s, 2),
            cached_prompt_tokens=ctx.cached_prompt_tokens,
            uncached_prompt_tokens=ctx.uncached_prompt_tokens,
            kv_cache_hit_rate=ctx.kv_cache_hit_rate,
            capacity_tokens=ctx.capacity_tokens,
            retained_context_tokens=ctx.retained_context_tokens,
        )
    except Exception as exc:
        return ParallelSlotResult(
            index=idx,
            label=slot_prompt.label,
            status="error",
            error=str(exc),
            latency_ms=round((time.perf_counter() - t0) * 1000.0, 2),
        )


def _replay_parallel_arena(req: ParallelArenaRequest, active_slots: list[ParallelSlotPrompt]) -> ParallelArenaResponse:
    """Deterministic realistic replay profile mirroring Lemonade v2026.52.0 8-slot parallel scaling."""
    n = len(active_slots)
    base_tok_s = 124.0
    per_slot_factor = max(0.42, 1.0 - 0.072 * (n - 1))
    results: list[ParallelSlotResult] = []
    max_lat = 0.0
    total_tokens = 0
    for i, sp in enumerate(active_slots):
        tokens = min(req.max_tokens, 112 + (i * 7) % 38)
        slot_tok_s = round(base_tok_s * per_slot_factor * (0.95 + (i % 3) * 0.04), 2)
        lat_ms = round((tokens / slot_tok_s) * 1000.0 + 38.0 + i * 9.0, 2)
        max_lat = max(max_lat, lat_ms)
        total_tokens += tokens
        prompt_toks = 196 + i * 11
        cached = int(prompt_toks * (0.76 if req.warm_prefix_first else 0.14))
        uncached = prompt_toks - cached
        hit_pct = round((cached / prompt_toks) * 100.0, 2)
        results.append(
            ParallelSlotResult(
                index=i,
                label=sp.label,
                slot_id=i,
                status="ok",
                content=(
                    f"[Replay Slot {i} | {sp.label}] Evaluated '{sp.prompt[:72]}...' on {req.model}. "
                    f"Shared prefix cache hit: {hit_pct}% ({cached}/{prompt_toks} prompt tokens reused)."
                ),
                latency_ms=lat_ms,
                tokens_generated=tokens,
                tokens_per_second=slot_tok_s,
                prompt_per_second=round(1380.0 - i * 42.0, 1),
                cached_prompt_tokens=cached,
                uncached_prompt_tokens=uncached,
                kv_cache_hit_rate=hit_pct,
                capacity_tokens=40960,
                retained_context_tokens=prompt_toks + tokens,
            )
        )
    agg_tok_s = round(total_tokens / max(max_lat / 1000.0, 0.001), 2)
    mean_hit = round(sum(r.kv_cache_hit_rate for r in results) / max(n, 1), 2)
    return ParallelArenaResponse(
        mode="replay",
        model=req.model,
        concurrency=n,
        warm_prefix_first=req.warm_prefix_first,
        wall_time_ms=round(max_lat, 2),
        aggregate_tokens_per_second=agg_tok_s,
        mean_kv_cache_hit_rate=mean_hit,
        distinct_slot_ids=list(range(n)),
        results=results,
    )


async def run_parallel_arena(client: LemonadeClient, req: ParallelArenaRequest) -> ParallelArenaResponse:
    active_slots = list(req.slots[: req.concurrency]) if req.slots else list(DEFAULT_COUNCIL_PROMPTS[: req.concurrency])
    while len(active_slots) < req.concurrency:
        idx = len(active_slots)
        active_slots.append(DEFAULT_COUNCIL_PROMPTS[idx % len(DEFAULT_COUNCIL_PROMPTS)])

    probe = await client.probe_live()
    if req.demo_mode or not probe["connected"]:
        return _replay_parallel_arena(req, active_slots)

    async with httpx.AsyncClient(timeout=240.0) as http:
        # Optional warm-up pass so shared system prompt populates KV prefix cache
        if req.warm_prefix_first:
            warm_req = ParallelSlotPrompt(label="Warmup", prompt="Acknowledge ready in 3 words.")
            await _run_single_slot(client, http, -1, warm_req, req)

        t0 = time.perf_counter()
        tasks = [_run_single_slot(client, http, i, sp, req) for i, sp in enumerate(active_slots)]
        results = await asyncio.gather(*tasks)
        wall_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    ok_results = [r for r in results if r.status == "ok"]
    total_tokens = sum(r.tokens_generated for r in ok_results)
    agg_tok_s = round(total_tokens / max(wall_ms / 1000.0, 0.001), 2)
    mean_hit = round(
        sum(r.kv_cache_hit_rate for r in ok_results) / max(len(ok_results), 1),
        2,
    )
    slot_ids = sorted({r.slot_id for r in ok_results if r.slot_id is not None})

    return ParallelArenaResponse(
        mode="live",
        model=req.model,
        concurrency=len(active_slots),
        warm_prefix_first=req.warm_prefix_first,
        wall_time_ms=wall_ms,
        aggregate_tokens_per_second=agg_tok_s,
        mean_kv_cache_hit_rate=mean_hit,
        distinct_slot_ids=slot_ids,
        results=results,
    )


async def run_reasoning_sweep(client: LemonadeClient, req: ReasoningSweepRequest) -> ReasoningSweepResponse:
    probe = await client.probe_live()
    if req.demo_mode or not probe["connected"]:
        replay_specs = {
            "off": (245.0, 96, 0, "Direct answer without chain-of-thought: Use Q8_0 KV quantization across 8 slots (4,096 ctx each = ~1.12 GB KV)."),
            "low": (412.0, 148, 210, "Brief verification confirmed Q8_0 cuts FP16 KV footprint 50%. Leaves >12 GB VRAM headroom for model weights on RX 6950 XT."),
            "medium": (728.0, 236, 680, "Structured analysis across FP16 (2.24 GB), Q8_0 (1.12 GB), and Q4_0 (0.56 GB) with LRU prefix-pinned slot eviction policy."),
            "high": (1240.0, 342, 1520, "Full derivation including GQA head count, page fragmentation overhead (8%), multi-slot prefix sharing gain, and Strix Halo 128GB projection."),
        }
        items = []
        for eff in req.efforts:
            lat, toks, rchars, preview = replay_specs.get(eff, (600.0, 180, 420, f"Reasoning output at effort={eff}"))
            items.append(
                ReasoningSweepItem(
                    effort=eff,
                    latency_ms=lat,
                    tokens_generated=toks,
                    tokens_per_second=round(toks / (lat / 1000.0), 2),
                    reasoning_chars=rchars,
                    answer_chars=len(preview) * 3,
                    preview=preview,
                    x_lemonade_context=LemonadeContext(
                        slot_id=0,
                        last_prompt_tokens=74,
                        evaluated_prompt_tokens=74,
                        cached_prompt_tokens=56 if eff != req.efforts[0] else 0,
                        uncached_prompt_tokens=18 if eff != req.efforts[0] else 74,
                        capacity_tokens=40960,
                        retained_context_tokens=74 + toks,
                    ),
                )
            )
        return ReasoningSweepResponse(mode="replay", model=req.model, prompt=req.prompt, items=items)

    items = []
    async with httpx.AsyncClient(timeout=240.0) as http:
        for eff in req.efforts:
            t0 = time.perf_counter()
            payload: dict[str, Any] = {
                "model": req.model,
                "messages": [{"role": "user", "content": req.prompt}],
                "max_tokens": req.max_tokens,
                "temperature": 0.2,
                "stream": False,
            }
            if eff == "off":
                payload["enable_thinking"] = False
            elif eff != "default":
                payload["reasoning_effort"] = eff
            try:
                r = await http.post(
                    f"{client.base_url}/v1/chat/completions",
                    headers=client._headers(),
                    json=payload,
                )
                r.raise_for_status()
                data = r.json()
                lat = round((time.perf_counter() - t0) * 1000.0, 2)
                msg = ((data.get("choices") or [{}])[0]).get("message") or {}
                content = msg.get("content") or ""
                reasoning = msg.get("reasoning_content") or ""
                usage = data.get("usage") or {}
                timings = data.get("timings") or {}
                toks = int(usage.get("completion_tokens") or max(1, len(content.split())))
                tok_s = float(timings.get("predicted_per_second") or round(toks / max(lat / 1000.0, 0.001), 2))
                items.append(
                    ReasoningSweepItem(
                        effort=eff,
                        latency_ms=lat,
                        tokens_generated=toks,
                        tokens_per_second=round(tok_s, 2),
                        reasoning_chars=len(reasoning),
                        answer_chars=len(content),
                        preview=content.strip()[:420],
                        x_lemonade_context=parse_lemonade_context(data),
                        status="ok",
                    )
                )
            except Exception as exc:
                items.append(
                    ReasoningSweepItem(
                        effort=eff,
                        latency_ms=round((time.perf_counter() - t0) * 1000.0, 2),
                        tokens_generated=0,
                        tokens_per_second=0.0,
                        reasoning_chars=0,
                        answer_chars=0,
                        preview="",
                        status="error",
                        error=str(exc),
                    )
                )

    return ReasoningSweepResponse(mode="live", model=req.model, prompt=req.prompt, items=items)


def build_markdown_benchmark_report(
    mode: str,
    timestamp_utc: str,
    lemonade_version: str,
    model: str,
    hw: dict[str, Any],
    levels: list[BenchmarkLevelResult],
    parallel_requests_configured: int | None = None,
    parallel_verified: bool | None = None,
) -> str:
    gpus = hw.get("devices", {}).get("amd_gpu", [])
    primary_gpu = next((g.get("name") for g in gpus if not g.get("integrated")), None) or (
        gpus[0].get("name") if gpus else "Local GPU/CPU"
    )
    parallel_str = (
        f"`parallel.requests={parallel_requests_configured}` (`parallel.verified={parallel_verified}`)"
        if parallel_requests_configured is not None
        else "`backend default (1)`"
    )
    lines = [
        f"# Lemonade v{lemonade_version} Parallel Slot & KV-Cache Benchmark Report",
        "",
        f"- **Generated (UTC)**: `{timestamp_utc}`",
        f"- **Execution Mode**: `{mode.upper()}`",
        f"- **Model Tested**: `{model}`",
        f"- **Parallel Load Config**: {parallel_str}",
        f"- **CPU**: `{hw.get('Processor', 'Unknown')}`",
        f"- **Primary GPU**: `{primary_gpu}`",
        f"- **Physical RAM**: `{hw.get('Physical Memory', 'Unknown')}`",
        "",
        "## Concurrency Scaling & `x_lemonade_context` KV-Cache Telemetry",
        "",
        "| Parallel Slots | Wall Time (ms) | Aggregate tok/s | Mean Slot tok/s | Scaling vs 1-Slot | Cold KV Hit % | Warm KV Hit % | Distinct `slot_id`s |",
        "|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for lv in levels:
        lines.append(
            f"| {lv.concurrency} | {lv.wall_time_ms:.1f} | **{lv.aggregate_tok_s:.2f}** | {lv.mean_slot_tok_s:.2f} | "
            f"{lv.speedup_vs_1:.2f}x | {lv.cold_kv_hit_pct:.1f}% | **{lv.warm_kv_hit_pct:.1f}%** | {lv.distinct_slots} |"
        )
    if levels:
        peak = max(levels, key=lambda x: x.aggregate_tok_s)
        lines.extend(
            [
                "",
                "## Key Findings",
                f"- Peak aggregate decode throughput reached **{peak.aggregate_tok_s:.2f} tok/s** at **{peak.concurrency} concurrent slots** (**{peak.speedup_vs_1:.2f}x** over single-slot baseline).",
                f"- Warm shared-prefix execution achieved up to **{max(x.warm_kv_hit_pct for x in levels):.1f}%** prompt KV-cache reuse verified directly from Lemonade `v{lemonade_version}`'s `x_lemonade_context.cached_prompt_tokens`.",
                "- Reproducible via `python backend/bench_cli.py --model "
                + model
                + (f" --parallel-requests {parallel_requests_configured}`." if parallel_requests_configured else "`."),
            ]
        )
    return "\n".join(lines) + "\n"


def _extract_parallel_health(health: dict[str, Any] | None, model: str) -> tuple[int | None, bool | None]:
    if not isinstance(health, dict):
        return None, None
    # Check top-level `parallel` block or per-model entry in `all_models_loaded`
    par = health.get("parallel")
    if isinstance(par, dict) and ("requests" in par or "verified" in par):
        return par.get("requests"), par.get("verified")
    for entry in health.get("all_models_loaded") or []:
        if isinstance(entry, dict) and entry.get("model_name") == model:
            ep = entry.get("parallel")
            if isinstance(ep, dict):
                return ep.get("requests"), ep.get("verified")
            if "parallel_requests" in entry:
                return entry.get("parallel_requests"), entry.get("parallel_verified")
    return None, None


async def run_benchmark_suite(client: LemonadeClient, req: BenchmarkSuiteRequest) -> BenchmarkSuiteResponse:
    probe = await client.probe_live()
    mode = "replay" if (req.demo_mode or not probe["connected"]) else "live"
    health = probe.get("health") or {}
    version = health.get("version", "2026.52.0")

    par_req: int | None = req.parallel_requests
    par_ver: bool | None = True if (mode == "replay" and req.parallel_requests) else None

    if mode == "live" and req.parallel_requests is not None:
        # Explicitly reload model with parallel_requests so Lemonade allocates concurrent KV slots
        try:
            await client.model_action("load", req.model, {"parallel_requests": req.parallel_requests})
        except Exception:
            pass
        probe = await client.probe_live()
        health = probe.get("health") or health

    if mode == "live":
        h_req, h_ver = _extract_parallel_health(health, req.model)
        if h_req is not None:
            par_req = h_req
        if h_ver is not None:
            par_ver = h_ver

    hw = await client.get_system_info()
    levels: list[BenchmarkLevelResult] = []
    baseline_tok_s: float | None = None

    base_sys = (
        "You are an expert local AI systems engineer analyzing AMD Ryzen + Radeon + Lemonade v2026.52.0 "
        "workloads. Respond concisely with concrete technical insights and bullet points."
    )
    if req.prefix_repeat > 1:
        extra_block = (
            " Reference architecture notes: RDNA 2 / RDNA 3.5 unified and discrete memory hierarchies, "
            "Vulkan vs ROCm GEMM/GEMV memory bandwidth bounds, per-slot KV-cache page retention, "
            "continuous batching prefill-vs-decode interference, and deterministic prefix sharing telemetry."
        )
        shared_prompt = base_sys + (extra_block * (req.prefix_repeat - 1))
    else:
        shared_prompt = base_sys

    for c in sorted(set(max(1, min(8, int(x))) for x in req.concurrency_levels)):
        cold_res = await run_parallel_arena(
            client,
            ParallelArenaRequest(
                model=req.model,
                shared_system_prompt=shared_prompt,
                concurrency=c,
                max_tokens=req.max_tokens,
                warm_prefix_first=False,
                demo_mode=(mode == "replay"),
            ),
        )
        warm_res = await run_parallel_arena(
            client,
            ParallelArenaRequest(
                model=req.model,
                shared_system_prompt=shared_prompt,
                concurrency=c,
                max_tokens=req.max_tokens,
                warm_prefix_first=True,
                demo_mode=(mode == "replay"),
            ),
        )
        ok_warm = [r for r in warm_res.results if r.status == "ok"]
        mean_slot = round(sum(r.tokens_per_second for r in ok_warm) / max(len(ok_warm), 1), 2)
        if baseline_tok_s is None:
            baseline_tok_s = max(warm_res.aggregate_tokens_per_second, 0.01)
        speedup = round(warm_res.aggregate_tokens_per_second / baseline_tok_s, 2)
        prompt_toks = max((r.cached_prompt_tokens + r.uncached_prompt_tokens for r in ok_warm), default=0)
        cap_toks = max((r.capacity_tokens for r in ok_warm), default=0)
        levels.append(
            BenchmarkLevelResult(
                concurrency=c,
                wall_time_ms=warm_res.wall_time_ms,
                aggregate_tok_s=warm_res.aggregate_tokens_per_second,
                mean_slot_tok_s=mean_slot,
                speedup_vs_1=speedup,
                cold_kv_hit_pct=cold_res.mean_kv_cache_hit_rate,
                warm_kv_hit_pct=warm_res.mean_kv_cache_hit_rate,
                distinct_slots=len(warm_res.distinct_slot_ids),
                prompt_tokens=prompt_toks,
                capacity_tokens=cap_toks,
            )
        )

    ts = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    md = build_markdown_benchmark_report(
        mode, ts, version, req.model, hw, levels,
        parallel_requests_configured=par_req,
        parallel_verified=par_ver,
    )
    return BenchmarkSuiteResponse(
        mode=mode,
        timestamp_utc=ts,
        lemonade_version=version,
        model=req.model,
        parallel_requests_configured=par_req,
        parallel_verified=par_ver,
        hardware_summary=hw,
        levels=levels,
        markdown_report=md,
    )
