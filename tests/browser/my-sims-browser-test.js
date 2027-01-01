/**
 * Real-browser test for /my-sims/ (MY_SIMS_FILTERS_THEME_20261130) at desktop
 * 1366x768 and mobile 390x844 (touch): filter buttons by click / tap, the empty
 * filter message, and text contrast on the cards and the hero h1 in dark and
 * light themes.
 *
 *   NODE_PATH=<dir with playwright> node tests/browser/my-sims-browser-test.js
 */
'use strict';
const H = require('./lib/browser-harness');
const M = require('./lib/member-api');
const V = require('./lib/visual-checks');

/* WCAG contrast of each row's text against the first opaque background up its ancestor chain. */
const CONTRAST = () => {
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = (c) => { const v = c.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const bgOf = (e) => { for (let n = e; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.length === 3 || (c.length === 4 && c[3] > 0.5)) return c; } return [255, 255, 255]; };
  let worst = 99, where = '';
  document.querySelectorAll('#msRoot .ms-row, #msRoot .ms-stat, #msRoot .ms-note').forEach((row) => {
    row.querySelectorAll('*').forEach((e) => {
      if (!e.childNodes.length || ![].some.call(e.childNodes, (n) => n.nodeType === 3 && n.textContent.trim())) return;
      if (e.offsetParent === null) return;
      const a = lum(rgb(getComputedStyle(e).color)), b = lum(bgOf(e));
      const r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (r < worst) { worst = r; where = e.tagName + '.' + e.className + ' "' + e.textContent.trim().slice(0, 30) + '" ' + getComputedStyle(e).color + ' on ' + bgOf(e).join(','); }
    });
  });
  return { worst: Math.round(worst * 100) / 100, where };
};

/* MEMBER_UI_FIXES_20261130: the hero sits on a gradient + photo stage, so the
   computed background says nothing. Measure the pixels: screenshot the h1 box with
   its text hidden, decode the PNG in the page (canvas), and compare the rendered
   text colour with the mean background luminance. */
async function heroContrast(page) {
  const h1 = page.locator('#msRoot h1, .ms-hero h1').first();
  if (!(await h1.count())) return { ratio: 0, where: 'no hero h1' };
  const info = await h1.evaluate((e) => { const cs = getComputedStyle(e); return { fill: cs.webkitTextFillColor || cs.color, inline: e.getAttribute('style') || '' }; });
  await h1.scrollIntoViewIfNeeded();
  const box = await h1.boundingBox();
  await h1.evaluate((e) => { e.dataset.vis = e.style.visibility; e.style.visibility = 'hidden'; });
  const png = (await page.screenshot({ clip: box })).toString('base64');
  await h1.evaluate((e) => { e.style.visibility = e.dataset.vis; });
  return page.evaluate(async ({ png, info }) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const L = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    let sum = 0, n = 0; for (let i = 0; i < d.length; i += 4) { sum += L(d[i], d[i + 1], d[i + 2]); n++; }
    const bg = sum / n, t = (info.fill.match(/[\d.]+/g) || []).map(Number), fg = L(t[0], t[1], t[2]);
    return { ratio: Math.round(((Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05)) * 100) / 100, where: 'text ' + info.fill + ' on mean bg luminance ' + bg.toFixed(3) + (info.inline ? ' inline style: ' + info.inline : '') };
  }, { png, info });
}

