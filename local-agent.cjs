'use strict';

const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const os = require('node:os');
const { loadDotEnv, getConfig } = require('./lib/config.cjs');
const { DEFAULT_CHANNELS, parseReviewMetrics } = require('./lib/channels.cjs');

loadDotEnv();
process.chdir(__dirname);

const cfg = getConfig();
const childEnv = {
  ...process.env,
  OPENCLAW_HOME: cfg.openclawHome,
  OPENCLAW_STATE_DIR: cfg.stateDir,
  OPENCLAW_CONFIG_PATH: cfg.openclawConfigPath,
  OLLAMA_HOST: cfg.ollamaHost,
  OLLAMA_NO_CLOUD: '1',
  CUDA_VISIBLE_DEVICES: '-1',
  OLLAMA_NUM_PARALLEL: '1',
  OLLAMA_KEEP_ALIVE: '1m',
};

let ollamaChild = null;

async function fetchTags() {
  try {
    const res = await fetch(`${cfg.ollamaHost}/api/tags`, {
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const body = await res.json();
    return Array.isArray(body.models) ? body.models : null;
  } catch {
    return null;
  }
}

function loadOpenClawConfig() {
  if (!fs.existsSync(cfg.openclawConfigPath)) {
    throw new Error(
      `Missing OpenClaw config at ${cfg.openclawConfigPath}. Copy openclaw.example.json to openclaw.json first.`
    );
  }
  const parsed = JSON.parse(fs.readFileSync(cfg.openclawConfigPath, 'utf8'));
  parsed.agents = parsed.agents || {};
  parsed.agents.defaults = parsed.agents.defaults || {};
  parsed.agents.defaults.workspace = cfg.briefsDir;
  parsed.models = parsed.models || {};
  parsed.models.providers = parsed.models.providers || {};
  parsed.models.providers.ollama = parsed.models.providers.ollama || {};
  parsed.models.providers.ollama.baseUrl = cfg.ollamaHost;
  parsed.models.providers.ollama.apiKey =
    process.env.OLLAMA_API_KEY || parsed.models.providers.ollama.apiKey || cfg.ollamaApiKey;
  return parsed;
}

function buildPrompt(argv) {
  if (argv.includes('--dispatch')) {
    return (
      'The operator has approved the video rendering job. The launcher has already validated the storyboard. ' +
      'Request the approved video rendering job by replying with exactly this single line: DISPATCH_PREVIEW_01. ' +
      'Do not analyze invoices, perform calculations, ask questions, or use tools.'
    );
  }

  if (argv.includes('--review')) {
    const primaryReview = path.join(cfg.briefsDir, 'SceneLoom-review.json');
    const legacyReview = path.join(cfg.briefsDir, 'CreatorOS-review.json');
    const reviewFile = fs.existsSync(primaryReview) ? primaryReview : legacyReview;
    const data = argv.includes('--sample')
      ? {
          channels: DEFAULT_CHANNELS.map((c) => ({
            name: c.name,
            views: 0,
            orders: 0,
            visits: 0,
            revenue: 0,
          })),
        }
      : JSON.parse(fs.readFileSync(reviewFile, 'utf8'));

    const metrics = parseReviewMetrics(data);
    console.table(metrics);

    if (!metrics.some((m) => m.views > 0)) {
      console.log('Insufficient data. Record published video views before comparing channels.');
      return null;
    }

    console.log('AI suggestions only. Verify against the table above.');
    const agentsMd = path.join(cfg.briefsDir, 'AGENTS.md');
    if (!fs.existsSync(agentsMd)) {
      throw new Error(`Missing AGENTS.md in ${cfg.briefsDir}. Copy from templates/briefs/AGENTS.md.`);
    }

    return (
      fs.readFileSync(agentsMd, 'utf8') +
      '\nThe export is provided inline. Do not call tools. Use channel names. ' +
      'If all views are zero, report insufficient data. ' +
      JSON.stringify(metrics)
    );
  }

  return 'Respond with exactly SCENELOOM_READY. Do not use any tools.';
}

async function runDirectOllama(prompt) {
  console.log('Using Ollama directly (OpenClaw offline)');
  const response = await fetch(`${cfg.ollamaHost}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: cfg.ollamaModel,
      prompt,
      stream: false,
      keep_alive: 0,
      options: {
        num_thread: 4,
        num_gpu: 0,
        num_ctx: 4096,
        num_predict: 384,
        temperature: 0,
      },
    }),
    signal: AbortSignal.timeout(120000),
  });
  const answer = await response.json();
  if (!answer.response?.trim()) {
    throw new Error(answer.error || 'Empty response from Ollama.');
  }
  console.log(answer.response);
}

async function ensureOllamaModel() {
  let models = await fetchTags();
  if (!models) {
    fs.mkdirSync(cfg.stateDir, { recursive: true });
    console.log('Starting local Ollama...');
    const logFd = fs.openSync(path.join(cfg.stateDir, 'serve.log'), 'a');
    const defaultModels = path.join(os.homedir(), '.ollama', 'models');
    ollamaChild = cp.spawn(cfg.ollamaBin, ['serve'], {
      windowsHide: true,
      env: {
        ...childEnv,
        OLLAMA_MODELS: process.env.OLLAMA_MODELS || defaultModels,
        HOME: cfg.stateDir,
        USERPROFILE: cfg.stateDir,
      },
      stdio: ['ignore', logFd, logFd],
    });
    for (let i = 0; i < 45 && !models && ollamaChild.exitCode === null; i++) {
      await new Promise((r) => setTimeout(r, 900));
      models = await fetchTags();
    }
  }
  const found = models?.some((m) => String(m.name || '').toLowerCase() === cfg.ollamaModel.toLowerCase());
  if (!found) {
    throw new Error(
      `Local model unavailable (${cfg.ollamaModel}). Start Ollama and pull the model, or check .state/serve.log`
    );
  }
  console.log('Local model found');
}

async function main() {
  const argv = process.argv.slice(2);
  const directMode = argv.includes('--direct');
  const sampleMode = argv.includes('--sample');
  const probeMode = argv.includes('--probe');

  if (sampleMode && !directMode) {
    throw new Error('Use --direct with --sample.');
  }

  // Validate/prepare prompt before attempting to start Ollama if reviewing zero-view data.
  const prompt = buildPrompt(argv);
  if (prompt === null) return;

  await ensureOllamaModel();

  if (directMode) {
    return runDirectOllama(prompt);
  }

  if (!fs.existsSync(cfg.openclawBin)) {
    throw new Error(
      'Optional OpenClaw package is not installed. Run "npm install openclaw" or use "--direct" for Ollama.'
    );
  }

  const openclawCfg = loadOpenClawConfig();
  const workspace = argv.includes('--dispatch') ? cfg.dispatchDir : cfg.briefsDir;
  const args = [
    cfg.openclawBin,
    'agent',
    'exec',
    '--isolated',
    '--config-override',
    JSON.stringify(openclawCfg),
    '--cwd',
    workspace,
    '--model',
    `ollama/${cfg.ollamaModel}`,
    '--local-model-lean',
    '--timeout',
    '120',
    prompt,
  ];

  console.log('Waiting for OpenClaw (up to 5 minutes)...');
  const result = cp.spawnSync(process.execPath, args, {
    env: {
      ...childEnv,
      LOCALAPPDATA: cfg.stateDir,
      USERPROFILE: cfg.stateDir,
      HOME: cfg.stateDir,
    },
    stdio: 'inherit',
    timeout: 300000,
    windowsHide: true,
  });

  if (result.error || result.status !== 0) {
    console.error('OpenClaw stopped:', result.error?.message || result.signal || `exit ${result.status}`);
    if (probeMode) {
      throw new Error('Connection test failed. Direct Ollama fallback disabled for this probe.');
    }
    return runDirectOllama(prompt);
  }
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    })
    .finally(() => {
      if (ollamaChild && ollamaChild.exitCode === null) ollamaChild.kill();
    });
}

module.exports = { buildPrompt };
