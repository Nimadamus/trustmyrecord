/**
 * NBA_NHL_SEASON_SIM_UI_20260915 -- the NBA and NHL season simulator and
 * playoff simulator pages.
 *
 * The page ships with a projection already rendered into its HTML by
 * scripts/build_league_sim_pages.js, using THESE renderers, so what a crawler
 * reads and what a visitor sees after pressing Run are the same tables. Pressing
 * Run fetches the live inputs, plays the seasons in the browser with
 * static/js/league-season-engine.js and redraws the same markup.
 *
 * UMD: the renderers are required by the Node page builder; the controller only
 * starts in a browser.
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TMRLeagueSeasonUI = api;
}(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  var API = 'https://api.trustmyrecord.com/api/';

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function pct(v) {
    if (!Number.isFinite(v) || v < 0 || v > 1) return '—';
    if (v === 0) return '<span class="lz">0%</span>';
    if (v === 1) return '100%';
    if (v > 0.999) return '&gt;99.9%';
    if (v < 0.001) return '&lt;0.1%';
    return Math.round(v * 1000) / 10 + '%';
  }

  function paths(result) {
    var n = result.runs, nba = result.sport === 'nba';
    if ((!nba && result.sport !== 'nhl') || !Number.isSafeInteger(n) || n <= 0) return '';
    function count(p) {
      var k = Math.round(p * n);
      return Number.isFinite(p) && p >= 0 && p <= 1 && Math.abs(p * n - k) < 1e-7 ? k : NaN;
    }
    function fmt(k) { return k.toLocaleString('en-US'); }
    function line(label, wins, base) {
      return '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px 12px;padding:6px 0">'
        + '<span>' + label + '</span><strong>' + (base ? fmt(wins) + ' / ' + fmt(base) + ' · ' + pct(wins / base) : 'No qualifying runs') + '</strong></div>';
    }
    var cards = result.teams.slice().sort(function(a,b){ return a.name.localeCompare(b.name); }).map(function(t) {
      var d = count(t.direct), p = count(t.play_in), q = count(t.playoffs);
      var r = count(t.round2), c = count(t.conf_final), f = count(t.final), w = count(t.champion);
      if (!(d + p <= n && d <= q && q <= d + p && (nba || q === d + p)
          && q >= r && r >= c && c >= f && f >= w)) return '';
      return '<details name="club-path" style="border-top:1px solid #48596b;font-variant-numeric:tabular-nums">'
        + '<summary style="cursor:pointer;padding:12px 0">' + esc(t.name) + ' · ' + pct(q/n) + ' playoffs</summary>'
        + line(nba ? 'Top six' : 'Division top three', d, n)
        + line(nba ? 'Enter play-in' : 'Wild card', p, n)
        + (nba ? line('Advance if in play-in', q-d, p) : '')
        + line('Win first round if qualified', r, q)
        + line('Win second round if reached', c, r)
        + line('Win conference final if reached', f, c)
        + line('Win title if finalist', w, f) + line('Title across all runs', w, n) + '</details>';
    }).join('');
    return cards ? '<details class="lsim-card" style="grid-column:1/-1;min-width:0"><summary style="cursor:pointer;padding:10px 0">Playoff paths by team · '
      + fmt(n) + ' simulations</summary><p>Choose a club. Each round uses only runs that reached it. Small samples can swing sharply. Zero wins in a simulation sample still allow a real chance.</p>'
      + cards + '</details>' : '';
  }
  function one(v) { return (Math.round(v * 10) / 10).toFixed(1); }
  /* LOGO_SIZE_20261030: crests are shown at 22 to 24 px, so they are fetched at
     48 px through the CDN's resizer (about 2 KB) instead of the 500 px original
     (about 45 KB; 35 of them were 1.6 MB on the NBA hub). One function for the
     builder and the browser. */
  function smallLogo(url, px) {
    var u = String(url || '');
    var m = u.match(/^https:\/\/a\.espncdn\.com(\/i\/teamlogos\/[^?#]+\.png)$/);
    if (!m) return u;
    var n = px || 48;
    return 'https://a.espncdn.com/combiner/i?img=' + m[1] + '&w=' + n + '&h=' + n;
  }
  function logo(t) {
    return t.logo ? '<img src="' + esc(smallLogo(t.logo)) + '" alt="" width="22" height="22" loading="lazy">' : '';
  }
  function slug(name) {
    return String(name).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
  /* The team name links to that club's own simulator page. */
  var SPORT = null;
  function team(t) {
    var inner = logo(t) + '<span class="ln">' + esc(t.name) + '</span><span class="ls">' + esc(t.short || t.abbr) + '</span>';
    return SPORT ? '<a class="lt" href="/' + SPORT + '-simulator/teams/' + slug(t.name) + '/">' + inner + '</a>' : '<span class="lt">' + inner + '</span>';
  }
  function heat(v) {
    var a = Math.max(0, Math.min(1, v || 0));
    return ' style="--h:' + (Math.round(a * 100) / 100) + '"';
  }

  /* ----------------------------------------------------------- season view */

  function seasonChange(result, baseline, n) {
    var unavailable = '<p>Open season comparison unavailable for this run.</p>';
    if (!baseline || !Array.isArray(baseline.teams)) return unavailable;
    var prior = Object.create(null), nhl = result.sport === 'nhl';
    baseline.teams.forEach(function (t) { prior[t.abbr] = t; });
    var stat = nhl ? 'points_mean' : 'wins_mean';
    var rows = result.teams.map(function (t) {
      var b = prior[t.abbr];
      if (!b || ![b[stat],t[stat],b.playoffs,t.playoffs].every(Number.isFinite)) return null;
      return { team:t, base:b, change:100*(t.playoffs-b.playoffs), shift:t[stat]-b[stat] };
    });
    if (!rows.length || rows.some(function (r) { return !r; })) return unavailable;
    rows.sort(function (a,b) { return Math.abs(b.change)-Math.abs(a.change) || Math.abs(b.shift)-Math.abs(a.shift); });
    function delta(x) {
      var v = Math.round(10*x)/10;
      return (v>0?'+':'')+v.toFixed(1);
    }
    return '<details id="seasonChange" class="lsim-card" style="grid-column:1/-1;min-width:0" open>'
      + '<summary style="cursor:pointer;padding:12px 0;font-weight:700">How your picks change playoff chances</summary>'
      + '<p>Open and locked playoff chances across '+esc(String(n))+' seasons each. Changes are percentage points and projected '+(nhl?'standings points':'wins')+'. Same schedule and starting seed. Small differences can reflect simulation noise.</p>'
      + '<div class="tscroll"><table class="lsim"><thead><tr><th scope="col">Club</th><th scope="col">Open</th><th scope="col">Locked</th><th scope="col">Δ pp</th><th scope="col">Δ '+(nhl?'PTS':'W')+'</th></tr></thead><tbody>'
      + rows.map(function (r) {
          return '<tr><th scope="row" title="'+esc(r.team.name)+'">'+esc(r.team.abbr)+'</th><td>'+one(100*r.base.playoffs)+'%</td><td>'+one(100*r.team.playoffs)+'%</td><td>'+delta(r.change)+'</td><td>'+delta(r.shift)+'</td></tr>';
        }).join('')+'</tbody></table></div></details>';
  }

  function seasonTables(result, input) {
    var records = Object.create(null);
    if (input && input.sport === 'nhl' && Array.isArray(input.schedule)) {
      result.teams.forEach(function (t) { records[t.abbr] = { gp:0, pts:0 }; });
      input.schedule.forEach(function (g) {
        if (!g.final) return;
        var h = records[g.home], a = records[g.away];
        if (!h || !a || h === a || !Number.isInteger(g.home_score) || !Number.isInteger(g.away_score) ||
            g.home_score < 0 || g.away_score < 0 || g.home_score === g.away_score) {
          if (h) h.invalid = true;
          if (a) a.invalid = true;
          return;
        }
        h.gp++; a.gp++;
        var winner = g.home_score > g.away_score ? h : a;
        winner.pts += 2;
        if (g.extra_time || g.shootout) (winner === h ? a : h).pts++;
      });
    }
    function detail(t) {
      var r = records[t.abbr];
      if (nhl && r && !r.invalid) return r.gp + ' GP · ' + r.pts + ' pts';
      if (result.sport === 'nba' && Number.isFinite(t.direct) && Number.isFinite(t.playoffs) && t.playoffs >= t.direct) {
        return pct(t.playoffs - t.direct) + ' via play-in';
      }
      return '';
    }
    SPORT = result.sport;
    var nhl = result.sport === 'nhl', mlb = result.sport === 'mlb';
    var groups = {};
    result.teams.forEach(function (t) {
      var key = nhl || mlb ? t.conference + '|' + t.division : t.conference + '|';
      (groups[key] || (groups[key] = [])).push(t);
    });
    var keys = Object.keys(groups).sort();
    var html = nhl ? '<p style="grid-column:1/-1">Current standings count two points per win, one per overtime or shootout loss and zero per regulation loss. The points column projects the final total.</p>' :
      result.sport === 'nba' ? '<p style="grid-column:1/-1">Top six teams qualify directly. Play-in shows who enters the tournament. The chance of qualifying through it appears under each club and is included in Playoffs.</p>' : '';
    html += paths(result);
    keys.forEach(function (k) {
      var conf = k.split('|')[0], div = k.split('|')[1];
      var list = groups[k].slice().sort(function (a, b) {
        return nhl ? b.points_mean - a.points_mean : b.wins_mean - a.wins_mean;
      });
      var title = mlb ? div : nhl ? div + ' Division' : conf + ' Conference';
      html += '<div class="lsim-card"><h3>' + esc(title) + (nhl ? ' <small>' + esc(conf) + ' Conference</small>' : '') + '</h3>'
        + '<div class="tscroll"><table class="lsim"><thead><tr><th scope="col">Team</th>'
        + (mlb
          ? '<th scope="col">Wins</th><th scope="col">80% range</th><th scope="col">Division</th><th scope="col">Bye</th><th scope="col">Playoffs</th><th scope="col">World Series</th>'
          : nhl
          ? '<th scope="col">Points</th><th scope="col">80% range</th><th scope="col">Wins</th><th scope="col">Division</th><th scope="col">Playoffs</th><th scope="col">Cup</th>'
          : '<th scope="col">Wins</th><th scope="col">80% range</th><th scope="col">Top 6</th><th scope="col">Play in</th><th scope="col">Playoffs</th><th scope="col">Title</th>')
        + '</tr></thead><tbody>';
      list.forEach(function (t) {
        var note = detail(t);
        html += '<tr><th scope="row">' + team(t) + (note ? '<small style="display:block;font-size:12px;font-weight:500;color:#b9cce5">' + note + '</small>' : '') + '</th>'
          + (mlb
            ? '<td class="num">' + one(t.wins_mean) + '</td><td class="rng">' + t.wins_p10 + ' to ' + t.wins_p90 + '</td>'
              + '<td class="p"' + heat(t.division_title) + '>' + pct(t.division_title) + '</td><td class="p"' + heat(t.direct) + '>' + pct(t.direct) + '</td><td class="p"' + heat(t.playoffs) + '>' + pct(t.playoffs) + '</td><td class="p"' + heat(t.champion * 4) + '>' + pct(t.champion) + '</td>'
            : nhl
            ? '<td class="num">' + one(t.points_mean) + '</td><td class="rng">' + t.points_p10 + ' to ' + t.points_p90 + '</td><td class="num">' + one(t.wins_mean) + '</td>'
              + '<td class="p"' + heat(t.division_title) + '>' + pct(t.division_title) + '</td><td class="p"' + heat(t.playoffs) + '>' + pct(t.playoffs) + '</td><td class="p"' + heat(t.champion * 4) + '>' + pct(t.champion) + '</td>'
            : '<td class="num">' + one(t.wins_mean) + '</td><td class="rng">' + t.wins_p10 + ' to ' + t.wins_p90 + ' wins</td>'
              + '<td class="p"' + heat(t.direct) + '>' + pct(t.direct) + '</td><td class="p"' + heat(t.play_in) + '>' + pct(t.play_in) + '</td><td class="p"' + heat(t.playoffs) + '>' + pct(t.playoffs) + '</td><td class="p"' + heat(t.champion * 4) + '>' + pct(t.champion) + '</td>')
          + '</tr>';
      });
      html += '</tbody></table></div></div>';
    });
    return html;
  }

  /* ---------------------------------------------------------- playoff view */

  function oddsTable(result) {
    SPORT = result.sport;
    var nhl = result.sport === 'nhl', mlb = result.sport === 'mlb';
    var list = result.teams.slice().sort(function (a, b) {
      return b.champion - a.champion || b.final - a.final || b.playoffs - a.playoffs;
    });
    var html = paths(result) + '<div class="tscroll"><table class="lsim"><thead><tr><th scope="col">Team</th>'
      + '<th scope="col">Playoffs</th><th scope="col">' + (mlb ? 'Division Series' : 'Second round') + '</th><th scope="col">' + (mlb ? 'LCS' : 'Conference final') + '</th>'
      + '<th scope="col">' + (mlb ? 'World Series' : nhl ? 'Cup Final' : 'NBA Finals') + '</th><th scope="col">' + (mlb ? 'Win it all' : nhl ? 'Win the Cup' : 'Win the title') + '</th></tr></thead><tbody>';
    list.forEach(function (t) {
      html += '<tr><th scope="row">' + team(t) + '</th>'
        + '<td class="p"' + heat(t.playoffs) + '>' + pct(t.playoffs) + '</td>'
        + '<td class="p"' + heat(t.round2) + '>' + pct(t.round2) + '</td>'
        + '<td class="p"' + heat(t.conf_final * 1.5) + '>' + pct(t.conf_final) + '</td>'
        + '<td class="p"' + heat(t.final * 2.5) + '>' + pct(t.final) + '</td>'
        + '<td class="p"' + heat(t.champion * 4) + '>' + pct(t.champion) + '</td></tr>';
    });
    return html + '</tbody></table></div>';
  }

  function nameOf(result, abbr) {
    for (var i = 0; i < result.teams.length; i++) if (result.teams[i].abbr === abbr) return result.teams[i];
    return { abbr: abbr, name: abbr, short: abbr };
  }

  function seriesLine(result, s) {
    var w = nameOf(result, s.winner.abbr), l = nameOf(result, s.loser.abbr);
    return '<li><span class="lt">' + logo(w) + '<b>' + esc(w.short || w.name) + '</b></span> beat '
      + '<span class="lt">' + logo(l) + esc(l.short || l.name) + '</span> <span class="sc">' + s.score[0] + ' games to ' + s.score[1] + '</span></li>';
  }

  function bracket(result) {
    var smp = result.sample;
    if (!smp) return '';
    var R = smp.playoffs.rounds;
    var nhl = result.sport === 'nhl', mlb = result.sport === 'mlb';
    var names = mlb ? ['Wild Card Series', 'Division Series', 'League Championship Series', 'World Series']
      : ['First round', 'Second round', 'Conference finals', nhl ? 'Stanley Cup Final' : 'NBA Finals'];
    var html = '';
    if (!nhl && !mlb) {
      Object.keys(smp.seeding).sort().forEach(function (conf) {
        var pi = smp.seeding[conf].playInResults || [];
        html += '<div class="lsim-card"><h3>' + esc(conf) + ' Conference play in</h3><ul class="series">';
        pi.forEach(function (g) {
          var w = nameOf(result, g.winner), other = g.winner === g.home ? g.away : g.home, l = nameOf(result, other);
          html += '<li><span class="lt">' + logo(w) + '<b>' + esc(w.short) + '</b></span> beat <span class="lt">' + logo(l) + esc(l.short) + '</span> <span class="sc">' + esc(g.for) + '</span></li>';
        });
        html += '</ul></div>';
      });
    }
    R.forEach(function (round, i) {
      html += '<div class="lsim-card"><h3>' + names[i] + '</h3><ul class="series">';
      round.forEach(function (s) { html += seriesLine(result, s); });
      html += '</ul></div>';
    });
    var champ = nameOf(result, smp.playoffs.champion.abbr);
    return '<p class="champ">' + logo(champ) + ' In this simulated season the <b>' + esc(champ.name) + '</b> '
      + (mlb ? 'win the World Series.' : nhl ? 'win the Stanley Cup.' : 'win the NBA title.') + '</p><div class="lsim-grid">' + html + '</div>';
  }

  function stamp(result, inputs) {
    var d = new Date(inputs.generated_at || NaN);
    var when = d.toLocaleString('en-US', { timeZone: 'America/Los_Angeles', month: 'long', day: 'numeric',
      year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' PT';
    if (!Number.isFinite(d.getTime())) return 'Schedule update time unavailable. Check the source before using these projections.';
    return 'Simulated ' + esc(inputs.season_label) + ' seasons, schedule and results read '
      + esc(when) + ', ' + inputs.games_final.toLocaleString('en-US') + ' of the ' + inputs.schedule.length.toLocaleString('en-US') + ' scheduled regular season games final.';
  }

  /* Off the main thread when the browser allows it; the same engine on the
     main thread otherwise, so the button always works. */
  function runOff(kind, payload, fallback) {
    return new Promise(function (resolve, reject) {
      var w;
      try { w = new Worker('/static/js/sim-season-worker.js?v=e02205ae60e3'); } catch (e) { w = null; }
      if (!w) { try { resolve(fallback()); } catch (err) { reject(err); } return; }
      var done = false;
      w.onmessage = function (e) {
        done = true; w.terminate();
        if (e.data && e.data.ok) resolve(e.data.result);
        else { try { resolve(fallback()); } catch (err) { reject(err); } }
      };
      w.onerror = function () {
        if (done) return; done = true; w.terminate();
        try { resolve(fallback()); } catch (err) { reject(err); }
      };
      payload.kind = kind;
      w.postMessage(payload);
    });
  }

  var renderers = { seasonTables: seasonTables, oddsTable: oddsTable, bracket: bracket, stamp: stamp, esc: esc, smallLogo: smallLogo, pct: pct };

  /* ------------------------------------------------------------ controller */

  if (root && root.document && !(typeof module === 'object' && module.exports)) {
    var d = root.document;
    var start = function () {
      var el = d.getElementById('lsim');
      if (!el) return;
      var sport = el.getAttribute('data-sport');
      var mode = el.getAttribute('data-mode');
      var btn = d.getElementById('runSim');
      var status = d.getElementById('lsimStatus');
      var runsSel = d.getElementById('lsimRuns');

      if (!btn) return;
      /* Picks: game id -> 'home' | 'away', kept on this device per sport. */
      var KEY = 'tmr-lsim-picks-' + sport;
      var picks = {};
      try { picks = JSON.parse(root.localStorage.getItem(KEY) || '{}') || {}; } catch (e) { picks = {}; }
      var countEl = d.getElementById('lsimPickCount');
      var clearBtn = d.getElementById('lsimClearPicks');
      function paint() {
        var rows = d.querySelectorAll('.pick[data-game]'), shown = 0;
        for (var i = 0; i < rows.length; i++) {
          var id = rows[i].getAttribute('data-game');
          var btns = rows[i].querySelectorAll('.pk');
          for (var j = 0; j < btns.length; j++) {
            var on = picks[id] === btns[j].getAttribute('data-side');
            btns[j].classList.toggle('on', on);
            btns[j].setAttribute('aria-pressed', on ? 'true' : 'false');
          }
          if (picks[id]) shown++;
        }
        var total = Object.keys(picks).length;
        if (countEl) countEl.textContent = total ? total + (total === 1 ? ' game picked.' : ' games picked.') : '';
        if (clearBtn) clearBtn.hidden = !total;
      }
      function store() { try { root.localStorage.setItem(KEY, JSON.stringify(picks)); } catch (e) { /* private mode */ } }
      d.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('.pick .pk') : null;
        if (!b) return;
        var id = b.parentNode.getAttribute('data-game'), side = b.getAttribute('data-side');
        if (picks[id] === side) delete picks[id]; else picks[id] = side;
        store(); paint();
      });
      if (clearBtn) clearBtn.addEventListener('click', function () { picks = {}; store(); paint(); });
      paint();

      /* FULL_SEASON_PICKS_20261007: pick any remaining game of the season, by
         day or by club, from the live schedule. Picks share the store above, so
         Run locks them in exactly as it does the next three days. Games more than
         three days out are labelled long range: they carry today's ratings and
         no goaltender or injury information. */
      (function fullSeason() {
        var host = d.getElementById('lsimPicks');
        if (!host) return;
        var wrap = d.createElement('div');
        wrap.className = 'lsim-full';
        wrap.innerHTML = '<button type="button" class="btn" id="lsimFullOpen">Pick any game of the season</button>';
        host.appendChild(wrap);
        var opened = false;
        d.getElementById('lsimFullOpen').addEventListener('click', function () {
          if (opened) return;
          opened = true;
          this.disabled = true;
          this.textContent = 'Loading the schedule';
          fetch(el.getAttribute('data-inputs') || (API + sport + '/public/season-inputs'), { credentials: 'omit' })
            .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
            .then(function (inp) { build(inp); })
            .catch(function () { wrap.innerHTML = '<p class="small">The full schedule could not be loaded. Try again later.</p>'; });
        });
        function ptDay(iso) {
          return new Date(iso).toLocaleDateString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', day: 'numeric' });
        }
        function build(inp) {
          var now = Date.now();
          var seen = {};
          var open = inp.schedule.filter(function (g) {
            if (g.final || seen[g.id] || Date.parse(g.date) < now - 6 * 3600e3) return false;
            seen[g.id] = 1; return true;
          });
          var teamBy = {};
          inp.teams.forEach(function (t) { teamBy[t.espn_abbr] = t; });
          var days = [];
          open.forEach(function (g) { var k = ptDay(g.date); if (days.indexOf(k) < 0) days.push(k); });
          var opts = '<option value="">Every club</option>' + inp.teams.slice().sort(function (a, b) { return a.name < b.name ? -1 : 1; })
            .map(function (t) { return '<option value="' + esc(t.espn_abbr) + '">' + esc(t.name) + '</option>'; }).join('');
          wrap.innerHTML = '<div class="lsim-full-bar">'
            + '<label>Club <select id="lsimFullTeam">' + opts + '</select></label>'
            + '<span class="lsim-full-nav"><button type="button" class="btn" id="lsimFullPrev" aria-label="Previous day">&lsaquo;</button>'
            + '<select id="lsimFullDay">' + days.map(function (k, i) { return '<option value="' + i + '">' + esc(k) + '</option>'; }).join('') + '</select>'
            + '<button type="button" class="btn" id="lsimFullNext" aria-label="Next day">&rsaquo;</button></span></div>'
            + '<p class="small" id="lsimFullNote"></p><div class="picks" id="lsimFullList"></div>'
            + '<p class="small">' + open.length.toLocaleString('en-US') + ' games left on the ' + esc(inp.season_label || '') + ' schedule. '
            + 'The percentage is the model\'s win probability for that side as the clubs are rated today.</p>';
          var teamSel = d.getElementById('lsimFullTeam');
          var daySel = d.getElementById('lsimFullDay');
          var list = d.getElementById('lsimFullList');
          var note = d.getElementById('lsimFullNote');
          function prob(g) {
            if (!(inp.matchups[g.home] && inp.matchups[g.home][g.away]) && typeof g.p_home !== 'number') return null;
            var LS = root.TMRLeagueSeason;   // GAME_PROB_20261030: one source per game
            if (LS && LS.gameProb) return LS.gameProb(inp, g).p;
            return typeof g.p_home === 'number' ? g.p_home : inp.matchups[g.home][g.away].p;
          }
          function row(g) {
            var h = teamBy[g.home], a = teamBy[g.away], p = prob(g);
            if (!h || !a || p == null) return '';
            var ph = Math.round(p * 100);
            var far = Date.parse(g.date) - now > 3 * 86400e3;
            var img = function (t) { return t.logo ? '<img src="' + esc(smallLogo(t.logo)) + '" alt="" width="22" height="22" loading="lazy">' : ''; };
            return '<div class="pick" data-game="' + esc(g.id) + '">'
              + '<button type="button" class="pk" data-side="away" aria-pressed="false">' + img(a) + '<span>' + esc(a.short) + '</span><small>' + (100 - ph) + '%</small></button>'
              + '<span class="at">' + esc(ptDay(g.date)) + (far ? '<br><em class="lsim-far">long range</em>' : '') + '</span>'
              + '<button type="button" class="pk" data-side="home" aria-pressed="false">' + img(h) + '<span>' + esc(h.short) + '</span><small>' + ph + '%</small></button>'
              + '</div>';
          }
          function show() {
            var club = teamSel.value;
            var games;
            if (club) {
              games = open.filter(function (g) { return g.home === club || g.away === club; });
              note.textContent = games.length + ' games left for this club, in date order.';
              daySel.disabled = true;
            } else {
              var k = days[Number(daySel.value) || 0];
              games = open.filter(function (g) { return ptDay(g.date) === k; });
              note.textContent = games.length + (games.length === 1 ? ' game on ' : ' games on ') + k + '.';
              daySel.disabled = false;
            }
            var far = games.some(function (g) { return Date.parse(g.date) - now > 3 * 86400e3; });
            if (far) note.textContent += ' Long range games use today\'s ratings; the starting goaltenders and injuries for those nights are not known yet.';
            list.innerHTML = games.map(row).join('');
            paint();
          }
          teamSel.addEventListener('change', show);
          daySel.addEventListener('change', show);
          d.getElementById('lsimFullPrev').addEventListener('click', function () { daySel.value = String(Math.max(0, Number(daySel.value) - 1)); show(); });
          d.getElementById('lsimFullNext').addEventListener('click', function () { daySel.value = String(Math.min(days.length - 1, Number(daySel.value) + 1)); show(); });
          if (!d.getElementById('lsim-full-css')) {
            var st = d.createElement('style');
            st.id = 'lsim-full-css';
            st.textContent = '.lsim-full{margin-top:14px}.lsim-full-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:4px 0 8px}'
              + '.lsim-full-bar select{max-width:100%}.lsim-full-nav{display:inline-flex;gap:6px;align-items:center}'
              + '.lsim-full .at{font-size:12px;text-align:center;line-height:1.25}.lsim-far{font-style:normal;opacity:.7;font-size:11px}';
            d.head.appendChild(st);
          }
          show();
        }
      })();

      /* SIM_RESULT_KEEP_20261111. A finished run used to vanish on reload, and on a
         phone the result landed below the fold with nothing to say so. The result a
         visitor just produced is kept for this tab (sessionStorage, twelve hours)
         and put back when the page loads again, and the page scrolls to a fresh
         result when it is out of view. Nothing is re-run and no run is counted. */
      var KEEP_MS = 12 * 60 * 60 * 1000;
      function keepKey() { return 'tmr-sim-keep:' + location.pathname; }
      function keepSave(ids, statusText) {
        try {
          var parts = {};
          ids.forEach(function (id) { var n = d.getElementById(id); if (n) parts[id] = n.innerHTML; });
          sessionStorage.setItem(keepKey(), JSON.stringify({ at: Date.now(), parts: parts, status: statusText || '' }));
        } catch (e) { /* storage full or blocked: the result simply is not kept */ }
      }
      function keepRestore(statusNode) {
        try {
          var raw = sessionStorage.getItem(keepKey());
          if (!raw) return false;
          var k = JSON.parse(raw);
          if (!k || !k.parts || Date.now() - k.at > KEEP_MS) { sessionStorage.removeItem(keepKey()); return false; }
          var any = false;
          Object.keys(k.parts).forEach(function (id) { var n = d.getElementById(id); if (n) { n.innerHTML = k.parts[id]; any = true; } });
          if (any && statusNode) {
            var t = new Date(k.at);
            var hh = t.getHours() % 12 || 12, mm = ('0' + t.getMinutes()).slice(-2);
            statusNode.textContent = 'Showing your run from ' + hh + ':' + mm + (t.getHours() < 12 ? ' AM' : ' PM') + '. Press again for a fresh set of seasons.';
          }
          return any;
        } catch (e) { return false; }
      }
      function keepReveal(id) {
        try {
          var n = d.getElementById(id);
          if (!n || !n.getBoundingClientRect) return;
          var r = n.getBoundingClientRect();
          var vh = root.innerHeight || d.documentElement.clientHeight;
          if (r.top < 0 || r.top > vh * 0.6) {
            var reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
            n.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
          }
        } catch (e) { /* no scroll */ }
      }

      keepRestore(status);
      /* SIM_RUN_SETTLE_20261005: the TMR meter charges a run only when it finishes. */
      function settle(ok, why) {
        var G = root.TMRSimGate;
        if (!G) return;
        if (ok) { if (G.runSucceeded) G.runSucceeded(); } else if (G.runFailed) G.runFailed(why);
      }
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        btn.disabled = true;
        status.textContent = 'Reading the live schedule';
        var got = fetch(el.getAttribute('data-inputs') || (API + sport + '/public/season-inputs'),
          { credentials:'omit', cache:'no-store' }).then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.json();
          });
        got.then(function (inp) {
          if (!inp || inp.sport !== sport || !Array.isArray(inp.schedule)) throw new Error('Unexpected schedule');
          (inp.teams || []).forEach(function (t) { t.logo = smallLogo(t.logo); });

          var E = root.TMRLeagueSeason;
          var n = Number(runsSel && runsSel.value) || 2000;
          var seed = (Math.random() * 4294967295) >>> 0;
          status.textContent = 'Playing out the season';
          /* Only picks for games still open count; a pick on a game that has
             since gone final is dropped rather than overriding the score. */
          var forced = {};
          inp.schedule.forEach(function (g) { if (!g.final && picks[g.id]) forced[g.id] = picks[g.id]; });
          function project(locks) {
            return runOff('league', { inputs: inp, n: n, seed: seed, opts: { forced: locks } }, function () {
              return E.project(inp, n, seed, { forced: locks });
            });
          }
          var compare = Object.keys(forced).length && (sport === 'nba' || sport === 'nhl');
          if (compare) status.textContent = 'Comparing your picks with an open season';
          Promise.all([project(forced), compare ? project({}).catch(function () { return null; }) : null]).then(function (pair) {
            var result = pair[0], baseline = pair[1];
            var tb = d.getElementById('lsimTables'), od = d.getElementById('lsimOdds'), br = d.getElementById('lsimBracket');
            if (tb) tb.innerHTML = (compare ? seasonChange(result, baseline, n) : '') + seasonTables(result, inp);
            if (od) od.innerHTML = oddsTable(result);
            if (br) br.innerHTML = bracket(result);
            d.getElementById('lsimStamp').innerHTML = stamp(result, inp);
            var k = Object.keys(forced).length;
            status.textContent = 'Done' + (k ? ', with your ' + k + (k === 1 ? ' pick' : ' picks') + ' locked in' : '') + '. Press again for a fresh set of seasons.';
            btn.disabled = false;
            settle(true);
            keepSave(['lsimTables', 'lsimOdds', 'lsimBracket', 'lsimStamp'], status.textContent);
            keepReveal('lsimTables');
            if (root.TMRSimShare) {
              root.TMRSimShare.remember('#lsim', root.TMRSimShare.fromSeasonResult(sport, result, {
                seed: seed, kind: mode === 'odds' ? 'playoff' : 'season'
              }));
            }
          }).catch(function () {
            status.textContent = 'The simulation did not finish. The previous projection remains visible. Check its schedule date.';
            btn.disabled = false;
            settle(false, 'simulation did not finish');
          });
        }).catch(function () {
          status.textContent = 'The live schedule did not load. The previous projection remains visible. Check its schedule date.';
          btn.disabled = false;
          settle(false, 'schedule did not load');
        });
      });
    };
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start);
    else start();
  }

  return renderers;
}));
