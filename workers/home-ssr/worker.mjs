/**
 * tmr-home-ssr — request-time live-data injection for the trustmyrecord.com
 * homepage.
 *
 * The site is a static bake (GitHub Pages behind Cloudflare); its hero stats
 * and Capper of the Week card are baked at prerender time and were up to
 * hours stale at first paint (or, worse, hidden by live-wait gates until a
 * slow API answered). This worker rewrites the origin HTML at request time
 * with the CURRENT values from the backend's cached one-request
 * /api/users/home-bootstrap aggregate, so the first meaningful paint is
 * accurate with zero client-side swap: the page JS writes values only when
 * they differ, and they won't.
 *
 * Injected values use EXACTLY the same formatting as static/js/tmr-home-live.js
 * (en-US thousands separators, sign()/toFixed precision, sub2 sentence shape) —
 * keep the two in lockstep when editing either.
 *
 * Fail-open by design: any error, timeout (1200ms) or non-OK anywhere returns
 * the untouched origin response, and the page behaves exactly as before the
 * worker existed (client fetch + 4s failsafe).
 */

const API_BOOTSTRAP = 'https://api.trustmyrecord.com/api/users/home-bootstrap';
const API_SLATE = 'https://api.trustmyrecord.com/api/nav/mlb-slate';
const BOOTSTRAP_CACHE_KEY = 'https://trustmyrecord.com/__edge-cache/home-bootstrap-v1';
const SLATE_CACHE_KEY = 'https://trustmyrecord.com/__edge-cache/mlb-slate-v1';
const EDGE_TTL_SECONDS = 25;
const API_TIMEOUT_MS = 1200;
const SLATE_TZ = 'America/Los_Angeles';

/* The homepage document, and nothing else. The route patterns are narrow, but a
   pattern is configuration and this is the invariant the code depends on. */
const HOME_PATHS = new Set(['/', '/index.html']);

/* ---- /u/<username>/ existence guarantee (EDGE_FALLBACK_20260810) ----------
   /u/<username>/ is the canonical public profile URL and it is a STATIC file
   baked by scripts/build_profile_pages.py in CI. The API hands that URL out
   the instant an account exists (GET /api/users/newest-member returns
   profile_url:"/u/<username>/", and the forum + /handicappers/ newest-member
   widgets link to it immediately), but the file does not exist until the bake
   runs, passes the SEO gate, commits and Pages redeploys. Measured for member
   `whocares67` on 2026-08-10: account created 21:24:53Z, the backend's
   repository_dispatch fired at 21:24:56Z, the workflow finished 21:34:40Z.
   The canonical URL of a real member 404'd for 10m20s.

   Making the dispatch faster cannot fix this — that was the 2026-08-09 attempt
   (services/prerenderNotifier.js notifyMemberJoined + the /u/ branch in
   404.html) and it is why the bug recurred: a shorter race is still a race,
   and 404.html explicitly leaves "not baked yet" as a genuine 404.

   So existence stops depending on the bake. When the origin 404s a /u/ URL and
   the API confirms a real member with that exact canonical username, the edge
   serves the compact profile page with HTTP 200. The page is not written here:
   it is static/prerender/u-fallback.html, produced by the SAME renderer as
   every baked page, with the username as a placeholder. There is no second
   template to drift (the SOFT404_20260809 lesson), nothing is invented (a
   member who registered seconds ago genuinely is 0-0), the URL is unchanged,
   and the real bake replaces this within minutes.

   Fail-open in every direction: no member, an unrecognised username shape, an
   unreachable API or a missing template all return the origin's honest 404. */
const U_PATH_RE = /^\/u\/([^/]+)(\/?)$/;
/* Escaping and URL-encoding are both the identity function on this character
   set, which is what lets the template be filled with a plain substitution.
   Anything outside it is passed through to the origin 404 rather than guessed
   at. Matches the registration validator in the backend's routes/auth.js. */
const U_SAFE_NAME_RE = /^[A-Za-z0-9_-]{1,64}$/;
const API_USER = 'https://api.trustmyrecord.com/api/users/';
/* The SAME set scripts/build_profile_pages.py discovers members from
   (list_users), which is the backend's canonical publicDirectoryUserWhere
   filter: active, not deleted, is_public, not an official bot, not a
   test/qa/banned account_type. Gating on this instead of on "does
   /api/users/<name> answer" is what keeps the edge and the bake in agreement:
   the edge will only ever serve a page the baker would also have created, so
   a private, retired or QA account stays an honest 404 here exactly as it does
   on disk. ~6KB, edge-cached. */
const API_DIRECTORY = 'https://api.trustmyrecord.com/api/users/directory-usernames';
const DIRECTORY_CACHE_KEY = 'https://trustmyrecord.com/__edge-cache/directory-usernames-v1';
const DIRECTORY_TTL_SECONDS = 60;
const U_TEMPLATE_PATH = '/static/prerender/u-fallback.html';
const U_TEMPLATE_CACHE_KEY = 'https://trustmyrecord.com/__edge-cache/u-fallback-v1';
const U_TEMPLATE_TTL_SECONDS = 300;
const U_PLACEHOLDER = '__TMR_USERNAME__';
const DIRECTORY_PAGE_SIZE = 200;

/* RACE_20260811 — why the existence guarantee above still 404'd intermittently.
   Every lookup on this path used API_TIMEOUT_MS, which is 1.2s because it
   budgets a HOMEPAGE injection: there the origin document is already a complete
   page, so a slow API just means the un-injected bake ships and nothing is lost.
   Here the trade is the opposite — the alternative to waiting is publishing a
   404 for a URL the site is actively linking to — and a brand-new member needs
   TWO serial API calls (the 60s-cached directory list cannot yet contain them,
   so the force-refresh in handleUserProfile always fires), which doubled the
   exposure for exactly the members this path exists to protect.

   Measured on 2026-08-11 for member `diddy` (registered 15:11:24Z): the edge
   rendered the fallback (HTTP 200, 13207 bytes = the 13537-byte template with
   its 30 placeholders filled) and the very next request to the same URL seconds
   later returned the origin's 404 page. Same member, same URL, same minute.

   So the /u/ path gets its own generous budget plus one retry. API_TIMEOUT_MS
   is left alone: the homepage's fail-open is correct and must stay fast. */
const U_API_TIMEOUT_MS = 5000;
const U_API_ATTEMPTS = 2;

/* One retry, for timeouts and network errors only. A non-2xx response is an
   ANSWER (that member or that template really is absent) and is handed back
   as-is rather than retried. */
async function uFetch(url, accept) {
  let lastErr;
  for (let attempt = 0; attempt < U_API_ATTEMPTS; attempt += 1) {
    try {
      return await fetch(url, {
        headers: { Accept: accept },
        signal: AbortSignal.timeout(U_API_TIMEOUT_MS),
      });
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

const num = (v) => { const n = parseFloat(v); return Number.isNaN(n) ? 0 : n; };
const sign = (n) => (n > 0 ? '+' : '') + n.toFixed(2);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));
const initials = (name) => String(name || '?').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase();

async function getBootstrap(ctx) {
  const cache = caches.default;
  const cacheKey = new Request(BOOTSTRAP_CACHE_KEY);
  const hit = await cache.match(cacheKey);
  if (hit) return hit.json();

  const resp = await fetch(API_BOOTSTRAP, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
  });
  if (!resp.ok) return null;
  const body = await resp.text();
  const data = JSON.parse(body);
  if (!data || !data.counts) return null;
  ctx.waitUntil(cache.put(cacheKey, new Response(body, {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': `public, max-age=${EDGE_TTL_SECONDS}`,
    },
  })));
  return data;
}

