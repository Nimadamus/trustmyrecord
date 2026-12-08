/* SIM_ONE_PREDICTION_20261207: the pages in this folder are kept as they were when their links were
   shared, so an older link still shows the result it was shared with (workers/share-meta/store.js
   serves them at /s/<id>). A new run belongs on the current simulator, so it opens there. */
(function () {
  'use strict';
  function go(sport, params) {
    var q = new URLSearchParams(params || {}).toString();
    window.location.assign('/' + sport + '-simulator/' + (q ? '?' + q : ''));
    return new Promise(function () {});
  }

  // NBA and NHL
  var App = window.TMRSim && window.TMRSim.SimApp;
  if (App) {
    var run = App.prototype.run;
    App.prototype.run = function (opts) {
      var t = this.currentTeams();
      if ((opts && opts.replay) || !t.away || !t.home || t.away.ref === t.home.ref) return run.apply(this, arguments);
      go(window.__TMR_SNAPSHOT__.card.sport, { away: t.away.abbr, home: t.home.abbr });
    };
    return;
  }

  // MLB: before the page's own click handlers
  if (document.getElementById('runSimulationButton')) {
    window.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('#runSimulationButton')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      go('mlb');
    }, true);
    return;
  }

  // NFL: every run asks the gate first
  var gate = window.TMRSimGate;
  gate.authorizeRun = gate.requireAuth = function (meta) {
    /* global STATE */
    if (meta && meta.sim_mode === 'weekly') return go('nfl', { ref: STATE.selRef });
    var q = STATE.venue === 'team2' ? { away: STATE.t1, home: STATE.t2 } : { away: STATE.t2, home: STATE.t1 };
    if (STATE.venue === 'neutral') q.venue = 'neutral';
    return go('nfl', q);
  };
})();
