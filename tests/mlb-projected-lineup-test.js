#!/usr/bin/env node
// MLB_PROJECTED_LINEUP_20261209. No network: a mock statsapi plus the projected lineup file.
// Fails on the engine before this change (it falls to the usual order).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(process.env.MLB_ENGINE || path.join(root, 'static', 'js', 'mlb-simulator.js'), 'utf8');
const NYY = 147;

const hitters = [
  [1, 'Spencer Jones', 'CF'], [2, 'Anthony Volpe', 'SS'], [3, 'George Lombard Jr.', 'SS'], [4, 'Ben Rice', 'DH'],
  [5, 'Jose Caballero', 'SS'], [6, 'Cody Bellinger', 'LF'], [7, 'Marco Luciano', 'SS'], [8, 'Aaron Judge', 'RF'],
  [9, 'Jasson Dominguez', 'RF'], [10, 'Austin Wells', 'C'], [11, 'Ryan McMahon', '3B'], [12, 'Luis Garcia Jr.', '1B'],
];
const arms = [];
for (let i = 0; i < 22; i += 1) arms.push([100 + i, 'Aaa Arm' + String.fromCharCode(65 + i), 'P']);
arms[20] = [120, 'Zed Ace', 'P'];      // sorts past the old 14 cap, like Yamamoto at index 20
const roster = { roster: hitters.concat(arms).map(([id, n, p]) => ({ person: { id, fullName: n }, position: { abbreviation: p }, status: { code: 'A' }, parentTeamId: NYY })) };

const usage = { season: 2026, players: {
  8: { n: 'Aaron Judge', s: 150, o: 2.1, p: { RF: 120, DH: 30 } },
  4: { n: 'Ben Rice', s: 148, o: 2.17, p: { '1B': 53, DH: 95 } },
  6: { n: 'Cody Bellinger', s: 150, o: 4, p: { LF: 140, RF: 10 } },
  1: { n: 'Spencer Jones', s: 75, o: 5.76, p: { RF: 29, CF: 34 } },
  10: { n: 'Austin Wells', s: 110, o: 7.5, p: { C: 110 } },
  11: { n: 'Ryan McMahon', s: 140, o: 6.5, p: { '3B': 140 } },
  5: { n: 'Jose Caballero', s: 118, o: 7.88, p: { SS: 66, '2B': 13 } },
  2: { n: 'Anthony Volpe', s: 61, o: 7.1, p: { SS: 49, '2B': 11 } },
  12: { n: 'Luis Garcia Jr.', s: 120, o: 4.5, p: { '1B': 100 } },
  3: { n: 'George Lombard Jr.', s: 42, o: 6.19, p: { SS: 42 } },
} };

