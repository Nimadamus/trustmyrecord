#!/usr/bin/env node
'use strict';
/**
 * mlb-rates-feed-test.js -- PROJECTED_RATES_20261207.
 *
 *   1. The committed daily table is sane and loads in the page engine.
 *   2. The run targets, starter share and starter length used by the winner model are the
 *      same with and without the table.
 *   3. Every game played on the table reconciles: team score, batters and pitchers agree.
 *   4. A historical club, a broken table or no table runs the engine without it.
 *   5. One matchup's rates never reach another.
 *   6. The expected total is sane, reads only its own game's weather, and the games average it.
 *   7. The play text agrees with the bases and the kind of out.
 *   8. A game played again from what the page archives is the same game.
 *   9. The daily job: a suspended game finished late, and scoring changes.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '..');
const feed = JSON.parse(fs.readFileSync(path.join(root, 'static', 'data', 'mlb-rates.json'), 'utf8'));
const job = require(path.join(root, 'scripts', 'build_mlb_rates.cjs'));
job.assertSane(feed);
const code = fs.readFileSync(path.join(root, 'static', 'js', 'mlb-simulator.js'), 'utf8');
const prng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// The players closest to league average, so the daily table can change without moving the limits below.
const L = feed.lg, hits = L.b1 + L.b2 + L.b3, runs = (so, bb, hr, hf) => 0.7 * bb + 2.1 * hr + (1 - so - bb - hr) * hf;
const near = (o, f, l) => Object.keys(o).map((id) => [Math.abs(f(o[id]) - l), id]).filter((x) => x[0] > 1e-9).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[1]);
const inPlay = 1 - L.so - L.bb - L.hr, one = (0.89 * L.b1 + 1.27 * L.b2 + 1.62 * L.b3) / inPlay;
const bats = near(feed.bat, (b) => 0.7 * b[2] + 2.1 * b[3] + 1.62 * b[4] + 1.27 * b[5] + 0.89 * b[6], runs(L.so, L.bb, L.hr, one));
const arms = near(feed.pit, (p) => runs(p[0], p[1], p[2], one * p[3]), runs(L.so, L.bb, L.hr, one));

function load(batted) {
  const el = () => ({ style: { setProperty() {} }, classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } }, addEventListener() {}, setAttribute() {}, getAttribute() { return null; }, appendChild() {}, removeChild() {}, querySelector() { return null; }, querySelectorAll() { return []; }, textContent: '', innerHTML: '', value: '', disabled: false });
  const ctx = {
    window: { URL: {}, location: { search: '', href: '', pathname: '/mlb-simulator/' }, addEventListener() {}, TMR_MLB_WORKLOAD_V2: true, TMR_MLB_STARTER_RESIDUAL: 0.08 },
    document: { readyState: 'complete', getElementById: el, addEventListener() {}, createElement: el, querySelector() { return null; }, querySelectorAll() { return []; }, body: el() },
    console: { log() {}, warn() {}, error() {}, info() {} }, Math, Number, Date, Promise, JSON, setTimeout, clearTimeout, Blob: class {}, navigator: {},
    fetch: () => Promise.reject(new Error('offline')), CONFIG: { api: { baseUrl: '' } },
  };
  ctx.window.document = ctx.document;
  if (batted) ctx.window.TMR_MLB_BB_TABLE = batted;
  vm.runInNewContext(code, ctx);
  const sim = ctx.window.TMRMlbSimulator, c = sim._engine.state.liveContext, P = {}, ro = {}, T = {};
  c.playerStats = {}; c.playerSplits = {}; c.playerProfiles = {}; c.priorStats = {}; c.teamRosters = {}; c.bullpenWorkload = {};
  [['away', 'SD', 135, 0], ['home', 'SEA', 136, 1]].forEach(([s, ab, team, k]) => {
    const pos = ['CF', 'SS', 'RF', '1B', '3B', 'LF', 'DH', '2B', 'C', 'OF', 'IF', 'C', 'OF'];
    const players = pos.map((p, i) => { const id = +bats[k * 13 + i]; c.playerProfiles[id] = { batSide: { code: feed.bat[id][0] }, pitchHand: { code: 'R' } }; return { name: ab + ' Batter ' + i, position: p, mlbId: id, teamId: team }; });
    for (let i = 0; i < 9; i += 1) {
      const id = +arms[k * 9 + i], st = i === 0;
      c.playerStats[id + ':pitching'] = { inningsPitched: st ? '150.0' : '55.0', outs: st ? 450 : 165, era: '4.10', earnedRuns: st ? 68 : 25, runs: st ? 73 : 27, hits: st ? 140 : 50, strikeOuts: st ? 145 : 58, baseOnBalls: st ? 48 : 20, homeRuns: st ? 20 : 7, battersFaced: st ? 630 : 232, gamesStarted: st ? 27 : 0, gamesPlayed: st ? 27 : 55, gamesPitched: st ? 27 : 55, saves: i === 8 ? 25 : 0, numberOfPitches: st ? 2450 : 900 };
      c.playerProfiles[id] = { pitchHand: { code: i % 3 ? 'R' : 'L' }, batSide: { code: 'R' } };
      players.push({ name: ab + ' Pitcher ' + i, position: 'P', mlbId: id, teamId: team });
      if (st) P[s] = { name: ab + ' Pitcher 0', mlbId: id, era: 4.1 };
    }
    ro[s] = { teamId: team, players }; c.teamRosters[ab] = ro[s];
    T[s] = { abbreviation: ab, name: ab, era: 'current', offense: 100, startingPitching: 100, bullpen: 100, runPrevention: 100 };
  });
  const G = sim._engine;
  ['away', 'home'].forEach((s) => { P[s].quality = G.pitcherQualityFor(P[s].mlbId, 4.1); });
  const build = (a, h) => G.buildEventInputs(a || T.away, h || T.home, P.away, P.home, 4.3, 4.6, ro, null, null);
  const play = (I, n) => { const out = []; for (let k = 0; k < n; k += 1) { const z = G.evSimGame(I.awaySide, I.homeSide, prng(k * 7919 + 5), { scoring: [], el: G.elNewLog() }, null, prng(k * 104729 + 7)); out.push(check(G, I, z)); } return out; };
  return { sim, G, T, P, ro, build, play };
}
function check(G, I, z) {
  const S = { away: I.awaySide, home: I.homeSide }, R = { away: z.aRuns, home: z.hRuns }, r = {};
  for (const s of ['away', 'home']) {
    const b = G.evAllBatters(S[s]).map((x) => x.b.acc), p = S[s === 'away' ? 'home' : 'away'].pitchers.map((x) => x.acc);
    const sum = (l, k) => l.reduce((t, x) => t + (x[k] || 0), 0);
    assert.strictEqual(sum(b, 'r'), R[s], s + ' batters scored a different number of runs than the team');
    assert.strictEqual(sum(p, 'r'), R[s], s + ' runs differ from the pitchers they faced');
    for (const k of ['h', 'hr', 'bb', 'so']) assert.strictEqual(sum(b, k), sum(p, k), s + ' ' + k + ' differ between batters and pitchers');
    assert.strictEqual(sum(b, 'pa'), sum(p, 'bf'), s + ' plate appearances differ from batters faced');
    assert.strictEqual(sum(b, 'b1') + sum(b, 'b2') + sum(b, 'b3') + sum(b, 'hr'), sum(b, 'h'));
    r[s] = [R[s], sum(b, 'h'), sum(b, 'pa'), sum(b, 'so')];
  }
  assert.notStrictEqual(z.aRuns, z.hRuns, 'a finished game is tied');
  return r;
}
let bad = 0;
const t = (name, fn) => { try { fn(); console.log('  PASS  ' + name); } catch (e) { bad += 1; console.log('  FAIL  ' + name + '\n        ' + e.message); } };
const on = load(), off = load();
t('the committed table loads', () => assert.ok(on.sim.setRateFeed(feed)));
t('winner model inputs do not read the table', () => {
  for (const s of ['away', 'home']) {
    assert.strictEqual(JSON.stringify(on.G.starterShare(on.P[s])), JSON.stringify(off.G.starterShare(off.P[s])));
    assert.strictEqual(JSON.stringify(on.G.evStarterOuts(on.P[s])), JSON.stringify(off.G.evStarterOuts(off.P[s])));
    assert.strictEqual(JSON.stringify(on.G.starterResidualRunAdjustment(on.P[s])), JSON.stringify(off.G.starterResidualRunAdjustment(off.P[s])));
  }
});
t('the table is used for two current clubs', () => { assert.ok(on.build().awaySide.rates); assert.strictEqual(off.build().awaySide.rates, null); });
t('400 games reconcile and stay in a real range', () => {
  const g = on.play(on.build(), 400), m = [0, 1, 2, 3].map((i) => g.reduce((q, x) => q + x.away[i] + x.home[i], 0) / 800);
  assert.ok(m[0] > 3.6 && m[0] < 5.4, 'runs ' + m[0]); assert.ok(m[1] > 7 && m[1] < 10, 'hits ' + m[1]);
  assert.ok(m[2] > 35 && m[2] < 41, 'plate appearances ' + m[2]); assert.ok(m[3] > 6 && m[3] < 11, 'strikeouts ' + m[3]);
});
t('historical club: same games as without the table', () => {
  const old = Object.assign({}, on.T.away, { era: 'historical' });
  assert.strictEqual(on.build(old).awaySide.rates, null);
  assert.deepStrictEqual(on.play(on.build(old), 25), off.play(off.build(old), 25));
});
t('two matchups do not mix', () => {
  const alone = on.play(on.build(), 15), I = on.build(), old = Object.assign({}, on.T.home, { era: 'historical' });
  on.play(on.build(null, old), 3);
  assert.deepStrictEqual(on.play(I, 15), alone);
});
t('a broken table is refused', () => {
  const x = load();
  for (const b of [null, {}, { v: 2 }, Object.assign({}, feed, { lg: null }), Object.assign({}, feed, { pit: null })]) assert.strictEqual(x.sim.setRateFeed(b), null);
  assert.deepStrictEqual(x.play(x.build(), 10), off.play(off.build(), 10));
});
const ID = { ARI: 109, ATL: 144, BAL: 110, BOS: 111, CHC: 112, CWS: 145, CIN: 113, CLE: 114, COL: 115, DET: 116, HOU: 117, KC: 118, LAA: 108, LAD: 119, MIA: 146, MIL: 158, MIN: 142, NYM: 121, NYY: 147, ATH: 133, PHI: 143, PIT: 134, SD: 135, SF: 137, SEA: 136, STL: 138, TB: 139, TEX: 140, TOR: 141, WSH: 120 };
const club = (ab, era) => ({ abbreviation: ab, era: era || 'current' });
t('expected totals are in a real range for every pair of clubs', () => {
  const v = [];
  for (const a of Object.keys(ID)) for (const h of Object.keys(ID)) if (a !== h) v.push(on.sim.expectedTotal(club(a), club(h), null, null, {}));
  assert.strictEqual(v.length, 870); assert.ok(v.every((x) => x > 5 && x < 16), 'range ' + Math.min(...v) + ' to ' + Math.max(...v));
  const m = v.reduce((x, y) => x + y, 0) / v.length; assert.ok(Math.abs(m - 2 * feed.tot.lgr) < 1, 'mean ' + m + ' against ' + 2 * feed.tot.lgr);
});
t('posted weather moves the total the right way, weather from another game does not', () => {
  const c = on.G.state.liveContext, keep = c.todaySchedule;
  const game = (a, h, w) => ({ venue: { id: feed.tot.team[ID[h]][6] }, dayNight: 'night', gameType: 'R', teams: { away: { team: { id: ID[a] } }, home: { team: { id: ID[h] } } }, weather: w });
  const T = (w, a) => { c.todaySchedule = { games: [game(a || 'STL', 'CHC', w)] }; return on.sim.expectedTotal(club('STL'), club('CHC'), null, null, {}); };
  const out = T({ condition: 'Clear', temp: '85', wind: '15 mph, Out To CF' }), into = T({ condition: 'Clear', temp: '45', wind: '15 mph, In From CF' });
  assert.ok(out > into + 0.5, out + ' against ' + into);
  const other = T({ condition: 'Clear', temp: '85', wind: '15 mph, Out To CF' }, 'MIL');
  c.todaySchedule = null;
  assert.strictEqual(other, on.sim.expectedTotal(club('STL'), club('CHC'), null, null, {}));
  c.todaySchedule = keep;
});
t('no expected total for a historical club, one club against itself, or no table', () => {
  assert.strictEqual(on.sim.expectedTotal(club('STL', 'historical'), club('CHC'), null, null, {}), null);
  assert.strictEqual(on.sim.expectedTotal(club('CHC'), club('CHC'), null, null, {}), null);
  assert.strictEqual(off.sim.expectedTotal(club('STL'), club('CHC'), null, null, {}), null);
  const x = load(), old = Object.assign({}, feed); delete old.tot; assert.ok(x.sim.setRateFeed(old));
  assert.strictEqual(x.sim.expectedTotal(club('STL'), club('CHC'), null, null, {}), null);
});
t('simulated games average the runs they were asked for', () => {
  const g = on.play(on.build(), 3000), m = g.reduce((q, x) => q + x.away[0] + x.home[0], 0) / g.length;
  console.log('        asked 8.90, simulated ' + m.toFixed(2)); assert.ok(Math.abs(m - 8.9) < 0.6, 'simulated ' + m);
});
t('play text agrees with the bases and the kind of out', () => {
  const file = fs.readFileSync(path.join(root, 'mlb-simulator', 'index.html'), 'utf8').match(/\/static\/data\/mlb-battedball-[\w.]+\.json/)[0];
  const x = load(JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'))); x.sim.setRateFeed(feed);
  let force = 0, air = 0, sf = 0;
  for (let k = 0; k < 300; k += 1) {
    const w = k % 2 ? x : on, I = w.build(), el = w.G.elNewLog(); // with and without the batted ball table
    w.G.evSimGame(I.awaySide, I.homeSide, prng(k * 7919 + 5), { scoring: [], el }, null, prng(k * 104729 + 7));
    for (const e of el.events) {
      if (e.eventType !== 'PA') continue;
      const r = e.result, d = r.detail, reached = e.baseStateAfter.includes(e.batterSlot);
      if (r.code === 'OUT' && reached) { force += 1; assert.ok(r.force && r.bip.type === 'GB' && /grounds into a force out.*Runner out at (second|third|home)/.test(d), d); }
      if (r.force) assert.ok(r.code === 'OUT' && reached, d);
      if (r.airDp) { air += 1; assert.ok(r.bip.type !== 'GB' && !/grounds/.test(d), d); }
      if (r.code === 'SF') { sf += 1; assert.strictEqual(r.bip.type, 'FB', d); }
      if (r.code === 'GIDP') assert.ok(!/second to second/.test(d) && r.bip.type === 'GB', d);
    }
  }
  assert.ok(force > 50 && air > 5 && sf > 20, [force, air, sf].join());
});
t('the box carries the date of the rate table it was played with', () => {
  const box = (w) => w.G.buildBoxScore(w.T.away, w.T.home, w.P.away, w.P.home, 4.3, 4.6, 0.5, 0.5, 'seed-1', true, w.ro, w.build(), null);
  assert.ok(/^\d{4}-\d\d-\d\d$/.test(feed.through)); assert.strictEqual(box(on).rateTable, feed.through); assert.strictEqual(box(off).rateTable, null);
  assert.ok(/^\d{4}-\d\d-\d\d$/.test(box(on).rateDay)); assert.strictEqual(box(off).rateDay, null);
});
t('no runner disappears, passes another or moves back in the play log, walk-offs included', () => {
  const n = (a) => a.filter((v) => v !== null).length, old = Object.assign({}, on.T.away, { era: 'historical' });
  // with the table, without it, and the table loaded with a historical club
  for (const [w, away] of [[on], [off], [on, old]]) {
  let ends = 0;
  for (let k = 0; k < 1500; k += 1) {
    const I = w.build(away), el = w.G.elNewLog(); w.G.evSimGame(I.awaySide, I.homeSide, prng(k * 7919 + 5), { scoring: [], el }, null, prng(k * 104729 + 7));
    for (const e of el.events) {
      if (e.eventType !== 'PA') continue;
      if (/Walk-off/i.test(e.result.detail)) ends += 1;
      assert.strictEqual(n(e.baseStateBefore) + 1, n(e.baseStateAfter) + e.runsScored.length + e.outsAfter - e.outsBefore, k + ' ' + e.result.detail);
      const from = (s) => e.baseStateBefore.indexOf(s) + 1, on3 = e.baseStateAfter, at = [0, 1, 2].filter((b) => on3[b] !== null);
      const bad1 = at.some((b, i) => from(on3[b]) > b + 1 || (i && from(on3[b]) < from(on3[at[i - 1]])) || e.runsScored.some((r) => from(r.runnerSlot) < from(on3[b])));
      assert.ok(!bad1, k + ' ' + e.baseStateBefore + ' to ' + on3 + ' ' + e.result.detail);
    }
  }
  assert.ok(ends > 50, ends + ' walk-offs');
  }
});
t('what the page archives plays the same game again', () => {
  const rec = fs.readFileSync(path.join(root, 'static', 'js', 'mlb-sim-history-record.js'), 'utf8');
  const part = rec.slice(rec.indexOf('  var MODEL_INPUT_KEYS'), rec.indexOf('  /**', rec.indexOf('  function modelInputs()')));
  const inputs = (sim) => JSON.parse(JSON.stringify(new Function('sim', part + '; return modelInputs();')(() => sim)));
  const play = (w, away, home, seed, post) => { w.sim.state.simulationCount = 10; return w.sim.simulate(away, home, {}, seed, false, null, post ? { postseason: post } : undefined); };
  const bare = () => { const w = load(); const c = w.G.state.liveContext; Object.keys(c).forEach((k) => { delete c[k]; }); w.sim.setRateFeed(feed); return w; };
  const score = (r) => [r.boxScore.away.runs, r.boxScore.home.runs, r.awayWin, JSON.stringify(r.boxScore.players)].join();
  const moved = { priorStats: 0, bullpenWorkload: 0, teamPrior: 0, __postseason: 0 };
  for (let k = 0; k < 6; k += 1) {
    const w = load(); w.sim.setRateFeed(feed);
    const c = w.G.state.liveContext, cur = (a) => w.sim.localTeams.current.find((x) => x.abbreviation === a);
    c.bullpenWorkload = {}; c.priorStats = {}; c.teamSeason = {}; c.teamPrior = {};
    ['away', 'home'].forEach((s, h) => {
      const ab = w.T[s].abbreviation, byId = {};
      w.ro[s].players.forEach((p, i) => {
        if (p.position === 'P' && i > 13 && i < 18) byId[p.mlbId] = { availability: 'unavailable', daysRest: 0, pitchesYesterday: 30, pitchesLast3d: 60, appsLast3d: 3 };
        c.priorStats[p.mlbId] = p.position === 'P' ? { hitting: null, pitching: { outs: 500, earnedRuns: h ? 95 : 50, era: '1.00' } }
          : { hitting: { plateAppearances: 600, atBats: 540, hits: h ? 125 : 165, doubles: 30, triples: 0, homeRuns: 20, baseOnBalls: 50, hitByPitch: 5, sacFlies: 5, ops: '.800' }, pitching: null };
      });
      c.bullpenWorkload[ab] = { fetchedAt: 1, byId, count: 4 };
      c.teamSeason[ab] = { rs: 100, ra: 100, gp: 20 }; c.teamPrior[ab] = { rspg: h ? 4 : 5, rapg: h ? 5 : 4 };
    });
    const post = { round: 'WS', gameType: 'W', label: 'Game 7', shortLabel: 'WS Game 7', gameNumber: 7, elimination: true };
    const r = play(w, cur('SD'), cur('SEA'), 'again-' + k, post); w.sim.state.simulation = r;
    const kept = inputs(w.sim), want = score(r);
    const again = (skip) => {
      const z = bare(), s = JSON.parse(JSON.stringify(kept)); if (skip) { assert.ok(s[skip], skip + ' is archived'); delete s[skip]; }
      for (const key of Object.keys(s)) if (!/^__/.test(key)) z.G.state.liveContext[key] = s[key];
      return score(play(z, s.__awayTeam, s.__homeTeam, 'again-' + k, s.__postseason));
    };
    assert.strictEqual(again(), want, 'replay ' + k);
    for (const key of Object.keys(moved)) if (again(key) !== want) moved[key] += 1;
  }
  assert.ok(Object.values(moved).every((v) => v > 0), 'each input matters: ' + JSON.stringify(moved));
});
t('runners score in base order, lead runner first, with and without the table', () => {
  // the run that decides the game picks the losing pitcher, so the order inside one play matters
  for (const w of [on, off]) {
    const seen = {};
    for (let k = 0; k < 600; k += 1) {
      const I = w.build(), el = w.G.elNewLog(); w.G.evSimGame(I.awaySide, I.homeSide, prng(k * 7919 + 5), { scoring: [], el }, null, prng(k * 104729 + 7));
      for (const e of el.events) {
        if (e.eventType !== 'PA' || e.runsScored.length < 2) continue;
        const b = e.runsScored.map((r) => e.baseStateBefore.indexOf(r.runnerSlot) + 1);
        seen[e.result.code] = (seen[e.result.code] || 0) + 1;
        assert.ok(b.every((v, i) => !i || v < b[i - 1]), k + ' ' + b + ' ' + e.result.detail);
      }
    }
    assert.ok(seen.HR > 100 && seen['3B'] > 5, JSON.stringify(seen));
  }
});
t('a suspended game finished late does not move a pitcher back', () => {
  const st = job.newState(), start = (d, np) => job.learnDay(st, d, [{ pk: 1, sides: [{ bat: [], pit: [[7, 18, 24, 5, 1, 2, 6, np, 0]] }] }]);
  st.season = 2027; st.lg = { o: 160, p: 900, n: 10 };
  start('2027-04-01', 90); st.through = '2027-04-01'; start('2027-04-06', 95); st.through = '2027-04-06'; start('2027-04-03', 40);
  assert.deepStrictEqual([st.pit[7].ls, st.pit[7].lp, st.pit[7].g, st.pit[7].c[0]], ['2027-04-06', 95, 3, 72]);
});
t('a scoring change passes the official totals check, a missed game does not', () => {
  const off = [9000, 2000, 400, 30, 260, 800, 2000, 90];
  assert.strictEqual(job.countsDiffer([9000, 1999, 400, 28, 260, 800, 2000, 90], off), false);
  assert.strictEqual(job.countsDiffer([8925, 1984, 397, 30, 258, 793, 1984, 89], off), true);
  assert.strictEqual(job.countsDiffer([9000, 2000, 400, 30, 280, 800, 2000, 90], off), true);
});
console.log(bad ? bad + ' failed' : 'all passed');
process.exit(bad ? 1 : 0);
