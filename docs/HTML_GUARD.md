# Standalone HTML Composition Guard (`sceneloom-html-guard`)

`lib/html-guard.cjs` is a **zero-dependency, single-file** static validator and CSP-hardener for self-contained HyperFrames HTML compositions. You can copy this single file into any Node.js project or run it directly from this repository — **no Studio server, no npm install, no sibling files required**.

> **Security Limitation (Read First):** Static validation is **defense-in-depth only, NOT a complete security sandbox**. Determined adversarial JavaScript or HTML could bypass static checks. Always review unfamiliar generated HTML and render it inside an isolated, network-disabled environment.

## CLI Usage

```bash
# Validate a file (human-readable output)
node lib/html-guard.cjs templates/sample-composition.html

# Write CSP-hardened HTML output
node lib/html-guard.cjs draft.html --out hardened.html

# Machine-readable JSON output
node lib/html-guard.cjs draft.html --json

# GitHub Actions CI annotations (::notice / ::error)
node lib/html-guard.cjs draft.html --format=github

# Read from stdin
cat draft.html | node lib/html-guard.cjs --stdin --json
```

Exit code is `0` on pass, `1` on validation failure.

## Programmatic Node.js API

```js
const { validateComposition, extractHtml, STRICT_CSP } = require('./lib/html-guard.cjs');

const { html, stats } = validateComposition(rawModelReply, {
  maxBytes: 100_000,
  injectCsp: true,
});
console.log(stats); // { bytes, headCount, scriptCount, styleCount }
```

## Drop-In GitHub Actions Workflow (Copy-Paste)

Save as `.github/workflows/html-guard.yml` in any HyperFrames project:

```yaml
name: HTML Guard
on: [push, pull_request]
permissions:
  contents: read
jobs:
  guard:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: 24
      - name: Validate HTML composition before render
        run: node path/to/html-guard.cjs composition/index.html --format=github
```

## What It Checks

- Exactly one `<!doctype html>...</html>` document, ≤100 KB, no null bytes.
- Required composition markers (`data-composition-id="main"`, `data-width="540"`, `data-height="960"`, `data-duration="8"`, `hf-seek`, `__timelines` — customizable via `requiredFlags`).
- Strict tag allowlist (`html`, `head`, `body`, `title`, `meta`, `style`, `script`, `canvas`, `div`, `span`, `main`, `section`, `p`, `h1`–`h3`) and per-tag attribute allowlist.
- Rejects inline `on*` event handlers, duplicate/malformed attributes, HTML entity-encoded URI schemes, conditional comments, CSS `url()`/`@import`/`expression()`/escapes.
- Rejects hazardous JS APIs (`fetch`, `XMLHttpRequest`, `WebSocket`, `eval`, `Function`, `constructor`, `__proto__`, `import`, `require`, `process`, workers, storage, `innerHTML`, `createElement`, timers, `location`/`navigator`, `Reflect`/`Proxy`, bracket-window access, `\u`/`\x` escapes, `atob`/`fromCharCode`, protocol strings).
- Checks inline JS syntax with `node:vm` (`new vm.Script(...)`) and injects a strict `Content-Security-Policy` meta tag after `<head>`.

## Verification

```bash
npm run test:guard
```

Includes valid fixtures, 32 adversarial HTML payloads, 37 adversarial JS payloads, 6 marker checks, **1,200 seeded deterministic fuzz cases**, 2 CLI checks, and a standalone single-file copy check in an empty temp directory.
