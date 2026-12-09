/* MLB game simulator finish, runs after tmr-sim-broadcast.js. Reads the engine's
   state and never changes a run. Moves the share and Pro blocks below the box score,
   and gives phones a core box score. */
(function (global) {
  'use strict';
  var doc = global.document;
  function $(s, r) { return (r || doc).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }

  function tail() {
    var box = $('#boxScorePanel');
    if (!box) return null;
    var t = $('.bc-afterbox');
    if (!t) {
      t = doc.createElement('div');
      t.className = 'bc-afterbox';
      box.parentNode.insertBefore(t, box.nextSibling);
    }
    return t;
  }

  function settle() {
    var t = tail();
    if (!t) return;
    ['#simv2PickPanel', '#tmr-fp-reminder', '.tmr-take-inline', '#tpfSimLine'].forEach(function (s) {
      var n = $(s);
      if (n && n.parentNode !== t) t.appendChild(n);
    });
  }

  /* Teams are chosen on the stage. The team selects only matter for Classic and Mixed. */
  function era() {
    var api = global.TMRMlbSimulator;
    var st = api && api.state;
    var cur = !st || (st.awayPool === 'current' && st.homePool === 'current');
    doc.documentElement.classList.toggle('bc-era', !cur);
  }

  /* A visitor can change teams while a run lands. The board must say whose game it shows. */
  function matchNote() {
    var api = global.TMRMlbSimulator;
    var st = api && api.state;
    var sim = st && st.simulation;
    var old = $('.bc-note');
    var card = $('#topScoreboard');
    var off = sim && card && sim.away && sim.home && (sim.away.id !== st.awayTeamId || sim.home.id !== st.homeTeamId);
    if (!off) { if (old) old.remove(); return; }
    if (!old) {
      old = doc.createElement('p');
      old.className = 'bc-note';
      old.setAttribute('role', 'status');
      card.parentNode.insertBefore(old, card);
    }
    old.textContent = 'This result is ' + sim.away.name + ' at ' + sim.home.name + '. Run the simulation for your new matchup.';
  }

  function after() {
    era(); settle(); matchNote();
    var t = $('.bc-try');
    if (t) t.textContent = 'New matchup';
  }

  /* The page above the result changes height as a run lands, which leaves the score
     under the header on phones. Settle it once, unless the visitor has moved. */
  var moved = false;
  ['touchstart', 'wheel', 'keydown'].forEach(function (t) {
    global.addEventListener(t, function () { moved = true; }, { passive: true });
  });
  function land() {
    var api = global.TMRMlbSimulator;
    var card = $('#resultCard');
    if (moved || !card || !api || !api.state || !api.state.simulation || api.state.restored) return;
    var y = $('#topScoreboard').getBoundingClientRect().top;
    if (y < 72 || y > 320) card.scrollIntoView({ behavior: 'auto', block: 'start' });
  }

  function boot() {
    var top = $('#topScoreboard');
    if (!top) return;
    /* Keyed to the scoreboard only: the blocks it moves are added late by other
       scripts, so it looks again shortly after each result. */
    var timers = [];
    function soon() {
      timers.forEach(global.clearTimeout);
      timers = [60, 500, 1500, 4000].map(function (ms) { return global.setTimeout(after, ms); });
      moved = false;
      [700, 1300, 2200, 3200].forEach(function (ms) { timers.push(global.setTimeout(land, ms)); });
    }
    new global.MutationObserver(soon).observe(top, { childList: true });
    ['#awayTeamSelect', '#homeTeamSelect'].forEach(function (id) {
      var e = $(id);
      if (e) e.addEventListener('change', function () { global.setTimeout(matchNote, 0); });
    });
    ['#currentModeButton', '#historicalModeButton', '#mixedModeButton'].forEach(function (id) {
      var b = $(id);
      if (b) b.addEventListener('click', function () { global.setTimeout(era, 0); });
    });
    var panel = $('.sim-score-panel');
    if (panel) new global.MutationObserver(settle).observe(panel, { childList: true });
    soon();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
}(window));
