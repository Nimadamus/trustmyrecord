'use strict';
/* Projected batting nine for a club that has no posted lineup. Port of mlb/lineup/rows.py + moves.py + order.py (frozen config).
   Pure functions: no network, no clock. Inputs are plain data so a builder (statsapi) and the replay test (local box files) share them.
   hist: this club's games of the current season BEFORE the game date, newest first: { st: {id: slot}, sub: [ids], oh: 'R'|'L'|'', d: ordinal day, n: night game, date }
   at: id -> club key of the last club he started for. */
const L = require('./mlb-lineup-model-eval');

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const ordinal = (s) => Math.floor(Date.parse(s + 'T00:00:00Z') / 86400000) + 719163; // python date.toordinal()
const bsearchLeft = (arr, v) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < v) lo = m + 1; else hi = m; } return lo; };

const OFF = /placed .* on the .*(injured|paternity|bereavement|restricted|suspended|covid|ineligible|inactive|family)|transferred .* injured list/i, ON = /activated|reinstated/i;
/* One transaction -> 0 (off the active roster), 1 (back), or null. Same codes as moves.py. */
function moveState(t) {
  const c = t.typeCode, d = t.description || '';
  if (c === 'SC') return OFF.test(d) ? 0 : ON.test(d) ? 1 : null;
  if (['OPT', 'DES', 'OUT', 'REL', 'SU', 'RET'].includes(c)) return 0;
  if (['CU', 'SE', 'CLW'].includes(c)) return 1;
  return null;
}
/* moves: id -> sorted [[date, txId, state]]; startDates: id -> sorted dates he started. Strict: moves dated before `date`. */
function rosterState(id, date, moves, startDates) {
  const yr = date.slice(0, 4), ls = (moves[id] || []).filter((x) => x[0] < date && x[0].slice(0, 4) === yr);
  if (!ls.length) return [1, 99];
  const last = ls[ls.length - 1], k = ordinal(date) - ordinal(last[0]);
  if (last[2] === 0) {
    const sd = startDates[id] || [], i = bsearchLeft(sd, date);
    if (i && ordinal(date) - ordinal(sd[i - 1]) < k) return [1, 99];
  }
  return [last[2], k];
}

/* Candidate rows with every model feature. ctx: { date, oh (opposing starter throws R/L), dn 'day'|'night', gn (1|2), home (bool) } */
function candidates(club, hist, at, people, moves, startDates, ctx) {
  if (!hist.length) return [];
  const H25 = hist.slice(0, 25), C = [], seen = new Set();
  for (const x of H25) for (const id of Object.keys(x.st)) if (!seen.has(id) && at[id] === club) { seen.add(id); C.push(id); }
  C.sort((a, b) => Number(a) - Number(b));
  const nh = hist.filter((x) => x.oh === ctx.oh).slice(0, 12), d = ordinal(ctx.date), n = H25.length, last = hist[0];
  const wts = (h) => H25.map((_, j) => Math.pow(0.5, j / h)), wsum = (h) => wts(h).reduce((a, b) => a + b, 0);
  const rows = C.map((id) => {
    const s = H25.map((x) => (x.st[id] !== undefined ? 1 : 0)), w = (h) => s.reduce((a, v, j) => a + v * Math.pow(0.5, j / h), 0) / wsum(h);
    const k = s.indexOf(1), mn = Math.min(...s), run = mn === 0 ? s.indexOf(0) : n;
    const p = people[id] || [], sl = H25.filter((x) => x.st[id] !== undefined).map((x) => x.st[id]), slh = nh.filter((x) => x.st[id] !== undefined).map((x) => x.st[id]);
    const [act1, act1d] = rosterState(id, ctx.date, moves, startDates), ls = last.st[id] || 0;
    return {
      id, last: s[0], s3: mean(s.slice(0, 3)), s7: mean(s.slice(0, 7)), w2: w(2), w6: w(6), w15: w(15), gap: k, run,
      sh: nh.length ? mean(nh.map((x) => (x.st[id] !== undefined ? 1 : 0))) : NaN, lasth: nh.length ? (nh[0].st[id] ? 1 : 0) : NaN, nh: nh.length,
      sub3: hist.slice(0, 3).filter((x) => x.sub.includes(Number(id)) || x.sub.includes(id)).length, sub1: (last.sub.includes(Number(id)) || last.sub.includes(id)) ? 1 : 0,
      oL: ctx.oh === 'L' ? 1 : 0, bat: 'RLS'.indexOf(p[2] || ''), C: p[4] === 'C' ? 1 : 0, DH: p[4] === 'DH' ? 1 : 0,
      off: d - last.d, day: ctx.dn === 'day' ? 1 : 0, dan: ctx.dn === 'day' && last.n && d - last.d === 1 ? 1 : 0,
      n: hist.length, nc: C.length, ms: mean(sl.slice(0, 8)), msh: slh.length ? mean(slh.slice(0, 6)) : NaN, ls, lsn: ls > 0 ? ls : NaN,
      act1, act1d, home: ctx.home ? 1 : 0,
    };
  });
  const rank = (key, desc, method) => { const o = rows.map((r) => r[key]); rows.forEach((r) => { r['rk_' + key] = Number.isNaN(r[key]) ? NaN : 1 + o.filter((v) => (desc ? v > r[key] : v < r[key])).length; }); };
  ['w6', 'w15', 'sh'].forEach((k) => rank(k, true, 'min'));
  const cs = rows.filter((r) => r.C === 1).sort((a, b) => b.w6 - a.w6 || 0);
  rows.forEach((r) => { r.cr = 0; });
  cs.forEach((r, i) => { r.cr = i + 1; });
  return rows;
}

/* Nine ordered by projected batting place. Model gives the start chance; at least one catcher (back from the roster check); trees order. */
function projectNine(rows, model) {
  rows.forEach((r) => { r.p = L.prob(model.cls, r); });
  const g = rows.slice().sort((a, b) => b.p - a.p || Number(a.id) - Number(b.id));
  let q = g.slice(0, 9);
  if (q.length < 9) return null;
  if (!q.some((r) => r.C === 1)) { const c = g.filter((r) => r.C === 1 && r.act1 === 1); if (c.length) q = g.slice(0, 8).concat([c[0]]); }
  q.forEach((r) => { r.o = L.place(model.ord, r); });
  return q.slice().sort((a, b) => a.o - b.o).map((r) => ({ id: Number(r.id), p: Math.round(r.p * 1e4) / 1e4, o: Math.round(r.o * 100) / 100 }));
}
module.exports = { candidates, projectNine, rosterState, moveState, ordinal };
