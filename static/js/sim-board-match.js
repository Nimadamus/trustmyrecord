/* SIM_BOARD_MATCH_20261127
   One board game, or none. A Take button may attach board_game_id only when
   exactly one board row matches both clubs. Two rows, or an id whose clubs
   disagree with the simulated matchup, do not select a game. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TMRSimBoard = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  function norm(s) {
    var t = String(s || '');
    try { t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { }
    return t.toLowerCase().replace(/[.']/g, '').replace(/\s+/g, ' ').trim().replace(/^la /, 'los angeles ');
  }
  function sameTeam(a, b) {
    a = norm(a); b = norm(b);
    return !!a && !!b && (a === b || a.indexOf(b) !== -1 || b.indexOf(a) !== -1);
  }
  function teamOf(game) {
    if (!game) return { home: '', away: '' };
    return {
      home: game.home_team || game.home || game.home_team_name || '',
      away: game.away_team || game.away || game.away_team_name || ''
    };
  }
  function orientation(game, home, away) {
    var t = teamOf(game);
    if (sameTeam(t.home, home) && sameTeam(t.away, away)) return 'exact';
    if (sameTeam(t.home, away) && sameTeam(t.away, home)) return 'swap';
    return '';
  }
  function uniqueBoardGame(games, home, away) {
    var exact = [];
    var swap = [];
    (games || []).forEach(function (g) {
      if (!g) return;
      var o = orientation(g, home, away);
      if (o === 'exact') exact.push(g);
      else if (o === 'swap') swap.push(g);
    });
    var hits = exact.length ? exact : swap;
    if (hits.length !== 1 || hits[0].id == null || hits[0].id === '') return { id: null, count: hits.length, game: null };
    return { id: hits[0].id, count: 1, game: hits[0] };
  }
  /* An id that names a different matchup loses. It does not fall through to
     another game. With no id, exactly one name match is required. */
  function prefillIndex(games, intent) {
    var list = games || [];
    if (!intent) return -1;
    var home = intent.home_team_name, away = intent.away_team_name;
    var hit = uniqueBoardGame(list, home, away);
    if (intent.board_game_id != null && intent.board_game_id !== '') {
      if (!hit.id || String(hit.id) !== String(intent.board_game_id)) return -1;
    } else if (!hit.id) {
      return -1;
    }
    for (var i = 0; i < list.length; i++) {
      if (list[i] && String(list[i].id) === String(hit.id)) return i;
    }
    return -1;
  }
  function intentFor(teamName, home, away, games, sport, source) {
    var hit = uniqueBoardGame(games, home, away);
    return {
      v: 1,
      pick_team: teamName,
      selection: teamName,
      away_team_name: away,
      home_team_name: home,
      board_game_id: hit.id,
      market: 'h2h',
      sport: sport,
      source: source,
      board_match_count: hit.count
    };
  }
  /* SIM_S1_LOCK_20261226: "Lock as Verified Pick" on a live result or a saved run. It finds the
     board game, keeps the side in this browser and opens the sportsbook with the moneyline
     chosen. Nothing is submitted here: the member confirms there. */
  var BOARD_KEY = { nfl: 'americanfootball_nfl', nba: 'basketball_nba', nhl: 'icehockey_nhl', mlb: 'baseball_mlb' };
  function lock(o) {
    var g = window, sport = String(o.sport).toLowerCase();
    var base = (g.CONFIG && g.CONFIG.api && g.CONFIG.api.baseUrl) || 'https://api.trustmyrecord.com/api';
    var gone = false;
    function go(games) {
      if (gone) return;
      gone = true;
      var intent = intentFor(o.pick, o.home, o.away, games, sport.toUpperCase(), o.source || sport + '-simulator');
      intent.ts = Date.now();
      try { g.localStorage.setItem('tmr_sim_pick_intent', JSON.stringify(intent)); } catch (e) { /* storage off */ }
      g.location.href = '/sportsbook/?simpick=1';
    }
    g.setTimeout(function () { go([]); }, 4000);
    g.fetch(base.replace(/\/$/, '') + '/games/board/' + BOARD_KEY[sport], { headers: { Accept: 'application/json' }, credentials: 'omit' })
      .then(function (r) { return r.ok ? r.json() : { games: [] }; })
      .then(function (b) { go((b && b.games) || []); })
      .catch(function () { go([]); });
  }
  return { lock: lock, norm: norm, sameTeam: sameTeam, uniqueBoardGame: uniqueBoardGame, prefillIndex: prefillIndex, intentFor: intentFor };
});
