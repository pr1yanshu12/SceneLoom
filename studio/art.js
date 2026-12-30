const icons = {
  logo: 'M3 18 11 4h9l-8 14H3M15 18l6-10',
  home: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  film: 'M3 4h18v16H3z M7 4v16m10-16v16M3 9h4m10 0h4M3 15h4m10 0h4',
  calendar: 'M3 5h18v16H3z M3 10h18M8 3v4m8-4v4M8 14h2m4 0h2m-8 3h2',
  chart: 'M4 20V10m6 10V4m6 16v-7m5 7H2',
  settings: 'M2 7h4m4 0h12M2 17h12m4 0h4M6 5h4v4H6zM14 15h4v4h-4z',
  plus: 'M5 12h14M12 5v14',
  right: 'M9 6l6 6-6 6',
  left: 'M15 6l-6 6 6 6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  moon: 'M20 15A9 9 0 0 1 9 3 9 9 0 1 0 20 15Z',
  eye: 'M2 12Q12 -3 22 12Q12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  money: 'M12 2v20m5-15C15 3 6 4 7 9c1 4 10 2 10 7 0 5-9 5-11 1',
  check: 'M5 12l4 4L19 6',
  x: 'M6 6l12 12M6 18 18 6',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  stack: 'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  play: 'M7 4l12 8-12 8z',
  spark: 'M12 2Q12 12 22 12Q12 12 12 22Q12 12 2 12Q12 12 12 2',
};

const icon = (k) =>
  '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[k] +
  '"/></svg>';

const colors = [
  '#b69aff',
  '#78dfb1',
  '#80baff',
  '#ffaf7d',
  '#f58ea5',
  '#f5d275',
  '#67d4e6',
  '#c4f07d',
];

const iconCycle = ['spark', 'chart', 'moon', 'play', 'arrow', 'stack'];

function art(i, customColor) {
  const slot = Math.abs(Number(i) || 0) % 6;
  const id = 'a' + i;
  const c = customColor || colors[Math.abs(Number(i) || 0) % colors.length];
  const stars = Array.from(
    { length: 45 },
    (_, j) =>
      `<circle cx="${(j * j * 13) % 200}" cy="${(j * 23) % 74}" r="${(j % 3) * 0.42 + 0.3}" fill="white"/>`
  ).join('');

  const scenes = [
    '<path d="M0 96L45 47 75 65 146 27 200 76V115H0" fill="#473271"/><path d="M0 65L93 94 200 51V115H0" fill="#1e1638"/><path d="M96 91V35H133V91" fill="#fff4fa" stroke="#d5adff" stroke-width="6"/><path d="M96 91L58 115H146L133 91" fill="#cea4fc"/><circle cx="113" cy="68" r="4"/><path d="M113 73v20" stroke="black" stroke-width="8"/>',
    '<g stroke="#8bffc4" fill="#105346"><path d="M15 110V89h24v21M56 110V65h24v45M97 110V80h24v30M138 110V40h24v70"/><path d="M12 74L64 40 102 58 172 12m-28 0h28v24" fill="none" stroke-width="7"/></g>',
    '<path d="M0 98 38 42 68 66 111 30 200 86V115H0" fill="#29405a"/><path d="M0 63 80 92 200 55V115H0" fill="#101929"/><path d="M82 90V63L104 48 127 63V90" fill="#101421"/><path d="M94 70h8v10h-8m14-10h8v10h-8" fill="#ffbc67"/>',
    '<path d="M46 100V10L80 35H120L154 10V100Z" fill="#ff9138" stroke="#422129" stroke-width="4"/><g fill="white"><circle cx="78" cy="63" r="20"/><circle cx="120" cy="63" r="20"/></g><circle cx="84" cy="60" r="10"/><circle cx="126" cy="60" r="10"/><path d="M87 84h25l-12 12"/>',
    '<path d="M0 110 74 65 112 74 200 32V115H0" fill="#421e3a"/><circle cx="120" cy="34" r="7"/><path d="M120 41l-5 18-12 15m12-15 12 10m-11-22 16 2" stroke="black" stroke-width="7" fill="none"/>',
    '<path d="M0 42L68 75 152 44 200 72V115H0" fill="#775159"/><path d="M0 81Q52 73 200 87V115H0" fill="#ffb871"/><path d="M0 110L85 93 200 105V115H0M25 97L35 22 45 97M151 102L166 31 180 102" fill="#342535"/>',
  ];

  const topStop = slot === 1 ? '#04261f' : '#201933';
  const sun = slot === 1 || slot === 3 ? '' : `<circle cx="143" cy="41" r="26" fill="${c}"/>`;
  return (
    `<svg class="thumb" viewBox="0 0 200 114">` +
    `<defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${topStop}"/>` +
    `<stop offset="1" stop-color="${c}"/></linearGradient></defs>` +
    `<rect width="200" height="114" fill="url(#${id})"/>${stars}${sun}${scenes[slot]}</svg>`
  );
}
