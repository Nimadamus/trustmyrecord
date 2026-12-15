/* =============================================================================
   TREND SPOTTER — research workspace
   -----------------------------------------------------------------------------
   Presentation only. Every record, unit and ROI figure on this page is computed
   server-side by services/trendQueryEngine.js and arrives already settled; this
   file never grades a game, never re-derives a record and never fills a gap
   with an estimate. If the API cannot answer, the page says so.

   Capability-driven: the league tabs, market tabs, situation list and team
   pickers are all built from GET /trendspotter/capabilities, so an option can
   never appear on screen without data behind it.
   ============================================================================= */
(function () {
  'use strict';

  function apiBase() {
    if (window.CONFIG && window.CONFIG.api && window.CONFIG.api.baseUrl) {
      return String(window.CONFIG.api.baseUrl).replace(/\/+$/, '');
    }
    return 'https://api.trustmyrecord.com/api';
  }

  var MARKET_ORDER = ['moneyline', 'spread', 'total', 'team_total', 'first_half', 'first_five', 'props'];
  var MARKET_LABELS = {
    moneyline: 'Moneyline', spread: 'Spread', total: 'Total',
    team_total: 'Team Total', first_half: 'First Half', first_five: 'First Five', props: 'Props'
  };
  // On phones each evidence row becomes a stacked card, so 25 of them makes a
  // very long page. Show fewer by default there; "Show all N" still reveals
  // every game, and nothing is ever silently dropped.
  function isNarrow() { return window.matchMedia && window.matchMedia('(max-width: 760px)').matches; }
  function visibleTableRows() { return isNarrow() ? 10 : 25; }
  // A full MLB slate is ~15 games; showing them all pushes the workspace below
  // the fold, which is the exact problem this redesign exists to fix.
  function visibleMatchups() { return isNarrow() ? 4 : 8; }

  var EXAMPLES = [
    { label: 'Celtics at home as a favorite', note: 'NBA spread, since 2024',
      state: { sport: 'NBA', team: 'BOS', market: 'spread', venue: 'home', situation: 'favorite', seasonFrom: 2024 } },
    { label: 'Chiefs as a favorite', note: 'NFL moneyline, since 2023',
      state: { sport: 'NFL', team: 'KC', market: 'moneyline', situation: 'favorite', seasonFrom: 2023 } },
    { label: 'Oilers at home on the moneyline', note: 'NHL moneyline, since 2024',
      state: { sport: 'NHL', team: 'EDM', market: 'moneyline', venue: 'home', seasonFrom: 2024 } },
    { label: 'Dodgers on the road as a favorite', note: 'MLB moneyline, since 2024',
      state: { sport: 'MLB', team: 'LAD', market: 'moneyline', venue: 'away', situation: 'favorite', seasonFrom: 2024 } }
  ];

  var caps = null;
  var capsBySport = {};
  var state = {
    sport: 'MLB', team: '', opponent: '', market: 'moneyline', side: 'over',
    venue: 'any', situation: 'any', seasonFrom: '', seasonTo: '', rest: 'any', lastN: '',
    lineMin: '', lineMax: '', totalMin: '', totalMax: '', priceMin: '', priceMax: '',
    minGames: 10
  };
  /* TS_BUGHUNT_20261116. Back/forward restores exactly the URL's query, so it starts from these. */
  var DEFAULT_STATE = JSON.parse(JSON.stringify(state));
  var queryToken = 0;       // a response for an older query (or one the page moved away from) is dropped
  var lastResultKey = '';   // the query that produced lastResult: Save and Share use it, not the live form
  var restoringUrl = false; // set while back/forward rebuilds the page: nothing writes history then
  var matchups = [];
  var matchupStatus = 'idle';
  var running = false;
  var lastResult = null;
  var tableExpanded = false;
  var chartView = 'units';

  /* TRENDSPOTTER_FREE_PRO_GATE_20260912.

     The API decides what this viewer receives. A free or anonymous response
     physically omits units, ROI, average price, the market-implied rate and
     the per-game price and units, and says so in result.entitlement.

     So the page must never print a dash where a paid field would go: a dash
     reads as "we have no data", which is untrue and makes the tool look
     broken. It says what the field is and where it lives instead. Every
     piece of free EVIDENCE is rendered exactly as before. */
  function isProResult(data) {
    if (!data) return false;
    if (data.entitlement) return data.entitlement.financials === true;
    /* No entitlement marker means a pre-gate response from an older backend,
       which sends every field to everybody. Render what was actually received:
       the SERVER is the gate, and this page can only ever display what it was
       given. This branch is what makes the frontend safe to deploy before the
       backend, and it disappears the moment the gated build is live. */
    return Boolean(data.summary && data.summary.units !== undefined);
  }

  /* A locked metric tile. Same shape as metric(), so the grid does not
     reflow, with the value replaced by what it would take to see it. */
  /* Phase 4 (2026-10-19): every TrendSpotter lock links to the Pro page tagged
     src=trendspotter_lock so the funnel can count it. */
  var PRO_LOCK_HREF = '/premium/?from=trendspotter_lock&src=trendspotter_lock#pricing';
  function proMetric(label, sub) {
    return '<div class="ts-metric ts-metric-pro">' +
      '<dt>' + esc(label) + '</dt>' +
      '<dd><a class="ts-pro-value" href="' + PRO_LOCK_HREF + '">TMR Pro</a>' +
      (sub ? '<small>' + esc(sub) + '</small>' : '') + '</dd></div>';
  }
  var chartData = null;
  var slateExpanded = false;
  var touched = false;   // no red validation copy before the user has tried anything
  var inflight = null;   // AbortController for the query in flight
  var lastRunKey = '';   // guards duplicate submissions of an identical query

  var el = {};
  function $(id) { return document.getElementById(id); }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function sportCaps() { return capsBySport[state.sport] || null; }

  function teamName(id) {
    var c = sportCaps();
    if (!c) return id;
    var hit = c.teams.filter(function (t) { return t.id === id; })[0];
    return hit ? hit.name : id;
  }

  function logo(name, size) {
    if (window.TMRTeamLogo && window.TMRTeamLogo.url) {
      var url = window.TMRTeamLogo.url(name);
      if (url) return '<img src="' + esc(url) + '" alt="" width="' + size + '" height="' + size + '" loading="lazy" ' +
        'onerror="if(this.parentNode){this.parentNode.removeChild(this);}">';
    }
    // No artwork: show nothing. The team name beside this stands on its own.
    return '';
  }

  function signed(n) { return Number(n) > 0 ? '+' + n : String(n); }

  function fmtUnits(n) {
    if (n === null || n === undefined) return null;
    return (n > 0 ? '+' : '') + Number(n).toFixed(2) + 'u';
  }

  // --- fetching ------------------------------------------------------------

  // A momentary gateway hiccup at the edge must not leave the page dead. Only
  // these are worth a second attempt: a 4xx will fail again, and a user abort
  // means the answer is no longer wanted.
  function isTransient(error) {
    if (!error) return false;
    if (error.name === 'AbortError') return false;
    if (!error.status) return true;                 // network / DNS / TLS drop
    return error.status === 502 || error.status === 503 || error.status === 504;
  }

  // Send the member's access token when there is one, so the API can return
  // the paid fields (units, ROI, average price) for a member with access.
  function memberToken() {
    try {
      if (window.TMRSession && window.TMRSession.getAccessToken) {
        var t = window.TMRSession.getAccessToken();
        if (t) return t;
      }
      var keys = ['trustmyrecord_token', 'tmr_token', 'accessToken'];
      for (var i = 0; i < keys.length; i++) {
        var v = window.localStorage.getItem(keys[i]);
        if (v) return v;
      }
    } catch (e) { /* storage blocked: stay anonymous */ }
    return '';
  }

  function authHeaders() {
    var h = { Accept: 'application/json' };
    var t = memberToken();
    if (t) h.Authorization = 'Bearer ' + t;
    return h;
  }

  function attemptJson(url, options) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timedOut = false;
    var timer = controller ? setTimeout(function () { timedOut = true; controller.abort(); }, options.timeout || 20000) : null;
    if (options.register && controller) options.register(controller);
    return fetch(url, {
      headers: authHeaders(),
      signal: controller ? controller.signal : undefined
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (body) {
        /* TS_UNREADABLE_BODY_20261116: a 200 whose body cannot be read (an aborted or cut-off
           read, an empty cached copy) used to resolve as null, and the page then threw on it and
           sat on "Checking data sources" for good. It is now a failure, retried like a dropped
           connection. */
        if (res.ok && (body === null || typeof body !== 'object')) throw new Error('Unreadable response');
        if (!res.ok) {
          var err = new Error((body && body.message) || ('HTTP ' + res.status));
          err.status = res.status;
          err.body = body;
          throw err;
        }
        return body;
      });
    }).then(function (body) {
      if (timer) clearTimeout(timer);
      return body;
    }, function (error) {
      if (timer) clearTimeout(timer);
      /* The page's own timeout is not a user abort: report it as a slow answer, never silently. */
      if (timedOut && error && error.name === 'AbortError') {
        var slow = new Error('Timed out');
        slow.status = 504; slow.timedOut = true;
        throw slow;
      }
      throw error;
    });
  }

  function fetchJson(url, opts) {
    var options = opts || {};
    var left = options.retries || 0;
    function run() {
      return attemptJson(url, options).catch(function (error) {
        if (left <= 0 || !isTransient(error)) throw error;
        left -= 1;
        var wait = (options.retries - left) * 600;
        return new Promise(function (resolve) { setTimeout(resolve, wait); }).then(run);
      });
    }
    return run();
  }

  // --- league tabs ---------------------------------------------------------
  function renderLeagueTabs() {
    var available = caps ? caps.sports.map(function (s) { return s.id; }) : ['MLB'];
    var locked = caps ? caps.unavailable_sports : [];
    el.leagueTabs.innerHTML = available.map(function (id) {
      return '<button type="button" role="tab" data-league="' + esc(id) + '"' +
        ' aria-selected="' + (state.sport === id ? 'true' : 'false') + '"' +
        ' tabindex="' + (state.sport === id ? '0' : '-1') + '">' + esc(id) + '</button>';
    }).concat(locked.map(function (s) {
      // aria-disabled, not disabled: a disabled button eats the click, so a
      // visitor tapping NCAAF got no response at all. Same contract as the
      // market tabs - unselectable, but it says why.
      return '<button type="button" role="tab" class="ts-league-locked" data-locked-league="' + esc(s.id) + '"' +
        ' aria-disabled="true" aria-selected="false" tabindex="-1"' +
        ' data-locked-reason="' + esc(s.reason) + '"' +
        ' title="' + esc(s.reason) + '"' +
        ' aria-label="' + esc(s.id + ', not available. ' + s.reason) + '">' + esc(s.id) + '</button>';
    })).join('');
    renderLeagueNotice();
  }

  // Mirrors #marketNotice: the reason a league is locked, printed under the
  // league row so a click on NCAAB is answered instead of ignored.
  function leagueNoticeEl() {
    var node = document.getElementById('leagueNotice');
    if (!node) {
      node = document.createElement('p');
      node.id = 'leagueNotice';
      node.className = 'ts-tab-notice';
      node.setAttribute('role', 'status');
      node.setAttribute('aria-live', 'polite');
      el.leagueTabs.parentNode.insertBefore(node, el.leagueTabs.nextSibling);
    }
    return node;
  }

  function renderLeagueNotice(reason) {
    var node = leagueNoticeEl();
    node.textContent = reason || '';
    node.hidden = !reason;
  }

  // --- matchup slate -------------------------------------------------------
  function renderSlate() {
    if (matchupStatus === 'loading') {
      el.slateDate.textContent = 'Loading today’s schedule…';
      el.matchupList.innerHTML = '<div class="ts-skeleton"><div></div><div></div></div>';
      return;
    }
    if (matchupStatus === 'error') {
      el.slateDate.textContent = '';
      el.matchupList.innerHTML = '<div class="ts-state"><h3>Schedule unavailable</h3>' +
        '<p>We could not load today’s games. You can still search for any team above.</p>' +
        '<p style="margin-top:14px"><button class="ts-btn ts-btn-ghost ts-btn-sm" type="button" id="retrySlate">Try again</button></p></div>';
      return;
    }
    if (!matchups.length) {
      el.slateDate.textContent = '';
      el.matchupList.innerHTML = '<div class="ts-state"><h3>No games scheduled</h3>' +
        '<p>There is no ' + esc(state.sport) + ' game in the next 36 hours. Search for any team above to research its history.</p></div>';
      return;
    }

    el.slateDate.textContent = matchups.length + ' game' + (matchups.length === 1 ? '' : 's') +
      ' in the next 36 hours · updated from verified game data';

    var cap = visibleMatchups();
    var shown = slateExpanded ? matchups : matchups.slice(0, cap);
    el.matchupList.innerHTML = shown.map(function (m) {
      var selected = state.team && state.opponent &&
        (state.team === m.away_id || state.team === m.home_id) &&
        (state.opponent === m.away_id || state.opponent === m.home_id);
      var time = new Date(m.commence_time);
      var timeStr = isNaN(time.getTime()) ? '' : time.toLocaleString(undefined, {
        weekday: 'short', hour: 'numeric', minute: '2-digit'
      });
      var meta = [];
      if (timeStr) meta.push(esc(timeStr));
      if (m.doubleheader_game) meta.push('Game ' + esc(m.doubleheader_game));
      if (m.market && m.market.total !== null && m.market.total !== undefined) {
        meta.push('O/U <b>' + esc(m.market.total) + '</b>');
      }
      if (m.starters && (m.starters.away || m.starters.home)) {
        meta.push(esc((m.starters.away || 'TBD') + (m.starters.away_hand ? ' (' + m.starters.away_hand + ')' : '')) +
          ' vs ' + esc((m.starters.home || 'TBD') + (m.starters.home_hand ? ' (' + m.starters.home_hand + ')' : '')));
      }
      function row(name, price) {
        return '<span class="ts-mu-row">' + logo(name, 28) +
          '<span class="ts-mu-team">' + esc(name) + '</span>' +
          (price === null || price === undefined ? '' : '<span class="ts-mu-price">' + esc(signed(price)) + '</span>') +
          '</span>';
      }
      return '<button class="ts-matchup" type="button" role="radio" aria-checked="' + (selected ? 'true' : 'false') + '"' +
        ' data-away="' + esc(m.away_id) + '" data-home="' + esc(m.home_id) + '">' +
        row(m.away_team, m.market ? m.market.away_ml : null) +
        row(m.home_team, m.market ? m.market.home_ml : null) +
        '<span class="ts-mu-meta">' + meta.join(' · ') + '</span>' +
        '</button>';
    }).join('') + (matchups.length > cap
      ? '<button class="ts-btn ts-btn-ghost ts-btn-sm ts-slate-more" type="button" id="toggleSlate">' +
        (slateExpanded ? 'Show fewer games' : 'Show all ' + matchups.length + ' games') + '</button>'
      : '');
  }

  // --- market tabs ---------------------------------------------------------
  function renderMarketTabs() {
    var c = sportCaps();
    var supported = c ? c.markets : [];
    var lockedReasons = {};
    (caps ? caps.unavailable_markets : []).forEach(function (m) { lockedReasons[m.id] = m.reason; });

    el.marketTabs.innerHTML = MARKET_ORDER.map(function (id) {
      var open = supported.indexOf(id) !== -1;
      var reason = lockedReasons[id] || (MARKET_LABELS[id] + ' is not available for ' + state.sport + ' yet.');
      var label = (id === 'spread' && c) ? c.spread_label : MARKET_LABELS[id];
      if (open) {
        return '<button class="ts-tab" type="button" role="tab" data-market="' + esc(id) + '"' +
          ' aria-selected="' + (state.market === id ? 'true' : 'false') + '"' +
          ' tabindex="' + (state.market === id ? '0' : '-1') + '">' + esc(label) + '</button>';
      }
      // aria-disabled rather than the disabled attribute: a disabled button
      // swallows the click, so a visitor who taps a locked market gets no
      // response at all and reads the whole tablist as broken. This stays
      // unselectable but still reports why it is unavailable.
      return '<button class="ts-tab ts-tab-locked" type="button" role="tab" data-market="' + esc(id) + '"' +
        ' aria-disabled="true" aria-selected="false" tabindex="-1"' +
        ' data-locked-reason="' + esc(reason) + '"' +
        ' title="' + esc(reason) + '" aria-label="' + esc(label + ', not available. ' + reason) + '">' +
        '<span class="ts-tab-lock" aria-hidden="true">●</span>' + esc(label) +
        '<span class="ts-tab-tag">No data</span></button>';
    }).join('');
    renderMarketNotice();
  }

  // The reason a market is locked, shown under the tablist. It lives outside
  // #marketTabs so re-rendering the tabs does not wipe it, and outside
  // #validationMessage so it does not fight the "choose a team" validator.
  function marketNoticeEl() {
    var node = document.getElementById('marketNotice');
    if (!node) {
      node = document.createElement('p');
      node.id = 'marketNotice';
      node.className = 'ts-tab-notice';
      node.setAttribute('role', 'status');
      node.setAttribute('aria-live', 'polite');
      el.marketTabs.parentNode.insertBefore(node, el.marketTabs.nextSibling);
    }
    return node;
  }

  function renderMarketNotice(reason) {
    var node = marketNoticeEl();
    node.textContent = reason || '';
    node.hidden = !reason;
  }

  // --- filter fields -------------------------------------------------------
  function field(label, id, inner, opts) {
    var o = opts || {};
    return '<div class="ts-field' + (o.wide ? ' ts-field-wide' : '') + '">' +
      '<label for="' + id + '">' + esc(label) + '</label>' + inner +
      (o.hint ? '<span class="ts-hint">' + esc(o.hint) + '</span>' : '') +
      '</div>';
  }

  function select(id, options, value) {
    return '<select id="' + id + '" data-bind="' + id + '">' + options.map(function (o) {
      return '<option value="' + esc(o[0]) + '"' + (String(value) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
    }).join('') + '</select>';
  }

  function numberInput(id, value, placeholder, step, label) {
    return '<input type="number" id="' + id + '" data-bind="' + id + '" value="' + esc(value) + '"' +
      ' placeholder="' + esc(placeholder || '') + '" step="' + esc(step || 'any') + '" inputmode="decimal"' +
      // The moneyline boxes are placeholdered with example odds, so falling back
      // to the placeholder announced them as "-170" and "-110".
      ' aria-label="' + esc(label || placeholder || id) + '">';
  }

  function renderFields() {
    var c = sportCaps();
    if (!c) { el.filterFields.innerHTML = ''; return; }

    var teamOptions = [['', 'Choose a team']].concat(c.teams.map(function (t) { return [t.id, t.name]; }));
    var opponentOptions = [['', 'Choose an opponent']].concat(c.teams
      .filter(function (t) { return t.id !== state.team; })
      .map(function (t) { return [t.id, t.name]; }));

    var seasons = [['', 'All available history']];
    var thisYear = currentSeasonStart(state.sport);
    // TS_DEEP_HISTORY_20261114: the API says how far back each sport goes; the old floors are the fallback.
    var earliest = c.earliest_season > 1900 ? c.earliest_season : (state.sport === 'MLB' ? 2010 : (state.sport === 'NFL' ? 2022 : 2023));
    for (var y = thisYear; y >= earliest; y--) seasons.push([y, 'Since the ' + seasonName(state.sport, y) + ' season']);

    var parts = [];
    parts.push(field('Team', 'f_team', select('f_team', teamOptions, state.team)));

    if (state.market === 'total') {
      parts.push(field('Side', 'f_side', select('f_side', [['over', 'Over'], ['under', 'Under']], state.side)));
    }

    parts.push(field('Venue', 'f_venue', select('f_venue', [
      ['any', 'Either side'], ['home', 'Designated home'], ['away', 'Designated away']
    ], state.venue), { hint: 'Uses the listed home and away teams. Neutral venues are not tagged separately.' }));

    var situations = c.situations.filter(function (s) {
      return !((s.id === 'vs_lhp' || s.id === 'vs_rhp') && state.sport !== 'MLB');
    });
    parts.push(field('Situation', 'f_situation', select('f_situation',
      situations.map(function (s) { return [s.id, s.label]; }), state.situation)));

    if (state.situation === 'head_to_head') {
      parts.push(field('Opponent', 'f_opponent', select('f_opponent', opponentOptions, state.opponent)));
    }

    parts.push(field('Date range', 'f_seasonFrom', select('f_seasonFrom', seasons, state.seasonFrom)));
    // TS_SEASON_TO_20261116: an end to the window, so a past stretch can be studied on its own.
    parts.push(field('Through', 'f_seasonTo', select('f_seasonTo', [['', 'Through today']].concat(
      seasons.slice(1).map(function (o) { return [o[0], 'Through the ' + seasonName(state.sport, o[0]) + ' season']; })), state.seasonTo)));
    // TS_REST_20261116: days off before the game, from the team's own schedule.
    if (c.rest_options && c.rest_options.length) {
      parts.push(field('Rest', 'f_rest', select('f_rest', c.rest_options.map(function (r) { return [r.id, r.label]; }), state.rest),
        { hint: state.sport === 'NFL' ? 'Days between this game and the last one. Week 1 has none.' : 'Days off since the last game. Season openers have none.' }));
    }

    parts.push(field('Most recent', 'f_lastN', select('f_lastN', [
      ['', 'All qualifying games'], [5, 'Last 5'], [10, 'Last 10'], [25, 'Last 25'], [50, 'Last 50'], [100, 'Last 100']
    ], state.lastN)));

    if (state.market === 'spread') {
      parts.push('<div class="ts-field"><span class="ts-field-label" id="lbl_spread">' +
        esc(c.spread_label + ' range') + '</span><div class="ts-range" role="group" aria-labelledby="lbl_spread">' +
        numberInput('f_lineMin', state.lineMin, 'min', '0.5', 'Minimum ' + c.spread_label.toLowerCase()) +
        '<span>to</span>' +
        numberInput('f_lineMax', state.lineMax, 'max', '0.5', 'Maximum ' + c.spread_label.toLowerCase()) + '</div>' +
        '<span class="ts-hint">Negative means laying points.</span></div>');
    }
    if (state.market === 'total') {
      parts.push('<div class="ts-field"><span class="ts-field-label" id="lbl_total">Posted total range</span>' +
        '<div class="ts-range" role="group" aria-labelledby="lbl_total">' +
        numberInput('f_totalMin', state.totalMin, 'min', '0.5', 'Minimum posted total') +
        '<span>to</span>' +
        numberInput('f_totalMax', state.totalMax, 'max', '0.5', 'Maximum posted total') + '</div>' +
        '<span class="ts-hint">The total each game closed at.</span></div>');
    }
    if (state.market === 'moneyline') {
      parts.push('<div class="ts-field"><span class="ts-field-label" id="lbl_price">Price range</span>' +
        '<div class="ts-range" role="group" aria-labelledby="lbl_price">' +
        numberInput('f_priceMin', state.priceMin, '-170', '5', 'Minimum price') +
        '<span>to</span>' +
        numberInput('f_priceMax', state.priceMax, '-110', '5', 'Maximum price') + '</div>' +
        '<span class="ts-hint">American odds on this team.</span></div>');
    }

    parts.push(field('Minimum games', 'f_minGames',
      '<input type="number" id="f_minGames" data-bind="f_minGames" min="1" step="1" value="' + esc(state.minGames) + '">'));

    el.filterFields.innerHTML = parts.join('');
  }

  // --- query summary -------------------------------------------------------
  function summaryText() {
    if (!state.team) return 'Pick a matchup or choose a team to get started.';
    var c = sportCaps();
    var name = teamName(state.team);
    var venue = state.venue === 'home' ? ' at home' : state.venue === 'away' ? ' on the road' : '';
    var sit = '';
    if (state.situation === 'favorite') sit = ' as a favorite';
    else if (state.situation === 'underdog') sit = ' as an underdog';
    else if (state.situation === 'after_win') sit = ' after a win';
    else if (state.situation === 'after_loss') sit = ' after a loss';
    else if (state.situation === 'vs_lhp') sit = ' against left-handed starters';
    else if (state.situation === 'vs_rhp') sit = ' against right-handed starters';
    else if (state.situation === 'head_to_head') sit = state.opponent ? ' against the ' + teamName(state.opponent) : ' head to head';

    var market;
    if (state.market === 'total') market = ' games going ' + (state.side === 'over' ? 'Over' : 'Under');
    else if (state.market === 'spread') market = ' against the ' + (c ? c.spread_label.toLowerCase() : 'spread');
    else market = ' on the moneyline';

    var range = '';
    if (state.market === 'moneyline' && (state.priceMin !== '' || state.priceMax !== '')) {
      range = ', priced ' + (state.priceMin !== '' ? signed(state.priceMin) : 'any') +
        ' to ' + (state.priceMax !== '' ? signed(state.priceMax) : 'any');
    } else if (state.market === 'spread' && (state.lineMin !== '' || state.lineMax !== '')) {
      range = ', on a ' + (state.lineMin !== '' ? state.lineMin : 'any') + ' to ' + (state.lineMax !== '' ? state.lineMax : 'any') + ' line';
    } else if (state.market === 'total' && (state.totalMin !== '' || state.totalMax !== '')) {
      range = ', with a total of ' + (state.totalMin !== '' ? state.totalMin : 'any') + ' to ' + (state.totalMax !== '' ? state.totalMax : 'any');
    }

    var window_ = state.lastN ? ', last ' + state.lastN + ' games' : (state.seasonFrom ? ', since the ' + seasonName(state.sport, state.seasonFrom) + ' season' : '');
    if (state.side === 'against' && state.market !== 'total') return 'Betting against the ' + name + market + venue + sit + range + window_ + '.';
    return name + market + venue + sit + range + window_ + '.';
  }

  function renderSummary() {
    el.querySummary.textContent = summaryText();
    var c = sportCaps();
    var chips = [];
    if (state.team) chips.push(['League', state.sport]);
    chips.push(['Market', (state.market === 'spread' && c) ? c.spread_label : MARKET_LABELS[state.market]]);
    chips.push(['Min games', state.minGames]);
    el.queryChips.innerHTML = chips.map(function (chip) {
      return '<div><dt>' + esc(chip[0]) + '</dt><dd>' + esc(chip[1]) + '</dd></div>';
    }).join('');

    var problem = validate();
    el.validation.textContent = problem ? problem.message : '';
    // Stay neutral until the user has actually tried to run something; a red
    // "choose a team" on first paint reads as an error the visitor caused.
    el.validation.setAttribute('data-tone', problem && touched ? 'error' : 'info');
    var blocked = Boolean(problem) || running;
    el.runTrend.disabled = blocked;
    el.runTrendSide.disabled = blocked;
    el.runTrend.textContent = running ? 'Running…' : 'Run Trend';
    el.runTrendSide.textContent = running ? 'Running…' : 'Run Trend';
  }

  function validate() {
    if (!state.team) return { field: 'f_team', message: 'Choose a team, or pick a matchup above.' };
    if (state.situation === 'head_to_head' && !state.opponent) {
      return { field: 'f_opponent', message: 'Head-to-head needs an opponent.' };
    }
    if (state.seasonFrom && state.seasonTo && Number(state.seasonFrom) > Number(state.seasonTo)) {
      return { field: 'f_seasonTo', message: 'The last season is before the first season.' };
    }
    var pairs = [['lineMin', 'lineMax', 'spread'], ['totalMin', 'totalMax', 'total'], ['priceMin', 'priceMax', 'price']];
    for (var i = 0; i < pairs.length; i++) {
      var lo = state[pairs[i][0]], hi = state[pairs[i][1]];
      if (lo !== '' && hi !== '' && Number(lo) > Number(hi)) {
        return { field: 'f_' + pairs[i][0], message: 'The ' + pairs[i][2] + ' range starts above where it ends.' };
      }
    }
    if (Number(state.minGames) < 1) return { field: 'f_minGames', message: 'Minimum games must be at least 1.' };
    return null;
  }

  // --- URL state -----------------------------------------------------------
  var URL_KEYS = ['sport', 'team', 'opponent', 'market', 'side', 'venue', 'situation', 'rest',
    'seasonFrom', 'seasonTo', 'lastN', 'lineMin', 'lineMax', 'totalMin', 'totalMax', 'priceMin', 'priceMax', 'minGames'];

  // True when the URL currently in the address bar was PUT there by a run or
  // by the back/forward button. Overwriting one of those with replaceState is
  // what made the back button need two presses: the entry a run had pushed was
  // silently rewritten by the next dropdown change, and the following run then
  // pushed a second, identical entry.
  var urlEntryIsNavigable = false;

  function writeUrl(replace) {
    if (restoringUrl) return;
    var params = new URLSearchParams();
    URL_KEYS.forEach(function (k) {
      var v = state[k];
      if (v === '' || v === null || v === undefined) return;
      if (k === 'venue' && v === 'any') return;
      if (k === 'situation' && v === 'any') return;
      if (k === 'rest' && v === 'any') return;
      if (k === 'side' && state.market !== 'total' && v !== 'against') return;
      if (k === 'opponent' && state.situation !== 'head_to_head') return;
      params.set(k, v);
    });
    var url = window.location.pathname + (params.toString() ? '?' + params.toString() : '');
    if (url === window.location.pathname + window.location.search) {
      // Nothing moved. Pushing here is what produced two adjacent, identical
      // history entries, so one back press looked like it did nothing.
      if (!replace) urlEntryIsNavigable = true;
      return;
    }
    if (replace && !urlEntryIsNavigable) window.history.replaceState(null, '', url);
    else window.history.pushState(null, '', url);
    urlEntryIsNavigable = !replace;
  }

  /** Read and VALIDATE every URL parameter before it touches state. */
  function readUrl() {
    var p = new URLSearchParams(window.location.search || '');
    var sport = String(p.get('sport') || '').toUpperCase();
    if (capsBySport[sport]) state.sport = sport;

    var c = sportCaps();
    if (!c) return;

    var team = String(p.get('team') || '').toUpperCase();
    if (c.teams.some(function (t) { return t.id === team; })) state.team = team;
    var opp = String(p.get('opponent') || '').toUpperCase();
    if (opp && opp !== team && c.teams.some(function (t) { return t.id === opp; })) state.opponent = opp;

    // Legacy deep links used ?matchup=Away Team@Home Team with full names.
    // Translate them to the franchise ids rather than dropping the link.
    if (!state.team) {
      var legacy = String(p.get('matchup') || '').split('@');
      if (legacy.length === 2) {
        var byName = function (n) {
          var needle = n.trim().toLowerCase();
          var hit = c.teams.filter(function (t) {
            return t.name.toLowerCase() === needle ||
              t.aliases.some(function (a) { return a.toLowerCase() === needle; });
          })[0];
          return hit ? hit.id : '';
        };
        var awayId = byName(legacy[0]);
        var homeId = byName(legacy[1]);
        if (homeId) { state.team = homeId; state.opponent = awayId || ''; }
      }
    }

    var market = String(p.get('market') || '').toLowerCase();
    if (c.markets.indexOf(market) !== -1) state.market = market;

    var side = String(p.get('side') || '').toLowerCase();
    if (side === 'over' || side === 'under' || side === 'against') state.side = side;
    if (state.market === 'total' && state.side === 'against') state.side = 'over';
    if (state.market !== 'total' && state.side !== 'against') state.side = 'over';

    var venue = String(p.get('venue') || '').toLowerCase();
    if (['any', 'home', 'away'].indexOf(venue) !== -1) state.venue = venue;

    var sit = String(p.get('situation') || '').toLowerCase();
    if (c.situations.some(function (s) { return s.id === sit; })) state.situation = sit;

    var thisYear = new Date().getFullYear();
    var season = parseInt(p.get('seasonFrom'), 10);
    if (isFinite(season) && season >= 1960 && season <= thisYear) state.seasonFrom = season;
    var seasonTo = parseInt(p.get('seasonTo'), 10);
    if (isFinite(seasonTo) && seasonTo >= 1960 && seasonTo <= thisYear) state.seasonTo = seasonTo;
    var rest = String(p.get('rest') || 'any');
    if ((c.rest_options || []).some(function (r) { return r.id === rest; })) state.rest = rest;

    var lastN = parseInt(p.get('lastN'), 10);
    if ([5, 10, 25, 50, 100].indexOf(lastN) !== -1) state.lastN = lastN;

    ['lineMin', 'lineMax', 'totalMin', 'totalMax', 'priceMin', 'priceMax'].forEach(function (k) {
      var raw = p.get(k);
      var n = Number(raw);
      if (raw !== null && raw !== '' && isFinite(n) && Math.abs(n) <= 100000) state[k] = n;
    });

    var min = parseInt(p.get('minGames'), 10);
    if (isFinite(min) && min >= 1 && min <= 1000) state.minGames = min;
  }

  // --- running a query -----------------------------------------------------
  function queryParams() {
    var p = new URLSearchParams();
    p.set('sport', state.sport);
    p.set('team', state.team);
    p.set('market', state.market);
    if (state.market === 'total') p.set('side', state.side);
    else if (state.side === 'against') p.set('side', 'against');
    if (state.venue !== 'any') p.set('venue', state.venue);
    if (state.situation !== 'any') p.set('situation', state.situation);
    if (state.situation === 'head_to_head' && state.opponent) p.set('opponent', state.opponent);
    if (state.seasonFrom) p.set('seasonFrom', state.seasonFrom);
    if (state.seasonTo) p.set('seasonTo', state.seasonTo);
    if (state.rest && state.rest !== 'any') p.set('rest', state.rest);
    if (state.lastN) p.set('lastN', state.lastN);
    ['lineMin', 'lineMax', 'totalMin', 'totalMax', 'priceMin', 'priceMax'].forEach(function (k) {
      if (state[k] !== '' && state[k] !== null && state[k] !== undefined) p.set(k, state[k]);
    });
    p.set('minGames', state.minGames);
    return p;
  }

  /* Moving to a matchup, another league or a reset: the query in flight is no longer wanted. */
  function cancelQuery() {
    queryToken++;
    if (inflight) { inflight.abort(); inflight = null; }
    running = false;
    lastRunKey = '';
    if (el && el.results) el.results.setAttribute('aria-busy', 'false');
  }

  function runQuery() {
    touched = true;
    sheetToken++;
    var problem = validate();
    if (problem) {
      renderSummary();
      var target = document.getElementById(problem.field);
      if (target) { target.setAttribute('aria-invalid', 'true'); target.focus(); }
      return;
    }
    var key = queryParams().toString();
    // Duplicate-submission guard: an identical query already running, or
    // already on screen, is not fetched again.
    if (running && key === lastRunKey) return;
    if (!running && key === lastRunKey && lastResult) return;

    if (inflight) { inflight.abort(); inflight = null; }
    var token = ++queryToken;
    lastRunKey = key;
    running = true;
    tableExpanded = false;
    writeUrl(false);
    renderSummary();
    el.results.setAttribute('aria-busy', 'true');
    el.resultsBody.innerHTML = '<div class="ts-state ts-skeleton" role="status" aria-label="Running trend">' +
      '<div></div><div></div><div></div><div></div></div>';

    fetchJson(apiBase() + '/trendspotter/query?' + key, {
      timeout: 25000,
      register: function (ctrl) { inflight = ctrl; }
    }).then(function (data) {
      if (token !== queryToken) return;
      running = false;
      inflight = null;
      lastResult = data;
      lastResultKey = key;
      el.results.setAttribute('aria-busy', 'false');
      renderResult(data);
      renderSummary();
    }, function (error) {
      if (token !== queryToken) return;
      if (error && error.name === 'AbortError') return;
      running = false;
      inflight = null;
      el.results.setAttribute('aria-busy', 'false');
      renderSummary();
      if (error && error.status === 400 && error.body) { renderResult(error.body); return; }
      var slow = error && error.status === 504;
      renderState('error',
        slow ? 'That query took too long' : 'We could not run that trend',
        slow ? 'Narrow the date range and try again.'
             : 'The research service did not respond. Please try again in a moment.',
        '<button class="ts-btn ts-btn-ghost ts-btn-sm" type="button" id="retryQuery">Try again</button>');
    });
  }

  // --- results -------------------------------------------------------------
  function renderState(tone, title, body, extraHtml) {
    el.resultsBody.innerHTML = '<div class="ts-state" data-tone="' + esc(tone) + '">' +
      '<h3>' + esc(title) + '</h3><p>' + esc(body) + '</p>' +
      (extraHtml ? '<p style="margin-top:16px">' + extraHtml + '</p>' : '') + '</div>';
  }

  function renderEmptyState() {
    el.resultsBody.innerHTML = '<div class="ts-state">' +
      '<h3>Your result will appear here</h3>' +
      '<p>Pick a matchup and a market, set your conditions, then run the trend. ' +
      'Every result shows the exact games behind it.</p>' +
      '<div class="ts-examples">' + EXAMPLES.map(function (e, i) {
        return '<button class="ts-example" type="button" data-example="' + i + '">' +
          '<strong>' + esc(e.label) + '</strong><span>' + esc(e.note) + '</span>' +
          '<em>Run this example</em></button>';
      }).join('') + '</div></div>';
  }

  // The API rounds win_rate to two decimals. Rounding THAT to the one decimal
  // the page prints rounds twice: 69-33 is 67.647%, which must read 67.6%, but
  // 67.65 rounded again reads 67.7%. Derive the printed figure from the counts.
  function winRatePct(s) {
    var decided = (s.decided_games !== null && s.decided_games !== undefined)
      ? s.decided_games : (s.wins + s.losses);
    if (!decided) return s.win_rate === null ? null : s.win_rate;
    return (100 * s.wins) / decided;
  }

  // TS_DESIGN_20261116: a date never breaks at its hyphens (a phone split 2026-11-07 into 2026- / 11-07).
  function nbDate(d) { return String(d).replace(/-/g, '‑'); }

  function metric(label, value, sub, tone) {
    if (value === null || value === undefined) return '';
    return '<div class="ts-metric"' + (tone ? ' data-tone="' + esc(tone) + '"' : '') + '>' +
      '<dt>' + esc(label) + '</dt><dd>' + esc(value) +
      (sub ? '<small>' + esc(sub) + '</small>' : '') + '</dd></div>';
  }

  /**
   * Performance chart. Three views over the same sample, drawn inline as SVG so
   * the page loads no charting library.
   *
   * "Cumulative units" plots ONLY the games that carry a closing price. A game
   * with no recorded price cannot move a units line, and padding the series
   * with flat points stretched a five-season price history across a sixteen-
   * season date axis, which read as a broken chart.
   *
   * A bare equity curve is not worth much on its own: every -110 line drifts
   * down, so a losing line proves nothing by itself. The curve is therefore
   * drawn against the range a bettor taking these exact closing prices would
   * finish inside 95% of the time if the closing line were fair. Inside the
   * band is noise. Outside it is a result the price does not explain.
   *
   * "Rolling form" answers the other question a record cannot: whether the
   * result is one bad stretch or a standing tendency.
   *
   * "Win rate" plots the running win percentage over every decided game, which
   * is available for the whole history even where old prices are not, against
   * the break-even rate the prices actually demanded.
   *
   * Axis labels are HTML, not SVG <text>: the plot stretches to the container
   * with preserveAspectRatio="none", which would squash any text inside it to
   * an unreadable smear on a phone. Horizontal gridlines survive that stretch,
   * so they stay in the SVG.
   */
  var TS_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var ROLL_WINDOWS = [10, 25, 50, 100];

  /* TS_CONFIDENCE_20261116. The luck test from the engine, stated with its method and the fixed
     reminder that a past trend predicts nothing. Free viewers see what the tile is, not the verdict. */
  /* PHASE4_20261215: exact two-sided binomial p-value vs 50% + break-even American price
     alongside the existing 95% Wilson interval so bettors separate real signal from noise. */
  function tsLogFact(k) {
    if (k <= 1) return 0;
    if (k < 30) {
      var acc = 0;
      for (var i = 2; i <= k; i++) acc += Math.log(i);
      return acc;
    }
    // Stirling series (accurate to <1e-10 for k >= 30)
    return k * Math.log(k) - k + 0.5 * Math.log(2 * Math.PI * k) + 1 / (12 * k);
  }
  function tsBinomTwoSidedP(wins, n) {
    if (!Number.isSafeInteger(n) || n <= 0) return null;
    if (n > 2000) {
      // Continuity-corrected normal approximation for very large N
      var z = Math.abs((wins - 0.5 * n)) / Math.sqrt(0.25 * n);
      // Abramowitz & Stegun erfc approximation
      var t = 1 / (1 + 0.2316419 * z);
      var d = 0.3989422804 * Math.exp(-0.5 * z * z);
      var tail = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
      return Math.min(1, Math.max(0, 2 * tail));
    }
    var k = Math.min(wins, n - wins);
    var logN = tsLogFact(n) - n * Math.LN2;
    var sum = 0;
    for (var j = 0; j <= k; j++) {
      sum += Math.exp(logN - tsLogFact(j) - tsLogFact(n - j));
    }
    return Math.min(1, Math.max(0, 2 * sum));
  }
  function tsBreakEvenAm(p) {
    if (!(p > 0.01 && p < 0.99)) return null;
    var v = p >= 0.5 ? -Math.round((100 * p) / (1 - p)) : Math.round((100 * (1 - p)) / p);
    return (v > 0 ? '+' : '') + String(v);
  }

  function rateInterval(s) {
    var n = s.decided_games;
    if (!Number.isSafeInteger(n) || n <= 0 || !Number.isSafeInteger(s.wins) ||
        !Number.isSafeInteger(s.losses) || s.wins < 0 || s.losses < 0 || s.wins + s.losses !== n) return '';
    var p = s.wins / n, z = 1.959963984540054, zz = z*z;
    var center = (s.wins + zz/2) / (n + zz);
    var margin = z * Math.sqrt(n*p*(1-p) + zz/4) / (n + zz);
    var pVal = tsBinomTwoSidedP(s.wins, n);
    var pStr = pVal == null ? '' : (pVal < 0.001 ? '<0.001' : pVal.toFixed(3));
    var sigLabel = n < 15
      ? 'Small sample (high variance)'
      : (pVal != null && pVal < 0.05 && n >= 20
        ? 'Statistically notable vs 50% (p = ' + pStr + ')'
        : 'Within normal variance vs 50% (p = ' + pStr + ')');
    var beAm = tsBreakEvenAm(p);
    var beLine = beAm
      ? ' Break-even price for ' + (100 * p).toFixed(1) + '% wins is ' + beAm + ' (paying heavier juice still loses money).'
      : '';
    return '<div class="ts-phase4-sig" data-ts-sig="1" style="margin:10px 0 6px;padding:10px 12px;border-radius:10px;border:1px solid rgba(84,230,255,.24);background:rgba(84,230,255,.06);font-size:12.5px;line-height:1.5;color:inherit;">' +
      '<strong style="color:#54e6ff;">Signal check:</strong> ' + esc(sigLabel) + '.' + esc(beLine) +
      ' <span style="display:inline-flex;gap:10px;margin-left:6px;flex-wrap:wrap;"><a href="/model-builder/" style="color:#7dd3fc;font-weight:700;text-decoration:underline;">Paper-track in Model Builder \u2192</a>' +
      '<a href="/sports-simulators/" style="color:#7dd3fc;font-weight:700;text-decoration:underline;">Run 10k-trial Simulator \u2192</a></span></div>' +
      '<details class="ts-chart-note ts-rate-range"><summary>Win rate \u00b7 95% Wilson interval ' +
      (100*Math.max(0,center-margin)).toFixed(1) + '% to ' + (100*Math.min(1,center+margin)).toFixed(1) +
      '%</summary><p>Based on ' + n.toLocaleString() + ' wins and losses combined, including decisions without prices. Pushes are excluded. ' +
      'This assumes independent games with a common win probability. Related games and selecting a trend after searching many filters can make this range misleading. ' +
      'It does not estimate future profit or the probability of winning the next game.</p></details>';
  }

  function confidenceHtml(s, pro) {
    if (!pro) {
      return '<div class="ts-confidence" data-level="locked"><p class="ts-confidence-label">Price comparison</p>' +
        '<p class="ts-confidence-detail">Comparing this record with the available prices is part of ' +
        '<a href="' + PRO_LOCK_HREF + '">TMR Pro</a>. Past results never guarantee a future outcome.</p></div>';
    }
    var c = s.confidence;
    if (!c) return '';
    return '<div class="ts-confidence" data-level="' + esc(c.level) + '">' +
      '<p class="ts-confidence-label"><span class="ts-confidence-dot" aria-hidden="true"></span>Price comparison · ' + esc(c.label) + '</p>' +
      '<p class="ts-confidence-detail">' + esc(c.detail) + '</p>' +
      '<p class="ts-confidence-note">' + esc(c.note) + '</p></div>';
  }

  /* TS_SAVED_20261116. Signed out, saved trends live in this browser. Each entry keeps the query and
     the numbers as they stood when saved.
     TS_SAVED_ACCOUNT_20261116. Signed in, they live on the member's account (every device); the
     browser list is offered once for copying in, never uploaded silently. If the account list cannot
     be read the page keeps using the browser list. */
  var SAVED_KEY = 'tmr.trendspotter.saved.v1';
  var IMPORT_OFFERED_KEY = 'tmr.trendspotter.import.offered.v1';
  var accountSaved = null;      // null = browser mode; array = the member's account list
  var savedBusy = false;
  function fromAccount(it) {
    var q = new URLSearchParams();
    Object.keys(it.query || {}).forEach(function (k) { q.set(k, it.query[k]); });
    var s = it.summary || {};
    return { id: it.id, key: q.toString(), statement: it.name || s.statement, record: s.record || '\u2014',
      win_rate: s.win_rate === undefined ? null : s.win_rate,
      sample: s.sample === undefined || s.sample === null ? '\u2014' : s.sample,
      units: s.units === undefined ? null : s.units, roi: s.roi === undefined ? null : s.roi,
      confidence: s.confidence || null, supported: it.supported !== false,
      saved_at: localDay(it.last_run_at || it.created_at) };
  }
  /* The viewer's own calendar day, not the UTC one (an evening save in California is not tomorrow). */
  function localDay(ts) {
    var d = new Date(ts);
    if (!ts || isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  /* The account stores the query as an object whose key order the database does not keep, so two
     keys for the same trend are compared as sorted params. */
  function sameQuery(a, b) {
    function norm(k) {
      var out = [];
      new URLSearchParams(k || '').forEach(function (v, n) { out.push(n + '=' + v); });
      return out.sort().join('&');
    }
    return norm(a) === norm(b);
  }
  function savedList() { return accountSaved || readSaved(); }
  function accountCall(method, path, body) {
    var h = authHeaders();
    if (body) h['Content-Type'] = 'application/json';
    return fetch(apiBase() + '/trendspotter/saved' + (path || ''), { method: method, headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (res) {
        if (res.status === 204) return {};
        return res.json().catch(function () { return null; }).then(function (b) {
          if (!res.ok || !b) { var err = new Error((b && b.message) || ('HTTP ' + res.status)); err.status = res.status; throw err; }
          return b;
        });
      });
  }
  function loadAccountSaved() {
    if (!memberToken()) return;
    accountCall('GET').then(function (b) {
      accountSaved = (b.items || []).map(fromAccount);
      refreshSaved();
      syncSaveButton();
    }, function () { /* signed out, expired or unavailable: the browser list stays */ });
  }
  function importOffered() { try { return window.localStorage.getItem(IMPORT_OFFERED_KEY) === '1'; } catch (e) { return true; } }
  function markImportOffered() { try { window.localStorage.setItem(IMPORT_OFFERED_KEY, '1'); } catch (e) { /* ignore */ } }
  function localForImport() {
    return readSaved().map(function (x) {
      var q = {};
      new URLSearchParams(x.key || '').forEach(function (v, k) { q[k] = v; });
      return { query: q, name: x.statement, summary: { statement: x.statement, record: x.record, win_rate: x.win_rate,
        sample: x.sample, units: x.units, roi: x.roi, confidence: x.confidence } };
    });
  }
  function syncSaveButton() {
    var b = document.getElementById('saveTrend');
    if (b && !savedBusy) b.textContent = isSaved(resultKey()) ? 'Saved' : 'Save';
  }
  function readSaved() {
    try { var v = JSON.parse(window.localStorage.getItem(SAVED_KEY) || '[]'); return Array.isArray(v) ? v : []; }
    catch (e) { return []; }
  }
  function writeSaved(list) {
    try { window.localStorage.setItem(SAVED_KEY, JSON.stringify(list.slice(0, 30))); return true; } catch (e) { return false; }
  }
  function isSaved(key) { return savedList().some(function (x) { return sameQuery(x.key, key); }); }
  function saveToAccount(btn) {
    if (!lastResult || !lastResult.summary) return;
    var q = {};
    new URLSearchParams(resultKey()).forEach(function (v, k) { q[k] = v; });
    var s = lastResult.summary;
    savedBusy = true;
    if (btn) btn.textContent = 'Saving\u2026';
    accountCall('POST', '', { query: q, name: lastResult.statement, summary: { statement: lastResult.statement, record: s.record,
      win_rate: s.win_rate, sample: s.sample, units: s.units, roi: s.roi, confidence: s.confidence ? s.confidence.label : null } })
      .then(function (b) {
        var item = fromAccount(b.item);
        accountSaved = [item].concat(accountSaved.filter(function (x) { return x.id !== item.id; }));
        savedBusy = false;
        if (btn) btn.textContent = 'Saved';
        refreshSaved();
      }, function (err) {
        savedBusy = false;
        if (btn) btn.textContent = err && err.status === 422 ? 'List full (50)' : 'Could not save';
      });
  }
  function resultKey() { return lastResultKey || queryParams().toString(); }
  function saveCurrent() {
    if (!lastResult || !lastResult.summary) return false;
    var key = resultKey();
    var s = lastResult.summary;
    var list = readSaved().filter(function (x) { return x.key !== key; });
    list.unshift({ key: key, statement: lastResult.statement, record: s.record, win_rate: s.win_rate, sample: s.sample,
      units: s.units === undefined ? null : s.units, roi: s.roi === undefined ? null : s.roi,
      confidence: s.confidence ? s.confidence.label : null, saved_at: new Date().toISOString().slice(0, 10) });
    return writeSaved(list);
  }
  function importOfferHtml() {
    if (!accountSaved || importOffered()) return '';
    var n = readSaved().length;
    if (!n) return '';
    return '<p class="ts-chart-note" id="importSavedOffer">' + n + ' trend' + (n === 1 ? ' is' : 's are') + ' saved in this browser only. ' +
      '<button class="ts-btn ts-btn-ghost ts-btn-sm" type="button" id="importSaved">Copy to my account</button> ' +
      '<button class="ts-btn ts-btn-ghost ts-btn-sm" type="button" id="dismissImport">Not now</button></p>';
  }
  function savedHtml() {
    var list = savedList();
    var offer = importOfferHtml();
    if (!list.length && !offer) return '';
    if (!list.length) return '<div class="ts-section ts-saved" id="savedTrends"><h3>Saved trends</h3>' + offer + '</div>';
    var rows = list.map(function (x, i) {
      return '<tr><td><input type="checkbox" class="ts-cmp" data-i="' + i + '" aria-label="Compare this trend"></td>' +
        '<td>' + esc(x.statement) + (x.supported === false ? ' <small>(no longer supported)</small>' : '') + '</td><td>' + esc(x.record) + '</td>' +
        '<td>' + (x.win_rate === null || x.win_rate === undefined ? '—' : esc(Number(x.win_rate).toFixed(1) + '%')) + '</td>' +
        '<td>' + esc(x.sample) + '</td><td>' + esc(x.saved_at) + '</td>' +
        '<td><button class="ts-btn ts-btn-ghost ts-btn-sm" type="button" data-open-saved="' + i + '">Open</button> ' +
        '<button class="ts-btn ts-btn-ghost ts-btn-sm" type="button" data-remove-saved="' + i + '">Remove</button></td></tr>';
    }).join('');
    return '<div class="ts-section ts-saved" id="savedTrends"><h3>Saved trends</h3>' +
      '<p class="ts-chart-note">' + (accountSaved ? 'Saved to your account, on every device you sign in on.' : 'Kept in this browser. Sign in to keep them on your account.') +
      ' Numbers are as of the day saved; open a trend to rerun it on today\'s data.</p>' + offer +
      '<div class="ts-table-wrap"><table class="ts-table"><thead><tr><th scope="col"><span class="ts-sr">Compare</span></th>' +
      '<th scope="col">Trend</th><th scope="col">Record</th><th scope="col">Win rate</th><th scope="col">Games</th><th scope="col">Saved</th><th scope="col"></th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div>' +
      '<button class="ts-btn ts-btn-sm" type="button" id="compareSaved">Compare selected</button>' +
      '<div id="compareOut"></div></div>';
  }
  function refreshSaved() {
    var box = document.getElementById('savedTrends');
    var html = savedHtml();
    if (box) box.outerHTML = html;
    else if (html) el.resultsBody.insertAdjacentHTML('beforeend', html);
  }
  function compareHtml(items) {
    if (items.length < 2) return '<p class="ts-chart-note">Tick two or three saved trends to compare them.</p>';
    var head = items.map(function (x) { return '<th scope="col">' + esc(x.statement) + '</th>'; }).join('');
    function line(label, fn) { return '<tr><th scope="row">' + esc(label) + '</th>' + items.map(function (x) { return '<td>' + esc(fn(x)) + '</td>'; }).join('') + '</tr>'; }
    return '<div class="ts-table-wrap"><table class="ts-table ts-cmp-table"><thead><tr><th scope="col"></th>' + head + '</tr></thead><tbody>' +
      line('Record', function (x) { return x.record; }) +
      line('Win rate', function (x) { return x.win_rate === null || x.win_rate === undefined ? '—' : Number(x.win_rate).toFixed(1) + '%'; }) +
      line('Games', function (x) { return x.sample; }) +
      line('Units', function (x) { return x.units === null || x.units === undefined ? '—' : fmtUnits(x.units); }) +
      line('ROI', function (x) { return x.roi === null || x.roi === undefined ? '—' : (x.roi > 0 ? '+' : '') + Number(x.roi).toFixed(2) + '%'; }) +
      line('Luck test', function (x) { return x.confidence || '—'; }) +
      line('Saved', function (x) { return x.saved_at; }) +
      '</tbody></table></div><p class="ts-chart-note">Different samples are not directly comparable: check the game counts first.</p>';
  }

  /* TS_SHEET_20261116. Picking a matchup shows the standard trends for both teams at once. Every
     row is an ordinary query and opens as a full result with every game listed. */
  var sheetData = null;
  var sheetToken = 0;   // a trend run after the click wins: a late sheet never replaces it
  function loadSheet(m) {
    cancelQuery();
    lastResult = null;
    var token = ++sheetToken;
    var p = new URLSearchParams();
    p.set('sport', state.sport); p.set('home', m.home_id); p.set('away', m.away_id);
    if (m.market && m.market.home_ml !== null && m.market.home_ml !== undefined) p.set('home_ml', m.market.home_ml);
    if (m.market && m.market.away_ml !== null && m.market.away_ml !== undefined) p.set('away_ml', m.market.away_ml);
    el.resultsBody.innerHTML = '<div class="ts-state ts-skeleton" role="status" aria-label="Loading matchup trends"><div></div><div></div><div></div></div>';
    fetchJson(apiBase() + '/trendspotter/sheet?' + p.toString(), { timeout: 30000, retries: 1 }).then(function (data) {
      if (token !== sheetToken) return;
      sheetData = data; renderSheet(data);
    }, function () {
      if (token !== sheetToken) return;
      el.resultsBody.innerHTML = '<div class="ts-state"><p>We could not load the trends for this matchup. Pick a team and run any trend below.</p></div>';
    });
  }
  function renderSheet(d) {
    if (!d || d.status !== 'ok') return;
    var pro = d.entitlement === 'pro';
    function rowHtml(r, i) {
      var units = !pro ? '<a class="ts-pro-value" href="' + PRO_LOCK_HREF + '">Pro</a>'
        : (r.units === null || r.units === undefined ? '—' : esc(fmtUnits(r.units)));
      var luck = !pro ? '<a class="ts-pro-value" href="' + PRO_LOCK_HREF + '">Pro</a>'
        : (r.confidence ? '<span class="ts-luck" data-level="' + esc(r.confidence.level) + '">' + esc(r.confidence.label) + '</span>' : '—');
      return '<tr data-sheet-row="' + i + '" class="ts-sheet-row"><th scope="row">' + esc(r.market_label) + '<small>' + esc(r.context) + '</small></th>' +
        '<td data-label="Record">' + esc(r.record || '—') + '</td>' +
        '<td data-label="Win rate">' + (r.win_rate === null || r.win_rate === undefined ? '—' : esc(Number(r.win_rate).toFixed(1) + '%')) + '</td>' +
        '<td data-label="Games"><span>' + esc(r.sample) + (r.sample && r.sample < 20 ? ' <span class="ts-small-sample" title="Small sample">small</span>' : '') + '</span></td>' +
        '<td data-label="Units">' + units + '</td><td data-label="Luck test">' + luck + '</td>' +
        '<td><button class="ts-btn ts-btn-ghost ts-btn-sm" type="button" data-sheet-row="' + i + '">Open</button></td></tr>';
    }
    function block(title, filter) {
      var rows = [];
      d.rows.forEach(function (r, i) { if (filter(r)) rows.push(rowHtml(r, i)); });
      if (!rows.length) return '';
      return '<div class="ts-section"><h3>' + esc(title) + '</h3><div class="ts-table-wrap"><table class="ts-table ts-sheet">' +
        '<thead><tr><th scope="col">Trend</th><th scope="col">Record</th><th scope="col">Win rate</th><th scope="col">Games</th>' +
        '<th scope="col">Units</th><th scope="col">Price comparison</th><th scope="col"></th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div></div>';
    }
    var role = function (t) { return t.role ? ' (' + t.role + ' tonight)' : ''; };
    el.resultsBody.innerHTML = '<article class="ts-result ts-sheet-wrap">' +
      '<div class="ts-result-top"><p class="ts-statement">' + esc(d.away.name) + ' at ' + esc(d.home.name) + ': matchup trends</p>' +
      '<p class="ts-chart-note">' + esc(d.note) + ' Small samples (under 20 games) are marked.</p></div>' +
      block(d.away.name + role(d.away), function (r) { return r.group === d.away.id; }) +
      block(d.home.name + role(d.home), function (r) { return r.group === d.home.id; }) +
      block('Head to head', function (r) { return r.group === 'h2h'; }) +
      '</article>' + savedHtml();
  }
  /* After a league change, drop filters the new league does not offer (a baseball situation, a
     season before its history, an NFL-only rest option). */
  function fitStateToSport() {
    var c = sportCaps();
    if (!c) return;
    if (state.situation !== 'any' && !(c.situations || []).some(function (x) { return x.id === state.situation; })) state.situation = 'any';
    if (state.rest !== 'any' && !(c.rest_options || []).some(function (x) { return x.id === state.rest; })) state.rest = 'any';
    var first = Number(c.earliest_season) || 0;
    if (state.seasonFrom !== '' && first && Number(state.seasonFrom) < first) state.seasonFrom = '';
    if (state.seasonTo !== '' && first && Number(state.seasonTo) < first) state.seasonTo = '';
    if (c.markets.indexOf(state.market) === -1) state.market = c.markets[0];
    if (state.market !== 'moneyline') { state.priceMin = ''; state.priceMax = ''; }
  }

  /* TS_OTHER_SIDE_20261116. One click shows the same games from the other side: the Under for an
     Over, or betting against the team on the moneyline or spread (at the other side's own price). */
  function otherSideButton(q) {
    if (!q || !q.market) return '';
    var label = q.market === 'total' ? (q.side === 'over' ? 'See the Under' : 'See the Over')
      : (q.side === 'against' ? 'Back the ' + (q.team || 'team') : 'Bet against');
    return '<button class="ts-btn ts-btn-ghost ts-btn-sm" type="button" id="otherSide">' + esc(label) + '</button>';
  }
  function showOtherSide() {
    var q = lastResult && lastResult.query;
    if (!q) return;
    if (lastResultKey) {   // rebuild the form from the query on screen, not a filter changed since
      var p = new URLSearchParams(lastResultKey);
      Object.keys(DEFAULT_STATE).forEach(function (k) { state[k] = DEFAULT_STATE[k]; });
      URL_KEYS.forEach(function (k) { if (p.has(k)) state[k] = p.get(k); });
      if (p.has('minGames')) state.minGames = Number(p.get('minGames')) || DEFAULT_STATE.minGames;
    }
    if (q.market === 'total') state.side = q.side === 'over' ? 'under' : 'over';
    else state.side = q.side === 'against' ? 'over' : 'against';
    lastRunKey = '';
    rerenderControls();
    runQuery();
  }

  function openSheetRow(i) {
    var r = sheetData && sheetData.rows[i];
    if (!r) return;
    var q = r.query;
    if (q.sport && q.sport !== state.sport) return;   // a sheet from another league is stale
    state.team = q.team; state.market = q.market; state.side = q.side || 'over';
    state.venue = q.venue || 'any'; state.situation = q.situation || 'any'; state.opponent = q.opponent || '';
    state.seasonFrom = q.seasonFrom || ''; state.seasonTo = ''; state.rest = 'any'; state.lastN = q.lastN || '';
    state.lineMin = state.lineMax = state.totalMin = state.totalMax = state.priceMin = state.priceMax = '';
    state.minGames = 1;
    lastRunKey = '';
    rerenderControls();
    runQuery();
  }

  /* TS_SEASONS_20261116. NBA and NHL seasons are named by the two years they span (2025-26) and
     start in August; the NFL season starts in March (its Super Bowl is February); MLB is the year.
     Mirrors seasonOf() in the backend engine. */
  function seasonName(sport, y) {
    y = Number(y);
    return (sport === 'NBA' || sport === 'NHL') ? y + '-' + String((y + 1) % 100).padStart(2, '0') : String(y);
  }
  function currentSeasonStart(sport) {
    var d = new Date(), y = d.getFullYear(), m = d.getMonth() + 1;
    if (sport === 'NFL') return m >= 3 ? y : y - 1;
    if (sport === 'NBA' || sport === 'NHL') return m >= 8 ? y : y - 1;
    return y;
  }
  /* TS_THIN_PRICE_20261116. A 146-game spread record with 2 priced games showed ROI -100%.
     Units and ROI are only stated when at least this many of the games carry a recorded price,
     unless every game in the sample does (a last-5 query is fully priced and stays). */
  var MIN_PRICED_GAMES = 10;
  function thinPrice(s) {
    return !!s && s.unpriced_games > 0 && s.priced_games > 0 && s.priced_games < MIN_PRICED_GAMES;
  }

  function chartDay(iso) {
    var p = String(iso || '').split('-');
    if (p.length !== 3) return String(iso || '');
    return TS_MONTHS[Number(p[1]) - 1] + ' ' + Number(p[2]) + ', ' + p[0];
  }

  function round2(n) { return Math.round(n * 100) / 100; }

  /**
   * House convention (services/gradingMath.js): a favorite risks to win one
   * unit, an underdog risks one unit. Returned as the win and the loss legs so
   * the same numbers drive both the units line and its fair-price band.
   */
  function payoutLegs(price) {
    var p = Number(price);
    if (!isFinite(p) || p === 0) return null;
    return p < 0 ? { win: 1, loss: Math.abs(p) / 100 } : { win: p / 100, loss: 1 };
  }

  // Fallback only: the API already sends per-game units. Kept so the chart
  // still draws if a future payload omits them.
  function americanUnits(price, won) {
    var legs = payoutLegs(price);
    if (!legs) return 0;
    return round2(won ? legs.win : -legs.loss);
  }

  // Candidate tick steps: the axis walks the 1/2/2.5/5 ladder and keeps the
  // step that fills the plot best without printing more than eight labels.
  function chooseStep(lo, hi) {
    var span = hi - lo;
    if (!(span > 0)) return 1;
    var mag = Math.pow(10, Math.floor(Math.log(span / 8) / Math.LN10));
    var ladder = [1, 2, 2.5, 5];
    var best = null;
    for (var e = 0; e < 4; e++) {
      for (var i = 0; i < ladder.length; i++) {
        var step = ladder[i] * mag * Math.pow(10, e);
        var a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step;
        var intervals = Math.round((b - a) / step);
        if (intervals < 3 || intervals > 7) continue;
        var fill = span / (b - a);
        if (!best || fill > best.fill + 1e-9) best = { step: step, fill: fill };
      }
    }
    return best ? best.step : span / 5;
  }

  /**
   * Y axis: clean round ticks around the real range, always including the
   * values in `must` (0 for units, 50 for win rate), with padding above and
   * below so the line never touches the frame.
   */
  function axisTicks(min, max, must, target) {
    (must || []).forEach(function (v) {
      if (v === null || v === undefined || !isFinite(v)) return;
      min = Math.min(min, v); max = Math.max(max, v);
    });
    if (!isFinite(min) || !isFinite(max)) { min = 0; max = 1; }
    if (max - min < 1e-9) { max += 1; min -= 1; }
    var pad = (max - min) * 0.08;
    var step = chooseStep(min - pad, max + pad);
    var lo = Math.floor((min - pad) / step) * step;
    var hi = Math.ceil((max + pad) / step) * step;
    var ticks = [];
    for (var v = lo; v <= hi + step * 1e-6; v += step) {
      ticks.push(Math.abs(v) < step * 1e-6 ? 0 : Number(v.toFixed(6)));
    }
    return { min: lo, max: hi, ticks: ticks };
  }

  /**
   * X axis: date ticks taken from the plotted points only, so a units chart
   * whose prices start in 2021 never prints a 2010 label. Points are spaced by
   * sequence; each tick sits at the first point on or after its boundary.
   */
  function dateTicks(points, target) {
    var n = points.length;
    if (n < 1) return [];
    if (n === 1) return [{ x: 0.5, label: chartDay(points[0].date) }];
    var a = String(points[0].date), b = String(points[n - 1].date);
    var y0 = Number(a.slice(0, 4)), m0 = Number(a.slice(5, 7));
    var y1 = Number(b.slice(0, 4)), m1 = Number(b.slice(5, 7));
    if (!y0 || !y1) return [];
    var span = (y1 - y0) * 12 + (m1 - m0);
    var steps = [1, 2, 3, 6, 12, 24, 36, 60, 120];
    var stepM = steps[steps.length - 1];
    for (var i = 0; i < steps.length; i++) {
      if (span / steps[i] <= (target || 6)) { stepM = steps[i]; break; }
    }
    // Start on a boundary that is a whole number of steps from January.
    var startIdx = Math.ceil(((y0 * 12) + (m0 - 1)) / stepM) * stepM;
    var endIdx = (y1 * 12) + (m1 - 1);
    var out = [];
    var p = 0;
    for (var mi = startIdx; mi <= endIdx; mi += stepM) {
      var yy = Math.floor(mi / 12), mm = (mi % 12) + 1;
      var boundary = yy + '-' + (mm < 10 ? '0' : '') + mm + '-01';
      while (p < n && String(points[p].date) < boundary) p++;
      if (p >= n) break;
      out.push({
        x: p / (n - 1),
        label: stepM >= 12 ? String(yy) : TS_MONTHS[mm - 1] + ' ' + String(yy).slice(2)
      });
    }
    return out;
  }

  function wagerLabel(g, q) {
    var market = (q && q.market) || '';
    var line = (g.line === null || g.line === undefined) ? null : g.line;
    if (market === 'total' || market === 'team_total' || market === 'first_five' || market === 'first_half') {
      var side = ((q && q.side) || 'over').toUpperCase();
      return line === null ? side : side + ' ' + line;
    }
    if (market === 'spread') return line === null ? 'Spread' : 'Spread ' + (line > 0 ? '+' : '') + line;
    if (market === 'moneyline') return 'Moneyline';
    return (q && q.market_label) || g.market || 'Wager';
  }

  /**
   * Turn one API result into the plottable series plus the numbers printed
   * above the plot. Returns null when there is nothing worth drawing.
   *
   * The band: under the null that each closing price is fair, one bet pays
   * +win with probability q and -loss with probability 1-q, where q is the
   * price's implied probability. Because q = loss / (win + loss) for American
   * odds, that bet's expected units are exactly zero, so the zero line IS the
   * fair-price expectation and the only thing left to measure is spread.
   * Variance is q(1-q)(win+loss)^2, and the standard deviations add across
   * independent bets, which is what makes the band widen as the square root of
   * the bet count rather than linearly.
   */
  function buildChartData(summary, games, q) {
    var chrono = (games || []).slice().sort(function (a, b) {
      var d = String(a.date).localeCompare(String(b.date));
      return d !== 0 ? d : (a.game_num || 0) - (b.game_num || 0);
    });

    var unitPts = [], cum = 0, varSum = 0, impliedSum = 0;
    var winPts = [], wins = 0, decided = 0;
    var totalDecided = 0;
    chrono.forEach(function (g) { if (g.outcome !== 'push') totalDecided++; });
    var seed = Math.min(10, Math.max(1, totalDecided));

    var thin = thinPrice(summary);
    chrono.forEach(function (g) {
      var legs = (thin || g.price === null || g.price === undefined) ? null : payoutLegs(g.price);
      if (legs && g.outcome !== 'push') {
        var u = (g.units === null || g.units === undefined)
          ? americanUnits(g.price, g.outcome === 'win') : Number(g.units);
        cum = round2(cum + u);
        var implied = legs.loss / (legs.win + legs.loss);
        impliedSum += implied;
        varSum += implied * (1 - implied) * Math.pow(legs.win + legs.loss, 2);
        unitPts.push({
          date: g.date, value: cum, gameUnits: u, sd: Math.sqrt(varSum),
          won: g.outcome === 'win', game: g
        });
      }
      if (g.outcome !== 'push') {
        decided++;
        if (g.outcome === 'win') wins++;
        if (decided >= seed) {
          winPts.push({
            date: g.date, value: (100 * wins) / decided,
            wins: wins, losses: decided - wins, decided: decided, game: g
          });
        }
      }
    });

    // Rolling form. The window is the largest round size the sample can carry
    // six of, so the line shows form rather than redrawing the equity curve.
    var rollWindow = 0;
    for (var i = ROLL_WINDOWS.length - 1; i >= 0; i--) {
      if (unitPts.length >= ROLL_WINDOWS[i] * 6) { rollWindow = ROLL_WINDOWS[i]; break; }
    }
    var rollPts = [];
    if (rollWindow) {
      for (var k = rollWindow - 1; k < unitPts.length; k++) {
        var sum = 0, w = 0;
        for (var j = k - rollWindow + 1; j <= k; j++) {
          sum += unitPts[j].gameUnits;
          if (unitPts[j].won) w++;
        }
        rollPts.push({
          date: unitPts[k].date, value: round2(sum),
          wins: w, losses: rollWindow - w, game: unitPts[k].game
        });
      }
    }

    var views = [];
    if (unitPts.length) views.push('units');
    if (rollPts.length > 1) views.push('rolling');
    if (winPts.length) views.push('winrate');
    if (!views.length) return null;

    return {
      q: q, summary: summary, seed: seed,
      views: views,
      units: unitPts,
      rolling: rollPts,
      rollWindow: rollWindow,
      winrate: winPts,
      breakEven: unitPts.length && unitPts.length === summary.decided_games ? (100 * impliedSum) / unitPts.length : null
    };
  }

  /* One line under the metrics, for a free or anonymous viewer. It states
     what is behind TMR Pro and what is free, and offers the sign-in path
     when there is no session, because a signed-out subscriber is one click
     from the full view rather than a sale. */
  function proNoteHtml() {
    var signedIn = false;
    try {
      signedIn = Boolean(window.TMRSession && window.TMRSession.hasTokens && window.TMRSession.hasTokens());
    } catch (e) { signedIn = false; }
    return '<p class="ts-pro-note">' +
      '<strong>Units, ROI, average price, the market-implied rate and the profitability chart are part of TMR Pro.</strong> ' +
      'The record, the sample, the win rate, the season splits and every qualifying game are free, so you can check this trend yourself. ' +
      'TMR Pro unlocks units, ROI and average price on every trend, plus the full Handicapper Watchdog board, Bet Legend Pro, 15 Model Builder models and unlimited simulations. ' +
      '<a href="' + PRO_LOCK_HREF + '">See what TMR Pro includes</a>' +
      (signedIn ? '' : ' · <a href="/login/?next=/trendspotter/">Sign in</a>') +
      /* Live Watchdog count, filled by tmr-pro-funnel.js from the public summary. Stays hidden
         when the count is 0 or the API does not answer. */
      '<span class="ts-pro-live" data-tpf-live="trendspotter_lock" hidden></span>' +
      '</p>';
  }

  function statTile(label, value, tone) {
    return '<div class="ts-cstat"' + (tone ? ' data-tone="' + esc(tone) + '"' : '') + '>' +
      '<span>' + esc(label) + '</span><strong>' + esc(value) + '</strong></div>';
  }


  /**
   * The plot. `ref` is the reference line the area is split on: 0 for units and
   * rolling form, 50 for win rate. `band` is an optional fair-price envelope,
   * `extraRef` an optional second dashed line (the break-even win rate).
   */
  function plotHtml(points, opts) {
    var n = points.length;
    var vals = points.map(function (p) { return p.value; });
    var must = [opts.ref];
    if (opts.extraRef) must.push(opts.extraRef.value);
    if (opts.band) {
      must.push(Math.max.apply(null, points.map(function (p) { return opts.band * p.sd; })));
      must.push(-Math.max.apply(null, points.map(function (p) { return opts.band * p.sd; })));
    }
    var axis = axisTicks(Math.min.apply(null, vals), Math.max.apply(null, vals), must, 5);
    var W = 1000, H = 400, padT = 10, padB = 10;
    var xAt = n > 1 ? function (i) { return (i / (n - 1)) * W; } : function () { return W / 2; };
    var yAt = function (v) { return padT + (1 - (v - axis.min) / (axis.max - axis.min)) * (H - padT - padB); };
    var pct = function (v) { return (100 * (1 - (v - axis.min) / (axis.max - axis.min))).toFixed(4); };

    // A 2,400-point path is drawn one pixel at a time for no gain; thin it for
    // the stroke only. Hover still reads every game.
    var stride = Math.max(1, Math.ceil(n / 900));
    var idxs = [];
    for (var i = 0; i < n; i += stride) idxs.push(i);
    if (idxs[idxs.length - 1] !== n - 1) idxs.push(n - 1);

    var d;
    if (n === 1) {
      // A single point cannot be a line; draw it flat across the plot so the
      // panel still reads as a chart rather than as an empty box.
      d = 'M0 ' + yAt(points[0].value).toFixed(2) + ' L' + W + ' ' + yAt(points[0].value).toFixed(2);
    } else {
      d = idxs.map(function (k, j) {
        return (j ? 'L' : 'M') + xAt(k).toFixed(2) + ' ' + yAt(points[k].value).toFixed(2);
      }).join(' ');
    }

    var refY = yAt(opts.ref);
    var area = 'M0 ' + refY.toFixed(2) + ' L' + d.slice(1) + ' L' + W + ' ' + refY.toFixed(2) + ' Z';
    var uid = 'tsc' + Math.abs(Math.round(refY * 100)) + '-' + n;

    var bandPath = '';
    if (opts.band && n > 1) {
      var up = idxs.map(function (k, j) {
        return (j ? 'L' : 'M') + xAt(k).toFixed(2) + ' ' + yAt(opts.band * points[k].sd).toFixed(2);
      }).join(' ');
      var dn = idxs.slice().reverse().map(function (k) {
        return 'L' + xAt(k).toFixed(2) + ' ' + yAt(-opts.band * points[k].sd).toFixed(2);
      }).join(' ');
      bandPath = '<path class="ts-band" d="' + up + ' ' + dn + ' Z"/>' +
        '<path class="ts-band-edge" d="' + up + '" vector-effect="non-scaling-stroke"/>' +
        '<path class="ts-band-edge" d="' + dn.replace(/^L/, 'M') + '" vector-effect="non-scaling-stroke"/>';
    }

    var grid = axis.ticks.map(function (t) {
      if (t === opts.ref) return '';
      return '<line class="ts-grid" x1="0" x2="' + W + '" y1="' + yAt(t).toFixed(2) +
        '" y2="' + yAt(t).toFixed(2) + '" vector-effect="non-scaling-stroke"/>';
    }).join('');

    var body;
    if (opts.split) {
      body =
        '<path d="' + area + '" class="ts-area-up" clip-path="url(#' + uid + '-up)"/>' +
        '<path d="' + area + '" class="ts-area-dn" clip-path="url(#' + uid + '-dn)"/>' +
        '<path d="' + d + '" class="ts-line-up" clip-path="url(#' + uid + '-up)" vector-effect="non-scaling-stroke"/>' +
        '<path d="' + d + '" class="ts-line-dn" clip-path="url(#' + uid + '-dn)" vector-effect="non-scaling-stroke"/>';
    } else {
      body =
        '<path d="' + area + '" class="ts-area-flat"/>' +
        '<path d="' + d + '" class="ts-line-flat" vector-effect="non-scaling-stroke"/>';
    }

    var extra = opts.extraRef
      ? '<line class="ts-ref-2" x1="0" x2="' + W + '" y1="' + yAt(opts.extraRef.value).toFixed(2) +
        '" y2="' + yAt(opts.extraRef.value).toFixed(2) + '" vector-effect="non-scaling-stroke"/>'
      : '';

    var svg = '<svg class="ts-plot-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img"' +
      ' aria-label="' + esc(opts.label) + '">' +
      '<defs>' +
        '<clipPath id="' + uid + '-up"><rect x="0" y="0" width="' + W + '" height="' + Math.max(0, refY).toFixed(2) + '"/></clipPath>' +
        '<clipPath id="' + uid + '-dn"><rect x="0" y="' + refY.toFixed(2) + '" width="' + W + '" height="' + Math.max(0, H - refY).toFixed(2) + '"/></clipPath>' +
      '</defs>' + grid + bandPath + body + extra +
      '<line class="ts-zero" x1="0" x2="' + W + '" y1="' + refY.toFixed(2) + '" y2="' + refY.toFixed(2) + '" vector-effect="non-scaling-stroke"/>' +
      '</svg>';

    var yLabels = axis.ticks.map(function (t) {
      return '<span style="top:' + pct(t) + '%"' + (t === opts.ref ? ' data-ref="1"' : '') + '>' +
        esc(opts.fmtTick(t)) + '</span>';
    }).join('');
    if (opts.extraRef) {
      yLabels += '<span class="ts-y-alt" style="top:' + pct(opts.extraRef.value) + '%">' +
        esc(opts.extraRef.label) + '</span>';
    }

    var xLabels = dateTicks(points, 6).map(function (t) {
      var align = t.x < 0.03 ? ' data-edge="start"' : t.x > 0.97 ? ' data-edge="end"' : '';
      return '<span style="left:' + (100 * t.x).toFixed(3) + '%"' + align + '>' + esc(t.label) + '</span>';
    }).join('');

    return '<div class="ts-plot">' +
      '<div class="ts-plot-y" aria-hidden="true">' + yLabels + '</div>' +
      '<div class="ts-plot-area">' + svg +
        '<div class="ts-plot-cursor" hidden><i class="ts-plot-rule"></i><i class="ts-plot-dot"></i></div>' +
        '<div class="ts-plot-tip" role="status" hidden></div>' +
        '<div class="ts-plot-hit" tabindex="0" role="application" aria-label="' + esc(opts.label) + '"></div>' +
      '</div>' +
      '<div class="ts-plot-x" aria-hidden="true">' + xLabels + '</div>' +
      '</div>';
  }

  function legend(items) {
    return '<div class="ts-chart-legend" aria-hidden="true">' + items.map(function (it) {
      return '<span data-key="' + it.key + '">' + esc(it.text) + '</span>';
    }).join('') + '</div>';
  }

  var VIEW_LABELS = { units: 'Cumulative Units', rolling: 'Rolling Form', winrate: 'Win Rate' };

  function chartInner(data) {
    var s = data.summary;
    var view = chartView;
    var points = data[view];
    /* Cumulative units and rolling form are both drawn from per-game prices,
       which a free viewer does not receive, so those two tabs are unavailable
       rather than empty. They are labelled as Pro instead of just disabled,
       so the reason is obvious. The win-rate view needs no price and is
       always there, which is why a free result still has a chart. */
    var gated = !isProResult(lastResult);
    var toggle = '<div class="ts-chart-toggle" role="tablist" aria-label="Chart view">' +
      ['units', 'rolling', 'winrate'].map(function (v) {
        var can = data.views.indexOf(v) !== -1;
        var isPro = gated && (v === 'units' || v === 'rolling');
        return '<button type="button" role="tab" class="ts-ctab"' +
          (isPro ? ' data-pro="1"' : '') + ' data-chart-view="' + v + '"' +
          ' aria-selected="' + (v === view ? 'true' : 'false') + '"' + (can ? '' : ' disabled') +
          (isPro ? ' title="Part of TMR Pro"' : '') + '>' +
          VIEW_LABELS[v] + (isPro ? ' <span class="ts-ctab-pro">Pro</span>' : '') + '</button>';
      }).join('') + '</div>';

    var vals = points.map(function (p) { return p.value; });
    var peak = Math.max.apply(null, vals), low = Math.min.apply(null, vals);
    var current = points[points.length - 1].value;
    var stats, plot, note, key;

    if (view === 'units') {
      // Everything here is said in plain words. The band is a normal run of
      // luck at these prices; the tile says whether the finish sits outside it.
      var band = round2(1.96 * points[points.length - 1].sd);
      var beyond = band > 0 && Math.abs(current) > band;
      var past = round2(beyond ? Math.abs(current) - band : 0);
      stats =
        statTile('Current', fmtUnits(round2(current)), current > 0 ? 'up' : current < 0 ? 'down' : null) +
        statTile('Peak', fmtUnits(round2(peak)), peak > 0 ? 'up' : null) +
        statTile('Low', fmtUnits(round2(low)), low < 0 ? 'down' : null) +
        (band > 0 ? statTile('Approx. 95% range', '±' + band.toFixed(2) + 'u') : '') +
        (band > 0 ? statTile('Finish', beyond ? 'Outside range' : 'Inside range',
          beyond ? (current > 0 ? 'up' : 'down') : null) : '') +
        statTile('Priced decisions', points.length.toLocaleString() + ' / ' + s.decided_games.toLocaleString());
      plot = plotHtml(points, {
        ref: 0, split: true, band: 1.96,
        fmtTick: function (t) { return (t > 0 ? '+' : '') + (Math.round(t) === t ? t : t.toFixed(1)) + 'u'; },
        label: 'Cumulative units from ' + chartDay(points[0].date) + ' to ' + chartDay(points[points.length - 1].date) +
          ', peaking at ' + round2(peak) + ' and finishing at ' + round2(current) + ' units' +
          (band > 0 ? ', against an approximate 95% range of plus or minus ' + band.toFixed(2) + ' units' : '')
      });
      key = legend([
        { key: 'line', text: 'Cumulative units' },
        { key: 'band', text: 'Approx. 95% range at each point' }
      ]);
      note = 'Units use ' + points.length.toLocaleString() + ' priced decisions. Win rate uses ' +
        s.decided_games.toLocaleString() + ' decisions. Both exclude pushes. ' +
        (band <= 0 ? '' : 'The shaded range is a normal approximation at each point, assuming independent results and fair closing prices. ' +
          'Small samples, extreme odds and testing many filters can make the range misleading. ' +
          (beyond
            ? 'The finish is ' + past.toFixed(2) + 'u ' + (current > 0 ? 'above' : 'below') + ' the range. That alone cannot establish an edge.'
            : 'The finish is within the range.'));
    } else if (view === 'rolling') {
      var wname = data.rollWindow + ' bets';
      stats =
        statTile('Current ' + wname, fmtUnits(round2(current)), current > 0 ? 'up' : current < 0 ? 'down' : null) +
        statTile('Best ' + wname, fmtUnits(round2(peak)), peak > 0 ? 'up' : null) +
        statTile('Worst ' + wname, fmtUnits(round2(low)), low < 0 ? 'down' : null) +
        statTile('Windows above 0', points.filter(function (p) { return p.value > 0; }).length.toLocaleString() +
          ' / ' + points.length.toLocaleString());
      plot = plotHtml(points, {
        ref: 0, split: true,
        fmtTick: function (t) { return (t > 0 ? '+' : '') + (Math.round(t) === t ? t : t.toFixed(1)) + 'u'; },
        label: 'Units over each trailing ' + wname + ', from ' + chartDay(points[0].date) +
          ' to ' + chartDay(points[points.length - 1].date)
      });
      key = legend([{ key: 'line', text: 'Units over the trailing ' + wname }]);
      note = 'Each point is the net units of the ' + data.rollWindow + ' priced bets ending on that date, ' +
        'so a stretch above the line is a run of form and a stretch below it is a drawdown. ' +
        'This is where a one-off cold spell separates from a standing tendency.';
    } else {
      var be = data.breakEven;
      stats =
        statTile('Current', current.toFixed(1) + '%', be === null ? null : (current > be ? 'up' : 'down')) +
        (be === null ? '' : statTile('Mean implied', be.toFixed(1) + '%')) +
        (be === null ? '' : statTile('Difference', (current - be > 0 ? '+' : '') + (current - be).toFixed(1) + ' pts',
          current > be ? 'up' : 'down')) +
        statTile('Peak', peak.toFixed(1) + '%') +
        statTile('Decided games', points[points.length - 1].decided.toLocaleString() + ' / ' + s.sample.toLocaleString());
      plot = plotHtml(points, {
        ref: 50, split: false,
        extraRef: be === null ? null : { value: be, label: be.toFixed(1) + '%' },
        fmtTick: function (t) { return (Math.round(t) === t ? t : t.toFixed(1)) + '%'; },
        label: 'Running win rate from ' + chartDay(points[0].date) + ' to ' + chartDay(points[points.length - 1].date) +
          ', finishing at ' + current.toFixed(1) + ' percent' +
          (be === null ? '' : ' against a mean implied probability of ' + be.toFixed(1) + ' percent')
      });
      key = legend([{ key: 'flat', text: 'Running win rate' }]
        .concat(be === null ? [] : [{ key: 'ref2', text: 'Mean implied probability at closing prices' }]));
      note = 'Win rate uses ' + s.decided_games.toLocaleString() + ' decisions, excluding pushes. ' +
        'The chart starts after ' + data.seed + (data.seed === 1 ? ' decision. ' : ' decisions. ') +
        (be === null
          ? (gated ? 'The price comparison is part of TMR Pro.'
            : 'A comparison requires prices for every decision in the sample.')
          : 'Closing odds imply an average win probability of ' + be.toFixed(1) +
            '%. This is a reference point. Profit depends on which bets won and their individual payouts.');
    }

    return '<div class="ts-chart-head">' + toggle + '<div class="ts-chart-stats">' + stats + '</div></div>' +
      plot + key + '<p class="ts-chart-note">' + esc(note) + '</p>';
  }

  function chartHtml(summary, games, q) {
    chartData = buildChartData(summary, games, q);
    if (!chartData) return seasonBarsHtml(summary);
    if (chartData.views.indexOf(chartView) === -1) chartView = chartData.views[0];
    return '<div class="ts-chart2" id="tsChart">' + chartInner(chartData) + '</div>';
  }

  // Hover readout. The plot stretches, so the dot and the tooltip are HTML
  // positioned in percentages rather than SVG shapes, which would be squashed.
  function wireChart() {
    var host = document.getElementById('tsChart');
    if (!host || !chartData) return;
    var hit = host.querySelector('.ts-plot-hit');
    var cursor = host.querySelector('.ts-plot-cursor');
    var dot = host.querySelector('.ts-plot-dot');
    var rule = host.querySelector('.ts-plot-rule');
    var tip = host.querySelector('.ts-plot-tip');
    if (!hit || !cursor || !tip) return;

    // Date labels are placed as percentages, so their spacing in pixels is only
    // known once the plot has a width. Two passes fix what that can produce on a
    // phone: an outer label hanging past the frame, and neighbours colliding.
    var xWrap = host.querySelector('.ts-plot-x');
    if (xWrap) {
      var wrapBox = xWrap.getBoundingClientRect();
      var labels = Array.prototype.slice.call(xWrap.children);
      labels.forEach(function (el) {
        el.hidden = false;
        var box = el.getBoundingClientRect();
        if (!box.width) return;
        if (box.right > wrapBox.right) el.setAttribute('data-edge', 'end');
        else if (box.left < wrapBox.left) el.setAttribute('data-edge', 'start');
      });
      var keptBox = null, keptEl = null;
      labels.forEach(function (el, i) {
        var box = el.getBoundingClientRect();
        if (!box.width) return;
        if (keptBox && box.left < keptBox.right + 6) {
          // The newest date is the one worth keeping, so a collision at the far
          // right drops the label before it rather than the end of the axis.
          if (i === labels.length - 1) { keptEl.hidden = true; keptBox = box; keptEl = el; }
          else el.hidden = true;
          return;
        }
        keptBox = box; keptEl = el;
      });
    }

    var points = chartData[chartView];
    var n = points.length;
    var vals = points.map(function (p) { return p.value; });
    var ref = chartView === 'winrate' ? 50 : 0;
    var must = [ref];
    if (chartView === 'winrate' && chartData.breakEven !== null) must.push(chartData.breakEven);
    if (chartView === 'units') {
      var widest = Math.max.apply(null, points.map(function (p) { return 1.96 * p.sd; }));
      must.push(widest); must.push(-widest);
    }
    var axis = axisTicks(Math.min.apply(null, vals), Math.max.apply(null, vals), must, 5);
    var idx = -1;

    function tipHtml(p) {
      var g = p.game;
      var rows = [];
      rows.push('<b>' + esc(chartDay(g.date)) + (g.game_num > 1 ? ' (G' + esc(g.game_num) + ')' : '') + '</b>');
      if (chartView === 'rolling') {
        rows.push('<span>Trailing ' + chartData.rollWindow + ' bets</span>');
        rows.push('<span>Record: ' + p.wins + '-' + p.losses + '</span>');
        rows.push('<span data-tone="' + (p.value >= 0 ? 'up' : 'down') + '">Units: ' + esc(fmtUnits(p.value)) + '</span>');
        return rows.join('');
      }
      rows.push('<span>' + esc((g.is_home ? 'vs ' : '@ ') + g.opponent) + '</span>');
      rows.push('<span class="ts-tip-wager">' + esc(wagerLabel(g, chartData.q)) + '</span>');
      if (g.line !== null && g.line !== undefined && (chartData.q || {}).market !== 'moneyline') {
        rows.push('<span>Closing line: ' + esc(String(g.line)) + '</span>');
      }
      rows.push('<span>Price: ' + (g.price === null || g.price === undefined ? '&mdash;' : esc(signed(g.price))) + '</span>');
      rows.push('<span>Result: ' + esc(g.outcome.charAt(0).toUpperCase() + g.outcome.slice(1)) + '</span>');
      if (chartView === 'units') {
        rows.push('<span data-tone="' + (p.gameUnits >= 0 ? 'up' : 'down') + '">Game units: ' + esc(fmtUnits(p.gameUnits)) + '</span>');
        rows.push('<span data-tone="' + (p.value >= 0 ? 'up' : 'down') + '">Cumulative: ' + esc(fmtUnits(round2(p.value))) + '</span>');
        rows.push('<span class="ts-tip-band">Approx. 95% range here: ' + fmtUnits(round2(-1.96 * p.sd)) +
          ' to ' + fmtUnits(round2(1.96 * p.sd)) + '</span>');
      } else {
        rows.push('<span>Record: ' + p.wins + '-' + p.losses + '</span>');
        rows.push('<span data-tone="' + (chartData.breakEven === null
          ? (p.value >= 50 ? 'up' : 'down')
          : (p.value >= chartData.breakEven ? 'up' : 'down')) + '">Win rate: ' + p.value.toFixed(1) + '%</span>');
      }
      return rows.join('');
    }

    function show(i) {
      if (i < 0) i = 0;
      if (i > n - 1) i = n - 1;
      if (i === idx) return;
      idx = i;
      var p = points[i];
      var left = n > 1 ? (100 * i) / (n - 1) : 50;
      var top = 100 * (1 - (p.value - axis.min) / (axis.max - axis.min));
      cursor.hidden = false;
      tip.hidden = false;
      dot.style.left = left + '%';
      dot.style.top = top + '%';
      rule.style.left = left + '%';
      tip.innerHTML = tipHtml(p);
      tip.style.left = Math.min(96, Math.max(4, left)) + '%';
      tip.setAttribute('data-side', left > 55 ? 'left' : 'right');
      tip.setAttribute('data-vert', top < 45 ? 'below' : 'above');
    }

    function hide() { idx = -1; cursor.hidden = true; tip.hidden = true; }

    function fromEvent(e) {
      var r = hit.getBoundingClientRect();
      if (!r.width) return;
      var f = (e.clientX - r.left) / r.width;
      show(Math.round(f * (n - 1)));
    }

    hit.addEventListener('pointermove', fromEvent);
    hit.addEventListener('pointerdown', fromEvent);
    hit.addEventListener('pointerleave', hide);
    hit.addEventListener('blur', hide);
    hit.addEventListener('keydown', function (e) {
      var jump = e.shiftKey ? 10 : 1;
      if (e.key === 'ArrowRight') { e.preventDefault(); show((idx < 0 ? -1 : idx) + jump); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); show((idx < 0 ? n : idx) - jump); }
      else if (e.key === 'Home') { e.preventDefault(); show(0); }
      else if (e.key === 'End') { e.preventDefault(); show(n - 1); }
      else if (e.key === 'Escape') hide();
    });
  }

  // Per-season bars, used only when the sample cannot support any line at all.
  function seasonBarsHtml(summary) {
    var seasons = summary.by_season || [];
    if (!seasons.length) return '';
    // Bars are HTML, not SVG: a three-season sample stretched across a 720-unit
    // viewBox produced enormous blocks, and the per-season record has to stay
    // legible at any width.
    var maxG = Math.max.apply(null, seasons.map(function (b) { return b.wins + b.losses + b.pushes; }));
    var bars = seasons.map(function (b) {
      var total = b.wins + b.losses + b.pushes;
      var pct = maxG ? Math.round(100 * total / maxG) : 0;
      var winPct = total ? Math.round(100 * b.wins / total) : 0;
      var record = b.wins + '-' + b.losses + (b.pushes ? '-' + b.pushes : '');
      return '<div class="ts-bar">' +
        '<span class="ts-bar-val">' + esc(record) + '</span>' +
        '<span class="ts-bar-track" style="height:' + pct + '%">' +
          '<span class="ts-bar-fill" style="height:' + winPct + '%"></span>' +
        '</span>' +
        '<span class="ts-bar-label">' + esc(b.label || b.season) + '</span>' +
      '</div>';
    }).join('');
    return '<div class="ts-bars" role="img" aria-label="Record by season: ' +
      esc(seasons.map(function (b) { return (b.label || b.season) + ' ' + b.wins + '-' + b.losses; }).join(', ')) + '">' +
      bars + '</div>' +
      '<p class="ts-chart-note">Wins (teal) out of qualifying games, by season. ' +
      'This sample is too short to draw a line.</p>';
  }

  /**
   * The evidence table. Columns that carry no information for this particular
   * query are dropped rather than printed 200 times: a moneyline result has no
   * closing line, and every row in a single result shares one market and one
   * settlement status, both of which are already stated above the table.
   */
  function tableHtml(games, marketLabel, isTotal) {
    var cap = visibleTableRows();
    var rows = tableExpanded ? games : games.slice(0, cap);
    var hasLine = games.some(function (g) { return g.line !== null && g.line !== undefined; });
    var hasPrice = games.some(function (g) { return g.price !== null && g.price !== undefined; });
    var statuses = {};
    games.forEach(function (g) { statuses[g.settlement_status] = 1; });
    var oneStatus = Object.keys(statuses).length <= 1;

    var cols = [
      { key: 'Date', cell: function (g) { return esc(g.date) + (g.game_num > 1 ? ' <span class="ts-dh">G' + esc(g.game_num) + '</span>' : ''); } },
      { key: 'Opponent', cell: function (g) { return esc((g.is_home ? 'vs ' : '@ ') + g.opponent); } },
    ];
    // Venue only earns a column when the sample actually mixes home and away.
    // A venue-filtered query already says so in the statement above.
    var venues = {};
    games.forEach(function (g) { venues[g.venue] = 1; });
    if (Object.keys(venues).length > 1) {
      cols.push({ key: 'Venue', cell: function (g) { return esc(g.venue); } });
    }
    if (hasLine) {
      cols.push({ key: 'Closing line', num: true, cell: function (g) {
        if (g.line === null || g.line === undefined) return '—';
        return esc(!isTotal && Number(g.line) > 0 ? '+' + g.line : String(g.line));
      } });
    }
    if (hasPrice) {
      cols.push({ key: 'Price', num: true, cell: function (g) {
        return (g.price === null || g.price === undefined) ? '<span class="ts-dim">Not recorded</span>' : esc(signed(g.price));
      } });
    }
    cols.push({ key: 'Final', num: true, cell: function (g) { return esc(g.score); } });
    cols.push({ key: 'Result', cell: function (g) {
      var label = g.outcome === 'win' ? 'Win' : g.outcome === 'loss' ? 'Loss' : 'Push';
      return '<span class="ts-outcome" data-o="' + esc(g.outcome) + '">' + label + '</span>';
    } });
    if (hasPrice) {
      cols.push({ key: 'Units', num: true, cell: function (g) {
        return (g.units === null || g.units === undefined) ? '—' : esc(fmtUnits(g.units));
      } });
    }
    if (!oneStatus) {
      cols.push({ key: 'Source', cell: function (g) { return esc(g.settlement_status); } });
    }

    var head = cols.map(function (c) { return '<th scope="col"' + (c.num ? ' class="num"' : '') + '>' + esc(c.key) + '</th>'; }).join('');
    var body = rows.map(function (g) {
      return '<tr>' + cols.map(function (c) {
        return '<td data-label="' + esc(c.key) + '"' + (c.num ? ' class="num"' : '') + '>' + c.cell(g) + '</td>';
      }).join('') + '</tr>';
    }).join('');

    var more = games.length > cap
      ? '<div class="ts-table-more"><button class="ts-btn ts-btn-ghost ts-btn-sm" type="button" id="toggleTable">' +
        (tableExpanded ? 'Show first ' + cap + ' games' : 'Show all ' + games.length + ' games') + '</button></div>'
      : '';

    // Stated once, so it does not repeat on every row.
    var caption = marketLabel + ' · ' + games.length + ' game' + (games.length === 1 ? '' : 's') +
      (oneStatus && games.length ? ' · final scores verified' : '') +
      /* Without the gate this sentence was the only explanation for a missing
         price column, and for a free viewer it would be a lie: the prices
         exist, they are simply not in this response. */
      (hasPrice ? '' : (isProResult(lastResult)
        ? ' · no closing price recorded for this market, so there are no units'
        : ' · closing price and per-game units are part of TMR Pro'));

    return '<p class="ts-table-caption">' + esc(caption) + '</p>' +
      '<div class="ts-table-wrap"><table class="ts-table ts-games-table">' +
      '<caption class="ts-sr">Every game included in this trend</caption>' +
      '<thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>' + more;
  }

  function sampleBreakdown(data) {
    var s = data.summary, ex = data.exclusions;
    var parts = [];
    function count(v) { return Number.isInteger(v) && v >= 0; }
    if (count(data.considered) && ex && count(ex.total) && data.considered === s.sample + ex.total) {
      parts.push(data.considered.toLocaleString() + ' checked', ex.total.toLocaleString() + ' excluded');
    }
    if (count(s.sample)) parts.push(s.sample.toLocaleString() + ' matched');
    if (count(s.decided_games) && count(s.pushes) && s.decided_games + s.pushes === s.sample) {
      parts.push(s.decided_games.toLocaleString() + ' decided');
      if (count(s.priced_games) && count(s.unpriced_games) && s.priced_games + s.unpriced_games === s.decided_games) {
        parts.push(s.priced_games.toLocaleString() + ' decisions with prices');
      }
    }
    return parts.join(' · ');
  }

  function detailsHtml(data) {
    var p = data.provenance || {};
    var ex = data.exclusions || { total: 0, reasons: [] };
    var grading = p.grading || [];
    return '<details class="ts-details"><summary>Data details</summary><div class="ts-details-body">' +
      '<dl>' +
      '<dt>Source</dt><dd>' + esc(p.provider || '—') + '</dd>' +
      '<dt>Dataset</dt><dd>' + esc(p.dataset || '—') + '</dd>' +
      (p.last_updated ? '<dt>Last updated</dt><dd>' + esc(p.last_updated) + '</dd>' : '') +
      '<dt>Games included</dt><dd>' + esc(data.summary.sample) + '</dd>' +
      '<dt>Games considered</dt><dd>' + esc(Number.isInteger(data.considered) ? data.considered : 'Unavailable') + '</dd>' +
      '<dt>Games excluded</dt><dd>' + esc(data.exclusions && Number.isInteger(ex.total) ? ex.total : 'Unavailable') + '</dd>' +
      '<dt>Query time</dt><dd>' + (Number.isFinite(data.timing_ms) ? esc(data.timing_ms) + ' ms' : 'Unavailable') + (data.cached ? ' (cached)' : '') + '</dd>' +
      '</dl>' +
      (ex.reasons.length ? '<p><strong>Why games were excluded</strong></p><ul>' + ex.reasons.map(function (r) {
        return '<li>' + esc(r.count) + ' — ' + esc(r.label) + '</li>';
      }).join('') + '</ul>' : '') +
      '<p style="margin-top:12px"><strong>How results are settled</strong></p><ul>' +
      (Array.isArray(grading) ? grading : []).map(function (g) {
        return '<li><b>' + esc(g.label) + '</b> &mdash; ' + esc(g.detail) + '</li>';
      }).join('') +
      '</ul></div></details>';
  }

  function researchLinks(q) {
    if (!/^(NBA|NFL|MLB|NHL)$/.test(q.sport) || !q.team || !/^(moneyline|spread|total)$/.test(q.market)) return '';
    var p = new URLSearchParams({ from: 'trend', sport: q.sport, team: q.team,
      venue: q.venue || 'any', market: q.market, situation: q.situation || 'any' });
    if (q.situation === 'head_to_head' && q.opponent_id) p.set('opponent', teamName(q.opponent_id));
    // Preserve the displayed query even if the form has since changed.
    var original = new URLSearchParams(resultKey());
    var source = new URLSearchParams();
    URL_KEYS.forEach(function (key) {
      if (original.has(key)) source.set(key,original.get(key));
    });
    if (source.get('sport') === q.sport && source.get('team')) p.set('sourceTrend',source.toString());
    var suffix = '?' + esc(p.toString());
    return '<a class="ts-btn ts-btn-ghost ts-btn-sm" href="/betlegend-pro/app/' + suffix + '">Research matchup</a>' +
      '<a class="ts-btn ts-btn-ghost ts-btn-sm" href="/model-builder/' + suffix + '">Validate in Model Builder</a>' +
      '<p class="ts-chart-note">Transfers league, team and venue where supported. Review market, date range and other filters in each tool. Samples can differ.</p>';
  }

  function renderResult(data) {
    if (!data) { renderState('error', 'No response', 'The research service returned nothing. Please try again.'); return; }

    if (data.status === 'invalid') {
      var first = (data.errors && data.errors[0]) || { message: 'That combination is not supported.' };
      renderState('error', 'That query is not supported', first.message);
      return;
    }
    if (data.status === 'no_data') {
      renderState('info', 'No history on file',
        data.message || 'We have no completed games on file for that team yet.');
      return;
    }
    if (data.status === 'no_games' || !data.summary || !data.summary.sample) {
      renderState('info', 'No matching games',
        (data.message || 'No completed games matched these conditions.') +
        (data.considered ? ' We checked ' + data.considered + ' games for this team.' : ''));
      return;
    }

    var s = data.summary;
    var q = data.query;
    var marketLabel = q.market_label || MARKET_LABELS[q.market];
    var small = data.status === 'below_min_sample';

    var flags = ['<span class="ts-flag ts-flag-source">Source-backed</span>',
      '<span class="ts-flag ts-flag-market">' + esc(marketLabel) + '</span>'];
    if (small) flags.push('<span class="ts-flag ts-flag-caution">Small sample</span>');

    var pro = isProResult(data);

    /* The free half: record, win rate, sample and date range, unchanged. The
       paid half: either the real numbers, or a tile naming what they are. A
       Pro user whose sample genuinely has no recorded price still sees the
       honest dash, because that is a data fact rather than a paywall. */
    var metrics =
      metric('Record', s.record, s.pushes ? s.pushes + ' push' + (s.pushes === 1 ? '' : 'es') : 'no pushes') +
      metric('Win rate', s.win_rate === null ? '—' : winRatePct(s).toFixed(1) + '%', s.decided_games + ' decided') +
      (!pro
        ? proMetric('Units', 'won or lost, and units risked')
        : (thinPrice(s)
          ? metric('Units', '—', 'only ' + s.priced_games + ' of ' + s.decided_games + ' decisions have a recorded price')
          : s.units === null || s.units === undefined
          ? metric('Units', '—', 'no closing price recorded')
          : metric('Units', (s.units > 0 ? '+' : '') + s.units.toFixed(2) + 'u', s.units_risked.toFixed(2) + 'u risked',
            s.units > 0 ? 'up' : s.units < 0 ? 'down' : null))) +
      (!pro
        ? proMetric('ROI', 'per unit risked')
        : (thinPrice(s)
          ? metric('ROI', '—', 'too few priced games to measure')
          : s.roi === null || s.roi === undefined
          ? metric('ROI', '—', 'needs a recorded price')
          : metric('ROI', (s.roi > 0 ? '+' : '') + s.roi.toFixed(2) + '%', 'per unit risked',
            s.roi > 0 ? 'up' : s.roi < 0 ? 'down' : null))) +
      ((!pro && q.market === 'moneyline')
        ? proMetric('Avg closing price', 'and the rate the market implied')
        : metric(q.market === 'moneyline' ? 'Avg closing price' : 'Avg closing line',
          q.market === 'moneyline'
            ? (s.avg_price === null || s.avg_price === undefined ? '—' : signed(s.avg_price))
            : (s.avg_line === null || s.avg_line === undefined ? '—' : String(s.avg_line)),
          (q.market === 'moneyline' && s.market_expected_win_rate !== null
            && s.market_expected_win_rate !== undefined)
            ? 'market implied ' + s.market_expected_win_rate.toFixed(1) + '%' : null)) +
      metric('Sample', String(s.sample), s.date_range ? nbDate(s.date_range.from) + ' → ' + nbDate(s.date_range.to) : null);

    el.resultsBody.innerHTML = '<article class="ts-result">' +
      '<div class="ts-result-top">' +
        '<div class="ts-result-flags">' + flags.join('') + '</div>' +
        '<p class="ts-statement">' + esc(data.statement) + '</p>' +
        '<p class="ts-chart-note">' + esc(sampleBreakdown(data)) + '</p>' +
        (small ? '<p class="ts-chart-note">' + esc(data.message) + '</p>' : '') +
        '<div class="ts-result-actions">' +
          '<button class="ts-btn ts-btn-ghost ts-btn-sm" type="button" id="copyResult">Copy result</button>' +
          '<button class="ts-btn ts-btn-ghost ts-btn-sm" type="button" id="shareResult">Share</button>' +
          '<button class="ts-btn ts-btn-ghost ts-btn-sm" type="button" id="jumpGames">View games</button>' +
          '<button class="ts-btn ts-btn-ghost ts-btn-sm" type="button" id="saveTrend">' + (isSaved(resultKey()) ? 'Saved' : 'Save') + '</button>' +
          otherSideButton(data.query) + researchLinks(q) +
        '</div>' +
      '</div>' +
      '<dl class="ts-metrics">' + metrics + '</dl>' +
      (pro ? rateInterval(s) : '') +
      confidenceHtml(s, pro) +
      (pro ? '' : proNoteHtml()) +
      '<div class="ts-section"><h3>' + (s.priced_games > 0 || s.decided_games > 1 ? 'Performance over time' : 'Record by season') + '</h3>' + chartHtml(s, data.games, q) + '</div>' +
      '<div class="ts-section" id="gamesSection"><h3>Games in this trend</h3>' +
        tableHtml(data.games, marketLabel, q.market === 'total') + '</div>' +
      '<div class="ts-section"><h3>What this means</h3><ul class="ts-notes">' +
        (data.interpretation || []).map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') +
      '</ul></div>' +
      '<div class="ts-section">' + detailsHtml(data) + '</div>' +
      '</article>' + savedHtml();

    wireChart();
  }

  // --- share ---------------------------------------------------------------
  /* The address of the result on screen, even if the form has been changed since it ran. */
  function resultUrl() {
    if (!lastResultKey) return window.location.href;
    return window.location.origin + window.location.pathname + '?' + lastResultKey;
  }
  function shareText() {
    if (!lastResult || !lastResult.summary) return window.location.href;
    var shareUrl = resultUrl();
    var s = lastResult.summary;
    var lines = [lastResult.statement];
    lines.push('Record ' + s.record + (s.win_rate === null ? '' : ' (' + winRatePct(s).toFixed(1) + '%)') +
      ' · Sample ' + s.sample + ' games' +
      (s.date_range ? ' · ' + s.date_range.from + ' to ' + s.date_range.to : ''));
    /* Never share a number this viewer was not sent. */
    if (!isProResult(lastResult)) {
      /* nothing: the record and the sample above are the shareable facts */
    } else if (thinPrice(s)) {
      lines.push('Units and ROI not stated: only ' + s.priced_games + ' of ' + s.decided_games + ' decisions have a recorded price.');
    } else if (s.units === null || s.units === undefined) {
      lines.push('Units and ROI unavailable: no closing price is recorded for these games.');
    } else {
      lines.push('Units ' + fmtUnits(s.units) + ' · ROI ' + (s.roi > 0 ? '+' : '') + s.roi.toFixed(2) + '%');
    }
    lines.push('Trend Spotter · TrustMyRecord');
    lines.push(shareUrl);
    return lines.join('\n');
  }

  function copyToClipboard(text, button, okLabel) {
    function done() {
      var original = button.textContent;
      button.textContent = okLabel;
      setTimeout(function () { button.textContent = original; }, 1800);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { window.prompt('Copy this result:', text); });
    } else {
      window.prompt('Copy this result:', text);
    }
  }

  // --- data loading --------------------------------------------------------
  function upcoming(data) {
    var now = Date.now();
    return ((data && data.matchups) || []).filter(function (g) {
      var dt = Date.parse(g.commence_time) - now;
      return dt > 0 && dt <= 36 * 3600000 && !g.live && !g.completed;
    });
  }
  var slateRequest = 0;
  function loadMatchups() {
    var request = ++slateRequest;
    matchupStatus = 'loading';
    renderSlate();
    return fetchJson(apiBase() + '/trendspotter/matchups?sport=' + encodeURIComponent(state.sport), { timeout: 15000, retries: 1 })
      .then(function (data) {
        if (request !== slateRequest) return;
        matchups = upcoming(data);
        matchupStatus = (data && data.available) ? 'ok' : 'empty';
        renderSlate();
      }, function () {
        if (request !== slateRequest) return;
        matchups = [];
        matchupStatus = 'error';
        renderSlate();
      });
  }

  // SLATE_DEFAULT_20261111: the first league in the list (MLB) has no games
  // for five months a year, so a first visit opened on "No games scheduled".
  // On the first load only, and only when the link named no league or team,
  // open on the first league that has a slate. A league the visitor clicked
  // is never overridden.
  function openOnLiveSlate() {
    var start = state.sport;
    var others = caps.sports.map(function (s) { return s.id; }).filter(function (id) { return id !== start; });
    (function next() {
      if (!others.length || state.sport !== start || state.team) return;
      var id = others.shift();
      fetchJson(apiBase() + '/trendspotter/matchups?sport=' + encodeURIComponent(id), { timeout: 15000, retries: 0 })
        .then(function (data) {
          if (state.sport !== start || state.team) return;
          if (!(data && data.available && upcoming(data).length)) { next(); return; }
          state.sport = id;
          var c = sportCaps();
          if (c && c.markets.indexOf(state.market) === -1) state.market = c.markets[0];
          matchups = upcoming(data);
          matchupStatus = 'ok';
          renderLeagueTabs();
          rerenderControls();
          renderSlate();
        }, next);
    })();
  }

  function setStatus(stateName, text) {
    el.sourceStatus.setAttribute('data-state', stateName);
    el.sourceStatusText.textContent = text;
  }

  // --- events --------------------------------------------------------------
  function rerenderControls() {
    renderMarketTabs();
    renderFields();
    renderSummary();
    writeUrl(true);
  }

  function arrowNav(container, selector, attr) {
    container.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var tabs = Array.prototype.slice.call(container.querySelectorAll(selector))
        .filter(function (t) { return !t.disabled && t.getAttribute('aria-disabled') !== 'true'; });
      var i = tabs.indexOf(document.activeElement);
      if (i === -1) return;
      e.preventDefault();
      var next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      var id = next.getAttribute(attr);
      next.focus();
      next.click();
      // Selecting a tab re-renders the tablist, which throws away the node we
      // just focused and drops focus to <body> — so the next arrow press would
      // do nothing. Put focus back on the replacement button.
      var replacement = container.querySelector('[' + attr + '="' + id + '"]');
      if (replacement && replacement !== document.activeElement) replacement.focus();
    });
  }

  function bind() {
    el.leagueTabs.addEventListener('click', function (e) {
      var locked = e.target.closest('button[data-locked-league]');
      if (locked) {
        renderLeagueNotice(locked.getAttribute('data-locked-reason') || '');
        return;
      }
      var b = e.target.closest('button[data-league]');
      if (!b || b.disabled) return;
      renderLeagueNotice('');
      var next = b.getAttribute('data-league');
      if (state.sport === next) return;
      state.sport = next;
      state.team = '';
      state.opponent = '';
      cancelQuery();
      sheetToken++;
      sheetData = null;
      var c = sportCaps();
      if (c && c.markets.indexOf(state.market) === -1) state.market = c.markets[0];
      fitStateToSport();
      lastRunKey = '';
      lastResult = null;
      renderLeagueTabs();
      rerenderControls();
      renderEmptyState();
      loadMatchups();
    });
    arrowNav(el.leagueTabs, 'button[data-league]', 'data-league');
    arrowNav(el.marketTabs, 'button[data-market]', 'data-market');

    el.marketTabs.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-market]');
      if (!b || b.disabled) return;
      if (b.getAttribute('aria-disabled') === 'true') {
        // Locked market: say why instead of doing nothing.
        renderMarketNotice(b.getAttribute('data-locked-reason') || '');
        return;
      }
      var next = b.getAttribute('data-market');
      if (state.market === next) return;
      state.market = next;
      // Every market has its own line/price control, so the previous market's
      // range would otherwise carry over and silently filter the new query.
      state.priceMin = ''; state.priceMax = '';
      state.lineMin = ''; state.lineMax = '';
      state.totalMin = ''; state.totalMax = '';
      state.side = 'over';   // a new market starts on the team's own side (Over for totals)
      lastRunKey = '';
      renderMarketNotice('');
      rerenderControls();
    });

    el.matchupList.addEventListener('click', function (e) {
      if (e.target.closest('#retrySlate')) { loadMatchups(); return; }
      if (e.target.closest('#toggleSlate')) {
        slateExpanded = !slateExpanded;
        renderSlate();
        var slateBtn = document.getElementById('toggleSlate');
        if (slateBtn) slateBtn.focus();
        return;
      }
      var b = e.target.closest('.ts-matchup');
      if (!b) return;
      // The home side is selected by default; the Team field switches sides.
      state.team = b.getAttribute('data-home');
      state.opponent = b.getAttribute('data-away');
      el.teamSearch.value = '';
      hideSuggest();
      lastRunKey = '';
      lastResult = null;
      renderSlate();
      rerenderControls();
      var picked = matchups.filter(function (m) { return m.home_id === state.team && m.away_id === state.opponent; })[0];
      if (picked) loadSheet(picked);
    });

    el.filterFields.addEventListener('change', onFieldChange);
    el.filterFields.addEventListener('input', function (e) {
      if (e.target && e.target.type === 'number') onFieldChange(e);
    });

    el.runTrend.addEventListener('click', runQuery);
    el.runTrendSide.addEventListener('click', runQuery);

    el.resetFilters.addEventListener('click', function () {
      // Reset has to clear the team and the result too. Leaving either behind
      // left a result on screen describing conditions the form no longer shows.
      state.team = '';
      state.venue = 'any';
      state.situation = 'any';
      state.opponent = '';
      state.side = 'over';
      state.seasonFrom = '';
      state.seasonTo = '';
      state.rest = 'any';
      state.lastN = '';
      state.lineMin = state.lineMax = state.totalMin = state.totalMax = state.priceMin = state.priceMax = '';
      state.minGames = 10;
      lastRunKey = '';
      lastResult = null;
      tableExpanded = false;
      renderMarketNotice('');
      rerenderControls();
      renderSlate();
      renderEmptyState();
      el.teamSearch.value = '';
    });

    el.resultsBody.addEventListener('click', function (e) {
      var ex = e.target.closest('[data-example]');
      if (ex) {
        var preset = EXAMPLES[Number(ex.getAttribute('data-example'))];
        var prevSport = state.sport;
        Object.keys(DEFAULT_STATE).forEach(function (k) { state[k] = DEFAULT_STATE[k]; });
        Object.keys(preset.state).forEach(function (k) { state[k] = preset.state[k]; });
        lastRunKey = '';
        renderLeagueTabs();
        rerenderControls();
        if (state.sport !== prevSport) { sheetToken++; sheetData = null; loadMatchups(); } else renderSlate();
        runQuery();
        return;
      }
      var viewBtn = e.target.closest('[data-chart-view]');
      if (viewBtn) {
        var nextView = viewBtn.getAttribute('data-chart-view');
        if (nextView === chartView || !chartData || chartData.views.indexOf(nextView) === -1) return;
        chartView = nextView;
        var chartHost = document.getElementById('tsChart');
        if (!chartHost) return;
        chartHost.innerHTML = chartInner(chartData);
        wireChart();
        // The button just clicked was replaced with the re-render, so focus
        // its stand-in or the keyboard user loses their place.
        var again = chartHost.querySelector('[data-chart-view="' + nextView + '"]');
        if (again) again.focus();
        return;
      }
      if (e.target.closest('#toggleTable')) {
        tableExpanded = !tableExpanded;
        renderResult(lastResult);
        var toggle = document.getElementById('toggleTable');
        if (toggle) toggle.focus();
        return;
      }
      if (e.target.closest('#retryQuery')) { lastRunKey = ''; runQuery(); return; }
      if (e.target.closest('#otherSide')) { showOtherSide(); return; }
      var saveBtn = e.target.closest('#saveTrend');
      if (saveBtn) {
        if (savedBusy) return;
        if (accountSaved) { saveToAccount(saveBtn); return; }
        saveBtn.textContent = saveCurrent() ? 'Saved' : 'Could not save';
        refreshSaved();
        return;
      }
      if (e.target.closest('#dismissImport')) { markImportOffered(); refreshSaved(); return; }
      var importBtn = e.target.closest('#importSaved');
      if (importBtn) {
        importBtn.disabled = true;
        importBtn.textContent = 'Copying\u2026';
        accountCall('POST', '/import', { items: localForImport() }).then(function (b) {
          markImportOffered();
          accountSaved = (b.items || []).map(fromAccount);
          refreshSaved();
          syncSaveButton();
        }, function () { importBtn.disabled = false; importBtn.textContent = 'Could not copy. Try again'; });
        return;
      }
      var sheetBtn = e.target.closest('[data-sheet-row]');
      if (sheetBtn) { openSheetRow(Number(sheetBtn.getAttribute('data-sheet-row'))); return; }
      var openSaved = e.target.closest('[data-open-saved]');
      if (openSaved) {
        var item = savedList()[Number(openSaved.getAttribute('data-open-saved'))];
        if (item) { window.location.search = '?' + item.key; }
        return;
      }
      var removeSaved = e.target.closest('[data-remove-saved]');
      if (removeSaved) {
        var ri = Number(removeSaved.getAttribute('data-remove-saved'));
        if (accountSaved) {
          var gone = accountSaved[ri];
          if (!gone) return;
          removeSaved.disabled = true;
          accountCall('DELETE', '/' + encodeURIComponent(gone.id)).then(function () {
            accountSaved = accountSaved.filter(function (x) { return x.id !== gone.id; });
            refreshSaved();
            syncSaveButton();
          }, function (err) {
            if (err && err.status === 404) {
              accountSaved = accountSaved.filter(function (x) { return x.id !== gone.id; });
              refreshSaved();
              return;
            }
            removeSaved.disabled = false;
            removeSaved.textContent = 'Try again';
          });
          return;
        }
        var list = readSaved();
        list.splice(ri, 1);
        writeSaved(list);
        refreshSaved();
        syncSaveButton();
        return;
      }
      if (e.target.closest('#compareSaved')) {
        var all = savedList();
        var picked = Array.prototype.slice.call(document.querySelectorAll('.ts-cmp:checked')).slice(0, 3)
          .map(function (x) { return all[Number(x.getAttribute('data-i'))]; }).filter(Boolean);
        var out = document.getElementById('compareOut');
        if (out) out.innerHTML = compareHtml(picked);
        return;
      }
      if (e.target.closest('#retryBoot')) { loadCapabilities(); return; }
      var copyBtn = e.target.closest('#copyResult');
      if (copyBtn) { copyToClipboard(shareText(), copyBtn, 'Copied'); return; }
      var shareBtn = e.target.closest('#shareResult');
      if (shareBtn) {
        if (navigator.share) {
          navigator.share({ title: 'Trend Spotter | TrustMyRecord', text: shareText(), url: resultUrl() })
            .catch(function () { copyToClipboard(shareText(), shareBtn, 'Link copied'); });
        } else {
          copyToClipboard(shareText(), shareBtn, 'Link copied');
        }
        return;
      }
      if (e.target.closest('#jumpGames')) {
        var section = document.getElementById('gamesSection');
        if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    var suggestIndex = -1;
    el.teamSearch.addEventListener('input', function () {
      var term = el.teamSearch.value.trim().toLowerCase();
      var c = sportCaps();
      if (!term || !c) { hideSuggest(); return; }
      var hits = c.teams.filter(function (t) {
        return t.name.toLowerCase().indexOf(term) !== -1 ||
          t.aliases.some(function (a) { return a.toLowerCase().indexOf(term) !== -1; });
      }).slice(0, 8);
      if (!hits.length) { hideSuggest(); return; }
      suggestIndex = -1;
      el.teamSuggest.innerHTML = hits.map(function (t, i) {
        var alias = t.aliases.filter(function (a) { return a !== t.name; });
        return '<li role="option" id="ts-opt-' + i + '" aria-selected="false" data-team="' + esc(t.id) + '">' +
          esc(t.name) + (alias.length ? '<span>also ' + esc(alias.join(', ')) + '</span>' : '') + '</li>';
      }).join('');
      el.teamSuggest.hidden = false;
      el.teamSearch.setAttribute('aria-expanded', 'true');
    });

    el.teamSearch.addEventListener('keydown', function (e) {
      var items = el.teamSuggest.querySelectorAll('li');
      if (e.key === 'Escape') { hideSuggest(); return; }
      if (!items.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (suggestIndex === -1) suggestIndex = e.key === 'ArrowDown' ? 0 : items.length - 1;
        else suggestIndex = (suggestIndex + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length;
        Array.prototype.forEach.call(items, function (li, i) {
          li.setAttribute('aria-selected', i === suggestIndex ? 'true' : 'false');
        });
        el.teamSearch.setAttribute('aria-activedescendant', 'ts-opt-' + suggestIndex);
      } else if (e.key === 'Enter' && suggestIndex >= 0) {
        e.preventDefault();
        items[suggestIndex].click();
      }
    });

    el.teamSuggest.addEventListener('click', function (e) {
      var li = e.target.closest('li[data-team]');
      if (!li) return;
      state.team = li.getAttribute('data-team');
      if (state.opponent === state.team) state.opponent = '';
      el.teamSearch.value = '';
      hideSuggest();
      lastRunKey = '';
      renderSlate();
      rerenderControls();
      el.teamSearch.focus();
    });

    document.addEventListener('click', function (e) {
      if (!e.target.closest('.ts-search')) hideSuggest();
    });

    el.howItWorks.addEventListener('click', function () {
      el.howModal.hidden = false;
      el.howModal.querySelector('[data-close-modal]').focus();
    });
    el.howModal.addEventListener('click', function (e) {
      if (e.target === el.howModal || e.target.closest('[data-close-modal]')) {
        el.howModal.hidden = true;
        el.howItWorks.focus();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !el.howModal.hidden) { el.howModal.hidden = true; el.howItWorks.focus(); }
    });

    window.addEventListener('popstate', function () {
      // The entry we just landed on is one the user navigated to; the next
      // control change must add an entry rather than rewrite this one.
      urlEntryIsNavigable = true;
      var prevSport = state.sport;
      Object.keys(DEFAULT_STATE).forEach(function (k) { state[k] = DEFAULT_STATE[k]; });
      cancelQuery();
      sheetToken++;
      restoringUrl = true;
      try {
        readUrl();
        renderLeagueTabs();
        rerenderControls();
        if (state.sport !== prevSport) loadMatchups(); else renderSlate();
        lastResult = null;
        if (state.team) runQuery(); else { renderEmptyState(); renderSummary(); }
      } finally {
        restoringUrl = false;
      }
    });
  }

  function hideSuggest() {
    el.teamSuggest.hidden = true;
    el.teamSuggest.innerHTML = '';
    el.teamSearch.setAttribute('aria-expanded', 'false');
    el.teamSearch.removeAttribute('aria-activedescendant');
  }

  function onFieldChange(e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var bind_ = t.getAttribute('data-bind');
    if (!bind_) return;
    t.removeAttribute('aria-invalid');
    var key = bind_.replace(/^f_/, '');
    var value = t.value;
    if (t.type === 'number') value = value === '' ? '' : Number(value);
    state[key] = value;
    if (key === 'team' && state.opponent === state.team) state.opponent = '';
    lastRunKey = '';
    if (key === 'situation' || key === 'team') { renderSlate(); rerenderControls(); return; }
    renderSummary();
    writeUrl(true);
  }

  // --- boot ----------------------------------------------------------------
  function boot() {
    el = {
      leagueTabs: $('leagueTabs'), slateDate: $('slateDate'), matchupList: $('matchupList'),
      teamSearch: $('teamSearch'), teamSuggest: $('teamSuggest'),
      marketTabs: $('marketTabs'), filterFields: $('filterFields'), validation: $('validationMessage'),
      runTrend: $('runTrend'), runTrendSide: $('runTrendSide'), resetFilters: $('resetFilters'),
      querySummary: $('querySummary'), queryChips: $('queryChips'),
      results: $('results'), resultsBody: $('resultsBody'),
      sourceStatus: $('sourceStatus'), sourceStatusText: $('sourceStatusText'),
      howItWorks: $('howItWorks'), howModal: $('howModal')
    };

    renderEmptyState();
    bind();
    loadCapabilities();
    loadAccountSaved();
  }

  // Split out of boot() so the retry re-runs the failed call only; re-running
  // boot() would bind every listener a second time.
  function loadCapabilities() {
    fetchJson(apiBase() + '/trendspotter/capabilities', { timeout: 15000, retries: 2 }).then(function (data) {
      if (!data || !Array.isArray(data.sports) || !data.sports.length) throw new Error('Capabilities missing sports');
      return data;
    }).then(function (data) {
      caps = data;
      capsBySport = {};
      caps.sports.forEach(function (s) { capsBySport[s.id] = s; });
      if (!capsBySport[state.sport]) state.sport = caps.sports[0].id;

      var linkNamesSport = /[?&]sport=/i.test(window.location.search || '');
      readUrl();
      renderLeagueTabs();
      rerenderControls();
      setStatus('ok', 'Verified game data connected');

      loadMatchups().then(function () {
        if (!linkNamesSport && !state.team && matchupStatus !== 'error' && !matchups.length) openOnLiveSlate();
      });

      // A fully-specified link runs itself, so a shared result reopens as a
      // result rather than as an empty form.
      if (state.team) runQuery();
    }, function () {
      // Reached only after the retries above, so this is a real outage rather
      // than a blip. Offer the retry in place: a visitor should not have to
      // know that reloading is the fix.
      setStatus('error', 'Research service unavailable');
      // TS_CLS_20261116: the slate now paints its loading skeleton from the HTML; say it failed too.
      matchupStatus = 'error'; renderSlate();
      renderState('error', 'Research service unavailable',
        'We could not reach the Trend Spotter data service.',
        '<button class="ts-btn ts-btn-ghost ts-btn-sm" type="button" id="retryBoot">Try again</button>');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
