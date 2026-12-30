'use strict';

const fs = require('node:fs');
const cp = require('node:child_process');
const path = require('node:path');
const util = require('node:util');
const { loadDotEnv, getConfig } = require('./lib/config.cjs');
const { extractHtml, validateComposition } = require('./lib/html-guard.cjs');

loadDotEnv();
process.chdir(__dirname);

const cfg = getConfig();

// Strip cloud API keys to prevent accidental paid API usage.
const safeEnv = { ...process.env };
delete safeEnv.GEMINI_API_KEY;
delete safeEnv.GOOGLE_API_KEY;

function validateStoryboard(text) {
  const amounts = [...text.matchAll(/\$([\d,]+)/g)].map((m) => Number(m[1].replaceAll(',', '')));
  const hasFacts = [1000, 400, 600].every((n) => amounts.includes(n)) && 400 + 600 === 1000;
  const hasBrand = text.includes('Fictional Cashflow Desk example');
  const hasFinalBeat = /5\.5[-–]8\.0s/.test(text);
  if (!hasFacts || !hasBrand || !hasFinalBeat) {
    throw new Error('Saved storyboard does not match the approved demo template.');
  }
}

function isReadyResponse(output) {
  const lastLine = util.stripVTControlCharacters(output).split(/\r?\n/).at(-1).trim();
  return (lastLine === 'SCENELOOM_READY' || lastLine === 'CREATOROS_READY') && !output.includes('Using Ollama directly');
}

function runCommand(bin, args, cwd, timeout) {
  const r = cp.spawnSync(bin, args, {
    env: safeEnv,
    cwd,
    timeout,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
    windowsHide: true,
    maxBuffer: 4_000_000,
  });
  if (r.error || r.status !== 0) {
    throw new Error(r.error?.message || `${bin} exited ${r.status}`);
  }
  return r.stdout.trim();
}

function generateWithAgy(jobDir, prompt) {
  const r = cp.spawnSync(
    cfg.agyBin,
    ['--mode', 'plan', '--sandbox', '--print-timeout', '180s', '--print', prompt],
    {
      env: safeEnv,
      cwd: jobDir,
      timeout: 205000,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      maxBuffer: 1_000_000,
    }
  );
  fs.writeFileSync(path.join(jobDir, 'antigravity.log'), `${r.stdout || ''}\n${r.stderr || ''}`);
  if (r.error || r.status !== 0) {
    throw new Error(`Generator source request failed. Review antigravity.log in ${jobDir}`);
  }
  if (!r.stdout?.trim()) {
    throw new Error(`Generator returned no source. Review antigravity.log in ${jobDir}`);
  }
  return extractHtml(r.stdout);
}

function buildGeneratorPrompt(storyboardText) {
  return (
    'Use NO tools, terminal commands, or file writes. Return only one complete self-contained HTML document, ' +
    'from <!doctype html> to </html>, not a plan. You are the animation creator. CreatorOS will save and render ' +
    'your returned source. Design an original polished finance animation using HTML Canvas 2D and inline CSS/JS only ' +
    '(no SVG namespaces, external URLs, libraries, imports, audio, or network calls). Use a plain <head> tag. ' +
    'Root must have data-composition-id="main" data-start="0" data-duration="8" data-width="540" data-height="960" ' +
    'data-fps="30". Canvas is 540x960 and has class="clip" data-start="0" data-duration="8" data-track-index="0". ' +
    "Implement deterministic renderAt(t), all drawing based solely on t; set " +
    "window.__timelines={main:{_duration:8,time:()=>0,duration:()=>8,seek:renderAt,pause(){},play(){}}}; " +
    "window.addEventListener('hf-seek',e=>renderAt(e.detail.time)); renderAt(0);. " +
    'No requestAnimationFrame or timers. Original modern stick figure, expressive poses, clear readable numbers, ' +
    'premium contrasting colors, animate wallet, invoices, bank, clock and transitions. Draw all text with canvas; ' +
    'no emoji. Keep text inside frame. Use only approved financial facts and legible captions; no investment claims. ' +
    `Storyboard data: ${JSON.stringify(storyboardText)}`
  );
}

