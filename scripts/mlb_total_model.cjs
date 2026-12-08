'use strict';
/* =============================================================================
   mlb_total_model.cjs                                        MLB_TOTALS_20261207
   Running sums behind the expected total runs of a game. Used by build_mlb_rates.cjs.

   Every sum fades with the days since it was last touched, so one number per player,
   club and ballpark is enough and no game history is kept. Regular season and
   postseason games count. No sportsbook price or total is read or stored.

   game: { pk, utc, home, away, venue, hs, as, inn, type, noDh, sides: [home, away] }
   side: { lu: [starting nine ids], bat: [[id, pa h b2 b3 hr bb so hbp]],
           pit: [[id, outs, bf, h, hr, bb, so, pitches, hbp]] }
   ============================================================================= */
const HL = { bat: 350, pit: 300, rel: 300, st: 200, lgb: 90, lgp: 90, lgr: 90, team: 60, ven: 900, dfn: 150, lgd: 150 };
const SIZE = { bat: 5, pit: 6, rel: 6, st: 3, lgb: 5, lgp: 6, lgr: 6, team: 3, ven: 2, dfn: 2, lgd: 2 };
const dayNo = (date) => Math.round(Date.parse(date + 'T00:00:00Z') / 864e5);
const sum = (a) => a.reduce((x, y) => x + y, 0);

function newTotals() {
  const s = { last: 0, lu: {}, use: {}, hv: {} };
  for (const k of Object.keys(HL)) s[k] = {};
  return s;
}
function get(s, t, k, d) {
  const x = s[t][k];
  if (!x) return Array(SIZE[t]).fill(0);
  const f = Math.pow(0.5, (d - x[0]) / HL[t]);
  return x.slice(1).map((v) => v * f);
}
function put(s, t, k, d, v) { const x = get(s, t, k, d); s[t][k] = [d].concat(x.map((y, i) => y + v[i])); }

function batter(s, id, d, L) {
  if (L[0] < 1000) return 0.318;
  const x = get(s, 'bat', id, d), n = [60, 120, 170], m = [1.06, 0.92, 0.8];
  const Lb = L[4] / Math.max(L[0] - L[1] - L[2] - L[3], 1);
  const r = n.map((k, i) => (x[i + 1] + k * L[i + 1] / L[0] * m[i]) / (x[0] + k));
  const bip = Math.max(x[0] - x[1] - x[2] - x[3], 0), b = (x[4] + 500 * Lb * 0.98) / (bip + 500);
  return r[1] * 0.7 + r[2] * 2.1 + (1 - sum(r)) * b;
}
/* [run value per batter faced against league, strikeout rate against league, batters faced] */
function pitcher(s, t, lt, id, d, pr) {
  const x = get(s, t, id, d), L = get(s, lt, 0, d);
  if (L[0] < 1000) return [0, 0, 0];
  const r = [1, 2, 3].map((i) => L[i] / L[0]), n = [70, 170, 500];
  const q = n.map((k, i) => (x[i + 1] + k * r[i] * pr[i]) / (x[0] + k));
  const Lb = L[4] / Math.max(L[0] - L[1] - L[2] - L[3], 1), bip = Math.max(x[0] - x[1] - x[2] - x[3], 0);
  const b = (x[4] + 1500 * Lb) / (bip + 1500), f = (v, y) => v[1] * 0.7 + v[2] * 2.1 + (1 - sum(v)) * y;
  return [f(q, b) - f(r, Lb), q[0] - r[0], x[0]];
}
function leagueRuns(s, d) {
  let a = 0, n = 0;
  for (const t of Object.keys(s.team)) { const x = get(s, 'team', t, d); a += x[0]; n += x[2]; }
  return n ? a / Math.max(n, 1) : 4.5;
}
function runs(s, t, d, lr) {
  const T = get(s, 'team', t, d);
  return [(T[0] + 25 * lr) / (T[2] + 25) - lr, (T[1] + 25 * lr) / (T[2] + 25) - lr];
}

/* Starter: [run value, strikeouts, newness, expected outs] */
function starterTerms(s, id, d) {
  const [a, k, n] = pitcher(s, 'pit', 'lgp', id, d, [0.95, 1.05, 1.05]), [a2, , n2] = pitcher(s, 'rel', 'lgr', id, d, [1, 1, 1]);
  const w = Math.min(n2, 150) * 0.7, z = get(s, 'st', id, d);
  return [n + n2 < 1 || n >= 60 ? a : (a * (n + 60) + a2 * w) / (n + 60 + w), k, Math.exp(-n / 150), (z[0] + 45) / (z[2] + 3)];
}
/* Club: [runs scored, runs allowed, bullpen, bullpen pitches last 3 days / 100, fielding, last lineup] */
function teamTerms(s, t, d, lr) {
  const w = {}, U = (s.use[t] || []).filter((u) => d - u[0] <= 40);
  for (const u of U) w[u[1]] = (w[u[1]] || 0) + u[2] * Math.pow(0.5, (d - u[0]) / 15);
  const W = sum(Object.values(w));
  const pen = W > 0 ? sum(Object.keys(w).map((i) => w[i] * pitcher(s, 'rel', 'lgr', i, d, [1, 1, 1])[0])) / W : 0;
  const D = get(s, 'dfn', t, d), G = get(s, 'lgd', 0, d), g = G[0] / Math.max(G[1], 1);
  const L = get(s, 'lgb', 0, d), lw = L[0] > 1000 ? (L[2] * 0.7 + L[3] * 2.1 + L[4]) / L[0] : 0.318;
  const ids = (s.lu[t] || []).slice(0, 9), v = ids.map((_, i) => 1.12 - 0.03 * i);
  const lu = ids.length >= 7 ? sum(ids.map((id, i) => v[i] * batter(s, id, d, L))) / sum(v) - lw : null;
  return runs(s, t, d, lr).concat(pen, sum(U.filter((u) => d - u[0] <= 3).map((u) => u[3])) / 100, G[1] > 0 ? (D[0] + 1500 * g) / (D[1] + 1500) - g : 0, lu);
}
const park = (s, v, d) => { const x = get(s, 'ven', v, d); return x[0] / (x[1] + 40); };

