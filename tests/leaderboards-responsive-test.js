#!/usr/bin/env node
// LEADERBOARD_RESPONSIVE_20261130 (w13 round 4, D1/D2/C1). No network.
//   D1) Desktop: the table no longer forces min-width 760 inside the pane, cells are
//       tightened and the action buttons wrap, so the Actions column is never cut off.
//   D2) <=900 px: every row becomes a card. The header row is visually hidden and each
//       stat cell is labelled Record / ROI / Units / Win% / Picks by CSS, which works
//       for both the baked prerender rows and the JS rendered rows.
//   C1) The ranking text names the final tie-break (username A to Z), matching
//       compareRanked in the backend canonicalRanking.js.
// Pixel layout with worst-case values: tests/leaderboards-card-layout-test.py.

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'leaderboards', 'index.html'), 'utf8');
const start = html.indexOf('LEADERBOARD_RESPONSIVE_20261130');
assert.ok(start > 0, 'D1/D2: responsive leaderboard CSS block exists');
const block = html.slice(start, html.indexOf('</style>', start));
const desk = block.slice(block.indexOf('@media (min-width:901px)'), block.indexOf('@media (max-width:900px)'));
const mob = block.slice(block.indexOf('@media (max-width:900px)'));
assert.ok(desk.length > 20 && mob.length > 20, 'D1/D2: desktop and mobile media blocks');

// D1
assert.match(desk, /#leaderboardWrap table\{min-width:0\}/, 'D1: desktop table drops the 760 px min-width');
assert.match(desk, /\.link-actions\{flex-wrap:wrap/, 'D1: actions wrap instead of widening the table');
assert.match(desk, /thead th:last-child\{width:auto !important\}/, 'D1: Actions header no longer pinned to 160 px');

// D2
assert.match(mob, /#leaderboardWrap thead\{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect\(0 0 0 0\)/,
  'D2: header row is visually hidden but still read by screen readers');
assert.match(mob, /tbody tr\{display:flex;flex-wrap:wrap;/, 'D2: each row is a wrapping card');
for (const [n, label] of [[3, 'Record'], [4, 'ROI'], [5, 'Units'], [6, 'Win%'], [7, 'Picks']]) {
  assert.ok(mob.includes(`td:nth-child(${n})::before{content:"${label}"}`), `D2: card labels column ${n} as ${label}`);
}
assert.match(mob, /td:nth-child\(8\)\{flex:1 1 100%\}/, 'D2: actions take the full card width');
assert.match(mob, /\.mini-link\{[^}]*min-height:40px/, 'D2: 40 px tap targets on cards');
assert.match(mob, /td:only-child\{flex:1 1 100%\}/, 'D2: empty/loading single cell rows span the card');
assert.match(mob, /background:transparent !important/, 'D2: light theme cell fills do not patch the card');

// Header order the CSS labels rely on.
const thead = html.slice(html.indexOf('<thead>', html.indexOf('id="leaderboardWrap"')), html.indexOf('</thead>', html.indexOf('id="leaderboardWrap"')));
const ths = [...thead.matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map((m) => m[1]);
assert.deepStrictEqual(ths, ['Rank', 'Capper', 'Record', 'ROI', 'Units', 'Win%', 'Picks', 'Actions'], 'header order matches card labels');

// C1
const tie = 'ties broken by ROI, then graded picks, then risk adjusted score, then username (A to Z)';
const foot = html.slice(html.indexOf('id="filtersFoot"'), html.indexOf('</p>', html.indexOf('id="filtersFoot"')));
assert.ok(foot.includes(tie), 'C1: static foot names the username tie-break');
const fn = html.slice(html.indexOf('function setFilterFoot'), html.indexOf('function setFilterFoot') + 3000);
assert.ok(fn.includes(tie), 'C1: setFilterFoot names the username tie-break');

console.log('leaderboards-responsive-test: OK');
