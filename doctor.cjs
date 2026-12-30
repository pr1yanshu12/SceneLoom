#!/usr/bin/env node
'use strict';

/**
 * CreatorOS lightweight installation & configuration doctor.
 * Performs fast, CPU-only, non-destructive local checks with zero external deps.
 */

const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const { loadDotEnv, getConfig } = require('./lib/config.cjs');

loadDotEnv();

function commandAvailable(bin, args = ['--version']) {
  const r = cp.spawnSync(bin, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 4000,
    windowsHide: true,
  });
  return !r.error && r.status === 0;
}

function satisfiesNodeEngine(version) {
  const [maj, min] = version.replace(/^v/, '').split('.').map(Number);
  return (maj === 24 && min >= 16) || maj >= 26;
}

async function checkOllama(ollamaHost, modelId) {
  try {
    const res = await fetch(`${ollamaHost}/api/tags`, {
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return { reachable: false, hasModel: false, detail: `HTTP ${res.status}` };
    const body = await res.json();
    const models = Array.isArray(body.models) ? body.models : [];
    const hasModel = models.some((m) => String(m.name || '').toLowerCase() === modelId.toLowerCase());
    return {
      reachable: true,
      hasModel,
      detail: hasModel ? `Model ${modelId} available` : `Reachable (${models.length} model(s)), "${modelId}" not pulled`,
    };
  } catch {
    return { reachable: false, hasModel: false, detail: `Not reachable at ${ollamaHost} (optional)` };
  }
}

async function runDoctor(env = process.env) {
  const cfg = getConfig(env);
  const checks = [];

  const add = (name, status, detail, required = false) => {
    checks.push({ name, status, detail, required });
  };

  // Core checks
  const nodeOk = satisfiesNodeEngine(process.version);
  add(
    'node_version',
    nodeOk ? 'ok' : 'warn',
    `${process.version} (core Studio works on Node 18+; optional OpenClaw requires >=24.16 <25 or >=26.1)`,
    false
  );

  const studioOk = ['index.html', 'style.css', 'art.js', 'app.js'].every((f) =>
    fs.existsSync(path.join(cfg.rootDir, 'studio', f))
  );
  add('studio_assets', studioOk ? 'ok' : 'fail', studioOk ? 'All 4 studio assets present' : 'Missing studio/ files', true);

  const coreLibsOk = ['config.cjs', 'channels.cjs', 'store.cjs', 'html-guard.cjs'].every((f) =>
    fs.existsSync(path.join(cfg.rootDir, 'lib', f))
  );
  add('core_libs', coreLibsOk ? 'ok' : 'fail', coreLibsOk ? 'All core lib/ modules present' : 'Missing lib/ modules', true);

  const templatesOk = [
    path.join('templates', 'briefs', 'AGENTS.md'),
    path.join('templates', 'briefs', 'SceneLoom-review.example.json'),
    path.join('templates', 'dispatch-workspace', 'AGENTS.md'),
    path.join('templates', 'sample-storyboard.txt'),
    path.join('templates', 'sample-composition.html'),
  ].every((rel) => fs.existsSync(path.join(cfg.rootDir, rel)));
  add('templates', templatesOk ? 'ok' : 'warn', templatesOk ? 'Sanitized templates present' : 'Some templates missing', false);

  add(
    'env_file',
    fs.existsSync(path.join(cfg.rootDir, '.env')) ? 'ok' : 'info',
    fs.existsSync(path.join(cfg.rootDir, '.env'))
      ? '.env loaded'
      : 'No .env file (using defaults; copy .env.example if customizing)',
    false
  );

  add('server_port', 'ok', `Configured for http://${cfg.host} (loopback only)`, false);
  add('briefs_dir', fs.existsSync(cfg.briefsDir) ? 'ok' : 'warn', cfg.briefsDir, false);
  add('dispatch_dir', fs.existsSync(cfg.dispatchDir) ? 'ok' : 'warn', cfg.dispatchDir, false);

  // Optional OpenClaw checks
  const hasOpenClawPkg = fs.existsSync(cfg.openclawBin);
  add(
    'openclaw_pkg',
    hasOpenClawPkg ? 'ok' : 'info',
    hasOpenClawPkg ? 'Installed locally' : 'Not installed (optional; install with npm install openclaw)',
    false
  );

  const hasOpenClawCfg = fs.existsSync(cfg.openclawConfigPath);
  add(
    'openclaw_config',
    hasOpenClawCfg ? 'ok' : 'info',
    hasOpenClawCfg
      ? `Found at ${cfg.openclawConfigPath}`
      : 'Missing (optional; copy openclaw.example.json to openclaw.json for OpenClaw mode)',
    false
  );

  // Optional Ollama check
  const skipNetwork = process.argv.includes('--offline');
  if (skipNetwork) {
    add('ollama', 'info', 'Skipped (--offline)', false);
  } else {
    const ol = await checkOllama(cfg.ollamaHost, cfg.ollamaModel);
    add('ollama', ol.reachable ? (ol.hasModel ? 'ok' : 'warn') : 'info', ol.detail, false);
  }

  // Optional rendering & pilot CLIs
  add(
    'hyperframes_cli',
    fs.existsSync(cfg.hyperframesCli) ? 'ok' : 'info',
    fs.existsSync(cfg.hyperframesCli)
      ? `Found at ${cfg.hyperframesCli}`
      : 'Not installed (optional; set CREATOROS_HYPERFRAMES_CLI for MP4 renders)',
    false
  );
  add('ffmpeg', commandAvailable(cfg.ffmpegBin, ['-version']) ? 'ok' : 'info', `Optional (${cfg.ffmpegBin})`, false);
  add('ffprobe', commandAvailable(cfg.ffprobeBin, ['-version']) ? 'ok' : 'info', `Optional (${cfg.ffprobeBin})`, false);
  add('agy_cli', commandAvailable(cfg.agyBin, ['--help']) ? 'ok' : 'info', `Optional (${cfg.agyBin})`, false);

  const failed = checks.filter((c) => c.required && c.status === 'fail');
  return {
    ok: failed.length === 0,
    platform: process.platform,
    node: process.version,
    checks,
  };
}

if (require.main === module) {
  runDoctor()
    .then((report) => {
      if (process.argv.includes('--json')) {
        console.log(JSON.stringify(report, null, 2));
      } else {
        console.log(`SceneLoom Doctor | Node ${report.node} | ${report.platform}`);
        console.log('');
        for (const c of report.checks) {
          const tag = c.status.toUpperCase().padEnd(4);
          console.log(`  [${tag}] ${c.name.padEnd(18)} ${c.detail}`);
        }
        console.log('');
        console.log(report.ok ? 'Core Studio is ready (zero required npm dependencies).' : 'Core checks failed.');
      }
      if (!report.ok) process.exitCode = 1;
    })
    .catch((err) => {
      console.error(`Doctor failed: ${err.message}`);
      process.exitCode = 1;
    });
}

module.exports = { runDoctor, satisfiesNodeEngine };
