/**
 * SHARE_SYSTEM_PHASE1_20260721 - TrustMyRecord share-metadata Worker.
 *
 * Half of a deliberately hybrid design:
 *   - Public profiles (/u/<user>/) and forum threads (/forum/thread/<id>/<slug>/)
 *     are STATIC pages whose social metadata is baked by the existing Python
 *     prerenderers. This Worker does not touch them.
 *   - Individual picks (/pick/?id=<n>), individual forum replies
 *     (/forum/thread/<id>/<slug>/?post=<n>), archived simulations, and a
 *     shared simulation snapshot (/sim/r/?d=<payload>) are unbounded, so this
 *     Worker rewrites only the social tags a link preview reads.
 *   - SIM_SHARE_SHORTLINK_20261206: /s/<id> is the permanent short link to one
 *     simulated result. See store.js and snap.js.
 *
 * Non-negotiables encoded here:
 *   - FAIL OPEN. Any error, timeout, non-HTML response, non-GET method or
 *     missing metadata returns the untouched origin response. The Worker can
 *     only ever add correct tags; it can never take the site down or blank a
 *     page.
 *   - No redirects, no route changes, no noindex. It rewrites <head> in place
 *     and nothing else. The URL the visitor requested is the URL they get.
 *   - Everything injected is escaped before it reaches an attribute.
 */
import { renderCardPng } from './render.js';
import { metaText } from './snap.js';
import { summary } from './v1.js';
import { matchShort, createShort, load, shortMeta, pageFor, isKept, snapshotTag } from './store.js';


const API_BASE = 'https://api.trustmyrecord.com/api';
const META_TIMEOUT_MS = 1500;

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Which share item, if any, does this request describe? */
function resolveTarget(url) {
  const path = url.pathname;
  const params = url.searchParams;

  if (/^\/pick\/?$/.test(path)) {
    const id = params.get('id') || params.get('pick');
    if (id && /^\d+$/.test(id)) return { type: 'pick', id };
    return null;
  }

  if (/^\/forum\/thread\/\d+\//.test(path)) {
    const post = params.get('post');
    if (post && /^\d+$/.test(post)) return { type: 'post', id: post };
    return null; // the baked thread page already carries its own metadata
  }

  // SIM_SHARE_20261114: one archived simulation, /<sport>-simulator/results/run/?id=<n>.
  // Its Open Graph and Twitter tags become that game's scoreboard. Nothing else
  // on the page is touched (see socialOnly below).
  if (/^\/(nfl|nba|mlb|nhl)-simulator\/results\/run\/?$/.test(path)) {
    const id = params.get('id');
    if (id && /^\d{1,19}$/.test(id)) return { type: 'sim', id };
    return null;
  }

  // SIM_SHARE_SNAPSHOT_20261204: the exact card is in ?d=. Decode it here.
  // No API and no account. An unreadable payload fails open on the HTML page.
  if (/^\/sim\/r\/?$/.test(path)) {
    const card = decodePayload(params.get('d'));
    if (!card) return null;
    return { type: 'snap', id: 'snap', card, d: params.get('d') };
  }
  if (/^\/sim\/r\/card\.png$/.test(path)) {
    return { type: 'cardpng', id: 'cardpng', card: decodePayload(params.get('d')), d: params.get('d') };
  }
  if (/^\/sim\/r\/card\.svg$/.test(path)) {
    return { type: 'card', id: 'card', card: decodePayload(params.get('d')), d: params.get('d') };
  }

  return null;
}

function b64urlDecode(s) {
  const t = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = t + '='.repeat((4 - (t.length % 4)) % 4);
  const bytes = atob(pad);
  try { return decodeURIComponent(escape(bytes)); } catch (err) { return bytes; }
}

function decodePayload(s) {
  if (!s || String(s).length > 7500) return null;
  try {
    const o = JSON.parse(b64urlDecode(s));
    if (!o || o.v !== 1) return null;
    const side = (x) => x ? { abbr: x.a || '', name: x.n || x.a || '', score: x.c == null ? null : x.c, winProb: x.w, logo: x.l || '' } : null;
    return {
      kind: o.k || 'game', sport: o.s || '', sims: o.n, seed: o.seed, model: o.model,
      title: o.title || '', headline: o.headline || '', spread: o.spread, total: o.total,
      away: side(o.away), home: side(o.home),
      projected: o.projected && o.projected.away != null && o.projected.home != null ? o.projected : null,
      projTotal: o.projected && Number(o.projected.away) + Number(o.projected.home) > 0 ? (Number(o.projected.away) + Number(o.projected.home)).toFixed(1) : null,
      champion: o.champ ? { abbr: o.champ.a, name: o.champ.n, logo: o.champ.l || '' } : null,
      rows: (o.rows || []).map((r) => ({ abbr: r.a, name: r.n, stat: r.s, playoff: r.p, title: r.t })),
    };
  } catch (err) {
    return null;
  }
}

