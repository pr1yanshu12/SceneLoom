'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { loadDotEnv, getConfig } = require('./lib/config.cjs');
const { isValidChannelsArray, normalizeChannels } = require('./lib/channels.cjs');
const { createJsonStore } = require('./lib/store.cjs');

const STATIC_TYPES = {
  '/': 'text/html',
  '/app.js': 'text/javascript',
  '/style.css': 'text/css',
  '/art.js': 'text/javascript',
};

const CSP_HEADER =
  "default-src 'self'; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; " +
  "img-src 'self' data:; frame-ancestors 'none'";

const MAX_BODY_BYTES = 5_000_000;

/**
 * Create the local CreatorOS HTTP request handler.
 * Exported for isolated unit testing without opening a listening socket.
 *
 * @param {object} options
 * @param {string} options.host - Expected Host header (e.g. "127.0.0.1:4317")
 * @param {object} options.store - Storage adapter (`{ readWorkspace, writeWorkspace, writeBrief }`)
 * @param {string} [options.studioDir] - Directory containing static Studio files
 */
function createHandler({ host, store, studioDir = path.join(__dirname, 'studio') }) {
  return (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', CSP_HEADER);

    const sendJson = (payload, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
    };

    if (req.headers.host !== host) {
      return sendJson({}, 403);
    }

    const url = req.url;

    if (req.method === 'GET') {
      if (url === '/data') {
        return sendJson(store.readWorkspace());
      }
      if (url === '/health') {
        return sendJson({ ok: true, mode: 'local-only' });
      }
      const mimeType = STATIC_TYPES[url];
      if (typeof mimeType !== 'string') {
        return sendJson({}, 404);
      }
      const asset = url === '/' ? 'index.html' : url.slice(1);
      res.writeHead(200, { 'Content-Type': `${mimeType}; charset=utf-8` });
      return res.end(fs.readFileSync(path.join(studioDir, asset)));
    }

    const isAllowedPost =
      req.method === 'POST' &&
      req.headers.origin === `http://${host}` &&
      req.headers['content-type'] === 'application/json' &&
      (url === '/data' || url === '/brief');

    if (!isAllowedPost) {
      return sendJson({}, 403);
    }

    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > MAX_BODY_BYTES) req.destroy();
    });

    req.on('end', () => {
      try {
        const data = JSON.parse(body);

        if (url === '/brief') {
          if (!isValidChannelsArray(data.channels)) {
            throw new Error('Invalid channels array.');
          }
          store.writeBrief(data);
          return sendJson(true);
        }

        const current = store.readWorkspace();
        if (data.rev !== (current?.rev || 0)) {
          return sendJson({}, 409);
        }
        if (!Array.isArray(data.videos) || !isValidChannelsArray(data.channels)) {
          throw new Error('Invalid workspace payload.');
        }

        const normalized = {
          ...data,
          channels: normalizeChannels(data.channels),
          rev: data.rev + 1,
        };
        store.writeWorkspace(normalized);
        return sendJson(normalized.rev);
      } catch {
        return sendJson({}, 400);
      }
    });
  };
}

function startServer(env = process.env) {
  loadDotEnv();
  const cfg = getConfig(env);
  const store = createJsonStore({
    dataFile: cfg.dataFile,
    briefsDir: path.join(cfg.rootDir, 'briefs'),
  });
  const server = http.createServer(
    createHandler({ host: cfg.host, store, studioDir: path.join(cfg.rootDir, 'studio') })
  );
  server.listen(cfg.port, '127.0.0.1', () => {
    console.log(`SceneLoom ready at http://${cfg.host}`);
  });
  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { createHandler, startServer };
