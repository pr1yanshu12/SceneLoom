const $ = (s) => document.querySelector(s);
const modal = $('dialog');
const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('"', '&quot;');

const defaultChannelNames = [
  'Visual Lab',
  'Cashflow Desk',
  'Midnight Tales',
  'Cartoon Shorts',
  'Focus Clips',
  'Quiet Loops',
];
const stages = ['Idea', 'In production', 'In review', 'Approved', 'Scheduled', 'Published'];
const channelStages = ['To create', 'Existing', 'Paused'];
const routes = ['Overview', 'Videos', 'Calendar', 'Analytics', 'Settings', 'Review', 'Night plan'];
const MAX_CHANNELS = 20;

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const tzLabel =
  new Date().toLocaleTimeString('en-US', { timeZoneName: 'short' }).split(' ').pop() || 'local';
const time = () => new Date().toLocaleString('sv-SE', { timeZone: tz }).slice(0, 16).replace(' ', 'T');
const today = time().slice(0, 10);

const blank = (channel = 0) => ({
  channel,
  title: '',
  stage: 0,
  format: 'Short',
  when: '',
  notes: '',
  views: 0,
  visits: 0,
  orders: 0,
  revenue: 0,
  platform: 'YouTube',
});

const initial = {
  rev: 0,
  channels: defaultChannelNames.map((name, i) => ({
    name,
    stage: i < 3 ? 'Existing' : 'To create',
    color: colors[i % colors.length],
  })),
  videos: [
    'One character, five different AI scenes',
    'How a $10K month turns into $300',
    'The missing poster with my face on it',
    'The cat who lost his shadow',
    'Nobody saw the first 100 tries',
    'A rainy evening in your childhood room',
  ].map((title, i) => ({
    ...blank(i),
    title,
    sample: true,
    notes: [
      'Show the five finished shots first. Reveal the character sheet and camera angles.',
      'Use a fictional example. Show $10,000 billed, $6,000 unpaid and $3,700 in cash expenses. Explain cash versus profit.',
      'Open on the poster. The disappearance date is tomorrow.',
      'The shadow walks out of the room before the cat wakes up.',
      'Show a wall of crossed-out sketches. End with the first completed drawing.',
      'Loop rain against glass, an old TV and warm lamplight.',
    ][i],
  })),
};

let db;
let page = 0;
let ch = -1;
let filter = -1;
let q = '';
let month = today.slice(0, 7);
let date = today;
let notice;

const channelList = () => db.channels || [];
const channelNames = () => channelList().map((c, i) => c.name || `Channel ${i + 1}`);
const channelColor = (i) => channelList()[i]?.color || colors[Math.abs(Number(i) || 0) % colors.length];
const channelLabel = (i) => esc(channelNames()[i] || `Channel ${i + 1}`);

const btn = (act, label, cls = '') =>
  `<button type="button" class="${cls}" data-action="${act}">${label}</button>`;
const avatar = (i) =>
  `<span class="avatar" style="--c:${channelColor(i)}">${icon(iconCycle[i % iconCycle.length])}</span>`;
const count = (v) => Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
const rows = () => db.videos.map((v, id) => ({ ...v, id })).filter((v) => ch < 0 || ch === v.channel);
const sum = (list, k) => list.reduce((a, v) => a + v[k], 0);
const fmt = (d) =>
  new Date(d + 'T12:00').toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
const options = (arr, idx) =>
  arr.map((n, i) => `<option value="${i}" ${i === idx ? 'selected' : ''}>${esc(n)}</option>`).join('');

function toast(t) {
  clearTimeout(notice);
  $('#toast').textContent = t;
  notice = setTimeout(() => {
    $('#toast').textContent = '';
  }, 3900);
}

async function post(url, d) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(d),
  });
  if (!r.ok) {
    throw Error(
      r.status === 409
        ? 'Changes in another tab. Refresh before editing.'
        : 'Save failed. Check the local server.'
    );
  }
  return r.json();
}

