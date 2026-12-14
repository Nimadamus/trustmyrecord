/* Keep model and market on exactly the same games. No model runs or billing. */
(function () {
  'use strict';
  var format = new Intl.NumberFormat('en-US',{minimumFractionDigits:4,maximumFractionDigits:4});
  var sources = {
    mlb: '/data/mlb-sim-accuracy.json',
    nfl: '/nfl-simulator/accuracy-public.json',
    nba: 'https://api.trustmyrecord.com/api/nba/ledger/report',
    nhl: '/data/nhl-evaluation.json'
  };
  function paired(sport, data) {
    if (!data || data.stale === true || !Object.prototype.hasOwnProperty.call(sources,sport)) return null;
    var n, model, market, label, date, basis;
    if (sport === 'mlb') {
      var c = data.combined;
      if (!c || !c.season) return null;
      n = c.n; model = c.brier; market = c.marketBrier;
      date = data.replayedOn; label = 'Replay of ' + c.season;
      basis = 'Closing prices. This retrospective test cannot establish live accuracy.';
    } else if (sport === 'nfl') {
      var a = data.served;
      if (!a || !a.model_same_games || !a.market_same_games || !a.period || !Number.isInteger(a.graded_games)) return null;
      n = a.model_same_games.games;
      if (n !== a.market_same_games.games || n > a.graded_games) return null;
      model = a.model_same_games.brier; market = a.market_same_games.brier;
      date = a.period.last_pt; label = 'Pregame through';
      basis = 'Default predictions versus prices at capture. Ties count as half a win.';
    } else if (sport === 'nba') {
      var b = data.sim;
      if (!b || !Number.isInteger(b.games) || !Number.isFinite(b.model_minus_market_brier) || b.market_games > b.games) return null;
      n = b.market_games; market = b.market_brier;
      // The API reports the paired gap. Its overall Brier includes unpriced games.
      model = market + b.model_minus_market_brier;
      date = data.to; label = 'Pregame through';
      basis = 'Forecast-based game simulations. A run anchored to a sportsbook price can differ.';
    } else {
      var h = data.live;
      if (!h || !Number.isInteger(h.games)) return null;
      n = h.market_games;
      if (n > h.games) return null;
      model = h.model_brier; market = h.market_brier;
      date = h.to; label = 'Pregame through';
      basis = 'Pregame goalie and rest assumptions. Your lineup changes are excluded.';
    }
    if (!Number.isInteger(n) || n <= 0 || typeof date !== 'string' || !Number.isFinite(Date.parse(date)) ||
        ![model,market].every(function (v) { return Number.isFinite(v) && v >= 0 && v <= 1; })) return null;
    return { label:label, date:date, n:n, model:model, market:market, basis:basis };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = paired; return; }
  function load(box) {
    var sport = box.dataset.paired;
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 10000);
    fetch(sources[sport], {credentials:'omit',signal:controller.signal,priority:'low'})
      .then(function (r) { if (!r.ok) throw Error(); return r.json(); })
      .then(function (data) {
        var score = paired(sport, data);
        if (!score) throw Error();
        var header = document.createElement('strong');
        header.textContent = score.label + (sport === 'mlb' ? ' · Run ' : ' ') + score.date;
        var values = document.createElement('div');
        values.textContent = 'Model ' + format.format(score.model) + ' · Market ' + format.format(score.market);
        var note = document.createElement('span');
        note.textContent = 'Brier score on ' + score.n.toLocaleString('en-US') + ' matched games. Lower is better. ' + score.basis;
        box.replaceChildren(header, values, note);
      }).catch(function () {
        box.textContent = 'Paired scores unavailable. Open the simulator for evaluation details.';
      }).finally(function () { clearTimeout(timer); });
  }
  var boxes = document.querySelectorAll('[data-paired]');
  boxes.forEach(function (box) {
    var panel = box.parentElement;
    function opened() {
      if (!panel.open) return;
      panel.removeEventListener('toggle', opened);
      load(box);
    }
    panel.addEventListener('toggle', opened);
    opened();
  });
})();
