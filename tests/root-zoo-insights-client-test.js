/**
 * GAME_INSIGHTS_20261225 -- where members are on a game, and the simulator card in its room. The whole shipped page runs in jsdom against a pretend server. No network.
 *
 *   node tests/root-zoo-insights-client-test.js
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
let n = 0; const check = async (name, fn) => { await fn(); n++; console.log('ok - ' + name); };
(async () => {
  const C = { side: { away: 3, home: 1 }, ou: { over: 1, under: 1 } }, room = (o) => ({ url: '?game=nfl1', answers: { '/root-zoo/game?': { game: G('nfl1', o) } } });
  const OPEN = '/nfl-simulator/?away=green-bay-packers&home=chicago-bears', RUN = { url: '/nfl-simulator/results/run/?id=4', recorded_at: now, n_sims: 10000, projected_score: { away: 24.35, home: 20.1 }, win_probability: { away: 0.61, home: 0.39 } };
  await check('the strip says where picks lean, honestly, and says nothing without picks', async () => {
    const list = [G('a', { lean: C }), G('b', { lean: { side: { away: 2, home: 2 } } }), G('c', { lean: { ou: { over: 0, under: 2 } } }), G('d', { lean: { side: { away: 0, home: 0 } } }), G('e')];
    const w = await open({ answers: { '/root-zoo/games': { games: list } } });
    assert.deepStrictEqual(w.all('.gtile').map((t) => t.querySelector('.lean')?.textContent || ''), ['3 of 4 on Packers', 'Even split, 2 each', '2 of 2 on the Under', '', '']);
  });
  await check('the room shows both splits with counts, and the capper split only when there is one', async () => {
    let w = await open(room({ consensus: { community: C, profitable: { side: { away: 2, home: 0 } } } })); const t = w.q('.insight').textContent;
    assert.match(t, /Community picks.*Packers 75% \(3\).*Bears 25% \(1\).*Over 50% \(1\).*Under 50% \(1\).*\+Units cappers.*Packers 100% \(2\).*Bears 0% \(0\)/s); assert.strictEqual(w.all('.insight .split').length, 3);
    w = await open(room({ consensus: { community: C } })); assert.doesNotMatch(w.q('.insight').textContent, /cappers/); assert.ok(!w.q('.insight.sim'));
    w = await open(room()); assert.ok(!w.q('.insight'));
  });
  await check('an archived run: projected score, win probability, no sportsbook input, and the full simulator one tap away', async () => {
    const w = await open(room({ simulator: { open: OPEN, run: RUN } })), s = w.q('.insight.sim');
    assert.match(s.textContent, /TMR Independent Simulator.*Zero sportsbook input.*Projected score.*Packers24\.[34].*Bears20\.1.*Win probability.*Packers 61%.*Bears 39%.*10,000 simulations/s); assert.ok(w.q('.sim p time'), 'the date is a real time element'); assert.doesNotMatch(s.textContent, /<time|datetime=/);
    assert.doesNotMatch(s.textContent, /\(0\.|NaN|undefined/); assert.deepStrictEqual([...s.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')]), [['Open Full Simulator →', OPEN]]);
  });
  await check('one simulated game is called that, and no run gives a Simulate link and TMR Pro', async () => {
    let w = await open(room({ simulator: { open: OPEN, run: { url: RUN.url, recorded_at: now, n_sims: 1, simulated_game: { away: 27, home: 17 } } } })); assert.match(w.q('.sim').textContent, /One simulated game.*Packers27.*Bears17/s); assert.doesNotMatch(w.q('.sim').textContent, /1 simulations|Projected/);
    w = await open({ ...room({ simulator: { open: OPEN } }), member: false }); assert.deepStrictEqual(w.all('.sim a').map((a) => [a.textContent, a.getAttribute('href')]), [['Simulate Packers at Bears →', OPEN], ['TMR Pro', '/premium/']]);
  });
  await check('the simulator link carries the two teams and nothing else, and a strange link or name is never used', async () => {
    assert.deepStrictEqual([...new URLSearchParams(OPEN.split('?')[1]).keys()], ['away', 'home']);
    for (const bad of ['javascript:alert(1)', 'https://evil.test/nfl-simulator/', '//evil.test', null]) { const w = await open(room({ simulator: { open: bad, run: RUN } })); assert.ok(!w.q('.sim'), String(bad)); }
    const w = await open(room({ away: { team: EVIL, label: EVIL }, league: 'NCAAF', consensus: { community: C }, simulator: { open: OPEN + '"><i id=x>' } })); assert.strictEqual(w.all('.gamehub [onerror]').length, 0); assert.ok(!w.q('#x'));
  });
  await check('nothing in Root Zoo sends picks, splits or prices to a simulator', async () => {
    const w = await open(room({ consensus: { community: C }, simulator: { open: OPEN, run: RUN } })); assert.ok(!w.calls.some(([p]) => /sim/i.test(p))); assert.doesNotMatch(zoo, /\/(nfl|nba|nhl|mlb)-simulator\/[^)\n]*\?/); assert.deepStrictEqual(w.errors, []);
  });
  console.log(`\n${n} passed`); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
