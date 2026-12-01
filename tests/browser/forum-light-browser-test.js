/**
 * Real-browser test: light mode survives the forum hydrate swap (Review 4 D6).
 *
 * /forum/thread/<id>/<slug>/ and /forum/<board>/ pages fetch the /forum/ app shell
 * and document.write it over themselves (tmr-forum-*-hydrate.js). The shell's own
 * TMR_THEME_BOOT block only lists the main + forum light sheets, so before the
 * fix the page's forum-thread / forum-cat sheet vanished after the swap.
 *
 * The forum API is stubbed with realistic thread, post and board data (field
 * names from tmr-forum-app.js renderThreads/renderThread) so the app renders
 * real posts, then the test reads the loaded sheets and computed colours.
 *
 *   NODE_PATH=<dir with playwright> node tests/browser/forum-light-browser-test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const H = require('./lib/browser-harness');

function firstThreadUrl() {
  const base = path.join(H.ROOT, 'forum', 'thread');
  for (const id of fs.readdirSync(base).sort()) {
    const d = path.join(base, id);
    if (!fs.statSync(d).isDirectory()) continue;
    for (const slug of fs.readdirSync(d)) {
      if (fs.existsSync(path.join(d, slug, 'index.html'))) return { id, url: '/forum/thread/' + id + '/' + slug + '/' };
    }
  }
  throw new Error('no baked thread page');
}

const T = firstThreadUrl();
const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const thread = { id: Number(T.id), title: 'Sharp money on the Bills -3 tonight?', category_slug: 'general', category_name: 'General Discussion',
  category_id: 1, username: 'linehawk', user_id: 41, created_at: ago(20), updated_at: ago(2), view_count: 812, reply_count: 2,
  is_pinned: false, is_locked: false, subscribed_by_me: false };
const posts = [
  { id: 9001, thread_id: thread.id, user_id: 41, username: 'linehawk', display_name: 'Line Hawk', is_thread_starter: true, created_at: ago(20),
    content: 'Opened -2.5 and got bet to -3 within an hour. Anyone else tracking the steam on this one?', like_count: 7, liked_by_me: false, tips: [] },
  { id: 9002, thread_id: thread.id, user_id: 52, username: 'closingline', display_name: 'Closing Line', created_at: ago(6),
    content: 'Grabbed -2.5 early. Weather looks fine, the move is real money not public.', like_count: 3, liked_by_me: false, tips: [] },
  { id: 9003, thread_id: thread.id, user_id: 63, username: 'unitsdown', display_name: 'Units Down', created_at: ago(2),
    content: 'Passing at -3. Key number, no value left for me.', like_count: 1, liked_by_me: false, tips: [] },
];
const boardThreads = [
  Object.assign({}, thread, { last_post_username: 'unitsdown', last_post_created_at: ago(2), replies: 2, views: 812 }),
  { id: thread.id + 1, title: 'Best books for NBA player props in 2026', username: 'propqueen', created_at: ago(40), last_post_username: 'linehawk',
    last_post_created_at: ago(5), reply_count: 11, view_count: 1904, is_pinned: true },
];
const categories = [{ id: 1, slug: 'general', name: 'General Discussion', description: 'Anything betting.', thread_count: 2, post_count: 16 }];

async function api(method, p) {
  if (method !== 'GET') return null;
  if (p === '/api/forum/threads/' + thread.id) return { status: 200, body: { thread, posts } };
  if (p === '/api/forum/categories') return { status: 200, body: { categories } };
  if (p === '/api/forum/categories/general') return { status: 200, body: { category: categories[0], threads: boardThreads } };
  if (p === '/api/forum/stats') return { status: 200, body: H.fixture('forum_stats.json') };
  return null;
}

const lum = (rgb) => {
  const m = /(\d+),\s*(\d+),\s*(\d+)/.exec(rgb || ''); if (!m) return -1;
  const c = [m[1], m[2], m[3]].map((v) => { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};

async function probe(page, want) {
  return page.evaluate((want) => {
    const links = Array.from(document.querySelectorAll('link[id^="tmrThemeLight"]')).map((l) => ({ href: l.getAttribute('href'), on: !l.disabled && !!l.sheet }));
    const body = document.body;
    const text = body ? body.innerText : '';
    /* The colours a reader actually sees behind the stubbed post / thread text:
       the first ancestor with a painted background, and the text colour itself. */
    let el = null;
    const w = body ? document.createTreeWalker(body, NodeFilter.SHOW_TEXT) : null;
    while (w && w.nextNode()) { if (w.currentNode.nodeValue.indexOf(want) >= 0) { el = w.currentNode.parentElement; break; } }
    let bg = '', fg = el ? getComputedStyle(el).color : '';
    for (let n = el; n; n = n.parentElement) {
      const b = getComputedStyle(n).backgroundColor;
      if (b && !/rgba\(0, 0, 0, 0\)|transparent/.test(b)) { bg = b; break; }
    }
    return { theme: document.documentElement.getAttribute('data-tmr-theme'), links, text, bg, fg, swapped: !!document.getElementById('viewThread') };
  }, want);
}

(async () => {
  const C = H.checker();
  const { server, origin } = await H.startServer();
  const browser = await H.launch();
  try {
    const cases = [
      { name: 'thread', url: T.url, sheet: 'tmr-theme-light-forum-thread.css', want: 'Weather looks fine' },
      { name: 'board', url: '/forum/general/', sheet: 'tmr-theme-light-forum-cat.css', want: 'Best books for NBA player props' },
    ];
    for (const c of cases) {
      for (const view of ['laptop', 'mobile']) {
        const { ctx, page } = await H.openPage(browser, origin, c.url, { view, storage: { tmr_theme: 'light' }, api });
        await page.waitForFunction(() => !!document.getElementById('viewThread') && document.readyState === 'complete', null, { timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(4000);
        const r = await probe(page, c.want);
        const tag = c.name + ' ' + view;
        C.check(tag + ': forum shell swapped in', r.swapped);
        C.check(tag + ': stubbed posts rendered', r.text.indexOf(c.want) >= 0);
        C.check(tag + ': data-tmr-theme=light after swap', r.theme === 'light', r.theme);
        const hrefs = r.links.filter((l) => l.on).map((l) => l.href.split('?')[0].split('/').pop());
        for (const s of ['tmr-theme-light.css', 'tmr-theme-light-forum.css', c.sheet]) {
          C.check(tag + ': ' + s + ' loaded and enabled after swap', hrefs.indexOf(s) >= 0, hrefs.join(','));
        }
        C.check(tag + ': stubbed post sits on a light background', lum(r.bg) > 0.6, r.bg);
        C.check(tag + ': stubbed post text meets WCAG AA (4.5:1)', (lum(r.bg) + 0.05) / (lum(r.fg) + 0.05) >= 4.5, r.fg + ' on ' + r.bg);
        C.check(tag + ': no horizontal overflow', (await H.overflowX(page)) === 0);
        await H.shot(page, 'forum-light-' + c.name + '-' + view);
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log(C.failures ? C.failures + ' failure(s)' : 'all forum light checks passed');
  process.exit(C.failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
