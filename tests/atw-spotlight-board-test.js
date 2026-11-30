'use strict';
/* ATW_HUB_WEIGHT_20261130 (W-12): the Around the Web data moved from an inline
   window.__ATW_DATA blob in /around-the-web/ to /around-the-web/atw-board.json.
   The Pro spotlight (static/js/tmr-pro-funnel.js spotlight()) read that blob; it must
   read the board file, fall back to the old inline page, and give the same answer
   from either. Runs spotlight() in a Node vm with stubbed fetch and sessionStorage.

   node tests/atw-spotlight-board-test.js */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'static/js/tmr-pro-funnel.js'), 'utf8').replace(/\r\n/g, '\n');
const a = SRC.indexOf('    var spotP = null;');
const b = SRC.indexOf('        return spotP;\n    }', a);
assert.ok(a > 0 && b > a, 'spotlight() not found in tmr-pro-funnel.js');
const FN = SRC.slice(a, b + '        return spotP;\n    }'.length);

const recent = new Date(Date.now() - 864e5).toISOString();
const BOARD = { handicappers: [
  { handle: 'Tracked Handicapper #0042', unit_picks: 250, units: 31.5, roi: 6.1, record: '140-105-5', last_pick_at: recent, source_label: 'X' },
  { handle: 'Tracked Handicapper #0007', unit_picks: 400, units: 12.0, roi: 2.0, record: '210-185', last_pick_at: recent },
  { handle: 'Tracked Handicapper #0099', unit_picks: 120, units: 80, roi: 20, record: '70-50', last_pick_at: recent },
] };
const OLD_PAGE = '<html><script>window.__ATW_DATA = ' + JSON.stringify(BOARD).replace(/<\//g, '<\/') + ';</script></html>';
const NEW_PAGE = '<html><script>fetch("/around-the-web/atw-board.json?v=abc")</script></html>';

function run(routes) {
  const asked = [];
  const ctx = {
    sessionStorage: { getItem: () => null, setItem: () => {} },
    fetch: (u) => {
      asked.push(u);
      const r = routes[u];
      if (r === undefined) return Promise.resolve({ ok: false, status: 404, json: () => Promise.reject(new Error('404')), text: () => Promise.resolve('') });
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(JSON.parse(r)), text: () => Promise.resolve(r) });
    },
    JSON, Date, Promise, Array,
  };
  vm.createContext(ctx);
  vm.runInContext(FN + '\nthis.spotlight = spotlight;', ctx);
  return ctx.spotlight().then((s) => ({ s: s ? JSON.parse(JSON.stringify(s)) : s, asked }));
}

let failures = 0;
async function check(name, fn) {
  try { await fn(); console.log('  ok   ' + name); }
  catch (e) { failures++; console.error('  FAIL ' + name + '\n       ' + e.message); }
}

(async () => {
  console.log('\natw spotlight board');
  const want = { handle: 'Tracked Handicapper #0042', record: '140-105-5', units: 31.5, roi: 6.1, n: 250, src: 'X' };

  await check('new hub: spotlight reads /around-the-web/atw-board.json (the page no longer inlines the data)', async () => {
    const { s, asked } = await run({ '/around-the-web/atw-board.json': JSON.stringify(BOARD), '/around-the-web/': NEW_PAGE });
    assert.deepStrictEqual(s, want);
    assert.strictEqual(asked[0], '/around-the-web/atw-board.json');
    assert.ok(!asked.includes('/around-the-web/'), 'fetched the 2 MB page as well: ' + asked.join(', '));
  });

  await check('old hub (no board file yet): falls back to the inline __ATW_DATA blob, same answer', async () => {
    const { s } = await run({ '/around-the-web/': OLD_PAGE });
    assert.deepStrictEqual(s, want);
  });

  await check('neither source: no spotlight, no throw', async () => {
    const { s } = await run({ '/around-the-web/': NEW_PAGE });
    assert.strictEqual(s, null);
  });

  console.log(failures ? '\n' + failures + ' failing check(s)\n' : '\nall checks passed\n');
  process.exit(failures ? 1 : 0);
})();
