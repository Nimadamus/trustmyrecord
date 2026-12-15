/* PHASE3_20261215: Shared TMR Pro Daily Research Workspace hydration
   Hydrates Tonight's Pro Briefing Strip from /api/pro/pending-board/summary
   (aggregate counts only — never exposes individual picks) and powers the
   dismissible 3-Minute Quick Start guide for new Pro subscribers. */
(function () {
  'use strict';
  var SUMMARY_URL = 'https://api.trustmyrecord.com/api/pro/pending-board/summary';
  var QS_KEY = 'tmr_pro_qs_dismissed_v1';

  function fmt(n) {
    return typeof n === 'number' && isFinite(n) ? n.toLocaleString('en-US') : '\u2014';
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
    if (cEl) cEl.textContent = fmt(d.graded_25_handicappers) + ' proven (25+) cappers';
    if (lEl && Array.isArray(d.leagues) && d.leagues.length) {
      lEl.textContent = d.leagues.slice(0, 6).join(' \u00b7 ');
    }
    var ts = formatStamp(d.generated_at);
    if (tEl && ts) tEl.textContent = 'Updated ' + ts;
    strip.hidden = false;
    strip.style.display = 'flex';
  }

  function initQuickStart() {
    var box = document.getElementById('tmrProQuickStart');
    if (!box) return;
    var dismissed = false;
    try { dismissed = localStorage.getItem(QS_KEY) === '1'; } catch (_) {}
    if (dismissed) {
      box.hidden = true;
      box.style.display = 'none';
      return;
    }
    box.hidden = false;
    box.style.display = 'block';
    var btn = box.querySelector('[data-qs-dismiss]');
    if (btn) {
      btn.addEventListener('click', function () {
        box.hidden = true;
        box.style.display = 'none';
        try { localStorage.setItem(QS_KEY, '1'); } catch (_) {}
      });
    }
  }

  function init() {
    initQuickStart();
    if (typeof fetch !== 'function') return;
    fetch(SUMMARY_URL, { credentials: 'omit', cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d) hydrateBriefing(d); })
      .catch(function () {});
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
