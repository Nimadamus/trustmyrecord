'use strict';
/* Integrated Sprint 1-2 CX & retention verification suite for TrustMyRecord (TMR Pro).
   Verifies:
   1. Verify release protection in .github/workflows/pro-checkout-regression.yml.
   2. Multi-league settled board demo (NFL, NBA, NHL, MLB, NCAAF, NCAAB) preserves strict
      identity anonymization (no handles, URLs, names, or keys) and has wins & losses in every league.
   3. tmr-betting-board.css pins -webkit-text-fill-color on .tbb-team strong (fixes 390px invisible teams).
   4. tmr-betting-board.js supports multi-league demos + zero-leak upcoming aggregate counts.
   5. Integrated upgrade surfaces (BetLegend Pro $0.99-more bundle, /consensus/, /today/,
      /account/settings/ Membership card, Trend Spotter, Model Builder, Profile Viewers) are wired. */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const cxFiles = [
  "betlegend-pro/app/index.html",
  "betlegend-pro/index.html",
  "consensus/index.html",
  "static/css/tmr-betting-board.css",
  "static/data/pro-board-demo.json",
  "static/js/account-settings.js",
  "static/js/model-builder-shell.js",
  "static/js/tmr-betting-board.js",
  "static/js/tmr-profile-viewers.js",
  "static/js/trendspotter.js",
  "tests/cx-sprint12-test.js",
  "today/index.html"
];
for (const file of cxFiles) {
  assert.ok(read('.github/workflows/pro-checkout-regression.yml').includes("- '" + file + "'"), file);
  assert.ok(read('scripts/verify_pro_conversion_release.py').includes('"' + file + '"'), file);
}

// Multi-league settled demo verification + strict anonymization
const demoRaw = read('static/data/pro-board-demo.json');
assert.ok(!/@|https?:|"name"|"key"/.test(demoRaw), 'Identity/link leak in pro-board-demo.json');
const demo = JSON.parse(demoRaw);
assert.ok(Array.isArray(demo.demos) && demo.demos.length >= 5, 'Expected 5+ additional major-league demos');
const leagues = new Set([demo.game.league]);
for (const entry of demo.demos) {
  assert.ok(entry.game && entry.game.league && entry.game.away && entry.game.home);
  assert.ok(Date.parse(entry.game.start) < Date.parse('2026-12-30T00:00:00Z'));
  leagues.add(entry.game.league);
  let w = 0, l = 0;
  for (const p of entry.picks) {
    assert.ok(entry.handicappers[p[0]], 'Valid capper index');
    if (p[11] === 'won') w++;
    if (p[11] === 'lost') l++;
  }
  assert.ok(w > 0 && l > 0, entry.game.league + ' demo must include both winners and losers');
  for (const c of entry.handicappers) {
    assert.ok(['X', 'Covers', 'TheRX', 'Predictem', 'SBR', 'Reddit', 'TrustMyRecord'].includes(c[0]) && c.length === 3);
  }
}
for (const lg of ['NFL', 'NBA', 'NHL', 'MLB', 'NCAAF', 'NCAAB']) {
  assert.ok(leagues.has(lg), 'Missing settled demo league: ' + lg);
}

// Mobile CSS fix & board JS
const boardCss = read('static/css/tmr-betting-board.css');
assert.ok(boardCss.includes('.tbb .tbb-team strong{color:var(--ink)!important;-webkit-text-fill-color:var(--ink)!important'));
const boardJs = read('static/js/tmr-betting-board.js');
assert.ok(boardJs.includes('demoGames') && boardJs.includes('upMeta'));

// Integrated upgrade surfaces
assert.ok(read('betlegend-pro/index.html').includes('$0.99 more'));
assert.ok(read('betlegend-pro/index.html').includes('src=betlegend_pro'));
assert.ok(read('betlegend-pro/app/index.html').includes('/premium/?checkout=monthly&amp;src=betlegend_pro'));
assert.ok(read('consensus/index.html').includes('tmr-pro-consensus-bridge'));
assert.ok(read('today/index.html').includes('tdModPro'));
assert.ok(read('static/js/account-settings.js').includes('id="membership"') && read('static/js/account-settings.js').includes('/premium/me'));
assert.ok(read('static/js/trendspotter.js').includes('checkout=monthly&amp;src=trendspotter'));
assert.ok(read('static/js/model-builder-shell.js').includes('checkout=monthly&amp;from=modelbuilder_lock'));
assert.ok(read('static/js/tmr-profile-viewers.js').includes('checkout=monthly&amp;src=profile_viewers'));

console.log('TMR CX Sprint 1-2 verification: ALL PASSED (' + leagues.size + ' settled demo leagues, release coverage verified).');
