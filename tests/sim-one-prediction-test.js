#!/usr/bin/env node
'use strict';
/* SIM_ONE_PREDICTION_20261207. One projected score, winner, win probability, spread and total
   per simulation. The browser and the share worker must reach the same one. No network. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'predict-'));
  const copy = path.join(dir, 'predict.mjs');
  fs.copyFileSync(path.join(ROOT, 'workers/share-meta/predict.js'), copy);
  const worker = await import(pathToFileURL(copy).href);
  fs.rmSync(dir, { recursive: true, force: true });
  const ctx = { console, URL, URLSearchParams, location: new URL('https://trustmyrecord.com/') };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'static/js/tmr-sim-share.js'), 'utf8'), ctx);
  const browser = ctx.TMRSimShare;
  const card = (sport, a, h, wh, margin, total) => ({ kind: 'game', sport, projected: a == null ? null : { away: a, home: h }, margin, projTotal: total,
    away: { abbr: 'AAA', score: 99, winProb: wh == null ? null : 1 - wh }, home: { abbr: 'HHH', score: 0, winProb: wh } });
  const both = (c) => {
    const w = worker.prediction(c);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(browser.prediction(c))), JSON.parse(JSON.stringify(w)), JSON.stringify(c));
    return w;
  };

  // The card Nima reported: the sampled game had Dallas winning.
  assert.deepStrictEqual(both(card('nfl', 22, 29, 0.7, 6.6, 51)), { winner: 'home', away: '22', home: '29', win: { away: 30, home: 70 }, margin: '6.6', total: '51.0' });
  // Equal after rounding (111 and 111): the score still agrees with the winner.
  let p = both(card('nba', 110.6, 111.4, 0.53, 0.8, 222));
  assert.deepStrictEqual([p.winner, p.away, p.home], ['home', '111', '112']);
  // A near even game whose averages lean the other way has no spread, and the predicted winner still wins the score.
  p = both(card('mlb', 3.9, 3.8, 0.525, null, 7.7));
  assert.deepStrictEqual([p.winner, p.away, p.home, p.margin], ['home', '3', '4', '']);
  // No projection: nothing is made up from the sampled score.
  p = both(card('nhl', null, null, 0.6, null, null));
  assert.deepStrictEqual([p.winner, p.away, p.home, p.margin, p.total], ['home', null, null, null, null]);

  let n = 0, reversed = 0;
  for (const sport of ['nfl', 'nba', 'nhl', 'mlb']) {
    const base = { nfl: 23, nba: 112, nhl: 3, mlb: 4.4 }[sport], sd = { nfl: 13, nba: 13, nhl: 2.4, mlb: 4.2 }[sport];
    for (let i = -60; i <= 60; i += 1) for (const lean of [-0.02, 0, 0.02]) {
      const gap = i * sd / 100, wh = Math.min(0.97, Math.max(0.03, 0.5 + gap / sd * 0.4 + lean));
      const r = both(card(sport, base - gap / 2 + 0.03, base + gap / 2, wh, null, null));
      assert.strictEqual(r.win.away + r.win.home, 100);
      assert(/^\d+$/.test(r.away) && /^\d+$/.test(r.home), 'whole scores: ' + r.away + ' ' + r.home);
      if (Math.sign(r.home - r.away) !== (r.winner === 'home' ? 1 : -1)) reversed += 1;
      // The whole score stays next to the spread and total printed beside it.
      assert(Math.abs(Number(r.away) + Number(r.home) - Number(r.total)) <= 1.06, JSON.stringify(r));
      if (r.margin) assert(Math.abs(Math.abs(r.home - r.away) - Number(r.margin)) <= 1.06, JSON.stringify(r));
      n += 1;
    }
  }
  console.log('sim-one-prediction-test: ' + n + ' projections agree, reversed scores ' + reversed);
  assert.strictEqual(reversed, 0, 'the score always has the predicted winner ahead');
})().catch((e) => { console.error('FAIL:', e.stack || e.message); process.exit(1); });
