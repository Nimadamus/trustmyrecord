/**
 * ROOT_ZOO_RECEIPTS_20261224 -- a receipt carries public fields only, copied by name.
 *
 *   node tests/root-zoo-receipt-test.js
 */
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'root-zoo', f), 'utf8').replace(/\r\n/g, '\n');
const box = { window: {}, URLSearchParams, Intl };
vm.runInNewContext(read('receipt.js'), box);
const R = box.window.TMRReceipt, plain = (v) => JSON.parse(JSON.stringify(v));
let n = 0; const check = (name, fn) => { fn(); n++; console.log('ok - ' + name); };
const card = (o = {}) => ({ username: 'fan1', display_name: 'Fan One', favorite_team: 'Buffalo Bills', day: '2026-12-23', record: { won: 27, lost: 12, push: 3, net_units: 30.46 }, ...o });
const pick = (o = {}) => ({ id: 42, text: 'Bills -3.5', odds: -110, league: 'NFL', matchup: 'Jets @ Bills', status: 'open', ...o });

check('a pick receipt has the public fields and nothing else', () => {
  assert.deepStrictEqual(plain(R.pick(card(), pick())), { kind: 'pick', username: 'fan1', name: 'Fan One', team: 'Buffalo Bills', badge: '', record: { score: '27–12–3', units: '+30.46u', up: true, down: false },
    text: 'Bills -3.5', odds: '-110', league: 'NFL', matchup: 'Jets @ Bills', day: 'Dec 23, 2026', locked: '', status: 'OPEN', link: 'https://trustmyrecord.com/root-zoo/pick/42/', shown: 'trustmyrecord.com/profile/?user=fan1', file: 42 });
});
check('stakes, private flags and paid fields riding along never reach the picture, text or link', () => {
  const secret = { stake: 'SECRET1', units: 'SECRET2', units_risked: 'SECRET3', is_private: 'SECRET4', email: 'SECRET5', notes: 'SECRET6', analysis: 'SECRET7', price: 'SECRET8', roi: 'SECRET9', bankroll: 'SECRET10' };
  const d = R.pick(card({ ...secret, record: { won: 1, lost: 0, push: 0, net_units: 1, ...secret } }), pick(secret)), t = R.trivia({ username: 'fan1', ...secret }, { correct: 8, total: 10, category: 'NFL', ...secret }, '2026-12-24');
  for (const x of [d, t]) assert.doesNotMatch(JSON.stringify([x, R.words(x), R.xLink(x), R.alt(x), R.fileName(x)]), /SECRET/);
  assert.deepStrictEqual(Object.keys(plain(t)).sort(), ['badge', 'category', 'day', 'file', 'kind', 'link', 'name', 'perfect', 'score', 'shown', 'team', 'username']);
});
check('the exact lock time is on the receipt, in Pacific time all year, and the day stands in when there is none', () => {
  const at = (locked_at) => R.pick(card(), pick({ locked_at }));
  assert.strictEqual(at('2026-12-24T19:12:30.000Z').locked, 'Locked Dec 24, 2026, 11:12 AM PT'); assert.strictEqual(at('2026-07-04T06:30:00Z').locked, 'Locked Jul 3, 2026, 11:30 PM PT');
  assert.match(R.alt(at('2026-12-24T19:12:30Z')), /NFL\. Jets @ Bills\. Locked Dec 24, 2026, 11:12 AM PT\./);
  for (const bad of [undefined, null, '', 'nope']) { assert.strictEqual(at(bad).locked, ''); assert.match(R.alt(at(bad)), /Dec 23, 2026/); assert.doesNotMatch(R.alt(at(bad)), /Locked|Invalid|1970/); }
});
check('every status has its own stamp and an unknown one shows none', () => {
  assert.deepStrictEqual(['open', 'won', 'lost', 'push', 'void', 'cancelled', 'odd'].map((status) => R.pick(card(), pick({ status })).status), ['OPEN', 'WON', 'LOST', 'PUSH', 'VOID', 'VOID', '']);
});
check('the record is read, never worked out', () => {
  const rec = (record) => plain(R.pick(card({ record }), pick()).record);
  assert.deepStrictEqual(rec({ won: 5, lost: 9, push: 0, net_units: -4.5 }), { score: '5–9', units: '−4.50u', up: false, down: true });
  assert.strictEqual(rec({ won: 5, lost: 9, push: 0 }).units, ''); assert.strictEqual(rec({ won: 0, lost: 0, push: 0, net_units: 0 }), null); assert.strictEqual(rec(null), null);
});
check('missing odds, team and matchup are left out', () => {
  const d = R.pick(card({ favorite_team: null, display_name: '' }), pick({ odds: null, matchup: null }));
  assert.strictEqual(d.odds, ''); assert.strictEqual(d.team, ''); assert.strictEqual(d.name, 'fan1');
  assert.doesNotMatch(JSON.stringify([d, R.words(d), R.alt(d)]), /null|undefined|NaN/);
  assert.strictEqual(R.pick(card(), pick({ odds: 150 })).odds, '+150');
});
check('a site-run account is marked on its receipt', () => {
  assert.strictEqual(R.pick(card({ author_persona: { badge: 'TMR Persona' } }), pick()).badge, 'TMR Persona'); assert.strictEqual(R.pick(card({ author_is_official_bot: true }), pick()).badge, 'Official');
});
check('hidden and direction-changing characters are removed and long text is cut', () => {
  const d = R.pick(card({ display_name: 'A\u202Eevil\u0000\n\u200bB' }), pick({ text: 'x'.repeat(500) }));
  assert.strictEqual(d.name, 'A evil B'); assert.strictEqual(d.text.length, 90);
});
check('links keep to TrustMyRecord and cannot be broken out of', () => {
  const d = R.pick(card({ username: 'a&b"><script>#x' }), pick({ id: 'x"><script>' })), url = new URL(d.link);
  assert.strictEqual(url.origin, 'https://trustmyrecord.com'); assert.strictEqual(url.searchParams.get('user'), 'a&b"><script>#x'); assert.strictEqual(url.hash, '');
  const x = new URL(R.xLink(d)); assert.strictEqual(x.origin + x.pathname, 'https://x.com/intent/post'); assert.strictEqual(x.searchParams.get('url'), d.link);
  assert.match(R.fileName(d), /^trustmyrecord-[a-z0-9-]+\.png$/); assert.doesNotMatch(R.xLink(d), /["<>]/);
});
check('the post text never tags a stranger on X', () => {
  assert.strictEqual(R.words(R.pick(card({ display_name: '@fan #1' }), pick({ status: 'won' }))), 'Winner from fan 1: Bills -3.5 (-110), Jets at Bills. Verified on TrustMyRecord.');
});
check('a trivia receipt dares the next fan', () => {
  const t = (correct, category = 'NFL') => R.trivia({ username: 'fan1' }, { correct, total: 10, category }, '2026-12-24');
  assert.strictEqual(R.words(t(8)), '8/10 on NFL Trivia. Can you beat it?'); assert.strictEqual(R.words(t(10)), '10/10 on NFL Trivia. Can you match it?');
  assert.strictEqual(R.words(t(8, 'NBA Trivia')), '8/10 on NBA Trivia. Can you beat it?'); assert.strictEqual(t(8).link, 'https://trustmyrecord.com/root-zoo/');
});
check('the page loads this exact file, before the script that uses it', () => {
  const html = read('index.html');
  for (const f of ['receipt.js', 'zoo.js', 'zoo.css']) assert.ok(html.includes(`./${f}?v=${crypto.createHash('sha256').update(read(f)).digest('hex').slice(0, 12)}`), f + ' is not pinned to its content');
  assert.ok(html.indexOf('./receipt.js') < html.indexOf('./zoo.js'));
});
check('visitors may use every share button and the window never shows raw text', () => {
  const zoo = read('zoo.js'), open = zoo.match(/^const openToAll=.*$/m)[0];
  for (const a of ['receipt', 'scoreReceipt', 'saveReceipt', 'copyReceipt', 'copyReceiptLink']) { assert.ok(open.includes(`'${a}'`), a); assert.ok(zoo.includes(`case '${a}'`), a); }
  assert.ok(zoo.includes('href="${safe(TMRReceipt.xLink(data))}"')); assert.ok(zoo.includes('value="${safe(link)}"'));
});
check('the download link is in the page when it is clicked, then removed', () => {
  assert.ok(read('zoo.js').includes('document.body.append(link);link.click();link.remove();'));
});
console.log(`\n${n} passed`);
