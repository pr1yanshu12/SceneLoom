'use strict';

const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const store = {};
const nodes = {};

function launch() {
  const document = {
    querySelectorAll: () => Array.from({ length: 4 }, () => ({ checked: true })),
    querySelector: (k) =>
      (nodes[k] ??= {
        files: [],
        readyState: 0,
        value: 'New Demo Channel',
        querySelector: () => ({}),
        close() {},
        showModal() {},
        stage: { value: 5 },
        when: {},
      }),
  };
  const ctx = vm.createContext({
    document,
    structuredClone,
    console,
    confirm: () => true,
    setTimeout: () => 0,
    clearTimeout,
    localStorage: {
      getItem: (k) => store[k],
      setItem: (k, v) => {
        store[k] = v;
      },
    },
  });
  const html = fs.readFileSync('SceneLoom-Offline.html', 'utf8');
  assert(!html.includes('<script src="/app.js">') && !html.includes('<script src="/art.js">'), 'Dangling external script tag in offline bundle');
  const script = html.split('<script>')[1].split('</script>')[0];
  vm.runInContext(script, ctx);
  return (code) => vm.runInContext(code, ctx);
}

(async () => {
  let run = launch();
  await new Promise(setImmediate);
  assert(nodes.section.innerHTML.includes('One character'));

  // Edit & persist video
  run('edit(1)');
  assert(nodes.dialog.innerHTML.includes('Save video'));
  await run(
    'let next = structuredClone(db); Object.assign(next.videos[1], { stage: 5, views: 900, visits: 10, orders: 1, revenue: 29 }); commit(next)'
  );

  // Reload & verify analytics filtering
  run = launch();
  await new Promise(setImmediate);
  run('page = 3; ch = 1; draw()');
  assert(nodes.section.innerHTML.includes('$29'));
  assert(nodes.section.innerHTML.includes('10%'));
  run('ch = 0; draw()');
  assert(!nodes.section.innerHTML.includes('$29'));

  // Dynamic channels: add a 7th channel, persist, reload
  await run(
    'let withCh = structuredClone(db); withCh.channels.push({ name: "Lab Seven", stage: "To create", color: "#67d4e6" }); commit(withCh)'
  );
  run = launch();
  await new Promise(setImmediate);
  assert.equal(run('db.channels.length'), 7);
  run('page = 4; draw()');
  assert(nodes.section.innerHTML.includes('Lab Seven'));
  assert(nodes.section.innerHTML.includes('7/20'));

  // Review checklist, breakout detection, night plan, queue
  await assert.rejects(run("connectReview($('form'), blank())({ stage: 3 })"), /playable/);
  assert(run("winners([100,100,100,600].map(firstDay => ({ ...blank(), stage: 5, firstDay }))).includes('Breakout')"));
  assert(!run("nightPlan(rows()).includes('One character')"));
  assert(run("queue([{ ...blank(), title: 'test preview', stage: 2 }]).includes('test preview')"));

  // Render all 7 views
  for (let i = 0; i < 7; i++) {
    run(`page = ${i}; draw()`);
  }

  console.log(
    'Passed offline save, reload, dynamic channels (6→7), analytics, filtering, 7 pages, preview checks, outliers, queue and night plan'
  );
})();
