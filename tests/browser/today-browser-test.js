/**
 * Real-browser test for /today/ (TODAY_MEMBER_AUTH_20261130) at desktop 1366x768
 * and mobile 390x844 (touch). Headless Chromium, real page, real scripts, API
 * mocked with live-captured public fixtures and member replies built from the
 * backend route shapes (routes/polls.js user_answer, middleware/auth.js 401s,
 * routes/auth.js /refresh -> { accessToken }).
 *
 *   NODE_PATH=<dir with playwright> node tests/browser/today-browser-test.js
 */
'use strict';
const H = require('./lib/browser-harness');
const V = require('./lib/visual-checks');
const { measure } = require('./lib/contrast');
const DARK_TD = ['rgb(219, 230, 247)'];

const NOW_S = Math.floor(Date.now() / 1000);
const FRESH = H.jwt(NOW_S + 3600);
const EXPIRED = H.jwt(NOW_S - 600);
const REFRESH = 'refresh-token-valid';

function memberFeatured() {
  const f = H.fixture('polls_featured.json');
  f.game.questions.forEach((q) => {
    q.user_answer = { option_id: q.options && q.options[0] ? q.options[0].id : null, numeric_value: q.options && q.options[0] ? null : 50, confidence_level: null, points_earned: 100, rarity_mult: 1 };
  });
  f.featured.user_answered = true;
  f.featured.user_answered_count = f.game.questions.length;
  return f;
}
function memberLeaderboard() {
  const l = H.fixture('polls_leaderboard_limit_25.json');
  l.you = Object.assign({}, l.leaderboard[0], { rank: 31, user_id: 7, id: 7, username: 'member1', display_name: 'Member One', total_points: 120, polls_entered: 2 });
  return l;
}

/* opts.refreshStatus: force /auth/refresh to fail with that status. */
function makeApi(opts) {
  const o = opts || {};
  return async (method, p, search, headers, body) => {
    const auth = headers.authorization || '';
    const valid = auth === 'Bearer ' + FRESH;
    const optional = p === '/api/polls/featured' || p === '/api/polls/leaderboard' || /^\/api\/polls\/\d+\/game$/.test(p);
    if (auth && !valid && !optional) return { status: 401, body: { error: 'Invalid or expired token' } };
    const needAuth = () => (valid ? null : { status: 401, body: { error: 'Access token required' } });
    if (p === '/api/health') return { status: 200, body: H.health() };
    if (p.indexOf('/api/games/board/') === 0) return { status: 200, body: H.board(p.split('/').pop()) };
    if (p === '/api/polls/featured') return { status: 200, body: valid ? memberFeatured() : H.fixture('polls_featured.json') };
    if (p === '/api/polls/leaderboard') return { status: 200, body: valid ? memberLeaderboard() : H.fixture('polls_leaderboard_limit_25.json') };
    if (p === '/api/trivia/v2/categories') return { status: 200, body: H.fixture('trivia_v2_categories.json') };
    if (p === '/api/forum/stats') return { status: 200, body: H.fixture('forum_stats.json') };
    if (p === '/api/auth/refresh') {
      if (o.refreshStatus) return { status: o.refreshStatus, body: { error: o.refreshStatus === 500 ? 'Token refresh failed' : 'Invalid refresh token' } };
      if (!body || body.refreshToken !== REFRESH) return { status: 401, body: { error: 'Refresh token required' } };
      return { status: 200, body: { accessToken: FRESH } };
    }
    if (p === '/api/auth/me') return needAuth() || { status: 200, body: { user: { id: 7, username: 'member1', display_name: 'Member One', email: 'm1@example.test' } } };
    if (p === '/api/trivia/v2/me/stats') return needAuth() || { status: 200, body: { stats: { career_points: 340, current_streak: 2, best_streak: 5, accuracy: 61.5, best_game_score: 900, games_played: 7 } } };
    if (p === '/api/picks/activation-status') return needAuth() || { status: 200, body: { userId: 7, pickCount: 4, hasPicks: true, firstPickAt: '2026-11-02T18:00:00Z' } };
    return null;
  };
}

