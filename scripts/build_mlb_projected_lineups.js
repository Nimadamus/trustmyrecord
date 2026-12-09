'use strict';
/* Builds static/data/mlb-projected-lineups.json: the batting nine each club is expected to send out for its next game(s),
   used by the MLB Simulator only when no official lineup is posted yet. Model: frozen gradient boosted trees fitted on
   2021-2026 starts (scripts/data/mlb-lineup-model.json); walk-forward 2025 and 2026 numbers are in docs/MLB_LINEUP_PROJECTION.md.
   Inputs: MLB Stats API schedule, final box scores (cached in scripts/mlb_lineup_hist_state.json), roster transactions, player bios.
   Writes nothing when the input looks wrong. Usage: node scripts/build_mlb_projected_lineups.js [--today YYYY-MM-DD] [--days 2] */
const fs = require('fs'), path = require('path');
const P = require('./lib/mlb-lineup-projection');
const API = 'https://statsapi.mlb.com/api/v1';
const ROOT = path.join(__dirname, '..');
const STATE = path.join(__dirname, 'mlb_lineup_hist_state.json');
const OUT = path.join(ROOT, 'static', 'data', 'mlb-projected-lineups.json');
const MODEL = path.join(__dirname, 'data', 'mlb-lineup-model.json');

const addDays = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
async function getJson(fetchFn, url) {
  for (let a = 0; a < 3; a++) { try { const r = await fetchFn(url); if (r.ok) return await r.json(); } catch (e) { /* retry */ } }
  throw new Error('fetch failed: ' + url);
}
/* One final box score -> per club starters (slot by id), bench men who appeared, and the opposing starter id. */
function parseBox(box) {
  const out = {};
  for (const side of ['home', 'away']) {
    const t = box.teams[side], st = {}, sub = [];
    for (const key of Object.keys(t.players || {})) {
      const bo = parseInt(t.players[key].battingOrder, 10);
      if (!bo) continue; const id = t.players[key].person.id;
      if (bo % 100 === 0 && bo >= 100 && bo <= 900) st[id] = bo / 100; else sub.push(id);
    }
    out[side] = { st, sub, sp: (t.pitchers || [])[0] || null };
  }
  return out;
}
const SC = (s) => (Object.keys(s.st).length === 9);

