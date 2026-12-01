/**
 * CONSENSUS_LEDGER_20261130 (W-09/W-22) -- headless Chromium render check of /consensus/ at
 * desktop (1280x900) and phone (390x844) widths against a LOCAL ledger API.
 *
 *   node tests/consensus-ledger-headless.cjs http://127.0.0.1:<port>/api [outDir]
 * PW_MODULE=<path to playwright> if playwright is not resolvable from this repo.
 * Serves this repo statically on 127.0.0.1, aborts every non-local request (no egress), and
 * points the page at the local API through window.CONFIG.api.baseUrl.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PW_MODULE || 'playwright');

const API = process.argv[2];
const OUT = process.argv[3] || path.join(__dirname, '..', 'test-results', 'consensus-ledger');
if (!API) { console.error('usage: consensus-ledger-headless.cjs <apiBase> [outDir]'); process.exit(2); }
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };

const site = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  await new Promise((r) => site.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + site.address().port;
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  let failed = 0; const results = [];
  try {
    for (const vp of [{ name: 'desktop', width: 1280, height: 900 }, { name: 'mobile', width: 390, height: 844, mobile: true }]) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.mobile, hasTouch: !!vp.mobile, deviceScaleFactor: 1 });
      await ctx.addInitScript((api) => { window.CONFIG = Object.assign({}, window.CONFIG, { api: { baseUrl: api } }); }, API);
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e.message)));
      await page.route('**/*', (route) => {
        const u = route.request().url();
        return /^http:\/\/127\.0\.0\.1[:/]/.test(u) ? route.continue() : route.abort();
      });
      await page.goto(base + '/consensus/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#consensus-ledger[data-state]', { timeout: 15000 });
      const r = await page.evaluate(() => {
        const root = document.getElementById('consensus-ledger');
        const q = (s) => root.querySelector(s);
        return {
          state: root.getAttribute('data-state'),
          title: document.title,
          badge: q('[data-label]') && q('[data-label]').textContent,
          beforeStart: !!q('[data-before-start]'),
          lateNote: /1 majority and 2 minority snapshots were frozen after/.test(root.textContent),
          stats: [...root.querySelectorAll('.cl-stat')].map((x) => x.innerText.replace(/\s+/g, ' ')),
          ledgerRows: root.querySelectorAll('[data-ledger-rows] tr').length,
          leagueRows: root.querySelectorAll('table[data-breakdown="League"] tbody tr').length,
          marketRows: root.querySelectorAll('table[data-breakdown="Market"] tbody tr').length,
          digest: q('[data-digest]') && q('[data-digest]').textContent,
          exportHref: q('[data-export]') && q('[data-export]').getAttribute('href'),
          method: !!document.getElementById('consensus-methodology'),
          overflowX: document.documentElement.scrollWidth - window.innerWidth,
        };
      });
      if (await page.$('#consensus-ledger [data-more]')) {
        await page.click('#consensus-ledger [data-more]');
        await page.waitForFunction((n) => document.querySelectorAll('#consensus-ledger [data-ledger-rows] tr').length > n, r.ledgerRows, { timeout: 10000 }).catch(() => {});
        r.afterLoadMore = await page.evaluate(() => document.querySelectorAll('#consensus-ledger [data-ledger-rows] tr').length);
        r.overflowX = Math.max(r.overflowX, await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth));
      }
      await page.screenshot({ path: path.join(OUT, vp.name + '.png'), fullPage: true });
      const statEl = await page.$('#consensus-ledger');
      await statEl.screenshot({ path: path.join(OUT, vp.name + '-ledger.png') });
      const problems = [];
      if (r.state !== 'ready') problems.push('state ' + r.state);
      if (r.badge !== 'Not proven') problems.push('badge ' + r.badge);
      // Round 4 (D7/D10): the fixture has late rows on both sides (game 3) and on the minority side only (game 6),
      // so the note and the second, frozen before start card row must show.
      if (!r.beforeStart || !r.lateNote) problems.push('late rows not labelled: beforeStart=' + r.beforeStart + ' note=' + r.lateNote);
      if (r.stats.length !== 6 || !r.stats.every((s) => /n = \d+ graded/.test(s) && /95% CI/.test(s))) problems.push('stats ' + JSON.stringify(r.stats));
      if (!r.ledgerRows || !r.leagueRows || !r.marketRows) problems.push('tables empty');
      if (r.afterLoadMore != null && !(r.afterLoadMore > r.ledgerRows)) problems.push('load more added nothing');
      if (!/^[0-9a-f]{64}$/.test(r.digest || '')) problems.push('digest');
      if (!/\/consensus\/ledger\/export\?as_of=/.test(r.exportHref || '')) problems.push('export link');
      if (!r.method) problems.push('methodology');
      if (r.overflowX > 0) problems.push('horizontal page scroll ' + r.overflowX + 'px');
      if (errors.length) problems.push('page errors ' + errors.join(' | '));
      if (problems.length) failed++;
      results.push(Object.assign({ viewport: vp.name, ok: !problems.length, problems }, r));
      await ctx.close();
    }
  } finally {
    await browser.close();
    site.close();
  }
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify(results, null, 1));
  for (const r of results) console.log((r.ok ? '  PASS  ' : '  FAIL  ') + r.viewport + ' rows=' + r.ledgerRows + ' leagues=' + r.leagueRows + ' markets=' + r.marketRows + ' afterLoadMore=' + r.afterLoadMore + ' overflowX=' + r.overflowX + (r.problems.length ? ' :: ' + r.problems.join('; ') : '') + '\n        ' + r.stats.join('\n        '));
  console.log('consensus-ledger-headless: ' + (failed ? failed + ' failed' : 'all passed') + ' (screenshots in ' + OUT + ')');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
