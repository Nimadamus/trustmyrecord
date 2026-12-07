// SIM_SHARE_SHORTLINK_20261206: the 1200x630 result card, as SVG. Pure: no network, no
// Cloudflare API, so the same file renders in the Worker and in the tests.
// It never prints how many times the engine ran, the seed or the model.
import { TEAMS } from './teams.js';
import { boardWord, leadLabel } from './snap.js';

const W = 1200, H = 630;
export const LABEL = { nfl: 'NFL', nba: 'NBA', mlb: 'MLB', nhl: 'NHL' };
const COND = 'Barlow Condensed', BAR = 'Barlow';
const GOLD = '#f2c14e';

export const escXml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function teamOf(sport, t) {
  const table = TEAMS[String(sport || '').toLowerCase()] || {};
  const abbr = String((t && t.abbr) || '').toUpperCase();
  const hit = table[abbr] || null;
  const own = String((t && t.name) || '');
  // "1998 New York Yankees": a historical club keeps the year in its name.
  const year = (own.match(/^(1[89]|20)\d\d\b/) || [])[0] || '';
  if (hit) return { abbr, name: year ? own : hit.n, nick: year ? `${year} ${hit.s}` : hit.s, color: hit.c, alt: hit.c2, logo: hit.l };
  return { abbr, name: own || abbr, nick: own || abbr, color: '#1d3a66', alt: '#1d3a66', logo: '' };
}

export function percents(card) {
  const f = (v) => { const n = Number(v); return v == null || v === '' || !isFinite(n) ? null : (n <= 1 ? n * 100 : n); };
  const a = f(card.away && card.away.winProb), h = f(card.home && card.home.winProb);
  if (a == null || h == null || a + h <= 0) return null;
  const away = Math.round(a / (a + h) * 100);
  return { away, home: 100 - away };
}

