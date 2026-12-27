#!/usr/bin/env node
'use strict';
/* BROADCAST_PRESENTATION_20261105. Static, no browser.
   Each check fails on the behaviour it was written against. */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const SIMUX = require('../scripts/sim-ux.js');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let n = 0;
const ok = (name, cond) => { assert.ok(cond, name); n += 1; };

/* SIM_LIVE_GAME_20261227: two layers that never mix. The box score is the simulated game
   that was just played; the averages of every run live under their own name. */
for (const f of ['static/js/nba-simulator-app.js', 'static/js/nhl-simulator-app.js']) {
  const s = read(f);
  for (const label of ['Box Score', 'Average Player Lines', 'Player ranges']) ok(`${f} keeps ${label}`, s.includes(`label: '${label}'`));
  ok(`${f} has no sampled game view`, !/function renderBroadcast|label: '(Play by play|Scoring|Likely scores)'/i.test(s));
}

/* tmr-linkhub.js remounts breadcrumbs every 400 ms when none are visible, so
   hiding them grows the DOM until the tab freezes. */
const css = read('static/css/tmr-sim-broadcast.css');
ok('breadcrumbs are never display:none', !/(simcrumb|Breadcrumb"\])[^{}]*\{[^}]*display:\s*none/.test(css.replace(/:not\([^)]*\)/g, '')));

/* The shell comes from the stamped block, so any rebake keeps it. */
const kinds = {
  'nfl-simulator': 'game', 'mlb-simulator': 'game', 'nba-simulator': 'game', 'nhl-simulator': 'game',
  'sports-simulators': 'hub',
  'nba-season-simulator': 'shell', 'nhl-playoff-simulator': 'shell', 'nfl-season-simulator': 'shell',
  'nfl-playoff-simulator': 'shell', 'mlb-season-simulator': 'shell', 'mlb-playoff-odds': 'shell',
  'nba-simulator/results/run': 'run',
};
for (const [p, kind] of Object.entries(kinds)) {
  const html = fs.readFileSync(path.join(ROOT, p, 'index.html'), 'latin1');
  ok(`${p} is ${kind}`, (SIMUX.bcKind(html) || [])[0] === kind);
  ok(`${p} carries one current block`, (html.match(SIMUX.BC_RE) || []).length === 1
    && html.includes(SIMUX.bcBlock(SIMUX.bcKind(html))));
  ok(`${p} inject is stable`, SIMUX.inject(SIMUX.inject(html)) === SIMUX.inject(html));
}
ok('a matchup page stays outside the shell', SIMUX.bcKind('<link rel="canonical" href="https://trustmyrecord.com/nba-simulator/celtics-vs-knicks/">') === null);

/* Long copy is moved in the browser, never removed from the document. */
const nfl = read('nfl-simulator/index.html');
ok('NFL SEO section still in the HTML', nfl.includes('<section class="seo"') && nfl.includes('application/ld+json'));
const js = read('static/js/tmr-sim-broadcast.js');
ok('the shell never removes page content', !/\.seo[^\n]*\.remove\(\)|innerHTML\s*=\s*''[^\n]*seo/.test(js));
ok('About starts closed', !/bc-about[^\n]*\.open\s*=\s*true/.test(js));
ok('a tap on a slate card never runs', js.includes('stopImmediatePropagation'));

/* Integration leftovers, 11/05. */
ok('Try another matchup is one flow, away then home', (js.match(/picker\.flow\(\)/g) || []).length === 4 && js.includes("show('home', t.key)") && !js.includes("picker.open('away')"));
ok('the team just chosen cannot be chosen again', js.includes('t.key === skip'));
ok('run pages fold their prose, never delete it', js.includes('bootRun') && js.includes("$$('.sa-sub', head)") && !/sa-sub[^\n]*\.remove\(\)/.test(js));
ok('long panel copy moves to About', js.includes('quietPanels') && js.includes("p.id === 'lsimStamp'"));
/* PHASE3_20261215 moved the Pro line back up under the result, styled inline. */
ok('the Pro offer stays under the result', js.includes('proBelowFolds') && js.includes("'bc-proline-inline'"));
ok('no reserved gap above the folds', css.includes('html.simbc-game main.wrap{padding-bottom:0}'));
ok('the Pro line keeps its price text and button', css.includes('.bc-proline .tpf-offer-btn') && !/bc-proline[^\n]*tpf-offer-k[^\n]*display:none/.test(css));

console.log(`PASS  ${n} broadcast presentation checks`);
