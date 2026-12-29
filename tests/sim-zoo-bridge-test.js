/**
 * SIM_ZOO_BRIDGE_20261224 -- "Discuss in Root Zoo": the draft is short plain text built from checked
 * fields, and nothing hostile in a simulator result or in browser storage can become markup.
 * No network: the shipped files run in jsdom.
 *
 *   node tests/sim-zoo-bridge-test.js
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const bridge = read('static/js/tmr-zoo-bridge.js'), zoo = read('root-zoo/zoo.js'), page = read('root-zoo/index.html');
const KEY = 'tmr_zoo_sim_draft';
const SPORTS = ['nfl', 'nba', 'nhl', 'mlb'];
let n = 0;
const check = async (name, fn) => { await fn(); n++; console.log('ok - ' + name); };
const settle = () => new Promise((r) => setTimeout(r, 30));

function simPage() {
  const dom = new JSDOM('<!doctype html><body><main><div id="box">result</div><p id="after"></p></main></body>', { url: 'https://x.test/nfl-simulator/', runScripts: 'outside-only' });
  dom.window.eval(bridge);
  return dom.window;
}
const result = (w, more = {}) => w.document.dispatchEvent(new w.CustomEvent('tmr:sim-result', { detail: { sport: 'nfl', away: { name: 'Houston Texans', abbr: 'HOU' }, home: { name: 'Philadelphia Eagles', abbr: 'PHI' },
  away_wp: 0.382, home_wp: 0.618, winner: 'home', simulations: 10000, anchor: w.document.getElementById('box'), ...more } }));
const press = (w) => { const a = w.document.querySelector('.tmr-zoo-bridge a'); a.addEventListener('click', (e) => e.preventDefault()); a.click(); };

// The real Root Zoo page and script, with a stand-in for the TMR API.
async function rootZoo(search, stored, user) {
  const dom = new JSDOM(page.replace(/<script[\s\S]*?<\/script>/g, ''), { url: 'https://x.test/root-zoo/' + search, runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window, sent = [];
  w.scrollTo = () => {}; w.crypto.randomUUID = () => 'k'; w.pwned = 0;
  w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); };
  if (stored !== undefined) w.localStorage.setItem(KEY, typeof stored === 'string' ? stored : JSON.stringify(stored));
  w.api = { ready: Promise.resolve(), isLoggedIn: () => !!user, getCurrentUser: async () => ({ user }),
    request: async (u, o = {}) => { if (o.method === 'POST') sent.push([u, o.body]); return { items: [], teams: [], polls: [], trivia: null, drafts: [], more: false }; } };
  w.eval('var api=window.api,auth=window.auth={currentUser:' + JSON.stringify(user || null) + '};');
  w.eval(bridge); w.eval(read('root-zoo/zoo-polls.js')); w.eval(read('root-zoo/zoo-trivia.js')); w.eval(read('root-zoo/zoo-chat.js')); w.eval(zoo); await settle();
  return { w, sent, dialog: w.document.querySelector('dialog'), text: () => w.document.querySelector('#writer textarea')?.value };
}
const draft = (more = {}) => ({ sport: 'nfl', away: 'Houston Texans', home: 'Philadelphia Eagles', winner: 'home', pct: 61.8, runs: 10000, at: Date.now(), ...more });
const EXPECTED = 'NFL simulation: Houston Texans at Philadelphia Eagles\n\nThe TMR model gives the Philadelphia Eagles a 61.8% chance to win across 10,000 simulations.\n\nMy take: ';
const EVIL = '<img src=x onerror="window.pwned=1"><script>window.pwned=1</scr' + 'ipt>';

(async () => {
  await check('one button under the result, reused on every rerun', () => {
    const w = simPage(); result(w); result(w); result(w, { away_wp: 0.7, home_wp: 0.3, winner: 'away' });
    const all = w.document.querySelectorAll('.tmr-zoo-bridge a'); assert.strictEqual(all.length, 1);
    assert.strictEqual(all[0].textContent, 'Join the Game Room Debate →'); assert.strictEqual(all[0].getAttribute('href'), '/root-zoo/?compose=sim');
    assert.strictEqual(w.document.getElementById('box').nextSibling.className, 'tmr-zoo-bridge');
    press(w); assert.match(w.TMRZooBridge.take(), /gives the Houston Texans a 70% chance/);
  });
  await check('no button without a real result, and nothing is saved until it is pressed', () => {
    const w = simPage(); result(w, { away: null }); result(w, { sport: 'cricket' }); result(w, { home_wp: undefined }); result(w, { away_wp: 'x' });
    assert.strictEqual(w.document.querySelector('.tmr-zoo-bridge'), null);
    result(w); assert.strictEqual(w.localStorage.getItem(KEY), null);
  });
  await check('all four sports write the same plain draft, with an even game said plainly', () => {
    const w = simPage(); assert.strictEqual(w.TMRZooBridge.text(draft()), EXPECTED);
    for (const s of SPORTS) assert.ok(w.TMRZooBridge.text(draft({ sport: s })).startsWith(s.toUpperCase() + ' simulation: '));
    assert.match(w.TMRZooBridge.text(draft({ winner: null, pct: 50, runs: null })), /has this one even\.\n/);
  });
  await check('hostile team names lose every markup character before they are saved', () => {
    const w = simPage(); result(w, { away: { name: EVIL }, home: { name: 'A\u0000\u202e"`{}=/\\:;\nB' } }); press(w);
    const raw = w.localStorage.getItem(KEY), t = w.TMRZooBridge.take();
    for (const s of [JSON.parse(raw).away, JSON.parse(raw).home, t.replace(/^NFL simulation: /, '')]) assert.doesNotMatch(s, /[<>"`{}=\/\\;\u0000\u202e]/);
    assert.ok(JSON.parse(raw).away.length <= 60);
  });
  await check('length is capped and wrong types, sports, numbers and ages are refused', () => {
    const { TMRZooBridge: b, localStorage: ls } = simPage();
    assert.ok(b.text(draft({ away: 'x'.repeat(5000), home: 'y'.repeat(5000) })).length <= 600);
    for (const bad of [null, [], 'text', { sport: '__proto__' }, draft({ sport: 'constructor' }), draft({ away: {} }), draft({ away: '<>' }), draft({ pct: '61' }), draft({ pct: NaN }), draft({ pct: 101 })]) assert.strictEqual(b.text(bad), '');
    assert.doesNotMatch(b.text(draft({ runs: '<b>' })), /simulations/);
    for (const raw of ['{', 'null', '"x"', JSON.stringify(draft({ at: Date.now() - 25 * 36e5 })), JSON.stringify(draft({ at: Date.now() + 36e5 })), JSON.stringify(draft({ at: undefined })), JSON.stringify(draft({ junk: 'z'.repeat(2000) }))]) {
      ls.setItem(KEY, raw); assert.strictEqual(b.take(), '', raw.slice(0, 40)); assert.strictEqual(ls.getItem(KEY), null);
    }
  });
  const fan = { id: 7, username: 'fan', favorite_teams: [] };
  await check('member: the composer opens filled in, the address is cleaned, and Publish sends that text once', async () => {
    const z = await rootZoo('?compose=sim', draft(), fan);
    assert.strictEqual(z.text(), EXPECTED); assert.strictEqual(z.w.location.search, '');
    const form = z.w.document.querySelector('#writer'); form.querySelector('textarea').value += 'Eagles by a field goal.';
    form.dispatchEvent(new z.w.SubmitEvent('submit', { bubbles: true, cancelable: true, submitter: form.querySelector('[value=publish]') })); await settle();
    const posts = z.sent.filter(([u]) => /\/feed$/.test(u)); assert.strictEqual(posts.length, 1);
    const body = typeof posts[0][1] === 'string' ? JSON.parse(posts[0][1]) : posts[0][1];
    assert.strictEqual(body.content, (EXPECTED + 'Eagles by a field goal.').trim()); assert.strictEqual(z.w.localStorage.getItem(KEY), null);
  });
  await check('visitor: the join window shows, and join and log in both come back to the kept draft', async () => {
    const z = await rootZoo('?compose=sim', draft(), null);
    assert.ok(z.dialog.hasAttribute('open')); assert.match(z.dialog.textContent, /post your take on this matchup/); assert.strictEqual(z.text(), undefined);
    const back = encodeURIComponent('/root-zoo/?compose=sim');
    assert.deepStrictEqual([...z.dialog.querySelectorAll('.joinrow a')].map((a) => a.getAttribute('href')), ['/register/?return=' + back, '/login/?next=' + back]);
    assert.ok(z.w.localStorage.getItem(KEY));
  });
  await check('tampered storage never becomes markup or script in Root Zoo', async () => {
    for (const bad of [draft({ away: EVIL, home: '"><svg onload=pwned=1>' }), draft({ sport: EVIL }), EVIL, { at: Date.now(), body: EVIL, text: EVIL }]) {
      const z = await rootZoo('?compose=sim', bad, fan); assert.strictEqual(z.w.pwned, 0);
      assert.strictEqual(z.dialog.querySelectorAll('img,script,svg[onload]').length, 0); assert.doesNotMatch(z.text() || '', /[<>]/);
    }
  });
  await check('nothing opens without the button: a plain visit, an empty draft, text in the address, a shared post', async () => {
    for (const [q, d] of [['', draft()], ['?compose=sim', undefined], ['?compose=' + encodeURIComponent(EVIL), draft()], ['?compose=sim&body=' + encodeURIComponent(EVIL), undefined], ['?post=5&compose=sim', draft()]]) {
      const z = await rootZoo(q, d, fan); assert.strictEqual(z.text(), undefined, q); assert.strictEqual(z.w.pwned, 0);
    }
  });
  await check('an official simulator post opens our simulator; lookalike addresses stay plain outside links', () => {
    const s = zoo.indexOf('const streamUrl='), e = zoo.indexOf('function followButton(');
    const text = new Function('safe', 'btn', zoo.slice(s, e) + ';return articleText;')((v) => String(v ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';'), () => '');
    assert.match(text({ post_type: 'link', content: 'Agree or fade?\nhttps://trustmyrecord.com/nfl-simulator/' }), /<a class="external" href="\/nfl-simulator\/">Open the NFL simulator →<\/a>$/);
    for (const u of ['https://trustmyrecord.com.evil.test/nfl-simulator/', 'https://trustmyrecord.com/nfl-simulator/?x=1', 'https://evil.test/nfl-simulator/']) assert.match(text({ post_type: 'link', content: 'x\n' + u }), /target="_blank" rel="noopener noreferrer"/);
  });
  await check('the four simulators and Root Zoo load this exact file, once', () => {
    const v = crypto.createHash('sha256').update(bridge).digest('hex').slice(0, 12);
    for (const f of [...SPORTS.map((s) => s + '-simulator/index.html'), 'root-zoo/index.html']) assert.strictEqual(read(f).split('/static/js/tmr-zoo-bridge.js?v=' + v).length, 2, f);
    assert.ok(page.indexOf('tmr-zoo-bridge.js') < page.indexOf('./zoo.js')); assert.ok(page.includes('./zoo.js?v=' + crypto.createHash('sha256').update(zoo).digest('hex').slice(0, 12)));
  });
  await check('the bridge never touches a simulation, the free runs or Pro', () => {
    assert.doesNotMatch(bridge.replace(/\/\*[\s\S]*?\*\//g, ''), /fetch|XMLHttp|request\(|premium|quota|runs_left|innerHTML|eval/);
  });
  console.log(`\n${n} checks passed`); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