async function commit(next) {
  try {
    next.rev = await post('/data', next);
    db = next;
    if (ch >= db.channels.length) ch = -1;
    modal.close();
    draw();
    toast('Saved on this device');
  } catch (e) {
    toast(e.message);
    if (modal.open) $('#error').textContent = e.message;
  }
}

function list(vs) {
  return (
    vs
      .map((v) =>
        btn(
          'edit:' + v.id,
          `${art(v.channel, channelColor(v.channel))}` +
            `<span class="grow"><strong>${esc(v.title)}</strong>` +
            `<small><i style="background:${channelColor(v.channel)}"></i>${channelLabel(v.channel)} · ${esc(v.format)}` +
            `${v.sample ? ' · Starter' : ''}${v.when ? ' · ' + esc(v.when.replace('T', ' ')) : ''}</small></span>` +
            `<em class="s${v.stage}">${stages[v.stage]}</em>${icon('right')}`,
          'row'
        )
      )
      .join('') || '<p class="empty">No matching videos yet.</p>'
  );
}

function stats(vs) {
  const pub = vs.filter((v) => v.stage === 5);
  return (
    '<div class="stats">' +
    [
      ['stack', 'In production', vs.filter((v) => v.stage === 1).length, 1],
      ['check', 'In review', vs.filter((v) => v.stage === 2).length, 2],
      ['eye', 'Total views', count(sum(pub, 'views')), 6],
      ['money', 'Revenue', '$' + count(sum(pub, 'revenue')), 6],
    ]
      .map(([k, t, n, a], i) =>
        btn(
          'stat:' + a,
          `<span style="--c:${colors[[0, 3, 2, 1][i]]}">${icon(k)}${t}</span><b>${n}</b>`
        )
      )
      .join('') +
    '</div>'
  );
}

function plan(vs) {
  const next = vs
    .filter((v) => v.when && v.stage !== 5)
    .sort((a, b) => a.when.localeCompare(b.when))
    .slice(0, 4);
  return (
    `<article><h2>Upcoming ${btn('go:2', icon('calendar'), 'quiet')}</h2>` +
    (next
      .map((v) =>
        btn(
          'edit:' + v.id,
          `<small>${esc(v.when.replace('T', ' · '))} ${tzLabel}</small><strong>${esc(v.title)}</strong>`,
          'event'
        )
      )
      .join('') ||
      `<div class="empty">${icon('calendar')}<strong>No planned videos</strong>` +
        `Pick a date and time for your next video.<br>${btn('new', icon('plus') + ' Plan video', 'soft')}</div>`) +
    '</article>'
  );
}

function draw() {
  const vs = rows();
  const names = channelNames();
  $('aside').innerHTML =
    `<div class="brand">${icon('logo')}SceneLoom</div>` +
    `<nav>${routes
      .map((t, i) =>
        btn('go:' + i, icon(['home', 'film', 'calendar', 'chart', 'settings', 'check', 'moon'][i]) + t, page === i ? 'active' : '')
      )
      .join('')}</nav>` +
    `<div class="sub">CHANNELS</div>` +
    names.map((n, i) => btn('channel:' + i, avatar(i) + esc(n), ch === i ? 'active' : '')).join('') +
    `<footer><i></i> Local workspace<small>Private · On this device</small></footer>`;

  $('header').innerHTML =
    `<div class="grow"><small>${fmt(today)} · ${tzLabel}</small><h1>${routes[page]}</h1></div>` +
    (page === 4
      ? ''
      : `<select aria-label="Channel" id="channel"><option value="-1">All channels</option>${options(names, ch)}</select>` +
        btn('new', icon('plus') + ' New video', 'primary'));

  const samples = vs.some((v) => v.sample);
  $('section').innerHTML =
    page === 0
      ? stats(vs) +
        `<div class="grid"><article><h2>Video queue ${btn('go:1', 'View all ' + icon('arrow'), 'link')}</h2>` +
        list(vs.filter((v) => v.stage !== 5).slice(0, 6)) +
        `${samples ? '<p class="hint">Starter ideas are editable. Open one to make it yours.</p>' : ''}</article>` +
        `<div>${plan(vs)}<article class="night"><h2>${icon('moon')} Overnight brief</h2>` +
        `<p>11 PM – 7 AM ${tzLabel}</p>` +
        `<p>Prepare channel metrics for OpenClaw. Review only. No automatic posting.</p>` +
        `${btn('brief', 'Prepare brief ' + icon('arrow'), 'soft')}</article></div></div>`
      : page === 1
        ? `<article><h2><input id="search" placeholder="Search videos" aria-label="Search videos" value="${esc(q)}">` +
          `<select id="filter" aria-label="Stage"><option value="-1">All stages</option>${options(stages, filter)}</select></h2>` +
          `<div id="results"></div></article>`
        : page === 2
          ? calendar(vs)
          : page === 3
            ? analytics(vs) + winners(vs)
            : page === 5
              ? queue(vs)
              : page === 6
                ? nightPlan(vs)
                : settings();

  if (page === 1) results();
}

