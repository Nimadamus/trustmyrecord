/**
 * Real-browser test: Review 4 D8, D9 and the contrast follow ups.
 *
 *  D8  /usercp/ photo nudge box: readable (WCAG AA) in dark and light, and it is not
 *      painted with the avatar background image (tmr-ds-avatar.js matched its old class).
 *  D9  /login/ at laptop 1280 and mobile 390: no page scroll sideways and no rendered
 *      element box past the right edge (the folded live chat label's sub line was 53 px out).
 *  AA  the text the review named on the NFL game of the week, NBA handicapping and a
 *      member profile meets WCAG AA in Light mode.
 *
 *   NODE_PATH=<dir with playwright> node tests/browser/member-contrast-browser-test.js
 */
'use strict';
const H = require('./lib/browser-harness');
const M = require('./lib/member-api');
const { measure } = require('./lib/contrast');

const LIGHT = { tmr_theme: 'light' };
const NAMED = [
  ['/nfl-game-of-the-week/', 'li a, .now span'],
  ['/handicapping/nba/', '.hx-eyebrow, .mm-gotw-cta, .hx-seq i, .is-win, .hx-gtag--hot, .hx-gtag--total'],
  ['/u/11space/', '.u-tag b, .u-chip--verified, .u-chip--rank, .u-chip--rank b, .u-win, .u-cta, .tmrlh-related-note'],
];

async function belowAA(page, sel) { return (await measure(page, sel)).filter((r) => r.ratio < r.need); }
const fmt = (rows) => rows.slice(0, 4).map((r) => r.ratio + ' ' + JSON.stringify(r.text.slice(0, 24)) + ' ' + r.where).join(' | ');

(async () => {
  const { server, origin } = await H.startServer();
  const browser = await H.launch();
  const c = H.checker();
  try {
    for (const theme of ['dark', 'light']) {
      const storage = Object.assign({ trustmyrecord_token: M.FRESH }, theme === 'light' ? LIGHT : {});
      const { ctx, page } = await H.openPage(browser, origin, '/usercp/', { view: 'desktop', storage, api: M.memberApi(), colorScheme: theme });
      await page.waitForSelector('#ucpAvatarNudge', { state: 'visible', timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(1500);
      const info = await page.evaluate(() => {
        const n = document.getElementById('ucpAvatarNudge');
        if (!n) return null;
        const r = n.getBoundingClientRect();
        return { visible: r.width > 0 && r.height > 0, img: getComputedStyle(n).backgroundImage, cls: n.className };
      });
      c.check(theme + ' usercp nudge rendered', info && info.visible, info ? info.cls : 'missing');
      c.check(theme + ' usercp nudge has no avatar background image', info && !/url\(/.test(info.img), info && info.img.slice(0, 80));
      const rows = await belowAA(page, '#ucpAvatarNudge, #ucpAvatarNudge *');
      c.check(theme + ' usercp nudge text meets AA', rows.length === 0, fmt(rows));
      await ctx.close();
    }

    for (const view of ['laptop', 'mobile']) {
      const { ctx, page } = await H.openPage(browser, origin, '/login/', { view, storage: {}, colorScheme: 'dark' });
      // The launcher label unfolds and folds again a few seconds after load; sample for 9 s so
      // the folded state (where the old sub line stuck out 50 to 90 px) is always seen.
      let ov = 0, past = [];
      for (let t = 0; t < 9; t++) {
        await page.waitForTimeout(1000);
        ov = Math.max(ov, await H.overflowX(page));
        const now = await page.evaluate(() => {
          const W = document.documentElement.clientWidth;
          return Array.from(document.querySelectorAll('body *')).filter((e) => {
            const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
            return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && r.right > W + 1;
          }).slice(0, 5).map((e) => e.tagName.toLowerCase() + '.' + (typeof e.className === 'string' ? e.className : '') + ' r=' + Math.round(e.getBoundingClientRect().right) + ' W=' + W);
        });
        if (now.length && !past.length) past = now.map((x) => x + ' @' + (t + 1) + 's');
      }
      c.check(view + ' login has no sideways scroll', ov === 0, 'overflowX=' + ov);
      c.check(view + ' login has no visible element past the right edge', past.length === 0, past.join(' | '));
      await ctx.close();
    }

    for (const [url, sel] of NAMED) {
      const { ctx, page } = await H.openPage(browser, origin, url, { view: 'desktop', storage: LIGHT, colorScheme: 'light' });
      await page.waitForTimeout(2500);
      const theme = await page.evaluate(() => document.documentElement.getAttribute('data-tmr-theme'));
      const all = await measure(page, sel);
      const rows = all.filter((r) => r.ratio < r.need);
      c.check(url + ' is in light mode', theme === 'light', theme);
      c.check(url + ' named text found', all.length > 0, all.length + ' elements');
      c.check(url + ' named text meets AA in light', rows.length === 0, fmt(rows));
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log(c.failures ? c.failures + ' failure(s)' : 'all passed');
  process.exit(c.failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
