#!/usr/bin/env node
'use strict';
/* SIM_PROJECTED_BOX_20261207. The projected box score is whole numbers that add up to the
   projected score. Uses the page functions themselves with generated averages. No network. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
// The named function declarations of a page script, cut out by their indentation.
function pick(file, names) {
  const src = read(file);
  return names.map((n) => {
    const m = new RegExp('^( *)function ' + n + '\\(.*(?:\\}$|\\n[\\s\\S]*?\\n\\1\\}$)', 'm').exec(src);
    assert(m, file + ' has no ' + n);
    return m[0];
  }).join('\n');
}
function load(code, names) {
  const ctx = {};
  vm.runInNewContext(code + '\nthis.out = { ' + names.join(', ') + ' };', ctx);
  return ctx.out;
}
let seed = 7;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const sum = (rows, k) => rows.reduce((a, r) => a + r[k], 0);
const whole = (o, why) => Object.keys(o).forEach((k) => { if (typeof o[k] === 'number') assert(Number.isInteger(o[k]) && o[k] >= 0, why + ' ' + k + ' ' + o[k]); });

const CORE = ['wholeColumn', 'scoredColumn', 'means'];
const core = pick('static/js/tmr-sim-core.js', CORE);
const S = 'var S = { wholeColumn: wholeColumn, scoredColumn: scoredColumn, means: means };\n';
const nba = load(core + '\n' + S + pick('static/js/nba-simulator-app.js', ['playerLines']), ['playerLines']);
const nhl = load(core + '\n' + S + pick('static/js/nhl-simulator-app.js', ['skaterLines', 'goalieLine']), ['skaterLines', 'goalieLine']);
const mlb = load(pick('static/js/mlb-simulator.js', ['wholeColumn', 'playedBox', 'plainPlayerName', 'projectedBox']), ['projectedBox']);
const players = (n, make) => Array.from({ length: n }, (x, i) => {
  const s = make(), stats = {};
  Object.keys(s).forEach((k) => { stats[k] = { mean: s[k] }; });
  return { name: 'P' + i, stats };
});
const total = (rows, k) => rows.reduce((a, r) => a + r.stats[k].mean, 0);

const N = 2000;
for (let i = 0; i < N; i++) {
  // NBA: the points add up to the score, and three-pointers fit inside a player's points.
  let rows = players(10, () => ({ points: rnd() * 23, rebounds: rnd() * 9, assists: rnd() * 7, threes: rnd() * 3 }));
  let score = Math.round(total(rows, 'points')) + (i % 3) - 1;
  let lines = nba.playerLines(rows, String(score)).map((r) => r.line);
  lines.forEach((l) => { whole(l, 'nba'); assert(3 * l.threes <= l.points); });
  assert.strictEqual(sum(lines, 'points'), score);

  // SIM_BOX_ESPN_20261209: with full stat rows the FG, 3PT and FT splits rebuild each player's points.
  rows = players(10, () => ({ points: rnd() * 23, rebounds: rnd() * 9, assists: rnd() * 7, threes: rnd() * 3, minutes: 10 + rnd() * 28,
    fga: rnd() * 18, tpa: rnd() * 8, ftm: rnd() * 5, fta: rnd() * 6, oreb: rnd() * 3, steals: rnd() * 2, blocks: rnd() * 2, turnovers: rnd() * 3, fouls: rnd() * 4 }));
  score = Math.round(total(rows, 'points')) + (i % 3) - 1;
  lines = nba.playerLines(rows, String(score)).map((r) => r.line);
  lines.forEach((l) => {
    whole(l, 'nba full');
    assert.strictEqual(2 * l.fgm + l.threes + l.ftm, l.points, 'FG identity');
    assert(l.fgm >= l.threes && l.fga >= l.fgm && l.tpa >= l.threes && l.fta >= l.ftm, 'made within attempts');
    assert(l.fga >= l.tpa && l.fgm - l.threes <= l.fga - l.tpa, 'two point makes within two point attempts');
    assert.strictEqual(l.oreb + l.dreb, l.rebounds, 'rebound split');
  });
  assert.strictEqual(sum(lines, 'points'), score);

  // NHL: goals add up to the score, points are goals plus assists, no goal without a shot.
  rows = players(18, () => ({ goals: rnd() * 0.36, assists: rnd() * 0.6, shots: rnd() * 3.2 }));
  score = Math.round(total(rows, 'goals')) + (i % 2);
  lines = nhl.skaterLines(rows, String(score)).map((r) => r.line);
  lines.forEach((l) => { whole(l, 'nhl'); assert.strictEqual(l.points, l.goals + l.assists); assert(l.shots >= l.goals); });
  assert.strictEqual(sum(lines, 'goals'), score);
  assert(sum(lines, 'assists') <= 2 * score);
  assert.strictEqual(Number(nhl.goalieLine(players(1, () => ({ saves: 26.4, goals_against: 2.8 }))[0], String(score))[0].line.goals_against), score);
  rows = players(18, () => ({ goals: rnd() * 0.36, assists: rnd() * 0.6, shots: rnd() * 3.2, toi: 8 + rnd() * 18, blocked: rnd() * 2, hits: rnd() * 3, pim: rnd() }));
  nhl.skaterLines(rows, String(score)).forEach((r) => {
    const l = r.line;
    assert(/^\d+:[0-5]\d$/.test(l.toi), 'toi ' + l.toi);
    [l.blocked, l.hits, l.pim].forEach((v) => assert(Number.isInteger(v) && v >= 0));
  });
  [null, 0, 31.6, score - 1].forEach((shots) => {
    const g = nhl.goalieLine(players(1, () => ({ saves: 26.4, goals_against: 2.8 }))[0], String(score), shots)[0].line;
    assert.strictEqual(g.goals_against, score);
    assert.strictEqual(g.shots_against, g.saves + g.goals_against, 'SA = SV + GA');
    assert(g.saves >= 0 && (g.shots_against === 0 ? g.save_pct === '' : /^(1\.000|\.\d{3})$/.test(g.save_pct)), 'sv% ' + g.save_pct);
  });

  // MLB: batting adds up to the score and the other staff allows exactly that.
  const side = () => {
    const batters = Array.from({ length: 9 }, (x, slot) => ({ slot, name: 'B' + slot, ab: 3.3 + rnd(), r: 0.2 + rnd() * 0.6, h: 0.5 + rnd() * 0.8, hr: rnd() * 0.25, rbi: 0.2 + rnd() * 0.6, bb: rnd() * 0.6, so: 0.4 + rnd() }));
    const team = {};
    ['ab', 'r', 'h', 'hr', 'rbi', 'bb', 'so'].forEach((k) => { team[k] = sum(batters, k); });
    const pitchers = ['Starter', 'Bullpen'].map((name) => ({ name, outs: 8 + rnd() * 9, h: 2 + rnd() * 4, r: 1 + rnd() * 2, er: 0.8 + rnd(), bb: 1 + rnd(), so: 3 + rnd() * 3, hr: rnd() }));
    const staff = { name: 'Team' };
    ['outs', 'h', 'r', 'er', 'bb', 'so', 'hr'].forEach((k) => { staff[k] = sum(pitchers, k); });
    return { batters, team, pitchers, staff };
  };
  const averages = { away: side(), home: side() };
  const before = JSON.stringify(averages);
  let a = Math.round(averages.away.team.r), h = Math.round(averages.home.team.r);
  if (a === h) { if (i % 2) a++; else h++; }
  const one = { away: String(a), home: String(h), winner: h > a ? 'home' : 'away' };
  const box = mlb.projectedBox({ averages }, one);
  assert.strictEqual(JSON.stringify(averages), before, 'the averages are not changed');
  ['away', 'home'].forEach((s) => {
    const t = box[s].team, men = box[s].batters, arms = box[s === 'away' ? 'home' : 'away'];
    assert.strictEqual(t.r, Number(one[s]));
    ['ab', 'r', 'h', 'hr', 'rbi', 'bb', 'so'].forEach((k) => assert.strictEqual(sum(men, k), t[k], 'batting ' + k));
    men.forEach((m) => { whole(m, 'mlb'); assert(m.h >= m.hr && m.r >= m.hr && m.rbi >= m.hr && m.ab >= m.h + m.so); });
    ['h', 'r', 'hr', 'bb', 'so'].forEach((k) => assert.strictEqual(arms.staff[k], t[k], 'allowed ' + k));
    ['outs', 'h', 'r', 'er', 'bb', 'so', 'hr'].forEach((k) => assert.strictEqual(sum(arms.pitchers, k), arms.staff[k], 'pitching ' + k));
    arms.pitchers.forEach((p) => { whole(p, 'mlb pitching'); assert(p.r >= p.er && p.er >= p.hr && p.outs >= p.so); });
    assert(t.ab - t.h <= arms.staff.outs, 'outs');
    assert.strictEqual(arms.staff.outs, s === 'home' && one.winner === 'home' ? 24 : 27);
  });
}
console.log('PASS sim-projected-box: ' + N + ' generated games each for NBA, NHL and MLB');
