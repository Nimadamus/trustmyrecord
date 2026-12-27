/*
 * BROADCAST_PRESENTATION_20261105. Presentation only, for every simulator page.
 * Loaded by the SIM_BC block (scripts/sim-ux.js), which sets on <html>:
 *   simbc + simbc-game | simbc-hub | simbc-shell | simbc-run, and data-bc=<sport>.
 *
 * The tool is the page. Nothing here is deleted: long copy moves into one closed
 * About accordion at the foot, secondary tools into one quiet More control.
 * It never changes what is simulated or how a run is paid for: the real run
 * control is moved, not replaced, so the gate and the meter still see it, and
 * every number shown is read from the result the page already has.
 *
 * One behaviour change: tapping a slate card selects the game instead of running
 * it, so a visitor sees the matchup and does not spend a free run on a tap.
 */
(function (global) {
  'use strict';
  var document = global.document;
  var root = document.documentElement;
  if (!root.classList.contains('simbc')) return;

  var SPORT = root.getAttribute('data-bc');
  var calm = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var LEAGUE = { nhl: 'NHL', nba: 'NBA', nfl: 'NFL', mlb: 'MLB' };

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }
  function hexOf(c) { return c ? (String(c).charAt(0) === '#' ? String(c) : '#' + c) : ''; }
  /* A colour too dark to read on navy still has to mark its side. */
  function lum(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return -1;
    var v = parseInt(m[1], 16);
    return 0.2126 * (v >> 16) + 0.7152 * ((v >> 8) & 255) + 0.0722 * (v & 255);
  }
  /* A vivid dark red still reads on navy; only a truly dim colour is swapped. */
  function shows(c) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(c || ''));
    if (!m) return false;
    var v = parseInt(m[1], 16);
    return lum(c) >= 60 || Math.max(v >> 16, (v >> 8) & 255, v & 255) >= 170;
  }
  function glow(c, alt) {
    if (shows(c)) return hexOf(c);
    if (shows(alt) && lum(alt) < 235) return hexOf(alt);
    return '#1f8fff';
  }
  /* Two sides must never share a colour, or a split bar reads as one bar. */
  function sides(node, a, h) {
    node.style.setProperty('--away', a);
    node.style.setProperty('--home', a === h ? '#2fe0ff' : h);
  }
  function nick(name) {
    var two = /(Red Sox|White Sox|Blue Jays|Trail Blazers|Maple Leafs|Golden Knights|Blue Jackets|Red Wings)$/.exec(String(name || ''));
    if (two) return two[1];
    var parts = String(name || '').split(' ');
    return parts[parts.length - 1];
  }
  function ready() { root.classList.add('bc-ready'); }
  function goTo(node) {
    if (node) node.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  }

  /* ---------- one About, one More ---------------------------------------- */

  /* A tab row wider than the phone fades at its right edge until it is scrolled
     to the end, so a half shown tab reads as "more this way". */
  function tabCue(host) {
    $$('.tabs', host).forEach(function (row) {
      if (row.getAttribute('data-cue')) return;
      row.setAttribute('data-cue', '1');
      var set = function () {
        row.classList.toggle('bc-more', row.scrollWidth - row.clientWidth - row.scrollLeft > 4);
      };
      row.addEventListener('scroll', set, { passive: true });
      global.addEventListener('resize', set);
      if (global.ResizeObserver) new global.ResizeObserver(set).observe(row);
      set();
    });
  }
  function fold(cls, label) {
    var d = el('details', 'bc-fold ' + cls);
    d.appendChild(el('summary', '', label));
    var body = el('div', 'bc-fold-body');
    d.appendChild(body);
    return { d: d, body: body };
  }

  var SKIP = 'script,style,link,noscript,template';

  /*
   * keep: stays on the page. more: goes behind the quiet control. The rest of
   * main, and the copy sections after it, goes into About. `loose` are nodes
   * deeper in the page that belong in About too (hero paragraphs).
   */
  function shelve(o) {
    var main = $('main');
    if (!main) return;
    var about = fold('bc-about', o.aboutLabel || 'About this simulator');
    var more = o.more ? fold('bc-morefold', o.moreLabel || 'More') : null;
    $$(o.loose || '.hero p', main).forEach(function (n) { about.body.appendChild(n); });
    var list = Array.prototype.slice.call(main.children);
    for (var n = main.nextElementSibling; n; n = n.nextElementSibling) {
      if (n.matches('section,.sa-root,.methodwrap')) list.push(n);
    }
    list.forEach(function (n) {
      if (n.matches(SKIP) || n.matches(o.keep)) return;
      if (more && n.matches(o.more)) more.body.appendChild(n);
      else about.body.appendChild(n);
    });
    /* the recent simulations feed can sit beside main: the folds go under it */
    var feed = list.filter(function (n) { return n.parentNode === main.parentNode && n.matches('.sa-root'); }).pop();
    var at = (feed || main).nextSibling;
    if (more && more.body.children.length) main.parentNode.insertBefore(more.d, at);
    if (about.body.children.length) main.parentNode.insertBefore(about.d, at);
    openForHash();
    global.addEventListener('hashchange', openForHash);
  }

  /* A link into folded content still lands: open whatever holds the target. */
  function openForHash() {
    var id = global.location.hash.slice(1);
    var t = id && document.getElementById(id);
    if (!t) return;
    var hit = false;
    for (var p = t.parentNode; p && p.nodeType === 1; p = p.parentNode) {
      if (p.tagName === 'DETAILS' && !p.open) { p.open = true; hit = true; }
    }
    if (hit) t.scrollIntoView();
  }

  /* PHASE3_20261215: keep the post-run Watchdog proof + Pro CTA visible right under
     the simulation result instead of exiling it below the collapsed folds. */
  function proBelowFolds() {
    var main = $('main');
    if (!main) return;
    function styleInline() {
      var line = $('#tpfSimLine', main);
      if (!line || !$('.tpf-offer', line)) return;
      line.classList.add('bc-proline', 'bc-proline-inline');
    }
    styleInline();
    new global.MutationObserver(styleInline).observe(main, { childList: true, subtree: true });
  }

  /* Season and playoff pages: a table needs its heading, not its essay. Any long
     paragraph moves into About, in page order, ids intact so live notes still update.
     A stamp keeps its first sentence on the page. */
  function words(n) { return (n.textContent.trim().match(/\S+/g) || []).length; }
  function quietPanels() {
    var main = $('main');
    var body = $('.bc-about .bc-fold-body');
    if (!main || !body) return;
    var notes = el('div', 'bc-notes');
    $$('p', main).forEach(function (p) {
      if (words(p) < 20 || p.id === 'lsimStamp' || p.closest('table,form,dialog')) return;
      if (p.classList.contains('pb-status')) return;
      if (/^Standings after /.test(p.textContent.trim())) {
        var lead = /^.*?\.(?=\s|$)/.exec(p.textContent.trim());
        if (lead) p.parentNode.insertBefore(el('p', 'bc-stamp', lead[0]), p);
      }
      notes.appendChild(p);
    });
    if (notes.children.length) body.insertBefore(notes, body.firstChild);
  }

  /* One archived run: the board and team stats show, the rest folds. */
  function bootRun() {
    var host = $('[data-sa="run"]');
    if (!host) return;
    function dress() {
      var head = $('.sa-head', host);
      if (!head || head.getAttribute('data-bc')) return;
      head.setAttribute('data-bc', '1');
      var named = function (re) {
        return $$('.sa-panel', host).filter(function (s) { return re.test(($('h2', s) || {}).textContent || ''); });
      };
      var detail = fold('bc-rundetail', 'Box score and scoring');
      named(/^(Starting lineups|Scoring summary)$/).forEach(function (s) { detail.body.appendChild(s); });
      var about = fold('bc-about bc-runabout', 'About this simulation');
      $$('.sa-sub', head).forEach(function (n) { about.body.appendChild(n); });
      named(/^How this simulation was produced$/).forEach(function (s) { about.body.appendChild(s); });
      var left = $$(':scope > .sa-panel', host);
      var at = left.length ? left[left.length - 1].nextSibling : null;
      if (detail.body.children.length) host.insertBefore(detail.d, at);
      if (about.body.children.length) host.appendChild(about.d);
    }
    new global.MutationObserver(dress).observe(host, { childList: true });
    dress();
  }

  /* ---------- matchup stage ---------------------------------------------- */

  function makeStage(o) {
    var stage = el('section', 'bc-stage');
    stage.setAttribute('aria-label', 'Selected matchup');
    var kick = el('div', 'bc-kick');
    stage.appendChild(kick);
    var face = el('div', 'bc-face');
    var sides = {};
    ['away', 'home'].forEach(function (side, i) {
      var b = el('button', 'bc-side ' + side);
      b.type = 'button';
      var crest = el('span', 'bc-crest');
      var name = el('span', 'bc-name');
      var rec = el('span', 'bc-rec');
      b.appendChild(crest); b.appendChild(name); b.appendChild(rec);
      b.addEventListener('click', function () { picker.open(side); });
      sides[side] = { b: b, crest: crest, name: name, rec: rec };
      face.appendChild(b);
      if (i === 0) face.appendChild(el('span', 'bc-at', 'at'));
    });
    stage.appendChild(face);
    var runRow = el('div', 'bc-run');
    runRow.appendChild(o.run);
    stage.appendChild(runRow);
    var other = el('button', 'bc-other', 'Try another matchup');
    other.type = 'button';
    other.addEventListener('click', function () { picker.flow(); });
    stage.appendChild(other);

    var picker = makePicker(o);

    return {
      node: stage,
      picker: picker,
      kicker: function (t) { kick.textContent = t || ''; },
      set: function (side, t) {
        var s = sides[side];
        var key = t ? t.key : 'none';
        s.b.setAttribute('aria-label', (t ? t.name + ', ' : '') + 'change ' + side + ' team');
        if (s.b.getAttribute('data-key') === key) { s.rec.textContent = (t && t.rec) || ''; return; }
        s.b.setAttribute('data-key', key);
        s.crest.innerHTML = '';
        if (t) {
          s.crest.appendChild(t.crest());
          s.name.textContent = t.short || nick(t.name);
          s.name.classList.toggle('bc-long', /\S{11}/.test(s.name.textContent));
          s.rec.textContent = t.rec || '';
          stage.style.setProperty('--' + side, t.color || '#1f8fff');
          if (!calm) {
            s.b.classList.remove('bc-in');
            void s.b.offsetWidth;
            s.b.classList.add('bc-in');
          }
        } else {
          s.name.textContent = side === 'away' ? 'Pick away team' : 'Pick home team';
          s.rec.textContent = '';
          stage.style.removeProperty('--' + side);
        }
      },
      busy: function (on) { stage.classList.toggle('bc-running', !!on); },
      /* While the next game is still loading the two slots are quiet placeholders,
         not two prompts that are answered a moment later. */
      wait: function (on) { stage.classList.toggle('bc-wait', !!on); },
      /* SIM_FAIL_AT_BUTTON_20261226: a run that fails says so under the button that
         was pressed. The result box sits screens below, so it looked like nothing
         had happened. */
      fail: function (message, retry) {
        var old = $('.bc-fail', stage);
        if (old) old.remove();
        if (!message) return;
        var f = el('div', 'bc-fail');
        f.setAttribute('role', 'alert');
        f.appendChild(el('span', '', message));
        if (typeof retry === 'function') {
          var b = el('button', '', 'Try again');
          b.type = 'button';
          b.addEventListener('click', retry);
          f.appendChild(b);
        }
        runRow.parentNode.insertBefore(f, runRow.nextSibling);
      },
    };
  }

  /* The logo grid. The selects stay the source of truth; this only sets them. */
  function makePicker(o) {
    var dlg = el('dialog', 'bc-pick');
    dlg.setAttribute('aria-label', 'Choose a team');
    var head = el('div', 'bc-pick-head');
    var title = el('h2', '', 'Choose team');
    var close = el('button', 'bc-pick-x', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', function () { dlg.close(); });
    head.appendChild(title); head.appendChild(close);
    var grid = el('div', 'bc-pick-grid');
    dlg.appendChild(head); dlg.appendChild(grid);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    document.body.appendChild(dlg);
    var side = 'away';
    /* Try another matchup is one flow: away, then straight on to home. */
    var thenHome = false;
    dlg.addEventListener('cancel', function () { thenHome = false; });
    close.addEventListener('click', function () { thenHome = false; });
    function fill(skip) {
      grid.innerHTML = '';
      o.teams().forEach(function (t) {
        if (skip && t.key === skip) return;
        var b = el('button', 'bc-pick-team');
        b.type = 'button';
        var c = el('span', 'bc-pick-crest');
        c.appendChild(t.crest(56));
        /* The grid is open and on screen: load every mark now, and show the letters if one fails. */
        $$('img', c).forEach(function (i) {
          i.loading = 'eager';
          i.addEventListener('error', function () {
            if (i.isConnected && !i.naturalWidth) { i.remove(); if (!c.textContent.trim()) c.textContent = t.abbr0 || (t.short || nick(t.name)).slice(0, 3).toUpperCase(); }
          });
        });
        b.appendChild(c);
        b.appendChild(el('span', 'bc-pick-name', t.short || nick(t.name)));
        b.setAttribute('aria-label', t.name);
        b.addEventListener('click', function () {
          dlg.close();
          o.choose(side, t.key);
          if (thenHome && side === 'away') {
            thenHome = false;
            show('home', t.key);
          }
        });
        grid.appendChild(b);
      });
    }
    function show(s, skip) {
      side = s;
      title.textContent = 'Choose ' + s + ' team';
      fill(skip);
      if (dlg.showModal) dlg.showModal();
    }
    return {
      open: function (s) { thenHome = false; show(s); },
      flow: function () { thenHome = true; show('away'); },
    };
  }

  /* ---------- shared result pieces --------------------------------------- */

  /* Counts up to the score already printed, decimals kept, and ends on that exact text. */
  function countUp(node) {
    var text = node.textContent;
    var to = Number(text);
    if (calm || !text || !isFinite(to) || to <= 0) return;
    var places = (text.split('.')[1] || '').length;
    var t0 = null;
    function step(t) {
      if (t0 === null) t0 = t;
      var p = Math.min((t - t0) / 600, 1);
      node.textContent = p < 1 ? (to * (1 - Math.pow(1 - p, 3))).toFixed(places) : text;
      if (p < 1) global.requestAnimationFrame(step);
    }
    node.textContent = (0).toFixed(places);
    global.requestAnimationFrame(step);
  }

  /* ---------- the results board ------------------------------------------ */
  /* SIM_RESULTS_BOARD_20261208. One board for all four sports: the matchup, the
     projected final, the win probability, the spread and total, a few team
     numbers and the actions. Every value is handed in from the run itself; a
     value the run does not have is left out. */

  function rgbOf(c) {
    var v = parseInt(hexOf(c).slice(1), 16);
    return [v >> 16, (v >> 8) & 255, v & 255];
  }
  function hexFrom(p) {
    return '#' + p.map(function (x) { return ('0' + Math.max(0, Math.min(255, Math.round(x))).toString(16)).slice(-2); }).join('');
  }
  /* A deep club colour lifted just enough to stand off navy; a colour that already does is left alone. */
  function lit(c) {
    var p = rgbOf(c), top = Math.max(p[0], p[1], p[2]);
    if (top >= 165 || !top) return hexOf(c);
    return hexFrom(p.map(function (x) { return x * 165 / top; }));
  }
  /* Relative luminance, and the figure colour that reads best on a filled score tile. */
  function rl(c) {
    var p = rgbOf(c).map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];
  }
  function onFill(c) { return 1.05 / (rl(c) + 0.05) >= 3.1 ? '#ffffff' : '#08101f'; }
  /* The same colour as text on navy: mixed toward white until it reads. */
  function inkOf(c) {
    var p = rgbOf(c), top = Math.max(p[0], p[1], p[2], 1);
    if (top < 225) p = p.map(function (x) { return x * 225 / top; });
    for (var i = 0; i < 12 && lum(hexFrom(p)) < 140; i += 1) p = p.map(function (x) { return x + (255 - x) * 0.14; });
    return hexFrom(p);
  }
  function apart(a, b) {
    var p = rgbOf(a), q = rgbOf(b);
    return Math.sqrt(Math.pow(p[0] - q[0], 2) + Math.pow(p[1] - q[1], 2) + Math.pow(p[2] - q[2], 2));
  }
  /* A side's usable colours, best first. Near black and near white are no team's light. */
  function palette(list) {
    var good = [], dim = [];
    (list || []).forEach(function (c) {
      if (lum(hexOf(c)) < 0) return;
      var p = rgbOf(c), top = Math.max(p[0], p[1], p[2]), low = Math.min(p[0], p[1], p[2]);
      if (low > 225) return;
      if (top >= 105 && (top - low > 40 || top >= 150)) good.push(lit(c));
      else if (top - low > 20) dim.push(lit(c));
    });
    return good.concat(dim);
  }
  /* How strongly a side's colour washes the scoreboard: greys and sands lightly, so they never look muddy. */
  function wash(c) {
    var p = rgbOf(c), top = Math.max(p[0], p[1], p[2], 1);
    return (top - Math.min(p[0], p[1], p[2])) / top < 0.45 ? '16%' : '36%';
  }
  function sideColours(a, h) {
    var silver = '#b9c8dc';
    var home = palette(h)[0] || '#1f8fff';
    var away = palette(a).concat([silver, '#1f8fff']).filter(function (c) { return apart(c, home) >= 110; })[0];
    return { away: away, home: home };
  }

  var ICON = {
    trophy: '<path d="M7 3h10v2h4v3a5 5 0 0 1-4.6 5A5.6 5.6 0 0 1 13 15.9V18h3v3H8v-3h3v-2.1A5.6 5.6 0 0 1 7.6 13 5 5 0 0 1 3 8V5h4V3Zm0 4H5v1a3 3 0 0 0 2 2.8V7Zm10 3.8A3 3 0 0 0 19 8V7h-2v3.8Z" fill="currentColor"/>',
    scales: '<path d="M12 3v17M7 20.5h10M4 7h16M6 7l-3.5 7.5h7L6 7Zm12 0-3.5 7.5h7L18 7ZM2.5 14.5a3.5 2.6 0 0 0 7 0m5 0a3.5 2.6 0 0 0 7 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
    rise: '<path d="M4 20v-5h3v5H4Zm5 0v-8h3v8H9Zm5 0v-6h3v6h-3Zm5 0V9h3v11h-3Z" fill="currentColor"/><path d="m3 11 6-5 4 3 7-6m-4.5 0H20v4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    bars: '<path d="M3 20v-7h4v7H3Zm7 0V9h4v11h-4Zm7 0V4h4v16h-4Z" fill="currentColor"/>',
    next: '<path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    again: '<path d="M20 11a8 8 0 0 0-14.6-3.5M4 13a8 8 0 0 0 14.6 3.5M5 3v5h5m9 13v-5h-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    share: '<path d="m8.5 10.7 7-4m-7 6.6 7 4" stroke="currentColor" stroke-width="2"/><g fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="12" r="2.8"/><circle cx="18" cy="5.5" r="2.8"/><circle cx="18" cy="18.5" r="2.8"/></g>',
    lock: '<path d="M7 10V7a5 5 0 0 1 10 0v3h1.5v11h-13V10H7Zm2.4 0h5.2V7a2.6 2.6 0 0 0-5.2 0v3Z" fill="currentColor"/>',
    plus: '<path d="M12 4v16M4 12h16" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  };
  function icon(name) {
    var s = el('span', 'bcr-ic');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<svg viewBox="0 0 24 24" focusable="false">' + ICON[name] + '</svg>';
    return s;
  }
  /* Two marks: the version drawn for dark backgrounds and the normal one. CSS shows the one that
     suits the current theme, so a light/dark switch never leaves a white crest on a white card.
     A mark that fails falls back to the other; with neither, the letters. */
  function crestOf(t) {
    var w = el('span', 'bcr-crest');
    function letters() { w.textContent = t.abbr || nick(t.name).slice(0, 3).toUpperCase(); w.classList.add('bcr-mono'); }
    if (!t.logo) { letters(); return w; }
    var normal = String(t.logo);
    var dark = normal.replace('/500/', '/500-dark/');
    var failed = 0;
    function add(cls, url, alt) {
      var i = new global.Image();
      i.alt = '';
      i.className = cls;
      i.onerror = function () {
        if (url !== alt) { url = alt; i.src = alt; return; }
        failed += 1;
        i.remove();
        if (failed >= 2) letters();
      };
      i.src = url;
      w.appendChild(i);
    }
    add('bcr-crest-d', dark, normal);
    add('bcr-crest-l', normal, dark);
    return w;
  }
  function button(cls, ic, text, act, tail) {
    var b = el('button', 'bcr-btn ' + cls);
    b.type = 'button';
    b.appendChild(icon(ic));
    b.appendChild(el('span', '', text));
    if (tail) b.appendChild(icon(tail));
    b.addEventListener('click', act);
    return b;
  }

  /* The full name; the city gives way on a phone so everything fits. */
  function teamName(t) {
    var full = String(t.name || ''), nk = t.nick || nick(full), label = el('span', '');
    if (full.length > nk.length && full.slice(-nk.length) === nk) {
      label.appendChild(el('span', 'bcr-tc', full.slice(0, -nk.length)));
      label.appendChild(global.document.createTextNode(nk));
    } else label.textContent = full;
    return label;
  }

  /*
   * o.away, o.home: { name, nick, abbr, rec, logo, colors }
   * o.one: the run's one prediction. o.cols: [{ h, title, away, home }].
   * o.box, o.again, o.share, o.next: what each button does.
   */
  /**
   * The box score wears the board's team colours, and on a phone shows one team at
   * a time: a switch with each team's logo and projected score stands in for the two
   * team headings. host holds the sheet; pages rebuild the sheet, so host is watched.
   */
  function boxSheet(host, up, o) {
    if (!host) return;
    ['--ca', '--ch', '--ta', '--th'].forEach(function (v) { host.style.setProperty(v, up.style.getPropertyValue(v)); });
    host._box = o;
    if (!host.getAttribute('data-show')) host.setAttribute('data-show', 'away');
    $$('.bxsw', host).forEach(function (n) { n.remove(); });
    function add() {
      /* A phone shows "J. Tatum"; the full name stays in the cell. */
      $$('.bxn:not([data-s]),.bx-pname:not([data-s])', host).forEach(function (n) {
        var w = n.textContent.trim().split(/\s+/);
        n.setAttribute('data-s', w.length > 1 ? w[0].charAt(0) + '. ' + w.slice(1).join(' ') : w[0]);
      });
      var first = $('.boxteam', host);
      if (!first || $('.bxsw', first.parentNode)) return;
      var bar = el('div', 'bxsw');
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', 'Team');
      var names = ['away', 'home'].map(function (side) { var t = host._box[side]; return t.nick || nick(t.name); });
      var brief = host._box.away.abbr && host._box.home.abbr && names.some(function (n) { return n.length > 9; });
      ['away', 'home'].forEach(function (side) {
        var t = host._box[side], b = el('button', 'bxsw-' + side);
        b.type = 'button';
        b.appendChild(crestOf(t));
        b.appendChild(el('span', 'bxsw-n', brief ? t.abbr : names[side === 'away' ? 0 : 1]));
        b.setAttribute('aria-label', t.name + ' ' + (host._box.game || host._box.one)[side]);
        b.appendChild(el('b', '', (host._box.game || host._box.one)[side]));
        b.setAttribute('aria-pressed', String(host.getAttribute('data-show') === side));
        b.addEventListener('click', function () {
          host.setAttribute('data-show', side);
          $$('button', bar).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        });
        bar.appendChild(b);
      });
      first.parentNode.insertBefore(bar, first.parentNode.firstChild);
    }
    if (!host._boxWatch) {
      host._boxWatch = new global.MutationObserver(function () { host._boxAdd(); });
      host._boxWatch.observe(host, { childList: true, subtree: true });
    }
    host._boxAdd = add;
    add();
  }

  /* SIM_S1_LINE_20261226: the projected final by quarter or period, then the totals. */
  function periodCols(p, one, rest) {
    var l = p && p.period_line;
    if (!l || !l.away || !l.home || l.away.length !== l.home.length || !l.away.length) return null;
    var word = SPORT === 'nhl' ? 'Period ' : 'Quarter ';
    var sum = function (a) { return a.reduce(function (t, v) { return t + v; }, 0); };
    var cols = l.away.map(function (v, i) { return { h: String(i + 1), title: word + (i + 1), away: v, home: l.home[i] }; });
    /* a hockey game level after three periods is settled past them */
    if (sum(l.away) !== Number(one.away) || sum(l.home) !== Number(one.home)) {
      cols.push({ h: 'OT', title: 'Overtime or shootout', away: Number(one.away) - sum(l.away), home: Number(one.home) - sum(l.home) });
    }
    cols.push({ h: 'T', title: 'Projected final', away: one.away, home: one.home });
    return cols.concat((rest || []).filter(function (x) { return !/^(PTS|G|GOALS?|T)$/i.test(x.h); }));
  }

  /* SIM_EVERY_RUN_NEW_GAME_20261227: the played game by quarter or period, then its totals.
     line is {away: [..], home: [..]}; anything past the regulation count is overtime. */
  function gameCols(line, game, rest) {
    if (!game || !line || !line.away || !line.home || !line.away.length || !line.home.length) return null;
    /* the engine lists overtime only for a team that scored in it */
    var reg = SPORT === 'nhl' ? 3 : 4, len = Math.max(line.away.length, line.home.length, game.ot ? reg + 1 : 0), extra = len - reg;
    var full = function (a) { a = a.slice(); while (a.length < len) a.push(0); return a; };
    line = { away: full(line.away), home: full(line.home) };
    return line.away.map(function (v, i) {
      var h = i < reg ? String(i + 1) : 'OT' + (extra > 1 ? i - reg + 1 : '');
      return { h: h, title: i < reg ? (SPORT === 'nhl' ? 'Period ' : 'Quarter ') + h : 'Overtime', away: v, home: line.home[i] };
    }).concat([{ h: 'T', title: 'Final', away: game.away, home: game.home }], rest || []);
  }

  /* Play Another Game is always a new game: a shared link's seed leaves the address first. */
  function freshSeed() {
    try {
      var u = new global.URL(global.location.href), had = false;
      ['seed', 'simSeed', 'shared'].forEach(function (k) { if (u.searchParams.has(k)) { u.searchParams.delete(k); had = true; } });
      if (had) global.history.replaceState(global.history.state, '', u.pathname + u.search + u.hash);
    } catch (e) { /* the next run still draws its own seed */ }
  }

  /** The What-If Lab (same 10,000 games as the average) follows the game just played, on every sport. */
  function labAfter(root, anchor) {
    // The lab may arrive before or after this: mark the spot, and move it if it is already here.
    $$('[data-lab-after]', root).forEach(function (n) { n.removeAttribute('data-lab-after'); });
    anchor.setAttribute('data-lab-after', '');
    var host = $('.tsl-host', root) || $('.tsl', root);
    if (!host) return;
    anchor.parentNode.insertBefore(host, anchor.nextSibling);
  }

  function board(o) {
    /* SIM_EVERY_RUN_NEW_GAME_20261227: o.game is the game this run played out. The tiles, the
       winner and the line score are that game; the chance, the spread and the total are the
       averages of every run and say so. */
    var one = o.one, won = one.winner, win = one.win, game = o.game || null;
    var pts = game || one, took = game ? game.winner : won;
    var scored = pts.away != null && pts.away !== '' && pts.home != null && pts.home !== '';
    var c = sideColours(o.away.colors, o.home.colors);
    var root2 = el('section', 'bcr' + (took ? ' bcr-won-' + took : ''));
    root2.style.setProperty('--ca', c.away);
    root2.style.setProperty('--ch', c.home);
    root2.style.setProperty('--ta', inkOf(c.away));
    root2.style.setProperty('--th', inkOf(c.home));
    root2.style.setProperty('--wa', wash(c.away));
    root2.style.setProperty('--wh', wash(c.home));
    root2.style.setProperty('--fa', onFill(c.away));
    root2.style.setProperty('--fh', onFill(c.home));
    root2.setAttribute('aria-label', scored ?
      (game ? 'Simulated final: ' : 'Projected final: ') + o.away.name + ' ' + pts.away + ', ' + o.home.name + ' ' + pts.home :
      o.away.name + ' at ' + o.home.name);

    var head = el('div', 'bcr-head');
    var title = el('div', 'bcr-title');
    var lg = new global.Image();
    lg.alt = '';
    lg.onerror = function () { lg.remove(); };
    lg.src = 'https://a.espncdn.com/i/teamlogos/leagues/500/' + SPORT + '.png';
    title.appendChild(lg);
    title.appendChild(el('span', '', LEAGUE[SPORT] + ' Simulator'));
    head.appendChild(title);
    var sub = el('div', 'bcr-sub');
    sub.textContent = 'Game simulation';
    head.appendChild(sub);
    root2.appendChild(head);

    var frame = el('div', 'bcr-frame');
    var score = el('div', 'bcr-score');
    var tiles = [];
    function team(side) {
      var t = o[side], name = String(t.name || ''), nk = t.nick || nick(name);
      var city = name.length > nk.length && name.slice(-nk.length) === nk ? name.slice(0, -nk.length).trim() : '';
      var cell = el('div', 'bcr-team bcr-' + side + (took === side ? ' bcr-win' : ''));
      cell.appendChild(crestOf(t));
      var id = el('div', 'bcr-id');
      if (city) id.appendChild(el('div', 'bcr-city', city));
      var nickEl = el('div', 'bcr-nick', nk);
      id.appendChild(nickEl);
      if (t.rec) id.appendChild(el('div', 'bcr-rec', '(' + t.rec + ')'));
      cell.appendChild(id);
      var text = scored ? pts[side] : (win ? win[side] + '%' : '');
      if (text !== '') {
        var tile = el('div', 'bcr-tile' + (String(text).length > 2 ? ' bcr-wide' : ''), text);
        tiles.push(tile);
        cell.appendChild(tile);
      }
      return cell;
    }
    /* the longest word of either name sets one size for both, so the two match
       and neither runs into its logo */
    score.style.setProperty('--n', ['away', 'home'].reduce(function (m, side) {
      var nk = o[side].nick || nick(String(o[side].name || ''));
      return Math.max(m, Math.max.apply(null, nk.split(/\s+/).map(function (w) { return w.length; })));
    }, 1));
    score.appendChild(team('away'));
    var mid = el('div', 'bcr-mid');
    mid.appendChild(el('span', '', game ? 'Simulated' : scored ? 'Projected' : 'Chance'));
    mid.appendChild(el('b', '', scored ? (game && game.ot ? 'Final/OT' : 'Final') : 'To win'));
    score.appendChild(mid);
    score.appendChild(team('home'));
    frame.appendChild(score);

    var body = el('div', 'bcr-body');
    var runs = Number(o.sims) > 1 ? Number(o.sims).toLocaleString('en-US') : '';
    /* Two layers, never mixed: the game just played (tiles, line score, box score, play another)
       and, under its own heading, the average of every simulated game. */
    var avg = game ? el('section', 'bcr-avg') : body;
    if (game) {
      var ah = el('h3', 'bcr-avgh', runs ? runs + '-Game Average' : 'Model Average');
      avg.setAttribute('aria-label', ah.textContent);
      avg.appendChild(ah);
      avg.appendChild(el('p', 'bcr-avgsub', 'The score above is one simulated game. These numbers are the average of ' + (runs ? 'all ' + runs + '.' : 'every simulated game.')));
    }
    if (win) {
      var prob = el('div', 'bcr-prob');
      prob.appendChild(el('div', 'bcr-cap', 'Win probability'));
      var row = el('div', 'bcr-probrow');
      row.appendChild(el('span', 'bcr-pc bcr-away' + (won === 'away' ? ' bcr-win' : ''), win.away + '%'));
      var bar = el('div', 'bcr-bar');
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', o.away.name + ' ' + win.away + '%, ' + o.home.name + ' ' + win.home + '%');
      var fill = el('i', '');
      bar.style.setProperty('--p', win.away + '%');
      bar.appendChild(fill);
      row.appendChild(bar);
      row.appendChild(el('span', 'bcr-pc bcr-home' + (won === 'home' ? ' bcr-win' : ''), win.home + '%'));
      prob.appendChild(row);
      avg.appendChild(prob);
    }

    var cards = el('div', 'bcr-cards');
    function card(cls, ic, label, value, note) {
      if (value == null || value === '') return;
      var d = el('div', 'bcr-card ' + cls);
      var k = el('div', 'bcr-k');
      k.appendChild(icon(ic));
      k.appendChild(el('span', '', label));
      d.appendChild(k);
      var v = el('div', 'bcr-v');
      v.appendChild(value.nodeType ? value : global.document.createTextNode(value));
      d.appendChild(v);
      if (note) d.appendChild(el('div', 'bcr-note', note));
      cards.appendChild(d);
    }
    /* The margin belongs to the projected final; the spread and total are averages. Each says which. */
    var unit = { mlb: 'run', nhl: 'goal' }[SPORT] || 'point';
    var gap = scored ? Math.abs(Number(one.away) - Number(one.home)) : 0;
    card('bcr-pick', 'trophy', game ? 'Model favorite' : 'Predicted winner', won ? teamName(o[won]) : 'Even game',
      game ? (won && win ? 'Wins ' + win[won] + '% of games' : '') : won && gap ? 'Projected margin: ' + gap + ' ' + unit + (gap === 1 ? '' : 's') : '');
    if (game && o.avg) {
      cards.classList.add('bcr-cards4');
      card('bcr-mean', 'bars', 'Average score', (o.away.abbr || nick(o.away.name)) + ' ' + o.avg.away + ', ' + (o.home.abbr || nick(o.home.name)) + ' ' + o.avg.home, 'Mean ' + unit + 's per game');
    }
    card('', 'scales', 'Model spread', one.spread, 'Average margin');
    card('', 'rise', 'Projected total', one.total, 'Average ' + unit + 's');
    avg.appendChild(cards);

    var line = el('div', 'bcr-row');
    var cols = (o.cols || []).filter(function (x) { return x.away != null && x.home != null && x.away !== '' && x.home !== ''; });
    if (game && !o.lineScore) cols = [];
    /* the scoreboard already shows the score: the line below carries only the other totals */
    if (!o.lineScore && scored && cols.length && String(cols[0].away) === String(one.away) && String(cols[0].home) === String(one.home)) cols = cols.slice(1);
    if (cols.length) {
      var table = el('table', 'bcr-table');
      table.appendChild(el('caption', '', o.lineScore ? 'Line score' : 'Projected team totals'));
      if (o.lineScore) table.classList.add('bcr-linescore');
      var tr = el('tr', '');
      var first = el('th', '', 'Team');
      first.scope = 'col';
      tr.appendChild(first);
      cols.forEach(function (x) {
        var th = el('th', '', x.h);
        th.scope = 'col';
        if (x.title) { th.title = x.title; th.setAttribute('aria-label', x.title); }
        tr.appendChild(th);
      });
      var thead = el('thead', '');
      thead.appendChild(tr);
      table.appendChild(thead);
      var tbody = el('tbody', '');
      ['away', 'home'].forEach(function (side) {
        var r = el('tr', 'bcr-' + side + (took === side ? ' bcr-win' : ''));
        var th = el('th', '');
        th.scope = 'row';
        var wrap = el('span', 'bcr-tn');
        wrap.appendChild(crestOf(o[side]));
        wrap.appendChild(teamName(o[side]));
        th.appendChild(wrap);
        r.appendChild(th);
        cols.forEach(function (x) { r.appendChild(el('td', '', x[side])); });
        tbody.appendChild(r);
      });
      table.appendChild(tbody);
      var tw = el('div', 'bcr-tablebox');
      tw.appendChild(table);
      line.appendChild(tw);
    }
    if (o.box) line.appendChild(button('bcr-boxlink', 'bars', 'View Box Score', o.box, 'next'));
    if (line.children.length) body.appendChild(line);

    var acts = el('div', 'bcr-actions');
    acts.appendChild(button('tmr-ss-launch tmr-ss-score', 'share', 'Share Result Card', o.share));
    if (global.TMRZooBridge && global.TMRZooBridge.place) {
      var zoo = el('div', 'bcr-zoo');
      global.TMRZooBridge.place(zoo);
      acts.appendChild(zoo);
    }
    /* the pick, and any sportsbook price printed with it, sits under everything the model says */
    var pick = el('div', 'bcr-lockrow');
    if (won && !o.past && global.TMRSimBoard && global.TMRSimBoard.lock) {
      pick.appendChild(button('bcr-lock', 'lock', game ? 'Lock ' + (o[won].abbr || nick(o[won].name)) + ' as Verified Pick' : 'Lock as Verified Pick', function () {
        global.TMRSimBoard.lock({ sport: SPORT, pick: o[won].name, away: o.away.name, home: o.home.name });
      }));
    }
    acts.insertBefore(button('bcr-again', 'again', 'Play Another Game', o.again), acts.firstChild);
    acts.appendChild(button('bcr-next', 'plus', 'New Matchup', o.next));
    body.appendChild(acts);
    if (game) body.appendChild(avg);
    body.appendChild(pick);
    /* PHASE4_20261215 + PHASE6: 1-click cross-tool research links directly from every simulation result */
    var cross = el('nav', 'bcr-cross');
    cross.setAttribute('aria-label', 'Continue researching this matchup');
    var tsHref = '/trendspotter/';
    if (LEAGUE[SPORT]) {
      tsHref += '?sport=' + encodeURIComponent(LEAGUE[SPORT]);
      if (o.away && o.home && o.away.name && o.home.name) {
        tsHref += '&matchup=' + encodeURIComponent(o.away.name + '@' + o.home.name);
      }
    }
    [
      ['BetLegend Pro History', '/betlegend-pro/app/#matchup'],
      ['Watchdog Sharp Consensus', '/pro/picks/#board'],
      ['Trend Spotter', tsHref],
      ['Model Builder', '/model-builder/'],
    ].forEach(function (item) {
      var a = el('a', 'bcr-cross-link', item[0] + ' \u2192');
      a.href = item[1];
      cross.appendChild(a);
    });
    body.appendChild(cross);
    /* the measured record of this model sits further down the page: one tap from the result */
    var rec = ['modelAccuracy', 'live-accuracy', 'accuracy'].filter(function (id) { return document.getElementById(id); })[0];
    if (rec) {
      var al = el('a', 'bcr-record', 'How accurate is this model?');
      al.href = '#' + rec;
      body.appendChild(al);
    }
    frame.appendChild(body);
    root2.appendChild(frame);
    if (scored) tiles.forEach(countUp);
    return root2;
  }
  /* The board already shows these three; the cards under it keep only what is new. */
  function dropRepeats(host) {
    $$('.kpis', host).forEach(function (k) {
      $$('.kpi', k).forEach(function (x) {
        var label = $('.k', x);
        if (label && /^(predicted winner|model spread|projected total)$/i.test(label.textContent.trim())) x.remove();
      });
      if (!k.children.length) k.remove();
    });
  }

  /* ---------- NBA and NHL ------------------------------------------------ */

  function bootLeagueApp() {
    var S = global.TMRSim;
    var app = global.TMRNhlSim || global.TMRNbaSim;
    if (!S || !app) return;
    var setup = $('#setup');
    var runBtn = $('#runBtn');
    var box = $('#result');

    function view(t) {
      if (!t) return null;
      var r = t.record;
      return {
        key: t.ref,
        name: t.name,
        short: t.common || nick(t.name),
        rec: r && r.wins !== undefined ? r.wins + '-' + r.losses + (r.otLosses !== undefined ? '-' + r.otLosses : '') : '',
        color: glow(t.color, t.altColor),
        crest: function (size) { return S.crest(t, size || 168); },
      };
    }

    var stage = makeStage({
      run: runBtn,
      teams: function () { return (app.teams || []).map(view); },
      choose: function (side, ref) {
        var other = side === 'away' ? 'home' : 'away';
        var was = app.state[side];
        if (app.state[other] === ref && was) {
          app.nodes[other].value = was;
          app.nodes[other].dispatchEvent(new global.Event('change', { bubbles: true }));
        }
        app.nodes[side].value = ref;
        app.nodes[side].dispatchEvent(new global.Event('change', { bubbles: true }));
        $$('#games .game').forEach(function (x) { x.classList.remove('sel'); });
        stage.kicker('Custom matchup');
      },
    });
    setup.insertBefore(stage.node, setup.firstChild);
    var lineups = null;

    var set = fold('bc-set', 'Game settings');
    ['#modebar', '.slatebar', '#customPane', '#extraControls', '.setgrid'].forEach(function (s) {
      var n = $(s, setup);
      if (n) set.body.appendChild(n);
    });
    var pre = $('.prerun', setup);
    if (pre) set.body.appendChild(pre);
    setup.appendChild(set.d);
    if (global.TMRLineups) {
      lineups = global.TMRLineups.league(app, app === global.TMRNhlSim ? 'nhl' : 'nba');
      setup.insertBefore(lineups.node, stage.node.nextSibling);
    }

    function paint() {
      if (lineups) lineups.refresh();
      var t = app.currentTeams();
      runBtn.disabled = !t.away || !t.home || t.away.ref === t.home.ref;
      stage.set('away', view(t.away));
      stage.set('home', view(t.home));
      if (t.away || t.home) stage.wait(false);
      if (t.away && t.home) {
        var kNode = $('.bc-kick', stage.node);
        if (kNode && (!kNode.textContent || kNode.textContent === 'Choose a matchup')) {
          stage.kicker('Selected matchup');
        }
      }
    }
    var renderPrerun = app.renderPrerun;
    app.renderPrerun = function () {
      renderPrerun.apply(app, arguments);
      paint();
    };
    paint();

    /* The slate selects, the Simulate button runs. */
    var host = $('#games');
    var games = [];
    var renderSchedule = app.renderSchedule;
    app.renderSchedule = function (d) {
      games = (d && d.games) || [];
      renderSchedule.apply(app, arguments);
      autoPick();
      if (app.pickUpcoming) app.pickUpcoming();
    };
    function select(card) {
      var cards = $$('.game', host);
      var g = games[cards.indexOf(card)];
      if (!g) return false;
      cards.forEach(function (x) { x.classList.remove('sel'); });
      card.classList.add('sel');
      app.nodes.away.value = g.away.ref;
      app.nodes.home.value = g.home.ref;
      app.state.away = g.away.ref;
      app.state.home = g.home.ref;
      app.state.venue = g.neutralSite ? 'neutral' : 'home';
      $$('button', app.nodes.venueSeg).forEach(function (x) {
        x.classList.toggle('on', x.getAttribute('data-venue') === app.state.venue);
      });
      app.clearScenario();
      if (app.cfg.onMatchupChanged) app.cfg.onMatchupChanged(app);
      app.renderPrerun();
      stage.kicker(g.state === 'post' ? 'Replay' : g.state === 'in' ? 'In progress' : 'Selected matchup');
      return true;
    }
    function take(e, card) {
      if (!select(card)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      var b = stage.node.getBoundingClientRect();
      if (b.top < 60 || b.bottom > global.innerHeight) {
        stage.node.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
      }
    }
    function onCard(e) {
      var card = e.target && e.target.closest ? e.target.closest('#games .game') : null;
      if (card) take(e, card);
    }
    global.addEventListener('click', onCard, true);
    global.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') onCard(e);
    }, true);
    /* Open on the next game rather than two empty slots. Selects; never runs. */
    function autoPick() {
      if (app.state.away || app.state.home) return;
      var cards = $$('.game', host);
      for (var i = 0; i < cards.length; i += 1) {
        var g = games[i];
        if (g && g.state === 'pre' && Date.parse(g.startsAt) > Date.now()) { select(cards[i]); return; }
      }
    }
    stage.kicker('Choose a matchup');
    if (!app.state.away && !app.state.home) {
      stage.wait(true);
      global.setTimeout(function () { stage.wait(false); }, 6000);
    }
    app.pickUpcoming = function () {
      if (app.state.away || app.state.home || !app.teams || !app.upcomingBoard) return;
      if (new URLSearchParams(global.location.search).has('away')) return;
      var g = app.upcomingBoard.find(function (x) { return Date.parse(x.commence_time) > Date.now() + 300000; });
      if (!g) return;
      function team(side) { return app.teams.find(function (t) { return t.abbr === side.abbr; }); }
      var a = team(g.away), h = team(g.home);
      if (!a || !h || a.ref === h.ref) return;
      app.nodes.away.value = app.state.away = a.ref;
      app.nodes.home.value = app.state.home = h.ref;
      app.clearScenario();
      if (app.cfg.onMatchupChanged) app.cfg.onMatchupChanged(app);
      app.renderPrerun();
      stage.kicker(new Date(g.commence_time).toLocaleString([], {weekday:'short', hour:'numeric', minute:'2-digit', timeZoneName:'short'}));
    };
    app.pickUpcoming();

    function dress() {
      var sb = $('.sb', box);
      var d = app.lastResult;
      if (!sb || sb.getAttribute('data-bc') || !d || !d.matchup) return;
      stage.busy(false);
      sb.setAttribute('data-bc', '1');
      tabCue(box);
      var a = d.matchup.away, h = d.matchup.home;
      sides(box, glow(a.color, a.altColor), glow(h.color, h.altColor));
      var sport = app === global.TMRNhlSim ? 'nhl' : 'nba';
      var team = function (t) {
        return { name: t.name, nick: t.common || t.nickname, abbr: t.abbr, rec: view(t).rec, logo: t.logo, colors: [t.color, t.altColor] };
      };
      var press = function (s) { var b = $('.actionbar ' + s, box); if (b) b.click(); };
      var shown = S.onePrediction(sport, d);
      var played = S.playedGame(sport, d);
      var byPeriod = played ? gameCols(played.line, played, played.totals) : periodCols(d.projection, shown, sb._cols);
      var mean = d.projection && d.projection.projected_score;
      var info = {
        away: team(a),
        home: team(h),
        one: shown,
        game: played,
        sims: d.meta && d.meta.simulations,
        avg: mean && mean.away != null ? { away: Number(mean.away).toFixed(1), home: Number(mean.home).toFixed(1) } : null,
        lineScore: !!byPeriod,
        cols: byPeriod || sb._cols,
        box: function () {
          var tab = $$('.tabs button', box).filter(function (b) { return /box score/i.test(b.textContent); })[0];
          if (tab) { tab.click(); goTo(tab.closest('.panel') || tab); }
        },
        /* The page's own controls, so the gate and the meter see the same press. */
        again: function () { press('button.primary'); },
        share: function () { press('button.tmr-ss-launch'); },
        next: function () { goTo(stage.node); stage.picker.flow(); },
      };
      var up = board(info);
      boxSheet(box, up, info);
      /* The board opens the results; the quiet actions and notes follow it. */
      box.insertBefore(up, box.firstChild);
      sb.remove();
      dropRepeats(box);
      /* Then the box score; where the data came from closes the page. */
      var sheet = $('.tabs', box), fresh = $('.freshness', box);
      if (sheet) box.insertBefore(sheet.closest('.panel') || sheet, up.nextSibling);
      labAfter(box, sheet ? sheet.closest('.panel') || sheet : up);
      if (fresh) box.appendChild(fresh);

      box.classList.add('bc-show');
      box.style.minHeight = '';
      goTo(box);
    }
    new global.MutationObserver(dress).observe(box, { childList: true });
    var setState = app.setState;
    app.setState = function (kind, message, retry) {
      if (kind === 'error') {
        setState.call(app, 'idle');
        box.style.minHeight = '';
        stage.fail(!message || message === 'Request failed' ? 'The simulation did not finish.' : message, retry);
        return;
      }
      stage.fail(null);
      setState.apply(app, arguments);
    };
    var run = app.run;
    app.run = function () {
      stage.busy(true);
      var out = run.apply(app, arguments);
      var done = function () { stage.busy(false); if (lineups) lineups.refresh(); };
      if (out && out.then) out.then(done, done);
      return out;
    };
    ready();
  }

  /* ---------- NFL -------------------------------------------------------- */

  /* eslint no-undef: the page's own classic script declares these globals. */
  function bootNfl() {
    var pg = global;
    var featBtn = $('#featBtn');
    var setup = $('.setup');
    var box = $('#result');
    if (!featBtn || !setup || typeof pg.teamMark !== 'function') { ready(); return; }
    /* const STATE is script scoped, not a window property. */
    /* global STATE, col, ESPNABBR */
    var state = function () { return STATE; };
    var colour = function (abbr) { return glow(col(abbr)); };
    /* Second colours, for clubs whose first one disappears on navy or matches the other side. */
    var NFL_ALT = { ARI: '#ffb612', ATL: '#a5acaf', BAL: '#9e7c0c', BUF: '#c60c30', CAR: '#bfc0bf', CHI: '#c83803', CIN: '#fb4f14',
      CLE: '#ff3c00', DAL: '#869397', DEN: '#002244', DET: '#b0b7bc', GB: '#ffb612', HOU: '#a71930', IND: '#a2aaad', JAX: '#d7a22a',
      KC: '#ffb81c', LA: '#ffa300', LAC: '#ffc20e', LV: '#a5acaf', MIA: '#fc4c02', MIN: '#ffc62f', NE: '#c60c30', NO: '#d3bc8d',
      NYG: '#a71930', NYJ: '#125740', PHI: '#a5acaf', PIT: '#a5acaf', SEA: '#69be28', SF: '#b3995d', TB: '#ff7900', TEN: '#4b92db', WAS: '#ffb612' };

    function view(abbr, name, key) {
      return {
        key: key || abbr,
        name: name,
        short: nick(name),
        rec: '',
        color: colour(abbr),
        crest: function (size) { return pg.teamMark(abbr, size || 168); },
      };
    }
    var cur = { away: null, home: null };
    var lineups = null;
    /* m names the matchup for the lineups card: {ref} for a scheduled game, {home, away} otherwise. */
    function show(a, h, kicker, runner, m) {
      cur.away = a; cur.home = h;
      if (lineups) lineups.matchup(m);
      stage.wait(false);
      stage.set('away', a);
      stage.set('home', h);
      stage.kicker(kicker);
      featBtn.disabled = false;
      featBtn.textContent = 'Run Simulation';
      if (runner) featBtn.onclick = runner;
    }

    var stage = makeStage({
      run: featBtn,
      teams: function () {
        return (state().teams || []).map(function (t) { return view(t.abbr, t.name, t.ref); });
      },
      choose: function (side, ref) {
        var st = state();
        var byAbbr = function (v) {
          return v && (st.teams || []).filter(function (t) { return t.abbr === v.abbr0 || t.ref === v.key; })[0];
        };
        var teamOf = function (r) { return (st.teams || []).filter(function (t) { return t.ref === r; })[0]; };
        var picked = teamOf(ref);
        var other = byAbbr(cur[side === 'away' ? 'home' : 'away']);
        if (!picked) return;
        if (st.mode !== 'custom') {
          pg.setMode('custom');
          $('#games').style.display = '';
        }
        var a = side === 'away' ? picked : other;
        var h = side === 'home' ? picked : other;
        if (!a || !h || a.ref === h.ref) {
          var alt = (st.teams || []).filter(function (t) { return t.ref !== picked.ref; })[0];
          if (side === 'away') h = (h && h.ref !== picked.ref) ? h : alt; else a = (a && a.ref !== picked.ref) ? a : alt;
        }
        st.t1 = a.ref; st.t2 = h.ref;
        $('#t1').value = a.ref; $('#t2').value = h.ref;
        st.venue = 'team2';
        st.lastRun = null;
        pg.relabelVenue(); pg.updateChips();
        $$('#games .game').forEach(function (c) { pg.markCard(c, false); });
      },
    });
    setup.insertBefore(stage.node, setup.firstChild);
    /* quiet placeholders, not empty names, until the schedule names a game */
    stage.kicker('Finding the next game');
    stage.wait(true);
    global.setTimeout(function () { stage.wait(false); if (!cur.away) { stage.set('away', null); stage.set('home', null); stage.kicker('Choose a matchup'); } }, 8000);
    var games = $('#games');
    setup.insertBefore(games, stage.node.nextSibling);
    var set = fold('bc-set', 'Game settings');
    ['#modebar', '#weeklyControls', '#customControls', '#advSettings'].forEach(function (s) {
      var n = $(s, setup);
      if (n) set.body.appendChild(n);
    });
    setup.insertBefore(set.d, games.nextSibling);

    if (global.TMRLineups && typeof pg.nflApi === 'function') {
      lineups = global.TMRLineups.nfl();
      setup.insertBefore(lineups.node, stage.node.nextSibling);
    }

    /* The page's own featured game fills the stage. */
    function featuredRef() {
      var o = state().feat;
      return !o ? null : o.kind === 'game' ? { ref: o.g.ref } : { home: o.h.ref, away: o.a.ref };
    }
    function fromFeatured() {
      var marks = $$('#featTitle .team');
      if (marks.length < 2) return;
      var read = function (m) {
        var b = $('.badge', m);
        var v = view(b ? b.textContent : '', ($('.tn', m) || {}).textContent || '');
        v.abbr0 = b ? b.textContent : '';
        return v;
      };
      if (state().selRef && cur.picked) return;
      /* A late schedule or live board answer never replaces the two teams the visitor chose. */
      if (state().mode === 'custom' && syncCustom()) return;
      var keep = featBtn.onclick;
      cur.featured = keep;
      show(read(marks[0]), read(marks[1]), ($('#featWhen') || {}).textContent ? $('#featKicker').textContent + ' · ' + $('#featWhen').textContent : $('#featKicker').textContent, keep, featuredRef());
    }
    new global.MutationObserver(fromFeatured).observe($('#featTitle'), { childList: true });
    new global.MutationObserver(function () {
      if (featBtn.textContent !== 'Run Simulation' && !featBtn.disabled) { featBtn.textContent = 'Run Simulation'; }
    }).observe(featBtn, { childList: true });
    fromFeatured();

    /* SIM_S1_CUSTOM_SYNC_20261226: in Custom Matchup the stage always shows, and its
       button always runs, exactly the two teams and venue in the page's own controls,
       however they were changed (mode tab, either select, swap, venue, team grid). */
    function hosts() {
      var st = state();
      var t = function (r) { return (st.teams || []).filter(function (x) { return x.ref === r; })[0]; };
      var a = t(st.t1), b = t(st.t2);
      if (!a || !b || a.ref === b.ref) return null;
      /* runCustom's own order: Team 2 hosts unless Team 1 does; a neutral field lists Team 1 as home. */
      return st.venue === 'team1' || st.venue === 'neutral' ? { away: b, home: a } : { away: a, home: b };
    }
    function syncCustom() {
      var m = hosts();
      if (!m) return false;
      var v = function (t) { var x = view(t.abbr, t.name, t.ref); x.abbr0 = t.abbr; return x; };
      show(v(m.away), v(m.home), state().venue === 'neutral' ? 'Custom matchup · Neutral field' : 'Custom matchup',
        function () { pg.runCustom(null); }, { home: m.home.ref, away: m.away.ref });
      featBtn.setAttribute('aria-label', 'Run Simulation: ' + m.away.name + (state().venue === 'neutral' ? ' vs ' : ' at ') + m.home.name);
      return true;
    }
    function syncWeekly() {
      var st = state();
      var g = (st.games || []).filter(function (x) { return x.ref === st.selRef; })[0];
      if (!g) { if (cur.featured) { featBtn.onclick = cur.featured; fromFeatured(); } return; }
      var a = view(g.away_abbr, g.away); a.abbr0 = g.away_abbr;
      var h = view(g.home_abbr, g.home); h.abbr0 = g.home_abbr;
      show(a, h, 'Selected game', function () { pg.pickGame(g); }, { ref: g.ref });
      featBtn.setAttribute('aria-label', 'Run Simulation: ' + g.away + ' at ' + g.home);
    }
    var updateChips = pg.updateChips;
    pg.updateChips = function () {
      var r = updateChips.apply(this, arguments);
      if (state().mode === 'custom') { cur.custom = syncCustom() || cur.custom; }
      else if (cur.custom) { cur.custom = false; syncWeekly(); }
      return r;
    };

    /* Tap a card to select it. */
    global.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest || t.closest('.g-sim')) return;
      var card = t.closest('#games .game');
      if (!card) return;
      e.stopImmediatePropagation();
      var st = state();
      var g = (st.games || []).filter(function (x) { return x.ref === card.dataset.ref; })[0];
      if (!g) return;
      st.selRef = g.ref;
      $$('#games .game').forEach(function (c) { pg.markCard(c, c === card); });
      if (global.TMRSimGate && global.TMRSimGate.markConfigured) global.TMRSimGate.markConfigured({ control: 'game' });
      cur.picked = true;
      var a = view(g.away_abbr, g.away); a.abbr0 = g.away_abbr;
      var h = view(g.home_abbr, g.home); h.abbr0 = g.home_abbr;
      if (st.mode !== 'weekly') { pg.setMode('weekly'); }
      show(a, h, 'Selected game', function () { pg.pickGame(g); }, { ref: g.ref });
      stage.node.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
    }, true);

    var renderResult = pg.renderResult;
    pg.renderResult = function (out, d) {
      var r = renderResult.apply(this, arguments);
      try { dress(out, d); } catch (e) { /* a dressing failure never costs the result */ }
      if (lineups) lineups.refresh();
      stage.busy(false);
      return r;
    };
    var startProgress = pg.startProgress;
    pg.startProgress = function () {
      stage.busy(true);
      return startProgress.apply(this, arguments);
    };
    var simRunError = pg.simRunError;
    if (simRunError) {
      pg.simRunError = function () {
        stage.busy(false);
        return simRunError.apply(this, arguments);
      };
    }

    /* the played game's box score, or the projected one when there is none */
    function boxTabOf(out) { return $('#simTab_box', out) || $('#simTab_proj', out); }
    function meanScore(p) {
      var m = p && p.score_simulated_mean;
      return m && isFinite(m.away) && isFinite(m.home) ? { away: Number(m.away).toFixed(1), home: Number(m.home).toFixed(1) } : null;
    }
    function dress(out, d) {
      var mh = $('#simHeadline', out);
      if (!mh || !d || !d.game) return;
      var g = d.game, p = d.projection;
      var aAbbr = g.away_abbr, hAbbr = g.home_abbr;
      sides(out, colour(aAbbr), colour(hAbbr));
      out.classList.add('bc-show');
      tabCue(out);

      var one = pg.onePrediction(p, aAbbr, hAbbr);
      var logo = function (abbr) { return ESPNABBR[abbr] ? 'https://a.espncdn.com/i/teamlogos/nfl/500/' + ESPNABBR[abbr] + '.png' : ''; };
      var press = function (s) { var b = $(s, mh); if (b) b.click(); };
      var again = mh.lastElementChild;
      var yards = function (h, title, key) {
        return { h: h, title: title, away: pg.teamYards(d, 'away', key), home: pg.teamYards(d, 'home', key) };
      };
      var totals = [yards('PASS', 'Projected passing yards', 'pass_yards'), yards('RUSH', 'Projected rushing yards', 'rush_yards')];
      var rep = d.box_score && !d.box_score.unavailable && d.box_score.representative || null;
      var game = pg.simGame ? pg.simGame(rep) : null;
      var stat = function (h, title, key) {
        var a = rep.away.summary, b = rep.home.summary;
        return { h: h, title: title, away: a && a[key], home: b && b[key] };
      };
      var played = game && rep.away && rep.home ? gameCols({ away: rep.away.line, home: rep.home.line }, game,
        [stat('PASS', 'Net passing yards', 'net_pass_yards'), stat('RUSH', 'Rushing yards', 'rush_yards')]) : null;
      var info = {
        game: game,
        sims: d.meta && d.meta.simulations,
        avg: game ? meanScore(p) : null,
        away: { name: g.away, abbr: aAbbr, logo: logo(aAbbr), colors: [col(aAbbr), NFL_ALT[aAbbr]] },
        home: { name: g.home, abbr: hAbbr, logo: logo(hAbbr), colors: [col(hAbbr), NFL_ALT[hAbbr]] },
        one: one,
        /* a game already played cannot be locked as a pick */
        past: !!(g.final || (g.kickoff_utc && Date.parse(g.kickoff_utc) < Date.now()) || /final|completed|played/i.test(g.status || '')),
        lineScore: !!(game ? played : periodCols(p, one)),
        cols: played || periodCols(p, one, totals) || [{ h: 'PTS', title: 'Projected points', away: one.away, home: one.home }].concat(totals),
        box: boxTabOf(out) ? function () {
          var tab = boxTabOf(out);
          var f = tab.closest('details');
          if (f) f.open = true;
          tab.click();
          goTo(f || tab.closest('.panel') || tab);
        } : null,
        again: function () { var b = $('button', again); if (b) b.click(); },
        share: function () { press('.tmr-ss-main'); },
        next: function () { goTo(stage.node); stage.picker.flow(); },
      };
      var up = board(info);
      boxSheet(out, up, info);
      mh.insertBefore(up, mh.firstChild);
      mh.classList.add('bcr-host');
      again.classList.add('bcr-off');
      $$('.mh-grid,.tmr-ss-row', mh).forEach(function (n) { n.remove(); });
      dropRepeats(out);

      var sharePanel = $('#nflSharePanel', out);
      if (sharePanel) {
        var fc = fold('bc-charts', 'Share card');
        sharePanel.parentNode.insertBefore(fc.d, sharePanel);
        fc.body.appendChild(sharePanel);
      }
      /* The box score comes straight after the scoreboard, as on the other sports. */
      var boxTab = boxTabOf(out);
      var tabsPanel = boxTab ? boxTab.closest('.panel') : null;
      if (boxTab) boxTab.click();
      if (tabsPanel) {
        mh.parentNode.insertBefore(tabsPanel, mh.nextSibling);
        var take = $('#simConvertPanel', out);
        if (take) tabsPanel.parentNode.insertBefore(take, tabsPanel.nextSibling);
        labAfter(out, tabsPanel);
      }
      goTo(box);
    }

    ready();
  }

  /* ---------- MLB -------------------------------------------------------- */

  function bootMlb() {
    var api = global.TMRMlbSimulator;
    var run = $('#runSimulationButton');
    var work = $('.sim-workspace');
    var score = $('.sim-score-panel');
    var control = $('.sim-control-panel');
    if (!api || !run || !work || !control) { ready(); return; }
    var main = $('main');
    var sel = { away: $('#awayTeamSelect'), home: $('#homeTeamSelect') };
    var pit = { away: $('#awayPitcherSelect'), home: $('#homePitcherSelect') };
    var ident = { away: $('#awayPickerIdentity'), home: $('#homePickerIdentity') };

    function logoFor(abbr) {
      var t = (api.localTeams || []).filter(function (x) { return x.abbreviation === abbr; })[0];
      return t;
    }
    function current(side) {
      var s = sel[side];
      if (!s || !s.value) return null;
      var o = s.options[s.selectedIndex];
      var src = ident[side] ? $('img', ident[side]) : null;
      var starter = pit[side] && pit[side].value ? pit[side].options[pit[side].selectedIndex].text : '';
      return {
        key: s.value,
        name: o ? o.text : '',
        rec: /preparing|select|choose/i.test(starter) ? '' : starter.split(' (')[0],
        color: '#1f8fff',
        crest: function (size) {
          var w = el('span', 'bc-mono');
          if (src) { var i = new global.Image(); i.src = src.src; i.alt = ''; w.appendChild(i); } else { w.textContent = nick(o ? o.text : '').slice(0, 3).toUpperCase(); }
          void size;
          return w;
        },
      };
    }
    var stage = makeStage({
      run: run,
      teams: function () {
        return Array.prototype.slice.call(sel.away.options).filter(function (o) { return o.value; }).map(function (o) {
          var slug = o.value.replace('current-', '');
          return {
            key: o.value,
            name: o.text,
            crest: function () {
              var w = el('span', 'bc-mono');
              var i = new global.Image();
              i.alt = ''; i.loading = 'eager';
              i.onerror = function () { w.textContent = slug.toUpperCase(); };
              i.src = 'https://a.espncdn.com/i/teamlogos/mlb/500/' + slug + '.png';
              w.appendChild(i);
              return w;
            },
          };
        });
      },
      choose: function (side, key) {
        var s = sel[side];
        s.value = key;
        s.dispatchEvent(new global.Event('change', { bubbles: true }));
        stage.kicker('Custom matchup');
      },
    });
    void logoFor;

    /* The title stays; the pitch goes to About with the rest. */
    var hero = $('.simv2-hero', main);
    var h1 = hero ? $('h1', hero) : null;
    var title = el('header', 'bc-title');
    if (h1) title.appendChild(h1);
    /* Breadcrumb, sport switcher, title, tool: the same order the other three
       simulators have in the page itself, not only on screen. */
    var above = null;
    ['nav', '.breadcrumb', '.simds-switch'].forEach(function (s) {
      $$(':scope > ' + s, main).forEach(function (n) {
        if (!above || (above.compareDocumentPosition(n) & 4)) above = n;
      });
    });
    main.insertBefore(title, above ? above.nextSibling : main.firstChild);

    var tool = el('section', 'setup bc-mlb-tool');
    tool.appendChild(stage.node);
    var lineups = global.TMRLineups ? global.TMRLineups.mlb(control) : null;
    if (lineups) tool.appendChild(lineups.node);
    var set = fold('bc-set', 'Game settings');
    set.body.appendChild(control);
    tool.appendChild(set.d);
    main.insertBefore(tool, title.nextSibling);

    /* Everything past the box score sits behind one control. */
    var detail = fold('bc-detail', 'Projection, bullpens and notes');
    ['#projectionShell', '#probabilityLab', '#modelVsMarket', '#bullpenPanel',
      '.sim-compare-panel', '.sim-notes-panel', '#simcConversionPanel'].forEach(function (s) {
      var n = $(s, work);
      if (n) detail.body.appendChild(n);
    });
    if (detail.body.children.length) work.appendChild(detail.d);

    function paint() {
      stage.set('away', current('away'));
      stage.set('home', current('home'));
      if (lineups) lineups.refresh();
    }
    ['away', 'home'].forEach(function (s) {
      if (ident[s]) new global.MutationObserver(paint).observe(ident[s], { childList: true, subtree: true });
      if (pit[s]) pit[s].addEventListener('change', paint);
    });

    /* Offseason: open on the World Series the banner already names. Selecting is
       not a visitor's configuring, so the funnel listener is kept out of it. */
    var banner = $('.mlb-season-banner');
    var phase = banner ? banner.getAttribute('data-mlb-phase') : '';
    stage.kicker(phase === 'complete' ? 'Offseason' : 'Next game');
    function preset() {
      /* The page always fills two teams. A link that names a matchup wins. */
      if (global.location.search || (api.state && api.state.restored)) { paint(); return; }
      var txt = banner ? banner.textContent : '';
      var m = /the ([A-Z].+?) won the World Series\. They beat the (.+?) \d/.exec(txt);
      if (!m) return;
      var find = function (name) {
        return Array.prototype.slice.call(sel.away.options).filter(function (o) { return o.text.indexOf(name) >= 0; })[0];
      };
      var w = find(m[1]), l = find(m[2]);
      if (!w || !l) return;
      /* One at a time: each change rebuilds both selects from state. */
      var gate = global.TMRSimGate;
      var mark = gate && gate.markConfigured;
      if (mark) gate.markConfigured = function () {};
      sel.away.value = l.value;
      sel.away.dispatchEvent(new global.Event('change'));
      sel.home.value = w.value;
      sel.home.dispatchEvent(new global.Event('change'));
      if (mark) gate.markConfigured = mark;
      stage.kicker('World Series rematch');
    }
    var tries = 0;
    (function wait() {
      if (sel.away.options.length > 5) { preset(); paint(); return; }
      tries += 1;
      if (tries < 40) global.setTimeout(wait, 150);
    }());

    root.classList.add('bc-idle');
    var top = $('#topScoreboard');
    function dress() {
      if (!top || top.getAttribute('data-state') === 'empty') return;
      var sim = api.state && api.state.simulation;
      if (!sim || $('.bcr', top)) return;
      var fresh = sim !== dress.last;
      dress.last = sim;
      stage.busy(false);
      root.classList.remove('bc-idle');
      var late = ['#simcConversionPanel', '#postseasonPanel'];
      late.forEach(function (s) {
        var p = $(s);
        if (p && !detail.d.contains(p)) detail.body.appendChild(p);
      });
      var proLine = $('#tpfSimLine');
      if (proLine && $('.tpf-offer', proLine)) proLine.classList.add('bc-proline', 'bc-proline-inline');
      var one = api.onePrediction(sim);
      var lines = sim.averages ? api.projectedBox(sim, one) : null;
      var game = lines && lines.away.played && api.playedGame ? api.playedGame(sim) : null;
      var mean = function (v) { return isFinite(Number(v)) && v != null ? Number(v).toFixed(1) : null; };
      var team = function (side) {
        var t = sim[side];
        return { name: t.name, abbr: t.abbreviation, logo: api.teamLogoUrl(t), colors: t.abbreviation === 'ARI' ? ['#a71930', '#30ced8'] : api.teamColors(t) };
      };
      var stat = function (h, title, key) {
        return { h: h, title: title, away: lines && lines.away.team[key], home: lines && lines.home.team[key] };
      };
      var press = function (s) { var b = $(s); if (b) b.click(); };
      top.textContent = '';
      var info = {
        away: team('away'),
        home: team('home'),
        one: one,
        game: game,
        sims: api.gamesRun ? api.gamesRun(sim) : null,
        avg: game && mean(sim.awayRuns) !== null && mean(sim.homeRuns) !== null ? { away: mean(sim.awayRuns), home: mean(sim.homeRuns) } : null,
        past: [sim.away, sim.home].some(function (t) { return t && t.era === 'historical'; }),
        /* MLB_ESPN_BOX_20261209: the shown game's line score, inning by inning, then R H E */
        lineScore: !!game,
        cols: (game ? lines.away.innings.map(function (v, i) {
          return { h: String(i + 1), title: 'Inning ' + (i + 1), away: v, home: lines.home.innings[i] };
        }) : []).concat([
          { h: 'R', title: 'Runs', away: (game || one).away, home: (game || one).home },
          stat('H', 'Hits', 'h'),
          stat('E', 'Errors', 'e'),
        ]),
        box: function () { press('#viewBoxScoreLink'); },
        // The gate stops this click and presses the button again; a button ignores
        // click() while its own click() is still going, so an event is sent instead.
        again: function () { freshSeed(); run.dispatchEvent(new global.MouseEvent('click', { bubbles: true, cancelable: true })); },
        share: function () { press('#shareResultsButton'); },
        next: function () { goTo(stage.node); stage.picker.flow(); },
      };
      var up = board(info);
      top.appendChild(up);
      boxSheet($('#boxScorePanel'), up, info);
      if (fresh && !(api.state && api.state.restored)) goTo($('#resultCard'));
    }
    if (top) new global.MutationObserver(dress).observe(top, { attributes: true, childList: true, subtree: true });
    dress();
    run.addEventListener('click', function () { stage.busy(true); global.setTimeout(function () { stage.busy(false); }, 20000); });
    ready();
  }

  /* ---------- boot ------------------------------------------------------- */

  var KEEP_GAME = '.simcrumb,.hero,.setup,#simStatus,#result,#featured,#boardAimNote,#games,#slateBoard,#slateCompare,.sa-root,nav,[aria-label="Breadcrumb"]';

  /* Box score team marks come from the engine page in the normal colours only, so a navy crest
     (Tampa Bay, Yankees) vanished on the dark card. Each one gets a sibling drawn for dark
     backgrounds; the bcr-crest-l / bcr-crest-d rules show the one that suits the theme. */
  var BOX_CREST = '.team-box-header .team-logo-mark img,.boxteam .team-logo-mark img,.sa-team-logo img';
  function pairCrest(img) {
    if (img._bcPair || img.classList.contains('bcr-crest-d')) return;
    img._bcPair = true;
    var src = img.getAttribute('src') || '';
    if (src.indexOf('/500/') < 0) return;
    var d = img.cloneNode(false);
    d._bcPair = true;
    d.removeAttribute('onerror');
    d.className = 'bcr-crest-d';
    d.onerror = function () { if (d.parentNode) d.parentNode.removeChild(d); img.classList.remove('bcr-crest-l'); };
    d.src = src.replace('/500/', '/500-dark/');
    img.classList.add('bcr-crest-l');
    img.parentNode.insertBefore(d, img);
  }
  function pairBoxCrests() {
    var scan = function () { $$(BOX_CREST).forEach(pairCrest); };
    scan();
    new global.MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  }

  function boot() {
    try {
      if (root.classList.contains('simbc-game')) {
        if (SPORT === 'mlb') {
          bootMlb();
          shelve({
            keep: '.bc-title,.bc-mlb-tool,.sim-workspace,#todaysMatchups,#slateBoard,#slateCompare,.sa-root,nav,[aria-label="Breadcrumb"]',
            more: '.simv2-duo',
            moreLabel: 'Saved runs and history',
            loose: 'none-',
          });
        } else {
          shelve({
            keep: KEEP_GAME,
            more: '#todaysGames,#weekSims,#projectedLeaders',
            moreLabel: 'Schedule and simulation history',
          });
          if (SPORT === 'nfl') bootNfl(); else bootLeagueApp();
          proBelowFolds();
        }
      } else if (root.classList.contains('simbc-hub')) {
        shelve({
          keep: '.simcrumb,.simhero',
          more: '#simlive',
          moreLabel: 'Simulation activity',
          loose: '.simlead,.simsteps,.simhero .kicker',
          aboutLabel: 'About the simulators',
        });
      } else if (root.classList.contains('simbc-shell')) {
        var main = $('main');
        var copy = '.lsim-copy,.seo,.ss-section,.cl-faq,.cl-cluster,.cl-angle,.tmr-internal-cluster,p[class^="tmr-"]';
        var bare = main ? $$('section.panel', main).filter(function (s) {
          return !$('table,button,select,input,svg,.lsim-bar', s);
        }) : [];
        bare.forEach(function (s) { s.classList.add('bc-bare'); });
        shelve({
          keep: ':not(' + copy + '):not(.bc-bare)',
          loose: '.hero > p,.lsim-hero > p,.ss-hero p:not(.ss-auth-cta p),.cl-hero p',  /* the log in prompt keeps its sentence */
          aboutLabel: 'About this simulator',
        });
        quietPanels();
      } else if (root.classList.contains('simbc-run')) {
        bootRun();
      }
      titleBar();
      if (root.classList.contains('simbc-game') || root.classList.contains('simbc-run')) pairBoxCrests();
    } finally {
      ready();
    }
  }

  /* SIM_TITLEBAR_20261115. Every simulator page opens with the same stage
     header the Tools pages use (stadium photo, kicker, italic title with the
     last word in gold, one line on what the page does). Built around the page's
     own h1, after the layout above has placed it; the h1 text never changes.
     Runs once; a page that already has the header is left alone. */
  function titleBar() {
    if (!root.classList.contains('simbc-game') && !root.classList.contains('simbc-shell')) return;
    var main = $('main');
    var h1 = main ? $('h1', main) : null;
    if (!h1 || h1.closest('.tsb')) return;
    var league = String(root.getAttribute('data-bc') || '').toUpperCase();
    var path = String(global.location.pathname || '');
    var kind = /playoff/.test(path) ? 'playoff' : (/season/.test(path) ? 'season' : 'game');
    if (!league || league === 'ALL') { var m = path.match(/\/(mlb|nfl|nba|nhl)-/); league = m ? m[1].toUpperCase() : ''; }
    var KICK = { game: 'Game simulator', season: 'Season simulator', playoff: 'Playoff simulator' };
    var SUB = {
      game: 'Pick a matchup and play it out. Every game you play is a new score and box score, beside the average of every simulated game.',
      season: 'Every remaining game played out: projected standings, playoff odds and seeds.',
      playoff: 'The bracket played out from today: each team\u2019s odds to advance and win it all.',
    };
    if (league === 'MLB') {
      if (/mlb-season-simulator/.test(path)) {
        KICK.season = 'Season predictions';
        SUB.season = 'Pick division winners, wild cards, champions and win totals. Review your entry before locking it.';
      } else if (/mlb-playoff-odds/.test(path) && /2026/.test(h1.textContent)) {
        KICK.playoff = 'Final results';
        SUB.playoff = 'See how far each team advanced in the 2026 postseason.';
      } else if (/mlb-playoff-simulator/.test(path)) {
        KICK.playoff = 'Postseason replay';
        SUB.playoff = 'Replay the bracket. Choose series winners or simulate the remaining rounds.';
      }
    }
    var bar = el('header', 'tsb');
    bar.setAttribute('data-tsb', league.toLowerCase() || 'all');
    var stage = el('div', 'tsb-stage');
    stage.setAttribute('aria-hidden', 'true');
    ['tsb-photo', 'tsb-shade', 'tsb-glow'].forEach(function (c) { stage.appendChild(el('i', c)); });
    bar.appendChild(stage);
    var kick = el('span', 'tsb-kicker');
    kick.appendChild(el('i', ''));
    kick.appendChild(document.createTextNode((league ? league + ' \u00b7 ' : '') + KICK[kind]));
    h1.parentNode.insertBefore(bar, h1);
    bar.appendChild(kick);
    /* gold on the last word: rebuilt from the h1's own text, nothing else */
    var words = String(h1.textContent || '').trim().split(/\s+/);
    if (words.length > 1) {
      var last = words.pop();
      h1.textContent = words.join(' ') + ' ';
      var em = document.createElement('em');
      em.textContent = last;
      h1.appendChild(em);
    }
    var home = h1.parentNode;
    bar.appendChild(h1);
    bar.appendChild(el('p', 'tsb-sub', SUB[kind]));
    /* One order on every page: breadcrumb, sport switcher, then this header. */
    var sw = $('.simds-switch', main);
    if (sw && sw.parentNode) {
      sw.parentNode.insertBefore(bar, sw.nextSibling);
      bar.style.order = global.getComputedStyle(sw).order;
    }
    /* the block the title came from, if nothing else is left in it */
    if (home && home !== bar && home !== main && !String(home.textContent || '').trim() && !$('img,svg,button,a,input,select,table', home)) {
      home.style.display = 'none';
    }
  }

  document.addEventListener('DOMContentLoaded', boot);
}(window));
