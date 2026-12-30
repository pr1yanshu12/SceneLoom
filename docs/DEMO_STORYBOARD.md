# Demo Storyboard (30 Seconds) & Lightweight Recording Workflow

Designed for **Windows 11**, **zero GPU load**, **zero paid APIs**, and **under 5 MB** GIF output for `README.md` / `Show HN`.

## 30-Second Storyboard

| Time | Visual On Screen | On-Screen Text / Voiceover (Optional) | What It Proves |
| --- | --- | --- | --- |
| **0–5s** | Terminal in `CreatorOS-OSS/` running `node creatoros.cjs demo` | *"Zero npm dependencies. Zero API keys. Zero GPU."* | Instant frictionless install & honest offline E2E mode |
| **5–12s** | Scroll past demo output (`Doctor PASS`, `HTML Guard PASS`, `Blocked external script`, `Live loopback rev=1 / stale 409`, `Offline bundle BUILT`) | *"Checks local setup, validates HyperFrames HTML, runs loopback Studio, and cleans up after itself."* | Reproducible engineering quality |
| **12–20s** | Browser on `http://127.0.0.1:4317/`: Overview → open **Settings** (rename/add channel) → open video modal showing the **4-item approval checklist** | *"Human-in-the-loop review before anything leaves your laptop."* | Differentiated anti-slop UX & dynamic channels |
| **20–26s** | Terminal running `node creatoros.cjs guard templates/sample-composition.html --format=github` (green `::notice`), then piping a `<script src="https://...">` payload (`::error`, exit 1) | *"Standalone CI guard for LLM-generated HTML video compositions."* | Reusable ecosystem primitive (`Typia`-style leverage) |
| **26–30s** | Quick glance at `templates/sample-composition.html` in browser (scrubbing/showing the 8s stick-figure frame) + GitHub URL card | *"MIT licensed · Local-first · Optional OpenClaw & Ollama."* | Real, tangible output with zero paid APIs |

## Lightweight Recording Workflow (Zero GPU / Low RAM)

1. **Prepare clean terminal & browser** (1280×720 window keeps text razor-sharp and files tiny!).
2. **Record MP4 using built-in Windows tools** (or OBS Studio with `x264` CPU `ultrafast`, 15 fps, 1280×720):
   - Windows built-in: `Win + Alt + R` (Xbox Game Bar) — zero installs.
   - Or OBS: 1280×720, 15 fps, `Software (x264)`, CRF `23`.
3. **Convert MP4 → crisp, lightweight README GIF using your installed `ffmpeg`** (runs on CPU in ~3–5 seconds):

```powershell
# Step 1: Generate optimized color palette
ffmpeg -y -i demo.mp4 -vf "fps=12,scale=960:-1:flags=lanczos,palettegen=max_colors=128" palette.png

# Step 2: Render README-friendly GIF (target: 1.5 - 4.5 MB)
ffmpeg -y -i demo.mp4 -i palette.png -lavfi "fps=12,scale=960:-1:flags=lanczos [x]; [x][1:v] paletteuse=dither=bayer:bayer_scale=3" docs/demo.gif
```

4. **Check file size:** keep `docs/demo.gif` under **5 MB** so GitHub renders it immediately above the fold without slow loads.
5. **Embed in `README.md`:**

```markdown
![CreatorOS 30-second local demo](docs/demo.gif)
```
