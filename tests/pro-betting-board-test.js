'use strict';
/* PRO_BOARD_V3_20261229: the shared Betting Board. Flags, wager types, the settled demo game and the public
   preview promise (no live side, pick, price, stake or handicapper reaches a visitor who is not a member). */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const src = read('static/js/tmr-betting-board.js');
require('../static/js/tmr-betting-board.js');
const { wagerOf, marketOf, addPicks } = globalThis.TMRBettingBoard._;

const g = { league: 'NFL', away: 'A', home: 'B', start: '2035-01-02T19:00:00Z' };
const pick = (market, side, more) => Object.assign({}, g, { market, bet_type: market, side, selection: side }, more);
const flags = (...picks) => addPicks([{ key: 'k', name: 'N', picks }]).map(p => p.flag);
assert.deepEqual(flags(pick('Spread', 'away'), pick('Spread', 'home')), ['both', 'both']);
assert.deepEqual(flags(pick('Spread', 'away'), pick('Moneyline', 'home')), ['both', 'both']);
assert.deepEqual(flags(pick('Spread', 'away'), pick('Moneyline', 'away')), ['', '']);        // two markets, one team
assert.deepEqual(flags(pick('Spread', 'away'), pick('Spread', 'away')), ['twice', 'twice']);
assert.deepEqual(flags(pick('Total', 'over'), pick('Total', 'under')), ['both', 'both']);
assert.deepEqual(flags(pick('Total', 'over'), pick('Spread', 'away')), ['', '']);
assert.deepEqual(flags(pick('Total', 'over'), pick('Total', 'under', { period: 'first_half' })), ['', '']);
assert.deepEqual(flags(pick('Spread', 'away'), pick('Spread', 'home', { start: '2035-01-03T19:00:00Z' })), ['', '']);
const two = addPicks([{ key: 'k1', picks: [pick('Spread', 'away')] }, { key: 'k2', picks: [pick('Spread', 'home')] }]);
assert.deepEqual(two.map(p => p.flag), ['', '']);                                            // two people never flag each other
assert.equal(wagerOf({ bet_type: 'Teaser' }), 'teaser');
assert.equal(wagerOf({ bet_type: 'Spread', wager: 'Alt spread' }), 'alt');
assert.equal(wagerOf({ bet_type: 'Player prop', player: 'P' }), 'props');
assert.equal(wagerOf({ bet_type: 'Spread', wager: 'straight' }), 'straight');
assert.equal(marketOf({ market: 'team_total' }), 'team_total');

/* the demo: a finished game, every result recomputed from the final score */
const demo = JSON.parse(read('static/data/pro-board-demo.json'));
const [as, hs] = demo.game.final;
assert.ok(Date.parse(demo.game.start) < Date.parse('2026-12-29T00:00:00Z'));
const seen = { won: 0, lost: 0, push: 0 };
for (const [h, , market, period, side, , , line, , , , result] of demo.picks) {
  assert.ok(demo.handicappers[h], 'pick has a record');
  assert.ok(result in seen, result);
  seen[result]++;
  if (period !== 'full') continue;
  const own = side === 'away' ? as - hs : hs - as;
  const m = market === 'moneyline' ? own : market === 'spread' ? own + line : market === 'total' ? (side === 'over' ? as + hs - line : line - as - hs) : null;
  if (m !== null) assert.equal(result, m > 0 ? 'won' : m < 0 ? 'lost' : 'push', JSON.stringify([market, side, line]));
}
assert.ok(seen.won > 0 && seen.lost > 0, 'both outcomes are shown');
for (const c of demo.handicappers) assert.ok(['X', 'Covers', 'TheRX', 'Predictem', 'SBR', 'Reddit', 'TrustMyRecord'].includes(c[0]) && c.length === 3, 'source and records only');
assert.ok(!/@|https?:|"name"|"key"/.test(JSON.stringify(demo)), 'no handle, link or key in the demo');

/* both pages use the one board, and the preview only knows the counts endpoint and the demo file */
const picks = read('pro/picks/index.html'), premium = read('premium/index.html');
for (const page of [picks, premium]) for (const m of ['/static/js/tmr-betting-board.js', '/static/css/tmr-betting-board.css', 'TMRBettingBoard.preview(']) assert.ok(page.includes(m), m);
assert.ok(picks.includes('TMRBettingBoard.mount('));
const preview = src.slice(src.indexOf('function preview('));
assert.ok(preview.includes('/pro/board-preview') && preview.includes('/static/data/pro-board-demo.json'));
assert.ok(!/pending-board|\/pro\/handicapper|\/pro\/consensus/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'the shared board never asks for member data itself');
assert.ok(!/filter\s*:\s*blur/.test(read('static/css/tmr-betting-board.css')), 'nothing is hidden with blur');
assert.ok(!/handicapperwatchdog/i.test(src + picks + premium), 'no Watchdog site links');
console.log('Betting Board passed (' + seen.won + ' won, ' + seen.lost + ' lost in the demo game).');
