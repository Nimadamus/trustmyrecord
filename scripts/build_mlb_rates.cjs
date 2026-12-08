'use strict';
/* =============================================================================
   build_mlb_rates.cjs                                        MLB_RATES_20261207
   Daily player rates and league averages for the MLB simulator box score.

     node scripts/build_mlb_rates.cjs                 learn finished days, write both files
     node scripts/build_mlb_rates.cjs --check         same, write nothing
     node scripts/build_mlb_rates.cjs --seed <dir>    rebuild the state from sched_<Y>.json + box_<Y>.jsonl

   Source: MLB Stats API schedule and box scores, GET only. Player rates learn from the
   regular season; the expected total (mlb_total_model.cjs) also from the postseason. A day is
   learned only when it is over, so the file never holds anything from a game that
   has yet to start. No sportsbook price or total is read anywhere in this file.

   State  scripts/mlb_rates_state.json   running sums only, no game history
   Output static/data/mlb-rates.json     what the page reads
   Yearly scripts/mlb_rates_fit.json     platoon factors, starter length weights and
                                         expected total weights, fitted offline on the seasons before SEASON
   ============================================================================= */
const fs = require('fs');
const path = require('path');
const T = require('./mlb_total_model.cjs');

const STATE = path.resolve(__dirname, 'mlb_rates_state.json');
const FIT = path.resolve(__dirname, 'mlb_rates_fit.json');
const OUT = path.resolve(__dirname, '..', 'static', 'data', 'mlb-rates.json');
const API = 'https://statsapi.mlb.com/api/v1';

/* Batter line: pa h b2 b3 hr bb so hbp.  Pitcher line kept for rates: bf h hr bb so. */
const zeros = (n) => Array(n).fill(0);
const add = (a, b) => { for (let i = 0; i < a.length; i += 1) a[i] += b[i]; };
const HL30 = Math.pow(0.5, 1 / 30);
const HL3 = Math.pow(0.5, 1 / 3);
const HL12 = Math.pow(0.5, 1 / 12);

function newState() {
  return { v: 1, season: 0, through: '', lb: zeros(8), bat: {}, pit: {}, lg: { o: 0, p: 0, n: 0 }, pending: [], recent: {}, tot: T.newTotals(), asof: '' };
}

/* New season: this year's sums become last year's, league sums restart at 15%. */
function roll(st, season) {
  if (season <= st.season) return;
  const gap = season - st.season > 1;
  const tot = zeros(8);
  for (const id of Object.keys(st.bat)) {
    const b = st.bat[id];
    if (b.c && !gap) add(tot, b.c);
    b.p = gap ? null : b.c || null; b.c = null;
    if (!b.p) delete st.bat[id];
  }
  for (const p of Object.values(st.pit)) { p.p = gap ? null : p.c || null; p.c = null; }
  st.lb = tot.map((x) => x * 0.15);
  st.season = season;
}

const leagueStart = (st) => (st.lg.n > 0 ? { o: st.lg.o / st.lg.n, p: st.lg.p / st.lg.n } : null);

/* games: [{ pk, sides: [{ bat: [[id, 8 counts]], pit: [[id, outs, bf, h, hr, bb, so, pitches, hbp]] }] }], one date. */
function learnDay(st, date, games) {
  if (!games.length) return;
  // A suspended game finished later never moves a pitcher's last start or last pitch count back.
  const L = leagueStart(st), late = date <= st.through;
  const day = zeros(8);
  let so = 0, sp = 0, sn = 0;
  for (const g of games.slice().sort((a, b) => a.pk - b.pk)) {
    for (const side of g.sides) {
      for (const r of side.bat) {
        const b = st.bat[r[0]] || (st.bat[r[0]] = { c: null, p: null });
        if (!b.c) b.c = zeros(8);
        add(b.c, r.slice(1)); add(day, r.slice(1));
      }
      side.pit.forEach((r, k) => {
        const [id, outs, bf, h, hr, bb, sos, pitches] = r;
        const p = st.pit[id] || (st.pit[id] = { c: null, p: null, n: 0, g: 0, e: zeros(6), ap: [], lp: null, ls: null, y: 0 });
        if (!p.c) p.c = zeros(5);
        add(p.c, [bf, h, hr, bb, sos]);
        if (k === 0) {
          so += outs; sp += pitches; sn += 1;
          if (L) {
            const e = p.e, dO = outs - L.o, dP = pitches - L.p;
            e[0] = HL3 * e[0] + dO; e[1] = HL12 * e[1] + dO;
            e[2] = HL3 * e[2] + dP; e[3] = HL12 * e[3] + dP;
            e[4] = HL3 * e[4] + 1; e[5] = HL12 * e[5] + 1;
            p.n += 1; if (!p.ls || date > p.ls) p.ls = date;
          }
        }
        // Last 12 appearances: a start is stored as -1, a relief outing as its outs.
        p.ap.push(k === 0 ? -1 : outs); if (p.ap.length > 12) p.ap.shift();
        p.g += 1; if (!late || p.lp == null) p.lp = pitches; p.y = st.season;
      });
    }
  }
  st.lb = st.lb.map((x, i) => x * 0.985 + day[i]);
  st.lg = { o: st.lg.o * HL30 + so, p: st.lg.p * HL30 + sp, n: st.lg.n * HL30 + sn };
}

