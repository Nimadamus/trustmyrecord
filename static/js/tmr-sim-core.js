/* tmr-sim-core.js -- the shared front end behind the NBA and NHL simulators.
 *
 * It owns everything that is not a sport: talking to the public API, the team
 * selectors, the simulation-count and venue controls, the loading and error
 * states, the Simulate Again button, and the table and chart primitives.
 *
 * Each sport supplies a small adapter (see nba-simulator-app.js and
 * nhl-simulator-app.js) that says what its extra controls are and how to render
 * its own result. Nothing basketball or hockey specific lives in this file.
 *
 * SEED POLICY, mirrored from the API: a run with no seed is a NEW simulation and
 * the API answers it with a fresh random seed. Simulate Again therefore sends no
 * seed at all rather than reusing the last one, which is what stops the button
 * replaying one frozen game. The seed that was actually used comes back in
 * meta.seed and is put in the URL so a result can be shared and reproduced.
 */
(function (global) {
  'use strict';

  // The production API host. `window.TMR_SIM_API_HOST` overrides it so the
  // end-to-end test can drive the real page against a local backend; nothing in
  // the shipped pages sets it.
  var API_HOST = global.TMR_SIM_API_HOST || 'https://api.trustmyrecord.com';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function pct(v, digits) {
    if (v == null || isNaN(v)) return '--';
    return (v * 100).toFixed(digits == null ? 1 : digits) + '%';
  }

  function signed(v, digits) {
    var n = Number(v);
    if (isNaN(n)) return '--';
    var s = n.toFixed(digits == null ? 1 : digits);
    return n > 0 ? '+' + s : s;
  }

  /* ---------------------------------------------------------------------- */

  function SimApp(cfg) {
    this.cfg = cfg;
    this.sport = cfg.sport;
    this.base = API_HOST + '/api/' + cfg.sport + '/public';
    this.teams = [];
    this.byRef = {};
    this.state = { sims: 10000, venue: 'home', away: null, home: null };
    // WHO IS NOT PLAYING, as a question the visitor asked rather than a fact the
    // feed reported. Ids only, one list per side; the API already accepts them
    // and already recomputes the whole projection around them.
    this.scenario = { home: [], away: [] };
    // MINUTE CAPS, keyed by player id. A man on a restriction is not out; the
    // route has taken these as long as it has taken the out list, and nothing
    // on the page could set one.
    this.minutes = { home: {}, away: {} };
    this.lastResult = null;
    this.pendingSeed = null;   // a shared link's seed, used by the first Run press
    this.running = false;
  }

  SimApp.prototype.api = function (path, retried) {
    // SIM_ATTRIBUTION_20261001: a signed-in visitor's simulations carry their
    // token so the run archive credits them (attribution only). Other reads
    // stay simple requests with no preflight.
    var headers = { Accept: 'application/json' };
    try {
      var tok = /^\/simulate/.test(path) && window.api && window.api.token;
      if (tok) headers.Authorization = 'Bearer ' + tok;
    } catch (e) { /* anonymous */ }
    // SIM_TIMEOUT_20261226: a request that stalls used to leave the page on
    // "Simulating the game" for as long as the browser allowed. Give up after
    // 20 seconds with a retry, and when the server says every slot is taken,
    // wait a moment and ask once more before showing anything.
    var self = this;
    var isRun = /^\/simulate/.test(path);
    var ctl = global.AbortController ? new global.AbortController() : null;
    var timedOut = false;
    var timer = ctl ? global.setTimeout(function () { timedOut = true; ctl.abort(); }, 20000) : null;
    var opts = { headers: headers };
    if (ctl) opts.signal = ctl.signal;
    return fetch(this.base + path, opts)
      .then(function (r) {
        return r.json().then(function (body) {
          if (!r.ok) {
            var e = new Error(body && body.message ? body.message : 'Request failed');
            e.code = body && body.error;
            e.status = r.status;
            throw e;
          }
          return body;
        });
      })
      .then(function (body) {
        global.clearTimeout(timer);
        return body;
      }, function (e) {
        global.clearTimeout(timer);
        if (isRun && !retried && e && e.code === 'sim_busy') {
          return new Promise(function (go) { global.setTimeout(go, 1500); })
            .then(function () { return self.api(path, true); });
        }
        // An aborted fetch carries a numeric legacy code, so this comes first.
        var err = new Error(timedOut
          ? 'That took too long, so we stopped waiting. Please try again.'
          : 'Network error. Please try again.');
        if (timedOut) { err.code = 'timeout'; throw err; }
        if (e && e.code) throw e;
        err.code = 'network';
        throw err;
      });
  };

  SimApp.prototype.mount = function () {
    var self = this;
    this.nodes = {
      setup: $('#setup'),
      away: $('#awayTeam'),
      home: $('#homeTeam'),
      simSeg: $('#simSeg'),
      venueSeg: $('#venueSeg'),
      extras: $('#extraControls'),
      run: $('#runBtn'),
      swap: $('#swapBtn'),
      result: $('#result'),
      prerun: $('#prerun'),
      modebar: $('#modebar'),
      schedulePane: $('#schedulePane'),
      customPane: $('#customPane'),
      games: $('#games'),
      slateLabel: $('#slateLabel'),
      datePicker: $('#slateDate'),
    };

    this.buildSegments();
    this.buildModes();
    this.buildMethodology();
    this.loadAccuracy();
    if (this.nodes.swap) {
      this.nodes.swap.addEventListener('click', function () { self.swap(); });
    }
    this.nodes.run.addEventListener('click', function () {
      var seed = self.takePendingSeed();
      self.run(seed ? { fresh: true, seed: seed } : { fresh: true });
    });

    this.loadTeams();
  };

  /* SIM_UX_20261030 (#5): a failed teams request used to leave "Network error"
     with no way back and an empty slate panel. It now says what failed, keeps the
     slate panel honest, and offers Try again without a reload. */
  SimApp.prototype.loadTeams = function () {
    var self = this;
    this.setState('loading', 'Loading teams');
    if (this.nodes.games && !(this.teams && this.teams.length)) {
      this.nodes.games.innerHTML = '';
      this.nodes.games.appendChild(el('div', 'state', 'Loading the schedule'));
    }
    this.api('/teams').then(function (d) {
      self.teams = (d && Array.isArray(d.teams)) ? d.teams : [];
      self.teams.forEach(function (t) { self.byRef[t.ref] = t; });
      self.fillSelectors();
      self.setState('idle');
      if (self.cfg.onTeamsLoaded) self.cfg.onTeamsLoaded(self);
      self.renderPrerun();
      // The slate is a second, independent request. It must never delay or block
      // the simulator, so it is fired after the page is already usable and every
      // failure path is swallowed into a fallback message.
      self.loadSchedule();
      self.applyUrl();
    }).catch(function (e) {
      self.setState('error', 'Could not load the teams' + (e && e.code === 'network' ? ': the connection failed.' : '.') + ' Nothing was simulated.',
        function () { self.loadTeams(); });
      if (self.nodes.games) {
        self.nodes.games.innerHTML = '';
        self.nodes.games.appendChild(el('div', 'unavail', 'Upcoming games load once the teams load.'));
      }
    });
  };

  /**
   * Wire up the simulation-count and venue controls.
   *
   * The buttons are SERVED IN THE HTML, not created here. Building them in
   * JavaScript grew the setup panel after first paint and pushed everything
   * below it down the page, which measured a cumulative layout shift of 0.8 on
   * a phone: four times Google's "poor" threshold, on the two pages the whole
   * project exists to rank. They are static markup now and this only binds
   * behaviour to them.
   */
  SimApp.prototype.buildSegments = function () {
    var self = this;

    var bind = function (host, read, after) {
      $$('button', host).forEach(function (b) {
        b.addEventListener('click', function () {
          read(b);
          $$('button', host).forEach(function (x) { x.classList.remove('on'); });
          b.classList.add('on');
          if (after) after();
        });
      });
    };

    bind(this.nodes.simSeg, function (b) {
      var n = parseInt(b.getAttribute('data-sims'), 10);
      if (n) self.state.sims = n;
    });
    bind(this.nodes.venueSeg, function (b) {
      self.state.venue = b.getAttribute('data-venue') || 'home';
    }, function () { self.renderPrerun(); });

    // Whatever the markup marks as selected is the starting state.
    var onCount = $('button.on', this.nodes.simSeg);
    if (onCount) this.state.sims = parseInt(onCount.getAttribute('data-sims'), 10) || this.state.sims;
    var onVenue = $('button.on', this.nodes.venueSeg);
    if (onVenue) this.state.venue = onVenue.getAttribute('data-venue') || this.state.venue;
  };

  /**
   * The two modes: a real slate, and any two teams. The MLB and NFL simulators
   * both open on a real slate, because the question most visitors arrive with is
   * "what does the model make of tonight's game", not "what if these two played".
   */
  SimApp.prototype.buildModes = function () {
    var self = this;
    if (!this.nodes.modebar) return;
    $$('button', this.nodes.modebar).forEach(function (b) {
      b.addEventListener('click', function () {
        self.setMode(b.getAttribute('data-mode'));
      });
    });
    if (this.nodes.datePicker) {
      this.nodes.datePicker.addEventListener('change', function () {
        self.loadSchedule(self.nodes.datePicker.value || null);
      });
    }
    var on = $('button.on', this.nodes.modebar);
    this.setMode(on ? on.getAttribute('data-mode') : 'schedule');
  };

  /**
   * The methodology endpoint existed and nothing on the page ever called it.
   * The footer link now expands it in place, so the model's own account of what
   * it does is one click away instead of only in the API.
   */
  SimApp.prototype.buildMethodology = function () {
    var self = this;
    var link = $('#methodLink');
    var host = $('#methodBody');
    if (!link || !host) return;
    var loaded = false;
    link.addEventListener('click', function (e) {
      e.preventDefault();
      var open = !host.hidden;
      host.hidden = open;
      link.setAttribute('aria-expanded', String(!open));
      if (open || loaded) return;
      host.innerHTML = '';
      host.appendChild(el('div', 'state', 'Loading'));
      self.api('/methodology').then(function (d) {
        loaded = true;
        host.innerHTML = '';
        host.appendChild(el('div', 'sechead', d.title));
        (d.sections || []).forEach(function (sec) {
          var block = el('div', 'notecard');
          var body = el('div');
          body.appendChild(el('b', '', sec.h + ': '));
          body.appendChild(document.createTextNode(sec.p));
          block.appendChild(body);
          host.appendChild(block);
        });
        if (d.model_version) host.appendChild(el('div', 'dim', 'Model ' + d.model_version));
        host.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }).catch(function () {
        host.innerHTML = '';
        host.appendChild(el('div', 'err', 'The methodology could not be loaded right now.'));
      });
    });
  };

  /**
   * How well the model has actually done, measured on completed seasons.
   *
   * Every other simulator on the site describes itself as calibrated. This one
   * shows the number, including the reliability curve, and including the fact
   * that hockey is barely better than picking the home team. A projection that
   * will not publish its own error rate is asking to be taken on faith.
   */
  SimApp.prototype.loadAccuracy = function () {
    var self = this;
    var host = $('#accuracyBody');
    if (!host) return;
    this.api('/accuracy').then(function (d) {
      self.accuracy = d;
      host.innerHTML = '';
      var c = d.combined;

      /* ACCURACY_REPORT_20261007: where the API carries a season-by-season
         report, it leads, and the market sits beside the model on the same
         games. The pooled four-season figures it replaces flattered the latest
         season, so they are not shown when the report is there. */
      if (d.report && d.report.by_season && d.report.by_season.length) {
        var R = d.report;
        var tbl = el('table', 'acc-report');
        var head = el('tr');
        ['Season', 'Games', 'Winner called', 'Always home', 'Brier', 'Log loss', 'Goal margin error'].forEach(function (h) { head.appendChild(el('th', '', h)); });
        tbl.appendChild(head);
        R.by_season.forEach(function (s) {
          var tr = el('tr');
          [s.label + ' (' + s.from + ' to ' + s.to + ')', s.games.toLocaleString(), pct(s.winner_accuracy, 1),
            pct(s.always_home_accuracy, 1), s.brier.toFixed(4), s.log_loss.toFixed(4), s.margin_mae.toFixed(2)]
            .forEach(function (v, i) { tr.appendChild(el(i ? 'td' : 'th', '', v)); });
          tbl.appendChild(tr);
        });
        var wrapT = el('div', 'acc-scroll');
        wrapT.appendChild(tbl);
        host.appendChild(wrapT);
        host.appendChild(el('p', 'dim', 'Brier is the squared error of the stated probability: 0.2500 is a coin flip and lower is better. '
          + R.method));
        var mk = null;
        R.by_season.forEach(function (s) { if (s.market) mk = { s: s, m: s.market }; });
        if (mk) {
          var m = mk.m;
          var inside = m.brier_gap_95[0] < 0 && m.brier_gap_95[1] > 0;
          host.appendChild(kpis([
            { k: 'Model, ' + mk.s.label, v: m.model_brier.toFixed(4), s: 'Brier on ' + m.games.toLocaleString() + ' games with a price' },
            { k: 'Market, same games', v: m.market_brier.toFixed(4), s: 'Moneyline with the vig removed' },
            { k: 'Model minus market', v: (m.brier_gap_model_minus_market >= 0 ? '+' : '') + m.brier_gap_model_minus_market.toFixed(4),
              s: '95% range ' + m.brier_gap_95[0].toFixed(4) + ' to ' + m.brier_gap_95[1].toFixed(4)
                + (inside ? ': not distinguishable from the market' : (m.brier_gap_model_minus_market > 0 ? ': the market was better' : ': the model was better')) },
            { k: 'Winner called', v: pct(m.model_accuracy, 1), s: 'Market ' + pct(m.market_accuracy, 1) + ' on the same games' },
          ]));
          host.appendChild(el('p', 'dim', 'Market source: ' + R.market_source + '.'));
        }
        if (!document.getElementById('acc-report-css')) {
          var st = document.createElement('style');
          st.id = 'acc-report-css';
          st.textContent = '.acc-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}.acc-report{width:100%;border-collapse:collapse;font-size:14px;min-width:620px}'
            + '.acc-report th,.acc-report td{padding:7px 8px;text-align:right;border-bottom:1px solid rgba(148,163,184,.18);white-space:nowrap}'
            + '.acc-report th:first-child{text-align:left}.acc-report tr:first-child th{background:transparent;font-weight:600}';
          document.head.appendChild(st);
        }
      } else host.appendChild(kpis([
        { k: 'Games measured', v: c.games.toLocaleString(),
          s: (d.seasons ? d.seasons.length + ' seasons, ' : '') + 'each projected before it was played' },
        { k: 'Winner called correctly', v: pct(c.accuracy, 1),
          s: 'Against ' + pct(c.baselineAccuracy, 1) + ' for always picking the home team' },
        { k: 'Calibration error', v: pct(c.calibrationError, 1),
          s: 'How far a stated probability is from the real rate' },
        { k: 'Margin error', v: c.marginMae.toFixed(2),
          s: 'Against ' + c.baselineMarginMae.toFixed(2) + ' for the league average' },
      ]));

      // The reliability curve: predicted probability against what happened.
      var pts = (d.calibration || []).slice()
        .sort(function (a, b) { return a.predicted - b.predicted; });
      if (pts.length > 2) {
        var W = 320;
        var H = 200;
        var pad = 26;
        var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img' });
        var ttl = svgEl('title', {});
        ttl.textContent = 'Predicted win probability against the rate that actually happened';
        svg.appendChild(ttl);
        var X = function (v) { return pad + v * (W - pad * 2); };
        var Y = function (v) { return (H - pad) - v * (H - pad * 2); };
        // Perfect calibration is the diagonal.
        svg.appendChild(svgEl('line', {
          x1: X(0), y1: Y(0), x2: X(1), y2: Y(1),
          stroke: '#5b6b82', 'stroke-dasharray': '4 4', 'stroke-width': '1',
        }));
        var path = pts.map(function (b, i) { return (i ? 'L' : 'M') + X(b.predicted).toFixed(1) + ' ' + Y(b.actual).toFixed(1); }).join(' ');
        svg.appendChild(svgEl('path', { d: path, fill: 'none', stroke: '#34d399', 'stroke-width': '2' }));
        pts.forEach(function (b) {
          var r = Math.max(2.5, Math.min(7, Math.sqrt(b.n) / 3));
          var dot = svgEl('circle', { cx: X(b.predicted).toFixed(1), cy: Y(b.actual).toFixed(1), r: r.toFixed(1), fill: '#34d399', opacity: '0.75' });
          var t = svgEl('title', {});
          t.textContent = 'said ' + pct(b.predicted, 0) + ', happened ' + pct(b.actual, 0) + ' over ' + b.n + ' games';
          dot.appendChild(t);
          svg.appendChild(dot);
        });
        [['0%', 0], ['50%', 0.5], ['100%', 1]].forEach(function (tk) {
          var t = svgEl('text', { x: X(tk[1]).toFixed(1), y: H - 8, 'text-anchor': 'middle', fill: '#5b6b82', 'font-size': '10' });
          t.textContent = tk[0];
          svg.appendChild(t);
        });
        // A lone chart card would stretch to the full panel width and stand a
        // 320-wide drawing up eight hundred pixels tall; the grid caps it the
        // same way it caps the distribution charts.
        var grid = el('div', 'chartgrid');
        grid.appendChild(chartCard('Reliability: what it said against what happened', svg,
          [{ color: '#34d399', label: 'Each point is a band of projections; the dashed line is perfect' }]));
        host.appendChild(grid);
      }

      if (d.byMaturity && d.byMaturity.length) {
        var mat = el('div');
        mat.appendChild(el('h3', '', 'What it is worth at each stage of a season'));
        mat.appendChild(table(
          [
            { h: 'Games the model had seen', fmt: function (r) { return r.stage; } },
            { h: 'Projections', fmt: function (r) { return r.games.toLocaleString(); } },
            { h: 'Winner called', fmt: function (r) { return pct(r.accuracy, 1); } },
            { h: 'Edge over the baseline', fmt: function (r) { return r.brierSkill.toFixed(3); } },
          ],
          d.byMaturity,
        ));
        mat.appendChild(el('div', 'disc',
          'Early in a season the model has little to go on and its projections are close to a coin '
          + 'flip. That is the honest state of it, not a defect, and it is why the number above is '
          + 'an average across the whole of a season rather than the best part of one.'));
        host.appendChild(mat);
      }

      var note = el('p', 'dim');
      note.textContent = d.method;
      host.appendChild(note);

      // THE UNTOUCHED-SEASON RESULT, published next to the flattering one.
      //
      // Everything above is walk-forward, but the model's settings were chosen
      // by looking at how they scored across all of these seasons, which makes
      // the figure a little kinder than the model deserves. This is the same
      // model with its settings frozen on the early seasons and scored once on
      // seasons nobody had looked at. It is the number to judge it by, and it is
      // shown with its interval because a skill of two percent on two thousand
      // games and one of sixteen are not the same claim.
      if (d.holdout && d.holdout.segments && d.holdout.segments.length) {
        var ho = el('div', 'panel');
        ho.appendChild(el('div', 'sechead', 'Held-out seasons: '
          + d.holdout.holdout_seasons.join(' and ')
          + ', never looked at while anything was tuned'));
        ho.appendChild(table([
          { h: 'On these games', fmt: function (r) { return r.segment; } },
          { h: 'Games', fmt: function (r) { return r.games.toLocaleString(); } },
          { h: 'Winner called', fmt: function (r) { return pct(r.accuracy, 1); } },
          { h: 'Skill over picking the home side',
            fmt: function (r) { return pct(r.brier_skill, 1); },
            title: 'Brier skill: how much of the achievable improvement it captured' },
          { h: '95% interval', fmt: function (r) {
            return pct(r.ci[0], 1) + ' to ' + pct(r.ci[1], 1);
          } },
          { h: 'Margin error', fmt: function (r) { return r.margin_mae.toFixed(2); } },
        ], d.holdout.segments));
        var beats = d.holdout.segments[0].ci[0] > 0;
        ho.appendChild(el('div', 'disc',
          d.holdout_method + ' On the held-out seasons the interval for every game '
          + (beats ? 'sits above zero, so the model is measurably better than picking the home side. '
                   : 'includes zero, so the model has NOT been shown to beat picking the home side. ')
          + 'Expected calibration error on those seasons was '
          + pct(d.holdout.expected_calibration_error, 2)
          + ': a stated seventy percent came in near seventy.'));
        host.appendChild(ho);
      }

      if (d.bySeason && d.bySeason.length) {
        var per = el('div', 'dim');
        per.textContent = 'By season: ' + d.bySeason.map(function (f) {
          return f.season + ' ' + pct(f.accuracy, 1) + ' (' + f.games + ' games)';
        }).join(', ') + '.';
        host.appendChild(per);
      }
    }).catch(function () {
      host.innerHTML = '';
      host.appendChild(el('p', 'dim', 'Measured accuracy is unavailable right now.'));
    });
  };

  SimApp.prototype.setMode = function (mode) {
    this.mode = mode;
    if (this.nodes.modebar) {
      $$('button', this.nodes.modebar).forEach(function (x) {
        x.classList.toggle('on', x.getAttribute('data-mode') === mode);
      });
    }
    if (this.nodes.schedulePane) this.nodes.schedulePane.hidden = mode !== 'schedule';
    if (this.nodes.customPane) this.nodes.customPane.hidden = mode !== 'custom';
  };

  var DAY_FMT = { weekday: 'short', month: 'short', day: 'numeric' };

  SimApp.prototype.loadSchedule = function (date) {
    var self = this;
    var host = this.nodes.games;
    if (!host) return Promise.resolve();
    host.innerHTML = '';
    host.appendChild(el('div', 'state', 'Loading the schedule'));

    return this.api('/schedule' + (date ? '?date=' + encodeURIComponent(date) : ''))
      .then(function (d) { self.renderSchedule(d); })
      .catch(function () {
        // A schedule outage costs a convenience, never the tool.
        host.innerHTML = '';
        var u = el('div', 'unavail',
          'The schedule is unavailable right now. Custom Matchup still works: pick any two teams. ');
        var rb = el('button', 'retry', 'Try again');
        rb.type = 'button';
        rb.style.cssText = 'font:inherit;font-weight:700;padding:4px 10px;border-radius:8px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer';
        rb.addEventListener('click', function () { self.loadSchedule(date); });
        u.appendChild(rb);
        host.appendChild(u);
        if (self.nodes.slateLabel) self.nodes.slateLabel.textContent = '';
      });
  };

  SimApp.prototype.renderSchedule = function (d) {
    var self = this;
    var host = this.nodes.games;
    host.innerHTML = '';
    this.slate = d;

    if (this.nodes.datePicker && d.date) this.nodes.datePicker.value = d.date;

    if (this.nodes.slateLabel) {
      var label = '';
      if (d.date) {
        var pretty = new Date(d.date + 'T12:00:00Z').toLocaleDateString(undefined, DAY_FMT);
        label = d.date === d.today ? 'Today, ' + pretty : pretty;
        if (d.showing_next_available) label = 'Next games: ' + pretty;
      }
      this.nodes.slateLabel.textContent = label;
    }

    if (!d.games || !d.games.length) {
      host.appendChild(el('div', 'state', d.degraded
        ? 'The schedule is unavailable right now. Custom Matchup still works.'
        : 'No games on this date. Pick another date, or build a custom matchup.'));
      return;
    }

    d.games.forEach(function (g) {
      var card = el('div', 'game');
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', 'Simulate ' + g.away.name + ' at ' + g.home.name);

      [['away', g.away], ['home', g.home]].forEach(function (pair) {
        var row = el('div', 'g-row');
        var team = el('div', 'team');
        team.appendChild(crest(pair[1], 26));
        team.appendChild(el('div', 'nm', pair[1].name));
        row.appendChild(team);
        if (g.completed && g.final) row.appendChild(el('div', 'mono', String(g.final[pair[0]])));
        else row.appendChild(el('div', 'dim', pair[0]));
        card.appendChild(row);
      });

      var meta = el('div', 'g-meta');
      var when = g.startsAt
        ? new Date(g.startsAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
        : '';
      var bits = [when, g.broadcast];
      if (g.seasonType && g.seasonType !== 'regular-season') bits.push(g.seasonType.replace(/-/g, ' '));
      meta.appendChild(el('span', '', bits.filter(Boolean).join(' \u00b7 ')));
      meta.appendChild(el('span', 'st ' + (g.state === 'post' ? 'final' : (g.state === 'in' ? 'live' : 'upcoming')),
        g.state === 'post' ? 'Final' : (g.state === 'in' ? (g.statusDetail || 'Live') : 'Simulate')));
      card.appendChild(meta);

      var pick = function () {
        $$('.game', host).forEach(function (x) { x.classList.remove('sel'); });
        card.classList.add('sel');
        self.nodes.away.value = g.away.ref;
        self.nodes.home.value = g.home.ref;
        self.state.away = g.away.ref;
        self.state.home = g.home.ref;
        self.state.venue = g.neutralSite ? 'neutral' : 'home';
        $$('button', self.nodes.venueSeg).forEach(function (x) {
          x.classList.toggle('on', x.getAttribute('data-venue') === self.state.venue);
        });
        self.clearScenario();
        if (self.cfg.onMatchupChanged) self.cfg.onMatchupChanged(self);
        self.renderPrerun();
        self.run({ fresh: true });
        // On a phone the result lands below the fold; without this a tap looks
        // like nothing happened.
        if (self.nodes.result && self.nodes.result.scrollIntoView) {
          self.nodes.result.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      };
      card.addEventListener('click', pick);
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); }
      });
      host.appendChild(card);
    });
  };

  SimApp.prototype.fillSelectors = function () {
    var self = this;
    [this.nodes.away, this.nodes.home].forEach(function (sel) {
      sel.innerHTML = '';
      var ph = el('option', '', 'Choose a team');
      ph.value = '';
      sel.appendChild(ph);
      self.teams.forEach(function (t) {
        var o = el('option', '', t.name);
        o.value = t.ref;
        sel.appendChild(o);
      });
      sel.addEventListener('change', function () {
        self.state.away = self.nodes.away.value || null;
        self.state.home = self.nodes.home.value || null;
        self.clearScenario();
        if (self.cfg.onMatchupChanged) self.cfg.onMatchupChanged(self);
        self.renderPrerun();
      });
    });
  };

  /** Deep link: /nba-simulator/?away=<abbr>&home=<abbr>[&seed=N] */
  SimApp.prototype.applyUrl = function () {
    if (this.showSnapshot()) return;
    var q = new URLSearchParams(global.location.search);
    var away = q.get('away');
    var home = q.get('home');
    var self = this;
    var refFor = function (key) {
      if (!key) return null;
      var raw = String(key).trim().toLowerCase();
      var norm = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); };
      var nk = norm(raw);
      if (!nk) return null;
      var hit = self.teams.filter(function (t) {
        return String(t.abbr || '').toLowerCase() === raw
          || String(t.slug || '').toLowerCase() === raw
          || String(t.ref || '').toLowerCase() === raw;
      })[0];
      if (!hit) {
        hit = self.teams.filter(function (t) {
          var full = norm(t.name);
          var common = norm(t.common || t.nickname || '');
          var last = norm(String(t.name || '').split(' ').pop());
          return (full && full === nk)
            || (common && common === nk)
            || (last && last === nk)
            || (full && nk.length >= 4 && full.indexOf(nk) !== -1);
        })[0];
      }
      return hit ? hit.ref : null;
    };
    var a = refFor(away);
    var h = refFor(home);
    if (a) { this.nodes.away.value = a; this.state.away = a; }
    if (h) { this.nodes.home.value = h; this.state.home = h; }
    if (q.get('venue') === 'neutral') {
      this.state.venue = 'neutral';
      $$('button', this.nodes.venueSeg).forEach(function (x, i) { x.classList.toggle('on', i === 1); });
    }
    var seed = parseInt(q.get('seed'), 10);
    if (a && h && a !== h) {
      // A deep link is a request for that specific matchup, so open on the pane
      // that shows it selected rather than on a slate nobody asked for.
      this.setMode('custom');
      this.clearScenario();
      if (this.cfg.onMatchupChanged) this.cfg.onMatchupChanged(this);
      this.renderPrerun();
      // DEEP_LINK_NO_AUTORUN_20261030: a link only SELECTS the matchup. It used
      // to run it on page load, which spent a visitor's free run (or a member's
      // daily run / TMR) before they pressed anything, including on a reload of
      // their own result URL. A seed in the link is kept and used by the first
      // Run press on that same matchup, so a shared result still reproduces.
      // SIM_FRESH_EVERY_RUN_20261121 (Nima: "different results every time ... never duplicates").
      // Every run writes its seed into the address bar, so reopening or reloading the page
      // and pressing Run replayed the visitor's own last game. Only a link made by Share
      // (it carries shared=1) replays; everything else is a new game.
      this.pendingSeed = isFinite(seed) && seed > 0 && q.get('shared') === '1' ? { seed: seed, away: a, home: h } : null;
      // SIM_RESULT_KEEP_20261106: the link carries everything that shapes the run,
      // so a shared seed replays the same game instead of a different count.
      var sims = parseInt(q.get('sims'), 10);
      if (isFinite(sims) && sims > 0 && this.nodes.simSeg) {
        var pick = $('button[data-sims="' + sims + '"]', this.nodes.simSeg);
        if (pick) {
          $$('button', this.nodes.simSeg).forEach(function (x) { x.classList.remove('on'); });
          pick.classList.add('on');
          this.state.sims = sims;
        }
      }
      var list = function (k) { return String(q.get(k) || '').split(',').filter(Boolean); };
      this.scenario = { home: list('homeOut'), away: list('awayOut') };
      if (!this.restoreResult() && this.pendingSeed) {
        // SIM_SHARE_FULLPAGE_20261206 (Nima: "i want the share link to go to the page and show all
        // stats and details"): a Share link replays its exact game on arrival. Same seed, same
        // teams, so it is the sender's game, not a new one; it is not a fresh run for the meter.
        var autoSeed = this.takePendingSeed(), appSelf = this;
        if (autoSeed) global.setTimeout(function () { appSelf.run({ fresh: true, seed: autoSeed, replay: true }); }, 0);
        if (autoSeed && global.TMRSimShare && global.TMRSimShare.verifyReplay) global.TMRSimShare.verifyReplay(function () { return appSelf.lastResult && global.TMRSimShare.openLeague(appSelf, true); });
      }
    }
  };

  /** The settings as they stand, copied, so a later change on the page never alters a finished run. */
  SimApp.prototype.setup = function () {
    return JSON.parse(JSON.stringify({ venue: this.state.venue, sims: this.state.sims, scenario: this.scenario, minutes: this.minutes }));
  };

  /** SIM_SHARE_SHORTLINK_20261206: everything a short link needs to show this result again. */
  SimApp.prototype.snapshot = function () {
    if (this.opened && this.opened.d === this.lastResult) return this.opened;
    var m = this.lastResult && this.lastResult.matchup;
    if (!m) return null;
    var ran = this.ranWith || this.setup();
    return {
      d: this.lastResult, away: m.away.abbr, home: m.home.abbr, venue: ran.venue, sims: ran.sims,
      scenario: ran.scenario, minutes: ran.minutes,
    };
  };

  /** A short link (/s/<id>) serves this page with the saved result in it. Nothing is run. */
  SimApp.prototype.showSnapshot = function () {
    var snap = global.__TMR_SNAPSHOT__;
    var st = snap && snap.card && snap.card.sport === this.sport && snap.state;
    if (!st || !st.d || !/^\/s\//.test(global.location.pathname)) return false;
    var self = this;
    var refOf = function (abbr) { var t = self.teams.filter(function (x) { return x.abbr === abbr; })[0]; return t ? t.ref : null; };
    var a = refOf(st.away);
    var h = refOf(st.home);
    if (a) { this.nodes.away.value = a; this.state.away = a; }
    if (h) { this.nodes.home.value = h; this.state.home = h; }
    if (st.venue === 'neutral') {
      this.state.venue = 'neutral';
      $$('button', this.nodes.venueSeg).forEach(function (x, i) { x.classList.toggle('on', i === 1); });
    }
    var pick = this.nodes.simSeg && $('button[data-sims="' + Number(st.sims) + '"]', this.nodes.simSeg);
    if (pick) {
      $$('button', this.nodes.simSeg).forEach(function (x) { x.classList.remove('on'); });
      pick.classList.add('on');
      this.state.sims = Number(st.sims);
    }
    this.setMode('custom');
    this.clearScenario();
    if (this.cfg.onMatchupChanged) this.cfg.onMatchupChanged(this);
    this.renderPrerun();
    var sc = st.scenario || {}, mn = st.minutes || {};
    this.scenario = { home: (sc.home || []).slice(), away: (sc.away || []).slice() };
    this.minutes = { home: Object.assign({}, mn.home), away: Object.assign({}, mn.away) };
    this.opened = st;
    this.lastResult = st.d;
    this.render(st.d);
    return true;
  };

  /** The last result of this tab, so a refresh or Back never costs another run. */
  SimApp.prototype.resultKey = function () { return 'tmr_sim_last_' + this.sport; };

  SimApp.prototype.saveResult = function (t, d) {
    try {
      global.sessionStorage.setItem(this.resultKey(), JSON.stringify({
        away: t.away.ref, home: t.home.ref, seed: d && d.meta && d.meta.seed, d: d, ran: this.ranWith,
      }));
    } catch (e) { /* too large or blocked: the page still works, it just cannot restore */ }
  };

  /**
   * SAVED_SIMS_NBA_NHL_20261111. A signed in member's run is written to the same
   * owner scoped history the MLB and NFL simulators use, so it shows on
   * /sports-simulators/saved/. One save per run: the seed identifies a run, and
   * a reload or a shared link replaying that seed is not saved again. A single
   * game run (one simulation) is not a result worth keeping and is skipped.
   */
  SimApp.prototype.saveToHistory = function (t, d, ran, params) {
    try {
      var F = global.SIM_GATE_FLAGS || {};
      if (F.autoSave === false) return;
      if (!global.TMRSimGate || !global.TMRSimGate.isLoggedIn || !global.TMRSimGate.isLoggedIn()) return;
      if (!global.api || typeof global.api.request !== 'function') return;
      if (!d || !d.result || !d.result.final || !d.meta || !d.matchup) return;
      if (!(d.meta.simulations >= 100)) return;
      var seed = d.meta.seed;
      var custom = {};
      ['homeGoalie', 'awayGoalie', 'homeMinutes', 'awayMinutes'].forEach(function (key) {
        if (params.get(key)) custom[key] = params.get(key);
      });
      var market = d.projection && d.projection.betting && d.projection.betting.market;
      var snapshot = {
        engine: d.engine_version || null, model: d.model_version || null,
        built: d.meta.data_built_at || null, event: market && market.game_id || null,
        start: market && market.commence_time || null, custom: custom
      };
      var sig = JSON.stringify([this.sport, t.away.abbr, t.home.abbr, seed, d.meta.simulations,
        ran.venue, ran.scenario.home, ran.scenario.away, snapshot, d.archive_uid || null]);
      var KEY = 'tmr_sim_saved_sig_' + this.sport;
      try { if (global.sessionStorage.getItem(KEY) === sig) return; } catch (e) { /* no storage: save */ }
      if (this._lastSavedSig === sig) return;
      var self = this;
      this._lastSavedSig = sig;
      var p = d.projection || {}, wp = p.win_probability || {}, ps = p.projected_score || null;
      var mh = d.matchup.home || {}, ma = d.matchup.away || {};
      var one = ps ? onePrediction(this.sport, d) : null;
      var homeFav = one && one.winner ? one.winner === 'home' : wp.home >= wp.away;
      var top = Math.max(wp.home || 0, wp.away || 0);
      var ls = d.result.line_score || {};
      var summarized = {
        awayTeam: ma.name || t.away.abbr, homeTeam: mh.name || t.home.abbr,
        awayAbbr: ma.abbr || t.away.abbr, homeAbbr: mh.abbr || t.home.abbr,
        awayLogo: ma.logo || null, homeLogo: mh.logo || null,
        // SIM_EVERY_RUN_NEW_GAME_20261227: the score the page shows is the game this run played. The average stays beside it.
        scoreKind: 'simulated',
        awayScore: String(d.result.final.away), homeScore: String(d.result.final.home),
        simulatedAwayScore: String(d.result.final.away), simulatedHomeScore: String(d.result.final.home),
        simulatedOt: !!(ls.overtime_periods > 0 || (d.result.decided_in && d.result.decided_in !== 'regulation')),
        projectedAwayScore: ps ? String(ps.away) : null, projectedHomeScore: ps ? String(ps.home) : null,
        winner: homeFav ? (mh.name || t.home.abbr) : (ma.name || t.away.abbr),
        winProbability: one && one.win && one.winner ? one.win[one.winner] + '%' : top ? (top * 100).toFixed(1) + '%' : null,
        simulations: d.meta.simulations, seed: seed,
        dataFreshness: d.meta.data_freshness || null,
        venue: ran.venue === 'neutral' ? 'Neutral site' : null,
        scenario: (ran.scenario.home.length || ran.scenario.away.length) ? 'Players sat out' : null,
      };
      var inputs = {
        sport: this.sport, away: t.away.abbr, home: t.home.abbr, sims: d.meta.simulations, seed: seed,
        snapshot: snapshot, venue: ran.venue || null, homeOut: ran.scenario.home.slice(), awayOut: ran.scenario.away.slice(),
        url: global.location.pathname + global.location.search,
      };
      var type = this.sport + '_game';
      global.api.request('/mlb-simulator-save', { method: 'POST', body: {
        name: summarized.awayTeam + ' @ ' + summarized.homeTeam, simulation_type: type,
        input_parameters: inputs, summarized_result: summarized,
      } }).then(function () {
        try { global.sessionStorage.setItem(KEY, sig); } catch (e) { /* fine */ }
        try { if (global.TMRSimGate.track) global.TMRSimGate.track('simulator_result_auto_saved', { simulation_type: type }); } catch (e) { /* fine */ }
      }).catch(function () {
        if (self._lastSavedSig === sig) self._lastSavedSig = null;
      });
    } catch (e) { /* never let a save break a result */ }
  };

  SimApp.prototype.restoreResult = function () {
    var saved = null;
    try { saved = JSON.parse(global.sessionStorage.getItem(this.resultKey()) || 'null'); } catch (e) { return false; }
    var seed = parseInt(new URLSearchParams(global.location.search).get('seed'), 10);
    if (!saved || !saved.d || saved.seed !== seed
      || saved.away !== this.state.away || saved.home !== this.state.home) return false;
    try {
      this.lastResult = saved.d;
      this.ranWith = saved.ran || null;
      // SIM_SHARE_20261114: a restored game gets its box score link back too (after the archive script has loaded).
      (function (uid) { if (uid) global.setTimeout(function () { try { if (global.TMRSimArchive) global.TMRSimArchive.primeShare(uid); } catch (e) { /* the seed link stays */ } }, 1200); })(saved.d.archive_uid);
      this.pendingSeed = null;
      this.render(saved.d);
      return true;
    } catch (e) {
      this.lastResult = null;
      return false;
    }
  };

  /** The seed a shared link carried, once, if the matchup is still the linked one. */
  SimApp.prototype.takePendingSeed = function () {
    var p = this.pendingSeed;
    this.pendingSeed = null;
    if (!p || p.away !== this.state.away || p.home !== this.state.home) return null;
    return p.seed;
  };

  SimApp.prototype.swap = function () {
    var a = this.nodes.away.value;
    this.nodes.away.value = this.nodes.home.value;
    this.nodes.home.value = a;
    this.state.away = this.nodes.away.value || null;
    this.state.home = this.nodes.home.value || null;
    this.clearScenario();
    if (this.cfg.onMatchupChanged) this.cfg.onMatchupChanged(this);
    this.renderPrerun();
  };

  /**
   * Ask the same game again with somebody held out.
   *
   * The seed is carried over deliberately. A visitor toggling a player is asking
   * what changes, and re-drawing a different game underneath the question would
   * bury the answer in noise: same seed, same draw, and the only thing that moved
   * is the thing they changed.
   */
  SimApp.prototype.toggleOut = function (side, id) {
    var list = this.scenario[side];
    var i = list.indexOf(String(id));
    if (i >= 0) list.splice(i, 1); else list.push(String(id));
    var seed = this.lastResult && this.lastResult.meta ? this.lastResult.meta.seed : null;
    this.run(seed ? { seed: seed } : {});
  };

  /** Put a player on a minutes restriction, or lift one. */
  SimApp.prototype.capMinutes = function (side, id, mins) {
    if (mins === null || mins === undefined || mins === '') delete this.minutes[side][String(id)];
    else this.minutes[side][String(id)] = mins;
    var seed = this.lastResult && this.lastResult.meta ? this.lastResult.meta.seed : null;
    this.run(seed ? { seed: seed } : {});
  };

  SimApp.prototype.clearScenario = function () {
    var had = this.scenario.home.length || this.scenario.away.length
      || Object.keys(this.minutes.home).length || Object.keys(this.minutes.away).length;
    this.scenario = { home: [], away: [] };
    this.minutes = { home: {}, away: {} };
    return !!had;
  };

  SimApp.prototype.currentTeams = function () {
    return { away: this.byRef[this.state.away] || null, home: this.byRef[this.state.home] || null };
  };

  SimApp.prototype.renderPrerun = function () {
    if (!this.nodes.prerun) return;
    var t = this.currentTeams();
    this.nodes.prerun.innerHTML = '';
    if (!t.away || !t.home) {
      this.nodes.prerun.appendChild(el('span', 'dim', 'Pick two teams to simulate.'));
      return;
    }
    if (t.away.ref === t.home.ref) {
      this.nodes.prerun.appendChild(el('span', 'dim', 'Pick two different teams.'));
      return;
    }
    var chips = this.cfg.prerunChips ? this.cfg.prerunChips(t.away, t.home, this.state) : [];
    chips.forEach(function (c) {
      var chip = el('span', 'chip');
      chip.innerHTML = esc(c.label) + ' <b>' + esc(c.value) + '</b>';
      this.nodes.prerun.appendChild(chip);
    }, this);
    // WHO IS EXPECTED TO PLAY, before anything is run: records, the projected
    // starters with their photos, and how old the data behind them is. Built
    // only from fields the teams feed already sent; an older feed without them
    // simply shows less.
    if (this.cfg.preview) {
      try {
        var pv = this.cfg.preview(this, t.away, t.home);
        if (pv) this.nodes.prerun.appendChild(pv);
      } catch (e) { /* the preview is a convenience, never a blocker */ }
    }
    var asOf = t.away.dataAsOf || t.home.dataAsOf;
    var age = ageText(asOf);
    if (age) {
      ensureStyle();
      var stale = (Date.now() - Date.parse(asOf)) / 3600000 > 36;
      this.nodes.prerun.appendChild(el('div', 'tsx-age' + (stale ? ' stale' : ''),
        'Rosters and stats ' + age + '.'));
    }
  };

  SimApp.prototype.setState = function (kind, message, retry) {
    var box = this.nodes.result;
    box.innerHTML = '';
    if (kind === 'idle') return;
    if (kind === 'loading') {
      var wrap = el('div', 'state');
      wrap.appendChild(el('div', 'spin'));
      wrap.appendChild(el('div', '', message || 'Simulating'));
      box.appendChild(wrap);
      return;
    }
    if (kind === 'error') {
      var e = el('div', 'err', message || 'Something went wrong.');
      e.setAttribute('role', 'alert');
      if (typeof retry === 'function') {
        var b = el('button', 'retry', 'Try again');
        b.type = 'button';
        b.style.cssText = 'margin-left:12px;font:inherit;font-weight:700;min-height:44px;padding:6px 16px;border-radius:9px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer';
        b.addEventListener('click', retry);
        e.appendChild(b);
      }
      box.appendChild(e);
    }
  };

  SimApp.prototype.run = function (opts) {
    var self = this;
    opts = opts || {};
    if (this.running) return;
    var t = this.currentTeams();
    if (!t.away || !t.home) { this.setState('error', 'Pick two teams first.'); return; }
    if (t.away.ref === t.home.ref) { this.setState('error', 'Pick two different teams.'); return; }

    var params = new URLSearchParams();
    params.set('home', t.home.ref);
    params.set('away', t.away.ref);
    params.set('sims', String(this.state.sims));
    if (this.state.venue === 'neutral') params.set('venue', 'neutral');
    // No seed means a NEW simulation. Only a shared or reloaded link pins one.
    if (opts.seed) params.set('seed', String(opts.seed));
    if (this.cfg.extraParams) {
      var extra = this.cfg.extraParams(this) || {};
      Object.keys(extra).forEach(function (k) { if (extra[k]) params.set(k, extra[k]); });
    }
    if (this.scenario.home.length) params.set('homeOut', this.scenario.home.join(','));
    if (this.scenario.away.length) params.set('awayOut', this.scenario.away.join(','));
    ['home', 'away'].forEach(function (side) {
      var caps = self.minutes[side];
      var keys = Object.keys(caps);
      if (!keys.length) return;
      params.set(side + 'Minutes', keys.map(function (k) { return k + ':' + caps[k]; }).join(','));
    });
    // PLAYER DISTRIBUTIONS ARE ALWAYS ASKED FOR.
    //
    // The API has served these all along and the page has had a tab ready for
    // them, but nothing ever set the parameter, so the tab showed "run a
    // simulation with them enabled" to a visitor who had just run one and had no
    // control to enable anything. A thousand replays cost a fraction of a second.
    //
    // Not in single-game mode: one simulation means one game, and quietly
    // replaying it a thousand times to fill a table would contradict the thing
    // the visitor selected.
    if (this.state.sims >= 100) params.set('props', '1000');

    var ran = this.setup();
    this.running = true;
    this.nodes.run.disabled = true;
    this.setState('loading', 'Simulating the game');

    this.api('/simulate?' + params.toString()).then(function (d) {
      var gotSeed = d && d.meta && d.meta.seed;
      self.seenSeeds = self.seenSeeds || {};
      if (!opts.seed && gotSeed && self.seenSeeds[gotSeed] && !opts._retried) {
        self.running = false;
        return self.run(Object.assign({}, opts, { _retried: true }));
      }
      if (gotSeed) self.seenSeeds[gotSeed] = true;
      self.lastResult = d;
      self.ranWith = ran;
      // SIM_SHARE_20261114: ask for this game's own box score link now, so the
      // Share button has it the moment it is pressed.
      try { if (d && d.archive_uid && global.TMRSimArchive) global.TMRSimArchive.primeShare(d.archive_uid); } catch (e) { /* the seed link stays */ }
      self.render(d);
      self.pushUrl(t, d);
      self.saveResult(t, d);
      self.saveToHistory(t, d, ran, params);
      if (global.TMRAnalytics && global.TMRAnalytics.track) {
        global.TMRAnalytics.track('simulator_result_viewed', {
          simulation_type: self.sport + '_game',
          simulations: d.meta && d.meta.simulations,
        });
      }
    }).catch(function (e) {
      self.setState('error', e.message || 'The simulation could not be run.', function () { self.run(opts); });
    }).then(function () {
      self.running = false;
      self.nodes.run.disabled = false;
    });
  };

  SimApp.prototype.pushUrl = function (t, d) {
    if (!global.history || !global.history.replaceState) return;
    var q = new URLSearchParams();
    q.set('away', t.away.abbr);
    q.set('home', t.home.abbr);
    if (this.state.venue === 'neutral') q.set('venue', 'neutral');
    if (d && d.meta && d.meta.seed) q.set('seed', String(d.meta.seed));
    if (Number(this.state.sims) !== 10000) q.set('sims', String(this.state.sims));
    if (this.scenario.home.length) q.set('homeOut', this.scenario.home.join(','));
    if (this.scenario.away.length) q.set('awayOut', this.scenario.away.join(','));
    global.history.replaceState(null, '', '/' + this.sport + '-simulator/?' + q.toString());
  };

  SimApp.prototype.render = function (d) {
    var self = this;
    var box = this.nodes.result;
    box.innerHTML = '';

    /**
     * WHAT CHANGED, at the top, because it is the reason the reader ran again.
     *
     * Shown only when a previous result was pinned and this one is a different
     * run of the same matchup. Both columns print the one prediction each result
     * makes, the same figures its scoreboard shows.
     */
    if (this.pinned && this.pinned.result && this.pinned.result !== d) {
      var cmp = whatChanged(this.sport, this.pinned.result, d);
      var wrap = el('div', 'panel changed');
      wrap.appendChild(el('h3', '', 'What changed'));
      wrap.appendChild(el('p', 'dim',
        'From ' + this.pinned.label + ' to ' + scenarioLabel({
          home: (this.scenario && this.scenario.home) || [],
          away: (this.scenario && this.scenario.away) || [],
          neutral: this.state && this.state.venue === 'neutral',
        }) + '.'));
      wrap.appendChild(table(
        [{ h: 'Measure', fmt: function (r) { return r.what; } },
          { h: 'Pinned', fmt: function (r) { return r.before; } },
          { h: 'This run', fmt: function (r) { return r.after; } },
          { h: 'Change', fmt: function (r) { return r.change; } }],
        cmp.rows,
      ));
      wrap.appendChild(el('p', cmp.meaningful ? 'note' : 'note warn', cmp.note));
      box.appendChild(wrap);
    }

    this.cfg.render(this, d, box);
    // SIM_LAB_20261226: What-If Lab. A saved result from a short link is a picture of a past run, so it gets none.
    if (global.TMRSimLab && !(this.opened && this.opened.d === d)) {
      try { global.TMRSimLab.mountCore(this, d, box); } catch (e) { /* the result stands on its own */ }
    }

    // THE SAME TWO ACTIONS, ONCE.
    //
    // A second pair of buttons used to sit at the foot of the result offering
    // "Simulate again" and "Copy link to this run" -- the same two things the
    // action bar at the top does under different names, which reads as four
    // actions that might behave differently rather than two that do not.
    // What is worth keeping from it is the seed, because that is the thing a
    // shared link turns out to be about.
    var foot = el('div', 'againrow');
    foot.appendChild(el('span', 'seednote',
      'Seed ' + (d.meta && d.meta.seed) + '. Share Results copies a link to this exact game.'));
    box.appendChild(foot);

    var disc = el('div', 'disc', 'Model projection, not betting advice.');
    box.appendChild(disc);
  };

  /* ---------- rendering primitives shared by both sports ---------------- */

  /**
   * The chance of clearing a line, read straight off the simulated distribution.
   *
   * Every stat published this way is a COUNT, so the engine ships the whole
   * shape -- how many of the replays ended on each value -- and any line at all
   * can then be answered exactly. No curve is fitted and nothing is interpolated
   * between the published percentiles: this counts replays, which is the same
   * thing the percentiles were counted from.
   *
   * A whole-number line can push, and that is reported rather than folded into
   * one side, because a bet on 20 when he scores exactly 20 is not a loss.
   */

  /* ----------------------------------------------------------------- what changed -- */

  function scenarioLabel(sc) {
    if (!sc) return 'current conditions';
    var bits = [];
    if (sc.home && sc.home.length) bits.push(sc.home.length + ' home out');
    if (sc.away && sc.away.length) bits.push(sc.away.length + ' away out');
    if (sc.homeMinutes) bits.push('home minutes capped');
    if (sc.awayMinutes) bits.push('away minutes capped');
    if (sc.neutral) bits.push('neutral site');
    return bits.length ? bits.join(', ') : 'current conditions';
  }

  /**
   * Compare two results of the same matchup: the one prediction each of them
   * makes, side by side. It never invents a cause.
   * @returns {{rows: Array, meaningful: boolean, note: string}}
   */
  function whatChanged(sport, a, b) {
    var rows = [];
    var A = onePrediction(sport, a);
    var B = onePrediction(sport, b);
    var abbr = b.matchup.home.abbr;
    var signed = function (v) { return (v > 0 ? '+' : '') + v; };
    var diff = function (x, y) { return signed(Number((y - x).toFixed(1))); };

    if (A.win && B.win) {
      rows.push({ what: abbr + ' win probability', before: A.win.home + '%', after: B.win.home + '%',
        change: signed(B.win.home - A.win.home) + ' pts' });
    }
    if (A.away != null && B.away != null) {
      rows.push({ what: 'Projected score', before: A.away + ' - ' + A.home, after: B.away + ' - ' + B.home,
        change: diff(A.away, B.away) + ' / ' + diff(A.home, B.home) });
    }
    if (A.spread && B.spread) {
      rows.push({ what: 'Model spread', before: A.spread, after: B.spread, change: A.spread === B.spread ? 'None' : 'Moved' });
    }
    if (A.total != null && B.total != null) {
      rows.push({ what: 'Projected total', before: A.total, after: B.total, change: diff(A.total, B.total) });
    }

    var wp = function (d) { return (d.projection && d.projection.win_probability && d.projection.win_probability.home) || 0; };
    var meaningful = Math.abs(wp(b) - wp(a)) > 1e-9;
    return { rows: rows, meaningful: meaningful, note: meaningful
      ? 'The change you made moved the projection.'
      : 'The change you made did not move the win probability.' };
  }

  function overUnder(dist, line) {
    if (!dist || !dist.counts || !dist.runs) return null;
    var over = 0;
    var under = 0;
    var push = 0;
    for (var i = 0; i < dist.counts.length; i += 1) {
      var v = dist.from + i;
      var c = dist.counts[i];
      if (v > line) over += c;
      else if (v < line) under += c;
      else push += c;
    }
    return {
      over: over / dist.runs,
      under: under / dist.runs,
      push: push / dist.runs,
      runs: dist.runs,
    };
  }

  /**
   * A number box for a line, stepping in halves because that is how lines are
   * written. Reports on every edit so the probabilities move as it is typed.
   */
  function lineInput(value, onChange) {
    var i = document.createElement('input');
    i.type = 'number';
    i.step = '0.5';
    i.min = '0';
    i.className = 'lineinput';
    i.value = String(value);
    i.setAttribute('aria-label', 'Line');
    i.addEventListener('input', function () {
      var v = parseFloat(i.value);
      if (Number.isFinite(v)) onChange(v);
    });
    return i;
  }

  /**
   * WHAT TO DO WITH A RESULT ONCE YOU HAVE ONE.
   *
   * Four actions, and each answers a question the previous version left the
   * visitor to solve by scrolling: play it again, pick different teams, send it
   * to somebody, put it on paper. Run Again deliberately drops the seed -- it is
   * a NEW run of the same matchup -- while the share link keeps it, because
   * those are opposite intentions and using one control for both made the seed
   * behaviour impossible to predict.
   */
  function clearSeed() {
    try {
      var u = new URL(global.location.href);
      if (!u.searchParams.has('seed') && !u.searchParams.has('shared')) return;
      u.searchParams.delete('seed'); u.searchParams.delete('shared');
      global.history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) { /* the run itself never sends a seed */ }
  }

  function actionBar(app, opts) {
    opts = opts || {};
    var bar = el('div', 'actionbar');
    var said = el('span', 'copied', '');
    said.setAttribute('aria-live', 'polite');

    var add = function (label, cls, fn, title) {
      var b = el('button', cls || '', label);
      b.type = 'button';
      if (title) b.title = title;
      b.addEventListener('click', fn);
      bar.appendChild(b);
      return b;
    };

    add('Play Another Game', 'primary', function () {
      // No seed: a brand new game of the same matchup.
      clearSeed();
      app.run({});
    }, 'Play this matchup again for a new score and box score');

    add('Change matchup', '', function () {
      var setup = $('#setup');
      if (setup) {
        setup.scrollIntoView({ behavior: 'smooth', block: 'start' });
        var away = $('#awayTeam');
        if (away) window.setTimeout(function () { away.focus(); }, 350);
      }
    }, 'Go back to the team pickers');

    add('Share Results', 'tmr-ss-launch', function () {
      try {
        if (global.TMRSimShare && app && app.lastResult && global.TMRSimShare.openLeague(app)) return;
      } catch (e) { /* the link copy below still works */ }
      var url = global.location.href;
      try { var su = new URL(url); if (su.searchParams.get('seed')) { su.searchParams.set('shared', '1'); url = su.toString(); } } catch (e) { /* plain link */ }
      var boxScore = false;
      // SIM_SHARE_20261114: share this game's own archived box score page. It
      // unfurls as the game's scoreboard; the simulator URL unfurls as an advert
      // for the simulator. Without it (archive off, row not landed) the seed
      // link is shared exactly as before.
      try {
        var r = app && app.lastResult;
        var own = r && r.archive_uid && global.TMRSimArchive && global.TMRSimArchive.shareUrlFor(r.archive_uid);
        // SIM_SHARE_FULLPAGE_20261206: the seed link replays the whole simulator page (all stats); keep the box score page only when there is no seed link.
        if (own && !(new URL(url).searchParams.get('seed'))) { url = own; boxScore = true; }
        else if (r && r.archive_uid && global.TMRSimArchive) global.TMRSimArchive.primeShare(r.archive_uid);
      } catch (e) { /* the seed link stays */ }
      var done = function () {
        said.textContent = boxScore ? 'Link copied. It opens this result.'
          : 'Link copied. It opens this exact projection.';
      };
      // A phone's own share sheet where there is one; the link carries the seed
      // either way, so whoever opens it sees this exact game.
      if (global.navigator && global.navigator.share && global.matchMedia
        && global.matchMedia('(pointer: coarse)').matches) {
        global.navigator.share({ title: global.document.title, url: url }).then(function () {
          said.textContent = boxScore ? 'Shared. The link opens this result.'
            : 'Shared. The link opens this exact projection.';
        }, function () { /* dismissed */ });
        return;
      }
      if (global.navigator && global.navigator.clipboard) {
        global.navigator.clipboard.writeText(url).then(done, function () { said.textContent = url; });
      } else {
        said.textContent = url;
      }
    }, 'Share this projection');

    /**
     * PIN, then change something, then run again.
     *
     * Kept to one button because the second half of the comparison is just the
     * ordinary Run control: pin a result, adjust whatever you like, and the next
     * run is diffed against what you pinned. Nothing is stored anywhere but this
     * tab.
     */
    add(app.pinned ? 'Pinned - run again to compare' : 'Pin for comparison', '', function () {
      if (!app.lastResult) return;
      app.pinned = app.pinned ? null : {
        result: app.lastResult,
        label: scenarioLabel({
          home: (app.scenario && app.scenario.home) || [],
          away: (app.scenario && app.scenario.away) || [],
          neutral: app.state && app.state.venue === 'neutral',
        }),
      };
      said.textContent = app.pinned
        ? 'Pinned. Change something and run again to see what moved.'
        : 'Comparison cleared.';
      if (app.renderActions) app.renderActions();
    }, 'Hold this result, change an input, and compare');

    /**
     * The numbers behind the page, for anyone who wants to check them or take
     * them elsewhere. Built from the result already in memory, so it costs
     * nothing and cannot disagree with what is displayed.
     */
    add('Download JSON', '', function () {
      if (!app.lastResult) return;
      var payload = JSON.stringify(app.lastResult, null, 2);
      var blob = new global.Blob([payload], { type: 'application/json' });
      var url = global.URL.createObjectURL(blob);
      var link = global.document.createElement('a');
      link.href = url;
      link.download = (app.sport || 'tmr') + '-simulation-'
        + ((app.lastResult.meta && app.lastResult.meta.seed) || 'result') + '.json';
      global.document.body.appendChild(link);
      link.click();
      global.document.body.removeChild(link);
      global.setTimeout(function () { global.URL.revokeObjectURL(url); }, 2000);
      said.textContent = 'Downloaded the full result, including the seed that produced it.';
    }, 'Every number on this page, as JSON');

    add('Print results', '', function () {
      if (opts.beforePrint) opts.beforePrint();
      global.setTimeout(function () { global.print(); }, 140);
    }, 'Print, or save as a PDF');

    bar.appendChild(said);
    return bar;
  }

  /**
   * SIM_ONE_PREDICTION_20261207: the one prediction a result makes, from the same
   * card the share image and the post are built on, so no two places can differ.
   * { winner, away, home, win: {away, home} in whole percents, margin, total, spread }.
   */
  function onePrediction(sport, d) {
    var X = global.TMRSimShare;
    var card = X && X.leagueCard && X.leagueCard(sport, d);
    if (card) {
      var one = X.prediction(card);
      one.spread = X.spreadText(card, one);
      return one;
    }
    // The share script did not load: the same averages and the same rounding.
    var p = d.projection || {};
    var wp = p.win_probability || { away: 0.5, home: 0.5 };
    var ps = p.projected_score;
    var winner = wp.home >= wp.away ? 'home' : 'away';
    var aw = Math.round(wp.away * 100);
    var gap = ps ? (winner === 'home' ? 1 : -1) * (ps.home - ps.away) : null;
    var margin = gap == null ? null : (gap >= 0.1 ? gap.toFixed(1) : '');
    var away = null, home = null;
    if (ps) {
      away = Math.round(ps.away);
      home = Math.round(ps.home);
      if (winner === 'home' ? home <= away : away <= home) {
        var low = Math.max(0, Math.round((Number(ps.away) + Number(ps.home) - 1) / 2 + 1e-9));
        away = winner === 'home' ? low : low + 1;
        home = winner === 'home' ? low + 1 : low;
      }
    }
    return { winner: winner, win: { away: aw, home: 100 - aw },
      away: ps ? String(away) : null, home: ps ? String(home) : null,
      margin: margin, total: ps ? (Number(ps.away) + Number(ps.home)).toFixed(1) : null,
      spread: margin == null ? '' : (margin ? d.matchup[winner].abbr + ' -' + margin : "Pick'em") };
  }

  /** The result's headline: the projected score, the predicted winner and each side's chance. */
  function projectionBoard(d, one, venue, footnote) {
    var scored = one.away != null;
    var chance = function (side) { return one.win ? one.win[side] + '%' : ''; };
    return scoreboard({
      away: d.matchup.away,
      home: d.matchup.home,
      score: { away: scored ? one.away : chance('away'), home: scored ? one.home : chance('home') },
      records: scored && one.win ? { away: chance('away') + ' to win', home: chance('home') + ' to win' } : null,
      winner: one.winner,
      status: scored ? 'Projected score' : 'Win probability',
      subStatus: venue,
      footnote: footnote,
    });
  }

  /** Whole numbers for a list of averages that add up to total, each kept next to its average. */
  function wholeColumn(values, total, low) {
    low = low || values.map(function () { return 0; });
    var out = values.map(function (v, i) { return Math.max(low[i], Math.floor(v + 1e-9)); });
    function sum() { return out.reduce(function (a, b) { return a + b; }, 0); }
    function step(by) {
      var best = -1;
      out.forEach(function (v, i) {
        if (by < 0 && v <= low[i]) return;
        if (best < 0 || by * (values[i] - v) > by * (values[best] - out[best])) best = i;
      });
      if (best >= 0) out[best] += by;
      return best >= 0;
    }
    while (values.length && sum() < total) step(1);
    while (sum() > total && step(-1)) { /* down to the total */ }
    return out;
  }

  /**
   * A scoring column: adds up to the projected score. Averages a few percent away from it keep each
   * player's share; a list that cannot account for the score is only rounded.
   * The archive applies the same rule (backend services/simArchive/projected.js).
   */
  function scoredColumn(values, score) {
    var total = Number(score), floor = 0, sum = 0;
    values.forEach(function (v) { floor += Math.floor(v + 1e-9); sum += v; });
    if (score != null && floor <= total && total - floor <= values.length) return wholeColumn(values, total);
    if (score != null && sum > 0 && Math.abs(total / sum - 1) <= 0.15) {
      return wholeColumn(values.map(function (v) { return v * total / sum; }), total);
    }
    return values.map(function (v) { return Math.round(v); });
  }

  /** The averages of one stat for a list of players. */
  function means(rows, stat) {
    return rows.map(function (r) { var v = r.stats && r.stats[stat]; return v && isFinite(v.mean) ? Number(v.mean) : 0; });
  }

  /**
   * PROJECTED BOX SCORE: one whole line per player, matched to the projected score.
   * groups(side) lists { rows: [{ name, line: {stat: number} }], cols: [[heading, stat id, title]], label, total }.
   * total names the columns added up in the last row. rosters holds the sport and each side's players
   * as the teams feed sent them, for the photo and position; a player who is not in it shows his name alone.
   * Null when the result carries no player averages.
   */
  function projectedBox(d, one, groups, rosters) {
    var wrap = el('div', 'boxsheet');
    ['away', 'home'].forEach(function (side) {
      var t = d.matchup[side], known = {}, sec = el('section', 'boxteam');
      ((rosters && rosters[side]) || []).forEach(function (p) { if (p && p.name) known[p.name] = p; });
      sec.setAttribute('data-side', side);
      sec.setAttribute('aria-label', t.name + (one.played ? ' box score, simulated game' : ' projected box score'));
      groups(side).forEach(function (g) {
        if (!g.rows.length) return;
        if (!g.label) {
          var head = el('div', 'teamhead');
          head.appendChild(crest(t, 34));
          head.appendChild(el('div', 'nm', t.name));
          if (one[side] != null) head.appendChild(el('div', 'bxscore' + (one.winner === side ? ' lead' : ''), String(one[side])));
          sec.appendChild(head);
        }
        var sums = null;
        if (g.total) {
          sums = { team: true, line: {} };
          g.total.forEach(function (k) { sums.line[k] = g.rows.reduce(function (n, r) { return n + (r.line[k] || 0); }, 0); });
        }
        /* SIM_BOX_ESPN_20261209: a full ESPN style line is too wide for two teams side by side; stack them. */
        if (g.cols.length >= 8) wrap.classList.add('boxwide');
        sec.appendChild(table([{ h: g.label || 'Player', fmt: function (r) {
          if (r.team) return 'Team';
          var p = known[r.name], cell = el('span', 'bxp');
          if (p && (p.id != null || p.headshot)) cell.appendChild(headshot(rosters.sport, p, { team: t.abbr, size: 30 }));
          cell.appendChild(el('span', 'bxn', r.name));
          if (p && (p.pos || p.position)) cell.appendChild(el('span', 'bxpos', p.pos || p.position));
          return cell;
        } }].concat(g.cols.map(function (col) {
          /* SIM_BOX_ESPN_20261209: 'made|attempted' prints as one column, 7-15, the way a box score reads. */
          var pair = col[1].split('|');
          return { h: col[0], title: col[2], fmt: function (r) {
            if (pair.length === 2) return r.line[pair[0]] == null || r.line[pair[1]] == null ? '' : r.line[pair[0]] + '-' + r.line[pair[1]];
            return r.line[col[1]] == null ? '' : String(r.line[col[1]]);
          } };
        })), g.rows, sums ? { footer: sums } : null));
      });
      if (sec.firstChild) wrap.appendChild(sec);
    });
    return wrap.firstChild ? wrap : null;
  }

  /**
   * SIM_EVERY_RUN_NEW_GAME_20261227: the one game this run played out, in one shape for NBA and NHL.
   * { away, home, winner, line: {away: [], home: []}, totals: scoreboard columns, played: true }
   */
  function playedGame(sport, d) {
    var res = d && d.result, f = res && res.final;
    if (!f || !Number.isFinite(f.away) || !Number.isFinite(f.home)) return null;
    var ls = res.line_score || {}, box = res.box_score || {};
    var src = sport === 'nhl' ? ls.periods : ls.quarters, ot = sport === 'nhl' ? ls.overtime_goals || ls.overtime : ls.overtime;
    var game = { away: f.away, home: f.home, played: true, winner: f.away === f.home ? null : f.home > f.away ? 'home' : 'away',
      line: null, totals: [], ot: !!(ls.overtime_periods > 0 || (res.decided_in && res.decided_in !== 'regulation')),
      shootout: res.decided_in === 'shootout' };
    if (src && Array.isArray(src.away) && Array.isArray(src.home)) {
      var tail = function (side) {
        var reg = src[side].slice(), x = ot && ot[side];
        if (Array.isArray(x)) reg = reg.concat(x); else if (game.ot && Number.isFinite(x)) reg.push(x);
        if (sport === 'nhl' && game.ot) {
          /* a shootout adds one goal to the winner; it belongs to the last column */
          while (reg.length < 4) reg.push(0);
          var got = reg.reduce(function (n, v) { return n + v; }, 0);
          if (got < f[side]) reg[reg.length - 1] += f[side] - got;
        }
        return reg;
      };
      var line = { away: tail('away'), home: tail('home') };
      var adds = ['away', 'home'].every(function (k) { return line[k].reduce(function (n, v) { return n + v; }, 0) === f[k]; });
      if (adds && line.away.length === line.home.length) game.line = line;
    }
    var ta = box.away && box.away.totals, th = box.home && box.home.totals;
    if (ta && th) {
      (sport === 'nhl' ? [['SOG', 'shots', 'Shots on goal'], ['HIT', 'hits', 'Hits'], ['PIM', 'pim', 'Penalty minutes']]
        : [['REB', 'reb', 'Rebounds'], ['AST', 'ast', 'Assists'], ['TO', 'tov', 'Turnovers']]).forEach(function (c) {
        if (Number.isFinite(ta[c[1]]) && Number.isFinite(th[c[1]])) game.totals.push({ h: c[0], title: c[2], away: ta[c[1]], home: th[c[1]] });
      });
    }
    return game;
  }

  /** Predicted winner, spread and total, then whatever the sport adds. */
  function predictionKpis(d, one, rangeText, extra) {
    var w = one.winner ? d.matchup[one.winner] : null;
    var items = [{ k: 'Predicted winner', v: w ? (w.common || w.name) : 'Even',
      s: w && one.win ? one.win[one.winner] + '% win probability' : '' }];
    if (one.spread) items.push({ k: 'Model spread', v: one.spread, s: 'Mean margin across all simulated runs' });
    if (one.total != null) items.push({ k: 'Projected total', v: one.total, s: rangeText });
    return kpis(items.concat(extra || []));
  }

  /**
   * THE SCOREBOARD, as the top of a broadcast sheet.
   *
   * The two clubs, their projected scores and how likely each is to win. The
   * predicted winner is emphasised, so the pick reads at a glance.
   */
  function scoreboard(opts) {
    var wrap = el('div', 'sb');

    var head = el('div', 'sb-head');
    ['away', 'home'].forEach(function (side, i) {
      var t = opts[side];
      var won = opts.winner === side;
      var cell = el('div', 'sb-team' + (won ? ' won' : ''));
      var id = el('div', 'sb-id');
      id.appendChild(crest(t, 44));
      var names = el('div', 'sb-names');
      names.appendChild(el('div', 'sb-abbr', t.abbr));
      names.appendChild(el('div', 'sb-name', t.name));
      if (opts.records && opts.records[side]) {
        names.appendChild(el('div', 'sb-rec', opts.records[side]));
      }
      id.appendChild(names);
      cell.appendChild(id);
      cell.appendChild(el('div', 'sb-score', String(opts.score[side])));
      wrap.appendChild(cell);
      if (i === 0) {
        var mid = el('div', 'sb-mid');
        mid.appendChild(el('div', 'sb-status', opts.status));
        if (opts.subStatus) mid.appendChild(el('div', 'sb-sub', opts.subStatus));
        wrap.appendChild(mid);
      }
    });
    wrap.appendChild(head);

    // SIM_SHARE_FULLPAGE_20261206: Share Results sits on the score itself, not only in the action bar.
    var shareRow = el('div', 'sb-share');
    var shareBtn = el('button', 'tmr-ss-launch tmr-ss-score', 'Share Results');
    shareBtn.type = 'button';
    shareBtn.addEventListener('click', function () {
      var main = global.document.querySelector('.actionbar button.tmr-ss-launch');
      if (main) main.click();
    });
    shareRow.appendChild(shareBtn);
    wrap.appendChild(shareRow);

    if (opts.footnote) wrap.appendChild(el('div', 'sb-foot', opts.footnote));
    return wrap;
  }

  /** Tab bar. `panes` is [{id, label, build(node)}]. */
  function tabs(container, panes) {
    var bar = el('div', 'tabs');
    var body = el('div');
    panes.forEach(function (p, i) {
      var b = el('button', i === 0 ? 'on' : '', p.label);
      b.type = 'button';
      b.addEventListener('click', function () {
        $$('button', bar).forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        body.innerHTML = '';
        p.build(body);
      });
      bar.appendChild(b);
    });
    container.appendChild(bar);
    container.appendChild(body);
    panes[0].build(body);
  }

  /**
   * A table. `cols` is [{k, h, align, fmt}]; `rows` is an array of objects.
   * A row may carry `_class` for a modifier such as the starters/bench split.
   */
  function table(cols, rows, opts) {
    opts = opts || {};
    var wrap = el('div', 'tablewrap' + (opts.sticky ? ' sticky' : ''));
    var t = el('table' );
    var thead = el('thead');
    var tr = el('tr');
    var tbody = el('tbody');
    // A stat table is read by asking a question of it -- who had the most
    // rebounds, who was on the ice longest -- and answering that by eye down
    // twenty rows is work the browser should be doing.
    var sortState = { index: -1, dir: -1 };
    var view = rows.slice();

    function valueOf(r, c) {
      if (c.sortValue) return c.sortValue(r);
      var raw = c.k ? r[c.k] : (c.fmt ? c.fmt(r) : null);
      if (raw && raw.nodeType) raw = raw.textContent;
      var n = parseFloat(String(raw == null ? '' : raw).replace(/[^0-9.\-]/g, ''));
      return Number.isFinite(n) ? n : String(raw == null ? '' : raw).toLowerCase();
    }

    function paint() {
      tbody.innerHTML = '';
      view.forEach(function (r) {
        var row = el('tr', r._class || '');
        cols.forEach(function (c, i) {
          var td = el('td', i === 0 ? 'name' : '');
          if (c.align) td.style.textAlign = c.align;
          var v = c.fmt ? c.fmt(r) : r[c.k];
          if (v && v.nodeType) td.appendChild(v);
          else td.innerHTML = v == null ? '' : String(v);
          row.appendChild(td);
        });
        tbody.appendChild(row);
      });
      if (opts.footer) {
        var f = el('tr', 'groupsplit');
        cols.forEach(function (c, i) {
          var td = el('td', i === 0 ? 'name' : '');
          var v = c.fmt ? c.fmt(opts.footer) : opts.footer[c.k];
          // A COLUMN THAT BUILDS AN ELEMENT BUILDS ONE HERE TOO.
          //
          // This stringified whatever the formatter returned, so the player
          // column -- which returns a span carrying the name and position --
          // printed the team row as "[object HTMLSpanElement]". Every box score
          // on the site said it, on the one row summarising the whole team.
          if (v && v.nodeType) {
            var b = el('b');
            b.appendChild(v);
            td.appendChild(b);
          } else {
            td.innerHTML = v == null ? '' : '<b>' + String(v) + '</b>';
          }
          f.appendChild(td);
        });
        tbody.appendChild(f);
      }
    }

    cols.forEach(function (c, i) {
      var th = el('th', '', c.h);
      if (c.title) th.title = c.title;
      if (opts.sortable && c.sortable !== false) {
        th.tabIndex = 0;
        th.className = 'sortable';
        th.setAttribute('role', 'button');
        th.setAttribute('aria-label', 'Sort by ' + (c.title || c.h));
        var run = function () {
          // Same column again reverses; a new column starts high, because the
          // first thing anybody wants from a stat column is its top.
          if (sortState.index === i) sortState.dir = -sortState.dir;
          else { sortState.index = i; sortState.dir = i === 0 ? 1 : -1; }
          view = rows.slice().sort(function (a, b) {
            var av = valueOf(a, c);
            var bv = valueOf(b, c);
            if (av < bv) return -sortState.dir;
            if (av > bv) return sortState.dir;
            return 0;
          });
          [].forEach.call(tr.children, function (h2) {
            h2.classList.remove('sorted-asc', 'sorted-desc');
          });
          th.classList.add(sortState.dir > 0 ? 'sorted-asc' : 'sorted-desc');
          paint();
        };
        th.addEventListener('click', run);
        th.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); }
        });
      }
      tr.appendChild(th);
    });
    thead.appendChild(tr);
    t.appendChild(thead);
    paint();
    t.appendChild(tbody);
    wrap.appendChild(t);
    return wrap;
  }

  /** KPI cards. `items` is [{k, v, s}]. */
  function kpis(items) {
    var g = el('div', 'kpis');
    items.forEach(function (it) {
      var c = el('div', 'kpi');
      c.appendChild(el('div', 'k', it.k));
      c.appendChild(el('div', 'v', it.v));
      if (it.s) c.appendChild(el('div', 's', it.s));
      g.appendChild(c);
    });
    return g;
  }

  /**
   * Two-sided comparison bars. `rows` is [{label, away, home, fmt, higherIsBetter}].
   * Each bar shows the two values as a share of their sum, so the reader can see
   * the gap without needing the scale of the metric.
   */
  function compare(rows) {
    var box = el('div', 'cmp');
    rows.forEach(function (r) {
      var line = el('div', 'cmp-row');
      var fmt = r.fmt || function (v) { return v; };
      line.appendChild(el('div', 'v a', String(fmt(r.away))));
      var la = el('div', 'cmp-bar');
      var lb = el('div', 'cmp-bar');
      var total = Math.abs(r.away) + Math.abs(r.home);
      var aShare = total > 0 ? Math.abs(r.away) / total : 0.5;
      var ia = el('i', 'away'); ia.style.width = (aShare * 100).toFixed(1) + '%'; ia.style.right = '0';
      var ih = el('i', 'home'); ih.style.width = ((1 - aShare) * 100).toFixed(1) + '%'; ih.style.left = '0';
      la.appendChild(ia); lb.appendChild(ih);
      line.appendChild(la);
      line.appendChild(el('div', 'lab', r.label));
      line.appendChild(lb);
      line.appendChild(el('div', 'v h', String(fmt(r.home))));
      box.appendChild(line);
    });
    return box;
  }

  /** The "why the model moved" cards. */
  function driverCards(drivers) {
    var g = el('div', 'notecards');
    (drivers || []).forEach(function (d) {
      var c = el('div', 'notecard');
      var body = el('div');
      body.appendChild(el('b', '', d.label + ': '));
      body.appendChild(document.createTextNode(d.detail));
      c.appendChild(body);
      g.appendChild(c);
    });
    return g;
  }

  /**
   * A team crest. Logos come from a CDN, so a failure must degrade to the
   * abbreviation rather than leaving a broken-image box on the page.
   */
  function crest(team, size) {
    var px = size || 34;
    if (!team || !team.logo) {
      var fallback = el('span', 'crest-fallback', team ? team.abbr : '');
      fallback.style.width = px + 'px';
      fallback.style.height = px + 'px';
      if (team && team.color) fallback.style.background = team.color;
      return fallback;
    }
    var img = document.createElement('img');
    img.className = 'crest';
    // LOGO_SIZE_20261030: a 500 px ESPN crest (about 45 KB) shown at 34 px; fetch it at
    // twice the display size through the CDN's resizer (about 2 KB). Other hosts unchanged.
    var m = String(team.logo).match(/^https:\/\/a\.espncdn\.com(\/i\/teamlogos\/[^?#]+\.png)$/);
    img.src = m ? 'https://a.espncdn.com/combiner/i?img=' + m[1] + '&w=' + (px * 2) + '&h=' + (px * 2) : team.logo;
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    img.width = px;
    img.height = px;
    img.loading = 'lazy';
    img.addEventListener('error', function () {
      var f = el('span', 'crest-fallback', team.abbr);
      f.style.width = px + 'px';
      f.style.height = px + 'px';
      if (team.color) f.style.background = team.color;
      if (img.parentNode) img.parentNode.replaceChild(f, img);
    });
    return img;
  }

  /* ---------- people, labels and data age (2026-10 presentation pass) ---- */

  /**
   * The few styles the helpers below need, injected once from here rather than
   * added to the shared arena stylesheet, so no other simulator page changes.
   * Every rule is scoped to a tsx- class that nothing else uses.
   */
  var STYLE_ID = 'tsx-style';
  function ensureStyle() {
    if (!global.document || document.getElementById(STYLE_ID)) return;
    var css = [
      '.tsx-hs{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;border-radius:50%;overflow:hidden;background:rgba(148,163,184,.22);color:inherit;font:700 11px/1 Inter,system-ui,sans-serif;vertical-align:middle;margin-right:8px}',
      '.tsx-hs img{width:100%;height:100%;object-fit:cover;object-position:50% 15%;display:block}',
      '.tsx-hs[data-i]:empty::before{content:attr(data-i)}',
      '.tsx-pc{display:inline-flex;align-items:center;min-width:0;max-width:100%}',
      '.tsx-pc .tsx-nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.tsx-badge{display:inline-block;margin-left:6px;padding:2px 7px;border-radius:999px;font:700 10px/1.4 Inter,system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;vertical-align:middle;white-space:nowrap}',
      '.tsx-badge.projected{background:#fff4d6;color:#7a5200;border:1px solid #f0d58a}',
      '.tsx-badge.confirmed{background:#dcfce7;color:#14532d;border:1px solid #86efac}',
      '.tsx-badge.selected{background:#e0ecff;color:#1e3a8a;border:1px solid #a9c4f5}',
      '.tsx-badge.season{background:rgba(148,163,184,.18);color:inherit;border:1px solid rgba(148,163,184,.35)}',
      '.tsx-preview{flex:1 1 100%;display:grid;grid-template-columns:1fr;gap:10px;margin-top:6px}',
      '@media (min-width:720px){.tsx-preview{grid-template-columns:1fr 1fr}}',
      '.tsx-side{border:1px solid rgba(148,163,184,.28);border-radius:12px;padding:10px 12px;background:rgba(148,163,184,.07);min-width:0}',
      '.tsx-side .tsx-top{display:flex;align-items:center;gap:8px;min-width:0}',
      '.tsx-side .tsx-team{font-weight:800;line-height:1.2;min-width:0;overflow-wrap:anywhere}',
      '.tsx-side .tsx-rec{margin-left:auto;font:700 13px/1.2 Inter,system-ui,sans-serif;white-space:nowrap}',
      '.tsx-side .tsx-sub{font-size:12px;opacity:.78;margin-top:4px}',
      '.tsx-five{display:flex;flex-wrap:wrap;gap:6px 10px;margin-top:8px}',
      '.tsx-five .tsx-pc{font-size:12.5px;max-width:calc(50% - 6px)}',
      '.tsx-five .pos{margin-left:5px;opacity:.7;font-size:11px;flex:0 0 auto}',
      '.tsx-goalie{display:flex;align-items:center;gap:4px;margin-top:8px;font-size:13px;min-width:0;flex-wrap:wrap}',
      '.tsx-why{font-size:11.5px;opacity:.75;margin-top:3px}',
      '.tsx-age{flex:1 1 100%;font-size:12px;opacity:.75}',
      '.tsx-age.stale{color:#f59e0b;opacity:1;font-weight:700}',
    ].join('');
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  function initials(name) {
    var parts = String(name || '').replace(/[^A-Za-z\u00C0-\u024F' -]/g, '').trim().split(/\s+/);
    if (!parts.length || !parts[0]) return '';
    return ((parts[0][0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }

  /** The NHL season folder for headshots: 20262027 from July 2026. */
  function nhlSeasonFolder(offset) {
    var d = new Date();
    var end = d.getUTCFullYear() + (d.getUTCMonth() >= 6 ? 1 : 0) - (offset || 0);
    return String(end - 1) + String(end);
  }

  /**
   * Where a player's photo is, on the league's or ESPN's own CDN only. The
   * teams feed supplies the URL; for box score lines that carry only an id it
   * is built the same way the backend builds it.
   */
  function headshotUrl(sport, p, teamAbbr) {
    if (!p) return null;
    if (p.headshot) return p.headshot;
    var id = p.id != null ? String(p.id) : '';
    if (!/^[0-9]+$/.test(id)) return null;
    if (sport === 'nba') {
      return 'https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/' + id + '.png&w=96&h=70';
    }
    if (sport === 'nhl' && teamAbbr) {
      return 'https://assets.nhle.com/mugs/nhl/' + nhlSeasonFolder(0) + '/' + teamAbbr + '/' + id + '.png';
    }
    return null;
  }

  /**
   * A round headshot, lazy and sized so it never moves the layout. If the image
   * fails it becomes the player's initials; an NHL photo first retries last
   * season's folder, because a player's new club can lag his photo.
   */
  function headshot(sport, p, opts) {
    ensureStyle();
    opts = opts || {};
    var px = opts.size || 28;
    var box = el('span', 'tsx-hs');
    box.style.width = px + 'px';
    box.style.height = px + 'px';
    box.setAttribute('aria-hidden', 'true');
    box.setAttribute('data-i', initials(p && p.name));
    var url = headshotUrl(sport, p, opts.team);
    if (!url) return box;
    var img = document.createElement('img');
    img.alt = '';
    img.width = px;
    img.height = px;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    var retried = false;
    img.addEventListener('error', function () {
      if (sport === 'nhl' && !retried && /\/mugs\/nhl\/\d{8}\//.test(img.src)) {
        retried = true;
        img.src = img.src.replace(/\/mugs\/nhl\/\d{8}\//, '/mugs/nhl/' + nhlSeasonFolder(1) + '/');
        return;
      }
      if (img.parentNode) img.parentNode.removeChild(img);
    });
    img.src = url;
    box.appendChild(img);
    return box;
  }

  /** Photo and name together, for a table's first column or a list. */
  function playerCell(sport, p, opts) {
    var wrap = el('span', 'tsx-pc');
    if (p && (p.id != null || p.headshot)) wrap.appendChild(headshot(sport, p, opts));
    wrap.appendChild(el('span', 'nm tsx-nm', p ? p.name : ''));
    return wrap;
  }

  /**
   * PROJECTED or CONFIRMED, said the same way everywhere. Confirmed only ever
   * comes from a source that published it; everything the model expects is
   * projected.
   */
  function statusBadge(kind, title) {
    ensureStyle();
    var k = kind === 'confirmed' ? 'confirmed' : (kind === 'selected' ? 'selected' : (kind === 'season' ? 'season' : 'projected'));
    var label = { confirmed: 'Confirmed', selected: 'Your pick', season: title || '', projected: 'Projected' }[k];
    var b = el('span', 'tsx-badge ' + k, label);
    if (title && k !== 'season') b.title = title;
    return b;
  }

  /** "updated 3 hours ago", from an ISO time, or null. */
  function ageText(iso) {
    var t = Date.parse(iso || '');
    if (!isFinite(t)) return null;
    var h = (Date.now() - t) / 3600000;
    if (h < 0) h = 0;
    if (h < 1) return 'updated within the hour';
    if (h < 36) return 'updated ' + Math.round(h) + (Math.round(h) === 1 ? ' hour ago' : ' hours ago');
    return 'updated ' + Math.round(h / 24) + ' days ago';
  }

  /** A record as text, with the season it belongs to. */
  function recordText(team) {
    var r = team && team.record;
    if (!r || r.wins === undefined) return '';
    var core = r.wins + '-' + r.losses + (r.otLosses !== undefined ? '-' + r.otLosses : '');
    var season = r.season || team.recordSeason;
    if (typeof season === 'number') season = (season - 1) + '-' + String(season).slice(2);
    return core + (season ? ' (' + season + ')' : '');
  }

  var SVGNS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs) {
    var n = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }
  function svgTitle(parent, text) {
    var t = svgEl('title', {});
    t.textContent = text;
    parent.appendChild(t);
  }

  /**
   * A distribution histogram. `bars` is the engine's bucket list, and `colorOf`
   * colours bars either side of zero, which is what makes a margin chart
   * readable: one colour per team.
   */
  function histogram(bars, opts) {
    opts = opts || {};
    var W = 320;
    var H = 132;
    var padB = 22;
    var max = bars.reduce(function (m, b) { return Math.max(m, b.count); }, 1);
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img' });
    svgTitle(svg, opts.title || 'Distribution');
    var bw = W / Math.max(bars.length, 1);
    bars.forEach(function (b, i) {
      var h = ((H - padB) * b.count) / max;
      var r = svgEl('rect', {
        x: (i * bw + 0.6).toFixed(2),
        y: (H - padB - h).toFixed(2),
        width: Math.max(bw - 1.2, 0.8).toFixed(2),
        height: Math.max(h, 0.6).toFixed(2),
        rx: 1.5,
        fill: opts.colorOf ? opts.colorOf(b) : '#38bdf8',
        opacity: '0.92',
      });
      svgTitle(r, (opts.labelOf ? opts.labelOf(b) : b.bucket) + ': ' + pct(b.share, 1));
      svg.appendChild(r);
    });
    // Axis: first, middle and last bucket only, so it stays legible on a phone.
    [0, Math.floor(bars.length / 2), bars.length - 1].forEach(function (i, n) {
      if (!bars[i]) return;
      var t = svgEl('text', {
        x: (i * bw + bw / 2).toFixed(2),
        y: H - 6,
        'text-anchor': n === 0 ? 'start' : (n === 2 ? 'end' : 'middle'),
        fill: '#5b6b82',
        'font-size': '10',
      });
      t.textContent = opts.tickOf ? opts.tickOf(bars[i]) : String(bars[i].bucket);
      svg.appendChild(t);
    });
    return svg;
  }

  /** A monotonic curve, used for cover probability and over/under probability. */
  function curve(points, opts) {
    opts = opts || {};
    var W = 320;
    var H = 132;
    var padB = 22;
    var padL = 4;
    var xs = points.map(function (p) { return p.x; });
    var minX = Math.min.apply(null, xs);
    var maxX = Math.max.apply(null, xs);
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img' });
    svgTitle(svg, opts.title || 'Probability curve');
    var X = function (v) { return padL + ((v - minX) / Math.max(maxX - minX, 1e-6)) * (W - padL * 2); };
    var Y = function (v) { return (H - padB) - v * (H - padB - 6); };
    [0.25, 0.5, 0.75].forEach(function (g) {
      svg.appendChild(svgEl('line', {
        x1: padL, x2: W - padL, y1: Y(g).toFixed(2), y2: Y(g).toFixed(2),
        stroke: '#1f2b40', 'stroke-width': '1',
      }));
    });
    var d = points.map(function (p, i) { return (i ? 'L' : 'M') + X(p.x).toFixed(2) + ' ' + Y(p.y).toFixed(2); }).join(' ');
    svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: opts.stroke || '#22d3ee', 'stroke-width': '2' }));
    points.forEach(function (p) {
      var c = svgEl('circle', { cx: X(p.x).toFixed(2), cy: Y(p.y).toFixed(2), r: '6', fill: 'transparent' });
      svgTitle(c, opts.labelOf ? opts.labelOf(p) : p.x + ': ' + pct(p.y, 1));
      svg.appendChild(c);
    });
    [points[0], points[points.length - 1]].forEach(function (p, n) {
      if (!p) return;
      var t = svgEl('text', {
        x: n === 0 ? padL : W - padL, y: H - 6,
        'text-anchor': n === 0 ? 'start' : 'end', fill: '#5b6b82', 'font-size': '10',
      });
      t.textContent = opts.tickOf ? opts.tickOf(p) : String(p.x);
      svg.appendChild(t);
    });
    return svg;
  }

  function chartCard(title, node, legend) {
    var c = el('div', 'chartcard');
    c.appendChild(el('h3', '', title));
    c.appendChild(node);
    if (legend) {
      var l = el('div', 'legend');
      legend.forEach(function (item) {
        var s = el('span');
        var i = el('i');
        i.style.background = item.color;
        s.appendChild(i);
        s.appendChild(document.createTextNode(item.label));
        l.appendChild(s);
      });
      c.appendChild(l);
    }
    return c;
  }

  function panel(title, node) {
    var p = el('div', 'panel');
    if (title) p.appendChild(el('div', 'sechead', title));
    if (node) p.appendChild(node);
    return p;
  }

  global.TMRSim = {
    SimApp: SimApp,
    el: el, $: $, $$: $$, esc: esc, pct: pct, signed: signed,
    tabs: tabs, table: table, kpis: kpis,
    overUnder: overUnder, lineInput: lineInput, actionBar: actionBar,
    onePrediction: onePrediction, playedGame: playedGame, projectionBoard: projectionBoard, predictionKpis: predictionKpis, projectedBox: projectedBox, scoredColumn: scoredColumn, means: means,
    wholeColumn: wholeColumn,
    compare: compare, driverCards: driverCards, panel: panel,
    crest: crest, histogram: histogram, curve: curve, chartCard: chartCard, svgEl: svgEl,
    headshot: headshot, headshotUrl: headshotUrl, playerCell: playerCell, statusBadge: statusBadge,
    ageText: ageText, recordText: recordText, initials: initials,
    API_HOST: API_HOST,
  };
}(window));
