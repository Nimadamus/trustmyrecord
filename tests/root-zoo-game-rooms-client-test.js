/**
 * PACKET20_20261225 -- units beside every record, Today's Games and Game Rooms, member mentions, and spread and
 * total calls. The whole shipped page runs in jsdom against a pretend server. No network.
 *
 *   node tests/root-zoo-game-rooms-client-test.js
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
  await check('a post by a member at 1–0 or 0–1 shows units beside the record', async () => {
    const w = await open({ answers: { '/root-zoo?': { items: [post(1, { record: { won: 1, lost: 0, push: 0, net_units: 0.91, league: 'NFL' } }), post(2, { record: { won: 0, lost: 1, push: 0, net_units: -1 } })], more: false } } });
    assert.match(w.q('#post-1 .rec').textContent, /Career NFL: \+0\.91u · 1–0/); assert.match(w.q('#post-2 .rec').textContent, /Career: −1\.00u · 0–1/);
  });
  await check('Top results shows units beside a 1-0 day, and so does a pick card record', async () => {
    const w = await open({ answers: { '/root-zoo/top-results': { items: [{ username: 'bets247online', display_name: 'bets247online', day: '2026-12-24', won: 1, lost: 0, push: 0, net_units: 0.95 }] },
      '/root-zoo/pick-activity': { items: [day(8, [pick(80, 'open')], { open: 1, record: { won: 1, lost: 0, push: 0, net_units: 0.95 } })], more: false } } });
    assert.match(w.document.body.textContent, /\+0\.95u · 1[-–]0/); assert.match(w.q('.pickday .vrec').textContent, /\+0\.95u · 1–0/);
  });
  await check('Today’s Games shows both logos, the score of a final, and what fans have added', async () => {
    const w = await open(), tiles = w.all('.gtile'); assert.strictEqual(tiles.length, 2); assert.strictEqual(tiles[0].querySelectorAll('img').length, 2);
    assert.match(tiles[0].textContent, /3 picks and posts/); assert.match(tiles[1].textContent, /Final.*Celtics101.*Knicks99.*Open Game Room/); assert.ok(tiles[1].querySelector('.gline.won')); assert.strictEqual(w.all('img[src=""]').length, 0);
  });
  await check('no games today, or a failed request, leaves no empty strip', async () => {
    for (const a of [{ games: [] }, () => { throw new Error('down'); }]) { const w = await open({ answers: { '/root-zoo/games': a } }); assert.strictEqual(w.q('#games').innerHTML, ''); }
  });
  await check('a tap opens the room: matchup, counts, filters, blended picks and posts, and Back leaves it', async () => {
    const w = await open({ answers: { '/root-zoo?': (p) => ({ items: /game=nfl1/.test(p) ? [post(1), post(2), post(3)] : [], more: false }), '/root-zoo/pick-activity': (p) => ({ items: /game=nfl1/.test(p) ? [day(1, [pick(11, 'open')], { open: 1 })] : [], more: false }) } });
    await w.tap('.gtile'); assert.match(w.location.search, /game=nfl1/); const h = w.q('.gamehub');
    assert.match(h.textContent, /Packers at Bears Game Room/); assert.match(h.textContent, /1 open pick/); assert.match(h.textContent, /2 posts/); assert.strictEqual(h.querySelectorAll('.gmatch img').length, 2);
    assert.deepStrictEqual(w.all('.gamehub [data-a=room]').map((b) => b.textContent), ['All', 'Posts', 'Picks', 'Results']);
    assert.strictEqual(w.all('#stream .conversation').length, 3); assert.strictEqual(w.all('#stream .pickday').length, 1); assert.strictEqual(w.q('#games').innerHTML, '');
    w.calls.length = 0; await w.tap('.gamehub [data-v=results]'); assert.ok(w.calls.some(([p]) => /pick-activity\?.*mode=results.*game=nfl1/.test(p))); assert.ok(!w.calls.some(([p]) => p.startsWith('/root-zoo?')));
    await w.tap('.gamehub [data-a=home]'); assert.ok(!w.q('.gamehub')); assert.ok(!/game=/.test(w.location.search));
  });
  await check('Post in Game Room sends the game with the post', async () => {
    const w = await open({ url: '?game=nfl1' }); await w.tap('.gamehub [data-a=write]'); assert.match(w.q('.ingame').textContent, /Packers at Bears/);
    w.q('#writer textarea').value = 'Go Pack'; w.q('#writer').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await settle();
    const sent = w.calls.find(([p, m]) => p === '/feed' && m === 'POST'); assert.ok(sent, 'posted'); assert.strictEqual(sent[2].game_id, 'nfl1'); assert.strictEqual(sent[2].content, 'Go Pack');
  });
  await check('a visitor can browse a room and is asked to join before posting', async () => {
    const w = await open({ member: false, url: '?game=nfl1' }); assert.match(w.q('.gamehub').textContent, /Packers at Bears/); await w.tap('.gamehub [data-v=picks]');
    await w.tap('.gamehub [data-a=write]'); assert.ok(!w.q('#writer')); assert.match(w.q('dialog').innerHTML, /register\/\?return=%2Froot-zoo%2F%3Fgame%3Dnfl1/);
  });
  await check('team names from the server and a bad game id are safe', async () => {
    const w = await open({ answers: { '/root-zoo/games': { games: [G('x"y', { league: EVIL, away: { team: EVIL, label: EVIL } })] } } }); assert.strictEqual(w.all('#games [onerror]').length, 0);
    const b = await open({ url: '?game=' + encodeURIComponent('"><script>') }); assert.ok(!b.q('.gamehub')); assert.strictEqual(b.all('.gtile').length, 2);
  });
  await check('only a confirmed name in a post becomes a link, and markup stays text', async () => {
    const w = await open({ answers: { '/root-zoo?': { items: [post(1, { content: `hi @Pat_1, not @ghost or a@pat_1.com ${EVIL}`, mentions: ['pat_1'] })], more: false } } });
    const links = w.all('#post-1 a.mention'); assert.deepStrictEqual(links.map((a) => [a.textContent, a.getAttribute('href')]), [['@Pat_1', '/profile/?user=pat_1']]); assert.strictEqual(w.all('#post-1 [onerror]').length, 0); assert.match(w.q('#post-1 .postbody').textContent, /<img src=x/);
  });
  await check('typing @ and a letter offers members; the arrows, Enter and Escape work, and Escape keeps the composer', async () => {
    const w = await open({ url: '?game=nfl1' }); await w.tap('.gamehub [data-a=write]'); const box = w.q('#writer textarea');
    await w.type(box, 'hey @'); assert.ok(!w.q('.atlist')); await w.type(box, 'hey @b'); assert.strictEqual(w.all('.atrow').length, 2); assert.strictEqual(w.all('.atlist [onerror]').length, 0); assert.match(w.q('.atrow').textContent, /@big_mike/);
    w.key(box, 'ArrowDown'); assert.strictEqual(w.all('.atrow')[1].getAttribute('aria-selected'), 'true'); assert.ok(w.key(box, 'Enter').defaultPrevented); assert.strictEqual(box.value, 'hey @bigsal '); assert.ok(!w.q('.atlist'));
    await w.type(box, '@b'); assert.ok(w.key(box, 'Escape').defaultPrevented); assert.ok(!w.q('.atlist')); assert.ok(w.q('dialog').hasAttribute('open'));
    await w.type(box, 'me@b'); assert.ok(!w.q('.atlist')); await w.type(box, '@b'); await w.tap('.atrow'); assert.strictEqual(box.value, '@big_mike ');
  });
  await check('the reply box offers members too, and a reply links its mentions', async () => {
    const c = { id: 9, username: 'sam', display_name: 'Sam', content: `yo @dana @nobody ${EVIL}`, mentions: ['dana'], created_at: now, likes_count: 0, reply_count: 0 };
    const w = await open({ answers: { '/root-zoo?': { items: [post(1, { comments_count: 1, replies: { total: 1, comments: [c] } })], more: false }, '/feed/1/comments': { comments: [c], total: 1 } } });
    await w.tap('#post-1 [data-a=comments]'); await settle(60); const links = w.all('#post-1 .ic-text a'); assert.deepStrictEqual(links.map((a) => a.textContent), ['@dana']); assert.strictEqual(w.all('#post-1 .ic-text [onerror]').length, 0);
    const box = w.q('#post-1 .ic-input'); assert.ok(box); await w.type(box, '@bi'); assert.ok(w.q('#post-1 .ic-field .atlist.above')); w.key(box, 'Enter'); assert.strictEqual(box.value, '@big_mike ');
  });
  await check('each game shows its spread in the team buttons and its total underneath, and both can be called', async () => {
    let made; const w = await open({ url: '?board=pickem', answers: { '/root-zoo/daily-pickem/pick': (p, o) => { made = o.body; return slate({ spread: { ...slate().games[0].spread, away: -4.5, home: 4.5, my_call: 'away', my_line: -3.5, my_call_at: now }, totals: { ...slate().games[0].totals, my_call: 'over', my_line: 46.5, my_call_at: now } }); } } });
    assert.match(w.q('#stream').textContent, /Packers −?-?3\.5/); assert.match(w.q('#stream').textContent, /Bears \+3\.5/); assert.match(w.q('.pktotals').textContent, /Over 46\.5Under 46\.5/); assert.doesNotMatch(w.q('#stream').textContent, /60%|75%/);
    await w.tap('.pkteams button'); assert.deepStrictEqual(JSON.parse(JSON.stringify(typeof made === 'string' ? JSON.parse(made) : made)), { game_id: 'odds:1', side: 'away', market_type: 'spread', line: -3.5 });
    assert.match(w.q('#stream').textContent, /60%/); assert.match(w.q('#stream').textContent, /75%/); assert.match(w.q('.pkmine').textContent, /You called Packers -3\.5 · Over 46\.5/);
    assert.match(w.q('.pkteams button').textContent, /-3\.5/, 'the button keeps the number the call was made at');
    await w.tap('.pktotals button:last-child'); assert.deepStrictEqual(JSON.parse(JSON.stringify(typeof made === 'string' ? JSON.parse(made) : made)), { game_id: 'odds:1', side: 'under', market_type: 'total', line: 46.5 });
    assert.ok(w.q('#toast [data-a=sharePick]'), 'the toast offers to share');
  });
  await check('a game with no spread stays a winner call, and a total can still show', async () => {
    let made; const w = await open({ url: '?board=pickem', answers: { '/root-zoo/daily-pickem': slate({ spread: null }), '/root-zoo/daily-pickem/pick': (p, o) => { made = o.body; return slate({ spread: null, my_call: 'home' }); } } });
    assert.ok(!w.q('.pkline')); assert.ok(w.q('.pktotals')); await w.tap('.pkteams button:last-child'); assert.deepStrictEqual(JSON.parse(JSON.stringify(typeof made === 'string' ? JSON.parse(made) : made)), { side: 'home', game_id: 'odds:1' });
  });
  await check('a graded game shows each result, and a started one takes no more calls', async () => {
    const s = slate().games[0], w = await open({ url: '?board=pickem', answers: { '/root-zoo/daily-pickem': slate({ locked: true, winner: 'away', away_score: 24, home_score: 21, spread: { ...s.spread, my_call: 'away', my_line: -3.5, my_call_at: now, result: 'lost' }, totals: { ...s.totals, my_call: 'under', my_line: 46.5, my_call_at: now, result: 'won' } }) } });
    assert.match(w.q('.pkmine').textContent, /Packers -3\.5 Lost · Under 46\.5 Won/); assert.strictEqual(w.all('#stream [data-a=call]:not([disabled])').length, 0);
  });
  console.log(`${n} passed`); process.exit(0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
