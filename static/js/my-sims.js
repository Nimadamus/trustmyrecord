/* MY_SIMS_20261101 - /my-sims/: a member's simulations next to the real results.
 * Reads GET /api/sim-archive/mine (the caller's own rows). Writes nothing.
 * API text is inserted with textContent only. GA4: my_sims_viewed, my_sims_rerun_click.
 */
(function () {
  'use strict';
  var API = (window.TMR_API_BASE || window.API_BASE_URL || 'https://api.trustmyrecord.com').replace(/\/$/, '').replace(/\/api$/, '');
  var root = document.getElementById('msRoot');
  if (!root) return;

  function token() {
    try {
      return localStorage.getItem('trustmyrecord_token') || localStorage.getItem('tmr_token') || localStorage.getItem('accessToken') || '';
    } catch (e) { return ''; }
  }
  function track(name, p) {
    try { if (typeof window.gtag === 'function') window.gtag('event', name, p || {}); } catch (e) {}
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }
  function link(cls, href, text) { var a = el('a', cls, text); a.href = href; return a; }
  function pct(v) { return Math.round(Number(v) * 100) + '%'; }
  function day(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12));
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  }
  function timestamp(iso) {
    if (!iso) return NaN;
    var s = String(iso);
    if (!/[zZ]|[+-]\d\d:?\d\d$/.test(s)) s += 'Z';   // games.commence_time is UTC without a zone
    return Date.parse(s);
  }
  function startPT(iso) {
    var d = new Date(timestamp(iso));
    if (isNaN(d)) return '';
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles' }) + ' PT';
  }

  function gate() {
    root.textContent = '';
    var box = el('div', 'ms-gate');
    box.appendChild(el('h2', null, 'Log in to see your simulations'));
    box.appendChild(el('p', null, 'Your runs are saved to your account. Log in and every game you simulate shows up here with its real final score.'));
    box.appendChild(link('ms-btn', '/login/?next=%2Fmy-sims%2F', 'Log in'));
    box.appendChild(link('ms-btn ghost', '/register/?return=%2Fmy-sims%2F', 'Create a free account'));
    root.appendChild(box);
  }
  function empty() {
    root.textContent = '';
    var box = el('div', 'ms-empty');
    box.appendChild(el('h2', null, 'No simulations yet'));
    box.appendChild(el('p', null, 'Run a game on any simulator. It appears here, and once the real game is played you see whether your simulated score had the winner.'));
    box.appendChild(link('ms-btn', '/welcome/?from=my_sims', 'Choose a simulator'));
    root.appendChild(box);
  }
  function failed() {
    root.textContent = '';
    var box = el('div', 'ms-empty');
    box.appendChild(el('h2', null, 'Your simulations did not load'));
    box.appendChild(el('p', null, 'Please try again in a moment.'));
    var b = link('ms-btn', '/my-sims/', 'Try again');
    box.appendChild(b);
    root.appendChild(box);
  }

  function comparable(it) {
    var g = it.game, sc = it.simulated_score;
    return g && g.status === 'final' && g.final && sc &&
      timestamp(it.recorded_at) < timestamp(g.start) &&
      [sc.away, sc.home, g.final.away, g.final.home].every(function (v) {
        return Number.isFinite(v) && v >= 0;
      });
  }

  function comparison(it) {
    var table = el('table', 'ms-compare');
    table.setAttribute('aria-label', 'Projected and final scores');
    var header = table.createTHead().insertRow();
    ['Team', 'Sim', 'Final'].forEach(function (label) {
      var th = el('th', null, label); th.scope = 'col'; header.appendChild(th);
    });
    var body = table.createTBody();
    ['away', 'home'].forEach(function (side) {
      var tr = body.insertRow();
      var team = el('th', null, it[side].abbr || it[side].name);
      team.scope = 'row'; tr.appendChild(team);
      tr.insertCell().textContent = it.simulated_score[side];
      tr.insertCell().textContent = it.game.final[side];
    });
    return table;
  }

  function row(it) {
    var r = el('div', 'ms-row');
    r.setAttribute('data-status', it.game ? it.game.status : 'none');
    var left = el('div');
    left.appendChild(el('div', 'ms-match', (it.away.name || it.away.abbr) + ' at ' + (it.home.name || it.home.abbr)));
    var meta = String(it.sport || '').toUpperCase() + ' · simulated ' + day(it.sim_day) + (it.runs_that_day > 1 ? ' · latest of ' + it.runs_that_day + ' runs' : '');
    left.appendChild(el('div', 'ms-meta', meta));
    if (it.win_probability) {
      var bar = el('div', 'ms-bar');
      var a = el('i', 'a'); a.style.width = (it.win_probability.away * 100) + '%';
      var h = el('i', 'h'); h.style.width = (it.win_probability.home * 100) + '%';
      bar.appendChild(a); bar.appendChild(h);
      left.appendChild(bar);
      var pr = el('div', 'ms-prob');
      pr.appendChild(el('span', null, (it.away.abbr || 'Away') + ' ' + pct(it.win_probability.away)));
      pr.appendChild(el('span', null, (it.home.abbr || 'Home') + ' ' + pct(it.win_probability.home)));
      left.appendChild(pr);
    }
    if (Array.isArray(it.earlier_runs) && it.earlier_runs.length) {
      var history = el('details', 'ms-history');
      history.appendChild(el('summary', null, 'Earlier runs (' + it.earlier_runs.length + ')'));
      history.appendChild(el('div', null, 'Excluded from your record'));
      it.earlier_runs.forEach(function (run) {
        var score = run.simulated_score;
        var label = score && score.away != null && score.home != null
          ? (it.away.abbr || 'Away') + ' ' + score.away + ' · ' + (it.home.abbr || 'Home') + ' ' + score.home
          : 'Score unavailable';
        history.appendChild(el('div', null, startPT(run.recorded_at) + ' · ' + label));
      });
      left.appendChild(history);
    }
    r.appendChild(left);

    var mid = el('div', 'ms-res');
    var fav = it.call ? (it.call === 'home' ? it.home : it.away) : null;
    var l1 = el('div');
    var sc = it.simulated_score;
    if (sc && sc.away != null && sc.home != null) {
      l1.appendChild(document.createTextNode('Your simulation: '));
      l1.appendChild(el('b', null, (it.away.abbr || 'Away') + ' ' + sc.away + ', ' + (it.home.abbr || 'Home') + ' ' + sc.home));
    } else {
      l1.appendChild(document.createTextNode('Your simulation: '));
      l1.appendChild(el('b', null, 'score not stored'));
    }
    mid.appendChild(comparable(it) ? comparison(it) : l1);
    var l1b = el('div');
    l1b.appendChild(document.createTextNode('Graded pick: '));
    l1b.appendChild(el('b', null, fav ? (fav.abbr || fav.name) + ' ML' : 'no side'));
    if (it.probability_disagrees) l1b.appendChild(document.createTextNode(' (win chance names the other side)'));
    mid.appendChild(l1b);
    var l2 = el('div');
    if (it.game && it.game.status === 'final' && it.game.final) {
      l2.appendChild(document.createTextNode('Final: '));
      l2.appendChild(el('b', null, (it.away.abbr || 'Away') + ' ' + it.game.final.away + ', ' + (it.home.abbr || 'Home') + ' ' + it.game.final.home));
    } else if (it.game) {
      l2.textContent = 'Game time: ' + startPT(it.game.start);
    } else {
      l2.textContent = 'No scheduled game found for this matchup after your run.';
    }
    if (!comparable(it)) mid.appendChild(l2);
    // SIM_RECORD_AUDIT_20261111: spread and total, graded against the ESPN closing line.
    if (it.markets && it.game) {
      var RL = { win: 'won', loss: 'lost', push: 'push', pending: 'pending', line_unavailable: 'no closing line', no_call: 'no side', no_projection: 'no projection', conflict: 'under review' };
      var sp = it.markets.spread, tt = it.markets.total, A = it.away.abbr || 'Away', H = it.home.abbr || 'Home';
      var spPick = sp && sp.pick && sp.line ? (sp.pick === 'home' ? H + ' ' + (sp.line.home > 0 ? '+' : '') + sp.line.home : A + ' ' + (sp.line.away > 0 ? '+' : '') + sp.line.away) : null;
      var ttPick = tt && tt.pick && tt.line ? (tt.pick === 'over' ? 'Over ' : 'Under ') + tt.line.points : null;
      var l2b = el('div', 'ms-mk');
      l2b.textContent = 'Spread: ' + (spPick ? spPick + ', ' : '') + (RL[sp && sp.result] || '-') + ' · Total: ' + (ttPick ? ttPick + ', ' : '') + (RL[tt && tt.result] || '-');
      mid.appendChild(l2b);
    }
    // NBA/NHL simulators preselect ?away=&home= (never auto-run), so the link opens this matchup.
    var reHref = '/' + it.sport + '-simulator/?src=my_sims';
    if ((it.sport === 'nba' || it.sport === 'nhl') && it.away.abbr && it.home.abbr) reHref = '/' + it.sport + '-simulator/?away=' + encodeURIComponent(it.away.abbr) + '&home=' + encodeURIComponent(it.home.abbr) + '&src=my_sims';
    var re = link('ms-rerun', reHref, 'Simulate again');
    re.addEventListener('click', function () { track('my_sims_rerun_click', { sport: it.sport }); });
    var l3 = el('div'); l3.style.marginTop = '4px'; l3.appendChild(re); mid.appendChild(l3);
    r.appendChild(mid);

    var cls = 'none', txt = 'Not graded';
    if (it.hit === true) { cls = 'hit'; txt = 'Hit'; }
    else if (it.hit === false) { cls = 'miss'; txt = 'Miss'; }
    else if (it.game && it.game.status === 'pending') { cls = 'pending'; txt = 'Pending'; }
    r.appendChild(el('span', 'ms-badge ' + cls, txt));
    return r;
  }

  // The archive already collapses repeat runs per game. Rank by scheduled
  // start, not the order in which the member ran the simulations.
  function dailyRecap(items, showRow) {
    var now = Date.now(), latest, upcoming, waiting;
    function start(it) { return timestamp(it.game.start); }
    items.forEach(function (it) {
      if (!it.game || !Number.isFinite(start(it)) || !(timestamp(it.recorded_at) < start(it))) return;
      if (it.game.status === 'pending') {
        if (start(it) > now) {
          if (!upcoming || start(it) < start(upcoming)) upcoming = it;
        } else if (!waiting || start(it) > start(waiting)) waiting = it;
      } else if (comparable(it) && start(it) <= now && (!latest || start(it) > start(latest))) latest = it;
    });
    var panel = el('section', 'ms-daily');
    panel.setAttribute('aria-label', 'Your simulation recap');
    function tile(it, title, action) {
      var b = el('button', 'ms-game');
      b.type = 'button';
      var line = (it.away.abbr || it.away.name) + ' at ' + (it.home.abbr || it.home.name);
      var sc = it.game.final;
      b.appendChild(el('span', null, title + ' · ' + it.sport.toUpperCase()));
      b.appendChild(el('strong', null, line + (action === 'final' ? ' · ' + sc.away + '–' + sc.home : '')));
      var projection = it.simulated_score;
      if (projection && projection.away != null && projection.home != null) {
        b.appendChild(el('span', null, 'Your sim ' + projection.away + '–' + projection.home));
      }
      b.appendChild(el('span', 'ms-game-time', startPT(it.game.start) + (action === 'final' ? ' · Compare scores →' : ' · Review sim →')));
      b.addEventListener('click', function () {
        track('my_sims_recap_open', { action: action, sport: it.sport });
        showRow(it);
      });
      panel.appendChild(b);
    }
    if (latest) tile(latest, 'Latest final', 'final');
    if (upcoming) tile(upcoming, 'Up next', 'upcoming');
    else if (waiting) tile(waiting, 'Awaiting final', 'waiting');
    if (panel.childElementCount < 2) {
      var explore = link('ms-game', '/sports-simulators/today/', '');
      explore.appendChild(el('span', null, 'Last 24 hours'));
      explore.appendChild(el('strong', null, 'Community simulations'));
      explore.appendChild(el('span', null, 'Find another matchup →'));
      panel.appendChild(explore);
    }
    return panel;
  }

  function render(data) {
    var items = (data && data.items) || [];
    var s = (data && data.summary) || { graded: 0, hits: 0, misses: 0, pending: 0 };
    track('my_sims_viewed', { items: items.length, graded: s.graded });
    if (!items.length) return empty();
    root.textContent = '';
    var stats = el('div', 'ms-stats');
    var sports = Array.from(new Set(items.map(function (it) { return it.sport; })))
      .filter(function (key) { return /^(nba|nfl|nhl|mlb)$/.test(key); }).sort();
    var recent = items.filter(function (it) {
      return sports.indexOf(it.sport) !== -1 && Number.isFinite(timestamp(it.recorded_at));
    }).sort(function (a, b) { return timestamp(b.recorded_at) - timestamp(a.recorded_at); })[0];
    var controls = el('div', 'ms-sports');
    var select = el('select');
    select.setAttribute('aria-label', 'Filter simulations by sport');
    select.appendChild(new Option('All sports', ''));
    sports.forEach(function (key) { select.appendChild(new Option(key.toUpperCase(), key)); });
    controls.appendChild(select);
    var next = link('ms-rerun', '/sports-simulators/', 'Choose a simulator');
    next.addEventListener('click', function () {
      track('my_sims_continue', { sport: select.value || (recent && recent.sport) || 'all' });
    });
    controls.appendChild(next);
    var recap = dailyRecap(items, function (it) {
      select.value = it.sport;
      summarize();
      filters.firstElementChild.click();
      var target = rows[items.indexOf(it)];
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'center' });
    });
    root.appendChild(recap);
    root.appendChild(controls);
    root.appendChild(stats);
    var accuracy = el('p', 'ms-note');
    accuracy.setAttribute('aria-live', 'polite');
    root.appendChild(accuracy);

    function summarize() {
      var key = select.value;
      var subset = items.filter(function (it) { return !key || it.sport === key; });
      var finals = subset.filter(comparable);
      var hits = finals.filter(function (it) { return it.hit === true; }).length;
      var misses = finals.filter(function (it) { return it.hit === false; }).length;
      var pending = subset.filter(function (it) { return it.game && it.game.status === 'pending'; }).length;
      if (!key) { hits = s.hits; misses = s.misses; pending = s.pending; }
      var graded = hits + misses;
      stats.textContent = '';
      [[key ? subset.length : data.items_total || items.length, 'Matchups simulated'],
       [graded ? hits + '-' + misses : '0-0', 'Moneyline record'],
       [graded ? Math.round(100 * hits / graded) + '%' : '-', 'Moneyline hit rate'], [pending, 'Games pending']].forEach(function (x) {
        var c = el('div', 'ms-stat'); c.appendChild(el('b', null, x[0])); c.appendChild(el('span', null, x[1])); stats.appendChild(c);
      });
      var sport = key || (recent && recent.sport);
      next.href = sport ? '/' + sport + '-simulator/?src=my_sims' : '/sports-simulators/';
      next.textContent = key ? 'Run a new ' + key.toUpperCase() + ' simulation' :
        sport ? 'Back to the ' + sport.toUpperCase() + ' simulator' : 'Choose a simulator';
      var note = data.items_total > items.length ? 'Sport breakdowns cover the latest ' + items.length + ' matchups. ' : '';
      if (key && finals.length) {
        var sums = finals.reduce(function (acc, it) {
          var a = it.simulated_score.away - it.game.final.away;
          var h = it.simulated_score.home - it.game.final.home;
          return [acc[0] + Math.abs(a - h), acc[1] + Math.abs(a + h)];
        }, [0, 0]);
        var unit = key === 'mlb' ? 'runs' : key === 'nhl' ? 'goals' : 'points';
        note += 'Average absolute error across ' + finals.length + ' pregame ' + (finals.length === 1 ? 'projection' : 'projections') +
          ' (' + unit + ') · Margin ' + (sums[0] / finals.length).toFixed(1) + ' · Total ' + (sums[1] / finals.length).toFixed(1);
      } else if (key) note += 'Score comparisons appear once a pregame projection has a final score.';
      else if (sports.length) note += 'Choose a sport to see how close your projected margins and totals were.';
      accuracy.textContent = note;
      if (marketNote) marketNote.hidden = !!key;
    }
    var rules = el('details', 'ms-history ms-note');
    rules.appendChild(el('summary', null, 'How grading works'));
    rules.appendChild(el('div', null, 'We grade the winner of your last saved simulated score before each game starts. Win probabilities may favor a different team. Unmatched games are excluded. Margin and total errors measure how far projections missed in either direction.'));
    rules.appendChild(el('div', null, 'Spread and total records use ESPN closing lines. Pushes and missing lines do not count as losses. These records measure simulation accuracy only.'));
    var marketNote;
    var mk = data && data.markets && data.markets.all;
    if (mk) {
      var rec = function (m) { return m.wins + '-' + m.losses + (m.pushes ? '-' + m.pushes : '') + (m.graded ? ' (' + Math.round(100 * m.wins / m.graded) + '%)' : ''); };
      marketNote = el('p', 'ms-note', 'ESPN closing lines · Spread ' + rec(mk.spread) + ' · Totals ' + rec(mk.total));
      root.appendChild(marketNote);
    }
    root.appendChild(rules);

    var filters = el('div', 'ms-filters');
    var list = el('div', 'ms-list');
    var rows = items.map(row);
    rows.forEach(function (r) { list.appendChild(r); });
    /* MY_SIMS_FILTERS_20261130: rows with no matched game ("none") or a game under review
       ("conflict") matched neither Final nor Pending, so only All showed them. They are never
       graded, so they get their own filter. A filter with no rows says so. */
    var FILTER_EMPTY = { final: 'No final games yet.', pending: 'No games pending right now.', other: 'Every simulation here has a real game to grade.' };
    var none = el('p', 'ms-filter-empty ms-note'); none.hidden = true;
    function matches(st, key) { return key === 'all' || (key === 'other' ? st !== 'final' && st !== 'pending' : st === key); }
    [['all', 'All'], ['final', 'Final'], ['pending', 'Pending'], ['other', 'Not graded']].forEach(function (f, i) {
      var b = el('button', null, f[1]);
      b.type = 'button';
      b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(filters.children, function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        statusKey = f[0];
        applyFilters();
      });
      filters.appendChild(b);
    });
    var statusKey = 'all';
    function applyFilters() {
      var shown = 0;
      rows.forEach(function (r, i) {
        var on = (!select.value || items[i].sport === select.value) && matches(r.getAttribute('data-status'), statusKey);
        r.style.display = on ? '' : 'none';
        if (on) shown++;
      });
      none.textContent = FILTER_EMPTY[statusKey] || ''; none.hidden = shown > 0;
    }
    select.addEventListener('change', function () {
      summarize(); applyFilters();
      track('my_sims_sport_filter', { sport: select.value || 'all' });
    });
    summarize();
    root.appendChild(filters);
    root.appendChild(list);
    root.appendChild(none);
  }

  var S = window.TMRSession;
  var t = token();
  if (!t && !(S && S.hasTokens && S.hasTokens())) return gate();
  var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  var timer = setTimeout(function () { try { ctrl && ctrl.abort(); } catch (e) {} }, 20000);
  /* TMRSession.authFetch refreshes an expired access token first, so a member
     whose 15 minute token lapsed is not told to log in again. */
  var req = (S && typeof S.authFetch === 'function')
    ? S.authFetch(API + '/api/sim-archive/mine', { signal: ctrl ? ctrl.signal : undefined })
    : fetch(API + '/api/sim-archive/mine', { headers: { Authorization: 'Bearer ' + t }, signal: ctrl ? ctrl.signal : undefined });
  req
    .then(function (r) {
      clearTimeout(timer);
      if (r.status === 401 || r.status === 403) { gate(); return null; }
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    })
    .then(function (d) { if (d) render(d); })
    .catch(function () { clearTimeout(timer); failed(); });
})();
