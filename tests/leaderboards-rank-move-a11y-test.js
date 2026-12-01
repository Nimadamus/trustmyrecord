'use strict';
/* LEADERBOARD_SNAPSHOTS_20261130 round 2, review D5: the rank movement marks are 0.62rem text,
   so each colour needs 4.5:1 against the light theme's row backgrounds (#FFFFFF, #F4F7FA), and
   every mark carries an accessible name (role="img" + aria-label; a bare span cannot be named).
   Run: node tests/leaderboards-rank-move-a11y-test.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'leaderboards', 'index.html'), 'utf8');

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.substr(i, 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

for (const kind of ['up', 'down', 'new']) {
  const m = html.match(new RegExp(`html\\[data-tmr-theme="light"\\] \\.rank-move\\.${kind}\\s*\\{\\s*color:\\s*(#[0-9a-fA-F]{6})`));
  assert(m, `D5: light-theme colour for .rank-move.${kind}`);
  for (const bg of ['#FFFFFF', '#F4F7FA']) {
    const r = ratio(m[1], bg);
    assert(r >= 4.5, `D5: .rank-move.${kind} ${m[1]} on ${bg} is ${r.toFixed(2)}:1, needs 4.5:1`);
  }
}
// Dark theme colours stay as they were (they pass on the dark rows).
assert(/\.rank-move\.up \{ color: #4ade80; \}/.test(html));

const fn = html.slice(html.indexOf('function rankMoveMark'), html.indexOf('function', html.indexOf('function rankMoveMark') + 10));
const newSpan = fn.match(/<span class="rank-move new"[^>]*>/);
assert(newSpan, 'new marker span');
assert(/role="img"/.test(newSpan[0]) && /aria-label="New to the ranks"/.test(newSpan[0]), 'D5: new marker has role="img" and aria-label');
assert(/<span class="rank-move ' \+ entry\.movement \+ '" role="img"/.test(fn), 'D5: up/down marker has role="img" so its aria-label is announced');
console.log('leaderboards-rank-move-a11y-test: OK');
