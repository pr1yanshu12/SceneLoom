'use strict';

/**
 * Build an explicitly allowlisted static site in dist-pages/ for GitHub Pages.
 * Reuses the real buildOfflineHtml() Studio bundle — zero fake UI, zero npm deps.
 */

const fs = require('node:fs');
const path = require('node:path');
const { buildOfflineHtml } = require('../build.cjs');
const { validateComposition } = require('../lib/html-guard.cjs');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'dist-pages');

const ALLOWED_OUTPUTS = new Set([
  'index.html',
  'studio.html',
  'sample-composition.html',
  'sample-raw.html',
  'demo-preview.mp4',
  'demo-poster.webp',
  '.nojekyll',
]);

function buildDemoSeedScript() {
  return `
(function seedPagesDemo() {
  const KEY = 'SceneLoom.workspace.v1';
  const LEGACY = 'CreatorOS.workspace.v1';
  if (localStorage.getItem(KEY) || localStorage.getItem(LEGACY)) return;
  const now = new Date();
  const isoDate = (offsetDays) => {
    const d = new Date(now.getTime() + offsetDays * 86400000);
    return d.toISOString().slice(0, 10);
  };
  const colors = ['#b69aff', '#78dfb1', '#80baff', '#ffaf7d', '#f58ea5', '#f5d275'];
  const demo = {
    rev: 1,
    channels: [
      { name: 'Visual Lab', stage: 'Existing', color: colors[0] },
      { name: 'Cashflow Desk', stage: 'Existing', color: colors[1] },
      { name: 'Midnight Tales', stage: 'Existing', color: colors[2] },
      { name: 'Cartoon Shorts', stage: 'To create', color: colors[3] },
      { name: 'Focus Clips', stage: 'To create', color: colors[4] },
      { name: 'Quiet Loops', stage: 'To create', color: colors[5] },
    ],
    videos: [
      {
        channel: 1,
        title: 'Billing is not collecting (fictional sample)',
        stage: 2,
        format: 'Short',
        when: isoDate(1) + 'T18:00',
        notes: 'Fictional demo entry. Pairs with the bundled 8s Canvas 2D sample composition.',
        firstDay: 0,
        views: 0,
        visits: 0,
        orders: 0,
        revenue: 0,
        platform: 'YouTube',
        checked: [true, true, true, false],
        feedback: '',
        sample: false,
      },
      {
        channel: 0,
        title: 'One character, five storyboard angles',
        stage: 1,
        format: 'Short',
        when: isoDate(0) + 'T21:00',
        notes: 'Fictional draft task. Show the reference sheet first, then framing notes.',
        firstDay: 0,
        views: 0,
        visits: 0,
        orders: 0,
        revenue: 0,
        platform: 'YouTube',
        sample: false,
      },
      {
        channel: 2,
        title: 'The missing poster with my face on it',
        stage: 3,
        format: 'Short',
        when: isoDate(3) + 'T20:00',
        notes: 'Fictional approved starter idea awaiting schedule confirmation.',
        firstDay: 0,
        views: 0,
        visits: 0,
        orders: 0,
        revenue: 0,
        platform: 'YouTube',
        checked: [true, true, true, true],
        sample: true,
      },
      {
        channel: 1,
        title: 'Cash vs invoice timing (demo metric)',
        stage: 5,
        format: 'Short',
        when: isoDate(-2) + 'T17:00',
        notes: 'Fictional published sample so Analytics shows a preliminary 5x breakout calculation.',
        firstDay: 1200,
        views: 1200,
        visits: 42,
        orders: 3,
        revenue: 87,
        platform: 'YouTube',
        sample: true,
      },
      {
        channel: 1,
        title: 'Reading a receipt in 30 seconds (demo metric)',
        stage: 5,
        format: 'Short',
        when: isoDate(-5) + 'T17:00',
        notes: 'Fictional baseline sample for the first-24h median comparison.',
        firstDay: 200,
        views: 200,
        visits: 6,
        orders: 0,
        revenue: 0,
        platform: 'YouTube',
        sample: true,
      },
      {
        channel: 3,
        title: 'The cat who lost his shadow',
        stage: 1,
        format: 'Short',
        when: isoDate(1) + 'T14:00',
        notes: 'Fictional draft task for the Night plan export demo.',
        firstDay: 0,
        views: 0,
        visits: 0,
        orders: 0,
        revenue: 0,
        platform: 'YouTube',
        sample: false,
      },
      {
        channel: 5,
        title: 'A rainy evening in your childhood room',
        stage: 4,
        format: 'Long-form',
        when: isoDate(0) + 'T23:00',
        notes: 'Fictional scheduled entry. Loop rain against glass and warm lamplight.',
        firstDay: 0,
        views: 0,
        visits: 0,
        orders: 0,
        revenue: 0,
        platform: 'YouTube',
        checked: [true, true, true, true],
        sample: true,
      },
    ],
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(demo));
  } catch {}
})();
`;
}

