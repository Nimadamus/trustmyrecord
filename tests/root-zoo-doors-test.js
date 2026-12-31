/**
 * ZOO_DOORS_20261228 -- the old Polls, Trivia, Sports Talk, Chat and Compete addresses open the matching Root Zoo view, every deep link with them,
 * and the site menus have one door: The Root Zoo. Each shipped page's own script is run against a pretend address.
 *
 *   node tests/root-zoo-doors-test.js
 */
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
let n = 0; const MOVED = { 'sports-talk': '/root-zoo/?board=chat', chat: '/root-zoo/?board=chat', challenges: '/root-zoo/challenges/', 'tmr-challenges': '/root-zoo/tmr-challenges/', 'tmr-match': '/root-zoo/tmr-match/' };
const check = (name, fn) => { fn(); n++; console.log('ok - ' + name); };

const HOME = { polls: 'board=polls', 'polls/history': 'board=polls&show=closed', 'polls/preview': 'board=polls', 'polls-trivia': 'board=polls', trivia: 'board=trivia', 'trivia/history': 'board=trivia&tab=history', 'trivia/nfl': 'board=trivia&play=nfl', 'trivia/nba': 'board=trivia&play=nba', 'trivia/mlb': 'board=trivia&play=mlb', 'trivia/nhl': 'board=trivia&play=nhl' };
const go = (folder, tail = '') => {
  const url = new URL('https://trustmyrecord.com/' + folder + '/' + tail), sent = [];
  const script = read(folder + '/index.html').match(/<script>([\s\S]*?)<\/script>/)[1];
  vm.runInNewContext(script, { URLSearchParams, encodeURIComponent, window: { location: { search: url.search, hash: url.hash, replace: (to) => sent.push(to) } } });
  assert.strictEqual(sent.length, 1, folder + tail + ' must send the visitor on exactly once');
  assert.ok(sent[0].startsWith('/root-zoo/?'), 'never leaves the site'); return sent[0].slice('/root-zoo/?'.length);
};

