'use strict';
// MLB_SLATE_BOARD_20261226: the MLB board simulates first, with no sportsbook number in reach,
// opens two games to everyone and keeps the page's own state untouched.
const assert = require('assert');
require('../static/js/mlb-slate-board.js');
const B = globalThis.TMRMlbSlateBoard;
const T = (name, abbreviation) => ({ name, abbreviation, id: abbreviation, era: 'current' });
const teams = [T('New York Yankees', 'NYY'), T('Boston Red Sox', 'BOS'), T('Chicago Cubs', 'CHC'), T('St. Louis Cardinals', 'STL')];
const now = Date.now();
const row = (id, a, h, shift) => ({ id, away_team: a, home_team: h, commence_time: new Date(now + 3600000 * id).toISOString(), updated_at: new Date(now - 1000).toISOString(),
  bookmakers: [{ key: 'x', last_update: new Date(now - 1000).toISOString(), markets: [
    { key: 'h2h', outcomes: [{ name: a, price: 120 + shift }, { name: h, price: -140 - shift }] },
    { key: 'spreads', outcomes: [{ name: h, price: 150, point: -1.5 }, { name: a, price: -170, point: 1.5 }] },
    { key: 'totals', outcomes: [{ name: 'Over', price: -110, point: 8.5 + shift / 100 }, { name: 'Under', price: -110, point: 8.5 + shift / 100 }] }] }] });
const rows = (s) => [row(3, 'Boston Red Sox', 'Chicago Cubs', s), row(1, 'New York Yankees', 'Boston Red Sox', s), row(2, 'St. Louis Cardinals', 'Chicago Cubs', s)];
const calls = [];
const S = {
  state: { activeLiveContext: 'page', liveInputs: 'page', dataMode: 'live', simulationCount: 7, teams: { current: teams } },
  fetchTeamRoster: async () => ({}),
  selectedLiveContext: () => ({ scheduleGame: { id: 1 }, boardGame: { id: 9, price: -140 }, odds: { homePrice: -140 } }),
  pitcherOptionsFor: (t) => [{ id: 'P' + t.abbreviation }, { id: 'other' }],
  simulate(a, h, context, seed, up, wx, o) {
    calls.push(JSON.stringify({ a: a.name, h: h.name, context, seed, wx, o, active: S.state.activeLiveContext }));
    return { homeWin: 0.55, homeRuns: 4.61, awayRuns: 4.12 };
  }
};
(async () => {
  const g = B.upcoming(rows(0), teams, now);
  assert.deepEqual(g.map((x) => x.id), [1, 2, 3], 'soonest game first');
  assert.equal(B.upcoming([Object.assign(rows(0)[0], { away_team: 'Nobody' })], teams, now).length, 0);
  assert.equal(B.upcoming(rows(0), teams, now + 11 * 60000).length, 0, 'an old price is not shown as current');
  const free = await B.buildSlate(S, g, false);
  assert.deepEqual(free.games.map((x) => x.locked), [false, false, true]);
  assert.equal(calls.length, 2, 'locked games are not simulated');
  assert.equal(free.games[2].model_line, null); assert.equal(free.games[2].betting.moneyline.sim_home_win_prob, null);
  assert.deepEqual(free.games[0].model_line, { margin: 0.5, total: 8.7 });
  const first = calls.splice(0);
  first.forEach((c) => { assert.match(c, /"boardGame":null,"odds":null/); assert.doesNotMatch(c, /price|-140|8\.5|bookmaker/i); });
  const pro = await B.buildSlate(S, B.upcoming(rows(90), teams, now), true);
  assert.equal(pro.games.filter((x) => x.locked).length, 0);
  assert.deepEqual(calls.slice(0, 2), first, 'moving the market changes nothing the model is given');
  assert.notEqual(pro.games[0].betting.total.line, free.games[0].betting.total.line);
  assert.equal(S.state.activeLiveContext, 'page'); assert.equal(S.state.simulationCount, 7);
  console.log('mlb-slate-board-test passed');
})().catch((e) => { console.error(e); process.exit(1); });