const DEMO_BANNER_CSS = `
  .sl-demo-bar {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 1000;
    min-height: 44px;
    padding: 7px 14px;
    background: #1a1628;
    border-bottom: 1px solid #3c3157;
    color: #e9e2ff;
    font: 13px 'Segoe UI', system-ui, Arial, sans-serif;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }
  .sl-demo-bar strong { color: #cdb9ff; }
  .sl-demo-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .sl-demo-bar a, .sl-demo-bar button {
    font: 600 12px 'Segoe UI', system-ui, Arial, sans-serif;
    padding: 5px 11px;
    border-radius: 7px;
    border: 1px solid #4d3f70;
    background: #27203b;
    color: #f3eeff;
    text-decoration: none;
    cursor: pointer;
  }
  .sl-demo-bar a:hover, .sl-demo-bar button:hover { background: #372c54; }
  .sl-demo-bar button.reset { border-color: #6b3441; background: #341921; color: #ffccd6; }
  .sl-demo-bar button.reset:hover { background: #4a222e; }
  aside { top: 44px; height: calc(100vh - 44px); }
  main { padding-top: 70px !important; }
  @media (max-width: 900px) {
    .sl-demo-bar { position: sticky; font-size: 12px; }
    aside { position: static; top: auto; height: auto; }
    main { padding-top: 18px !important; }
  }
`;

const DEMO_BANNER_HTML = `
<div class="sl-demo-bar" role="region" aria-label="Browser demo controls">
  <span><strong>Interactive Browser Demo</strong> · Fictional workspace · Saved only in this browser (no backend, API keys, or AI invoked)</span>
  <span class="sl-demo-actions">
    <a href="./index.html">← Demo Home</a>
    <a href="./sample-composition.html">Canvas Sample</a>
    <button type="button" class="reset" id="slResetDemo">Reset demo data</button>
  </span>
</div>
`;

const DEMO_RESET_SCRIPT = `
document.getElementById('slResetDemo').addEventListener('click', () => {
  if (!confirm('Reset all browser demo edits back to the fictional starter workspace?')) return;
  try {
    localStorage.removeItem('SceneLoom.workspace.v1');
    localStorage.removeItem('CreatorOS.workspace.v1');
  } catch {}
  location.reload();
});
`;

function buildPages() {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // 1. Landing page
  fs.copyFileSync(path.join(ROOT, 'pages', 'index.html'), path.join(OUT_DIR, 'index.html'));

  // 2. Real offline Studio bundle + slim demo banner + fictional seed + reset button
  let studioHtml = buildOfflineHtml();
  studioHtml = studioHtml
    .replace('<title>SceneLoom • Studio</title>', '<title>SceneLoom • Interactive Browser Demo</title>\n  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 32 32\'%3E%3Crect width=\'32\' height=\'32\' rx=\'8\' fill=\'%23b99bff\'/%3E%3Cpath d=\'M7 22 14 10h7l-7 12H7M17 22l5-8\' fill=\'none\' stroke=\'%231c1030\' stroke-width=\'2.6\' stroke-linecap=\'round\' stroke-linejoin=\'round\'/%3E%3C/svg%3E">')
    .replace('</style>', () => `${DEMO_BANNER_CSS}\n</style>`)
    .replace('<body>', () => `<body>\n${DEMO_BANNER_HTML}`)
    .replace('<script>', () => `<script>\n${buildDemoSeedScript()}\n`)
    .replace('</script>', () => `\n${DEMO_RESET_SCRIPT}\n</script>`);
  fs.writeFileSync(path.join(OUT_DIR, 'studio.html'), studioHtml, 'utf8');

  // 3. Validate unmodified HyperFrames composition -> sample-raw.html (strict CSP intact)
  //    and wrap with responsive 9:16 30fps player -> sample-composition.html
  const sampleSrc = fs.readFileSync(path.join(ROOT, 'templates', 'sample-composition.html'), 'utf8');
  const validated = validateComposition(sampleSrc);
  fs.writeFileSync(path.join(OUT_DIR, 'sample-raw.html'), validated.html, 'utf8');
  fs.copyFileSync(path.join(ROOT, 'pages', 'sample-player.html'), path.join(OUT_DIR, 'sample-composition.html'));

  // 4. Copy optimized web preview video & lightweight WebP poster (no heavy GIF)
  const previewSrc = path.join(ROOT, 'pages', 'assets', 'demo-preview.mp4');
  const posterSrc = path.join(ROOT, 'pages', 'assets', 'demo-poster.webp');
  if (!fs.existsSync(previewSrc) || !fs.existsSync(posterSrc)) {
    throw new Error('Missing pages/assets/demo-preview.mp4 or pages/assets/demo-poster.webp');
  }
  const posterBytes = fs.statSync(posterSrc).size;
  if (posterBytes > 100 * 1024) {
    throw new Error(`Poster exceeds 100 KB budget: ${posterBytes} bytes`);
  }
  fs.copyFileSync(previewSrc, path.join(OUT_DIR, 'demo-preview.mp4'));
  fs.copyFileSync(posterSrc, path.join(OUT_DIR, 'demo-poster.webp'));

  // 5. Disable Jekyll on GitHub Pages
  fs.writeFileSync(path.join(OUT_DIR, '.nojekyll'), '', 'utf8');

  // Strict allowlist verification
  const entries = fs.readdirSync(OUT_DIR);
  for (const name of entries) {
    if (!ALLOWED_OUTPUTS.has(name)) {
      throw new Error(`Disallowed file in dist-pages/: ${name}`);
    }
  }
  const summary = entries.map((name) => ({
    name,
    bytes: fs.statSync(path.join(OUT_DIR, name)).size,
  }));
  console.log('Built dist-pages/ (allowlisted static files only):');
  for (const item of summary) {
    console.log(`  - ${item.name} (${item.bytes.toLocaleString('en-US')} bytes)`);
  }
  return summary;
}

if (require.main === module) {
  buildPages();
}

module.exports = { buildPages, OUT_DIR, ALLOWED_OUTPUTS };