(async () => {
  const C = H.checker();
  const { server, origin } = await H.startServer();
  const browser = await H.launch();
  try {
    for (const view of ['desktop', 'laptop', 'mobile']) {
      const press = (loc) => (view === 'mobile' ? loc.tap() : loc.click());
      let tag = 'my-sims ' + view;
      console.log('\n' + tag);
      let { ctx, page, log } = await H.openPage(browser, origin, '/my-sims/', { view, storage: { trustmyrecord_token: M.FRESH }, api: M.memberApi() });
      await page.waitForSelector('#msRoot .ms-filters button', { timeout: 15000 }).catch(() => {});
      await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
      const visibleRows = () => page.$$eval('#msRoot .ms-list > *', (rs) => rs.filter((r) => r.style.display !== 'none').map((r) => r.getAttribute('data-status')));
      C.check(tag + ': 3 rows under All', (await visibleRows()).length === 3, JSON.stringify(await visibleRows()));
      const sport = page.locator('.ms-sports select');
      const recap = page.locator('.ms-daily button');
      C.check(tag + ': saved final and next matchup visible', await recap.count() === 2);
      await press(recap.last());
      C.check(tag + ': next game opens the saved NHL matchup', await sport.inputValue() === 'nhl' &&
        await page.locator('.ms-row:focus').getAttribute('data-status') === 'pending');
      await press(recap.first());
      C.check(tag + ': final opens the NBA score comparison', await sport.inputValue() === 'nba' &&
        await page.locator('.ms-row:focus .ms-compare').count() === 1);
      await sport.selectOption('nba');
      await press(page.locator('.ms-filters button', { hasText: 'Final' }));
      const comparison = page.locator('.ms-row:visible .ms-compare');
      C.check(tag + ': filtered final scores stay inside the result card', await comparison.evaluate(t => {
        const cell = t.rows[2].cells[2];
        return cell.textContent === '109' && cell.getBoundingClientRect().right <= t.closest('.ms-list').getBoundingClientRect().right
          && cell.getBoundingClientRect().right <= window.innerWidth;
      }));
      await sport.selectOption('');
      await press(page.locator('.ms-filters button', { hasText: 'All' }));
      const expect = { Final: ['final'], Pending: ['pending'], 'Not graded': ['none'], All: ['final', 'pending', 'none'] };
      for (const name of ['Final', 'Pending', 'Not graded', 'All']) {
        const b = page.locator('#msRoot .ms-filters button', { hasText: name });
        const box = await b.boundingBox();
        await press(b);
        const rows = (await visibleRows()).sort();
        C.check(tag + ': ' + (view === 'mobile' ? 'tap' : 'click') + ' "' + name + '" shows ' + expect[name].join('+'), JSON.stringify(rows) === JSON.stringify(expect[name].slice().sort()) && (await b.getAttribute('aria-pressed')) === 'true', JSON.stringify(rows));
        if (name === 'Not graded') C.check(tag + ': filter button tap target >= 32px tall', box && box.height >= 32, box ? Math.round(box.height) + 'px' : 'none');
        if (name === 'Not graded') await H.shot(page, tag + '-not-graded');
      }
      C.check(tag + ': no horizontal overflow', (await H.overflowX(page)) === 0, (await H.overflowX(page)) + 'px');
      const dark = await page.evaluate(CONTRAST);
      C.check(tag + ': dark theme text contrast >= 4.5', dark.worst >= 4.5, dark.worst + ' at ' + dark.where);
      const heroD = await heroContrast(page);
      C.check(tag + ': dark theme hero h1 contrast >= 4.5', heroD.ratio >= 4.5, heroD.ratio + ': ' + heroD.where);
      // MEMBER_UI_ROUND2_20261130 (e): the pressed filter (white on blue) reads >= 4.5:1.
      const pressedD = await V.pixelContrast(page, '#msRoot .ms-filters button[aria-pressed="true"]');
      C.check(tag + ': pressed filter contrast >= 4.5', pressedD.ratio >= 4.5, pressedD.ratio + ' ' + pressedD.where);
      await H.shot(page, tag + '-dark');
      C.check(tag + ': no page errors', log.pageErrors.length === 0, log.pageErrors.join(' | '));
      let lt = await H.longTasks(page, 200);
      console.log('  long tasks >200ms: ' + JSON.stringify(lt) + '; console errors: ' + log.consoleErrors.length + '; unmocked: ' + log.unmocked.join(', '));
      await ctx.close();

      // Light theme the way a member gets it: the account appearance (routes/account.js { theme }) wins, applied by the site nav.
      const base = M.memberApi();
      const lightApi = async (m, p, q, h, b) => (p === '/api/account/appearance' ? { status: 200, body: { theme: 'light' } } : base(m, p, q, h, b));
      tag = 'my-sims ' + view + ' light';
      ({ ctx, page, log } = await H.openPage(browser, origin, '/my-sims/', { view, colorScheme: 'light', storage: { trustmyrecord_token: M.FRESH, tmr_theme: 'light' }, api: lightApi }));
      await page.waitForSelector('#msRoot .ms-filters button', { timeout: 15000 }).catch(() => {});
      await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
      C.check(tag + ': light theme applied', (await page.getAttribute('html', 'data-tmr-theme')) === 'light');
      const light = await page.evaluate(CONTRAST);
      C.check(tag + ': light theme text contrast >= 4.5', light.worst >= 4.5, light.worst + ' at ' + light.where);
      // MEMBER_UI_ROUND2_20261130 (e): the pressed filter (white on blue) reads >= 4.5:1.
      const pressedL = await V.pixelContrast(page, '#msRoot .ms-filters button[aria-pressed="true"]');
      C.check(tag + ': pressed filter contrast >= 4.5', pressedL.ratio >= 4.5, pressedL.ratio + ' ' + pressedL.where);
      const heroL = await heroContrast(page);
      C.check(tag + ': light theme hero h1 contrast >= 4.5', heroL.ratio >= 4.5, heroL.ratio + ': ' + heroL.where);
      await H.shot(page, tag);
      await ctx.close();

      // Every sim already final: Pending says so instead of a blank list.
      tag = 'my-sims ' + view + ' all-final';
      console.log('\n' + tag);
      ({ ctx, page, log } = await H.openPage(browser, origin, '/my-sims/', { view, storage: { trustmyrecord_token: M.FRESH }, api: M.memberApi({ kinds: ['final'] }) }));
      await page.waitForSelector('#msRoot .ms-filters button', { timeout: 15000 }).catch(() => {});
      await press(page.locator('#msRoot .ms-filters button', { hasText: 'Pending' }));
      const note = page.locator('#msRoot .ms-filter-empty');
      C.check(tag + ': Pending with no rows says "No games pending right now."', await note.isVisible() && /No games pending/.test(await note.textContent()), await note.textContent());
      await H.shot(page, tag + '-pending-empty');
      await ctx.close();
    }
  } finally {
    await browser.close(); server.close();
  }
  console.log('\nscreenshots: ' + H.OUT);
  console.log(C.failures ? '\n' + C.failures + ' failing check(s)\n' : '\nall checks passed\n');
  process.exit(C.failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
