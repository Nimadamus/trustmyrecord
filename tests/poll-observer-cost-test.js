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

  // ---- tmr-share.js: exactly one foreign-share observer ----
  // bind() (eval time) and the DOMContentLoaded handler both called
  // watchForeignProfileShares(); with a body present at eval (a defer page) that
  // started two observers, doubling the callbacks per DOM change.
  {
    const fs = require('fs');
    const path = require('path');
    const { JSDOM } = require('jsdom');
    const SRC = fs.readFileSync(path.join(__dirname, '..', 'static/js/tmr-share.js'), 'utf8');
    for (const [label, bodyAtEval] of [['body present at eval (defer page)', true], ['no body at eval (head script)', false]]) {
      const dom = new JSDOM('<!doctype html><html><head></head><body><p>x</p></body></html>', { url: 'https://trustmyrecord.com/forum/', runScripts: 'outside-only' });
      const w = dom.window;
      let made = 0, observed = 0;
      const Real = w.MutationObserver;
      w.MutationObserver = function (cb) { made++; const o = new Real(cb); const ob = o.observe.bind(o); o.observe = function (t, opt) { observed++; return ob(t, opt); }; return o; };
      Object.defineProperty(w.document, 'readyState', { configurable: true, get: () => 'loading' });
      if (!bodyAtEval) Object.defineProperty(w.document, 'body', { configurable: true, get: () => null });
      w.eval(SRC);
      if (!bodyAtEval) delete w.document.body;
      w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
      check('tmr-share: exactly one foreign-share MutationObserver (' + label + ')', made === 1 && observed === 1, 'created ' + made + ', observing ' + observed);
      w.close();
    }
  }

  // ---- tmr-sitewide.js: favorite-team badge re-scan ----
  // After every burst of DOM changes it re-ran
  // document.querySelectorAll('[data-tmr-username]:not([data-tmr-badge-attached])')
  // over the whole page, though only the added nodes can hold a new username.
  {
    let users = '';
    for (let i = 0; i < 3000; i++) users += '<div class="post"><a href="/u/x' + i + '" data-tmr-username="x' + i + '">x' + i + '</a><p>t <b>x</b></p></div>';
    const r = await measure({ scripts: ['static/js/tmr-sitewide.js'], seconds: 60, mutateEveryMs: 1000, extraBody: users, storage: ME });
    check('tmr-sitewide: no whole-document query per DOM change (60 changes in a minute)', r.docQSA === 0,
      'whole-document queries ' + r.docQSA + ', observer callbacks ' + r.observerCalls);
    check('tmr-sitewide: no script errors', r.errors.length === 0, r.errors.join(' | '));
    const w = r.window, d = w.document;
    check('tmr-sitewide: names on the page at load were badged', d.querySelectorAll('[data-tmr-badge-attached]').length === 3000);
    const box = d.createElement('div');
    box.innerHTML = '<div class="reply"><span><a data-tmr-username="bob" id="lateNested">bob</a></span></div>';
    d.getElementById('main').appendChild(box);
    const solo = d.createElement('a'); solo.setAttribute('data-tmr-username', 'carol'); solo.id = 'lateSolo';
    d.getElementById('main').appendChild(solo);
    await flush();
    await r.advance(1000);
    check('tmr-sitewide: a name inside markup added later is still badged', d.getElementById('lateNested').hasAttribute('data-tmr-badge-attached'));
    check('tmr-sitewide: a name element added on its own is still badged', d.getElementById('lateSolo').hasAttribute('data-tmr-badge-attached'));
    check('tmr-sitewide: TMR.attachUserBadges() still scans the whole page on demand', (function () {
      const x = d.createElement('a'); x.setAttribute('data-tmr-username', 'dave'); x.id = 'manual';
      d.getElementById('main').appendChild(x);
      x.removeAttribute('data-tmr-badge-attached');
      w.TMR.attachUserBadges();
      return x.hasAttribute('data-tmr-badge-attached');
    })());
  }

  // ---- sportsbook-production-fix-persist-reliability.js: blank-board recovery tick ----
  // Every second it read gamesListContainer.innerText (a forced style + layout
  // pass and a text walk over the whole board in a browser) even when the board
  // plainly had cards, and kept doing it in a background tab.
  {
    const games = [];
    for (let i = 0; i < 16; i++) games.push({ id: 'g' + i, sport_key: 'americanfootball_nfl', home_team: 'Home ' + i, away_team: 'Away ' + i,
      commence_time: '2026-12-01T01:00:00Z', has_sportsbook_odds: true,
      market_groups: [{ key: 'h2h', label: 'Moneyline', items: [{ label: 'Home ' + i, odds: -120, price: -120 }, { label: 'Away ' + i, odds: 110, price: 110 }] }] });
    const fx = '<section id="picks" class="page-section active"><h2 id="selectedSportTitle"></h2><span id="gamesCountBadge"></span>' +
      '<div id="gamesListContainer"></div><div id="myPicksList"></div></section>';
    // Count innerText reads; select NFL two seconds in; zero the count when the
    // measured minute starts (the harness settles for 10 s first).
    const probe = "console.log = console.warn = console.info = function () {};" +
      "Object.defineProperty(HTMLElement.prototype, 'innerText', { configurable: true, get: function () {" +
      " if (this.id === 'gamesListContainer') window.__boardTextReads = (window.__boardTextReads || 0) + 1; return this.textContent; } });" +
      "setTimeout(function () { window.__tmrSelectSportBoard('NFL'); }, 2000);" +
      "setTimeout(function () { window.__boardTextReads = 0; }, 9990);";
    const run = (hidden) => measure({ url: 'https://trustmyrecord.com/sportsbook/', seconds: 60, extraBody: fx, fetchJson: { games, success: true },
      hideAfterSettle: hidden, parts: [{ code: probe }, { file: 'static/js/sportsbook-production-fix-persist-reliability.js' }] });
    const vis = await run(false);
    const vw = vis.window, cards = () => vw.document.querySelectorAll('#gamesListContainer .tmr-market-card, #gamesListContainer .market-card, #gamesListContainer .game-card').length;
    check('sportsbook: test board rendered (16 games)', (vw.TMR.currentGames || []).length === 16 && cards() > 0, 'cards ' + cards());
    const reads = vw.__boardTextReads || 0;
    check('sportsbook: a rendered board is not re-read with innerText every second', reads <= 2, 'board innerText reads in a visible minute: ' + reads);
    const hid = await run(true);
    check('sportsbook: no board innerText reads in a background tab', (hid.window.__boardTextReads || 0) === 0,
      'reads in a hidden minute: ' + (hid.window.__boardTextReads || 0));
    // Recovery still works: blank the board while visible and it comes back.
    vw.document.getElementById('gamesListContainer').innerHTML = '';
    await new Promise((r) => setImmediate(r));
    check('sportsbook: board blanked for the recovery check', cards() === 0);
    await vis.advance(3000);
    check('sportsbook: a blanked board is still rebuilt within 3 s', cards() > 0, 'cards ' + cards());
    check('sportsbook: no script errors', vis.errors.length === 0 && hid.errors.length === 0, vis.errors.concat(hid.errors).join(' | '));
  }

  process.exit(failures ? 1 : 0);
})();
