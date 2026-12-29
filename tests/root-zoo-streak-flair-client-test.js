/**
 * STREAK_FLAIR_20261225 and PICKEM_BOARD_20261225 -- the fire pill beside a name, and the public Pick'em leaderboard. The whole shipped page runs in jsdom against a pretend server. No network.
 *
 *   node tests/root-zoo-streak-flair-client-test.js
 */
const assert = require('assert'), fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const html = read('root-zoo/index.html'), zoo = read('root-zoo/zoo.js');
const body = html.slice(html.indexOf('<body'), html.indexOf('</body>')).replace(/<script[\s\S]*?<\/script>/g, '');
const settle = (ms = 25) => new Promise((r) => setTimeout(r, ms));
const now = new Date().toISOString(), EVIL = '<img src=x onerror=alert(1)>';
const G = (id, o = {}) => ({ id, league: 'NFL', away: { team: 'Green Bay Packers', label: 'Green Bay Packers' }, home: { team: 'Chicago Bears', label: 'Chicago Bears' }, starts_at: now, status: 'upcoming', away_score: null, home_score: null, picks: 1, results: 0, posts: 2, activity: 3, ...o });
const post = (id, o = {}) => ({ id, user_id: 5, username: 'pat', display_name: 'Pat', body: 'post ' + id, content: 'post ' + id, post_type: 'text', created_at: now, comments_count: 0, likes_count: 0, mentions: [], ...o });
const slate = (o = {}) => ({ date: '2026-12-25', me: { wins: 0, losses: 0, pushes: 0, streak: 0 }, games: [{ id: 'odds:1', sport: 'NFL', away_team: 'Green Bay Packers', home_team: 'Chicago Bears', starts_at: now, winner: null, locked: false, my_call: null, total: 0, away_pct: null, home_pct: null, result: null,
  spread: { away: -3.5, home: 3.5, total: 10, away_pct: 60, home_pct: 40, my_call: null, my_line: null, my_call_at: null, result: null }, totals: { line: 46.5, total: 4, over_pct: 75, under_pct: 25, my_call: null, my_line: null, my_call_at: null, result: null }, ...o }] });

