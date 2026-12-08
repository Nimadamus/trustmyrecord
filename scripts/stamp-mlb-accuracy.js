#!/usr/bin/env node
'use strict';
/* =============================================================================
   stamp-mlb-accuracy.js                              MLB_ACCURACY_REPORT_20261105
   Every published MLB simulator accuracy figure comes from data/mlb-sim-accuracy.json,
   the saved report of a point in time replay through the engine (see "source" in
   that file for the engine hash and the evidence path). The old panel said 56.2% on
   2,434 games: that row belongs to a separate team strength model, not the simulator.

     node scripts/stamp-mlb-accuracy.js           write
     node scripts/stamp-mlb-accuracy.js --check   exit 1 if a page drifted

   Copy lives between <!--MLB_ACCURACY:key--> and <!--/MLB_ACCURACY--> markers.
   tests/mlb-copy-truth-test.js fails on drift. No dashes: this is published writing.
   ============================================================================= */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const R = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'mlb-sim-accuracy.json'), 'utf8'));
const n = (x) => Number(x).toLocaleString('en-US');
const pct = (x) => Number(x).toFixed(1) + '%';
const b3 = (x) => Number(x).toFixed(3);

// Both replayed seasons are published together with the previous version's score on the same
// games. MLB_BOX_RATES_20261208: the winner difference between the versions is not proven.
const A = R.combined; const [Y1, Y2] = R.seasons; const V = R.totals;

const COPY = {
  'hub-lead': `We hold this to the same standard as the picks we track: real, measured results, not marketing. This is a realistic plate appearance simulation, not a crystal ball. We replayed the current engine through ${n(A.n)} regular season games of ${A.season}, each game using only what was known before first pitch. It called the winner <strong>${pct(A.accuracyPct)} of the time</strong> against ${pct(A.homeRatePct)} for always picking the home team, with a Brier score of ${b3(A.brier)} against ${b3(A.baselineBrier)} for a flat home team forecast. By season that is ${pct(Y1.accuracyPct)} in ${Y1.season} and ${pct(Y2.accuracyPct)} in ${Y2.season}; its winner formula was chosen on ${R.tuning.winnerFormula} games and its player rates on ${R.tuning.playerRates}. The previous version called ${pct(A.previousAccuracyPct)} of the same games, a gap small enough to be chance, so the December update is a box score update and not a claim of better winner picks. It is better than a coin flip and useful as research, but it is <strong>not a guaranteed betting edge</strong>: the closing market scored ${b3(A.marketBrier)} on those games, and a lower score is better. The closing total was also nearer the final score, missing by ${Number(V.market).toFixed(2)} runs on average against ${Number(V.meanAbsError).toFixed(2)} for the simulator. One known limit: a reliever giving up five or more hits in an inning or less happens less often here than in real games.`,
  'hub-winner': `${pct(A.accuracyPct)} on ${n(A.n)} games of ${A.season} (home team alone: ${pct(A.homeRatePct)})`,
  'hub-brier': `Brier ${b3(A.brier)} vs ${b3(A.baselineBrier)} for the home team baseline; calibration slope ${Number(A.slope).toFixed(2)} (1.00 is perfect)`,
  'hub-version': `Replayed ${R.replayedOn} with announced starters, each club's previous lineup and the day before weather forecast. A backtest, not a record of live picks.`,
  'hub-market': `Behind the closing market on the same ${n(A.n)} games: ${b3(A.brier)} vs ${b3(A.marketBrier)}`,
  'hub-seo': `Replayed through ${n(A.n)} games of ${A.season} the model called winners ${pct(A.accuracyPct)} of the time against ${pct(A.homeRatePct)} for the home team`,
  'method-seen': `The MLB row is a backtest: each game used only information available before first pitch, but the winner formula was chosen on ${R.tuning.winnerFormula} games, and both seasons had been used to check earlier versions, so it is not a test on unseen games.`,
  'method-set': `${n(A.n)} games of ${A.season}, replayed with only pregame information`,
  'method-model': `${pct(A.accuracyPct)}, Brier ${b3(A.brier)}`,
  'method-home': `${pct(A.homeRatePct)}, Brier ${b3(A.baselineBrier)}`,
  'method-market': `The MLB engine has been compared with closing market prices on the same ${n(A.n)} games, and the market scored slightly better (Brier ${b3(A.marketBrier)} against ${b3(A.brier)}). None of these numbers is evidence of a betting edge.`,
};
// The simulators hub carries the same sentence three times, once inside JSON-LD where a
// comment marker cannot go, so it is found by its first and last words.
const HUB = 'sports-simulators/index.html';
const HUB_RE = /Replayed through (<b>)?[\d,]+[^"]*?closing market scored 0\.\d{3}\./g;
const hubText = (bold) => {
  const b = (x) => (bold ? `<b>${x}</b>` : x);
  return `Replayed through ${b(n(A.n) + ' games')} of ${A.season}, each game using only what was known before first pitch, the engine called the winner ${b(pct(A.accuracyPct))} of the time (home team alone: ${pct(A.homeRatePct)}), with a Brier score of ${b(b3(A.brier))} against ${b3(A.baselineBrier)} for the home team baseline (lower is better). That is a backtest, not a record of live picks. On the same games the closing market scored ${b3(A.marketBrier)}.`;
};
const PAGES = ['mlb-simulator/index.html', 'methodology/index.html'];
const RE = /(<!--MLB_ACCURACY:([a-z-]+)-->)[\s\S]*?(<!--\/MLB_ACCURACY-->)/g;

function stamp(html, file) {
  return html.replace(RE, (all, open, key, close) => {
    if (!(key in COPY)) throw new Error(file + ': unknown accuracy key ' + key);
    return open + COPY[key] + close;
  });
}
function run(check) {
  const drift = [];
  for (const f of PAGES) {
    const p = path.join(ROOT, f); const before = fs.readFileSync(p, 'utf8'); const after = stamp(before, f);
    if (before.search(RE) === -1) drift.push(f + ': no markers');
    if (after !== before) { drift.push(f); if (!check) fs.writeFileSync(p, after); }
  }
  const hp = path.join(ROOT, HUB); const was = fs.readFileSync(hp, 'utf8');
  if ((was.match(HUB_RE) || []).length !== 3) drift.push(HUB + ': expected 3 MLB accuracy sentences');
  const now = was.replace(HUB_RE, (all, bold) => hubText(!!bold));
  if (now !== was) { drift.push(HUB); if (!check) fs.writeFileSync(hp, now); }
  return drift;
}
module.exports = { run, COPY };
if (require.main === module) {
  const check = process.argv.includes('--check');
  const d = run(check);
  if (check && d.length) { console.error('DRIFT ' + d.join(', ')); process.exit(1); }
  console.log(check ? 'mlb accuracy copy in sync' : 'stamped ' + (d.join(', ') || 'nothing'));
}
