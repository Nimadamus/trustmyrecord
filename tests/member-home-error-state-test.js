/**
 * MEMBER_HOME_ERROR_STATE_20261130 -- /home/ must never sit on its loading
 * skeleton forever.
 *
 * member-home.js builds the dashboard from two Promise.all chains (the member
 * calls, then games + simulator status). Neither had a .catch, and the inner
 * chain was not returned to the outer one. Any exception while building the
 * dashboard (a malformed sim row, a schedule row without a team) became an
 * unhandled rejection and the four grey skeleton cards stayed up for good.
 *
 * Now a failure shows an error card with a Retry button that runs the load
 * again, and the inner chain is returned so one catch covers both.
 *
 * jsdom, the real home/index.html, the real tmr-session.js and member-home.js,
 * and a fake API. No network.
 *
 *   node tests/member-home-error-state-test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const HTML = read('home/index.html');
const SESSION_JS = read('static/js/tmr-session.js');
const HOME_JS = read('static/js/member-home.js');

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/=+$/, '');
const TOKEN = b64({ alg: 'HS256' }) + '.' + b64({ id: 7, exp: Math.floor(Date.now() / 1000) + 3600 }) + '.sig';

const GOOD_SIM = {
  id: 1, sport: 'nba', away: { abbr: 'BOS', name: 'Celtics' }, home: { abbr: 'NYK', name: 'Knicks' },
  result: 'pending', created_at: '2026-11-30T18:00:00Z',
};
// A graded sim row with its team objects missing: the performance table reads it.away.abbr.
const BAD_SIM = { id: 2, sport: 'nba', away: null, home: null, created_at: '2026-11-29T18:00:00Z',
  game: { status: 'final', start: '2026-11-29T00:30:00Z', final: { away: 101, home: 99 } },
  markets: { moneyline: { result: 'win', pick: 'away', line: { away: 120, home: -140 } } } };

function makeApi(state) {
  const calls = [];
  async function fetchStub(url) {
    const p = new URL(url).pathname;
    calls.push(p);
    const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, headers: { get: () => null } });
    if (state.status && state.status[p]) return json(state.status[p], { error: 'status ' + state.status[p] });
    if (state.allStatus) return json(state.allStatus, { error: 'unavailable' });
    switch (true) {
      case p === '/api/auth/me': return json(200, { user: state.throwingName
        ? { username: 'member1', get display_name() { throw new Error('display_name getter threw'); } }
        : { username: 'member1', display_name: 'Member One' } });
      case p === '/api/sim-archive/mine': return json(200, {
        items: state.badSim ? [GOOD_SIM, BAD_SIM] : [GOOD_SIM],
        summary: { graded: state.badSim ? 1 : 0, hits: state.badSim ? 1 : 0, misses: 0, pending: 1 },
      });
      case p === '/api/premium/me': return json(200, { subscription: null, trial: null });
      case p === '/api/picks/activation-status': return json(200, { pickCount: 3 });
      case /^\/api\/(nba|nhl)\/public\/schedule$/.test(p): return json(200, { games: state.badGame
        ? [{ state: 'pre', away: null, home: { name: 'Knicks' }, startsAt: new Date(Date.now() + 3600e3).toISOString() }]
        : [] });
      case p === '/api/games': return json(200, { games: [] });
      case p === '/api/simulator-runs/status': return json(200, { remaining: 3 });
      default: return json(404, {});
    }
  }
  return { fetchStub, calls };
}

async function settle(n) { for (let i = 0; i < (n || 40); i++) await new Promise((r) => setTimeout(r, 5)); }

async function boot(state) {
  const api = makeApi(state);
  const dom = new JSDOM(HTML, { url: 'https://trustmyrecord.com/home/', runScripts: 'outside-only' });
  const w = dom.window;
  const unhandled = [];
  // Scripts eval'd into jsdom use Node's promises: record rejections, do not crash.
  process.removeAllListeners('unhandledRejection');
  process.on('unhandledRejection', (e) => unhandled.push(String(e && e.message || e)));
  w.localStorage.setItem('trustmyrecord_token', TOKEN);
  w.fetch = api.fetchStub;
  w.eval(SESSION_JS);
  w.eval(HOME_JS);
  await settle();
  return { w, root: w.document.getElementById('mhRoot'), api, unhandled };
}

const skeletons = (root) => root.querySelectorAll('.mh2-skel').length;
const retryBtn = (root) => [...root.querySelectorAll('button')].find((b) => /try again|retry/i.test(b.textContent));

let failures = 0;
async function check(name, fn) {
  try { await fn(); console.log('  ok   ' + name); }
  catch (e) { failures++; console.error('  FAIL ' + name + '\n       ' + e.message); }
}

(async () => {
  console.log('\nmember home error state');

  await check('a dashboard that cannot be built shows an error with Retry, not the skeleton forever (member chain)', async () => {
    const { root, w, unhandled } = await boot({ badSim: true });
    assert.strictEqual(skeletons(root), 0, skeletons(root) + ' loading skeleton(s) still showing after the load failed');
    assert.ok(retryBtn(root), 'no Retry button in the error state; page left half built (' + root.querySelectorAll('.mh2-card').length + ' card(s)), unhandled: ' + unhandled.join('; '));
    w.close();
  });

  await check('a failure in the games/status chain is caught too', async () => {
    const { root, w, unhandled } = await boot({ badGame: true });
    assert.strictEqual(skeletons(root), 0, skeletons(root) + ' loading skeleton(s) still showing after the games chain failed (unhandled: ' + unhandled.join('; ') + ')');
    assert.ok(retryBtn(root), 'no Retry button in the error state');
    w.close();
  });

  await check('Retry runs the load again and renders the dashboard once the data is good', async () => {
    const state = { badSim: true };
    const { root, w, api } = await boot(state);
    const btn = retryBtn(root);
    assert.ok(btn, 'no Retry button');
    const before = api.calls.filter((c) => c === '/api/sim-archive/mine').length;
    state.badSim = false;
    btn.click();
    await settle();
    assert.strictEqual(api.calls.filter((c) => c === '/api/sim-archive/mine').length, before + 1, 'Retry did not refetch');
    assert.ok(root.querySelector('.mh2-grid .mh2-col'), 'dashboard not rendered after Retry');
    assert.ok(!retryBtn(root), 'error still showing after a good Retry');
    w.close();
  });

  await check('API outage (every endpoint 503) shows the Retry card, not "Log in to see your dashboard"', async () => {
    const { root, w } = await boot({ allStatus: 503 });
    assert.ok(!/Log in to see your dashboard/.test(root.textContent), 'a signed-in member was told to log in during an API outage');
    assert.ok(retryBtn(root), 'no Retry button during an API outage');
    w.close();
  });

  await check('a dead session (every member call 401 after refresh) still gets the Log in gate', async () => {
    const { root, w } = await boot({ allStatus: 401 });
    assert.ok(/Log in to see your dashboard/.test(root.textContent), 'no Log in gate for a dead session: ' + root.textContent.slice(0, 80));
    assert.ok(!retryBtn(root), 'Retry shown for a dead session');
    w.close();
  });

  for (const st of [503, 429]) {
    await check('a dead session while /sim-archive/mine answers ' + st + ' (requireEnabled/readLimiter run before auth) gets Log in, not Retry', async () => {
      const { root, w } = await boot({ status: { '/api/auth/me': 401, '/api/premium/me': 401, '/api/sim-archive/mine': st, '/api/picks/activation-status': 401 } });
      assert.ok(/Log in to see your dashboard/.test(root.textContent), 'no Log in gate: ' + root.textContent.trim().slice(0, 80));
      assert.ok(!retryBtn(root), 'Retry shown for a dead session (it can never succeed)');
      w.close();
    });
  }

  await check('an outage where /auth/me is 503 and the archive is 503 still shows Retry', async () => {
    const { root, w } = await boot({ status: { '/api/auth/me': 503, '/api/premium/me': 401, '/api/sim-archive/mine': 503 } });
    assert.ok(retryBtn(root), 'no Retry during an outage of /auth/me');
    w.close();
  });

  await check('a throw inside the greeting (me.then) is caught: no unhandled rejection', async () => {
    const { w, unhandled } = await boot({ throwingName: true });
    await settle();
    assert.ok(!unhandled.some((m) => /display_name getter threw/.test(m)), 'unhandled: ' + unhandled.join(' | '));
    w.close();
  });

  await check('a good load renders the dashboard with no unhandled rejection', async () => {
    const { root, w, unhandled } = await boot({});
    assert.strictEqual(skeletons(root), 0, 'skeleton still showing on a good load');
    assert.ok(!retryBtn(root), 'error card on a good load');
    assert.deepStrictEqual(unhandled, []);
    w.close();
  });

  console.log(failures ? '\n' + failures + ' failing check(s)\n' : '\nall checks passed\n');
  process.exit(failures ? 1 : 0);
})();
