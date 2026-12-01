/**
 * TODAY_MEMBER_AUTH_20261130 -- /today/ must read the MEMBER's view of the quiz,
 * the standings and their own data, and must survive an expired access token.
 *
 *  1. /api/polls/featured is optionalAuth on the backend: anonymous calls are
 *     served from a viewer-less cache. Fetched without the token, a member who
 *     answered a finished quiz was told "Closed".
 *  2. /api/polls/leaderboard returns the viewer's own row as `you` only when a
 *     token is sent. Without it a member outside the returned rows never saw
 *     their rank.
 *  3. Access tokens live 60 minutes. Today attached the raw stored token with
 *     no refresh, so after an hour every member module failed silently. It now
 *     goes through TMRSession.authFetch, resolved at call time (tmr-session.js
 *     loads AFTER today-card.js on the page).
 *  4. /api/polls/featured already returns the viewer's game (top-level `game`,
 *     beside `featured`); the second /api/polls/{id}/game request was a duplicate.
 *  6. optionalAuth serves a dead token the ANONYMOUS reply with 200, so a member
 *     whose session was lost (refresh rejected or down) was shown "Closed" and
 *     "25 ranked" with no hint. They now get a "session expired, sign in" state.
 *  5. today/index.html linked the same Google Fonts stylesheet twice.
 *
 * jsdom, the real today/index.html markup, the real today-card.js and
 * tmr-session.js, and a fake API. No network.
 *
 *   node tests/today-member-auth-test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const HTML = read('today/index.html');
const TODAY_JS = read('static/js/today-card.js');
const SESSION_JS = read('static/js/tmr-session.js');

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/=+$/, '');
const jwt = (expSec) => b64({ alg: 'HS256' }) + '.' + b64({ id: 7, exp: expSec }) + '.sig';
const NOW_S = Math.floor(Date.now() / 1000);
const FRESH = jwt(NOW_S + 3600);
const EXPIRED = jwt(NOW_S - 600);
const REFRESH = 'refresh-token-valid';

const QUESTIONS = [
  { title: 'Lions moneyline', base_points: 10, voting_deadline: '2026-11-30T21:00:00Z', user_answer: 'DET' },
  { title: 'Total points', base_points: 10, voting_deadline: '2026-11-30T21:00:00Z', user_answer: 'over' },
];

/* Fake backend: mirrors the real auth rules (backend origin/master):
 *  - optionalAuth (/polls/featured, /polls/leaderboard, /polls/:id/game at
 *    routes/polls.js:1929): a bad or expired token is IGNORED and the anonymous
 *    reply is served with 200 (middleware/auth.js:105-106).
 *  - authenticateToken (/auth/me): a bad token gets 401.
 *  - /polls/featured replies { featured, game } with `game` at the TOP level
 *    (routes/polls.js), not inside `featured`.
 *  opts.refreshStatus forces /auth/refresh to fail with that status.
 *  opts.boardDelayMs lists NFL as upcoming in /health and answers the NFL board
 *  that many ms late, so the board renders AFTER the quiz and session states. */
function makeApi(opts) {
  const o = opts || {};
  const calls = [];
  let current = o.access;
  async function fetchStub(url, init) {
    init = init || {};
    const u = new URL(url);
    const p = u.pathname;
    const h = init.headers || {};
    const auth = h.Authorization || h.authorization || '';
    const valid = auth === 'Bearer ' + FRESH;
    calls.push({ path: p, authed: !!auth, valid, method: init.method || 'GET' });
    const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, headers: { get: () => null } });
    const optional = p === '/api/polls/featured' || p === '/api/polls/leaderboard' || /^\/api\/polls\/\d+\/game$/.test(p);
    if (auth && !valid && !optional) return json(401, { error: 'Invalid or expired token' });
    switch (p) {
      case '/api/health': return json(200, { timestamp: '2026-11-30T23:00:00Z', sports: [],
        games: o.boardDelayMs ? { americanfootball_nfl: { upcoming: 1 } } : {} });
      case '/api/games/board/americanfootball_nfl':
        await new Promise((r) => setTimeout(r, o.boardDelayMs || 0));
        return json(200, { games: [{ home_team: 'Detroit Lions', away_team: 'Chicago Bears', commence_time: '2026-12-01T01:20:00Z' }] });
      case '/api/auth/refresh': {
        const body = JSON.parse(init.body || '{}');
        if (o.refreshStatus) return json(o.refreshStatus, {});
        if (body.refreshToken !== REFRESH) return json(401, {});
        current = FRESH; return json(200, { accessToken: FRESH });
      }
      case '/api/polls/featured': return json(200, { featured: {
        id: 1415, title: 'NFL Game Day Challenge', status: 'resolved',
        questions_open: 0, questions_open_unanswered: 0, question_count: 2, total_questions: 2,
        total_players: 2, user_answered: valid, user_answered_count: valid ? 2 : 0,
      }, game: { questions: valid ? QUESTIONS : QUESTIONS.map((q) => Object.assign({}, q, { user_answer: null })) } });
      case '/api/polls/1415/game':   // optionalAuth: anonymous questions (no user_answer) without a valid token
        return json(200, { questions: valid ? QUESTIONS : QUESTIONS.map((q) => Object.assign({}, q, { user_answer: null })) });
      case '/api/polls/leaderboard': {
        const rows = [];
        for (let i = 1; i <= 25; i++) rows.push({ rank: i, username: 'u' + i, total_points: 500 - i, polls_entered: 3 });
        return json(200, { leaderboard: rows, you: valid ? { rank: 31, username: 'member1', total_points: 120, polls_entered: 2, prediction_accuracy: 50 } : null });
      }
      case '/api/auth/me':
        if (!valid) return json(401, { error: 'Access token required' });
        return json(200, { user: { username: 'member1', display_name: 'Member One' } });
      default:
        return json(404, {});
    }
  }
  return { fetchStub, calls, token: () => current };
}

