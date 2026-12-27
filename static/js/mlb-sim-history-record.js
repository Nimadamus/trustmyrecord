/**
 * MLB_SIM_HISTORY_20260803 - records a COMPLETED MLB Simulator run to the
 * public daily-consensus feed, and adds the one new link on the simulator page.
 *
 * ADDITIVE ONLY, and deliberately built the same way as
 * static/js/mlb-simulator-conversion.js so it inherits that file's safety
 * properties:
 *
 *   - Its own file, loaded `defer` at the very bottom of the page. It never
 *     touches static/js/mlb-simulator.js, and never modifies the simulator's
 *     own DOM, state, or rendering path.
 *   - It reacts to the simulator's own completion signal: #boxScorePanel's
 *     data-box-score-state attribute flipping to 'projected' (set by
 *     mlb-simulator.js renderBoxScore()). A run that errored, was abandoned, or
 *     never finished never sets that attribute, so it is never recorded.
 *   - The POST happens AFTER the result is already painted, and is
 *     fire-and-forget. Nothing here can make the simulator slower, and a failed
 *     or blocked request is silent - the visitor's simulation is unaffected.
 *   - window.SIMULATOR_FLAGS.publicHistory === false makes this whole file a
 *     no-op. The backend independently honours SIM_HISTORY_ENABLED=false.
 *
 * The only visible change it makes to the existing page is a single
 * "View All Simulations Today" link, appended to the result card's existing
 * .result-jump-actions row using the page's existing .sim-button styling.
 */
