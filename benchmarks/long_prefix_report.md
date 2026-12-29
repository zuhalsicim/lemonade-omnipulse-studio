# Lemonade v2026.52.0 Parallel Slot & KV-Cache Benchmark Report

- **Generated (UTC)**: `2026-12-29 10:10:25 UTC`
- **Execution Mode**: `LIVE`
- **Model Tested**: `Qwen3-0.6B-GGUF`
- **Parallel Load Config**: `parallel.requests=8` (`parallel.verified=True`)
- **CPU**: `AMD Ryzen 5 7600X 6-Core Processor (6 cores, 12 logical processors)`
- **Primary GPU**: `AMD Radeon RX 6950 XT`
- **Physical RAM**: `32.00 GB`

## Concurrency Scaling & `x_lemonade_context` KV-Cache Telemetry

| Parallel Slots | Wall Time (ms) | Aggregate tok/s | Mean Slot tok/s | Scaling vs 1-Slot | Cold KV Hit % | Warm KV Hit % | Distinct `slot_id`s |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 214.9 | **297.85** | 368.22 | 1.00x | 4.6% | **97.0%** | 1 |
| 4 | 605.9 | **422.49** | 115.26 | 1.42x | 28.4% | **99.2%** | 4 |
| 8 | 1009.0 | **507.44** | 118.89 | 1.70x | 98.4% | **99.5%** | 8 |

## Key Findings
- Peak aggregate decode throughput reached **507.44 tok/s** at **8 concurrent slots** (**1.70x** over single-slot baseline).
- Warm shared-prefix execution achieved up to **99.5%** prompt KV-cache reuse verified directly from Lemonade `v2026.52.0`'s `x_lemonade_context.cached_prompt_tokens`.
- Reproducible via `python backend/bench_cli.py --model Qwen3-0.6B-GGUF --parallel-requests 8`.
