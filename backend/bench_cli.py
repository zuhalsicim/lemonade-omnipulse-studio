#!/usr/bin/env python3
"""Reproducible CLI Benchmark Harness for AMD Lemonade Server v2026.52.0+.

Measures 1/2/4/8 parallel slot throughput scaling, cold vs warm KV-cache prefix reuse
(via `x_lemonade_context.cached_prompt_tokens`), and reasoning_effort overhead.
"""

from __future__ import annotations

import argparse
import asyncio
import json
from pathlib import Path
import sys

from app.lemonade_client import DEFAULT_LEMONADE_URL, LemonadeClient
from app.parallel_arena import run_benchmark_suite, run_reasoning_sweep
from app.schemas import BenchmarkSuiteRequest, ReasoningSweepRequest


async def _main() -> int:
    parser = argparse.ArgumentParser(description="Lemonade OmniPulse CLI Benchmark Harness")
    parser.add_argument("--url", default=DEFAULT_LEMONADE_URL, help="Lemonade server URL (default: http://127.0.0.1:13305)")
    parser.add_argument("--model", default="Qwen3-0.6B-GGUF", help="Model ID to benchmark")
    parser.add_argument("--slots", default="1,2,4,8", help="Comma-separated concurrency levels (1..8)")
    parser.add_argument("--parallel-requests", type=int, default=None, help="Explicitly load model with parallel_requests (1..8) via /v1/load")
    parser.add_argument("--prefix-repeat", type=int, default=1, help="Repeat shared system-prompt block N times (1..64) to stress-test KV prefix retention")
    parser.add_argument("--max-tokens", type=int, default=128, help="Max output tokens per slot")
    parser.add_argument("--reasoning-sweep", action="store_true", help="Also run reasoning_effort comparison")
    parser.add_argument("--demo", action="store_true", help="Run in offline replay mode if server is absent")
    parser.add_argument("--out-md", default="../benchmarks/latest_report.md", help="Markdown output path")
    parser.add_argument("--out-json", default="../benchmarks/latest_report.json", help="JSON output path")
    args = parser.parse_args()

    levels = [int(x.strip()) for x in args.slots.split(",") if x.strip()]
    client = LemonadeClient(base_url=args.url)
    print(f"[OmniPulse Bench] Target={args.url} | Model={args.model} | Slots={levels} | ParallelReq={args.parallel_requests} | PrefixRepeat={args.prefix_repeat}")

    suite = await run_benchmark_suite(
        client,
        BenchmarkSuiteRequest(
            model=args.model,
            concurrency_levels=levels,
            max_tokens=args.max_tokens,
            parallel_requests=args.parallel_requests,
            prefix_repeat=args.prefix_repeat,
            demo_mode=args.demo,
        ),
    )

    report_md = suite.markdown_report
    payload = suite.model_dump()

    if args.reasoning_sweep:
        sweep = await run_reasoning_sweep(
            client,
            ReasoningSweepRequest(model=args.model, max_tokens=256, demo_mode=args.demo),
        )
        payload["reasoning_sweep"] = sweep.model_dump()
        report_md += "\n## Reasoning Effort Trade-Off Matrix\n\n"
        report_md += "| Effort | Latency (ms) | Tokens | tok/s | Reasoning Chars | Answer Chars |\n"
        report_md += "|---|---:|---:|---:|---:|---:|\n"
        for it in sweep.items:
            report_md += f"| `{it.effort}` | {it.latency_ms:.1f} | {it.tokens_generated} | {it.tokens_per_second:.2f} | {it.reasoning_chars} | {it.answer_chars} |\n"

    out_md = Path(args.out_md)
    out_json = Path(args.out_json)
    out_md.parent.mkdir(parents=True, exist_ok=True)
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_md.write_text(report_md, encoding="utf-8")
    out_json.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    print(report_md)
    print(f"[OmniPulse Bench] Wrote {out_md.resolve()} and {out_json.resolve()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(_main()))
