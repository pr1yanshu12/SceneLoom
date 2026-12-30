'use strict';

const assert = require('node:assert/strict');
const { createHandler } = require('./server.cjs');
const { createJsonStore } = require('./lib/store.cjs');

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
const store = createJsonStore({
  dataFile: 'studio-data.json',
  briefsDir: 'briefs',
  fsImpl: mockFs,
});
const serve = createHandler({ host, store });

function request(url, payload, opts = {}) {
  const result = { headers: {} };
  const req = {
    url,
    method: payload !== undefined ? 'POST' : 'GET',
    headers: {
      host: opts.host ?? host,
      origin: opts.origin ?? `http://${host}`,
      'content-type': opts.contentType ?? 'application/json',
    },
    setEncoding() {},
    on(event, fn) {
      if (event === 'data' && payload !== undefined) fn(JSON.stringify(payload));
      if (event === 'end') fn();
    },
  };
  const res = {
    setHeader(k, v) {
      result.headers[k.toLowerCase()] = v;
    },
    writeHead(status) {
      result.status = status;
    },
    end(body) {
      result.body = JSON.parse(body);
    },
  };
  serve(req, res);
  return result;
}

// Health check
const health = request('/health');
assert.equal(health.status, 200);
assert.equal(health.body.ok, true);
assert.equal(health.headers['x-content-type-options'], 'nosniff');

// Legacy 6-channel save, reload, stale-write 409, brief export
const legacy = { channels: Array.from({ length: 6 }, (_, i) => ({ name: `Ch ${i}`, views: 0 })), videos: [], rev: 0 };
assert.equal(request('/data', legacy).body, 1);
assert.equal(request('/data').body.rev, 1);
assert.equal(request('/data', legacy).status, 409);
assert.equal(request('/brief', legacy).body, true);

// Dynamic channel count (2 channels) succeeds
const dynamic = { channels: [{ name: 'Alpha', stage: 'Existing' }, { name: 'Beta', stage: 'Paused' }], videos: [], rev: 1 };
assert.equal(request('/data', dynamic).body, 2);
assert.equal(request('/data').body.channels.length, 2);
assert.equal(request('/brief', dynamic).body, true);

// Invalid channel counts (0 and 21) rejected
assert.equal(request('/data', { channels: [], videos: [], rev: 2 }).status, 400);
assert.equal(
  request('/data', { channels: Array.from({ length: 21 }, (_, i) => ({ name: `C${i}` })), videos: [], rev: 2 }).status,
  400
);

// Host & Origin protections
assert.equal(request('/data', undefined, { host: 'evil.example' }).status, 403);
assert.equal(request('/data', dynamic, { origin: 'https://evil.example' }).status, 403);

console.log('Server handler tests passed: health, dynamic channels, legacy compat, stale-write 409, brief export, host/origin guards');
