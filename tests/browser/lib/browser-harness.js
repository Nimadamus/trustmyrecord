/**
 * Real-browser harness for the member pages and the E-02 polling fix.
 *
 *  - Serves the worktree on 127.0.0.1 with a fresh OS-assigned port (never a
 *    fixed one), mapping /dir/ to dir/index.html like the production host.
 *  - Launches Playwright's installed headless Chromium only. No headed mode,
 *    no Edge, no system Chrome, nothing downloaded.
 *  - Mocks api.trustmyrecord.com. Public replies come from fixtures captured
 *    from the live API (tests/browser/fixtures, anonymous GETs). Member-only
 *    replies are built per test from the backend route code. Every unmocked API
 *    call is recorded so a test can fail on it. Third-party hosts (fonts, CDNs,
 *    analytics) get an empty 200 so nothing leaves the machine.
 *  - Records console errors, page errors and long tasks over a threshold.
 *
 *   NODE_PATH=<dir with playwright> node tests/browser/<test>.js
 *   TMR_BROWSER_OUT=<dir> sets where screenshots go (default: OS temp dir).
 *   TMR_REAL_FONTS=1 fetches the real Google fonts instead of stubbing them.
 *   TMR_HASHED_AS_BUILT=1 serves committed hashed ds assets instead of their source.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');

// TMR_SERVE_DIR serves another checkout (e.g. a copy with a fix reverted).
const ROOT = process.env.TMR_SERVE_DIR ? path.resolve(process.env.TMR_SERVE_DIR) : path.join(__dirname, '..', '..', '..');
const FIX = path.join(__dirname, '..', 'fixtures');
const OUT = process.env.TMR_BROWSER_OUT || path.join(os.tmpdir(), 'tmr-browser-tests');
fs.mkdirSync(OUT, { recursive: true });

const VIEWPORTS = {
  desktop: { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
  laptop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' },
};

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain', '.xml': 'application/xml' };

function startServer(extra) {
  const routes = extra || {};
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (routes[p]) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(routes[p]); return; }
    let f = path.join(ROOT, p);
    if (!f.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    /* Hashed design system assets (<name>.<sha12>.<ext>) are built from their source by
       scripts/build_ds_assets.py in CI on push. Serve the source so a test sees the edit it
       is checking. TMR_HASHED_AS_BUILT=1 serves the committed hashed bytes instead. */
    const hm = !process.env.TMR_HASHED_AS_BUILT && /^(.*)\.[0-9a-f]{12}\.(css|js)$/.exec(f);
    if (hm && fs.existsSync(hm[1] + '.' + hm[2])) f = hm[1] + '.' + hm[2];
    try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); } catch (e) { /* 404 below */ }
    fs.readFile(f, (err, buf) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found'); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(buf);
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, origin: 'http://127.0.0.1:' + server.address().port })));
}

async function launch() {
  // headless: true uses the installed chromium-headless-shell: no window at all.
  return chromium.launch({ headless: true });
}

const fixture = (name) => JSON.parse(fs.readFileSync(path.join(FIX, name), 'utf8'));

/* The fixtures were captured at health.timestamp. Shift every game time by the
   same amount so a board captured today still reads as "upcoming" when the test
   runs later. */
function capturedAt() { return Date.parse(fixture('health.json').timestamp); }
function shiftBoard(board) {
  const delta = Date.now() - capturedAt();
  const s = JSON.stringify(board).replace(/"(commence_time|updated_at|last_update)":"([^"]+)"/g, (m, k, v) => {
    const t = Date.parse(v); return isNaN(t) ? m : '"' + k + '":"' + new Date(t + delta).toISOString() + '"';
  });
  return JSON.parse(s);
}
function board(sportKey) {
  const f = path.join(FIX, 'board-' + sportKey + '.json');
  if (fs.existsSync(f)) return shiftBoard(JSON.parse(fs.readFileSync(f, 'utf8')));
  // Real empty-board shape from /api/games/board/:sport (routes/games.js).
  return { sport_key: sportKey, summary: { total_games: 0 }, games: [], diagnostics: {}, stale: false };
}
function health() { const h = fixture('health.json'); h.timestamp = new Date().toISOString(); return h; }

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const jwt = (expSec, id) => b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ id: id || 7, username: 'member1', exp: expSec }) + '.sig';

const LONGTASK_INIT = `
  window.__longTasks = [];
  try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { window.__longTasks.push({ start: Math.round(e.startTime), ms: Math.round(e.duration) }); }); })
    .observe({ type: 'longtask', buffered: true }); } catch (e) {}
`;

/**
 * Open a page. opts:
 *   view: 'desktop' | 'mobile'
 *   storage: { key: value } written to localStorage before any page script
 *   api(method, pathname, search, headers, body) -> { status, body } | null (null = unmocked 404)
 *   init: extra init script source
 */
