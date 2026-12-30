'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const { validateComposition, extractHtml, STRICT_CSP } = require('../lib/html-guard.cjs');

const ROOT = path.resolve(__dirname, '..');
const VALID_FIXTURE =
  '<!doctype html><html><head><title>Fixture</title></head>' +
  '<body data-composition-id="main" data-width="540" data-height="960" data-duration="8">' +
  '<canvas id="c" width="540" height="960"></canvas>' +
  '<script>window.__timelines={};window.addEventListener("hf-seek",function(e){return e;});</script>' +
  '</body></html>';

function expectBlocked(label, payload) {
  let threw = false;
  try {
    validateComposition(payload);
  } catch {
    threw = true;
  }
  assert.equal(threw, true, `Expected payload to be BLOCKED: ${label}`);
}

// 1. Valid fixtures must pass and receive strict CSP.
const sampleHtml = fs.readFileSync(path.join(ROOT, 'templates', 'sample-composition.html'), 'utf8');
const sampleRes = validateComposition(sampleHtml);
assert(sampleRes.html.includes(STRICT_CSP), 'Sample composition must include injected CSP');
assert.equal(sampleRes.stats.scriptCount, 1);
assert.equal(sampleRes.stats.styleCount, 1);

const baseRes = validateComposition(VALID_FIXTURE);
assert(baseRes.html.includes('Content-Security-Policy'));
assert.equal(extractHtml(VALID_FIXTURE).includes('Content-Security-Policy'), true);

// 2. Wrap benign prose around one valid doc (allowed by extraction)
const wrapped = 'Here is your composition:\n' + VALID_FIXTURE + '\nDone.';
assert(extractHtml(wrapped).includes('data-composition-id="main"'));

// 3. Adversarial tag & attribute bypasses
const adversarialPayloads = [
  ['empty string', ''],
  ['non-string input', null],
  ['duplicate html docs', VALID_FIXTURE + VALID_FIXTURE],
  ['oversized doc', VALID_FIXTURE.replace('</body>', '<!--' + 'a'.repeat(100_500) + '--></body>')],
  ['null byte', VALID_FIXTURE.replace('Fixture', 'Fix\0ture')],
  ['external script src', VALID_FIXTURE.replace('<script>', '<script src="https://evil.example/x.js">')],
  ['script type attribute', VALID_FIXTURE.replace('<script>', '<script type="module">')],
  ['iframe tag', VALID_FIXTURE.replace('</body>', '<iframe src="about:blank"></iframe></body>')],
  ['svg onload', VALID_FIXTURE.replace('</body>', '<svg onload="alert(1)"></svg></body>')],
  ['img onerror', VALID_FIXTURE.replace('</body>', '<img src=x onerror=alert(1)></body>')],
  ['inline onclick uppercase', VALID_FIXTURE.replace('<canvas ', '<canvas OnClick="x()" ')],
  ['inline onanimationstart', VALID_FIXTURE.replace('<canvas ', '<canvas onanimationstart="x()" ')],
  ['duplicate attr bypass', VALID_FIXTURE.replace('<canvas ', '<canvas id="a" id="b" ')],
  ['base tag hijack', VALID_FIXTURE.replace('</head>', '<base href="https://evil.example/"></head>')],
  ['link stylesheet', VALID_FIXTURE.replace('</head>', '<link rel="stylesheet" href="https://evil.example/a.css"></head>')],
  ['form tag', VALID_FIXTURE.replace('</body>', '<form action="https://evil.example"></form></body>')],
  ['meta refresh', VALID_FIXTURE.replace('</head>', '<meta http-equiv="refresh" content="0;url=https://evil.example"></head>')],
  ['entity-encoded javascript scheme', VALID_FIXTURE.replace('<div', '<div').replace('<canvas ', '<canvas style="background:&#106;avascript&#58;alert(1)" ')],
  ['conditional IE comment', VALID_FIXTURE.replace('</head>', '<!--[if IE]><script></script><![endif]--></head>')],
  ['comment with embedded tags', VALID_FIXTURE.replace('</head>', '<!--<script>alert(1)</script>--></head>')],
  ['attribute on closing tag', VALID_FIXTURE.replace('</canvas>', '</canvas foo="bar">')],
  ['attribute on plain head', VALID_FIXTURE.replace('<head>', '<head id="x">')],
  ['unclosed quote in attr', VALID_FIXTURE.replace('id="c"', 'id="c')],
  ['backtick in unquoted attr', VALID_FIXTURE.replace('id="c"', 'id=`x`')],
  ['style tag url()', VALID_FIXTURE.replace('</head>', '<style>body{background:url(https://evil.example/a.png)}</style></head>')],
  ['style tag @import', VALID_FIXTURE.replace('</head>', '<style>@import "evil.css";</style></head>')],
  ['style tag css escape', VALID_FIXTURE.replace('</head>', '<style>body{background:\\75rl(x)}</style></head>')],
  ['style attr url()', VALID_FIXTURE.replace('<canvas ', '<canvas style="background:url(data:image/png;base64,AA)" ')],
  ['style attr expression', VALID_FIXTURE.replace('<canvas ', '<canvas style="width:expression(1)" ')],
  ['style tag with attribute', VALID_FIXTURE.replace('</head>', '<style media="all">body{}</style></head>')],
  ['nested disallowed mathml', VALID_FIXTURE.replace('</body>', '<math><mtext></mtext></math></body>')],
  ['template tag smuggling', VALID_FIXTURE.replace('</body>', '<template><div></div></template></body>')],
];

