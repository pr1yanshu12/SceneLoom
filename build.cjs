'use strict';

const fs = require('node:fs');
const path = require('node:path');

const STUDIO_DIR = path.join(__dirname, 'studio');
const OUT_FILE = path.join(__dirname, 'SceneLoom-Offline.html');

const readStudio = (name) => fs.readFileSync(path.join(STUDIO_DIR, name), 'utf8');

const offlineShim = `
const localKey = 'SceneLoom.workspace.v1';
const legacyLocalKey = 'CreatorOS.workspace.v1';
async function fetch(url, opts) {
  let current = JSON.parse(localStorage.getItem(localKey) || localStorage.getItem(legacyLocalKey) || 'null');
  let value = current;
  if (opts) {
    const obj = JSON.parse(opts.body);
    if (url === '/brief') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
      a.download = 'SceneLoom-review.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      value = true;
    } else {
      if (obj.rev !== (current?.rev || 0)) {
        return { ok: false, status: 409 };
      }
      value = ++obj.rev;
      localStorage.setItem(localKey, JSON.stringify(obj));
    }
  }
  return { ok: true, json: async () => value };
}
`;

function buildOfflineHtml() {
  const indexHtml = readStudio('index.html');
  const styleCss = readStudio('style.css');
  const artJs = readStudio('art.js');
  const appJs = readStudio('app.js')
    .replace('Review file saved in SceneLoom / briefs', 'Review file downloaded')
    .replace('Local workspace', 'Offline demo')
    .replace('Private · On this device', 'Saved in this browser')
    .replace('writes aggregate metrics to briefs/', 'downloads ')
    .replace('Edits are stored locally.', 'Offline edits stay in this browser, separate from the local server.');

  return indexHtml
    .replace('<link rel="stylesheet" href="/style.css">', () => `<style>\n${styleCss}\n</style>`)
    .replace(/<script src="\/art\.js"><\/script>\s*<script src="\/app\.js"><\/script>/, () => `<script>\n${offlineShim}\n${artJs}\n${appJs}\n</script>`);
}

if (require.main === module) {
  const html = buildOfflineHtml();
  fs.writeFileSync(OUT_FILE, html, 'utf8');
  console.log(`Built ${path.basename(OUT_FILE)} (${Buffer.byteLength(html, 'utf8')} bytes)`);
}

module.exports = { buildOfflineHtml };
