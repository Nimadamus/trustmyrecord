/**
 * TOOLS_PACKET17_20261225 -- "Discuss in Root Zoo" from the Model Builder and Trend Spotter, plus the
 * page fixes that shipped with it. No network: the shipped files run in jsdom or are read as text.
 *
 *   node tests/tools-packet17-test.js
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const doc = (f) => new JSDOM(read(f).replace(/<script(?![^>]*json)[\s\S]*?<\/script>/g, '')).window.document;
const bridge = read('static/js/tmr-zoo-bridge.js'), zoo = read('root-zoo/zoo.js'), zooPage = read('root-zoo/index.html');
const KEY = 'tmr_zoo_tool_draft', SIMS = ['nfl', 'nba', 'nhl', 'mlb'];
const EVIL = '<img src=x onerror="window.pwned=1"><script>window.pwned=1</scr' + 'ipt>';
let n = 0;
const check = async (name, fn) => { await fn(); n++; console.log('ok - ' + name); };
const settle = () => new Promise((r) => setTimeout(r, 30));
const model = (more = {}) => ({ kind: 'model', unit: 'picks', sport: 'NBA', label: 'Road underdogs', sample: 156, record: '104-52', roi: 4.2, at: Date.now(), ...more });
const trend = (more = {}) => ({ kind: 'trend', unit: 'games', sport: 'NFL', label: 'Kansas City Chiefs are 41-18 as a favorite.', sample: 59, record: '41-18', rate: 69.49, at: Date.now(), ...more });
const MODEL_TEXT = 'NBA backtest: Road underdogs\n\nRecord: 104-52 across 156 graded picks. ROI: +4.20%.\n\nMy take: ';

function toolPage() {
  const dom = new JSDOM('<!doctype html><body><div id="tiles"></div><p></p></body>', { url: 'https://x.test/model-builder/', runScripts: 'outside-only' });
  dom.window.eval(bridge);
  return dom.window;
}
async function rootZoo(search, stored, user) {
  const dom = new JSDOM(zooPage.replace(/<script[\s\S]*?<\/script>/g, ''), { url: 'https://x.test/root-zoo/' + search, runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  w.scrollTo = () => {}; w.crypto.randomUUID = () => 'k'; w.pwned = 0;
  w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); };
  if (stored !== undefined) w.localStorage.setItem(KEY, JSON.stringify(stored));
  w.api = { ready: Promise.resolve(), isLoggedIn: () => !!user, getCurrentUser: async () => ({ user }), request: async () => ({ items: [], teams: [], polls: [], trivia: null, drafts: [], more: false }) };
  w.eval('var api=window.api,auth=window.auth={currentUser:' + JSON.stringify(user || null) + '};');
  w.eval(bridge); w.eval(read('root-zoo/zoo-polls.js')); w.eval(read('root-zoo/zoo-trivia.js')); w.eval(read('root-zoo/zoo-chat.js')); w.eval(zoo); await settle();
  return { w, dialog: w.document.querySelector('dialog'), text: () => w.document.querySelector('#writer textarea')?.value };
}

(async () => {
  await check('the draft states sport, sample, record and the return, in plain text', () => {
    const b = toolPage().TMRZooBridge;
    assert.strictEqual(b.toolText(model()), MODEL_TEXT);
    assert.strictEqual(b.toolText(trend()), 'NFL trend: Kansas City Chiefs are 41-18 as a favorite\n\nRecord: 41-18 across 59 games. Win rate: 69.5%.\n\nMy take: ');
    assert.match(b.toolText(model({ unit: 'games', roi: -4.3, roiGames: 24667 })), /Closing moneyline ROI: -4\.30% over 24,667 priced games\./);
    assert.doesNotMatch(b.toolText(model({ roi: null })), /ROI/);
  });
  await check('one button after the result; the draft is saved only when it is pressed', () => {
    const w = toolPage(), tiles = w.document.getElementById('tiles');
    w.TMRZooBridge.tool(model(), tiles);
    const a = tiles.nextSibling.querySelector('a');
    assert.strictEqual(a.textContent, 'Discuss in Root Zoo'); assert.strictEqual(a.getAttribute('href'), '/root-zoo/?compose=tool');
    assert.strictEqual(w.localStorage.getItem(KEY), null);
    a.addEventListener('click', (e) => e.preventDefault()); a.click();
    assert.strictEqual(w.TMRZooBridge.take('tool'), MODEL_TEXT);
  });
  await check('no button without a real record', () => {
    const w = toolPage(), t = w.document.getElementById('tiles');
    for (const bad of [null, {}, model({ record: '104 and 52' }), model({ record: EVIL }), model({ sample: 0 }), model({ sample: '156' }), model({ kind: 'sim' }), model({ label: '<>' }), model({ sport: null })]) assert.strictEqual(w.TMRZooBridge.tool(bad, t), null);
    assert.strictEqual(w.document.querySelector('.tmr-zoo-bridge'), null);
  });
  await check('hostile names lose every markup character and the length is capped', () => {
    const b = toolPage().TMRZooBridge;
    assert.doesNotMatch(b.toolText(model({ sport: EVIL, label: EVIL + '\u0000\u202e`{}\\;' })), /[<>"`{}=\\;\u0000\u202e]/);
    assert.ok(b.toolText(model({ label: 'word '.repeat(5000) })).length <= 600);
    assert.doesNotMatch(b.toolText(model({ roi: EVIL, rate: '70' })), /ROI|Win rate/);
  });
  await check('old, future and oversized drafts are dropped', () => {
    const { TMRZooBridge: b, localStorage: ls } = toolPage();
    for (const d of [model({ at: Date.now() - 25 * 36e5 }), model({ at: Date.now() + 36e5 }), model({ junk: 'z'.repeat(2000) })]) {
      ls.setItem(KEY, JSON.stringify(d)); assert.strictEqual(b.take('tool'), ''); assert.strictEqual(ls.getItem(KEY), null);
    }
  });
  const fan = { id: 7, username: 'fan', favorite_teams: [] };
  await check('Root Zoo member: the composer opens filled in', async () => {
    const z = await rootZoo('?compose=tool', model(), fan);
    assert.strictEqual(z.text(), MODEL_TEXT); assert.strictEqual(z.w.location.search, '');
  });
  await check('Root Zoo visitor: join and log in both come back to the kept draft', async () => {
    const z = await rootZoo('?compose=tool', model(), null), back = encodeURIComponent('/root-zoo/?compose=tool');
    assert.match(z.dialog.textContent, /post your take on this research/);
    assert.deepStrictEqual([...z.dialog.querySelectorAll('.joinrow a')].map((a) => a.getAttribute('href')), ['/register/?return=' + back, '/login/?next=' + back]);
    assert.ok(z.w.localStorage.getItem(KEY));
  });
  await check('tampered storage never becomes markup, and a sim address never opens a tool draft', async () => {
    for (const d of [model({ label: EVIL }), trend({ sport: EVIL }), { at: Date.now(), text: EVIL }]) {
      const z = await rootZoo('?compose=tool', d, fan);
      assert.strictEqual(z.w.pwned, 0); assert.strictEqual(z.dialog.querySelectorAll('img,script').length, 0); assert.doesNotMatch(z.text() || '', /[<>]/);
    }
    assert.strictEqual((await rootZoo('?compose=sim', model(), fan)).text(), undefined);
  });
  await check('both tools load this exact bridge before their own script, and call it', () => {
    const v = '/static/js/tmr-zoo-bridge.js?v=' + crypto.createHash('sha256').update(bridge).digest('hex').slice(0, 12);
    for (const [p, js] of [['model-builder', 'model-builder-shell'], ['trendspotter', 'trendspotter']]) {
      const h = read(p + '/index.html'); assert.strictEqual(h.split(v).length, 2, p);
      assert.ok(h.indexOf(v) < h.lastIndexOf('/static/js/' + js + '.js')); assert.match(read('static/js/' + js + '.js'), /TMRZooBridge\.tool\(/);
    }
  });
  await check('Model Builder: Game Results starts on NBA before any catalog answers', () => {
    const s = doc('model-builder/index.html').getElementById('gameSport');
    assert.strictEqual(s.value, 'basketball_nba'); assert.ok(s.options.length >= 4);
  });
  await check('Trend Spotter: no locked league is in the page, and phone pills wrap', () => {
    const d = doc('trendspotter/index.html');
    assert.deepStrictEqual([...d.querySelectorAll('.ts-segment button')].map((b) => b.textContent.trim()).filter((t) => /NCAA/.test(t)), []);
    assert.match(read('static/css/trendspotter.css'), /\.ts-segment[^}]*flex-wrap:\s*wrap/);
  });
  await check('matchup of the day always shows a featured game with a link', () => {
    const d = doc('matchup-of-the-day/index.html'), a = d.querySelector('[data-tmr-featured-role="lead"]');
    assert.ok(a && a.querySelector('a[href]') && a.textContent.trim().length > 40);
    assert.doesNotMatch(read('matchup-of-the-day/index.html').replace(/<title>[\s\S]*?<\/title>/, ''), /every morning/i);
    assert.match(read('scripts/build_matchup_articles.py'), /motd_card_html\(/);
  });
  await check('hero totals on Watchdog and BetLegend Pro are real numbers before any script runs', () => {
    const num = /^\d{1,3}(,\d{3})+$/;
    const w = doc('web-watchdog/index.html'), b = doc('betlegend-pro/index.html');
    for (const id of ['posts', 'monitored', 'records', 'graded']) assert.match(w.getElementById(id).textContent, num, id);
    for (const e of [b.getElementById('heroCount'), ...b.querySelectorAll('[data-sport]')]) assert.match(e.textContent, num);
    assert.doesNotMatch(read('static/js/tmr-web-watchdog.js'), /\$\('monitored'\)\.textContent = '—'/);
  });
  await check('navigation: Root Zoo is in the shared bar and Watchdog lights one section only', () => {
    const nav = read('static/js/tmr-ds-nav.js');
    assert.match(nav, /zooLink\(\) \+/); assert.match(nav, /handicappers:\s*\['\/web-watchdog\/'\]/);
  });
  await check('all four simulators say Run Simulation, and MLB keeps its title above the tool', () => {
    for (const s of SIMS) assert.doesNotMatch(read(s + '-simulator/index.html'), />\s*(Simulate Game|Simulate Matchup)\s*</i, s);
    assert.doesNotMatch(read('static/css/tmr-sim-broadcast.css'), /mlb[^{}]*\{[^}]*\border:\s*-?\d/i);
  });
  console.log('\n' + n + ' checks passed');
  process.exit(0);
})().catch((e) => { console.error('FAILED: ' + e.message); console.error(e.stack); process.exit(1); });
