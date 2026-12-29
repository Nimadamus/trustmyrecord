/**
 * ZOO_DOORS_20261228 -- the old Polls and Trivia addresses open the matching Root Zoo view, every deep link with them,
 * and the site menus have one door: The Root Zoo. Each shipped page's own script is run against a pretend address.
 *
 *   node tests/root-zoo-doors-test.js
 */
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
let n = 0; const check = (name, fn) => { fn(); n++; console.log('ok - ' + name); };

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
    assert.ok(page.includes(`<link rel="canonical" href="https://trustmyrecord.com${href}">`), folder + ' canonical');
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
  assert.deepStrictEqual(Object.fromEntries([...map.matchAll(/"([^"]+)": \("([^"]+)", "/g)].map((m) => [m[1], m[2]])), HOME);
});
check('the site menus have no Polls or Trivia link and do have The Root Zoo', () => {
  for (const f of ['static/js/tmr-ds-nav.js', 'static/js/tmr-sitewide.js']) {
    const js = read(f); assert.doesNotMatch(js, /['"](?:https:\/\/trustmyrecord\.com)?\/(?:polls|trivia|polls-trivia)\/?['"#?]/, f); assert.match(js, /\/root-zoo\//, f); assert.match(js, /The Root Zoo/, f);
  }
});
check('the sitemap lists The Root Zoo and none of the doors', () => {
  const locs = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.includes('https://trustmyrecord.com/root-zoo/')); assert.deepStrictEqual(locs.filter((l) => /\/(polls|trivia|polls-trivia)(\/|$)/.test(l)), []);
});
console.log(n + ' passed');
