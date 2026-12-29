/**
 * WIN_STREAKS_20261225 -- the winning streak card, the phone strip and the full board. The whole shipped page runs in
 * jsdom against a pretend server. No network.
 *
 *   node tests/root-zoo-streaks-client-test.js
 */
const assert = require('assert'), fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const html = read('root-zoo/index.html'), zoo = read('root-zoo/zoo.js');
const body = html.slice(html.indexOf('<body'), html.indexOf('</body>')).replace(/<script[\s\S]*?<\/script>/g, '');
const settle = (ms = 25) => new Promise((r) => setTimeout(r, ms));
const now = new Date().toISOString(), EVIL = '<img src=x onerror=alert(1)>';
const G = (id, o = {}) => ({ id, league: 'NFL', away: { team: 'Green Bay Packers', label: 'Green Bay Packers' }, home: { team: 'Chicago Bears', label: 'Chicago Bears' }, starts_at: now, status: 'upcoming', away_score: null, home_score: null, picks: 1, results: 0, posts: 2, activity: 3, ...o });
const post = (id, o = {}) => ({ id, user_id: 5, username: 'pat', display_name: 'Pat', body: 'post ' + id, content: 'post ' + id, post_type: 'text', created_at: now, comments_count: 0, likes_count: 0, mentions: [], ...o });
const pick = (id, status) => ({ id, text: 'Green Bay Packers -3.5', league: 'NFL', matchup: 'Green Bay Packers at Chicago Bears', odds: -110, status, likes_count: 0, comments_count: 0, can_react: status === 'open' });
const day = (user_id, picks, o) => ({ user_id, day: '2026-12-25', username: 'u' + user_id, display_name: 'U' + user_id, entered: picks.length, open: 0, won: 0, lost: 0, push: 0, record: null, picks, ...o });
const slate = (o = {}) => ({ date: '2026-12-25', me: { wins: 0, losses: 0, pushes: 0, streak: 0 }, games: [{ id: 'odds:1', sport: 'NFL', away_team: 'Green Bay Packers', home_team: 'Chicago Bears', starts_at: now, winner: null, locked: false, my_call: null, total: 0, away_pct: null, home_pct: null, result: null,
  spread: { away: -3.5, home: 3.5, total: 10, away_pct: 60, home_pct: 40, my_call: null, my_line: null, my_call_at: null, result: null }, totals: { line: 46.5, total: 4, over_pct: 75, under_pct: 25, my_call: null, my_line: null, my_call_at: null, result: null }, ...o }] });