function results() {
  $('#results').innerHTML = list(
    rows().filter((v) => (filter < 0 || filter === v.stage) && v.title.toLowerCase().includes(q.toLowerCase()))
  );
}

function calendar(vs) {
  const start = new Date(month + '-01T12:00');
  const max = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  return (
    `<article><h2>${btn('month:-1', icon('left'))}` +
    start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) +
    `${btn('month:1', icon('right'))}</h2>` +
    `<div class="cal">${'Sun Mon Tue Wed Thu Fri Sat'
      .split(' ')
      .map((d) => '<small>' + d + '</small>')
      .join('')}${'<span></span>'.repeat(start.getDay())}` +
    Array.from({ length: max }, (_, i) => {
      const d = month + '-' + String(i + 1).padStart(2, '0');
      const dots = vs
        .filter((v) => v.when.startsWith(d))
        .slice(0, 5)
        .map((v) => `<i style="background:${channelColor(v.channel)}"></i>`)
        .join('');
      return btn('date:' + d, `${i + 1}<div>${dots}</div>`, date === d ? 'active' : '');
    }).join('') +
    `</div><h2>${fmt(date)}${btn('new', '+ Plan video', 'soft')}</h2>` +
    list(vs.filter((v) => v.when.startsWith(date)).sort((a, b) => a.when.localeCompare(b.when))) +
    `<p>Local planning only. Publish manually on each platform.</p></article>`
  );
}

function analytics(vs) {
  const pub = vs.filter((v) => v.stage === 5);
  const names = channelNames();
  return (
    stats(vs) +
    `<article><h2>Published performance</h2>` +
    `<p>Manual totals across published videos. Edit a video to log its results.</p>` +
    `<div class="scroll"><table><tr><th>Channel</th><th>Views</th><th>Visits</th><th>Orders</th><th>Conversion</th><th>Revenue</th></tr>` +
    names
      .map((n, i) => {
        if (ch >= 0 && ch !== i) return '';
        const l = pub.filter((v) => v.channel === i);
        const s = sum(l, 'visits');
        return `<tr><td>${esc(n)}</td><td>${count(sum(l, 'views'))}</td><td>${count(s)}</td><td>${sum(l, 'orders')}</td><td>${s ? count((sum(l, 'orders') * 100) / s) + '%' : '—'}</td><td>$${count(sum(l, 'revenue'))}</td></tr>`;
      })
      .join('') +
    `</table></div>${list(pub)}</article>`
  );
}