async function openPage(browser, origin, url, opts) {
  const o = opts || {};
  const ctx = await browser.newContext(Object.assign({}, VIEWPORTS[o.view || 'desktop'], { serviceWorkers: 'block', colorScheme: o.colorScheme || 'dark' }));
  const log = { consoleErrors: [], pageErrors: [], api: [], unmocked: [], stubbedThirdParty: 0 };
  const storage = o.storage || {};
  await ctx.addInitScript(({ storage, longtask, extra }) => {
    try { if (location.hostname === '127.0.0.1' && !sessionStorage.getItem('__seeded')) {
      Object.keys(storage).forEach((k) => localStorage.setItem(k, storage[k])); sessionStorage.setItem('__seeded', '1'); } } catch (e) {}
    (0, eval)(longtask); if (extra) (0, eval)(extra);
  }, { storage, longtask: LONGTASK_INIT, extra: o.init || '' });
  await ctx.route('**/*', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.hostname === '127.0.0.1' && u.port === new URL(origin).port) return route.continue();
    // config.js adds http://localhost:3000/api as a fallback on local hosts; no backend runs there.
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') { log.unmocked.push('LOCAL ' + u.href); return route.abort('connectionrefused'); }
    if (u.hostname === 'api.trustmyrecord.com') {
      const headers = req.headers();
      let body = null; try { body = req.postData() ? JSON.parse(req.postData()) : null; } catch (e) { body = req.postData(); }
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors() });
      let r = o.api ? await o.api(req.method(), u.pathname, u.search, headers, body) : null;
      // Site chrome (live chat) on every page: routes/communityBots.js GET /public -> { bots: [...] }.
      if (!r && u.pathname === '/api/community-bots/public') r = { status: 200, body: { bots: [] } };
      // Site chrome (nav badges, theme sync, wallet) on member pages, shapes from the backend routes:
      // messages.js unread-count { count }, notifications.js { unreadCount }, account.js { theme }, coins.js { balance, is_frozen }.
      const CHROME = { '/api/messages/unread-count': { count: 0 }, '/api/notifications/unread-count': { unreadCount: 0 },
        '/api/account/appearance': { theme: 'dark' }, '/api/coins/balance': { balance: 40, is_frozen: false } };
      if (!r && u.pathname === '/api/health') r = { status: 200, body: health() };
      if (!r && CHROME[u.pathname]) r = headers.authorization ? { status: 200, body: CHROME[u.pathname] } : { status: 401, body: { error: 'Access token required' } };
      log.api.push({ method: req.method(), path: u.pathname, search: u.search, authed: !!headers.authorization, status: r ? r.status : 404 });
      if (!r) { log.unmocked.push(req.method() + ' ' + u.pathname + u.search); return route.fulfill({ status: 404, headers: cors(), contentType: 'application/json', body: '{"error":"Not found"}' }); }
      return route.fulfill({ status: r.status, headers: cors(), contentType: 'application/json', body: JSON.stringify(r.body) });
    }
    /* TMR_REAL_FONTS=1 loads the real Google web fonts, so header widths match production. */
    if (process.env.TMR_REAL_FONTS && /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return route.continue();
    log.stubbedThirdParty++;
    const ext = path.extname(u.pathname).toLowerCase();
    const ct = req.resourceType() === 'stylesheet' || ext === '.css' ? 'text/css' : req.resourceType() === 'script' || ext === '.js' ? 'application/javascript'
      : req.resourceType() === 'image' ? 'image/gif' : 'text/plain';
    const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
    return route.fulfill({ status: 200, contentType: ct, body: ct === 'image/gif' ? gif : '' });
  });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') log.consoleErrors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => log.pageErrors.push(String(e && e.message || e).slice(0, 300)));
  await page.goto(origin + url, { waitUntil: 'load' });
  return { ctx, page, log };
}
function cors() { return { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS' }; }

async function longTasks(page, overMs) { return (await page.evaluate(() => window.__longTasks || [])).filter((t) => t.ms > (overMs || 200)); }
async function overflowX(page) { return page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth)); }
async function shot(page, name) {
  const f = path.join(OUT, name.replace(/[^a-z0-9_.-]+/gi, '_') + '.png');
  await page.screenshot({ path: f, fullPage: false });
  return f;
}

function checker() {
  let failures = 0;
  const results = [];
  return {
    check(name, ok, detail) {
      results.push({ name, ok: !!ok, detail });
      console.log((ok ? '  ok   ' : '  FAIL ') + name + (detail ? '  (' + detail + ')' : ''));
      if (!ok) failures++;
    },
    get failures() { return failures; },
    results,
  };
}

module.exports = { ROOT, OUT, VIEWPORTS, startServer, launch, openPage, fixture, board, health, jwt, longTasks, overflowX, shot, checker };