for (const [label, payload] of adversarialPayloads) {
  expectBlocked(label, payload);
}

// 4. Adversarial JavaScript obfuscation & sandbox-escape attempts
const adversarialScripts = [
  'fetch("https://evil.example")',
  'new XMLHttpRequest()',
  'new WebSocket("wss://evil.example")',
  'new EventSource("/sse")',
  'navigator.sendBeacon("/x")',
  'eval("1+1")',
  'new Function("return 1")()',
  '({}).constructor.constructor("return 1")()',
  'window["fe" + "tch"]("/secret")',
  'self["ev" + "al"]("1")',
  'globalThis["Function"]("1")',
  'const f = \\u0065val; f("1");',
  'const s = "\\x68ttp://evil.example";',
  'String.fromCharCode(102,101,116,99,104)',
  'atob("YWxlcnQoMSk=")',
  'import("https://evil.example/m.js")',
  'importScripts("x.js")',
  'require("node:fs")',
  'process.exit(0)',
  'new Worker("w.js")',
  'localStorage.getItem("k")',
  'document.cookie',
  'document.write("hi")',
  'document.body.innerHTML = "x"',
  'document.createElement("script")',
  'setTimeout("alert(1)", 0)',
  'requestAnimationFrame(function(){})',
  'location = "https://evil.example"',
  'Reflect.get(window, "x")',
  'new Proxy({}, {})',
  'const bad = "data:text/html,<p>x</p>";',
  'const bad2 = "https://evil.example";',
  'const bad3 = "http://127.0.0.1:4317/data";',
  'const bad4 = "file:///etc/passwd";',
  'with (window) {}',
  'const zeroWidth = "a\u200Bb";',
  'const badSyntax = {{{;',
];

for (const js of adversarialScripts) {
  const payload = VALID_FIXTURE.replace(
    'return e;',
    `return e;});${js};window.addEventListener("x",function(){`
  );
  expectBlocked(`script:${js.slice(0, 32)}`, payload);
}

// 5. Missing required composition markers
for (const flag of [
  'data-composition-id="main"',
  'data-width="540"',
  'data-height="960"',
  'data-duration="8"',
  'hf-seek',
  '__timelines',
]) {
  expectBlocked(`missing:${flag}`, VALID_FIXTURE.replace(flag, 'data-removed="1"'));
}