function settings() {
  const listChannels = channelList();
  return (
    `<article><h2>Channel setup (${listChannels.length}/${MAX_CHANNELS})</h2>` +
    `<p>Rename, pause, add, or remove channels. Workspaces support 1–${MAX_CHANNELS} channels.</p>` +
    listChannels
      .map(
        (c, i) =>
          `<div class="setup">${avatar(i)}` +
          `<input type="text" maxlength="60" aria-label="Channel name" data-channel-name="${i}" value="${esc(c.name)}">` +
          `<select aria-label="Channel stage" data-setup="${i}">${options(channelStages, Math.max(0, channelStages.indexOf(c.stage)))}</select>` +
          (listChannels.length > 1 ? btn('removeChannel:' + i, 'Remove', 'danger') : '') +
          `</div>`
      )
      .join('') +
    (listChannels.length < MAX_CHANNELS
      ? `<div class="add-channel"><input id="newChannelName" type="text" maxlength="60" placeholder="New channel name" aria-label="New channel name">` +
        btn('addChannel', icon('plus') + ' Add channel', 'soft') +
        `</div>`
      : '') +
    `</article>` +
    `<article><h2>Workspace data</h2>` +
    `<p>Edits are stored locally. Backups contain metadata only. Keep video files separately.</p>` +
    `${btn('backup', 'Download backup', 'soft')} ${btn('brief', 'Prepare OpenClaw brief', 'soft')}` +
    `<p>Preparing a brief writes aggregate metrics to briefs/SceneLoom-review.json. No agent is started.</p></article>`
  );
}

function edit(id) {
  const old = db.videos[id];
  const v = old || blank(Math.max(ch, 0));
  if (!old && page === 2) v.when = date + 'T12:00';
  const names = channelNames();

  modal.innerHTML =
    `<form><h2>${old ? 'Edit video' : 'New video'}${btn('close', icon('x'))}</h2>` +
    `<label>Video title<input name="title" value="${esc(v.title)}" required maxlength="160" pattern=".*\\S.*" autofocus></label>` +
    `<div class="pair">` +
    `<label>Channel<select name="channel">${options(names, v.channel)}</select></label>` +
    `<label>Stage<select name="stage">${options(stages, v.stage)}</select></label>` +
    `<label>Format<select name="format">${['Short', 'Long-form']
      .map((f) => `<option ${v.format === f ? 'selected' : ''}>${f}</option>`)
      .join('')}</select></label>` +
    `<label>Platform<select name="platform">${['YouTube', 'Instagram', 'Facebook', 'X', 'Multiple']
      .map((p) => `<option ${v.platform === p ? 'selected' : ''}>${p}</option>`)
      .join('')}</select></label>` +
    `</div>` +
    `<label>Planned time · ${tzLabel} (planning only)<input type="datetime-local" name="when" value="${esc(v.when)}"></label>` +
    `<label>Hook, script & production notes<textarea rows="4" name="notes">${esc(v.notes)}</textarea></label>` +
    reviewPanel(v) +
    `<div id="metrics" class="pair">` +
    `<label>First 24h views<input name="firstDay" type="number" min="0" value="${Number(v.firstDay) || 0}"></label>` +
    ['views', 'visits', 'orders', 'revenue']
      .map(
        (k) =>
          `<label>${k === 'revenue' ? 'Revenue ($)' : k}` +
          `<input min="0" step="${k === 'revenue' ? '.01' : '1'}" name="${k}" type="number" value="${v[k]}"></label>`
      )
      .join('') +
    `</div><p id="error"></p>` +
    `<h2>${old ? btn('delete:' + id, 'Delete', 'danger') : '<span></span>'}<button class="primary">Save video</button></h2></form>`;

  const f = $('form');
  const update = () => {
    $('#metrics').hidden = +f.stage.value !== 5;
    f.when.required = +f.stage.value === 4;
  };
  f.stage.onchange = update;
  update();

  const attach = connectReview(f, v);
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (f.busy) return;
    f.busy = true;
    try {
      const item = Object.fromEntries(new FormData(f));
      for (const k of ['firstDay', 'channel', 'stage', 'views', 'visits', 'orders', 'revenue']) {
        item[k] = Number(item[k]);
      }
      await attach(item);
      const next = structuredClone(db);
      if (old) next.videos[id] = item;
      else next.videos.unshift(item);
      if (page === 2 && item.when) {
        date = item.when.slice(0, 10);
        month = date.slice(0, 7);
      }
      await commit(next);
      if (item.cut !== v.cut) {
        const stale = db === next ? v.cut : item.cut;
        if (stale) clips(stale, null).catch(() => {});
      }
    } catch (err) {
      $('#error').textContent = err.message;
    } finally {
      f.busy = false;
    }
  };
  modal.showModal();
}

