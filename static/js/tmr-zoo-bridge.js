/* SIM_ZOO_BRIDGE_20261224: "Discuss in Root Zoo" under a finished simulation.
 *
 * TOOL_ZOO_BRIDGE_20261225: the Model Builder and Trend Spotter use the same button for a finished
 * backtest or trend, through TMRZooBridge.tool(). Their draft has its own key and its own checks.
 *
 * Simulator pages: listens for the event every simulator already sends with its result, and
 * adds one button. Nothing here runs, changes or meters a simulation.
 * Root Zoo: TMRZooBridge.take() turns the saved matchup into a plain text draft.
 *
 * Only a few short fields travel, in this browser's storage and never in the address, so they
 * survive joining or logging in. They are checked when saved and checked again when read.
 */
(function (global) {
  'use strict';
  var KEY = 'tmr_zoo_sim_draft';
  var TOOL_KEY = 'tmr_zoo_tool_draft';
  var KEEP_MS = 24 * 60 * 60 * 1000;
  var SPORTS = { nfl: 'NFL', nba: 'NBA', nhl: 'NHL', mlb: 'MLB' };
  var MAX_TEXT = 600;

  /* A team name is letters, digits, spaces and . ' & - ( ) only, 60 characters at most. */
  function name(v) {
    if (typeof v !== 'string') return '';
    return v.replace(/[^\p{L}\p{M}\p{N} .'’&()-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim();
  }

  /* What a draft may hold. Anything else is dropped; a bad draft is null. */
  function clean(d) {
    if (!d || typeof d !== 'object') return null;
    var sport = typeof d.sport === 'string' && Object.prototype.hasOwnProperty.call(SPORTS, d.sport) ? d.sport : null;
    var away = name(d.away), home = name(d.home), pct = d.pct;
    if (!sport || !away || !home || typeof pct !== 'number' || !(pct >= 0 && pct <= 100)) return null;
    return {
      sport: sport, away: away, home: home, pct: Math.round(pct * 10) / 10,
      winner: d.winner === 'home' || d.winner === 'away' ? d.winner : null,
      runs: Number.isInteger(d.runs) && d.runs > 0 && d.runs <= 1e7 ? d.runs : null
    };
  }

  function fromResult(d) {
    if (!d || !d.away || !d.home) return null;
    var a = Number(d.away_wp), h = Number(d.home_wp);
    if (d.away_wp == null || d.home_wp == null || !isFinite(a) || !isFinite(h)) return null;
    var winner = d.winner === 'home' || d.winner === 'away' ? d.winner : a > h ? 'away' : h > a ? 'home' : null;
    return clean({ sport: d.sport, away: d.away.name || d.away.abbr, home: d.home.name || d.home.abbr,
      winner: winner, pct: (winner === 'away' ? a : h) * 100, runs: d.simulations });
  }

  function text(raw) {
    var d = clean(raw);
    if (!d) return '';
    var runs = d.runs ? ' across ' + d.runs.toLocaleString('en-US') + ' simulations' : '';
    var line = d.winner && d.pct !== 50
      ? 'The TMR model gives the ' + d[d.winner] + ' a ' + d.pct + '% chance to win' + runs + '.'
      : 'The TMR model has this one even' + runs + '.';
    return (SPORTS[d.sport] + ' simulation: ' + d.away + ' at ' + d.home + '\n\n' + line + '\n\nMy take: ').slice(0, MAX_TEXT);
  }

  /* A finished backtest or trend. The words are cut down to letters, digits, spaces and a little
     punctuation; the record and the numbers must look exactly like a record and numbers. */
  function words(v) {
    if (typeof v !== 'string') return '';
    v = v.replace(/[^\p{L}\p{M}\p{N} .,:%'’&()+·-]+/gu, ' ').replace(/\s+/g, ' ').trim();
    return v.length > 260 ? v.slice(0, 260).replace(/ [^ ]*$/, '') : v;
  }
  function count(v) { return Number.isInteger(v) && v > 0 && v <= 1e7 ? v : null; }
  function percent(v, most) { return typeof v === 'number' && isFinite(v) && Math.abs(v) <= most ? Math.round(v * 100) / 100 : null; }
  function cleanTool(d) {
    if (!d || typeof d !== 'object' || (d.kind !== 'model' && d.kind !== 'trend')) return null;
    var sport = words(d.sport).slice(0, 40).trim(), label = words(d.label).replace(/[ .]+$/, ''), sample = count(d.sample);
    if (!sport || !label || !sample) return null;
    if (typeof d.record !== 'string' || !/^\d{1,6}-\d{1,6}(-\d{1,6})?$/.test(d.record)) return null;
    var rate = percent(d.rate, 100);
    return { kind: d.kind, sport: sport, label: label, sample: sample, record: d.record,
      unit: d.unit === 'picks' ? 'picks' : 'games', rate: rate !== null && rate >= 0 ? rate : null,
      roi: percent(d.roi, 10000), roiGames: count(d.roiGames) };
  }
  function toolText(raw) {
    var d = cleanTool(raw);
    if (!d) return '';
    var n = d.sample.toLocaleString('en-US') + ' ' + (d.unit === 'picks' ? 'graded pick' : 'game') + (d.sample === 1 ? '' : 's');
    var line = 'Record: ' + d.record + ' across ' + n + '.';
    if (d.rate !== null) line += ' Win rate: ' + d.rate.toFixed(1) + '%.';
    if (d.roi !== null) {
      line += d.roiGames ? ' Closing moneyline ROI: ' : ' ROI: ';
      line += (d.roi > 0 ? '+' : '') + d.roi.toFixed(2) + '%' + (d.roiGames ? ' over ' + d.roiGames.toLocaleString('en-US') + ' priced games' : '') + '.';
    }
    return (d.sport + (d.kind === 'model' ? ' backtest: ' : ' trend: ') + d.label + '\n\n' + line + '\n\nMy take: ').slice(0, MAX_TEXT);
  }

  function put(key, d) {
    if (!d) return false;
    d.at = Date.now();
    try { global.localStorage.setItem(key, JSON.stringify(d)); return true; } catch (e) { return false; }
  }
  function save(d) { return put(KEY, clean(d)); }
  function saveTool(d) { return put(TOOL_KEY, cleanTool(d)); }
  function clear(what) { try { global.localStorage.removeItem(what === 'tool' ? TOOL_KEY : KEY); } catch (e) { /* storage off */ } }
  /* The saved draft as plain text, or '' when there is none, it is old or it is not ours. */
  function take(what) {
    try {
      var raw = global.localStorage.getItem(what === 'tool' ? TOOL_KEY : KEY);
      if (!raw || raw.length > 1000) { if (raw) clear(what); return ''; }
      var d = JSON.parse(raw), age = Date.now() - d.at;
      if (!(age >= 0 && age < KEEP_MS)) { clear(what); return ''; }
      var t = what === 'tool' ? toolText(d) : text(d);
      if (!t) clear(what);
      return t;
    } catch (e) { clear(what); return ''; }
  }

  global.TMRZooBridge = { fromResult: fromResult, text: text, save: save, take: take, clear: clear, toolText: toolText, saveTool: saveTool, tool: tool, place: place };

  var host = null, current = null, styled = false, slot = null;
  /* A result board can offer its own place for the button, beside Share and Lock. */
  function place(node) { slot = node; if (host) node.appendChild(host); }
  function style() {
    if (styled) return;
    styled = true;
    var css = document.createElement('style');
    css.textContent = '.tmr-zoo-bridge{margin:14px 0;text-align:center}'
      + '.tmr-zoo-bridge a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 20px;border-radius:10px;'
      + 'background:#092342;color:#fff;border:1px solid #d9a520;font:700 15px/1.2 Inter,system-ui,sans-serif;text-decoration:none;box-sizing:border-box}'
      + '.tmr-zoo-bridge a:hover,.tmr-zoo-bridge a:focus-visible{background:#123a68;color:#fff}'
      + '.tmr-zoo-bridge a:focus-visible{outline:3px solid #d9a520;outline-offset:2px}'
      + '@media(max-width:480px){.tmr-zoo-bridge a{width:100%}}';
    document.head.appendChild(css);
  }
  function button(href, keep, label) {
    style();
    var box = document.createElement('div');
    box.className = 'tmr-zoo-bridge';
    var a = document.createElement('a');
    a.href = href;
    a.textContent = label;
    a.addEventListener('click', keep);
    a.addEventListener('auxclick', keep);
    a.addEventListener('contextmenu', keep);
    box.appendChild(a);
    return box;
  }
  function build() { host = button('/root-zoo/?compose=sim', function () { save(current); }, 'Join the Game Room Debate →'); }
  /* The button for a finished backtest or trend, placed right after `after`. No button when the
     result does not hold a real record. */
  function tool(d, after) {
    d = cleanTool(d);
    if (!d || !after || !after.parentNode) return null;
    var box = button('/root-zoo/?compose=tool', function () { saveTool(d); }, 'Discuss in Root Zoo');
    after.parentNode.insertBefore(box, after.nextSibling);
    return box;
  }
  document.addEventListener('tmr:sim-result', function (e) {
    var d = (e && e.detail) || {}, next = fromResult(d);
    var anchor = d.anchor && d.anchor.parentNode ? d.anchor : null;
    current = next;
    if (!next || !anchor) { if (host) host.hidden = true; return; }
    if (!host) build();
    host.hidden = false;
    if (slot && slot.isConnected) { if (host.parentNode !== slot) slot.appendChild(host); return; }
    if (anchor.nextSibling !== host) anchor.parentNode.insertBefore(host, anchor.nextSibling);
  });
})(window);
