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
    // r6 (review r5 D-T2): every viewport is rendered in BOTH site themes. The light theme is chosen the
    // way the site does it (localStorage tmr_theme, read by the TMR_THEME_BOOT script), and the ledger's
    // text is checked for WCAG contrast against the colour actually painted behind it.
    const runs = [];
    for (const theme of ['dark', 'light']) for (const v of [{ name: 'desktop', width: 1280, height: 900 }, { name: 'mobile', width: 390, height: 844, mobile: true }]) runs.push(Object.assign({}, v, { theme, name: v.name + '-' + theme }));
    for (const vp of runs) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.mobile, hasTouch: !!vp.mobile, deviceScaleFactor: 1, colorScheme: 'dark' });
      await ctx.addInitScript((api) => { window.CONFIG = Object.assign({}, window.CONFIG, { api: { baseUrl: api } }); }, API);
      await ctx.addInitScript((t) => { try { localStorage.setItem('tmr_theme', t); } catch (_) {} }, vp.theme);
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
          themeAttr: document.documentElement.getAttribute('data-tmr-theme'),
          lightCss: [...document.styleSheets].some((x) => { try { return /tmr-theme-light/.test(x.href || '') && !x.disabled && x.cssRules.length > 0; } catch (_) { return false; } }),
          // Luminance of what is painted behind the page and behind the first ledger stat (a light theme
          // that fails to load leaves both dark, which a check of the attribute alone does not see).
          paint: (() => {
            const lum = (c) => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); if (p.length > 3 && p[3] === 0) return null; const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(p[0]) + 0.7152 * f(p[1]) + 0.0722 * f(p[2]); };
            const under = (el) => { for (let e = el; e; e = e.parentElement) { const l = lum(getComputedStyle(e).backgroundColor); if (l != null) return Math.round(l * 1000) / 1000; } return null; };
            return { body: under(document.body), stat: under(root.querySelector('.cl-stat')) };
          })(),
          bodyBg: getComputedStyle(document.body).backgroundColor,
          contrast: (() => {
            const rgb = (c) => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
            const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
            const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
            const bgOf = (el) => { const layers = []; for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; } } let base = { r: 255, g: 255, b: 255, a: 1 }; for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i], base); return base; };
            const sel = ['.cl-stat-v', '.cl-stat', '.cl-note', '[data-label]', '[data-ledger-rows] td', 'table[data-breakdown] td', 'table[data-breakdown] th', '[data-digest]'];
            let worst = null;
            for (const s of sel) for (const el of [...root.querySelectorAll(s)].slice(0, 12)) {
              if (!el.textContent.trim() || !el.getClientRects().length) continue;
              const cs = getComputedStyle(el); const fg0 = rgb(cs.color); if (!fg0) continue;
              const bg = bgOf(el); const fg = over(fg0, bg);
              const L1 = lum(fg), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
              const size = parseFloat(cs.fontSize), bold = Number(cs.fontWeight) >= 700;
              const need = (size >= 24 || (bold && size >= 18.66)) ? 3 : 4.5;
              if (!worst || ratio / need < worst.ratio / worst.need) worst = { sel: s, text: el.textContent.trim().slice(0, 30), ratio: Math.round(ratio * 100) / 100, need, color: cs.color, bg: 'rgb(' + [bg.r, bg.g, bg.b].map(Math.round).join(',') + ')' };
            }
            return worst;
          })(),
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
      if (vp.theme === 'light' && (r.themeAttr !== 'light' || !r.lightCss)) problems.push('light theme not applied: attr=' + r.themeAttr + ' css=' + r.lightCss);
      if (vp.theme === 'dark' && r.themeAttr) problems.push('dark run has data-tmr-theme=' + r.themeAttr);
      if (vp.theme === 'light' && !(r.paint.body > 0.6 && r.paint.stat > 0.6)) problems.push('light theme not painted: luminance ' + JSON.stringify(r.paint));
      if (vp.theme === 'dark' && !(r.paint.body < 0.2 && r.paint.stat < 0.2)) problems.push('dark theme not painted: luminance ' + JSON.stringify(r.paint));
      if (!r.contrast) problems.push('no ledger text measured for contrast');
      else if (r.contrast.ratio < r.contrast.need) problems.push('low contrast ' + JSON.stringify(r.contrast));
      if (problems.length) failed++;
      results.push(Object.assign({ viewport: vp.name, ok: !problems.length, problems }, r));
      await ctx.close();
    }
  } finally {
    await browser.close();
    site.close();
  }
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify(results, null, 1));
  for (const r of results) console.log((r.ok ? '  PASS  ' : '  FAIL  ') + r.viewport + ' rows=' + r.ledgerRows + ' leagues=' + r.leagueRows + ' markets=' + r.marketRows + ' afterLoadMore=' + r.afterLoadMore + ' overflowX=' + r.overflowX + ' theme=' + (r.themeAttr || 'dark') + ' bodyBg=' + r.bodyBg + ' paint=' + JSON.stringify(r.paint) + ' minContrast=' + (r.contrast && r.contrast.ratio + '/' + r.contrast.need + ' ' + r.contrast.sel) + (r.problems.length ? ' :: ' + r.problems.join('; ') : '') + '\n        ' + r.stats.join('\n        '));
  console.log('consensus-ledger-headless: ' + (failed ? failed + ' failed' : 'all passed') + ' (screenshots in ' + OUT + ')');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
