// SIM_SHARE_PNG_20261206: a real 1200x630 PNG preview of one simulated result.
// X, Facebook and WhatsApp reject SVG previews, so the card is rendered here.
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import wasm from './node_modules/@resvg/resvg-wasm/index_bg.wasm';
import condBold from './fonts/BarlowCondensed-Bold.ttf';
import barBold from './fonts/Barlow-Bold.ttf';
import barReg from './fonts/Barlow-Regular.ttf';

let ready = null;
function init() {
  if (!ready) ready = initWasm(wasm);
  return ready;
}

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const LOGO_OK = /^https:\/\/(a\.espncdn\.com|trustmyrecord\.com|www\.trustmyrecord\.com)\//i;

async function logoData(url) {
  if (!url || !LOGO_OK.test(url)) return '';
  try {
    const r = await fetch(url, { cf: { cacheTtl: 86400, cacheEverything: true } });
    if (!r.ok) return '';
    const type = (r.headers.get('content-type') || '').split(';')[0];
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(type) || type === 'image/webp') return '';
    const buf = new Uint8Array(await r.arrayBuffer());
    if (buf.length > 400000) return '';
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return `data:${type};base64,${btoa(bin)}`;
  } catch (e) { return ''; }
}

const pct = (w) => (w == null || isNaN(w)) ? '' : Math.round(Number(w) <= 1 ? Number(w) * 100 : Number(w)) + '%';
const SPORT = { nfl: 'NFL', nba: 'NBA', mlb: 'MLB', nhl: 'NHL' };

export async function renderCardPng(card) {
  await init();
  const sport = SPORT[String(card.sport || '').toLowerCase()] || String(card.sport || '').toUpperCase();
  const g = card.kind === 'game' && card.away && card.home;
  let body = '';
  if (g) {
    const [la, lh] = await Promise.all([logoData(card.away.logo), logoData(card.home.logo)]);
    const a = card.away, h = card.home;
    const wa = Number(a.winProb), wh = Number(h.winProb);
    const na = isNaN(wa) ? 0 : (wa <= 1 ? wa * 100 : wa), nh = isNaN(wh) ? 0 : (wh <= 1 ? wh * 100 : wh);
    const tot = (na + nh) || 100, bw = 1000, aw = Math.round(bw * na / tot);
    const img = (d, x) => d ? `<image href="${d}" x="${x}" y="150" width="230" height="230" preserveAspectRatio="xMidYMid meet"/>` : `<circle cx="${x + 115}" cy="265" r="100" fill="#16294a"/><text x="${x + 115}" y="285" text-anchor="middle" font-family="Barlow Condensed" font-weight="700" font-size="72" fill="#d6b25e">${esc(a === card.away && x < 600 ? a.abbr : h.abbr)}</text>`;
    body += img(la, 80) + img(lh, 890);
    body += `<text x="600" y="300" text-anchor="middle" font-family="Barlow Condensed" font-weight="700" font-size="170" fill="#ffffff">${esc(a.score == null ? '' : a.score)}<tspan fill="#d6b25e" font-size="80" dx="26" dy="-36">-</tspan><tspan dx="26" dy="36">${esc(h.score == null ? '' : h.score)}</tspan></text>`;
    body += `<text x="600" y="352" text-anchor="middle" font-family="Barlow" font-weight="700" font-size="26" fill="#9fb3c8" letter-spacing="3">PROJECTED FINAL</text>`;
    body += `<text x="195" y="425" text-anchor="middle" font-family="Barlow Condensed" font-weight="700" font-size="38" fill="#ffffff">${esc((a.name || a.abbr || '').toUpperCase().slice(0, 22))}</text>`;
    body += `<text x="1005" y="425" text-anchor="middle" font-family="Barlow Condensed" font-weight="700" font-size="38" fill="#ffffff">${esc((h.name || h.abbr || '').toUpperCase().slice(0, 22))}</text>`;
    if (na || nh) {
      body += `<rect x="100" y="470" width="${bw}" height="26" rx="13" fill="#1d3358"/><rect x="100" y="470" width="${aw}" height="26" rx="13" fill="#d6b25e"/>`;
      body += `<text x="100" y="540" font-family="Barlow Condensed" font-weight="700" font-size="48" fill="#d6b25e">${esc(a.abbr)} ${esc(pct(na))}</text>`;
      body += `<text x="1100" y="540" text-anchor="end" font-family="Barlow Condensed" font-weight="700" font-size="48" fill="#ffffff">${esc(h.abbr)} ${esc(pct(nh))}</text>`;
      body += `<text x="600" y="538" text-anchor="middle" font-family="Barlow" font-weight="400" font-size="24" fill="#9fb3c8">WIN PROBABILITY</text>`;
    }
  } else {
    const t = card.champion && card.champion.name ? card.champion.name : (card.headline || card.title || 'TrustMyRecord simulation');
    const lc = card.champion ? await logoData(card.champion.logo) : '';
    if (lc) body += `<image href="${lc}" x="485" y="170" width="230" height="230" preserveAspectRatio="xMidYMid meet"/>`;
    body += `<text x="600" y="470" text-anchor="middle" font-family="Barlow Condensed" font-weight="700" font-size="84" fill="#ffffff">${esc(String(t).toUpperCase().slice(0, 28))}</text>`;
    body += `<text x="600" y="530" text-anchor="middle" font-family="Barlow" font-weight="700" font-size="30" fill="#d6b25e" letter-spacing="3">${esc(card.kind === 'playoff' ? 'SIMULATED CHAMPION' : 'SIMULATED SEASON LEADER')}</text>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">`
    + `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0c1c33"/><stop offset="1" stop-color="#070d18"/></linearGradient></defs>`
    + `<rect width="1200" height="630" fill="url(#bg)"/><rect width="1200" height="8" fill="#d6b25e"/>`
    + `<text x="60" y="76" font-family="Barlow" font-weight="700" font-size="30" fill="#d6b25e" letter-spacing="4">TRUST MY RECORD  |  ${esc(sport)} SIMULATOR</text>`
    + `<text x="1140" y="76" text-anchor="end" font-family="Barlow" font-weight="400" font-size="24" fill="#9fb3c8">${card.sims ? esc(Number(card.sims).toLocaleString('en-US')) + ' simulations' : ''}</text>`
    + body
    + `<text x="600" y="602" text-anchor="middle" font-family="Barlow" font-weight="400" font-size="22" fill="#9fb3c8">Simulated result, not a real game. TrustMyRecord.com</text></svg>`;
  const r = new Resvg(svg, {
    font: { fontBuffers: [new Uint8Array(condBold), new Uint8Array(barBold), new Uint8Array(barReg)], loadSystemFonts: false, defaultFontFamily: 'Barlow' },
  });
  return r.render().asPng();
}
