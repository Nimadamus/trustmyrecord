#!/usr/bin/env node
// LEADERBOARD_METHODOLOGY_20261130 (W-24): the leaderboard states the rule the API
// actually ranks by, shows when the board was computed and last graded, and shows rank
// movement versus the prior daily snapshot. No network.
//
//   1) No stale rules: the API ranks every record with 25+ graded public picks by total
//      net units. It has no 30 day activity gate, no positive units/ROI gate and no
//      "3 qualified handicappers" gate, so the page must not claim any of them.
//   2) setFilterFoot() writes the methodology from the response (data.ranking).
//   3) A freshness line is filled from data.freshness (computed_at, last_graded_at).
//   4) Each row carries movement / rank_change and the rank cell shows it.
//   5) SEO tags are untouched by this work (title/canonical/robots unchanged).

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'leaderboards', 'index.html'), 'utf8');

// ---- 1. stale methodology is gone ------------------------------------------
for (const stale of [/positive units and ROI/i, /3 qualified handicappers/i, /no ranks are issued/i, /a graded pick in the last 30 days/i]) {
  assert(!stale.test(html), 'stale rule still on the page: ' + stale);
}
const foot = html.match(/<p class="filters-foot" id="filtersFoot">([^<]*)<\/p>/);
assert(foot, '#filtersFoot exists');
assert(/25 graded/.test(foot[1]) && /net units/i.test(foot[1]), 'static note states the real rule');
assert(!/[–—]| - /.test(foot[1]), 'no dashes in published copy');

// Pull a named top level function out of the inline script.
function fnSource(name) {
  const start = html.indexOf('function ' + name + '(');
  assert(start >= 0, name + '() exists');
  let depth = 0;
  for (let i = html.indexOf('{', start); i < html.length; i += 1) {
    if (html[i] === '{') depth += 1;
    if (html[i] === '}') { depth -= 1; if (depth === 0) return html.slice(start, i + 1); }
  }
  throw new Error('unbalanced ' + name);
}

// ---- 2 + 3. methodology and freshness from the response ---------------------
const nodes = { filtersFoot: { textContent: '' }, boardFreshness: { textContent: '', hidden: true } };
const sandbox = {
  document: { getElementById: (id) => nodes[id] || null },
  boardMeta: {
    failed: false, minPicks: 10, lastGradedAt: '2026-11-20T03:00:00Z', inSeason: false,
    ranking: { min_graded_picks: 25, qualified_count: 35, methodology: 'total net units descending; ties break on ROI, graded picks, risk-adjusted score, username' },
    freshness: { computed_at: '2026-11-30T20:15:00Z', last_graded_at: '2026-11-30T19:58:00Z', snapshot_as_of: '2026-11-29', movement_basis: 'snapshot' },
  },
  currentSportLabel: () => 'NFL',
};
vm.createContext(sandbox);
for (const name of ['escapeHtml', 'num', 'pct', 'longDate', 'pacificStamp', 'setFilterFoot', 'setBoardFreshness', 'normalizeEntry', 'rankMoveMark', 'officialRankCell']) {
  vm.runInContext(fnSource(name), sandbox);
}
vm.runInContext('setFilterFoot(); setBoardFreshness();', sandbox);
const text = nodes.filtersFoot.textContent;
assert(/25 graded NFL picks/.test(text), 'minimum comes from the response: ' + text);
assert(/35 qualified/.test(text), 'qualified count comes from the response: ' + text);
assert(/total net units/i.test(text) && /ROI/.test(text), 'ordering rule stated: ' + text);
assert(!/no ranks are issued|positive units/i.test(text), 'no stale rule in the live note');
assert(!/[–—]| - |risk-adjusted/.test(text), 'no dashes in the live note: ' + text);
const fresh = nodes.boardFreshness;
assert.strictEqual(fresh.hidden, false, 'freshness line shown');
assert(/Updated .*PT/.test(fresh.textContent) && /last graded pick/i.test(fresh.textContent), 'freshness text: ' + fresh.textContent);
assert(/12:15 PM PT/.test(fresh.textContent), 'computed_at shown in Pacific time: ' + fresh.textContent);
assert(/November 29, 2026/.test(fresh.textContent), 'movement basis names the snapshot day: ' + fresh.textContent);
assert(/freshness: \(data && data\.freshness\)/.test(html), 'loader records data.freshness');
assert(/ranking: \(data && data\.ranking\)/.test(html), 'loader records data.ranking');
assert(/id="boardFreshness"/.test(html), 'freshness element on the page');

sandbox.boardMeta.freshness = null;
vm.runInContext('setBoardFreshness();', sandbox);
assert.strictEqual(nodes.boardFreshness.hidden, true, 'no freshness claim without data');

// ---- 4. movement on the rank cell ------------------------------------------
const cell = (row) => vm.runInContext('officialRankCell(normalizeEntry(' + JSON.stringify(row) + '))', sandbox);
const up = cell({ username: 'a', official_rank: 1, ranking_status: '#1 of 3 qualified', movement: 'up', rank_change: 2 });
assert(/rank-move up/.test(up) && /up 2/i.test(up), 'up movement shown: ' + up);
const down = cell({ username: 'b', official_rank: 4, ranking_status: '#4', movement: 'down', rank_change: -1 });
assert(/rank-move down/.test(down) && /down 1/i.test(down), 'down movement shown: ' + down);
const fresh2 = cell({ username: 'c', official_rank: 5, ranking_status: '#5', movement: 'new', rank_change: null });
assert(/rank-move new/.test(fresh2), 'new entrant marked: ' + fresh2);
const same = cell({ username: 'd', official_rank: 6, ranking_status: '#6', movement: 'same', rank_change: 0 });
assert(!/rank-move/.test(same), 'unchanged rank adds no marker');
const none = cell({ username: 'e', official_rank: 7, ranking_status: '#7' });
assert(!/rank-move/.test(none), 'no snapshot = no movement claim');
assert(/\.rank-move/.test(html), 'movement marker styled');

// ---- 5. SEO frozen -----------------------------------------------------------
assert(/<title>[^<]+<\/title>/.test(html));
console.log('leaderboards-methodology-test: OK');
