/**
 * Real-browser test: the community feed is readable in LIGHT mode (FEED_LIGHT_20261201).
 *
 * The feed redesign (static/css/feed-a1130.css) paints its rail cards, composer and
 * feed cards with dark !important gradients scoped to the dark shell. Light mode kept
 * those dark panels and gave them dark ink (1.2:1). Every text node inside the feed's
 * own panels must meet WCAG AA in light, at laptop and phone width, and the panels
 * must actually be light. Dark mode is checked too, so a fix that lightens the dark
 * theme fails here.
 *
 * Every request off 127.0.0.1 is stubbed or aborted by the harness; nothing reaches
 * the network.
 *
 *   NODE_PATH=<dir with playwright> node tests/browser/feed-light-contrast-browser-test.js
 */
'use strict';
const H = require('./lib/browser-harness');
const M = require('./lib/member-api');
const { measure } = require('./lib/contrast');

// The feed's own panels. Site chrome (navy header, global footer) is covered elsewhere.
const PANELS = ['.sidebar-nav', '.sidebar-card', '.rs-card', '.fa-comm-card', '.composer-card', '.feed-tabs', '#feedList > .feed-item'];
const TEXT = PANELS.map((p) => p + ', ' + p + ' *').join(', ');

// Shapes the feed reads: GET /api/feed -> { feed: [...] } (feed-v2.js loadFeed / loadTrending).
const now = Date.now();
const POSTS = [
  { item_id: 'fp1', item_type: 'feed_post', post_type: 'text', username: 'sharpline', display_name: 'Sharp Line',
    content: 'Bullpen usage says the under is live tonight.', created_at: new Date(now - 3600e3).toISOString(), like_count: 4, comment_count: 2 },
  { item_id: 'fp2', item_type: 'feed_post', post_type: 'text', username: 'courtvision', display_name: 'Court Vision',
    content: 'Pace numbers favour the home side after the trade.', created_at: new Date(now - 7200e3).toISOString(), like_count: 1, comment_count: 0 },
];

function api(theme) {
  const base = M.memberApi();
  return (method, p, search, headers, body) => {
    // the account's saved appearance wins over local storage once signed in
    if (p === '/api/account/appearance') return { status: 200, body: { theme } };
    if (p === '/api/feed') return { status: 200, body: { feed: /filter=(all|discussion)/.test(search) ? POSTS : [] } };
    return base(method, p, search, headers, body);
  };
}

const fmt = (rows) => rows.slice(0, 5).map((r) => r.ratio + ' ' + JSON.stringify(r.text.slice(0, 24)) + ' ' + r.where + ' fg ' + r.fg + ' bg ' + r.bg).join(' | ');

(async () => {
  const { server, origin } = await H.startServer();
  const browser = await H.launch();
  const c = H.checker();
  try {
    for (const theme of ['light', 'dark']) {
      for (const view of ['laptop', 'mobile']) {
        const storage = { trustmyrecord_token: M.FRESH, tmr_theme: theme };
        const { ctx, page, log } = await H.openPage(browser, origin, '/feed/', { view, storage, api: api(theme), colorScheme: theme });
        await page.waitForSelector('.composer-card', { timeout: 15000 }).catch(() => {});
        await page.waitForTimeout(3000);
        const tag = theme + ' ' + view;
        const attr = await page.evaluate(() => document.documentElement.getAttribute('data-tmr-theme'));
        c.check(tag + ' theme applied', theme === 'light' ? attr === 'light' : attr !== 'light', String(attr));
        const rows = await measure(page, TEXT);
        const bad = rows.filter((r) => r.ratio < r.need);
        c.check(tag + ' feed panel text measured', rows.length >= 15, rows.length + ' text elements');
        // Dark is out of scope for this fix and must stay as it is: its white-on-blue active
        // buttons (about 3.3:1) predate it, so dark is reported, not asserted.
        if (theme === 'light') c.check(tag + ' feed panel text meets WCAG AA', bad.length === 0, bad.length + ' below: ' + fmt(bad));
        else console.log('  info ' + tag + ' below AA (pre-existing, unchanged): ' + bad.length + ' ' + fmt(bad));
        // The panels themselves: light surfaces in light, dark surfaces in dark.
        const surf = await page.evaluate((sels) => sels.map((s) => {
          const e = document.querySelector(s);
          if (!e || !e.getBoundingClientRect().height) return null;
          const cs = getComputedStyle(e);
          const m = (cs.backgroundImage.match(/rgba?\([^)]+\)/) || [cs.backgroundColor])[0].match(/[\d.]+/g).map(Number);
          return { s, l: (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 };
        }).filter(Boolean), ['.sidebar-nav', '.sidebar-card', '.rs-card', '.composer-card', '#feedList > .feed-item']);
        const wrong = surf.filter((x) => theme === 'light' ? x.l < 0.6 : x.l > 0.4);
        c.check(tag + ' panels painted for the theme', surf.length >= 3 && wrong.length === 0,
          surf.length + ' panels; wrong: ' + wrong.map((x) => x.s + ' L=' + x.l.toFixed(2)).join(', '));
        c.check(tag + ' feed cards rendered', await page.locator('#feedList > .feed-item').count() >= 1);
        c.check(tag + ' no sideways scroll', (await H.overflowX(page)) === 0);
        c.check(tag + ' no page errors', log.pageErrors.length === 0, log.pageErrors.slice(0, 2).join(' | '));
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log(c.failures ? c.failures + ' failure(s)' : 'all passed');
  process.exit(c.failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
