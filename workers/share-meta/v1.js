// Games shared before the one prediction card (saved as v 1, and every /sim/r/?d= link).
// They keep the picture and the preview text they were shared with. Do not change this file.
import { BAR, LABEL, GOLD, W, badge, dist, fit, frame, lum, mix, panel, teamOf, text } from './card.js';

export function percents(card) {
  const f = (v) => { const n = Number(v); return v == null || v === '' || !isFinite(n) ? null : (n <= 1 ? n * 100 : n); };
  const a = f(card.away && card.away.winProb), h = f(card.home && card.home.winProb);
  if (a == null || h == null || a + h <= 0) return null;
  const away = Math.round(a / (a + h) * 100);
  return { away, home: 100 - away };
}

export function gameSvg(card, logos) {
  const sport = LABEL[card.sport] || '';
  const a = teamOf(card.sport, card.away), h = teamOf(card.sport, card.home);
  let ca = panel(a), ch = panel(h);
  if (dist(ca, ch) < 60) { const alt = panel({ color: h.alt, alt: h.color }); ch = dist(ca, alt) >= 60 ? alt : mix(ch, '#ffffff', 0.22); }
  const defs = `<linearGradient id="la" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${ca}"/><stop offset="1" stop-color="${mix(ca, '#050a14', 0.62)}"/></linearGradient>`
    + `<linearGradient id="lh" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="${ch}"/><stop offset="1" stop-color="${mix(ch, '#050a14', 0.62)}"/></linearGradient>`
    + `<radialGradient id="glow"><stop offset="0" stop-color="#ffffff" stop-opacity=".26"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>`
    + `<linearGradient id="mid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#101d36"/><stop offset="1" stop-color="#070d1a"/></linearGradient>`
    + `<clipPath id="pa"><path d="M0 86H410L350 452H0Z"/></clipPath><clipPath id="ph"><path d="M1200 86H850L790 452H1200Z"/></clipPath>`;
  const ghost = (d, x, clip) => d ? `<g clip-path="url(#${clip})" opacity=".13"><image href="${d}" xlink:href="${d}" x="${x}" y="20" width="520" height="520" preserveAspectRatio="xMidYMid meet"/></g>` : '';
  const under = `<rect y="86" width="${W}" height="366" fill="url(#mid)"/>`
    + `<path d="M0 86H410L350 452H0Z" fill="url(#la)"/><path d="M1200 86H850L790 452H1200Z" fill="url(#lh)"/>`
    + ghost(logos.away, -210, 'pa') + ghost(logos.home, 890, 'ph')
    + `<path d="M410 86L350 452" stroke="#ffffff" stroke-opacity=".55" stroke-width="4"/><path d="M850 86L790 452" stroke="#ffffff" stroke-opacity=".55" stroke-width="4"/>`
    + `<circle cx="188" cy="238" r="170" fill="url(#glow)"/><circle cx="1008" cy="238" r="170" fill="url(#glow)"/>`;
  const sa = card.away.score, sh = card.home.score, done = sa != null && sh != null;
  const awayWon = done && Number(sa) > Number(sh), homeWon = done && Number(sh) > Number(sa);
  const size = done && (String(sa).length > 2 || String(sh).length > 2) ? 142 : 176;
  const gap = size === 142 ? 102 : 100;
  let b = badge(a, logos.away, 188, 238, 232) + badge(h, logos.home, 1008, 238, 232);
  const na = a.nick.toUpperCase(), nh = h.nick.toUpperCase();
  b += text(188, 418, fit(na, 310, 56), na) + text(1008, 418, fit(nh, 310, 56), nh);
  b += text(600, 152, 28, 'SIMULATED FINAL', { c: GOLD, ls: 4 });
  if (done) {
    b += text(600 - gap, 308, size, sa, { c: homeWon ? '#9fb0c8' : '#ffffff' }) + text(600 + gap, 308, size, sh, { c: awayWon ? '#9fb0c8' : '#ffffff' });
    b += `<rect x="${592}" y="${308 - size * 0.36}" width="16" height="7" rx="3" fill="${GOLD}"/>`;
    b += text(600 - gap, 356, 36, a.abbr, { c: '#c9d5e6', ls: 2 }) + text(600 + gap, 356, 36, h.abbr, { c: '#c9d5e6', ls: 2 });
    const win = awayWon ? -1 : homeWon ? 1 : 0;
    if (win) b += `<rect x="${600 + win * gap - 34}" y="368" width="68" height="6" rx="3" fill="${GOLD}"/>`;
    b += text(600, 420, 26, 'ONE SIMULATED GAME', { c: '#c9d5e6', ls: 2 });
  } else b += text(600, 300, 110, 'AT', { c: '#9fb0c8' });
  const p = percents(card);
  // Lower third: win probability on the left, projections on the right.
  b += `<rect y="452" width="${W}" height="178" fill="#060c18"/><rect y="452" width="${W}" height="2" fill="#ffffff" opacity=".18"/>`;
  const proj = card.projected && card.projected.away != null && card.projected.home != null ? card.projected : null;
  const tiles = [];
  if (proj) tiles.push(['AVG PROJECTION', [[a.abbr, proj.away], [h.abbr, proj.home]]]);
  if (card.projTotal != null && card.projTotal !== '') tiles.push(['PROJECTED TOTAL', String(card.projTotal)]);
  const tw = [0, 250, 480][tiles.length], barR = W - 40 - (tw ? tw + 40 : 0), barW = barR - 40;
  if (p) {
    const cut = Math.round(barW * Math.min(96, Math.max(4, p.away)) / 100);
    b += text(40, 508, 60, `${p.away}%`, { a: 'start' }) + text(barR, 508, 60, `${p.home}%`, { a: 'end' });
    b += text(40 + barW / 2, 502, 28, 'WIN PROBABILITY', { c: GOLD, ls: 3 });
    const bar = (c) => lum(c) < 0.11 ? mix(c, '#ffffff', 0.3) : c;
    b += `<clipPath id="bar"><rect x="40" y="526" width="${barW}" height="34" rx="8"/></clipPath><g clip-path="url(#bar)"><rect x="40" y="526" width="${cut}" height="34" fill="${bar(ca)}"/><rect x="${40 + cut}" y="526" width="${barW - cut}" height="34" fill="${bar(ch)}"/><path d="M${40 + cut + 6} 520L${40 + cut - 6} 566" stroke="#ffffff" stroke-width="6"/></g>`;
    b += text(40, 598, 28, a.abbr, { a: 'start', c: '#c9d5e6', ls: 1 }) + text(barR, 598, 28, h.abbr, { a: 'end', c: '#c9d5e6', ls: 1 });
  }
  b += text(40 + barW / 2, 598, 24, 'TrustMyRecord.com', { f: BAR, c: '#ffffff' });
  const each = tiles.length ? (tw - (tiles.length - 1) * 16) / tiles.length : 0;
  tiles.forEach((t, i) => {
    const x = W - 40 - tw + i * (each + 16);
    b += `<rect x="${x}" y="474" width="${each}" height="132" rx="12" fill="#111d35" stroke="#ffffff" stroke-opacity=".16"/>`
      + text(x + each / 2, 506, 25, t[0], { c: GOLD, ls: 1 });
    if (Array.isArray(t[1])) t[1].forEach((r, j) => { b += text(x + 24, 550 + j * 42, 38, r[0], { a: 'start', c: '#c9d5e6' }) + text(x + each - 24, 550 + j * 42, 42, r[1], { a: 'end' }); });
    else b += text(x + each / 2, 582, fit(t[1], each - 20, 78), t[1]);
  });
  return frame(`${sport} MATCHUP PREDICTION`, defs, under, b);
}

