/**
 * Real-browser test for /home/ (MEMBER_HOME_ERROR_STATE / OUTAGE / dead-session gate)
 * at desktop 1366x768 and mobile 390x844 (touch). Headless Chromium only.
 *
 *   NODE_PATH=<dir with playwright> node tests/browser/member-home-browser-test.js
 */
'use strict';
const H = require('./lib/browser-harness');
const M = require('./lib/member-api');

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
  } finally {
    await browser.close(); server.close();
  }
  console.log('\nscreenshots: ' + H.OUT);
  console.log(C.failures ? '\n' + C.failures + ' failing check(s)\n' : '\nall checks passed\n');
  process.exit(C.failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
