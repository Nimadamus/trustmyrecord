/* nhl-simulator-app.js -- the hockey half of the NHL simulator page.
 *
 * Everything that is not hockey lives in tmr-sim-core.js. This file adds the two
 * goaltender selectors and says what a hockey result looks like.
 */
(function () {
  'use strict';

  var S = window.TMRSim;
  var el = S.el;
  var pct = S.pct;

  function n1(v) { return (Math.round(v * 10) / 10).toFixed(1); }
  function n2(v) { return (Math.round(v * 100) / 100).toFixed(2); }

  /* ---------- goaltender selectors ---------------------------------------- */

  /**
   * Fill the two goaltender selectors. The label and the empty select are
   * SERVED IN THE HTML rather than created here, because creating them grew the
   * setup panel after first paint and shifted the whole page down; see the note
   * on buildSegments in tmr-sim-core.js.
   */
  function buildGoalieControls(app) {
    var host = app.nodes.extras;
    if (!host || !document.getElementById('homeGoalie')) return;
    var refresh = function () {
      var t = app.currentTeams();
      [['away', t.away], ['home', t.home]].forEach(function (pair) {
        var sel = document.getElementById(pair[0] + 'Goalie');
        var team = pair[1];
        sel.innerHTML = '';
        if (!team) { sel.disabled = true; return; }
        sel.disabled = false;
        team.goalies.forEach(function (g, i) {
          // Starts per season where the feed gives them, so a number is never
          // two seasons added together without saying so.
          var gs = g.lastSeason
            ? g.lastSeason.gs + ' GS last season' + (g.currentSeason ? ', ' + g.currentSeason.gs + ' this season' : '')
            : g.gamesStarted + ' GS';
          var o = el('option', '', g.name + ' (' + g.savePct.toFixed(3).replace(/^0/, '') + ' SV%, '
            + gs + (g.projectedStarter ? (g.starterStatus === 'confirmed' ? ', confirmed starter' : ', projected starter') : '') + ')' + (g.replacementLevel ? ' - estimated' : ''));
          o.value = g.id;
          if (i === 0) o.selected = true;
          sel.appendChild(o);
        });
      });
    };
    app.nodes.away.addEventListener('change', refresh);
    app.nodes.home.addEventListener('change', refresh);
    if (app.nodes.swap) app.nodes.swap.addEventListener('click', function () { setTimeout(refresh, 0); });
    // Picking a game off the schedule, or arriving on a deep link, changes the
    // teams without firing the selects' change event, so the core calls this.
    app.refreshGoalies = refresh;
    refresh();
    // The preview names the starter, so it follows the selectors.
    ['homeGoalie', 'awayGoalie'].forEach(function (id) {
      var sel = document.getElementById(id);
      if (sel) sel.addEventListener('change', function () { app.renderPrerun(); });
    });
  }

  /* ---------- the matchup before it is run ---------------------------------- */

  /**
   * Both clubs as they stand: record (this season's once it has started, and
   * labelled), and the starting goaltender with his photo, labelled PROJECTED
   * because the league publishes no starter before the game, or YOUR PICK when
   * the visitor chose another. Uses only what the teams feed already sent.
   */
  function chosenGoalie(team, side) {
    var sel = document.getElementById(side + 'Goalie');
    var id = sel && sel.value ? sel.value : null;
    var list = team.goalies || [];
    return (id && list.filter(function (g) { return String(g.id) === String(id); })[0]) || list[0] || null;
  }

  function preview(app, away, home) {
    var wrap = el('div', 'tsx-preview');
    [['away', away], ['home', home]].forEach(function (pair) {
      var t = pair[1];
      var card = el('div', 'tsx-side');
      var top = el('div', 'tsx-top');
      top.appendChild(S.crest(t, 26));
      top.appendChild(el('div', 'tsx-team', t.name));
      var rec = S.recordText(t);
      if (rec) top.appendChild(el('div', 'tsx-rec', rec));
      card.appendChild(top);
      var lastRec = t.lastSeason && t.lastSeason.record && t.recordSeason && t.lastSeason.label !== t.recordSeason
        ? t.lastSeason.record : null;
      if (lastRec) {
        card.appendChild(el('div', 'tsx-sub', 'Last season ' + lastRec.wins + '-' + lastRec.losses + '-'
          + lastRec.otLosses + ', ' + lastRec.points + ' points'));
      }
      var g = chosenGoalie(t, pair[0]);
      if (g) {
        var row = el('div', 'tsx-goalie');
        row.appendChild(S.headshot('nhl', g, { team: t.abbr, size: 30 }));
        row.appendChild(el('b', '', g.name));
        var isProjected = g.projectedStarter || (t.goalies && t.goalies[0] === g);
        row.appendChild(S.statusBadge(isProjected ? (g.starterStatus === 'confirmed' ? 'confirmed' : 'projected') : 'selected', g.starterReason || null));
        card.appendChild(row);
        if (isProjected && g.starterReason) card.appendChild(el('div', 'tsx-why', g.starterReason + '.'));
      }
      wrap.appendChild(card);
    });
    return wrap;
  }

  /* ---------- distribution charts ----------------------------------------- */

  function charts(d, one) {
    var p = d.projection;
    var away = d.matchup.away;
    var home = d.matchup.home;
    var awayColor = away.color || '#38bdf8';
    var homeColor = home.color || '#22d3ee';
    var grid = el('div', 'chartgrid');

    grid.appendChild(S.chartCard(
      'Margin',
      S.histogram(p.distributions.margin, {
        title: 'Distribution of the final margin',
        colorOf: function (b) { return b.bucket > 0 ? homeColor : awayColor; },
        labelOf: function (b) {
          return b.bucket > 0 ? home.abbr + ' by ' + b.bucket : away.abbr + ' by ' + Math.abs(b.bucket);
        },
        tickOf: function (b) {
          if (b.bucket === 0) return 'level';
          return b.bucket > 0 ? home.abbr + ' +' + b.bucket : away.abbr + ' +' + Math.abs(b.bucket);
        },
      }),
      [{ color: awayColor, label: away.abbr + ' wins' }, { color: homeColor, label: home.abbr + ' wins' }],
    ));

    grid.appendChild(S.chartCard(
      'Total goals',
      S.histogram(p.distributions.total, {
        title: 'Distribution of the combined score',
        colorOf: function () { return '#38bdf8'; },
        labelOf: function (b) { return b.bucket + ' goals'; },
      }),
      [{ color: '#38bdf8', label: 'Projected total ' + one.total }],
    ));

    grid.appendChild(S.chartCard(
      'Over probability by total',
      S.curve(p.distributions.totalCurve.map(function (c) { return { x: c.line, y: c.over }; }), {
        title: 'How often the game goes over each total',
        stroke: '#34d399',
        labelOf: function (pt) { return 'Over ' + pt.x + ': ' + pct(pt.y, 1); },
        tickOf: function (pt) { return String(pt.x); },
      }),
      [{ color: '#34d399', label: 'Goes over the line' }],
    ));

    return grid;
  }

  function seasonProfile(d) {
    var a = d.matchup.away.season;
    var h = d.matchup.home.season;
    var wrap = el('div');
    wrap.appendChild(el('p', 'dim', d.meta.inputs_basis === 'blend'
      ? 'Season inputs the model ran on: the ' + d.meta.stats_season + ' regular season blended with '
        + (d.meta.current_season || d.meta.roster_season) + ' so far, with this season weighted more as its games are played. '
        + 'Rosters are the ' + d.meta.roster_season + ' rosters.'
      : 'Season inputs the model ran on, from the ' + d.meta.stats_season + ' regular season. '
        + 'Rosters are the ' + d.meta.roster_season + ' rosters.'));
    wrap.appendChild(S.compare([
      { label: 'Goals for', away: a.goalsFor, home: h.goalsFor, fmt: n2 },
      { label: 'Goals ag', away: a.goalsAgainst, home: h.goalsAgainst, fmt: n2 },
      { label: 'Shots for', away: a.shotsFor, home: h.shotsFor, fmt: n1 },
      { label: 'Shots ag', away: a.shotsAgainst, home: h.shotsAgainst, fmt: n1 },
      { label: 'Shooting%', away: a.shootingPct, home: h.shootingPct, fmt: function (v) { return v.toFixed(1) + '%'; } },
      { label: 'Power play', away: a.powerPlayPct, home: h.powerPlayPct, fmt: function (v) { return v.toFixed(1) + '%'; } },
      { label: 'Penalty kill', away: a.penaltyKillPct, home: h.penaltyKillPct, fmt: function (v) { return v.toFixed(1) + '%'; } },
      { label: 'Faceoffs', away: a.faceoffPct, home: h.faceoffPct, fmt: function (v) { return v.toFixed(1) + '%'; } },
    ]));
    var rec = el('p', 'dim');
    var said = function (t) {
      var r = t.record;
      var current = t.recordSeason && t.recordSeason === d.meta.current_season;
      return t.name + (current ? ' is ' : ' finished ') + r.wins + '-' + r.losses + '-' + r.otLosses
        + ' with ' + r.points + ' points' + (current ? ' in ' + t.recordSeason : '') + '.';
    };
    rec.textContent = said(d.matchup.away) + ' ' + said(d.matchup.home);
    wrap.appendChild(rec);
    return wrap;
  }

  /**
   * Who dresses and who is out. The NHL's own feed carries no injury data at all,
   * so this comes from ESPN and is only honoured when the designation is recent;
   * a months-old "Out" is history, not availability, and must not scratch a
   * healthy first-line forward.
   */
  function availability(app, d) {
    var wrap = el('div');
    var teams = app.currentTeams();
    [[teams.away, d.matchup.away, 'away'], [teams.home, d.matchup.home, 'home']].forEach(function (pair) {
      var full = pair[0];
      var shown = pair[1];
      var block = el('div');
      var head = el('div', 'teamhead');
      head.appendChild(S.crest(shown, 26));
      head.appendChild(el('div', 'nm', shown.name));
      block.appendChild(head);
      if (!full) {
        block.appendChild(el('p', 'dim', 'Lineup detail is unavailable for this team.'));
        wrap.appendChild(block);
        return;
      }
      var cols = [
        { h: 'Dressed', fmt: function (r) {
          var w = el('span');
          if (r.id) w.appendChild(S.headshot('nhl', r, { team: full.abbr, size: 24 }));
          w.appendChild(el('span', 'nm', r.name));
          if (r.replacementLevel) w.appendChild(el('span', 'pos', 'estimated'));
          return w;
        } },
        { h: 'Pos', k: 'pos' },
        { h: 'Unit', fmt: function (r) { return r.line ? 'F' + r.line : 'D' + r.pair; } },
        { h: 'TOI', fmt: function (r) { return n1(r.toi); } },
        { h: 'G', fmt: function (r) { return r.season ? r.season.g : '--'; } },
        { h: 'A', fmt: function (r) { return r.season ? r.season.a : '--'; } },
        { h: 'P', fmt: function (r) { return r.season ? r.season.pts : '--'; } },
        // Which season the G, A and P beside it are from: this season once he
        // has played in it, otherwise last season, labelled.
        { h: 'Line', title: 'Which season the goals, assists and points are from',
          fmt: function (r) {
            if (!r.season) return '--';
            return r.seasonBasis === 'current' ? 'This season' : 'Last season';
          } },
        // SCRATCHING A SKATER, which the engine could not do at all until now.
        //
        // The ice time goes to the men who remain, the next forward or
        // defenceman up comes off the bench, and the goal projection loses the
        // difference between what the scratch scored per sixty and what his
        // position-mates score per sixty. The goaltender is chosen separately,
        // in the control above the Run button, because he is not a scratch.
        { h: 'Scratch', fmt: function (r) {
          var b = document.createElement('button');
          b.type = 'button';
          var held = app.scenario[pair[2]].indexOf(String(r.id)) >= 0;
          b.className = 'outbtn' + (held ? ' on' : '');
          b.textContent = held ? 'Scratched' : 'Scratch';
          b.setAttribute('aria-pressed', held ? 'true' : 'false');
          b.setAttribute('aria-label', (held ? 'Dress ' : 'Scratch ') + r.name);
          b.addEventListener('click', function () { app.toggleOut(pair[2], r.id); });
          return b;
        } },
      ];
      block.appendChild(S.table(cols, full.lineup.forwards.concat(full.lineup.defence)));

      var goalieRows = full.goalies.map(function (g, i) {
        return { id: g.id, headshot: g.headshot, name: g.name, role: i === 0 ? 'Projected starter' : 'Backup', gs: g.gamesStarted,
          sv: g.savePct.toFixed(3).replace(/^0/, ''), gaa: g.gaa.toFixed(2),
          est: g.replacementLevel ? 'estimated' : '', why: i === 0 ? (g.starterReason || '') : '' };
      });
      block.appendChild(S.table([
        { h: 'Goaltender', fmt: function (r) {
          var w = el('span');
          if (r.id) w.appendChild(S.headshot('nhl', r, { team: full.abbr, size: 24 }));
          w.appendChild(el('span', 'nm', r.name + (r.est ? ' (' + r.est + ')' : '')));
          return w;
        } },
        { h: 'Role', fmt: function (r) {
          if (r.role !== 'Projected starter') return r.role;
          var w = el('span');
          w.appendChild(S.statusBadge('projected', r.why || null));
          if (r.why) w.title = r.why;
          return w;
        } },
        { h: 'GS', k: 'gs' },
        { h: 'SV%', k: 'sv' },
        { h: 'GAA', k: 'gaa' },
      ], goalieRows));

      var out = full.unavailable || [];
      block.appendChild(el('p', out.length ? 'pill warn' : 'dim',
        out.length
          ? 'Out: ' + out.map(function (x) { return x.name + ' (' + x.status + ')'; }).join(', ')
          : 'Nobody on this roster carries a current injury designation.'));
      wrap.appendChild(block);
      var sp = el('div');
      sp.style.height = '16px';
      wrap.appendChild(sp);
    });
    var eff = d.projection && d.projection.scenario_effect;
    if (eff && eff.change && (app.scenario.home.length || app.scenario.away.length)) {
      var note = el('div', 'pill');
      note.textContent = 'Scratches moved the projected margin by '
        + S.signed(eff.change.projected_margin) + ' goals and the home win probability by '
        + S.signed(Math.round(eff.change.home_win_probability * 1000) / 10) + ' points. '
        + 'The lineup, the box score and the player ranges were all rebuilt without them.';
      wrap.appendChild(note);
      var reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'ghostbtn';
      reset.textContent = 'Dress everybody';
      reset.addEventListener('click', function () {
        if (app.clearScenario()) {
          var seed = app.lastResult && app.lastResult.meta ? app.lastResult.meta.seed : null;
          app.run(seed ? { seed: seed } : {});
        }
      });
      wrap.appendChild(reset);
    }
    wrap.appendChild(el('div', 'disc',
      'Availability comes from the roster feed at the last data refresh, and only designations from the last '
      + 'three weeks are honoured, because a months-old listing is history rather than news. It will not know '
      + 'about a late scratch, which is what Scratch is for: it asks the same question of any skater and '
      + 'rebuilds the projection without him. The starting goaltender is chosen above the Run button.'));
    return wrap;
  }

  /* ---------- the whole result -------------------------------------------- */

  /**
   * A notice, but only when there is something to notice.
   *
   * When the season snapshot is current this says nothing at all, because a
   * banner that is always on the page is furniture and stops being read. When
   * the data has aged past a couple of days it says so plainly, in the same
   * place, every time. The one thing this must never do is let a confident
   * scoreline imply a roster that has moved on.
   */
  function freshnessNotice(d) {
    var f = d.meta && d.meta.data_freshness;
    if (!f) return null;
    // ALWAYS SAY IT, not only when it is bad news.
    //
    // This used to render nothing while the data was current, so in the normal
    // case a visitor was never told how old the rosters were or where they came
    // from -- the label only appeared once there was something to apologise for.
    // A page that states its provenance only when embarrassed has not stated it.
    var box = el('div', 'freshness ' + (f.is_current ? 'ok' : (f.status === 'stale' ? 'stale' : 'ageing')));
    box.setAttribute('role', 'status');
    box.appendChild(el('strong', '',
      f.is_current ? 'Data' : (f.status === 'stale' ? 'Out of date' : 'Ageing data')));
    var tail = ' ' + f.label;
    if (d.meta.data_source) tail += '. Source: ' + d.meta.data_source;
    if (d.meta.season) tail += '. Season ' + d.meta.season;
    else if (d.meta.stats_season) tail += d.meta.inputs_basis === 'blend' && d.meta.current_season
      ? '. Stats: ' + d.meta.stats_season + ' blended with ' + d.meta.current_season + ' so far'
      : '. Stats ' + d.meta.stats_season;
    box.appendChild(el('span', '', tail + '.'));
    return box;
  }

  /**
   * THE PROP EXPLORER.
   *
   * The old panel showed a median, a range and one hard-coded line, and the line
   * was whichever round number seemed reasonable when it was written. Nobody
   * shops a 20-point line because it is round; they shop it because that is what
   * is posted, and the number posted is rarely the number that was guessed here.
   *
   * So the line is typed in. Every stat here is a count and the engine publishes
   * the whole distribution, so any line can be answered exactly by counting the
   * replays on each side of it -- no curve, no interpolation, and a push reported
   * as a push. Change the stat or the number and the whole column recomputes
   * without going back to the server, because the distribution is already here.
   */
  function propExplorer(d, cfg) {
    var pd = d.result.player_distributions;
    var wrap = el('div');
    if (!pd) return wrap;

    var stat = cfg.stats[0];
    var lines = {};        // player name -> the line being asked about
    var body = el('div');

    var bar = el('div', 'propbar');
    var lab = el('label', 'fld');
    lab.appendChild(el('span', '', 'Market'));
    var sel = document.createElement('select');
    cfg.stats.forEach(function (st) {
      var o = document.createElement('option');
      o.value = st.id;
      o.textContent = st.label;
      sel.appendChild(o);
    });
    sel.addEventListener('change', function () {
      stat = cfg.stats.filter(function (x) { return x.id === sel.value; })[0] || cfg.stats[0];
      lines = {};
      draw();
    });
    lab.appendChild(sel);
    bar.appendChild(lab);
    wrap.appendChild(bar);
    wrap.appendChild(body);

    function half(v) { return Math.max(0.5, Math.round(v) - 0.5); }

    function rowsFor(side) {
      var rows = (pd[side] || []).slice();
      if (cfg.goalieStats && pd.goalies && pd.goalies[side]
        && cfg.goalieStats.indexOf(stat.id) >= 0) {
        rows = [pd.goalies[side]];
      }
      return rows.filter(function (r) { return r.stats && r.stats[stat.id]; });
    }

    function draw() {
      body.innerHTML = '';
      ['away', 'home'].forEach(function (side) {
        var rows = rowsFor(side);
        if (!rows.length) return;
        body.appendChild(el('div', 'sechead', d.matchup[side].name));
        body.appendChild(S.table([
          { h: 'Player', fmt: function (r) { return r.name; } },
          { h: 'Projected', fmt: function (r) { return Number(r.stats[stat.id].mean).toFixed(1); } },
          { h: 'Range', fmt: function (r) {
            var v = r.stats[stat.id];
            return v.p10 + ' – ' + v.p90;
          }, title: 'Tenth to ninetieth percentile' },
          { h: 'Line', fmt: function (r) {
            var v = r.stats[stat.id];
            if (lines[r.name] === undefined) lines[r.name] = half(v.mean);
            return S.lineInput(lines[r.name], function (n) {
              lines[r.name] = n;
              draw();
            });
          } },
          { h: 'Over', fmt: function (r) {
            var ou = S.overUnder(r.stats[stat.id].dist, lines[r.name]);
            return ou ? (ou.over * 100).toFixed(1) + '%' : '—';
          } },
          { h: 'Under', fmt: function (r) {
            var ou = S.overUnder(r.stats[stat.id].dist, lines[r.name]);
            return ou ? (ou.under * 100).toFixed(1) + '%' : '—';
          } },
          { h: 'Push', fmt: function (r) {
            var ou = S.overUnder(r.stats[stat.id].dist, lines[r.name]);
            if (!ou) return '—';
            return ou.push > 0 ? (ou.push * 100).toFixed(1) + '%' : '—';
          }, title: 'A whole-number line the player lands on exactly' },
        ], rows));
      });
      body.appendChild(el('div', 'disc',
        'Set any line to see how often the player lands over or under it.'));
    }
    draw();
    return wrap;
  }

  var PROP_CFG = {
    stats: [
      { id: 'points', label: 'Points' },
      { id: 'goals', label: 'Goals' },
      { id: 'assists', label: 'Assists' },
      { id: 'shots', label: 'Shots on goal' },
      { id: 'saves', label: 'Goaltender saves' },
      { id: 'goals_against', label: 'Goals against' },
    ],
    // Markets that belong to the man in net rather than the skaters. Saves is
    // the largest single prop market in the sport and the old panel did not
    // carry it at all, because the collector only ever looked at skaters.
    goalieStats: ['saves', 'goals_against', 'shots_against'],
  };

  function propsPanel(d) {
    return propExplorer(d, PROP_CFG);
  }

  /** What the projection is resting on. */
  function sensitivityPanel(d) {
    var s2 = d.projection.sensitivity;
    var wrap = el('div');
    if (!s2 || !s2.inputs || !s2.inputs.length) return wrap;
    wrap.appendChild(S.table([
      { h: 'If this is wrong', fmt: function (r) { return r.input; } },
      { h: 'By', fmt: function (r) { return r.moved_by; } },
      { h: 'Score moves', fmt: function (r) { return r.margin_swing.toFixed(1); } },
      { h: 'Win chance moves', fmt: function (r) { return (r.win_probability_swing * 100).toFixed(1) + ' pts'; } },
      { h: 'Changes the pick', fmt: function (r) { return r.flips_the_pick ? 'Yes' : 'No'; } },
    ], s2.inputs));
    wrap.appendChild(el('div', 'disc', s2.note));
    return wrap;
  }

  /**
   * Share and print.
   *
   * The page already rewrites its own address as a simulation runs, seed
   * included, so a shared link reproduces the exact game rather than a fresh
   * one -- that is the whole reason the seed is in the URL. This just makes that
   * reachable without asking a reader to know it.
   *
   * Print opens every tab first. A reader holding paper cannot click a tab, so a
   * printed report that contains only whichever one happened to be open is not a
   * report.
   */
  /**
   * The four things to do with a finished result. The print handler expands
   * every tab into the flow first, so a printed page carries the whole box
   * score rather than whichever section happened to be open.
   */
  function resultBar(app, d) {
    return S.actionBar(app, {
      beforePrint: function () {
        var host = S.$('#result');
        var bars = host ? S.$$('.tabs', host) : [];
        bars.forEach(function (barEl) {
          var buttons = S.$$('button', barEl);
          var body = barEl.nextSibling;
          if (!body || buttons.length < 2) return;
          // Render every tab into the flow, each under its own heading, so the
          // printed page carries the whole result.
          var holder = el('div', 'printonly');
          buttons.forEach(function (b) {
            if (b.classList.contains('on')) return;
            var section = el('div');
            section.appendChild(el('div', 'sechead', b.textContent));
            b.click();
            var clone = body.cloneNode(true);
            section.appendChild(clone);
            holder.appendChild(section);
          });
          // Put the originally-open tab back for the person still at the screen.
          if (buttons[0]) buttons[0].click();
          barEl.parentNode.appendChild(holder);
        });
      },
    });
  }


  /** The one line that says where the data came from and how old it is. */
  function rosterFootnote(d) {
    var r = d.meta && d.meta.roster;
    var f = d.meta && d.meta.data_freshness;
    var bits = [];
    if (f && f.label) bits.push(f.label);
    if (d.meta && d.meta.data_source) bits.push('Source: ' + d.meta.data_source);
    if (r && r.starters) bits.push('Starters ' + r.starters);
    return bits.join(' · ');
  }

  /*
   * SIM_ONE_PREDICTION_20261207: the result is ONE prediction, the model's average
   * (since NHL_PROJECTION_HERO_20261007 it led the page; now it is all the page
   * shows). The single game the API also returns is never shown: its score and box
   * score could point the other way from the projection.
   */
  var _boardPromise = null;
  function nhlBoard() {
    if (!_boardPromise) {
      _boardPromise = fetch(S.API_HOST + '/api/games/board/icehockey_nhl', { credentials: 'omit' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; });
    }
    return _boardPromise;
  }

  function americanToProb(a) {
    a = Number(a);
    if (!isFinite(a) || a === 0) return null;
    return a > 0 ? 100 / (a + 100) : -a / (-a + 100);
  }

  /** The market for this exact game, vig removed, or null. Never guessed. */
  function marketFor(board, d) {
    if (!board || !board.games || d.meta.neutral_site) return null;
    var home = d.matchup.home.name;
    var away = d.matchup.away.name;
    var now = Date.now();
    var g = board.games.filter(function (x) {
      return x.home_team === home && x.away_team === away && Date.parse(x.commence_time) > now;
    }).sort(function (a, b) { return Date.parse(a.commence_time) - Date.parse(b.commence_time); })[0];
    if (!g || !g.bookmakers || !g.bookmakers.length) return null;
    var bk = g.bookmakers[0];
    var mk = function (key) { return (bk.markets || []).filter(function (m) { return m.key === key; })[0]; };
    var out = { book: bk.title, updated: bk.last_update || g.updated_at, start: g.commence_time };
    var h2h = mk('h2h');
    if (h2h) {
      var ph = null; var pa = null;
      h2h.outcomes.forEach(function (o) {
        if (o.name === home) ph = americanToProb(o.price);
        if (o.name === away) pa = americanToProb(o.price);
      });
      if (ph && pa) out.homeWin = ph / (ph + pa);
    }
    var tot = mk('totals');
    if (tot) {
      var ov = tot.outcomes.filter(function (o) { return o.name === 'Over'; })[0];
      var un = tot.outcomes.filter(function (o) { return o.name === 'Under'; })[0];
      if (ov && un && ov.point === un.point) {
        var po = americanToProb(ov.price); var pu = americanToProb(un.price);
        if (po && pu) out.total = { line: ov.point, over: po / (po + pu) };
      }
    }
    var sp = mk('spreads');
    if (sp) {
      var fav = sp.outcomes.filter(function (o) { return o.point === -1.5; })[0];
      var dog = sp.outcomes.filter(function (o) { return o.point === 1.5; })[0];
      if (fav && dog) {
        var pf = americanToProb(fav.price); var pd = americanToProb(dog.price);
        if (pf && pd) out.puck = { team: fav.name, cover: pf / (pf + pd) };
      }
    }
    return (out.homeWin != null || out.total || out.puck) ? out : null;
  }

  function wholePct(v) { return Math.round(v * 100) + '%'; }

  /** A team colour that shows on the dark page: black or navy falls back to the alternate. */
  function visibleColor(team, side) {
    var fallback = side === 'home' ? '#22d3ee' : '#38bdf8';
    var lum = function (hex) {
      var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
      if (!m) return -1;
      var n = parseInt(m[1], 16);
      var c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) {
        v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    if (lum(team.color) >= 0.06) return team.color;
    if (lum(team.altColor) >= 0.06) return team.altColor;
    return fallback;
  }

  /** How the simulated games ended, by margin, away on the left. */
  function marginStrip(d) {
    var p = d.projection;
    var buckets = p.distributions && p.distributions.margin;
    if (!buckets || !buckets.length) return null;
    var n = p.simulations;
    var groups = [
      { lab: d.matchup.away.abbr + ' by 3+', test: function (m) { return m <= -3; }, side: 'away' },
      { lab: d.matchup.away.abbr + ' by 2', test: function (m) { return m === -2; }, side: 'away' },
      { lab: d.matchup.away.abbr + ' by 1', test: function (m) { return m === -1; }, side: 'away' },
      { lab: d.matchup.home.abbr + ' by 1', test: function (m) { return m === 1; }, side: 'home' },
      { lab: d.matchup.home.abbr + ' by 2', test: function (m) { return m === 2; }, side: 'home' },
      { lab: d.matchup.home.abbr + ' by 3+', test: function (m) { return m >= 3; }, side: 'home' },
    ];
    groups.forEach(function (g) {
      g.share = buckets.filter(function (b) { return g.test(b.bucket); })
        .reduce(function (t, b) { return t + b.count; }, 0) / n;
    });
    var wrap = el('div', 'nhl-strip');
    var bar = el('div', 'nhl-strip-bar');
    var legend = el('div', 'nhl-strip-legend');
    groups.forEach(function (g, i) {
      var seg = el('i');
      seg.style.flex = String(Math.max(g.share, 0.001));
      seg.style.background = visibleColor(d.matchup[g.side], g.side);
      seg.style.opacity = String(i === 2 || i === 3 ? 1 : (i === 1 || i === 4 ? 0.75 : 0.5));
      seg.title = g.lab + ': ' + wholePct(g.share);
      bar.appendChild(seg);
      var li = el('span', '', g.lab + ' ');
      li.appendChild(el('b', '', wholePct(g.share)));
      legend.appendChild(li);
    });
    wrap.appendChild(el('div', 'k', 'How this game tends to end'));
    wrap.appendChild(bar);
    wrap.appendChild(legend);
    return wrap;
  }

  function projectionHero(d, one, projected, box) {
    var p = d.projection;
    var away = d.matchup.away;
    var home = d.matchup.home;
    var oneGoal = (p.distributions && p.distributions.margin || [])
      .filter(function (b) { return Math.abs(b.bucket) === 1; })
      .reduce(function (t, b) { return t + b.count; }, 0) / p.simulations;
    box.appendChild(S.predictionKpis(d, one,
      projected ? 'Middle half ' + p.total.p25 + ' to ' + p.total.p75 : '',
      projected ? [{ k: 'Decided by one goal', v: wholePct(oneGoal), s: wholePct(p.overtime_share) + ' reach overtime' }] : []));
    if (!projected) return;

    var strip = marginStrip(d);
    if (strip) {
      var sp = el('div', 'panel');
      sp.appendChild(strip);
      box.appendChild(sp);
    }

    // What the run assumed: tonight's goaltenders and who is out.
    var sg = d.matchup.starting_goalies || {};
    var av = (d.meta && d.meta.availability) || {};
    var ap = el('div', 'panel nhl-assume');
    ap.appendChild(el('div', 'sechead', 'What this projection assumes'));
    [[away, sg.away, av.away], [home, sg.home, av.home]].forEach(function (t) {
      var row = el('div', 'sub');
      var g = t[1];
      var names = (t[2] && t[2].names) || [];
      row.appendChild(el('b', '', t[0].abbr + ': '));
      row.appendChild(document.createTextNode(
        (g ? g.name + ' in goal (' + (g.status === 'selected' ? 'your pick'
          : (g.status === 'confirmed' ? 'confirmed' : 'projected, not confirmed')) + ')' : 'goaltender unknown')
        + (names.length ? '; out: ' + names.join(', ') : '; nobody listed out')));
      ap.appendChild(row);
    });
    box.appendChild(ap);

    // The market for this game, when the board carries it. Omitted otherwise.
    var mp = el('div', 'panel nhl-market');
    mp.style.display = 'none';
    box.appendChild(mp);
    nhlBoard().then(function (board) {
      var m = marketFor(board, d);
      if (!m) return;
      mp.appendChild(el('div', 'sechead', 'Simulator and the market'));
      var rows = [];
      if (m.homeWin != null) {
        rows.push([home.abbr + ' to win', one.win.home + '%', wholePct(m.homeWin)]);
      }
      if (m.puck) {
        var simCover = m.puck.team === home.name ? p.puckline.home_minus_1_5
          : (m.puck.team === away.name ? p.puckline.away_minus_1_5 : null);
        var ab = m.puck.team === home.name ? home.abbr : away.abbr;
        if (simCover != null) rows.push([ab + ' -1.5', wholePct(simCover), wholePct(m.puck.cover)]);
      }
      if (m.total) {
        var curve = (p.distributions && p.distributions.totalCurve) || [];
        var c = curve.filter(function (x) { return x.line === m.total.line; })[0];
        if (c) rows.push(['Over ' + m.total.line, wholePct(c.over), wholePct(m.total.over)]);
      }
      if (!rows.length) return;
      var tbl = el('table', 'nhl-market-t');
      var thead = el('tr');
      ['', 'Simulator', m.book + ', vig removed'].forEach(function (h) { thead.appendChild(el('th', '', h)); });
      tbl.appendChild(thead);
      rows.forEach(function (r) {
        var tr = el('tr');
        r.forEach(function (c, i) { tr.appendChild(el(i ? 'td' : 'th', '', c)); });
        tbl.appendChild(tr);
      });
      mp.appendChild(tbl);
      var when = m.updated ? new Date(m.updated).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' PT' : '';
      mp.appendChild(el('div', 'sub', 'Market prices from the TrustMyRecord board' + (when ? ', updated ' + when : '')
        + '. A gap is a disagreement, not a pick.'));
      mp.style.display = '';
    });
  }

  function ensureHeroCss() {
    if (document.getElementById('nhl-hero-css')) return;
    var st = document.createElement('style');
    st.id = 'nhl-hero-css';
    st.textContent = '.nhl-strip .k{font-size:12px;text-transform:uppercase;letter-spacing:.06em;opacity:.75;margin-bottom:8px}'
      + '.nhl-strip-bar{display:flex;height:18px;border-radius:9px;overflow:hidden;gap:2px}'
      + '.nhl-strip-bar i{display:block;min-width:2px}'
      + '.nhl-strip-legend{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:8px;font-size:13px;opacity:.9}'
      + '.nhl-strip-legend b{margin-left:2px}'
      + '.nhl-assume .sub{margin-top:6px;line-height:1.45}'
      + '.nhl-market-t{width:100%;border-collapse:collapse;margin:6px 0 4px;font-size:14px}'
      + '.nhl-market-t th,.nhl-market-t td{text-align:right;padding:6px 8px;border-bottom:1px solid rgba(148,163,184,.18)}'
      + '.nhl-market-t th:first-child{text-align:left}'
      + '.nhl-market-t th{background:transparent;font-weight:600}';
    document.head.appendChild(st);
  }

  /*
   * NHL_DARK_CRESTS_20261007. ESPN's standard crests for navy and black clubs
   * (Washington, Pittsburgh, ...) all but vanish on this dark page. ESPN
   * publishes a 500-dark set for every NHL club; every crest on the page uses it.
   */
  (function darkCrests() {
    var swap = function (img) {
      if (!img || !img.src || img.src.indexOf('/teamlogos/nhl/500/') < 0) return;
      // Hold the rendered box so the swap can never move the layout.
      if (img.width && img.height) { img.style.width = img.width + 'px'; img.style.height = img.height + 'px'; }
      img.src = img.src.replace('/teamlogos/nhl/500/', '/teamlogos/nhl/500-dark/');
    };
    var all = function (root) { Array.prototype.forEach.call((root || document).querySelectorAll('img'), swap); };
    all(document);
    if (window.MutationObserver) {
      new MutationObserver(function (list) {
        list.forEach(function (m) {
          Array.prototype.forEach.call(m.addedNodes || [], function (n) {
            if (n.nodeType !== 1) return;
            if (n.tagName === 'IMG') swap(n); else all(n);
          });
        });
      }).observe(document.documentElement, { childList: true, subtree: true });
    }
  })();

  /*
   * NHL_RESULT_SPACE_20261007. The result is thousands of pixels tall and
   * arrives a second or more after Run, which pushed everything under it down
   * (layout shift 0.95 on desktop). Space is reserved the moment the visitor
   * asks for a run, inside the input window, so the result fills it.
   */
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('#runBtn, #games button, #games .game') : null;
    var r = document.getElementById('result');
    if (t && r) r.style.minHeight = Math.round(window.innerHeight * 2.5) + 'px';
  }, true);

  /** Whole skater lines whose goals add up to the projected score. */
  function skaterLines(rows, score) {
    rows = (rows || []).filter(function (r) { return r && r.stats; });
    function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
    var goals = S.scoredColumn(S.means(rows, 'goals'), score);
    var assists = S.means(rows, 'assists'), shots = S.means(rows, 'shots');
    assists = S.wholeColumn(assists, Math.min(Math.round(sum(assists)), 2 * sum(goals)));
    shots = S.wholeColumn(shots, Math.round(sum(shots)), goals);
    return rows.map(function (r, i) {
      return { name: r.name, line: { goals: goals[i], assists: assists[i], points: goals[i] + assists[i], shots: shots[i] } };
    });
  }

  /** The goaltender allows the other team's projected score. */
  function goalieLine(g, against) {
    if (!g || !g.stats) return [];
    return [{ name: g.name, line: { saves: Math.round(S.means([g], 'saves')[0]),
      goals_against: against != null ? against : Math.round(S.means([g], 'goals_against')[0]) } }];
  }

  /** The projected box score: skaters, then the man in net. */
  function projectedBoxPanel(d, one) {
    var pd = d.result.player_distributions;
    var wrap = pd && S.projectedBox(d, function (side) {
      return [
        { rows: skaterLines(pd[side], one[side]), cols: [['G', 'goals'], ['A', 'assists'], ['PTS', 'points'], ['SOG', 'shots']] },
        { rows: goalieLine(pd.goalies && pd.goalies[side], one[side === 'away' ? 'home' : 'away']), label: 'Goaltender',
          cols: [['SV', 'saves'], ['GA', 'goals_against']] },
      ];
    });
    if (!wrap) return null;
    var shots = d.matchup.projected_shots;
    if (shots && isFinite(shots.away) && isFinite(shots.home)) {
      wrap.appendChild(S.kpis([
        { k: d.matchup.away.abbr + ' projected shots', v: n1(shots.away) },
        { k: d.matchup.home.abbr + ' projected shots', v: n1(shots.home) },
      ]));
    }
    return wrap;
  }

  function render(app, d, box) {
    var one = S.onePrediction('nhl', d);
    /* SHARE_YOUR_TAKE_20260927: static/js/tmr-take.js places its composer after this box. */
    try {
      var tkA = d.matchup.away, tkH = d.matchup.home;
      document.dispatchEvent(new CustomEvent('tmr:sim-result', { detail: {
        sport: 'nhl', away: { name: tkA.name, abbr: tkA.abbr }, home: { name: tkH.name, abbr: tkH.abbr },
        away_wp: one.win.away / 100, home_wp: one.win.home / 100, winner: one.winner, simulations: d.meta && d.meta.simulations, anchor: box
      } }));
    } catch (e) { }
    var p = d.projection;
    var away = d.matchup.away;
    var home = d.matchup.home;

    var fresh = freshnessNotice(d);
    if (fresh) box.appendChild(fresh);

    box.appendChild(resultBar(app, d));

    var projected = p.sample_supports_projection !== false;
    box.appendChild(S.projectionBoard(d, one,
      d.meta.neutral_site ? 'Neutral ice' : home.name + ' at home', rosterFootnote(d)));
    ensureHeroCss();
    projectionHero(d, one, projected, box);

    var sg = d.matchup.starting_goalies;
    if (sg && sg.home && sg.away) {
      var gp = el('div', 'panel');
      gp.appendChild(el('div', 'sechead', 'Starting goaltenders'));
      [[sg.away, away.name, away], [sg.home, home.name, home]].forEach(function (pair) {
        var c = el('div', 'goaliecard');
        var left = el('div');
        var nmRow = el('div', 'nm');
        nmRow.appendChild(S.headshot('nhl', pair[0], { team: pair[2].abbr, size: 34 }));
        nmRow.appendChild(document.createTextNode(pair[0].name));
        nmRow.appendChild(S.statusBadge(pair[0].status === 'selected' ? 'selected'
          : (pair[0].status === 'confirmed' ? 'confirmed' : 'projected'), pair[0].reason || null));
        left.appendChild(nmRow);
        var starts = pair[0].lastSeasonStarts != null
          ? pair[0].lastSeasonStarts + ' starts last season'
            + (pair[0].currentSeasonStarts != null ? ', ' + pair[0].currentSeasonStarts + ' this season' : '')
          : pair[0].gamesStarted + ' starts last season';
        left.appendChild(el('div', 'sub', pair[1]
          + (pair[0].replacementLevel ? ', no qualifying season, started at replacement level'
            : ', ' + starts)));
        if (pair[0].reason) left.appendChild(el('div', 'sub', pair[0].reason + '.'));
        c.appendChild(left);
        c.appendChild(el('div', 'ln', pair[0].savePct.toFixed(3).replace(/^0/, '') + ' SV%'));
        gp.appendChild(c);
      });
      box.appendChild(gp);
    }

    var tabsBox = el('div', 'panel');
    var averages = projectedBoxPanel(d, one);
    var panes = [
      { id: 'proj', label: 'Projected Box Score', when: !!averages, build: function (node) {
        node.appendChild(averages);
      } },
      { id: 'props', label: 'Player ranges', when: !!averages, build: function (node) {
        node.appendChild(propsPanel(d));
      } },
      { id: 'sens', label: 'Simulation analysis', build: function (node) {
        node.appendChild(sensitivityPanel(d));
      } },
      { id: 'why', label: 'Why the model moved', build: function (node) {
        node.appendChild(S.driverCards(d.drivers));
      } },
      { id: 'season', label: 'Season profile', build: function (node) { node.appendChild(seasonProfile(d)); } },
      { id: 'avail', label: 'Lineups', build: function (node) { node.appendChild(availability(app, d)); } },
      { id: 'charts', label: 'Distributions', when: projected, build: function (node) {
        node.appendChild(charts(d, one));
        node.appendChild(el('div', 'disc',
          'Every bar is how often that result comes up. Hover or tap a bar for its exact share.'));
      } },
      { id: 'range', label: 'Range of outcomes', when: projected, build: function (node) {
        node.appendChild(S.table(
          [{ h: 'Percentile', fmt: function (r) { return r.name; } }, { h: 'Total goals', k: 'total' }],
          [
            { name: '10th', total: p.total.p10 },
            { name: '25th', total: p.total.p25 },
            { name: '75th', total: p.total.p75 },
            { name: '90th', total: p.total.p90 },
          ],
        ));
        node.appendChild(S.kpis([
          { k: home.abbr + ' by two or more', v: pct(p.puckline.home_minus_1_5, 0), s: 'Covers a 1.5-goal puck line' },
          { k: away.abbr + ' by two or more', v: pct(p.puckline.away_minus_1_5, 0), s: 'Covers a 1.5-goal puck line' },
        ]));
      } },
    ];
    // A section with no data behind it is not offered.
    panes = panes.filter(function (t) { return t.when !== false; });
    S.tabs(tabsBox, panes);
    box.appendChild(tabsBox);
  }

  /* ---------- boot --------------------------------------------------------- */

  document.addEventListener('DOMContentLoaded', function () {
    var app = new S.SimApp({
      sport: 'nhl',
      homeVenueLabel: 'Home ice',
      render: render,
      onTeamsLoaded: buildGoalieControls,
      // A schedule pick or a deep link changes the teams without touching the
      // selects' change event, so the goaltender lists are refreshed explicitly.
      onMatchupChanged: function (app) {
        if (app.refreshGoalies) app.refreshGoalies();
      },
      extraParams: function () {
        var hg = document.getElementById('homeGoalie');
        var ag = document.getElementById('awayGoalie');
        return {
          homeGoalie: hg && hg.value ? hg.value : null,
          awayGoalie: ag && ag.value ? ag.value : null,
        };
      },
      preview: preview,
      prerunChips: function (away, home) {
        return [
          { label: away.abbr + ' goals for', value: away.season.goalsFor.toFixed(2) },
          { label: home.abbr + ' goals for', value: home.season.goalsFor.toFixed(2) },
          { label: away.abbr + ' power play', value: away.season.powerPlayPct.toFixed(1) + '%' },
          { label: home.abbr + ' penalty kill', value: home.season.penaltyKillPct.toFixed(1) + '%' },
        ];
      },
    });
    app.mount();
    window.TMRNhlSim = app;
  });
}());
