# Lemonade v2026.52.0 Parallel Slot & KV-Cache Benchmark Report

- **Generated (UTC)**: `2026-12-26 11:17:58 UTC`
- **Execution Mode**: `LIVE`
- **Model Tested**: `Qwen3-0.6B-GGUF`
- **CPU**: `AMD Ryzen 5 7600X 6-Core Processor (6 cores, 12 logical processors)`
- **Primary GPU**: `AMD Radeon RX 6950 XT`
- **Physical RAM**: `32.00 GB`

## Concurrency Scaling & `x_lemonade_context` KV-Cache Telemetry

| Parallel Slots | Wall Time (ms) | Aggregate tok/s | Mean Slot tok/s | Scaling vs 1-Slot | Cold KV Hit % | Warm KV Hit % | Distinct `slot_id`s |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 253.7 | **378.40** | 401.17 | 1.00x | 0.0% | **98.7%** | 1 |
| 2 | 449.0 | **427.64** | 445.06 | 1.13x | 82.0% | **98.7%** | 1 |
| 4 | 904.4 | **424.58** | 442.34 | 1.12x | 81.0% | **98.7%** | 1 |
| 8 | 2023.5 | **379.53** | 401.83 | 1.00x | 80.9% | **91.3%** | 1 |

## Key Findings
- Peak aggregate decode throughput reached **427.64 tok/s** at **2 concurrent slots** (**1.13x** over single-slot baseline).
- Warm shared-prefix execution achieved up to **98.7%** prompt KV-cache reuse verified directly from Lemonade `v2026.52.0`'s `x_lemonade_context.cached_prompt_tokens`.
- Reproducible via `python backend/bench_cli.py --model Qwen3-0.6B-GGUF`.

## Reasoning Effort Trade-Off Matrix

| Effort | Latency (ms) | Tokens | tok/s | Reasoning Chars | Answer Chars |
|---|---:|---:|---:|---:|---:|
| `off` | 623.9 | 256 | 432.19 | 0 | 661 |
| `low` | 708.8 | 256 | 383.66 | 971 | 0 |
| `medium` | 707.7 | 256 | 370.87 | 978 | 0 |
| `high` | 609.2 | 256 | 432.14 | 1018 | 0 |
