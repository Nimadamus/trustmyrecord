/**
 * PICKEM_VIEW_20261225 -- the Daily Pick'em page: one pick a day, the member's own history, and the menu link. The whole shipped page runs in jsdom against a pretend server. No network.
 *
 *   node tests/root-zoo-daily-pickem-view-client-test.js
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
  w.eval(zoo); await settle(60);
  w.q = (s) => w.document.querySelector(s); w.all = (s) => [...w.document.querySelectorAll(s)];
  w.tap = async (s) => { const b = typeof s === 'string' ? w.q(s) : s; assert.ok(b, 'missing ' + s); b.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); await settle(); };
  w.type = async (box, text) => { box.focus(); box.value = text; box.setSelectionRange(text.length, text.length); box.dispatchEvent(new w.Event('input', { bubbles: true })); await settle(190); };
  w.key = (box, key) => { const e = new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }); box.dispatchEvent(e); return e; };
  return w;
}
let n = 0; const check = async (name, fn) => { await fn(); n++; console.log('ok - ' + name); };
(async () => {
  const base = { ...slate().games[0], starts_at: new Date(Date.now() + 36e5).toISOString() }, me = { wins: 0, losses: 0, pushes: 0, streak: 0, best_streak: 0 };
  // The page treats a different Pacific date as a new day, so the pretend server uses today's.
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const card = (games = [base, { ...base, id: 'odds:2', away_team: 'Dallas Cowboys', home_team: 'New York Giants' }], o = {}) => ({ date: today, me, today: { picked: false, locked: false }, games, ...o });
  const mine = { ...base, spread: { ...base.spread, my_call: 'away', my_line: -3.5, my_call_at: now } };
  const picked = (o = {}) => card([mine, card().games[1]], { today: { picked: true, locked: false }, me: { ...me, wins: 3, streak: 3, best_streak: 3 }, ...o });
  const nav = '#side button.menu[data-a="pickemView"]';
  await check('the quick window saves the pick, then asks before anything is posted', async () => {
    const w = await open({ answers: { '/root-zoo/daily-pickem': card(), '/root-zoo/daily-pickem/pick': picked() } });
    assert.match(w.q('#pickemRail').textContent, /Make Today’s Pick/); assert.match(w.q('#daily').textContent, /Make Today’s Pick/); await w.tap('#pickemRail [data-a="quickPick"]'); assert.match(w.q('dialog[open]').textContent, /Pick 1 play today/); assert.ok(!w.q(nav + ' .navpill'));
    await w.tap('dialog [data-v="spread|away|-3.5|odds:1"]');
    assert.match(w.q('#pickemRail').textContent, /Packers -3\.5/); assert.strictEqual(w.q(nav + ' .navpill').textContent, '✓ 3W'); assert.match(w.q('dialog[open]').textContent, /You’re on Packers -3\.5.*3 wins in a row/s);
    assert.strictEqual(w.q('#toast').textContent, ''); await w.tap('dialog [data-a="sharePick"]'); assert.ok(!w.calls.some(([p, m]) => p === '/feed' && m === 'POST'), 'nothing is posted yet');
    assert.match(w.q('dialog .pcard').textContent, /Packers -3\.5/); await w.tap('dialog [data-a="quickDone"]'); await w.tap('dialog [data-a="close"]'); assert.ok(!w.q('dialog[open]')); assert.ok(!w.calls.some(([p, m]) => p === '/feed' && m === 'POST'), 'leaving never posts'); assert.deepStrictEqual(w.errors, []);
  });
  await check('after the pick, posts come first and no strips are mixed into the feed', async () => {
    const feed = { '/root-zoo?': { items: [1, 2, 3, 4].map((i) => post(i)), more: false }, '/root-zoo/top-results': { items: [{ user_id: 5, username: 'pat', display_name: 'Pat', day: today, won: 2, lost: 0, push: 0, net_units: 1.8 }] } };
    let w = await open({ answers: { '/root-zoo/daily-pickem': card(), ...feed } }); assert.strictEqual(w.q('main .pickem'), null, 'no large box above the posts'); assert.ok(!w.q('.topstrip'));
    w = await open({ answers: { '/root-zoo/daily-pickem': picked(), ...feed } });
    assert.strictEqual(w.q('#stream').children[0].id, 'post-1'); assert.strictEqual(w.q('#stream').children[2].id, 'post-3'); assert.strictEqual(w.all('.topstrip, #strips').length, 0); assert.deepStrictEqual(w.errors, []);
  });
  await check('the menu opens Today: your pick first, the rest of the slate still open to switch, and Back returns', async () => {
    const w = await open({ answers: { '/root-zoo/daily-pickem': picked() } });
    await w.tap(nav); assert.strictEqual(w.location.search, '?board=pickem'); assert.match(w.q('#stream .pickem').textContent, /Today’s Pick: Packers -3\.5.*Tap another play to switch/s);
    assert.strictEqual(w.all('#stream .pickem li').length, 2); assert.strictEqual(w.all('#stream [data-a="call"]:disabled').length, 0); assert.strictEqual(w.q('#pickemRail').textContent, ''); assert.ok(w.q('#stream [data-a="sharePick"]'));
    w.history.back(); await settle(80); assert.ok(!w.q('.pkview')); assert.strictEqual(w.location.search, '');
  });
  await check('a locked pick stands alone with every button off', async () => {
    const w = await open({ url: '?board=pickem', answers: { '/root-zoo/daily-pickem': picked({ games: [{ ...mine, locked: true }, card().games[1]], today: { picked: true, locked: true } }) } });
    assert.strictEqual(w.all('#stream .pickem li').length, 1); assert.strictEqual(w.all('#stream [data-a="call"]:not(:disabled)').length, 0); assert.match(w.q('#stream').textContent, /new pick opens tomorrow/);
  });
  const row = (id, o = {}) => ({ id, date: '2026-12-20', sport: 'NFL', away_team: 'Green Bay Packers', home_team: 'Chicago Bears', starts_at: now, locked: true, away_score: 20, home_score: 24, market_type: 'spread', side: 'away', line: 3.5, called_at: now, result: 'lost', ...o });
  await check('My History shows the exact pick, score, result, record and streaks, and loads more once each', async () => {
    const pages = [{ calls: [row('a', { side: 'home', line: -3.5, result: 'won' }), row('b', { market_type: 'total', side: 'over', line: 47.5 }), row('c', { market_type: 'moneyline', line: null, result: 'push' }), row('o', { result: null, locked: false, away_score: null, home_score: null })], more: true, me: { wins: 8, losses: 3, pushes: 1, streak: 2, best_streak: 5 } }, { calls: [row('c', { market_type: 'moneyline', line: null, result: 'push' }), row('d', { away_team: EVIL })], more: false, me: null }];
    const w = await open({ url: '?board=pickem&tab=history', answers: { '/root-zoo/daily-pickem': card(), '/root-zoo/daily-pickem/history': (p) => pages[+p.split('page=')[1]] } });
    const t = w.all('.pkhistory li').map((x) => x.textContent); assert.strictEqual(t.length, 4);
    assert.match(t[0], /Won.*Bears -3\.5.*Final: Packers 20, Bears 24/s); assert.match(t[1], /Lost.*Over 47\.5/s); assert.match(t[2], /Push.*Packers to win/s); assert.match(t[3], /Open.*Packers \+3\.5.*Packers at Bears/s);
    assert.match(w.q('.pkstats').textContent, /8-3-1Record2WCurrent streak5WBest streak/);
    await w.tap('[data-a="pickemMore"]'); assert.strictEqual(w.all('.pkhistory li').length, 5); assert.ok(!w.q('[data-a="pickemMore"]')); assert.ok(!w.q('.pkhistory img[onerror]')); assert.match(w.q('.pkstats').textContent, /8-3-1/); assert.deepStrictEqual(w.errors, []);
  });
  await check('an empty history invites the first pick; a visitor is asked to join and the private list is never requested', async () => {
    let w = await open({ url: '?board=pickem&tab=history', answers: { '/root-zoo/daily-pickem': card(), '/root-zoo/daily-pickem/history': { calls: [], more: false, me } } }); assert.match(w.q('.pkhistory').textContent, /No picks yet/);
    w = await open({ member: false, url: '?board=pickem&tab=history', answers: { '/root-zoo/daily-pickem': card(undefined, { me: null, today: null }) } }); assert.match(w.q('#stream').textContent, /Join free/); assert.ok(!w.calls.some(([p]) => p.includes('/history'))); assert.ok(w.q(nav)); assert.ok(!w.q('.navpill'));
  });
  await check('no games, and every game already started', async () => {
    let w = await open({ url: '?board=pickem', answers: { '/root-zoo/daily-pickem': card([]) } }); assert.match(w.q('#stream').textContent, /No games to call right now/);
    w = await open({ url: '?board=pickem', answers: { '/root-zoo/daily-pickem': card([{ ...base, locked: true }]) } }); assert.match(w.q('#stream').textContent, /Every game has started/);
    w = await open({ answers: { '/root-zoo/daily-pickem': card([{ ...base, locked: true }]) } }); assert.match(w.q('#pickemRail').textContent, /Today’s games are locked/); assert.ok(!w.q('[data-a="quickPick"]'));
  });
  await check('Best: 9W never splits across two lines', () => {
    assert.strictEqual((zoo.match(/<span class="nw">Best: /g) || []).length, 2); assert.match(read('root-zoo/zoo.css'), /\.nw\{white-space:nowrap\}/);
  });
  console.log(n + ' passed'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
