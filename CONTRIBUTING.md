# Contributing to CreatorOS

Thank you for helping improve CreatorOS.

## Development Principles

1. **Zero-dependency, local-first core:** Keep `server.cjs`, `build.cjs`, `doctor.cjs`, `lib/`, and `studio/` runnable with Node.js built-ins only. Keep `openclaw` and heavy integrations optional.
2. **Human-in-the-loop & safe by default:** Keep the server bound to `127.0.0.1`, avoid mandatory paid cloud APIs, and never add auto-publishing or cookie-scraping features.
3. **Zero secrets or personal data:** Never commit `.env`, `openclaw.json`, `.state/`, `/briefs/`, `/dispatch-workspace/`, `studio-data.json`, API keys, emails, or private business data.
4. **Open-core modularity:** Put extensible seams (storage, adapters, guards) in `lib/` with clean interfaces.
5. **Honest documentation:** Only claim features and test coverage that actually exist.

## Local Setup

```bash
git clone https://github.com/pr1yanshu12/SceneLoom.git
cd CreatorOS
npm run doctor -- --offline
npm test
npm start
```

No `npm install` is required for core Studio development. To work on the optional OpenClaw integration, run `npm install` (Node 24.16+ or 26.1+) and copy `openclaw.example.json` to `openclaw.json`.

## Before Opening a Pull Request

- Run `npm test` (must pass offline with zero API keys).
- If modifying `lib/html-guard.cjs`, add regression test cases to `tests/test-html-guard.cjs`.
- If modifying `studio/`, verify `npm run build` and `node test.cjs` pass, and remove generated `CreatorOS-Offline.html` / `studio-data.json` / `studio-output/` before committing.
- Ensure contributions are compatible with the [MIT License](LICENSE) and note any new dependency licenses.
- Follow the [Code of Conduct](CODE_OF_CONDUCT.md).
