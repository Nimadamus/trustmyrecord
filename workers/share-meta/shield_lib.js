// Shared origin shield logic (2026-11-02). Used by tmr-origin-shield (site wide
// route) and wrapped into tmr-home-ssr, tmr-share-meta, tmr-sim-history and
// tmr-handicapping-redirects, whose more specific routes win over the shield.
// GitHub Pages intermittently answers 503 with its "Unicorn" page. For GET/HEAD
// requests to the site this:
//   1. passes every non 5xx response through untouched,
//   2. on a 5xx retries the origin twice (the 503s are transient),
//   3. then serves the last good copy kept in the edge cache,
//   4. then (HTML requests only) a branded page that retries itself, 503 +
//      Retry-After so search engines treat it as temporary. Assets and API
//      style requests get the real origin error.

export const RETRIES = 2;
export const RETRY_DELAY_MS = 350;
const SITE_HOSTS = new Set(['trustmyrecord.com', 'www.trustmyrecord.com']);

export function isSiteHost(hostname) {
  return SITE_HOSTS.has(String(hostname || '').toLowerCase());
}

// fetchImpl: the real fetch. waitUntil: keeps the cache write alive.
export async function shieldedFetch(fetchImpl, request, waitUntil) {
  let res = await fetchImpl(request);
  for (let i = 0; i < RETRIES && res.status >= 500; i++) {
    await new Promise((r) => setTimeout(r, RETRY_DELAY_MS * (i + 1)));
    res = await fetchImpl(request);
  }

  const url = new URL(request.url);
  url.search = '';
  // Private key space so the fallback copy can never be served by normal requests.
  url.pathname = '/__tmr_shield__' + url.pathname;
  const cacheKey = new Request(url.toString(), { method: 'GET' });
  const isHtml = (res.headers.get('content-type') || '').includes('text/html');

  if (res.status === 200 && isHtml && request.method === 'GET') {
    const copy = new Response(res.clone().body, res);
    copy.headers.set('Cache-Control', 'public, max-age=604800');
    waitUntil(caches.default.put(cacheKey, copy).catch(() => {}));
    return res;
  }
  if (res.status < 500) return res;

  const wantsHtml = (request.headers.get('accept') || '').includes('text/html');
  let lastGood = null;
  try { lastGood = await caches.default.match(cacheKey); } catch (e) { lastGood = null; }
  if (!lastGood && !wantsHtml) return res;
  if (lastGood) {
    const out = new Response(request.method === 'HEAD' ? null : lastGood.body, lastGood);
    out.headers.set('Cache-Control', 'no-store');
    out.headers.set('X-TMR-Shield', 'stale-origin-' + res.status);
    return out;
  }

  return new Response(request.method === 'HEAD' ? null : BRANDED, {
    status: 503,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Retry-After': '10',
      'X-TMR-Shield': 'branded-origin-' + res.status,
    },
  });
}

// Wraps a deployed Worker: every fetch() it makes to the site itself goes
// through shieldedFetch. API calls and other hosts are untouched.
export function wrapWorker(inner) {
  // Idempotent: wrapping twice in one isolate must never stack retries.
  const realFetch = globalThis.__tmrShieldRealFetch || globalThis.fetch.bind(globalThis);
  globalThis.__tmrShieldRealFetch = realFetch;
  const pending = new Set();
  const track = (p) => { pending.add(p); p.finally(() => pending.delete(p)); };
  globalThis.fetch = function shieldFetch(input, init) {
    // Decide without constructing a Request first: that would consume a POST body.
    const isReq = typeof Request !== 'undefined' && input instanceof Request;
    const method = String((init && init.method) || (isReq ? input.method : 'GET')).toUpperCase();
    let host = '';
    try { host = new URL(isReq ? input.url : String(input)).hostname; } catch (e) { return realFetch(input, init); }
    if ((method !== 'GET' && method !== 'HEAD') || !isSiteHost(host)) return realFetch(input, init);
    let req;
    try { req = init ? new Request(input, init) : (isReq ? input : new Request(input)); } catch (e) { return realFetch(input, init); }
    return shieldedFetch(realFetch, req, track);
  };
  return {
    async fetch(req, env, ctx) {
      try {
        return await inner.fetch(req, env, ctx);
      } finally {
        if (pending.size) ctx.waitUntil(Promise.allSettled([...pending]));
      }
    },
  };
}

export const BRANDED = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>One moment | TrustMyRecord</title>
<style>
:root{--bg:#0b1220;--card:#111a2e;--ink:#e8eefc;--mut:#9fb0d0;--acc:#2f7cf6}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:16px}
.c{max-width:520px;width:100%;background:var(--card);border:1px solid #1e2a44;border-radius:14px;padding:28px}
.b{font-weight:800;letter-spacing:.04em}.b span{color:var(--acc)}
h1{font-size:22px;margin:18px 0 8px}p{color:var(--mut);margin:0 0 18px}
a.btn{display:inline-block;background:var(--acc);color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:600;margin-right:8px}
a.l{color:var(--mut)}
</style></head><body><div class="c">
<div class="b">TRUST<span>MY</span>RECORD</div>
<h1>This page is reloading</h1>
<p>Our page host had a brief hiccup. This page will try again automatically in a few seconds.</p>
<a class="btn" href="" onclick="location.reload();return false">Try again now</a>
<a class="l" href="/">Home</a>
</div>
<script>setTimeout(function(){location.reload()},8000)</script>
</body></html>`;
