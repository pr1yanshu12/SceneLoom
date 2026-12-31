#!/usr/bin/env node
'use strict';

/**
 * CreatorOS Unified Zero-Dependency CLI.
 * Inspired by clean local-first developer CLIs: one entry point, deterministic
 * zero-API core first, optional AI/agent integrations cleanly separated.
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');
const { ROOT_DIR, loadDotEnv } = require('./lib/config.cjs');
const { validateComposition } = require('./lib/html-guard.cjs');
const { parseReviewMetrics } = require('./lib/channels.cjs');
const { buildOfflineHtml } = require('./build.cjs');
const { runDoctor } = require('./doctor.cjs');
const { buildCodexContext, formatCodexContextMarkdown } = require('./lib/codex-workflow.cjs');

loadDotEnv();

function printHelp() {
  console.log(
    [
      'SceneLoom CLI — Open-source, local-first AI production automation.',
      '',
      'Usage: node sceneloom.cjs <command> [options]',
      '',
      'Commands:',
      '  start                 Launch local Studio server on http://127.0.0.1:4317/',
      '  init [targetDir]      Copy sanitized starter templates without overwriting existing files',
      '  demo                  Run a reproducible zero-API end-to-end demo in an isolated temp dir',
      '  guard <file|-->       Validate & CSP-harden a HyperFrames HTML composition (--format=text|json|github)',
      '  doctor                Check Node version, core files, config, and optional tools (--offline, --json)',
      '  brief [--sample]      Display aggregate review table (zero-view safe guard)',
      '  build                 Build standalone SceneLoom-Offline.html',
      '  explainer <subcmd>    Optional doorlessai/explainer-video adapter (disabled by default)',
      '  codex-context         Print secret-redacted read-only repo context for Codex CLI (--json)',
      '  help                  Show this help text',
      '',
      'Note: No command publishes content, spends money, or accesses cloud APIs by default.',
    ].join('\n')
  );
}

function copyIfMissing(src, dest) {
  if (fs.existsSync(dest)) return false;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  return true;
}

function runInit(targetDir = ROOT_DIR) {
  const base = path.resolve(targetDir);
  const created = [];
  const pairs = [
    [path.join(ROOT_DIR, 'templates', 'briefs', 'AGENTS.md'), path.join(base, 'briefs', 'AGENTS.md')],
    [
      path.join(ROOT_DIR, 'templates', 'briefs', 'SceneLoom-review.example.json'),
      path.join(base, 'briefs', 'SceneLoom-review.json'),
    ],
    [
      path.join(ROOT_DIR, 'templates', 'dispatch-workspace', 'AGENTS.md'),
      path.join(base, 'dispatch-workspace', 'AGENTS.md'),
    ],
    [path.join(ROOT_DIR, 'openclaw.example.json'), path.join(base, 'openclaw.json')],
  ];
  for (const [src, dest] of pairs) {
    if (fs.existsSync(src) && copyIfMissing(src, dest)) {
      created.push(path.relative(base, dest).replaceAll('\\', '/'));
    }
  }
  console.log(
    created.length
      ? `Initialized ${created.length} file(s) in ${base}: ${created.join(', ')}`
      : `All starter files already exist in ${base}. Nothing overwritten.`
  );
  return created;
}

const { createHandler } = require('./server.cjs');
const { createJsonStore } = require('./lib/store.cjs');
const http = require('node:http');

async function runDemo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'creatoros-demo-'));
  let demoServer = null;
  try {
    console.log('=== SceneLoom End-to-End Local Demo ===');
    console.log('Mode: [OFFLINE FIXTURE] | [LIVE AI: NOT INVOKED - $0 / 0 GB VRAM]');
    console.log('');

    const doc = await runDoctor({ ...process.env });
    console.log(`[1/6] Environment doctor: ${doc.ok ? 'PASS' : 'FAIL'} (Node ${doc.node})`);
    if (!doc.ok) throw new Error('Core doctor checks failed.');

    const samplePath = path.join(ROOT_DIR, 'templates', 'sample-composition.html');
    const guardRes = validateComposition(fs.readFileSync(samplePath, 'utf8'));
    fs.writeFileSync(path.join(tmpDir, 'hardened-sample.html'), guardRes.html, 'utf8');
    console.log(
      `[2/6] HTML Guard [OFFLINE FIXTURE]: PASS (${guardRes.stats.bytes} bytes, ${guardRes.stats.scriptCount} script, CSP injected)`
    );

    let blockedAdversarial = false;
    try {
      validateComposition(
        '<!doctype html><html><head></head><body data-composition-id="main" data-width="540" data-height="960" data-duration="8">' +
          '<script src="https://evil.example/payload.js"></script><script>window.__timelines={};"hf-seek";</script></body></html>'
      );
    } catch {
      blockedAdversarial = true;
    }
    if (!blockedAdversarial) throw new Error('Adversarial HTML fixture was not blocked.');
    console.log('[3/6] HTML Guard adversarial check [OFFLINE FIXTURE]: BLOCKED external script cleanly');

    // Live loopback HTTP round-trip on ephemeral port with isolated temp storage
    const store = createJsonStore({
      dataFile: path.join(tmpDir, 'studio-data.json'),
      briefsDir: path.join(tmpDir, 'briefs'),
    });
    const probeServer = http.createServer();
    await new Promise((resolve) => probeServer.listen(0, '127.0.0.1', resolve));
    const { port } = probeServer.address();
    await new Promise((resolve) => probeServer.close(resolve));
    const host = `127.0.0.1:${port}`;
    demoServer = http.createServer(createHandler({ host, store }));
    await new Promise((resolve) => demoServer.listen(port, '127.0.0.1', resolve));

    const health = await (await fetch(`http://${host}/health`)).json();
    const seedPayload = {
      rev: 0,
      channels: [
        { name: 'Visual Lab', stage: 'Existing' },
        { name: 'Cashflow Desk', stage: 'Existing' },
      ],
      videos: [
        {
          channel: 1,
          title: 'Billed $1,000 vs Collected $400 (Demo Fixture)',
          stage: 2,
          format: 'Short',
          when: '',
          notes: 'Offline fixture only.',
          views: 0,
          visits: 0,
          orders: 0,
          revenue: 0,
          platform: 'YouTube',
        },
      ],
    };
    const postRes = await fetch(`http://${host}/data`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: `http://${host}` },
      body: JSON.stringify(seedPayload),
    });
    const newRev = await postRes.json();
    const staleRes = await fetch(`http://${host}/data`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: `http://${host}` },
      body: JSON.stringify(seedPayload),
    });
    const briefRes = await fetch(`http://${host}/brief`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: `http://${host}` },
      body: JSON.stringify({ version: 1, channels: seedPayload.channels.map((c) => ({ ...c, views: 0, visits: 0, orders: 0, revenue: 0 })) }),
    });
    if (!health.ok || newRev !== 1 || staleRes.status !== 409 || !briefRes.ok) {
      throw new Error('Loopback E2E server round-trip failed.');
    }
    console.log(`[4/6] Live loopback Studio E2E (${host}): PASS (save rev=${newRev}, stale 409, brief exported)`);

    const offlineHtml = buildOfflineHtml();
    fs.writeFileSync(path.join(tmpDir, 'SceneLoom-Offline.html'), offlineHtml, 'utf8');
    console.log(`[5/6] Offline Studio bundle: BUILT (${Buffer.byteLength(offlineHtml, 'utf8')} bytes)`);

    const reviewSample = JSON.parse(fs.readFileSync(path.join(tmpDir, 'briefs', 'SceneLoom-review.json'), 'utf8'));
    const metrics = parseReviewMetrics(reviewSample);
    console.log(`[6/6] Review brief schema [OFFLINE FIXTURE]: VALID (${metrics.length} dynamic channels, zero views guarded)`);
    console.log('');
    console.log('End-to-end demo passed (zero paid APIs, zero GPU, zero repo pollution).');
    console.log('Live AI production (Ollama/OpenClaw/HyperFrames MP4) is optional and was NOT invoked.');
    console.log('Next steps:');
    console.log('  - Open templates/sample-composition.html in a browser to preview the 8s Canvas 2D sample');
    console.log('  - Run "node sceneloom.cjs start" for Studio on http://127.0.0.1:4317/');
    console.log('  - Run "node sceneloom.cjs brief --sample" to test local review zero-view safety');
  } finally {
    if (demoServer) await new Promise((resolve) => demoServer.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function forwardNode(scriptPath, args) {
  const r = cp.spawnSync(process.execPath, [scriptPath, ...args], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
  });
  process.exitCode = r.status ?? 1;
}

async function main() {
  const [cmd = 'help', ...rest] = process.argv.slice(2);
  if (cmd === 'help' || cmd === '--help' || cmd === '-h') return printHelp();
  if (cmd === 'start') return forwardNode(path.join(ROOT_DIR, 'server.cjs'), rest);
  if (cmd === 'build') return forwardNode(path.join(ROOT_DIR, 'build.cjs'), rest);
  if (cmd === 'doctor') return forwardNode(path.join(ROOT_DIR, 'doctor.cjs'), rest);
  if (cmd === 'guard') return forwardNode(path.join(ROOT_DIR, 'lib', 'html-guard.cjs'), rest);
  if (cmd === 'explainer') return forwardNode(path.join(ROOT_DIR, 'lib', 'explainer-adapter.cjs'), rest);
  if (cmd === 'brief') return forwardNode(path.join(ROOT_DIR, 'local-agent.cjs'), ['--direct', '--review', ...rest]);
  if (cmd === 'init') {
    runInit(rest[0]);
    return;
  }
  if (cmd === 'demo') {
    await runDemo();
    return;
  }
  if (cmd === 'codex-context') {
    const ctx = buildCodexContext();
    console.log(rest.includes('--json') ? JSON.stringify(ctx, null, 2) : formatCodexContextMarkdown(ctx));
    return;
  }
  console.error(`Unknown command: "${cmd}". Run "node sceneloom.cjs help" for usage.`);
  process.exitCode = 1;
}

if (require.main === module) {
  main().catch((err) => {
    console.error(`Error: ${err.message}`);
    process.exitCode = 1;
  });
}

module.exports = { runInit, runDemo };