export function metaText(card) {
  const sport = LABEL[String(card.sport || '').toLowerCase()] || '';
  const a = teamOf(card.sport, card.away), h = teamOf(card.sport, card.home), p = percents(card);
  const scored = card.away.score != null && card.home.score != null;
  const title = scored ? `Simulated final: ${a.nick} ${card.away.score}, ${h.nick} ${card.home.score} | ${sport} Matchup Prediction` : `${a.nick} at ${h.nick} | ${sport} Matchup Prediction`;
  const bits = [];
  if (p) bits.push(`Win probability: ${a.nick} ${p.away}%, ${h.nick} ${p.home}%.`);
  const j = card.projected;
  if (j && j.away != null && j.home != null) bits.push(`Average projection: ${a.nick} ${j.away}, ${h.nick} ${j.home}${card.projTotal ? `, total ${card.projTotal}` : ''}.`);
  else if (card.projTotal) bits.push(`Average projected total: ${card.projTotal}.`);
  bits.push('Full simulated box score on TrustMyRecord.');
  return { title, description: bits.join(' ') };
}

/** The one line title of the older vector card. */
export const summary = (card) => {
  const a = card.away, h = card.home;
  return `Simulated ${LABEL[String(card.sport || '').toLowerCase()] || String(card.sport || '').toUpperCase()}: ${a.score != null && h.score != null ? `${a.abbr} ${a.score}, ${h.abbr} ${h.score}` : `${a.name} at ${h.name}`}`;
};