/* Projected outs of a start before rest and home field; the page adds those two. */
function lengthBase(p, L, fit) {
  const c = fit.c;
  const q = p || { n: 0, g: 0, e: zeros(6), ap: [], lp: null };
  const last10 = q.ap.slice(-10);
  const sh = last10.length ? last10.filter((x) => x === -1).length / last10.length : 0.5;
  const rel = q.ap.filter((x) => x !== -1);
  const rl = Math.min(12, Math.max(1, rel.length ? rel.reduce((a, b) => a + b, 0) / rel.length : 3.5)) - 3.5;
  const known = q.g >= 3 ? 1 : 0;
  const f = {
    o3: q.e[0] / (q.e[4] + 1.5), o12: q.e[1] / (q.e[5] + 3), p3: q.e[2] / (q.e[4] + 1.5), p12: q.e[3] / (q.e[5] + 3),
    new: q.n === 0 ? 1 : 0, few: q.n > 0 && q.n < 4 ? 1 : 0, sh, shn: sh ** 3, lp: ((q.lp == null ? 70 : q.lp) - 85) / 20,
    rel: sh === 0 && known ? 1 : 0, relr: (1 - sh) * known * rl, deb: q.g === 0 ? 1 : 0, half: sh * (1 - sh),
  };
  f.reln = f.rel * f.new; f.nor = sh < 0.3 ? known * f.o12 : 0;
  let x = L.o + fit.c0;
  for (const k of Object.keys(f)) x += c[k] * f[k];
  return x;
}

/* [weight of last season, league average added as this many PA or batters faced] */
const W = {
  bso: [0.5, 30], bbb: [0.7, 100], bhr: [0.7, 160], bx: [0.9, 1100], bs1: [0.9, 250],
  Sso: [0.5, 60], Sbb: [0.5, 160], Shr: [0.7, 1100], Snh: [0.7, 400],
  Rso: [0.5, 60], Rbb: [0.7, 160], Rhr: [0.9, 700], Rnh: [0.7, 250],
};
const r5 = (x) => Math.round(x * 1e5) / 1e5;

function payload(st, fit, sides) {
  const [pa, h, d, t, hr, bb, so, hbp] = st.lb;
  const L = { so: so / pa, bb: bb / pa, hr: hr / pa, x: (d + t) / pa, s1: (h - d - t - hr) / pa, hb: hbp / pa };
  const t3 = t / (d + t), nh = L.x + L.s1, lg = leagueStart(st);
  const proj = (k, c, p, f, l) => {
    const a = c || zeros(8), b = p || zeros(8), w = W[k];
    return (f(a) + w[0] * f(b) + w[1] * l) / (a[0] + w[0] * b[0] + w[1]);
  };
  const out = {
    v: 1, season: st.season, through: st.through,
    lg: { so: r5(L.so), bb: r5(L.bb + L.hb), hr: r5(L.hr), b3: r5(L.x * t3), b2: r5(L.x * (1 - t3)), b1: r5(L.s1) },
    platoon: fit.platoon,
    len: { none: r5(lengthBase(null, lg, fit.length)), home: r5(fit.length.c.home), r4: r5(fit.length.c.r4), lay: r5(fit.length.c.lay), off: r5(fit.length.c.off) },
    bat: {}, pit: {},
  };
  // bat: side, so, bb (with hit by pitch), hr, b3, b2, b1
  for (const id of Object.keys(st.bat)) {
    const b = st.bat[id], q = (k, f, l) => proj(k, b.c, b.p, f, l), x = q('bx', (v) => v[2] + v[3], L.x);
    out.bat[id] = [sides[id] || '', r5(q('bso', (v) => v[6], L.so)), r5(q('bbb', (v) => v[5], L.bb) + L.hb), r5(q('bhr', (v) => v[4], L.hr)),
      r5(x * t3), r5(x * (1 - t3)), r5(q('bs1', (v) => v[1] - v[2] - v[3] - v[4], L.s1))];
  }
  // pit: so, bb, hr, hitFactor as a starter, the same four as a reliever, start length, last start
  for (const id of Object.keys(st.pit)) {
    const p = st.pit[id]; if (p.y < st.season - 3) continue;
    const four = (w) => {
      const q = (k, f, l) => proj(w + k, p.c, p.p, f, l);
      return [r5(q('so', (v) => v[4], L.so)), r5(q('bb', (v) => v[3], L.bb) + L.hb), r5(q('hr', (v) => v[2], L.hr)), r5(q('nh', (v) => v[1] - v[2], nh) / nh)];
    };
    out.pit[id] = [...four('S'), ...four('R'), r5(lengthBase(p, lg, fit.length)), p.ls];
  }
  if (fit.total && st.asof) out.tot = T.totalsPayload(st.tot, st.asof, fit.total, Object.keys(out.pit));
  return out;
}

