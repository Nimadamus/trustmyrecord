/**
 * Real-browser test for the shared header lockup (MEMBER_UI_FIXES_20261130).
 * The wordmark must sit inside its own link and never share pixels with the
 * burger, a primary nav item or the right cluster (coin pill, account chip).
 * Mobile 390x844 and desktop 1366x768, guest and signed in.
 *
 *   NODE_PATH=<dir with playwright> node tests/browser/header-browser-test.js
 *   TMR_REAL_FONTS=1 measures with the real Google fonts (production widths).
 */
'use strict';
const H = require('./lib/browser-harness');
const M = require('./lib/member-api');

const CASES = [
  { view: 'mobile', url: '/home/' },
  { view: 'mobile', url: '/my-sims/', member: true },
  { view: 'mobile', url: '/sportsbook/' },
  { view: 'mobile', url: '/around-the-web/' },
  { view: 'desktop', url: '/around-the-web/' },
  { view: 'desktop', url: '/around-the-web/', member: true },
  { view: 'desktop', url: '/my-sims/', member: true },
  { view: 'desktop', url: '/sportsbook/', member: true },
];

function measure() {
  const nav = document.querySelector('nav.ds-nav');
  if (!nav) return { missing: true };
  const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
  const shown = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity !== 0; };
  const logo = nav.querySelector('.ds-logo'), wd = logo && logo.querySelector('.wd'), mk = logo && logo.querySelector('.mk');
  const bar = R(nav);
  /* text extent of the wordmark: a Range covers the glyphs even when they overflow the box */
  const rg = document.createRange(); rg.selectNodeContents(wd); const tr = rg.getBoundingClientRect();
  const lock = { l: Math.min(R(mk).l, tr.left), r: Math.max(R(mk).r, tr.right), t: Math.min(R(mk).t, tr.top), b: Math.max(R(mk).b, tr.bottom) };
  const others = [];
  nav.querySelectorAll('.ds-nav-toggle, .ds-navitem, .ds-mainnav > .ds-menu > button, .ds-nav-right > *').forEach((e) => {
    if (!shown(e) || logo.contains(e)) return;
    const r = R(e); if (r.t >= bar.b || r.b <= bar.t) return; // in an open sheet, not in the bar
    others.push({ el: e, name: (e.className && String(e.className).split(' ')[0] || e.tagName) + ':' + (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 20), r });
  });
  const hits = others.filter((o) => o.r.l < lock.r - 0.5 && o.r.r > lock.l + 0.5 && o.r.t < lock.b && o.r.b > lock.t)
    .map((o) => o.name + ' @' + Math.round(o.r.l) + '..' + Math.round(o.r.r));
  /* controls in the bar never print over each other (the review saw TMR PRO on Log in) */
  const clash = [];
  others.forEach((a, i) => others.slice(i + 1).forEach((b) => {
    if (a.el.contains(b.el) || b.el.contains(a.el)) return;
    if (a.r.l < b.r.r - 0.5 && a.r.r > b.r.l + 0.5 && a.r.t < b.r.b && a.r.b > b.r.t) clash.push(a.name + ' x ' + b.name);
  }));
  return { clash, lock: [Math.round(lock.l), Math.round(lock.r)], link: [Math.round(R(logo).l), Math.round(R(logo).r)],
    textOut: Math.max(0, Math.round(tr.right - R(logo).r)), hits, font: getComputedStyle(wd).fontFamily.split(',')[0] };
}

(async () => {
  const { server, origin } = await H.startServer();
  const browser = await H.launch();
  const C = H.checker();
  try {
    for (const c of CASES) {
      const tag = c.view + ' ' + c.url + (c.member ? ' member' : '');
      const opts = { view: c.view, api: M.memberApi() };
      if (c.member) opts.storage = { trustmyrecord_token: M.FRESH };
      const { ctx, page } = await H.openPage(browser, origin, c.url, opts);
      await page.waitForSelector('nav.ds-nav .ds-logo .wd', { timeout: 15000 });
      await page.evaluate(() => document.fonts && document.fonts.ready);
      await page.waitForTimeout(1200);
      const m = await page.evaluate(measure);
      console.log('  info ' + tag + ' ' + JSON.stringify(m));
      C.check(tag + ': wordmark stays inside its link', !m.missing && m.textOut <= 1, 'text overflows link by ' + m.textOut + 'px');
      C.check(tag + ': lockup overlaps no header control', !m.missing && m.hits.length === 0, (m.hits || []).join('; '));
      C.check(tag + ': header controls do not overlap each other', !m.missing && m.clash.length === 0, (m.clash || []).join('; '));
      await H.shot(page, 'header-' + tag);
      await ctx.close();
    }
  } finally { await browser.close(); server.close(); }
  console.log(C.failures ? C.failures + ' check(s) failed' : 'all checks passed');
  process.exit(C.failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
