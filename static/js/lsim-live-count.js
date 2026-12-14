/* LSIM_LIVE_COUNT_20261127. The standings are a bake. This asks the live
   schedule how many regular season games are final and, when that count
   differs, says so under the bake stamp. It does not rebuild the table. */
(function () {
  'use strict';
  var el = document.getElementById('lsimStamp');
  if (!el || !window.fetch) return;
  var path = location.pathname;
  var sport = /\/nba-/.test(path) ? 'nba' : /\/nhl-/.test(path) ? 'nhl' : /\/nfl-/.test(path) ? 'nfl' : '';
  if (!sport) return;
  var original = el.textContent;
  var stamp = original.match(/Simulated (\d{4}(?:-\d{2})?) seasons.*?([\d,]+) of (?:the )?([\d,]+) /);
  if (!stamp) return;
  var url = sport === 'nfl'
    ? 'https://api.trustmyrecord.com/api/nfl/public/schedule?season=' + stamp[1]
    : 'https://api.trustmyrecord.com/api/' + sport + '/public/season-inputs';
  function show(state, message) {
    if (original !== el.textContent) return; // A fresh run replaced the initial standings.
    el.setAttribute('data-live-count', state);
    if (!message) return;
    var note = document.createElement('strong');
    note.style.display = 'block';
    note.textContent = message;
    el.appendChild(note);
  }
  function unavailable() {
    show('unavailable', 'Schedule check unavailable. Use the results date shown above.');
  }
  fetch(url, { credentials: 'omit', cache: 'no-cache', priority: 'low' }).then(function (r) {
    if (!r.ok) throw new Error('Schedule unavailable');
    return r.json();
  }).then(function (j) {
    var nfl = sport === 'nfl';
    if (!j || j.stale || (nfl ? String(j.season) !== stamp[1] :
        j.sport !== sport || j.season_label !== stamp[1])) return unavailable();
    var games = nfl ? j.games.filter(function (g) { return !g.is_postseason; }) : j.schedule;
    var baked = Number(stamp[2].replace(/,/g, ''));
    var expected = Number(stamp[3].replace(/,/g, ''));
    if (!Array.isArray(games) || !games.length || games.length !== expected) return unavailable();
    var seen = new Set(), finals = 0;
    for (var i=0; i<games.length; i++) {
      var g = games[i], id = nfl ? g.ref : g.id;
      if (!id || seen.has(String(id))) return unavailable();
      seen.add(String(id));
      if (nfl ? g.status === 'final' : g.final === true) finals++;
    }
    if (finals === baked) return show('match');
    if (finals < baked) return unavailable();
    show('diff', 'The schedule now shows ' + finals + ' completed games. These standings include ' +
      baked + '. Run again to include the newer results.');
  }).catch(unavailable);
})();
