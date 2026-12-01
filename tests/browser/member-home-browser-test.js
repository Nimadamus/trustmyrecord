/**
 * Real-browser test for /home/ (MEMBER_HOME_ERROR_STATE / OUTAGE / dead-session gate)
 * at desktop 1366x768 and mobile 390x844 (touch). Headless Chromium only.
 *
 *   NODE_PATH=<dir with playwright> node tests/browser/member-home-browser-test.js
 */
'use strict';
const H = require('./lib/browser-harness');
const M = require('./lib/member-api');
const V = require('./lib/visual-checks');

const settle = (page) => page.waitForFunction(() => {
  const r = document.getElementById('mhRoot'), t = document.getElementById('mhTitle');
  return r && (r.querySelector('.mh2-gate') || (t && /Member One/.test(t.textContent)));
}, null, { timeout: 15000 }).catch(() => {}).then(() => page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {}));

(async () => {
  const C = H.checker();
  const { server, origin } = await H.startServer();
  const browser = await H.launch();
  try {
    for (const view of ['desktop', 'mobile']) {
      const press = (loc) => (view === 'mobile' ? loc.tap() : loc.click());

      // 1. Normal member dashboard.
      let tag = 'home ' + view + ' member';
      console.log('\n' + tag);
      let { ctx, page, log } = await H.openPage(browser, origin, '/home/', { view, storage: { trustmyrecord_token: M.FRESH }, api: M.memberApi() });
      await settle(page);
      C.check(tag + ': greeting names the member', /Member One/.test(await page.textContent('#mhTitle')), (await page.textContent('#mhTitle')).trim());
      C.check(tag + ': no gate or error card', await page.locator('#mhRoot .mh2-gate').count() === 0);
      C.check(tag + ': no page errors', log.pageErrors.length === 0, log.pageErrors.join(' | '));
      C.check(tag + ': no horizontal overflow', (await H.overflowX(page)) === 0, (await H.overflowX(page)) + 'px');
      // A real link a member taps: "Simulate" on a game opens the simulator with the matchup preselected.
      const sim = page.locator('#mhRoot a[href*="-simulator/"]').first();
      C.check(tag + ': a simulator link is rendered', await sim.count() > 0);
      if (await sim.count()) {
        const box = await sim.boundingBox();
        C.check(tag + ': simulator link tap target >= 32px tall', box && box.height >= 32, box ? Math.round(box.height) + 'px' : 'hidden');
      }
      let lt = await H.longTasks(page, 200);
      await H.shot(page, tag);
      console.log('  long tasks >200ms: ' + JSON.stringify(lt) + '; console errors: ' + log.consoleErrors.length + '; unmocked: ' + log.unmocked.join(', '));
      await ctx.close();

      // 2. Outage: every member call 503. Retry card, then Retry after recovery builds the dashboard.
      tag = 'home ' + view + ' outage-503';
      console.log('\n' + tag);
      const api = M.memberApi({ allStatus: 503 });
      ({ ctx, page, log } = await H.openPage(browser, origin, '/home/', { view, storage: { trustmyrecord_token: M.FRESH }, api }));
      await page.waitForSelector('#mhRoot .mh2-err', { timeout: 15000 }).catch(() => {});
      C.check(tag + ': Retry card shown (role=alert), not "Log in"', await page.locator('#mhRoot .mh2-err[role="alert"]').count() === 1 && !/Log in to see/.test(await page.textContent('#mhRoot')));
      await H.shot(page, tag);
      api.state.allStatus = 0;
      const btn = page.locator('#mhRoot .mh2-err button');
      if (await btn.count()) await press(btn);
      await page.waitForFunction(() => /Member One/.test(document.getElementById('mhTitle').textContent), null, { timeout: 15000 }).catch(() => {});
      await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
      C.check(tag + ': ' + (view === 'mobile' ? 'tap' : 'click') + ' Try again rebuilds the dashboard', await page.locator('#mhRoot .mh2-err').count() === 0 && /Member One/.test(await page.textContent('#mhTitle')));
      C.check(tag + ': no page errors', log.pageErrors.length === 0, log.pageErrors.join(' | '));
      await H.shot(page, tag + '-after-retry');
      lt = await H.longTasks(page, 200);
      console.log('  long tasks >200ms: ' + JSON.stringify(lt) + '; console errors: ' + log.consoleErrors.length + '; unmocked: ' + log.unmocked.join(', '));
      await ctx.close();

      // 3. Dead session: expired access token, refresh rejected (401). Login gate.
      for (const archive of [0, 503]) {
        tag = 'home ' + view + ' dead-session' + (archive ? '-archive' + archive : '');
        console.log('\n' + tag);
        const dead = M.memberApi({ refreshStatus: 401 });
        const wrapped = archive ? async (m, p, s, h, b) => (p === '/api/sim-archive/mine' ? { status: archive, body: { error: 'Sim archive unavailable' } } : dead(m, p, s, h, b)) : dead;
        ({ ctx, page, log } = await H.openPage(browser, origin, '/home/', { view, storage: { trustmyrecord_token: M.EXPIRED, trustmyrecord_refresh_token: 'stale' }, api: wrapped }));
        await page.waitForSelector('#mhRoot .mh2-gate', { timeout: 15000 }).catch(() => {});
        const login = page.locator('#mhRoot .mh2-gate a[href^="/login/"]');
        C.check(tag + ': login gate, not the Retry card', await login.count() === 1 && await page.locator('#mhRoot .mh2-err').count() === 0);
        await H.shot(page, tag);
        if (await login.count()) {
          await Promise.all([page.waitForURL(/\/login\//, { timeout: 8000 }).catch(() => {}), press(login)]);
          C.check(tag + ': Log in ' + (view === 'mobile' ? 'tap' : 'click') + ' opens /login/?next=/home/', /\/login\/\?next=%2Fhome%2F/.test(page.url()), page.url());
        }
        C.check(tag + ': no page errors', log.pageErrors.length === 0, log.pageErrors.join(' | '));
        await ctx.close();
      }
    }

    // MEMBER_UI_ROUND2_20261130: eyebrow on the hero photo, result pills, and the
    // "What these numbers mean" button, at 1280 and 390, dark and light.
    for (const view of ['laptop', 'mobile']) {
      for (const theme of ['dark', 'light']) {
        const tag = 'home ' + view + ' ' + theme + ' visual';
        console.log('\n' + tag);
        const base = M.memberApi();
        const api = theme === 'light' ? async (m, p, q, h, b) => (p === '/api/account/appearance' ? { status: 200, body: { theme: 'light' } } : base(m, p, q, h, b)) : base;
        const storage = Object.assign({ trustmyrecord_token: M.FRESH, tmr_home_means: '0' }, theme === 'light' ? { tmr_theme: 'light' } : {});
        const { ctx, page } = await H.openPage(browser, origin, '/home/', { view, colorScheme: theme, storage, api });
        await settle(page);
        await page.evaluate(() => document.fonts && document.fonts.ready);
        C.check(tag + ': theme applied', ((await page.getAttribute('html', 'data-tmr-theme')) === 'light') === (theme === 'light'));
        // (b) "Your dashboard" eyebrow over the stadium photo.
        let r = await V.pixelContrast(page, '.mh2 .mh2-eb');
        C.check(tag + ': eyebrow contrast >= 4.5', r.ratio >= 4.5, r.ratio + ' ' + r.where);
        // The hero title and lede sit on the same stadium photo (navy ink on the dark photo in light at 1280).
        for (const [sel, min] of [['.mh2 .mh2-hero h1', 3], ['.mh2 .mh2-hero h1 em', 3], ['.mh2 .mh2-hero p', 4.5]]) {
          const q = await V.pixelContrast(page, sel);
          C.check(tag + ': ' + sel + ' contrast >= ' + min, q.ratio >= min, q.ratio + ' ' + q.where);
        }
        // (c) every result pill kind that renders.
        for (const k of ['hit', 'miss', 'push', 'pending', 'none']) {
          if (!(await page.locator('.mh2 .mh2-pill.' + k).count())) continue;
          r = await V.pixelContrast(page, '.mh2 .mh2-pill.' + k);
          C.check(tag + ': ' + k + ' pill contrast >= 4.5', r.ratio >= 4.5, r.ratio + ' ' + r.where);
        }
        // MEMBER_UI_ROUND3_20261130: every stat tile shows its icon (the white Pending clock vanished on the white Light tile).
        r = await V.iconContrast(page, '.mh2 .mh2-stat > svg');
        C.check(tag + ': every stat tile icon visible (>= 3:1)', r.ratio >= 3, r.ratio + ' ' + r.where);
        await page.evaluate(() => window.scrollTo(0, 0));
        await H.shot(page, 'r2 ' + tag);
        // (g) the info button opens the collapsed "What It All Means" card and says which element it controls.
        const ib = page.locator('.mh2 button[aria-label="What these numbers mean"]');
        C.check(tag + ': glossary starts collapsed', await page.locator('#mhMeanBody').isHidden());
        C.check(tag + ': info button names its target (aria-controls=mhMeanBody)', (await ib.getAttribute('aria-controls')) === 'mhMeanBody', String(await ib.getAttribute('aria-controls')));
        await (view === 'mobile' ? ib.tap() : ib.click());
        const g = await page.evaluate(() => { const b = document.getElementById('mhMeanBody'), r = b.getBoundingClientRect(); return { hidden: b.hidden, inView: r.top < innerHeight && r.bottom > 0, focus: document.activeElement && document.activeElement.id }; });
        C.check(tag + ': ' + (view === 'mobile' ? 'tap' : 'click') + ' opens the glossary in view with focus', !g.hidden && g.inView && g.focus === 'mhMeans', JSON.stringify(g));
        await ctx.close();
      }
    }
  } finally {
    await browser.close(); server.close();
  }
  console.log('\nscreenshots: ' + H.OUT);
  console.log(C.failures ? '\n' + C.failures + ' failing check(s)\n' : '\nall checks passed\n');
  process.exit(C.failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
