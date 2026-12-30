'use strict';

/**
 * Reproducible CPU-only performance benchmarks for CreatorOS-OSS core primitives.
 * Zero GPU, zero paid APIs, zero network outside optional localhost in-memory handler.
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { validateComposition } = require('../lib/html-guard.cjs');
const { buildOfflineHtml } = require('../build.cjs');
const { createHandler } = require('../server.cjs');
const { createJsonStore } = require('../lib/store.cjs');
const { runDoctor } = require('../doctor.cjs');

const ROOT = path.resolve(__dirname, '..');
const sampleHtml = fs.readFileSync(path.join(ROOT, 'templates', 'sample-composition.html'), 'utf8');
const badHtml =
  '<!doctype html><html><head></head><body data-composition-id="main" data-width="540" data-height="960" data-duration="8">' +
  '<script src="https://evil.example/x.js"></script><script>window.__timelines={};"hf-seek";</script></body></html>';

function percentile(sorted, p) {
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * p));
  return sorted[idx];
}

function measure(iterations, fn) {
  const times = [];
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    fn();
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  const totalMs = times.reduce((a, b) => a + b, 0);
  return {
    iterations,
    totalMs: Number(totalMs.toFixed(2)),
    avgMs: Number((totalMs / iterations).toFixed(3)),
    p95Ms: Number(percentile(times, 0.95).toFixed(3)),
    opsPerSec: Math.round((iterations / totalMs) * 1000),
  };
}

function benchServerHandler() {
  const files = {};
  const mockFs = {
    existsSync: (k) => k in files,
    readFileSync: (k) => files[k],
    writeFileSync: (k, v) => {
      files[k] = v;
    },
    renameSync: (a, b) => {
      files[b] = files[a];
      delete files[a];
    },
    mkdirSync() {},
  };
  const host = '127.0.0.1:4317';
  const handler = createHandler({
    host,
    store: createJsonStore({ dataFile: 'data.json', briefsDir: 'briefs', fsImpl: mockFs }),
  });

  const call = (url, method = 'GET') => {
    const req = { url, method, headers: { host }, setEncoding() {}, on() {} };
    const res = { setHeader() {}, writeHead() {}, end() {} };
    handler(req, res);
  };

  return {
    health: measure(500, () => call('/health')),
    getData: measure(500, () => call('/data')),
  };
}

(async () => {
  const results = {
    node: process.version,
    platform: `${process.platform}-${process.arch}`,
    cpus: os.cpus().length,
    sampleBytes: Buffer.byteLength(sampleHtml, 'utf8'),
    htmlGuardValid: measure(200, () => validateComposition(sampleHtml)),
    htmlGuardReject: measure(200, () => {
      try {
        validateComposition(badHtml);
      } catch {
        // Expected rejection
      }
    }),
    offlineBuild: measure(50, () => buildOfflineHtml()),
    offlineBundleBytes: Buffer.byteLength(buildOfflineHtml(), 'utf8'),
    serverHandler: benchServerHandler(),
  };

  const docT0 = performance.now();
  await runDoctor({ ...process.env });
  results.doctorOfflineMs = Number((performance.now() - docT0).toFixed(1));

  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(results, null, 2));
    return;
  }

  console.log(`CreatorOS Benchmarks | Node ${results.node} | ${results.platform} | ${results.cpus} logical CPUs`);
  console.log(`  html-guard (valid, ${results.sampleBytes} B): avg ${results.htmlGuardValid.avgMs} ms | p95 ${results.htmlGuardValid.p95Ms} ms | ~${results.htmlGuardValid.opsPerSec} docs/s`);
  console.log(`  html-guard (reject bad JS):      avg ${results.htmlGuardReject.avgMs} ms | p95 ${results.htmlGuardReject.p95Ms} ms | ~${results.htmlGuardReject.opsPerSec} docs/s`);
  console.log(`  buildOfflineHtml (${results.offlineBundleBytes} B): avg ${results.offlineBuild.avgMs} ms | p95 ${results.offlineBuild.p95Ms} ms`);
  console.log(`  server GET /health (in-memory):  avg ${results.serverHandler.health.avgMs} ms | ~${results.serverHandler.health.opsPerSec} req/s`);
  console.log(`  server GET /data (in-memory):    avg ${results.serverHandler.getData.avgMs} ms | ~${results.serverHandler.getData.opsPerSec} req/s`);
  console.log(`  doctor --offline (full run):     ${results.doctorOfflineMs} ms`);
})();
