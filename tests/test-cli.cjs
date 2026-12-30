'use strict';

const assert = require('node:assert/strict');
const cp = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CLI = path.join(ROOT, 'sceneloom.cjs');

function run(args, opts = {}) {
  return cp.spawnSync(process.execPath, [CLI, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 15000,
    ...opts,
  });
}

// 1. Help
const help = run(['help']);
assert.equal(help.status, 0);
assert(help.stdout.includes('demo'));
assert(help.stdout.includes('codex-context'));

// 2. Demo (isolated temp dir, live loopback E2E, zero API, zero GPU)
const demo = run(['demo']);
assert.equal(demo.status, 0, demo.stderr);
assert(demo.stdout.includes('HTML Guard [OFFLINE FIXTURE]: PASS'));
assert(demo.stdout.includes('BLOCKED external script cleanly'));
assert(demo.stdout.includes('Live loopback Studio E2E'));
assert(demo.stdout.includes('Offline Studio bundle: BUILT'));
assert(demo.stdout.includes('Review brief schema [OFFLINE FIXTURE]: VALID'));

// 3. Init in isolated temp directory (never overwrites existing files)
const tmpInit = fs.mkdtempSync(path.join(os.tmpdir(), 'creatoros-init-test-'));
try {
  const first = run(['init', tmpInit]);
  assert.equal(first.status, 0, first.stderr);
  assert(fs.existsSync(path.join(tmpInit, 'briefs', 'AGENTS.md')));
  assert(fs.existsSync(path.join(tmpInit, 'briefs', 'SceneLoom-review.json')));
  assert(fs.existsSync(path.join(tmpInit, 'dispatch-workspace', 'AGENTS.md')));
  assert(fs.existsSync(path.join(tmpInit, 'openclaw.json')));

  const second = run(['init', tmpInit]);
  assert.equal(second.status, 0, second.stderr);
  assert(second.stdout.includes('Nothing overwritten'));
} finally {
  fs.rmSync(tmpInit, { recursive: true, force: true });
}

// 4. Guard GitHub Actions annotation format (pass + fail)
const guardOk = run(['guard', path.join(ROOT, 'templates', 'sample-composition.html'), '--format=github']);
assert.equal(guardOk.status, 0, guardOk.stderr);
assert(guardOk.stdout.includes('::notice '));

const badHtml =
  '<!doctype html><html><head></head><body data-composition-id="main" data-width="540" data-height="960" data-duration="8">' +
  '<script src="https://evil.example/x.js"></script><script>window.__timelines={};"hf-seek";</script></body></html>';
const guardFail = run(['guard', '--stdin', '--format=github'], { input: badHtml });
assert.equal(guardFail.status, 1);
assert(guardFail.stdout.includes('::error '));

// 5. Codex context (secret-free, no author email)
const ctxRes = run(['codex-context', '--json']);
assert.equal(ctxRes.status, 0, ctxRes.stderr);
const ctx = JSON.parse(ctxRes.stdout);
assert.equal(ctx.requiredDependencies.length, 0);
assert(ctx.optionalDependencies.includes('openclaw'));
assert(!/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(ctxRes.stdout), 'Email leaked in codex-context');

// 6. Unknown command fails cleanly
const badCmd = run(['definitely-unknown']);
assert.equal(badCmd.status, 1);

console.log('CLI tests passed: help, demo, init (no-overwrite), guard github annotations, codex-context, unknown cmd');