// 6. Seeded deterministic fuzz testing (1,200 cases)
let seed = 0x5f3759df;
function nextRand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 0x100000000;
}
const pick = (arr) => arr[Math.floor(nextRand() * arr.length)];

const fuzzTags = [
  '<iframe src=x>',
  '<svg/onload=1>',
  '<img src=x onerror=1>',
  '<object data=x>',
  '<embed src=x>',
  '<link href=x>',
  '<base href=x>',
  '<form action=x>',
  '<video src=x>',
  '<audio src=x>',
  '<script src=x></script>',
  '<style>@import "x";</style>',
  '<meta http-equiv="refresh" content="0">',
  '<!-- <script> -->',
  '<div onclick="x">',
  '<canvas onmouseover="x">',
  '<p style="background:url(x)">',
];
const fuzzJs = [
  'fetch("/")',
  'eval("x")',
  'new Function("x")',
  'window["eval"]',
  'self["fetch"]',
  'constructor',
  '__proto__',
  'document.cookie',
  'localStorage',
  'require("fs")',
  'import("x")',
  '\\u0065val',
  '\\x61',
  'https://a.test',
  'javascript:1',
  'setInterval(1,1)',
  'requestAnimationFrame(1)',
  'process.env',
];

for (let i = 0; i < 600; i++) {
  const fuzzTag = pick(fuzzTags);
  const mutated = VALID_FIXTURE.replace(
    '</body>',
    `${' '.repeat(Math.floor(nextRand() * 3))}${fuzzTag}</body>`
  );
  expectBlocked(`fuzz-tag-${i}:${fuzzTag}`, mutated);
}

for (let i = 0; i < 600; i++) {
  const token = pick(fuzzJs);
  const prefix = nextRand() > 0.5 ? '/*x*/' : '';
  const mutated = VALID_FIXTURE.replace(
    '</script>',
    `${prefix}${token};</script>`
  );
  expectBlocked(`fuzz-js-${i}:${token}`, mutated);
}

// 7. CLI check (pass & fail, JSON output)
const cliOk = cp.spawnSync(
  process.execPath,
  [path.join(ROOT, 'lib', 'html-guard.cjs'), path.join(ROOT, 'templates', 'sample-composition.html'), '--json'],
  { encoding: 'utf8' }
);
assert.equal(cliOk.status, 0, cliOk.stderr);
const parsedOk = JSON.parse(cliOk.stdout);
assert.equal(parsedOk.ok, true);
assert(parsedOk.note.includes('not a complete security sandbox'));

const cliFail = cp.spawnSync(
  process.execPath,
  [path.join(ROOT, 'lib', 'html-guard.cjs'), '--stdin', '--json'],
  { input: VALID_FIXTURE.replace('<script>', '<script src="https://evil.example/a.js">'), encoding: 'utf8' }
);
assert.equal(cliFail.status, 1);
assert.equal(JSON.parse(cliFail.stdout).ok, false);

// 8. Standalone portability test (copy html-guard.cjs alone into an empty temp dir)
const os = require('node:os');
const soloDir = fs.mkdtempSync(path.join(os.tmpdir(), 'creatoros-guard-solo-'));
try {
  const soloScript = path.join(soloDir, 'html-guard.cjs');
  fs.copyFileSync(path.join(ROOT, 'lib', 'html-guard.cjs'), soloScript);
  const soloRun = cp.spawnSync(
    process.execPath,
    [soloScript, path.join(ROOT, 'templates', 'sample-composition.html'), '--format=github'],
    { cwd: soloDir, encoding: 'utf8' }
  );
  assert.equal(soloRun.status, 0, soloRun.stderr);
  assert(soloRun.stdout.includes('::notice '));
} finally {
  fs.rmSync(soloDir, { recursive: true, force: true });
}

console.log(
  `HTML Guard tests passed: 2 valid fixtures, ${adversarialPayloads.length} adversarial HTML, ` +
    `${adversarialScripts.length} adversarial JS, 6 marker checks, 1200 seeded fuzz cases, 2 CLI checks, 1 standalone copy check`
);