async function open({ member = true, url = '', answers = {} } = {}) {
  const dom = new JSDOM('<!doctype html>' + body, { runScripts: 'outside-only', url: 'https://trustmyrecord.com/root-zoo/' + url, pretendToBeVisual: true }), w = dom.window;
  const table = { '/root-zoo/games': { games: [G('nfl1'), G('nba1', { league: 'NBA', status: 'final', away: { team: 'Boston Celtics', label: 'Boston Celtics' }, home: { team: 'New York Knicks', label: 'New York Knicks' }, away_score: 101, home_score: 99, activity: 0 })] },
    '/root-zoo/game?': { game: G('nfl1') }, '/root-zoo/pick-activity': { items: [], more: false }, '/root-zoo/daily-pickem': slate(), '/root-zoo/top-results': { items: [] }, '/root-zoo/site-activity': { polls: [] }, '/root-zoo/suggested-members': { members: [], following: 9 }, '/root-zoo/teams': { teams: [] },
    '/feed/mention-search': { members: [{ id: 2, username: 'big_mike', display_name: EVIL, avatar_url: null }, { id: 3, username: 'bigsal', display_name: 'Sal', avatar_url: null }] }, '/root-zoo?': { items: [], more: false }, ...answers };
  w.calls = [];
  const P = w.HTMLElement.prototype; P.scrollIntoView = () => {}; w.scrollTo = () => {}; w.CSS = { escape: (s) => s.replace(/["\\]/g, '\\$&') }; w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); }; w.HTMLDialogElement.prototype.close = function () { if (this.hasAttribute('open')) { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); } };
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }; w.AbortSignal.timeout ||= () => new w.AbortController().signal;
  w.CONFIG = { api: { baseUrl: 'https://api.test/api' } }; w.errors = []; w.console.error = (...a) => w.errors.push(a.join(' '));
  w.auth = { currentUser: member ? { id: 1 } : null };
  w.api = { baseUrl: 'https://api.test/api', ready: Promise.resolve(), isLoggedIn: () => member, getCurrentUser: async () => ({ user: { id: 1, username: 'dana', favorite_teams: [] } }),
    request: async (p, o) => { w.calls.push([p, o?.method || 'GET', o?.body]); const k = Object.keys(table).sort((a, b) => b.length - a.length).find((k) => p.startsWith(k)); if (!k) return {}; const v = table[k]; return JSON.parse(JSON.stringify(typeof v === 'function' ? await v(p, o) : v)); } };
  w.eval(read('static/js/tmr-team-logo-catalog.js')); w.eval(read('static/js/tmr-team-logo.js')); w.eval(read('root-zoo/receipt.js')); w.eval(read('static/js/feed-comments.js'));
  w.eval(read('root-zoo/zoo-polls.js')); w.eval(read('root-zoo/zoo-trivia.js')); w.eval(read('root-zoo/zoo-chat.js')); w.eval(zoo); await settle(60);
  w.q = (s) => w.document.querySelector(s); w.all = (s) => [...w.document.querySelectorAll(s)];
  w.tap = async (s) => { const b = typeof s === 'string' ? w.q(s) : s; assert.ok(b, 'missing ' + s); b.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); await settle(); };
  w.type = async (box, text) => { box.focus(); box.value = text; box.setSelectionRange(text.length, text.length); box.dispatchEvent(new w.Event('input', { bubbles: true })); await settle(190); };
  w.key = (box, key) => { const e = new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }); box.dispatchEvent(e); return e; };
  return w;
}
const P = (id, o = {}) => ({ user_id: id, username: 'u' + id, display_name: 'U' + id, current_streak: 7, current_from: '2026-12-10T20:00:00Z', best_streak: 9, best_from: '2026-11-01T20:00:00Z', best_to: '2026-11-20T20:00:00Z', won: 20, lost: 11, push: 1, net_units: 7.25, win_pct: 64.5, ...o });
const RULES = 'Spreads and totals at -135 or better, moneylines at -125 or better.';
const board = (rows) => (p) => ({ sport: 'all', market: 'all', mode: 'current', rules: RULES, items: typeof rows === 'function' ? rows(new URLSearchParams(p.split('?')[1])) : rows });
const asked = (w) => w.calls.filter(([p]) => p.startsWith('/root-zoo/streaks')).map(([p]) => p);
let n = 0; const check = async (name, fn) => { await fn(); n++; console.log('ok - ' + name); };
(async () => {
  await check('the card shows leaders, units beside the record, and a longer best run', async () => {
    const w = await open({ answers: { '/root-zoo/streaks': board([P(1), P(2, { current_streak: 1, best_streak: 1, won: 1, lost: 0, push: 0, net_units: 0.91 }), P(3, { display_name: EVIL, current_streak: 3, best_streak: 3, net_units: 1.2 }), P(6, { current_streak: 4, net_units: -87.4 }), P(7, { current_streak: 3, net_units: 0 })]) } });
    const c = w.q('#right .streaks'), a = [...c.querySelectorAll('a')]; assert.strictEqual(a.length, 3);
    assert.match(a[0].textContent, /U1.*7W.*\+7\.25u · 20–11–1 · Best: 9W/); assert.strictEqual(a[0].getAttribute('href'), '/profile/?user=u1');
    assert.match(a[1].textContent, /1W.*\+0\.91u · 1–0$/); assert.match(a[2].textContent, /\+1\.20u/); assert.doesNotMatch(c.textContent, /U6|U7|−/); assert.ok(!w.q('img[src=x]'));
    assert.ok(!w.q('.streakstrip')); assert.ok(w.q('#right .streaks [data-a="streaks"]')); assert.deepStrictEqual(asked(w), ['/root-zoo/streaks?winners=1&limit=5']);
  });
  await check('with no active run of two, the card shows the longest streaks ever and opens that board', async () => {
    const w = await open({ answers: { '/root-zoo/streaks': board((q) => q.get('mode') === 'best' ? [P(4, { current_streak: 0, current_from: null })] : [P(5, { current_streak: 1 })]) } });
    assert.match(w.q('#right .streaks').textContent, /Longest verified win streaks.*U4.*9W/); assert.ok(!/U5/.test(w.q('#right .streaks').textContent));
    await w.tap('#right .streaks [data-a=streaks]'); assert.match(w.location.search, /mode=best/); assert.match(w.q('.streakboard li').textContent, /9W/);
  });
  await check('no streaks at all, or a failed request, leaves nothing behind and the feed still loads', async () => {
    for (const a of [board([]), () => { throw new Error('down'); }]) { const w = await open({ answers: { '/root-zoo/streaks': a, '/root-zoo?': { items: [post(1)], more: false } } }); assert.ok(!w.q('.streaks')); assert.ok(w.q('#post-1')); }
  });
  await check('the full board: rules line, filters, address, keyboard place, and Main feed leaves it', async () => {
    const w = await open({ answers: { '/root-zoo/streaks': board([P(1), P(2)]) } }); await w.tap('#right .streaks [data-a="streaks"]');
    assert.strictEqual(w.location.search, '?board=streaks'); assert.match(w.q('.rules').textContent, /-135 or better, moneylines at -125 or better/); assert.ok(!w.q('.streaks'));
    const li = w.all('.streakboard li'); assert.strictEqual(li.length, 2); assert.ok(li[0].classList.contains('me')); assert.ok(!li[1].classList.contains('me'));
    assert.match(li[1].textContent, /^2U2\+7\.25u · 20–11–1 · 65% winsSince Dec 10 · Best: 9W \(Nov 1 to Nov 20\).*7WShare streak$/);
    w.q('[data-v="sport:NFL"]').focus(); await w.tap('[data-v="sport:NFL"]'); await w.tap('[data-v="market:total"]'); await w.tap('[data-v="mode:best"]');
    assert.match(asked(w).at(-1), /mode=best&sport=NFL&market=total/); assert.strictEqual(w.location.search, '?board=streaks&mode=best&sport=NFL&market=total');
    assert.deepStrictEqual(w.all('.streakhead [aria-pressed=true]').map((b) => b.textContent), ['Verified streaks', 'All time best', 'NFL', 'Totals']); assert.strictEqual(w.document.activeElement.dataset.v, 'sport:NFL');
    await w.tap('.pillar[data-v="clubhouse"]'); assert.ok(!w.q('.streakhead')); assert.strictEqual(w.location.search, ''); assert.ok(w.q('#right .streaks'));
  });
  await check('Back returns to the feed and Forward to the board', async () => {
    const w = await open({ answers: { '/root-zoo/streaks': board([P(1)]) } }); await w.tap('#right .streaks [data-a="streaks"]'); assert.ok(w.q('.streakhead'));
    w.history.back(); await settle(80); assert.ok(!w.q('.streakhead')); w.history.forward(); await settle(80); assert.ok(w.q('.streakhead'));
  });
  await check('a visitor can open a shared board link, and logging in comes back to it; bad choices are ignored', async () => {
    const w = await open({ member: false, url: '?board=streaks&sport=NHL&market=junk&mode=__proto__', answers: { '/root-zoo/streaks': board([P(1)]) } });
    assert.strictEqual(asked(w).find((p) => /sport=/.test(p)), '/root-zoo/streaks?mode=current&sport=NHL&market=all&winners=1'); assert.ok(!w.q('li.me'));
    await w.tap('[data-v="market:moneyline"]'); assert.match(asked(w).at(-1), /market=moneyline/);
    assert.match(w.q('#dock a.gold').href, /return=%2Froot-zoo%2F%3Fboard%3Dstreaks%26sport%3DNHL%26market%3Dmoneyline/);
  });
  await check('an empty choice still states the rules and offers a way on', async () => {
    const w = await open({ url: '?board=streaks&sport=MLB', answers: { '/root-zoo/streaks': board([]) } }); assert.match(w.q('.rules').textContent, /-135/); assert.match(w.q('.streakboard').textContent, /No active winning streaks here/);
    await w.tap('.streakboard [data-a=streakPick]'); assert.match(asked(w).at(-1), /mode=best&sport=MLB/); await w.tap('.streakboard [data-a=streaks]'); assert.match(asked(w).at(-1), /mode=best&sport=all/);
  });
  await check('no console errors', async () => { const w = await open({ url: '?board=streaks', answers: { '/root-zoo/streaks': board([P(1)]) } }); assert.deepStrictEqual(w.errors, []); });
  console.log(n + ' passed'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
