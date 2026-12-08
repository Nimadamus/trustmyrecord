// SIM_SHARE_SHORTLINK_20261206: what a short result link stores and how it is checked.
// Pure: no database and no network, so the same file runs in the Worker and in the tests.
//
// A saved result is { v, card, state }. `card` is the preview. A v 2 game carries `one`, the
// prediction it was shared with; a v 1 game is shown the way it was when it was shared (v1.js
// and static/share-v1). `state` is the finished result the simulator page drew,
// so opening the link shows that result again without running the engine.
// Anyone can send one, so every string in it is cleaned before it is stored.
import { TEAMS } from './teams.js';
import { LABEL, teamOf } from './card.js';
import { prediction } from './predict.js';
import { metaText as metaTextV1 } from './v1.js';

export const SITE = 'https://trustmyrecord.com';
export const MAX_BODY = 1500000;
export const ID_RE = /^[0-9A-Za-z]{8,24}$/;

const CLASSIC = new Set(['1927 New York Yankees', '1939 New York Yankees', '1955 Brooklyn Dodgers', '1961 New York Yankees',
  '1969 New York Mets', '1975 Cincinnati Reds', '1984 Detroit Tigers', '1986 New York Mets', '1988 Los Angeles Dodgers',
  '1995 Atlanta Braves', '1998 New York Yankees', '2001 Seattle Mariners', '2004 Boston Red Sox', '2016 Chicago Cubs',
  '2017 Houston Astros', '2019 Washington Nationals', '2020 Los Angeles Dodgers', '2021 Atlanta Braves', '2022 Houston Astros',
  '2023 Texas Rangers']);

const HOSTS = new Set(['a.espncdn.com', 'trustmyrecord.com', 'www.trustmyrecord.com', 'api.trustmyrecord.com',
  'img.mlbstatic.com', 'www.mlbstatic.com', 'midfield.mlbstatic.com', 'assets.nhle.com', 'cdn.nba.com', 'static.www.nfl.com']);

