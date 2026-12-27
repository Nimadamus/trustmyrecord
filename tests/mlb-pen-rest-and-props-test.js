#!/usr/bin/env node
'use strict';
/**
 * MLB_PEN_REST_20261226, MLB_TTO_FIT_20261226 and MLB_PROPS_20261226.
 * Rested relievers come first when the workload ledger is loaded, nothing moves without
 * it, and the player chances are counted from the same simulated games as the averages.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const FILE = process.env.MLB_ENGINE || path.join(__dirname, '..', 'static', 'js', 'mlb-simulator.js');
const source = fs.readFileSync(FILE, 'utf8');
const el = () => ({ id: '', style: { setProperty() {} }, classList: { toggle() {}, add() {}, remove() {} }, attributes: {}, innerHTML: '', textContent: '', value: '',
  addEventListener() {}, setAttribute() {}, getAttribute() { return null; }, appendChild() {}, removeChild() {}, querySelector() { return null; }, querySelectorAll() { return []; } });
const ctx = { window: { URL: {} }, document: { readyState: 'complete', getElementById: el, querySelector: el, querySelectorAll() { return []; }, addEventListener() {}, createElement: el, body: el() },
  console: { info() {}, log() {}, warn() {}, error() {} }, Math, Number, Date, Promise, JSON, String, Array, Object, isNaN, parseFloat, parseInt, setTimeout, clearTimeout, Blob: class {}, navigator: {},
  fetch: () => Promise.reject(new Error('offline test')), CONFIG: { api: { baseUrl: '' } } };
ctx.window.document = ctx.document; ctx.window.TMR_MLB_WORKLOAD_V2 = true; ctx.window.TMR_MLB_STARTER_RESIDUAL = 0.08;
vm.runInNewContext(source, ctx);
const S = ctx.window.TMRMlbSimulator, G = S._engine, live = G.state.liveContext;
let bad = 0, n = 0;
const ok = (label, c) => { n++; if (!c) bad++; console.log((c ? '  ok - ' : '  FAIL - ') + label); };

live.playerStats = {}; live.bullpenWorkload = {}; live.playerProfiles = live.playerProfiles || {};
const [A, B] = S.localTeams.current;
function club(team, base) {
  const players = [], teamId = String(G.teamIds[team.abbreviation]);
  const arm = (i, name, era, saves, holds, gs) => {
    const id = base + i; players.push({ name, position: 'P', mlbId: id, teamId });
    live.playerStats[id + ':pitching'] = { inningsPitched: gs ? '150.0' : '50.0', gamesStarted: gs, gamesPlayed: gs || 55, era: String(era), saves, holds, strikeOuts: 50, baseOnBalls: 18, hits: 44, homeRuns: 5, battersFaced: gs ? 620 : 208, earnedRuns: 20, runs: 21 };
    return id;
  };
  const ids = { sp: arm(0, team.abbreviation + ' Starter', 3.9, 0, 0, 30), cl: arm(1, team.abbreviation + ' Closer', 2.5, 30, 0, 0), su: arm(2, team.abbreviation + ' Setup', 2.8, 2, 25, 0) };
  for (let k = 1; k <= 6; k++) ids['m' + k] = arm(2 + k, team.abbreviation + ' Mid' + k, 3 + k / 5, 0, 1, 0);
  for (let k = 0; k < 9; k++) players.push({ name: team.abbreviation + ' Bat' + k, position: ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'][k], mlbId: base + 50 + k, teamId });
  return { ids, roster: { teamId, players }, starter: { name: team.abbreviation + ' Starter', mlbId: ids.sp, era: 3.9 } };
}
const a = club(A, 100000), b = club(B, 200000);
const names = (post) => G.evRelieverArms(a.roster, a.starter, !!post, A).ordered.map((x) => x.name.split(' ').pop()).join();
const w = (availability, daysRest) => ({ availability, daysRest, pitchesYesterday: 0, pitchesLast3d: 0, appsLast3d: 0 });
live.teamRosters = { [A.abbreviation]: a.roster, [B.abbreviation]: b.roster };
const ledger = (over) => { const byId = {}; Object.entries(a.ids).forEach(([k, id]) => { byId[id] = over[k] || w('available', 3); }); live.bullpenWorkload = { [A.abbreviation]: { byId, count: Object.keys(byId).length } }; };

const plain = names(), plainPost = names(true);
ok('no ledger: best three by ERA, then setup and closer (' + plain + ')', plain === 'Mid3,Mid2,Mid1,Setup,Closer');
ledger({}); ok('an equally rested pen keeps the same order', names() === plain);
ledger({ m1: w('available', 1), m2: w('available', null) });
ok('rested arms are named before one who pitched yesterday or sat a week', names() === 'Mid5,Mid4,Mid3,Setup,Closer');
ledger({ m1: w('unavailable', 1), cl: w('unavailable', 1) });
ok('a tired closer brings in one more middle arm', names() === 'Mid5,Mid4,Mid3,Mid2,Setup,Closer');
ok('postseason order is untouched by the ledger', names(true) === plainPost);

const prng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const run = (games) => {
  const I = G.buildEventInputs(A, B, a.starter, b.starter, 4.4, 4.5, { away: a.roster, home: b.roster }, null, null);
  const used = {}; let runs = 0, arms = 0; const rnd = prng(7), bb = prng(11);
  for (let i = 0; i < games; i++) { const g = G.evSimGame(I.awaySide, I.homeSide, rnd, null, null, bb); runs += g.aRuns + g.hRuns; I.awaySide.pitchers.forEach((p) => { if (p.acc.bf) { used[p.name] = (used[p.name] || 0) + 1; arms++; } }); }
  return { used, runs: runs / games, arms: arms / games, note: I.awaySide.ledgerNote };
};
live.bullpenWorkload = {}; const base = run(1500);
ledger({ m1: w('limited', 1), su: w('limited', 1), cl: w('unavailable', 1) }); const tired = run(1500);
ok('unavailable closer never pitches', !tired.used[A.abbreviation + ' Closer'] && base.used[A.abbreviation + ' Closer'] > 300);
ok('limited arms sit when four others are free, and only mop up behind them', !tired.used[A.abbreviation + ' Setup'] && (tired.used[A.abbreviation + ' Mid1'] || 0) < 0.1 * 1500);
ok('note names both, each under its own reason', tired.note.unavailable.join() === A.abbreviation + ' Closer' && tired.note.limited.join() === A.abbreviation + ' Setup');
ok('scoring stays level (' + base.runs.toFixed(2) + ' vs ' + tired.runs.toFixed(2) + ')', Math.abs(base.runs - tired.runs) < 0.6);
ok('pitchers per game stay realistic (' + base.arms.toFixed(2) + ' vs ' + tired.arms.toFixed(2) + ')', base.arms > 3.4 && base.arms < 5.2 && tired.arms > 3.4 && tired.arms < 5.2);
live.bullpenWorkload = {};

const res = S.simulate(A, B, {}, 'props-seed-1', false, null), avg = res.averages;
const mean = (c) => c.reduce((s, x, v) => s + x * v, 0) / c.reduce((s, x) => s + x, 0);
const rows = ['away', 'home'].flatMap((s) => avg[s].batters.map((r) => [r, ['h', 'hr', 'rbi', 'r', 'sb', 'bb', 'so']]).concat([[avg[s].pitchers[0], ['so', 'outs', 'er', 'h', 'bb']]]));
ok('18 batters and 2 starters carry counts', rows.length === 20 && rows.every(([r]) => r.dist));
ok('counts and averages are the same games', rows.every(([r, ks]) => ks.every((k) => Math.abs(mean(r.dist[k]) - r[k]) < 0.0051)));
ok('total bases add up', avg.away.batters.every((r) => Math.abs(mean(r.dist.tb) - (r.h + r.b2 + 2 * r.b3 + 3 * r.hr)) < 0.04));
ok('a higher bar is never likelier', rows.every(([r]) => [0, 1, 2, 3].every((k) => G.distAtLeast(r, 'so', k) >= G.distAtLeast(r, 'so', k + 1))));
const html = G.propChances(res);
ok('table shows the asked chances', ['6+ strikeouts', '1+ H', '2+ TB', '>HR<', 'Avg outs', 'Avg earned runs'].every((t) => html.includes(t)) && (html.match(/<tr[ >]/g) || []).length === 29);
ok('no dash characters in the table', !/[\u2013\u2014]/.test(html));
const old = JSON.parse(JSON.stringify(res)); ['away', 'home'].forEach((s) => { old.averages[s].batters.forEach((r) => delete r.dist); old.averages[s].pitchers.forEach((r) => delete r.dist); });
ok('an older saved result shows no table', G.propChances(old) === '');
console.log('\nmlb-pen-rest-and-props-test: ' + (bad ? bad + ' FAILED' : n + ' passed'));
process.exit(bad ? 1 : 0);
