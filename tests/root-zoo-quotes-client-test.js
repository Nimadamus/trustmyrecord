/**
 * QUOTES_20261225 -- quote cards, tail or fade with a take, and the streak card window. The whole shipped page runs
 * in jsdom against a pretend server. No network.
 *
 *   node tests/root-zoo-quotes-client-test.js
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
const rec = { won: 4, lost: 2, push: 0, net_units: 2.51 };
const qpick = (o = {}) => ({ kind: 'pick', stance: 'fade', user_id: 9, username: 'sal', display_name: 'Sal', record: rec, pick: { id: 77, text: 'Green Bay Packers -3.5', market: 'spread', league: 'NFL', matchup: 'Green Bay Packers at Chicago Bears', odds: -110, status: 'open' }, ...o });
const feed = (items) => ({ '/root-zoo?': { items, more: false } });
(async () => {
  await check('a quoted pick shows the picker, units beside the record, the pick and the side taken', async () => {
    const w = await open({ answers: feed([post(1, { quoted: qpick() })]) }), q = w.q('#post-1 .quoted');
    assert.ok(q.classList.contains('fade')); assert.match(q.textContent, /Sal\s*\+2\.51u · 4–2 · Verified record\s*Fading/); assert.match(q.textContent, /Green Bay Packers -3\.5 -110/);
    assert.strictEqual(q.querySelector('.qbody').getAttribute('href'), '/profile/?user=sal'); assert.doesNotMatch(q.textContent, /stake|risk/i); assert.deepStrictEqual(w.errors, []);
  });
  await check('hidden content shows one plain line and nothing else, even if a server field slips in', async () => {
    const w = await open({ answers: feed([post(1, { quoted: { unavailable: true, username: 'ghost', pick: { text: 'Secret -3' } } })]) }), q = w.q('#post-1 .quoted');
    assert.strictEqual(q.textContent.trim(), 'Quoted content unavailable'); assert.doesNotMatch(q.outerHTML, /ghost|Secret/); assert.strictEqual(q.querySelectorAll('a').length, 0);
  });
  await check('names and text in a quote are always escaped', async () => {
    const w = await open({ answers: feed([post(1, { quoted: { kind: 'post', stance: 'quote', user_id: 9, username: 'sal', display_name: EVIL, record: null, post: { id: 5, text: EVIL } } })]) });
    assert.strictEqual(w.all('#post-1 .quoted img[src=x]').length, 0); assert.strictEqual(w.q('#post-1 .qbody').getAttribute('href'), '/root-zoo/?post=5');
  });
  await check('Quote on a post opens the composer with its text, and publish sends only the id and side', async () => {
    const w = await open({ answers: feed([post(1, { record: rec })]) });
    await w.tap('#post-1 [data-a=quotePost]'); assert.match(w.q('#writer .quoted').textContent, /post 1/); assert.strictEqual(w.all('#writer .quoted a').length, 0);
    w.q('#writer textarea').value = 'My take'; w.q('#writer').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await settle(60);
    const c = w.calls.find(([p, m]) => m === 'POST' && /feed/.test(p)), sent = typeof c[2] === 'string' ? JSON.parse(c[2]) : c[2];
    assert.strictEqual(sent.quote_post_id, 1); assert.strictEqual(sent.quote_stance, 'quote'); assert.ok(!('quote_pick_id' in sent)); assert.ok(!/4–2|2\.51/.test(JSON.stringify(sent)));
  });
  await check('an open pick offers tail, fade and quote on their own row, and the pick bar keeps its buttons', async () => {
    const w = await open({ answers: { '/root-zoo/pick-activity': { items: [day(9, [pick(77, 'open')], { username: 'sal', display_name: 'Sal', record: rec })], more: false } } });
    assert.deepStrictEqual(w.all('.qacts button').map((b) => b.textContent.trim()), ['Tail with a take', 'Fade with a take', 'Quote']); assert.strictEqual(w.all('.pacts .qacts').length, 0);
    await w.tap('.qacts [data-v="77:tail"]'); assert.strictEqual(w.q('#writer').dataset.stance, 'tail'); assert.match(w.q('#writer .quoted').textContent, /Tailing/);
    w.q('#writer textarea').value = 'With you'; w.q('#writer').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await settle(60);
    const c = w.calls.find(([p, m]) => m === 'POST' && /feed/.test(p)), sent = typeof c[2] === 'string' ? JSON.parse(c[2]) : c[2]; assert.strictEqual(sent.quote_pick_id, 77); assert.strictEqual(sent.quote_stance, 'tail');
  });
  await check('a graded pick can be quoted but not tailed or faded', async () => {
    const w = await open({ answers: { '/root-zoo/pick-activity': { items: [day(9, [pick(78, 'won')], { won: 1, record: rec })], more: false } } }); await w.tap('[data-a=view][data-v=results]'); await settle(60);
    assert.deepStrictEqual(w.all('.qacts button').map((b) => b.textContent.trim()), ['Quote']);
  });
  await check('bots and personas have no Quote button', async () => {
    const w = await open({ answers: feed([post(1, { author_is_official_bot: true }), post(2, { author_persona: { name: 'x' } })]) }); assert.strictEqual(w.all('[data-a=quotePost]').length, 0);
  });
  await check('a visitor is asked to join before quoting', async () => {
    const w = await open({ member: false, answers: feed([post(1)]) }); await w.tap('#post-1 [data-a=quotePost]'); assert.strictEqual(w.q('#writer'), null); assert.ok(w.q('dialog[open]'));
  });
  await check('Share streak opens the server made 1200 by 630 card for the chosen sport and bet type', async () => {
    const w = await open({ url: '?board=streaks&sport=NFL&market=spread', answers: { '/root-zoo/streaks': (p) => ({ ...board([P(1), P(2, { current_streak: 0 })])(p), sport: 'NFL', market: 'spread' }) } });
    assert.strictEqual(w.all('.streakboard .sharestreak').length, 1); const got = []; w.fetch = async (u) => { got.push(u); return { ok: true, blob: async () => new w.Blob(['x'], { type: 'image/png' }) }; };
    w.URL.createObjectURL = () => 'blob:x'; w.URL.revokeObjectURL = () => {}; await w.tap('.sharestreak'); await settle(60);
    assert.match(got[0], /\/s\/og\/streak\/u1~NFL~spread\.png$/); const i = w.q('.rpic img'); assert.deepStrictEqual([i.width, i.height], [1200, 630]); assert.match(i.alt, /7W Verified Streak\. \+7\.25u, 20–11–1/);
    assert.match(decodeURIComponent(w.q('.racts a').href), /trustmyrecord\.com\/root-zoo\/streak\/u1~NFL~spread\//);
  });
  console.log(`${n} passed`); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
