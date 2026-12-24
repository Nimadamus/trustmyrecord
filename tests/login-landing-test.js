/**
 * LOGIN_LANDS_ON_ROOT_ZOO_20261224 -- a plain login lands on The Root Zoo, every asked-for page still wins.
 *
 *   node tests/login-landing-test.js
 */
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), html = fs.readFileSync(path.join(root, 'login', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const from = html.indexOf('function safeNextPath('), to = html.indexOf('(function wireLoginPwToggle');
assert.ok(from > 0 && to > from);
const code = html.slice(from, to), ON = 'var LOGIN_LANDS_ON_ROOT_ZOO = true;';
assert.strictEqual(code.split('LOGIN_LANDS_ON_ROOT_ZOO = ').length, 2, 'one switch');
function land(search, { on = true, saved = null } = {}) {
  const store = saved === null ? {} : { tmr_post_auth_redirect: saved }, went = [];
  const location = { search, origin: 'https://trustmyrecord.com', replace: (u) => went.push(u) };
  const src = code.replace(/LOGIN_LANDS_ON_ROOT_ZOO = \w+;/, `LOGIN_LANDS_ON_ROOT_ZOO = ${on};`);
  vm.runInNewContext(src + ';finishLoginRedirect({id:1})', { URL, URLSearchParams, location, window: { location }, sessionStorage: { getItem: (k) => store[k] ?? null, removeItem: (k) => { delete store[k]; } } });
  assert.strictEqual(went.length, 1, 'exactly one destination'); return went[0];
}
let n = 0; const check = (name, fn) => { fn(); n++; console.log('ok - ' + name); };
const q = encodeURIComponent;
check('the switch ships on', () => assert.ok(code.includes(ON)));
check('a plain login lands on The Root Zoo, or the dashboard with the switch off', () => {
  assert.strictEqual(land(''), '/root-zoo/'); assert.strictEqual(land('', { on: false }), '/home/');
  assert.strictEqual(land('?utm_source=x'), '/root-zoo/'); assert.strictEqual(land('', { saved: 'welcome' }), '/root-zoo/');
});
const pages = ['/home/', '/sportsbook/', '/pro/picks/', '/profile/?user=fan1', '/profile/', '/root-zoo/?post=9', '/pro/?checkout=success&session_id=cs_test_1', '/subscribe/?plan=pro&return=1', '/nfl-simulator/?game=401#result', '/polls/#poll-4', '/reset-password/?token=abc'];
for (const on of [true, false]) for (const key of ['next', 'redirect', 'return']) check(`?${key}= always wins, switch ${on ? 'on' : 'off'}`, () => { for (const p of pages) assert.strictEqual(land(`?${key}=${q(p)}`, { on }), p); });
check('next comes before return', () => assert.strictEqual(land(`?return=${q('/polls/')}&next=${q('/pro/picks/')}`), '/pro/picks/'));
check('simulator research links keep their exact address', () => {
  const p = '/betlegend-pro/app/?q=a%26b&blp_src=sim'; for (const on of [true, false]) assert.strictEqual(land('?next=' + q(p), { on }), p + '#matchup');
});
check('a saved sportsbook return still goes to the sportsbook', () => { for (const saved of ['picks', 'sportsbook']) for (const on of [true, false]) assert.strictEqual(land('', { saved, on }), '/sportsbook/'); });
check('an address on another site is refused and falls to the default', () => {
  for (const key of ['next', 'redirect', 'return']) for (const bad of ['https://evil.example/', '//evil.example', '/\\evil.example', '/\t/evil.example', 'javascript:alert(1)']) assert.strictEqual(land(`?${key}=${q(bad)}`), '/root-zoo/', bad);
});
check('no direct page visit is sent to The Root Zoo', () => {
  for (const f of ['home', 'sportsbook', 'pro/picks', 'profile']) assert.doesNotMatch(fs.readFileSync(path.join(root, f, 'index.html'), 'utf8'), /location\.(replace|assign)\(\s*['"]\/root-zoo|location(\.href)?\s*=\s*['"]\/root-zoo|http-equiv=["']refresh["'][^>]*root-zoo/i, f);
});
console.log(`\n${n} passed`);
