# CreatorOS Architecture

CreatorOS is a modular, **zero-required-dependency**, local-first toolkit built with plain Node.js (CommonJS) and vanilla browser JavaScript. Clean module seams in `lib/` support future optional adapters (open-core extensibility) without bloating or coupling the MIT core.

## Directory Layout

```text
CreatorOS-OSS/
├── server.cjs                # Local HTTP server (127.0.0.1) + exported createHandler()
├── build.cjs                 # Bundles studio/ into standalone CreatorOS-Offline.html
├── doctor.cjs                # Lightweight environment & config checker (--offline, --json)
├── local-agent.cjs           # Local Ollama (--direct) / optional OpenClaw review & probe runner
├── dispatch.cjs              # Storyboard validator, HTML-guard & optional HyperFrames render wrapper
├── pilot.cjs                 # Optional interactive Codex + Antigravity draft/storyboard pilot
├── cli.ps1                   # PowerShell wrapper for optional local OpenClaw CLI
├── *.cmd                     # Portable Windows launchers (require node on PATH)
├── lib/
│   ├── config.cjs            # Zero-dep optional .env loader & env-based config resolver
│   ├── channels.cjs          # Dynamic channel validation & normalization (1–20 channels)
│   ├── store.cjs             # Atomic JSON persistence adapter (open-core storage seam)
│   ├── html-guard.cjs        # Standalone HyperFrames HTML validator CLI & module
│   └── explainer-adapter.cjs # Optional disabled-by-default doorlessai/explainer-video adapter
├── studio/
│   ├── index.html            # Minimal HTML shell
│   ├── style.css             # Responsive dark-theme CSS
│   ├── art.js                # Inline SVG icons & procedural channel thumbnails (cycles % 6)
│   └── app.js                # 7-view SPA, dynamic channels, review modal, IndexedDB previews
├── skills/
│   └── creatoros-brief/      # Read-only OpenClaw skill (SKILL.md, skill.json, README.md)
├── templates/                # Tracked sanitized templates (gitignored root dirs fall back here)
│   ├── briefs/
│   │   ├── AGENTS.md
│   │   └── CreatorOS-review.example.json
│   ├── dispatch-workspace/
│   │   └── AGENTS.md
│   ├── sample-composition.html
│   └── sample-storyboard.txt
├── tests/
│   ├── test-html-guard.cjs   # Valid, adversarial HTML/JS, marker, 1,200 fuzz & CLI checks
│   ├── test-channels.cjs     # Dynamic 1–20 bounds, legacy compat, metric validation
│   ├── test-doctor.cjs       # Node engine & offline doctor CLI checks
│   └── test-skill.cjs        # OpenClaw skill manifest, frontmatter & safety checks
├── test-server.cjs           # Isolated HTTP handler tests (health, dynamic channels, 409, 403)
├── test.cjs                  # VM-based UI, persistence, dynamic channels & 7-page offline test
├── .github/                  # CI workflow (Ubuntu/Windows/macOS), issue & PR templates
├── openclaw.example.json     # Sanitized OpenClaw config template
└── .env.example              # Optional environment variable reference
```

## Key Architectural Seams (Open-Core Ready)

1. **Storage Adapter (`lib/store.cjs`):** `createHandler()` consumes `{ readWorkspace, writeWorkspace, writeBrief }`. Default is atomic local JSON (`studio-data.json` + `briefs/CreatorOS-review.json`). Future SQLite, encrypted sync, or cloud backends can implement this interface without modifying `server.cjs` or `studio/`.
2. **Dynamic Channel Schema (`lib/channels.cjs`):** Supports `1–20` channels with `{ name, stage, color }` while accepting legacy 6-channel objects lacking `color` or `name` (in review exports).
3. **Standalone HTML Guard (`lib/html-guard.cjs`):** Exposed both as a CommonJS module (`validateComposition`, `extractHtml`) and CLI binary (`creatoros-html-guard`). Zero dependencies; reusable directly in HyperFrames pipelines outside Studio.
4. **Optional Agent Layer (`local-agent.cjs` + `skills/creatoros-brief/`):** `openclaw` lives in `optionalDependencies`. Studio, `build`, `doctor`, `html-guard`, and `--direct` Ollama review work with zero npm installs.

## Data Flow

1. **Studio (`server.cjs` + `studio/`):** Browser loads static assets from `127.0.0.1:4317`, fetches `GET /data`, saves via `POST /data` with optimistic `rev` check (`409` on mismatch), stores video previews only in browser IndexedDB (`CreatorOS.cuts`), and exports aggregate metrics via `POST /brief` to `briefs/CreatorOS-review.json`.
2. **Offline Mode (`build.cjs`):** Inlines `style.css`, `art.js`, `app.js`, and a `localStorage`-backed `fetch()` shim into `CreatorOS-Offline.html`. Brief export triggers a local JSON download.
3. **Review (`local-agent.cjs`):** Validates metrics via `lib/channels.cjs`, prints a table, stops immediately if all views are zero, and otherwise sends aggregate metrics + `AGENTS.md` to local Ollama (`--direct`) or isolated OpenClaw.
4. **Dispatch (`dispatch.cjs`):** Validates storyboard facts, loads either `templates/sample-composition.html` (`--sample`), a saved log (`--resume-saved`), or generator output, runs `lib/html-guard.cjs`, writes `index.html` + `hyperframes.json`, and renders MP4 only when a local HyperFrames CLI is installed.
