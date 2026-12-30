'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT_DIR = path.resolve(__dirname, '..');

/**
 * Load simple KEY=VALUE entries from a local .env file without overriding
 * variables already set in process.env. Zero external dependencies.
 * @param {string} [envPath]
 * @param {NodeJS.ProcessEnv} [targetEnv]
 * @returns {string[]} Keys loaded from file
 */
function loadDotEnv(envPath = path.join(ROOT_DIR, '.env'), targetEnv = process.env) {
  if (!fs.existsSync(envPath)) return [];
  const loaded = [];
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    if (Object.prototype.hasOwnProperty.call(targetEnv, key)) continue;
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    }
    targetEnv[key] = value;
    loaded.push(key);
  }
  return loaded;
}

/**
 * Parse and validate a TCP port number.
 * @param {string|number|undefined} raw
 * @param {number} [fallback=4317]
 * @returns {number}
 */
/**
 * Read an env var preferring SCENELOOM_* with fallback to legacy CREATOROS_*.
 * @param {NodeJS.ProcessEnv} env
 * @param {string} suffix
 * @returns {string|undefined}
 */
function envGet(env, suffix) {
  return env[`SCENELOOM_${suffix}`] ?? env[`CREATOROS_${suffix}`];
}

function parsePort(raw, fallback = 4317) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return fallback;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`SCENELOOM_PORT must be an integer between 1 and 65535 (got "${raw}").`);
  }
  return port;
}

/**
 * Resolve a directory/file path from an environment override or default fallback.
 * @param {string|undefined} value
 * @param {string} fallback
 * @returns {string}
 */
function resolvePath(value, fallback) {
  return value && String(value).trim() ? path.resolve(String(value).trim()) : fallback;
}

/**
 * Return platform-appropriate default executable name.
 * @param {string} base
 * @returns {string}
 */
function platformBin(base) {
  return process.platform === 'win32' ? `${base}.exe` : base;
}

/**
 * Resolve runtime configuration from environment variables with safe local defaults.
 * Call loadDotEnv() first if you want .env file values included.
 * @param {NodeJS.ProcessEnv} [env]
 */
function getConfig(env = process.env) {
  const port = parsePort(envGet(env, 'PORT'), 4317);
  const defaultBriefs = fs.existsSync(path.join(ROOT_DIR, 'briefs'))
    ? path.join(ROOT_DIR, 'briefs')
    : path.join(ROOT_DIR, 'templates', 'briefs');
  const defaultDispatch = fs.existsSync(path.join(ROOT_DIR, 'dispatch-workspace'))
    ? path.join(ROOT_DIR, 'dispatch-workspace')
    : path.join(ROOT_DIR, 'templates', 'dispatch-workspace');
  const studioDir = resolvePath(envGet(env, 'STUDIO_DIR'), path.join(ROOT_DIR, 'studio-output'));
  const defaultCodex =
    process.platform === 'win32' && env.APPDATA
      ? path.join(env.APPDATA, 'npm', 'node_modules', '@openai', 'codex', 'bin', 'codex.js')
      : 'codex';

  return {
    rootDir: ROOT_DIR,
    port,
    host: `127.0.0.1:${port}`,
    dataFile: resolvePath(envGet(env, 'DATA_FILE'), path.join(ROOT_DIR, 'studio-data.json')),
    stateDir: resolvePath(env.OPENCLAW_STATE_DIR, path.join(ROOT_DIR, '.state')),
    openclawHome: resolvePath(env.OPENCLAW_HOME, ROOT_DIR),
    openclawConfigPath: resolvePath(env.OPENCLAW_CONFIG_PATH, path.join(ROOT_DIR, 'openclaw.json')),
    openclawBin: path.join(ROOT_DIR, 'node_modules', 'openclaw', 'openclaw.mjs'),
    ollamaHost: (env.OLLAMA_HOST || 'http://127.0.0.1:11434').replace(/\/+$/, ''),
    ollamaApiKey: env.OLLAMA_API_KEY || 'ollama-local',
    ollamaModel: envGet(env, 'OLLAMA_MODEL') || 'qwen2.5:3b-instruct-q4_K_M',
    ollamaBin: envGet(env, 'OLLAMA_BIN') || platformBin('ollama'),
    briefsDir: resolvePath(envGet(env, 'BRIEFS_DIR'), defaultBriefs),
    dispatchDir: resolvePath(envGet(env, 'DISPATCH_WORKSPACE'), defaultDispatch),
    studioDir,
    storyboardPath: resolvePath(
      envGet(env, 'STORYBOARD_PATH'),
      path.join(ROOT_DIR, 'templates', 'sample-storyboard.txt')
    ),
    sampleCompositionPath: path.join(ROOT_DIR, 'templates', 'sample-composition.html'),
    savedHtmlLog: envGet(env, 'SAVED_HTML_LOG') ? path.resolve(envGet(env, 'SAVED_HTML_LOG')) : '',
    hyperframesCli: resolvePath(
      envGet(env, 'HYPERFRAMES_CLI'),
      path.join(studioDir, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs')
    ),
    agyBin: envGet(env, 'AGY_BIN') || platformBin('agy'),
    ffmpegBin: envGet(env, 'FFMPEG_BIN') || platformBin('ffmpeg'),
    ffprobeBin: envGet(env, 'FFPROBE_BIN') || platformBin('ffprobe'),
    codexBin: envGet(env, 'CODEX_BIN') || defaultCodex,
    codexModel: envGet(env, 'CODEX_MODEL') || 'gpt-6.2-sol',
  };
}

module.exports = {
  ROOT_DIR,
  loadDotEnv,
  parsePort,
  resolvePath,
  platformBin,
  getConfig,
};