let calls = [];
let scenario = {};
const d0 = new Date(); const TODAY = d0.getFullYear() + '-' + String(d0.getMonth() + 1).padStart(2, '0') + '-' + String(d0.getDate()).padStart(2, '0');
const nineIds = [8, 4, 6, 1, 10, 11, 5, 2, 12];
const posOf = { 8: 'RF', 4: 'DH', 6: 'LF', 1: 'CF', 10: 'C', 11: '3B', 5: 'SS', 2: '2B', 12: '1B', 999: 'LF' };
const pFile = (ids, ageH) => ({ generated: new Date(Date.now() - (ageH || 1) * 3600000).toISOString(), lineups: { [NYY + '|' + TODAY + '|1']: ids.map((id, k) => ({ id, p: .9, o: k + 1, n: id === 999 ? 'Gone Guy' : (hitters.find((h) => h[0] === id) || [0, 'P' + id])[1], pos: posOf[id] })) } });
function line(id, group) {
  return group === 'pitching'
    ? { era: id === 120 ? '2.50' : '4.50', gamesStarted: id === 120 ? 28 : (id < 106 ? 6 : 0), gamesPlayed: 30, inningsPitched: '100.0', wins: 5, losses: 5, whip: '1.20', strikeOuts: 90, baseOnBalls: 30, homeRuns: 10, battersFaced: 400 }
    : { plateAppearances: 500, atBats: 450, hits: 120, ops: '.750' };
}
function respond(url, failBatch) {
  calls.push(url);
  if (url.includes('/static/data/mlb-lineup-usage')) return usage;
  if (url.includes('/static/data/mlb-projected-lineups')) { if (!scenario.file) throw new Error('404'); return scenario.file; }
  if (url.includes('/schedule?sportId=1&date=')) { const g = { gamePk: 7, officialDate: TODAY, gameNumber: 1, status: { abstractGameState: 'Preview' }, teams: { home: { team: { id: NYY } }, away: { team: { id: 111 } } } }; if (scenario.posted) g.lineups = { homePlayers: scenario.posted.map((id) => ({ id, fullName: 'Posted' + id, primaryPosition: { abbreviation: posOf[id] } })) }; return { dates: [{ games: [g] }] }; }
  if (url.includes('/roster?rosterType=active')) return roster;
  if (url.includes('/roster?rosterType=fullRoster')) return { roster: [] };
  if (url.includes('/people?personIds=') && url.includes('sitCodes')) {
    if (failBatch) throw new Error('batch down');
    const ids = decodeURIComponent(url.match(/personIds=([^&]+)/)[1]).split(',').map(Number);
    return { people: ids.map((id) => ({ id, fullName: 'P' + id, pitchHand: { code: 'R' }, batSide: { code: 'L' }, stats: [
      { type: { displayName: 'season' }, group: { displayName: 'hitting' }, splits: [{ stat: line(id, 'hitting') }] },
      { type: { displayName: 'season' }, group: { displayName: 'pitching' }, splits: id >= 100 ? [{ stat: line(id, 'pitching') }] : [] },
      { type: { displayName: 'statSplits' }, group: { displayName: 'hitting' }, splits: [{ split: { code: 'vl' }, stat: { ops: '.700' } }, { split: { code: 'vr' }, stat: { ops: '.760' } }] },
    ] })) };
  }
  if (url.includes('/people?personIds=')) return { people: [] };
  let m = url.match(/people\/(\d+)\/stats\?stats=season&group=(\w+)/);
  if (m) { const id = Number(m[1]); return { stats: [{ splits: (m[2] === 'pitching' && id < 100) ? [] : [{ stat: line(id, m[2]) }] }] }; }
  if (url.includes('stats=statSplits')) return { stats: [{ splits: [{ split: { code: 'vl' }, stat: { ops: '.700' } }, { split: { code: 'vr' }, stat: { ops: '.760' } }] }] };
  m = url.match(/people\/(\d+)\?/);
  if (m) return { people: [{ id: Number(m[1]), fullName: 'P' + m[1], pitchHand: { code: 'R' }, batSide: { code: 'L' } }] };
  return { dates: [], transactions: [] };
}
function load(opts) {
  const o = opts || {};
  const el = () => ({ style: { setProperty() {} }, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {}, setAttribute() {}, getAttribute() { return null; }, appendChild() {}, removeChild() {}, querySelector() { return null; }, querySelectorAll() { return []; } });
  const f = (u) => {
    if (o.noUsage && String(u).includes('mlb-lineup-usage')) return Promise.resolve({ ok: false, status: 404, json: async () => ({}) });
    try { const body = respond(String(u), o.failBatch); return Promise.resolve({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(body)) }); } catch (e) { return Promise.reject(e); }
  };
  const ctx = { window: { location: { search: '' }, URL: {}, TMR_MLB_STATS_SEASON: '2026' }, document: { readyState: 'loading', addEventListener() {}, getElementById() { return null; }, querySelector() { return el(); }, querySelectorAll() { return []; }, createElement() { return el(); } },
    console: { info() {}, log() {}, warn() {}, error() {} }, Math, Number, Date, Promise, JSON, String, Array, Object, isNaN, parseFloat, parseInt, setTimeout, clearTimeout, AbortController, fetch: f, CONFIG: { api: { baseUrl: '' } } };
  ctx.window.document = ctx.document; ctx.window.fetch = f;
  vm.runInNewContext(src, ctx);
  return ctx.window.TMRMlbSimulator;
}
const team = (sim) => sim.localTeams.current.filter((t) => t.abbreviation === 'NYY')[0];
const pos9 = (r) => r.players.slice(0, 9).map((p) => String(p.position).toUpperCase());
const NINE = ['1B', '2B', '3B', 'C', 'CF', 'DH', 'LF', 'RF', 'SS'];

(async () => {
  const run = async (sc) => { scenario = sc; const sim = load(); calls = []; return sim.fetchTeamRoster(team(sim)); };
  const names = (r) => r.players.slice(0, 9).map((p) => p.mlbId);

  // 1. projected nine is used, in model order, with a catcher and one man per spot.
  let r = await run({ file: pFile(nineIds) });
  assert.strictEqual(r.lineupStatus, 'projected', 'status ' + r.lineupStatus);
  assert.deepStrictEqual(names(r), nineIds, 'model order kept');
  assert.strictEqual(pos9(r).slice().sort().join(), NINE.join());
  assert.strictEqual(r.lineupConfirmed, false);

  // 2. a projected man who is no longer on the active roster is replaced, nine stay, still labelled projected.
  r = await run({ file: pFile([8, 4, 6, 1, 10, 11, 5, 2, 999]) });
  assert.strictEqual(r.lineupStatus, 'projected');
  assert.ok(!names(r).includes(999), 'gone man dropped');
  assert.strictEqual(new Set(names(r)).size, 9, 'nine different men');
  assert.ok(r.players.slice(0, 9).some((p) => String(p.position).toUpperCase() === 'C'), 'catcher present');

  // 3. an official posted lineup always beats the projection.
  r = await run({ file: pFile(nineIds), posted: [1, 2, 3, 4, 5, 6, 7, 8, 9] });
  assert.strictEqual(r.lineupStatus, 'posted');

  // 4. a stale file (older than 40 hours) is ignored; so is a missing one.
  r = await run({ file: pFile(nineIds, 50) });
  assert.strictEqual(r.lineupStatus, 'usual', 'stale ignored');
  r = await run({});
  assert.strictEqual(r.lineupStatus, 'usual', 'missing file ignored');

  // 5. a file with a duplicated man is refused whole.
  r = await run({ file: pFile([8, 4, 6, 1, 10, 11, 5, 2, 8]) });
  assert.strictEqual(r.lineupStatus, 'usual', 'duplicate refused');

  console.log('mlb-projected-lineup-test ok');
})().catch((e) => { console.error(e); process.exit(1); });
