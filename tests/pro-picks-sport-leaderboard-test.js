'use strict';
/* SPORT_ROWS_20261223: leaderboard sport filter uses graded splits, not only pending picks. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const page = fs.readFileSync(require('node:path').join(__dirname, '..', 'pro/picks/index.html'), 'utf8');
const src = page.slice(page.indexOf('function gradedSports(d)'), page.indexOf('function dedupPicks(c)'));
const { gradedSports, sportRow } = new Function(src + ';return {gradedSports,sportRow};')();
const all = (w, l, p, u) => [w, l, p, u].concat(new Array(12).fill(0));
const c = { key: 'a', name: 'A', record: { w: 9, l: 5, p: 1 }, graded: 15, units: 4, roi: 9, streak: 3, last10: { units: 2 }, picks: [{ league: 'NFL' }],
  splits: { k: { 'NHL|MONEYLINE': all(4, 2, 0, 1.5), 'NHL|TOTAL': all(1, 1, 1, -0.5), 'NFL|SPREAD': all(4, 2, 0, 3), 'Other|TOTAL': all(1, 0, 0, 1) },
    rk: { 'NHL|MONEYLINE': [7, 0, 0, 0], 'NHL|TOTAL': [3, 0, 0, 0], 'NFL|SPREAD': [null, 0, 0, 0] } } };
const before = JSON.stringify(c);
assert.deepEqual(gradedSports({ handicappers: [c, { splits: null }] }).sort(), ['NFL', 'NHL']);
const nhl = sportRow(c, 'NHL');
assert.deepEqual(nhl.record, { w: 5, l: 3, p: 1 });
assert.deepEqual([nhl.graded, nhl.units, nhl.units_risked, nhl.roi, nhl.flat_roi], [9, 1, 10, 10, 12.5]);
assert.deepEqual([nhl.streak, nhl.last10], [null, null]);
const nfl = sportRow(c, 'NFL');
assert.deepEqual([nfl.roi, nfl.flat_roi], [null, 50]);            // unknown stake: no ROI, flat ROI only
const nba = sportRow(c, 'NBA');
assert.deepEqual([nba.graded, nba.units, nba.roi], [0, null, null]);
assert.equal(sportRow({ splits: null }, 'NHL').graded, null);      // no splits: unknown, never zero
assert.equal(JSON.stringify(c), before);                          // board data untouched
console.log('Pro picks sport leaderboard passed.');
