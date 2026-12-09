'use strict';
/* Offline test of scripts/build_mlb_projected_lineups.js with a mock statsapi: one club of 12 hitters, 40 finished games,
   a regular placed on the injured list, a catcher, a righty starter due. */
const assert = require('assert');
const { build } = require('../scripts/build_mlb_projected_lineups.js');
const CLUB = 111, OPP = 112, TODAY = '2026-05-11';
const ids = [101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112]; // 101 = catcher, 109 injured, 110 to 112 bench
const day = (i) => new Date(Date.parse('2026-04-01T00:00:00Z') + i * 864e5).toISOString().slice(0, 10);
const games = [], boxes = {};
for (let i = 0; i < 40; i++) {
  const pk = 9000 + i, date = day(i);
  games.push({ gamePk: pk, officialDate: date, gameNumber: 1, dayNight: 'night', status: { abstractGameState: 'Final' },
    teams: { home: { team: { id: CLUB } }, away: { team: { id: OPP } } } });
  const nine = ids.slice(0, 9).map((x) => (x === 105 && i % 5 === 0 ? 110 : x === 109 && i >= 36 ? 110 : x)); // 105 rests every fifth game, 110 fills in
  const side = (order, base) => { const players = {}; order.forEach((id, k) => { players['ID' + id] = { person: { id }, battingOrder: String((k + 1) * 100) }; });
    return { players, pitchers: [base] }; };
  boxes[pk] = { teams: { home: side(nine, 900), away: side(nine.map((x) => x + 1000), 901) } };
}
games.push({ gamePk: 9100, officialDate: TODAY, gameNumber: 1, dayNight: 'night', status: { abstractGameState: 'Preview' },
  teams: { home: { team: { id: CLUB }, probablePitcher: { id: 900 } }, away: { team: { id: OPP }, probablePitcher: { id: 901 } } } });
const people = {};
ids.forEach((i) => { people[i] = { id: i, fullName: 'P' + i, birthDate: '1995-01-01', batSide: { code: 'R' }, pitchHand: { code: 'R' }, primaryPosition: { abbreviation: i === 101 ? 'C' : '1B' } }; });
ids.forEach((i) => { people[i + 1000] = { id: i + 1000, fullName: 'Q' + i, birthDate: '1995-01-01', batSide: { code: 'L' }, pitchHand: { code: 'R' }, primaryPosition: { abbreviation: i === 101 ? 'C' : '1B' } }; });
people[900] = { id: 900, fullName: 'SP', birthDate: '1990-01-01', pitchHand: { code: 'R' }, batSide: { code: 'R' }, primaryPosition: { abbreviation: 'P' } };
people[901] = { id: 901, fullName: 'SP2', birthDate: '1990-01-01', pitchHand: { code: 'L' }, batSide: { code: 'R' }, primaryPosition: { abbreviation: 'P' } };
const tx = [{ id: 1, person: { id: 109 }, typeCode: 'SC', date: day(36), description: 'placed 1B P109 on the 10-day injured list' }];
const calls = []; 
const mockFetch = async (url) => { calls.push(url); let body;
  if (/\/schedule\?/.test(url)) body = { dates: [{ date: TODAY, games }] };
  else if (/\/boxscore/.test(url)) body = boxes[url.match(/game\/(\d+)\//)[1]];
  else if (/\/people\?/.test(url)) body = { people: url.match(/personIds=([\d,]+)/)[1].split(',').map((x) => people[x]).filter(Boolean) };
  else if (/\/transactions\?/.test(url)) body = { transactions: tx };
  else throw new Error('unexpected ' + url);
  return { ok: true, json: async () => body }; };
(async () => {
  const { out } = await build({ fetch: mockFetch, today: TODAY, days: 1, state: { season: '2026', games: {} }, now: 'x' });
  const nine = out.lineups[`${CLUB}|${TODAY}|1`];
  assert(nine && nine.length === 9, 'a nine is projected');
  const got = nine.map((x) => x.id);
  assert(!got.includes(109), 'the man on the injured list is left out');
  assert(got.includes(101), 'the catcher is in');
  const regulars = [101, 102, 103, 104, 105, 106, 107, 108].every((i) => got.includes(i)); assert(regulars, 'all eight healthy regulars are in');
  assert(got.includes(110), 'the fill-in takes the injured man spot');
  assert.strictEqual(got[0], 101, 'leadoff man stays leadoff');
  console.log('builder test ok, order', got.join(','));
})().catch((e) => { console.error(e); process.exit(1); });