/* ---- MLB Stats API ------------------------------------------------------- */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(url) {
  for (let i = 0; ; i += 1) {
    try {
      const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) {
      if (i >= 4) throw new Error(url + ' ' + e.message);
      await sleep(1500 * (i + 1));
    }
  }
}
function need(v, what) {
  const n = Number(v);
  if (v == null || v === '' || !Number.isFinite(n) || n < 0) throw new Error('missing ' + what);
  return n;
}
function sideFromBox(t, pk) {
  const P = t.players || {}, line = (id, g) => (P['ID' + id] && P['ID' + id].stats && P['ID' + id].stats[g]) || {};
  const bat = [], pit = [], nine = [];
  for (const p of Object.values(P)) {
    const s = p.stats && p.stats.batting;
    if (!p.battingOrder || !s || s.plateAppearances == null) continue;
    if (Number(p.battingOrder) % 100 === 0) nine.push([Number(p.battingOrder), p.person.id]);
    bat.push([p.person.id].concat(['plateAppearances', 'hits', 'doubles', 'triples', 'homeRuns', 'baseOnBalls', 'strikeOuts', 'hitByPitch'].map((k) => need(s[k], pk + ' ' + k))));
  }
  for (const id of t.pitchers || []) {
    const s = line(id, 'pitching');
    pit.push([id].concat(['outs', 'battersFaced', 'hits', 'homeRuns', 'baseOnBalls', 'strikeOuts'].map((k) => need(s[k], pk + ' ' + k)), need(s.numberOfPitches != null ? s.numberOfPitches : s.pitchesThrown, pk + ' pitches'), need(s.hitBatsmen != null ? s.hitBatsmen : s.hitByPitch, pk + ' hit batsmen')));
  }
  if (bat.length < 9 || nine.length !== 9 || !pit.length) throw new Error('incomplete box score ' + pk);
  return { lu: nine.sort((a, b) => a[0] - b[0]).map((x) => x[1]), bat, pit };
}
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const todayEastern = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());

