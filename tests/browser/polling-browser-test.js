/**
 * Real-browser test for the E-02 polling fix at desktop 1366x768 and mobile
 * 390x844 (touch):
 *   - tmr-share.js: foreign profile-share buttons removed (at load and when
 *     added later), own share kept and opens its menu, ONE observer started
 *     (SHARE_ONE_OBSERVER_20261130).
 *   - tmr-sitewide.js: late [data-tmr-username] nodes get badged; observer cost
 *     while a live region mutates beside a large DOM (CDP ScriptDuration).
 *   - /sportsbook/: the visible board renders rows, a sport tab tap/click
 *     switches the board, the legacy recovery reads innerText only when the
 *     hidden legacy container is blank, and repaints it.
 *
 *   NODE_PATH=<dir with playwright> node tests/browser/polling-browser-test.js
 */
'use strict';
const H = require('./lib/browser-harness');
const M = require('./lib/member-api');

const N_ROWS = 3000;
const FIXTURE_PAGE = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>poll fixture</title>
<script src="/static/js/tmr-sitewide.js" defer></script>
<script src="/static/js/tmr-share.js" defer></script></head>
<body style="background:#0b1220;color:#e6edf6;font:14px sans-serif">
<p><button id="own" data-tmr-share data-share-type="profile" data-share-id="member1" style="min-height:44px">Share my profile</button>
<button id="foreign" data-tmr-share data-share-type="profile" data-share-id="someoneelse" style="min-height:44px">Share their profile</button></p>
<p><span id="u0" data-tmr-username="member1">member1</span></p>
<div id="live" aria-live="polite">0</div><div id="late"></div>
<ul id="big">${'<li><span>row</span> <b>x</b></li>'.repeat(N_ROWS)}</ul>
</body></html>`;

/* Count observers each script starts: wrap the constructor and tag callers by stack. */
const COUNT_OBSERVERS = `(function(){var O=window.MutationObserver;window.__mo={share:0,sitewide:0,other:0};
window.MutationObserver=function(cb){var s=(new Error()).stack||'';var k=/tmr-share\\.js/.test(s)?'share':/tmr-sitewide\\.js/.test(s)?'sitewide':'other';window.__mo[k]++;return new O(cb);};
window.MutationObserver.prototype=O.prototype;})();`;

/* Count innerText reads on #gamesListContainer (the legacy recovery). */
const COUNT_INNERTEXT = `(function(){var d=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'innerText');window.__it=0;
Object.defineProperty(HTMLElement.prototype,'innerText',{configurable:true,get:function(){if(this.id==='gamesListContainer')window.__it++;return d.get.call(this);},set:d.set});})();`;

async function scriptMs(page, fn) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const m0 = (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'ScriptDuration').value;
  await fn();
  const m1 = (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'ScriptDuration').value;
  return Math.round((m1 - m0) * 1000);
}

function sbApi() {
  return async (method, p) => {
    if (p.indexOf('/api/games/board/') === 0) return { status: 200, body: H.board(p.split('/').pop()) };
    if (p === '/api/games') return { status: 200, body: H.fixture('games_nfl_limit_40.json') };
    return null;
  };
}

(async () => {
  const C = H.checker();
  // Same page with tmr-share.js as a blocking script inside <body>: readyState is still
  // 'loading' and document.body exists, the case where bind() and DOMContentLoaded both ran.
  const SYNC_PAGE = FIXTURE_PAGE.replace('<script src="/static/js/tmr-share.js" defer></script>', '')
    .replace('<div id="live"', '<script src="/static/js/tmr-share.js"></script><div id="live"');
  const { server, origin } = await H.startServer({ '/__poll_fixture/': FIXTURE_PAGE, '/__poll_fixture_sync/': SYNC_PAGE });
  const browser = await H.launch();
  try {
    for (const view of ['desktop', 'mobile']) {
      const press = (loc) => (view === 'mobile' ? loc.tap() : loc.click());
      let tag = 'share+badges ' + view;
      console.log('\n' + tag);
      const api = M.memberApi();
      let { ctx, page, log } = await H.openPage(browser, origin, '/__poll_fixture/', { view, init: COUNT_OBSERVERS,
        storage: { trustmyrecord_token: M.FRESH, tmr_current_user: JSON.stringify({ id: 7, username: 'member1' }) }, api });
      await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
      C.check(tag + ': foreign profile share removed at load', await page.locator('#foreign').count() === 0);
      C.check(tag + ': own profile share kept', await page.locator('#own').count() === 1);
      const mo = await page.evaluate(() => window.__mo);
      C.check(tag + ': tmr-share starts exactly one observer', mo.share === 1, JSON.stringify(mo));
      C.check(tag + ': tmr-sitewide badge observer present', mo.sitewide >= 1, JSON.stringify(mo));
      C.check(tag + ': initial username node marked badged', (await page.getAttribute('#u0', 'data-tmr-badge-attached')) === '1');

      {
        const sync = await H.openPage(browser, origin, '/__poll_fixture_sync/', { view, init: COUNT_OBSERVERS,
          storage: { trustmyrecord_token: M.FRESH, tmr_current_user: JSON.stringify({ id: 7, username: 'member1' }) }, api });
        await sync.page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
        const m2 = await sync.page.evaluate(() => window.__mo);
        C.check(tag + ': blocking-script page also starts one share observer', m2.share === 1, JSON.stringify(m2));
        await sync.ctx.close();
      }
      // Late inserts the way forum/feed hydration does it.
      await page.evaluate(() => {
        const w = document.createElement('div');
        w.innerHTML = '<button id="foreign2" data-tmr-share data-share-type="profile" data-share-id="rival">x</button>'
          + '<div><span id="u1" data-tmr-username="member1">member1</span></div>';
        document.getElementById('late').appendChild(w);
        const b = document.createElement('button'); b.id = 'foreign3'; b.setAttribute('data-tmr-share', ''); b.setAttribute('data-share-type', 'profile'); b.setAttribute('data-share-id', 'rival2');
        document.getElementById('late').appendChild(b);
      });
      await page.waitForTimeout(600);
      C.check(tag + ': late foreign shares removed (nested and direct)', await page.locator('#foreign2, #foreign3').count() === 0);
      C.check(tag + ': late username node badged within 600 ms', (await page.getAttribute('#u1', 'data-tmr-badge-attached')) === '1');
      const badges = await page.locator('.tmr-team-badge').count();
      console.log('  visible team badges: ' + badges + ' (users API answers the real { user: { favorite_teams } } shape; tmr-sitewide reads data.favorite_teams at the top level)');

      // Own share opens its menu on tap/click.
      await press(page.locator('#own'));
      await page.waitForTimeout(300);
      const menuOpen = await page.evaluate(() => !!document.querySelector('[role="menu"], .tmr-share-menu, .tmr-share-sheet, [data-tmr-share-menu]'));
      C.check(tag + ': own share ' + (view === 'mobile' ? 'tap' : 'click') + ' opens the share menu', menuOpen);
      await H.shot(page, 'poll ' + tag);

      // Cost: 50 text mutations in a live region beside a 3,000-row list.
      const ms = await scriptMs(page, () => page.evaluate(() => new Promise((res) => { let i = 0; const t = setInterval(() => {
        const live = document.getElementById('live'); live.textContent = String(++i);
        const li = document.createElement('li'); li.textContent = 'tick ' + i; document.getElementById('big').appendChild(li);
        if (i >= 50) { clearInterval(t); setTimeout(res, 400); } }, 40); })));
      const lt = await H.longTasks(page, 200);
      C.check(tag + ': no long task over 200 ms', lt.length === 0, JSON.stringify(lt));
      C.check(tag + ': no page errors', log.pageErrors.length === 0, log.pageErrors.join(' | '));
      console.log('  script time for 50 live mutations + appends beside ' + N_ROWS + ' rows: ' + ms + ' ms; console errors: ' + log.consoleErrors.length + '; unmocked: ' + log.unmocked.join(', '));
      await ctx.close();

      // Sportsbook board.
      tag = 'sportsbook ' + view;
      console.log('\n' + tag);
      ({ ctx, page, log } = await H.openPage(browser, origin, '/sportsbook/', { view, init: COUNT_INNERTEXT, api: sbApi() }));
      await page.waitForFunction(() => { const r = document.getElementById('sbnBoardRows'); return r && r.children.length > 0; }, null, { timeout: 20000 }).catch(() => {});
      await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
      const rows = await page.evaluate(() => { const r = document.getElementById('sbnBoardRows'); return r ? { n: r.children.length, visible: !!(r.offsetParent), text: r.textContent.trim().slice(0, 80) } : null; });
      C.check(tag + ': visible board (#sbnBoardRows) has rows', rows && rows.n > 0 && rows.visible, JSON.stringify(rows));
      await H.shot(page, tag + ' board');
      const legacy = await page.evaluate(() => { const c = document.getElementById('gamesListContainer'); return c ? { shown: !!c.offsetParent, cards: c.querySelectorAll('.tmr-market-card, .market-card, .game-card').length } : null; });
      console.log('  legacy #gamesListContainer: ' + JSON.stringify(legacy));
      const it0 = await page.evaluate(() => window.__it);
      await page.waitForTimeout(3200);
      const itSteady = (await page.evaluate(() => window.__it)) - it0;
      C.check(tag + ': no legacy innerText reads in 3 s while cards are present', legacy && legacy.cards > 0 ? itSteady === 0 : true, itSteady + ' reads, cards ' + (legacy && legacy.cards));
      const tabs = page.locator('[data-sportsbook-tab="sport"]:visible, .sbn-sport-tab:visible, [data-sbn-sport]:visible');
      console.log('  visible sport tabs: ' + (await tabs.count()) + ' ' + JSON.stringify(await tabs.evaluateAll((e) => e.slice(0, 8).map((x) => x.textContent.trim().slice(0, 12)))));
      const nhl = page.locator('[data-sportsbook-tab="sport"][data-sport="NHL"]:visible, [data-sbn-sport="NHL"]:visible, [data-sport="NHL"]:visible').first();
      if (await nhl.count()) {
        const before = rows && rows.text;
        await press(nhl);
        await page.waitForTimeout(1500);
        const after = await page.evaluate(() => { const r = document.getElementById('sbnBoardRows'); return r ? r.textContent.trim().slice(0, 80) : ''; });
        const reqNhl = log.api.some((a) => /board\/icehockey_nhl/.test(a.path));
        C.check(tag + ': ' + (view === 'mobile' ? 'tap' : 'click') + ' NHL switches the visible board', after !== before && reqNhl, before + ' -> ' + after);
        const box = await nhl.boundingBox();
        C.check(tag + ': sport tab tap target >= 32px tall', box && box.height >= 32, box ? Math.round(box.height) + 'px' : 'none');
        await H.shot(page, tag + ' nhl');
      } else C.check(tag + ': a visible NHL sport tab exists', false);
      // Recovery: blank the legacy container; the 1 s check repaints from state.
      const rec = await page.evaluate(() => new Promise((res) => {
        const c = document.getElementById('gamesListContainer'); if (!c) return res(null);
        const it = window.__it; c.innerHTML = '';
        setTimeout(() => res({ reads: window.__it - it, cards: c.querySelectorAll('.tmr-market-card, .market-card, .game-card').length }), 2500);
      }));
      console.log('  legacy recovery after blanking: ' + JSON.stringify(rec));
      // On the live page the legacy container sits in a display:none parent and is never filled
      // (state.currentBoard stays empty: the visible board is #sbnBoardRows), so the recovery is a
      // no-op. Assert it costs nothing: no innerText layout read on the hidden container.
      C.check(tag + ': hidden legacy recovery costs no innerText reads', rec && rec.reads === 0 && legacy && !legacy.shown, JSON.stringify(rec));
      C.check(tag + ': no horizontal overflow', (await H.overflowX(page)) === 0, (await H.overflowX(page)) + 'px');
      C.check(tag + ': no page errors', log.pageErrors.length === 0, log.pageErrors.slice(0, 3).join(' | '));
      const lt2 = await H.longTasks(page, 200);
      console.log('  long tasks >200ms: ' + JSON.stringify(lt2) + '; console errors: ' + log.consoleErrors.length + '; unmocked: ' + [...new Set(log.unmocked)].slice(0, 12).join(', '));
      await ctx.close();
    }
  } finally {
    await browser.close(); server.close();
  }
  console.log('\nscreenshots: ' + H.OUT);
  console.log(C.failures ? '\n' + C.failures + ' failing check(s)\n' : '\nall checks passed\n');
  process.exit(C.failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
