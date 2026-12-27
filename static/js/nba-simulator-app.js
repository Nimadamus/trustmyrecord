/* nba-simulator-app.js -- the basketball half of the NBA simulator page.
 *
 * Everything that is not basketball (fetching, selectors, simulation count,
 * venue, Simulate Again, error states, table and chart primitives) lives in
 * tmr-sim-core.js. This file only says what a basketball result looks like.
 */
(function () {
  'use strict';

  var S = window.TMRSim;
  var el = S.el;
  var pct = S.pct;

  function n1(v) { return (Math.round(v * 10) / 10).toFixed(1); }

  /* ---------- season profile ---------------------------------------------- */

  function seasonProfile(d) {
    var a = d.matchup.away.season;
    var h = d.matchup.home.season;
    var wrap = el('div');
    wrap.appendChild(el('p', 'dim', d.meta.inputs_basis === 'blend'
      ? 'Season inputs the model ran on: the ' + d.meta.season + ' regular season blended with '
        + d.meta.current_season + ' so far, with this season weighted more as its games are played.'
      : 'Season inputs the model ran on, from the ' + d.meta.season + ' regular season.'));
    wrap.appendChild(S.compare([
      { label: 'Points', away: a.ppg, home: h.ppg, fmt: function (v) { return v.toFixed(1); } },
      { label: 'Allowed', away: a.oppPpg, home: h.oppPpg, fmt: function (v) { return v.toFixed(1); } },
      { label: 'Pace', away: a.pace, home: h.pace, fmt: function (v) { return v.toFixed(1); } },
      { label: 'Off rating', away: a.offensiveRating, home: h.offensiveRating, fmt: function (v) { return v.toFixed(1); } },
      { label: 'Def rating', away: a.defensiveRating, home: h.defensiveRating, fmt: function (v) { return v.toFixed(1); } },
      { label: '3PT rate', away: a.threePointRate, home: h.threePointRate, fmt: function (v) { return (v * 100).toFixed(1) + '%'; } },
      { label: 'TO rate', away: a.turnoverRate, home: h.turnoverRate, fmt: function (v) { return (v * 100).toFixed(1) + '%'; } },
      { label: 'Off reb rate', away: a.offensiveReboundRate, home: h.offensiveReboundRate, fmt: function (v) { return (v * 100).toFixed(1) + '%'; } },
    ]));
    return wrap;
  }

  /**
   * Both clubs before anything is run: record (this season's once it has
   * started, labelled by season), conference, and the PROJECTED starting five
   * with photos. Players listed out are never in it. Built only from what the
   * teams feed already sent; an older feed without starter flags shows the
   * five with the most projected minutes.
   */
  function preview(app, away, home) {
    var wrap = el('div', 'tsx-preview');
    [away, home].forEach(function (t) {
      var card = el('div', 'tsx-side');
      var top = el('div', 'tsx-top');
      top.appendChild(S.crest(t, 26));
      top.appendChild(el('div', 'tsx-team', t.name));
      var rec = S.recordText(t);
      if (rec) top.appendChild(el('div', 'tsx-rec', rec));
      card.appendChild(top);
      var sub = [];
      if (t.conference) sub.push(t.conference + (t.division ? ', ' + t.division : ''));
      if (t.inputs && t.inputs.basis === 'blend' && t.inputs.currentSeason) {
        sub.push('Inputs blend ' + (t.inputs.lastSeason || 'last season') + ' with ' + t.inputs.currentSeason);
      }
      if (sub.length) card.appendChild(el('div', 'tsx-sub', sub.join(' · ')));
      var rot = (t.rotation || []).slice();
      var five = rot.filter(function (p) { return p.starter; });
      if (!five.length) five = rot.slice().sort(function (a, b) { return b.minutes - a.minutes; }).slice(0, 5);
      if (five.length) {
        var head = el('div', 'tsx-sub');
        head.appendChild(document.createTextNode('Starting five '));
        head.appendChild(S.statusBadge('projected', 'The five available players with the most projected minutes. No source publishes NBA starters before tip off.'));
        card.appendChild(head);
        var list = el('div', 'tsx-five');
        five.forEach(function (p) {
          var c = S.playerCell('nba', p, { size: 26 });
          if (p.pos) c.appendChild(el('span', 'pos', p.pos));
          list.appendChild(c);
        });
        card.appendChild(list);
      }
      var out = t.unavailable || [];
      if (out.length) card.appendChild(el('div', 'tsx-why', 'Out: ' + out.map(function (x) { return x.name; }).join(', ')));
      wrap.appendChild(card);
    });
    return wrap;
  }

  /**
   * Who is in the rotation and who is out. The roster feed carries an injury
   * status per player and the model already removes anyone ruled out; this is
   * the page finally saying so instead of silently dropping them.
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
        block.appendChild(el('p', 'dim', 'Rotation detail is unavailable for this team.'));
        wrap.appendChild(block);
        return;
      }
      block.appendChild(S.table(
        [
          { h: 'In the rotation', fmt: function (r) {
            // A first year player has no NBA line; his numbers are the prior for
            // his draft range, and a player back from a lost season is rated on
            // the one before. Say so beside the name.
            var label = r.name;
            if (r.source === 'rookie prior') {
              label = r.name + (r.draft && r.draft.overall ? ' (rookie, pick ' + r.draft.overall + ')' : ' (rookie)');
            } else if (r.source === 'previous season') {
              label = r.name + ' (last full season)';
            }
            var w = el('span');
            w.appendChild(S.headshot('nba', r, { size: 24 }));
            w.appendChild(el('span', 'nm', label));
            return w;
          } },
          { h: 'Pos', k: 'pos' },
          // Its own column, so the name cell stays just the name.
          { h: 'Role', fmt: function (r) {
            if (!r.starter) return 'Bench';
            var w = el('span');
            w.appendChild(document.createTextNode('Starter'));
            w.appendChild(S.statusBadge(r.starterStatus === 'confirmed' ? 'confirmed' : 'projected',
              'Among the five available players with the most projected minutes'));
            return w;
          } },
          { h: 'MIN', fmt: function (r) { return r.minutes.toFixed(1); } },
          { h: 'PPG', fmt: function (r) { return r.season.ppg.toFixed(1); } },
          { h: 'RPG', fmt: function (r) { return r.season.rpg.toFixed(1); } },
          { h: 'APG', fmt: function (r) { return r.season.apg.toFixed(1); } },
          // ASKING THE QUESTION, not just reading the answer.
          //
          // The API has accepted a held-out rotation all along and recomputes
          // the whole projection around it -- minutes, shots, turnovers, the
          // lot. Nothing on the page could reach it, so the panel could only
          // report what the feed already knew and never what the visitor wanted
          // to know. This is that control.
          // A MINUTES RESTRICTION, which is not the same question as sitting a
          // man. The route has capped minutes and renormalised the rotation to
          // 240 around the cap as long as it has accepted an out list; nothing
          // on the page could ask for it. Blank means no restriction.
          { h: 'Cap MIN', title: 'A minutes cap you set for this scenario. No feed publishes a confirmed minutes restriction.', fmt: function (r) {
            var cur = app.minutes[pair[2]][String(r.id)];
            var i = document.createElement('input');
            i.type = 'number';
            i.min = '0';
            i.max = '44';
            i.step = '1';
            i.className = 'lineinput';
            i.placeholder = '--';
            i.value = cur === undefined ? '' : String(cur);
            i.setAttribute('aria-label', 'Cap minutes for ' + r.name);
            i.addEventListener('change', function () {
              var v = i.value === '' ? null : Math.max(0, Math.min(44, parseFloat(i.value)));
              if (v !== null && !Number.isFinite(v)) return;
              app.capMinutes(pair[2], r.id, v);
            });
            return i;
          } },
          { h: 'Hold out', fmt: function (r) {
            var b = document.createElement('button');
            b.type = 'button';
            var held = app.scenario[pair[2]].indexOf(String(r.id)) >= 0;
            b.className = 'outbtn' + (held ? ' on' : '');
            b.textContent = held ? 'Out' : 'Hold out';
            b.setAttribute('aria-pressed', held ? 'true' : 'false');
            b.setAttribute('aria-label', (held ? 'Bring back ' : 'Hold out ') + r.name);
            b.addEventListener('click', function () { app.toggleOut(pair[2], r.id); });
            return b;
          } },
        ],
        full.rotation,
      ));
      var out = full.unavailable || [];
      block.appendChild(el('p', out.length ? 'pill warn' : 'dim',
        out.length
          ? 'Out: ' + out.map(function (x) { return x.name; }).join(', ')
          : 'Nobody in this rotation is listed out.'));
      wrap.appendChild(block);
      var sp = el('div');
      sp.style.height = '16px';
      wrap.appendChild(sp);
    });
    var eff = d.projection && d.projection.scenario_effect;
    var anyScenario = app.scenario.home.length || app.scenario.away.length
      || Object.keys(app.minutes.home).length || Object.keys(app.minutes.away).length;
    if (eff && anyScenario) {
      var note = el('div', 'pill');
      var ch = eff.change || {};
      var wp = ch.home_win_probability;
      note.textContent = 'This scenario moved the projected margin by '
        + S.signed(ch.projected_margin) + ' points and the home win probability by '
        + S.signed(Math.round(wp * 1000) / 10) + ' points. '
        + 'Everything on this page was recomputed from the rotation you asked for.';
      wrap.appendChild(note);
      var reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'ghostbtn';
      reset.textContent = 'Put everybody back';
      reset.addEventListener('click', function () {
        if (app.clearScenario()) {
          var seed = app.lastResult && app.lastResult.meta ? app.lastResult.meta.seed : null;
          app.run(seed ? { seed: seed } : {});
        }
      });
      wrap.appendChild(reset);
    }
    wrap.appendChild(el('div', 'disc',
      'Availability comes from the roster feed at the last data refresh. A player ruled out is removed from '
      + 'the rotation and his minutes pass to the next player up. It will not know about a late scratch, '
      + 'which is what Hold out is for: it asks the same question of any player, and the projection, box '
      + 'score and player ranges are all rebuilt without him.'));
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
    if (d.meta.data_source) tail = tail.replace(/\.$/, '') + '. Source: ' + d.meta.data_source;
    if (d.meta.season) tail += '. Season ' + d.meta.season;
    else if (d.meta.stats_season) tail += '. Stats ' + d.meta.stats_season;
    // THE SEASON BEING PROJECTED, when it is not the one the statistics are from.
    // Team strength has been moved toward the rosters as they stand now; say by
    // how much, so a summer trade visibly counts.
    var pr = d.meta.preseason_prior;
    if (pr && pr.season && pr.season !== d.meta.season) {
      tail += '. Projecting ' + pr.season + ' with a roster prior';
      if (typeof pr.margin_shift === 'number' && Math.abs(pr.margin_shift) >= 0.1) {
        var favoured = pr.margin_shift > 0 ? d.matchup.home.abbr : d.matchup.away.abbr;
        tail += ' that moves the margin ' + Math.abs(pr.margin_shift).toFixed(1) + ' points toward ' + favoured;
      }
    }
    box.appendChild(el('span', '', tail + '.'));
    return box;
  }

  /* ---------- the market --------------------------------------------------- */

  /**
   * MODEL AGAINST MARKET.
   *
   * For a game that is on the board, the consensus spread and total are the
   * medians across the sportsbooks TrustMyRecord already carries
   * (/api/games/board/basketball_nba), and the panel says how far the model is
   * from them. The panel stays hidden until there is a posted line for this
   * exact pairing; with none it is simply not shown. One board request per page
   * load, shared by every run.
   */
  var boardPromise = null;
  function nbaBoard() {
    if (!boardPromise) {
      boardPromise = fetch(S.API_HOST + '/api/games/board/basketball_nba', { headers: { Accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : { games: [] }; })
        .catch(function () { boardPromise = null; return { games: [] }; });
    }
    return boardPromise;
  }

  function median(xs) {
    if (!xs.length) return null;
    var s = xs.slice().sort(function (a, b) { return a - b; });
    var m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  function consensus(game, homeName) {
    var spreads = [];
    var totals = [];
    (game.bookmakers || []).forEach(function (b) {
      (b.markets || []).forEach(function (m) {
        (m.outcomes || []).forEach(function (o) {
          if (typeof o.point !== 'number') return;
          if (m.key === 'spreads' && o.name === homeName) spreads.push(o.point);
          if (m.key === 'totals' && o.name === 'Over') totals.push(o.point);
        });
      });
    });
    return { spread: median(spreads), total: median(totals), books: (game.bookmakers || []).length };
  }

  function sameDay(a, b) {
    if (!a || !b) return true;
    return Math.abs(new Date(a).getTime() - new Date(b).getTime()) < 36 * 3600 * 1000;
  }

  function spreadText(abbr, line) {
    if (Math.abs(line) < 0.25) return "Pick 'em";
    return abbr + ' ' + S.signed(line);
  }

  function marketPanel(d, one, show) {
    var host = el('div', 'market-compare');
    var p = d.projection;
    if (!p || !p.spread || !p.total) return host;
    var home = d.matchup.home;
    var away = d.matchup.away;
    // The next game between the two on the board, whatever day it is on.
    var startsAt = null;
    nbaBoard().then(function (board) {
      var game = (board.games || []).filter(function (g) {
        return g.home_team === home.name && g.away_team === away.name && sameDay(g.commence_time, startsAt);
      })[0];
      if (!game) return;
      var c = consensus(game, home.name);
      if (c.spread === null && c.total === null) return;
      // The model's margin is from the home side (positive = home favoured);
      // a posted home spread of -4.5 means the market has home by 4.5.
      var modelHomeLine = -p.spread.home;
      var rows = [];
      if (c.spread !== null) {
        var edge = modelHomeLine - c.spread;
        rows.push({
          name: 'Spread',
          market: spreadText(home.abbr, c.spread),
          model: one.spread,
          diff: Math.abs(edge) < 0.5 ? 'In line with the market'
            : 'Model ' + Math.abs(edge).toFixed(1) + ' points stronger on ' + (edge < 0 ? home.abbr : away.abbr),
        });
      }
      if (c.total !== null) {
        var td = p.total.mean - c.total;
        rows.push({
          name: 'Total',
          market: c.total.toFixed(1),
          model: one.total,
          diff: Math.abs(td) < 0.5 ? 'In line with the market'
            : 'Model ' + Math.abs(td).toFixed(1) + ' points ' + (td > 0 ? 'over' : 'under'),
        });
      }
      host.appendChild(S.table(
        [{ h: 'Market', fmt: function (r) { return r.name; } },
          { h: 'Consensus', k: 'market' }, { h: 'Model', k: 'model' }, { h: 'Difference', k: 'diff' }],
        rows,
      ));
      host.appendChild(el('div', 'disc',
        'Consensus is the median line across ' + c.books + ' sportsbook' + (c.books === 1 ? '' : 's')
        + ' on the TrustMyRecord board.'));
      if (show) show();
    });
    return host;
  }

  /* ---------- measured accuracy in the page copy -------------------------- */

  /**
   * THE ACCURACY FIGURES IN THE ARTICLE COME FROM THE SAME FILE AS THE TOOL.
   *
   * The paragraph under "How accurate is it?" was typed by hand and drifted from
   * the measurement the accuracy endpoint serves (it said 66.7% and 11.3 points
   * where the measurement is 67.1% and 11.1). The static text stays as the
   * fallback; once the measurement loads, the numbers in that list are set from
   * it. Nothing else in the article is touched.
   */
  function syncAccuracyCopy(app) {
    // NBA_ACCURACY_COPY_20261030: the rating backtest figures are set by name
    // (data-acc), never by list position, and the live record comes from the
    // served-prediction ledger (/api/nba/ledger/report), graded games only.
    var set = function (k, text) {
      var b = document.querySelector('[data-acc="' + k + '"]');
      if (b && text) b.textContent = text;
    };
    var p1 = function (v) { return (v * 100).toFixed(1) + '%'; };
    app.api('/accuracy').then(function (a) {
      var c = a && a.combined;
      if (!c) return;
      if (typeof c.games === 'number') set('games', c.games.toLocaleString('en-US') + ' NBA games');
      if (typeof c.accuracy === 'number') set('accuracy', p1(c.accuracy));
      if (typeof c.baselineAccuracy === 'number') set('baseline', p1(c.baselineAccuracy));
      if (typeof c.marginMae === 'number') set('mae', c.marginMae.toFixed(1) + ' points');
      if (typeof c.baselineMarginMae === 'number') set('baseline-mae', c.baselineMarginMae.toFixed(1));
      if (typeof c.calibrationError === 'number') set('cal', p1(c.calibrationError));
    }).catch(function () { /* the static figures stay */ });
    var live = document.getElementById('nbaLiveRecord');
    if (!live || typeof fetch !== 'function') return;
    var base = (window.CONFIG && window.CONFIG.api && window.CONFIG.api.baseUrl) || 'https://api.trustmyrecord.com/api';
    fetch(base + '/nba/ledger/report', { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (r) {
      if (!r || !(r.graded_games > 0)) return;
      var f = r.forecast || {}, sm = r.sim || {};
      var n = r.graded_games;
      /* NBA_PAIRED_MARKET_20261105: model and market on the SAME games. Printing the model
         over every game beside the market over the priced ones read as a 0.004 gap when the
         paired gap was 0.015. */
      function pairedGap(fc, sim) {
        if (typeof fc.model_minus_market_brier !== 'number' || !fc.market_games) return '';
        var word = function (x) { return (x > 0 ? 'trails the market by ' : 'leads the market by ') + Math.abs(x).toFixed(3); };
        return ' On the ' + fc.market_games + ' games with a market price the season model ' + word(fc.model_minus_market_brier) + ' Brier'
          + (typeof sim.model_minus_market_brier === 'number' && sim.market_games === fc.market_games ? ' and the game simulator ' + word(sim.model_minus_market_brier) : '') + '.';
      }
      var txt = 'Graded so far: ' + n.toLocaleString('en-US') + (n === 1 ? ' game' : ' games') + ' (' + r.from + ' to ' + r.to + ').'
        + (typeof f.brier === 'number' ? ' Season model Brier ' + f.brier.toFixed(3) + ', favourite won ' + p1(f.favourite_won) + '.' : '')
        + (typeof sm.brier === 'number' && sm.games ? ' Game simulator Brier ' + sm.brier.toFixed(3) + ' over ' + sm.games + '.' : '')
        + pairedGap(f, sm)
        + (n < 100 ? ' Too few games to judge yet.' : '');
      live.textContent = txt;
    }).catch(function () { /* the sentence stays */ });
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
          }, title: 'Likely low to high' },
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
      { id: 'rebounds', label: 'Rebounds' },
      { id: 'assists', label: 'Assists' },
      { id: 'threes', label: 'Threes made' },
    ],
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
    bits.push(r && r.starters ? 'Starters ' + r.starters : 'Starting lineups unverified');
    return bits.join(' · ');
  }

  var PROJECTED_COLS = [['PTS', 'points', 'Points'], ['REB', 'rebounds', 'Rebounds'], ['AST', 'assists', 'Assists'], ['3PM', 'threes', 'Three pointers made']];
  /* SIM_BOX_ESPN_20261209: the full box score line in ESPN's order, when the result carries it. */
  var ESPN_COLS = [['MIN', 'minutes', 'Minutes'], ['FG', 'fgm|fga', 'Field goals made and attempted'],
    ['3PT', 'threes|tpa', 'Three pointers made and attempted'], ['FT', 'ftm|fta', 'Free throws made and attempted'],
    ['OREB', 'oreb', 'Offensive rebounds'], ['DREB', 'dreb', 'Defensive rebounds'], ['REB', 'rebounds', 'Rebounds'],
    ['AST', 'assists', 'Assists'], ['STL', 'steals', 'Steals'], ['BLK', 'blocks', 'Blocks'], ['TO', 'turnovers', 'Turnovers'],
    ['PF', 'fouls', 'Personal fouls'], ['PTS', 'points', 'Points']];
  var ESPN_TOTAL = ['fgm', 'fga', 'threes', 'tpa', 'ftm', 'fta', 'oreb', 'dreb', 'rebounds', 'assists', 'steals', 'blocks', 'turnovers', 'fouls', 'points'];

  /**
   * Whole player lines whose points add up to the projected score. With the full line the
   * shooting is built around each player's points, so 2 x FGM + 3PM + FTM is exactly PTS.
   * services/simArchive/projected.js nba() stores the same line; change both together.
   */
  function playerLines(rows, score) {
    rows = (rows || []).filter(function (r) { return r && r.stats; });
    var pts = S.scoredColumn(S.means(rows, 'points'), score);
    var reb = S.means(rows, 'rebounds'), ast = S.means(rows, 'assists'), three = S.means(rows, 'threes');
    var full = rows.length > 0 && rows.every(function (r) {
      return ['minutes','fga','fta','tpa','ftm','oreb','steals','blocks','turnovers','fouls'].every(function (k) {
        return r.stats[k] && Number.isFinite(r.stats[k].mean) && r.stats[k].mean >= 0;
      });
    });
    var m = {};
    ['minutes', 'fga', 'tpa', 'ftm', 'fta', 'oreb', 'steals', 'blocks', 'turnovers', 'fouls'].forEach(function (k) { m[k] = S.means(rows, k); });
    return rows.map(function (r, i) {
      var p = pts[i], rb = Math.round(reb[i]), tpm = Math.min(Math.round(three[i]), Math.floor(p / 3));
      var line = { points: p, rebounds: rb, assists: Math.round(ast[i]), threes: tpm };
      if (full) {
        var fgm = Math.max(tpm, Math.min(Math.floor((p - tpm) / 2), Math.round((p - tpm - m.ftm[i]) / 2)));
        var ftm = p - 2 * fgm - tpm, oreb = Math.min(Math.round(m.oreb[i]), rb);
        line.minutes = Math.round(m.minutes[i]);
        line.fgm = fgm; line.tpa = Math.max(Math.round(m.tpa[i]), tpm);
        /* two point makes never outnumber two point attempts */
        line.fga = Math.max(Math.round(m.fga[i]), line.tpa + fgm - tpm);
        line.ftm = ftm; line.fta = Math.max(Math.round(m.fta[i]), ftm);
        line.oreb = oreb; line.dreb = rb - oreb;
        line.steals = Math.round(m.steals[i]); line.blocks = Math.round(m.blocks[i]);
        line.turnovers = Math.round(m.turnovers[i]); line.fouls = Math.round(m.fouls[i]);
      }
      return { name: r.name, line: line };
    });
  }

  /** The scoreboard's summary columns: the projected score, then each team's totals from the box score below it. */
  function teamCols(d, one) {
    if (one.away == null || one.home == null) return [];
    var cols = [{ h: 'PTS', title: 'Points', away: one.away, home: one.home }];
    var pd = d.result.player_distributions;
    if (!pd || !(pd.away || []).length || !(pd.home || []).length) return cols;
    var lines = { away: playerLines(pd.away, one.away), home: playerLines(pd.home, one.home) };
    function total(side, k) { return lines[side].reduce(function (t, r) { return t + r.line[k]; }, 0); }
    [['REB', 'Rebounds', 'rebounds'], ['AST', 'Assists', 'assists'], ['3PM', 'Three pointers made', 'threes']].forEach(function (c) {
      cols.push({ h: c[0], title: c[1], away: total('away', c[2]), home: total('home', c[2]) });
    });
    return cols;
  }

  /** The players the teams feed sent for the two clubs on screen. */
  function rosters(app) {
    var t = app.currentTeams();
    return { sport: 'nba', away: t.away && t.away.rotation, home: t.home && t.home.rotation };
  }

  /** The projected box score: both teams' players, pace and efficiency. */
  function projectedBoxPanel(d, one, app) {
    var pd = d.result.player_distributions;
    if (!pd) return null;
    var lines = {}, full = true;
    for (var side of ['away', 'home']) {
      if (!Array.isArray(pd[side]) || !pd[side].length) return null;
      lines[side] = playerLines(pd[side], one[side]);
      if (!lines[side].length || lines[side].length !== pd[side].length ||
          lines[side].reduce(function (sum, r) { return sum + r.line.points; }, 0) !== Number(one[side])) {
        return el('p', 'note warn', 'Player totals do not reconcile with the projected score. The box score is unavailable for this run.');
      }
      full = full && lines[side][0].line.fgm != null;
    }
    var wrap = el('div'), host = el('div'), compact = !full || window.matchMedia('(max-width: 640px)').matches;
    function paint() {
      var table = S.projectedBox(d, one, function (side) {
        return [{rows: lines[side], cols: compact ? PROJECTED_COLS : ESPN_COLS,
          total: compact ? ['points','rebounds','assists','threes'] : ESPN_TOTAL}];
      }, rosters(app));
      if (table) host.replaceChildren(table);
      if (toggle) toggle.textContent = compact ? 'Show full box score' : 'Show key stats';
    }
    var toggle;
    if (full) {
      toggle = el('button', 'btn');
      toggle.type = 'button';
      toggle.id = 'nbaBoxMode';
      toggle.style.cssText = 'min-height:44px;margin:0 0 12px;cursor:pointer';
      toggle.addEventListener('click', function () { compact = !compact; paint(); });
      wrap.appendChild(toggle);
    }
    wrap.appendChild(host);
    paint();
    var rating = d.matchup.projected_offensive_rating;
    if (rating && isFinite(d.matchup.projected_pace)) {
      wrap.appendChild(S.kpis([
        { k: 'Projected pace', v: n1(d.matchup.projected_pace), s: 'Possessions per team' },
        { k: d.matchup.away.abbr + ' offensive rating', v: n1(rating.away), s: 'Points per 100 possessions' },
        { k: d.matchup.home.abbr + ' offensive rating', v: n1(rating.home), s: 'Points per 100 possessions' },
      ]));
    }
    return wrap;
  }

  /** The box score of the game this run played: every player, and who sat out. */
  function playedBoxPanel(d, game, app) {
    var b = d.result.box_score;
    if (!game || !b || !b.away || !b.home || !Array.isArray(b.away.players) || !Array.isArray(b.home.players)) return null;
    var FULL = [['MIN', 'min', 'Minutes'], ['PTS', 'pts', 'Points'], ['FG', 'fgm|fga', 'Field goals made and attempted'],
      ['3PT', 'tpm|tpa', 'Three pointers made and attempted'], ['FT', 'ftm|fta', 'Free throws made and attempted'],
      ['OREB', 'oreb', 'Offensive rebounds'], ['DREB', 'dreb', 'Defensive rebounds'], ['REB', 'reb', 'Rebounds'], ['AST', 'ast', 'Assists'],
      ['STL', 'stl', 'Steals'], ['BLK', 'blk', 'Blocks'], ['TO', 'tov', 'Turnovers'], ['PF', 'pf', 'Personal fouls'], ['+/-', 'pm', 'Plus minus']];
    var KEY = [['MIN', 'min', 'Minutes'], ['PTS', 'pts', 'Points'], ['REB', 'reb', 'Rebounds'], ['AST', 'ast', 'Assists'], ['3PM', 'tpm', 'Three pointers made']];
    var SUM = ['pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'oreb', 'dreb', 'reb', 'ast', 'stl', 'blk', 'tov', 'pf'];
    function lines(side) {
      return b[side].players.filter(function (p) { return p && p.min > 0; }).map(function (p) {
        var line = { min: Math.round(p.min), pm: p.plusMinus == null ? null : (p.plusMinus > 0 ? '+' : '') + p.plusMinus };
        SUM.forEach(function (k) { line[k] = p[k]; });
        return { name: p.name, line: line, starter: p.starter };
      }).sort(function (x, y) { return (y.starter ? 1 : 0) - (x.starter ? 1 : 0) || y.line.min - x.line.min; });
    }
    var wrap = el('div'), host = el('div'), compact = window.matchMedia('(max-width: 640px)').matches;
    var toggle = el('button', 'btn');
    toggle.type = 'button';
    toggle.id = 'nbaPlayedMode';
    toggle.style.cssText = 'min-height:44px;margin:0 0 12px;cursor:pointer';
    function paint() {
      var t = S.projectedBox(d, game, function (side) {
        return [{ rows: lines(side), cols: compact ? KEY : FULL, total: compact ? ['pts', 'reb', 'ast', 'tpm'] : SUM }];
      }, rosters(app));
      if (t) host.replaceChildren(t);
      toggle.textContent = compact ? 'Show full box score' : 'Show key stats';
    }
    toggle.addEventListener('click', function () { compact = !compact; paint(); });
    wrap.appendChild(toggle);
    wrap.appendChild(host);
    paint();
    ['away', 'home'].forEach(function (side) {
      var out = (b[side].did_not_play || []).filter(function (p) { return p && p.name; });
      if (out.length) wrap.appendChild(el('p', 'sub', d.matchup[side].abbr + ' did not play: ' + out.map(function (p) { return p.name; }).join(', ')));
    });
    return host.firstChild ? wrap : null;
  }

  /*
   * SIM_EVERY_RUN_NEW_GAME_20261227: two layers. The headline is the one game this run
   * played, with its own box score. The chance, average score, spread and total come from
   * every simulated game and are labelled that way.
   */
  function render(app, d, box) {
    var one = S.onePrediction('nba', d);
    /* SHARE_YOUR_TAKE_20260927: static/js/tmr-take.js places its composer after this box. */
    try {
      var tkA = d.matchup.away, tkH = d.matchup.home;
      document.dispatchEvent(new CustomEvent('tmr:sim-result', { detail: {
        sport: 'nba', away: { name: tkA.name, abbr: tkA.abbr }, home: { name: tkH.name, abbr: tkH.abbr },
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

    var board = S.projectionBoard(d, one,
      d.meta.neutral_site ? 'Neutral site' : home.name + ' at home', rosterFootnote(d));
    board._cols = teamCols(d, one); /* the summary line on the scoreboard */
    box.appendChild(board);
    var distributions = d.result && d.result.player_distributions;
    // Derive ratios from unrounded player means, never the reconciled display line.
    function shotProfile(side) {
      var rows = distributions && distributions[side];
      var fields = ['points', 'ftm', 'fga', 'tpa', 'fta'];
      if (!Array.isArray(rows) || !rows.length || !rows.every(function (r) {
        return fields.every(function (key) {
          var s = r && r.stats && r.stats[key];
          return s && Number.isFinite(s.mean) && s.mean >= 0;
        });
      })) return null;
      var sums = fields.map(function (k) { return S.means(rows, k).reduce(function (a,b) { return a+b; }, 0); });
      var attempts = sums[2], points = sums[0] - sums[1];
      if (!attempts || sums[3] > attempts || sums[1] > sums[4] || points < 0 || points > 2*attempts+sums[3]) return null;
      return [points / (2 * attempts), sums[3] / attempts, sums[4] / attempts];
    }
    var aProfile = shotProfile('away'), hProfile = shotProfile('home');
    if (projected && aProfile && hProfile) {
      box.appendChild(S.kpis(['Effective FG%', '3-point attempt share', 'Free throws per 100 FGA'].map(function (label, i) {
        function value(v) { return (100*v).toFixed(1) + (i === 2 ? '' : '%'); }
        return {k:label, v:away.abbr + ' ' + value(aProfile[i]), s:home.abbr + ' ' + value(hProfile[i])};
      })));
      box.appendChild(el('p', 'sub', 'Projected from player averages. Effective FG% counts a three as 1.5 makes. Free throws count attempts.'));
    }
    if (projected && aProfile && hProfile) {
      function possessionStats(side) {
        var rows = distributions[side];
        var keys = ['fga','fta','turnovers','rebounds','oreb'];
        if (!rows.every(function (r) {
          return keys.every(function (k) { var v = r.stats[k]; return v && Number.isFinite(v.mean) && v.mean >= 0; }) &&
            r.stats.oreb.mean <= r.stats.rebounds.mean;
        })) return null;
        function sum(k) { return S.means(rows,k).reduce(function (x,y) { return x+y; },0); }
        var to = sum('turnovers'), off = sum('oreb');
        return {to:to/(sum('fga') + 0.44*sum('fta') + to), off:off, def:sum('rebounds')-off};
      }
      var a = possessionStats('away'), h = possessionStats('home');
      if (a && h && a.off+h.def > 0 && h.off+a.def > 0) {
        var detail = el('details','panel'), heading = el('summary','','Ball security and second chances');
        heading.style.cssText = 'cursor:pointer;padding:12px 0;font-weight:700';
        detail.appendChild(heading);
        detail.id = 'nbaPossessions';
        var metrics = [['Turnover rate',a.to,h.to],['Offensive rebound share',a.off/(a.off+h.def),h.off/(h.off+a.def)]];
        function fmt(x) { return (100*x).toFixed(1)+'%'; }
        detail.appendChild(S.kpis(metrics.map(function (row) {
          return {k:row[0],v:away.abbr+' '+fmt(row[1]),s:home.abbr+' '+fmt(row[2])};
        })));
        detail.appendChild(el('p','sub','Lower turnover rate is better. We divide turnovers by field goal attempts, 0.44 times free throw attempts and turnovers combined. Rebound share compares offensive boards with those plus opposing defensive boards. Both use player averages.'));
        box.appendChild(detail);
      }
    }
    box.appendChild(S.predictionKpis(d, one,
      '',
      projected ? [{ k: 'Within three points', v: pct(p.close_game_share, 0), s: 'Chance of a one possession finish' }] : []));

    // Model against the sportsbook consensus, for a game that is on the board.
    if (projected) {
      var marketBox = S.panel('Model vs market', null);
      marketBox.hidden = true;
      marketBox.appendChild(marketPanel(d, one, function () { marketBox.hidden = false; }));
      box.appendChild(marketBox);
    }

    var tabsBox = el('div', 'panel');
    var averages = projectedBoxPanel(d, one, app);
    var playedBox = playedBoxPanel(d, S.playedGame('nba', d), app);
    var panes = [
      { id: 'box', label: 'Box Score', when: !!playedBox, build: function (node) {
        node.appendChild(playedBox);
      } },
      { id: 'proj', label: 'Average Player Lines', when: !!averages, build: function (node) {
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
      { id: 'avail', label: 'Availability', build: function (node) { node.appendChild(availability(app, d)); } },
    ];
    // A section with no data behind it is not offered.
    panes = panes.filter(function (t) { return t.when !== false; });
    S.tabs(tabsBox, panes);
    box.appendChild(tabsBox);
  }

  /* ---------- boot --------------------------------------------------------- */

  /* LAST_MATCHUP_20261210: one tap back to the visitor's last matchup. Kept in
     this browser only. It selects the two teams and never starts a run. */
  function lastMatchup() {
    var KEY = 'tmrSimLast:nba';
    var read = function () {
      var q = new URLSearchParams(window.location.search);
      var a = q.get('away'), h = q.get('home');
      return /^[a-z0-9-]{2,30}$/i.test(a || '') && /^[a-z0-9-]{2,30}$/i.test(h || '') ? { a: a, h: h } : null;
    };
    var save = function () {
      var m = read();
      if (m) try { window.localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) { /* storage off */ }
    };
    window.addEventListener('pagehide', save);
    var setup = document.getElementById('setup');
    var last = null;
    try { last = JSON.parse(window.localStorage.getItem(KEY)); } catch (e) { /* storage off */ }
    if (!setup || read() || !last || !last.a || !last.h) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Last matchup: ' + String(last.a).toUpperCase() + ' at ' + String(last.h).toUpperCase();
    b.style.cssText = 'display:block;margin:0 auto 12px;min-height:40px;padding:8px 14px;border-radius:8px;'
      + 'border:1px solid currentColor;background:transparent;color:inherit;font:600 14px/1.2 inherit;cursor:pointer';
    b.addEventListener('click', function () {
      window.location.assign(window.location.pathname + '?away=' + encodeURIComponent(last.a) + '&home=' + encodeURIComponent(last.h));
    });
    setup.insertBefore(b, setup.firstChild);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var app = new S.SimApp({
      sport: 'nba',
      homeVenueLabel: 'Home court',
      render: render,
      preview: preview,
      prerunChips: function (away, home) {
        return [
          { label: away.abbr + ' net rating', value: S.signed(away.season.netRating) },
          { label: home.abbr + ' net rating', value: S.signed(home.season.netRating) },
          { label: 'Pace', value: n1((away.season.pace + home.season.pace) / 2) },
          { label: 'Rotation', value: away.rotation.length + ' v ' + home.rotation.length + ' players' },
        ];
      },
    });
    app.mount();
    window.TMRNbaSim = app;
    lastMatchup();
    syncAccuracyCopy(app);
  });
}());
