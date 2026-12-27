#!/usr/bin/env node
'use strict';
/**
 * MLB_SPLIT_20261226: the two files the MLB page downloads are built from
 * static/js/mlb-simulator.js and play exactly the same games as it does.
 * Fails when someone edits the source and forgets node scripts/build_mlb_sim_bundle.cjs.
 */
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const source = read('static/js/mlb-simulator.js').replace(/\r\n/g, '\n');
const page = read('static/js/mlb-simulator.min.js'), engine = read('static/js/mlb-simulator-engine.min.js'), html = read('mlb-simulator/index.html');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 12);
let bad = 0, n = 0;
const ok = (label, c) => { n++; if (!c) bad++; console.log((c ? '  ok - ' : '  FAIL - ') + label); };

const id = sha(source);
ok('both files were built from this source (' + id + ')', page.slice(0, 300).includes('source ' + id) && engine.slice(0, 300).includes('source ' + id));
ok('the page file asks for this exact engine file', page.includes('/static/js/mlb-simulator-engine.min.js?v=' + sha(engine.replace(/\r\n/g, '\n'))));
ok('the page loads the built file, not the source', /src="\/static\/js\/mlb-simulator\.min\.js\?v=[0-9a-f]{12}"/.test(html) && !/src="\/static\/js\/mlb-simulator\.js/.test(html));
ok('each file is under 200 KB', page.length < 200000 && engine.length < 200000);

function load(code, onScript) {
  const el = () => ({ id: '', style: { setProperty() {} }, classList: { toggle() {}, add() {}, remove() {} }, attributes: {}, innerHTML: '', textContent: '', value: '',
    addEventListener() {}, setAttribute() {}, getAttribute() { return null; }, appendChild() {}, removeChild() {}, querySelector() { return null; }, querySelectorAll() { return []; } });
  const clock = 1782000000000;
  class FixedDate extends Date { constructor(...a) { super(...(a.length ? a : [clock])); } static now() { return clock; } }
  const ctx = { window: { URL: {}, addEventListener() {} }, console: { info() {}, log() {}, warn() {}, error() {} }, Date: FixedDate, Promise, setTimeout, clearTimeout, Blob: class {}, navigator: {},
    fetch: () => Promise.reject(new Error('offline test')), CONFIG: { api: { baseUrl: '' } } };
  let s = 5; ctx.seeded = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  ctx.document = { readyState: 'complete', getElementById: el, querySelector: el, querySelectorAll() { return []; }, addEventListener() {}, createElement: el, body: el(), head: { appendChild(x) { if (onScript) onScript(ctx, x); } } };
  ctx.window.document = ctx.document; ctx.window.TMR_MLB_WORKLOAD_V2 = true; ctx.window.TMR_MLB_STARTER_RESIDUAL = 0.08;
  vm.createContext(ctx); vm.runInContext('Math.random = seeded', ctx); vm.runInContext(code, ctx);
  return ctx;
}
function play(S) {
  const t = S.localTeams.current, out = [];
  [[0, 1], [7, 19], [12, 4], [28, 15]].forEach(([a, h], i) => out.push(S.simulate(t[a], t[h], {}, 'bundle-seed-' + i, false, null)));
  const past = (S.localTeams.historical || []).slice(0, 2);
  if (past.length === 2) out.push(S.simulate(past[0], past[1], {}, 'bundle-old', false, null));
  return out;
}

(async () => {
  const whole = load(source).window.TMRMlbSimulator;
  const asked = [];
  let fail = 1;
  const split = load(page, (ctx, s) => { asked.push(s.src); setTimeout(() => { if (fail-- > 0) return s.onerror(); vm.runInContext(engine, ctx); s.onload(); }, 0); });
  const S = split.window.TMRMlbSimulator;
  ok('the engine is not in the page file', S.simulate === undefined && typeof S.renderResult !== 'object');
  await split.window.TMR_MLB_ENGINE_LOADER();
  ok('a failed download is tried once more', asked.length === 2 && /&r=/.test(asked[1]));
  ok('the same names are exported', Object.keys(whole).join() === Object.keys(S).join() && Object.keys(whole._engine).join() === Object.keys(S._engine).join());
  ok('and each is the same kind of thing', Object.keys(whole._engine).every((k) => typeof whole._engine[k] === typeof S._engine[k]) && Object.keys(whole).every((k) => typeof whole[k] === typeof S[k]));
  const one = play(whole).map((r) => JSON.stringify(r)), two = play(S).map((r) => JSON.stringify(r));
  ok('same seeds give identical games, box scores and averages (' + one.length + ' matchups, ' + Math.round(one.join('').length / 1024) + ' KB compared)', one.length >= 4 && one.every((x, i) => x === two[i]));
  // Two clubs with real style rosters and season lines, so the averages and the pen order run too.
  const rostered = (X) => {
    const G = X._engine, live = G.state.liveContext, pair = X.localTeams.current.slice(3, 5);
    live.playerStats = {}; live.teamRosters = {}; live.bullpenWorkload = {};
    pair.forEach((team, t) => {
      const teamId = String(G.teamIds[team.abbreviation]), players = [], byId = {};
      for (let i = 0; i < 10; i++) {
        const id = 100000 * (t + 1) + i; players.push({ name: team.abbreviation + ' Arm' + i, position: 'P', mlbId: id, teamId });
        live.playerStats[id + ':pitching'] = { inningsPitched: i ? '50.0' : '150.0', gamesStarted: i ? 0 : 30, gamesPlayed: i ? 55 : 30, era: String(2.4 + i / 5), saves: i === 1 ? 30 : 0, holds: i === 2 ? 25 : 0, strikeOuts: 50, baseOnBalls: 18, hits: 44, homeRuns: 5, battersFaced: i ? 208 : 620, earnedRuns: 20, runs: 21 };
        byId[id] = { availability: i === 1 ? 'unavailable' : 'available', daysRest: 1 + i % 5, pitchesYesterday: 0, pitchesLast3d: 0, appsLast3d: 0 };
      }
      for (let k = 0; k < 9; k++) players.push({ name: team.abbreviation + ' Bat' + k, position: ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'][k], mlbId: 100000 * (t + 1) + 50 + k, teamId });
      live.teamRosters[team.abbreviation] = { teamId, players }; live.bullpenWorkload[team.abbreviation] = { byId, count: 10 };
    });
    const r = X.simulate(pair[0], pair[1], {}, 'draw', false, null);
    return [JSON.stringify(r), G.propChances(r)];
  };
  const p1 = rostered(whole), p2 = rostered(S);
  ok('and with full rosters the same game and player chances table', p1[1].length > 1000 && p1[0] === p2[0] && p1[1] === p2[1]);
  const never = load(page, (ctx, s) => setTimeout(() => s.onerror(), 0));
  const why = await never.window.TMR_MLB_ENGINE_LOADER().then(() => null, (e) => e);
  ok('two failed downloads report a missing engine and can be tried again', !!why && why.engineMissing === true && never.window.TMR_MLB_ENGINE_LOADER() instanceof Promise);
  console.log('\nmlb-bundle-test: ' + (n - bad) + ' passed' + (bad ? ', ' + bad + ' FAILED' : ''));
  process.exit(bad ? 1 : 0);
})();
