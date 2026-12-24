'use strict';
// ONE_STORY_20261224: win %, projected runs and spread come from the same simulated games, the
// season prior goes into the runs before those games, and no sportsbook price is involved.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '../static/js/mlb-simulator.js'), 'utf8');
function el() { return { id: '', value: '', textContent: '', innerHTML: '', className: '', attributes: {}, style: { setProperty() {} }, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {}, setAttribute() {}, getAttribute() { return null; }, appendChild() {}, removeChild() {}, querySelector() { return null; }, querySelectorAll() { return []; } }; }
const ctx = { window: {}, document: { readyState: 'complete', getElementById: el, querySelector: el, querySelectorAll() { return []; }, addEventListener() {}, createElement: el, body: el() }, console: { info() {}, log() {}, warn() {}, error() {} }, setTimeout, clearTimeout, navigator: {}, fetch: () => Promise.reject(new Error('offline')), CONFIG: { api: { baseUrl: '' } } };
ctx.window.document = ctx.document; ctx.self = ctx.window;
vm.runInNewContext(src, ctx);
const sim = ctx.window.TMRMlbSimulator, st = sim._engine.state, T = sim.localTeams.current;
const season = {};
T.forEach((t, i) => { season[t.abbreviation] = { rs: 730, ra: 730, gp: 162 }; });
st.liveContext.teamSeasonLoaded = true;
// Switch off the separate runs blend, so the margin can only move through the season prior.
ctx.window.__RSRA_W = 0;
const lg = p => Math.log(p / (1 - p));
const run = (a, h) => sim.simulate(a, h, {}, 'one-story', false, null);
let checked = 0;
for (let i = 0; i < 6; i++) {
    const a = T[i], h = T[(i + 9) % T.length];
    st.liveContext.teamSeason = season;
    const even = run(a, h);
    const margin = even.homeRuns - even.awayRuns;
    // The home side does not bat in the ninth when ahead, so level runs mean about 53% at home.
    assert(Math.abs(lg(even.homeWin) - (0.13 + 0.36 * margin)) < 0.2, a.abbreviation + '@' + h.abbreviation + ' win ' + even.homeWin + ' margin ' + margin);
    // A stronger home season must raise the runs margin AND the win %, together.
    st.liveContext.teamSeason = Object.assign({}, season, { [h.abbreviation]: { rs: 860, ra: 610, gp: 162 } });
    const strong = run(a, h);
    assert(strong.homeWin > even.homeWin && strong.homeRuns - strong.awayRuns > margin + 0.05, 'season strength moves both');
    assert(Math.abs(lg(strong.homeWin) - (0.13 + 0.36 * (strong.homeRuns - strong.awayRuns))) < 0.2, 'still one story');
    assert.strictEqual(JSON.stringify([strong.homeWin, strong.homeRuns]), JSON.stringify([run(a, h).homeWin, run(a, h).homeRuns]), 'same seed, same answer');
    checked++;
}
console.log('mlb-one-story: PASSED on ' + checked + ' matchups');
process.exit(0);