/** One string, made safe for pages that build HTML from it. */
export function cleanString(s) {
  let t = String(s).slice(0, 4000).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ')
    .replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '”').replace(/`/g, '’')
    .replace(/&(?=#|[a-z][a-z0-9]*;|lt|gt|quot|apos|amp|colon|tab|newline)/gi, '+');
  if (/(?:java|vb)script\s*:|data\s*:\s*(?:text|image|application)/i.test(t)) return '';
  if (/\/\/|\\/.test(t)) {
    // Anything that could be an address must be a plain https link to a known image or site host.
    let u = null;
    try { u = new URL(t); } catch (e) { return ''; }
    if (u.protocol !== 'https:' || !HOSTS.has(u.hostname) || u.username || u.port || /[\s'()\\]/.test(t)) return '';
  }
  return t;
}

/** A deep copy that holds only plain data and safe strings. Throws when it is too deep or too big. */
export function cleanState(value) {
  let nodes = 0;
  const walk = (v, depth) => {
    if (++nodes > 200000 || depth > 24) throw new Error('too large');
    if (v === null || typeof v === 'boolean') return v;
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v === 'string') return cleanString(v);
    if (Array.isArray(v)) return v.map((x) => walk(x, depth + 1));
    const out = {};
    for (const k of Object.keys(v)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if (/^(?:user(?:_?(?:id|name))?|email|token|auth|password|cookie|account(?:_?id)?)$/i.test(k)) continue;
      const key = cleanString(k).slice(0, 120);
      if (key) out[key] = walk(v[k], depth + 1);
    }
    return out;
  };
  return walk(value, 0);
}

const numIn = (v, lo, hi) => { if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const oneDp = (v) => { const n = numIn(v, 0, 400); return n == null ? null : n.toFixed(1); };
const label = (v, max) => String(v == null ? '' : v).replace(/[^\w .,%+\-'/]/g, '').replace(/\/\//g, '/').trim().slice(0, max);

/** "24%", ">99%" or "<1%". */
const odds = (v) => /^[<>]?\d{1,3}%$/.test(String(v || '').trim()) ? String(v).trim() : '';

function findTeam(sport, t) {
  const table = TEAMS[sport];
  const abbr = String((t && t.abbr) || '').toUpperCase(), name = String((t && t.name) || '');
  if (Object.hasOwn(table, abbr)) return { abbr, ...table[abbr] };
  const key = Object.keys(table).find((k) => table[k].n === name || table[k].s === name);
  return key ? { abbr: key, ...table[key] } : null;
}

function cleanSide(sport, t) {
  if (!t || typeof t !== 'object') return null;
  const score = numIn(t.score, 0, 300), winProb = numIn(t.winProb, 0, 1);
  if (score == null || !Number.isInteger(score) || winProb == null) return null;
  if (sport === 'mlb' && CLASSIC.has(t.name)) return { abbr: label(t.abbr, 4).toUpperCase(), name: t.name, logo: '', score, winProb };
  const hit = findTeam(sport, t);
  return hit ? { abbr: hit.abbr, name: hit.n, logo: hit.l, score, winProb } : null;
}

const ownPath = (v) => { const s = String(v || '').replace(/^https?:\/\/(?:(?:www\.)?trustmyrecord\.com|localhost:\d+)(?=\/)/, ''); return /^\/(?!\/)[\w\-/.?=&#%|:,~+]*$/.test(s) && s.length < 4000 ? s : null; };

/** The card as it will be stored, or null when it is not a result this site can show. */
export function cleanCard(c) {
  if (!c || typeof c !== 'object') return null;
  const sport = String(c.sport || '').toLowerCase();
  if (!Object.hasOwn(LABEL, sport)) return null;
  if (c.kind === 'game') {
    const away = cleanSide(sport, c.away), home = cleanSide(sport, c.home);
    if (!away || !home) return null;
    const p = c.projected || {}, dp = [p.away, p.home, c.projTotal].map(oneDp);
    // An NFL projection in whole points stays whole; everything else carries one decimal.
    const whole = sport === 'nfl' && dp.every((s) => s == null || /\.0$/.test(s));
    const [pa, ph, total] = whole ? dp.map((s) => s && s.replace(/\.0$/, '')) : dp;
    // Never print two team scores beside a total they do not add up to.
    const adds = pa != null && ph != null && (total == null || Math.abs(Number(pa) + Number(ph) - Number(total)) <= 0.5);
    const margin = numIn(c.margin, -200, 200);
    return { kind: 'game', sport, title: `${away.name} at ${home.name}`, away, home,
      projected: adds ? { away: pa, home: ph } : null, projTotal: total,
      ...(margin == null ? {} : { margin: Number(margin.toFixed(1)) }) };
  }
  if (c.kind !== 'season' && c.kind !== 'playoff') return null;
  const rows = (Array.isArray(c.rows) ? c.rows : []).slice(0, 32).map((r) => {
    const t = r && findTeam(sport, r);
    return t ? { abbr: t.abbr, name: t.n, logo: t.l, stat: label(r.stat, 28), playoff: odds(r.playoff), title: odds(r.title) } : null;
  }).filter(Boolean);
  const champ = c.champion && findTeam(sport, c.champion);
  if (!rows.length && !champ) return null;
  const picks = c.picks === true, over = !picks && c.over === true;
  return { kind: c.kind, sport, picks, over,
    title: `${LABEL[sport]} ${c.kind === 'playoff' ? 'playoff' : 'season'} ${boardWord({ kind: c.kind, picks, over }).toLowerCase()}`,
    champion: champ ? { abbr: champ.abbr, name: champ.n, logo: champ.l } : null, rows,
    bracket: ownPath(c.bracket), page: ownPath(c.page) };
}

const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
/** The same result always gets the same link. `size` grows only if two results ever collide. */
export async function idFor(json, size = 9) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(json))).slice(0, size);
  let n = 0n, out = '';
  for (const b of hash) n = n * 256n + BigInt(b);
  while (n > 0n) { out = B62[Number(n % 62n)] + out; n /= 62n; }
  return out.padStart(10, '0');
}

/** What the team at the top of a season or playoff card leads in. */
export const leadLabel = (card) => card.picks ? 'Predicted champion' : card.over ? 'Champion' : (card.rows || []).some((r) => /%$/.test(r.title || '')) ? 'Title favorite' : 'Most projected wins';
export const boardWord = (card) => card.picks ? (card.kind === 'playoff' ? 'Bracket' : 'Picks') : card.over ? 'Results' : 'Projection';

/** Title and description for the link preview. No run count, seed or model name. */
export function metaText(card) {
  const sport = LABEL[String(card.sport || '').toLowerCase()] || '';
  if (card.kind === 'game' && card.away && card.home) {
    if (!card.one) return metaTextV1(card);
    const a = teamOf(card.sport, card.away), h = teamOf(card.sport, card.home), p = prediction(card);
    const title = `${p.away != null ? `Projected score: ${a.nick} ${p.away}, ${h.nick} ${p.home}` : `${a.nick} at ${h.nick}`} | ${sport} Matchup Prediction`;
    const lead = p.winner === 'home' ? h : a, bits = [];
    if (p.winner) bits.push(`Predicted winner: ${lead.nick}${p.win ? `, ${p.win[p.winner]}% win probability` : ''}.`);
    if (p.margin != null) bits.push(`Model spread: ${p.margin ? `${lead.abbr} -${p.margin}` : "Pick'em"}.`);
    if (p.total != null) bits.push(`Projected total: ${p.total}.`);
    bits.push('See the full projection on TrustMyRecord.');
    return { title, description: bits.join(' ') };
  }
  const what = `${sport} ${card.kind === 'playoff' ? 'Playoff' : 'Season'} ${boardWord(card)}`;
  const champ = card.champion && card.champion.name;
  const lead = champ ? `${leadLabel(card)}: ${champ}` : '';
  return { title: lead ? `${lead} | ${what}` : what, description: `${lead ? lead + '. ' : ''}See every team on TrustMyRecord.` };
}

/** JSON that is safe inside a <script> element. */
export const scriptJson = (json) => json.replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
