/* Lineups and injuries on the pre-run card, all four simulators. SIM_S1_PRERUN_20261226
   ----------------------------------------------------------------------------------
   Who is expected to play, who is out, and a one tap Sit switch, shown before a run.
   A change here is only remembered: nothing simulates until Run Simulation is pressed,
   so looking at a lineup never spends a run. The choices are written to the same state
   the page's own scenario panel uses, so the two always agree.
   No sportsbook price is read or shown here. */
(function (global) {
  'use strict';
  var doc = global.document;
  var FIRST = 5;                                   /* players shown before "Show more" */
  var LIMIT = { nba: 8, nhl: 6, nfl: 8 };          /* the API's own limits */
  var CAPS = [36, 32, 28, 24, 20, 15, 10];
  var seq = 0;

  function el(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function num(v, d) { return v === null || v === undefined || !isFinite(+v) ? null : (+v).toFixed(d); }

  /* The card: a header, a two way switch on a phone, one column per club, a footer. */
  function card(note) {
    seq += 1;
    var id = 'tlH' + seq;
    var node = el('section', 'tl');
    node.setAttribute('aria-labelledby', id);
    var head = el('div', 'tl-head');
    var h = el('h2', '', 'Lineups and injuries');
    h.id = id;
    head.appendChild(h);
    head.appendChild(el('p', 'tl-note', note || 'Changes apply when you run the simulation.'));
    node.appendChild(head);
    var seg = el('div', 'tl-seg');
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', 'Team shown');
    var cols = el('div', 'tl-cols');
    var tabs = {};
    var col = {};
    function show(side) {
      cols.setAttribute('data-side', side);
      ['away', 'home'].forEach(function (s) { tabs[s].setAttribute('aria-pressed', String(s === side)); });
    }
    ['away', 'home'].forEach(function (s) {
      var b = el('button', 'tl-tab', s === 'away' ? 'Away' : 'Home');
      b.type = 'button';
      b.addEventListener('click', function () { show(s); });
      tabs[s] = b;
      seg.appendChild(b);
      col[s] = el('div', 'tl-col');
      col[s].setAttribute('data-s', s);
      cols.appendChild(col[s]);
    });
    node.appendChild(seg);
    node.appendChild(cols);
    var extra = el('div', 'tl-extra');
    node.appendChild(extra);
    var foot = el('div', 'tl-foot');
    var said = el('span', 'tl-said');
    said.setAttribute('role', 'status');
    var undo = el('button', 'tl-undo', 'Put everybody back');
    undo.type = 'button';
    foot.appendChild(said);
    foot.appendChild(undo);
    node.appendChild(foot);
    show('away');
    return {
      node: node, col: col, tabs: tabs, extra: extra, undo: undo,
      say: function (n, text) {
        foot.hidden = !n && !text;
        undo.hidden = !n;
        said.textContent = text || (n + (n === 1 ? ' change' : ' changes') + ' set for your next run.');
      },
    };
  }

  function teamHead(name, crest, sub) {
    var h = el('div', 'tl-team');
    if (crest) { var c = el('span', 'tl-crest'); c.appendChild(crest); h.appendChild(c); }
    h.appendChild(el('b', '', name));
    if (sub) h.appendChild(el('span', 'tl-sub', sub));
    return h;
  }

  /* One player. o: {photo, name, meta, tag, out, sit(fn)|null, extra} */
  function row(o) {
    var r = el('div', 'tl-row' + (o.out ? ' is-out' : ''));
    if (o.photo) r.appendChild(o.photo);
    var t = el('div', 'tl-who');
    var nm = el('span', 'tl-nm', o.name);
    t.appendChild(nm);
    var line = el('span', 'tl-meta', o.meta || '');
    t.appendChild(line);
    r.appendChild(t);
    if (o.tag) { (o.extra ? t : r).appendChild(o.tag.nodeType ? o.tag : el('span', 'tl-tag', o.tag)); }
    if (o.extra) r.appendChild(o.extra);
    if (o.sit) {
      var b = el('button', 'tl-sit', o.out ? 'Sitting' : 'Sit');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(!!o.out));
      b.setAttribute('aria-label', 'Sit ' + o.name);
      b.addEventListener('click', function () {
        var now = o.sit(b.getAttribute('aria-pressed') !== 'true');
        b.setAttribute('aria-pressed', String(now));
        b.textContent = now ? 'Sitting' : 'Sit';
        r.classList.toggle('is-out', now);
        if (o.extra) o.extra.hidden = now;
      });
      r.appendChild(b);
      if (o.extra) o.extra.hidden = !!o.out;
    }
    return r;
  }

  function list(host, title, rows, openAt) {
    if (!rows.length) return;
    if (title) host.appendChild(el('h3', 'tl-h', title));
    var n = openAt === undefined ? rows.length : openAt;
    rows.slice(0, n).forEach(function (r) { host.appendChild(r); });
    var rest = rows.slice(n);
    if (!rest.length) return;
    var d = el('details', 'tl-more');
    d.appendChild(el('summary', '', n ? 'Show ' + rest.length + ' more' : 'Show all ' + rest.length));
    rest.forEach(function (r) { d.appendChild(r); });
    if (rest.some(function (r) { return r.classList.contains('is-out'); })) d.open = true;
    host.appendChild(d);
  }
  function outLine(host, items, empty) {
    var p = el('p', 'tl-out');
    p.appendChild(el('b', '', 'Out: '));
    p.appendChild(doc.createTextNode(items.length ? items.join(', ') : empty));
    host.appendChild(p);
  }

  /* ---- NBA and NHL ------------------------------------------------------- */
  function league(app, sport) {
    var S = global.TMRSim;
    var ui = card();
    var sig = null;

    function outOf(side) { return (app.scenario && app.scenario[side]) || []; }
    function capOf(side, id) { return app.minutes && app.minutes[side] ? app.minutes[side][String(id)] : undefined; }
    function count() {
      return ['away', 'home'].reduce(function (n, s) {
        return n + outOf(s).length + Object.keys((app.minutes && app.minutes[s]) || {}).length;
      }, 0);
    }
    function tell(text) { ui.say(count(), text); }
    function sit(side, id, on) {
      var arr = outOf(side);
      var at = arr.map(String).indexOf(String(id));
      if (on && at < 0) {
        if (arr.length >= LIMIT[sport]) { tell('Up to ' + LIMIT[sport] + ' players a team can sit in one run.'); return false; }
        arr.push(String(id));
        if (app.minutes && app.minutes[side]) delete app.minutes[side][String(id)];
      } else if (!on && at >= 0) arr.splice(at, 1);
      tell();
      return on;
    }
    function capBox(side, p) {
      var s = el('select', 'tl-cap');
      s.setAttribute('aria-label', 'Minutes cap for ' + p.name);
      var o0 = el('option', '', 'No cap'); o0.value = ''; s.appendChild(o0);
      var have = capOf(side, p.id);
      var opts = CAPS.slice();
      if (have !== undefined && opts.indexOf(+have) < 0) opts.unshift(+have);
      opts.forEach(function (m) { var o = el('option', '', m + ' min'); o.value = m; s.appendChild(o); });
      s.value = have === undefined ? '' : String(have);
      s.addEventListener('change', function () {
        var map = app.minutes[side];
        if (s.value === '') delete map[String(p.id)];
        else if (map[String(p.id)] === undefined && Object.keys(map).length >= LIMIT.nba) {
          s.value = '';
          tell('Up to ' + LIMIT.nba + ' minutes caps a team can be set in one run.');
          return;
        } else map[String(p.id)] = +s.value;
        tell();
      });
      return s;
    }
    function player(side, t, p, meta, extra) {
      return row({
        photo: S.headshot(sport, p, { team: t.abbr, size: 36 }),
        name: p.name, meta: meta,
        tag: p.dayToDay ? 'Questionable' : null,
        out: outOf(side).map(String).indexOf(String(p.id)) >= 0,
        sit: function (on) { return sit(side, p.id, on); },
        extra: extra,
      });
    }
    function nba(host, side, t) {
      var rot = (t.rotation || []).filter(function (p) { return +p.minutes > 0; });
      var five = rot.filter(function (p) { return p.starter; });
      if (five.length !== 5) five = rot.slice().sort(function (a, b) { return b.minutes - a.minutes; }).slice(0, 5);
      var mk = function (p) {
        var s = p.season || {};
        var bits = [p.pos, num(p.minutes, 0) + ' min'];
        if (num(s.ppg, 1)) bits.push(num(s.ppg, 1) + ' pts');
        return player(side, t, p, bits.filter(Boolean).join(' · '), capBox(side, p));
      };
      list(host, 'Projected starting five', five.map(mk));
      list(host, 'Bench', rot.filter(function (p) { return five.indexOf(p) < 0; }).map(mk), 0);
    }
    function nhl(host, side, t) {
      var sel = doc.getElementById(side + 'Goalie');
      var g = (t.goalies || []).filter(function (x) { return sel && String(x.id) === String(sel.value); })[0] || (t.goalies || [])[0];
      if (g) {
        host.appendChild(el('h3', 'tl-h', 'Starting goaltender'));
        var first = g.projectedStarter || t.goalies[0] === g;
        host.appendChild(row({
          photo: S.headshot('nhl', g, { team: t.abbr, size: 36 }), name: g.name,
          meta: num(g.savePct, 3).replace(/^0/, '') + ' SV%' + (g.gaa ? ' · ' + num(g.gaa, 2) + ' GAA' : ''),
          tag: S.statusBadge(first ? (g.starterStatus === 'confirmed' ? 'confirmed' : 'projected') : 'selected', g.starterReason || null),
        }));
        var lab = sel ? sel.closest('label') : null;
        if (lab) { lab.classList.add('tl-goalie'); host.appendChild(lab); }
      }
      var L = t.lineup || {};
      var sk = (L.forwards || []).concat(L.defence || []).filter(function (p) { return !p.replacementLevel; });
      var pts = function (p) { return (p.season && +p.season.pts) || 0; };
      sk = sk.slice().sort(function (a, b) { return pts(b) - pts(a); });
      list(host, 'Key skaters', sk.map(function (p) {
        var s = p.season || {};
        var bits = [p.pos];
        if (s.gp) bits.push(s.g + ' G, ' + s.a + ' A in ' + s.gp + ' games');
        return player(side, t, p, bits.filter(Boolean).join(' · '), null);
      }), FIRST);
    }
    function key(t) {
      return ['away', 'home'].map(function (s) {
        var g = doc.getElementById(s + 'Goalie');
        return (t[s] ? t[s].ref : '') + ':' + outOf(s).join(',') + ':' + JSON.stringify((app.minutes && app.minutes[s]) || {}) + ':' + (g ? g.value : '');
      }).join('|');
    }
    function refresh() {
      var t = app.currentTeams();
      var ok = t.away && t.home && t.away.ref !== t.home.ref;
      ui.node.hidden = !ok;
      if (!ok) { sig = null; return; }
      var k = key(t);
      if (k === sig) return;
      var hold = ui.node.contains(doc.activeElement);
      if (hold && sig !== null && k.replace(/:[^|]*/g, '') === sig.replace(/:[^|]*/g, '') && sport !== 'nhl') { sig = k; tell(); return; }
      sig = k;
      ['away', 'home'].forEach(function (side) {
        var host = ui.col[side], team = t[side];
        var goalie = host.querySelector('.tl-goalie');
        var focused = goalie && goalie.contains(doc.activeElement);
        host.textContent = '';
        if (goalie) host.appendChild(goalie);   /* stays in the page: the run reads this select by id */
        ui.tabs[side].textContent = team.common || team.nickname || team.name;
        host.appendChild(teamHead(team.name, S.crest(team, 28), S.recordText(team)));
        if (sport === 'nba') nba(host, side, team); else nhl(host, side, team);
        outLine(host, (team.unavailable || []).map(function (p) { return p.name + (p.status && !/^out$/i.test(p.status) ? ' (' + String(p.status).toLowerCase() + ')' : ''); }), 'nobody listed.');
        if (focused) goalie.querySelector('select').focus();
      });
      tell();
    }
    ui.undo.addEventListener('click', function () { app.clearScenario(); sig = null; refresh(); tell('Everybody is back.'); });
    refresh();
    return { node: ui.node, refresh: refresh };
  }

  /* ---- NFL: the page's own script declares these globals ------------------ */
  /* global STATE, PLAYERS_CACHE, nflApi, avatar, wxClean, wxRainWord, teamMark */
  function nfl() {
    var ui = card();
    var cur = null;                      /* {q, key, away, home} for the matchup on the stage */
    var want = 0;

    function outs() { return STATE.outKey === (cur && cur.key) || STATE.outKey === '*' ? (STATE.out || []) : []; }
    function wx() { return STATE.wxKey === (cur && cur.key) || STATE.wxKey === '*' ? STATE.wx : null; }
    function tell(text) { ui.say(outs().length + (wx() ? 1 : 0), text); }
    function sit(p, team, on) {
      var now = outs().filter(function (o) { return o.ref !== p.ref; });
      if (on) {
        if (now.length >= LIMIT.nfl) { tell('Up to ' + LIMIT.nfl + ' players can sit in one run.'); return false; }
        now = now.concat([{ ref: p.ref, name: p.name, pos: p.pos, team: team, espn_id: p.espn_id }]);
      }
      STATE.out = now; STATE.outKey = cur.key;
      tell();
      return on;
    }
    function column(side, d) {
      var host = ui.col[side], t = d[side];
      host.textContent = '';
      ui.tabs[side].textContent = String(t.name || t.abbr).split(' ').pop();
      host.appendChild(teamHead(t.name || t.abbr, teamMark(t.abbr, 28)));
      var need = { QB: 1, RB: 1, WR: 2, TE: 1 };
      var key = [], rest = [], hurt = [];
      ['QB', 'RB', 'WR', 'TE'].forEach(function (pos) {
        var n = 0;
        ((t.players || {})[pos] || []).forEach(function (p) {
          if (p.out) { hurt.push(p.name + ' (' + pos + ')'); return; }
          var r = row({
            photo: avatar(p.name, p.espn_id, 36), name: p.name,
            meta: pos + (n === 0 ? ' · Starter' : ' · Depth ' + (p.depth || n + 1)),
            tag: /questionable|doubtful/i.test(p.status || '') ? p.status : null,
            out: outs().some(function (o) { return o.ref === p.ref; }),
            sit: d.completed ? null : function (on) { return sit(p, t.abbr, on); },
          });
          (n < need[pos] ? key : rest).push(r);
          n += 1;
        });
      });
      list(host, 'Key players', key.concat(rest), key.length);
      var def = (t.defense || []);
      def.forEach(function (p) { if (p.out) hurt.push(p.name + ' (' + p.pos + ')'); });
      var up = def.filter(function (p) { return !p.out; }).map(function (p) {
        return row({ photo: avatar(p.name, p.espn_id, 36), name: p.name, meta: p.pos + ' · Starter', tag: /questionable|doubtful/i.test(p.status || '') ? p.status : null });
      });
      if (up.length) {
        list(host, 'Key defense', up, 0);
        host.lastChild.appendChild(el('p', 'tl-fine', 'Shown for availability. A single defender does not move the projection today, so there is no Sit switch.'));
      }
      outLine(host, hurt, 'nobody listed.');
    }
    var SURF = { grass: 'Grass', turf: 'Turf' };
    function weather(d) {
      var host = ui.extra, w = d.weather;
      host.textContent = '';
      if (!w) return;
      var head = el('div', 'tl-wx');
      host.appendChild(head);
      head.appendChild(el('h3', 'tl-h', 'Weather'));
      var line = el('p', 'tl-wxline');
      head.appendChild(line);
      var retract = w.roof === 'retractable';
      function facts() {
        var mine = wx() || {}, c = w.conditions || w.forecast || {};
        var open = mine.wx_roof === 'open';
        var bits = [];
        if (w.stadium) bits.push(w.stadium);
        if (w.surface) bits.push(SURF[w.surface]);
        if (w.roof === 'fixed') bits.push('Dome');
        else if (w.roof === 'canopy' && w.indoor) bits.push('Covered');
        else if (retract) bits.push(open ? 'Roof open' : mine.wx_roof === 'closed' || w.indoor ? 'Roof closed' : 'Retractable roof');
        if (!w.indoor || open) {
          var temp = mine.wx_temp !== undefined ? mine.wx_temp : c.temp_f;
          var wind = mine.wx_wind !== undefined ? mine.wx_wind : c.wind_mph;
          if (temp !== undefined && temp !== null) bits.push(Math.round(temp) + '\u00b0F');
          if (wind !== undefined && wind !== null) bits.push(Math.round(wind) + ' mph wind');
          if (mine.wx_rain) bits.push(mine.wx_rain === 'none' ? 'Dry' : mine.wx_rain.charAt(0).toUpperCase() + mine.wx_rain.slice(1) + ' rain or snow');
          else if (c.rain_mm_per_hour !== undefined && c.rain_mm_per_hour !== null) bits.push(wxRainWord(c.rain_mm_per_hour, c.temp_f));
          if (!wx() && temp === undefined) bits.push('No forecast yet');
        }
        if (wx()) bits.push('Your weather');
        line.textContent = bits.join(' · ');
      }
      facts();
      if (w.roof === 'fixed' || w.roof === 'canopy' && w.indoor || d.completed) return;
      var det = el('details', 'tl-more');
      det.appendChild(el('summary', '', 'Change weather'));
      var form = el('form', 'tl-form');
      form.noValidate = true;
      form.addEventListener('submit', function (e) { e.preventDefault(); });
      var f = {};
      var add = function (name, label, node) {
        var l = el('label', '', label);
        node.name = name;
        l.appendChild(node);
        form.appendChild(l);
        f[name] = node;
      };
      var pick = function (opts) {
        var s = el('select');
        opts.forEach(function (o) { var x = el('option', '', o[1]); x.value = o[0]; s.appendChild(x); });
        return s;
      };
      var number = function (lo, hi) { var i = el('input'); i.type = 'number'; i.inputMode = lo < 0 ? 'text' : 'numeric'; i.min = lo; i.max = hi; i.step = 1; return i; };
      if (retract) add('wx_roof', 'Roof', pick([['', 'As scheduled'], ['closed', 'Closed'], ['open', 'Open']]));
      add('wx_temp', 'Temperature, \u00b0F', number(-20, 120));
      add('wx_wind', 'Wind, mph', number(0, 60));
      add('wx_rain', 'Rain or snow', pick([['', w.forecast ? 'Use forecast' : 'Dry'], ['none', 'Dry'], ['light', 'Light'], ['moderate', 'Moderate'], ['heavy', 'Heavy']].filter(function (o) { return o[0] !== 'none' || w.forecast; })));
      var mine = wx() || {}, fc = w.forecast || {};
      f.wx_temp.placeholder = fc.temp_f !== undefined && fc.temp_f !== null ? Math.round(fc.temp_f) : 60;
      f.wx_wind.placeholder = fc.wind_mph !== undefined && fc.wind_mph !== null ? Math.round(fc.wind_mph) : 5;
      Object.keys(f).forEach(function (k) { if (mine[k] !== undefined) f[k].value = mine[k]; });
      function lock() {
        if (!retract) return;
        ['wx_temp', 'wx_wind', 'wx_rain'].forEach(function (k) { f[k].disabled = f.wx_roof.value !== 'open'; });
      }
      form.addEventListener('change', function (e) {
        lock();
        var bad = e.target.validity && !e.target.validity.valid;
        e.target.setAttribute('aria-invalid', String(!!bad));
        if (bad) { tell('Use ' + e.target.min + ' to ' + e.target.max + ' for that weather setting.'); return; }
        var v = {};
        Object.keys(f).forEach(function (k) { if (!f[k].disabled) v[k] = f[k].value; });
        STATE.wx = wxClean(v); STATE.wxKey = cur.key;
        facts(); tell();
      });
      lock();
      det.appendChild(form);
      if (wx()) det.open = true;
      host.appendChild(det);
    }
    function draw(d) {
      ui.node.hidden = false;
      ui.node.removeAttribute('aria-busy');
      column('away', d); column('home', d); weather(d);
      tell();
      if (d.completed) ui.say(0, 'This game is final, so its lineup is shown as it was.');
    }
    function load() {
      var q = cur.q, at = (want += 1);
      var p = PLAYERS_CACHE.get(q);
      if (!p) {
        p = nflApi('/players?' + q);
        PLAYERS_CACHE.set(q, p);
        p.catch(function () { PLAYERS_CACHE.delete(q); });
        ui.node.setAttribute('aria-busy', 'true');
      }
      p.then(function (d) { if (at === want) draw(d); }, function () { if (at === want) ui.node.hidden = true; });
    }
    ui.undo.addEventListener('click', function () {
      STATE.out = []; STATE.wx = null; STATE.outKey = STATE.wxKey = cur.key;
      load(); global.setTimeout(function () { tell('Everybody and the forecast are back.'); }, 0);
    });
    ui.node.hidden = true;
    return {
      node: ui.node,
      /* m: {ref} for a scheduled game, {home, away} team refs for a custom one */
      matchup: function (m) {
        var next = m && m.ref ? { q: 'ref=' + encodeURIComponent(m.ref), key: 'g:' + m.ref }
          : m && m.home ? { q: 'home=' + encodeURIComponent(m.home) + '&away=' + encodeURIComponent(m.away), key: 'c:' + [m.home, m.away].sort().join('|') } : null;
        if (!next) { want += 1; cur = null; ui.node.hidden = true; return; }
        if (cur && cur.q === next.q) return;
        cur = next;
        load();
      },
      refresh: function () { if (cur) load(); },
    };
  }

  /* ---- MLB: the page's own starter, weather and depth controls, moved up ---- */
  function mlb(control) {
    var ui = card('Starting pitchers, weather and depth apply when you run the simulation.');
    ui.node.querySelector('h2').textContent = 'Pitchers and conditions';
    var sel = {};
    ['away', 'home'].forEach(function (side) {
      var host = ui.col[side];
      sel[side] = doc.getElementById(side + 'TeamSelect');
      var s = doc.getElementById(side + 'PitcherSelect');
      var field = s ? s.closest('.pitcher-field') : null;
      var meta = doc.getElementById(side + 'PitcherMeta');
      var name = el('div', 'tl-team');
      name.appendChild(el('b', '', side === 'away' ? 'Away team' : 'Home team'));
      host.appendChild(name);
      if (field) host.appendChild(field);
      if (meta) host.appendChild(meta);
    });
    var form = el('div', 'tl-form tl-mlb');
    ['simWeatherSelect', 'simDepthSelect'].forEach(function (id) {
      var s = control.querySelector('#' + id);
      var l = s ? s.closest('label') : null;
      if (l) form.appendChild(l);
    });
    ui.extra.appendChild(form);
    var note = control.querySelector('#simWeatherNote');
    if (note) ui.extra.appendChild(note);
    ui.say(0);
    function refresh() {
      ['away', 'home'].forEach(function (side) {
        var s = sel[side], o = s && s.options[s.selectedIndex];
        if (!o || !o.value) return;
        ui.col[side].querySelector('.tl-team b').textContent = o.text;
        ui.tabs[side].textContent = o.text.split(' ').pop();
      });
    }
    refresh();
    return { node: ui.node, refresh: refresh };
  }

  global.TMRLineups = { league: league, nfl: nfl, mlb: mlb, LIMIT: LIMIT };
}(window));