document.onchange = (e) => {
  const t = e.target;
  if (t.id === 'channel') {
    ch = +t.value;
    draw();
  }
  if (t.id === 'filter') {
    filter = +t.value;
    results();
  }
  if (t.dataset.setup !== undefined) {
    const next = structuredClone(db);
    next.channels[Number(t.dataset.setup)].stage = t.selectedOptions[0].text;
    commit(next);
  }
  if (t.dataset.channelName !== undefined) {
    const name = t.value.trim();
    if (!name) {
      toast('Channel name cannot be empty.');
      draw();
      return;
    }
    const next = structuredClone(db);
    next.channels[Number(t.dataset.channelName)].name = name.slice(0, 60);
    commit(next);
  }
};

document.oninput = (e) => {
  if (e.target.id === 'search') {
    q = e.target.value;
    results();
  }
};

document.onclick = async (e) => {
  const a = e.target.closest('[data-action]');
  if (!a) return;
  const [act, x] = a.dataset.action.split(':');
  const i = +x;

  if (act === 'new' || act === 'edit') return edit(i);
  if (act === 'close') return modal.close();
  if (act === 'delete') {
    if (confirm('Delete this video and its metrics?')) {
      const next = structuredClone(db);
      const [removed] = next.videos.splice(i, 1);
      await commit(next);
      if (db === next && removed.cut) clips(removed.cut, null).catch(() => {});
    }
    return;
  }
  if (act === 'addChannel') {
    const input = $('#newChannelName');
    const name = input?.value.trim();
    if (!name) return toast('Enter a channel name first.');
    if (db.channels.length >= MAX_CHANNELS) return toast(`Maximum ${MAX_CHANNELS} channels reached.`);
    const next = structuredClone(db);
    next.channels.push({
      name: name.slice(0, 60),
      stage: 'To create',
      color: colors[next.channels.length % colors.length],
    });
    return commit(next);
  }
  if (act === 'removeChannel') {
    if (db.channels.length <= 1) return toast('At least one channel is required.');
    const targetName = channelNames()[i];
    const affected = db.videos.filter((v) => v.channel === i).length;
    const msg = affected
      ? `Remove "${targetName}" and ${affected} video(s) assigned to it?`
      : `Remove channel "${targetName}"?`;
    if (!confirm(msg)) return;
    const next = structuredClone(db);
    next.channels.splice(i, 1);
    next.videos = next.videos
      .filter((v) => v.channel !== i)
      .map((v) => (v.channel > i ? { ...v, channel: v.channel - 1 } : v));
    return commit(next);
  }
  if (act === 'go') {
    page = i;
    q = '';
    filter = -1;
  }
  if (act === 'exportNight') return exportNight();
  if (act === 'stat') {
    page = i === 6 ? 3 : i === 2 ? 5 : 1;
    filter = i;
    q = '';
  }
  if (act === 'channel') {
    ch = ch === i ? -1 : i;
    if (page === 4) page = 0;
  }
  if (act === 'month') {
    const d = new Date(month + '-01T12:00');
    d.setMonth(d.getMonth() + i);
    month = d.toISOString().slice(0, 7);
    date = month + '-01';
  }
  if (act === 'date') date = x;
  if (act === 'backup') {
    const l = document.createElement('a');
    l.href = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }));
    l.download = 'SceneLoom-backup.json';
    l.click();
    setTimeout(() => URL.revokeObjectURL(l.href), 2000);
    return;
  }
  if (act === 'brief') {
    try {
      await post('/brief', {
        version: 1,
        channels: db.channels.map((c, j) => {
          const l = db.videos.filter((v) => v.channel === j && v.stage === 5);
          return {
            ...c,
            views: sum(l, 'views'),
            visits: sum(l, 'visits'),
            orders: sum(l, 'orders'),
            revenue: sum(l, 'revenue'),
          };
        }),
      });
      toast('Review file saved in SceneLoom / briefs');
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  draw();
};

fetch('/data')
  .then((r) => r.json())
  .then((d) => {
    db = d || initial;
    draw();
  })
  .catch(() => {
    $('section').textContent = 'Unable to load your workspace. Restart SceneLoom and refresh.';
  });

const checks = [
  'Opening frame works on mute',
  'Story and claims checked',
  'Audio and captions checked',
  'Rights and disclosures checked',
];

function queue(vs) {
  const waiting = vs.filter((v) => v.stage === 2);
  const changes = vs.filter((v) => v.stage === 1 && v.feedback);
  return (
    `<article><h2>Ready for review · ${waiting.length}</h2>` +
    `<p>Open a cut, check the preview and approve it or send it back with notes. Decisions stay local.</p>` +
    list(waiting) +
    `</article><article><h2>Changes requested · ${changes.length}</h2>${list(changes)}</article>` +
    `<article><h2>Approved · awaiting scheduling</h2>${list(vs.filter((v) => v.stage === 3))}</article>`
  );
}

function clips(key, data) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('CreatorOS.cuts', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('media');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const conn = open.result;
      const tx = conn.transaction('media', data === undefined ? 'readonly' : 'readwrite');
      const store = tx.objectStore('media');
      const op =
        data === undefined ? store.get(key) : data === null ? store.delete(key) : store.put(data, key);
      tx.oncomplete = () => {
        conn.close();
        resolve(op.result);
      };
      tx.onabort = () => {
        conn.close();
        reject(tx.error);
      };
    };
  });
}

