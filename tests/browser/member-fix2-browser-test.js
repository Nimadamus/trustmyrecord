/**
 * Real-browser test: member merge review 2 (MEMBER_FIX2_20261201).
 *
 *  2   /feed/ at 390: the hero banner grows with its copy, so the subtitle is not cut off.
 *  3   light footer "Resources" label meets WCAG AA.
 *  4   /feed/ dark: the blue active sidebar link, Post button and active tab meet AA.
 *  5   /profile/ dark: Followers/Following labels and empty states meet AA.
 *  7   /feed/ light: "You're all caught up" meets AA.
 *  8   light live chat launcher caption meets AA.
 *  9   a signed-in member never sees "Sign in to post", even while /auth/me is slow.
 *  11  home tool card titles are not truncated at 1280.
 *  The dark/light counterpart of every colour fix is checked unchanged.
 *
 *   NODE_PATH=<dir with playwright> node tests/browser/member-fix2-browser-test.js
 */
'use strict';
const H = require('./lib/browser-harness');
const M = require('./lib/member-api');
const { measure } = require('./lib/contrast');

const now = Date.now();
const POSTS = [
  { item_id: 'fp1', item_type: 'feed_post', post_type: 'text', username: 'sharpline', display_name: 'Sharp Line', content: 'Bullpen usage says the under is live tonight.', created_at: new Date(now - 3600e3).toISOString(), like_count: 4, comment_count: 2 },
  { item_id: 'fp2', item_type: 'feed_post', post_type: 'text', username: 'courtvision', display_name: 'Court Vision', content: 'Pace numbers favour the home side after the trade.', created_at: new Date(now - 7200e3).toISOString(), like_count: 1, comment_count: 0 },
];
function api(theme, signed, meDelay) {
  const base = M.memberApi();
  return async (method, p, search, headers, body) => {
    if (p === '/api/account/appearance') return signed ? { status: 200, body: { theme } } : { status: 401, body: { error: 'Access token required' } };
    if (p === '/api/feed') return { status: 200, body: { feed: POSTS } };
    if (p === '/api/auth/me' && meDelay) await new Promise((r) => setTimeout(r, meDelay));
    return base(method, p, search, headers, body);
  };
}
function storage(theme, signed) { return Object.assign({ tmr_theme: theme }, signed ? { trustmyrecord_token: M.FRESH } : {}); }
async function open(browser, origin, url, theme, signed, view, meDelay) {
  return H.openPage(browser, origin, url, { view: view || 'laptop', storage: storage(theme, signed), api: api(theme, signed, meDelay), colorScheme: theme });
}
const below = (rows) => rows.filter((r) => r.ratio < r.need);
const fmt = (rows) => rows.slice(0, 4).map((r) => r.ratio + ' ' + JSON.stringify(r.text.slice(0, 24)) + ' ' + r.fg + ' on ' + r.bg).join(' | ');
const colors = (rows) => rows.map((r) => r.fg).join(' | ');