async function boot(opts) {
  const api = makeApi(opts);
  const dom = new JSDOM(HTML, { url: 'https://trustmyrecord.com/today/', runScripts: 'outside-only' });
  const w = dom.window;
  w.localStorage.setItem('trustmyrecord_token', opts.access);
  if (opts.refresh) w.localStorage.setItem('trustmyrecord_refresh_token', opts.refresh);
  w.fetch = api.fetchStub;
  // Same order and timing as the page: today-card.js parses first, then tmr-session.js,
  // and today-card's start() runs on DOMContentLoaded, which jsdom fires itself
  // on a later task, after both scripts below have run.
  Object.defineProperty(w.document, 'readyState', { configurable: true, get: () => 'loading' });
  w.eval(TODAY_JS);
  w.eval(SESSION_JS);
  for (let i = 0; i < 40 + Math.ceil((opts.boardDelayMs || 0) / 5); i++) await new Promise((r) => setTimeout(r, 5));
  return { w, $: (id) => w.document.getElementById(id), api };
}

let failures = 0;
async function check(name, fn) {
  try { await fn(); console.log('  ok   ' + name); }
  catch (e) { failures++; console.error('  FAIL ' + name + '\n       ' + e.message); }
}

(async () => {
  console.log('\ntoday member auth gate');

  await check('featured quiz is fetched with the member token: a member who played a finished quiz sees "Answered", not "Closed"', async () => {
    const { $, api, w } = await boot({ access: FRESH });
    const f = api.calls.find((c) => c.path === '/api/polls/featured');
    assert.ok(f, 'no /api/polls/featured request');
    assert.strictEqual($('tdPollChip').textContent.trim(), 'Answered', 'quiz chip reads "' + $('tdPollChip').textContent.trim() + '"');
    assert.ok(f.authed, '/api/polls/featured was sent without the Authorization header');
    assert.ok(/2 of 2 answered/.test($('tdPollBarCap').textContent), 'progress caption: ' + $('tdPollBarCap').textContent);
    w.close();
  });

  await check('standings are fetched with the member token and show their own rank from `you`', async () => {
    const { $, api, w } = await boot({ access: FRESH });
    const lb = api.calls.find((c) => c.path === '/api/polls/leaderboard');
    assert.strictEqual($('tdStandChip').textContent.trim(), 'You are #31', 'standings chip reads "' + $('tdStandChip').textContent.trim() + '"');
    assert.ok(lb && lb.authed, '/api/polls/leaderboard was sent without the Authorization header');
    assert.ok($('tdStandList').querySelector('.td-lbrow.me'), 'own row not listed');
    w.close();
  });

  await check('a signed-out visitor never sends a token and the public calls stay anonymous', async () => {
    const { api, w } = await boot({ access: '' });
    assert.ok(api.calls.every((c) => !c.authed), 'a request carried Authorization with no session');
    w.close();
  });

  await check('an expired access token is refreshed: Your name loads, no member call is left on a 401', async () => {
    const { $, api, w } = await boot({ access: EXPIRED, refresh: REFRESH });
    assert.strictEqual($('tdWhoName').textContent.trim(), 'Member One', 'Your name did not load after the access token expired (reads "' + $('tdWhoName').textContent.trim() + '")');
    assert.ok(api.calls.some((c) => c.path === '/api/auth/refresh'), 'no refresh was attempted');
    assert.strictEqual($('tdPollChip').textContent.trim(), 'Answered');
    w.close();
  });

  for (const [label, o] of [
    ['expired token, refresh token rejected (401)', { access: EXPIRED, refresh: REFRESH, refreshStatus: 401 }],
    ['revoked token, refresh token rejected (401)', { access: jwt(NOW_S + 3600).replace('.sig', '.bad'), refresh: REFRESH, refreshStatus: 401 }],
  ]) {
    await check('session lost (' + label + '): quiz and standings say "sign in", never a silent "Closed" and no rank', async () => {
      const { $, w } = await boot(o);
      const poll = $('tdPollChip').textContent.trim(), stand = $('tdStandChip').textContent.trim();
      assert.ok(!/Closed/.test(poll), 'quiz chip reads "' + poll + '" for a member whose session was lost');
      assert.ok(!/ranked/.test(stand), 'standings chip reads "' + stand + '" for a member whose session was lost');
      assert.ok(/sign in/i.test(poll) && /sign in/i.test(stand), 'chips: "' + poll + '" / "' + stand + '"');
      assert.ok(/session expired/i.test($('tdPollNote').textContent), 'quiz note: ' + $('tdPollNote').textContent);
      assert.ok(/\/login\//.test($('tdPollCta').getAttribute('href') || ''), 'quiz CTA does not go to /login/');
      w.close();
    });
  }

  for (const st of [500, 503]) {
    await check('refresh server error (' + st + '): Retry state, never "session expired" and never a silent "Closed" / rank', async () => {
      const { $, w } = await boot({ access: EXPIRED, refresh: REFRESH, refreshStatus: st });
      const poll = $('tdPollChip').textContent.trim(), stand = $('tdStandChip').textContent.trim();
      assert.strictEqual(poll, 'Retry', 'quiz chip reads "' + poll + '"');
      assert.strictEqual(stand, 'Retry', 'standings chip reads "' + stand + '"');
      for (const id of ['tdPollNote', 'tdStandNote', 'tdSub']) {
        assert.ok(!/session expired/i.test($(id).textContent), id + ' says the session expired: ' + $(id).textContent);
      }
      assert.strictEqual($('tdPollCta').textContent.trim(), 'Retry', 'quiz CTA: ' + $('tdPollCta').textContent.trim());
      assert.ok(!/\/login\//.test($('tdPollCta').getAttribute('href') || ''), 'quiz CTA sends a member with a live refresh token to /login/');
      w.close();
    });
  }

  await check('a board that renders after the expired state does not overwrite the "session expired" subtitle', async () => {
    const { $, api, w } = await boot({ access: EXPIRED, refresh: REFRESH, refreshStatus: 401, boardDelayMs: 150 });
    assert.ok(api.calls.some((c) => c.path === '/api/games/board/americanfootball_nfl'), 'the board was never requested');
    assert.ok(/game/i.test($('tdBoardList').textContent) || $('tdBoardList').children.length > 0, 'the board never rendered');
    assert.ok(/session expired/i.test($('tdSub').textContent), 'tdSub reads "' + $('tdSub').textContent + '"');
    w.close();
  });

  await check('the quiz questions come from the featured payload: one quiz request, preview still rendered', async () => {
    const { $, api, w } = await boot({ access: FRESH });
    const game = api.calls.filter((c) => /^\/api\/polls\/\d+\/game$/.test(c.path));
    assert.strictEqual(game.length, 0, 'duplicate /api/polls/{id}/game request');
    const rows = $('tdPollList').querySelectorAll('li');
    assert.strictEqual(rows.length, 2, 'preview rows');
    assert.ok(/Lions moneyline/.test($('tdPollList').textContent));
    w.close();
  });

  await check('today/index.html links each Google Fonts stylesheet once', async () => {
    const hrefs = [...HTML.matchAll(/<link[^>]+href="(https:\/\/fonts\.googleapis\.com\/css2\?[^"]+)"/g)].map((m) => m[1]);
    const dup = hrefs.filter((h, i) => hrefs.indexOf(h) !== i);
    assert.deepStrictEqual(dup, [], 'duplicate font link: ' + dup.join(', '));
  });

  console.log(failures ? '\n' + failures + ' failing check(s)\n' : '\nall checks passed\n');
  process.exit(failures ? 1 : 0);
})();