function reviewPanel(v) {
  return (
    `<details id="cut" ${v.stage === 2 || v.feedback ? 'open' : ''}>` +
    `<summary>Preview & review ${v.cut ? ' · ' + esc(v.filename) : ''}</summary>` +
    `<video controls playsinline preload="metadata" hidden></video>` +
    `<p id="clipStatus">Previews stay in this browser. Keep the original video separately.</p>` +
    `<label>Attach or replace cut<input type="file" id="media" accept="video/mp4,video/webm,video/ogg"></label>` +
    checks
      .map(
        (c, i) =>
          `<label class="tick"><input type="checkbox" class="verify" ${v.checked?.[i] ? 'checked' : ''}> ${c}</label>`
      )
      .join('') +
    `<label>Revision notes<textarea name="feedback" rows="2" placeholder="What needs fixing?">${esc(v.feedback)}</textarea></label>` +
    `<div class="decisions">${btn('revise', 'Request changes', 'soft')}${btn('approve', 'Approve cut', 'primary')}</div></details>`
  );
}

function connectReview(f, v) {
  const media = $('#media');
  const player = $('video');
  const status = $('#clipStatus');
  const boxes = [...document.querySelectorAll('.verify')];
  let url;
  let active = true;

  function play(blob) {
    if (!active) return;
    if (url) URL.revokeObjectURL(url);
    player.hidden = false;
    player.src = url = URL.createObjectURL(blob);
    player.onloadedmetadata = () => {
      status.textContent = 'Preview ready. Keep the original file separately.';
    };
    player.onerror = () => {
      status.textContent = 'Preview unavailable. Restart the CreatorOS server for the update, or try an H.264 MP4.';
    };
    status.textContent = 'Browser-only preview. Keep the original file separately.';
  }

  if (v.cut) {
    clips(v.cut)
      .then((b) => {
        if (!media.files.length) {
          if (b) play(b);
          else status.textContent = 'Reattach the video in this browser.';
        }
      })
      .catch(() => {
        status.textContent = 'Browser storage unavailable.';
      });
  }

  media.onchange = () => {
    if (!media.files.length) return;
    play(media.files[0]);
    boxes.forEach((b) => {
      b.checked = false;
    });
    f.stage.value = 2;
    f.stage.onchange();
  };

  modal.onclose = () => {
    active = false;
    if (url) URL.revokeObjectURL(url);
    player.removeAttribute('src');
    player.load();
  };

  f.querySelector('[data-action="approve"]').onclick = () => {
    f.stage.value = 3;
    f.stage.onchange();
    f.requestSubmit();
  };

  f.querySelector('[data-action="revise"]').onclick = () => {
    if (!f.feedback.value.trim()) {
      f.feedback.focus();
      $('#error').textContent = 'Add a revision note first.';
      return;
    }
    boxes.forEach((b) => {
      b.checked = false;
    });
    f.stage.value = 1;
    f.stage.onchange();
    f.requestSubmit();
  };

  return async (item) => {
    item.checked = boxes.map((b) => b.checked);
    const file = media.files[0];
    if ((item.stage === 3 || item.stage === 4) && ((v.stage !== 3 && v.stage !== 4) || file || v.cut)) {
      if (!item.checked.every(Boolean) || player.readyState < 1 || player.error) {
        $('#cut').open = true;
        throw Error('Attach a playable preview and complete all four review checks first.');
      }
    }
    if (file) {
      item.cut = crypto.randomUUID();
      item.filename = file.name;
      try {
        await clips(item.cut, file);
      } catch {
        throw Error('Could not store this video. Try a smaller preview or free browser space.');
      }
    } else if (v.cut) {
      item.cut = v.cut;
      item.filename = v.filename;
    }
  };
}

