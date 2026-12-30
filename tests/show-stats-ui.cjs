'use strict';
// Run with node tests/show-stats-ui.cjs. All requests stay in the test context.
const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const makeRows = (prefix) => Array.from({ length:45 }, (_, i) => ({
  name: prefix + ' ' + i, g:i, ab:i, h:i, avg:i ? 1 : null,
  ip:i+'.1', outs:3*i+1, era:i, whip:i
}));
const side = prefix => ({batting:makeRows(prefix+' hitter'), pitching:makeRows(prefix+' pitcher')});
const cumulative = { identity_version:2, games_with_box:45, mine:side('My'), against:side('Opposing') };

(async () => {
  const browser = await chromium.launch({headless:true, executablePath:process.env.PRO_CHROME || undefined});
  try {
    for (const width of [390,1440]) {
      const page = await browser.newPage({viewport:{width,height:900}});
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
        const p = url.pathname;
        if (p.endsWith('stat-league/')) return route.fulfill({path:path.join(root,'mlb-the-show-stat-league/index.html')});
        if (p.startsWith('/static/css/') && p.endsWith('.css')) return route.fulfill({path:path.join(root,p)});
        const json = p.endsWith('/leaderboard') ? {leaderboard:[{username:'First'},{username:'Second'}]} :
          p.endsWith('/player/First') ? {cumulative} :
          p.endsWith('/player/Second') ? {cumulative:{...cumulative, games_with_box:30}} : {};
        return route.fulfill({json,headers:{'Access-Control-Allow-Origin':'*'}});
      });
      await page.goto('https://league.test/mlb-the-show-stat-league/');
      const grid = page.locator('#slTotBody');
      await grid.locator('td').first().waitFor();
      for (const [tab, label] of Object.entries({mb:'My hitter',mp:'My pitcher',ab:'Opposing hitter',ap:'Opposing pitcher'})) {
        await page.click('[data-v="'+tab+'"]');
        const first = grid.locator('td').first();
        assert.equal(await first.innerText(), label+' 44');
        const style = await first.evaluate(el => [getComputedStyle(el).backgroundColor, parseFloat(getComputedStyle(el).fontSize)]);
        assert.equal(style[0], 'rgb(255, 255, 255)');
        assert.ok(style[1] >= (width < 720 ? 14 : 16));
        const active = grid.locator('th[aria-sort=descending] button');
        await active.click();
        assert.equal(await first.innerText(), label+' 0');
        await grid.evaluate(e => e.scrollTo(160,160));
        const frame = await grid.boundingBox();
        assert.ok(Math.abs((await first.boundingBox()).x-frame.x)<2);
        assert.ok(Math.abs((await grid.locator('th').last().boundingBox()).y-frame.y)<2);
        await page.fill('#stats-search',label+' 37');
        assert.equal(await grid.locator('tbody tr').count(),1);
        await page.fill('#stats-search','missing');
        assert.match(await grid.innerText(),/No matching/);
      }
      await page.selectOption('#slTotUser','Second');
      await page.waitForFunction(() => document.querySelector('#slTotNote').textContent.startsWith('30 games'));
      await page.close();
    }
    console.log('All four views passed on phone and desktop');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode=1; });
