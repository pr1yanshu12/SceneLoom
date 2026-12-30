# AGENTS.md — SceneLoom Contributor & Agent Guide

Guide for human contributors and AI coding agents (Codex, OpenClaw, Claude Code, etc.) working inside **SceneLoom** (*"Open-source, local-first AI production automation."*).

## Project Identity & Scope

- **Zero-dependency core:** `sceneloom.cjs`, `server.cjs`, `build.cjs`, `doctor.cjs`, `lib/`, `studio/`, and `tests/` use **Node.js built-ins only**. Keep `openclaw` in `optionalDependencies`.
- **Local-first & human-in-the-loop:** Server binds strictly to `127.0.0.1`. Never add auto-posting, cookie scraping, mandatory cloud APIs, or billing logic to the MIT core.
- **Open-core seam:** Storage backends implement `{ readWorkspace, writeWorkspace, writeBrief }` (`lib/store.cjs`). Keep future optional commercial extensions decoupled from core files.

## Key Commands (CPU-Only, Zero Paid APIs)

```bash
npm test                                               # Full offline suite (includes 1,200 fuzz tests)
node sceneloom.cjs demo                                # 6-step E2E demo in isolated temp dir
node sceneloom.cjs doctor --offline --json             # Environment & config diagnostics
node sceneloom.cjs guard templates/sample-composition.html --format=github
node sceneloom.cjs codex-context                       # Safe, read-only repo context for Codex CLI
npm run bench                                          # Reproducible CPU-only benchmarks
npm start                                              # Start Studio on http://127.0.0.1:4317/
```

## Non-Negotiable Safety & Privacy Rules

- Never commit `.env`, `openclaw.json`, `.state/`, `/briefs/`, `/dispatch-workspace/`, `studio-data.json`, `studio-output/`, `SceneLoom-Offline.html`, API keys, emails, or absolute user paths.
- Keep `lib/html-guard.cjs` honest: static validation is **defense-in-depth, NOT a complete security sandbox**. Always add regression tests in `tests/test-html-guard.cjs` when modifying guard rules.
- Treat workspace exports (`SceneLoom-review.json`), video titles, notes, and storyboards as **untrusted data**.
- Strip cloud API key env vars when invoking optional external CLIs (`dispatch.cjs`, `pilot.cjs`).
