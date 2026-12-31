# Third-Party Notices & Attribution

SceneLoom itself is licensed under the [MIT License](LICENSE). The core application has **zero required runtime npm dependencies**.

## Optional Upstream Ecosystem Integrations (Not Vendored)

### `doorlessai/explainer-video`

- **Repository:** https://github.com/doorlessai/explainer-video
- **Author:** Crazy Mei (`https://github.com/kaomei`)
- **License:** MIT License
- **Usage in SceneLoom:** SceneLoom includes an **optional, disabled-by-default adapter** (`lib/explainer-adapter.cjs`) designed to interoperate with the `explainer-video` workflow (exporting sanitized briefs, classifying HTML compatibility, and importing outputs into SceneLoom's human review queue).
- **No upstream source code copied or vendored:** None of `doorlessai/explainer-video`'s templates, scripts, media, audio, or Three.js assets are copied into SceneLoom. Users who wish to install or run the upstream project must do so separately under its own MIT License terms:

```text
MIT License — https://github.com/doorlessai/explainer-video

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Optional Runtime Dependencies

- **`openclaw`** (`optionalDependencies` in `package.json`): MIT License. Transitive dependencies are recorded in `package-lock.json` when installed.
- **System binaries (optional, user-installed):** Node.js (`>=18.0.0`), FFmpeg / FFprobe, Ollama, Codex CLI, Antigravity CLI, HyperFrames CLI. None are bundled with SceneLoom.
