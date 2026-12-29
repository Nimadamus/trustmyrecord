/* PHASE3+4_20261215: Shared TMR Pro Daily Research Workspace hydration
   1. Hydrates Tonight's Pro Briefing Strip from /api/pro/pending-board/summary (aggregate counts only).
   2. Powers the dismissible 3-Minute Quick Start routine for new Pro subscribers.
   3. Powers the live Sharp Consensus Radar (#tmrSharpConsensus) on /pro/picks/ & /pro/board/:
      - Authenticated Pro: fetches /api/pro/consensus with Profitable 25+ & Unanimous filters + Simulate ↗ deep-links.
      - Guest / Free: shows aggregate consensus counts only (zero leaked picks) with upgrade CTA. */
(function () {
  'use strict';
  var SUMMARY_URL = 'https://api.trustmyrecord.com/api/pro/pending-board/summary';
  var CONSENSUS_URL = 'https://api.trustmyrecord.com/api/pro/consensus';
  var QS_KEY = 'tmr_pro_qs_dismissed_v1';

  var SIM_ROUTES = {
    NBA: '/nba-simulator/',
    NHL: '/nhl-simulator/',
    NFL: '/nfl-simulator/',
    MLB: '/mlb-simulator/'
  };

  function fmt(n) {
    return typeof n === 'number' && isFinite(n) ? n.toLocaleString('en-US') : '\u2014';
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function getToken() {
    var keys = ['trustmyrecord_token', 'tmr_token', 'accessToken', 'token'];
    for (var i = 0; i < keys.length; i++) {
      try {
        var v = localStorage.getItem(keys[i]);
        if (v && v.length > 10) return v;
      } catch (_) {}
    }
    return null;
  }

  function formatStamp(iso) {
    var ms = Date.parse(iso);
    if (!isFinite(ms)) return '';
    try {
      return new Date(ms).toLocaleTimeString('en-US', {
        hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
      });
    } catch (_) {
      return '';
    }
  }

  function hydrateBriefing(d) {
    var strip = document.getElementById('tmrProBrief');
    if (!strip || !d || typeof d.picks !== 'number') return;
    var pEl = strip.querySelector('[data-brief="picks"]');
    var cEl = strip.querySelector('[data-brief="cappers"]');
    var lEl = strip.querySelector('[data-brief="leagues"]');
    var tEl = strip.querySelector('[data-brief="updated"]');
    if (pEl) pEl.textContent = fmt(d.picks) + ' pending picks';
    if (cEl) {
      var extra = (typeof d.strong_consensus_count === 'number' && d.strong_consensus_count > 0)
        ? (' \u00b7 ' + fmt(d.strong_consensus_count) + ' sharp consensus spots')
        : '';
      cEl.textContent = fmt(d.graded_25_handicappers) + ' proven (25+) cappers' + extra;
    }
    if (lEl && Array.isArray(d.leagues) && d.leagues.length) {
      lEl.textContent = d.leagues.slice(0, 6).join(' \u00b7 ');
    }
    var ts = formatStamp(d.generated_at);
    if (tEl && ts) tEl.textContent = 'Updated ' + ts;
    strip.hidden = false;
    strip.style.display = 'flex';
  }

  function renderConsensusTeaser(host, summary) {
    if (!host || !summary) return;
    var total = typeof summary.consensus_games === 'number' ? summary.consensus_games : 0;
    var strong = typeof summary.strong_consensus_count === 'number' ? summary.strong_consensus_count : 0;
    if (!total && !(summary.picks > 0)) return;
    var headline = strong > 0
      ? (fmt(strong) + ' high-conviction consensus spots (2+ profitable 25+ cappers aligned)')
      : (total > 0 ? (fmt(total) + ' multi-capper consensus plays live tonight') : (fmt(summary.picks) + ' live pending picks tracked across ' + fmt(summary.graded_25_handicappers) + ' proven cappers'));
    host.innerHTML =
      '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">' +
        '<div>' +
          '<div style="font:800 11px/1 Inter,sans-serif;letter-spacing:.09em;text-transform:uppercase;color:#54e6ff;margin-bottom:5px;">Sharp Consensus Radar \u00b7 TMR Pro</div>' +
          '<div style="font:700 14px/1.35 Inter,sans-serif;color:#ffffff;">' + esc(headline) + '</div>' +
          '<div style="font:500 12.5px/1.45 Inter,sans-serif;color:#a9bbd6;margin-top:3px;">See unanimous 25+ proven plays, combined net units, and opposing-side splits before tipoff.</div>' +
        '</div>' +
        '<a href="/premium/?src=watchdog_board&return_to=%2Fpro%2Fpicks%2F#pricing" style="display:inline-flex;align-items:center;padding:10px 16px;border-radius:9px;background:#f5c542;color:#081427;font:800 13px/1 Inter,sans-serif;text-decoration:none;white-space:nowrap;">Unlock Sharp Consensus \u2192</a>' +
      '</div>';
    host.hidden = false;
    host.style.display = 'block';
  }

  function renderConsensusLive(host, items) {
    if (!host || !Array.isArray(items) || !items.length) return;
    var mode = 'profitable';
    var leagueFilter = 'ALL';
    var TREND_LEAGUES = { NBA: 1, NHL: 1, NFL: 1, MLB: 1 };

    function parseSides(m) {
      var s = String(m || '').trim();
      if (!s) return null;
      var parts = s.split(/\s+(?:@|at|vs\.?|v)\s+/i);
      if (parts.length !== 2) return null;
      var a = parts[0].trim(), h = parts[1].trim();
      if (!a || !h || a.toLowerCase() === h.toLowerCase()) return null;
      return { away: a, home: h };
    }
    function matchupQuery(m) {
      var p = parseSides(m);
      return p ? ('?away=' + encodeURIComponent(p.away) + '&home=' + encodeURIComponent(p.home)) : '';
    }

    function draw() {
      var byMode = items.filter(function (g) {
        if (mode === 'profitable') return (g.profitable_proven || 0) >= 2;
        if (mode === 'unanimous') return g.unanimous === true;
        return (g.proven || 0) >= 2 || (g.cappers || 0) >= 2;
      });
      if (!byMode.length && mode === 'profitable') {
        mode = 'all';
        byMode = items;
      }
      var leagueCounts = {};
      byMode.forEach(function (g) {
        var lg = String(g.league || '').toUpperCase();
        if (lg) leagueCounts[lg] = (leagueCounts[lg] || 0) + 1;
      });
      var leagues = Object.keys(leagueCounts).sort();
      if (leagueFilter !== 'ALL' && !leagueCounts[leagueFilter]) leagueFilter = 'ALL';
      var list = leagueFilter === 'ALL'
        ? byMode
        : byMode.filter(function (g) { return String(g.league || '').toUpperCase() === leagueFilter; });

      var btnStyle = function (active) {
        return 'padding:5px 10px;border-radius:7px;font:700 11.5px/1 Inter,sans-serif;cursor:pointer;border:1px solid ' +
          (active ? 'rgba(84,230,255,.55);background:rgba(84,230,255,.16);color:#fff;' : 'rgba(148,163,184,.28);background:rgba(255,255,255,.04);color:#cbd5e1;');
      };
      var leagueBar = leagues.length > 1
        ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;align-items:center;" role="group" aria-label="Filter consensus by league">' +
            '<span style="font:700 10.5px/1 Inter,sans-serif;text-transform:uppercase;letter-spacing:.07em;color:#8fa6c4;margin-right:2px;">League:</span>' +
            '<button type="button" data-radar-league="ALL" style="' + btnStyle(leagueFilter === 'ALL') + '">All (' + byMode.length + ')</button>' +
            leagues.map(function (lg) {
              return '<button type="button" data-radar-league="' + esc(lg) + '" style="' + btnStyle(leagueFilter === lg) + '">' + esc(lg) + ' (' + leagueCounts[lg] + ')</button>';
            }).join('') +
          '</div>'
        : '';

      var shown = list.slice(0, 8);
      var rows = shown.map(function (g) {
        var lg = String(g.league || '').toUpperCase();
        var baseSim = SIM_ROUTES[lg] || '/sports-simulators/';
        var simHref = SIM_ROUTES[lg] ? (baseSim + matchupQuery(g.matchup)) : baseSim;
        var sides = parseSides(g.matchup);
        var trendBtn = TREND_LEAGUES[lg]
          ? '<a href="/trendspotter/?sport=' + encodeURIComponent(lg) + (sides ? '&team=' + encodeURIComponent(sides.home) : '') + '" data-radar-trend="1" style="padding:5px 9px;border-radius:7px;border:1px solid rgba(148,163,184,.3);color:#cbd5e1;text-decoration:none;font-weight:700;">Trends \u2197</a>'
          : '';
        var units = typeof g.proven_units === 'number' ? ((g.proven_units >= 0 ? '+' : '') + g.proven_units.toFixed(1) + 'u') : '\u2014';
        var roi = typeof g.avg_proven_roi === 'number' ? ((g.avg_proven_roi >= 0 ? '+' : '') + g.avg_proven_roi.toFixed(1) + '% mixed-basis ROI') : '';
        var splitPill = g.unanimous
          ? '<span style="padding:2px 7px;border-radius:999px;font-size:11px;font-weight:700;background:rgba(52,211,153,.14);color:#6ee7b7;border:1px solid rgba(52,211,153,.35);">Unanimous</span>'
          : ((g.opposing_proven || 0) > 0
            ? '<span style="padding:2px 7px;border-radius:999px;font-size:11px;font-weight:700;background:rgba(245,197,66,.14);color:#fde68a;border:1px solid rgba(245,197,66,.35);">Split (' + g.opposing_proven + ' opp)</span>'
            : '');
        return '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 12px;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.035);border:1px solid rgba(148,163,184,.16);">' +
          '<div style="min-width:190px;flex:1 1 220px;">' +
            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:3px;">' +
              '<span style="font:800 10.5px/1 Inter,sans-serif;padding:2px 6px;border-radius:5px;background:rgba(31,143,255,.22);color:#7dd3fc;">' + esc(lg || 'PRO') + '</span>' +
              '<strong style="font:700 13.5px/1.25 Inter,sans-serif;color:#fff;">' + esc(g.selection || g.matchup) + '</strong>' +
              splitPill +
            '</div>' +
            '<div style="font:500 12px/1.35 Inter,sans-serif;color:#9db2cc;">' + esc(g.matchup || '') + (g.bet_type ? ' \u00b7 ' + esc(g.bet_type) : '') + '</div>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;font:600 12px/1.2 Inter,sans-serif;">' +
            '<span style="color:' + ((g.profitable_proven || 0) >= 2 ? '#6ee7b7' : '#9db2cc') + ';">' + esc(g.profitable_proven || 0) + ' profitable</span>' +
            '<span style="color:#dbe8fb;">' + esc(g.proven || 0) + ' aligned · 25+ grades (' + esc(units) + (roi ? ', ' + esc(roi) : '') + ')</span>' +
            trendBtn +
            '<a href="' + simHref + '" style="padding:5px 9px;border-radius:7px;border:1px solid rgba(84,230,255,.35);color:#7dd3fc;text-decoration:none;font-weight:700;">Simulate \u2197</a>' +
          '</div>' +
        '</div>';
      }).join('');

      host.innerHTML =
        '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">' +
          '<div>' +
            '<span style="font:800 11px/1 Inter,sans-serif;letter-spacing:.09em;text-transform:uppercase;color:#54e6ff;">Sharp Consensus Radar</span>' +
            '<span style="font:500 12px/1 Inter,sans-serif;color:#9db2cc;margin-left:8px;">Ranked by profitable sources with 25+ grades</span>' +
          '</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;" role="group" aria-label="Consensus filter">' +
            '<button type="button" data-radar-mode="profitable" style="' + btnStyle(mode === 'profitable') + '">Profitable 25+</button>' +
            '<button type="button" data-radar-mode="unanimous" style="' + btnStyle(mode === 'unanimous') + '">Unanimous</button>' +
            '<button type="button" data-radar-mode="all" style="' + btnStyle(mode === 'all') + '">All Consensus</button>' +
            (shown.length ? '<button type="button" data-radar-copy="1" style="padding:5px 10px;border-radius:7px;font:700 11.5px/1 Inter,sans-serif;cursor:pointer;border:1px solid rgba(245,197,66,.45);background:rgba(245,197,66,.12);color:#fde68a;">Copy Daily Card</button>' : '') +
          '</div>' +
        '</div>' +
        leagueBar +
        '<div style="display:grid;gap:8px;">' + (rows || '<p style="margin:4px 0;font-size:12.5px;color:#9db2cc;">No consensus spots match that filter right now.</p>') + '</div>';

      host.querySelectorAll('[data-radar-mode]').forEach(function (b) {
        b.addEventListener('click', function () {
          mode = b.getAttribute('data-radar-mode') || 'all';
          draw();
        });
      });
      host.querySelectorAll('[data-radar-league]').forEach(function (b) {
        b.addEventListener('click', function () {
          leagueFilter = b.getAttribute('data-radar-league') || 'ALL';
          draw();
        });
      });
      var copyBtn = host.querySelector('[data-radar-copy="1"]');
      if (copyBtn) {
        copyBtn.addEventListener('click', function () {
          var lines = ['TMR Pro Sharp Consensus Card (' + (leagueFilter === 'ALL' ? 'All Leagues' : leagueFilter) + ' · ' + mode + ')'];
          shown.forEach(function (g, i) {
            var u = typeof g.proven_units === 'number' ? ((g.proven_units >= 0 ? '+' : '') + g.proven_units.toFixed(1) + 'u') : '-';
            var r = typeof g.avg_proven_roi === 'number' ? ((g.avg_proven_roi >= 0 ? '+' : '') + g.avg_proven_roi.toFixed(1) + '% mixed-basis ROI') : '';
            var tag = g.unanimous ? 'Unanimous' : ((g.opposing_proven || 0) > 0 ? ('Split ' + g.opposing_proven + ' opp') : '');
            lines.push((i + 1) + '. [' + String(g.league || 'PRO').toUpperCase() + '] ' + (g.selection || g.matchup) + ' (' + (g.matchup || '') + ') — ' + (g.profitable_proven || 0) + ' profitable 25+ / ' + (g.proven || 0) + ' total (' + u + (r ? ', ' + r : '') + ')' + (tag ? ' · ' + tag : ''));
          });
          var done = function () {
            copyBtn.textContent = 'Copied \u2713';
            setTimeout(function () { copyBtn.textContent = 'Copy Daily Card'; }, 1800);
          };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(lines.join('\n')).then(done, done);
          } else { done(); }
        });
      }
      host.hidden = false;
      host.style.display = 'block';
    }
    draw();
  }

  function initConsensus(summary) {
    var host = document.getElementById('tmrSharpConsensus');
    if (!host) return;
    var tok = getToken(), hint = null;
    try { hint = localStorage.getItem('tmr_pro_member_hint'); } catch (_) {}
    if (!tok && !hint) { renderConsensusTeaser(host, summary); return; }   /* signed out: the members endpoint answers 401 */
    var headers = tok ? { Authorization: 'Bearer ' + tok } : {};
    fetch(CONSENSUS_URL + '?min_proven=2', { credentials: 'include', headers: headers, cache: 'no-cache' })
      .then(function (r) {
        if (r.ok) return r.json();
        return null;
      })
      .then(function (data) {
        if (data && Array.isArray(data.consensus) && data.consensus.length) {
          renderConsensusLive(host, data.consensus);
        } else {
          renderConsensusTeaser(host, summary);
        }
      })
      .catch(function () {
        renderConsensusTeaser(host, summary);
      });
  }

  function initQuickStart() {
    var box = document.getElementById('tmrProQuickStart');
    if (!box) return;
    var DAILY_KEY = 'tmr_pro_daily_v1';
    function etToday() {
      try {
        return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      } catch (_) {
        return new Date().toISOString().slice(0, 10);
      }
    }
    function dayDiff(a, b) {
      if (!a || !b) return 999;
      return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
    }
    function loadDaily() {
      var today = etToday();
      var st = { date: today, steps: {}, streak: 0, lastActiveDate: null };
      try {
        var raw = JSON.parse(localStorage.getItem(DAILY_KEY) || 'null');
        if (raw && typeof raw === 'object') {
          st.streak = Number(raw.streak) || 0;
          st.lastActiveDate = raw.lastActiveDate || null;
          if (raw.date === today && raw.steps && typeof raw.steps === 'object') {
            st.steps = raw.steps;
          } else if (st.lastActiveDate && dayDiff(st.lastActiveDate, today) > 1) {
            st.streak = 0;
          }
        }
      } catch (_) {}
      return st;
    }
    function saveDaily(st) {
      try { localStorage.setItem(DAILY_KEY, JSON.stringify(st)); } catch (_) {}
    }

    var collapsed = false;
    try { collapsed = localStorage.getItem(QS_KEY) === '1'; } catch (_) {}

    var headerRow = box.firstElementChild;
    var grid = headerRow ? headerRow.nextElementSibling : null;
    var links = grid ? Array.prototype.slice.call(grid.querySelectorAll('a')) : [];
    var daily = loadDaily();

    // Add live progress & streak badge beside heading
    var badge = box.querySelector('[data-qs-progress]');
    if (!badge && headerRow) {
      badge = document.createElement('span');
      badge.setAttribute('data-qs-progress', '1');
      badge.style.cssText = 'font:700 11.5px/1 Inter,sans-serif;color:#6ee7b7;margin-left:8px;';
      var titleEl = headerRow.querySelector('strong');
      if (titleEl && titleEl.parentNode) {
        var wrap = document.createElement('div');
        wrap.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:6px;';
        titleEl.parentNode.insertBefore(wrap, titleEl);
        wrap.appendChild(titleEl);
        wrap.appendChild(badge);
      }
    }

    var recap = document.createElement('div');
    recap.style.cssText = 'margin-top:12px;line-height:1.6;font-size:14px';
    recap.setAttribute('aria-live', 'polite');
    box.appendChild(recap);
    var names = ['Verified records', 'Simulator', 'BetLegend Pro', 'Model Builder'];
    function paintRecap() {
      recap.replaceChildren();
      if (!document.body.classList.contains('is-pro-member')) return;
      var visited = [], next = -1;
      links.forEach(function (_, i) {
        if (daily.steps['s' + (i + 1)]) visited.push(names[i]);
        else if (next < 0) next = i;
      });
      var heading = document.createElement('strong');
      heading.textContent = 'Pro Research Recap · Today (ET)';
      var summary = document.createElement('div');
      summary.textContent = visited.length ? 'Opened from this routine on this browser: ' + visited.join(', ') + '.' :
        'Start with a pending pick. Check the sample size and ROI before comparing the matchup.';
      var action = document.createElement('a');
      action.style.cssText = 'color:#54e6ff;font-weight:700';
      action.href = next < 0 ? '#proBoard' : links[next].href;
      action.textContent = next < 0 ? 'Return to the board' : 'Next: ' + names[next] + ' →';
      if (next >= 0) action.addEventListener('click', function () { markStep('s' + (next + 1)); });
      var scope = document.createElement('small');
      scope.style.display = 'block';
      scope.textContent = 'Routine links are saved only in this browser. They do not sync across devices.';
      recap.append(heading, summary, action, scope);
    }
    new MutationObserver(paintRecap).observe(document.body, { attributes:true, attributeFilter:['class'] });
    window.addEventListener('pageshow', function () { daily = loadDaily(); paintSteps(); });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { daily = loadDaily(); paintSteps(); }
    });

    function paintSteps() {
      paintRecap();
      var doneCount = 0;
      links.forEach(function (a, idx) {
        var key = 's' + (idx + 1);
        var done = !!daily.steps[key];
        if (done) doneCount += 1;
        a.setAttribute('data-qs-step', key);
        a.style.borderColor = done ? 'rgba(52,211,153,.45)' : 'rgba(255,255,255,.09)';
        a.style.background = done ? 'rgba(52,211,153,.09)' : 'rgba(255,255,255,.04)';
        var b = a.querySelector('b');
        if (b) {
          var baseText = b.getAttribute('data-base-label') || b.textContent;
          if (!b.getAttribute('data-base-label')) b.setAttribute('data-base-label', baseText);
          b.textContent = (done ? '\u2713 ' : '') + baseText;
          b.style.color = done ? '#6ee7b7' : '#54e6ff';
        }
      });
      if (badge) {
        badge.textContent = 'Optional \u00b7 ' + doneCount + '/' + links.length + ' routine links opened today';
      }
      if (grid) grid.style.display = collapsed ? 'none' : 'grid';
      var toggleBtn = box.querySelector('[data-qs-dismiss]');
      if (toggleBtn) toggleBtn.textContent = collapsed ? 'Show routine' : 'Hide';
    }

    function markStep(key) {
      var today = etToday();
      if (daily.date !== today) {
        daily.date = today;
        daily.steps = {};
      }
      if (!daily.steps[key]) {
        daily.steps[key] = true;
        saveDaily(daily);
        paintSteps();
      }
    }

    links.forEach(function (a, idx) {
      var key = 's' + (idx + 1);
      a.addEventListener('click', function () { markStep(key); });
    });

    var btn = box.querySelector('[data-qs-dismiss]');
    if (btn) {
      btn.addEventListener('click', function () {
        collapsed = !collapsed;
        try { localStorage.setItem(QS_KEY, collapsed ? '1' : '0'); } catch (_) {}
        paintSteps();
      });
    }

    box.hidden = false;
    box.style.display = 'block';
    paintSteps();
  }

  function init() {
    initQuickStart();
    if (typeof fetch !== 'function') return;
    fetch(SUMMARY_URL, { credentials: 'omit', cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d) hydrateBriefing(d);
        initConsensus(d);
      })
      .catch(function () {
        initConsensus(null);
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