(function () {
  'use strict';

  var FLAGS = window.SIMULATOR_FLAGS || {};
  if (FLAGS.publicHistory === false) return;

  var ENDPOINT = '/mlb-sim-history';
  var SESSION_KEY = 'tmr_sim_session_id';
  var SLATE_TZ = 'America/Los_Angeles';
  var MAX_BATTERS = 12;
  var MAX_PITCHERS = 9;

  function qs(id) { return document.getElementById(id); }

  /* ---------------------------------------------------------------- */
  /* Anonymous session id.                                            */
  /* A random, purely local identifier so an anonymous visitor's runs  */
  /* can be de-duplicated for consensus without anything identifying   */
  /* being sent. The server only ever stores an HMAC of it.            */
  /* ---------------------------------------------------------------- */
  function sessionId() {
    try {
      var existing = window.localStorage.getItem(SESSION_KEY);
      if (existing && /^[a-z0-9-]{8,80}$/i.test(existing)) return existing;
      var fresh = (window.crypto && window.crypto.randomUUID)
        ? window.crypto.randomUUID()
        : ('s-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10));
      window.localStorage.setItem(SESSION_KEY, fresh);
      return fresh;
    } catch (e) {
      // Private mode / storage disabled: the run still records, it just falls
      // back to the server's IP-derived actor key for de-duplication.
      return null;
    }
  }

  /** Today's America/Los_Angeles calendar date - the slate day the visitor sees. */
  function slateDate() {
    try {
      var parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: SLATE_TZ, year: 'numeric', month: '2-digit', day: '2-digit'
      }).formatToParts(new Date());
      var get = function (t) { return (parts.find(function (p) { return p.type === t; }) || {}).value; };
      return get('year') + '-' + get('month') + '-' + get('day');
    } catch (e) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function sim() { return window.TMRMlbSimulator || null; }
  function simState() { var s = sim(); return s && s.state ? s.state : null; }

  function api(path, opts) {
    if (window.api && typeof window.api.request === 'function') {
      return window.api.request(ENDPOINT + path, opts || {});
    }
    // config.js declares a page-scope `CONFIG` const (not a window property).
    var cfg = (typeof CONFIG !== 'undefined' && CONFIG) ? CONFIG : null;
    var base = (cfg && cfg.api && cfg.api.baseUrl) || 'https://api.trustmyrecord.com/api';
    var o = opts || {};
    return fetch(base + ENDPOINT + path, {
      method: o.method || 'GET',
      headers: { 'Content-Type': 'application/json' },
      body: o.body ? JSON.stringify(o.body) : undefined,
      keepalive: true
    }).then(function (r) { return r.json(); });
  }

  /* ---------------------------------------------------------------- */
  /* Payload construction - read-only over the simulator's own output  */
  /* ---------------------------------------------------------------- */

  function num(v) { var n = Number(v); return Number.isFinite(n) ? n : null; }

  function teamLine(line) {
    if (!line) return null;
    var s = line.summaryStats || {};
    return {
      runs: num(line.runs), hits: num(line.hits), errors: num(line.errors),
      // The engine plays up to 30 innings and the API accepts total_innings 1-30;
      // slicing at 20 recorded a 22-inning game with a line that stopped at 20
      // and did not add up to the final (run 25575).
      innings: Array.isArray(line.innings) ? line.innings.slice(0, 30).map(num) : [],
      doubles: num(s.doubles), triples: num(s.triples), home_runs: num(s.homeRuns),
      total_bases: num(s.totalBases), rbi: num(s.rbi), walks: num(s.walks),
      strikeouts: num(s.strikeouts), left_on_base: num(s.leftOnBase),
      stolen_bases: num(s.stolenBases), risp: s.rispText || null
    };
  }

  function batterLine(b) {
    // The engine names the position field `rawPos` (`name` already carries a
    // "(POS)" suffix, `playerName` is the plain name).
    return {
      name: b.playerName || b.name || null, pos: b.rawPos || b.position || null,
      ab: num(b.ab), r: num(b.r), h: num(b.h), hr: num(b.hr), rbi: num(b.rbi),
      bb: num(b.bb), so: num(b.so), lob: num(b.lob)
    };
  }

  function pitcherLine(p) {
    return {
      name: p.name || p.playerName || null, ip: p.ip != null ? String(p.ip) : null,
      h: num(p.h), r: num(p.r), er: num(p.er), bb: num(p.bb), so: num(p.so),
      hr: num(p.hr), pitches: num(p.pc != null ? p.pc : p.pitches)
    };
  }

  function sideStats(side) {
    if (!side) return null;
    return {
      batters: (side.batters || []).slice(0, MAX_BATTERS).map(batterLine),
      pitchers: (side.pitchers || []).slice(0, MAX_PITCHERS).map(pitcherLine),
      roster_source: side.rosterSource || null,
      lineup_status: side.lineupStatus || null
    };
  }

  function lineupOf(side) {
    if (!side || !Array.isArray(side.batters)) return [];
    return side.batters.slice(0, 9).map(function (b, i) {
      return { order: i + 1, name: b.playerName || b.name || null, pos: b.rawPos || b.position || null };
    });
  }

  /**
   * Which scheduled game did this run's inputs come from? The simulator already
   * loaded today's schedule for lineups / probables / weather; reading the
   * gamePk back out is what lets a DOUBLEHEADER be recorded against the right
   * game instead of being guessed. The server re-validates it against the real
   * schedule and refuses a value that is not there.
   */
  function gamePkFor(result) {
    var st = simState();
    var games = st && st.liveContext && Array.isArray(st.liveContext.scheduleGames)
      ? st.liveContext.scheduleGames : [];
    for (var i = 0; i < games.length; i += 1) {
      var g = games[i];
      var a = g && g.teams && g.teams.away && g.teams.away.team && g.teams.away.team.name;
      var h = g && g.teams && g.teams.home && g.teams.home.team && g.teams.home.team.name;
      if (a === result.away.name && h === result.home.name) return g.gamePk || null;
    }
    return null;
  }

  /**
   * Materially-different-settings flags. These are what stop a custom-pitcher
   * or historical-pool run from being blended into the public default average
   * on the consensus pages.
   */
  function configFlags(result) {
    var st = simState() || {};
    var mode = (st.awayPool === 'historical' || st.homePool === 'historical') ? 'historical' : 'current';
    if (st.awayPool !== st.homePool) mode = 'mixed';
    var weather = st.simWeatherCondition || 'clear';
    return {
      mode: mode,
      historical: mode !== 'current',
      custom_pitcher: !!(st.awayPitcherTouched || st.homePitcherTouched),
      custom_weather: weather !== 'clear',
      custom_lineup: false,
      custom_other: false
    };
  }

  /**
   * SIM_LIVE_GAME_20261227: the saved run is the simulated game and box score the visitor
   * was shown, so every page that reads it prints that same final. Null when the result
   * carries no averages; the run is then saved as played.
   */
  function shownGame(result) {
    var s = sim();
    if (!s || !s.onePrediction || !s.projectedBox || !result.averages) return null;
    var one = (s.playedGame && s.playedGame(result)) || s.onePrediction(result);
    var away = num(one.away), home = num(one.home);
    if (away === null || home === null || away === home) return null;
    var lines = s.projectedBox(result, one);
    var played = result.boxScore.players || {};
    // SIM_SAVED_ESPN_20261209: a box taken from one played game keeps everything the live
    // page printed from it (line score, decisions, season columns, game notes), so the saved
    // run reads the same as the result the visitor saw.
    var isPlayed = !!(lines.away.played && lines.home.played && s.playedNotes && s.playedDecisions && s.playedSubNotes);
    var notes = isPlayed ? s.playedNotes(result, lines) : null;
    var dec = isPlayed ? s.playedDecisions(result.boxScore) : {};
    function team(side) {
      var t = lines[side].team;
      var out = { runs: t.r, hits: t.h, home_runs: t.hr, rbi: t.rbi, walks: t.bb, strikeouts: t.so };
      if (t.e != null) out.errors = t.e;
      if (isPlayed) out.innings = (lines[side].innings || []).filter(function (v) { return typeof v === 'number'; });
      return out;
    }
    function season(v) { return v === null || v === undefined || v === '' ? null : num(v); }
    function players(side) {
      var from = played[side] || {};
      var subTag = isPlayed ? s.playedSubNotes(result, side).tag : {};
      var out = {
        batters: lines[side].batters.slice(0, MAX_BATTERS).map(function (b) {
          var row = batterLine(b);
          if (isPlayed) {
            delete row.lob;
            row.seasonAvg = season(b.seasonAvg); row.seasonObp = season(b.seasonObp); row.seasonSlg = season(b.seasonSlg);
            var tag = subTag[b.playerName || row.name];
            if (tag) row.sub_tag = tag;
          }
          return row;
        }),
        pitchers: lines[side].pitchers.slice(0, MAX_PITCHERS).map(function (p) {
          var row = pitcherLine(Object.assign({ ip: Math.floor(p.outs / 3) + '.' + p.outs % 3 }, p));
          if (isPlayed) {
            row.strikes = num(p.strikes); row.seasonEra = season(p.seasonEra);
            if (dec[row.name]) row.decision = dec[row.name];
          }
          return row;
        }),
        roster_source: from.rosterSource || null,
        lineup_status: from.lineupStatus || null
      };
      if (isPlayed) {
        out.notes = { subs: s.playedSubNotes(result, side).list, batting: notes[side].batting,
          running: notes[side].running, fielding: notes[side].fielding };
      }
      return out;
    }
    var ps = { away: players('away'), home: players('home') };
    if (isPlayed) ps.game_notes = { pitching: notes.pitching };
    return { away: away, home: home, team: { away: team('away'), home: team('home') }, players: ps };
  }

  function buildPayload(result) {
    if (!result || !result.boxScore || !result.away || !result.home) return null;
    var box = result.boxScore;
    if (!box.away || !box.home) return null;

    var shown = shownGame(result);
    // SIM_LIVE_GAME_20261227: what is saved is the game that was played, not the average.
    var playedNow = !!(shown && sim().playedGame && sim().playedGame(result));
    var awayScore = shown ? shown.away : num(box.away.runs);
    var homeScore = shown ? shown.home : num(box.home.runs);
    if (awayScore === null || homeScore === null) return null;

    var status = String(box.gameStatus || 'final').toLowerCase();
    if (shown || (status !== 'suspended' && status !== 'official')) status = 'final';

    var st = simState() || {};
    var weather = box.simWeather || null;

    return {
      // WHICH BUILD OF THE ENGINE ACTUALLY RAN THIS.
      //
      // The MLB engine computes in this browser, so no server-side hash of it is
      // possible and the client has to report one. The page already loads the
      // engine as mlb-simulator.js?v=<content hash>, maintained by
      // scripts/version_static_refs.py from the file's own bytes, so that hash
      // is the honest answer: derived by the build rather than typed by anybody.
      // Null when it cannot be read, never a made-up constant -- the backend
      // validates the shape and refuses anything that is not a plausible hash.
      engine_version: engineBuildHash(),
      // The seed the engine played this game with, so the run can be played
      // again. Null rather than invented when the engine did not carry one.
      seed: (box && box.seedSalt) || null,
      // The model state the engine consumed, so this run can be replayed
      // against it rather than against whatever statsapi says later.
      model_inputs: modelInputs(),
      run_uid: ('sim-' + String(box.runId || (Date.now() + '-' + Math.random().toString(36).slice(2))))
        .replace(/[^A-Za-z0-9._:-]/g, '-').slice(0, 80),
      game_date: slateDate(),
      game_pk: gamePkFor(result),
      away_abbr: result.away.abbreviation,
      home_abbr: result.home.abbreviation,
      away_team_name: result.away.name,
      home_team_name: result.home.name,
      away_score: awayScore,
      home_score: homeScore,
      sim_status: status,
      total_innings: shown && !playedNow ? 9 : num(box.totalInnings),
      extra_innings: (!shown || playedNow) && !!box.extraInnings,
      sim_run_count: num(st.simulationCount) || 1,
      away_pitcher: (result.awayPitcher && result.awayPitcher.name) || null,
      home_pitcher: (result.homePitcher && result.homePitcher.name) || null,
      weather_key: weather ? weather.key : null,
      weather_label: weather ? weather.label : null,
      config_flags: configFlags(result),
      session_id: sessionId(),
      team_stats: {
        record: shown && !playedNow ? 'projected' : undefined,   // undefined is left out of the request
        away: shown ? shown.team.away : teamLine(box.away),
        home: shown ? shown.team.home : teamLine(box.home),
        win_probability: { away: num(result.awayWin), home: num(result.homeWin) },
        expected_runs: { away: num(result.awayRuns), home: num(result.homeRuns) },
        total_range: result.totalRange || null,
        run_environment: result.runEnvironment || null,
        confidence: result.confidence || null,
        walk_off: shown ? undefined : !!box.walkOff
      },
      player_stats: {
        away: shown ? shown.players.away : sideStats(box.players && box.players.away),
        home: shown ? shown.players.home : sideStats(box.players && box.players.home),
        game_notes: shown ? shown.players.game_notes : undefined
      },
      lineups: {
        away: lineupOf(box.players && box.players.away),
        home: lineupOf(box.players && box.players.home)
      },
      settings: {
        mode: (simState() || {}).awayPool || 'current',
        data_mode: result.dataMode || null,
        simulation_mode: result.simulationMode || null,
        simulation_count: num(st.simulationCount) || 1,
        away_pitcher_id: st.awayPitcherId || null,
        home_pitcher_id: st.homePitcherId || null,
        weather: (st.simWeatherCondition || 'clear')
      }
    };
  }

  /* ---------------------------------------------------------------- */
  /* Recording                                                        */
  /* ---------------------------------------------------------------- */

  /**
   * THE MODEL STATE THIS SIMULATION ACTUALLY CONSUMED.
   *
   * The engine reads its player vectors out of state.liveContext, and those
   * vectors -- not the lineup names -- are what decide the game. A replay
   * against today's statsapi is a different simulation, which is exactly what
   * the replay harness measured: same seed, honoured faithfully, different
   * score, because the roster behind it had moved.
   *
   * WHAT IS SENT IS A WHITELIST, AND THE WHITELIST IS TRACED, NOT GUESSED. Every
   * key here is one the engine reads as `state.liveContext.<key>`. The two
   * largest things in liveContext -- boardGames at 3.3MB and espnSummaries at
   * 4.3MB -- are board and summary data for the page and are read by no
   * simulation code, so they are not sent. What remains was at most about
   * 125 KB in the 50 archived runs measured on 2026-12-08, before last
   * season's lines, teamPrior and bullpen use were added to it.
   *
   * Sending the whole context would have been easier and would have archived
   * eight megabytes of scoreboard per simulation to reproduce a game that does
   * not depend on it.
   */
  var MODEL_INPUT_KEYS = [
    'teamRosters', 'teamInjured', 'playerStats', 'playerSplits',
    'playerProfiles', 'todaySchedule', 'teamTransactions', 'teamSeason',
    'teamOaa', 'statcast', 'teamPrior'
  ];

  // Last season's lines, only the numbers the engine reads: the full lines are many times
  // larger, and a request that is too large is not archived at all.
  var PRIOR_FIELDS = {
    hitting: ['plateAppearances', 'atBats', 'baseOnBalls', 'hitByPitch', 'sacFlies', 'hits', 'doubles', 'triples', 'homeRuns'],
    pitching: ['outs', 'earnedRuns']
  };
  function priorLines(all) {
    var out = {};
    Object.keys(all).forEach(function (id) {
      out[id] = {};
      Object.keys(PRIOR_FIELDS).forEach(function (g) {
        var line = all[id] && all[id][g];
        if (!line) return;
        out[id][g] = {};
        PRIOR_FIELDS[g].forEach(function (f) { if (line[f]) out[id][g][f] = line[f]; });
      });
    });
    return out;
  }

  /**
   * THE CONFIRMED LINEUP LIVES IN THE TWO BLOBS I FIRST EXCLUDED.
   *
   * boardGames and espnSummaries were left out of the whitelist because they are
   * 3.3MB and 4.3MB and looked like page furniture. They are not: the engine
   * reads `state.liveContext.boardGames` to find tonight's game and
   * `state.liveContext.espnSummaries[id]` to read its CONFIRMED batting order.
   * Excluding them by size rather than by use is why the first replay came back
   * with the right players in the wrong order.
   *
   * Sending them whole is not the answer either -- eight megabytes of scoreboard
   * to reproduce one game. Only the entries for THIS matchup are sent, which is
   * a few kilobytes and is the part the simulation actually read.
   */
  function matchupSlice(lc, awayTeam, homeTeam) {
    var out = { boardGames: [], espnSummaries: {}, espnEvents: [], scheduleGames: [] };
    try {
      // MATCH ON THE TEAM NAME, WHICH IS WHAT THE ENGINE MATCHES ON.
      //
      // The first version filtered on abbreviations and selected nothing,
      // because ESPN records carry full club names -- the engine's own
      // teamsMatch() compares normalised NAMES. Filtering on the wrong key is
      // why the replay lost the confirmed batting order and rebuilt one of its
      // own, dropping the number-two hitter and shifting everybody up.
      var norm = function (v) {
        return String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9]/g, '');
      };
      var names = [norm(awayTeam && awayTeam.name), norm(homeTeam && homeTeam.name)]
        .filter(Boolean);
      if (names.length < 2) return out;
      var hits = function (obj) {
        var t = norm(JSON.stringify(obj || {}));
        return t.indexOf(names[0]) !== -1 && t.indexOf(names[1]) !== -1;
      };

      var events = lc.espnEvents || [];
      for (var i = 0; i < events.length; i += 1) {
        if (!hits(events[i])) continue;
        out.espnEvents.push(events[i]);
        var id = events[i] && events[i].id;
        // The summary is keyed by the EVENT id, which is how the engine looks
        // it up: summaryForEvent(espnGame && espnGame.id).
        if (id && lc.espnSummaries && lc.espnSummaries[id]) {
          out.espnSummaries[id] = lc.espnSummaries[id];
        }
      }
      var board = lc.boardGames || [];
      for (var j = 0; j < board.length; j += 1) {
        if (hits(board[j])) out.boardGames.push(board[j]);
      }
      var sched = lc.scheduleGames || [];
      for (var k = 0; k < sched.length; k += 1) {
        if (hits(sched[k])) out.scheduleGames.push(sched[k]);
      }
    } catch (e) { /* the rest of the snapshot is still worth sending */ }
    return out;
  }

  function modelInputs() {
    try {
      var s = sim();
      var lc = s && s.state && s.state.liveContext;
      if (!lc) return null;
      var out = {};
      var any = false;
      for (var i = 0; i < MODEL_INPUT_KEYS.length; i += 1) {
        var k = MODEL_INPUT_KEYS[i];
        if (lc[k] === undefined || lc[k] === null) continue;
        out[k] = lc[k];
        any = true;
      }
      if (lc.priorStats) { out.priorStats = priorLines(lc.priorStats); any = true; }
      // The per-game context object the engine is HANDED as an argument, as
      // opposed to the state it reads. 395 bytes of schedule, odds and recent
      // form, and it is passed straight into simulate(), so a replay that
      // omitted it would be replaying a different call.
      if (s.state.activeLiveContext) { out.__activeContext = s.state.activeLiveContext; any = true; }
      // THE TWO TEAM OBJECTS THE ENGINE WAS HANDED.
      //
      // simulate(away, home, ...) takes them as arguments and they carry the
      // live season ratings the page resolved, so a replay that rebuilt them
      // from the engine's static local pool was simulating two different clubs
      // with the same abbreviations. That was the last divergence: a stored
      // 1-2 replaying as 1-0.
      try {
        var res = s.state.simulation;
        if (res && res.away && res.home) {
          out.__awayTeam = res.away;
          out.__homeTeam = res.home;
          // the daily player rate table (static/data/mlb-rates.json) by its date, and the day the game was played on
          if (res.boxScore && res.boxScore.rateTable) { out.__rateTable = res.boxScore.rateTable; out.__rateDay = res.boxScore.rateDay || null; }
          // playoff settings are an argument of simulate() too
          if (res.postseason) out.__postseason = res.postseason;
          // recent bullpen use of these two clubs, without the fetch time: the engine reads only byId
          [res.away, res.home].forEach(function (t) {
            var w = t.era === 'current' && lc.bullpenWorkload && lc.bullpenWorkload[t.abbreviation];
            if (w && w.byId) { out.bullpenWorkload = out.bullpenWorkload || {}; out.bullpenWorkload[t.abbreviation] = { byId: w.byId }; }
          });
          any = true;
          // Only this matchup's board entry and summary: the confirmed batting
          // order the engine read, without the other thirty games.
          var slice = matchupSlice(lc, res.away, res.home);
          if (slice.boardGames.length) { out.boardGames = slice.boardGames; }
          if (slice.espnEvents.length) { out.espnEvents = slice.espnEvents; }
          if (slice.scheduleGames.length) { out.scheduleGames = slice.scheduleGames; }
          if (Object.keys(slice.espnSummaries).length) { out.espnSummaries = slice.espnSummaries; }
        }
      } catch (e) { /* the rest of the snapshot is still worth sending */ }
      return any ? out : null;
    } catch (e) { return null; }
  }

  /**
   * The content hash the build stamped on the engine this page is running.
   *
   * Read off the script tag rather than stored anywhere, so it cannot drift from
   * the file actually loaded. Returns null if the tag is missing or carries no
   * version -- a local checkout served without the versioning step -- because a
   * missing fingerprint is a true statement and a guessed one is not.
   */
  function engineBuildHash() {
    // MLB_SPLIT_20261226: the built page file carries the hash of the source it was built from.
    if (/^[0-9a-f]{12}$/.test(window.TMR_MLB_ENGINE_BUILD || '')) return window.TMR_MLB_ENGINE_BUILD;
    try {
      var tags = document.querySelectorAll('script[src*="mlb-simulator"]');
      for (var i = 0; i < tags.length; i += 1) {
        var src = tags[i].getAttribute('src') || '';
        var m = src.match(/[?&]v=([0-9a-f]{8,40})/);
        if (m) return m[1];
        // Content-hashed filename form: mlb-simulator.<hash>.js
        var f = src.match(/mlb-simulator\.([0-9a-f]{8,40})\.js/);
        if (f) return f[1];
      }
    } catch (e) { /* no DOM, or no such tag */ }
    return null;
  }

  var recorded = Object.create(null);   // run_uid -> true; blocks a double submit

  function recordCompletedRun() {
    var s = sim();
    var result = s && s.state ? s.state.simulation : null;
    if (!result) return;                       // nothing completed - never record

    var payload;
    try { payload = buildPayload(result); } catch (e) { payload = null; }
    if (!payload) return;
    // SIM_SHARE_20261114: the game carries its archive identity, so the share
    // buttons can hand out its own box score page (mlb-simulator.js shareLinkFor).
    var primeShare = function () {
      try { if (window.TMRSimArchive) window.TMRSimArchive.primeShare(payload.run_uid); } catch (e) { /* the seed link stays */ }
    };
    try { result.archive_uid = payload.run_uid; } catch (e) { /* a frozen result keeps its seed link */ }
    if (recorded[payload.run_uid]) { primeShare(); return; }   // same result rendered twice
    recorded[payload.run_uid] = true;

    api('/runs', { method: 'POST', body: payload }).then(primeShare).catch(function () {
      // Recording is a nice-to-have. A network failure, an ad blocker, or the
      // feature being switched off must never surface to the visitor or leave
      // the page in a different state than before.
    });
  }

  /* ---------------------------------------------------------------- */
  /* The one added link                                               */
  /* ---------------------------------------------------------------- */

  var LINK_ID = 'simHistoryTodayLink';

  function addTodayLink() {
    if (qs(LINK_ID)) return;
    // The result card's existing action row. Appending here keeps the page's
    // layout and design system exactly as they are - no new section, no
    // rearrangement, one more button in a row that already holds one.
    var row = document.querySelector('#resultCard .result-jump-actions');
    if (!row) return;
    var link = document.createElement('a');
    link.id = LINK_ID;
    link.className = 'sim-button secondary compact-action';
    link.href = '/mlb-simulator/simulations/';
    link.textContent = 'View All Simulations Today';
    link.setAttribute('data-sim-history-link', '1');
    row.appendChild(link);
  }

  /* ---------------------------------------------------------------- */
  /* "Run This Matchup" deep link (?simAway=ATL&simHome=ARI)          */
  /* Inert unless both params are present, so the page behaves exactly */
  /* as it always has for every other visit.                           */
  /* ---------------------------------------------------------------- */

  function fire(el, type) { if (el) el.dispatchEvent(new Event(type, { bubbles: true })); }

  function teamIdForAbbr(abbr) {
    var st = simState();
    var pool = st && st.teams && Array.isArray(st.teams.current) ? st.teams.current : [];
    var match = pool.filter(function (t) { return t.abbreviation === abbr; })[0];
    return match ? match.id : null;
  }

  function applyDeepLink() {
    var params = new URLSearchParams(window.location.search);
    var away = String(params.get('simAway') || '').toUpperCase();
    var home = String(params.get('simHome') || '').toUpperCase();
    if (!/^[A-Z]{2,3}$/.test(away) || !/^[A-Z]{2,3}$/.test(home) || away === home) return;

    var attempts = 0;
    var timer = window.setInterval(function () {
      attempts += 1;
      var awayId = teamIdForAbbr(away);
      var homeId = teamIdForAbbr(home);
      var awaySel = qs('awayTeamSelect');
      var homeSel = qs('homeTeamSelect');
      if ((!awayId || !homeId || !awaySel || !homeSel) && attempts < 25) return;
      window.clearInterval(timer);
      if (!awayId || !homeId || !awaySel || !homeSel) return;

      // Drive the page exactly the way a visitor would: set the selects and
      // dispatch the same change events their clicks produce. No internal
      // simulator function is called and no internal state is written.
      awaySel.value = awayId; fire(awaySel, 'change');
      homeSel.value = homeId; fire(homeSel, 'change');
      window.setTimeout(function () {
        var run = qs('runSimulationButton');
        if (run) run.click();
      }, 350);
    }, 200);
  }

  /* ---------------------------------------------------------------- */

  function watchForResult() {
    var target = qs('boxScorePanel');
    if (!target) return;
    var obs = new MutationObserver(function () {
      if (target.getAttribute('data-box-score-state') !== 'projected') return;
      addTodayLink();
      // Let the result finish painting first; this must never compete with the
      // simulator's own rendering for the main thread.
      window.setTimeout(recordCompletedRun, 0);
    });
    obs.observe(target, { attributes: true, attributeFilter: ['data-box-score-state'] });
  }

  function init() {
    watchForResult();
    addTodayLink();
    applyDeepLink();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