function winners(vs) {
  const groups = [];
  const names = channelNames();
  for (let channel = 0; channel < names.length; channel++) {
    for (const format of ['Short', 'Long-form']) {
      const sample = vs
        .filter((v) => v.channel === channel && v.format === format && v.stage === 5 && v.firstDay > 0)
        .sort((a, b) => b.when.localeCompare(a.when))
        .slice(0, 20);
      if (!sample.length) continue;
      const sorted = sample.map((v) => v.firstDay).sort((a, b) => a - b);
      const n = sorted.length;
      const med = (sorted[Math.floor(n / 2)] + sorted[Math.floor((n - 1) / 2)]) / 2;
      groups.push(
        `<h3>${esc(names[channel])} · ${format}</h3>` +
          `<p>${n}/20 measured · Median ${count(med)} views ${n < 20 ? '· Preliminary' : ''}</p>` +
          sample
            .filter((v) => v.firstDay >= 3 * med)
            .map((v) =>
              btn('edit:' + v.id, `${esc(v.title)} · ${(v.firstDay / med).toFixed(1)}× ${v.firstDay >= 5 * med ? 'Breakout' : 'Hit'}`, 'soft')
            )
            .join('')
      );
    }
  }
  return (
    '<article><h2>First 24 hours</h2>' +
    '<p>Log first-day views on published videos. Compare the latest 20 measured uploads per channel and format by planned date. Hits reach 3× the median and breakouts reach 5×.</p>' +
    groups.join('') +
    '</article>'
  );
}

function nightPlan(vs) {
  const jobs = vs.filter((v) => !v.sample && [0, 1].includes(v.stage) && db.channels[v.channel]?.stage !== 'Paused');
  return (
    `<article><h2>Overnight plan ${btn('exportNight', 'Export plan', 'soft')}</h2>` +
    `<p>11 PM – 7 AM ${tzLabel} · Draft only. Includes saved ideas and work in production for the current filter. Paused channels and untouched starter ideas are excluded. Exporting does not run any jobs.</p>` +
    list(jobs) +
    '</article>'
  );
}

function exportNight() {
  const jobs = rows().filter((v) => !v.sample && [0, 1].includes(v.stage) && db.channels[v.channel]?.stage !== 'Paused');
  if (!jobs.length) return toast('Save an idea or production task first.');
  const names = channelNames();
  const a = document.createElement('a');
  a.download = 'SceneLoom-plan-' + today + '.json';
  a.href = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          {
            created: time(),
            timezone: tz,
            mode: 'draft-only',
            jobs: jobs.map((v) => ({
              channel: names[v.channel] || `Channel ${v.channel + 1}`,
              title: v.title,
              format: v.format,
              notes: v.notes,
              feedback: v.feedback,
              deadline: v.when,
              platform: v.platform,
            })),
          },
          null,
          2
        ),
      ],
      { type: 'application/json' }
    )
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