async function build(opts) {
  const fetchFn = opts.fetch || fetch, today = opts.today, days = opts.days || 2, year = today.slice(0, 4);
  const model = JSON.parse(fs.readFileSync(MODEL, 'utf8'));
  const state = opts.state || (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : { season: year, games: {} });
  if (state.season !== year) { state.season = year; state.games = {}; }
  const sched = await getJson(fetchFn, `${API}/schedule?sportId=1&gameType=R&startDate=${year}-02-15&endDate=${addDays(today, days)}&hydrate=probablePitcher`);
  const games = [];
  for (const d of sched.dates || []) for (const g of d.games || []) games.push({ pk: g.gamePk, date: g.officialDate || d.date, gn: g.gameNumber || 1, dn: g.dayNight || 'night',
    state: g.status && g.status.abstractGameState, home: g.teams.home.team.id, away: g.teams.away.team.id,
    hp: g.teams.home.probablePitcher && g.teams.home.probablePitcher.id, ap: g.teams.away.probablePitcher && g.teams.away.probablePitcher.id });
  const finals = games.filter((g) => g.state === 'Final' && g.date < today || (g.state === 'Final' && g.date <= today));
  for (const g of finals) {
    if (state.games[g.pk]) continue;
    const b = parseBox(await getJson(fetchFn, `${API}/game/${g.pk}/boxscore`));
    if (!SC(b.home) || !SC(b.away)) continue; // incomplete box: try again next run
    state.games[g.pk] = { date: g.date, gn: g.gn, dn: g.dn, home: g.home, away: g.away, h: b.home, a: b.away };
  }
  const played = Object.entries(state.games).map(([pk, g]) => Object.assign({ pk: Number(pk) }, g));
  if (played.length < 30) throw new Error('too few finished games: ' + played.length);
  const upcoming = games.filter((g) => g.state !== 'Final' && g.state !== 'Live' && g.date >= today && g.date <= addDays(today, days - 1));
  // people: bios for every man who started recently or may start
  const need = new Set(); played.forEach((g) => { for (const s of [g.h, g.a]) { Object.keys(s.st).forEach((i) => need.add(Number(i))); if (s.sp) need.add(s.sp); } });
  upcoming.forEach((g) => { if (g.hp) need.add(g.hp); if (g.ap) need.add(g.ap); });
  state.people = state.people || {};
  const miss = [...need].filter((i) => !state.people[i]);
  for (let i = 0; i < miss.length; i += 100) {
    const j = await getJson(fetchFn, `${API}/people?personIds=${miss.slice(i, i + 100).join(',')}`);
    for (const p of j.people || []) state.people[p.id] = [p.fullName, p.birthDate, p.batSide && p.batSide.code || '', p.pitchHand && p.pitchHand.code || '', p.primaryPosition && p.primaryPosition.abbreviation || ''];
  }
  // roster moves this season
  const tx = await getJson(fetchFn, `${API}/transactions?startDate=${year}-01-01&endDate=${today}&sportId=1`);
  const moves = {};
  for (const t of tx.transactions || []) { const p = t.person && t.person.id, dt = t.date, s = P.moveState(t); if (p && dt && s !== null) (moves[p] = moves[p] || []).push([dt, t.id || 0, s]); }
  Object.values(moves).forEach((l) => l.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1])));
  const startDates = {}, at = {};
  played.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.gn - b.gn || a.pk - b.pk));
  for (const g of played) for (const [club, s] of [[g.home, g.h], [g.away, g.a]]) for (const id of Object.keys(s.st)) { at[id] = String(club); (startDates[id] = startDates[id] || []).push(g.date); }
  const hand = (id) => (state.people[id] || [])[3] || '';
  const histFor = (club, g) => {
    const L = [];
    for (const x of played) {
      if (!(x.date < g.date || (x.date === g.date && x.gn < g.gn))) continue;
      const mine = x.home === club ? x.h : x.away === club ? x.a : null; if (!mine) continue;
      const opp = x.home === club ? x.a : x.h;
      L.push({ st: mine.st, sub: mine.sub, oh: hand(opp.sp), d: P.ordinal(x.date), n: x.dn === 'night', date: x.date });
    }
    return L.reverse();
  };
  const out = { generated: opts.now || new Date().toISOString(), season: year, trainedThrough: model.trained_through, lineups: {} };
  for (const g of upcoming) for (const [club, home, opp] of [[g.home, true, g.ap], [g.away, false, g.hp]]) {
    const hist = histFor(club, g); if (hist.length < 5) continue;
    const ctx = { date: g.date, oh: hand(opp), dn: g.dn === 'day' ? 'day' : 'night', gn: g.gn, home };
    const rows = P.candidates(String(club), hist, at, state.people, moves, startDates, ctx);
    const nine = P.projectNine(rows, model); if (!nine) continue;
    nine.forEach((x) => { const b = state.people[x.id] || []; x.n = b[0] || ''; x.pos = b[4] || ''; });
    out.lineups[`${club}|${g.date}|${g.gn}`] = nine;
  }
  return { out, state };
}

if (require.main === module) {
  const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const today = arg('--today', new Date(Date.now() - 8 * 36e5).toISOString().slice(0, 10)); // Pacific date
  build({ today, days: Number(arg('--days', 2)) }).then(({ out, state }) => {
    if (!Object.keys(out.lineups).length) { console.log('no upcoming games with enough history; nothing written'); return; }
    fs.writeFileSync(STATE, JSON.stringify(state)); fs.writeFileSync(OUT, JSON.stringify(out));
    console.log('projected', Object.keys(out.lineups).length, 'club lineups for', today);
  }).catch((e) => { console.error(e.message); process.exit(1); });
}
module.exports = { build, parseBox };