async function open({ member = true, url = '', answers = {} } = {}) {
  const dom = new JSDOM('<!doctype html>' + body, { runScripts: 'outside-only', url: 'https://trustmyrecord.com/root-zoo/' + url, pretendToBeVisual: true }), w = dom.window;
  const table = { '/root-zoo/games': { games: [G('nfl1'), G('nba1', { league: 'NBA', status: 'final', away: { team: 'Boston Celtics', label: 'Boston Celtics' }, home: { team: 'New York Knicks', label: 'New York Knicks' }, away_score: 101, home_score: 99, activity: 0 })] },
    '/root-zoo/game?': { game: G('nfl1') }, '/root-zoo/pick-activity': { items: [], more: false }, '/root-zoo/daily-pickem': slate(), '/root-zoo/top-results': { items: [] }, '/root-zoo/site-activity': { polls: [] }, '/root-zoo/suggested-members': { members: [], following: 9 }, '/root-zoo/teams': { teams: [] },
    '/feed/mention-search': { members: [{ id: 2, username: 'big_mike', display_name: EVIL, avatar_url: null }, { id: 3, username: 'bigsal', display_name: 'Sal', avatar_url: null }] }, '/root-zoo?': { items: [], more: false }, ...answers };
  w.calls = []; w.localStorage.setItem('tmr_zoo_prefs_guest', '{"daily":true}');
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
let n = 0; const check = async (name, fn) => { await fn(); n++; console.log('ok - ' + name); };
(async () => {
  const L = (rank, o = {}) => ({ rank, user_id: 10 + rank, username: 'm' + rank, display_name: 'M' + rank, wins: 9 - rank, losses: 2, pushes: 0, win_pct: 77.8, streak: 0, ...o });
  const pill = (w) => w.all('#stream article .flair.hot').map((b) => b.textContent);
  const feed = (o) => ({ answers: { '/root-zoo?': { items: [post(1, o)], more: false } } });
  await check('three straight or more shows a fire pill beside the record, once, and names it for a screen reader', async () => {
    const w = await open(feed({ win_streak: 7 })); assert.deepStrictEqual(pill(w), ['🔥7W']);
    assert.strictEqual(w.q('.flair.hot').getAttribute('aria-label'), '7 straight verified wins. Open Winning Streaks'); assert.deepStrictEqual(w.errors, []);
  });
  await check('nothing under three, for a persona, for an Official account, or for a value that is not a number', async () => {
    for (const o of [{}, { win_streak: 2 }, { win_streak: null }, { win_streak: EVIL }, { win_streak: 9, author_persona: { badge: 'TMR Persona' } }, { win_streak: 9, author_is_official_bot: true }]) assert.deepStrictEqual(pill(await open(feed(o))), [], JSON.stringify(o));
  });
  await check('the pill opens Winning Streaks, for a visitor too', async () => {
    for (const member of [true, false]) { const w = await open({ ...feed({ win_streak: 4 }), member }); await w.tap('.flair.hot'); assert.ok(w.calls.some(([p]) => p.startsWith('/root-zoo/streaks?mode=current'))); assert.match(w.location.search, /board=streaks/); }
  });
  const by = (w, v) => `.pkview [data-a="pickemWindow"][data-v="${v}"]`;
  await check('the Leaderboard link opens the page on Current Streak, marks your own row, and links names to profiles', async () => {
    const w = await open({ answers: { '/root-zoo/daily-pickem/leaderboard': { leaders: [L(1, { display_name: EVIL, streak: 3, best_streak: 5 }), L(2, { user_id: 1, username: 'dana', pushes: 1, streak: 2, best_streak: 2 })], me: L(2, { user_id: 1 }) } } });
    await w.tap('#pickemRail .pklead'); assert.ok(w.calls.some(([p]) => p === '/root-zoo/daily-pickem/leaderboard?window=streak')); assert.strictEqual(w.location.search, '?board=pickem&tab=leaders');
    const rows = w.all('.pkboard li'); assert.strictEqual(rows.length, 2, 'your row is not repeated'); assert.ok(!w.q('.pkboard img[onerror]'));
    assert.match(rows[0].textContent, /8-2 · Best: 5W/); assert.ok(rows[1].classList.contains('me')); assert.match(rows[1].textContent, /You.*7-2-1/); assert.match(rows[1].querySelector('a').getAttribute('href'), /dana/);
    assert.doesNotMatch(w.q('.pkboard').textContent, /\du\b|NaN|undefined/, 'free calls carry no units'); assert.deepStrictEqual(w.errors, []);
  });
  await check('This Week and All-Time Best ask again, and your row is added when you are outside the list', async () => {
    const w = await open({ url: '?board=pickem&tab=leaders', answers: { '/root-zoo/daily-pickem/leaderboard': { leaders: [L(1)], me: L(41, { user_id: 1, username: 'dana', wins: 1 }) } } });
    for (const v of ['week', 'best']) { await w.tap(by(w, v)); assert.ok(w.calls.some(([p]) => p.endsWith('leaderboard?window=' + v))); assert.match(w.location.search, new RegExp('by=' + v)); assert.strictEqual(w.q(by(w, v)).getAttribute('aria-pressed'), 'true'); }
    assert.strictEqual(w.q('.pkboard li.me .rank').textContent, '41');
  });
  await check('an empty board, a failed load, and a visitor', async () => {
    let w = await open({ member: false, url: '?board=pickem&tab=leaders&by=week', answers: { '/root-zoo/daily-pickem/leaderboard': { leaders: [], me: null } } }); assert.match(w.q('.pkboard').textContent, /No graded picks yet this week/);
    w = await open({ url: '?board=pickem&tab=leaders', answers: { '/root-zoo/daily-pickem/leaderboard': () => { throw new Error('down'); } } }); assert.ok(w.q('#stream [data-a="retry"]'));
  });
  await check('replies carry the same streak link, only for real members', async () => {
    const src = read('static/js/feed-comments.js'); assert.match(src, /c\.author_persona \?[\s\S]{0,200}c\.is_official_bot \?[\s\S]{0,200}Number\(c\.win_streak\) >= 3/);
  });
  console.log(n + ' passed'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
