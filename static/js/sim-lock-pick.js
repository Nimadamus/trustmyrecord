/* SIM_LOCK_PICK_20261226: "Lock This Sim Pick on My Verified Record (1 Click)", under a
 * finished simulation on the four game simulators: below the score, its actions and the model
 * averages, so the sportsbook price it prints never sits beside a simulated number.
 *
 * It listens for the event every simulator already sends WITH its finished result, so nothing here
 * can reach, start, change or meter a simulation. The board is read only after the result exists,
 * and only to know which game and price the member is about to lock.
 *
 * Signed in: one click saves a 1 unit moneyline pick at the price printed under the button, through
 * the same api.createPick the sportsbook uses. If the price moved since it was printed, the new one
 * is shown and nothing is saved until the next click.
 * Signed out: the pick is remembered and waits on the slip after sign up. Nothing is submitted.
 */
(function (window, document) {
  'use strict';
  var BOARD = { nfl: 'americanfootball_nfl', nba: 'basketball_nba', nhl: 'icehockey_nhl', mlb: 'baseball_mlb' };
  var INTENT = 'tmr_sim_pick_intent';
  var LABEL = 'Lock This Sim Pick on My Verified Record (1 Click)';
  var turn = 0, styled = false;

  function base() {
    return ((window.CONFIG && window.CONFIG.api && window.CONFIG.api.baseUrl) || 'https://api.trustmyrecord.com/api').replace(/\/$/, '');
  }
  function signedIn() {
    try {
      if (window.TMRSimGate && window.TMRSimGate.isLoggedIn) return !!window.TMRSimGate.isLoggedIn();
      return !!(window.api && window.api.isLoggedIn && window.api.isLoggedIn());
    } catch (e) { return false; }
  }
  function track(name, extra) { try { window.TMRSimGate.track(name, extra); } catch (e) { /* analytics only */ } }
  function odds(n) { return (n > 0 ? '+' : '\u2212') + Math.abs(n); }

  /* The one upcoming board game for this matchup and the simulated winner's moneyline on it. */
  function offer(games, d, now) {
    var hit = window.TMRSimBoard && window.TMRSimBoard.uniqueBoardGame(games, d.home.name, d.away.name);
    var g = hit && hit.game;
    if (!g || !(Date.parse(g.commence_time) > (now || Date.now()))) return null;
    var want = d[d.winner].name, books = g.bookmakers || [];
    for (var i = 0; i < books.length; i++) {
      var ml = (books[i].markets || []).filter(function (m) { return m.key === 'h2h'; })[0];
      var side = ml && (ml.outcomes || []).filter(function (o) { return window.TMRSimBoard.sameTeam(o.name, want); })[0];
      if (side && isFinite(side.price) && Math.abs(side.price) >= 100) {
        return { game: g, team: side.name, price: Number(side.price), book: books[i].title || books[i].key || '' };
      }
    }
    return null;
  }
  function board(sport) {
    return fetch(base() + '/games/board/' + BOARD[sport], { headers: { Accept: 'application/json' }, credentials: 'omit' })
      .then(function (r) { if (!r.ok) throw new Error('board ' + r.status); return r.json(); })
      .then(function (b) { return (b && b.games) || []; });
  }
  function payload(o, sport) {
    var g = o.game, win = o.price > 0 ? o.price / 100 : 100 / Math.abs(o.price);
    var body = {
      game_id: g.id, external_game_id: g.id, sport_key: g.sport_key || BOARD[sport], market_type: 'h2h', bet_type: 'h2h',
      selection: o.team, selection_label: o.team + ' ML', line_snapshot: null, odds_snapshot: o.price,
      units: 1, stake_mode: 'risk', units_mode: 'risk', risk_units: 1, to_win_units: Math.round(win * 100) / 100,
      book_title: o.book || 'Sportsbook feed', book_key: '', market_key: 'h2h', market_label: 'Full Game', source_type: 'sportsbook',
      game_snapshot: { id: g.id, sport_key: g.sport_key || BOARD[sport], sport_title: g.sport_title, home_team: g.home_team, away_team: g.away_team, commence_time: g.commence_time },
      reasoning: ''
    };
    body.submission_batch_id = 'simlock:' + g.id + ':' + o.team + ':' + o.price;
    body.submission_item_key = g.id + '|h2h|' + o.team;
    return body;
  }

  function style() {
    if (styled) return;
    styled = true;
    var css = document.createElement('style');
    css.textContent = '.sim-lock{margin:14px 0;text-align:center}'
      + '.sim-lock button{display:block;width:100%;min-height:54px;padding:12px 16px;border:0;border-radius:10px;background:#f2b51d;color:#0b1a2e;font:800 17px/1.25 Inter,system-ui,sans-serif;cursor:pointer;text-transform:none;letter-spacing:0;white-space:normal}'
      + '.sim-lock button:hover{background:#ffc93c}.sim-lock button:focus-visible{outline:3px solid #fff;outline-offset:2px}'
      + '.sim-lock button[disabled]{opacity:.7;cursor:default}'
      + '.sim-lock p{margin:9px 0 0;font-size:14px;line-height:1.45}'
      + '.sim-lock a{display:inline-flex;align-items:center;min-height:44px;padding:0 6px;font-weight:700;text-decoration:underline}';
    document.head.appendChild(css);
  }
  function link(text, href) { var a = document.createElement('a'); a.href = href; a.textContent = text; return a; }

  /* The last row of the result card, under everything the model says. Some simulators send their event before the card is drawn or redraw it, so for the
     first few seconds the button is put back whenever it is not on screen. */
  function place(box, anchor, mine, tries) {
    if (mine !== turn) return;
    if (!box.isConnected || box.offsetParent === null) {
      var row = Array.prototype.filter.call(document.querySelectorAll('.bcr-lockrow'), function (c) { return c.parentNode.offsetParent !== null; }).pop();
      if (row) row.insertBefore(box, row.firstChild);
      else if (tries > 20 && anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor.nextSibling);
    }
    if (tries < 60) setTimeout(function () { place(box, anchor, mine, tries + 1); }, 150);
  }

  function render(d, o, mine) {
    style();
    var old = document.getElementById('simLockPick');
    if (old) old.remove();
    var box = document.createElement('div'), b = document.createElement('button'), note = document.createElement('p');
    box.className = 'sim-lock'; box.id = 'simLockPick';
    b.type = 'button'; b.textContent = LABEL;
    note.setAttribute('role', 'status');
    box.appendChild(b); box.appendChild(note);
    function say() {
      note.textContent = '';
      for (var i = 0; i < arguments.length; i++) {
        note.appendChild(typeof arguments[i] === 'string' ? document.createTextNode(arguments[i]) : arguments[i]);
      }
    }
    function terms(lead) {
      say((lead || '') + o.team + ' moneyline ' + odds(o.price) + (o.book ? ' (' + o.book + ')' : '') + ', 1 unit. '
        + (signedIn() ? 'It locks at this price and counts on your public record.' : 'Create a free account and it is waiting on your slip.'));
    }
    function toSlip(href) {
      try {
        localStorage.setItem(INTENT, JSON.stringify({ v: 1, ts: Date.now(), pick_team: o.team, selection: o.team, away_team_name: o.game.away_team,
          home_team_name: o.game.home_team, board_game_id: o.game.id, market: 'h2h', sport: d.sport.toUpperCase(), source: d.sport + '-simulator' }));
      } catch (e) { /* storage off: the board still opens */ }
      window.location.href = href;
    }
    terms();
    b.onclick = function () {
      track('simulator_pick_started', { simulation_type: d.sport + '_game', pick_team: o.team, board_game_id: 'yes', method: 'one_click' });
      if (!signedIn()) { toSlip('/register/?return=' + encodeURIComponent('/sportsbook/?simpick=1')); return; }
      b.disabled = true; b.textContent = 'Locking\u2026';
      var again = function () { b.disabled = false; b.textContent = LABEL; };
      board(d.sport).then(function (games) {
        var fresh = offer(games, d);
        if (!fresh) { b.remove(); say('This game has started or is off the board, so the pick was not saved.'); return null; }
        if (fresh.price !== o.price || fresh.team !== o.team) { o = fresh; again(); terms('The price moved, so nothing is locked yet. Now '); return null; }
        o = fresh;
        return window.api.createPick(payload(o, d.sport)).then(function (r) {
          if (!r || !r.pick || r.pick.id == null) throw new Error('not saved');
          b.remove();
          say('Locked: ' + o.team + ' moneyline ' + odds(o.price) + ', 1 unit. ', link('See it on my record', '/profile/'));
          track('simulator_pick_locked', { simulation_type: d.sport + '_game' });
        });
      }).catch(function (err) {
        if (err && err.code === 'DUPLICATE_PICK') { b.remove(); say('You already have this pick on your record.'); return; }
        again();
        var open = link('Open it on the sportsbook', '/sportsbook/?simpick=1');
        open.onclick = function (e) { e.preventDefault(); toSlip('/sportsbook/?simpick=1'); };
        say('The pick was not saved. ' + (err && /verif/i.test(err.message || '') ? 'Verify your email first, then try again. ' : 'Try again. '), open);
      });
    };
    return box;
  }

  document.addEventListener('tmr:sim-result', function (e) {
    var d = (e && e.detail) || {}, mine = ++turn, old = document.getElementById('simLockPick');
    if (old) old.remove();
    if (!BOARD[d.sport] || !d.home || !d.away || (d.winner !== 'home' && d.winner !== 'away') || !d[d.winner].name) return;
    board(d.sport).then(function (games) {
      var o = mine === turn && offer(games, d);
      if (o) place(render(d, o, mine), d.anchor, mine, 0);
    }).catch(function () { /* no board, no button: the Take buttons below still work */ });
  });

  window.TMRSimLock = { offer: offer, payload: payload };
})(window, document);