/* All games of one date together, so a doubleheader never learns from itself. */
function learnTotals(s, date, games) {
  const d = Math.max(dayNo(date), s.last), late = dayNo(date) < s.last, lr = leagueRuns(s, d);
  const G = games.filter((g) => g.hs !== g.as).sort((a, b) => (a.utc < b.utc ? -1 : a.utc > b.utc ? 1 : a.pk - b.pk));
  const xt = G.map((g) => 2 * lr + sum(runs(s, g.home, d, lr)) + sum(runs(s, g.away, d, lr)));
  G.forEach((g, n) => {
    const inn = (g.inn || 9) / 9;
    put(s, 'ven', g.venue, d, [g.hs + g.as - xt[n], 1]);
    if (g.type === 'R') s.hv[g.home] = (s.hv[g.home] || []).concat(g.venue).slice(-10);
    [[g.home, g.hs, g.as, g.sides[0]], [g.away, g.as, g.hs, g.sides[1]]].forEach(([t, rf, ra, q]) => {
      put(s, 'team', t, d, [rf / inn, ra / inn, 1]);
      const arms = new Set(q.pit.map((p) => p[0]));
      if (!late) s.lu[t] = g.noDh ? q.lu.filter((i) => i !== q.pit[0][0]) : q.lu.slice();
      for (const [id, pa, h, b2, b3, hr, bb, so, hbp] of q.bat) {
        if (!pa || (g.noDh && arms.has(id))) continue;
        const v = [pa, so, bb + hbp, hr, 0.89 * (h - b2 - b3 - hr) + 1.27 * b2 + 1.62 * b3];
        put(s, 'bat', id, d, v); put(s, 'lgb', 0, d, v);
      }
      q.pit.forEach(([id, outs, bf, h, hr, bb, so, np, hbp], k) => {
        const v = [bf, so, bb + hbp, hr, h - hr, outs], f = [h - hr, bf - so - bb - hbp - hr];
        if (k === 0) { put(s, 'pit', id, d, v); put(s, 'lgp', 0, d, v); put(s, 'st', id, d, [outs, bf, 1]); }
        else { put(s, 'rel', id, d, v); put(s, 'lgr', 0, d, v); (s.use[t] = s.use[t] || []).push([dayNo(date), id, bf, np]); }
        put(s, 'dfn', t, d, f); put(s, 'lgd', 0, d, f);
      });
      s.use[t] = (s.use[t] || []).filter((u) => d - u[0] <= 40);
    });
  });
  s.last = d;
}

/* Players not seen for three years carry nothing worth keeping. */
function prune(s) {
  for (const t of ['bat', 'pit', 'rel', 'st']) for (const k of Object.keys(s[t])) if (s.last - s[t][k][0] > 1100) delete s[t][k];
  for (const t of Object.keys(HL)) for (const k of Object.keys(s[t])) s[t][k] = s[t][k].map((x) => Number(x.toPrecision(10)));
}

const r5 = (x) => Math.round(x * 1e5) / 1e5;
/* What the page needs on `asof`. fit: scripts/mlb_rates_fit.json "total". */
function totalsPayload(s, asof, fit, pitcherIds) {
  const d = dayNo(asof), lr = leagueRuns(s, d), o = { lgr: r5(lr), wx: fit.wx, nowx: fit.nowx, day: fit.day, team: {}, park: {}, pit: {}, none: starterTerms(s, 0, d).map(r5) };
  for (const t of Object.keys(s.hv)) {
    if (d - s.team[t][0] > 400) continue;
    const c = {}; let v = null;
    for (const x of s.hv[t]) { c[x] = (c[x] || 0) + 1; if (v === null || c[x] >= c[v]) v = x; }
    o.team[t] = teamTerms(s, t, d, lr).map((x) => r5(x == null ? 0 : x)).concat(v);
  }
  for (const v of Object.keys(s.ven)) if (d - s.ven[v][0] <= 1100) o.park[v] = r5(park(s, v, d));
  for (const id of pitcherIds) if (s.pit[id] || s.rel[id]) o.pit[id] = starterTerms(s, id, d).map(r5);
  return o;
}

module.exports = { newTotals, learnTotals, starterTerms, teamTerms, leagueRuns, park, totalsPayload, prune, dayNo };
