'use strict';

/**
 * Integration tests for local-agent.cjs using an ephemeral loopback mock Ollama server.
 * Zero GPU usage, zero model downloads, zero network outside 127.0.0.1.
 */

const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const AGENT = path.join(ROOT, 'local-agent.cjs');
const MODEL = 'qwen2.5:3b-instruct-q4_K_M';

async function startMockOllama() {
  const requests = [];
  const server = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/api/tags') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ models: [{ name: MODEL }] }));
      return;
    }
    if (req.method === 'POST' && req.url === '/api/generate') {
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (c) => {
        body += c;
      });
      req.on('end', () => {
        const parsed = JSON.parse(body);
        requests.push(parsed);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            response: 'MOCK_BRIEF_OK: Focus on Cashflow Desk next; verify metrics manually.',
          })
        );
      });
      return;
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

function runAgent(args, extraEnv) {
  return new Promise((resolve, reject) => {
    const child = cp.spawn(process.execPath, [AGENT, ...args], {
      cwd: ROOT,
      env: { ...process.env, CREATOROS_OLLAMA_BIN: 'disabled-for-mock-test', ...extraEnv },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error('Mock agent test timed out.'));
    }, 15000);
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.once('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.once('close', (status) => {
      clearTimeout(timer);
      resolve({ status, stdout, stderr });
    });
  });
}

(async () => {
  const mock = await startMockOllama();
  const tmpBriefs = fs.mkdtempSync(path.join(os.tmpdir(), 'creatoros-agent-test-'));
  try {
    fs.copyFileSync(
      path.join(ROOT, 'templates', 'briefs', 'AGENTS.md'),
      path.join(tmpBriefs, 'AGENTS.md')
    );

    const baseEnv = {
      OLLAMA_HOST: mock.url,
      SCENELOOM_OLLAMA_MODEL: MODEL,
      SCENELOOM_BRIEFS_DIR: tmpBriefs,
      OPENCLAW_CONFIG_PATH: path.join(tmpBriefs, 'missing-openclaw.json'),
    };

    // 1. Zero-view sample must stop early without calling /api/generate
    const zeroRes = await runAgent(['--direct', '--review', '--sample'], baseEnv);
    assert.equal(zeroRes.status, 0, zeroRes.stderr);
    assert(zeroRes.stdout.includes('Insufficient data'));
    assert.equal(mock.requests.length, 0, 'Must not call /api/generate when all views are zero');

    // 2. Non-zero dynamic channel export calls mock Ollama /api/generate cleanly
    fs.writeFileSync(
      path.join(tmpBriefs, 'SceneLoom-review.json'),
      JSON.stringify({
        version: 1,
        channels: [
          { name: 'Custom Alpha', views: 1200, visits: 40, orders: 2, revenue: 58 },
          { name: 'Custom Beta', views: 0, visits: 0, orders: 0, revenue: 0 },
        ],
      })
    );
    const reviewRes = await runAgent(['--direct', '--review'], baseEnv);
    assert.equal(reviewRes.status, 0, reviewRes.stderr);
    assert(reviewRes.stdout.includes('MOCK_BRIEF_OK'));
    assert(reviewRes.stdout.includes('Custom Alpha'));
    assert.equal(mock.requests.length, 1);
    assert.equal(mock.requests[0].model, MODEL);
    assert.equal(mock.requests[0].options.num_gpu, 0, 'Must stay CPU-only (num_gpu: 0)');
    assert(mock.requests[0].prompt.includes('Custom Alpha'));

    // 3. Invalid negative metric must fail before hitting model
    fs.writeFileSync(
      path.join(tmpBriefs, 'SceneLoom-review.json'),
      JSON.stringify({
        version: 1,
        channels: [{ name: 'Bad', views: -5, visits: 0, orders: 0, revenue: 0 }],
      })
    );
    const badRes = await runAgent(['--direct', '--review'], baseEnv);
    assert.equal(badRes.status, 1);
    assert.equal(mock.requests.length, 1, 'Must not call model on invalid metrics');

    // 4. Missing optional OpenClaw package reports clear actionable error
    const ocRes = await runAgent(['--probe'], baseEnv);
    assert.equal(ocRes.status, 1);
    assert(
      /OpenClaw package is not installed|Missing OpenClaw config/i.test(ocRes.stderr),
      `Unexpected stderr: ${ocRes.stderr}`
    );

    console.log(
      'Local-agent integration tests passed: mock Ollama zero-view guard, CPU-only review prompt, invalid metric rejection, missing OpenClaw error'
    );
  } finally {
    fs.rmSync(tmpBriefs, { recursive: true, force: true });
    await mock.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