async function update(st) {
  const today = todayEastern(), year = Number(today.slice(0, 4));
  const info = (await getJson(API + '/seasons/' + year + '?sportId=1')).seasons[0];
  const opens = info.regularSeasonStartDate;
  if (!opens) throw new Error('no regular season start date');
  const to = addDays(today, -1);
  const days = {};
  let from = addDays(st.through, 1);
  if (year > st.season && from < opens) from = opens;
  if (st.pending.length) from = st.pending.reduce((a, p) => (p.date < a ? p.date : a), from);
  let learned = 0;
  const pending = [];
  for (let a = from; a <= to; a = addDays(a, 15)) {
    const b = addDays(a, 14) < to ? addDays(a, 14) : to;
    const s = await getJson(API + '/schedule?sportId=1&gameTypes=R,F,D,L,W&startDate=' + a + '&endDate=' + b);
    for (const d of s.dates || []) for (const g of d.games || []) (days[g.officialDate] = days[g.officialDate] || {})[g.gamePk] = g;
  }
  const waiting = new Set(st.pending.map((p) => p.pk));
  for (const date of Object.keys(days).sort()) {
    const got = [];
    for (const g of Object.values(days[date])) {
      if (date <= st.through && !waiting.has(g.gamePk)) continue;
      if (st.recent[g.gamePk]) continue;
      const state = g.status || {};
      if (/Postponed|Cancelled/.test(state.detailedState || '')) continue;
      if (state.abstractGameState !== 'Final') {
        // A suspended game is learned on the day it is finished.
        if (addDays(date, 60) > today) pending.push({ pk: g.gamePk, date });
        continue;
      }
      const box = await getJson(API + '/game/' + g.gamePk + '/boxscore');
      const h = g.teams.home, a = g.teams.away;
      got.push({
        pk: g.gamePk, utc: g.gameDate, type: g.gameType, home: need(h.team.id, 'home club'), away: need(a.team.id, 'away club'), venue: need(g.venue && g.venue.id, g.gamePk + ' venue'),
        hs: need(h.score, g.gamePk + ' score'), as: need(a.score, g.gamePk + ' score'), inn: g.scheduledInnings || 9, noDh: false,
        sides: [sideFromBox(box.teams.home, g.gamePk), sideFromBox(box.teams.away, g.gamePk)],
      });
      await sleep(120);
    }
    if (!got.length) continue;
    roll(st, Number(date.slice(0, 4)));
    learnDay(st, date, got.filter((g) => g.type === 'R'));
    T.learnTotals(st.tot, date, got);
    got.forEach((g) => { st.recent[g.pk] = date; });
    learned += got.length;
  }
  // Opening day morning already uses the new season's rule.
  if (today >= opens) roll(st, year);
  st.pending = pending;
  for (const pk of Object.keys(st.recent)) if (addDays(st.recent[pk], 75) < today) delete st.recent[pk];
  if (to > st.through) st.through = to;
  // In season the expected totals are for today. In the offseason they stay at the day after the last game.
  const ends = info.postSeasonEndDate || info.regularSeasonEndDate;
  st.asof = today >= opens && today <= ends ? today : addDays(new Date(st.tot.last * 864e5).toISOString().slice(0, 10), 1);
  T.prune(st.tot);
  return learned;
}

/* Bat side for every hitter in the file, kept between runs. */
async function fillSides(st) {
  const want = Object.keys(st.bat).filter((id) => !st.sides[id]);
  for (let i = 0; i < want.length; i += 100) {
    const r = await getJson(API + '/people?personIds=' + want.slice(i, i + 100).join(','));
    for (const p of r.people || []) if (p.batSide && /^[LRS]$/.test(p.batSide.code)) st.sides[p.id] = p.batSide.code;
  }
  for (const id of Object.keys(st.sides)) if (!st.bat[id]) delete st.sides[id];
}

/* Our sums against the official season totals. Scoring changes after the fact move a
   few hits a week, so a count may be 10 off or 2%, whichever is more. Plate appearances are
   never rescored: more than 0.4% off means a game was missed or counted twice. */
const countsDiffer = (ours, off) => ours.some((x, i) => Math.abs(x - off[i]) > (i ? Math.max(10, 0.02 * off[i]) : 0.004 * off[0]));
async function crossCheck(st) {
  const tot = zeros(8);
  for (const b of Object.values(st.bat)) if (b.c) add(tot, b.c);
  if (!tot[0]) return 'no games yet this season';
  const r = await getJson(API + '/teams/stats?sportIds=1&stats=season&group=hitting&gameType=R&season=' + st.season);
  const off = zeros(8);
  for (const s of r.stats[0].splits) add(off, ['plateAppearances', 'hits', 'doubles', 'triples', 'homeRuns', 'baseOnBalls', 'strikeOuts', 'hitByPitch'].map((k) => need(s.stat[k], 'official ' + k)));
  if (countsDiffer(tot, off)) throw new Error('sums differ from official totals: ours ' + tot + ' official ' + off);
  return 'PA ' + tot[0] + ' vs official ' + off[0] + ', hits ' + tot[1] + ' vs ' + off[1];
}

