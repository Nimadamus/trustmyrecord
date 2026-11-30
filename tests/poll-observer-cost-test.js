/**
 * POLL_OBSERVER_COST_20261130 (E-02): DOM observers and short timers in shared
 * scripts must not do whole-document work on every DOM change, and must keep
 * doing their job. Runs each script in jsdom on a virtual clock
 * (tests/lib/poll-cost-harness.js): a 15,000-node page whose live region is
 * rewritten once a second, measured for one virtual minute after boot.
 *
 *   NODE_PATH=<dir with jsdom> node tests/poll-observer-cost-test.js
 */
const { measure } = require('./lib/poll-cost-harness');

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? '  ok   ' : '  FAIL ') + name + (detail ? '  (' + detail + ')' : ''));
  if (!ok) failures++;
}

// A busy page: 3,000 forum posts, each with a share button.
let BIG = '';
for (let i = 0; i < 3000; i++) BIG += '<div class="post"><a href="/u/x' + i + '">u</a><p>t <b>x</b></p><button data-tmr-share data-share-type="post" data-share-id="' + i + '">s</button></div>';
const ME = [['tmr_current_user', JSON.stringify({ username: 'alice' })]];
const flush = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r)); };

(async () => {
  // ---- tmr-share.js: foreign profile-share sweep ----
  {
    const r = await measure({ scripts: ['static/js/tmr-share.js'], seconds: 60, mutateEveryMs: 1000, extraBody: BIG, storage: ME });
    check('tmr-share: no whole-document query per DOM change (60 changes in a minute)', r.docQSA === 0,
      'whole-document queries ' + r.docQSA + ', observer callbacks ' + r.observerCalls);
    check('tmr-share: no script errors', r.errors.length === 0, r.errors.join(' | '));
    const w = r.window, d = w.document;
    const host = d.createElement('div');
    host.innerHTML = '<div class="card"><span><button data-tmr-share data-share-type="profile" data-share-id="bob" id="foreignNested">x</button></span></div>';
    d.getElementById('main').appendChild(host);
    const top = d.createElement('button');
    top.setAttribute('data-tmr-share', ''); top.setAttribute('data-share-type', 'profile'); top.setAttribute('data-share-id', 'carol'); top.id = 'foreignTop';
    d.getElementById('main').appendChild(top);
    const own = d.createElement('div');
    own.innerHTML = '<button data-tmr-share data-share-type="profile" data-share-id="Alice" id="ownBtn">x</button>';
    d.getElementById('main').appendChild(own);
    await flush();
    check('tmr-share: a foreign profile share added inside new markup is removed', !d.getElementById('foreignNested'));
    check('tmr-share: a foreign profile share added on its own is removed', !d.getElementById('foreignTop'));
    check('tmr-share: the signed-in user\u2019s own profile share stays', !!d.getElementById('ownBtn'));
    check('tmr-share: ordinary post share buttons stay', d.querySelectorAll('[data-share-type="post"]').length === 3000);
  }

  process.exit(failures ? 1 : 0);
})();
