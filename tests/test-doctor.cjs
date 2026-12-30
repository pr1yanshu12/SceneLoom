'use strict';

const assert = require('node:assert/strict');
const cp = require('node:child_process');
const path = require('node:path');
const { satisfiesNodeEngine } = require('../doctor.cjs');

const ROOT = path.resolve(__dirname, '..');

assert.equal(satisfiesNodeEngine('v24.21.0'), true);
assert.equal(satisfiesNodeEngine('v24.16.0'), true);
assert.equal(satisfiesNodeEngine('v24.15.0'), false);
assert.equal(satisfiesNodeEngine('v26.1.0'), true);
assert.equal(satisfiesNodeEngine('v22.0.0'), false);

const r = cp.spawnSync(process.execPath, [path.join(ROOT, 'doctor.cjs'), '--offline', '--json'], {
  encoding: 'utf8',
  timeout: 10000,
});
assert.equal(r.status, 0, r.stderr);
const report = JSON.parse(r.stdout);
assert.equal(report.ok, true);
assert(Array.isArray(report.checks));
assert(report.checks.some((c) => c.name === 'studio_assets' && c.status === 'ok'));
assert(report.checks.some((c) => c.name === 'core_libs' && c.status === 'ok'));
assert(report.checks.some((c) => c.name === 'templates' && c.status === 'ok'));

console.log(`Doctor tests passed: ${report.checks.length} checks verified offline`);
