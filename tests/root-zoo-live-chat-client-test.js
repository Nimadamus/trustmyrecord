/**
 * LIVE_CHAT_20261228 -- Sports Talk and Chat are one Live Chat in The Root Zoo, and the contests that used to sit under
 * Compete & Contests are in its Contests pillar. The shipped page runs in jsdom against a pretend server. No network.
 *
 *   node tests/root-zoo-live-chat-client-test.js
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
  w.eval(read('static/js/tmr-team-logo-catalog.js')); w.eval(read('static/js/tmr-team-logo.js')); w.eval(read('root-zoo/receipt.js')); w.eval(read('static/js/feed-comments.js')); w.eval(read('static/js/poll-widget.js'));
  w.eval(read('root-zoo/zoo-polls.js')); w.eval(read('root-zoo/zoo-trivia.js')); w.eval(read('root-zoo/zoo-chat.js')); w.eval(zoo); await settle(60);
  w.q = (s) => w.document.querySelector(s); w.all = (s) => [...w.document.querySelectorAll(s)];
  w.tap = async (s) => { const b = typeof s === 'string' ? w.q(s) : s; assert.ok(b, 'missing ' + s); b.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); await settle(); };
  w.type = async (box, text) => { box.focus(); box.value = text; box.setSelectionRange(text.length, text.length); box.dispatchEvent(new w.Event('input', { bubbles: true })); await settle(190); };
  w.key = (box, key) => { const e = new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }); box.dispatchEvent(e); return e; };
  return w;
}

const words = (w, s) => w.all(s).map((b) => b.textContent.trim());
const sent = (w, start, method = 'GET') => w.calls.filter(([p, m]) => p.startsWith(start) && m === method);
const submit = async (w, form) => { w.q(form).dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await settle(60); };
const msg = (id, o = {}) => ({ id, user_id: 5, username: 'pat', content: 'message ' + id, created_at: now, ...o });
const thread = (id, o = {}) => ({ id, title: 'Topic ' + id, username: 'pat', category_slug: 'talk-nfl', category_name: 'NFL Talk', content: 'Opening words ' + id, reply_count: id, created_at: now, last_post_at: now, ...o });
const CATS = { categories: [{ id: 31, slug: 'talk-nfl', name: 'NFL Talk' }, { id: 32, slug: 'talk-nba', name: 'NBA Talk' }] };
const CHAT = (o = {}) => ({
  '/chat/messages': (p, x) => x?.method === 'POST' ? { message: msg(50, { user_id: 1, username: 'dana', content: JSON.parse(typeof x.body === 'string' ? x.body : JSON.stringify(x.body)).content }) } : p.includes('after=') ? { messages: [], active_users: 4 } : { messages: [msg(1), msg(2, { content: EVIL + ' https://example.com/a' }), msg(3, { user_id: 1, username: 'dana' })], active_users: 3 },
  '/forum/categories?': CATS, '/forum/categories/talk-nfl': { category: { slug: 'talk-nfl', name: 'NFL Talk', content_area: 'sports_talk' }, threads: [thread(7)] },
  '/forum/categories/parlays': { category: { slug: 'parlays', name: 'Parlays', content_area: 'forums' }, threads: [] },
  '/forum/threads/recent': { threads: [thread(1), thread(9, { title: EVIL }), thread(4)] },
  '/forum/threads/42': (p, x) => p.endsWith('/like') ? { liked: true, like_count: 1 } : p.endsWith('/subscribe') ? { subscribed: true } : x?.method === 'POST' ? { post: { id: 99 } }
    : { thread: thread(42, { reply_count: 2 }), posts: [{ id: 8, user_id: 5, username: 'sal', content: '[quote=pat]Opening words[/quote]I agree', created_at: now }, { id: 9, user_id: 6, username: 'kim', content: EVIL, created_at: now }], pagination: { pages: 1 } },
  ...o });
const fail = (status, message = 'x') => () => { throw Object.assign(Error(message), { status }); };
let n = 0; const check = async (name, fn) => { await fn(); n++; console.log('ok - ' + name); };
(async () => {
  await check('one Live Chat: one tab, one room, the messages from Chat and the topics from Sports Talk on one page', async () => {
    const w = await open({ url: '?board=chat', answers: CHAT() });
    assert.strictEqual(words(w, 'nav.subnav button').filter((t) => /chat|sports talk/i.test(t)).join(), 'Live Chat'); assert.ok(w.q('#side .pillar.on[data-v=clubhouse]'));
    assert.strictEqual(w.all('#chatLog').length, 1); assert.deepStrictEqual(w.all('#chatLog li').map((l) => l.dataset.id), ['1', '2', '3']); assert.strictEqual(w.q('#chatActive').textContent, '3 people active');
    assert.strictEqual(w.all('#chatTopics .topics li').length, 3); assert.ok(!w.q('img[src=x]')); assert.match(w.q('#chatLog a[target=_blank]').rel, /nofollow/);
    assert.doesNotMatch(w.q('main')?.textContent || w.document.body.textContent, /Sports Talk/); assert.deepStrictEqual(w.errors, []);
  });
  await check('the Clubhouse has a single tab bar and names each tab once', async () => {
    for (const url of ['', '?board=chat', '?board=polls', '?board=debates']) {
      const w = await open({ url, answers: CHAT() }), tabs = words(w, 'nav.subnav button');
      assert.strictEqual(w.all('nav.subnav').length, 1, url); assert.strictEqual(new Set(tabs).size, tabs.length, url); assert.strictEqual(tabs.filter((t) => t === 'Posts').length, 1, url);
      assert.strictEqual(w.all('.shell button, main button').filter((b) => b.textContent.trim() === 'Posts').length <= 1, true, url);
    }
  });
  await check('a message is sent once, by the button or by Enter, and shows once', async () => {
    const w = await open({ url: '?board=chat', answers: CHAT() }), box = () => w.q('#chatSay').elements.content;
    await w.type(box(), '  Bears by ten  '); await submit(w, '#chatSay'); const posts = sent(w, '/chat/messages', 'POST'); assert.strictEqual(posts.length, 1);
    assert.match(JSON.stringify(posts[0][2]), /Bears by ten/); assert.strictEqual(w.all('#chatLog li[data-id="50"]').length, 1); assert.strictEqual(box().value, '');
    await submit(w, '#chatSay'); assert.strictEqual(sent(w, '/chat/messages', 'POST').length, 1, 'an empty message is not sent');
    let asked = 0; w.q('#chatSay').requestSubmit = () => { asked++; }; w.key(box(), 'Enter'); assert.strictEqual(asked, 1);
  });
  await check('a message that does not go through stays in the box', async () => {
    const all = CHAT(), get = all['/chat/messages'], w = await open({ url: '?board=chat', answers: { ...all, '/chat/messages': (p, x) => (x?.method === 'POST' ? fail(0)() : get(p, x)) } });
    await w.type(w.q('#chatSay').elements.content, 'Do not lose me'); await submit(w, '#chatSay');
    assert.strictEqual(w.q('#chatSay').elements.content.value, 'Do not lose me'); assert.match(w.document.body.textContent, /Your message was not sent, try again/); assert.strictEqual(w.all('#chatLog li').length, 3);
  });
  await check('new messages arrive on their own, once each, and looking stops when the reader leaves', async () => {
    const all = CHAT(), get = all['/chat/messages'], w = await open({ url: '?board=chat', answers: { ...all, '/chat/messages': (p, x) => (p.includes('after=') ? { messages: [msg(3, { user_id: 1 }), msg(4)], active_users: 6 } : get(p, x)) } });
    await settle(4200); assert.match(sent(w, '/chat/messages?after=')[0][0], /after=3&/); assert.deepStrictEqual(w.all('#chatLog li').map((l) => l.dataset.id), ['1', '2', '3', '4']); assert.strictEqual(w.q('#chatActive').textContent, '6 people active');
    await w.tap('#side .pillar[data-v=contests]'); const before = sent(w, '/chat/messages?after=').length; await settle(4300); assert.strictEqual(sent(w, '/chat/messages?after=').length, before);
  });
  await check('members delete only their own message, on the second tap', async () => {
    const w = await open({ url: '?board=chat', answers: CHAT({ '/chat/messages/3': {} }) }); assert.deepStrictEqual(w.all('[data-a=chatDrop]').map((b) => b.dataset.v), ['3']);
    await w.tap('[data-a=chatDrop]'); assert.strictEqual(sent(w, '/chat/messages/3', 'DELETE').length, 0); await w.tap('[data-a=chatDrop]'); assert.strictEqual(sent(w, '/chat/messages/3', 'DELETE').length, 1); assert.ok(!w.q('#chatLog li[data-id="3"]'));
  });
  await check('a visitor reads everything and is asked to join before talking', async () => {
    const w = await open({ member: false, url: '?board=chat', answers: CHAT() }); assert.strictEqual(w.all('#chatLog li').length, 3); assert.ok(!w.q('#chatSay')); assert.ok(!w.q('[data-a=chatDrop]'));
    assert.deepStrictEqual(words(w, '.chatjoin a'), ['Join Free', 'Log In']); await w.tap('[data-a=chatStart]'); assert.ok(w.q('dialog[open]')); assert.ok(!w.q('#chatTopic'));
  });
  await check('the room works when topics do not load, and topics work when the room does not', async () => {
    const a = await open({ url: '?board=chat', answers: CHAT({ '/forum/threads/recent': fail(500) }) }); assert.strictEqual(a.all('#chatLog li').length, 3); assert.ok(!a.q('.chattopics'));
    const b = await open({ url: '?board=chat', answers: CHAT({ '/chat/messages': fail(500) }) }); assert.strictEqual(b.all('#chatTopics .topics li').length, 3);
  });
  await check('topics sort, filter by sport from an old Sports Talk address, and new ones post to that sport', async () => {
    const w = await open({ url: '?board=chat', answers: CHAT({ '/forum/threads': (p, x) => (x?.method === 'POST' ? { thread: { id: 42 } } : {}) }) });
    await w.tap('[data-a=chatSort][data-v=active]'); assert.deepStrictEqual(w.all('#chatTopics .topics a').map((l) => new URL(l.href).searchParams.get('thread')), ['9', '4', '1']);
    await w.tap('[data-a=chatStart]'); const f = w.q('#chatTopic').elements; f.category.value = '31'; f.title.value = 'Bears tonight'; f.content.value = 'Who do you like tonight?'; await submit(w, '#chatTopic');
    const made = sent(w, '/forum/threads', 'POST'); assert.strictEqual(made.length, 1); assert.match(JSON.stringify(made[0][2]), /category_id\\?":31/); assert.strictEqual(w.location.search, '?board=chat&thread=42');
    const d = await open({ url: '?board=chat&category=talk-nfl', answers: CHAT() }); assert.strictEqual(d.q('#chatSport').value, 'talk-nfl'); assert.strictEqual(d.all('#chatTopics .topics li').length, 1); assert.ok(d.q('#chatLog'));
  });
  await check('an old Sports Talk topic address opens the topic with its replies, quotes and a reply box', async () => {
    const w = await open({ url: '?board=chat&thread=42#post-9', answers: CHAT() }); assert.strictEqual(w.q('.topic h2').textContent, 'Topic 42'); assert.strictEqual(w.all('.topicposts li').length, 2);
    assert.ok(w.q('#post-9.lit')); assert.match(w.q('#post-8 blockquote').textContent, /pat said:Opening words/); assert.ok(!w.q('img[src=x]')); assert.ok(!w.q('#chatLog'));
    await w.tap('[data-a=chatLike]'); assert.strictEqual(w.q('[data-a=chatLike]').getAttribute('aria-pressed'), 'true'); await w.tap('[data-a=chatFollow]'); assert.match(w.q('[data-a=chatFollow]').textContent, /Following/);
    await w.type(w.q('#chatReply').elements.content, 'Count me in'); await submit(w, '#chatReply'); assert.strictEqual(sent(w, '/forum/threads/42/posts', 'POST').length, 1); assert.strictEqual(w.q('#chatReply').elements.content.value, '');
    await w.tap('[data-a=chatBack]'); assert.strictEqual(w.location.search, '?board=chat'); assert.ok(w.q('#chatLog'));
  });
  await check('a topic that was removed says so and leads back to the room', async () => {
    const w = await open({ url: '?board=chat&thread=77', answers: CHAT({ '/forum/threads/77': fail(404) }) }); assert.match(w.document.body.textContent, /This topic is gone/); await w.tap('[data-a=chatBack]'); assert.ok(w.q('#chatLog'));
  });
  await check('Contests holds the old Compete & Contests pages, marked as fan contests', async () => {
    const w = await open({ url: '?board=compete', answers: CHAT() }); assert.deepStrictEqual(words(w, 'nav.subnav button'), ['Daily Pick’em', 'Shared Picks', 'Trivia', 'Leaderboards', 'Compete']);
    assert.ok(w.q('#side .pillar.on[data-v=contests]')); assert.deepStrictEqual(w.all('.rival a[href^="/root-zoo/"]').map((l) => l.getAttribute('href')).filter((x, i, a) => a.indexOf(x) === i), ['/root-zoo/challenges/', '/root-zoo/tmr-challenges/', '/root-zoo/tmr-match/']);
    assert.strictEqual(w.all('.rival').length, 3); for (const c of w.all('.rival')) assert.match(c.textContent, /Fan contest/);
  });
  console.log(n + ' passed'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
