/**
 * SIM_ONE_PREDICTION_20261207: results shared or saved before one prediction per simulation keep the
 * result they were shared or saved with. Nothing here recalculates one.
 *
 *   node tests/sim-older-results-test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = process.env.SIM_ROOT || path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const tick = () => new Promise((r) => setTimeout(r, 30));
const text = (n) => n.textContent.replace(/\s+/g, ' ').trim();
function lift(src, name, indent) {
  const s = src.indexOf(indent + 'function ' + name + '(');
  const e = src.indexOf('\n' + indent + '}', s);
  assert.ok(s >= 0 && e > s, 'not found: ' + name);
  return src.slice(s, e + 2 + indent.length);
}

const at = '2026-12-01T20:00:00Z';
const nfl = { awayTeam: 'Dallas Cowboys', homeTeam: 'Seattle Seahawks', awayAbbr: 'DAL', homeAbbr: 'SEA', winner: 'Seattle Seahawks', winProbability: '70%' };
const mlb = { awayTeam: 'Tampa Bay Rays', homeTeam: 'Milwaukee Brewers', winProbability: 'Milwaukee Brewers 57%' };
const ROWS = [
  { id: 1, simulation_type: 'nfl_game', summarized_result: { ...nfl, scoreKind: 'simulated', simulatedAwayScore: 31, simulatedHomeScore: 26, awayScore: 22.1, homeScore: 28.7, projectedAwayScore: 22.1, projectedHomeScore: 28.7 } },
  { id: 2, simulation_type: 'nfl_game', summarized_result: { ...nfl, scoreKind: 'average', awayScore: 22.1, homeScore: 28.7 } },
  { id: 3, simulation_type: 'game', summarized_result: { ...mlb, awayScore: 9, homeScore: 2, expectedRuns: '3.4 / 4.0' } },
  { id: 4, simulation_type: 'nfl_game', summarized_result: { ...nfl, scoreKind: 'projected', awayScore: 22, homeScore: 29 } },
  { id: 5, simulation_type: 'game', summarized_result: { ...mlb, scoreKind: 'projected', awayScore: 3, homeScore: 4 } },
].map((r) => ({ name: null, created_at: at, input_parameters: {}, ...r }));

async function savedList() {
  const dom = new JSDOM(read('sports-simulators/saved/index.html').replace(/<script\b[\s\S]*?<\/script>/g, ''), { url: 'https://trustmyrecord.com/sports-simulators/saved/', runScripts: 'outside-only' });
  const w = dom.window;
  const writes = [];
  w.api = {
    getCurrentUser: async () => ({ id: 1 }),
    request: async (p, o) => { if (o && o.method && o.method !== 'GET') writes.push(p); return /follow/.test(p) ? { teams: [] } : { results: ROWS, total: ROWS.length, counts: {} }; },
  };
  w.eval(read('static/js/tmr-saved-sims.js'));
  if (w.document.readyState === 'loading') await new Promise((r) => w.addEventListener('load', r));
  await tick(); await tick();
  const out = {};
  w.document.querySelectorAll('.ss-card[data-id]').forEach((c) => {
    out[c.getAttribute('data-id')] = { pts: [...c.querySelectorAll('.ss-pts')].map((n) => (n.textContent.match(/[\d.]+$/) || [''])[0]), text: text(c) };
  });
  assert.deepStrictEqual(writes, [], 'reading the list writes nothing');
  dom.window.close();
  return out;
}

function card(id, kind) {
  const dom = new JSDOM('<main id="m"></main>', { runScripts: 'outside-only' });
  const w = dom.window;
  const saved = ROWS.find((r) => r.id === id);
  w.saved = saved;
  if (kind === 'nfl') {
    w.eval("var out=document.getElementById('m');var el=(t,c)=>{const n=document.createElement(t);if(c)n.className=c;return n};var esc=String;var col=()=>'#123456';var abbrOf=String;var teamMark=()=>el('i');var simSavedWhen=()=>'then';var simSavedActions=()=>{};"
      + lift(read('nfl-simulator/index.html'), 'simRenderSavedCard', '') + ';simRenderSavedCard(out,saved,"legacy")');
  } else {
    w.eval("var injectStyle=()=>{};var escHtml=String;var qs=(i)=>document.getElementById(i);var rerunSaved=()=>{};"
      + lift(read('static/js/mlb-simulator-conversion.js'), 'renderSummaryCard', '  ') + ';renderSummaryCard(saved,{})');
  }
  const t = text(w.document.querySelector('main'));
  dom.window.close();
  return t;
}

// Where live.js sends a new run from a kept page. Its one navigation is replaced by a recorder.
function live(setup, act) {
  const dom = new JSDOM('<button id="b"></button>', { url: 'https://trustmyrecord.com/s/7MU7OPO8wGNr', runScripts: 'outside-only' });
  const w = dom.window;
  w.went = [];
  const src = read('static/share-v1/live.js');
  assert.strictEqual(src.split('window.location.assign(').length, 2);
  w.eval(setup);
  w.eval(src.replace('window.location.assign(', 'window.went.push('));
  w.eval(act);
  const r = { went: [...w.went], ran: w.ran };
  dom.window.close();
  return r;
}

(async () => {
  const list = await savedList();
  if (process.env.PRINT) console.log(JSON.stringify({ list, cards: [card(1, 'nfl'), card(2, 'nfl'), card(3, 'mlb')] }, null, 1));
  assert.deepStrictEqual(list[1].pts, ['31', '26']);
  assert.match(list[1].text, /This run/);
  assert.deepStrictEqual(list[2].pts, ['22.1', '28.7']);
  assert.match(list[2].text, /Model average/);
  assert.deepStrictEqual(list[3].pts, ['9', '2']);
  if (process.env.SIM_ROOT) return;
  assert.deepStrictEqual(list[4].pts, ['22', '29']);
  assert.deepStrictEqual(list[5].pts, ['3', '4']);
  for (const id of [4, 5]) { assert.match(list[id].text, /Projected score/); assert.doesNotMatch(list[id].text, /This run|Model average/); }
  for (const id of [1, 2, 3]) assert.doesNotMatch(list[id].text, /Projected score/);

  assert.match(card(1, 'nfl'), /31.*Simulated final score.*26.*This is the simulated game you saved/);
  assert.match(card(2, 'nfl'), /22\.1.*Projected average.*28\.7/);
  assert.match(card(4, 'nfl'), /22.*Projected score.*29.*This is the projection you saved/);
  assert.match(card(3, 'mlb'), /Rays9.*Brewers2.*Simulated final score.*Expected runs/);
  assert.match(card(5, 'mlb'), /Rays3.*Brewers4.*Projected score/);

  // A new run on a kept page opens the current simulator; the saved replay stays on the page.
  for (const sport of ['nba', 'nhl']) {
    const setup = `window.ran=0;window.__TMR_SNAPSHOT__={card:{sport:'${sport}'}};function A(){}A.prototype.currentTeams=()=>({away:{ref:1,abbr:'AAA'},home:{ref:2,abbr:'BBB'}});A.prototype.run=()=>{window.ran++};window.TMRSim={SimApp:A};`;
    assert.deepStrictEqual(live(setup, 'new A().run()'), { went: [`/${sport}-simulator/?away=AAA&home=BBB`], ran: 0 });
    assert.deepStrictEqual(live(setup, 'new A().run({replay:true})'), { went: [], ran: 1 });
  }
  assert.deepStrictEqual(live("window.ran=0;var b=document.getElementById('b');b.id='runSimulationButton';b.addEventListener('click',()=>{window.ran++})", 'b.click()'), { went: ['/mlb-simulator/'], ran: 0 });
  const nflPage = "window.ran=0;var STATE={t1:'DAL',t2:'SEA',venue:'team2',selRef:'g1'};window.TMRSimGate={};";
  assert.deepStrictEqual(live(nflPage, "TMRSimGate.authorizeRun({})").went, ['/nfl-simulator/?away=DAL&home=SEA']);
  assert.deepStrictEqual(live(nflPage, "TMRSimGate.requireAuth({sim_mode:'weekly'})").went, ['/nfl-simulator/?ref=g1']);

  // Every kept page loads live.js last of its simulator scripts, and only those pages load it.
  for (const s of ['nfl', 'nba', 'nhl', 'mlb']) {
    assert.match(read(`static/share-v1/${s}.txt`), /\/static\/share-v1\/live\.js/);
    assert.doesNotMatch(read(`${s}-simulator/index.html`), /share-v1/);
  }

  // An older address that carries its result opens that result, and one that does not stays put.
  const share = read('static/js/tmr-sim-share.js');
  const boot = lift(share, 'boot', '  ');
  const go = (search, kind) => {
    const went = [];
    const root = { document: { body: null, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] }, location: { search, replace: (u) => went.push(u) } };
    try { new Function('root', 'decode', 'opened', 'memory', boot + ';boot()')(root, () => (kind ? { kind } : null), () => null, {}); } catch (e) { if (went.length) throw e; }
    return went;
  };
  assert.deepStrictEqual(go('?seed=5&shared=1&snap=abc', 'game'), ['/sim/r/?d=abc&frozen=1']);
  assert.deepStrictEqual(go('?snap=broken', null), []);
  console.log('sim-older-results-test: ok');
})().catch((e) => { console.error(e); process.exit(1); });