/* Today's MLB slate, injected for the same reason the stats are: the client
   fetch used to leave a loading strip above the hero for seconds. Cached at the
   edge for EDGE_TTL_SECONDS, on a short timeout, and entirely optional — if it
   is not here in time the document keeps its skeleton lane and the page JS
   fills it exactly as before. */
/* LAST KNOWN GOOD AT THE EDGE (2026-09-15). The same rule the page script
   applies (see LAST KNOWN GOOD SLATE in tmr-home-live.js), for the first paint
   of a visitor who arrives mid restart: a clean slate is kept for LKG_TTL_SECONDS
   beside the short cache; a failed, malformed or degraded answer is baked from
   it instead, row by row, and the lane is flagged so the page fetches the real
   slate a few seconds later. holdRows() is lockstep with the client's. */
const SLATE_LKG_KEY = 'https://trustmyrecord.com/__edge-cache/mlb-slate-lkg-v1';
const LKG_TTL_SECONDS = 10 * 60;
const TK_ROW_KEYS = ['games', 'nfl_games', 'nba_games', 'nhl_games', 'cfb_games'];
const TK_ROW_HOLD_MS = 5 * 60 * 1000;
/* A first paint is only ever baked from a copy this fresh: older than that,
   the loading lane and the page's own fetch are the honest answer. */
const TK_EDGE_LKG_MAX_MS = 5 * 60 * 1000;

function slateUsable(p, today) {
  return !!(p && typeof p === 'object' && !Array.isArray(p) && p.ok !== false
    && typeof p.slate_date === 'string' && (!today || p.slate_date === today)
    && Array.isArray(p.games));
}

function holdRows(p, lkg, now) {
  const out = Object.assign({}, p);
  const rowAt = {};
  const held = [];
  const same = !!(lkg && lkg.payload && lkg.payload.slate_date === p.slate_date);
  TK_ROW_KEYS.forEach((key) => {
    const fresh = p[key];
    const old = same ? lkg.payload[key] : null;
    const oldAt = same && lkg.rowAt ? lkg.rowAt[key] : null;
    const hadCards = Array.isArray(old) && old.length > 0;
    const suspect = !Array.isArray(fresh)
      || (fresh.length === 0 && hadCards)
      || (key === 'games' && (p.degraded === true || p.mlb_available === false)
        && hadCards && fresh.length < old.length);
    if (suspect && hadCards && oldAt != null && now - oldAt <= TK_ROW_HOLD_MS) {
      out[key] = old;
      rowAt[key] = oldAt;
      held.push(key);
    } else {
      if (!Array.isArray(fresh)) out[key] = [];
      rowAt[key] = now;
    }
  });
  return { payload: out, rowAt, held };
}

async function readSlateLkg(cache) {
  try {
    const hit = await cache.match(new Request(SLATE_LKG_KEY));
    return hit ? await hit.json() : null;
  } catch (e) { return null; }
}