check('every old address opens its Root Zoo view, with or without JavaScript', () => {
  for (const [folder, to] of Object.entries(HOME)) {
    assert.strictEqual(go(folder), to, folder);
    const page = read(folder + '/index.html'), href = '/root-zoo/?' + to.replace(/&/g, '&amp;');
    // AP-2 (2026-12-30): canonicalize directly to /root-zoo/ (no 2-hop chain through ?board=...),
    // while JS redirect, <noscript> refresh, and <a> link still open the exact ?board=... view.
    assert.ok(page.includes('<link rel="canonical" href="https://trustmyrecord.com/root-zoo/">'), folder + ' canonical');
    assert.ok(page.includes(`<noscript><meta http-equiv="refresh" content="0; url=${href}"></noscript>`), folder + ' without scripts');
    assert.ok(page.includes(`<a href="${href}">`), folder + ' plain link'); assert.doesNotMatch(page, /noindex/);
  }
});
check('no polls or trivia page is left behind outside the doors', () => {
  const found = []; const walk = (d) => { for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) e.isDirectory() ? walk(d + '/' + e.name) : e.name === 'index.html' && found.push(d); };
  ['polls', 'polls-trivia', 'trivia'].forEach(walk); assert.deepStrictEqual(found.sort(), Object.keys(HOME).sort());
});
check('poll deep links keep their poll', () => {
  assert.strictEqual(go('polls', '#poll-128'), 'board=polls&poll=128'); assert.strictEqual(go('polls', '?poll=128'), 'board=polls&poll=128'); assert.strictEqual(go('polls-trivia', '#poll-9'), 'board=polls&poll=9');
  assert.strictEqual(go('polls', '#today'), 'board=polls&poll=today'); assert.strictEqual(go('polls', '#create-fantasy'), 'board=polls&make=fantasy');
  for (const bad of ['?poll=abc', '#poll-x', '#poll-1234567890123', '#constructor']) assert.strictEqual(go('polls', bad), 'board=polls', bad);
});
check('trivia deep links keep their sport, standings and member', () => {
  assert.strictEqual(go('trivia', '#play=NFL'), 'board=trivia&play=nfl'); assert.strictEqual(go('trivia', '#leaderboard'), 'board=pickem&tab=leaders&of=trivia');
  assert.strictEqual(go('trivia', '#history'), 'board=trivia&tab=history'); assert.strictEqual(go('trivia', '#stats'), 'board=trivia&tab=history');
  assert.strictEqual(go('trivia/history', '?user=big_mike'), 'board=trivia&tab=history&user=big_mike'); assert.strictEqual(go('trivia/history', '?username=a%26b'), 'board=trivia&tab=history&user=a%26b');
  assert.strictEqual(go('trivia', '#play=../../x'), 'board=trivia');
});
check('campaign tags ride along and cannot change the view', () => {
  assert.strictEqual(go('polls', '?utm_source=x&utm_medium=social#poll-7'), 'board=polls&poll=7&utm_source=x&utm_medium=social');
  assert.strictEqual(go('trivia/nba', '?board=streaks&tab=history&ref=mail'), 'board=trivia&play=nba&ref=mail');
});
check('the doors match their generator', () => {
  const map = read('scripts/build_zoo_doors.py').match(/^DOORS = \{([\s\S]*?)^\}/m)[1];
  const moved = read('scripts/build_zoo_doors.py').match(/^MOVED = \{([\s\S]*?)^\}/m)[1];
  assert.deepStrictEqual(Object.fromEntries([...moved.matchAll(/"([^"]+)": \("([^"]+)", "/g)].map((m) => [m[1], m[2]])), MOVED);
  assert.deepStrictEqual(Object.fromEntries([...map.matchAll(/"([^"]+)": \("([^"]+)", "/g)].map((m) => [m[1], m[2]])), HOME);
});
// LIVE_CHAT_20261228: Sports Talk and Chat are one Live Chat, and Compete & Contests is inside Contests.
const follow = (folder, tail = '') => {
  const url = new URL('https://trustmyrecord.com/' + folder + '/' + tail), sent = [];
  const script = read(folder + '/index.html').match(/<script>([\s\S]*?)<\/script>/)[1];
  vm.runInNewContext(script, { URLSearchParams, encodeURIComponent, window: { location: { search: url.search, hash: url.hash, replace: (to) => sent.push(to) } } });
  assert.strictEqual(sent.length, 1, folder + tail); return sent[0];
};
check('old Sports Talk, Chat and contest addresses open their Root Zoo home, with or without JavaScript', () => {
  for (const [folder, to] of Object.entries(MOVED)) {
    assert.strictEqual(follow(folder), to, folder); const page = read(folder + '/index.html');
    const canonPath = to.split('?')[0];
    assert.ok(page.includes(`<link rel="canonical" href="https://trustmyrecord.com${canonPath}">`), folder + ' canonical');
    assert.ok(page.includes(`<noscript><meta http-equiv="refresh" content="0; url=${to}"></noscript>`), folder + ' without scripts'); assert.doesNotMatch(page, /noindex/);
    if (!to.includes('?')) assert.ok(read(to.slice(1) + 'index.html').length > 5000, folder + ' lands on a real page');
  }
  assert.strictEqual(follow('sports-talk'), follow('chat'), 'both land in the same room');
});
check('shared topics, replies, sports and contests survive the move', () => {
  assert.strictEqual(follow('sports-talk', '?thread=42&page=2#post-9'), '/root-zoo/?board=chat&thread=42&page=2#post-9');
  assert.strictEqual(follow('sports-talk', '?category=talk-nfl&utm_source=x'), '/root-zoo/?board=chat&category=talk-nfl&utm_source=x');
  assert.strictEqual(follow('chat', '?board=streaks'), '/root-zoo/?board=chat');
  assert.strictEqual(follow('tmr-challenges', '?id=17'), '/root-zoo/tmr-challenges/?id=17'); assert.strictEqual(follow('tmr-match', '?ref=mail#open'), '/root-zoo/tmr-match/?ref=mail#open');
});
const NAVS = ['static/js/tmr-ds-nav.js', 'static/js/tmr-sitewide.js'];
const strings = (js) => js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
check('the COMMUNITY dropdown on both site headers is only what is left outside The Root Zoo', () => {
  const kept = [['/community/', 'Community Home'], ['/root-zoo/', 'The Root Zoo'], ['/feed/', 'TMR Activity'], ['/forum/', 'Forums'], ['/messages/', 'Messages']];
  const list = (f, from) => { const js = strings(read(f)), at = js.indexOf(from); assert.ok(at > 0, f); return js.slice(at, js.indexOf('];', at)); };
  const ds = list(NAVS[0], 'var COMMUNITY = ['), wide = list(NAVS[1], 'const communityRoutes = [');
  const rows = (x) => [...x.matchAll(/\[\s*(['"])(\/[^'"]*)\1,\s*(['"])([^'"]+)\3\s*\]/g)].map((m) => [m[2], m[4]]);
  assert.deepStrictEqual(rows(ds), [...kept, ['/tmr-coin/', 'TMR Coin']]); assert.match(ds, /\['@sub', 'Online Gaming', SPORTS_GAMING\]/);
  assert.deepStrictEqual(rows(wide), kept); assert.match(read(NAVS[1]), /Online Gaming/); assert.match(read(NAVS[1]), /\/tmr-coin\//);
});
check('no site menu or footer links a moved page or names one', () => {
  for (const f of [...NAVS, 'static/js/tmr-linkhub.js']) {
    const js = strings(read(f)); assert.doesNotMatch(js, /['"](?:https:\/\/trustmyrecord\.com)?\/(?:sports-talk|chat|challenges|tmr-challenges|tmr-match)\/?['"#?]/, f);
  }
  // The page title table ("chat.html": [...]) is not a menu.
  for (const f of NAVS) assert.doesNotMatch(strings(read(f)).replace(/^\s*"[a-z-]+\.html": \[.*$/gm, ''), /['">](?:Sports Talk|Chat|Compete (?:&|&amp;) Contests|Polls|Trivia)['"<]/, f);
});
check('no page has its own hand written link to a moved page', () => {
  const bad = []; const { execFileSync } = require('child_process');
  let out = ''; try { out = execFileSync('git', ['grep', '-oE', 'href="(https://trustmyrecord\\.com)?/(sports-talk|chat|challenges|tmr-challenges|tmr-match)/?["?#][^>]*', '--', '*.html', '*.js', ':!tests'], { cwd: root, windowsHide: true }).toString(); } catch (e) { if (e.status !== 1) throw e; }
  // A link a member typed into a post (rel="nofollow ugc") is theirs and stays as written.
  bad.push(...out.split('\n').filter((l) => l && !/nofollow ugc/.test(l))); assert.deepStrictEqual(bad, []);
});
check('the site menus have no Polls or Trivia link and do have The Root Zoo', () => {
  for (const f of ['static/js/tmr-ds-nav.js', 'static/js/tmr-sitewide.js']) {
    const js = read(f); assert.doesNotMatch(js, /['"](?:https:\/\/trustmyrecord\.com)?\/(?:polls|trivia|polls-trivia)\/?['"#?]/, f); assert.match(js, /\/root-zoo\//, f); assert.match(js, /The Root Zoo/, f);
  }
});
check('the sitemap lists The Root Zoo and none of the doors', () => {
  const locs = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  for (const p of ['', 'challenges/', 'tmr-challenges/', 'tmr-match/']) assert.ok(locs.includes('https://trustmyrecord.com/root-zoo/' + p), p);
  assert.deepStrictEqual(locs.filter((l) => /\.com\/(sports-talk|chat|challenges|tmr-challenges|tmr-match)(\/|$)/.test(l)), []); assert.deepStrictEqual(locs.filter((l) => /\/(polls|trivia|polls-trivia)(\/|$)/.test(l)), []);
});
console.log(n + ' passed');