(async () => {
  const { server, origin } = await H.startServer();
  const browser = await H.launch();
  const c = H.checker();
  try {
    // 2: banner subtitle inside the banner at 390, both themes.
    for (const theme of ['dark', 'light']) {
      const { ctx, page } = await open(browser, origin, '/feed/', theme, false, 'mobile');
      await page.waitForTimeout(1500);
      const g = await page.evaluate(() => {
        const b = document.querySelector('.fv-banner'); const p = b && b.querySelector('p');
        if (!b || !p) return null;
        const br = b.getBoundingClientRect(), pr = p.getBoundingClientRect();
        return { banner: Math.round(br.bottom), sub: Math.round(pr.bottom), text: p.textContent.trim().slice(0, 40) };
      });
      c.check('2 ' + theme + ' 390 feed banner subtitle inside the banner', g && g.sub <= g.banner, JSON.stringify(g));
      await ctx.close();
    }

    // 3 + 4 + 7 + 8 (light and dark counterparts) on /feed/ signed in.
    const seen = {};
    for (const theme of ['light', 'dark']) {
      const { ctx, page } = await open(browser, origin, '/feed/', theme, true);
      await page.waitForTimeout(3500);
      c.check(theme + ' feed theme applied', (await page.getAttribute('html', 'data-tmr-theme')) === theme || (theme === 'dark' && (await page.getAttribute('html', 'data-tmr-theme')) !== 'light'));
      const foot = await measure(page, '.tmr-global-footer__resources-label');
      const act = await measure(page, '.sidebar-link.active, .sidebar-link.active *, .btn-post, .feed-tab.active, .feed-tab.active *');
      const end = await measure(page, '.fpg-end, .fpg-end *');
      seen[theme] = { foot: colors(foot), act: colors(act), end: colors(end) };
      if (theme === 'light') {
        c.check('3 light footer Resources label found', foot.length > 0, foot.length + ' rows');
        c.check('3 light footer Resources label meets AA', foot.length && !below(foot).length, fmt(foot));
        c.check('7 light feed "all caught up" found', end.length > 0, end.length + ' rows');
        c.check('7 light feed "all caught up" meets AA', end.length && !below(end).length, fmt(end));
      } else {
        c.check('4 dark feed active controls found', act.length >= 3, act.length + ' rows');
        c.check('4 dark feed active controls meet AA', act.length && !below(act).length, fmt(below(act)));
      }
      await ctx.close();
    }
    // Other theme unchanged (exact colours seen in the passing run of the untouched theme).
    c.check('3 dark footer Resources label colour unchanged', seen.dark.foot === 'rgb(90, 169, 255)', seen.dark.foot);
    c.check('7 dark "all caught up" colour unchanged', seen.dark.end === 'rgb(140, 155, 181)', seen.dark.end);

    // 4 light counterpart: active controls keep their light look.
    {
      const { ctx, page } = await open(browser, origin, '/feed/', 'light', true);
      await page.waitForTimeout(3000);
      const bg = await page.evaluate(() => Array.from(document.querySelectorAll('.sidebar-link.active, .btn-post, .feed-tab.active')).map((e) => getComputedStyle(e).backgroundImage.slice(0, 70)).join(' | '));
      c.check('4 light active controls do not use the dark-only gradient', !/26, 106, 224/.test(bg), bg);
      await ctx.close();
    }

    // 5: profile dark muted text; light counterpart colour unchanged.
    for (const theme of ['dark', 'light']) {
      const { ctx, page } = await open(browser, origin, '/profile/?user=member1', theme, true);
      await page.waitForTimeout(4000);
      const rows = await measure(page, '.profile-fc-l, .profile-bio-empty, .tmr-fi-empty, .tmr-fi-empty-inline');
      if (theme === 'dark') {
        c.check('5 dark profile muted text found', rows.length > 0, rows.length + ' rows');
        c.check('5 dark profile muted text meets AA', rows.length && !below(rows).length, fmt(below(rows)));
      } else {
        c.check('5 light profile muted text meets AA (unchanged)', !below(rows).length, fmt(below(rows)));
        c.check('5 light profile Followers label colour unchanged', rows.filter((r) => /profile-fc-l/.test(r.where)).every((r) => r.fg === 'rgb(46, 68, 89)'), colors(rows));
      }
      // 8: the live chat launcher label on the profile (light painted its launcher see-through).
      await page.evaluate(() => { const l = document.querySelector('.tmr-lc-launcher'); if (l) l.classList.add('is-wide'); });
      await page.waitForTimeout(600);
      const lc = await measure(page, '.tmr-lc-label small, .tmr-lc-label > span');
      c.check('8 ' + theme + ' profile live chat label found', lc.length >= 2, lc.length + ' rows');
      c.check('8 ' + theme + ' profile live chat label and caption meet AA', lc.length && !below(lc).length, fmt(lc));
      if (theme === 'dark') c.check('8 dark live chat caption colour unchanged', lc.some((r) => r.fg === 'rgb(154, 164, 181)'), colors(lc));
      await ctx.close();
    }

    // 9: signed in with a slow /auth/me: the sign in banner never shows.
    for (const theme of ['dark', 'light']) {
      for (const view of ['laptop', 'mobile']) {
        const { ctx, page } = await open(browser, origin, '/feed/', theme, true, view, 6000);
        let shown = [];
        for (let t = 0; t < 9; t++) {
          const s = await page.evaluate(() => { const b = document.getElementById('loginBanner'); return b ? getComputedStyle(b).display : 'missing'; });
          if (s !== 'none') shown.push(t * 0.5 + 's ' + s);
          await page.waitForTimeout(500);
        }
        await page.waitForTimeout(3500);
        const fin = await page.evaluate(() => ({ banner: getComputedStyle(document.getElementById('loginBanner')).display, composer: getComputedStyle(document.getElementById('composerCard')).display }));
        c.check('9 ' + theme + ' ' + view + ' signed in member never sees the sign in banner', shown.length === 0 && fin.banner === 'none', shown.join(' ') + ' final ' + JSON.stringify(fin));
        c.check('9 ' + theme + ' ' + view + ' composer shown once signed in', fin.composer !== 'none', JSON.stringify(fin));
        await ctx.close();
      }
    }
    // 9 counterpart: an anonymous visitor and a stale session still get the banner.
    {
      const { ctx, page } = await open(browser, origin, '/feed/', 'dark', false, 'laptop');
      await page.waitForTimeout(2500);
      const d = await page.evaluate(() => getComputedStyle(document.getElementById('loginBanner')).display);
      c.check('9 anonymous visitor sees the sign in banner', d !== 'none', d);
      await ctx.close();
    }
    {
      const ctxOpts = { view: 'laptop', storage: { tmr_theme: 'dark', trustmyrecord_token: M.EXPIRED, trustmyrecord_refresh_token: 'stale' }, api: M.memberApi({ refreshStatus: 401 }), colorScheme: 'dark' };
      const { ctx, page } = await H.openPage(browser, origin, '/feed/', ctxOpts);
      await page.waitForTimeout(10000);
      const d = await page.evaluate(() => getComputedStyle(document.getElementById('loginBanner')).display);
      c.check('9 lost session falls back to the sign in banner', d !== 'none', d);
      await ctx.close();
    }

    // 11: home tool card titles at 1280, both themes.
    for (const theme of ['dark', 'light']) {
      const { ctx, page } = await open(browser, origin, '/', theme, false, 'laptop');
      await page.waitForTimeout(2500);
      const t = await page.evaluate(() => Array.from(document.querySelectorAll('.hero.hx .hx-card > b')).map((b) => ({ t: b.textContent.trim(), sw: b.scrollWidth, cw: b.clientWidth })));
      const cut = t.filter((x) => x.sw > x.cw + 1);
      c.check('11 ' + theme + ' 1280 home card titles found', t.length >= 3, t.length + ' titles');
      c.check('11 ' + theme + ' 1280 home card titles not truncated', cut.length === 0, JSON.stringify(cut));
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log(c.failures ? c.failures + ' failure(s)' : 'all passed');
  process.exit(c.failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
