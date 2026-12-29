# Lemonade v2026.52.0 Parallel Slot & KV-Cache Benchmark Report

- **Generated (UTC)**: `2026-12-29 10:10:12 UTC`
- **Execution Mode**: `LIVE`
- **Model Tested**: `Qwen3-0.6B-GGUF`
- **Parallel Load Config**: `parallel.requests=8` (`parallel.verified=True`)
- **CPU**: `AMD Ryzen 5 7600X 6-Core Processor (6 cores, 12 logical processors)`
- **Primary GPU**: `AMD Radeon RX 6950 XT`
- **Physical RAM**: `32.00 GB`

## Concurrency Scaling & `x_lemonade_context` KV-Cache Telemetry

| Parallel Slots | Wall Time (ms) | Aggregate tok/s | Mean Slot tok/s | Scaling vs 1-Slot | Cold KV Hit % | Warm KV Hit % | Distinct `slot_id`s |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 287.9 | **333.51** | 348.96 | 1.00x | 0.0% | **98.7%** | 1 |
| 2 | 267.8 | **717.03** | 376.17 | 2.15x | 82.0% | **98.7%** | 2 |
| 4 | 391.2 | **981.60** | 259.31 | 2.94x | 81.0% | **98.7%** | 4 |
| 8 | 1021.0 | **752.21** | 143.83 | 2.26x | 80.9% | **98.7%** | 8 |

## Key Findings
- Peak aggregate decode throughput reached **981.60 tok/s** at **4 concurrent slots** (**2.94x** over single-slot baseline).
- Warm shared-prefix execution achieved up to **98.7%** prompt KV-cache reuse verified directly from Lemonade `v2026.52.0`'s `x_lemonade_context.cached_prompt_tokens`.
- Reproducible via `python backend/bench_cli.py --model Qwen3-0.6B-GGUF --parallel-requests 8`.

## Reasoning Effort Trade-Off Matrix

| Effort | Latency (ms) | Tokens | tok/s | Reasoning Chars | Answer Chars |
|---|---:|---:|---:|---:|---:|
| `off` | 725.6 | 256 | 400.22 | 0 | 738 |
| `low` | 688.7 | 256 | 407.23 | 988 | 0 |
| `medium` | 627.6 | 256 | 419.94 | 986 | 0 |
| `high` | 602.2 | 256 | 441.04 | 909 | 0 |
