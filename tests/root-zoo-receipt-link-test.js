/**
 * WIN_RECEIPT_20261224 -- /root-zoo/?receipt=<pick> opens the Verified Receipt once, or does nothing at all.
 * No network: the shipped lines are lifted out and run in a vm.
 *
 *   node tests/root-zoo-receipt-link-test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zoo = fs.readFileSync(path.join(__dirname, '..', 'root-zoo', 'zoo.js'), 'utf8').replace(/\r\n/g, '\n');
const cut = (a, b) => { const x = zoo.indexOf(a), y = zoo.indexOf(b, x); assert.ok(x > 0 && y > x, a); return zoo.slice(x, y); };
const head = cut("const postParam=", 'const loginUrl='), opener = cut('async function openWonPick(', 'function dropSimDraft(');

function page(search, reply, extra = {}) {
  const box = { URLSearchParams, encodeURIComponent, location: { search, pathname: '/root-zoo/', hash: '#picks' }, calls: [], urls: [], opened: [], window: {},
    history: { state: null, replaceState: (s, t, u) => box.urls.push(u) }, popup: { open: !!extra.dialog }, on: true, reply };
  vm.runInNewContext(`const asked=()=>new URLSearchParams(location.search);var team='';${head}
    let viewer={id:1},game='',view='all';const here=()=>on,TMRReceipt={pick:(o,p)=>({o,p})},openReceipt=r=>opened.push(r);
    const apiCall=async u=>{calls.push(u);if(leave)viewer={id:2};if(reply instanceof Error)throw reply;return reply};
    ${opener}
    this.api={openWonPick,comeBack};`, Object.assign(box, { leave: !!extra.leave, Error }));
  return box;
}
let n = 0;
const check = async (name, fn) => { await fn(); n++; console.log('ok - ' + name); };
const good = { username: 'fan', pick: { id: 12, text: 'Over 8.5' } };
(async () => {
  await check('a pick number asks once, opens that receipt and leaves a clean address', async () => {
    const b = page('?receipt=12', good); await b.api.openWonPick(); await b.api.openWonPick();
    assert.deepStrictEqual(b.calls, ['/root-zoo/receipt?id=12']); assert.strictEqual(b.opened.length, 1);
    assert.strictEqual(b.opened[0].p.id, 12); assert.strictEqual(b.opened[0].o.username, 'fan'); assert.deepStrictEqual(b.urls, ['/root-zoo/#picks']);
  });
  await check('anything that is not a plain pick number asks for nothing', async () => {
    for (const s of ['', '?receipt=', '?receipt=0', '?receipt=-1', '?receipt=1e3', '?receipt=12abc', '?receipt=../x', '?receipt=%3Cscript%3E', '?receipt=99999999999', '?receipt=2147483648', '?post=5&receipt=12']) {
      const b = page(s, good); await b.api.openWonPick(); assert.strictEqual(b.calls.length + b.opened.length + b.urls.length, 0, s);
    }
  });
  await check('a private, hidden, blocked or missing pick opens nothing and says nothing', async () => {
    for (const r of [Object.assign(new Error('Not found'), { status: 404 }), null, {}, { pick: null }, { pick: { id: 13 } }]) {
      const b = page('?receipt=12', r); await b.api.openWonPick(); assert.strictEqual(b.opened.length, 0);
    }
    assert.ok(!/notify|toast|alert/.test(opener), 'no message');
  });
  await check('it never opens over another dialog, another account or another screen', async () => {
    for (const x of [{ dialog: true }, { leave: true }]) { const b = page('?receipt=12', good, x); await b.api.openWonPick(); assert.strictEqual(b.opened.length, 0); }
    const b = page('?receipt=12', good); b.on = false; await b.api.openWonPick(); assert.strictEqual(b.opened.length, 0);
  });
  await check('joining or logging in comes back to the same receipt', () => {
    assert.strictEqual(decodeURIComponent(page('?receipt=12', good).api.comeBack()), '/root-zoo/?receipt=12');
    assert.strictEqual(decodeURIComponent(page('?receipt=bad', good).api.comeBack()), '/root-zoo/');
  });
  await check('both ways into Root Zoo open it, for members and visitors', () => assert.strictEqual((zoo.match(/openWonPick\(\);openSimDraft\(\)/g) || []).length, 2));
  console.log(`${n} passed`);
})().catch((e) => { console.error(e); process.exit(1); });