function assertSane(o) {
  const g = o.lg, inside = (x, a, b) => x > a && x < b;
  if (!(inside(g.so, 0.15, 0.30) && inside(g.bb, 0.06, 0.13) && inside(g.hr, 0.018, 0.045) && inside(g.b1, 0.11, 0.18) && inside(g.b2, 0.03, 0.06))) throw new Error('league averages out of range ' + JSON.stringify(g));
  if (Object.keys(o.bat).length < 400 || Object.keys(o.pit).length < 500) throw new Error('too few players');
  for (const id of Object.keys(o.bat)) if (o.bat[id].slice(1).some((x) => !(x >= 0 && x < 0.6))) throw new Error('bad batter ' + id);
  for (const id of Object.keys(o.pit)) if (o.pit[id].slice(0, 9).some((x) => !Number.isFinite(x) || x < 0)) throw new Error('bad pitcher ' + id);
  const t = o.tot; if (!t) return;
  if (!inside(t.lgr, 3.3, 6) || Object.keys(t.team).length !== 30) throw new Error('expected totals: league runs ' + t.lgr + ', clubs ' + Object.keys(t.team).length);
  for (const id of Object.keys(t.team)) if (t.team[id].some((x) => !Number.isFinite(x)) || Math.abs(t.team[id][0]) > 2.5 || Math.abs(t.team[id][1]) > 2.5 || !Number.isFinite(t.park[t.team[id][6]])) throw new Error('bad club ' + id);
  for (const id of Object.keys(t.pit)) if (t.pit[id].some((x) => !Number.isFinite(x))) throw new Error('bad starter ' + id);
}

/* ---- Offline seed -------------------------------------------------------- */
function seedSeason(st, dir, Y, onDay) {
  const S = {};
  for (const g of JSON.parse(fs.readFileSync(path.join(dir, 'sched_' + Y + '.json'), 'utf8'))) S[g.pk] = g;
  const days = {}, noDh = [2018, 2019, 2021].includes(Y);
  for (const l of fs.readFileSync(path.join(dir, 'box_' + Y + '.jsonl'), 'utf8').split('\n')) {
    if (!l) continue;
    const o = JSON.parse(l), g = S[o.pk];
    if (!g || !o.home.pit.length) continue;
    // source batter row: id order + 8 counts, pitcher row: id outs bf r er h hr bb so hbp pitches
    const side = (t) => ({
      lu: t.bat.filter((r) => r[1] % 100 === 0).map((r) => r[0]), bat: t.bat.map((r) => [r[0]].concat(r.slice(2, 10))),
      pit: t.pit.map((r) => [r[0], r[1], r[2], r[5], r[6], r[7], r[8], r[10], r[9]]),
    });
    (days[g.date] = days[g.date] || {})[o.pk] = { pk: o.pk, utc: g.utc, home: g.home, away: g.away, venue: g.venue, hs: g.hs, as: g.as_, inn: g.inn, type: g.type, noDh, sides: [side(o.home), side(o.away)] };
  }
  roll(st, Y);
  for (const d of Object.keys(days).sort()) {
    if (onDay) onDay(d);
    const G = Object.values(days[d]);
    learnDay(st, d, G.filter((g) => g.type === 'R')); T.learnTotals(st.tot, d, G); st.through = d;
  }
}

async function main() {
  const arg = (f) => { const i = process.argv.indexOf(f); return i === -1 ? null : process.argv[i + 1]; };
  const check = process.argv.includes('--check'), dir = arg('--seed');
  const fit = JSON.parse(fs.readFileSync(FIT, 'utf8'));
  let st;
  if (dir) {
    st = newState(); st.sides = {};
    for (let Y = 2018; fs.existsSync(path.join(dir, 'box_' + Y + '.jsonl')); Y += 1) seedSeason(st, dir, Y);
  } else st = JSON.parse(fs.readFileSync(STATE, 'utf8'));
  const n = await update(st);
  await fillSides(st);
  const official = await crossCheck(st);
  const out = payload(st, fit, st.sides);
  assertSane(out);
  console.log('season ' + st.season + ', through ' + st.through + ', games learned ' + n + ', waiting ' + st.pending.length + ', batters ' + Object.keys(out.bat).length + ', pitchers ' + Object.keys(out.pit).length);
  console.log(official); console.log('league', JSON.stringify(out.lg));
  if (check) return;
  // "through" alone is not news: in the offseason nothing changes and nothing is committed.
  if (!dir && !n && fs.existsSync(OUT)) {
    const old = JSON.parse(fs.readFileSync(OUT, 'utf8'));
    if (JSON.stringify(Object.assign({}, old, { through: '' })) === JSON.stringify(Object.assign({}, out, { through: '' }))) { console.log('nothing new'); return; }
  }
  fs.writeFileSync(STATE, JSON.stringify(st) + '\n');
  fs.writeFileSync(OUT, JSON.stringify(out) + '\n');
}

module.exports = { newState, roll, learnDay, payload, seedSeason, lengthBase, sideFromBox, assertSane, countsDiffer };
if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
