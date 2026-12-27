'use strict';
/* SIM_LAB_20261226: the What-If Lab's own arithmetic, on small runs worked out by hand,
   plus a check that the file never reads an outside price. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, '..', 'static', 'js', 'tmr-sim-lab.js');
const M = require(FILE);
let n = 0;
const test = (name, fn) => { fn(); n += 1; console.log('ok ' + name); };
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);

// 10 games: home by 3 four times, home by 7 twice, away by 1 three times, one tie.
const run = {
  win_prob: 0.6, home: 24, away: 21, margin: 3, total: 45, runs: 10, game_runs: 60,
  joint: [[3, 41, 4], [7, 51, 2], [-1, 37, 3], [0, 40, 1]],
  game_margin: Array.from({ length: 60 }, (_, i) => (i < 30 ? 10 : -4)),
  game_total: Array.from({ length: 60 }, (_, i) => (i % 2 ? 50 : 40)),
  players: [
    { key: 'home:1', id: '1', side: 'home', name: 'Runner', pos: 'RB', stats: { rush_yards: Array.from({ length: 60 }, (_, i) => (i < 30 ? 90 + (i % 5) : 50 + (i % 5))) } },
    { key: 'away:2', id: '2', side: 'away', name: 'Steady', pos: 'WR', stats: { rec_yards: Array.from({ length: 60 }, (_, i) => 60 + (i % 7)) } },
  ],
};

test('win shares count ties for nobody', () => { near(M.winShare(run, 'home'), 0.6); near(M.winShare(run, 'away'), 0.3); });
test('spread chance, both sides add to one on half lines', () => {
  near(M.cover(run, 'home', -3.5), 0.2); near(M.cover(run, 'home', -2.5), 0.6); near(M.cover(run, 'away', 3.5), 0.8);
  [-7.5, -3.5, -0.5, 0.5, 2.5].forEach((l) => near(M.cover(run, 'home', l) + M.cover(run, 'away', -l), 1));
});
test('a whole number line leaves the push out', () => near(M.cover(run, 'home', -3), 2 / 6));
test('total chance', () => { near(M.over(run, 40.5), 0.6); near(M.over(run, 60.5), 0); });
test('fair price', () => { assert.strictEqual(M.fair(0.5), -100); assert.strictEqual(M.fair(0.6), -150); assert.strictEqual(M.fair(0.25), 300); assert.strictEqual(M.fair(0), null); assert.strictEqual(M.fair(1), null); });
test('median and ladders', () => {
  assert.strictEqual(M.quantile(run, 0, 0.5), 3);
  M.spreadLines('nfl', run, 'home').forEach((l) => { assert.ok(Math.abs(l % 1) === 0.5); const p = M.cover(run, 'home', l); assert.ok(p > 0 && p < 1); });
  M.totalLines('nfl', run).forEach((l) => assert.ok(Math.abs(l % 1) === 0.5));
});
test('player thresholds', () => { near(M.atLeast(run.players[0].stats.rush_yards, 75), 0.5); assert.deepStrictEqual(M.thresholds('nfl', 'rush_yards', run.players[0].stats.rush_yards), [75]); });
test('game script finds the player who moves and leaves the steady one out', () => {
  const s = M.script('nfl', run, 'home', 7, 3);
  assert.strictEqual(s.n, 30); assert.deepStrictEqual(s.rows.map((r) => r.name), ['Runner']); near(s.rows[0].inside - s.rows[0].outside, 40);
  near(s.share, 0.2);
});
test('a script never lists a player whose change is too small to see', () => {
  const r = JSON.parse(JSON.stringify(run));
  r.players = r.players.slice(0, 1);
  Object.keys(r.players[0].stats).forEach((k) => { r.players[0].stats[k] = r.game_margin.map((m) => (m >= 7 ? -0.4 : 0) + (m % 2) * 0.01); });
  assert.strictEqual(M.script('nfl', r, 'home', 7, 3).rows.filter((x) => /yards/.test(x.stat)).length, 0);
});
test('too few games gives no script', () => assert.deepStrictEqual(M.script('nfl', run, 'home', 50, 3).rows, []));
test('combo of team legs uses the score simulations', () => {
  const c = M.combo(run, [{ type: 'win', side: 'home' }, { type: 'over', line: 45.5 }]);
  assert.strictEqual(c.n, 10); near(c.joint, 0.2); near(c.naive, 0.6 * 0.2); near(c.ratio, 0.2 / 0.12);
});
test('a player leg moves every leg to the detailed games', () => {
  const c = M.combo(run, [{ type: 'win', side: 'home' }, { type: 'player', key: 'home:1', stat: 'rush_yards', min: 75 }, { type: 'under', line: 45.5 }]);
  assert.strictEqual(c.n, 60); near(c.joint, 0.25); near(c.naive, 0.125);
});
test('unrelated legs come out unrelated', () => {
  const c = M.combo({ ...run, joint: [[3, 50, 1], [3, 40, 1], [-3, 50, 1], [-3, 40, 1]] }, [{ type: 'win', side: 'home' }, { type: 'over', line: 45.5 }]);
  near(c.joint, c.naive);
});
test('a missing player gives no answer rather than a wrong one', () => assert.strictEqual(M.combo(run, [{ type: 'player', key: 'x', stat: 'pts', min: 1 }]), null));
test('player changes need more than chance and skip anyone absent', () => {
  const s = JSON.parse(JSON.stringify(run));
  s.players[0].stats.rush_yards = s.players[0].stats.rush_yards.map((v) => v - 40);
  const d = M.playerDeltas('nfl', run, s, 3);
  assert.strictEqual(d.length, 1); near(d[0].delta, -40);
  s.players.shift();
  assert.strictEqual(M.playerDeltas('nfl', run, s, 3).length, 0);
});
test('headline changes inside the noise are called flat', () => {
  assert.strictEqual(M.beyondNoise('nfl', 'win_prob', { win_prob: 0.6 }, { win_prob: 0.605 }, 10000), false);
  assert.strictEqual(M.beyondNoise('nfl', 'win_prob', { win_prob: 0.6 }, { win_prob: 0.52 }, 10000), true);
});
test('no outside price anywhere in the lab', () => {
  const src = fs.readFileSync(FILE, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.ok(!/odds|sportsbook|bookmaker|moneyline|h2h|consensus|closing|TMRSimBettor/i.test(src));
});
console.log(`sim-lab-math-test: ${n} passed`);
