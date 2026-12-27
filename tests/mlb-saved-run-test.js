#!/usr/bin/env node
'use strict';
/* SIM_ONE_RESULT_20261208. The MLB run sent to the public history is the projected final
   and the projected box score the page shows. Real engine results, no network.
   With --backend <path> the payloads also go through that checkout's own validation. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const at = process.argv.indexOf('--backend');
const backend = at > 0 ? path.resolve(process.argv[at + 1]) : null;

const el = () => ({ style: { setProperty() {} }, classList: { toggle() {}, add() {}, remove() {} }, attributes: {},
  addEventListener() {}, setAttribute() {}, getAttribute() { return null; }, appendChild() {}, removeChild() {},
  querySelector() { return null; }, querySelectorAll() { return []; } });
const ctx = {
  console: { info() {}, log() {}, warn() {}, error() {} }, URL, URLSearchParams, Intl,
  setTimeout, clearTimeout, setInterval, clearInterval, Blob: class {}, MutationObserver: class { observe() {} },
  navigator: {}, location: new URL('https://trustmyrecord.com/mlb-simulator/'),
  fetch: () => Promise.reject(new Error('offline test')), CONFIG: { api: { baseUrl: '' } },
};
ctx.window = ctx;
ctx.document = { readyState: 'complete', getElementById: el, querySelector: () => null, querySelectorAll: () => [],
  addEventListener() {}, createElement: el, body: el() };
vm.createContext(ctx);
vm.runInContext(read('static/js/tmr-sim-share.js'), ctx);
vm.runInContext(read('static/js/mlb-simulator.js'), ctx);
const source = read('static/js/mlb-sim-history-record.js');
const end = source.lastIndexOf('})();');
vm.runInContext(source.slice(0, end) + '  window.buildPayloadForTest = buildPayload;\n' + source.slice(end), ctx);
const M = ctx.TMRMlbSimulator;
const plain = (o) => JSON.parse(JSON.stringify(o));
const sum = (rows, k) => rows.reduce((a, r) => a + r[k], 0);

let n = 0, differed = 0;
const teams = M.localTeams.current;
const fx = JSON.parse(read('tests/fixtures/mlb-sim-ws2026-tb-mil-inputs.json'));
const live = M.state.liveContext;
for (const k of ['teamRosters', 'playerStats', 'playerProfiles', 'playerSplits']) live[k] = Object.assign(live[k] || {}, fx[k]);
const club = (a) => teams.find((t) => t.abbreviation === a);
for (let i = 0; i < 8; i++) {
  // Seven with real rosters and starters, either club at home; one with no roster loaded.
  const flip = i % 2, bare = i === 7;
  const result = bare ? M.simulate(teams[0], teams[9], {}, 'saved-bare', false, null)
    : M.simulate(club(flip ? 'MIL' : 'TB'), club(flip ? 'TB' : 'MIL'), live, 'saved-' + i, false, 'clear',
      { awayPitcher: flip ? fx.homePitcher : fx.awayPitcher, homePitcher: flip ? fx.awayPitcher : fx.homePitcher });
  const one = M.onePrediction(result);
  const box = M.projectedBox(result, one);
  const p = plain(ctx.buildPayloadForTest(result));
  // SIM_LIVE_GAME_20261227: what is saved is the game that was played, innings included.
  assert.deepStrictEqual([p.away_score, p.home_score], [result.boxScore.away.runs, result.boxScore.home.runs]);
  assert.strictEqual(p.team_stats.record, undefined);
  assert.strictEqual(p.extra_innings, !!result.boxScore.extraInnings);
  assert.strictEqual(p.team_stats.away.innings.reduce((a, v) => a + v, 0), p.away_score, 'innings add to the final');
  for (const side of ['away', 'home']) {
    const t = p.team_stats[side], b = p.player_stats[side].batters, arms = p.player_stats[side].pitchers;
    const other = p.team_stats[side === 'away' ? 'home' : 'away'];
    assert.deepStrictEqual([t.runs, t.hits, t.errors], [box[side].team.r, box[side].team.h, box[side].team.e]);
    assert(Number.isInteger(t.errors), 'errors are whole');
    if (bare) continue;
    assert.deepStrictEqual([sum(b, 'r'), sum(b, 'h'), sum(b, 'hr')], [t.runs, t.hits, t.home_runs]);
    assert.deepStrictEqual([sum(arms, 'r'), sum(arms, 'h')], [other.runs, other.hits]);
    assert(b.length >= 9 && b.every((x) => x.name && !/\(/.test(x.name) && x.pos), side + ' batter names and positions');
    assert(arms.every((x) => x.name && /^\d+\.[012]$/.test(x.ip)), side + ' pitchers');
  }
  if (backend) {
    const v = require(path.join(backend, 'routes/mlbSimHistory.js'))._validateRun(p);
    assert(!v.error, v.error);
    const checked = require(path.join(backend, 'services/simArchive/mlbIntegrity.js')).checkMlbRun(v.row);
    assert.deepStrictEqual(checked.invalid, []);
    assert.deepStrictEqual(checked.warnings, bare ? ['away_batters_missing', 'home_batters_missing'] : []);
  }
  if (p.away_score !== Number(one.away) || p.home_score !== Number(one.home)) differed++;
  // A result saved before averages were kept is recorded as it was played.
  const old = plain(ctx.buildPayloadForTest(Object.assign({}, result, { averages: null })));
  assert.deepStrictEqual([old.away_score, old.home_score, old.team_stats.record], [result.boxScore.away.runs, result.boxScore.home.runs, undefined]);
  n++;
}
assert(differed > 0, 'the played games must differ from the projection for this to test anything');

// SIM_SAVED_ESPN_20261209: a run whose box is the played game keeps the ESPN box the page printed.
let played = 0, subTagged = 0;
ctx.TMR_MLB_WORKLOAD_V2 = true;   // as mlb-simulator/index.html sets it
for (let i = 0; i < 4; i++) {
  const flip = i % 2;
  const result = M.simulate(club(flip ? 'MIL' : 'TB'), club(flip ? 'TB' : 'MIL'), live, 'played-' + i, false, 'clear',
    { awayPitcher: flip ? fx.homePitcher : fx.awayPitcher, homePitcher: flip ? fx.awayPitcher : fx.homePitcher, matchOne: true });
  const one = M.onePrediction(result);
  const box = M.projectedBox(result, one);
  if (!box.away.played) continue;
  played++;
  const p = plain(ctx.buildPayloadForTest(result));
  const dec = plain(M.playedDecisions(result.boxScore)), notes = plain(M.playedNotes(result, box));
  for (const side of ['away', 'home']) {
    const t = p.team_stats[side], ps = p.player_stats[side];
    assert.deepStrictEqual(t.innings, plain(box[side].innings.filter((v) => v !== 'X')), side + ' innings are the played line');
    assert.strictEqual(t.innings.reduce((a, v) => a + v, 0), t.runs, side + ' innings add to the final');
    assert.deepStrictEqual(ps.notes.batting, notes[side].batting);
    assert.deepStrictEqual(ps.notes.fielding, notes[side].fielding);
    assert.deepStrictEqual(ps.notes.subs, plain(M.playedSubNotes(result, side).list));
    ps.pitchers.forEach((x, j) => {
      assert.strictEqual(x.decision, dec[x.name], x.name + ' decision');
      assert.strictEqual(x.strikes, box[side].pitchers[j].strikes);
    });
    ps.batters.forEach((x, j) => {
      const sa = box[side].batters[j].seasonAvg;
      assert.strictEqual(x.seasonAvg, sa === null || sa === undefined || sa === '' ? null : Number(sa), 'season AVG never invented');
      assert(!('lob' in x), 'the ESPN table carries no LOB column');
    });
    const tags = ps.batters.map((x) => x.sub_tag).filter(Boolean).sort();
    const letters = ps.notes.subs.map((n) => n.split('-')[0]);
    tags.forEach((t) => assert(letters.includes(t), side + ' letter ' + t + ' has a note'));
    ps.notes.subs.forEach((n) => { const t = n.split('-')[0]; if (ps.batters.length < 12) assert(ps.batters.some((x) => x.sub_tag === t), side + ' note ' + t + ' has a batter row'); });
    subTagged += tags.length;
  }
  assert.deepStrictEqual(p.player_stats.game_notes.pitching, notes.pitching);
  assert(Object.values(dec).includes('W') && Object.values(dec).includes('L'), 'a W and an L ' + JSON.stringify(dec) + ' ' + JSON.stringify([result.boxScore.derivedWinPitcherName, result.boxScore.derivedLosePitcherName]));
  if (backend) {
    const v = require(path.join(backend, 'routes/mlbSimHistory.js'))._validateRun(p);
    assert(!v.error, v.error);
    const checked = require(path.join(backend, 'services/simArchive/mlbIntegrity.js')).checkMlbRun(v.row);
    assert.deepStrictEqual(checked.invalid, []);
    assert.deepStrictEqual(checked.warnings, []);
    assert.deepStrictEqual(v.row.player_stats.game_notes, p.player_stats.game_notes, 'notes survive validation');
    for (const side of ['away', 'home']) assert.deepStrictEqual(v.row.player_stats[side].batters.map((x) => x.sub_tag || null), p.player_stats[side].batters.map((x) => x.sub_tag || null), 'sub letters survive validation');
  }
}
assert(played >= 3, 'matchOne must find the played game: ' + played);
console.log('PASS mlb-saved-run: ' + n + ' engine results, ' + played + ' played boxes, ' + subTagged + ' sub letters' + (backend ? ', accepted by the server checks' : ''));
process.exit(0);