async function getSlate(ctx) {
  const cache = caches.default;
  const cacheKey = new Request(SLATE_CACHE_KEY);
  const hit = await cache.match(cacheKey);
  if (hit) return hit.json();

  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: SLATE_TZ, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  const now = Date.now();
  let data = null;
  let body = null;
  try {
    const resp = await fetch(API_SLATE, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    if (resp.ok) {
      body = await resp.text();
      try { data = JSON.parse(body); } catch (e) { data = null; }
    }
  } catch (e) { data = null; }

  const lkg = await readSlateLkg(cache);
  if (slateUsable(data, today)) {
    const merged = holdRows(data, lkg, now);
    const put = (key, value, ttl) => ctx.waitUntil(cache.put(new Request(key), new Response(value, {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${ttl}` },
    })));
    if (!merged.held.length) {
      put(SLATE_CACHE_KEY, body, EDGE_TTL_SECONDS);
      put(SLATE_LKG_KEY, JSON.stringify({ payload: data, rowAt: merged.rowAt, goodAt: now }), LKG_TTL_SECONDS);
      return data;
    }
    put(SLATE_LKG_KEY, JSON.stringify({ payload: merged.payload, rowAt: merged.rowAt,
      goodAt: (lkg && lkg.goodAt) || now }), LKG_TTL_SECONDS);
    return Object.assign(merged.payload, { __lkg: (lkg && lkg.goodAt) || now });
  }
  if (lkg && slateUsable(lkg.payload, today) && lkg.goodAt && now - lkg.goodAt <= TK_EDGE_LKG_MAX_MS) {
    return Object.assign({}, lkg.payload, { __lkg: lkg.goodAt });
  }
  return null;
}

class TextCell {
  // NOTE: the data property must NOT be named `text` — HTMLRewriter reads a
  // handler object's `text` key as its text-chunk handler and throws
  // "not of type 'function'" at registration if it's a plain value.
  constructor(value) { this.value = value; }
  element(el) { if (this.value != null) el.setInnerContent(String(this.value)); }
}

class SequencedCells {
  // HTMLRewriter has no :nth-child — handlers fire in document order, so a
  // counter distinguishes same-selector siblings (the .g3 record/units/ROI
  // cells, the .lb caption spans).
  constructor(cells) { this.cells = cells; this.i = 0; }
  element(el) {
    const c = this.cells[this.i++];
    if (!c) return;
    if (c.text != null) el.setInnerContent(String(c.text));
    if (c.className != null) el.setAttribute('class', c.className);
  }
}

class HrefCell {
  constructor(href) { this.href = href; }
  element(el) { if (this.href) el.setAttribute('href', this.href); }
}

/* Clears a skeleton container: drops the `is-skel` class and flips aria-busy,
   so a region the worker has just filled does not keep shimmering. */
class SettleCell {
  element(el) {
    const cls = (el.getAttribute('class') || '')
      .split(/\s+/).filter((c) => c && c !== 'is-skel').join(' ');
    el.setAttribute('class', cls);
    el.setAttribute('aria-busy', 'false');
  }
}

/* Adds a class to an element without disturbing the ones already on it. */
class AccentCell {
  constructor(className) { this.className = className; }
  element(el) {
    const have = (el.getAttribute('class') || '').split(/\s+/).filter(Boolean);
    if (!have.includes(this.className)) have.push(this.className);
    el.setAttribute('class', have.join(' '));
    /* The page script reads data-accent to know which class to swap OFF before
       it applies the next one. Without it the edge's accent would stick and the
       card would end up wearing two. */
    el.setAttribute('data-accent', this.className);
  }
}

/* href and text in ONE handler: two handlers on the same selector each get the
   element, but the second one's setInnerContent would run against an element
   the first has already emitted. */
class CtaCell {
  constructor(href, label) { this.href = href; this.label = label; }
  element(el) {
    if (this.href) el.setAttribute('href', this.href);
    if (this.label != null) el.setInnerContent(String(this.label));
  }
}

class AttrCell {
  constructor(attrs) { this.attrs = attrs; }
  element(el) { for (const [k, v] of Object.entries(this.attrs)) el.setAttribute(k, v); }
}

class HtmlCell {
  constructor(html) { this.html = html; }
  element(el) { if (this.html != null) el.setInnerContent(this.html, { html: true }); }
}

class NthHtmlCell {
  constructor(index, html) { this.index = index; this.html = html; this.i = 0; }
  element(el) { if (this.i++ === this.index && this.html != null) el.setInnerContent(this.html, { html: true }); }
}

/* ---- live competition markup ----------------------------------------------
   A port of compRowHtml() / compDelta() / compAvatar() in
   static/js/tmr-home-live.js. The two MUST produce identical markup: the page
   script re-renders the same first view a moment after the edge paints it, and
   any difference between them would flicker a value that did not change.
   Keep them in lockstep. ---------------------------------------------------- */
/* THE NEUTRAL MEMBER FACE (2026-09-07). A member with no uploaded picture and
   no favourite team used to get a two-letter tile cut out of their username -
   "MA" for makaveli66, "FI" for Firelink - and a leaderboard of those is what
   this replaces. Same white disc and ring as the club-mark face, so a neutral
   row is exactly the same size and weight as a row wearing a club logo.
   Byte-identical in static/js/tmr-home-live.js, static/js/tmr-ds-avatar.js and
   the API's utils/avatarIdentity.js (avatarNeutralSvg). */
/* LAST RESORT ONLY, AND NOT A GREY PERSON (2026-09-08). Every avatar slot
   now resolves through the avatar route, which composes that member's own
   assigned portrait. This is what an <img> falls back to when that route is
   unreachable, so it must not be the shared silhouette it used to be: it is
   an empty jersey in TMR's own colour, which reads as a kit rather than as a
   person nobody recognises. */
const NEUTRAL_BODY = '<circle cx="50" cy="50" r="50" fill="#111827"/>'
  + '<circle cx="50" cy="50" r="48.2" fill="none" stroke="#35E0CB" stroke-opacity=".55" stroke-width="3.6"/>'
  + '<path d="M12 100c0-21 17-33 38-33s38 12 38 33z" fill="#35E0CB" opacity=".22"/>'
  + '<path d="M40 68h20l-10 15z" fill="#35E0CB" opacity=".5"/>';
/* As a data URI, for the <img> slots: swapping an <img> src keeps the element
   and therefore the class that sized and rounded it, so a picture that fails to
   load cannot come back a different size. */
const NEUTRAL_URI = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="96" height="96"'
  + ' role="img" aria-label="TrustMyRecord member">' + NEUTRAL_BODY + '</svg>');

/* The neutral competitor face. Inline rather than a request, for the same
   reason the badge is: the payload already says there is nothing to fetch.
   Kept identical in static/js/tmr-home-live.js. */
/* ASSIGNED PORTRAIT, NOT A SHARED SILHOUETTE (2026-09-08). This drew one grey
   figure for every member with no photo, so a leaderboard of twenty read as
   one account twenty times. It now points at the avatar route, which composes
   that member's own generated fan - their face, their haircut, their league's
   kit - so the homepage shows the same face as every other surface without
   this file having to carry the generator. */
function compNeutral(username, id) {
  var key = (id != null && id !== '') ? id : username;
  return '<img class="comp-av" src="' + esc('https://api.trustmyrecord.com/api' + '/users/' + encodeURIComponent(key || '') + '/avatar') +
    '" alt="" loading="lazy" style="width:100%;height:100%;border-radius:50%;object-fit:cover;display:block">';
}

/* The TMR badge for a competitor whose favourite team has no club mark (a
   tennis player, an unmapped program): the club's colours and abbreviation.
   A member with NO team never reaches here - they get the neutral face. The
   identity is resolved server-side (utils/avatarIdentity.js) and travels ON
   the payload as competitor.avatar, so the edge and the page draw the exact
   same face with no extra request and no flash of an empty circle.
   Kept identical in static/js/tmr-home-live.js. */
function compBadge(a, username) {
  var mark = esc(String(a.mark || initials(username) || 'TM').slice(0, 3));
  var font = mark.length >= 3 ? 34 : 41;
  return '<svg class="comp-av" viewBox="0 0 100 100" role="img" aria-label="' + esc(username || mark) + '">' +
    '<circle cx="50" cy="50" r="50" fill="' + esc(a.primary) + '"/>' +
    '<path d="M0 50a50 50 0 0 1 100 0Z" fill="#FFFFFF" opacity=".12"/>' +
    '<path d="M0 50a50 50 0 0 0 100 0Z" fill="#000000" opacity=".16"/>' +
    '<circle cx="50" cy="50" r="45.5" fill="none" stroke="' + esc(a.secondary || '#FFFFFF') + '" stroke-opacity=".85" stroke-width="3.5"/>' +
    '<text x="50" y="50" text-anchor="middle" dominant-baseline="central" fill="' + esc(a.ink || '#FFFFFF') + '"' +
    ' font-size="' + font + '" font-weight="800" letter-spacing="1">' + mark + '</text>' +
    '</svg>';
}

/* The club mark for a competitor whose face is their favourite team. The disc
   and the inset are inline rather than a class because this markup is baked at
   the edge and re-rendered by the page script: a style that lives in the CSS
   file would have to reach both, and the homepage's critical CSS is generated.
   CONTAINED, not cropped - a crest sliced to fill a circle is not a badge -
   and the inset is a percentage, so every breakpoint frames it identically.
   Kept identical in static/js/tmr-home-live.js. */
function compMark(a, username) {
  var name = esc(a.team || username || '');
  return '<span class="comp-av" style="background:#FFFFFF;box-sizing:border-box;'
    + 'border:2px solid ' + esc(a.primary || '#1D4ED8') + ';display:inline-flex;'
    + 'align-items:center;justify-content:center;overflow:hidden">'
    + '<img src="' + esc(a.logo) + '" alt="' + name + '" loading="lazy" '
    + 'style="width:100%;height:100%;object-fit:contain;padding:14%;box-sizing:border-box;display:block" '
    + 'onerror="this.remove()"></span>';
}

/* A competitor with no avatar gets their badge, not a request that 404s into
   initials. The homepage has been bitten before by an <img> whose onerror
   raced the edge bake and rewrote the card after first paint; there is no
   reason to fire that request when the payload already carries the identity.
   Kept identical in static/js/tmr-home-live.js. */
function compAvatar(c) {
  if (!c) return '<span class="comp-avl"></span>';
  if (!c.avatar_url && c.avatar && c.avatar.logo) return compMark(c.avatar, c.username);
  /* A CLUB abbreviation, only where there is a club. No team means the neutral
     mark below, never the member's initials. */
  if (!c.avatar_url && c.avatar && c.avatar.team) return compBadge(c.avatar, c.username);
  if (c.avatar_url) return `<img class="comp-av" src="${esc(c.avatar_url)}" alt="" ` +
    `onerror="this.onerror=null;this.src='${NEUTRAL_URI}'">`;
  return compNeutral(c.username, c.id);
}

function compDelta(row) {
  if (row.is_new) return '<span class="comp-dl nw">NEW</span>';
  const d = row.delta;
  if (d == null) return '';
  if (d > 0) return `<span class="comp-dl up">&#9650;${d}</span>`;
  if (d < 0) return `<span class="comp-dl dn">&#9660;${Math.abs(d)}</span>`;
  return '<span class="comp-dl fl">&mdash;</span>';
}

/* Every one of the eight views renders through this one template, so a
   sportsbook standing and a trivia standing are the same object on screen and
   only the numbers mean different things. `tone` decides the primary value's
   colour: 'signed' where green and red carry real meaning, 'neutral' for a
   points or post count, where green would assert a profit the number is not. */
function compRowHtml(view, row, i) {
  const c = row.competitor || {};
  const href = c.href || (c.username ? `/u/${encodeURIComponent(c.username)}/` : '/handicappers/');
  const tone = view.tone === 'signed' ? (num(row.value) < 0 ? 'neg' : 'pos') : 'flat';
  return `<div class="comp-row${i === 0 ? ' r1' : ''}">` +
    `<span class="comp-rk">${row.rank != null ? row.rank : ''}</span>` +
    compAvatar(c) +
    '<span class="comp-id">' +
      `<a class="comp-nm" href="${esc(href)}">${esc(c.username || '')}</a>` +
      `<span class="comp-meta">${esc(row.meta || '')}</span>` +
    '</span>' +
    '<span class="comp-val">' +
      `<span class="comp-num ${tone}">${esc(row.value_text || '')}</span>` +
      compDelta(row) +
    '</span>' +
  '</div>';
}

/* ---- ticker markup ---------------------------------------------------------
   A byte-for-byte port of renderTicker() in static/js/tmr-home-live.js. The two
   MUST produce identical markup: the page JS re-renders the same slate 90s later
   and any difference between them would show up as a flicker on a value that
   did not actually change. Keep them in lockstep. -------------------------- */
const logoImg = (url) => (url ? `<img src="${esc(url)}" alt="" loading="lazy" onerror="this.remove()">` : '');

/* STATUS, BY SPORT - the port of the client's formatter, same lockstep rule.
   MLB cards carry no `sport` and default to baseball; football says quarters. */
const TICKER_ORD_Q = ['1st', '2nd', '3rd', '4th'];

function isFootball(g) {
  const sp = String((g && g.sport) || 'mlb');
  return sp === 'nfl' || sp === 'cfb';
}

function footballStatus(g, short) {
  const d = String(g.status_detail || '');
  if (/half/i.test(d)) return short ? 'Half' : 'Halftime';
  let p = Number(g.period) || 0;
  if (!p) { const m = /(\d+)\s*(?:st|nd|rd|th)/i.exec(d); if (m) p = Number(m[1]); }
  if (!p) return 'Live';
  const name = p > 4 ? (p > 5 ? `OT${p - 4}` : 'OT')
    : short ? `${p}Q` : `${TICKER_ORD_Q[p - 1]} Quarter`;
  if (/^end\b/i.test(d)) return `${short ? 'End ' : 'End of '}${name}`;
  const clk = String(g.clock || (/(\d{1,2}:\d{2})/.exec(d) || [])[1] || '');
  if (!clk || clk === '0:00') return name;
  return short ? `${clk} ${name}` : `${clk} \u2014 ${name}`;
}

/* Basketball and hockey clocks. Same text as tmr-home-live.js. */
function courtStatus(g, short) {
  var d = String(g.status_detail || '');
  var nhl = g.sport === 'nhl';
  if (/half/i.test(d)) return short ? 'Half' : 'Halftime';
  if (/\bso\b|shootout/i.test(d)) return short ? 'SO' : 'Shootout';
  var p = Number(g.period) || 0;
  if (!p) { var m = /(\d+)\s*(?:st|nd|rd|th)/i.exec(d); if (m) p = Number(m[1]); }
  if (!p) return 'Live';
  var reg = nhl ? 3 : 4;
  var name = p > reg ? (p > reg + 1 ? 'OT' + (p - reg) : 'OT')
           : short ? (nhl ? TICKER_ORD_Q[p - 1] : p + 'Q')
           : TICKER_ORD_Q[p - 1] + (nhl ? ' Period' : ' Quarter');
  if (/^end\b/i.test(d)) return (short ? 'End ' : 'End of ') + name;
  var clk = String(g.clock || '');
  if (!clk || /^[0:.]+$/.test(clk)) return name;
  return short ? clk + ' ' + name : clk + ' \u2014 ' + name;
}

function clockStatus(g, short) {
  return isFootball(g) ? footballStatus(g, short) : courtStatus(g, short);
}

function finalWord(g) {
  var d = String(g.status_detail || '');
  if (/\bso\b|shootout/i.test(d)) return 'Final/SO';
  return /\bot\b|overtime/i.test(d) ? 'Final/OT' : 'Final';
}

/* TWO WORDINGS, ONE MARKUP - see the long note in tmr-home-live.js. The edge
   has no viewport to read, so the choice cannot be made here; both are baked
   and CSS shows one. Baseball chips stay a bare text node. */
function statusChip(g, noScore) {
  const s = String(g.status || 'scheduled');
  if (s === 'scheduled') {
    return `<span class="st">${esc(g.start_time_tbd ? 'TBD' : (g.start_time_pt || ''))}</span>`;
  }
  /* `noScore` is the scorebug's flag - each club owns its own number there, so
     the chip must not repeat them. Lockstep with tmr-home-live.js. */
  const score = (!noScore && typeof g.away_score === 'number' && typeof g.home_score === 'number')
    ? ` ${g.away_score}-${g.home_score}` : '';
  const timed = isFootball(g) || g.sport === 'nba' || g.sport === 'nhl';
  const fin = timed ? finalWord(g) : 'Final';
  const say = (live) => (s === 'live' ? live + score
    : s === 'final' ? fin + score
    : s === 'postponed' ? 'PPD'
    : s === 'cancelled' ? 'Canceled'
    : s === 'suspended' ? 'Susp'
    : s === 'delayed' ? 'Delayed'
    : (g.start_time_pt || ''));
  const text = say(timed ? clockStatus(g, false) : (g.inning || 'Live'));
  let body = esc(text);
  if (timed) {
    const brief = say(clockStatus(g, true));
    if (brief !== text) {
      body = `<span class="sf">${esc(text)}</span><span class="sa">${esc(brief)}</span>`;
    }
  }
  return `<span class="st is-${esc(s)}">${body}</span>`;
}

/* "#4 Ohio State" - plain text, no CSS of its own, so it cannot move the strip. */
function rankedName(rank, name) {
  const r = Number(rank);
  return (r >= 1 && r <= 25 ? `#${r} ` : '') + String(name || '');
}

/* The name span, two wordings, one markup - see tmr-home-live.js. */
function nameSpan(logo, rank, name, abbr) {
  const full = rankedName(rank, name);
  const brief = abbr ? rankedName(rank, abbr) : full;
  const inner = brief === full ? esc(full)
    : `<span class="sf">${esc(full)}</span><span class="sa">${esc(brief)}</span>`;
  return `<span class="t">${logoImg(logo)}<span class="tn">${inner}</span></span>`;
}

/* ---------------------------------------------------- THE SCOREBUG CARD
   A byte-for-byte port of scorebugCard() in tmr-home-live.js, and in lockstep
   with it for the same reason every other builder in this file is: the edge
   bakes this markup with no viewport to read, and any difference between the
   two shows up as a flicker the moment the client re-renders. See the long note
   on the client side for why the college card is shaped this way. */
/* NFL joined the scorebug on 2026-09-14, same as the client. */
const SCOREBUG_SPORTS = { cfb: 1, nfl: 1, nba: 1, nhl: 1 };
const SPORT_LABEL = { mlb: 'MLB', cfb: 'CFB', nfl: 'NFL', nba: 'NBA', nhl: 'NHL' };

function bugRow(logo, rank, name, abbr, score, win, ball) {
  const full = rankedName(rank, name);
  const brief = abbr ? rankedName(rank, abbr) : full;
  const inner = brief === full ? esc(full)
    : `<span class="sf">${esc(full)}</span><span class="sa">${esc(brief)}</span>`;
  /* Possession marker: lockstep with bugRow() in tmr-home-live.js. */
  return `<span class="gb-r${win ? ' is-win' : ''}">` +
    logoImg(logo) +
    `<span class="gb-tn">${inner}` +
      `${ball ? '<i class="gb-pos" role="img" aria-label="Possession"></i>' : ''}</span>` +
    `<span class="gb-sc">${typeof score === 'number' ? esc(String(score)) : ''}</span>` +
    '</span>';
}

function scorebugCard(g, key) {
  const done = g.status === 'final';
  const aw = typeof g.away_score === 'number' ? g.away_score : null;
  const hm = typeof g.home_score === 'number' ? g.home_score : null;
  const scored = aw !== null && hm !== null;
  const awWin = done && scored && aw > hm;
  const hmWin = done && scored && hm > aw;
  const label = (SPORT_LABEL[key] || String(key).toUpperCase())
    + (g.day_label ? ` · ${g.day_label}` : '');
  const off = g.status === 'postponed' || g.status === 'cancelled';
  return `<a class="gm gm--${key} gm--bug${off ? ' is-off' : ''}"` +
    ` data-sport="${key}"` +
    ` href="${esc(g.href || '/sportsbook/')}">` +
    `<span class="gb-hd"><span class="gb-lbl">${esc(label)}</span>` +
      statusChip(g, true) + '</span>' +
    bugRow(g.away_logo, g.away_rank, g.away, g.away_abbr, aw, awWin, g.status === 'live' && g.possession === 'away') +
    bugRow(g.home_logo, g.home_rank, g.home, g.home_abbr, hm, hmWin, g.status === 'live' && g.possession === 'home') +
    insightStrip(g) +
    '</a>';
}

/* Probables are a PREGAME element: a FINAL card carries the real decisions in
   its strip, so the probables line under it would be the one stale thing on a
   finished card. Lockstep with pitcherLine() in tmr-home-live.js. */
function pitcherLine(g) {
  if (g.status === 'final') return '';
  if (!g.away_pitcher || !g.home_pitcher) return '';
  return '<span class="gm-sp">' + esc(shortPitcher(g.away_pitcher)) + ' vs ' + esc(shortPitcher(g.home_pitcher)) + '</span>';
}

function shortPitcher(n) {
  var p = String(n).trim().split(/\s+/);
  return p.length < 2 ? n : p[0].charAt(0) + '. ' + p.slice(1).join(' ');
}

/* THE UPCOMING CARD: date, start time and one sportsbook's current lines.
   Same functions as tmr-home-live.js, where the long note lives. */
function gameDate(g, opts) {
  var t = Date.parse(g.start_time_utc || '');
  if (!isFinite(t)) return '';
  opts.timeZone = 'America/Los_Angeles';
  return new Date(t).toLocaleDateString('en-US', opts);
}

function whenChip(g) {
  var time = g.start_time_tbd ? 'TBD'
    : (/\d{1,2}:\d{2}\s*[AP]M/i.exec(String(g.start_time_pt || '')) || [''])[0];
  var join = function (d) { return d && time ? d + ' \u00b7 ' + time : d || time; };
  var full = join(gameDate(g, { weekday: 'short', month: 'short', day: 'numeric' }));
  var brief = join(gameDate(g, { month: 'short', day: 'numeric' }));
  return '<span class="st">' + (brief === full ? esc(full)
    : '<span class="sf">' + esc(full) + '</span><span class="sa">' + esc(brief) + '</span>') + '</span>';
}

function dateLine(g) {
  if (String(g.status || 'scheduled') !== 'scheduled') return '';
  var d = gameDate(g, { weekday: 'long', month: 'long', day: 'numeric' });
  return d ? '<span class="gm-sp">' + esc(d) + '</span>' : '';
}

function signed(n) { return n > 0 ? '+' + n : String(n); }

function lineCells(o, side) {
  return (o.spread ? '<span class="gl-c">' + esc(o.spread[side] === 0 ? 'PK' : signed(o.spread[side])) + '</span>' : '') +
    (o.ml ? '<span class="gl-c gl-ml">' + esc(signed(o.ml[side])) + '</span>' : '') +
    (o.total ? '<span class="gl-c">' + (side ? 'U ' : 'O ') + esc(String(o.total)) + '</span>' : '');
}

/* The phone gives the name what three price columns leave, about 100px. A
   long ranked school does not fit that, so past 13 characters the phone reads
   its own abbreviation instead of an ellipsis; every wider screen keeps the
   full name. */
function lineRow(logo, rank, name, abbr, pitcher, o, side) {
  var full = rankedName(rank, name);
  var brief = abbr && full.length > 13 ? rankedName(rank, abbr) : full;
  return '<span class="gb-r">' + logoImg(logo) +
    (brief === full ? '<span class="gb-tn">' + esc(full)
      : '<span class="gb-tn gb-long"><span class="sf">' + esc(full) + '</span><span class="sa">' + esc(brief) + '</span>') + '</span>' +
    (pitcher ? '<span class="gl-p">' + esc(shortPitcher(pitcher)) + '</span>' : '') +
    '<span class="gl-x"></span>' + lineCells(o, side) + '</span>';
}

function hasLines(g) {
  var o = g.odds;
  return String(g.status || 'scheduled') === 'scheduled' && !!o && !!(o.ml || o.spread || o.total);
}

function linesCard(g, key) {
  var o = g.odds;
  var head = function (on, word) { return on ? '<span class="gl-c">' + word + '</span>' : ''; };
  return '<a class="gm gm--' + key + ' gm--bug gm--line" data-sport="' + key + '"' +
    (g.game_pk == null ? '' : ' data-game-pk="' + esc(String(g.game_pk)) + '"') +
    ' href="' + esc(g.href || '/sportsbook/') + '">' +
    '<span class="gb-hd"' + (o.book ? ' title="Odds: ' + esc(o.book) + '"' : '') + '>' +
      '<span class="gb-lbl">' + esc(SPORT_LABEL[key] || String(key).toUpperCase()) + '</span>' +
      whenChip(g) + (g.game_label ? '<em class="gm-dh">' + esc(g.game_label) + '</em>' : '') +
      '<span class="gl-x"></span>' +
      head(o.spread, 'Spread') + head(o.ml, 'ML') + head(o.total, 'Total') + '</span>' +
    lineRow(g.away_logo, g.away_rank, g.away, g.away_abbr, g.away_pitcher, o, 0) +
    lineRow(g.home_logo, g.home_rank, g.home, g.home_abbr, g.home_pitcher, o, 1) +
    insightStrip(g) +
    '</a>';
}

/* The rotating intel strip - the byte-for-byte port of insightStrip() in
   static/js/tmr-home-live.js. Keep the two in lockstep: the edge markup and the
   client markup must be identical or the first client render visibly reflows
   what the edge already painted.

   Every line ships in the HTML, so the edge response already carries all of the
   card's intel for a crawler even though only the first line is visible. */
/* Lockstep with postgameDwell() in tmr-home-live.js. A FINAL card rotates a
   denser postgame recap and holds each line 11 to 19 seconds, drawn off its own
   game_pk so two finals side by side never flip together. */
/* IN LOCKSTEP WITH static/js/tmr-home-live.js. The worker bakes the same
   data-dwell the client would compute, so a difference here is a visible jump
   the moment the client re-renders. Raised with it on 2026-09-08. */
/* 4 to 5s from 2026-09-14 (Nima: no highlight up more than 5 seconds). */
const POSTGAME_DWELL_MIN_MS = 4000;
const POSTGAME_DWELL_STEP_MS = 500;
const POSTGAME_DWELL_STEPS = 3;
const INSIGHT_ROTATE_MS = 5000;

function postgameDwell(g) {
  /* MLB cards are keyed by game_pk; ESPN cards carry espn_event_id instead.
     Lockstep with postgameDwell() in tmr-home-live.js. */
  const raw = (g && g.game_pk) != null ? g.game_pk : (g && g.espn_event_id);
  const pk = parseInt(raw, 10);
  const n = Number.isFinite(pk) ? Math.abs(pk) : 0;
  return POSTGAME_DWELL_MIN_MS + (n % POSTGAME_DWELL_STEPS) * POSTGAME_DWELL_STEP_MS;
}

function insightStrip(g) {
  const list = (g && g.insights) || [];
  if (!list.length) return '';
  let lines = '';
  for (let i = 0; i < list.length; i++) {
    const ins = list[i] || {};
    if (!ins.text) continue;
    const meta = ins.sample
      ? `Sample ${ins.sample}${ins.period ? ` · ${ins.period}` : ''}`
      : (ins.period || '');
    /* Breaking moment: lockstep with insightStrip() in tmr-home-live.js. */
    const brk = ins.breaking && ins.event_at ? String(ins.event_at) : '';
    lines += `<span class="gm-in-l${i === 0 ? ' is-on' : ''}"` +
      ` data-cat="${esc(ins.category || '')}"` +
      ` data-href="${esc(ins.href || '')}"` +
      `${brk ? ` data-brk="${esc(brk)}"` : ''}` +
      `${meta ? ` title="${esc(meta)}"` : ''}>` +
      '<i class="ts" aria-hidden="true"></i>' +
      `${brk ? '<em class="gm-ago"></em>' : ''}` +
      /* THE BOTTOM LINE FORMAT (Nima, 2026-08-24): full team name, colon,
         fact. Byte-for-byte the same join as tmr-home-live.js - the client
         ADOPTS this markup and returns early, so any difference here is a
         difference nobody would ever see reported. */
      `<b>${ins.team_label ? esc(ins.team_label) + ': ' : ''}${esc(ins.text)}</b>` +
      '</span>';
  }
  if (!lines) return '';
  /* Lockstep with insightStrip() in tmr-home-live.js: a LIVE card carries the
     same dense lines a final does, so it gets the same dwell. If these two
     disagree the card visibly re-times the moment the client script takes over,
     which is exactly what the edge/client parity test exists to catch. */
  const post = g.insight_mode === 'postgame';
  const live = g.insight_mode === 'live';
  const dense = post || live;
  return `<span class="gm-in${dense ? ' is-post' : ''}" data-i="0"` +
    ` data-mode="${post ? 'postgame' : live ? 'live' : 'pregame'}"` +
    ` data-dwell="${dense ? postgameDwell(g) : INSIGHT_ROTATE_MS}">${lines}</span>`;
}

function tickerHtml(games) {
  return games.map((g) => mlbCardHtml(g)).join('');
}

function mlbCardHtml(g) {
  if (hasLines(g)) return linesCard(g, 'mlb');
  {
    const dh = g.game_label ? `<em class="gm-dh">${esc(g.game_label)}</em>` : '';
    const off = g.status === 'postponed' || g.status === 'cancelled';
    let html = `<a class="gm${off ? ' is-off' : ''}"` +
      ` data-game-pk="${esc(String(g.game_pk == null ? '' : g.game_pk))}"` +
      ` href="${esc(g.href || '/handicapping/mlb/')}">` +
      '<span class="gm-top">' +
        `<span class="t">${logoImg(g.away_logo)}${esc(g.away)}</span>` +
        `<span class="t">${logoImg(g.home_logo)}${esc(g.home)}</span>` +
        statusChip(g) + dh +
      '</span>' +
      (pitcherLine(g) || dateLine(g)) +
      /* The form rows and the standalone trend row are gone from the card; the
         backend folds both into insights[] (Nima, 2026-08-21). */
      insightStrip(g);
    return html + '</a>';
  }
}

/* The ESPN rows (football, basketball, hockey) - a byte-for-byte port of the
   client's espnRows loop, same lockstep rule as tickerHtml above. No
   data-game-pk: the MLB preview treatment must never attach to one of these.

   The recap strip is rendered here too. It was missing from the football row,
   so a finished game arrived carrying insights and the card discarded them. */
function espnTickerHtml(games, key) {
  return (games || []).map((g) => espnCardHtml(g, key)).join('');
}

function espnCardHtml(g, key) {
  if (hasLines(g)) return linesCard(g, key);
  /* An upcoming game with no prices draws the one-line card on every row; the
     scorebug is for a game with a score to show. Same rule as the client's espnCardHtml. */
  return (SCOREBUG_SPORTS[key] && g.status !== 'scheduled' ? scorebugCard(g, key) : (
    `<a class="gm gm--${key}" data-sport="${key}"` +
    ` href="${esc(g.href || '/sportsbook/')}">` +
    '<span class="gm-top">' +
      nameSpan(g.away_logo, g.away_rank, g.away, g.away_abbr) +
      nameSpan(g.home_logo, g.home_rank, g.home, g.home_abbr) +
      statusChip(g) +
    '</span>' +
    dateLine(g) +
    insightStrip(g) +
    '</a>'
  ));
}

/* Season-aware order: a port of tickerTier()/tickerCmp()/tickerOrder() in
   tmr-home-live.js, lockstep rule as above. Each sport is one contiguous
   block; inside it live / delayed / scheduled (soonest first) / final
   (latest first) / lookahead. Blocks are ordered by their best game, then
   soonest start for upcoming blocks, then TICKER_SPORT_ORDER. */
const TICKER_SPORT_ORDER = ['nfl', 'mlb', 'nba', 'nhl', 'cfb'];

function tickerTier(g) {
  const s = String((g && g.status) || 'scheduled');
  if (g && (g.lookahead || g.carryover)) return 4;
  return s === 'live' ? 0
    : (s === 'delayed' || s === 'suspended') ? 1
    : s === 'scheduled' ? 2
    : s === 'final' ? 3
    : 4;
}

function tickerStartMs(g) {
  const t = Date.parse((g && g.start_time_utc) || '');
  return isFinite(t) ? t : Infinity;
}

function tickerCmp(a, b) {
  const ta = tickerTier(a.g); const tb = tickerTier(b.g);
  if (ta !== tb) return ta - tb;
  const sa = tickerStartMs(a.g); const sb = tickerStartMs(b.g);
  if (sa !== sb) {
    if (sa === Infinity) return 1;
    if (sb === Infinity) return -1;
    return ta === 3 ? sb - sa : sa - sb;
  }
  return a.i - b.i;
}

function tickerOrder(rows) {
  const bySport = {};
  const keys = [];
  (rows || []).forEach((row) => {
    (row.games || []).forEach((g) => {
      if (!bySport[row.key]) { bySport[row.key] = []; keys.push(row.key); }
      bySport[row.key].push({ g, i: bySport[row.key].length });
    });
  });
  const rank = (k) => {
    const i = TICKER_SPORT_ORDER.indexOf(k);
    return i < 0 ? TICKER_SPORT_ORDER.length + keys.indexOf(k) : i;
  };
  const blocks = keys.map((k) => {
    const list = bySport[k].slice().sort(tickerCmp);
    return { key: k, list, best: tickerTier(list[0].g), first: tickerStartMs(list[0].g) };
  });
  blocks.sort((a, b) => {
    if (a.best !== b.best) return a.best - b.best;
    if (a.best === 2 && a.first !== b.first) return a.first < b.first ? -1 : 1;
    return rank(a.key) - rank(b.key);
  });
  const out = [];
  blocks.forEach((b) => { b.list.forEach((e) => { out.push({ key: b.key, g: e.g }); }); });
  return out;
}

/* The whole lane, every sport, in the client's order. */
function slateTickerHtml(slate) {
  return tickerOrder([
    { key: 'mlb', games: slate.games || [] },
    { key: 'nfl', games: slate.nfl_games || [] },
    { key: 'nba', games: slate.nba_games || [] },
    { key: 'nhl', games: slate.nhl_games || [] },
    { key: 'cfb', games: slate.cfb_games || [] }
  ]).map((e) => (e.key === 'mlb' ? mlbCardHtml(e.g) : espnCardHtml(e.g, e.key))).join('');
}

/* Kept as a named wrapper so nothing that referenced it has to change. */
function nflTickerHtml(games) {
  return espnTickerHtml(games, 'nfl');
}

/* The slate is Pacific-dated. A payload that raced across the rollover — or one
   the edge cached just before it — must not be baked into the document. */
function slateIsToday(slate) {
  if (!slate || !slate.slate_date) return false;
  try {
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: SLATE_TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date());
    return slate.slate_date === today;
  } catch (e) { return false; }
}

/* The compact profile template, edge-cached. Fetched from the request's own
   origin so www. and apex both work. Returns null on anything unexpected. */
async function getUTemplate(url, ctx) {
  const cache = caches.default;
  const cacheKey = new Request(U_TEMPLATE_CACHE_KEY);
  const hit = await cache.match(cacheKey);
  if (hit) return hit.text();

  const resp = await uFetch(new URL(U_TEMPLATE_PATH, url).toString(), 'text/html');
  if (!resp.ok) return null;
  const body = await resp.text();
  /* A template that lost its placeholder would render a page named after the
     sentinel for every new member. Refuse it and let the 404 stand. */
  if (!body.includes(U_PLACEHOLDER)) return null;
  ctx.waitUntil(cache.put(cacheKey, new Response(body, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': `public, max-age=${U_TEMPLATE_TTL_SECONDS}`,
    },
  })));
  return body;
}

async function lookupMember(name) {
  const resp = await uFetch(API_USER + encodeURIComponent(name), 'application/json');
  if (!resp.ok) return null;
  const data = await resp.json();
  const user = data && data.user;
  return user && user.username ? user : null;
}

/* Public-directory usernames, edge-cached. Returns null (not an empty set) on
   any failure so the caller can tell "not a member" from "could not tell" and
   leave the origin's 404 alone rather than guess. */
/* `fresh` skips the 60s edge cache. A member who registered seconds ago cannot
   be in a list that was cached before they existed, so the caller re-asks once
   with fresh=true before concluding "not a member" — otherwise the guarantee
   would not hold for up to a minute at exactly the moment it is needed. */
async function getDirectoryNames(ctx, fresh) {
  const cache = caches.default;
  const cacheKey = new Request(DIRECTORY_CACHE_KEY);
  const hit = fresh ? null : await cache.match(cacheKey);
  const body = hit ? await hit.text() : await (async () => {
    /* PAGINATED: the endpoint caps a page at DIRECTORY_PAGE_SIZE and the bake
       script (scripts/build_profile_pages.py list_users) walks every page. A
       single unpaginated call silently stopped agreeing with the baker the
       moment the site passed one page of members — and it fails on the NEWEST
       members first, because the list is not ordered in their favour. Same loop
       here, so the two can never diverge. */
    const names = [];
    for (let offset = 0; ; offset += DIRECTORY_PAGE_SIZE) {
      const resp = await uFetch(
        `${API_DIRECTORY}?limit=${DIRECTORY_PAGE_SIZE}&offset=${offset}`,
        'application/json',
      );
      if (!resp.ok) return null;
      const page = await resp.json();
      if (!page || !Array.isArray(page.users)) return null;
      names.push(...page.users.map((u) => (typeof u === 'string' ? u : u && u.username)).filter(Boolean));
      if (page.users.length < DIRECTORY_PAGE_SIZE) break;
    }
    const text = JSON.stringify({ users: names.map((username) => ({ username })) });
    ctx.waitUntil(cache.put(cacheKey, new Response(text, {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': `public, max-age=${DIRECTORY_TTL_SECONDS}`,
      },
    })));
    return text;
  })();
  if (!body) return null;
  const data = JSON.parse(body);
  if (!data || !Array.isArray(data.users)) return null;
  return new Set(data.users.map((u) => (typeof u === 'string' ? u : u && u.username)).filter(Boolean));
}

async function handleUserProfile(req, ctx, rawName, trailingSlash) {
  const origin = await fetch(req);
  /* The page is baked: nothing to do. This is the steady state for all but the
     first few minutes of a member's life. */
  if (origin.status !== 404) return origin;

  let typed;
  try { typed = decodeURIComponent(rawName); } catch (e) { return origin; }

  const user = await lookupMember(typed).catch(() => null);
  if (!user) return origin;                       // no such member: honest 404

  if (!U_SAFE_NAME_RE.test(user.username)) return origin;

  /* Only members the baker itself would publish a page for. A private, retired
     or QA account answers /api/users/<name> but is deliberately absent from
     /u/, and must stay absent here too. Checked BEFORE the canonical-case
     redirect below, so a non-public member is never bounced to a URL that then
     404s — that would be a redirect whose destination does not exist, which is
     worse than the honest 404 we already have. */
  let directory = await getDirectoryNames(ctx).catch(() => null);
  if (directory && !directory.has(user.username)) {
    directory = await getDirectoryNames(ctx, true).catch(() => null);
  }
  if (!directory || !directory.has(user.username)) return origin;

  const url = new URL(req.url);

  /* The lookup is case-insensitive but GitHub Pages filenames are not, so a
     link in the wrong case lands here for a real member; so does a missing
     trailing slash on an unbaked page (Pages only adds it for directories that
     exist). Send both to the one canonical URL — this is the router 404.html
     already ran client-side, just as a real 301 — rather than serving the same
     member at two addresses. */
  if (user.username !== typed || !trailingSlash) {
    const canonical = `${url.origin}/u/${encodeURIComponent(user.username)}/${url.search}`;
    return Response.redirect(canonical, 301);
  }

  const template = await getUTemplate(url, ctx).catch(() => null);
  if (!template) return origin;

  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    /* Never cached: the moment CI publishes the real bake, that must be what
       the next request gets. This response is a stopgap for one member for a
       few minutes, not a cacheable document. */
    'Cache-Control': 'no-store, max-age=0, must-revalidate',
    'x-tmr-u': 'edge-rendered',
  });
  return new Response(template.split(U_PLACEHOLDER).join(user.username), {
    status: 200,
    headers,
  });
}

