# Changelog

All notable changes to `CreatorOS-OSS` are documented here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and Semantic Versioning.

## [0.1.1] — 2026-12-31 (Optional Explainer Video Integration)

### Added
- `lib/explainer-adapter.cjs` & `node sceneloom.cjs explainer <status|check|export|plan-agent|import>` — Optional, **disabled-by-default** (`SCENELOOM_EXPLAINER_ENABLED=1`) zero-dependency adapter for the MIT-licensed upstream [`doorlessai/explainer-video`](https://github.com/doorlessai/explainer-video) workflow (no upstream code vendored).
  - Exports sanitized `sceneloom.explainer-task.v1` JSON + Codex / Antigravity prompt bundles (paths/emails redacted, untrusted-data notice included).
  - Enforces explicit human approval (`--approve-agent` + non-empty `--note`) and strips cloud API keys before preparing dry-run agent plans (never auto-executes or auto-publishes).
  - Imports validated Canvas 2D HTML (strict CSP injected via unmodified `lib/html-guard.cjs`) or media metadata (`.mp4`, `.webm`, `.gif` with SHA-256) into `stage: 2` (*In review*) with all 4 approval checkboxes reset to `false`.
  - Cleanly rejects Three.js / WebGL / ES-module / external-script HTML as `unsupported-external-or-module` without weakening HTML Guard or CSP.
- `templates/explainer-sample-12s.html` — Original 12-second, 30 FPS (`540×960`) deterministic Canvas 2D fictional explainer sample (*"Batching Cuts Context Switching"*), zero third-party music or channel assets.
- `tests/test-explainer.cjs` (`npm run test:explainer`, wired into `npm test`) — Automated offline integration tests covering default-off gate, key stripping, human approval gate, 12s Guard pass, Three.js rejection, review queue import, media SHA-256, and CLI subcommands.
- `docs/EXPLAINER_INTEGRATION.md` & `THIRD_PARTY_NOTICES.md` — Upstream audit, license attribution, compatibility boundary, isolation requirements, and verified vs. untested notes.

### Security
- Kept `lib/html-guard.cjs` and strict `default-src 'none'` CSP completely unmodified.

## [0.1.0] — Prepared Locally 2026-12-30 (Rebranded to **SceneLoom**)

> Tagline: *"Open-source, local-first AI production automation."*

### Added
- Rebranded public open-source edition to **SceneLoom** (`sceneloom` CLI, `sceneloom-html-guard`, `skills/sceneloom-brief/`, `Start-SceneLoom.cmd`, `Test-SceneLoom.cmd`) while keeping backwards compatibility for legacy `CREATOROS_*` env vars, `CreatorOS-review.json`, and `CREATOROS_READY`.
- `tests/test-local-agent.cjs` — Ephemeral loopback mock Ollama integration tests.
- `scripts/bench.cjs` (`npm run bench`) & `docs/BENCHMARKS.md` — Reproducible CPU-only benchmarks with measured results.
- `docs/HTML_GUARD.md` — Standalone validator guide and drop-in GitHub Actions snippet.
- `docs/DEMO_STORYBOARD.md` — 30-second zero-GPU recording storyboard & `ffmpeg` GIF workflow.
- Zero-dependency modular core library (`lib/`):
  - `lib/config.cjs` — Optional zero-dep `.env` loader and portable environment config.
  - `lib/channels.cjs` — Dynamic channel validation & normalization (1–20 channels, legacy compatible).
  - `lib/store.cjs` — Atomic JSON persistence adapter interface (open-core storage seam).
  - `lib/html-guard.cjs` — Standalone HyperFrames HTML composition validator CLI (`creatoros-html-guard`) with tag/attribute allowlist, HTML entity decoding, CSS/JS hazard checks, JS syntax validation, and strict CSP injection (explicitly documented as defense-in-depth, not a complete sandbox).
- `doctor.cjs` (`npm run doctor`) — Lightweight CPU-only environment & configuration checker (`--offline`, `--json`).
- `creatoros.cjs` (`bin.creatoros`) — Unified zero-dependency CLI (`start`, `init`, `demo`, `guard`, `doctor`, `brief`, `build`, `codex-context`).
- `lib/codex-workflow.cjs` — Optional read-only, secret-redacted Codex maintainer context helper.
- `AGENTS.md` — Repo-root contributor & AI-agent guide.
- `--format=github` CI annotation support in `lib/html-guard.cjs` (`::notice` / `::error`).
- `docs/SEVEN_DAY_SPRINT.md` — Seven-day Codex OSS sprint plan and reference project analysis (`sqlit`, `Repowise`, `Typia`).
- `templates/sample-composition.html` — Self-contained 540×960 8-second Cashflow Desk Canvas 2D demo animation (zero APIs, zero GPU).
- `skills/creatoros-brief/` — Read-only OpenClaw skill (`SKILL.md`, `skill.json`, `README.md`) prepared locally for future ClawHub review (not published).
- Automated test suites: `tests/test-html-guard.cjs` (including adversarial payloads + 1,200 seeded fuzz cases), `tests/test-channels.cjs`, `tests/test-doctor.cjs`, `tests/test-skill.cjs`, expanded `test-server.cjs` and `test.cjs`.
- GitHub Actions CI workflow (`.github/workflows/ci.yml`), issue/PR templates, `CODE_OF_CONDUCT.md`, `docs/INTEGRATION_CHANGELOG.md`, `docs/RELEASE_v0.1.0.md`, and `docs/CODEX_OSS_STRATEGY.md`.

### Changed
- Fixed `.gitignore` anchoring (`/briefs/`, `/dispatch-workspace/`) so sanitized `templates/` files are eligible for Git tracking.
- Moved `openclaw@2026.12.23` from `dependencies` to `optionalDependencies` so core Studio, offline build, `doctor`, and `html-guard` run with **zero required npm packages**.
- Renamed `Dispatch-Invoice.cmd` to `Dispatch-Preview.cmd`.
- Formatted `server.cjs`, `build.cjs`, `local-agent.cjs`, `dispatch.cjs`, `pilot.cjs`, and `studio/*` into readable, maintainable multi-line code.
- Upgraded `studio/app.js` and `studio/art.js` for dynamic channel management (add, rename, pause, remove; 1–20 channels) with backward compatibility for 6-channel workspaces.
- `dispatch.cjs` now supports `--sample` mode using `templates/sample-composition.html` and saves validated HTML cleanly when HyperFrames CLI is absent.
- `GET /health` endpoint added to `server.cjs` for lightweight liveness checks.

### Security
- Kept strict `127.0.0.1` binding, `Host`/`Origin` enforcement, `Content-Security-Policy`, `Cache-Control: no-store`, and `X-Content-Type-Options: nosniff`.
- Hardened `html-guard` beyond naive regex blocklisting while clearly documenting static-validation limits.
- Replaced private brand references, private workspace paths, and personal timezone defaults with neutral, portable alternatives.
