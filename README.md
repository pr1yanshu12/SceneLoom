# SceneLoom

> **Open-source, local-first AI production automation.**

A zero-dependency video production desk and CI-ready HTML safety gate for AI-assisted short-video workflows — designed to pair optionally with **OpenClaw**, **Ollama**, and **HyperFrames**.

![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)
![Required Deps: 0](https://img.shields.io/badge/required%20deps-0-brightgreen.svg)
![Node: >=18](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)
![GPU: Not Required](https://img.shields.io/badge/GPU-not%20required-lightgrey.svg)
[![CI](https://github.com/pr1yanshu12/SceneLoom/actions/workflows/ci.yml/badge.svg)](https://github.com/pr1yanshu12/SceneLoom/actions/workflows/ci.yml)

> **Status:** `v0.1.0` released as a developer preview (MIT License). Runs strictly on `127.0.0.1` with zero required npm packages, zero GPU requirements, and zero mandatory cloud APIs. Does **not** automatically upload, publish, scrape cookies, or spend money.

---
## See SceneLoom in Action

A 38-second demonstration of the local Studio, production planning, human review, and standalone HTML Guard.

[![SceneLoom v0.1.0 interactive demo preview — click to open](pages/assets/demo-poster.webp)](https://pr1yanshu12.github.io/SceneLoom/)

- [Interactive Browser Demo (GitHub Pages)](https://pr1yanshu12.github.io/SceneLoom/) *(opens directly with zero install — Studio loads independently of video)*
- [▶ Watch the Full HD 1080p Demo (MP4)](https://github.com/pr1yanshu12/SceneLoom/releases/download/v0.1.0/SceneLoom-Demo.mp4.mp4)

---
## Quick Start (Zero npm Dependencies, Zero API Keys)

Prerequisites: Git and Node.js 18 or newer. Automated CI is tested on Node.js 24 across Windows, Ubuntu, and macOS.

```bash
git clone https://github.com/pr1yanshu12/SceneLoom.git
cd SceneLoom

# 1. Reproducible 6-step end-to-end demo (isolated temp dir, cleans up automatically)
node sceneloom.cjs demo

# 2. Validate the bundled sample HyperFrames HTML composition (CI-ready annotations)
node sceneloom.cjs guard templates/sample-composition.html --format=github

# 3. Launch SceneLoom Studio locally on http://127.0.0.1:4317/
node sceneloom.cjs start
```

Or on Windows, double-click **`Start-SceneLoom.cmd`**.

> Open [`templates/sample-composition.html`](templates/sample-composition.html) directly in a browser to preview the 8-second deterministic Canvas 2D sample without any renderer. Run `node sceneloom.cjs build` to generate a standalone single-file `SceneLoom-Offline.html`.

---

## What SceneLoom Is — and What It Is Not

| SceneLoom IS | SceneLoom is NOT |
| --- | --- |
| A local-first, human-in-the-loop production desk & 4-check approval queue | A mass auto-posting or social-cookie automation tool |
| A standalone zero-dep static validator (`sceneloom-html-guard`) for self-contained HyperFrames HTML compositions | A complete browser security sandbox or cloud renderer |
| An optional companion for local Ollama / OpenClaw read-only briefs | A local diffusion video generator (no heavy GPU required) |
| A clean Node.js built-ins app (`openclaw` is optional) |A cloud-hosted SaaS platform requiring Docker or OAuth integrations |

---

## Unified CLI Commands

| Command | Purpose |
| --- | --- |
| `node sceneloom.cjs demo` | 6-step E2E demo: doctor + valid HTML guard + blocked adversarial script + live loopback HTTP round-trip (`rev=1` / stale `409` / brief export) + offline bundle |
| `node sceneloom.cjs init [dir]` | Copy sanitized starter templates without overwriting existing files |
| `node sceneloom.cjs start` | Start local Studio server on `http://127.0.0.1:4317/` |
| `node sceneloom.cjs build` | Build standalone `SceneLoom-Offline.html` (`localStorage`-backed) |
| `node sceneloom.cjs explainer` | Optional, disabled-by-default [`doorlessai/explainer-video`](docs/EXPLAINER_INTEGRATION.md) adapter (`status`, `check`, `export`, `plan-agent`, `import`) |
| `node sceneloom.cjs doctor` | Check Node version, core files, config, and optional tools (`--offline`, `--json`) |
| `node sceneloom.cjs guard <file>` | Validate & CSP-harden a HyperFrames HTML composition (`--format=text\|json\|github`, `--out`, `--stdin`) |
| `node sceneloom.cjs brief` | Run read-only Ollama review directly (no OpenClaw required; `--sample` for zero-view fixture) |
| `node sceneloom.cjs codex-context` | Emit secret-redacted, email-free read-only repo context for optional Codex CLI maintainer workflows (`--json`) |

Windows launchers: `Start-SceneLoom.cmd`, `Local-Review.cmd`, `OpenClaw-Review.cmd`, `Test-SceneLoom.cmd`, `Dispatch-Preview.cmd`, `cli.ps1`.

---

## Core Capabilities

- **Local Studio Web UI** (`server.cjs` + `studio/`): 7 views (**Overview**, **Videos**, **Calendar**, **Analytics**, **Settings**, **Review**, **Night plan**); **dynamic 1–20 channels** (add, rename, pause, remove; legacy 6-channel compatible); atomic JSON persistence with optimistic concurrency (`409`); browser-local IndexedDB video preview with mandatory 4-item approval checklist; manual analytics & 3×/5× preliminary breakout highlights; JSON backup, brief export, and draft-only overnight plan export; automatic browser-local timezone.
- **Standalone HTML Composition Guard** (`lib/html-guard.cjs` / `sceneloom-html-guard`): Single zero-dep file reusable in any HyperFrames project or GitHub Actions CI (`--format=github`). Strict tag/attribute allowlist, entity decoding, CSS/JS hazard checks, `vm.Script` syntax check, strict CSP meta injection. **Static validation is defense-in-depth only, NOT a complete security sandbox.**
- **Optional OpenClaw & Ollama Layer** (`local-agent.cjs`, `skills/sceneloom-brief/`): Direct CPU-only Ollama mode (`--direct`, zero npm deps) or optional `openclaw` (`optionalDependencies`). Includes a locally prepared read-only OpenClaw skill (`network: false`, `publish: false`, `spend: false`; not yet published).
- **Backwards Compatibility:** `lib/config.cjs` accepts legacy `CREATOROS_*` environment variables as fallbacks to `SCENELOOM_*`; `local-agent.cjs` accepts legacy `CreatorOS-review.json` if `SceneLoom-review.json` is absent.
- **Open-Core Seam** (`lib/store.cjs`): Clean `{ readWorkspace, writeWorkspace, writeBrief }` storage interface so future optional adapters can plug in without altering the MIT core.

---

## Verification Matrix

| Layer | Command | What It Tests |
| --- | --- | --- |
| **Offline unit & UI tests** | `npm test` | HTTP handler, offline HTML build, dynamic channels (`1–20`), 7 views, review checklist, doctor, skill manifest, CLI, dispatch & pilot self-tests |
| **Adversarial & fuzz tests** | `npm run test:guard` | 2 valid fixtures, 32 adversarial HTML, 37 adversarial JS, 6 marker checks, **1,200 seeded fuzz cases**, 2 CLI checks, 1 standalone single-file copy check |
| **Mock integration test** | `npm run test:agent` | Ephemeral loopback **mock** Ollama HTTP server (zero-view guard, dynamic prompt, `num_gpu: 0`, invalid metric rejection, missing `openclaw` UX) |
| **Live loopback E2E demo** | `node sceneloom.cjs demo` | **Real** HTTP server on ephemeral `127.0.0.1` port with **offline fixture** inputs (`LIVE AI: NOT INVOKED`) |
| **Measured CPU benchmarks** | `npm run bench` | `html-guard` ~0.69 ms avg (~1,443 docs/s), offline build ~4.0 ms, in-memory `GET /data` ~0.005 ms ([methodology & results](docs/BENCHMARKS.md)) |
| **Live AI / MP4 rendering** | Optional | Live Ollama inference, OpenClaw CLI execution, and HyperFrames MP4 rendering are **optional** and **not** run in CI |

---

## Optional Configuration & OpenClaw Setup

```bash
# Optional OpenClaw integration (requires Node >=24.16 <25 or >=26.1)
npm install
cp openclaw.example.json openclaw.json
npm run review:openclaw
```

See [`.env.example`](.env.example) and [`openclaw.example.json`](openclaw.example.json). `lib/config.cjs` automatically loads `.env` without overwriting existing environment variables.

## Known Limitations

- **Single-user, local-only:** No authentication, user accounts, database backend, or cloud sync. Do not expose `server.cjs` to a public network.
- **Manual publishing & analytics:** No social platform upload/analytics API integrations exist.
- **Browser-scoped video previews:** Attached cuts live in IndexedDB (`CreatorOS.cuts` for seamless compatibility); back up original videos separately.
- **Static HTML validation is not a sandbox:** Always isolate rendering of untrusted HTML.
- **Windows-only draft narration:** `dispatch.cjs` uses Windows `System.Speech`; non-Windows saves silent MP4s.

## Troubleshooting

- **`SyntaxError` or unsupported Node API:** Confirm `node -v` prints `>=18.0.0`. CI tests Node.js `24` across Ubuntu, Windows, and macOS.
- **Port `4317` already in use:** Set `SCENELOOM_PORT=4318` (PowerShell: `$env:SCENELOOM_PORT=4318; node sceneloom.cjs start`) or close the previous instance.
- **Stale tab conflict (`409`):** Two tabs edited the same workspace. Refresh the browser tab before saving again.
- **Interactive browser demo looks stuck:** Click **Reset demo data** in the demo bar, or clear `SceneLoom.workspace.v1` in browser `localStorage`.
- **Optional `openclaw` install fails:** Core Studio, `demo`, `build`, `doctor`, and `guard` do **not** require `npm install`. Only install `openclaw` on Node `>=24.16 <25` or `>=26.1`.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Standalone HTML Guard](docs/HTML_GUARD.md)
- [Explainer Video Integration (Optional)](docs/EXPLAINER_INTEGRATION.md) · [Third-Party Notices](THIRD_PARTY_NOTICES.md)
- [Performance Benchmarks](docs/BENCHMARKS.md)
- [Demo Storyboard](docs/DEMO_STORYBOARD.md)
- [Contributing](CONTRIBUTING.md) · [`AGENTS.md`](AGENTS.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [Security Policy](SECURITY.md) · [Changelog](CHANGELOG.md)

## Contributing

SceneLoom is an early-stage open-source project welcoming feedback and contributions.

Areas where contributions are especially welcome:

- HTML Guard validation and test coverage.
- Cross-platform compatibility.
- OpenClaw and HyperFrames integrations.
- Accessibility and Studio UI improvements.
- Documentation and reproducible examples.

See [CONTRIBUTING.md](CONTRIBUTING.md) to get started.

## License

MIT License — see [LICENSE](LICENSE). Optional dependency `openclaw` is MIT-licensed; see `package-lock.json` for transitive dependency licenses.
