/**
 * TrustMyRecord Model Builder shell (v3 - build, backtest, track, measure).
 *
 * The product is FORWARD TRACKING. A user defines conditions, optionally
 * backtests them, chooses how long the conditions should be monitored, and
 * from activation every future qualifying wager is logged and graded under
 * that model. The backtest is a decision aid that comes before that and its
 * numbers are never folded into the model's own record.
 *
 * Every displayed number comes fresh from the API over the verified graded-pick
 * ledger. We never render a cached/previous number: each run shows a skeleton
 * first, then replaces it only when the live response resolves. "Last updated"
 * timestamps come from the response, not the clock.
 */
(function () {
  var SPORT_LABELS = {
    baseball_mlb: 'MLB', basketball_nba: 'NBA', basketball_nba_summer: 'NBA Summer League',
    icehockey_nhl: 'NHL', americanfootball_nfl: 'NFL', basketball_ncaab: 'NCAAB',
    basketball_wnba: 'WNBA', soccer_fifa_world_cup: 'World Cup', soccer_epl: 'Premier League',
    soccer_intl_friendly: 'Intl Friendlies', tennis: 'Tennis',
    // Present in the graded ledger and previously unlabelled, so the picker
    // printed the raw database key at the user.
    soccer_argentina_liga_profesional: 'Argentine Primera',
    soccer_conmebol_sudamericana: 'Copa Sudamericana',
    soccer_netherlands_eredivisie: 'Eredivisie',
    soccer_nwsl: 'NWSL',
    // Present in the ledger and previously unlabelled, so the picker printed
    // the raw database key at the user.
    americanfootball_ncaaf: 'NCAAF', mma_ufc: 'UFC / MMA', soccer: 'Soccer (other)',
    soccer_portugal_primeira_liga: 'Primeira Liga', baseball_npb: 'NPB',
    baseball_kbo: 'KBO', soccer_uefa_champs_league: 'Champions League'
  };
  var MARKET_LABELS = {
    h2h: 'Moneyline', spreads: 'Spread', totals: 'Total', team_totals: 'Team total',
    f5_h2h: 'F5 moneyline', f5_totals: 'F5 total', f5_spreads: 'F5 spread',
    first_inning_totals: '1st inning total', batter_hits: 'Batter hits',
    batter_rbi: 'Batter RBI', batter_total_bases: 'Batter total bases',
    pitcher_strikeouts: 'Pitcher Ks', pitcher_outs: 'Pitcher outs',
    pitcher_walks: 'Pitcher walks', alt_spreads: 'Alt spread', alt_totals: 'Alt total',
    first_half_spreads: '1st half spread', first_half_totals: '1st half total',
    period_1_totals: '1st period total',
    nba_points: 'NBA points', nba_rebounds: 'NBA rebounds', nba_assists: 'NBA assists'
  };
  // Which shelf a market sits on in the picker. Anything unlisted falls through
  // to "Other markets" rather than disappearing.
  var MARKET_GROUPS = [
    { title: 'Core markets', keys: ['h2h', 'spreads', 'totals', 'team_totals'] },
    { title: 'Periods & alternates', keys: ['f5_h2h', 'f5_spreads', 'f5_totals', 'first_inning_totals', 'first_half_spreads', 'first_half_totals', 'period_1_totals', 'alt_spreads', 'alt_totals'] },
    { title: 'Player props', keys: ['batter_hits', 'batter_rbi', 'batter_total_bases', 'pitcher_strikeouts', 'pitcher_outs', 'pitcher_walks', 'nba_points', 'nba_rebounds', 'nba_assists'] }
  ];
  // PHASE3_20261215: balanced 4-sport active-season quick starts so winter
  // visitors land on live NBA/NFL/NHL markets alongside MLB instead of offseason-only MLB.
  var PRESETS = [
    { label: 'NBA home underdogs', sport: 'basketball_nba', markets: ['h2h'], side: 'underdog', home_away: 'home' },
    { label: 'NFL spread favorites', sport: 'americanfootball_nfl', markets: ['spreads'], side: 'favorite' },
    { label: 'NHL moneyline favorites', sport: 'icehockey_nhl', markets: ['h2h'], side: 'favorite' },
    { label: 'NBA game unders', sport: 'basketball_nba', markets: ['totals'], contains: 'Under' },
    { label: 'NFL underdog moneylines', sport: 'americanfootball_nfl', markets: ['h2h'], side: 'underdog' },
    { label: 'MLB moneyline favorites', sport: 'baseball_mlb', markets: ['h2h'], side: 'favorite' }
  ];

  var state = {
    catalog: null, models: [], forwardOpenId: null, dataset: 'picks',
    lastDescribe: '', period: '30', nameTouched: false
  };
  var DAY_MS = 86400000;

  function api() { return window.api; }
  function el(id) { return document.getElementById(id); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  // A key with no entry above used to render verbatim, e.g.
  // "soccer_argentina_liga_profesional (3 graded)". Falling back to a
  // title-cased form keeps a newly added league readable the day it appears
  // rather than the day someone notices.
  function sportLabel(k) {
    if (SPORT_LABELS[k]) return SPORT_LABELS[k];
    return String(k || '')
      .replace(/^(soccer|basketball|americanfootball|icehockey|baseball)_/, '')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }
  // Same fallback as sportLabel: an unlabelled market key printed verbatim,
  // which is how "first_five_totals" sat in the picker beside "F5 total".
  // That particular pair is now folded server-side, but the guard stays so the
  // next new market never shows a raw key either.
  function marketLabel(k) {
    if (MARKET_LABELS[k]) return MARKET_LABELS[k];
    if (window.TMR_MARKET_LABELS && k) return window.TMR_MARKET_LABELS.label(k);
    return String(k || '').replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }
  // Baseball calls the spread a run line; everywhere else it is just a spread.
  function marketLabelFor(k, sportKey) {
    var baseball = /^baseball/.test(String(sportKey || ''));
    if (baseball && k === 'spreads') return 'Run line';
    if (baseball && k === 'alt_spreads') return 'Alt run line';
    return marketLabel(k);
  }
  function num(v) { return (v === null || v === undefined || v === '') ? null : Number(v); }
  function fmtOdds(o) { if (o == null) return '-'; return o > 0 ? '+' + o : String(o); }
  function fmtUnits(u) { if (u == null) return '-'; return (u > 0 ? '+' : '') + Number(u).toFixed(2) + 'u'; }
  function fmtPct(p) { return p == null ? '-' : Number(p).toFixed(1) + '%'; }
  function signClass(v) { if (v == null) return ''; return v > 0 ? 'pos' : (v < 0 ? 'neg' : ''); }
  // Coverage chip: the number reads first, the label sits under it. Callers
  // escape their own value because some pass pre-built markup-free text.
  function covBadge(value, label, cls) {
    return '<span class="badge' + (cls ? ' ' + cls : '') + '"><b>' + value + '</b>' + esc(label) + '</span>';
  }

  function hasSession() {
    try {
      var keys = ['trustmyrecord_token', 'accessToken', 'access_token', 'token', 'tmr_token'];
      for (var i = 0; i < keys.length; i++) { if (localStorage.getItem(keys[i])) return true; }
    } catch (e) {}
    return Boolean(api() && api().token);
  }

  /* Phase 4 (2026-10-19): the 3rd model lock. Free members track 2 models at a time and the
     server answers "Active model limit reached". Say plainly what TMR Pro unlocks, link to the
     Pro page tagged src=modelbuilder_lock, and leave a hidden slot for the live Watchdog count
     (filled by tmr-pro-funnel.js, hidden when 0 or when the API fails). Not shown at the Pro
     ceiling, where upgrading would not help. */
  function isModelLimit(e) {
    var lim = e && e.data && Number(e.data.limit);
    return /model limit reached/i.test(String((e && e.message) || '')) && lim === 2;
  }
  function showModelLock(e) {
    var m = el('builderMessage');
    if (!m || !m.parentNode) return;
    var lim = e && e.data && Number(e.data.limit);
    var box = document.getElementById('mbProLock');
    if (!box) {
      box = document.createElement('p');
      box.id = 'mbProLock';
      box.className = 'notice';
      m.parentNode.insertBefore(box, m.nextSibling);
    }
    box.hidden = false;
    box.innerHTML = 'Free members track ' + (lim > 0 ? lim : 2) + ' models at a time. '
      + '<strong>Track up to 15 active models with TMR Pro.</strong> Compare different rules over time alongside the rest of the research suite. '
      + '<a href="/premium/?checkout=monthly&amp;from=modelbuilder_lock&amp;src=modelbuilder_lock" style="display:inline-flex;align-items:center;margin-left:8px;padding:6px 12px;border-radius:8px;background:#f5c542;color:#081427;font-weight:800;text-decoration:none">Upgrade to TMR Pro ($49.99/mo)</a> <a href="/premium/?from=modelbuilder_lock&amp;src=modelbuilder_lock#pricing" style="margin-left:6px">See all plans</a>'
      + '<span class="mb-pro-live" data-tpf-live="modelbuilder_lock" hidden></span>';
    /* PRO_FUNNEL_20261103: anonymous Pro prompt counters */
    function proPulse(step) { try { fetch('https://api.trustmyrecord.com/api/activation/pulse', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ milestone: 'pro_prompt_' + step, simulator: 'unknown', detail: 'model_builder', arm: 'pro' }) }).catch(function () {}); } catch (x) {} }
    if (!box.getAttribute('data-counted')) {
      box.setAttribute('data-counted', '1');
      var observer = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) { proPulse('view'); measure('pro_view'); observer.disconnect(); }
      });
      observer.observe(box);
    }
    var a = box.querySelector('a[href^="/premium/"]');
    if (a) a.addEventListener('click', function () {
      if (window.TMRFunnel && typeof window.TMRFunnel.setSrc === 'function') {
        window.TMRFunnel.setSrc('modelbuilder_lock');
      }
      proPulse('click');
      measure('pro_click');
    });
  }

  function setMessage(text, kind) {
    var m = el('builderMessage');
    if (!m) return;
    m.textContent = text || '';
    m.className = 'notice' + (kind ? ' ' + kind : '');
  }

  // ---------------- Catalog ----------------
  async function loadCatalog() {
    try {
      var cat = await api().modelCatalog();
      state.catalog = cat;
      renderBadges(cat);
      populateSports(cat);
    } catch (e) {
      el('sourceBadges').innerHTML = '<span class="badge">Data coverage unavailable right now</span>';
    }
  }

  function renderBadges(cat) {
    var researchable = (cat.sports || []).filter(function (s) { return s.researchable; });
    var totalGraded = (cat.sports || []).reduce(function (a, s) { return a + s.graded; }, 0);
    var fresh = cat.generated_at ? new Date(cat.generated_at).toLocaleString() : '-';
    var latest = researchable.map(function (s) { return s.last_date; }).filter(Boolean).sort().pop();
    el('sourceBadges').innerHTML = [
      covBadge(esc(cat.data_source || 'Verified graded picks'), 'Data source', 'badge-source'),
      covBadge(totalGraded.toLocaleString(), 'Verified graded picks'),
      covBadge(String(researchable.length), 'Researchable sports'),
      latest ? covBadge(esc(String(latest).slice(0, 10)), 'Data through') : '',
      covBadge(esc(fresh), 'Coverage loaded')
    ].join('');
  }

  // The dropdown identifies the SPORT. How many games happen to be on the
  // board today says nothing about a model that is meant to run for the next
  // sixty days, so it is not in here: a sport with zero games up right now is
  // still a sport you can build a model on. The only secondary fact worth
  // carrying is how much history exists to backtest against, and it is stated
  // quietly after the name.
  function sportOptions(sports, countWord) {
    var live = sports.filter(function (s) { return s.researchable || s.trackable; });
    var dead = sports.filter(function (s) { return !s.researchable && !s.trackable; });
    function opt(s, disabled) {
      var n = (s.graded != null ? s.graded : s.games) || 0;
      var label = sportLabel(s.sport_key);
      if (n > 0) label += '  ·  historical sample: ' + n.toLocaleString() + ' ' + countWord;
      else label += '  ·  no historical sample yet';
      return '<option value="' + esc(s.sport_key) + '"' + (disabled ? ' disabled' : '') + '>'
        + esc(label) + '</option>';
    }
    live.sort(function (a, b) { return sportLabel(a.sport_key).localeCompare(sportLabel(b.sport_key)); });
    return {
      first: live.length ? live[0].sport_key : null,
      html: live.map(function (s) { return opt(s, false); }).join('')
        + (dead.length ? '<optgroup label="No history and nothing scheduled yet">'
              + dead.map(function (s) { return opt(s, true); }).join('') + '</optgroup>' : '')
    };
  }

  function populateSports(cat) {
    var sel = el('modelSport');
    var built = sportOptions(cat.sports || [], 'graded wagers');
    sel.innerHTML = built.html;
    Array.from(sel.options).forEach(function (o) {
      o.title = o.text;
      o.text = sportLabel(o.value);
    });
    // Default to the sport with the most history so the optional backtest has
    // something to say the first time the page opens.
    var richest = (cat.sports || []).slice().sort(function (a, b) { return b.graded - a.graded; })[0];
    if (richest && sel.querySelector('option[value="' + richest.sport_key + '"]:not([disabled])')) {
      sel.value = richest.sport_key;
    } else if (built.first) { sel.value = built.first; }
    renderMarketChips();
    sel.addEventListener('change', function () { renderMarketChips(); refreshSuggestedName(); });
  }

  function currentSport() {
    if (!state.catalog) return null;
    var key = el('modelSport').value;
    return (state.catalog.sports || []).find(function (s) { return s.sport_key === key; }) || null;
  }

  // The picker used to be one flat pile of tiny pills, most of them greyed
  // out with no explanation. Same checkboxes and same values, now shelved by
  // family with the thin ones kept visible and labelled.
  function marketCard(m) {
    var thin = m.graded < 30;
    var sk = el('modelSport') ? el('modelSport').value : '';
    return '<label class="mkt' + (thin ? ' disabled' : '') + '" title="' + m.graded + ' graded picks">'
      + '<input type="checkbox" value="' + esc(m.market_type) + '"' + (thin ? ' disabled' : '') + '>'
      + '<span class="mkt-text"><span class="mkt-name">' + esc(marketLabelFor(m.market_type, sk)) + '</span>'
      + '<span class="mkt-n">' + (thin ? m.graded + ' graded, too thin' : m.graded.toLocaleString() + ' graded')
      + '</span></span></label>';
  }

  function marketGroupHtml(g) {
    return '<div class="mkt-group"><p class="mkt-group-title"><span>' + esc(g.title) + '</span></p><div class="mkt-row">'
      + g.items.map(marketCard).join('') + '</div></div>';
  }

  function renderMarketChips() {
    var host = el('marketChips');
    var sport = currentSport();
    if (!sport) { host.innerHTML = '<span class="placeholder">Select a sport first</span>'; return; }
    // No graded history is not the same as nothing to bet. A trackable sport
    // offers the markets a model can take off the board and settle, with no
    // counts because there is no history to count.
    if (!sport.researchable && sport.trackable) {
      var autoMarkets = sport.auto_markets || ['h2h', 'spreads', 'totals', 'team_totals'];
      host.innerHTML = '<div class="mkt-group"><p class="mkt-group-title"><span>Markets it can take and settle</span></p>'
        + '<div class="mkt-row">' + autoMarkets.map(function (k) {
            return '<label class="mkt"><input type="checkbox" value="' + esc(k) + '">'
              + '<span class="mkt-text"><span class="mkt-name">' + esc(marketLabelFor(k, sport.sport_key)) + '</span>'
              + '<span class="mkt-n">live board</span></span></label>';
          }).join('') + '</div></div>'
        + '<p class="mkt-hint">This sport has no graded pick history yet, so there is nothing to backtest. Save the model and it still runs forward on the live board.</p>';
      syncMarketState();
      return;
    }
    if (!sport.markets || !sport.markets.length) {
      host.innerHTML = '<span class="placeholder">No graded markets for this sport</span>';
      return;
    }
    var byKey = {};
    sport.markets.forEach(function (m) { byKey[m.market_type] = m; });
    var used = {};
    var primary = [];
    var secondary = [];
    MARKET_GROUPS.forEach(function (g, gi) {
      var items = g.keys.filter(function (k) { return byKey[k]; }).map(function (k) { used[k] = 1; return byKey[k]; });
      if (!items.length) return;
      (gi === 0 ? primary : secondary).push({ title: g.title, items: items });
    });
    var rest = sport.markets.filter(function (m) { return !used[m.market_type]; });
    if (rest.length) secondary.push({ title: 'Other markets', items: rest });
    // A sport with no core market still needs something on the top shelf.
    if (!primary.length && secondary.length) primary.push(secondary.shift());

    var extra = secondary.reduce(function (a, g) { return a + g.items.length; }, 0);
    var thinAny = sport.markets.some(function (m) { return m.graded < 30; });
    host.innerHTML = primary.map(marketGroupHtml).join('')
      + (extra ? '<details class="mkt-more"><summary>More markets (' + extra + ')</summary>'
          + secondary.map(marketGroupHtml).join('') + '</details>' : '')
      + (thinAny ? '<p class="mkt-hint">Markets under 30 graded picks are shown but not selectable. The sample is too small to say anything honest about them.</p>' : '');
    syncMarketState();
  }

  // Selected state is a class on the card, not a bare checkbox tick.
  function syncMarketState() {
    Array.prototype.forEach.call(document.querySelectorAll('#marketChips label.mkt'), function (l) {
      var cb = l.querySelector('input');
      l.classList.toggle('on', Boolean(cb && cb.checked));
    });
  }

  function selectedMarkets() {
    return Array.prototype.slice.call(document.querySelectorAll('#marketChips input:checked'))
      .map(function (c) { return c.value; });
  }

  // ---------------- Quick starts ----------------
  // A preset only fills the same form fields a user would fill by hand, then
  // hands off to the normal run path. Presets whose sport or market lacks
  // enough graded data are never offered.
  function renderPresets() {
    var host = el('presetRow');
    if (!host) return;
    var sports = (state.catalog && state.catalog.sports) || [];
    state.presets = PRESETS.filter(function (p) {
      var s = sports.find(function (x) { return x.sport_key === p.sport; });
      if (!s || !s.researchable) return false;
      return (p.markets || []).every(function (k) {
        var m = (s.markets || []).find(function (x) { return x.market_type === k; });
        return m && m.graded >= 30;
      });
    });
    if (!state.presets.length) {
      host.innerHTML = '<span class="mkt-hint">Quick starts appear once a sport has enough graded data.</span>';
      return;
    }
    host.innerHTML = state.presets.map(function (p, i) {
      return '<button type="button" class="preset" data-preset="' + i + '">' + esc(p.label) + '</button>';
    }).join('');
  }

  function applyPreset(p) {
    state.quickTemplate = false;
    if (!p) return;
    if (state.dataset !== 'picks') switchDataset('picks');
    el('modelBuilderForm').reset();
    applyPeriod('30');
    el('modelSport').value = p.sport;
    renderMarketChips();
    (p.markets || []).forEach(function (k) {
      var cb = document.querySelector('#marketChips input[value="' + k + '"]');
      if (cb && !cb.disabled) cb.checked = true;
    });
    syncMarketState();
    el('modelSide').value = p.side || 'any';
    el('modelHomeAway').value = p.home_away || 'any';
    el('minOdds').value = p.min_odds != null ? p.min_odds : '';
    el('maxOdds').value = p.max_odds != null ? p.max_odds : '';
    el('selectionContains').value = p.contains || '';
    if (p.contains) {
      var d = el('selectionContains').parentNode;
      while (d && d.tagName !== 'DETAILS') d = d.parentNode;
      if (d) d.open = true;
    }
    state.nameTouched = false;
    applyPeriod(state.period);
    refreshSuggestedName();
    setMessage('Loaded the "' + p.label + '" example conditions. Change anything you like, then choose a tracking period and start the model.', 'ok');
    runBacktest();
  }

  // A one-line, plain-language restatement of what was actually run, so the
  // numbers on screen are never orphaned from the filters that produced them.
  function describeFilters(f) {
    var bits = [sportLabel(f.sport_key)];
    bits.push((f.market_types && f.market_types.length)
      ? f.market_types.map(function (k) { return marketLabelFor(k, f.sport_key); }).join(', ') : 'all markets');
    if (f.side && f.side !== 'any') bits.push(f.side === 'favorite' ? 'favorites only' : 'underdogs only');
    if (f.home_away && f.home_away !== 'any') bits.push(f.home_away + ' side');
    if (f.min_odds != null || f.max_odds != null) {
      bits.push('odds ' + (f.min_odds != null ? fmtOdds(f.min_odds) : 'any')
        + ' to ' + (f.max_odds != null ? fmtOdds(f.max_odds) : 'any'));
    }
    if (f.min_line != null || f.max_line != null) {
      bits.push('line ' + (f.min_line != null ? f.min_line : 'any')
        + ' to ' + (f.max_line != null ? f.max_line : 'any'));
    }
    if (f.date_from || f.date_to) bits.push((f.date_from || 'earliest') + ' to ' + (f.date_to || 'today'));
    if (f.selection_contains) bits.push('selection contains "' + f.selection_contains + '"');
    return bits.join('  |  ');
  }

  // ---------------- Filters from form ----------------
  function filtersFromForm() {
    var f = {
      sport_key: el('modelSport').value,
      side: el('modelSide').value,
      home_away: el('modelHomeAway').value
    };
    var markets = selectedMarkets();
    if (markets.length) f.market_types = markets;
    if (el('minOdds').value !== '') f.min_odds = num(el('minOdds').value);
    if (el('maxOdds').value !== '') f.max_odds = num(el('maxOdds').value);
    if (el('minLine').value !== '') f.min_line = num(el('minLine').value);
    if (el('maxLine').value !== '') f.max_line = num(el('maxLine').value);
    if (el('selectionContains').value.trim()) f.selection_contains = el('selectionContains').value.trim();
    return f;
  }

  /* MODEL_BUILDER_POLISH_20260912. The date pair windows `graded_at`, so it is
     a BACKTEST parameter and never a condition. Keeping it out of
     filtersFromForm() means a saved model can no longer carry two conditions
     that do nothing forward and are not even shown on its card. */
  function backtestFiltersFromForm() {
    var f = filtersFromForm();
    if (el('dateFrom') && el('dateFrom').value) f.date_from = el('dateFrom').value;
    if (el('dateTo') && el('dateTo').value) f.date_to = el('dateTo').value;
    return f;
  }

  // ---------------- Backtest run ----------------
  function skeletonResults() {
    el('resultFreshness').textContent = 'Running...';
    var hero = '';
    for (var h = 0; h < 3; h++) hero += '<div class="kpi skeleton" style="height:112px"></div>';
    var tiles = '';
    for (var i = 0; i < 4; i++) tiles += '<div class="metric skeleton" style="height:84px"></div>';
    el('resultsBody').innerHTML = '<div class="kpi-hero">' + hero + '</div>'
      + '<div class="metric-grid">' + tiles + '</div>'
      + '<div class="skeleton" style="height:160px;border-radius:12px;margin-top:22px"></div>';
  }

  async function runBacktest(ev) {
    if (ev) ev.preventDefault();
    if (invalidFilters(true)) return;
    el('tryExample').hidden = true;
    measure('analysis_request');
    var sport = currentSport();
    if (!sport) { setMessage('Pick a sport first.', 'error'); return; }
    if (!sport.researchable) {
      state.btSeq = (state.btSeq || 0) + 1; // any run still in flight must not overwrite this
      el('runBtn').disabled = false;
      el('resultFreshness').textContent = '';
      state.lastDescribe = describeFilters(filtersFromForm());
      el('resultsBody').innerHTML = '<p class="result-summary"><b>Your conditions:</b> ' + esc(state.lastDescribe) + '</p>'
        + '<div class="warn warn-warn" style="margin-top:14px">There is no graded wager history for '
        + esc(sportLabel(sport.sport_key)) + ' yet, so there is nothing honest to backtest these conditions against. '
        + 'That does not stop the model. The backtest is optional: choose a tracking period and start it, and it '
        + 'builds its own record from today forward.</div>';
      setMessage('No history to backtest for this sport. You can still start tracking it forward.', 'ok');
      return;
    }
    var oddsBad = oddsProblem();
    if (oddsBad) { setMessage(oddsBad, 'error'); return; }
    setMessage('');
    var seq = state.btSeq = (state.btSeq || 0) + 1;
    el('runBtn').disabled = true;
    skeletonResults();
    try {
      var filters = backtestFiltersFromForm();
      var describe = describeFilters(filters);
      var res = await api().runBacktest(filters);
      if (seq !== state.btSeq) return; // a newer run was started; its answer is the one to show
      state.lastDescribe = describe;
      renderResults(res);
      if (res && res.ok && res.model && res.model.sample_size && !(res.warnings || []).some(function (w) { return w.level === 'blocked'; })) {
        measure('analysis_success');
      }

    } catch (e) {
      if (seq !== state.btSeq) return;
      el('resultFreshness').textContent = '';
      el('resultsBody').innerHTML = '<p class="notice error">' + esc((e && e.message) || 'Backtest failed. Try again.') + '</p>';
    } finally {
      if (seq === state.btSeq) {
        el('runBtn').disabled = false;
        var results = el('resultsBody');
        if (!el('picksMode').hidden && (document.activeElement === document.body || document.activeElement === el('runBtn') || document.activeElement === el('tryExample'))) {
          results.focus({preventScroll:true});
          results.scrollIntoView({block:'start'});
        }
      }
    }
  }

  function kpiTile(k, v, sub, cls) {
    return '<div class="kpi"><div class="k">' + esc(k) + '</div><div class="v ' + (cls || '') + '">'
      + esc(v) + '</div>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';
  }

  function metricTile(k, v, sub, cls) {
    return '<div class="metric"><div class="k">' + esc(k) + '</div><div class="v ' + (cls || '') + '">'
      + esc(v) + '</div>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';
  }

  // One factual sentence so the numbers are not left to interpret themselves.
  // Strictly a comparison of what happened, never a recommendation.
  function verdictHtml(m, c) {
    var b = c && c.baseline;
    if (!m || m.roi == null || !b || b.roi == null) return '';
    var d = m.roi - b.roi;
    var word = d > 0 ? 'ahead of' : (d < 0 ? 'behind' : 'level with');
    var cls = d > 0 ? 'verdict-pos' : (d < 0 ? 'verdict-neg' : '');
    var txt = 'Over ' + m.sample_size + ' graded picks this angle returned '
      + m.roi.toFixed(2) + '% ROI, ' + Math.abs(d).toFixed(2) + ' points '
      + word + ' the ' + (b.label || 'baseline').toLowerCase() + ' at ' + b.roi.toFixed(2) + '%.';
    var rc = c && c.random_control;
    /* MB_CHANCE_RANGE_20261113: the server now sends the range that random samples of the
       same size fall in, and a 95% range on the result itself. An older server sends one
       random draw and neither range; that wording is kept for it. */
    if (m.roi_low != null && m.roi_high != null) {
      txt += ' The 95% range on that ROI is ' + m.roi_low.toFixed(2) + '% to ' + m.roi_high.toFixed(2) + '%.';
    }
    if (rc && rc.roi_low != null && rc.roi_high != null) {
      var inside = m.roi >= rc.roi_low && m.roi <= rc.roi_high;
      txt += ' Random samples of ' + rc.sample_size + ' picks from this sport land between '
        + rc.roi_low.toFixed(2) + '% and ' + rc.roi_high.toFixed(2) + '% 95% of the time, so this result is '
        + (inside ? 'inside the range luck alone produces.' : 'outside that range for a single test.');
      if (inside) cls = '';
    } else {
      if (rc && rc.roi != null) {
        txt += ' A same-size random sample of the same picks returned ' + rc.roi.toFixed(2) + '%.';
      }
      if (m.sample_size < 100) txt += ' The sample is small, so treat the gap as directional.';
    }
    return '<p class="verdict ' + cls + '">' + esc(txt) + '</p>';
  }

  function warningsHtml(warnings) {
    if (!warnings || !warnings.length) return '';
    return '<div class="warnings">' + warnings.map(function (w) {
      return '<div class="warn warn-' + esc(w.level) + '">' + esc(w.text) + '</div>';
    }).join('') + '</div>';
  }

  function roiCell(m) {
    if (m.roi == null) return '-';
    /* a chance range row has no single ROI to show: it is the range itself */
    if (m.method && m.roi_low != null) return m.roi_low.toFixed(2) + '% to ' + m.roi_high.toFixed(2) + '%';
    return m.roi.toFixed(2) + '%';
  }
  /* ROI_BASIS_20261113: say what the ROI is divided by, and show the figure without push
     stakes beside it when pushes exist, so the backtest and the model board can be compared. */
  function roiSub(m) {
    if (!m || !m.roi_basis) return 'return on risk';
    var t = 'net units / units risked, pushes included';
    if (m.push_staked_units > 0 && m.roi_decided != null) t += ' (' + m.roi_decided.toFixed(2) + '% without push stakes)';
    return t;
  }
  function comparisonRow(label, m) {
    if (!m) return '';
    return '<tr><td>' + esc(label) + '</td><td>' + esc(m.record || '-') + '</td><td>' + fmtPct(m.win_rate)
      + '</td><td>' + fmtUnits(m.net_units) + '</td><td>' + roiCell(m)
      + '</td><td>' + fmtOdds(m.avg_odds) + '</td><td>' + (m.sample_size || 0) + '</td></tr>';
  }

  function clvCell(m) {
    if (!m.clv || !m.clv.available) return 'n/a';
    return (m.clv.avg_clv != null ? (m.clv.avg_clv > 0 ? '+' : '') + m.clv.avg_clv : '-')
      + ' (' + (m.clv.coverage_pct != null ? m.clv.coverage_pct : m.clv.sample) + '%)';
  }

  function unitsChart(series) {
    if (!series || series.length < 2) return '';
    var W = 640, H = 205, pad = 18;
    var vals = series.map(function (p) { return p.cumulative_units; });
    var min = Math.min.apply(null, vals.concat([0])), max = Math.max.apply(null, vals.concat([0]));
    var range = (max - min) || 1;
    var x = function (i) { return pad + (i / (series.length - 1)) * (W - pad * 2); };
    var y = function (v) { return H - pad - ((v - min) / range) * (H - pad * 2); };
    var d = series.map(function (p, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.cumulative_units).toFixed(1); }).join(' ');
    var zeroY = y(0);
    var last = vals[vals.length - 1];
    var stroke = last >= 0 ? '#34d399' : '#f87171';
    return '<div class="chart-wrap"><p class="panel-label">Cumulative net units</p>'
      + '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Cumulative units over time">'
      + '<line x1="' + pad + '" y1="' + zeroY.toFixed(1) + '" x2="' + (W - pad) + '" y2="' + zeroY.toFixed(1) + '" stroke="rgba(148,163,184,0.35)" stroke-dasharray="4 4"/>'
      + '<path d="' + d + '" fill="none" stroke="' + stroke + '" stroke-width="2.5"/>'
      + '<circle cx="' + x(series.length - 1) + '" cy="' + y(last) + '" r="7" fill="' + stroke + '"/>'
      + '</svg><div class="axis"><span>' + esc(String(series[0].date).slice(0,10)) + '</span><span>'
      + esc(String(series[series.length - 1].date).slice(0,10)) + '</span></div>'
      + '<label class="scrub">Inspect a game day<input type="range" min="0" max="' + (series.length-1)
      + '" value="' + (series.length-1) + '" step="1"></label><output class="reading"></output></div>';
  }

  function bindChart(series) {
    var chart = el('resultsBody').querySelector('.chart-wrap');
    if (!chart || !series || series.length < 2) return;
    var slider = chart.querySelector('input');
    var svg = chart.querySelector('svg');
    var dot = chart.querySelector('circle');
    // Read the plotted path so the focused day always lands on its actual point.
    var points = chart.querySelector('path').getAttribute('d').slice(1).split('L');
    function inspect() {
      var i = Number(slider.value), day = series[i], pair = points[i].split(' ');
      dot.setAttribute('cx', pair[0]);
      dot.setAttribute('cy', pair[1]);
      var label = String(day.date).slice(0,10) + ' · ' + fmtUnits(day.day_units) + ' that day · ' + fmtUnits(day.cumulative_units) + ' total';
      slider.setAttribute('aria-valuetext', label);
      chart.querySelector('output').textContent = label;
    }
    slider.oninput = inspect;
    slider.onkeydown = function (e) { if (e.key === 'Enter') e.preventDefault(); };
    svg.onclick = function (e) {
      var rect = svg.getBoundingClientRect();
      var fraction = ((e.clientX - rect.left) / rect.width * 640 - 18) / 604;
      slider.value = Math.round(fraction * (series.length - 1));
      inspect();
    };
    inspect();
  }

  function historyDays(series) {
    if (!series || !series.length) return '';
    return '<details><summary>Daily breakdown · ' + series.length + ' days</summary>'
      + '<div class="day-list"><table><thead><tr><th>Game date</th><th>Picks</th><th>Net</th><th>Total</th></tr></thead><tbody>'
      + series.slice().reverse().map(function (row) {
        return '<tr><td>' + esc(String(row.date).slice(0,10)) + '</td><td>' + esc(row.n)
          + '</td><td>' + fmtUnits(row.day_units) + '</td><td>' + fmtUnits(row.cumulative_units) + '</td></tr>';
      }).join('') + '</tbody></table></div></details>';
  }

  // End-of-day equity, including an initial zero. Intraday losses are not observable.
  function dailyRisk(series) {
    if (!Array.isArray(series) || series.length < 2) return null;
    var prior = 0, peak = 0, drawdown = 0, best = -Infinity, worst = Infinity, last = '';
    for (var point of series) {
      if (!point) return null;
      var date = String(point.date || '').slice(0,10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date <= last || point.cumulative_units == null ||
          !Number.isFinite(Number(point.cumulative_units))) return null;
      var total = Number(point.cumulative_units), change = total - prior;
      // Each cumulative value is rounded separately by the API. Use its direct
      // day result when available, allowing up to one cent of rounding drift.
      if (point.day_units != null) {
        var daily = Number(point.day_units);
        if (!Number.isFinite(daily) || Math.abs(change - daily) > 0.010001) return null;
        change = daily;
      }
      best = Math.max(best,change);
      worst = Math.min(worst,change);
      peak = Math.max(peak,total);
      drawdown = Math.max(drawdown,peak-total);
      prior = total; last = date;
    }
    return { drawdown:drawdown, worst:worst, withoutBest:prior-best };
  }

  function renderResults(res) {
    if (!res || res.ok === false) {
      el('resultFreshness').textContent = '';
      el('resultsBody').innerHTML = warningsHtml(res && res.warnings) || '<p class="notice error">No result.</p>';
      return;
    }
    var m = res.model;
    var blocked = (res.warnings || []).some(function (w) { return w.level === 'blocked'; });
    el('resultFreshness').textContent = res.generated_at ? 'Last updated ' + new Date(res.generated_at).toLocaleString() : '';

    if (blocked || !m || m.sample_size === 0) {
      el('resultsBody').innerHTML = '<p class="intro">Too few matching picks. Try a wider date range or fewer conditions.</p>' + warningsHtml(res.warnings)
        + '<p class="notice">Data source: ' + esc(res.data_source) + ' &middot; dataset ' + esc(res.dataset_version) + '</p>';
      return;
    }

    // Three headline numbers carry the result; the rest support them.
    var hero = '<div class="kpi-hero">'
      + kpiTile('Record', m.record, m.sample_size + ' graded picks')
      + kpiTile('ROI', m.roi == null ? '-' : m.roi.toFixed(2) + '%', roiSub(m), signClass(m.roi))
      + kpiTile('Net units', fmtUnits(m.net_units), m.staked_units == null ? 'Stake unavailable' : 'on ' + m.staked_units + 'u staked', signClass(m.net_units))
      + '</div>';
    var tiles = [
      metricTile('Win rate', fmtPct(m.win_rate), m.wins + 'W / ' + m.losses + 'L' + (m.pushes ? ' / ' + m.pushes + 'P' : '')),
      metricTile('Avg odds', fmtOdds(m.avg_odds), 'American'),
      metricTile('Sample', String(m.sample_size), 'matching picks'),
      metricTile('Avg CLV', m.clv && m.clv.available ? ((m.clv.avg_clv > 0 ? '+' : '') + m.clv.avg_clv) : 'n/a', m.clv && m.clv.available ? m.clv.coverage_pct + '% coverage' : 'not available', signClass(m.clv && m.clv.avg_clv))
    ].join('');

    var c = res.comparisons || {};
    var table = '<h3 class="section-title">How it compares</h3>'
      + '<div class="table-scroll"><table class="compare"><thead><tr>'
      + '<th>Comparison</th><th>Record</th><th>Win%</th><th>Units</th><th>ROI</th><th>Avg odds</th><th>N</th></tr></thead><tbody>'
      + comparisonRow('Matching picks', m)
      + comparisonRow((c.baseline && c.baseline.label) || 'Baseline', c.baseline)
      + comparisonRow((c.random_control && c.random_control.label) || 'Random control', c.random_control)
      + '</tbody></table></div>'
      + '<p class="model-meta" style="margin-top:8px">Closing line value (CLV): your model ' + clvCell(m)
      + (c.baseline ? ' &middot; baseline ' + clvCell(c.baseline) : '') + '. Positive CLV means picks beat the closing price.</p>';

    var reference = c.baseline && c.baseline.roi;
    var insight = '';
    if (m.roi != null && reference != null) {
      var diff = m.roi - reference;
      insight = '<p class="finding">Return on investment was ' + (Math.abs(diff) < 0.005 ? 'in line with' : Math.abs(diff).toFixed(2)
        + ' percentage points ' + (diff > 0 ? 'above' : 'below')) + ' the sport baseline (' + reference.toFixed(2) + '%)';
    }
    if (insight) insight += '.</p>';
    var relTier = m.sample_size >= 100
      ? { cls: 'high', label: 'Meaningful sample (' + m.sample_size + ' picks)', note: 'Large enough to compare ROI & CLV against the sport baseline below.' }
      : (m.sample_size >= 25
        ? { cls: 'mid', label: 'Developing sample (' + m.sample_size + ' picks)', note: 'Directional signal only — paper-track forward to separate skill from variance.' }
        : { cls: 'low', label: 'Early signal (' + m.sample_size + ' picks)', note: 'High variance under 25 picks. Widen date range or track forward before trusting ROI.' });
    // PHASE7_20261215: Varying-odds ROI ratio-estimator check, chronological stability split, explicit limitations disclosure, and Copy Summary
    var rigorHtml = '';
    var copyTextLines = [
      'TMR Model Builder Backtest (Historical Only - Not Proof of Edge)',
      'Conditions: ' + (state.lastDescribe || 'Custom rules'),
      'Record: ' + m.record + ' (' + m.sample_size + ' graded) | ROI: ' + (m.roi != null ? m.roi.toFixed(2) + '%' : '-') + ' | Net: ' + fmtUnits(m.net_units)
    ];
    (function buildRigor() {
      var cards = [];
      var oNum = Number(m.avg_odds);
      var beProb = (isFinite(oNum) && (oNum <= -100 || oNum >= 100))
        ? (oNum < 0 ? Math.abs(oNum) / (Math.abs(oNum) + 100) : 100 / (oNum + 100))
        : null;
      var decided = (Number(m.wins) || 0) + (Number(m.losses) || 0);
      if (m.roi != null && m.roi_low != null && m.roi_high != null) {
        var roiColor = m.roi_low > 0 ? '#34d399' : (m.roi_high < 0 ? '#f87171' : '#e2e8f0');
        var rangeTxt = m.roi_low.toFixed(1) + '% to ' + m.roi_high.toFixed(1) + '%';
        var beRef = (beProb != null && m.win_rate != null)
          ? ('Win% ' + Number(m.win_rate).toFixed(1) + '% vs avg-price BE ' + (beProb * 100).toFixed(1) + '%')
          : ('Accounts for varying odds & stakes');
        cards.push('<div style="flex:1 1 180px;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.035);border:1px solid rgba(148,163,184,.18);">'
          + '<div style="font:700 10.5px/1.2 Inter,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:#94a3b8;">95% ROI Range (Varying Odds)</div>'
          + '<div style="font:800 15px/1.3 Inter,sans-serif;margin-top:4px;color:' + roiColor + ';">' + rangeTxt + '</div>'
          + '<div style="font:500 11.5px/1.35 Inter,sans-serif;color:#94a3b8;margin-top:2px;">' + beRef + '</div></div>');
        copyTextLines.push('95% ROI range (varying-odds SE): ' + rangeTxt + ' (' + beRef + ')');
      } else if (beProb != null && m.win_rate != null) {
        var bePct = beProb * 100;
        var edgePts = Number(m.win_rate) - bePct;
        cards.push('<div style="flex:1 1 180px;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.035);border:1px solid rgba(148,163,184,.18);">'
          + '<div style="font:700 10.5px/1.2 Inter,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:#94a3b8;">Avg-Price Break-Even (' + bePct.toFixed(1) + '%)</div>'
          + '<div style="font:800 15px/1.3 Inter,sans-serif;margin-top:4px;color:#e2e8f0;">' + (edgePts >= 0 ? '+' : '') + edgePts.toFixed(1) + ' pts</div>'
          + '<div style="font:500 11.5px/1.35 Inter,sans-serif;color:#94a3b8;margin-top:2px;">Directional only when odds vary</div></div>');
      }
      if (m.roi != null && m.roi_low != null && m.roi_high != null && decided >= 10) {
        // Ratio-estimator standard error already reflects per-pick varying odds and stake sizes.
        var seRoi = (m.roi_high - m.roi_low) / (2 * 1.96);
        var z = seRoi > 0 ? Math.abs(Number(m.roi)) / seRoi : 0;
        var t = 1 / (1 + 0.3275911 * (z / Math.SQRT2));
        var erfc = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-(z * z) / 2);
        var pVal = Math.max(0.0001, Math.min(1, erfc));
        var pTxt = pVal < 0.001 ? 'p < 0.001' : ('p = ' + pVal.toFixed(3));
        var rc = c && c.random_control;
        var outsideRc = rc && rc.roi_high != null && Number(m.roi) > Number(rc.roi_high);
        var sigLabel = m.sample_size < 30 ? 'Too few picks to judge (n=' + m.sample_size + ')'
          : (pVal < 0.05 && Number(m.roi) > 0 ? 'Above 0% on single test \u2014 not proof of edge'
          : (m.roi_high < 0 ? 'Estimated range is below zero' : (outsideRc ? 'Above chance range. ROI uncertainty remains.' : 'Range includes zero')));
        var sigColor = (m.sample_size >= 30 && pVal < 0.05 && Number(m.roi) > 0) ? '#f5c542' : '#cbd5e1';
        cards.push('<div style="flex:1 1 180px;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.035);border:1px solid rgba(148,163,184,.18);">'
          + '<div style="font:700 10.5px/1.2 Inter,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:#94a3b8;">ROI Chance Check (Varying Odds)</div>'
          + '<div style="font:800 15px/1.3 Inter,sans-serif;margin-top:4px;color:' + sigColor + ';">' + pTxt + ' <span style="font-size:11.5px;font-weight:600;color:#94a3b8;">(vs 0% ROI)</span></div>'
          + '<div style="font:500 11.5px/1.35 Inter,sans-serif;color:#94a3b8;margin-top:2px;">' + sigLabel + '</div></div>');
        copyTextLines.push('ROI chance check (varying-odds SE, vs 0% ROI): ' + pTxt + ' (' + sigLabel + ')');
      }
      var series = Array.isArray(res.units_series) ? res.units_series : [];
      var risk = dailyRisk(series);
      if (risk) {
        var riskText = 'Max drawdown ' + fmtUnits(-risk.drawdown) + ' · Worst day ' + fmtUnits(risk.worst)
          + ' · Net without the best day ' + fmtUnits(risk.withoutBest);
        cards.push('<div style="flex:1 1 100%;padding:12px;border:1px solid rgba(148,163,184,.3);border-radius:10px">'
          + '<strong>Daily downside · ' + series.length + ' active days</strong><p>' + riskText + '</p>'
          + '<small>Measured at day end from a starting balance of zero. Intraday losses can be larger.</small></div>');
        copyTextLines.push('Daily downside: ' + riskText);
      }
      if (series.length >= 6) {
        var mid = Math.floor(series.length / 2);
        var earlyU = Number(series[mid - 1].cumulative_units) || 0;
        var totalU = Number(series[series.length - 1].cumulative_units) || 0;
        var recentU = totalU - earlyU;
        var splitNote = (earlyU > 0 && recentU > 0) ? 'Positive in both halves (descriptive only)'
          : (earlyU > 0 && recentU <= 0) ? 'Faded in recent half \u2014 possible decay'
          : (earlyU <= 0 && recentU > 0) ? 'Improved in recent half'
          : 'Negative in both halves';
        var splitColor = (earlyU > 0 && recentU > 0) ? '#34d399' : (recentU <= 0 && earlyU > 0 ? '#f5c542' : '#cbd5e1');
        cards.push('<div style="flex:1 1 190px;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.035);border:1px solid rgba(148,163,184,.18);">'
          + '<div style="font:700 10.5px/1.2 Inter,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:#94a3b8;">Early vs Recent Split</div>'
          + '<div style="font:800 15px/1.3 Inter,sans-serif;margin-top:4px;color:' + splitColor + ';">' + fmtUnits(earlyU) + ' &rarr; ' + fmtUnits(recentU) + '</div>'
          + '<div style="font:500 11.5px/1.35 Inter,sans-serif;color:#94a3b8;margin-top:2px;">' + splitNote + '</div></div>');
        copyTextLines.push('Chronological split: Early ' + fmtUnits(earlyU) + ' -> Recent ' + fmtUnits(recentU) + ' (' + splitNote + ')');
      }
      if (cards.length) {
        var caveat = '<p data-mb-caveat="1" style="margin:8px 0 0;font:500 11.5px/1.45 Inter,sans-serif;color:#94a3b8;">'
          + '<strong style="color:#cbd5e1;">Statistical limits:</strong> Historical significance is not proof of a profitable betting strategy. '
          + 'Intervals reflect varying odds and stakes but assume independent picks \u2014 they do not adjust for small-sample noise, correlated games on the same slate, or testing multiple rule combinations (multiple-testing bias). Paper-track forward to evaluate real edge.</p>';
        rigorHtml = '<div data-mb-rigor="1" style="margin:14px 0 16px;"><div style="display:flex;flex-wrap:wrap;gap:10px;">' + cards.join('') + '</div>' + caveat + '</div>';
        copyTextLines.push('Note: Backtests are descriptive only and do not adjust for correlated picks or multiple-testing bias.');
      }
    })();
    var summary = '<div class="ds-split"><span class="ds-flag hist">Historical results</span>'
      + '<span class="mb-rel mb-rel--' + relTier.cls + '" data-sample-tier="' + relTier.cls + '">' + esc(relTier.label) + '</span>'
      + '<span class="model-meta">Graded TMR picks only · Separate from tracking</span></div>'
      + '<p class="mb-rel-note">' + esc(relTier.note) + '</p>'
      + (state.lastDescribe
          ? '<p class="result-summary"><b>Conditions tested:</b> ' + esc(state.lastDescribe) + '</p>' : '');
    var compareOpen = m.sample_size >= 30 ? ' open' : '';
    el('resultsBody').innerHTML = tiles
      ? (summary + hero + rigorHtml + insight + unitsChart(res.units_series)
        + '<div class="metric-grid">' + tiles + '</div>'
        + warningsHtml((res.warnings || []).filter(function (w) { return w.code !== 'roi_interval'; }))
        + '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:12px;">'
        + '<button class="next-step" type="button" data-next style="margin-top:0;">Paper-track these rules forward →</button>'
        + '<button type="button" data-mb-copy="1" style="padding:10px 14px;border-radius:10px;border:1px solid rgba(84,230,255,.35);background:rgba(84,230,255,.08);color:#7dd3fc;font:700 13px/1 Inter,sans-serif;cursor:pointer;">Copy Summary</button>'
        + '<a href="/premium/?src=model_builder&return=%2Fmodel-builder%2F#pricing" data-mb-pro-cta="1" style="font:600 12.5px/1.3 Inter,sans-serif;color:#f5c542;text-decoration:none;margin-left:auto;">Track up to 15 models with TMR Pro &rarr;</a>'
        + '</div>'
        + historyDays(res.units_series)
        + '<details class="compare-fold"' + compareOpen + '><summary>Compare with the baseline &amp; chance</summary>'
        + verdictHtml(m, c) + warningsHtml((res.warnings || []).filter(function (w) { return w.code === 'roi_interval'; })) + table + '</details>'
        + '<p class="model-meta" style="margin-top:14px">Data source: ' + esc(res.data_source) + ' &middot; dataset ' + esc(res.dataset_version)
        + ' &middot; ' + res.sport_graded_total + ' graded picks in this sport.</p>')
      : warningsHtml(res.warnings);
    var mbProCta = el('resultsBody').querySelector('[data-mb-pro-cta="1"]');
    if (mbProCta) { mbProCta.addEventListener('click', function () { try { fetch('https://api.trustmyrecord.com/api/activation/pulse', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ milestone: 'pro_prompt_click', simulator: 'unknown', detail: 'model_builder', arm: 'pro' }) }).catch(function () {}); } catch (_) {} }); }
    var copyBtn = el('resultsBody').querySelector('[data-mb-copy="1"]');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var txt = copyTextLines.join('\n');
        var done = function () {
          copyBtn.textContent = 'Copied \u2713';
          setTimeout(function () { copyBtn.textContent = 'Copy Summary'; }, 1800);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(done, done);
        } else { done(); }
      });
    }
    if (tiles && window.TMRZooBridge) {
      var said = (state.lastDescribe || '').split('  |  ');
      window.TMRZooBridge.tool({
        kind: 'model', unit: 'picks', sport: said[0] || sportLabel(el('modelSport').value),
        label: said.slice(1).join(', ') || 'custom rules', record: m.record, sample: m.sample_size,
        roi: m.roi == null ? null : Number(m.roi)
      }, el('resultsBody').querySelector('[data-mb-copy="1"]').parentNode);
    }
    bindChart(res.units_series);
  }

  // ---------------- Tracking period ----------------
  // The period is the commitment: it says how long these conditions get
  // monitored, and it is the difference between a saved search and a model.
  function periodLabel(v) {
    if (v === 'open') return 'until you stop it';
    if (v === 'custom') return 'until the date you set';
    return 'for ' + v + ' days';
  }

  function applyPeriod(v, keepDate) {
    state.period = v;
    Array.prototype.forEach.call(document.querySelectorAll('#periodRow .period'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-days') === v);
    });
    var until = el('trackUntil');
    var note = el('periodNote');
    if (v === 'open') {
      until.value = '';
      until.disabled = true;
    } else if (v === 'custom') {
      until.disabled = false;
      if (!until.value) until.value = isoDay(Date.now() + 30 * DAY_MS);
      if (!keepDate) until.focus();
    } else {
      until.disabled = false;
      until.value = isoDay(Date.now() + Number(v) * DAY_MS);
    }
    if (note) {
      note.textContent = v === 'open'
        ? 'Every future qualifying wager is recorded and graded until you stop the model yourself.'
        : 'Every future qualifying wager is recorded and graded through ' + until.value
          + '. Wagers already open on that date still settle.';
    }
  }

  // MB_FE_BUGHUNT_20261116: the user's own calendar day. toISOString() is UTC, so after 4 PM
  // Pacific every preset period ended a day later than its label.
  function isoDay(ms) {
    var d = new Date(ms);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  // End of a picked day in the user's time zone, sent as an absolute instant. A bare
  // 'YYYY-MM-DDT23:59:59' was read as UTC by the server: 3:59 PM Pacific, dropping that night.
  function endOfDayIso(v) { return v ? new Date(v + 'T23:59:59').toISOString() : null; }
  function untilProblem(v) {
    if (!v) return '';
    var t = new Date(v + 'T23:59:59').getTime();
    if (!Number.isFinite(t)) return 'That end date is not a real day.';
    if (t <= Date.now()) return 'The tracking end date has to be today or later.';
    if (t > Date.now() + 730 * DAY_MS) return 'The tracking end date cannot be more than two years out.';
    return '';
  }
  function oddsProblem() {
    var bad = ['minOdds', 'maxOdds'].filter(function (id) { var x = el(id); return x && x.validity && x.validity.badInput; });
    return bad.length ? 'Odds must be a whole number like -150 or 150 (no plus sign needed).' : '';
  }

  function trackUntilPayload() {
    if (state.period === 'open') return null;
    var v = el('trackUntil').value;
    // A date input gives a bare day. Run to the end of it, not its midnight,
    // or "track until the 30th" drops the 30th's card.
    return endOfDayIso(v);
  }

  // A name the user recognises later, built from the conditions themselves.
  function suggestName(f) {
    var bits = [sportLabel(f.sport_key)];
    if (f.home_away === 'home') bits.push('Home');
    else if (f.home_away === 'away') bits.push('Away');
    if (f.side === 'favorite') bits.push('Favorites');
    else if (f.side === 'underdog') bits.push('Underdogs');
    var mk = (f.market_types || []).map(function (k) { return marketLabelFor(k, f.sport_key); });
    if (mk.length && mk.length <= 2) bits.push(mk.join(' + '));
    if (f.selection_contains) bits.push(f.selection_contains);
    if (f.min_odds != null || f.max_odds != null) {
      bits.push((f.min_odds != null ? fmtOdds(f.min_odds) : 'any') + ' to '
        + (f.max_odds != null ? fmtOdds(f.max_odds) : 'any'));
    }
    if (bits.length === 1) bits.push('Model');
    return bits.join(' ').slice(0, 120);
  }

  function refreshSuggestedName() {
    updateStudio();
    var input = el('modelName');
    if (!input || state.nameTouched) return;
    input.value = suggestName(filtersFromForm());
  }

  // ---------------- Saved models ----------------
  // One action creates the model AND starts it. A model that exists but is
  // not watching anything is not the product.
  async function startTracking() {
    if (state.saving || invalidFilters(false)) return;
    if (el('mbProLock')) el('mbProLock').hidden = true;
    measure('creation_attempt');
    if (!hasSession()) { el('myModels').scrollIntoView({block:'start'}); setMessage('Log in to start tracking a model. It is free.', 'error'); el('loginHint').hidden = false; return; }
    var oddsBad = oddsProblem();
    if (oddsBad) { setMessage(oddsBad, 'error'); return; }
    var input = el('modelName');
    var name = input ? input.value.trim() : '';
    if (!name) {
      name = suggestName(filtersFromForm());
      if (input) input.value = name;
    }
    if (!name) {
      setMessage('Give the model a name first.', 'error');
      if (input) input.focus();
      return;
    }
    if (state.period !== 'open' && !el('trackUntil').value) {
      setMessage('Choose how long to track this model, or pick "Until I stop it".', 'error');
      return;
    }
    var untilBad = state.period === 'open' ? '' : untilProblem(el('trackUntil').value);
    if (untilBad) { setMessage(untilBad, 'error'); return; }
    var payload = {
      name: name.slice(0, 120),
      sport_key: el('modelSport').value,
      status: 'draft',
      criteria_json: { schema_version: 3, filters: filtersFromForm() },
      bankroll_json: {}
    };
    state.saving = true;
    if (el('saveBtn')) el('saveBtn').disabled = true;
    try {
      // A saved model tracks itself from the moment it is saved. The server
      // reconciles every future graded pick that matches on each read, so the
      // user never has to arm anything for the live record to accumulate.
      var created = await api().createModel(payload);
      var newId = created && created.model && created.model.id;
      if (newId) measure('draft_created');
      var tracking = false;
      var taken = 0;
      var trackError = '';
      if (newId) {
        try {
          var stakeEl = el('stakeUnits');
          var opts = { track_until: trackUntilPayload() };
          if (stakeEl && stakeEl.value !== '') opts.stake_units = Number(stakeEl.value);
          var tr = await api().trackModel(newId, opts);
          tracking = true;
          measure('created');
          measure('tracking_started');
          taken = (tr && tr.board_picks_taken) || 0;
        } catch (e) {
          trackError = (e && e.message) || '';
          if (isModelLimit(e)) showModelLock(e);
          // A model that never started tracking is not kept: every retry used to leave a draft.
          try { await api().deleteModel(newId); newId = null; } catch (_) { /* left as a draft */ }
        }
      }
      if (tracking) state.nameTouched = false;
      var stakeTxt = (el('stakeUnits') && el('stakeUnits').value) || '1';
      var untilTxt = (el('trackUntil') && el('trackUntil').value) || '';
      setMessage(tracking
        ? ('Tracking started at ' + stakeTxt + 'u a qualifying wager, '
            + (untilTxt ? 'through ' + untilTxt : 'until you stop it')
            + '. It read the board straight away and found '
            + taken + ' qualifying wager' + (taken === 1 ? '' : 's')
            + '. From here it checks on its own every 20 minutes and grades each one on the final score.')
        : ('Tracking did not start' + (trackError ? ': ' + trackError : '')
            + (newId ? '. The model was saved; use Start tracking on its card below.' : '. Nothing was saved.')), tracking ? 'ok' : 'error');
      if (tracking) { var lock = document.getElementById('mbProLock'); if (lock) lock.remove(); }
      await loadModels();
      if (newId && tracking) viewForward(newId);
    } catch (e) {
      var why = e && e.data && Array.isArray(e.data.errors)
        ? e.data.errors.map(function (x) { return x && (x.msg || x.message || x.error || (typeof x === 'string' ? x : '')); }).filter(Boolean).join('; ') : '';
      setMessage(((e && e.message) || 'Could not create the model.') + (why ? ': ' + why : ''), 'error');
      if (e && e.status === 401) el('loginHint').hidden = false;
    } finally {
      state.saving = false;
      if (el('saveBtn')) el('saveBtn').disabled = false;
    }
  }

  async function loadModels() {
    if (!hasSession()) {
      el('loginHint').hidden = false;
      el('modelList').innerHTML = '';
      return;
    }
    el('loginHint').hidden = true;
    el('modelList').innerHTML = '<div class="model-card"><p class="model-meta">Loading your models...</p></div>';
    try {
      var data = await api().listModels({ include_archived: false });
      state.models = (data && data.models) || [];
      if (state.models.length && !state.modelsSeen) {
        if (!state.saving) measure('returning_user');
        state.modelsSeen = true;
      }
      renderModels();
      if (location.hash === '#myModels' && !state.saving) el('myModels').scrollIntoView();
    } catch (e) {
      if (e && e.status === 401) { el('loginHint').hidden = false; el('modelList').innerHTML = ''; return; }
      el('modelList').innerHTML = '<div class="model-card"><p class="notice error">' + esc((e && e.message) || 'Could not load models.') + '</p></div>';
    }
  }

  function renderModels() {
    if (!state.models.length) {
      el('modelList').innerHTML = '<div class="model-card"><h3>No models yet</h3><p class="model-meta">Set your conditions above, choose how long they should be monitored, then press Start tracking model. From that moment every future wager that meets them is logged here and graded on the final score, with no further work from you.</p></div>';
      return;
    }
    el('modelList').innerHTML = state.models.map(modelCardHtml).join('');
  }

  // Status is derived, never stored: a model whose end date has passed is
  // COMPLETE even though nothing wrote that word anywhere.
  function modelStatus(m) {
    if (!m.tracked_from) return { key: 'idle', label: 'Not tracking', cls: 'hist' };
    if (m.auto_scan === false) return { key: 'paused', label: 'Paused', cls: 'hist' };
    if (m.track_until && new Date(m.track_until).getTime() <= Date.now()) {
      return { key: 'complete', label: 'Complete', cls: 'done' };
    }
    return { key: 'active', label: 'Active', cls: 'live' };
  }

  function daysRemaining(m) {
    if (!m.track_until) return null;
    var left = new Date(m.track_until).getTime() - Date.now();
    return left <= 0 ? 0 : Math.ceil(left / DAY_MS);
  }

  // The conditions the model is actually watching for, each on its own chip,
  // so a card can be read without opening anything.
  function conditionChips(f, sportKey) {
    var out = [sportLabel(sportKey)];
    out.push((f.market_types && f.market_types.length)
      ? f.market_types.map(function (k) { return marketLabelFor(k, sportKey); }).join(' + ')
      : 'All markets');
    if (f.side && f.side !== 'any') out.push(f.side === 'favorite' ? 'Favorites' : 'Underdogs');
    if (f.home_away && f.home_away !== 'any') out.push(f.home_away === 'home' ? 'Home side' : 'Away side');
    if (f.min_odds != null || f.max_odds != null) {
      out.push('Odds ' + (f.min_odds != null ? fmtOdds(f.min_odds) : 'any')
        + ' to ' + (f.max_odds != null ? fmtOdds(f.max_odds) : 'any'));
    }
    if (f.min_line != null || f.max_line != null) {
      out.push('Line ' + (f.min_line != null ? f.min_line : 'any')
        + ' to ' + (f.max_line != null ? f.max_line : 'any'));
    }
    if (f.selection_contains) out.push('Contains "' + f.selection_contains + '"');
    return '<div class="model-conditions">' + out.map(function (c) {
      return '<span class="cond">' + esc(c) + '</span>';
    }).join('') + '</div>';
  }

  function countTile(n, label) {
    return '<div class="count"><b>' + esc(String(n)) + '</b><span>' + esc(label) + '</span></div>';
  }

  // Elapsed against the window the owner chose, so "how far in am I" is a
  // glance rather than a subtraction.
  function trackBar(m) {
    if (!m.tracked_from || !m.track_until) return '';
    var from = new Date(m.tracked_from).getTime();
    var to = new Date(m.track_until).getTime();
    if (!(to > from)) return '';
    var pct = Math.max(0, Math.min(100, ((Date.now() - from) / (to - from)) * 100));
    return '<div class="track-bar"><div class="track-line"><div class="track-fill" style="width:'
      + pct.toFixed(1) + '%"></div></div></div>';
  }

  function modelCardHtml(m) {
    var tracked = Boolean(m.tracked_from);
    var st = modelStatus(m);
    var f = (m.criteria_json && m.criteria_json.filters) || {};
    var t = m.tracking_stats || null;
    var left = daysRemaining(m);
    var window_ = tracked
      ? ('Tracking ' + new Date(m.tracked_from).toLocaleDateString()
          + ' to ' + (m.track_until ? new Date(m.track_until).toLocaleDateString() : 'no end date')
          + (left != null
              ? ' &middot; ' + (left === 0 ? 'window closed' : left + ' day' + (left === 1 ? '' : 's') + ' remaining')
              : '')
          + ' &middot; ' + (m.stake_units ? Number(m.stake_units) : 1) + 'u a qualifying wager')
      : 'Not started. Nothing is being recorded for this model yet.';

    var counts = tracked && t
      ? '<div class="count-row">'
        + countTile(t.found, 'Qualifying wagers found')
        + countTile(t.sample_size, 'Graded')
        + countTile(t.pending, 'Pending')
        + '</div>'
      : '';

    var perf = tracked && t && t.sample_size > 0
      ? '<div class="metric-grid" style="margin-top:10px">'
        + metricTile('Record', t.record, t.sample_size + ' graded')
        + metricTile('Win rate', fmtPct(t.win_rate), t.wins + 'W / ' + t.losses + 'L' + (t.pushes ? ' / ' + t.pushes + 'P' : ''))
        + metricTile('ROI', t.roi == null ? '-' : t.roi.toFixed(2) + '%', 'on ' + t.staked_units + 'u', signClass(t.roi))
        + metricTile('Net units', fmtUnits(t.net_units), 'forward only', signClass(t.net_units))
        + metricTile('Avg odds', fmtOdds(t.avg_odds), 'American')
        + '</div>'
      : (tracked
          ? '<p class="model-meta" style="margin-top:12px">Nothing has been graded yet. Results appear here as qualifying games finish.</p>'
          : '');

    return '<div class="model-card" data-id="' + m.id + '">'
      + '<div class="model-top"><div><h3>' + esc(m.name) + '</h3>'
      + conditionChips(f, m.sport_key) + '</div>'
      + '<span class="tag ' + st.cls + '">' + esc(st.label) + '</span></div>'
      + '<div class="model-body">'
      + '<div>'
      + '<div class="model-meta" style="margin-top:4px">' + window_ + '</div>'
      + trackBar(m)
      + (st.key === 'paused'
          ? '<div class="model-meta">Paused. Wagers already logged still settle, but nothing new is added.</div>' : '')
      + (st.key === 'complete'
          ? '<div class="model-meta">The tracking window has closed. Nothing new is added. Anything still open settles normally.</div>' : '')
      + (tracked && m.last_scanned_at
          ? '<div class="model-meta">Board last checked ' + esc(new Date(m.last_scanned_at).toLocaleString()) + '</div>'
          : '')
      + '</div>'
      + '<div>' + counts + perf + '</div>'
      + '</div>'
      + (tracked
          ? '<div class="save-box terms-box" data-terms="' + m.id + '" hidden>'
            + '<div class="two-col">'
            + '<label>Units per wager<input type="number" min="0.1" max="100" step="any" data-f="stake" value="'
            + (m.stake_units ? Number(m.stake_units) : 1) + '"></label>'
            + '<label>Tracking ends<input type="date" data-f="until" value="'
            + (m.track_until ? esc(isoDay(new Date(m.track_until).getTime())) : '') + '"></label>'
            + '</div>'
            + '<span class="hint">Clear the date to run until you stop it. Wagers already logged keep the stake they were booked at.</span>'
            + '<div class="button-row split">'
            + '<button type="button" class="primary" data-act="terms-save" data-id="' + m.id + '">Save period</button>'
            + '<button type="button" data-act="terms-cancel" data-id="' + m.id + '">Cancel</button>'
            + '</div></div>'
          : '')
      + '<div class="button-row">'
      + (tracked
          ? '<button type="button" class="primary" data-act="forward" data-id="' + m.id + '">View tracked wagers</button>'
            + '<button type="button" data-act="scan" data-id="' + m.id + '" data-enable="'
            + (m.auto_scan === false ? '1' : '0') + '">'
            + (m.auto_scan === false ? 'Resume tracking' : 'Pause tracking') + '</button>'
            + '<button type="button" data-act="terms" data-id="' + m.id + '">Edit period</button>'
            + '<button type="button" data-act="publish" data-id="' + m.id + '">Submit for public listing</button>'
            + '<button type="button" data-act="archive" data-id="' + m.id + '">Archive</button>'
          : '<button type="button" class="primary" data-act="track" data-id="' + m.id + '">Start tracking</button>')
      + '<button type="button" data-act="load" data-id="' + m.id + '">Reuse these conditions</button>'
      + '<button type="button" class="danger" data-act="delete" data-id="' + m.id + '">Delete</button>'
      + '</div></div>';
  }

  function disarmActions() {
    Array.prototype.forEach.call(document.querySelectorAll('#modelList [data-armed]'), function (b) {
      b.textContent = b.getAttribute('data-label') || b.textContent;
      b.removeAttribute('data-armed');
      b.removeAttribute('data-label');
      b.classList.remove('armed');
    });
  }

  function loadModelIntoForm(m) {
    state.quickTemplate = false;
    mode(true);
    var f = (m.criteria_json && m.criteria_json.filters) || {};
    el('modelSport').value = m.sport_key;
    renderMarketChips();
    (f.market_types || []).forEach(function (mt) {
      var cb = document.querySelector('#marketChips input[value="' + mt + '"]');
      if (cb && !cb.disabled) cb.checked = true;
    });
    syncMarketState();
    el('modelSide').value = f.side || 'any';
    el('modelHomeAway').value = f.home_away || 'any';
    el('minOdds').value = f.min_odds != null ? f.min_odds : '';
    el('maxOdds').value = f.max_odds != null ? f.max_odds : '';
    el('minLine').value = f.min_line != null ? f.min_line : '';
    el('maxLine').value = f.max_line != null ? f.max_line : '';
    /* A model's conditions no longer include dates, so loading one clears the
       backtest window rather than restoring a value that is not a condition. */
    if (el('dateFrom')) el('dateFrom').value = f.date_from || '';
    if (el('dateTo')) el('dateTo').value = f.date_to || '';
    el('selectionContains').value = f.selection_contains || '';
    state.nameTouched = true;
    if (el('modelName')) el('modelName').value = m.name;
    setMessage('Loaded the conditions from "' + m.name + '". Check them against past results, or change them and start tracking a new model. '
      + 'Nothing you do here changes the record of the model you loaded from.', 'ok');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Terms are editable while a model runs. The stake applies to what it takes
  // from now on; positions already booked keep the stake they were taken at.
  async function saveTerms(id) {
    var box = document.querySelector('[data-terms="' + id + '"]');
    if (!box) return;
    var stake = box.querySelector('[data-f="stake"]').value;
    var until = box.querySelector('[data-f="until"]').value;
    var bad = untilProblem(until);
    if (bad) { setMessage(bad, 'error'); return; }
    var payload = { track_until: endOfDayIso(until) };
    if (stake !== '') payload.stake_units = Number(stake);
    try {
      var res = await api().trackModel(id, payload);
      box.hidden = true;
      setMessage('Tracking period updated: ' + (res.stake_units || 1) + 'u a qualifying wager'
        + (res.track_until ? ', through ' + new Date(res.track_until).toLocaleDateString() : ', until you stop it')
        + '.', 'ok');
      await loadModels();
    } catch (e) {
      setMessage((e && e.message) || 'Could not update terms.', 'error');
    }
  }

  // Listing is a request, not a switch: an admin reviews it, and the public
  // page only shows a model once its own positions have settled results.
  async function requestPublic(id) {
    try {
      var res = await api().requestPublicModel(id);
      setMessage((res && res.note)
        || 'Submitted. It appears publicly only after an admin verifies it and its own positions have settled.', 'ok');
      loadPublicTracked();
    } catch (e) {
      setMessage((e && e.message) || 'Could not submit for listing.', 'error');
    }
  }

  // Pausing is the off switch that is not "delete it": open positions still
  // settle, nothing new is taken.
  async function toggleScan(id, enable) {
    try {
      var res = await api().setModelAutoScan(id, enable);
      setMessage(enable
        ? ('Tracking resumed. It read the board straight away and found '
            + ((res && res.board_picks_taken) || 0) + ' new qualifying wager'
            + (((res && res.board_picks_taken) || 0) === 1 ? '' : 's') + '.')
        : 'Tracking paused. Wagers already logged still settle, but nothing new is added.', 'ok');
      await loadModels();
    } catch (e) {
      setMessage((e && e.message) || 'Could not change scanning.', 'error');
    }
  }

  async function trackModel(id) {
    var untilBad = state.period === 'open' ? '' : untilProblem(el('trackUntil').value);
    if (untilBad) { setMessage(untilBad, 'error'); return; }
    var opts = { track_until: trackUntilPayload() };
    var stakeEl = el('stakeUnits');
    if (stakeEl && stakeEl.value !== '') opts.stake_units = Number(stakeEl.value);
    try {
      await api().trackModel(id, opts);
      setMessage('Forward tracking started.', 'ok');
      await loadModels();
    } catch (e) {
      setMessage((e && e.message) || 'Could not start tracking.', 'error');
      if (isModelLimit(e)) showModelLock(e);
    }
  }

  // Archiving retires a model: it stops taking positions, frees an active slot, and its
  // record is kept (only Delete removes it).
  async function archiveModel(id) {
    try {
      await api().archiveModel(id);
      if (state.forwardOpenId === id) { el('forwardPanel').hidden = true; state.forwardOpenId = null; }
      setMessage('Model archived. It takes no new wagers and no longer counts toward your active models. Its record is kept.', 'ok');
      await loadModels();
    } catch (e) { setMessage((e && e.message) || 'Could not archive.', 'error'); }
  }

  async function deleteModel(id) {
    try {
      await api().deleteModel(id);
      if (state.forwardOpenId === id) { el('forwardPanel').hidden = true; state.forwardOpenId = null; }
      await loadModels();
    } catch (e) { setMessage((e && e.message) || 'Could not delete.', 'error'); }
  }

  // A tracked model has two live records and they answer different questions:
  // the positions it took off the board by itself, and the human picks that
  // happened to match it. The model's own book leads.
  var forwardRequest=0;
  async function viewForward(id) {
    var request=++forwardRequest;
    var viewed = state.models.find(function (m) { return Number(m.id) === Number(id); });
    var panel = el('forwardPanel');
    state.forwardOpenId = id;
    panel.hidden = false;
    panel.innerHTML = '<div class="skeleton" style="height:150px;border-radius:12px;margin-top:16px"></div>';
    var out = await Promise.allSettled([api().getModelAuto(id), api().getModelForward(id)]);
    if (state.forwardOpenId !== id || request !== forwardRequest) return; // another model was opened meanwhile
    var autoHtml = out[0].status === 'fulfilled' ? renderAuto(out[0].value)
      : '<p class="notice error">' + esc((out[0].reason && out[0].reason.message) || 'Could not load the model\'s positions.') + '</p>';
    var fwdHtml = out[1].status === 'fulfilled' ? forwardHtml(out[1].value)
      : '<p class="notice error">' + esc((out[1].reason && out[1].reason.message) || 'Could not load matching picks.') + '</p>';
    panel.innerHTML = '<a class="back" href="#myModels">All models ↑</a><h2>'
      + esc(viewed && viewed.name || 'Model details') + '</h2>' + autoHtml
      + '<details><summary>Related handicapper picks</summary>' + fwdHtml + '</details>';
    panel.scrollIntoView({block:'start'});
  }

  // A spread of +1.5 read "Rays 1.5": the sign is the bet.
  function signedLine(line, market) {
    var n = Number(line);
    return (Number.isFinite(n) && n > 0 && /spread/i.test(String(market || ''))) ? '+' + n : String(line);
  }

  function autoPickRow(p, showResult) {
    var when = typeof p.commence_time==='string' && Number.isFinite(Date.parse(p.commence_time)) ? new Date(p.commence_time) : null;
    var risk = Number.isFinite(p.units) && p.units>0 && Number.isFinite(p.odds) && Math.abs(p.odds)>=100
      ? p.units * (p.odds < 0 ? -p.odds/100 : 1) : null;
    var sel = esc(p.selection) + (p.line != null ? ' ' + signedLine(p.line, p.market) : '');
    return '<tr><td>' + esc(when ? when.toLocaleDateString() + ' ' + when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '-')
      + '</td><td>' + esc(p.game || '-') + '</td><td>' + esc(marketLabel(p.market)) + '</td>'
      + '<td>' + sel + '</td><td>' + fmtOdds(p.odds) + '</td><td>' + esc(p.book || '-') + '</td>'
      + (showResult
          ? '<td>' + statusPill(p.status) + '</td><td>' + (p.result_units == null ? '-' : fmtUnits(p.result_units)) + '</td>'
          : '<td>' + (risk===null ? 'Unavailable' : Number(risk.toFixed(4)) + 'u') + '</td>')
      + '</tr>';
  }

  // Single-day sensitivity. Remove a whole date, including every correlated pick.
  function dayImpact(rows) {
    var by = Object.create(null), n = 0;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (r.count === 0) continue;
      if (!Number.isInteger(r.count) || r.count < 1 || !/^\d{4}-\d{2}-\d{2}$/.test(r.date) || !Number.isFinite(r.net)) return null;
      by[r.date] = (by[r.date] || 0) + r.net;
      n += r.count;
    }
    var dates = Object.keys(by).sort();
    if (dates.length < 3) return null;
    var best = dates[0], worst = dates[0], total = 0, positive = 0;
    dates.forEach(function (d) {
      total += by[d];
      if (by[d] > by[best]) best = d;
      if (by[d] < by[worst]) worst = d;
      if (by[d] > 0) positive++;
    });
    function round(x) { return Math.round(x * 100) / 100; }
    return { n: n, days: dates.length, first: dates[0], last: dates[dates.length - 1], positive: positive,
      best: best, worst: worst, gain: round(by[best]), low: round(by[worst]), total: round(total),
      withoutBest: round(total - by[best]), withoutWorst: round(total - by[worst]) };
  }
  function forwardImpact(days) {
    var x = dayImpact(days.map(function (d) { return { date: d.date, count: d.settled, net: d.net_units }; }));
    if (!x) return '';
    return '<h3 class="section-title">How much did one day matter?</h3>' +
      '<p class="model-meta">' + x.first + ' through ' + x.last + ' ET. Settled forward results from the daily table below, up to 60 dates. Open and void positions are excluded.</p>' +
      '<div class="metric-grid">' + metricTile('Sample net', fmtUnits(x.total), x.n + ' settled') +
      metricTile('Profitable days', x.positive + ' of ' + x.days, 'Days with settled picks') +
      metricTile('Without best day', fmtUnits(x.withoutBest), x.best + ' removed (' + fmtUnits(x.gain) + ')') +
      metricTile('Without worst day', fmtUnits(x.withoutWorst), x.worst + ' removed (' + fmtUnits(x.low) + ')') +
      '</div><p class="model-meta">' + (x.total > 0 && x.withoutBest <= 0 ? 'The sample loses its profit without the best day. ' : '') +
      'Each comparison removes one whole day. Ties use the earliest date. Small samples can swing sharply.</p>';
  }
  function reportTime(value) {
    var ms=Date.parse(value);
    return Number.isFinite(ms) && ms<=Date.now() ? new Date(ms).toLocaleString() : 'unavailable';
  }
  function renderAuto(data) {
    if (!data || data.tracking === false) {
      return '<p class="notice">' + esc((data && data.message) || 'Not tracking yet.') + '</p>';
    }
    var s=data.summary;
    if (!s || ![s.pending,s.sample_size,s.wins,s.losses,s.pushes].every(function(v){return Number.isSafeInteger(v) && v>=0;}) ||
        s.wins+s.losses+s.pushes!==s.sample_size || (s.roi!=null && !Number.isFinite(s.roi))) {
      return '<p class="notice">Forward summary unavailable or inconsistent. No record calculated.</p>';
    }
    var scanned = reportTime(data.last_scanned_at);
    var until = Number.isFinite(Date.parse(data.track_until)) ? new Date(data.track_until) : null;
    var windowTxt = data.window_open===false || (until && until.getTime()<=Date.now())
      ? ' The tracking window is closed. Pending positions can still settle.'
      : until ? ' Tracking ends ' + until.toLocaleString() + '.' : data.track_until ? ' End date unavailable.' : ' No end date set.';
    var found = (s.sample_size || 0) + (s.pending || 0);
    var head = '<div class="results-head" style="margin-top:18px"><div>'
      + '<p class="panel-label">Forward tracking</p>'
      + '<h2>Recorded positions since activation</h2></div>'
      + '<span class="freshness">Board last checked ' + esc(scanned) + '</span></div>'
      + '<div class="ds-split"><span class="ds-flag fwd">Forward model record</span>'
      + '<span class="model-meta">Out of sample. No backtest result is counted here.</span></div>'
      + '<p class="panel-sub">Nobody enters these positions by hand. The model captures qualifying prices subject to scan limits. Negative American odds risk more than the base units to win that amount. Positive odds risk the base units. '
      + 'ROI divides net units by risk on wins and losses. Push stakes are excluded here and may be included in historical tests.'
      + esc(windowTxt) + '</p>';

    var tiles = '<div class="count-row">'
      + countTile(found, 'Graded and pending')
      + countTile(s.sample_size || 0, 'Graded')
      + countTile(s.pending || 0, 'Pending')
      + '</div>'
      + '<div class="kpi-hero" style="margin-top:14px">'
      + kpiTile('Record', s.record || '0-0', (s.sample_size || 0) + ' graded'
          + (s.pending ? ', ' + s.pending + ' pending' : ''))
      + kpiTile('ROI', s.roi == null ? '-' : s.roi.toFixed(2) + '%', 'on ' + (s.staked_units || 0) + 'u staked', signClass(s.roi))
      + kpiTile('Net units', fmtUnits(s.net_units), 'graded only', signClass(s.net_units))
      + '</div>'
      + '<div class="metric-grid">'
      + metricTile('Win rate', fmtPct(s.win_rate), (s.wins || 0) + 'W / ' + (s.losses || 0) + 'L')
      + metricTile('Avg odds', fmtOdds(s.avg_odds), 'American')
      + metricTile('Pending', String(s.pending || 0), 'not graded yet')
      + '</div>';

    var nowMs=Date.now(), pending=[], seen=new Set();
    (data.picks || []).concat(data.upcoming || []).forEach(function(p) {
      if (p.status!=='pending' || (p.id!=null && seen.has(String(p.id)))) return;
      if (p.id!=null) seen.add(String(p.id));
      pending.push(p);
    });
    var upcoming=pending.filter(function(p){return Date.parse(p.commence_time)>nowMs;})
      .sort(function(a,b){return Date.parse(a.commence_time)-Date.parse(b.commence_time);});
    var upcomingHtml = upcoming.length
      ? '<h3 class="section-title">Scheduled after this view opened (' + upcoming.length + ')</h3>'
        + '<div class="table-scroll"><table class="forward-list"><thead><tr><th>Starts</th><th>Game</th>'
        + '<th>Market</th><th>Selection</th><th>Price taken</th><th>Book</th><th>Risk</th></tr></thead><tbody>'
        + upcoming.map(function (p) { return autoPickRow(p, false); }).join('') + '</tbody></table></div>'
      : '<p class="model-meta" style="margin-top:14px">No future starts in the returned positions. This does not establish current market availability.</p>';

    // The day is the unit a bettor thinks in, so the day by day table sits
    // between the headline totals and the individual positions.
    var days = (data.by_day || []);
    var dayHtml = days.length
      ? '<h3 class="section-title">Day by day</h3>'
        + '<div class="table-scroll"><table class="forward-list"><thead><tr><th>Date</th><th>Taken</th>'
        + '<th>Record</th><th>Win%</th><th>Units</th><th>ROI</th><th>Open</th></tr></thead><tbody>'
        + days.map(function (d) {
            return '<tr><td>' + esc(d.date) + '</td><td>' + d.taken + '</td>'
              + '<td>' + esc(d.settled ? d.record : '-') + '</td>'
              + '<td>' + fmtPct(d.win_rate) + '</td>'
              + '<td class="' + signClass(d.net_units) + '">' + (d.settled ? fmtUnits(d.net_units) : '-') + '</td>'
              + '<td>' + (d.roi == null ? '-' : d.roi.toFixed(2) + '%') + '</td>'
              + '<td>' + (d.pending || 0) + '</td></tr>';
          }).join('')
        + '</tbody></table></div>'
      : '';

    var live = pending.filter(function(p){return !(Date.parse(p.commence_time)>nowMs);});
    var liveHtml = live.length
      ? '<h3 class="section-title">Awaiting settlement or start confirmation (' + live.length + ')</h3>'
        + '<div class="table-scroll"><table class="forward-list"><thead><tr><th>Scheduled start</th><th>Game</th>'
        + '<th>Market</th><th>Selection</th><th>Price taken</th><th>Book</th><th>Risk</th></tr></thead><tbody>'
        + live.map(function (p) { return autoPickRow(p, false); }).join('') + '</tbody></table></div>'
      : '';
    var settled = (data.picks || []).filter(function (p) { return ['won','lost','push'].indexOf(p.status)>=0; }).slice(0, 40);
    var settledHtml = settled.length
      ? '<h3 class="section-title">Graded wagers · showing ' + settled.length + ' of ' + (s.sample_size || 0) + '</h3>'
        + '<div class="table-scroll"><table class="forward-list"><thead><tr><th>Date</th><th>Game</th>'
        + '<th>Market</th><th>Selection</th><th>Price</th><th>Book</th><th>Result</th><th>Units</th></tr></thead><tbody>'
        + settled.map(function (p) { return autoPickRow(p, true); }).join('') + '</tbody></table></div>'
      : '';

    var details='<p class="model-meta">Showing '+pending.length+' of '+(s.pending || 0)+' pending positions. '+
      (Number.isSafeInteger(s.voids) ? s.voids+(s.voids===1?' void excluded. ':' voids excluded. ') : '')+
      'Detail list limited to 100 positions, pending first. Scheduled times do not confirm game status.</p>';
    var caps = data.caps || {};
    var limits=[caps.per_scan,caps.per_day,caps.lookahead_hours].every(function(v){return Number.isFinite(v) && v>0;})
      ? ' Up to '+caps.per_scan+' positions per scan and '+caps.per_day+' per day within '+caps.lookahead_hours+' hours of the scheduled start.'
      : ' Scan limits unavailable.';
    var note='<p class="model-meta" style="margin-top:14px">Data source · '+esc(data.data_source || 'Source unavailable')+
      '.'+limits+' Forward positions stay separate from backtests, profile records and leaderboards.</p>';

    return head + tiles + details + upcomingHtml + liveHtml + forwardImpact(days) + dayHtml + settledHtml + note;
  }

  function statusPill(s) {
    return '<span class="status-pill status-' + esc(s) + '">' + esc(s) + '</span>';
  }

  function forwardHtml(data) {
    if (!data || !data.tracking) {
      return '<p class="notice">' + esc((data && data.message) || 'Not tracking.') + '</p>';
    }
    var s = data.summary || {};
    var updated = reportTime(data.last_updated);
    var head = '<div class="results-head" style="margin-top:26px;padding-top:22px;border-top:1px solid var(--line)"><div>'
      + '<p class="panel-label">Also matching, for reference</p>'
      + '<h2>Handicapper picks that fit, since ' + esc(reportTime(data.tracked_from)) + '</h2></div>'
      + '<span class="freshness">Last updated ' + esc(updated) + '</span></div>';
    var tiles = '<div class="metric-grid">'
      + metricTile('Record', s.record || '0-0', s.sample_size + ' picks' + (s.pending ? ' (' + s.pending + ' pending)' : ''))
      + metricTile('Net units', fmtUnits(s.net_units), 'on ' + (s.staked_units || 0) + 'u', signClass(s.net_units))
      + metricTile('ROI', s.roi == null ? '-' : s.roi.toFixed(2) + '%', 'live', signClass(s.roi))
      + metricTile('Win rate', fmtPct(s.win_rate), (s.wins || 0) + 'W / ' + (s.losses || 0) + 'L')
      + metricTile('Avg odds', fmtOdds(s.avg_odds), 'American')
      + '</div>';
    var rows = (data.picks || []).map(function (p) {
      return '<tr><td>' + esc(String(p.date).slice(0, 10)) + '</td><td>' + esc(p.game || '-') + '</td>'
        + '<td>' + esc(marketLabel(p.market)) + '</td><td>' + esc(p.selection) + (p.line != null ? ' ' + esc(signedLine(p.line, p.market)) : '')
        + '</td><td>' + fmtOdds(p.odds) + '</td><td>' + esc(p.source || '-') + '</td>'
        + '<td>' + statusPill(p.grading_status) + (p.admin_status ? ' <small>(admin)</small>' : '') + '</td>'
        + '<td>' + (p.units == null ? '-' : fmtUnits(p.units)) + '</td></tr>';
    }).join('');
    var table = rows
      ? '<div class="table-scroll"><table class="forward-list"><thead><tr><th>Date</th><th>Game</th><th>Market</th><th>Selection</th><th>Odds</th><th>Source</th><th>Result</th><th>Units</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      : '<p class="model-meta" style="margin-top:12px">No matching graded picks yet since tracking began. New picks appear here automatically as they are graded.</p>';
    return head + tiles
      + '<p class="model-meta">Data source: ' + esc(data.data_source) + ' &middot; forward only, never mixed with backtest history.</p>'
      + table;
  }

  // ---------------- Public tracked ----------------
  async function loadPublicTracked() {
    var host = el('publicTrackedHost');
    try {
      var data = await api().getPublicTrackedModels();
      var models = (data && data.models) || [];
      if (!models.length) {
        host.innerHTML = '<p class="placeholder">No publicly listed models yet. A model appears here only once it has taken its own positions off the board, those positions have settled on final scores, and an admin has reviewed it. Submit one from its card above.</p>';
        return;
      }
      host.innerHTML = '<div class="model-list">' + models.map(function (m) {
        var s = m.summary || {};
        return '<div class="model-card"><h3>' + esc(m.name) + ' <span class="tag live">Verified</span></h3>'
          + '<div class="model-meta">' + esc(sportLabel(m.sport_key)) + (m.owner ? ' &middot; by ' + esc(m.owner) : '')
          + ' &middot; since ' + esc(String(m.tracked_from).slice(0, 10)) + '</div>'
          + '<div class="metric-grid" style="margin-top:10px">'
          + metricTile('Record', s.record || '0-0', s.sample_size + ' positions it took')
          + metricTile('Units', fmtUnits(s.net_units), '', signClass(s.net_units))
          + metricTile('ROI', s.roi == null ? '-' : s.roi.toFixed(2) + '%', '', signClass(s.roi))
          + '</div>'
          + '<p class="model-meta" style="margin-top:8px">Last updated ' + esc(m.last_updated ? new Date(m.last_updated).toLocaleDateString() : '-') + '</p></div>';
      }).join('') + '</div>';
    } catch (e) {
      host.innerHTML = '<p class="placeholder">Tracked models are unavailable right now.</p>';
    }
  }

  // ---------------- Game Results dataset ----------------
  var gameState = { catalog: null, loaded: false };

  function ensureGameCatalog() {
    if (gameState.loaded) return Promise.resolve();
    return api().request('/models/game-catalog').then(function (cat) {
      gameState.catalog = cat; gameState.loaded = true;
      populateGameSports(cat);
      if (state.dataset === 'games') renderGameBadges(cat);
    }).catch(function () {
      // The four major leagues are in the page itself and stay pickable when this list does not answer.
      if (!el('gameSport').options.length) el('gameSport').innerHTML = '<option value="">Coverage unavailable</option>';
    });
  }

  function populateGameSports(cat) {
    var sel = el('gameSport'), chosen = sel.value;
    var built = sportOptions(cat.sports || [], 'completed games');
    sel.innerHTML = built.html;
    Array.from(sel.options).forEach(function (o) {
      o.title = o.text;
      o.text = sportLabel(o.value);
    });
    if (built.first) sel.value = built.first;
    // Open on a major league, not whichever key sorts first (that was Argentine soccer).
    // Whatever was already picked while the list loaded stays picked.
    [chosen, 'basketball_nba', 'americanfootball_nfl', 'icehockey_nhl', 'baseball_mlb'].some(function (k) {
      if (!k || !Array.from(sel.options).some(function (o) { return o.value === k && !o.disabled; })) return false;
      sel.value = k;
      return true;
    });
  }

  function renderGameBadges(cat) {
    var researchable = (cat.sports || []).filter(function (s) { return s.researchable; });
    var totalGames = (cat.sports || []).reduce(function (a, s) { return a + s.games; }, 0);
    var latest = researchable.map(function (s) { return s.last_date; }).filter(Boolean).sort().pop();
    var fresh = cat.generated_at ? new Date(cat.generated_at).toLocaleString() : '-';
    el('sourceBadges').innerHTML = [
      covBadge('Real game results, loaded daily', 'Data source', 'badge-source'),
      covBadge(totalGames.toLocaleString(), 'Completed games'),
      covBadge(String(researchable.length), 'Researchable sports'),
      latest ? covBadge(esc(String(latest).slice(0, 10)), 'Data through') : '',
      covBadge(esc(fresh), 'Coverage loaded')
    ].join('');
  }

  function gameFiltersFromForm() {
    var f = { sport_key: el('gameSport').value, home_away: el('gameHomeAway').value };
    if (el('gameTotalLine').value !== '') f.total_line = num(el('gameTotalLine').value);
    if (el('gameMinTotal').value !== '') f.min_total = num(el('gameMinTotal').value);
    if (el('gameMaxTotal').value !== '') f.max_total = num(el('gameMaxTotal').value);
    if (el('gameDateFrom').value) f.date_from = el('gameDateFrom').value;
    if (el('gameDateTo').value) f.date_to = el('gameDateTo').value;
    if (el('gameTeamContains').value.trim()) f.team_contains = el('gameTeamContains').value.trim();
    return f;
  }

  function setGameMessage(t, k) { var m = el('gameMessage'); if (m) { m.textContent = t || ''; m.className = 'notice' + (k ? ' ' + k : ''); } }

  async function runGameBacktest(ev) {
    if (ev) ev.preventDefault();
    if (!el('gameSport').value) { setGameMessage('Pick a sport first.', 'error'); return; }
    setGameMessage('');
    var seq = gameState.seq = (gameState.seq || 0) + 1;
    el('gameRunBtn').disabled = true;
    el('gameFreshness').textContent = 'Running...';
    var tiles = ''; for (var i = 0; i < 6; i++) tiles += '<div class="metric skeleton" style="height:78px"></div>';
    el('gameResultsBody').innerHTML = '<div class="metric-grid">' + tiles + '</div>';
    try {
      var res = await api().request('/models/game-backtest', { method: 'POST', body: { filters: gameFiltersFromForm() } });
      renderGameResults(res);
    } catch (e) {
      el('gameFreshness').textContent = '';
      el('gameResultsBody').innerHTML = '<p class="notice error">' + esc((e && e.message) || 'Game backtest failed.') + '</p>';
    } finally { if (seq === gameState.seq) el('gameRunBtn').disabled = false; }
  }

  function gameCompareRow(label, m) {
    if (!m) return '';
    return '<tr><td>' + esc(label) + '</td><td>' + (m.home_win_pct == null ? '-' : m.home_win_pct + '%')
      + '</td><td>' + (m.avg_total == null ? '-' : m.avg_total) + '</td><td>' + (m.avg_margin == null ? '-' : m.avg_margin)
      + '</td><td>' + (m.sample_size || 0) + '</td></tr>';
  }

  function boxScoreBlocks(sport, games) {
    if (!games || !games.length) return '';
    var isBb = sport === 'baseball_mlb';
    var blocks = games.map(function (g) {
      var line;
      if (g.away_line && g.home_line) {
        var per = Math.max(g.away_line.length, g.home_line.length);
        var head = '<tr><th></th>'; for (var i = 0; i < per; i++) head += '<th>' + (i + 1) + '</th>'; head += '<th>' + (isBb ? 'R' : 'T') + '</th></tr>';
        var ar = '<tr><td>' + esc(g.away_team) + '</td>'; for (var j = 0; j < per; j++) ar += '<td>' + (g.away_line[j] != null ? g.away_line[j] : '') + '</td>'; ar += '<td class="final">' + g.away_score + '</td></tr>';
        var hr = '<tr><td>' + esc(g.home_team) + '</td>'; for (var k = 0; k < per; k++) hr += '<td>' + (g.home_line[k] != null ? g.home_line[k] : '') + '</td>'; hr += '<td class="final">' + g.home_score + '</td></tr>';
        line = '<table class="boxscore"><thead>' + head + '</thead><tbody>' + ar + hr + '</tbody></table>';
      } else {
        line = '<table class="boxscore"><tbody><tr><td>' + esc(g.away_team) + '</td><td class="final">' + g.away_score + '</td></tr>'
          + '<tr><td>' + esc(g.home_team) + '</td><td class="final">' + g.home_score + '</td></tr></tbody></table>';
      }
      return '<div style="margin-top:12px"><p class="model-meta" style="margin:0 0 4px">' + esc(g.date) + ' &middot; Total ' + g.total
        + (g.ou ? ' (' + String(g.ou).toUpperCase() + ')' : '') + '</p><div class="table-scroll">' + line + '</div></div>';
    }).join('');
    return '<h3 class="section-title">Recent box scores</h3>' + blocks;
  }

  /* TOOL_ZOO_BRIDGE_20261225: whose record this is, in words, with every condition that shaped it. */
  function gameTalk(res) {
    var m = res.model, f = res.filters || {}, cm = m.closing_market || {}, tr = m.team_record, w, l, who;
    var venue = f.home_away === 'home' ? ' at home' : f.home_away === 'away' ? ' on the road' : '';
    if (tr) { who = tr.team_contains + venue; w = tr.wins; l = tr.losses; }
    else if (f.home_away === 'away') { who = 'Road teams'; w = m.away_wins; l = m.home_wins; }
    else { who = 'Home teams'; w = m.home_wins; l = m.away_wins; }
    var bits = [who], ties = tr ? tr.ties : m.ties, ml = cm.moneyline;
    if (!tr && f.team_contains) bits.push('games with ' + f.team_contains);
    if (f.min_total != null) bits.push('combined score ' + f.min_total + ' or more');
    if (f.max_total != null) bits.push('combined score ' + f.max_total + ' or less');
    var from = f.date_from || m.first_date, to = f.date_to || m.last_date;
    if (from && to) bits.push(String(from).slice(0, 10) + ' to ' + String(to).slice(0, 10));
    return { kind: 'model', unit: 'games', sport: sportLabel(f.sport_key), label: bits.join(', '),
      record: w + '-' + l + (ties ? '-' + ties : ''), sample: m.sample_size,
      rate: w + l ? 100 * w / (w + l) : null,
      roi: ml && ml.roi != null ? Number(ml.roi) : null, roiGames: ml ? ml.games : null };
  }

  function renderGameResults(res) {
    if (!res || res.ok === false) {
      el('gameFreshness').textContent = '';
      el('gameResultsBody').innerHTML = warningsHtml(res && res.warnings) || '<p class="notice error">No result.</p>';
      return;
    }
    var m = res.model;
    var blocked = (res.warnings || []).some(function (w) { return w.level === 'blocked'; });
    el('gameFreshness').textContent = res.generated_at ? 'Last updated ' + new Date(res.generated_at).toLocaleString() : '';
    if (blocked || !m || m.sample_size === 0) {
      el('gameResultsBody').innerHTML = warningsHtml(res.warnings) + '<p class="notice">Data source: ' + esc(res.data_source) + '</p>';
      return;
    }
    var mb = m.margin_bands || null;
    var tiles = [
      metricTile('Games', String(m.sample_size), 'completed'),
      metricTile('Home win', m.home_win_pct == null ? '-' : m.home_win_pct + '%', m.home_wins + '-' + m.away_wins + (m.ties ? '-' + m.ties : '')),
      metricTile('Avg total', m.avg_total == null ? '-' : String(m.avg_total), 'per game'),
      metricTile('Avg margin', m.avg_margin == null ? '-' : String(m.avg_margin), mb && mb.unit ? mb.unit + 's' : 'runs/points'),
      // MB_SPORT_MARGINS_20261113: the server sends the margins it used (one score football, one
      // goal hockey...). Without them (older server) the old baseball wording stays.
      metricTile(mb ? 'Close games' : '1-run/close', m.one_run_pct == null ? '-' : m.one_run_pct + '%',
        mb ? (mb.close_max === 1 ? 'decided by 1 ' + mb.unit : 'decided by ' + mb.close_max + ' ' + mb.unit + 's or fewer') : 'margin = 1'),
      metricTile('Blowouts', m.blowout_pct == null ? '-' : m.blowout_pct + '%',
        mb ? 'decided by ' + mb.blowout_min + '+ ' + mb.unit + 's' : 'margin 5+')
    ];
    // MB_TEAM_SIDE_20261113: with a team named the reader wants that team's record, not the
    // record of every home or road side.
    if (m.team_record && m.team_record.win_pct != null) {
      var tr = m.team_record, venue = (res.filters && res.filters.home_away) || 'any'; // MB_FE_BUGHUNT_20261116
      tiles.push(metricTile(tr.team_contains + (venue === 'home' ? ' at home' : venue === 'away' ? ' on the road' : ''),
        tr.win_pct + '%', tr.wins + '-' + tr.losses + (tr.ties ? '-' + tr.ties : '')));
    } else if (m.side_win_pct != null && ((res.filters && res.filters.home_away) || 'any') !== 'home') {
      // MB_TILES_20261113: "Side win, home teams" repeated the Home win tile beside it.
      tiles.push(metricTile('Road win', m.side_win_pct + '%', 'away teams'));
    }
    if (m.extra_innings_pct != null) tiles.push(metricTile('Extra inns', m.extra_innings_pct + '%', 'went to extras'));
    if (m.first_five) tiles.push(metricTile('First 5 avg', String(m.first_five.avg_total), 'runs, n=' + m.first_five.sample));
    if (m.over_under) tiles.push(metricTile('O/U ' + m.over_under.line, m.over_under.record, (m.over_under.over_pct == null ? '-' : m.over_under.over_pct + '% over')));

    var c = res.comparisons || {};
    var table = '<h3 class="section-title">How it compares</h3>'
      + '<div class="table-scroll"><table class="compare"><thead><tr><th>Comparison</th><th>Home win%</th><th>Avg total</th><th>Avg margin</th><th>N</th></tr></thead><tbody>'
      + gameCompareRow('Your filter', m)
      + gameCompareRow((c.baseline && c.baseline.label) || 'Baseline', c.baseline)
      + '</tbody></table></div>';

    var gHero = '<div class="kpi-hero">'
      + kpiTile('Games', String(m.sample_size), 'completed')
      + kpiTile('Home win', m.home_win_pct == null ? '-' : m.home_win_pct + '%', m.home_wins + '-' + m.away_wins + (m.ties ? '-' + m.ties : ''))
      + kpiTile('Avg total', m.avg_total == null ? '-' : String(m.avg_total), 'per game')
      + '</div>';
    el('gameResultsBody').innerHTML = gHero + '<div class="metric-grid">' + tiles.slice(3).join('') + '</div>'
      + closingMarketBlock(m)
      + warningsHtml(res.warnings) + table
      + boxScoreBlocks(res.filters.sport_key, res.box_scores)
      + '<p class="model-meta" style="margin-top:12px">Data source: ' + esc(res.data_source) + ' &middot; ' + res.sport_games_total + ' completed games in this sport.</p>';
    if (window.TMRZooBridge) window.TMRZooBridge.tool(gameTalk(res), el('gameResultsBody').querySelector('.metric-grid'));
  }

  /* MB_BLP_DATASET_20261113: results against the real closing lines, when the server sends them
     (the BetLegend Pro dataset). Each tile says how many games had that market. An older server
     sends no closing_market and nothing is added. */
  /* MB_TILES_20261113: the three closing-line results sat in the 132 px result tiles and their
     captions wrapped to four lines. They now have their own block, wider tiles and one sentence
     saying what a closing line is and which games count. */
  function closingMarketBlock(m) {
    var t = closingMarketTiles(m);
    if (!t.length) return '';
    return '<h3 class="section-title">Against the closing lines</h3>'
      + '<div class="metric-grid closing-grid">' + t.join('') + '</div>'
      + '<p class="model-meta closing-note">The closing line is the last spread, total and moneyline a sportsbook posted before the game started. '
      + 'A game counts toward a figure only when a real closing line was recorded for that market'
      + (m.closing_market && m.closing_market.ats === null && m.closing_market.moneyline === null
        ? '. Choose home or away, or name a team, to see results against the spread and the moneyline return.' : '.') + '</p>';
  }

  function closingMarketTiles(m) {
    var c = m && m.closing_market, out = [];
    if (!c) return out;
    if (c.totals) {
      out.push(metricTile('O/U vs closing total', c.totals.record,
        (c.totals.over_pct == null ? '-' : c.totals.over_pct + '% went over') + ' \u00b7 ' + c.totals.games + ' games \u00b7 average line ' + c.totals.avg_closing_total));
    }
    if (c.ats) {
      out.push(metricTile('Against the spread', c.ats.record,
        (c.ats.cover_pct == null ? '-' : c.ats.cover_pct + '% covered') + ' \u00b7 ' + c.ats.games + ' games'));
    }
    if (c.moneyline) {
      var ml = c.moneyline;
      out.push(metricTile('Moneyline return', (ml.roi > 0 ? '+' : '') + Number(ml.roi).toFixed(2) + '%',
        fmtUnits(ml.net_units) + ' \u00b7 ' + ml.games + ' games \u00b7 1 unit each at the closing price, average ' + fmtOdds(ml.avg_price), signClass(ml.roi)));
    }
    return out;
  }

  function switchDataset(ds) {
    state.dataset = ds;
    if (ds === 'games') el('tryExample').hidden = true;
    el('modes').hidden = ds === 'games';
    var isGames = ds === 'games';
    Array.prototype.forEach.call(document.querySelectorAll('.ds-btn'), function (b) {
      var on = b.getAttribute('data-ds') === ds;
      b.classList.toggle('active', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    el('picksMode').hidden = isGames;
    el('gamesMode').hidden = !isGames;
    var hint = el('datasetHint');
    if (hint) {
      hint.hidden = !isGames;
      if (isGames) hint.textContent = 'Completed games only. Nothing is tracked forward from here. Switch to Handicapper Picks to build and track a model.';
    }
    if (isGames) {
      if (gameState.catalog) renderGameBadges(gameState.catalog);
      ensureGameCatalog();
    } else if (state.catalog) {
      renderBadges(state.catalog);
    }
  }

  // ---------------- Wiring ----------------
  function wire() {
    el('modelBuilderForm').addEventListener('submit', runBacktest);
    el('saveBtn').addEventListener('click', startTracking);
    var periodRow = el('periodRow');
    if (periodRow) {
      periodRow.addEventListener('click', function (ev) {
        var b = ev.target.closest('.period');
        if (b) applyPeriod(b.getAttribute('data-days'));
      });
    }
    if (el('trackUntil')) el('trackUntil').addEventListener('change', function () {
      // Typing a date IS choosing a custom period, so the chips follow the
      // field rather than silently disagreeing with it.
      applyPeriod('custom', true);
    });
    if (el('modelName')) {
      el('modelName').addEventListener('input', function () {
        state.nameTouched = Boolean(this.value.trim());
      });
      el('modelName').addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') { ev.preventDefault(); startTracking(); }
      });
    }
    // The name is suggested from the conditions until the user writes one.
    ['modelSide', 'modelHomeAway', 'minOdds', 'maxOdds', 'selectionContains'].forEach(function (id) {
      var node = el(id);
      if (node) node.addEventListener('change', refreshSuggestedName);
    });
    el('resetBtn').addEventListener('click', function () {
      state.btSeq = (state.btSeq || 0) + 1;
      el('runBtn').disabled = false;
      state.quickTemplate = false;
      el('modelBuilderForm').reset();
      renderMarketChips();
      setMessage('');
      state.lastDescribe = '';
      state.nameTouched = false;
      applyPeriod('30');
      refreshSuggestedName();
      if (state.emptyResults) {
        el('resultsBody').innerHTML = state.emptyResults;
        el('resultFreshness').textContent = '';
      }
    });
    el('marketChips').addEventListener('change', function () {
      syncMarketState();
      refreshSuggestedName();
    });
    var pr = el('presetRow');
    if (pr) {
      pr.addEventListener('click', function (ev) {
        var b = ev.target.closest('.preset');
        if (!b) return;
        applyPreset((state.presets || [])[Number(b.getAttribute('data-preset'))]);
      });
    }
    el('modelList').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-act]');
      if (!b) return;
      var id = Number(b.getAttribute('data-id'));
      var act = b.getAttribute('data-act');
      var model = state.models.find(function (m) { return m.id === id; });
      if (act === 'load' && model) { loadModelIntoForm(model); return; }
      if (act === 'forward') { viewForward(id); return; }
      if (act === 'scan') { toggleScan(id, b.getAttribute('data-enable') === '1'); return; }
      if (act === 'publish') { requestPublic(id); return; }
      if (act === 'terms' || act === 'terms-cancel') {
        var box = document.querySelector('[data-terms="' + id + '"]');
        if (box) box.hidden = act !== 'terms';
        return;
      }
      if (act === 'terms-save') { saveTerms(id); return; }
      // Tracking and deleting are one-way, so they arm first and fire on the
      // second click. Same guard a confirm() gave, without the modal.
      if (act === 'track' || act === 'delete' || act === 'archive') {
        if (b.getAttribute('data-armed')) {
          disarmActions();
          if (act === 'track') trackModel(id); else if (act === 'archive') archiveModel(id); else deleteModel(id);
          return;
        }
        disarmActions();
        b.setAttribute('data-armed', '1');
        b.setAttribute('data-label', b.textContent);
        b.textContent = act === 'track' ? 'Confirm tracking' : (act === 'archive' ? 'Confirm archive' : 'Confirm delete');
        b.classList.add('armed');
        setMessage(act === 'track'
          ? 'Tracking logs every future wager that meets these conditions, from now on. Click again to confirm.'
          : (act === 'archive'
            ? 'Archiving stops this model taking new wagers and frees an active slot. Its record is kept. Click again to confirm.'
            : 'This deletes the model and its whole forward record. Click again to confirm.'), 'error');
      }
    });
    var dt = el('datasetToggle');
    if (dt) dt.addEventListener('click', function (ev) { var b = ev.target.closest('.ds-btn'); if (b) switchDataset(b.getAttribute('data-ds')); });
    var gf = el('gameForm');
    if (gf) gf.addEventListener('submit', runGameBacktest);
    var grb = el('gameResetBtn');
    if (grb) grb.addEventListener('click', function () {
      gameState.seq = (gameState.seq || 0) + 1;
      el('gameRunBtn').disabled = false;
      el('gameForm').reset();
      setGameMessage('');
      if (state.emptyGameResults) {
        el('gameResultsBody').innerHTML = state.emptyGameResults;
        el('gameFreshness').textContent = '';
      }
    });
  }

  function transferableRange(source,league,kind) {
    if (source.get('sport') !== league || source.get('market') !== kind || source.get('side') === 'against') return null;
    var prefix = {moneyline:'price',spread:'line',total:'total'}[kind];
    if (!prefix) return null;
    var pair = ['Min','Max'].map(function (suffix) { return source.get(prefix+suffix) || ''; });
    if (!pair.some(Boolean) || !pair.every(function (v) {
      if (!v) return true;
      if (!/^[+-]?[0-9]{1,6}(?:[.][05])?$/.test(v)) return false;
      return kind === 'moneyline' ? Number.isInteger(+v) && Math.abs(+v)>=100 : kind !== 'total' || +v>=0;
    }) || (pair[0] && pair[1] && +pair[0]>+pair[1])) return null;
    return pair;
  }

  async function importResearch() {
    var q = new URLSearchParams(location.search);
    if (q.get('from') !== 'trend') return;
    var league = q.get('sport'), team = (q.get('team') || '').trim();
    if (!/^(MLB|NBA|NFL|NHL)$/.test(league) || !team || team.length > 60 || /[%_\\]/.test(team)) return;
    var sport = { MLB:'baseball_mlb', NBA:'basketball_nba', NFL:'americanfootball_nfl', NHL:'icehockey_nhl' }[league];
    var venue = /^(home|away)$/.test(q.get('venue')) ? q.get('venue') : 'any';
    await ensureGameCatalog();
    if (!gameState.loaded || !Array.from(el('gameSport').options).some(function(o){return o.value === sport && !o.disabled;})) {
      setMessage('Game coverage unavailable for this import. No conditions applied.', 'error');
      return;
    }
    switchDataset('games');
    el('gameSport').value = sport;
    el('gameTeamContains').value = team;
    el('gameHomeAway').value = venue;
    var notice = document.createElement('div');
    notice.className = 'notice';
    notice.textContent = 'Imported ' + league + ' · ' + team + ' · ' + venue + ' venue. This checks completed games using a team name filter. Date, price and situation filters are separate. ';
    var source = new URLSearchParams(q.get('sourceTrend') || '');
    if (source.get('sport') === q.get('sport') && source.get('team')) {
      var back = document.createElement('a');
      back.href = '/trendspotter/?' + source.toString();
      back.textContent = 'Reopen original filters in Trend Spotter';
      notice.appendChild(document.createTextNode(' '));
      notice.appendChild(back);
    }
    el('datasetHint').after(notice);
    var market = {moneyline:'h2h',spread:'spreads',total:'totals'}[q.get('market')];
    var available = (state.catalog && state.catalog.sports || []).find(function(s){return s.sport_key === sport && s.researchable;});
    if (available && (available.markets || []).some(function(m){return m.market_type === market && m.graded >= 30;})) {
      var button = document.createElement('button');
      button.type = 'button'; button.className = 'ds-btn';
      button.textContent = 'Review ' + league + ' ' + q.get('market') + ' in Handicapper Picks';
      button.addEventListener('click', function(){
        switchDataset('picks');
        el('modelSport').value = sport;
        renderMarketChips();
        Array.from(document.querySelectorAll('#marketChips input')).forEach(function(c){c.checked = !c.disabled && c.value === market;});
        syncMarketState();
        var kind = q.get('market'), against = source.get('side') === 'against';
        var range = transferableRange(source,league,kind);
        el('modelHomeAway').value = against || kind==='total' ? 'any' : venue;
        el('modelSide').value = !against && kind!=='total' && /^(favorite|underdog)$/.test(q.get('situation')) ? q.get('situation') : 'any';
        ['minOdds','maxOdds','minLine','maxLine','selectionContains'].forEach(function (key) { el(key).value=''; });
        if (range) {
          var field = kind === 'moneyline' ? 'Odds' : 'Line';
          ['min','max'].forEach(function (key,i) {
            el(key+field).value = range[i] === '' ? '' : String(Number(range[i]));
          });
        }
        state.btSeq = (state.btSeq || 0)+1;
        state.lastDescribe = '';
        el('runBtn').disabled = false;
        el('resultsBody').innerHTML = state.emptyResults || '';
        el('resultFreshness').textContent = '';
        refreshSuggestedName();
        notice.textContent = 'Posted picks · '+describeFilters(filtersFromForm())+'. '+
          (range ? 'Range applies to posted prices or lines. ' : '')+
          'Team, season window and game history stay in Trend Spotter. '+
          (against ? 'Opponent-side filters were not transferred. ' : '')+
          (kind==='total' ? 'Includes both Over and Under picks. ' : '');
        if (back) notice.appendChild(back);
      });
      notice.appendChild(button);
    }
  }

  // Quick controls are views over the original form. Both modes submit the same filters.
  function measure(action, extra) {
    try {
      var name = 'mb_' + action;
      var params = Object.assign({ builder_mode: state.advanced ? 'advanced' : 'quick' }, extra);
      if (window.tmrTrack) window.tmrTrack(name, params);
      else if (window.gtag) window.gtag('event', name, params);
      else if (document.readyState !== 'complete') window.addEventListener('load', function () {
        if (window.tmrTrack) window.tmrTrack(name, params);
      }, {once:true});
    } catch (_) {}
  }

  var leagues = {
    basketball_nba: 'M2 12h20M12 2v20M5 5q10 7 0 14M19 5q-10 7 0 14',
    americanfootball_nfl: 'M3 21Q1 1 21 3Q23 23 3 21ZM8 16l8-8M9 11l4 4M12 8l4 4',
    baseball_mlb: 'M5 5q10 7 0 14M19 5q-10 7 0 14M6 10l4-1M6 14l4 1M14 9l4 1M14 15l4-1',
    icehockey_nhl: 'M2 9v6a10 5 0 0 0 20 0V9M2 9a10 5 0 1 0 20 0a10 5 0 1 0 -20 0'
  };
  function emblem(key) {
    return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">'
      + (key === 'baseball_mlb' || key === 'basketball_nba' ? '<circle cx="12" cy="12" r="10"/>' : '')
      + '<path d="' + leagues[key] + '"/></svg>';
  }
  function tile(value, label, sub, active, icon) {
    return '<button type="button" data-value="' + esc(value) + '" aria-pressed="' + !!active + '">'
      + (icon || '') + '<b>' + esc(label) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</button>';
  }
  function eligible() {
    return Array.from(el('marketChips').querySelectorAll('input:enabled'));
  }
  function chooseMarket(key) {
    eligible().forEach(function (c) { c.checked = c.value === key; });
    syncMarketState();
  }
  function defaultMarket() {
    var options = eligible();
    var main = options.find(function (c) { return ['h2h','spreads','totals'].includes(c.value); });
    if (main) chooseMarket(main.value);
  }
  function strategies(market) {
    if (market === 'totals') return [
      ['over','Overs','Pick text contains “Over”','any','any','Over'],
      ['under','Unders','Pick text contains “Under”','any','any','Under']
    ];
    if (market !== 'h2h' && market !== 'spreads') return [];
    var spread = market === 'spreads';
    return [
      ['hf','Home favorites',spread ? 'Home team gives points' : 'Home team at negative odds','favorite','home'],
      ['ru','Road underdogs',spread ? 'Visitors get points' : 'Visitors at positive odds','underdog','away'],
      ['rf','Road favorites',spread ? 'Visitors give points' : 'Visitors at negative odds','favorite','away'],
      ['hu','Home underdogs',spread ? 'Home team gets points' : 'Home team at positive odds','underdog','home'],
      ['fav','All favorites',spread ? 'Any negative spread' : 'Any negative price','favorite','any'],
      ['dog','All underdogs',spread ? 'Any positive spread' : 'Any positive price','underdog','any']
    ];
  }
  function mode(advanced) {
    var changed = state.advanced !== advanced;
    state.advanced = advanced;
    el('modelBuilderForm').classList.toggle('expert', advanced);
    Array.from(el('modes').children).forEach(function (b,i) { b.setAttribute('aria-pressed', String(!!i === advanced)); });
    if (advanced) el('tryExample').hidden = true;
    if (changed) measure('mode');
  }
  function updateStudio() {
    var s = currentSport();
    if (!s) return;
    var f = filtersFromForm(), markets = selectedMarkets();
    var key = markets.length === 1 ? markets[0] : '';
    var signature = JSON.stringify(backtestFiltersFromForm());
    if (state.signature && state.signature !== signature) {
      state.btSeq = (state.btSeq || 0) + 1;
      el('resultsBody').innerHTML = state.emptyResults;
      el('resultFreshness').textContent = '';
      el('validation').textContent = '';
      el('runBtn').disabled = false;
    }
    state.signature = signature;
    el('runBtn').textContent = s.researchable ? 'Test my strategy' : 'Check history availability';
    el('summary').textContent = describeFilters(f).replace(/  \|  /g, ' · ');
    el('reviewTerms').textContent = el('summary').textContent;
    el('window').querySelector('summary').textContent = 'History range · ' +
      ((el('dateFrom').value || el('dateTo').value) ? (el('dateFrom').value || 'First pick') + ' – ' + (el('dateTo').value || 'Latest') : 'All dates');
    var m = (s.markets || []).find(function (x) { return x.market_type === key; });
    el('coverage').textContent = (m ? m.graded : s.graded || 0).toLocaleString() +
      (m ? ' graded market picks' : ' graded league picks') + ' before filters';
    var focus = document.activeElement;
    var selectedTemplate = strategies(key).find(function (t) {
      return f.side === t[3] && f.home_away === t[4] && (f.selection_contains || '') === (t[5] || '');
    });
    if (selectedTemplate) {
      var extra = describeFilters(f).split('  |  ').filter(function (s) { return /^(odds |line )/.test(s); });
      el('summary').textContent = [sportLabel(f.sport_key), marketLabelFor(key, f.sport_key), selectedTemplate[1]].concat(extra).join(' · ');
    }
    var meaning = {
      spreads: 'The team must cover the spread after the handicap is applied.',
      h2h: 'Pick the winner without a point spread.',
      totals: 'Pick whether the combined score finishes above or below the line.'
    };
    el('marketMeaning').textContent = meaning[key] || (markets.length ? 'Your selected markets carry over from Advanced Builder.' : 'Includes every market in this league.');
    if (state.initialRules && signature !== state.initialRules) el('tryExample').hidden = true;
    el('customize').textContent = markets.length > 1 || (key && !['h2h','spreads','totals'].includes(key))
      ? 'Edit selected markets →' : 'Customize filters →';
    var group = focus && focus.parentElement;
    el('sports').innerHTML = Object.keys(leagues).filter(function (k) {
      return Array.from(el('modelSport').options).some(function (o) { return !o.disabled && o.value === k; });
    }).map(function (k) { return tile(k, sportLabel(k), '', k === s.sport_key, emblem(k)); }).join('');
    var popular = eligible().filter(function (c) { return ['spreads','h2h','totals'].includes(c.value); });
    el('markets').innerHTML = popular.map(function (c) {
      return tile(c.value, marketLabelFor(c.value, s.sport_key), '', key === c.value);
    }).join('') + tile('','All markets','',!markets.length);
    state.templates = strategies(key);
    el('strategies').innerHTML = state.templates.map(function (t) {
      var marks = {home:'M3 11L12 3L21 11M6 9V21H18V9M10 21V14H14V21',away:'M4 12H20M13 5L20 12L13 19',
        any:'M4 8H20M4 16H20M8 4L4 8L8 12M16 12L20 16L16 20'};
      var path = t[0] === 'over' ? 'M5 16L12 8L19 16' : t[0] === 'under' ? 'M5 8L12 16L19 8' : marks[t[4]];
      return tile(t[0], t[1], t[2], selectedTemplate && selectedTemplate[0] === t[0],
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>');
    }).join('') + tile('any','All picks','Clear side, venue & text', f.side === 'any' && f.home_away === 'any' && !f.selection_contains)
      + tile('custom','Custom strategy','Set your own conditions',false);
    if (group && group.classList.contains('tiles')) {
      var next = Array.from(group.children).find(function (b) { return b.dataset.value === focus.dataset.value; });
      if (next) next.focus({preventScroll:true});
    }
  }
  function studio() {
    measure('visit');
    mode(false);
    var form = el('modelBuilderForm');
    el('tryExample').onclick = function () {
      if (!state.example || state.signature !== state.initialRules || state.saving) return;
      this.hidden = true;
      switchDataset('picks');
      mode(false);
      el('modelSport').value = state.example.sport_key;
      renderMarketChips();
      chooseMarket(state.example.market_type);
      refreshSuggestedName();
      el('strategies').querySelector('[data-value="hf"]').click();
      measure('example');
      runBacktest();
    };
    el('resultsBody').addEventListener('click', function (e) {
      if (!e.target.closest('[data-next]')) return;
      el('tracking').open = true;
      el('future').scrollIntoView({block:'start'});
      el('modelName').focus({preventScroll:true});
    });
    el('myLink').onclick = function () { switchDataset('picks'); };
    el('modes').onclick = function (e) {
      if (e.target.tagName !== 'BUTTON') return;
      switchDataset('picks');
      mode(e.target === this.lastElementChild);
    };
    function customize() {
      mode(true);
      el('modelSide').scrollIntoView({block:'center'});
      el('modelSide').focus({preventScroll:true});
    }
    el('customize').onclick = customize;
    el('modelName').addEventListener('input', function () { el('tryExample').hidden = true; });
    form.addEventListener('click', function (e) {
      var b = e.target.closest('.tiles button');
      if (!b || !b.hasAttribute('data-value')) return;
      var v = b.dataset.value;
      if (b.parentElement.id === 'sports') {
        if (el('modelSport').value !== v) {
          el('modelSport').value = v;
          el('modelSport').dispatchEvent(new Event('change',{bubbles:true}));
        }
        return;
      }
      if (b.parentElement.id === 'markets') {
        if (selectedMarkets().join(',') === v) return;
        chooseMarket(v);
        if (state.quickTemplate) clearTemplate();
      } else {
        if (v === 'custom') { customize(); return; }
        var t = state.templates.find(function (x) { return x[0] === v; });
        clearTemplate();
        if (t) {
          el('modelSide').value = t[3];
          el('modelHomeAway').value = t[4];
          el('selectionContains').value = t[5] || '';
          state.quickTemplate = true;
        }
        measure('template',{template_id:v});
      }
      refreshSuggestedName();
    });
    function clearTemplate() {
      el('modelSide').value = el('modelHomeAway').value = 'any';
      el('selectionContains').value = '';
      state.quickTemplate = false;
    }
    form.addEventListener('change',function (e) {
      if (e.target.type === 'range') return;
      if (e.target.id === 'modelSport') {
        if (!state.advanced) defaultMarket();
        if (state.quickTemplate) clearTemplate();
      }
      refreshSuggestedName();
    });
    form.addEventListener('input',function (e) {
      if (['modelSide','modelHomeAway','selectionContains'].includes(e.target.id)) state.quickTemplate = false;
      if (e.target.id && e.target.id !== 'modelName') updateStudio();
    });
  }

  function invalidFilters(history) {
    var bad = oddsProblem();
    if (el('minOdds').value && el('maxOdds').value && +el('minOdds').value > +el('maxOdds').value) bad = 'Minimum odds must be at or below maximum odds.';
    if (!currentSport()) bad = 'Choose an available league first.';
    if (el('minLine').value && el('maxLine').value && +el('minLine').value > +el('maxLine').value) bad = 'Minimum line must be at or below maximum line.';
    if (history && el('dateTo').value && el('dateFrom').value > el('dateTo').value) bad = 'Choose a start date before the end date.';
    var input = Array.from(el('modelBuilderForm').querySelectorAll('input')).find(function (i) {
      return !i.validity.valid && (history ? !['trackUntil','stakeUnits','modelName'].includes(i.id) : !['dateFrom','dateTo'].includes(i.id));
    });
    if (input) bad = input.validationMessage;
    el('validation').textContent = bad || '';
    if (bad) el('validation').scrollIntoView({block:'center'});
    return bad;
  }


  async function init() {
    if (!window.api) { return; }
    try { if (api().loadTokens) api().loadTokens(); } catch (e) {}
    // Keep the authored empty states so Reset can put them back verbatim.
    state.emptyResults = el('resultsBody').innerHTML;
    state.emptyGameResults = el('gameResultsBody') ? el('gameResultsBody').innerHTML : '';
    wire();
    studio();
    applyPeriod('30');
    await loadCatalog();
    if (!currentSport()) {
      el('sports').innerHTML = 'Leagues unavailable. <button type="button">Retry</button>';
      el('sports').querySelector('button').onclick = function () { location.reload(); };
      el('saveBtn').disabled = el('runBtn').disabled = true;
    } else defaultMarket();
    refreshSuggestedName();
    renderPresets();
    // Offer a real query only when its market is selectable. Never override imported rules.
    if (currentSport() && !location.search && !location.hash) {
      state.initialRules = state.signature;
      ['basketball_nba', 'americanfootball_nfl', 'baseball_mlb','icehockey_nhl'].some(function (key) {
        var sport = state.catalog.sports.find(function (s) { return s.sport_key === key && s.researchable; });
        var market = sport && (sport.markets || []).find(function (m) {
          return m.graded >= 30 && (m.market_type === 'spreads' || m.market_type === 'h2h');
        });
        if (!market) return false;
        state.example = {sport_key:key,market_type:market.market_type};
        el('tryExample').textContent = 'Try ' + sportLabel(key) + ' home favorites →';
        el('tryExample').hidden = false;
        return true;
      });
    }
    loadModels();
    loadPublicTracked();
    await importResearch();
    var params = new URLSearchParams(location.search);
    if (params.get('from') === 'sportsbook') {
      var league = params.get('league');
      var team = (params.get('team') || '').trim();
      var option = Array.from(el('modelSport').options).find(function (o) { return !o.disabled && o.value === league; });
      if (option && team && team.length <= 60 && !/[%_<>\x00-\x1f]/.test(team)) {
        mode(true);
        el('modelSport').value = league;
        renderMarketChips();
        if (eligible().some(function (c) { return c.value === 'h2h'; })) {
          chooseMarket('h2h');
          el('selectionContains').value = team;
          var panel = el('selectionContains').closest('details');
          if (panel) panel.open = true;
          updateStudio(); refreshSuggestedName();
          setMessage('Sportsbook import: review the team text and moneyline filters before testing.', 'ok');
        } else setMessage('Moneyline history unavailable for this league. Choose a market to continue.', 'error');
      } else setMessage('Could not import this matchup. Choose a league and team manually.', 'error');
    }
  }

  window.TMRModelBuilder = { init: init, runBacktest: runBacktest };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
