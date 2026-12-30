# Performance Benchmarks (CPU-Only)

Measured locally using `npm run bench` ([`scripts/bench.cjs`](../scripts/bench.cjs)). **Zero GPU, zero paid APIs, zero network calls.**

## Measured Results (2026-12-30)

- **Environment:** Node.js `v24.21.0` · `win32-x64` · 20 logical CPUs
- **Input fixture:** `templates/sample-composition.html` (6,225 bytes)

| Benchmark | Iterations | Average | p95 | Throughput |
| --- | ---: | ---: | ---: | ---: |
| `html-guard` (valid composition, 6,225 B) | 200 | **0.693 ms** | **1.076 ms** | **~1,443 docs/s** |
| `html-guard` (reject bad `<script src=...>`) | 200 | **0.176 ms** | **0.264 ms** | **~5,669 docs/s** |
| `buildOfflineHtml` (40,995 B bundle) | 50 | **4.027 ms** | **5.260 ms** | — |
| `server.cjs` `GET /health` (in-memory) | 500 | **0.006 ms** | — | **~170,230 req/s** |
| `server.cjs` `GET /data` (in-memory) | 500 | **0.005 ms** | — | **~214,087 req/s** |
| `doctor.cjs --offline` (full run incl. CLI checks) | 1 | **727.8 ms** | — | — |

> **Methodology Note:** Server throughput measures raw in-memory `createHandler()` execution without TCP/socket overhead or disk fsync. Reproduce locally with:
>
> ```bash
> npm run bench
> npm run bench -- --json
> ```
