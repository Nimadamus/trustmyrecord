/* SHARE_REF_EVERY_PAGE_20261211
 * A signed in member's share link names them (?ref=<username>) on every page,
 * including pages that do not load the auth module (pick page, prerendered
 * profiles, forum threads, handicapper directory). Signed out: no ref.
 * The link shown in the share box is the one that gets copied.
 * Run: node tests/share-ref-every-page-test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'static', 'js', 'tmr-share.js'), 'utf8');

function sheetFor(opts) {
  let html = '';
  const store = opts.storage || {};
  const el = () => ({
    set innerHTML(v) { html = v; }, get innerHTML() { return html; },
    get firstChild() { return null; }, addEventListener() {}, className: ''
  });
  const document = {
    readyState: 'complete', title: 'Pick', body: null, documentElement: { style: {} },
    addEventListener() {}, removeEventListener() {}, createElement: el,
    querySelector() { return null; }, querySelectorAll() { return []; }, activeElement: null
  };
  const window = { auth: opts.auth, CONFIG: null };
  const ctx = {
    window, document, console,
    location: { href: 'https://trustmyrecord.com/pick/?id=7', origin: 'https://trustmyrecord.com', search: '', pathname: '/pick/' },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem() {}, removeItem() {} },
    sessionStorage: { getItem: () => null, setItem() {} },
    navigator: {}, URL, URLSearchParams, setTimeout, Promise,
    fetch: () => Promise.reject(new Error('offline'))
  };
  ctx.self = ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  try { ctx.window.TMRShare.open(opts.cfg); } catch (e) { /* fake DOM stops after the markup is built */ }
  return html.replace(/&amp;/g, '&');
}
const decode = h => decodeURIComponent(h);
const cfg = { type: 'pick', id: '7', url: 'https://trustmyrecord.com/pick/?id=7', title: 'Pick' };
let n = 0;
const ok = (name, cond) => { assert(cond, name); n++; console.log('ok - ' + name); };

// 1. auth module present (feed, profile): unchanged behaviour
let h = sheetFor({ cfg, auth: { currentUser: { username: 'SamTheMan' } } });
ok('auth module present: every platform link carries ref', (decode(h).match(/ref=SamTheMan/g) || []).length >= 8);

// 2. no auth module, session stored (pick page, prerendered profile, thread)
h = sheetFor({ cfg, storage: { currentUser: JSON.stringify({ username: 'SamTheMan', id: 5 }) } });
ok('no auth module: stored session still names the sharer', (decode(h).match(/ref=SamTheMan/g) || []).length >= 8);
ok('no auth module: username case is kept', !/ref=samtheman/.test(decode(h)));
h = sheetFor({ cfg, storage: { trustmyrecord_session: JSON.stringify({ user: { username: 'nested_user' } }) } });
ok('no auth module: nested session blob is read', /ref=nested_user/.test(decode(h)));

// 3. the box shows the link that is copied
h = sheetFor({ cfg, storage: { currentUser: JSON.stringify({ username: 'SamTheMan' }) } });
const box = (h.match(/class="tmrsh-url"[^>]*value="([^"]*)"/) || [])[1] || '';
ok('share box link carries ref and copy_link source', /ref=SamTheMan/.test(box) && /utm_source=copy_link/.test(box) && /\/pick\/\?id=7/.test(box));

// 4. signed out: no ref anywhere
h = sheetFor({ cfg });
ok('signed out: no ref on any link', !/[?&]ref=/.test(decode(h)) && /utm_campaign=tmr_share/.test(decode(h)));

// 5. junk never becomes a ref
h = sheetFor({ cfg, storage: { currentUser: JSON.stringify({ username: 'bad name<script>' }) } });
ok('invalid stored username is not used', !/[?&]ref=/.test(decode(h)));
h = sheetFor({ cfg, storage: { currentUser: '{not json' } });
ok('corrupt stored session is ignored', !/[?&]ref=/.test(decode(h)));

// 6. links off the site never get a ref
h = sheetFor({ cfg: { type: 'page', url: 'https://example.com/x', title: 'x' }, storage: { currentUser: JSON.stringify({ username: 'SamTheMan' }) } });
ok('off site link: no ref', !/ref=SamTheMan/.test(decode(h)));

// 7. an existing ref on the url is kept, not replaced
h = sheetFor({ cfg: { type: 'pick', id: '7', url: 'https://trustmyrecord.com/pick/?id=7&ref=other' }, storage: { currentUser: JSON.stringify({ username: 'SamTheMan' }) } });
ok('existing ref is preserved', /ref=other/.test(decode(h)) && !/ref=SamTheMan/.test(decode(h)));

console.log(n + ' passed');
