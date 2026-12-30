/**
 * FOUR_PILLARS_20261228 -- Clubhouse, Contests, Team Clubs and My Locker, with Opinion Polls and Sports Trivia played
 * inside The Root Zoo. The whole shipped page runs in jsdom against a pretend server. No network.
 *
 *   node tests/root-zoo-polls-trivia-client-test.js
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

const soon = new Date(Date.now() + 864e5).toISOString(), past = new Date(Date.now() - 6e4).toISOString();
const poll = (id, o = {}) => ({ id, title: 'Question ' + id + '?', username: 'pat', status: 'active', poll_type: 'opinion', created_at: now, voting_deadline: soon, vote_count: 4, comment_count: 0, question_count: 1, options: [{ id: id * 10 + 1, option_text: 'Yes', vote_count: 3, vote_percentage: 75 }, { id: id * 10 + 2, option_text: 'No', vote_count: 1, vote_percentage: 25 }], ...o });
const one = (id, o = {}) => { const p = poll(id, o); return { poll: p, options: p.options, user_vote: null, total_votes: 4 }; };
const words = (w, s) => w.all(s).map((b) => b.textContent.trim());
const tabsOf = (w) => words(w, 'nav.subnav button');
const sent = (w, start, method = 'GET') => w.calls.filter(([p, m]) => p.startsWith(start) && m === method);
const fill = (w, form, values) => { for (const [k, v] of Object.entries(values)) { const f = w.q(form).elements[k]; [].concat(v).forEach((x, i) => { (Array.isArray(v) ? f[i] : f).value = x; }); } };
const submit = async (w, form) => { w.q(form).dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await settle(60); };
const POLLS = { '/polls?': { polls: [poll(1), poll(2, { title: EVIL })], pagination: { page: 1, pages: 1, total: 2 } }, '/polls/': (p) => { const m = /^\/polls\/(\d+)$/.exec(p); return m ? one(Number(m[1])) : {}; } };
const CATS = { categories: [{ id: 1, slug: 'nfl', name: 'NFL', question_count: 120, players_count: 3 }, { id: 2, slug: 'nba', name: 'NBA', question_count: 90 }, { id: 3, slug: 'empty', name: 'Empty', question_count: 0 }] };
let n = 0; const check = async (name, fn) => { await fn(); n++; console.log('ok - ' + name); };
(async () => {
  await check('four pillars in the side menu and the phone bar, and each opens its own pages', async () => {
    const w = await open({ answers: POLLS });
    for (const place of ['#side', '#dock']) assert.deepStrictEqual(w.all(place + ' [data-a=pillar]').map((b) => b.dataset.v), ['clubhouse', 'contests', 'clubs', 'locker'], place);
    assert.deepStrictEqual(tabsOf(w), ['Feed', 'Live Chat', 'Debates', 'Opinion Polls', 'Posts', 'Picks', 'Results', 'Following']);
    await w.tap('#side .pillar[data-v=contests]'); assert.deepStrictEqual(tabsOf(w), ['Daily Pick’em', 'Shared Picks', 'Trivia', 'Leaderboards', 'Compete']); assert.strictEqual(w.location.search, '?board=pickem');
    await w.tap('#side .pillar[data-v=clubs]'); assert.deepStrictEqual(tabsOf(w), ['My Teams', 'Fan Hubs', 'Game Rooms']); assert.strictEqual(w.location.search, '?board=clubs');
    await w.tap('#side .pillar[data-v=locker]'); assert.deepStrictEqual(tabsOf(w), ['My Profile', 'Saved', 'Drafts']); assert.strictEqual(w.location.search, '?board=locker');
    await w.tap('#side .pillar[data-v=clubhouse]'); assert.strictEqual(w.location.search, ''); assert.deepStrictEqual(w.errors, []);
  });
  await check('a visitor can browse three pillars and is asked to join for the locker', async () => {
    const w = await open({ member: false, answers: POLLS }); assert.strictEqual(w.all('#dock [data-a=pillar]').length, 4);
    await w.tap('#dock [data-a=pillar][data-v=contests]'); assert.strictEqual(w.location.search, '?board=pickem');
    await w.tap('#dock [data-a=pillar][data-v=locker]'); assert.strictEqual(w.location.search, '?board=pickem'); assert.ok(w.q('dialog[open]')); assert.match(w.q('dialog').textContent, /Join|Log in/i);
  });
  await check('Opinion Polls open in the Clubhouse from the tab and from the address, words escaped', async () => {
    const w = await open({ answers: POLLS }); await w.tap(w.all('nav.subnav button').find((b) => b.textContent.trim() === 'Opinion Polls'));
    assert.strictEqual(w.location.search, '?board=polls'); assert.ok(w.q('#site-poll-1') && w.q('#site-poll-2')); assert.ok(!w.q('img[src=x]')); assert.ok(w.q('#side .pillar.on[data-v=clubhouse]'));
    const d = await open({ url: '?board=polls&show=closed', answers: POLLS }); assert.match(sent(d, '/polls?')[0][0], /status=closed/);
  });
  await check('one form makes an opinion poll, for The Root Zoo, once', async () => {
    const w = await open({ url: '?board=polls', answers: { ...POLLS, '/polls': (p, o) => (o?.method === 'POST' ? { poll: { id: 55 } } : {}) } });
    fill(w, '#pollMake', { content: 'Hey', option: ['A', 'B'] }); await submit(w, '#pollMake'); assert.match(w.q('#pollMake .error').textContent, /5 characters/);
    fill(w, '#pollMake', { content: 'Best quarterback?', option: ['Allen', 'allen'] }); await submit(w, '#pollMake'); assert.match(w.q('#pollMake .error').textContent, /two choices/); assert.strictEqual(sent(w, '/polls', 'POST').length, 0);
    await w.tap('[data-a=pollAdd]');
    fill(w, '#pollMake', { option: ['Allen', 'Mahomes', 'Hurts'], expires: '604800' });
    const send = w.q('#pollMake button.gold');
    send.click();
    assert.ok(send.disabled);
    send.click();
    await settle(60);
    assert.match(w.q('#toast').textContent, /poll is live/);
    const posts = sent(w, '/polls', 'POST'); assert.strictEqual(posts.length, 1); assert.strictEqual(posts[0][0], '/polls');
    assert.deepStrictEqual(JSON.parse(JSON.stringify(posts[0][2])), { title: 'Best quarterback?', options: [{ text: 'Allen' }, { text: 'Mahomes' }, { text: 'Hurts' }], sport: 'Other', poll_type: 'opinion', expiresIn: 604800, root_zoo: true });
    assert.strictEqual(w.location.search, '?board=polls&poll=55'); assert.ok(w.q('#site-poll-55'));
  });
  await check('poll rejection preserves the draft and allows retry without false confirmation', async () => {
    let attempts = 0;
    const w = await open({ url: '?board=polls', answers: { ...POLLS, '/polls': () => {
      if (++attempts === 1) throw Object.assign(new Error('Poll rejected'), {
        status: 400, data: { errors: [{ msg: 'Please change the question.' }] }
      });
      return {};
    } } });
    fill(w, '#pollMake', { content: 'Best quarterback?', option: ['Allen', 'Mahomes'] });
    for (const expected of [/change the question/, /Check open polls/]) {
      await w.tap('#pollMake button.gold');
      assert.match(w.q('#pollMake .error').textContent, expected);
      assert.strictEqual(w.q('#pollAsk').value, 'Best quarterback?');
      assert.ok(!w.q('#pollMake button.gold').disabled);
      assert.ok(!w.q('#toast').textContent);
    }
  });
  await check('prediction quiz buttons publish, save answers and score once each', async () => {
    const parent = poll(77, { username: 'dana', question_count: 3 });
    const questions = [11, 12, 13].map(id => poll(id));
    const game = { parent, questions };
    const w = await open({ url: '?board=polls', answers: {
      ...POLLS, '/polls': { poll: parent }, '/polls/77': { poll: parent, options: [] },
      '/polls/77/game': game, '/polls/77/game/vote': { success: true, saved: 3, game },
      '/polls/77/game/resolve': { success: true, game: { ...game, parent: { ...parent, status: 'resolved' } } }
    } });
    const sendOnce = async (selector, path, method) => {
      const button = w.q(selector + ' button.gold');
      button.click();
      assert.ok(button.disabled);
      button.click();
      await settle(60);
      const writes = sent(w, path, method);
      assert.strictEqual(writes.length, 1);
      return writes[0][2];
    };
    await w.tap('[data-a=pollQuiz]');
    fill(w, '#quizMake', { title: 'Playoff predictions', closes: soon.slice(0, 16),
      ask: questions.map(q => q.title), choice: ['A', 'B', 'C', 'D', 'E', 'F'] });
    const created = await sendOnce('#quizMake', '/polls', 'POST');
    assert.strictEqual(created.sub_questions.length, 3);
    assert.match(w.q('#toast').textContent, /quiz is live/);
    for (const [action, method, key] of [['vote', 'POST', 'option_id'], ['resolve', 'PUT', 'winning_option_id']]) {
      if (action === 'resolve') await w.tap('[data-a=quizScore][data-v=on]');
      w.all('.quizq').forEach(row => { row.querySelector('input').checked = true; });
      const body = await sendOnce('#quizForm', '/polls/77/game/' + action, method);
      assert.deepStrictEqual(JSON.parse(JSON.stringify(body.answers)), questions.map(q => ({ question_id: q.id, [key]: q.options[0].id })));
    }
    assert.match(w.q('#toast').textContent, /standings are final/);
  });
  await check('today’s game fills the whole poll in one tap', async () => {
    const later = G('nfl9', { starts_at: soon }), w = await open({ url: '?board=polls', answers: { ...POLLS, '/root-zoo/games': { games: [later] } } });
    await w.tap('[data-a=pollFill]'); const f = w.q('#pollMake').elements; assert.match(f.content.value, /who are you with\?$/); assert.deepStrictEqual([...f.option].map((i) => i.value), ['Green Bay Packers', 'Chicago Bears']);
  });
  await check('one tap votes', async () => {
    const w = await open({ url: '?board=polls', answers: { ...POLLS, '/polls/1/vote': { success: true, poll: poll(1), options: poll(1).options, user_vote: { option_id: 11 } } } });
    const b = w.q('#site-poll-1 .poll button'); assert.ok(b); await w.tap(b); await settle(40);
    const v = sent(w, '/polls/1/vote', 'POST'); assert.strictEqual(v.length, 1); assert.match(JSON.stringify(v[0][2]), /11/);
  });
  await check('the poll of the day turns into its own address, and a missing poll says so', async () => {
    const w = await open({ url: '?board=polls&poll=today', answers: { ...POLLS, '/polls/featured': { featured: { id: 7 } } } }); await settle(40);
    assert.strictEqual(w.location.search, '?board=polls&poll=7'); assert.ok(w.q('#site-poll-7'));
    const gone = await open({ url: '?board=polls&poll=999', answers: { ...POLLS, '/polls/999': () => { throw Object.assign(new Error('x'), { status: 404 }); } } }); assert.match(gone.q('#stream').textContent, /no longer here/);
  });
  await check('a poll whose time has passed never sits under Open now', async () => {
    const w = await open({ url: '?board=polls', answers: { ...POLLS, '/polls?': { polls: [poll(1), poll(3, { voting_deadline: past })], pagination: { page: 1, pages: 1 } } } }); assert.ok(w.q('#site-poll-1')); assert.ok(!w.q('#site-poll-3'));
  });
  await check('trivia plays start to finish inside Contests', async () => {
    let round = 0; const q = (id) => ({ attempt_id: id, deadline_at: new Date(Date.now() + 3e4).toISOString(), server_time: new Date().toISOString(), question_number: id - 100, question: { id, question_text: 'Q' + id, category_name: 'NFL', difficulty: 'easy', time_limit_seconds: 30 }, answers: [{ id: 1, answer_text: 'Bears' }, { id: 2, answer_text: 'Packers' }] });
    const w = await open({ url: '?board=trivia', answers: { '/trivia/v2/categories': CATS, '/trivia/v2/sessions': { session_id: 's1', question_count: 2 }, '/trivia/v2/sessions/s1/next': () => (++round > 2 ? { session_complete: true, results: { total_questions: 2, correct_answers: 1, total_points: 140 } } : q(100 + round)),
      '/trivia/v2/attempts/101/answer': { is_correct: true, points_earned: 140, correct_answer: 'Bears' }, '/trivia/v2/attempts/102/answer': { is_correct: false, points_earned: 0, correct_answer: 'Bears' } } });
    assert.deepStrictEqual(words(w, '.triviacat h3'), ['NFL', 'NBA']); assert.strictEqual(tabsOf(w)[2], 'Trivia'); await w.tap('.triviacat [data-a=triviaPlay]'); await settle(40);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(sent(w, '/trivia/v2/sessions', 'POST')[0][2])), { category_slug: 'nfl', question_count: 10 }); assert.match(w.q('.triviaq').textContent, /Question 1 of 2/);
    assert.ok(w.q('[data-a=triviaLock]').disabled); await w.tap('[data-a=triviaChoose][data-v="1"]'); await w.tap('[data-a=triviaLock]'); assert.match(w.q('#triviaResult').textContent, /Correct\. \+140 pts/);
    await w.tap('[data-a=triviaNext]'); await w.tap('[data-a=triviaChoose][data-v="2"]'); await w.tap('[data-a=triviaLock]'); assert.match(w.q('#triviaResult').textContent, /Not this time.*Correct answer: Bears/);
    await w.tap('[data-a=triviaNext]'); assert.match(w.q('.triviadone').textContent, /1 of 2 right.*140.*50%/); assert.deepStrictEqual(w.errors, []); w.close();
  });
  await check('a sport link lands on that sport, and a visitor is sent to log in', async () => {
    const w = await open({ member: false, url: '?board=trivia&play=nfl', answers: { '/trivia/v2/categories': CATS } }); assert.match(w.q('.triviapick').textContent, /NFL Trivia/); assert.match(w.q('.triviapick a.gold').getAttribute('href'), /^\/login\/.*board%3Dtrivia/);
    await w.tap('.triviacat [data-a=triviaPlay]'); assert.strictEqual(sent(w, '/trivia/v2/sessions', 'POST').length, 0); assert.ok(w.q('dialog[open]'));
  });
  await check('another member’s trivia history opens from its old address', async () => {
    const w = await open({ url: '?board=trivia&tab=history&user=big_mike', answers: { '/trivia/v2/users/big_mike/history': { attempts: [{ question_text: EVIL, is_correct: true, points_earned: 90, category_name: 'NFL', settled_at: now }], pagination: { total: 1, pages: 1 } } } });
    assert.match(w.q('#stream').textContent, /big_mike on trivia.*1 question played/); assert.ok(!w.q('img[src=x]')); assert.strictEqual(sent(w, '/trivia/v2/me/stats').length, 0);
  });
  await check('one Leaderboards tab holds the pick’em, trivia and poll standings', async () => {
    const w = await open({ url: '?board=pickem&tab=leaders&of=trivia', answers: { '/trivia/v2/leaderboards': { leaderboard: [{ rank: 1, username: 'big_mike', points: 900, correct: 9, attempts: 10 }] }, '/polls/leaderboard': { leaderboard: [{ rank: 1, username: 'sal', total_points: 50 }] } } }); await settle(40);
    assert.match(w.q('#leaderBox').textContent, /big_mike.*900 pts/); await w.tap('[data-a=leadersOf][data-v=polls]'); await settle(40); assert.match(w.q('#leaderBox').textContent, /sal.*50 pts/);
  });
  await check('Winning Streaks never shows a member at or below zero units, on the card or the board', async () => {
    const r = (id, u) => ({ user_id: id, username: 'u' + id, display_name: 'Member' + id, current_streak: 6, current_from: past, best_streak: 6, best_from: past, best_to: now, won: 20, lost: 9, push: 0, net_units: u, win_pct: 60 });
    const w = await open({ answers: { '/root-zoo/streaks': { sport: 'all', market: 'all', mode: 'current', rules: 'R', items: [r(11, -87.4), r(12, 6.5), r(13, -105.2), r(14, 0), r(15, null)] } } });
    const card = w.q('#right .streaks').textContent; assert.match(card, /Member12/); assert.doesNotMatch(card, /Member1[1345]/);
    await w.tap('#right .streaks [data-a=streaks]'); assert.strictEqual(w.all('.streakboard li').length, 1); assert.match(w.q('.streakboard').textContent, /Member12/); assert.ok(sent(w, '/root-zoo/streaks').every(([p]) => p.includes('winners=1')));
  });
  console.log(n + ' passed'); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message.slice(0, 1500), '\n', String(e.stack).split('\n').filter((l) => /client-test/.test(l)).slice(0, 3).join('\n')); process.exit(1); });
