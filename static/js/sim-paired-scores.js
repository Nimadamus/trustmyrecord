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
      basis = 'Forecasts recorded before tipoff. Your lineup changes are excluded.';
    } else {
      var h = data.live;
      if (!h || !Number.isInteger(h.games)) return null;
      n = h.market_games;
      if (n !== h.games) return null;
      model = h.model_brier; market = h.market_brier;
      date = h.to; label = 'Pregame through';
      basis = 'Pregame goalie and rest assumptions. Your lineup changes are excluded.';
      // Shown only while this is still the last graded date; the next graded game removes it.
      if (date === '2026-12-16') basis += ' No forecasts were recorded December 17 to 22 because the league data feed our model reads changed, and the league was off December 23 to 25. Those games were not filled in afterward.';
    }
    if (!Number.isInteger(n) || n <= 0 || typeof date !== 'string' || !Number.isFinite(Date.parse(date)) ||
        ![model,market].every(function (v) { return Number.isFinite(v) && v >= 0 && v <= 1; })) return null;
    return { label:label, date:date, n:n, model:model, market:market, basis:basis, skill:market > 0 ? 1 - model / market : null };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = paired; return; }
  // One request per sport, shared by the idle warm-up and the open panel.
  var pending = {};
  function get(sport) {
    if (pending[sport]) return pending[sport];
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 10000);
    pending[sport] = fetch(sources[sport], {cache:'no-cache',credentials:'omit',signal:controller.signal,priority:'low'})
      .then(function (r) { if (!r.ok) throw Error(); return r.json(); })
      .finally(function () { clearTimeout(timer); });
    pending[sport].catch(function () { delete pending[sport]; });
    return pending[sport];
  }
  function load(box) {
    var sport = box.dataset.paired;
    box.textContent = 'Loading matched results…';
    get(sport).then(function (data) {
        var score = paired(sport, data);
        if (!score) throw Error();
        var stamp = Date.parse(score.date + ' 00:00:00 UTC');
        if (!Number.isFinite(stamp)) stamp = Date.parse(score.date);
        var now = new Date();
        var day = new Date(stamp);
        var age = Math.floor((Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()) -
          Date.UTC(day.getUTCFullYear(),day.getUTCMonth(),day.getUTCDate()))/86400000);
        if (age < 0) throw Error();
        var header = document.createElement('strong');
        header.textContent = score.label + (sport === 'mlb' ? ' · Run ' : ' ') + score.date;
        if (sport !== 'mlb' && age > 1) header.textContent += ' · Cutoff ' + age + ' calendar days ago (UTC)';
        var values = document.createElement('div');
        values.textContent = 'Model ' + format.format(score.model) + ' · Market ' + format.format(score.market);
        var note = document.createElement('span');
        note.textContent = 'Brier score on ' + score.n.toLocaleString('en-US') + ' matched games. Lower is better. ' + score.basis;
        var diff = score.model - score.market;
        var gap = document.createElement('p');
        gap.textContent = Math.abs(diff) < 0.00005 ? 'Gap below 0.00005.' :
          (diff > 0 ? 'Market' : 'Model') + ' lower by ' + format.format(Math.abs(diff)) + ' in this sample.';
        box.replaceChildren(header, values, gap, note);
        if (Number.isFinite(score.skill)) {
          var detail = document.createElement('details');
          var summary = document.createElement('summary');
          summary.style.cssText = 'cursor:pointer;padding:12px 0;line-height:1.4;white-space:normal';
          var pct = score.skill * 100;
          summary.textContent = 'Brier skill vs market · ' + (pct && Math.abs(pct) < 0.005 ?
            'within 0.005% of zero' : (pct > 0 ? '+' : '') + pct.toFixed(2) + '%');
          var formula = document.createElement('p');
          formula.textContent = 'One minus model Brier divided by market Brier, using source values before display rounding. Positive means less squared error than the market on these games. This comparison alone cannot establish future profit.';
          detail.append(summary,formula);
          box.appendChild(detail);
        }
      }).catch(function () {
        box.textContent = 'Matching scores unavailable. ';
        var retry = document.createElement('button');
        retry.type = 'button';
        retry.textContent = 'Retry comparison';
        retry.style.cssText = 'color:inherit;background:transparent;border:1px solid currentColor;border-radius:8px;padding:12px;cursor:pointer';
        retry.addEventListener('click',function () { load(box); },{once:true});
        box.appendChild(retry);
      });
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
  // Fetch the four small files once the page is quiet, so a panel opens with its numbers.
  function warm() { boxes.forEach(function (box) { get(box.dataset.paired).catch(function () {}); }); }
  function idle() { window.requestIdleCallback ? requestIdleCallback(warm, {timeout:2000}) : setTimeout(warm, 300); }
  if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, {once:true});
})();