function sportLabel(s) {
  return ({ nfl: 'NFL', nba: 'NBA', mlb: 'MLB', nhl: 'NHL' })[String(s || '').toLowerCase()] || String(s || '').toUpperCase();
}

function summaryFrom(card) {
  if (card.kind === 'game' && card.away && card.home) {
    return summary(card);
  }
  if (card.champion && card.champion.name) {
    return `Simulated ${sportLabel(card.sport)} ${card.kind === 'playoff' ? 'playoffs' : 'season'}: ${card.champion.name}`;
  }
  return card.headline || card.title || 'TrustMyRecord simulation';
}

function snapMeta(card, requestUrl) {
  const text = metaText(card);
  const d = requestUrl.searchParams.get('d') || '';
  return {
    ok: true, type: 'snap', socialOnly: true,
    title: text.title.slice(0, 180), description: text.description.slice(0, 300),
    url: requestUrl.origin + '/sim/r/?d=' + d, image: requestUrl.origin + '/sim/r/card.png?d=' + d, imageAlt: text.title.slice(0, 180),
    ogType: 'article', twitterCard: 'summary_large_image',
  };
}

function cardSvg(card) {
  const title = esc(summaryFrom(card)).slice(0, 80);
  let body = '';
  if (card.kind === 'game' && card.away && card.home) {
    body = `<text x="600" y="280" text-anchor="middle" fill="#f4f7fb" font-size="72" font-weight="800">${esc(card.away.score)}   ${esc(card.home.score)}</text>`
      + `<text x="600" y="340" text-anchor="middle" fill="#d6b25e" font-size="28">${esc(card.away.abbr)} at ${esc(card.home.abbr)}</text>`;
  } else {
    (card.rows || []).slice(0, 6).forEach((r, i) => {
      body += `<text x="72" y="${190 + i * 52}" fill="#e8eef7" font-size="24">${esc((r.name || r.abbr || '').slice(0, 32))}</text>`;
    });
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">`
    + `<rect width="1200" height="630" fill="#0c1c33"/><rect width="1200" height="8" fill="#d6b25e"/>`
    + `<text x="56" y="58" fill="#d6b25e" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="22" font-weight="700">TRUST MY RECORD</text>`
    + `<text x="56" y="120" fill="#e8eef7" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="32" font-weight="700">${title}</text>`
    + body
    + `<text x="56" y="590" fill="#9fb3c8" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="20">Simulated result, not a real game. TrustMyRecord.com</text></svg>`;
}

async function fetchMeta(target) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), META_TIMEOUT_MS);
  try {
    const resp = await fetch(`${API_BASE}/share/meta/${target.type}/${target.id}`, {
      signal: controller.signal,
      cf: { cacheTtl: 120, cacheEverything: true },
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    return data && data.ok ? data : null;
  } catch (err) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Drops the page's default social tags so the injected ones are unambiguous. */
class DropTag {
  element(element) {
    element.remove();
  }
}

class HeadInjector {
  constructor(meta, requestUrl) {
    this.meta = meta;
    this.requestUrl = requestUrl;
  }

  element(head) {
    const m = this.meta;
    const image = m.image || (m.noGenericImage ? '' : 'https://trustmyrecord.com/static/og/og-home.png');
    // Canonical is the clean, parameter-free URL the API declares - never the
    // tagged link the visitor happened to click.
    const canonical = m.canonical || m.url || this.requestUrl;
    // socialOnly (simulation runs): the page keeps its own title, description,
    // canonical and robots exactly as the origin wrote them. Only the tags a
    // link preview reads are replaced, so nothing a search engine reads changes.
    const pageTags = m.socialOnly ? [] : [
      `<title>${esc(m.title)}</title>`,
      `<meta name="description" content="${esc(m.description)}">`,
      `<link rel="canonical" href="${esc(canonical)}">`,
      `<meta name="robots" content="index, follow">`,
    ];
    const imageTags = image ? [
      `<meta property="og:image" content="${esc(image)}">`,
      `<meta property="og:image:width" content="1200">`,
      `<meta property="og:image:height" content="630">`,
      `<meta property="og:image:alt" content="${esc(m.imageAlt || m.title)}">`,
      `<meta name="twitter:image" content="${esc(image)}">`,
      `<meta name="twitter:image:alt" content="${esc(m.imageAlt || m.title)}">`,
    ] : [];
    const tags = pageTags.concat([
      `<meta property="og:site_name" content="TrustMyRecord">`,
      `<meta property="og:type" content="${esc(m.ogType || 'article')}">`,
      `<meta property="og:title" content="${esc(m.title)}">`,
      `<meta property="og:description" content="${esc(m.description)}">`,
      `<meta property="og:url" content="${esc(m.url || canonical)}">`,
      `<meta name="twitter:card" content="${esc(image ? (m.twitterCard || 'summary_large_image') : 'summary')}">`,
      `<meta name="twitter:title" content="${esc(m.title)}">`,
      `<meta name="twitter:description" content="${esc(m.description)}">`,
    ], imageTags).join('\n');
    head.append(`\n<!-- tmr-share-meta -->\n${tags}\n<!-- /tmr-share-meta -->\n`, { html: true });
  }
}

const notFound = () => new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });

// Raise this to draw cached cards again. A saved card keeps its own design, so a new design does not need it.
const CARD_DESIGN = '1';

/** One PNG card, kept at the edge. A card missing a logo is kept only briefly. */
async function cardPng(cacheUrl, getCard, ctx) {
  const cache = caches.default, keyUrl = new URL(cacheUrl);
  keyUrl.searchParams.set('design', CARD_DESIGN);
  const key = new Request(keyUrl.toString(), { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;
  const card = await getCard();
  if (!card) return notFound();
  const { png, complete } = await renderCardPng(card);
  const out = new Response(png, { headers: { 'content-type': 'image/png', 'cache-control': `public, max-age=${complete ? 604800 : 60}`, 'x-tmr-share-meta': 'card:png' } });
  ctx.waitUntil(cache.put(key, out.clone()));
  return out;
}

/** /s/<id>: the simulator page with the saved result in it. The address stays short. */
async function shortPage(short, url, env) {
  const saved = await load(env, short.id);
  if (!saved) return null;
  const origin = await fetch(pageFor(saved.card, env), { headers: { accept: 'text/html' } });
  const kept = isKept(saved.card, env); // a kept page is stored as text, so it is not a page of its own
  if (!origin.ok || !(origin.headers.get('content-type') || '').includes(kept ? 'text/plain' : 'text/html')) {
    if (kept) throw new Error(`kept page ${origin.status}`);
    return origin;
  }
  const tag = snapshotTag(saved.body);
  const rewritten = new HTMLRewriter()
    .on('meta[property^="og:"]', new DropTag())
    .on('meta[name^="twitter:"]', new DropTag())
    .on('head', new HeadInjector(shortMeta(saved.card, short.id, env), url.toString()))
    .on('head', { element(head) { head.prepend(tag, { html: true }); } })
    .transform(origin);
  const response = new Response(rewritten.body, rewritten);
  ['etag', 'last-modified', 'content-length'].forEach((h) => response.headers.delete(h));
  response.headers.set('content-type', 'text/html; charset=utf-8');
  response.headers.set('cache-control', 'public, max-age=300');
  response.headers.set('x-tmr-share-meta', `short:${short.id}`);
  return response;
}

async function handleShort(short, request, url, env, ctx) {
  try {
    if (short.type === 'create') return await createShort(request, env);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
    if (short.type === 'png') return await cardPng(`${url.origin}/s/${short.id}.png`, async () => { const s = await load(env, short.id); return s && s.card; }, ctx);
    return (await shortPage(short, url, env)) || fetch(request);
  } catch (err) {
    console.error('short link', short.type, err && err.message);
    return new Response('Please try again in a moment.', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8', 'retry-after': '5', 'cache-control': 'no-store' } });
  }
}

export default {
  decodePayload,
  async fetch(request, env, ctx) {
    // Anything this Worker is not certain about goes straight to the origin.
    let originResponse;
    try {
      const url = new URL(request.url);
      const short = matchShort(url);
      if (short) return await handleShort(short, request, url, env, ctx);
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return fetch(request);
      }

      const target = resolveTarget(url);
      if (target && target.type === 'cardpng') {
        return await cardPng(url.toString(), async () => target.card, ctx);
      }
      if (target && target.type === 'card') {
        if (!target.card) return notFound();
        return new Response(cardSvg(target.card), {
          headers: { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-tmr-share-meta': 'card:snap' },
        });
      }
      originResponse = await fetch(request);
      if (!target) return originResponse;

      const contentType = originResponse.headers.get('content-type') || '';
      if (!contentType.includes('text/html')) return originResponse;
      if (!originResponse.ok) return originResponse;

      const meta = target.type === 'snap' ? snapMeta(target.card, url) : await fetchMeta(target);
      if (!meta) return originResponse;

      let rewriter = new HTMLRewriter();
      if (!meta.socialOnly) {
        rewriter = rewriter
          .on('title', new DropTag())
          .on('meta[name="description"]', new DropTag())
          .on('link[rel="canonical"]', new DropTag());
      }
      const rewritten = rewriter
        .on('meta[property^="og:"]', new DropTag())
        .on('meta[name^="twitter:"]', new DropTag())
        .on('head', new HeadInjector(meta, url.toString()))
        .transform(originResponse);

      const response = new Response(rewritten.body, rewritten);
      response.headers.set('x-tmr-share-meta', `${target.type}:${target.id}`);
      return response;
    } catch (err) {
      // Fail open in every direction: reuse the origin response if we already
      // have it, otherwise go back to the origin one more time.
      if (originResponse) return originResponse;
      try {
        return await fetch(request);
      } catch (fatal) {
        return new Response('Upstream unavailable', { status: 502 });
      }
    }
  },
};