const CASES = [
  { name: 'anonymous', storage: {}, api: {} },
  { name: 'member', storage: { trustmyrecord_token: FRESH }, api: {} },
  { name: 'expired-refreshed', storage: { trustmyrecord_token: EXPIRED, trustmyrecord_refresh_token: REFRESH }, api: {} },
  { name: 'session-lost-401', storage: { trustmyrecord_token: EXPIRED, trustmyrecord_refresh_token: 'stale' }, api: { refreshStatus: 401 } },
  { name: 'session-lost-403', storage: { trustmyrecord_token: EXPIRED, trustmyrecord_refresh_token: 'stale' }, api: { refreshStatus: 403 } },
  { name: 'refresh-500', storage: { trustmyrecord_token: EXPIRED, trustmyrecord_refresh_token: REFRESH }, api: { refreshStatus: 500 } },
];

const text = (page, id) => page.evaluate((i) => { const e = document.getElementById(i); return e ? e.textContent.trim() : null; }, id);

(async () => {
  const C = H.checker();
  const { server, origin } = await H.startServer();
  const browser = await H.launch();
  const summary = [];
  try {
    for (const view of ['desktop', 'mobile']) {
      for (const c of CASES) {
        const tag = 'today ' + view + ' ' + c.name;
        console.log('\n' + tag);
        const { ctx, page, log } = await H.openPage(browser, origin, '/today/', { view, storage: c.storage, api: makeApi(c.api) });
        // Settle: quiz chip leaves its loading text and the network goes quiet.
        await page.waitForFunction(() => { const e = document.getElementById('tdPollChip'); return e && e.textContent.trim() && !/load/i.test(e.textContent); }, null, { timeout: 15000 }).catch(() => {});
        await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
        const poll = await text(page, 'tdPollChip');
        const stand = await text(page, 'tdStandChip');
        const authed = log.api.filter((a) => a.authed).map((a) => a.path);
        const gameReq = log.api.filter((a) => /^\/api\/polls\/\d+\/game$/.test(a.path)).length;

        if (c.name === 'anonymous') {
          C.check(tag + ': no request carries Authorization', authed.length === 0, authed.join(','));
          C.check(tag + ': no "session expired" for a visitor', !/session expired/i.test(await text(page, 'tdSub') + await text(page, 'tdPollNote')));
        } else if (c.name === 'member' || c.name === 'expired-refreshed') {
          C.check(tag + ': quiz chip "Answered"', poll === 'Answered', poll);
          C.check(tag + ': standings chip "You are #31"', stand === 'You are #31', stand);
          C.check(tag + ': own standings row listed', await page.locator('#tdStandList .td-lbrow.me').count() > 0);
          C.check(tag + ': name loads', (await text(page, 'tdWhoName')) === 'Member One', await text(page, 'tdWhoName'));
          C.check(tag + ': featured + leaderboard sent with token', log.api.some((a) => a.path === '/api/polls/featured' && a.authed) && log.api.some((a) => a.path === '/api/polls/leaderboard' && a.authed));
          if (c.name === 'expired-refreshed') C.check(tag + ': refresh attempted', log.api.some((a) => a.path === '/api/auth/refresh'));
        } else if (/session-lost/.test(c.name)) {
          C.check(tag + ': chips say sign in, never "Closed" or a rank', /sign in/i.test(poll) && /sign in/i.test(stand) && !/Closed/.test(poll) && !/ranked/.test(stand), poll + ' / ' + stand);
          C.check(tag + ': quiz note says session expired', /session expired/i.test(await text(page, 'tdPollNote')), await text(page, 'tdPollNote'));
          C.check(tag + ': subtitle says session expired after the board renders', /session expired/i.test(await text(page, 'tdSub')), await text(page, 'tdSub'));
        } else if (c.name === 'refresh-500') {
          C.check(tag + ': chips say Retry', poll === 'Retry' && stand === 'Retry', poll + ' / ' + stand);
          C.check(tag + ': no "session expired" on a server error', !/session expired/i.test(await text(page, 'tdPollNote') + await text(page, 'tdSub')));
        }
        C.check(tag + ': no duplicate /api/polls/{id}/game request', gameReq === 0, String(gameReq));
        const ox = await H.overflowX(page);
        C.check(tag + ': no horizontal overflow', ox === 0, ox + 'px');
        C.check(tag + ': no page errors', log.pageErrors.length === 0, log.pageErrors.join(' | '));
        const lt = await H.longTasks(page, 200);
        // MEMBER_UI_ROUND2_20261130 (f): an empty quiz question list takes no room in any state (it held a 132px blank band).
        const qlist = await page.evaluate(() => { const e = document.getElementById('tdPollList'); return e ? { kids: e.children.length, h: Math.round(e.getBoundingClientRect().height) } : null; });
        C.check(tag + ': empty quiz list collapses', !qlist || qlist.kids > 0 || qlist.h <= 1, JSON.stringify(qlist));
        const file = await H.shot(page, tag);

        // Real interaction: the quiz CTA in the session-lost state goes to /login/ (tap on mobile).
        if (c.name === 'session-lost-401') {
          const cta = page.locator('#tdPollCta');
          await cta.scrollIntoViewIfNeeded();
          const box = await cta.boundingBox();
          C.check(tag + ': CTA tap target at least 40px tall', box && box.height >= 40, box ? Math.round(box.height) + 'px' : 'none');
          await Promise.all([page.waitForURL(/\/login\//, { timeout: 8000 }).catch(() => {}), view === 'mobile' ? cta.tap() : cta.click()]);
          C.check(tag + ': CTA ' + (view === 'mobile' ? 'tap' : 'click') + ' opens /login/', /\/login\//.test(page.url()), page.url());
        }
        summary.push({ tag, poll, stand, longTasks: lt, consoleErrors: log.consoleErrors.length, unmocked: log.unmocked, shot: file });
        console.log('  long tasks >200ms: ' + JSON.stringify(lt) + '; console errors: ' + log.consoleErrors.length + (log.consoleErrors.length ? ' [' + log.consoleErrors.slice(0, 3).join(' | ') + ']' : '') + '; unmocked: ' + log.unmocked.join(', '));
        await ctx.close();
      }
    }

    /* MEMBER_UI_ROUND3_20261130: the navy welcome counts were a race. tmr-aplus.js inkfix() lifts dark
       text only at boot, +1.5 s and +4 s; renderSummary() rebuilds #tdSub with fresh <b> nodes whenever
       /api/auth/me or the board lands, and those take .td-sub b{color:var(--ink)} (navy). A fast mock
       always rendered before the 1.5 s pass, so the round 2 check passed with or without the fix.
       Force the bad order: hold /api/auth/me until after the last inkfix pass, so only CSS can colour it. */
    for (const view of ['laptop', 'mobile']) {
      const tag = 'today ' + view + ' dark late counts';
      console.log('\n' + tag);
      const base = makeApi({});
      const api = async (m, p, q, h, b) => { if (p === '/api/auth/me') await new Promise((r) => setTimeout(r, 5200)); return base(m, p, q, h, b); };
      const { ctx, page } = await H.openPage(browser, origin, '/today/', { view, colorScheme: 'dark', storage: { trustmyrecord_token: FRESH }, api });
      await page.waitForFunction(() => /Member One/.test((document.getElementById('tdSub') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(300);
      const st = await page.evaluate(() => [].map.call(document.querySelectorAll('#tdSub b'), (b) => ({ t: b.textContent, inked: b.classList.contains('aplus-inkfix'), c: getComputedStyle(b).webkitTextFillColor || getComputedStyle(b).color })));
      C.check(tag + ': counts rendered after the last inkfix pass (order forced)', st.length > 0 && st.every((s) => !s.inked), JSON.stringify(st));
      const r = await V.pixelContrast(page, '#tdSub b');
      C.check(tag + ': #tdSub b contrast >= 4.5', r.ratio >= 4.5, r.ratio + ' ' + r.where + ' ' + JSON.stringify(st.map((s) => s.c)));
      await H.shot(page, 'r3 ' + tag);
      await ctx.close();
    }

    // MEMBER_UI_ROUND2_20261130: layout and contrast the reviewer measured, at 1280 and 390, dark and light.
    for (const view of ['laptop', 'mobile']) {
      for (const theme of ['dark', 'light']) {
        const tag = 'today ' + view + ' ' + theme + ' visual';
        console.log('\n' + tag);
        const base = makeApi({});
        const api = theme === 'light' ? async (m, p, q, h, b) => (p === '/api/account/appearance' ? { status: 200, body: { theme: 'light' } } : base(m, p, q, h, b)) : base;
        const storage = Object.assign({ trustmyrecord_token: FRESH }, theme === 'light' ? { tmr_theme: 'light' } : {});
        const { ctx, page } = await H.openPage(browser, origin, '/today/', { view, colorScheme: theme, storage, api });
        await page.waitForFunction(() => { const e = document.getElementById('tdPollChip'); return e && e.textContent.trim() && !/load/i.test(e.textContent); }, null, { timeout: 15000 }).catch(() => {});
        await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
        await page.evaluate(() => document.fonts && document.fonts.ready);
        C.check(tag + ': theme applied', ((await page.getAttribute('html', 'data-tmr-theme')) === 'light') === (theme === 'light'));
        // (a) a card title never runs under its status chip ("Community" vs "Unavailable").
        const ov = (await V.textOverlap(page, '.td-card-head', 'h2', '.td-chip')).filter((r) => r.area > 0);
        C.check(tag + ': card titles clear of their chips', ov.length === 0, JSON.stringify(ov));
        // (d) "Playing MLB tonight?" line and its link; (f) hero stat labels and the crumb bar.
        for (const sel of ['#tdSub b', 'p.tmr-mlbx', 'p.tmr-mlbx a', '.td-stat.is-gold span', '.td-stat.is-green span', '.td-stat.is-brand span',
          '.td-main .tmrlh-crumbs .tmrlh-home > span:not(.tmrlh-home-mark)', '.td-main .tmrlh-crumbs .tmrlh-home-mark']) {
          const r = await V.pixelContrast(page, sel);
          C.check(tag + ': ' + sel + ' contrast >= 4.5', r.ratio >= 4.5, r.ratio + ' ' + r.where);
        }
        // MEMBER_FIX2_20261201 (review2 #6): light muted and gold text meets AA on every surface it sits on;
        // dark keeps its colours.
        {
          const rows = await measure(page, '.td-big span, .td-foot-note, .td-chip.warn, .td-chip.warn *');
          const bad = rows.filter((r) => r.ratio < r.need);
          C.check(tag + ': muted and gold text found', rows.length > 0, rows.length + ' rows');
          if (theme === 'light') C.check(tag + ': muted and gold text meets AA', bad.length === 0, bad.slice(0, 4).map((r) => r.ratio + ' ' + r.fg + ' on ' + r.bg + ' ' + r.text.slice(0, 20)).join(' | '));
          else C.check(tag + ': dark muted and gold colours unchanged', rows.every((r) => DARK_TD.indexOf(r.fg) !== -1), Array.from(new Set(rows.map((r) => r.fg))).join(' | '));
        }
        // (f) an empty quiz question list takes no room (it held a 132px blank band).
        const ql = await page.evaluate(() => { const e = document.getElementById('tdPollList'); return e ? { kids: e.children.length, h: Math.round(e.getBoundingClientRect().height) } : null; });
        C.check(tag + ': empty quiz list collapses', !ql || ql.kids > 0 || ql.h <= 1, JSON.stringify(ql));
        await H.shot(page, 'r2 ' + tag);
        await page.evaluate(() => { const e = document.getElementById('tdModCommunity'); if (e) e.scrollIntoView({ block: 'center' }); }); await page.waitForTimeout(400);
        await H.shot(page, 'r2 ' + tag + ' community');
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