function buildRewriter(data, slate) {
  const rw = new HTMLRewriter();

  /* Today's games, rendered into the reserved lane. Only a same-day slate WITH
     cards is injected: an empty or stale one leaves the skeleton in place and
     lets the page JS report the honest state, which it already knows how to do.
     Cards from EITHER sport count - an MLB outage must not cost the NFL row its
     first paint (2026-08-15). */
  if (slate && slateIsToday(slate) &&
      (((slate.games && slate.games.length) || 0)
        || ((slate.nfl_games && slate.nfl_games.length) || 0)
        || ((slate.nba_games && slate.nba_games.length) || 0)
        || ((slate.nhl_games && slate.nhl_games.length) || 0)
        || ((slate.cfb_games && slate.cfb_games.length) || 0))) {
    rw.on('.ticker .ticker-games', new AttrCell(Object.assign({
      'data-slate-date': slate.slate_date,
      'aria-busy': 'false',
    }, slate.__lkg ? { 'data-slate-lkg': String(slate.__lkg) } : {})));
    rw.on('.ticker .ticker-games', new HtmlCell(
      `<div class="ticker-track"><div class="ticker-page">${slateTickerHtml(slate)}</div></div>`
    ));
  }

  const metrics = data.metrics || {};
  const eligible = data.total_eligible_handicappers != null ? String(num(data.total_eligible_handicappers)) : null;
  // "Picks tracked" = metrics.total_graded_picks, the single site-wide count
  // (backend services/siteStatsService.js) that /handicappers/ shows as "Total
  // Graded Picks". Must match tmr-home-live.js exactly: the edge paints this
  // number, the script repaints it, and a different source in either place is
  // a visible number-swap on load. Never the raw directory pick total —
  // that is the debug figure (pending + voids + banned/QA accounts) that made
  // this stripe read 3,022 against the Handicappers page's 2,738.
  const picksText = metrics.total_graded_picks != null
    ? num(metrics.total_graded_picks).toLocaleString('en-US')
    : null;
  const members = metrics.total_members != null ? String(num(metrics.total_members)) : null;
  // #tmrStatCappers is labelled "Pick Makers" and carries metrics.pick_makers —
  // the same field under the same label on /handicappers/. It previously showed
  // total_eligible_handicappers (members with a graded pick) under the label
  // "Verified Cappers", which named neither figure: "verified" on /handicappers/
  // means 25+ graded picks. `eligible` stays behind the "public records" badge,
  // which is what it actually counts. Must match tmr-home-live.js exactly.
  const pickMakers = metrics.pick_makers != null ? String(num(metrics.pick_makers)) : null;

  rw.on('#tmrEyebrowPicks', new TextCell(picksText));
  rw.on('#tmrStatPicks', new TextCell(picksText));
  rw.on('#tmrStatCappers', new TextCell(pickMakers));
  rw.on('#tmrStatMembers', new TextCell(members));
  if (eligible != null) {
    rw.on('.explore .ei .badge2', new NthHtmlCell(2, `<span class="bl"></span>${esc(eligible)} public records`));
  }

  /* ---- LIVE COMPETITION card (replaced Capper of the Week, 2026-08-16) -----
     The card rotates through several views in the browser. The edge paints the
     FIRST one — the server's own ordering, so it is the same view tmr-home-live
     .js starts on and there is no swap when the script takes over. Rows are
     built the same way compRowHtml() builds them; keep the two in lockstep.

     If the competition payload is missing or every view was dropped for lack of
     real data, nothing is injected and the card's skeleton stays for the page
     JS to settle honestly. The edge never invents a standing. */
  const competition = data.competition;
  const compViews = (competition && Array.isArray(competition.views))
    ? competition.views.filter((v) => v && Array.isArray(v.rows) && v.rows.length)
    : [];
  const compFooter = competition && competition.footer;

  if (compFooter && compFooter.competitors != null && compFooter.verified_picks != null) {
    rw.on('.spot .comp-foot', new TextCell(
      `${num(compFooter.competitors).toLocaleString('en-US')} competitors · ` +
      `${num(compFooter.verified_picks).toLocaleString('en-US')} verified picks · standings update live`
    ));
  }

  if (compViews.length) {
    const view = compViews[0];
    rw.on('.spot .bd', new SettleCell());
    rw.on('.spot .comp-cat', new TextCell(view.label || ''));
    rw.on('.spot .comp-note', new TextCell(view.note || ''));
    /* The section accent, painted at the edge for the same reason the rows are:
       the page script applies the identical class a moment later, and if the
       first paint carried the default accent the label would visibly change
       colour on load. */
    rw.on('aside.spot', new AccentCell(`comp-acc-${view.section || 'sportsbook'}`));
    /* The footer CTA belongs to the view being painted. The destination comes
       from the payload (services/homeCompetition's CTA map), never from a
       second table in here that could drift out of step with it. */
    if (view.cta && view.cta.href && view.cta.label) {
      rw.on('.spot .comp-cta', new CtaCell(view.cta.href, `${view.cta.label} →`));
    }
    rw.on('.spot .comp-stage', new HtmlCell(
      '<div class="comp-view is-on">' +
      view.rows.map((r, i) => compRowHtml(view, r, i)).join('') +
      '</div>'
    ));
  }

  return rw;
}