async function main() {
  const argv = process.argv.slice(2);
  const draft = fs.readFileSync(cfg.storyboardPath, 'utf8');

  if (argv.includes('--test')) {
    if (
      !isReadyResponse('CREATOROS_READY') ||
      isReadyResponse('HOLD') ||
      isReadyResponse('Using Ollama directly\nCREATOROS_READY')
    ) {
      throw new Error('Readiness check failed.');
    }
    validateStoryboard(draft);
    let rejected = false;
    try {
      validateStoryboard('unapproved storyboard');
    } catch {
      rejected = true;
    }
    if (!rejected) throw new Error('Storyboard validation failed.');

    const sampleHtml = fs.readFileSync(cfg.sampleCompositionPath, 'utf8');
    const validatedSample = validateComposition(sampleHtml);
    if (!validatedSample.html.includes('Content-Security-Policy')) {
      throw new Error('Sample composition CSP injection failed.');
    }

    if (cfg.savedHtmlLog && fs.existsSync(cfg.savedHtmlLog)) {
      extractHtml(fs.readFileSync(cfg.savedHtmlLog, 'utf8'));
      console.log('Configured saved HTML log passed validation.');
    }
    console.log('Offline dispatch checks passed');
    return;
  }

  validateStoryboard(draft);

  const useSample = argv.includes('--sample');
  const reuseSaved = argv.includes('--resume-saved');
  const resumeRender = argv.includes('--resume-render');

  if (!useSample && !reuseSaved) {
    runCommand(cfg.agyBin, ['login', '--status'], cfg.studioDir, 25000);
  }
  console.log('Storyboard verified: 400 + 600 = 1000.');

  if (useSample) {
    console.log('Using bundled offline sample composition (no model requests, no paid APIs).');
  } else if (reuseSaved) {
    if (!cfg.savedHtmlLog || !fs.existsSync(cfg.savedHtmlLog)) {
      throw new Error('Set CREATOROS_SAVED_HTML_LOG to a saved generator output file to use --resume-saved.');
    }
    console.log('Reusing saved HTML animation. No model requests.');
  } else if (resumeRender) {
    console.log('Resuming after a verified OpenClaw connection. Invoking configured generator.');
  } else {
    console.log('Testing OpenClaw readiness before starting the approved job...');
    const order = runCommand(process.execPath, ['local-agent.cjs', '--probe'], __dirname, 450000);
    console.log(order);
    if (!isReadyResponse(order)) {
      throw new Error('OpenClaw readiness test did not return SCENELOOM_READY.');
    }
  }

  fs.mkdirSync(path.join(cfg.studioDir, 'animations'), { recursive: true });
  const jobDir = fs.mkdtempSync(path.join(cfg.studioDir, 'animations', 'preview-'));
  const output = path.join(jobDir, 'preview.mp4');

  const html = useSample
    ? extractHtml(fs.readFileSync(cfg.sampleCompositionPath, 'utf8'))
    : reuseSaved
      ? extractHtml(fs.readFileSync(cfg.savedHtmlLog, 'utf8'))
      : generateWithAgy(jobDir, buildGeneratorPrompt(draft));

  fs.writeFileSync(path.join(jobDir, 'index.html'), html);
  fs.writeFileSync(
    path.join(jobDir, 'hyperframes.json'),
    JSON.stringify({ version: 1, composition: { id: 'main', width: 540, height: 960, fps: 30, duration: 8 } }, null, 2)
  );

  if (!fs.existsSync(cfg.hyperframesCli)) {
    console.log(`Validated HTML composition saved to ${path.join(jobDir, 'index.html')}.`);
    console.log(
      `Local HyperFrames CLI not found (${cfg.hyperframesCli}). Open index.html in a browser to preview, or set CREATOROS_HYPERFRAMES_CLI to render MP4.`
    );
    return;
  }

  console.log('Source saved. Running installed HyperFrames renderer with one worker.');
  const rawMp4 = path.join(jobDir, 'silent.mp4');
  const renderResult = cp.spawnSync(
    process.execPath,
    [cfg.hyperframesCli, 'render', '--output', rawMp4, '--fps', '30', '--quality', 'draft', '--workers', '1'],
    { env: safeEnv, cwd: jobDir, timeout: 300000, stdio: 'inherit', windowsHide: true }
  );
  if (renderResult.error || renderResult.status !== 0 || !fs.existsSync(rawMp4)) {
    throw new Error(`HyperFrames did not complete the render. Source preserved in ${jobDir}`);
  }

  if (process.platform !== 'win32') {
    console.log(`Local System.Speech narration is Windows-only. Silent video saved at ${rawMp4}`);
    return;
  }

  console.log('Adding local Windows narration (prototype only, no paid API).');
  runCommand(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      "Add-Type -AssemblyName System.Speech; $v=New-Object System.Speech.Synthesis.SpeechSynthesizer; " +
        "$v.Rate=2; $v.SetOutputToWaveFile((Join-Path (Get-Location) 'narration.wav')); " +
        "$v.Speak('I billed a thousand. Where is my money? Billing is not collecting. Track what hits your bank.'); " +
        '$v.SetOutputToNull(); $v.Dispose()',
    ],
    jobDir,
    45000
  );

  const voice = path.join(jobDir, 'narration.wav');
  const duration = Number(
    runCommand(
      cfg.ffprobeBin,
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', voice],
      jobDir,
      30000
    )
  );
  if (!Number.isFinite(duration) || duration <= 0 || duration > 15) {
    throw new Error('Draft narration failed duration validation.');
  }

  const tempo = Math.max(1, duration / 7.8);
  runCommand(
    cfg.ffmpegBin,
    [
      '-v', 'error', '-n', '-i', rawMp4, '-i', voice,
      '-map', '0:v:0', '-map', '1:a:0',
      '-af', `atempo=${tempo.toFixed(4)},apad`,
      '-c:v', 'copy', '-c:a', 'aac', '-ar', '48000', '-t', '8',
      output,
    ],
    jobDir,
    60000
  );

  const info = JSON.parse(
    runCommand(cfg.ffprobeBin, ['-v', 'error', '-show_streams', '-of', 'json', output], jobDir, 30000)
  );
  const videoOk = info.streams.some(
    (s) => s.width === 540 && s.height === 960 && Math.abs(Number(s.duration) - 8) < 0.15 && Number(s.nb_frames) === 240
  );
  const audioOk = info.streams.some((s) => s.codec_type === 'audio');
  if (!videoOk || !audioOk) {
    throw new Error('Preview failed media checks.');
  }

  runCommand(cfg.ffmpegBin, ['-v', 'error', '-xerror', '-i', output, '-f', 'null', '-'], jobDir, 60000);
  console.log(`Preview verified: ${output}`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}

module.exports = { validateStoryboard, isReadyResponse, extractHtml };
