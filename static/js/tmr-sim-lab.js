/**
 * SIM_LAB_20261226: the What-If Lab under every game simulator result.
 *
 * Everything here is counted from our own simulated games. No outside price or
 * line is read anywhere in this file.
 *
 * Two halves: MATH (pure functions over one run payload, tested in node) and the
 * page. One run payload, home minus away for every margin:
 *   { win_prob, home, away, margin, total, runs, game_runs,
 *     joint: [[margin, total, count], ...],   every score simulation
 *     game_margin: [], game_total: [],        the detailed games, in order
 *     players: [{ key, id, side, name, pos, stats: { pts: [one per game] } }] }
 */
(function (global) {
  'use strict';

  var SPORTS = {
    nfl: { unit: 'points', script: 7, noise: { margin: 13.3, total: 13.5 },
      spread: [0.5, 1.5, 2.5, 3.5, 4.5, 6.5, 7.5, 9.5, 10.5, 13.5, 14.5, 17.5, 20.5], totalStep: 2,
      marks: [3, 7], bars: true,
      facts: [['Decided by exactly 3', 3, 3], ['Decided by exactly 7', 7, 7], ['Within one score (8 or less)', 0, 8], ['14 or more', 14, 999]] },
    nba: { unit: 'points', script: 10, noise: { margin: 14, total: 19 },
      spread: [1.5, 3.5, 5.5, 7.5, 9.5, 11.5, 13.5, 15.5, 17.5, 19.5, 21.5], totalStep: 3,
      marks: [5, 10], bars: false,
      facts: [['Within 5', 0, 5], ['6 to 10', 6, 10], ['11 to 19', 11, 19], ['20 or more', 20, 999]] },
    nhl: { unit: 'goals', script: 2, noise: { margin: 2.6, total: 2.5 },
      spread: [0.5, 1.5, 2.5, 3.5, 4.5], totalStep: 1, marks: [1], bars: true,
      facts: [['One goal games, overtime included', 1, 1], ['Two goals', 2, 2], ['Three goals', 3, 3], ['Four or more', 4, 999]] },
    mlb: { unit: 'runs', script: 3, noise: { margin: 4.5, total: 4.7 },
      spread: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5], totalStep: 1, marks: [1], bars: true,
      facts: [['One run games', 1, 1], ['Two runs', 2, 2], ['Three or four', 3, 4], ['Five or more', 5, 999]] },
  };
  // key: [long name, one unit, key thresholds, share of players worth ranking]
  var STATS = {
    pass_yards: ['passing yards', [175, 200, 225, 250, 275, 300, 350]], rush_yards: ['rushing yards', [25, 50, 75, 100, 125]],
    rec_yards: ['receiving yards', [25, 50, 75, 100, 125]], rec: ['receptions', [2, 3, 4, 5, 6, 7, 8]],
    pass_td: ['passing touchdowns', [1, 2, 3, 4]], td: ['touchdowns', [1, 2, 3]],
    pts: ['points', [10, 15, 20, 25, 30, 35, 40]], reb: ['rebounds', [4, 6, 8, 10, 12, 15]],
    ast: ['assists', [2, 4, 6, 8, 10, 12]], tpm: ['threes made', [1, 2, 3, 4, 5, 6]],
    g: ['goals', [1, 2, 3]], a: ['assists', [1, 2, 3]], shots: ['shots on goal', [1, 2, 3, 4, 5, 6]], saves: ['saves', [20, 25, 30, 35, 40]],
    ks: ['strikeouts', [3, 4, 5, 6, 7, 8, 9, 10]], outs: ['outs recorded', [9, 12, 15, 18, 21]], er: ['earned runs', [1, 2, 3, 4, 5]],
    h: ['hits', [1, 2, 3]], hr: ['home runs', [1, 2]], tb: ['total bases', [1, 2, 3, 4, 5]], rbi: ['runs batted in', [1, 2, 3]], r: ['runs', [1, 2, 3]], so: ['strikeouts', [1, 2, 3]],
  };
  var NHL_PTS = [1, 2, 3];
  var RANKED = { nfl: ['pass_yards', 'rush_yards', 'rec_yards'], nba: ['pts', 'reb', 'ast'], nhl: ['pts', 'shots', 'saves'], mlb: ['ks', 'outs', 'er', 'h', 'tb', 'rbi', 'r'] };

  /* ------------------------------------------------------------------ math */

  function mean(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return a.length ? s / a.length : 0; }
  function variance(a) { var m = mean(a), s = 0; for (var i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m); return a.length > 1 ? s / (a.length - 1) : 0; }
  function cells(run) { var n = 0; run.joint.forEach(function (c) { n += c[2]; }); return n; }
  function shareOf(run, test) { var n = 0, k = 0; run.joint.forEach(function (c) { n += c[2]; if (test(c[0], c[1])) k += c[2]; }); return n ? k / n : 0; }
  function counts(run, i) {
    var m = {};
    run.joint.forEach(function (c) { m[c[i]] = (m[c[i]] || 0) + c[2]; });
    return Object.keys(m).map(function (k) { return [Number(k), m[k]]; }).sort(function (a, b) { return a[0] - b[0]; });
  }
  function quantile(run, i, q) {
    var list = counts(run, i), n = cells(run), seen = 0;
    for (var k = 0; k < list.length; k++) { seen += list[k][1]; if (seen >= q * n) return list[k][0]; }
    return list.length ? list[list.length - 1][0] : 0;
  }
  /** Share of simulated games this side wins outright. */
  function winShare(run, side) { return shareOf(run, function (m) { return side === 'home' ? m > 0 : m < 0; }); }
  /** side at `line` (home -3.5 is cover(run,'home',-3.5)); ties with the line are left out. */
  function cover(run, side, line) {
    var win = 0, lose = 0;
    run.joint.forEach(function (c) { var v = (side === 'home' ? c[0] : -c[0]) + line; if (v > 0) win += c[2]; else if (v < 0) lose += c[2]; });
    return win + lose ? win / (win + lose) : 0;
  }
  function over(run, line) {
    var win = 0, lose = 0;
    run.joint.forEach(function (c) { if (c[1] > line) win += c[2]; else if (c[1] < line) lose += c[2]; });
    return win + lose ? win / (win + lose) : 0;
  }
  /** The American price at which a chance p breaks even. */
  function fair(p) {
    if (!(p > 0.0005) || !(p < 0.9995)) return null;
    return p >= 0.5 ? -Math.round(100 * p / (1 - p)) : Math.round(100 * (1 - p) / p);
  }
  function spreadLines(sport, run, side) {
    var ks = SPORTS[sport].spread, all = [];
    ks.forEach(function (k) { all.push(-k, k); });
    all.sort(function (a, b) { return a - b; });
    var mid = -(side === 'home' ? 1 : -1) * quantile(run, 0, 0.5);
    return nearest(all, mid, 9).filter(function (l) { var p = cover(run, side, l); return p > 0.01 && p < 0.99; });
  }
  function totalLines(sport, run) {
    var mid = Math.floor(quantile(run, 1, 0.5)) + 0.5, step = SPORTS[sport].totalStep, all = [];
    for (var i = -4; i <= 4; i++) if (mid + i * step > 0) all.push(mid + i * step);
    return all.filter(function (l) { var p = over(run, l); return p > 0.01 && p < 0.99; });
  }
  function nearest(list, mid, n) {
    var i = 0;
    while (i < list.length - 1 && Math.abs(list[i + 1] - mid) < Math.abs(list[i] - mid)) i++;
    var from = Math.max(0, Math.min(i - (n >> 1), list.length - n));
    return list.slice(from, from + n);
  }

  function atLeast(values, x) { var k = 0; for (var i = 0; i < values.length; i++) if (values[i] >= x) k++; return values.length ? k / values.length : 0; }
  function se(p, n) { return n ? Math.sqrt(Math.max(p * (1 - p), 0.25 / n) / n) : 0; }
  function thresholds(sport, stat, values) {
    var list = (sport === 'nhl' && stat === 'pts' ? NHL_PTS : STATS[stat][1]).filter(function (x) { var p = atLeast(values, x); return p >= 0.01 && p <= 0.995; });
    return list.length ? list : [Math.max(1, Math.round(mean(values)))];
  }
  function playerOf(run, key) { return run.players.filter(function (p) { return p.key === key; })[0] || null; }

  /** Up to three players whose average moved by clearly more than the draw moves it. */
  function playerDeltas(sport, base, scen, limit) {
    var rows = [];
    base.players.forEach(function (b) {
      var s = playerOf(scen, b.key), best = null;
      if (!s) return;
      RANKED[sport].forEach(function (stat) {
        var x = b.stats[stat], y = s.stats[stat];
        if (!x || !y) return;
        var d = mean(y) - mean(x), e = Math.sqrt(variance(x) / x.length + variance(y) / y.length);
        var z = e > 0 ? Math.abs(d) / e : 0;
        if (z >= 3 && (!best || z > best.z)) best = { key: b.key, name: b.name, side: b.side, stat: stat, base: mean(x), scenario: mean(y), delta: d, z: z };
      });
      if (best) rows.push(best);
    });
    rows.sort(function (a, b) { return b.z - a.z; });
    return rows.slice(0, limit || 3);
  }

  /** What players do when one side wins by `by` or more, against the rest of the games. */
  function script(sport, run, side, by, limit) {
    var inside = [], outside = [];
    run.game_margin.forEach(function (m, i) { ((side === 'home' ? m : -m) >= by ? inside : outside).push(i); });
    var out = { n: inside.length, games: run.game_margin.length, share: shareOf(run, function (m) { return (side === 'home' ? m : -m) >= by; }), rows: [] };
    if (inside.length < 25 || outside.length < 25) return out;
    var pick = function (v, idx) { return idx.map(function (i) { return v[i]; }); };
    run.players.forEach(function (p) {
      var best = null;
      Object.keys(p.stats).forEach(function (stat) {
        if (RANKED[sport].indexOf(stat) < 0) return;
        var a = pick(p.stats[stat], inside), b = pick(p.stats[stat], outside);
        var d = mean(a) - mean(b), e = Math.sqrt(variance(a) / a.length + variance(b) / b.length), z = e > 0 ? Math.abs(d) / e : 0;
        if (Math.abs(d) >= (/yards/.test(stat) ? 2 : 0.05) && z >= 3 && (!best || z > best.z)) best = { key: p.key, name: p.name, side: p.side, stat: stat, inside: mean(a), outside: mean(b), delta: d, z: z };
      });
      if (best) out.rows.push(best);
    });
    out.rows.sort(function (a, b) { return b.z - a.z; });
    out.rows = out.rows.slice(0, limit || 3);
    return out;
  }

  /**
   * legs: {type:'win',side} {type:'spread',side,line} {type:'over'|'under',line} {type:'player',key,stat,min}.
   * Team legs alone use every score simulation. A player leg needs the detailed
   * games, and then every leg is counted in those same games.
   */
  function combo(run, legs) {
    var byGame = legs.some(function (l) { return l.type === 'player'; });
    var hits = legs.map(function (l) {
      if (l.type === 'player') { var p = playerOf(run, l.key), v = p && p.stats[l.stat]; return v ? function (m, t, i) { return v[i] >= l.min; } : null; }
      if (l.type === 'over') return function (m, t) { return t > l.line; };
      if (l.type === 'under') return function (m, t) { return t < l.line; };
      return function (m) { return (l.side === 'home' ? m : -m) + (l.type === 'spread' ? l.line : 0) > 0; };
    });
    if (hits.some(function (h) { return !h; })) return null;
    var n = 0, all = 0, each = legs.map(function () { return 0; });
    var add = function (m, t, w, i) {
      var ok = true;
      n += w;
      hits.forEach(function (h, k) { if (h(m, t, i)) each[k] += w; else ok = false; });
      if (ok) all += w;
    };
    if (byGame) run.game_margin.forEach(function (m, i) { add(m, run.game_total[i], 1, i); });
    else run.joint.forEach(function (c) { add(c[0], c[1], c[2]); });
    var probs = each.map(function (k) { return k / n; }), naive = probs.reduce(function (a, b) { return a * b; }, 1), joint = all / n;
    return { n: n, hits: all, legs: probs, joint: joint, naive: naive, ratio: naive > 0 ? joint / naive : null, se: se(joint, n), byGame: byGame };
  }

  /** Is a headline change bigger than two draws of the same game would show? */
  function beyondNoise(sport, field, base, scen, runs) {
    var n = Math.max(1, runs), d = Math.abs(scen[field] - base[field]);
    if (field === 'win_prob') return d > 2 * Math.sqrt((base.win_prob * (1 - base.win_prob) + scen.win_prob * (1 - scen.win_prob)) / n);
    var sd = SPORTS[sport].noise[field] || SPORTS[sport].noise.margin * 0.75;
    return d > 2 * sd * Math.sqrt(2 / n);
  }

  var MATH = { mean: mean, variance: variance, counts: counts, quantile: quantile, winShare: winShare, cover: cover, over: over, fair: fair,
    spreadLines: spreadLines, totalLines: totalLines, atLeast: atLeast, thresholds: thresholds, playerDeltas: playerDeltas, script: script, combo: combo,
    beyondNoise: beyondNoise, shareOf: shareOf, SPORTS: SPORTS, STATS: STATS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = MATH; return; }

  /* --------------------------------------------------------------- helpers */

  var doc = global.document, SVG = 'http://www.w3.org/2000/svg', uid = 0;
  function el(tag, cls, text) { var n = doc.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function add(parent) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]); return parent; }
  function svg(tag, attrs, text) { var n = doc.createElementNS(SVG, tag); Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); }); if (text != null) n.textContent = text; return n; }
  function pct(p, d) { return (p * 100).toFixed(d == null ? 1 : d) + '%'; }
  function signed(v, d) { var s = Number(v).toFixed(d == null ? 1 : d); if (Number(s) === 0) return (0).toFixed(d == null ? 1 : d); return v > 0 ? '+' + s : s; }
  function line(v) { return v > 0 ? '+' + v : String(v); }
  /** A price from a few hundred games means nothing at the far ends, so none is shown there. */
  function price(p) { var f = p < 0.02 || p > 0.98 ? null : fair(p); return f == null ? 'n/a' : (f > 0 ? '+' + f : String(f)); }
  function share(p) { return p > 0 && p < 0.001 ? 'under 0.1%' : pct(p); }
  function avg(stat, v) { var s = v.toFixed(/yards/.test(stat) ? 0 : v < 10 ? 2 : 1); return Number(s) === 0 ? '0' : s; }
  function button(text, cls, fn) { var b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function select(label, options, value, fn) {
    var wrap = el('label', 'tsl-f'), s = el('select');
    add(wrap, el('span', 'tsl-l', label), s);
    fill(s, options, value);
    s.addEventListener('change', function () { fn(s.value, s); });
    wrap.select = s;
    return wrap;
  }
  function fill(s, options, value) {
    s.textContent = '';
    options.forEach(function (o) {
      if (o.group) { var g = el('optgroup'); g.label = o.group; o.options.forEach(function (x) { g.appendChild(option(x, value)); }); s.appendChild(g); } else s.appendChild(option(o, value));
    });
  }
  function option(o, value) { var n = el('option', '', o.label); n.value = o.value; if (String(o.value) === String(value)) n.selected = true; return n; }
  function table(caption, head, rows) {
    var box = el('div', 'tsl-scroll'), t = el('table', 'tsl-t'), h = el('tr'), body = el('tbody');
    add(t, el('caption', 'tsl-sr', caption));
    head.forEach(function (x, i) { var c = el('th', i ? 'num' : '', x); c.scope = 'col'; h.appendChild(c); });
    add(t, add(el('thead'), h), body);
    rows.forEach(function (r) {
      var tr = el('tr', r.cls || '');
      (r.cells || r).forEach(function (x, i) {
        var c = el(i ? 'td' : 'th', i ? 'num' : '');
        if (!i) c.scope = 'row';
        if (x && x.nodeType) c.appendChild(x); else c.textContent = x;
        tr.appendChild(c);
      });
      body.appendChild(tr);
    });
    return add(box, t);
  }
  function details(summary, node) { var d = el('details', 'tsl-d'); return add(d, el('summary', '', summary), node); }
  function legend(items) {
    var box = el('div', 'tsl-leg');
    items.forEach(function (i) { add(box, add(el('span'), el('i', i.cls), doc.createTextNode(i.text))); });
    return box;
  }
  function token() { try { return (global.api && global.api.token) || null; } catch (e) { return null; } }
  function store(key, value) { try { if (value === undefined) return global.localStorage.getItem(key); global.localStorage.setItem(key, value); } catch (e) { /* private mode */ } return null; }

  /** GET the lab. One more try when every slot is busy, then a plain message. */
  function ask(url, again) {
    var ctl = global.AbortController ? new global.AbortController() : null, headers = { Accept: 'application/json' }, tok = token();
    if (tok) headers.Authorization = 'Bearer ' + tok;
    var timer = global.setTimeout(function () { if (ctl) ctl.abort(); }, 25000);
    return fetch(url, ctl ? { headers: headers, signal: ctl.signal } : { headers: headers }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (body) {
        global.clearTimeout(timer);
        if (r.ok) return body;
        if (body.error === 'sim_busy' && !again) return new Promise(function (go) { global.setTimeout(go, 1500); }).then(function () { return ask(url, true); });
        var e = new Error(body.message || 'The scenario could not be run. Please try again.');
        e.code = body.error || 'failed';
        throw e;
      });
    }, function () {
      global.clearTimeout(timer);
      throw new Error('That did not come back in time. Please try again.');
    });
  }
  function apiRoot() {
    var h = global.location.hostname;
    return (global.TMR_SIM_API_HOST || (h === 'localhost' || h === '127.0.0.1' ? 'http://localhost:3000' : 'https://api.trustmyrecord.com')) + '/api';
  }
  function isPro(sport) {
    var tok = token();
    if (!tok) return Promise.resolve(false);
    return fetch(apiRoot() + '/simulator-runs/status?sim=' + sport, { headers: { Authorization: 'Bearer ' + tok }, cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (s) { return !!s && s.unlimited === true; }, function () { return false; });
  }
  function premiumLink(text, cls) {
    var a = el('a', cls, text);
    a.href = '/premium/?entry=sim_lab&return_to=' + encodeURIComponent(global.location.pathname);
    return a;
  }

  /* ---------------------------------------------------------------- charts */

  /** Draws at the width it is given and again whenever that width changes. */
  function responsive(host, draw) {
    var last = 0;
    var paint = function () { var w = Math.floor(host.clientWidth); if (w > 60 && Math.abs(w - last) > 1) { last = w; draw(w); } };
    host.redraw = function () { last = 0; paint(); };
    if (global.ResizeObserver) new global.ResizeObserver(function () { global.requestAnimationFrame(paint); }).observe(host); else global.addEventListener('resize', paint);
    global.setTimeout(paint, 0);
  }
  /** Pointer and arrow keys share one tooltip. at(i) gives {x, y, rows:[title, ...lines]}. */
  var shown = null;
  function hover(host, s, n, indexAt, at, label) {
    if (!hover.on) { hover.on = true; global.document.addEventListener('pointerdown', function (e) { if (shown && !shown.svg.contains(e.target)) shown.hide(); }); }
    var tip = el('div', 'tsl-tip'), guide = s.querySelector('.tsl-guide'), now = -1;
    tip.hidden = true;
    host.appendChild(tip);
    s.setAttribute('tabindex', '0'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', label);
    var show = function (i) {
      if (i < 0 || i >= n) return;
      now = i;
      var p = at(i);
      tip.textContent = '';
      p.rows.forEach(function (r, k) { tip.appendChild(el(k ? 'span' : 'b', '', r)); });
      tip.hidden = false;
      shown = { svg: s, hide: hide };
      guide.setAttribute('x1', p.x); guide.setAttribute('x2', p.x); guide.style.opacity = 1;
      var w = tip.offsetWidth, left = p.x + 12;
      if (left + w > host.clientWidth) left = p.x - w - 12;
      tip.style.left = Math.max(0, left) + 'px';
      tip.style.top = Math.max(0, Math.min(p.y, s.clientHeight - tip.offsetHeight)) + 'px';
    };
    var hide = function () { tip.hidden = true; guide.style.opacity = 0; };
    s.addEventListener('pointermove', function (e) { show(indexAt(e.clientX - s.getBoundingClientRect().left)); });
    s.addEventListener('pointerdown', function (e) { show(indexAt(e.clientX - s.getBoundingClientRect().left)); });
    // A finger lifting also fires pointerleave: after a tap the numbers stay until the next tap elsewhere.
    s.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') hide(); });
    s.addEventListener('blur', hide);
    s.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show(Math.max(0, Math.min(n - 1, now < 0 ? n >> 1 : now + (e.key === 'ArrowRight' ? 1 : -1)))); }
      if (e.key === 'Escape') hide();
    });
  }
  function bar(x, y, w, h) {
    var r = Math.min(4, w / 2, h);
    return 'M' + x + ',' + (y + h) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y + h) + 'Z';
  }

  function histogram(sport, base, scen, teams) {
    var cfg = SPORTS[sport], host = el('div', 'tsl-chart');
    var toMap = function (run) { var m = {}, n = cells(run); counts(run, 0).forEach(function (c) { m[c[0]] = c[1] / n; }); return m; };
    var b = toMap(base), s = scen && toMap(scen);
    var reach = 0;
    [base, scen].forEach(function (r) { if (r) reach = Math.max(reach, -quantile(r, 0, 0.005), quantile(r, 0, 0.995)); });
    reach = Math.max(4, Math.round(reach));
    var sum = function (m, from, to) { var t = 0; for (var i = from; i <= to; i++) t += m[i] || 0; return t; };
    responsive(host, function (W) {
      host.textContent = '';
      // Basketball margins are spread over about 80 values, too fine for a phone.
      var step = (W - 20) / (2 * reach + 1) < 7 && sport !== 'nhl' && sport !== 'mlb' ? 2 : 1;
      // Bins mirror around zero, so 3 and minus 3 always sit in matching bars. Zero keeps its own bar.
      var half = Math.ceil(reach / step), bins = [];
      for (var i = -half; i <= half; i++) bins.push(i === 0 ? [0, 0] : i > 0 ? [(i - 1) * step + 1, i * step] : [i * step, (i + 1) * step - 1]);
      var hasTie = (b[0] || 0) + ((s && s[0]) || 0) > 0;
      if (!hasTie) bins.splice(half, 1);
      var H = W < 520 ? 250 : 300, L = 8, R = 8, T = 44, B = 40, slot = (W - L - R) / bins.length, gap = slot > 6 ? 2 : 1;
      var val = function (m) { return bins.map(function (x) { return sum(m, x[0], x[1]); }); };
      var bv = val(b), sv = s && val(s), top = Math.max.apply(null, bv.concat(sv || [])) * 1.12;
      var y = function (v) { return T + (H - T - B) * (1 - v / top); }, x = function (i) { return L + i * slot; };
      var g = svg('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H }), zero = hasTie ? x(half) + slot / 2 : x(half);
      var homeWins = Math.round(100 * winShare(base, 'home')), awayWins = hasTie ? Math.round(100 * winShare(base, 'away')) : 100 - homeWins;
      g.appendChild(svg('line', { x1: L, x2: W - R, y1: H - B, y2: H - B, class: 'tsl-axis' }));
      g.appendChild(svg('line', { x1: zero, x2: zero, y1: T - 14, y2: H - B, class: 'tsl-zero' }));
      g.appendChild(svg('text', { x: zero - 8, y: T - 26, 'text-anchor': 'end', class: 'tsl-side' }, teams.away.abbr + ' wins ' + awayWins + '%'));
      g.appendChild(svg('text', { x: zero + 8, y: T - 26, class: 'tsl-side' }, teams.home.abbr + ' wins ' + homeWins + '%'));
      var isKey = function (bin) { return cfg.bars && cfg.marks.some(function (k) { return (k >= bin[0] && k <= bin[1]) || (-k >= bin[0] && -k <= bin[1]); }); };
      bins.forEach(function (bin, i) {
        if (bv[i] > 0) g.appendChild(svg('path', { d: bar(x(i) + gap / 2, y(bv[i]), Math.max(1, slot - gap), H - B - y(bv[i])), class: 'tsl-bar' + (isKey(bin) || !cfg.bars ? ' key' : '') }));
      });
      if (sv) {
        var d = 'M' + x(0) + ',' + (H - B);
        sv.forEach(function (v, i) { d += 'V' + y(v) + 'H' + x(i + 1); });
        g.appendChild(svg('path', { d: d + 'V' + (H - B), class: 'tsl-step' }));
      }
      if (cfg.bars) bins.forEach(function (bin, i) {
        if (!isKey(bin)) return;
        // On a phone the bars are thinner than their labels: grow each label away from the middle line.
        var away = bin[1] < 0, tight = slot < 34 && bin[0] !== 0;
        g.appendChild(svg('text', { x: tight ? (away ? x(i + 1) - 3 : x(i) + 3) : x(i) + slot / 2, y: y(Math.max(bv[i], sv ? sv[i] : 0)) - 6, 'text-anchor': tight ? (away ? 'end' : 'start') : 'middle', class: 'tsl-val' }, pct(bv[i], W < 520 ? 0 : 1)));
      });
      var every = sport === 'nfl' ? 7 : sport === 'nba' ? (W < 520 ? 10 : 5) : slot < 18 ? 2 : 1, places = {};
      for (var k = every; k <= reach; k += every) { places[k] = 1; places[-k] = 1; }
      if (sport === 'nfl' && W >= 520) { places[3] = 1; places[-3] = 1; }
      Object.keys(places).map(Number).forEach(function (m) {
        var i = bins.findIndex(function (z) { return m >= z[0] && m <= z[1]; });
        if (i < 0) return;
        g.appendChild(svg('text', { x: x(i) + slot / 2, y: H - B + 16, 'text-anchor': 'middle', class: 'tsl-tick' }, String(Math.abs(m))));
        if (!cfg.bars && cfg.marks.indexOf(Math.abs(m)) >= 0) g.appendChild(svg('line', { x1: m > 0 ? x(i + 1) : x(i), x2: m > 0 ? x(i + 1) : x(i), y1: T, y2: H - B, class: 'tsl-mark' }));
      });
      g.appendChild(svg('text', { x: W / 2, y: H - 6, 'text-anchor': 'middle', class: 'tsl-tick' }, 'Winning margin in ' + cfg.unit));
      g.appendChild(svg('line', { x1: 0, x2: 0, y1: T - 14, y2: H - B, class: 'tsl-guide' }));
      host.appendChild(g);
      hover(host, g, bins.length, function (px) { return Math.max(0, Math.min(bins.length - 1, Math.floor((px - L) / slot))); }, function (i) {
        var z = bins[i], lo = Math.min(Math.abs(z[0]), Math.abs(z[1])), hi = Math.max(Math.abs(z[0]), Math.abs(z[1]));
        var rows = [hi === 0 ? 'Tie' : (z[1] > 0 ? teams.home.abbr : teams.away.abbr) + ' by ' + (lo === hi ? hi : lo + ' to ' + hi), 'Base ' + share(bv[i])];
        if (sv) rows.push('What-If ' + share(sv[i]));
        return { x: x(i) + slot / 2, y: T, rows: rows };
      }, 'Winning margins in ' + base.runs.toLocaleString('en-US') + ' simulated games. The numbers are in the table below.');
    });
    host.outside = shareOf(base, function (m) { return Math.abs(m) > reach; });
    return host;
  }

  /** series: [{cls, name, points: [[x, p]]}], p from 0 to 1; marks: x values with a labelled dot on the first series. */
  function curve(opts) {
    var host = el('div', 'tsl-chart');
    responsive(host, function (W) {
      host.textContent = '';
      var H = W < 520 ? 230 : 270, L = 40, R = 20, T = 22, B = 40, xs = opts.series[0].points.map(function (p) { return p[0]; });
      opts.series.forEach(function (s) { s.points.forEach(function (p) { if (xs.indexOf(p[0]) < 0) xs.push(p[0]); }); });
      xs.sort(function (a, b) { return a - b; });
      var lo = xs[0], hi = xs[xs.length - 1];
      var x = function (v) { return L + (W - L - R) * (hi === lo ? 0.5 : (v - lo) / (hi - lo)); }, y = function (p) { return T + (H - T - B) * (1 - p); };
      var g = svg('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H });
      [0, 0.25, 0.5, 0.75, 1].forEach(function (p) {
        g.appendChild(svg('line', { x1: L, x2: W - R, y1: y(p), y2: y(p), class: p ? 'tsl-grid' : 'tsl-axis' }));
        g.appendChild(svg('text', { x: L - 6, y: y(p) + 4, 'text-anchor': 'end', class: 'tsl-tick' }, pct(p, 0)));
      });
      opts.series.forEach(function (s) {
        g.appendChild(svg('path', { d: s.points.map(function (p, i) { return (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ',' + y(p[1]).toFixed(1); }).join(''), class: 'tsl-line ' + s.cls }));
      });
      var used = -99, first = {};
      opts.series[0].points.forEach(function (p) { first[p[0]] = p[1]; });
      opts.marks.forEach(function (m) {
        opts.series.forEach(function (s) {
          var p = s.points.filter(function (q) { return q[0] === m; })[0];
          if (p) g.appendChild(svg('circle', { cx: x(m), cy: y(p[1]), r: 4.5, class: 'tsl-dot ' + s.cls }));
        });
        if (x(m) - used < 38) return;
        used = x(m);
        g.appendChild(svg('text', { x: x(m), y: H - B + 16, 'text-anchor': 'middle', class: 'tsl-tick' }, opts.fmt(m)));
        // One number per dot, and only while a single line is drawn: two lines are read from the tooltip and table.
        if (opts.series.length === 1 && first[m] != null) g.appendChild(svg('text', { x: x(m) + 7, y: y(first[m]) - 8, 'text-anchor': x(m) > W - 60 ? 'end' : 'start', class: 'tsl-val' }, pct(first[m], 0)));
      });
      g.appendChild(svg('text', { x: L + (W - L - R) / 2, y: H - 6, 'text-anchor': 'middle', class: 'tsl-tick' }, opts.axis));
      g.appendChild(svg('line', { x1: 0, x2: 0, y1: T, y2: H - B, class: 'tsl-guide' }));
      host.appendChild(g);
      hover(host, g, xs.length, function (px) {
        var best = 0;
        xs.forEach(function (v, i) { if (Math.abs(x(v) - px) < Math.abs(x(xs[best]) - px)) best = i; });
        return best;
      }, function (i) {
        var rows = [opts.tip(xs[i])];
        opts.series.forEach(function (s) { var p = s.points.filter(function (q) { return q[0] === xs[i]; })[0]; if (p) rows.push(s.name + ' ' + share(p[1])); });
        return { x: x(xs[i]), y: T, rows: rows };
      }, opts.label);
    });
    return host;
  }

  /* -------------------------------------------------------------- the panel */

  /**
   * adapter: { sport, teams, levers(): Promise<levers>, base(): Promise<run>, scenario(state): Promise<{pro, base, scenario}>, local }
   * levers: { sides: { away, home: { sit: [{id,name,meta}], back: [], minutes: [], starters: [], starter, label } },
   *           weather: [{ key, label, options }] | null, notes: [text], neutral, start: state }
   */
  /** Straight after the box score of the game above it; at the end of the result when there is none. */
  function place(result, node) {
    var spot = result.querySelector('[data-lab-after]');
    if (spot) spot.parentNode.insertBefore(node, spot.nextSibling); else result.appendChild(node);
  }

  function mount(host, adapter) {
    var sport = adapter.sport, teams = adapter.teams, id = 'tsl' + (++uid);
    var root = el('section', 'tsl');
    root.setAttribute('aria-labelledby', id);
    var h = el('h3', 'tsl-h', 'What-If Lab'), tag = el('span', 'tsl-tag', 'Premium'), layer = el('span', 'tsl-tag tsl-layer', '10,000-Game Average');
    h.id = id;
    var levers = el('div', 'tsl-levers'), status = el('div', 'tsl-status'), result = el('div', 'tsl-result'), more = el('div', 'tsl-more');
    status.setAttribute('role', 'status');
    add(root, add(el('div', 'tsl-top'), h, layer, tag),
      el('p', 'tsl-p', 'Change who plays or where, then see how the average of the simulated games moves.'),
      levers, status, result, more);
    if (host.classList.contains('tsl-host')) host.appendChild(root); else place(host, root);

    var state = null, start = '', info = null, pro = false, base = null, scen = null, busy = false, gone = 'tmr_lab_preview_' + sport;
    var spent = function () { return Date.now() - Number(store(gone) || 0) < 864e5; };

    function chip(text, kind, off) {
      var c = el('span', 'tsl-chip ' + kind);
      var x = button('×', '', off);
      x.setAttribute('aria-label', 'Undo: ' + text);
      return add(c, el('span', '', text), x);
    }
    function drawLevers() {
      levers.textContent = '';
      if (!info || !state) return;
      var grid = el('div', 'tsl-grid2');
      ['away', 'home'].forEach(function (side) {
        var s = info.sides[side], box = el('fieldset', 'tsl-team'), chips = el('div', 'tsl-chips');
        add(box, el('legend', '', teams[side].name));
        var name = function (list, pid) { var p = list.filter(function (q) { return q.id === pid; })[0]; return p ? p.name : 'Player'; };
        var limit = (info.shared ? state.out.away.length + state.out.home.length : state.out[side].length) >= info.max;
        var free = s.sit.filter(function (p) { return state.out[side].indexOf(p.id) < 0; });
        if (s.sit.length) {
          var sit = select(info.sitLabel, [{ value: '', label: limit ? 'Limit of ' + info.max + ' reached' : 'Choose a player' }].concat(free.map(function (p) { return { value: p.id, label: p.name + (p.meta ? ' (' + p.meta + ')' : '') }; })), '', function (v) {
            if (!v) return;
            state.out[side].push(v); delete state.mins[side][v]; drawLevers(); refocus(side, 0);
          });
          sit.select.disabled = limit;
          add(box, sit);
        }
        var hurt = s.back.filter(function (p) { return state.back[side].indexOf(p.id) < 0; });
        if (hurt.length) add(box, select('Bring back an injured player', [{ value: '', label: 'Choose a player' }].concat(hurt.map(function (p) { return { value: p.id, label: p.name + (p.meta ? ' (' + p.meta + ')' : '') }; })), '', function (v) {
          if (v) { state.back[side].push(v); drawLevers(); }
        }));
        if (s.minutes.length) {
          var who = '', row = el('div', 'tsl-row'), cap = el('input');
          cap.type = 'number'; cap.min = 1; cap.max = 48; cap.inputMode = 'numeric'; cap.placeholder = 'Min'; cap.setAttribute('aria-label', 'Minutes limit for ' + teams[side].abbr);
          var pick = select('Limit minutes', [{ value: '', label: 'Choose a player' }].concat(s.minutes.filter(function (p) { return state.out[side].indexOf(p.id) < 0; }).map(function (p) { return { value: p.id, label: p.name + ' (' + p.meta + ')' }; })), '', function (v) { who = v; });
          add(box, add(row, pick, cap, button('Add', 'tsl-b', function () {
            var m = Math.round(Number(cap.value));
            if (!who || !(m >= 1 && m <= 48)) { say('Pick a player and a limit from 1 to 48 minutes.', true); return; }
            state.mins[side][who] = m; say(''); drawLevers();
          })));
        }
        if (s.starters.length > 1) add(box, select(s.label, s.starters.map(function (p) { return { value: p.id, label: p.name + (p.meta ? ' (' + p.meta + ')' : '') }; }), state.starter[side], function (v) { state.starter[side] = v; }));
        state.out[side].forEach(function (p) { add(chips, chip(name(s.sit, p) + ' sits', 'out', function () { state.out[side].splice(state.out[side].indexOf(p), 1); drawLevers(); })); });
        state.back[side].forEach(function (p) { add(chips, chip(name(s.back, p) + ' plays', 'in', function () { state.back[side].splice(state.back[side].indexOf(p), 1); drawLevers(); })); });
        Object.keys(state.mins[side]).forEach(function (p) { add(chips, chip(name(s.minutes, p) + ' ' + state.mins[side][p] + ' min limit', 'cap', function () { delete state.mins[side][p]; drawLevers(); })); });
        if (chips.childNodes.length) add(box, chips);
        add(grid, box);
      });
      add(levers, grid);
      if (info.weather) {
        var row = el('div', 'tsl-wx');
        info.weather.forEach(function (w) { add(row, select(w.label, w.options, state.wx[w.key] == null ? '' : state.wx[w.key], function (v) { if (v === '') delete state.wx[w.key]; else state.wx[w.key] = v; })); });
        add(levers, row);
      }
      info.notes.forEach(function (n) { add(levers, el('p', 'tsl-note', n)); });
      var foot = el('div', 'tsl-foot'), check = el('label', 'tsl-check'), box = el('input');
      box.type = 'checkbox'; box.checked = state.neutral;
      box.addEventListener('change', function () { state.neutral = box.checked; });
      add(foot, add(check, box, el('span', '', 'Neutral site')));
      var go = button(pro ? 'Run my scenario' : spent() ? 'Get Premium to run more' : 'Run one free preview', 'tsl-go', run);
      go.disabled = busy;
      add(foot, button('Reset', 'tsl-b', function () { state = JSON.parse(start); scen = null; say(''); drawLevers(); drawResult(); drawMore(); }), go);
      add(levers, foot);
    }
    function refocus(side, i) { var f = levers.querySelectorAll('.tsl-team')[side === 'away' ? 0 : 1], s = f && f.querySelectorAll('select')[i]; if (s) s.focus(); }
    function say(text, bad) { status.textContent = text; status.className = 'tsl-status' + (bad ? ' bad' : ''); }

    function run() {
      if (busy) return;
      if (JSON.stringify(state) === start) { say('Change something first, then run the scenario.', true); return; }
      if (!pro && spent()) { global.location.href = premiumLink('', '').href; return; }
      busy = true; say('Replaying the game with your changes'); drawLevers();
      root.setAttribute('aria-busy', 'true');
      var asked = JSON.parse(JSON.stringify(state));
      // Two frames first, so the message is on screen before a browser side replay starts.
      new Promise(function (go) { global.requestAnimationFrame(function () { global.setTimeout(go, 30); }); }).then(function () { return adapter.scenario(asked, pro); }).then(function (r) {
        base = r.base; scen = r.scenario;
        if (!r.pro) store(gone, String(Date.now()));
        if (r.pro && !pro) pro = true;
        busy = false; say('Your scenario is ready.'); drawResult(); drawLevers(); drawMore();
        track('sim_lab_scenario');
      }).catch(function (e) {
        busy = false;
        if (e.code === 'premium_required') { store(gone, String(Date.now())); say('You have used the free preview for this simulator. Premium runs as many scenarios as you like.', true); } else say(e.message || 'The scenario could not be run. Please try again.', true);
        drawLevers();
      }).then(function () { root.removeAttribute('aria-busy'); });
    }
    function track(name) { try { if (global.TMRAnalytics && global.TMRAnalytics.track) global.TMRAnalytics.track(name, { simulation_type: sport + '_game', premium: pro }); } catch (e) { /* optional */ } }

    function drawResult() {
      result.textContent = '';
      if (!scen) return;
      var runs = base.runs || adapter.runs || 10000, any = false;
      var row = function (label, field, show, diff) {
        var real = beyondNoise(sport, field, base, scen, runs);
        if (real) any = true;
        return { cls: real ? '' : 'flat', cells: [label, show(base[field]), show(scen[field]), diff(scen[field] - base[field])] };
      };
      var one = function (v) { return Number(v).toFixed(1); }, ds = function (v) { return signed(v, 1); };
      var lead = function (m) { return Math.abs(m) < 0.05 ? 'Even' : (m > 0 ? teams.home.abbr : teams.away.abbr) + ' by ' + Math.abs(m).toFixed(1); };
      var winRow = function (side) {
        var r = row(teams[side].abbr + ' win probability', 'win_prob', function (p) { return pct(side === 'home' ? p : 1 - p); }, function (d) { return signed((side === 'home' ? d : -d) * 100, 1) + '%'; });
        r.cls += ' top';
        return r;
      };
      var rows = [winRow(base.win_prob >= 0.5 ? 'home' : 'away'), row('Margin', 'margin', lead, ds), row('Total', 'total', one, ds), row(teams.away.abbr + ' ' + SPORTS[sport].unit, 'away', one, ds), row(teams.home.abbr + ' ' + SPORTS[sport].unit, 'home', one, ds)];
      add(result, el('h4', 'tsl-h4', 'Base projection vs. your What-If scenario'), table('Base projection against your scenario', ['', 'Base', 'What-If', 'Change'], rows));
      var small = rows.some(function (r) { return /flat/.test(r.cls); });
      add(result, el('p', 'tsl-note', !any ? 'Nothing here moved by more than two replays of the same game would differ on their own. Read this scenario as no real change.'
        : 'Each side of this table is ' + runs.toLocaleString('en-US') + ' simulated games.' + (small ? ' Changes shown in gray are too small to tell apart from chance.' : '')));
      if (base.players && scen.players) {
        var d = playerDeltas(sport, base, scen, 3), back = scen.players.filter(function (p) { return !playerOf(base, p.key); });
        add(result, el('h4', 'tsl-h4', 'Biggest player changes'));
        var list = d.map(function (r) { return [r.name + ' (' + teams[r.side].abbr + ') ' + STATS[r.stat][0], avg(r.stat, r.base), avg(r.stat, r.scenario), signed(r.delta, /yards/.test(r.stat) ? 0 : r.base < 10 ? 2 : 1)]; });
        if (list.length) add(result, table('Biggest player changes', ['Average per game', 'Base', 'What-If', 'Change'], list));
        else add(result, el('p', 'tsl-note', 'No player average moved by more than chance in the detailed games.'));
        state.back.away.concat(state.back.home).forEach(function (pid) {
          var p = back.filter(function (q) { return q.id === pid; })[0], stat = p && RANKED[sport].filter(function (k) { return p.stats[k]; })[0];
          if (stat) add(result, el('p', 'tsl-note', p.name + ' returns and averages ' + avg(stat, mean(p.stats[stat])) + ' ' + STATS[stat][0] + '.'));
        });
      }
    }

    /* --- the Premium analysis --- */
    var tabNames = ['Margins', 'Lines', 'Players', 'Scripts', 'Combos'], view = 0, picks = { side: 'home', player: '', stat: '', by: 'home', on: 'base', legs: null };
    function drawMore() {
      more.textContent = '';
      if (!pro) {
        var lock = el('div', 'tsl-lock'), ul = el('ul');
        ['Unlimited What-If scenarios with player by player changes', 'The full winning margin chart with key numbers', 'Chances and fair prices on every alternate spread and total', 'Player threshold curves', 'Game scripts and a 2 or 3 leg combo checker'].forEach(function (t) { ul.appendChild(el('li', '', t)); });
        add(more, add(lock, el('h4', 'tsl-h4', 'More from this game with Premium'), ul, premiumLink('See Premium', 'tsl-go')));
        return;
      }
      if (!base || !base.joint) { add(more, el('p', 'tsl-note', base === false ? 'The deeper numbers did not load.' : 'Loading the deeper numbers')); if (base === false) add(more, button('Try again', 'tsl-b', loadBase)); return; }
      if (base.runs) layer.textContent = base.runs.toLocaleString('en-US') + '-Game Average';
      var bar = el('div', 'tsl-tabs'), body = el('div', 'tsl-body');
      bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', 'What-If Lab views');
      body.id = id + 'b'; body.setAttribute('role', 'tabpanel');
      var open = function (i, focus) {
        view = i;
        [].forEach.call(bar.children, function (b, k) { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; if (k === i && focus) b.focus(); });
        body.textContent = ''; body.setAttribute('aria-label', tabNames[i]);
        [margins, lines, players, scripts, combos][i](body);
      };
      tabNames.forEach(function (n, i) {
        var b = button(n, '', function () { open(i); });
        b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', body.id);
        b.addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); open((i + d + 5) % 5, true); } });
        bar.appendChild(b);
      });
      add(more, bar, body);
      open(view);
    }
    var both = function () { return scen && scen.joint ? [{ cls: 'b', text: 'Base' }, { cls: 's', text: 'What-If' }] : null; };
    var head = function (extra) { return scen ? ['', 'Base', 'What-If'].concat(extra || []) : ['', 'Chance'].concat(extra || []); };
    var perRun = function () { return base.runs.toLocaleString('en-US') + ' simulated games'; };

    function margins(box) {
      var cfg = SPORTS[sport], chart = histogram(sport, base, scen, teams), raw = winShare(base, 'home');
      add(box, el('h4', 'tsl-h4', 'How the winning margin lands'), both() && legend(both()), chart);
      add(box, table('How close the games are', head(), cfg.facts.map(function (f) {
        var test = function (m) { m = Math.abs(m); return m >= f[1] && m <= f[2]; };
        return [f[0], share(shareOf(base, test))].concat(scen ? [share(shareOf(scen, test))] : []);
      })));
      add(box, el('p', 'tsl-note', 'Counted from ' + perRun() + '.' + (chart.outside > 0 ? ' ' + share(chart.outside) + ' of games land outside the chart.' : '')
        + (Math.abs(raw - base.win_prob) > 0.005 ? ' ' + teams.home.abbr + ' wins ' + pct(raw) + ' of these raw games. The ' + pct(base.win_prob) + ' win chance above also includes a correction learned from past seasons.' : '')));
      var step = {}, n = cells(base), rows = [];
      counts(base, 0).forEach(function (c) { step[c[0]] = [c[1] / n, 0]; });
      if (scen) { var k = cells(scen); counts(scen, 0).forEach(function (c) { (step[c[0]] = step[c[0]] || [0, 0])[1] = c[1] / k; }); }
      Object.keys(step).map(Number).sort(function (a, b) { return b - a; }).forEach(function (m) {
        if (Math.max(step[m][0], step[m][1]) < 0.0005) return;
        rows.push([m === 0 ? 'Tie' : (m > 0 ? teams.home.abbr : teams.away.abbr) + ' by ' + Math.abs(m), share(step[m][0])].concat(scen ? [share(step[m][1])] : []));
      });
      add(box, details('Show every margin as a table', table('Every winning margin', head(), rows)));
    }

    function ladder(box, title, list, chance, label, axis) {
      var pts = function (r) { return list.map(function (l) { return [l, chance(r, l)]; }); };
      var series = [{ cls: 'b', name: scen ? 'Base' : 'Chance', points: pts(base) }];
      if (scen) series.push({ cls: 's', name: 'What-If', points: pts(scen) });
      add(box, el('h4', 'tsl-h4', title), both() && legend(both()), curve({ series: series, marks: list, fmt: line === label ? line : function (v) { return axis.signed ? line(v) : String(v); }, axis: axis.text, tip: label, label: title + '. The numbers are in the table below.' }));
      add(box, table(title, scen ? ['', 'Base', 'Fair', 'What-If', 'Fair'] : ['', 'Chance', 'Fair price'], list.map(function (l) {
        var p = chance(base, l), r = [label(l), share(p), price(p)];
        if (scen) { var q = chance(scen, l); r.push(share(q), price(q)); }
        return r;
      })));
    }
    function lines(box) {
      var seg = select('Team', [{ value: 'away', label: teams.away.name }, { value: 'home', label: teams.home.name }], picks.side, function (v) { picks.side = v; box.textContent = ''; lines(box); });
      var side = picks.side, abbr = teams[side].abbr;
      add(box, seg);
      ladder(box, 'Alternate spreads for ' + abbr, spreadLines(sport, base, side), function (r, l) { return cover(r, side, l); }, function (l) { return abbr + ' ' + line(l); }, { text: abbr + ' spread', signed: true });
      ladder(box, 'Alternate totals, over', totalLines(sport, base), over, function (l) { return 'Over ' + l; }, { text: 'Total ' + SPORTS[sport].unit });
      add(box, el('p', 'tsl-note', 'Counted from ' + perRun() + ', give or take ' + (100 * 1.96 * Math.sqrt(0.25 / base.runs)).toFixed(1) + ' points of chance. The fair price is where our own chance breaks even. It comes only from our simulation and is not a prediction that any price is wrong.'));
    }

    function playerOptions(run) {
      return ['away', 'home'].map(function (side) {
        return { group: teams[side].name, options: run.players.filter(function (p) { return p.side === side; }).map(function (p) { return { value: p.key, label: p.name + ' (' + p.pos + ')' }; }) };
      }).filter(function (g) { return g.options.length; });
    }
    function starPlayer() { var best = null; base.players.forEach(function (p) { var k = RANKED[sport][0], v = p.stats[k] ? mean(p.stats[k]) : 0; if (!best || v > best.v) best = { key: p.key, v: v }; }); return best ? best.key : ''; }
    function players(box) {
      if (!base.players.length) { add(box, el('p', 'tsl-note', 'No player numbers for this matchup.')); return; }
      if (!playerOf(base, picks.player)) picks.player = starPlayer();
      var again = function () { box.textContent = ''; players(box); };
      var p = playerOf(base, picks.player), stats = Object.keys(p.stats);
      if (stats.indexOf(picks.stat) < 0) picks.stat = RANKED[sport].filter(function (k) { return stats.indexOf(k) >= 0; })[0] || stats[0];
      var stat = picks.stat, v = p.stats[stat], sp = scen && playerOf(scen, p.key), sv = sp && sp.stats[stat], n = v.length;
      add(box, add(el('div', 'tsl-two'), select('Player', playerOptions(base), p.key, function (x) { picks.player = x; again(); }),
        select('Stat', stats.map(function (k) { return { value: k, label: STATS[k][0] }; }), stat, function (x) { picks.stat = x; again(); })));
      var marks = thresholds(sport, stat, v), hi = Math.max(marks[marks.length - 1], 1), wide = /yards/.test(stat) ? 5 : 1;
      v.concat(sv || []).forEach(function (x) { if (x > hi) hi = x; });
      while (hi > marks[marks.length - 1] + wide && atLeast(v, hi) < 0.01 && (!sv || atLeast(sv, hi) < 0.01)) hi -= 1;
      var pts = function (a) { var out = []; for (var x = wide === 1 ? 1 : 5; x <= hi; x += wide) out.push([x, atLeast(a, x)]); return out; };
      var series = [{ cls: 'b', name: sv ? 'Base' : 'Chance', points: pts(v) }];
      if (sv) series.push({ cls: 's', name: 'What-If', points: pts(sv) });
      add(box, el('h4', 'tsl-h4', p.name + ' ' + STATS[stat][0] + ': chance of reaching each mark'), sv && legend(both()),
        curve({ series: series, marks: marks, fmt: function (x) { return x + '+'; }, axis: STATS[stat][0].charAt(0).toUpperCase() + STATS[stat][0].slice(1), tip: function (x) { return x + ' or more'; }, label: p.name + ' ' + STATS[stat][0] + '. The numbers are in the table below.' }));
      add(box, table('Chance of reaching each mark', sv ? ['', 'Base', 'Fair', 'What-If', 'Fair'] : ['', 'Chance', 'Fair price'], marks.map(function (x) {
        var a = atLeast(v, x), r = [x + '+', share(a), price(a)];
        if (sv) r.push(share(atLeast(sv, x)), price(atLeast(sv, x)));
        return r;
      })));
      add(box, el('p', 'tsl-note', 'Averages ' + avg(stat, mean(v)) + (sv ? ' in the base run and ' + avg(stat, mean(sv)) + ' in your scenario' : '') + '. Counted from ' + n.toLocaleString('en-US') + ' detailed games, so a chance near 50% can be off by ' + (196 * se(0.5, n)).toFixed(0) + ' points either way.' + (scen && !sp ? ' This player does not play in your scenario.' : '')));
    }

    function which(again) {
      if (!scen || !scen.players) { picks.on = 'base'; return null; }
      return select('Count games from', [{ value: 'base', label: 'Base projection' }, { value: 'scenario', label: 'Your What-If scenario' }], picks.on, function (v) { picks.on = v; picks.legs = null; again(); });
    }
    function scripts(box) {
      var again = function () { box.textContent = ''; scripts(box); }, pick = which(again), r = picks.on === 'scenario' ? scen : base, by = SPORTS[sport].script;
      if (pick) add(box, pick);
      ['away', 'home'].forEach(function (side) {
        var s = script(sport, r, side, by, 3);
        add(box, el('h4', 'tsl-h4', 'When ' + teams[side].name + ' win by ' + by + '+'));
        add(box, el('p', 'tsl-note', 'This happens in ' + share(s.share) + ' of simulated games.'));
        if (!s.rows.length) { add(box, el('p', 'tsl-p', s.n < 25 ? 'Too few of the detailed games end this way to say anything useful.' : 'No player average changes by more than chance.')); return; }
        var ul = el('ul', 'tsl-say');
        s.rows.forEach(function (x) {
          add(ul, add(el('li'), el('b', '', x.name), doc.createTextNode(' averages ' + avg(x.stat, x.inside) + ' ' + STATS[x.stat][0] + ', against ' + avg(x.stat, x.outside) + ' in the other games.')));
        });
        add(box, ul);
      });
      var picker = select('Any player', playerOptions(r), playerOf(r, picks.player) ? picks.player : (picks.player = r.players[0] && r.players[0].key), function (v) { picks.player = v; again(); });
      var p = playerOf(r, picks.player);
      if (p) {
        var groups = [['away', function (m) { return -m >= by; }], ['close', function (m) { return Math.abs(m) < by; }], ['home', function (m) { return m >= by; }]].map(function (g) {
          var idx = []; r.game_margin.forEach(function (m, i) { if (g[1](m)) idx.push(i); }); return idx;
        });
        add(box, picker, table(p.name + ' by game script', ['Average', teams.away.abbr + ' by ' + by + '+', 'Closer', teams.home.abbr + ' by ' + by + '+'], Object.keys(p.stats).map(function (k) {
          return [STATS[k][0]].concat(groups.map(function (idx) { return idx.length < 25 ? 'too few' : avg(k, mean(idx.map(function (i) { return p.stats[k][i]; }))); }));
        })));
        add(box, el('p', 'tsl-note', 'From ' + r.game_runs.toLocaleString('en-US') + ' detailed games: ' + groups[0].length + ', ' + groups[1].length + ' and ' + groups[2].length + ' in the three columns. A script shows what tends to go together, not what causes what.'));
      }
    }

    function combos(box) {
      var again = function () { box.textContent = ''; combos(box); }, pick = which(again), r = picks.on === 'scenario' ? scen : base;
      var fav = quantile(r, 0, 0.5) >= 0 ? 'home' : 'away', star = playerOf(r, picks.player) || r.players[0];
      var first = function (p) { return RANKED[sport].filter(function (k) { return p.stats[k]; })[0] || Object.keys(p.stats)[0]; };
      var middle = function (p, k) { var t = thresholds(sport, k, p.stats[k]), best = t[0]; t.forEach(function (x) { if (Math.abs(atLeast(p.stats[k], x) - 0.5) < Math.abs(atLeast(p.stats[k], best) - 0.5)) best = x; }); return best; };
      if (!picks.legs) {
        picks.legs = [{ type: 'win', side: fav }];
        if (star) picks.legs.push({ type: 'player', key: star.key, stat: first(star), min: middle(star, first(star)) });
        else picks.legs.push({ type: 'over', line: totalLines(sport, r)[4] });
      }
      if (pick) add(box, pick);
      add(box, el('h4', 'tsl-h4', 'Combo checker'), el('p', 'tsl-p', 'Pick 2 or 3 things from the same game. We count how often they happen together in our simulated games and compare that with simply multiplying the separate chances.'));
      var kinds = [{ group: 'Game', options: [{ value: 'win|away', label: teams.away.abbr + ' wins' }, { value: 'win|home', label: teams.home.abbr + ' wins' }, { value: 'spread|away', label: teams.away.abbr + ' spread' }, { value: 'spread|home', label: teams.home.abbr + ' spread' }, { value: 'over', label: 'Total over' }, { value: 'under', label: 'Total under' }] }];
      ['away', 'home'].forEach(function (side) {
        var o = [];
        r.players.filter(function (p) { return p.side === side; }).forEach(function (p) { Object.keys(p.stats).forEach(function (k) { o.push({ value: 'player|' + p.key + '|' + k, label: p.name + ' ' + STATS[k][0] }); }); });
        if (o.length) kinds.push({ group: teams[side].name + ' players', options: o });
      });
      picks.legs.forEach(function (leg, i) {
        var kind = leg.type === 'player' ? 'player|' + leg.key + '|' + leg.stat : leg.side ? leg.type + '|' + leg.side : leg.type;
        var row = el('div', 'tsl-leg3');
        add(row, select('Leg ' + (i + 1), kinds, kind, function (v) {
          var p = v.split('|'), next = { type: p[0] };
          if (p[0] === 'player') { next.key = p[1]; next.stat = p[2]; next.min = middle(playerOf(r, p[1]), p[2]); } else if (p[1]) next.side = p[1];
          if (p[0] === 'spread') { var l = spreadLines(sport, r, p[1]); next.line = l[l.length >> 1]; }
          if (p[0] === 'over' || p[0] === 'under') { var t = totalLines(sport, r); next.line = t[t.length >> 1]; }
          picks.legs[i] = next; again();
        }));
        if (leg.type === 'player') add(row, select('At least', thresholds(sport, leg.stat, playerOf(r, leg.key).stats[leg.stat]).map(function (x) { return { value: x, label: x + '+' }; }), leg.min, function (v) { leg.min = Number(v); again(); }));
        else if (leg.type !== 'win') add(row, select('Line', (leg.type === 'spread' ? spreadLines(sport, r, leg.side) : totalLines(sport, r)).map(function (x) { return { value: x, label: leg.type === 'spread' ? line(x) : String(x) }; }), leg.line, function (v) { leg.line = Number(v); again(); }));
        if (picks.legs.length > 2) { var x = button('×', 'tsl-b tsl-x', function () { picks.legs.splice(i, 1); again(); }); x.setAttribute('aria-label', 'Remove leg ' + (i + 1)); add(row, x); }
        add(box, row);
      });
      if (picks.legs.length < 3) add(box, button('Add a third leg', 'tsl-b', function () { var t = totalLines(sport, r); picks.legs.push({ type: 'over', line: t[t.length >> 1] }); again(); }));
      var c = combo(r, picks.legs);
      if (!c) return;
      var out = el('div', 'tsl-out'), close = Math.abs(c.joint - c.naive) <= 2 * c.se;
      var tile = function (k, v, sub, cls) { return add(el('div', 'tsl-tile ' + (cls || '')), el('span', 'tsl-l', k), el('b', '', v), el('span', 'tsl-sub', sub)); };
      add(out, tile('Together in our games', c.hits ? pct(c.joint) : '0 of ' + c.n, c.hits < 10 ? 'Seen only ' + c.hits + ' times, too few to trust' : 'Fair price ' + price(c.joint), 'main'), tile('If they were unrelated', pct(c.naive), 'Fair price ' + price(c.naive)));
      add(box, out);
      add(box, el('p', 'tsl-p', c.hits < 10 ? 'This combination is too rare in the simulation to compare.' : close ? 'The two numbers are within chance of each other, so treat these legs as close to unrelated.'
        : 'These legs ' + (c.ratio > 1 ? 'help' : 'work against') + ' each other: together they land ' + c.ratio.toFixed(2) + ' times as often as unrelated legs would.'));
      add(box, el('p', 'tsl-note', 'Each leg alone: ' + c.legs.map(function (p) { return share(p); }).join(', ') + '. Counted from ' + c.n.toLocaleString('en-US') + (c.byGame ? ' detailed games' : ' simulated games') + ', give or take ' + (196 * c.se).toFixed(1) + ' points.'));
    }

    function loadBase() {
      base = null; drawMore();
      adapter.base().then(function (r) { if (!base) base = r; drawMore(); }, function () { if (!base) base = false; drawMore(); });
    }
    var ready = function () {
      isPro(sport).then(function (yes) {
        pro = yes;
        drawMore(); drawLevers();
        if (pro) loadBase();
      });
      adapter.levers().then(function (l) {
        info = l; state = l.start; start = JSON.stringify(state);
        drawLevers();
      }, function (e) { levers.textContent = ''; add(levers, el('p', 'tsl-note', (e && (e.message || e.msg)) || 'The player list could not be loaded for this game.')); });
    };
    add(levers, el('p', 'tsl-note', 'Loading the player list'));
    // Nothing is asked of the server until the reader is on the way down to the lab.
    if (global.IntersectionObserver) {
      var io = new global.IntersectionObserver(function (seen) { if (seen.some(function (e) { return e.isIntersecting; })) { io.disconnect(); ready(); } }, { rootMargin: '500px' });
      io.observe(root);
    } else ready();
    return root;
  }

  /* -------------------------------------------------------------- adapters */

  function blank() { return { out: { away: [], home: [] }, back: { away: [], home: [] }, mins: { away: {}, home: {} }, starter: { away: '', home: '' }, wx: {}, neutral: false }; }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function prefixed(q, more) { more.forEach(function (v, k) { q.set('s_' + k, v); }); return q; }

  /** NBA and NHL: the shared page (tmr-sim-core.js). */
  function mountCore(app, d, box) {
    var sport = app.sport, t = app.currentTeams(), seed = d && d.meta && d.meta.seed;
    if (!seed || !t.home || !t.away || !d.matchup || d.matchup.home.abbr !== t.home.abbr || d.matchup.away.abbr !== t.away.abbr) return null;
    var ran = app.setup(), start = blank(), extra = (app.cfg.extraParams && app.cfg.extraParams(app)) || {};
    ['away', 'home'].forEach(function (s) {
      start.out[s] = ran.scenario[s].map(String);
      Object.keys(ran.minutes[s]).forEach(function (k) { start.mins[s][k] = Number(ran.minutes[s][k]); });
      if (extra[s + 'Goalie']) start.starter[s] = String(extra[s + 'Goalie']);
    });
    start.neutral = ran.venue === 'neutral';
    var settings = function (st) {
      var q = new URLSearchParams();
      q.set('venue', st.neutral ? 'neutral' : 'home');
      ['home', 'away'].forEach(function (s) {
        if (st.starter[s]) q.set(s + 'Goalie', st.starter[s]);
        if (st.out[s].length) q.set(s + 'Out', st.out[s].join(','));
        if (st.back[s].length) q.set(s + 'In', st.back[s].join(','));
        var caps = Object.keys(st.mins[s]).map(function (k) { return k + ':' + st.mins[s][k]; });
        if (caps.length) q.set(s + 'Minutes', caps.join(','));
      });
      return q;
    };
    var query = function () { var q = settings(start); q.set('home', t.home.ref); q.set('away', t.away.ref); q.set('seed', String(seed)); q.set('sims', String(ran.sims || 10000)); return q; };
    var url = function (q) { return app.base + '/lab?' + q.toString(); };
    var side = function (s) {
      var team = t[s], out = { sit: [], back: [], minutes: [], starters: [], label: 'Starting goalie' };
      if (sport === 'nba') {
        (team.rotation || []).forEach(function (p) { var m = Number(p.minutes); out.sit.push({ id: String(p.id), name: p.name, meta: m.toFixed(0) + ' min' }); if (m >= 10) out.minutes.push({ id: String(p.id), name: p.name, meta: m.toFixed(0) + ' min' }); });
        (team.unavailable || []).forEach(function (p) { out.back.push({ id: String(p.id), name: p.name, meta: p.pos }); });
      } else {
        var l = team.lineup || {};
        (l.forwards || []).concat(l.defence || []).forEach(function (p) { if (p.id) out.sit.push({ id: String(p.id), name: p.name, meta: p.pos + ', ' + Number(p.toi).toFixed(0) + ' min' }); });
        (team.goalies || []).forEach(function (g) { out.starters.push({ id: String(g.id), name: g.name, meta: Number(g.savePct).toFixed(3).replace(/^0/, '') }); });
      }
      return out;
    };
    return mount(box, {
      sport: sport, teams: { away: { abbr: t.away.abbr, name: t.away.name }, home: { abbr: t.home.abbr, name: t.home.name } },
      levers: function () {
        return Promise.resolve({ sides: { away: side('away'), home: side('home') }, weather: null, notes: [], max: sport === 'nba' ? 8 : 6, start: copy(start),
          sitLabel: sport === 'nba' ? 'Sit a player' : 'Scratch a skater' });
      },
      base: function () { return ask(url(query())).then(function (r) { return r.base; }); },
      scenario: function (st) { return ask(url(prefixed(query(), settings(st)))); },
    });
  }

  /** NFL: page is its own app; it hands over the run on screen and its player list. */
  function mountNfl(out, d, page) {
    var last = page.run, seed = d && d.meta && d.meta.seed, m = d && d.matchup;
    if (!last || !seed) return null;
    var start = blank(), names = null;
    // Holds the place now, so a slow player list can never land under a later result.
    var host = el('div', 'tsl-host');
    place(out, host);
    start.neutral = last.venue === 'neutral';
    var wx = last.wx || {};
    ['temp', 'wind', 'rain', 'roof'].forEach(function (k) { if (wx['wx_' + k] != null) start.wx[k] = String(wx['wx_' + k]); });
    var settings = function (st) {
      var q = new URLSearchParams(), all = st.out.away.concat(st.out.home), back = st.back.away.concat(st.back.home);
      q.set('venue', st.neutral ? 'neutral' : last.kind === 'custom' ? 'home' : (last.venue && last.venue !== 'neutral' ? last.venue : 'home'));
      if (last.window) q.set('window', last.window);
      if (all.length) q.set('out', all.join(','));
      if (back.length) q.set('in', back.join(','));
      Object.keys(st.wx).forEach(function (k) { q.set('wx_' + k, st.wx[k]); });
      return q;
    };
    var query = function () {
      var st = copy(start), q;
      if (!names) st.out = { away: (last.out || []).slice(), home: [] };
      q = settings(st);
      if (last.kind === 'scheduled') q.set('ref', last.ref); else { q.set('home', last.home); q.set('away', last.away); }
      q.set('seed', String(seed)); q.set('sims', String(last.sims || 10000));
      return q;
    };
    var url = function (q) { return page.api + '/lab?' + q.toString(); };
    return page.players().then(function (P) {
      names = P;
      var side = function (s) {
        var o = { sit: [], back: [], minutes: [], starters: [] };
        ['QB', 'RB', 'WR', 'TE'].forEach(function (pos) {
          ((P[s].players || {})[pos] || []).forEach(function (p) {
            (p.out ? o.back : o.sit).push({ id: p.ref, name: p.name, meta: p.pos + (p.out ? ', ' + String(p.status || 'out').replace(/_/g, ' ') : '') });
            if (!p.out && (last.out || []).indexOf(p.ref) >= 0) start.out[s].push(p.ref);
          });
        });
        return o;
      };
      var sides = { away: side('away'), home: side('home') }, w = P.weather || (d.environment && d.environment.game_weather) || {}, notes = [], weather = null;
      var opts = function (list, unit) { return [{ value: '', label: 'As projected' }].concat(list.map(function (v) { return { value: String(v), label: v + unit }; })); };
      if (P.completed) notes.push('This game has been played, so it uses the players and weather it really had. Only the site can be changed here.');
      else if (w.roof === 'fixed' || (w.indoor && w.roof !== 'retractable')) notes.push('This stadium has a fixed roof, so weather does not apply.');
      else {
        weather = [{ key: 'temp', label: 'Temperature', options: opts([0, 10, 20, 32, 45, 60, 75, 90], ' F') }, { key: 'wind', label: 'Wind', options: opts([0, 5, 10, 15, 20, 25, 30], ' mph') },
          { key: 'rain', label: 'Rain', options: [{ value: '', label: 'As projected' }, { value: 'none', label: 'Dry' }, { value: 'light', label: 'Light' }, { value: 'moderate', label: 'Moderate' }, { value: 'heavy', label: 'Heavy' }] }];
        if (w.roof === 'retractable') { weather.unshift({ key: 'roof', label: 'Roof', options: [{ value: '', label: 'As projected' }, { value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }] }); notes.push('Weather only matters here with the roof open.'); }
        weather.forEach(function (f) { var v = start.wx[f.key]; if (v != null && !f.options.some(function (o) { return o.value === v; })) f.options.push({ value: v, label: v }); });
      }
      if (P.completed) { sides.away.sit = sides.home.sit = []; sides.away.back = sides.home.back = []; }
      return mount(host, {
        sport: 'nfl', teams: { away: { abbr: P.away.abbr, name: P.away.name }, home: { abbr: P.home.abbr, name: P.home.name } },
        levers: function () { return Promise.resolve({ sides: sides, weather: weather, notes: notes, max: P.max_out || 8, shared: true, sitLabel: 'Sit a player', start: copy(start) }); },
        base: function () { return ask(url(query())).then(function (r) { return r.base; }); },
        scenario: function (st) { return ask(url(prefixed(query(), settings(st)))); },
      });
    }, function () { return null; });
  }

  /** MLB runs in the browser, so its scenarios do too. */
  function mountMlb() {
    var sim = global.TMRMlbSimulator, panel = doc.getElementById('boxScorePanel'), old = doc.getElementById('tmrSimLab');
    if (old) old.remove();
    var info = sim && sim.lab && sim.lab.info();
    if (!info || !panel) return null;
    var host = el('div', 'tsl-host'), start = blank(), usual = info.usual;
    host.id = 'tmrSimLab';
    panel.parentNode.insertBefore(host, panel.nextSibling);
    ['away', 'home'].forEach(function (s) { start.starter[s] = info.teams[s].starter == null ? '' : String(info.teams[s].starter); });
    var side = function (s) {
      var t = info.teams[s];
      return { sit: t.hitters.map(function (p) { return { id: p.id, name: p.name, meta: p.pos }; }), back: [], minutes: [], label: 'Starting pitcher', starters: t.starters.map(function (p) { return { id: String(p.id), name: p.name }; }) };
    };
    var notes = [], weather = null;
    if (info.roof) notes.push('This park plays under a ' + info.roof + ', so weather does not apply.');
    else {
      weather = [{ key: 'temp', label: 'Temperature', options: [{ value: '', label: 'As projected' }].concat([45, 55, 65, 75, 85, 95, 100].map(function (v) { return { value: String(v), label: v + ' F' }; })) },
        { key: 'windOut', label: 'Wind', options: [{ value: '', label: 'As projected' }].concat([10, 15, 20].map(function (v) { return { value: String(v), label: 'Out at ' + v + ' mph' }; }), [10, 15, 20].map(function (v) { return { value: String(-v), label: 'In at ' + v + ' mph' }; })) },
        { key: 'rain', label: 'Rain', options: [{ value: '', label: 'As projected' }, { value: 'light-rain', label: 'Light' }, { value: 'heavy-rain', label: 'Heavy' }] }];
      notes.push('Heat and wind blowing out add runs.' + (usual ? ' The usual temperature in this park is ' + Math.round(usual[0]) + ' F.' : '') + ' Rain itself has no measurable effect on scoring in our game records.');
    }
    var heads = function (r) { return { win_prob: r.win_prob, home: r.home, away: r.away, margin: r.margin, total: r.total, runs: r.runs }; };
    return mount(host, {
      sport: 'mlb', teams: { away: { abbr: info.teams.away.abbr, name: info.teams.away.name }, home: { abbr: info.teams.home.abbr, name: info.teams.home.name } }, runs: info.run.runs,
      levers: function () { return Promise.resolve({ sides: { away: side('away'), home: side('home') }, weather: weather, notes: notes, max: 3, sitLabel: 'Sit a hitter', start: copy(start) }); },
      base: function () { return Promise.resolve(info.run); },
      scenario: function (st, pro) {
        var wx = {}, now = sim.lab.info();
        if (!now || now.seed !== info.seed) return Promise.reject(new Error('Run the matchup again first.'));
        if (st.wx.temp) wx.temp = Number(st.wx.temp);
        if (st.wx.windOut) wx.windOut = Number(st.wx.windOut);
        if (st.wx.rain) wx.rain = st.wx.rain;
        try {
          var r = sim.lab.scenario({ out: st.out, starter: st.starter, wx: Object.keys(wx).length ? wx : null, neutral: st.neutral });
          if (!r) throw new Error('empty');
          return Promise.resolve({ pro: pro, base: pro ? info.run : heads(info.run), scenario: pro ? r : heads(r) });
        } catch (e) { return Promise.reject(new Error(e.message === 'lineup' ? 'There are not enough other hitters on this roster to sit those players.' : 'The scenario could not be run. Please try again.')); }
      },
    });
  }

  global.TMRSimLab = { mountCore: mountCore, mountNfl: mountNfl, mountMlb: mountMlb, math: MATH };
  if (doc.getElementById('boxScorePanel') && /mlb/.test(global.location.pathname)) {
    doc.addEventListener('tmr:sim-result', function () { global.setTimeout(function () { try { mountMlb(); } catch (e) { /* the result stands on its own */ } }, 0); });
  }
}(typeof window !== 'undefined' ? window : this));