/* EDGE_SECURITY_HEADERS_20261213: GitHub Pages origin omits baseline browser
   security headers. Attach them at the edge across trustmyrecord.com/* without
   breaking iframe embeds on /embed/ or /profile-widget.html. */
const EMBED_PATH_RE = /^\/(?:embed(?:\/|$)|profile-widget\.html$)/i;

function withSecurityHeaders(response, pathname) {
  if (!response) return response;
  const headers = new Headers(response.headers);
  if (!headers.has('strict-transport-security')) {
    headers.set('strict-transport-security', 'max-age=15552000; includeSubDomains');
  }
  if (!headers.has('x-content-type-options')) {
    headers.set('x-content-type-options', 'nosniff');
  }
  if (!headers.has('referrer-policy')) {
    headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  }
  if (!headers.has('permissions-policy')) {
    headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
  }
  if (!EMBED_PATH_RE.test(pathname || '') && !headers.has('x-frame-options')) {
    headers.set('x-frame-options', 'SAMEORIGIN');
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(req, env, ctx) {
    let pathname = '/';
    try {
      pathname = new URL(req.url).pathname;

      /* EDGE_FALLBACK_20260810 — guarantee /u/<username>/ exists for a real
         member from the instant the account does. GET/HEAD only; everything
         else about this path is the origin's business. */
      const uMatch = U_PATH_RE.exec(pathname);
      if (uMatch && (req.method === 'GET' || req.method === 'HEAD')) {
        return withSecurityHeaders(await handleUserProfile(req, ctx, uMatch[1], uMatch[2] === '/'), pathname);
      }

      if (!HOME_PATHS.has(pathname)) return withSecurityHeaders(await fetch(req), pathname);

      /* Origin document and both data sources in parallel — the injection costs
         whichever of them is slowest, not the sum. */
      const [origin, data, slate] = await Promise.all([
        fetch(req),
        getBootstrap(ctx).catch((e) => { console.log('bootstrap fail:', e && e.message); return null; }),
        getSlate(ctx).catch((e) => { console.log('slate fail:', e && e.message); return null; }),
      ]);
      const contentType = origin.headers.get('content-type') || '';
      if ((!data && !slate) || !contentType.includes('text/html')) {
        console.log('passthrough: data=', !!data, 'slate=', !!slate, 'ct=', contentType.slice(0, 40));
        const passthrough = new Response(origin.body, origin);
        passthrough.headers.set('x-tmr-ssr', 'passthrough');
        return withSecurityHeaders(passthrough, pathname);
      }
      const out = buildRewriter(data || {}, slate).transform(origin);
      out.headers.set('x-tmr-ssr', 'injected');
      out.headers.set('x-tmr-ssr-parts', `${data ? 'stats' : '-'},${slate ? 'slate' : '-'}`);
      return withSecurityHeaders(out, pathname);
    } catch (e) {
      console.log('worker fail:', e && e.message);
      return withSecurityHeaders(await fetch(req), pathname);
    }
  },
};