const rgb = (hex) => { const n = parseInt(String(hex).replace('#', ''), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const lum = (hex) => { const [r, g, b] = rgb(hex); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
const mix = (hex, to, k) => '#' + rgb(hex).map((v, i) => Math.round(v + (rgb(to)[i] - v) * k).toString(16).padStart(2, '0')).join('');
const dist = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));

/** A panel color that carries white text and a logo: never near black, never near white. */
function panel(t) {
  let c = t.color;
  if (lum(c) < 0.035 && lum(t.alt) > 0.05 && lum(t.alt) < 0.75) c = t.alt;
  if (lum(c) < 0.05) c = mix(c, '#8aa0bd', 0.28);
  if (lum(c) > 0.42) c = mix(c, '#000000', 0.38);
  return c;
}

const text = (x, y, size, s, o = {}) => `<text x="${x}" y="${y}" font-family="${o.f || COND}" font-weight="${o.w || 700}" font-size="${size}" fill="${o.c || '#ffffff'}" text-anchor="${o.a || 'middle'}"${o.ls ? ` letter-spacing="${o.ls}"` : ''}${o.o ? ` opacity="${o.o}"` : ''}>${escXml(s)}</text>`;
// Barlow Condensed Bold capitals average about 0.47 em.
const fit = (s, max, size) => Math.min(size, Math.floor(max / (Math.max(1, String(s).length) * 0.485)));

// The shield and wordmark from the site header.
const BRAND_DEFS = `<linearGradient id="bs" x1="0" y1="0" x2=".22" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#e9eff6"/><stop offset=".74" stop-color="#a3b4c8"/><stop offset="1" stop-color="#f4f8fc"/></linearGradient><linearGradient id="bb" x1="0" y1="0" x2=".28" y2="1"><stop offset="0" stop-color="#5aa9ff"/><stop offset=".5" stop-color="#1d7fe8"/><stop offset="1" stop-color="#0a4694"/></linearGradient>`;
function brand(x, y) {
  return `<g transform="translate(${x} ${y}) scale(.408)"><path d="M70 3 137 23v15l-9 7 9 7v33c0 33-26 58-67 69C29 143 3 118 3 85V52l9-7-9-7V23z" fill="url(#bb)"/><path d="M70 17 124 33v52c0 25-21 45-54 55-33-10-54-30-54-55V33z" fill="#05101b" stroke="url(#bs)" stroke-width="7"/><g transform="translate(70 84) skewX(-10)">${text(0, 0, 50, 'TMR')}</g><path d="M50 105l13 14 28-31" fill="none" stroke="#2b8cff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></g>`
    + `<text x="${x + 70}" y="${y + 43}" font-family="${BAR}" font-weight="700" font-size="36" fill="#ffffff">Trust<tspan fill="#5aa9ff">My</tspan>Record</text>`;
}

function frame(kicker, defs, under, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`
    + `<defs>${defs}${BRAND_DEFS}<linearGradient id="top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050a14"/><stop offset="1" stop-color="#0a1426"/></linearGradient></defs>`
    + `<rect width="${W}" height="${H}" fill="#08101f"/>${under}`
    + `<rect width="${W}" height="84" fill="url(#top)"/><rect y="82" width="${W}" height="4" fill="${GOLD}"/>`
    + brand(36, 10)
    + text(1160, 54, 34, kicker, { a: 'end', ls: 2 })
    + body + '</svg>';
}

function badge(t, data, cx, cy, size) {
  if (data) return `<image href="${data}" xlink:href="${data}" x="${cx - size / 2}" y="${cy - size / 2}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/>`;
  return `<circle cx="${cx}" cy="${cy}" r="${size * 0.42}" fill="#0a1426" stroke="#ffffff" stroke-opacity=".35" stroke-width="4"/>` + text(cx, cy + size * 0.13, size * 0.36, t.abbr || t.nick.slice(0, 3).toUpperCase());
}

function gameSvg(card, logos) {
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

function leagueSvg(card, logos) {
  const sport = LABEL[card.sport] || '';
  const when = card.kind === 'playoff' ? 'PLAYOFF' : 'SEASON';
  const champ = card.champion || {};
  const hit = Object.values(TEAMS[card.sport] || {}).find((t) => t.n === champ.name || t.s === champ.name);
  const t = hit ? { color: hit.c, alt: hit.c2, nick: hit.s } : { color: '#1d3a66', alt: '#1d3a66', nick: champ.name || '' };
  const c = panel(t);
  const defs = `<linearGradient id="la" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, '#050a14', 0.65)}"/></linearGradient><radialGradient id="glow"><stop offset="0" stop-color="#ffffff" stop-opacity=".26"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>`;
  const rows = (card.rows || []).slice(0, 6);
  const under = `<path d="M0 86H590L510 630H0Z" fill="url(#la)"/><path d="M590 86L510 630" stroke="#ffffff" stroke-opacity=".5" stroke-width="4"/><circle cx="270" cy="290" r="200" fill="url(#glow)"/>`;
  let b = '';
  if (t.nick) {
    const nick = String(t.nick).toUpperCase();
    if (logos.champion) b += `<image href="${logos.champion}" xlink:href="${logos.champion}" x="140" y="160" width="260" height="260" preserveAspectRatio="xMidYMid meet"/>`;
    b += text(270, 490, fit(nick, 460, 78), nick);
    b += text(270, 535, 28, leadLabel(card).toUpperCase(), { c: GOLD, ls: 3 });
  } else b += text(270, 350, 190, sport) + text(270, 430, 58, `${when} ${boardWord(card).toUpperCase()}`, { c: GOLD, ls: 2 });
  b += text(270, 600, 24, 'TrustMyRecord.com', { f: BAR });
  // Title odds when there are any, playoff odds when there are not. A finished season needs neither.
  const key = card.over ? '' : ['title', 'playoff'].find((k) => rows.some((r) => /%$/.test(r[k] || '')));
  const hasTitle = !!key, statR = hasTitle ? 1050 : 1160;
  const y0 = hasTitle ? 186 : 160, step = rows.length > 1 ? Math.min(80, 420 / (rows.length - 1)) : 0;
  if (hasTitle) b += text(1160, 134, 24, key === 'title' ? 'TITLE' : 'PLAYOFFS', { a: 'end', c: GOLD, ls: 2 });
  // One size for every name and one for every stat, set by the longest.
  const names = rows.map((r) => { const x = findNick(card.sport, r); return String(x || r.name || r.abbr || '').toUpperCase(); });
  const stats = rows.map((r) => String(r.stat || ''));
  const size = (list, max, top) => Math.min(top, ...list.map((s) => fit(s, max, top)));
  const ns = size(names, hasTitle ? 260 : 300, 44), ss = size(stats, hasTitle ? 130 : 310, 34);
  rows.forEach((r, i) => {
    const y = y0 + i * step;
    b += text(628, y, 34, String(i + 1), { c: GOLD }) + text(656, y, ns, names[i], { a: 'start' });
    b += text(statR, y, ss, stats[i], { a: 'end', c: '#c9d5e6' });
    if (hasTitle) b += text(1160, y, 38, r[key] || '', { a: 'end' });
    if (i < rows.length - 1) b += `<rect x="610" y="${y + step / 2 - 12}" width="550" height="1" fill="#ffffff" opacity=".16"/>`;
  });
  return frame(`${sport} ${when} ${boardWord(card).toUpperCase()}`, defs, under, b);
}

/** "Yankees" for a row that says "New York Yankees". */
function findNick(sport, r) {
  const t = Object.values(TEAMS[sport] || {}).find((x) => x.n === r.name || x.s === r.name);
  return t ? t.s : '';
}

/** Which remote logos this card needs. */
export function logoUrls(card) {
  if (card.kind === 'game' && card.away && card.home) return { away: teamOf(card.sport, card.away).logo, home: teamOf(card.sport, card.home).logo };
  const champ = card.champion || {};
  const hit = Object.values(TEAMS[card.sport] || {}).find((t) => t.n === champ.name || t.s === champ.name);
  return { champion: hit ? hit.l : '' };
}

export function cardSvg(card, logos) {
  return card.kind === 'game' && card.away && card.home ? gameSvg(card, logos || {}) : leagueSvg(card, logos || {});
}
