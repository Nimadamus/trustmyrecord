/* BOARD_STALE_SHOWN_20261218 + DEFAULT_SPORT_SEASON_20261218.
 *
 * The API answers a board with stale: true whenever it serves its provider
 * cache while a refresh runs behind it. That board is complete. The page used
 * to refuse it, retry twice, and then say "The odds feed is temporarily
 * unavailable" with the feed healthy. This locks the corrected behaviour:
 *   1. a stale board WITH games is shown on the first answer, one request
 *   2. a stale board with NO games still retries
 *   3. a missing board (5xx) still retries and then reports the error
 *   4. the automatic first load does not start on MLB from November to March
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'static', 'js', 'sportsbook-next.js'), 'utf8');

const HOME = 'Chicago Bears';
const AWAY = 'Green Bay Packers';
const GAME = {
    id: 'an_nfl_1', sport_key: 'americanfootball_nfl', away_team: AWAY, home_team: HOME,
    commence_time: new Date(Date.now() + 6 * 3600 * 1000).toISOString(),
    bookmakers: [{ key: 'draftkings', title: 'DraftKings', markets: [
        { key: 'spreads', outcomes: [{ name: HOME, point: -2.5, price: -110 }, { name: AWAY, point: 2.5, price: -110 }] },
        { key: 'totals', outcomes: [{ name: 'Over', point: 44.5, price: -110 }, { name: 'Under', point: 44.5, price: -110 }] },
        { key: 'h2h', outcomes: [{ name: HOME, price: -140 }, { name: AWAY, price: 120 }] },
    ] }],
    market_groups: [],
};

/* respond(url, n) -> { ok, body } for the n-th board request (0 based). */
function boot(opts) {
    const timers = [];
    const boardCalls = [];
    const stub = () => ({
        className: '', style: {}, dataset: {}, textContent: '', innerHTML: '', parentNode: null,
        appendChild() {}, setAttribute() {}, removeAttribute() {}, getAttribute() { return null; },
        addEventListener() {}, querySelector() { return stub(); }, querySelectorAll() { return []; },
        classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
        closest() { return null; }, focus() {}, scrollIntoView() {},
    });
    const settled = (value) => ({
        then(fn) { const out = fn ? fn(value) : value; return (out && out.then) ? out : settled(out); },
        catch() { return this; },
    });
    const RealDate = Date;
    class FakeDate extends RealDate {
        constructor(...a) { if (a.length) super(...a); else super(opts.now || RealDate.now()); }
        static now() { return opts.now || RealDate.now(); }
    }
    const ctx = {
        console, JSON, Math, Date: FakeDate, Number, String, Object, Array, URLSearchParams, RegExp, isNaN, parseInt, parseFloat,
        setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout() {},
        setInterval: () => 0, clearInterval() {},
        document: {
            readyState: 'complete',
            getElementById: (id) => (id === 'sbnBoard' ? stub() : null),
            querySelector: () => null, querySelectorAll: () => [], addEventListener() {},
            createElement: () => stub(),
            documentElement: { classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } } },
            body: stub(),
        },
        location: { search: opts.search || '', pathname: '/sportsbook/next/' },
        localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
        fetch: (url) => {
            const u = String(url);
            const m = u.match(/games\/board\/([a-z_]+)\?/);
            if (!m) return settled({ ok: true, json: () => settled({ games: [] }) });
            boardCalls.push(m[1]);
            const r = opts.respond(m[1], boardCalls.length - 1);
            return settled({ ok: r.ok, json: () => settled(r.body) });
        },
    };
    ctx.window = ctx;
    ctx.self = ctx;
    vm.createContext(ctx);
    vm.runInContext(src, ctx, { filename: 'sportsbook-next.js' });
    /* Runs the pending board RETRY timers (1.5s and 4s), never the 10s abort. */
    function runRetries() {
        for (let guard = 0; guard < 10; guard++) {
            const i = timers.findIndex((t) => t.ms === 1500 || t.ms === 4000);
            if (i < 0) return;
            timers.splice(i, 1)[0].fn();
        }
    }
    return { state: ctx.window.__sbNext.state, boardCalls, runRetries };
}

// 1. stale with games: shown at once, one request, no error.
let b = boot({ search: '?sport=NFL', respond: () => ({ ok: true, body: { stale: true, games: [GAME] } }) });
assert.strictEqual(b.boardCalls.length, 1, 'a stale board with games must not be re-requested');
assert.strictEqual(b.state.games.length, 1, 'a stale board with games must be shown');
assert.strictEqual(b.state.loading, false, 'loading must clear');
assert.strictEqual(b.state.error, null, 'a stale board is not an error');
b.runRetries();
assert.strictEqual(b.boardCalls.length, 1, 'no retry may be left pending after a shown stale board');

// 2. stale with no games: retries, and a fresh answer then lands.
b = boot({ search: '?sport=NFL', respond: (s, n) => ({ ok: true, body: n === 0 ? { stale: true, games: [] } : { games: [GAME] } }) });
assert.strictEqual(b.state.loading, true, 'an empty stale board keeps loading while a retry is pending');
b.runRetries();
assert.strictEqual(b.boardCalls.length, 2, 'an empty stale board is retried');
assert.strictEqual(b.state.games.length, 1, 'the retry result is shown');
assert.strictEqual(b.state.error, null);

// 2b. stale and empty on every try: settles as an empty slate, never an outage.
b = boot({ search: '?sport=NFL', respond: () => ({ ok: true, body: { stale: true, games: [] } }) });
b.runRetries();
assert.strictEqual(b.boardCalls.length, 3, 'exactly three attempts');
assert.strictEqual(b.state.loading, false);
assert.strictEqual(b.state.error, null, 'an empty stale slate is not reported as a feed outage');

// 3. no board at all (5xx): three attempts, then the error. Unchanged.
b = boot({ search: '?sport=NFL', respond: () => ({ ok: false, body: null }) });
b.runRetries();
assert.strictEqual(b.boardCalls.length, 3, 'a failing board gets exactly three attempts');
assert(/temporarily unavailable/.test(String(b.state.error)), 'a real outage is still reported');

// 4. the automatic first load follows the calendar.
const first = (iso) => boot({ now: Date.parse(iso), respond: () => ({ ok: true, body: { games: [GAME] } }) }).boardCalls[0];
assert.strictEqual(first('2026-12-18T19:00:00Z'), 'americanfootball_nfl', 'December opens on NFL');
assert.strictEqual(first('2027-02-10T19:00:00Z'), 'americanfootball_nfl', 'February opens on NFL');
assert.strictEqual(first('2027-06-10T19:00:00Z'), 'baseball_mlb', 'June opens on MLB');
assert.strictEqual(first('2027-10-10T19:00:00Z'), 'baseball_mlb', 'October opens on MLB');
// and an explicit ?sport= is never overridden
assert.strictEqual(boot({ now: Date.parse('2026-12-18T19:00:00Z'), search: '?sport=MLB', respond: () => ({ ok: true, body: { games: [] } }) }).boardCalls[0], 'baseball_mlb');

console.log('sportsbook-stale-board-shown-test: OK');
