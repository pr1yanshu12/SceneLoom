# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in SceneLoom, please report it privately through GitHub Security Advisories on [pr1yanshu12/SceneLoom](https://github.com/pr1yanshu12/SceneLoom/security/advisories) rather than opening a public issue.

Include:
- A clear description of the vulnerability and affected file(s).
- Steps to reproduce.
- Potential impact and suggested fix, if any.

## Security Model & Threat Boundaries

SceneLoom is a **single-user, local-only** tool:

- **HTTP server (`server.cjs`):**
  - Binds strictly to `127.0.0.1` (configurable via `SCENELOOM_PORT`; accepts legacy `CREATOROS_PORT`).
  - Validates `Host`, `Origin` (on `POST`), and `Content-Type: application/json`.
  - Sets `Content-Security-Policy`, `Cache-Control: no-store`, and `X-Content-Type-Options: nosniff`.
  - Caps request body size at ~5 MB and validates dynamic channel bounds (`1–20`).
  - **Do not** expose `server.cjs` directly to a LAN or public internet without authentication, TLS, and a hardened reverse proxy.
- **HTML Composition Guard (`lib/html-guard.cjs`):**
  - Enforces a single `<!doctype html>...</html>` document under 100 KB, required composition markers, strict tag/attribute allowlisting, HTML entity decoding, CSS hazard checks, JS syntax & hazard checks (`vm.Script`), and strict CSP meta-tag injection.
  - **Explicit limitation:** Static validation is **defense-in-depth only, NOT a complete security sandbox**. Determined adversarial JavaScript/HTML can potentially bypass static rules. Always review unfamiliar generated HTML and render it only inside an isolated, network-disabled environment.
- **No automatic external actions:**
  - Studio, `local-agent.cjs`, `dispatch.cjs`, `pilot.cjs`, and `skills/sceneloom-brief/` never upload, publish, send messages, or spend money.
- **API key hygiene:**
  - `dispatch.cjs` strips `GEMINI_API_KEY` and `GOOGLE_API_KEY` before spawning subprocesses.
  - `pilot.cjs` strips `OPENAI_API_KEY`, `CODEX_API_KEY`, `GEMINI_API_KEY`, and `GOOGLE_API_KEY`.
  - `openclaw.example.json` uses the non-secret placeholder `ollama-local` for loopback Ollama.
- **OpenClaw `--config-override` exposure:**
  - `local-agent.cjs` passes the serialized OpenClaw config as a CLI argument (`--config-override`), which can be visible to local process lists. **Never** store real cloud API keys in `openclaw.json`.
- **Untrusted workspace data:**
  - Treat `SceneLoom-review.json`, video titles, notes, and storyboards as untrusted data when passing them to local LLMs (enforced in `templates/briefs/AGENTS.md` and `skills/sceneloom-brief/SKILL.md`).
- **Gitignored private/runtime data:**
  - `.state/`, `/briefs/`, `/dispatch-workspace/`, `openclaw.json`, `.env`, `studio-data.json`, `studio-output/`, `SceneLoom-Offline.html`, logs, private keys, and rendered media are excluded via `.gitignore`.
  - Anchoring `/briefs/` and `/dispatch-workspace/` ensures sanitized `templates/*` stay tracked without risking accidental commits of private root directories.

## Supported Versions

Only the latest state of the `main` branch (`v0.1.x`) is maintained.
