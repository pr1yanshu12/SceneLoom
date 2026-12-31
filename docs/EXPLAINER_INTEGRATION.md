# Optional Explainer Video Integration (`doorlessai/explainer-video`)

SceneLoom `v0.1.1` adds a **lightweight, zero-dependency, disabled-by-default adapter** (`lib/explainer-adapter.cjs`) for coordinating brief export, HTML safety checking, and human review alongside the MIT-licensed upstream skill [`doorlessai/explainer-video`](https://github.com/doorlessai/explainer-video).

> **No upstream code is vendored or copied.** SceneLoom's core remains Node.js built-ins only, runs with zero required npm installs, and keeps `lib/html-guard.cjs` and CSP strictly unchanged.

## Upstream Audit Summary

| Dimension | Finding |
| --- | --- |
| Repository | `https://github.com/doorlessai/explainer-video` (`v4.0.0`, author Crazy Mei / `kaomei`) |
| License | **MIT License** (see [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md)) |
| Architecture | ES module Node.js CLI (`core/cli.mjs`), local gallery server, MCP server, Three.js / WebGL / Canvas templates, `skills/explainer-video/SKILL.md` |
| External tooling | Node.js, FFmpeg, headless browser / Python (`Pillow`, `NumPy`) / neural TTS depending on template |
| Supported agent hosts | Claude Code, Codex, Antigravity, Cursor |
| Security boundary | Many upstream templates use Three.js, WebGL, ES module `import`, or multi-file external scripts — **incompatible** with SceneLoom's strict single-file static HTML Guard |

## Compatibility & HTML Guard Policy

SceneLoom **never weakens** `lib/html-guard.cjs` or CSP restrictions to admit upstream compositions:

| Composition Type | Status in SceneLoom | Notes |
| --- | --- | --- |
| Single-file deterministic **Canvas 2D** HTML (`templates/explainer-sample-12s.html`) | **Supported** | Passes unmodified HTML Guard; strict `default-src 'none'` CSP injected on import |
| Rendered media outputs (`.mp4`, `.webm`, `.gif`, ≤ 200 MB) | **Supported (metadata import)** | Records SHA-256 checksum & queues into `stage: 2` (*In review*); attach video in browser for preview |
| Upstream **Three.js / WebGL / ES module / external `<script src>`** | **Unsupported by HTML Guard** | Rejected cleanly with `unsupported-external-or-module`; review and render only in an isolated, network-disabled environment |

> **Honest security note:** Static validation in `lib/html-guard.cjs` is **defense-in-depth only, NOT a complete security sandbox**.

## Enabling (Opt-In, Disabled by Default)

Core `export`, `check`, and `import` commands work when invoked explicitly. Preparing an agent execution plan (`plan-agent`) requires **both**:

1. `SCENELOOM_EXPLAINER_ENABLED=1`
2. Explicit human approval (`--approve-agent`) **and** a non-empty `--note "..."`

Cloud API key environment variables (`OPENAI_API_KEY`, `CODEX_API_KEY`, `GEMINI_API_KEY`, `GOOGLE_API_KEY`, `ANTHROPIC_API_KEY`) are stripped automatically from the sanitized plan environment.

## CLI Workflow

```bash
# 1. Check integration status (disabled by default)
node sceneloom.cjs explainer status

# 2. Export a sanitized SceneLoom brief task + Codex / Antigravity prompt bundle
node sceneloom.cjs explainer export \
  --title "Batching Cuts Context Switching" \
  --channel "Explainer Lab" \
  --agent codex \
  --duration 12 \
  --out ./task.json

# 3. Validate an original single-file Canvas 2D composition (unmodified HTML Guard)
node sceneloom.cjs explainer check templates/explainer-sample-12s.html --duration=12

# 4. Prepare a dry-run execution plan (requires opt-in + explicit human approval)
SCENELOOM_EXPLAINER_ENABLED=1 node sceneloom.cjs explainer plan-agent ./task.json \
  --approve-agent \
  --note "Reviewed brief facts and Canvas 2D constraints."

# 5. Import output into SceneLoom's human review queue (stage: In review, 0/4 checks)
node sceneloom.cjs explainer import templates/explainer-sample-12s.html \
  --task ./task.json \
  --out ./hardened-12s.html
```

On PowerShell:

```powershell
$env:SCENELOOM_EXPLAINER_ENABLED = "1"
node sceneloom.cjs explainer plan-agent .\task.json --approve-agent --note "Reviewed brief."
```

## Original 12-Second Explainer Example

[`templates/explainer-sample-12s.html`](../templates/explainer-sample-12s.html) is a **100% original** 540×960 (`9:16`), 12-second, 30 FPS deterministic Canvas 2D sample (*"Batching Cuts Context Switching"*):
- Fictional workflow diagram only — no third-party music, no external URLs, no recognizable channel styles.
- Passes unmodified `lib/html-guard.cjs` (strict `default-src 'none'` CSP injected on import).
- Compatible with HyperFrames `window.__timelines.main.seek(t)` and `hf-seek`.

## Verified vs. Untested Status

- **Verified offline in CI (`npm test`):** default-off flag, API key stripping, path/email sanitization, Codex & Antigravity prompt export, hard human-approval gate, 12s Canvas 2D HTML Guard pass + CSP injection, upstream Three.js/ES-module rejection, isolated review-queue import (`checked: [false, false, false, false]`), media SHA-256 import, and CLI subcommands.
- **Not tested in CI (optional / manual):** installing or running the upstream `doorlessai/explainer-video` repository live, invoking live Codex or Antigravity agent sessions, neural TTS, or rendering Three.js/WebGL scenes with FFmpeg.
