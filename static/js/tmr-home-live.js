/* Republished 2026-08-25 under a new content hash. The previous name was
   requested once before GitHub Pages had published it, and Cloudflare cached
   that 404 for four hours against a URL the homepage had already started
   asking for - so the whole file was missing from a page that otherwise
   looked fine. Never fetch a hashed asset by its plain URL until the origin
   is serving it; a cache-busting query is free. */
/* =============================================================================
   TrustMyRecord homepage — live production data binding
   Fills the approved v2 layout from real API data only. Never invents values:
   if an endpoint fails or returns nothing, the affected block is left as-is or
   hidden rather than showing fabricated activity.
   ============================================================================= */
(function () {
  'use strict';
  var API = 'https://api.trustmyrecord.com/api';

  /* Build-pairing guard. scripts/build_home_critical.py stamps this constant
     AND <html data-tmr-build> with the same id at build time. A mismatch means
     this script is running inside a document from a DIFFERENT deployment - a
     stale HTTP-cached page or a restored session pairing old markup with
     current JS (or vice versa). One guarded reload re-pairs both from the
     network: documents are served max-age=0/must-revalidate, so the reload
     always lands on the current deployment. localStorage auth is untouched;
     sessionStorage keeps this from ever looping. 'dev' (unstamped source)
     never triggers. */
  var BUILD = '28e409419cb9';
  var docBuild = document.documentElement.getAttribute('data-tmr-build') || '';
  if (BUILD !== 'dev' && docBuild !== BUILD) {
    try {
      if (sessionStorage.getItem('tmrBuildRepair') !== BUILD) {
        sessionStorage.setItem('tmrBuildRepair', BUILD);
        location.reload();
        return;
      }
    } catch (e) {}
  } else {
    try { sessionStorage.removeItem('tmrBuildRepair'); } catch (e) {}
  }

  function j(path, timeoutMs) {
    var opts = { headers: { Accept: 'application/json' } };
    if (timeoutMs) { try { opts.signal = AbortSignal.timeout(timeoutMs); } catch (e) {} }
    return fetch(API + path, opts)
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }
  function el(sel, root) { return (root || document).querySelector(sel); }
  // Live-wait gate (see index.html <head>): each html.tmr-lw-* class keeps one
  // prerendered region visually hidden until its live data has been applied or
  // its request has settled — visitors never see stale baked values swap to
  // current ones. On failure the baked snapshot is revealed as the fallback.
  // Stats + capper card are no longer gated at all: their baked/edge-injected
  // values show at first paint and are only touched if the live value differs.
  function lwReveal(cls) { document.documentElement.classList.remove(cls); }
  function lwCounter(n, cls) { return function () { if (--n <= 0) lwReveal(cls); }; }
  // Write-if-different: never rewrite identical text, so an accurate first
  // paint (edge-injected or freshly baked) produces ZERO visible swaps.
  function setText(node, txt) {
    if (node && txt != null && node.textContent !== String(txt)) node.textContent = String(txt);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { var n = parseFloat(v); return isNaN(n) ? 0 : n; }
  function sign(n) { return (n > 0 ? '+' : '') + n.toFixed(2); }
  function initials(name) { return String(name || '?').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase(); }
  /* THE NEUTRAL MEMBER FACE (2026-09-07). A member with no uploaded picture and
     no favourite team used to get a two-letter tile cut out of their username -
     "MA" for makaveli66, "FI" for Firelink - and a leaderboard of those is what
     this replaces. Same white disc and ring as the club-mark face, so a neutral
     row is exactly the same size and weight as a row wearing a club logo.
     Byte-identical in utils/avatarIdentity.js (avatarNeutralSvg), in
     static/js/tmr-ds-avatar.js and in workers/home-ssr/worker.mjs. */
  /* LAST RESORT ONLY, AND NOT A GREY PERSON (2026-09-08). Every avatar slot
     now resolves through the avatar route, which composes that member's own
     assigned portrait. This is what an <img> falls back to when that route is
     unreachable, so it must not be the shared silhouette it used to be: it is
     an empty jersey in TMR's own colour, which reads as a kit rather than as a
     person nobody recognises. */
  var NEUTRAL_BODY = '<circle cx="50" cy="50" r="50" fill="#111827"/>'
    + '<circle cx="50" cy="50" r="48.2" fill="none" stroke="#35E0CB" stroke-opacity=".55" stroke-width="3.6"/>'
    + '<path d="M12 100c0-21 17-33 38-33s38 12 38 33z" fill="#35E0CB" opacity=".22"/>'
    + '<path d="M40 68h20l-10 15z" fill="#35E0CB" opacity=".5"/>';
  /* As a data URI, for the <img> slots: swapping an <img> src keeps the element
     and therefore the .ava rule that sizes and rounds it, so the neutral face
     lands in exactly the same box as every other avatar in the row. */
  var NEUTRAL_URI = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="96" height="96"'
    + ' role="img" aria-label="TrustMyRecord member">' + NEUTRAL_BODY + '</svg>');

  /* The neutral face, as an onerror attribute. EVERY avatar <img> this module
     emits carries it - including the one built from a stored avatar_url, which
     until now was the one branch that shipped a bare <img>.
     A stored avatar_url is not always a plain hosted file: an account whose
     avatar lives in the DB as a data URI is handed back as the API's own
     /users/:id/avatar proxy, and that route answers 204 for an empty avatar and
     404 for any query error. With no onerror that row painted the browser's
     broken-image glyph and kept it. TMRPolls in Sports Talk was exactly that. */
  /* The swap is on the <img> itself rather than an outerHTML replacement into
     a lettered chip: the element survives, so the class that sized it survives
     with it and a failed avatar cannot come back a different size. */
  function avatarFallback() {
    return ' onerror="this.onerror=null;this.src=\'' + NEUTRAL_URI + '\'"';
  }
  function avatar(u, cls) {
    if (u && u.avatar_url) return '<img class="' + cls + '" src="' + esc(u.avatar_url) + '" alt=""' + avatarFallback() + '>';
    if (u && u.id) return '<img class="' + cls + '" src="' + API + '/users/' + u.id + '/avatar" alt=""' + avatarFallback() + '>';
    return '<img class="' + cls + '" src="' + NEUTRAL_URI + '" alt="">';
  }
  function timeAgo(ts) {
    if (!ts) return '';
    var s = Math.floor((Date.now() - new Date(ts).getTime()) / 1000);
    if (s < 60) return s + ' sec ago';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' hr ago';
    return Math.floor(s / 86400) + ' d ago';
  }

  /* ---------- 1. TICKER — today's real MLB slate.
     Every game, status, start time, pitcher and trend comes from the backend
     /nav/mlb-slate endpoint, which is built from the official MLB Stats API
     schedule for the current America/Los_Angeles date plus verified
     TrendSpotter trends. This file renders that payload and nothing else: it
     does not derive, guess or supplement any matchup data. ------------------ */
  /* The slate date is ALWAYS America/Los_Angeles, never the visitor's own clock,
     so a reader in Tokyo or London sees the same Pacific slate the site means. */
  var SLATE_TZ = 'America/Los_Angeles';
  function slateDatePT(d) {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: SLATE_TZ, year: 'numeric', month: '2-digit', day: '2-digit'
      }).format(d || new Date());
    } catch (e) { return ''; }
  }

  var LOADING_TEXT = 'Loading today’s games…';
  var UNAVAILABLE_TEXT = 'Today’s games are temporarily unavailable';
  var NO_GAMES_TEXT = 'Off day · See upcoming games ›';
  // Longer than the slate's own SWR window, short enough that a visitor is
  // told the truth instead of watching a skeleton pulse indefinitely.
  var SLATE_TIMEOUT_MS = 10000;
  var TICKER_REFRESH_MS = 90 * 1000;   // pitching changes, PPDs, live status, finals
  /* HOW LONG A GROUP OF CARDS STAYS UP, and the reason the recaps looked like
     they were flashing past. At 7s the CARD scrolled away long before its
     highlight did - a postgame line dwells 11-19s - so a reader never saw a
     line change and, coming back to the same game, often met the same sentence
     again. Nima: "the tickers are not being left up long enough... it flashes
     too fast, leave each highlight up for a few seconds."

     14s is comfortably longer than the shortest dwell, so a card is on screen
     for a whole highlight and has usually advanced by the next time round. */
  /* Nima, 2026-08-24, twice: leave the matchups, the ticker lines and the
     highlights each up a few seconds longer. 18s on a group of cards - a card
     is on screen comfortably longer than its longest highlight dwell, so a
     line always finishes and usually advances before the group comes round. */
  /* 40s as of 2026-09-08. Nima: "The score/game cards disappear too quickly
     right now. Keep each game/highlight visible noticeably longer so a user has
     enough time to actually read the score and the accompanying context without
     staring at the ticker waiting for it to come back around. Do not make it
     painfully slow, but increase the dwell time significantly."

     The number is NOT free-floating: a paged row caps each highlight at half
     the page window (see pagedDwellCap), so the page window is what actually
     decides how long a SENTENCE is readable. At 24s that cap was 11.5s, which
     is below the bottom of the postgame dwell band the lines were written for.
     At 40s it is 19.5s, so a reader gets a dense recap line for about the time
     it takes to read one, still two lines per visit, and a card that comes back
     round having moved on. */
  var TICKER_ROTATE_MS = 12000;        // one game at a time; 12s then the next card
  /* PREGAME lines. Originally "around 4-6 seconds" (Nima, 2026-08-14); he asked
     on 2026-08-24 for every timing to sit a few seconds longer, so 8s. The
     per-card offset below still matters more than the interval: without it
     every card on the row flips in unison and the strip becomes the noisy
     ticker this replaced. */
  /* 12s from 8s on 2026-09-08, same brief. A pregame line is one short clause
     and does not need a recap's dwell, but at 8s it was turning over while the
     reader was still on the score above it. */
  /* 5 SECONDS AT MOST (Nima, 2026-09-14: "when it shows a ticker highlight it
     should be up like no more than 5 seconds and then switch to another one").
     Pregame lines hold 5s; finals and live cards hold 4, 4.5 or 5s off their
     game id, so two cards side by side still do not flip together. */
  var INSIGHT_ROTATE_MS = 5000;
  var INSIGHT_STAGGER_MS = 900;
  /* FINAL games rotate a postgame recap instead of pregame intel (Nima,
     2026-08-23). Those lines are denser - a decisions line, a home run, a
     standings implication - and asked to hold "roughly 10 to 20 seconds", so
     each final card draws its own dwell inside that band off its game_pk. Five
     distinct values, so two finals side by side never flip together.

     Raised to 14-22s on 2026-08-24: the lines got denser as the pool grew, and
     Nima asked for longer on all three timings. Still below TICKER_ROTATE_MS at
     its top end, which is what guarantees a card outlives its own highlight. */
  /* 20 to 28s from 14 to 22 on 2026-09-08, with the page window raised to match
     so the cap does not simply eat the increase. The five distinct values are
     what keep two finals side by side from flipping together. */
  var POSTGAME_DWELL_MIN_MS = 4000;
  var POSTGAME_DWELL_STEP_MS = 500;
  var POSTGAME_DWELL_STEPS = 3;
  /* The rotation runs off one 1s heartbeat and per-card countdowns, so cards
     with different dwells can share a single timer. */
  var INSIGHT_TICK_MS = 1000;

  function postgameDwell(g) {
    /* MLB cards are keyed by game_pk; ESPN cards (football, basketball, hockey)
       have none and carry espn_event_id instead. Without the fallback every
       ESPN card seeded on NaN, landed on the same dwell and flipped in unison,
       which is the exact noise the per-card offset exists to prevent. */
    var seed = parseInt((g && g.game_pk) != null ? g.game_pk : (g && g.espn_event_id), 10);
    if (!isFinite(seed)) seed = 0;
    return POSTGAME_DWELL_MIN_MS + (Math.abs(seed) % POSTGAME_DWELL_STEPS) * POSTGAME_DWELL_STEP_MS;
  }
  var tickerTimer = null;
  var tickerSlateDate = null;
  /* True once a slate request has come back (with games, empty, or failed). Until
     then the lane is legitimately still loading and must not be called broken. */
  var tickerSettled = false;
  /* The edge-injected slate is adopted at most once, on the first ticker() call.
     Every later call (the 90s refresh, a tab returning to the foreground) must
     go to the network — otherwise the strip would freeze on the slate the
     document happened to ship with. */
  var tickerAdoptChecked = false;

  /* Group-rotation state. The slate is split into groups that each fit the viewport
     width; one group shows at a time and they cycle. Index/count persist across the
     90s data refresh so a refresh does not yank the reader back to group one. */
  var tkPageIndex = 0;
  var tkPageCount = 1;
  var tkRotTimer = null;
  var tkPaused = false;
  var tkWired = false;
  /* PRIORITY ORDER IS KEPT AS NODES. tkCanon is every card in the order
     tickerOrder() gave them; the carousel physically moves pages so the next
     one it visits is always the neighbour (see bringNext), and layoutTicker
     puts the cards back in this order before it re-pages. tkPagesCanon holds
     the pages as layoutTicker built them, tkVisit is the visiting sequence as
     indexes into it, tkVisitPos where the carousel is in that sequence. */
  var tkCanon = null;
  var tkAnchorKey = null;
  var tkPagesCanon = [];
  var tkVisit = [];
  var tkVisitPos = 0;
  var tkSportCount = 1;

  function logoImg(url) {
    return url ? '<img src="' + esc(url) + '" alt="" loading="lazy" onerror="this.remove()">' : '';
  }

  /* ----------------------------------------------- STATUS, BY SPORT

     Nima, 2026-08-29: the football row was reading in baseball. The chip was
     one generic formatter built on `g.inning` - the MLB feed's own field name
     - so anything that was not baseball either borrowed baseball's wording or
     fell through to the word "Live".

     The card's own `sport` decides now, and nothing else does. MLB cards carry
     no `sport` (their shape predates the field) and default to baseball, which
     is why the MLB chip is byte-for-byte what it always was. Football cards say
     `nfl` or `cfb` and get quarters. A league added later inherits nothing by
     accident: it is baseball only if it says so. */
  var TICKER_ORD_Q = ['1st', '2nd', '3rd', '4th'];

  function isFootball(g) {
    var sp = String(g && g.sport || 'mlb');
    return sp === 'nfl' || sp === 'cfb';
  }

  /* Built from the period and the clock the feed published, not by re-parsing
     status_detail: that string is ESPN's prose and its wording is not a
     contract. The prose is read only for the two states that have no number -
     halftime, and the end of a period. */
  function footballStatus(g, short) {
    var d = String(g.status_detail || '');
    if (/half/i.test(d)) return short ? 'Half' : 'Halftime';
    var p = Number(g.period) || 0;
    if (!p) { var m = /(\d+)\s*(?:st|nd|rd|th)/i.exec(d); if (m) p = Number(m[1]); }
    if (!p) return 'Live';
    /* Past the fourth the number stops being the useful word. */
    var name = p > 4 ? (p > 5 ? 'OT' + (p - 4) : 'OT')
             : short ? p + 'Q' : TICKER_ORD_Q[p - 1] + ' Quarter';
    if (/^end\b/i.test(d)) return (short ? 'End ' : 'End of ') + name;
    var clk = String(g.clock || (/(\d{1,2}:\d{2})/.exec(d) || [])[1] || '');
    if (!clk || clk === '0:00') return name;
    return short ? clk + ' ' + name : clk + ' \u2014 ' + name;
  }

  /* BASKETBALL AND HOCKEY (2026-12-22). The API has always sent their period
     and clock; the chip threw both away and said "Live". Same two wordings as
     football. The NBA clock drops to tenths inside a minute ("18.6"), and a
     zero clock is no clock. */
  function courtStatus(g, short) {
    var d = String(g.status_detail || '');
    var nhl = g.sport === 'nhl';
    if (/half/i.test(d)) return short ? 'Half' : 'Halftime';
    if (/\bso\b|shootout/i.test(d)) return short ? 'SO' : 'Shootout';
    var p = Number(g.period) || 0;
    if (!p) { var m = /(\d+)\s*(?:st|nd|rd|th)/i.exec(d); if (m) p = Number(m[1]); }
    if (!p) return 'Live';
    var reg = nhl ? 3 : 4;
    var name = p > reg ? (p > reg + 1 ? 'OT' + (p - reg) : 'OT')
             : short ? (nhl ? TICKER_ORD_Q[p - 1] : p + 'Q')
             : TICKER_ORD_Q[p - 1] + (nhl ? ' Period' : ' Quarter');
    if (/^end\b/i.test(d)) return (short ? 'End ' : 'End of ') + name;
    var clk = String(g.clock || '');
    if (!clk || /^[0:.]+$/.test(clk)) return name;
    return short ? clk + ' ' + name : clk + ' \u2014 ' + name;
  }

  /* Every sport that plays on a clock. Baseball keeps its innings. */
  function clockStatus(g, short) {
    return isFootball(g) ? footballStatus(g, short) : courtStatus(g, short);
  }

  function finalWord(g) {
    var d = String(g.status_detail || '');
    if (/\bso\b|shootout/i.test(d)) return 'Final/SO';
    return /\bot\b|overtime/i.test(d) ? 'Final/OT' : 'Final';
  }

  /* TWO WORDINGS, ONE MARKUP. "8:42 - 2ND QUARTER 14-10" is more than twice the
     width of "TOP 5TH 2-1", and at 390px the lane is 291px wide with a card
     pinned to it and nowrap: the chip was being cut off its own right-hand end
     (measured 2026-08-29). The chip cannot be sized from the viewport in JS -
     the edge worker bakes this same markup with no viewport to read, and any
     difference between the two shows up as a flicker when the client
     re-renders. So both wordings are emitted and CSS shows exactly one.
     Baseball is untouched: an MLB chip is still a bare text node. */
  /* `noScore` is the scorebug's flag. On a one-line card the chip is the only
     place the score can go, so it carries it; on a scorebug each club already
     owns its own number and repeating them as "Final 3-66" is precisely the
     presentation Nima rejected on 2026-09-05. Defaulted off, so every existing
     caller - MLB, NFL, NBA, NHL - is byte-for-byte unchanged. */
  function statusChip(g, noScore) {
    var s = String(g.status || 'scheduled');
    if (s === 'scheduled') {
      return '<span class="st">' + esc(g.start_time_tbd ? 'TBD' : (g.start_time_pt || '')) + '</span>';
    }
    var score = (!noScore && typeof g.away_score === 'number' && typeof g.home_score === 'number')
      ? ' ' + g.away_score + '-' + g.home_score : '';
    var timed = isFootball(g) || g.sport === 'nba' || g.sport === 'nhl';
    var fin = timed ? finalWord(g) : 'Final';
    var say = function (live) {
      return s === 'live' ? live + score
           : s === 'final' ? fin + score
           : s === 'postponed' ? 'PPD'
           : s === 'cancelled' ? 'Canceled'
           : s === 'suspended' ? 'Susp'
           : s === 'delayed' ? 'Delayed'
           : (g.start_time_pt || '');
    };
    var text = say(timed ? clockStatus(g, false) : (g.inning || 'Live'));
    var body = esc(text);
    if (timed) {
      var brief = say(clockStatus(g, true));
      if (brief !== text) {
        body = '<span class="sf">' + esc(text) + '</span><span class="sa">' + esc(brief) + '</span>';
      }
    }
    return '<span class="st is-' + esc(s) + '">' + body + '</span>';
  }

  /* "#4 Ohio State". Plain text inside the name span on purpose: the poll rank
     needs no box, no colour and no CSS of its own, so it cannot change the
     height of a card or the geometry of the strip. */
  function rankedName(rank, name) {
    var r = Number(rank);
    return (r >= 1 && r <= 25 ? '#' + r + ' ' : '') + String(name || '');
  }

  /* The name span, in the same two-wordings shape as the chip: the school
     everywhere, its abbreviation on a phone, where "#4 Ohio State" and
     "Michigan" plus a football status are wider than the card. A card with no
     short form - every professional league, whose name IS the abbreviation -
     ships one plain string and nothing changes for it. */
  function nameSpan(logo, rank, name, abbr) {
    var full = rankedName(rank, name);
    var brief = abbr ? rankedName(rank, abbr) : full;
    var inner = brief === full ? esc(full)
      : '<span class="sf">' + esc(full) + '</span><span class="sa">' + esc(brief) + '</span>';
    return '<span class="t">' + logoImg(logo) + '<span class="tn">' + inner + '</span></span>';
  }

  /* ------------------------------------------------- THE SCOREBUG CARD

     Nima, 2026-09-05, looking at the college row on the live homepage:

       "New Hampshire   Syracuse   FINAL 3-66 ... the final score is detached
        from the teams and pushed awkwardly to the far right. It looks like raw
        database output rather than a professional sports scoreboard."

     So a college card is no longer a line of names with a chip on the end. It
     is a scorebug: the league and the game state across the top, then ONE ROW
     PER CLUB carrying that club's logo, its name and ITS OWN score in a fixed
     right-hand column, then the rotating strip underneath. The eye reads it the
     way it reads ESPN, CBS or Fox - who played, who won, what the score was, in
     one glance - because the number sits on the same line as the team it
     belongs to and the numbers line up with each other.

     IT IS NOT A COLLEGE COMPONENT. Every decision below is driven by the row
     key, so adding 'nfl' to SCOREBUG_SPORTS is the whole of moving professional
     football onto it. That is deliberately not done today: "The immediate
     assignment is CFB."

     NFL JOINED ON 2026-09-14 (Nima: a live game should read "DEN 10 / KC 31,
     Q4 14:39" with logos, the quarter, the clock and who has the ball). Same
     rule as college: a game with a score is a scorebug, an upcoming one keeps
     the one-line card.

     The client and workers/home-ssr/worker.mjs bake the SAME markup. They are
     in lockstep by hand; a change here is a change there or the first client
     render flickers. */
  var SCOREBUG_SPORTS = { cfb: 1, nfl: 1, nba: 1, nhl: 1 };

  var SPORT_LABEL = { mlb: 'MLB', cfb: 'CFB', nfl: 'NFL', nba: 'NBA', nhl: 'NHL' };

  /* One club: logo, name, score. The score cell is rendered even when there is
     no score to put in it, so an upcoming game, a game in progress and a final
     are the same shape and nothing shifts sideways as a game starts. */
  function bugRow(logo, rank, name, abbr, score, win, ball) {
    var full = rankedName(rank, name);
    var brief = abbr ? rankedName(rank, abbr) : full;
    var inner = brief === full ? esc(full)
      : '<span class="sf">' + esc(full) + '</span><span class="sa">' + esc(brief) + '</span>';
    /* WHO HAS THE BALL. Only when the API names a side, which it does only for
       a live football game with a play in progress; otherwise nothing is
       drawn rather than a guess. Inside the name cell so the three column
       grid and the score column never move. */
    return '<span class="gb-r' + (win ? ' is-win' : '') + '">' +
      logoImg(logo) +
      '<span class="gb-tn">' + inner +
        (ball ? '<i class="gb-pos" role="img" aria-label="Possession"></i>' : '') + '</span>' +
      '<span class="gb-sc">' + (typeof score === 'number' ? esc(String(score)) : '') + '</span>' +
      '</span>';
  }

  function scorebugCard(g, key) {
    var done = g.status === 'final';
    var aw = typeof g.away_score === 'number' ? g.away_score : null;
    var hm = typeof g.home_score === 'number' ? g.home_score : null;
    var scored = aw !== null && hm !== null;
    /* EMPHASIS ONLY ON A RESULT. A club leading at half is not a winner and a
       card that styles it as one is telling the reader something untrue. */
    var awWin = done && scored && aw > hm;
    var hmWin = done && scored && hm > aw;
    /* Last night's results say which night they were, so nobody can take one
       for something happening now. See the carryover note in
       services/mlbNavSlateService.js on the API. */
    var label = (SPORT_LABEL[key] || String(key).toUpperCase())
      + (g.day_label ? ' · ' + g.day_label : '');
    var off = g.status === 'postponed' || g.status === 'cancelled';
    return '<a class="gm gm--' + key + ' gm--bug' + (off ? ' is-off' : '') + '"' +
      ' data-sport="' + key + '"' +
      ' href="' + esc(g.href || '/sportsbook/') + '">' +
      '<span class="gb-hd"><span class="gb-lbl">' + esc(label) + '</span>' +
        statusChip(g, true) + '</span>' +
      bugRow(g.away_logo, g.away_rank, g.away, g.away_abbr, aw, awWin, g.status === 'live' && g.possession === 'away') +
      bugRow(g.home_logo, g.home_rank, g.home, g.home_abbr, hm, hmWin, g.status === 'live' && g.possession === 'home') +
      insightStrip(g) +
      '</a>';
  }

  /* Probable pitchers render ONLY when the league has officially posted both,
     and only while they are still probable. Once the game is FINAL the strip
     carries the real decisions (WP/LP/SV), so a probables line under it would
     be the one stale thing on a finished card. */
  function shortPitcher(n) {
    var p = String(n).trim().split(/\s+/);
    return p.length < 2 ? n : p[0].charAt(0) + '. ' + p.slice(1).join(' ');
  }

  function pitcherLine(g) {
    if (g.status === 'final') return '';
    if (!g.away_pitcher || !g.home_pitcher) return '';
    return '<span class="gm-sp">' + esc(shortPitcher(g.away_pitcher)) + ' vs ' + esc(shortPitcher(g.home_pitcher)) + '</span>';
  }

  /* --------------------------------------------------- THE UPCOMING CARD

     Nima, 2026-12-22: the card showed "HOU PHI THU 5:15 PM" and nothing else.
     An upcoming game now draws the board: its calendar date and start time,
     then one row per club with that club's spread, moneyline and total. It is
     the scorebug's shape and size, with three price columns in place of the
     score column, so nothing on the page moves when the game starts and the
     prices give way to a score.

     The prices are the API's game.odds: one named sportsbook's current lines,
     sent only for a game that has not started. A market the book is not
     dealing drops its whole column; a game with no prices at all keeps the
     one-line card, which gains the date. Nothing is ever filled in. */
  function gameDate(g, opts) {
    var t = Date.parse(g.start_time_utc || '');
    if (!isFinite(t)) return '';
    opts.timeZone = 'America/Los_Angeles';
    return new Date(t).toLocaleDateString('en-US', opts);
  }

  function whenChip(g) {
    var time = g.start_time_tbd ? 'TBD'
      : (/\d{1,2}:\d{2}\s*[AP]M/i.exec(String(g.start_time_pt || '')) || [''])[0];
    var join = function (d) { return d && time ? d + ' \u00b7 ' + time : d || time; };
    var full = join(gameDate(g, { weekday: 'short', month: 'short', day: 'numeric' }));
    var brief = join(gameDate(g, { month: 'short', day: 'numeric' }));
    return '<span class="st">' + (brief === full ? esc(full)
      : '<span class="sf">' + esc(full) + '</span><span class="sa">' + esc(brief) + '</span>') + '</span>';
  }

  function dateLine(g) {
    if (String(g.status || 'scheduled') !== 'scheduled') return '';
    var d = gameDate(g, { weekday: 'long', month: 'long', day: 'numeric' });
    return d ? '<span class="gm-sp">' + esc(d) + '</span>' : '';
  }

  function signed(n) { return n > 0 ? '+' + n : String(n); }

  function lineCells(o, side) {
    return (o.spread ? '<span class="gl-c">' + esc(o.spread[side] === 0 ? 'PK' : signed(o.spread[side])) + '</span>' : '') +
      (o.ml ? '<span class="gl-c gl-ml">' + esc(signed(o.ml[side])) + '</span>' : '') +
      (o.total ? '<span class="gl-c">' + (side ? 'U ' : 'O ') + esc(String(o.total)) + '</span>' : '');
  }

  /* The phone gives the name what three price columns leave, about 100px. A
     long ranked school does not fit that, so past 13 characters the phone reads
     its own abbreviation instead of an ellipsis; every wider screen keeps the
     full name. */
  function lineRow(logo, rank, name, abbr, pitcher, o, side) {
    var full = rankedName(rank, name);
    var brief = abbr && full.length > 13 ? rankedName(rank, abbr) : full;
    return '<span class="gb-r">' + logoImg(logo) +
      (brief === full ? '<span class="gb-tn">' + esc(full)
        : '<span class="gb-tn gb-long"><span class="sf">' + esc(full) + '</span><span class="sa">' + esc(brief) + '</span>') + '</span>' +
      (pitcher ? '<span class="gl-p">' + esc(shortPitcher(pitcher)) + '</span>' : '') +
      '<span class="gl-x"></span>' + lineCells(o, side) + '</span>';
  }

  function hasLines(g) {
    var o = g.odds;
    return String(g.status || 'scheduled') === 'scheduled' && !!o && !!(o.ml || o.spread || o.total);
  }

  function linesCard(g, key) {
    var o = g.odds;
    var head = function (on, word) { return on ? '<span class="gl-c">' + word + '</span>' : ''; };
    return '<a class="gm gm--' + key + ' gm--bug gm--line" data-sport="' + key + '"' +
      (g.game_pk == null ? '' : ' data-game-pk="' + esc(String(g.game_pk)) + '"') +
      ' href="' + esc(g.href || '/sportsbook/') + '">' +
      '<span class="gb-hd"' + (o.book ? ' title="Odds: ' + esc(o.book) + '"' : '') + '>' +
        '<span class="gb-lbl">' + esc(SPORT_LABEL[key] || String(key).toUpperCase()) + '</span>' +
        whenChip(g) + (g.game_label ? '<em class="gm-dh">' + esc(g.game_label) + '</em>' : '') +
        '<span class="gl-x"></span>' +
        head(o.spread, 'Spread') + head(o.ml, 'ML') + head(o.total, 'Total') + '</span>' +
      lineRow(g.away_logo, g.away_rank, g.away, g.away_abbr, g.away_pitcher, o, 0) +
      lineRow(g.home_logo, g.home_rank, g.home, g.home_abbr, g.home_pitcher, o, 1) +
      insightStrip(g) +
      '</a>';
  }

  /* ---------------------------------------------------------- INTEL STRIP

     Nima, 2026-08-21: the card used to stack the pitchers, BOTH clubs' form
     lines and a trend, all permanently visible, and it read as clutter. It now
     shows the matchup plus ONE fact at a time, rotating through the backend's
     game.insights[] every INSIGHT_ROTATE_MS.

     Two rules the markup exists to enforce:
       * the strip is a FIXED height whatever it holds, so a card never grows or
         shrinks as it rotates and the hero below never moves;
       * every line is rendered up front and only revealed in turn. Nothing is
         built during the rotation, so a slow frame can never leave the slot
         empty - the same failure that left the live-competition card blank when
         a stalled rAF ate its only write.

     insights[] is a generic contract - { category, group, text, sample, period,
     href } - so an NFL or NBA row can fill the same strip later with no change
     here. */
  function insightStrip(g) {
    var list = (g && g.insights) || [];
    if (!list.length) return '';
    var lines = '';
    for (var i = 0; i < list.length; i++) {
      var ins = list[i] || {};
      if (!ins.text) continue;
      var meta = ins.sample
        ? 'Sample ' + ins.sample + (ins.period ? ' · ' + ins.period : '')
        : (ins.period || '');
      /* A BREAKING MOMENT carries the time it happened. The markup is the same
         whatever the time is, so the edge and the client draw identical bytes;
         refreshBreaking() decides on the reader's own clock whether it is still
         breaking and fills in how long ago. */
      var brk = ins.breaking && ins.event_at ? String(ins.event_at) : '';
      lines += '<span class="gm-in-l' + (i === 0 ? ' is-on' : '') + '"' +
        ' data-cat="' + esc(ins.category || '') + '"' +
        ' data-href="' + esc(ins.href || '') + '"' +
        (brk ? ' data-brk="' + esc(brk) + '"' : '') +
        (meta ? ' title="' + esc(meta) + '"' : '') + '>' +
        '<i class="ts" aria-hidden="true"></i>' +
        (brk ? '<em class="gm-ago"></em>' : '') +
        /* THE BOTTOM LINE FORMAT (Nima, 2026-08-24): the team's full name, a
           colon, then the fact. The API supplies `team_label` only for lines
           that belong to ONE side - a "Raiders 22, Texans 20" header names
           both and gets none - so the join is unconditional here and the
           decision lives in services/postgame/teamPrefix.js. Kept inside the
           same <b> so this needs no CSS and cannot disturb the locked
           homepage metrics. */
        '<b>' + (ins.team_label ? esc(ins.team_label) + ': ' : '') + esc(ins.text) + '</b>' +
        '</span>';
    }
    if (!lines) return '';
    var post = g.insight_mode === 'postgame';
    /* A LIVE CARD IS READ LIKE A FINAL ONE. Live games now carry the same dense
       highlight lines finals do - a full pitching line, a batting line, an
       ejection - and those were still rotating on the 8s PREGAME beat, which is
       the beat meant for "the total sits at 8.5". A stat line cannot be read in
       eight seconds. It gets the postgame dwell because it is postgame-shaped
       text; `post` still decides the MARKUP, so data-mode keeps telling the
       truth about which mode the card is in. */
    var live = g.insight_mode === 'live';
    var dense = post || live;
    /* aria-live is deliberately OFF: a screen reader must not be interrupted
       every few seconds by a strip nobody asked to hear. The whole set is in the
       DOM, so all of it is reachable by reading the card. */
    return '<span class="gm-in' + (dense ? ' is-post' : '') + '" data-i="0"' +
      ' data-mode="' + (post ? 'postgame' : live ? 'live' : 'pregame') + '"' +
      ' data-dwell="' + (dense ? postgameDwell(g) : INSIGHT_ROTATE_MS) + '">' +
      lines + '</span>';
  }

  /* The ticker is a permanent fixture of the homepage: it reports loading, empty
     and error states in its own lane and is NEVER removed from the layout. This
     clears any inline hide an older build (or an earlier sweep) may have left, so
     a slate that arrives late can still reveal itself. */
  function showTicker() {
    var t = el('.ticker');
    if (t && t.style.display === 'none') t.style.display = '';
  }

  /* Skeleton lane: dimensionally identical to a real slate, shown while the
     request is in flight. It reserves the lane's full height, so the hero below
     never moves when the games land (or when they never do). */
  function laneSkeleton(lane) {
    showTicker();
    var card = '<span class="gm is-skel" aria-hidden="true">' +
      '<i class="sk a"></i><i class="sk b"></i><i class="sk c"></i></span>';
    lane.innerHTML = '<div class="ticker-track"><div class="ticker-page">' +
      card + card + card + card + card +
      '<span class="sr-only" role="status">' + esc(LOADING_TEXT) + '</span>' +
      '</div></div>';
    lane.setAttribute('data-slate-date', '');
    lane.setAttribute('aria-busy', 'true');
    tkPageIndex = 0; tkPageCount = 1;
    stopTickerRotate();
    updateTickerNav();
  }

  function laneMsg(lane, text, slateDate, href) {
    showTicker();
    lane.innerHTML = '<div class="ticker-track"><div class="ticker-page">' +
      (href
        ? '<a class="gm is-msg" href="' + esc(href) + '"><span class="st">' + esc(text) + '</span></a>'
        : '<span class="gm is-msg"><span class="st">' + esc(text) + '</span></span>') +
      '</div></div>';
    lane.setAttribute('data-slate-date', slateDate || '');
    lane.setAttribute('aria-busy', 'false');
    tkPageIndex = 0; tkPageCount = 1;
    stopTickerRotate();
    updateTickerNav();
  }

  /* ---------------------------------------------------------------- GAME FILE

     One MLB game a day gets a TMR Game File, and when it does, that game's
     EXISTING ticker card becomes the way in. Nothing is inserted into the strip
     and nothing is reordered: the card that was already there is re-pointed at
     the article and marked.

     Matching is on team names plus start time rather than on a game id. The
     slate and the Game File record come from different tables, and the only
     field both are guaranteed to carry is what the game actually is. Start time
     is what keeps the two halves of a doubleheader apart.

     Fails silent by design. No published Game File, no match, a 404 from the
     endpoint: the ticker renders exactly as it did before. A wrong link here is
     worse than no link. */
  var gameFile = null;      // { url, away, home, startUtc } once loaded
  var gameFiles = {};       // game_pk -> { url, title, angle_label }
  var lastSlate = null;     // the payload the current cards were built from

  function loadGameFile() {
    return fetch(API + '/matchups/today', { credentials: 'omit' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.ok) return;

        /* `games` is every game on the board that HAS a breakdown, keyed by the
           league's own game id. It replaces matching the single FEATURED
           article by team name plus start time, which was wrong twice over: a
           published article that was not the day's cover pick lit up nothing at
           all even though the reader was looking straight at that game, and the
           name+time comparison spanned three fields from two different feeds and
           broke silently on a doubleheader or a renamed club.

           The featured article is still honoured as a fallback so an older
           response, or a cached one served during a deploy, keeps working. */
        gameFiles = {};
        var list = d.games || [];
        for (var i = 0; i < list.length; i++) {
          var g = list[i];
          if (g && g.game_pk != null && g.url) gameFiles[String(g.game_pk)] = g;
        }

        var f = d.featured;
        if (f && f.url && (f.status === 'published' || f.status === 'updated')) {
          gameFile = {
            url: f.url,
            away: String(f.away_team || '').toLowerCase(),
            home: String(f.home_team || '').toLowerCase(),
            startUtc: f.game_time_utc || ''
          };
        }
        applyGameFile();
      })
      .catch(function () { /* ticker is fine without it */ });
  }

  function gameFilePk() {
    if (!gameFile || !lastSlate) return null;

    var games = lastSlate.games || [];
    for (var i = 0; i < games.length; i++) {
      var g = games[i];
      if (String(g.away_team_name || '').toLowerCase() !== gameFile.away) continue;
      if (String(g.home_team_name || '').toLowerCase() !== gameFile.home) continue;
      if (gameFile.startUtc && g.start_time_utc &&
          String(g.start_time_utc) !== String(gameFile.startUtc)) continue;
      return String(g.game_pk == null ? '' : g.game_pk);
    }
    return null;
  }

  /* Idempotent: safe to call after every render and after every re-layout,
     which matters because layoutTicker() moves these nodes between pages. */
  var slateAsked = false;

  function applyGameFile() {
    var lane = el('.ticker .ticker-games'); if (!lane) return;

    var byPk = gameFiles || {};
    var haveMap = false;
    for (var k in byPk) { if (Object.prototype.hasOwnProperty.call(byPk, k)) { haveMap = true; break; } }
    if (!haveMap && !gameFile) return;

    /* On production the ticker is server-rendered by the tmr-home-ssr Worker,
       so renderTicker() never runs and lastSlate is never populated - the cards
       are simply already in the document. The game_pk path does not need the
       slate at all, because the cards carry their own game id; only the legacy
       featured-by-name fallback does. */
    /* ONE CARD, EVER.
       The API can legitimately return several games that have breakdowns — two
       clubs in a series, a piece from last night still inside the window — and
       lighting up two cards at once makes neither look like the pick of the day.
       The list arrives ordered with today's featured article first, so taking
       the first one that can be placed is also taking the right one. */
    var marked = 0;
    if (lane.querySelector('.gm--gf')) return;   // already marked on a prior pass
    for (var pk in byPk) {
      if (!Object.prototype.hasOwnProperty.call(byPk, pk)) continue;
      if (decorate(lane, pk, byPk[pk].url)) { marked++; break; }
    }

    /* ---- second pass: the same two clubs --------------------------------
       An exact game id is the best match and is tried first, above. But clubs
       play SERIES: the breakdown we hold is very often of this same matchup on
       an adjacent night, one game id away. A reader looking at Mets-Braves on
       the strip wants the Mets-Braves breakdown, and withholding it because the
       id belongs to last night's game in the same series serves nobody.

       Any card whose two clubs match an article we hold is therefore marked as
       well. What keeps it honest is the wording: the badge says VIEW BREAKDOWN
       and the accessible name says "breakdown: <away> at <home>" — both true of
       the MATCHUP rather than of one fixture. Exact-id matches run first, so a
       same-day article always wins over a series-mate.

       Needs the slate, because the club names live there; a card carries only
       an abbreviation and its id. */
    if (haveMap && !marked && lastSlate && lastSlate.games) {
      for (var pk2 in byPk) {
        if (!Object.prototype.hasOwnProperty.call(byPk, pk2)) continue;
        var art = byPk[pk2];
        var aTeam = String(art.away_team || '').toLowerCase();
        var hTeam = String(art.home_team || '').toLowerCase();
        if (!aTeam || !hTeam) continue;
        for (var i = 0; i < lastSlate.games.length; i++) {
          var g = lastSlate.games[i];
          if (String(g.away_team_name || '').toLowerCase() !== aTeam) continue;
          if (String(g.home_team_name || '').toLowerCase() !== hTeam) continue;
          if (decorate(lane, String(g.game_pk == null ? '' : g.game_pk), art.url)) { marked++; break; }
        }
        if (marked) break;
      }
    }

    /* The map, when present, IS the answer. This function runs before the strip
       has painted as well as after it, and on that first call nothing matches
       yet; falling through to the featured-by-name fallback there marked the
       FEATURED game instead of the game the map named, which on a day when
       those differ is simply the wrong card.

       The slate is fetched here when we do not already hold it: the pairing
       pass above needs it, and on production the strip is server-rendered so
       nothing else in this file ever asks for it. */
    if (haveMap) {
      if (!lastSlate && !slateAsked) {
        slateAsked = true;
        fetch(API + '/nav/mlb-slate', { credentials: 'omit' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) { if (d && d.games) { lastSlate = d; applyGameFile(); } })
          .catch(function () { /* leave the ticker alone */ });
      }
      return;
    }

    /* ---- fallback: the featured article, matched by name + start time ------
       Only reached when `games` was absent — an older API response, or a cached
       one served during a deploy. This is the path that needs the slate, so it
       is the only one that fetches it. */
    if (!gameFile) return;
    if (!lastSlate) {
      if (slateAsked) return;
      slateAsked = true;
      fetch(API + '/nav/mlb-slate', { credentials: 'omit' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { if (d && d.games) { lastSlate = d; applyGameFile(); } })
        .catch(function () { /* leave the ticker alone */ });
      return;
    }
    var pk2 = gameFilePk();
    if (pk2) decorate(lane, pk2, gameFile.url);
  }

  /* Marks one ticker card as having a breakdown. Returns true if it did the
     work, false if the card is absent or already marked, so the caller can tell
     whether anything landed. */
  function decorate(lane, pk, url) {
    var card = lane.querySelector('.gm[data-game-pk="' + pk + '"]');
    if (!card || card.classList.contains('gm--gf')) return false;

    card.classList.add('gm--gf');
    card.setAttribute('href', url);
    card.setAttribute('data-gf', '1');
    var teams = card.querySelectorAll('.t');
    var label = teams.length === 2
      ? (teams[0].textContent + ' at ' + teams[1].textContent).replace(/\s+/g, ' ').trim()
      : 'this matchup';
    card.setAttribute('aria-label', 'TMR featured preview: ' + label + '. Read the full matchup breakdown and analysis.');

    /* Absolutely positioned so the strip's height and every other card stay
       exactly where they were. */
    var badge = document.createElement('span');
    badge.className = 'gm-gf';
    /* "PREVIEW" — Nima's label (2026-08-13): short and understated, so the
       badge fits the card's top slack without ever touching the matchup info. */
    badge.textContent = 'PREVIEW';
    badge.setAttribute('aria-hidden', 'true');
    card.appendChild(badge);
    return true;
  }

  /* The call-out bar that used to be injected under the strip is GONE by
     Nima's instruction (2026-08-13): the featured game's own ticker card is the
     single entry point. Do not reintroduce a second promotional bar. */

  function mlbCardHtml(g) {
    if (hasLines(g)) return linesCard(g, 'mlb');
    var dh = g.game_label ? '<em class="gm-dh">' + esc(g.game_label) + '</em>' : '';
    var off = g.status === 'postponed' || g.status === 'cancelled';
    /* game_pk is MLB's own per-game key, so both halves of a doubleheader stay
       distinct even when they share a board id (and therefore an href). */
    return '<a class="gm' + (off ? ' is-off' : '') + '"' +
      ' data-game-pk="' + esc(String(g.game_pk == null ? '' : g.game_pk)) + '"' +
      ' href="' + esc(g.href || '/handicapping/mlb/') + '">' +
      '<span class="gm-top">' +
        '<span class="t">' + logoImg(g.away_logo) + esc(g.away) + '</span>' +
        '<span class="t">' + logoImg(g.home_logo) + esc(g.home) + '</span>' +
        statusChip(g) + dh +
      '</span>' +
      (pitcherLine(g) || dateLine(g)) +
      /* The club form lines and the standalone trend row are GONE from the
         card. Nothing was lost: the backend folds both into insights[], where
         they compete with the player, pitching and standings facts for the
         same rotating slot instead of each owning a permanent row. */
      insightStrip(g) +
      '</a>';
  }

  /* The ESPN rows (Nima, 2026-08-14 for the NFL row). No data-game-pk: the MLB
     preview treatment can never attach to them.

     AN UPCOMING GAME WITH CURRENT PRICES draws linesCard(): the same shape
     with the prices in the columns, on every sport alike, so no card stands
     out from its neighbours (2026-12-22).

     WITH NO PRICES AN UPCOMING GAME IS NOT A SCOREBUG (Nima, 2026-09-14: the Syracuse at Pitt
     card "looks totally different ... doesn't look like the others"). With no
     score the scorebug is two empty score columns under a header, beside
     one-line MLB and NFL cards. A game that has not kicked off draws the same
     one-line card as every other upcoming game; the scorebug is for a game
     with a score to show. */
  function espnCardHtml(g, key) {
    if (hasLines(g)) return linesCard(g, key);
    if (SCOREBUG_SPORTS[key] && g.status !== 'scheduled') return scorebugCard(g, key);
    return '<a class="gm gm--' + key + '" data-sport="' + key + '"' +
      ' href="' + esc(g.href || '/sportsbook/') + '">' +
      '<span class="gm-top">' +
        nameSpan(g.away_logo, g.away_rank, g.away, g.away_abbr) +
        nameSpan(g.home_logo, g.home_rank, g.home, g.home_abbr) +
        statusChip(g) +
      '</span>' +
      dateLine(g) +
      /* The recap. Without this the backend was sending insights for every
         finished football game and the card threw them away, which is the
         whole reason the postgame work existed. */
      insightStrip(g) +
      '</a>';
  }

  /* ------------------------------------------------ PRIORITY, ACROSS SPORTS

     Every card, whatever its sport, is one normalized event: a sport key and a
     game carrying status, scores, period or inning, clock and insights. The
     order is decided on that alone:

       tier 0  LIVE
       tier 1  delayed or suspended (a game still in progress, stopped)
       tier 2  FINAL today
       tier 3  upcoming today, in the feed's own start time order
       tier 4  anything off today's slate the API flagged on purpose
               (a lookahead fixture, a carryover result) and PPD / canceled

     Inside a tier the sports take turns, one card each, so ten baseball games
     cannot stack in front of one football game. The sport with FEWER cards in
     the tier goes first, then the fixed order below. Within a sport the feed's
     order is kept. Pure function: the edge worker carries the same port and
     the parity test holds the two together. */
  var TICKER_SPORT_ORDER = ['nfl', 'mlb', 'nba', 'nhl', 'cfb'];

  /* SEASON-AWARE PRIORITY (Nima, 2026-11-13: a Friday homepage opened on
     Sunday's NFL card while tonight's NBA, NHL and college games sat behind
     twelve lookahead fixtures, and an all-empty slate said "No MLB games
     scheduled today" in the off season). Live first, then today's upcoming
     games by start time, then today's finals (latest first), then lookahead
     and carryover fixtures last. Each sport stays one contiguous block
     (league-complete, 2026-09-20), but the BLOCKS are ordered by their best
     game, so the sport that is playing now leads and an out-of-season sport
     (no games at all) never appears. TICKER_SPORT_ORDER only breaks ties. */
  function tickerTier(g) {
    var s = String((g && g.status) || 'scheduled');
    if (g && (g.lookahead || g.carryover)) return 4;
    return s === 'live' ? 0
      : (s === 'delayed' || s === 'suspended') ? 1
      : s === 'scheduled' ? 2
      : s === 'final' ? 3
      : 4;
  }
  function tickerStartMs(g) {
    var t = Date.parse((g && g.start_time_utc) || '');
    return isFinite(t) ? t : Infinity;
  }
  function tickerCmp(a, b) {
    var ta = tickerTier(a.g), tb = tickerTier(b.g);
    if (ta !== tb) return ta - tb;
    var sa = tickerStartMs(a.g), sb = tickerStartMs(b.g);
    if (sa !== sb) {
      if (sa === Infinity) return 1;
      if (sb === Infinity) return -1;
      return ta === 3 ? sb - sa : sa - sb;   // finals: most recent first
    }
    return a.i - b.i;
  }

  function tickerOrder(rows) {
    var bySport = {};
    var keys = [];
    (rows || []).forEach(function (row) {
      (row.games || []).forEach(function (g) {
        if (!bySport[row.key]) { bySport[row.key] = []; keys.push(row.key); }
        bySport[row.key].push({ g: g, i: bySport[row.key].length });
      });
    });
    var rank = function (k) {
      var i = TICKER_SPORT_ORDER.indexOf(k);
      return i < 0 ? TICKER_SPORT_ORDER.length + keys.indexOf(k) : i;
    };
    var blocks = keys.map(function (k) {
      var list = bySport[k].slice().sort(tickerCmp);
      return { key: k, list: list, best: tickerTier(list[0].g), first: tickerStartMs(list[0].g) };
    });
    blocks.sort(function (a, b) {
      if (a.best !== b.best) return a.best - b.best;
      /* Two sports with upcoming games: the one that starts sooner leads. */
      if (a.best === 2 && a.first !== b.first) return a.first < b.first ? -1 : 1;
      return rank(a.key) - rank(b.key);
    });
    var out = [];
    blocks.forEach(function (b) {
      b.list.forEach(function (e) { out.push({ key: b.key, g: e.g }); });
    });
    return out;
  }

  function renderTicker(payload) {
    var lane = el('.ticker .ticker-games'); if (!lane) return;
    tickerSettled = true;
    showTicker();

    /* One dead feed must not blank the strip. MLB and NFL are separate rows from
       separate sources, so the lane goes to the unavailable message ONLY when
       neither sport produced a card (2026-08-15: an MLB Stats API outage was
       taking the football row down with it). */
    var nflGames = (payload && payload.nfl_games) || [];
    /* Basketball and hockey ride the same contract as football and arrive empty
       out of season, so the rows simply do not render until the season does. */
    var espnRows = [
      { key: 'nfl', games: nflGames },
      { key: 'nba', games: (payload && payload.nba_games) || [] },
      { key: 'nhl', games: (payload && payload.nhl_games) || [] },
      /* COLLEGE FOOTBALL (Nima, 2026-08-29): the WHOLE day's slate, ranked and
         unranked alike, not a Top 25 highlight reel. Same card and same chip as
         the NFL row - it is a football row that happens to be college. */
      { key: 'cfb', games: (payload && payload.cfb_games) || [] }
    ];
    var otherGames = espnRows.reduce(function (n, r) { return n + r.games.length; }, 0);
    if (!payload || (payload.ok === false && !otherGames)) {
      laneMsg(lane, UNAVAILABLE_TEXT, '');
      return;
    }
    lastSlate = payload;
    var games = payload.games || [];
    if (!games.length && !otherGames) {
      /* Never announce an empty league (Nima, 2026-11-13). Every sport is
         empty only on a true off day, so point at what is next instead. */
      laneMsg(lane, NO_GAMES_TEXT, payload.slate_date || '', '/sportsbook/');
      return;
    }

    /* ONE STRIP, EVERY SPORT, IN PRIORITY ORDER (Nima, 2026-09-14: a live
       Broncos at Chiefs game sat behind eight MLB cards, including five
       finals, on page nine of ten - five minutes and twenty seconds after the
       page loaded, and then gone for six more). Rows used to be concatenated
       sport by sport, MLB first, so any sport after baseball was buried by
       baseball's volume. tickerOrder() is the one place order is decided. */
    var html = '';   // the TODAY label is its own static column in index.html
    tickerOrder([{ key: 'mlb', games: games }].concat(espnRows)).forEach(function (e) {
      html += e.key === 'mlb' ? mlbCardHtml(e.g) : espnCardHtml(e.g, e.key);
    });
    /* Render every card into one measuring row inside the track, then split into
       width-fitted groups. Cards are never dropped, duplicated or reordered here. */
    /* THE NINETY SECOND REFRESH USED TO THROW THE ROTATION AWAY.

       This function replaces the lane's innerHTML, so every card node is
       destroyed and rebuilt with its FIRST line marked is-on - and it runs
       every TICKER_REFRESH_MS. Measured against production on 2026-08-25:
       at t=90s and again at t=180s every card's data-i went back to 0, cards
       that had reached their third and fourth lines included. A card can
       therefore never show more than whatever it gets through inside one
       ninety second window - two lines - however many were written for it.
       That is the whole of "Colorado-Washington shows only WP/LP", and it
       sits UNDER the dwell arithmetic: fixing the clock alone got a card to
       its second line and no further.

       Two defences, in order of cheapness:

       1. IF NOTHING CHANGED, DO NOT REBUILD. The markup is a pure function
          of the payload, and the payload is identical between most refreshes
          - the backend's wording is seeded per game so it does not reword
          itself. Comparing what we are about to write with what is already
          there costs one string compare and saves the whole repaint (every
          logo included).
       2. IF SOMETHING DID CHANGE, CARRY THE ROTATION ACROSS. One score
          arriving must not send the other fifteen cards back to line one.
          Each card's visible SENTENCE is remembered and restored by text,
          not by index, because a changed card can legitimately come back
          with its lines in a different order. */
    var sig = (payload.slate_date || '') + '|' + html;
    if (lane.getAttribute('data-render-sig') === sig
        && lane.querySelector('.gm:not(.is-skel):not(.is-msg)')) {
      lane.setAttribute('aria-busy', 'false');
      /* The DOM is untouched, so the rotation and page timers are still
         running on the nodes they were started for. */
      return;
    }
    var carried = captureRotation(lane);
    /* The game on screen, by identity: the rebuild below replaces every node,
       and the carousel may have moved pages around (see bringNext). */
    /* Only a carousel this script has laid out has a game "on screen": the
       first render replaces a skeleton or an edge bake in some other order,
       and anchoring to its first card would open the strip on that card
       instead of the top of the priority order. */
    var shownTrack = tkPagesCanon.length ? lane.querySelector('.ticker-track') : null;
    var shownPage = shownTrack && shownTrack.children[tkPageIndex];
    var shownCard = shownPage && shownPage.querySelector ? shownPage.querySelector('.gm') : null;
    if (shownCard) tkAnchorKey = cardKey(shownCard);

    lane.innerHTML = '<div class="ticker-track"><div class="ticker-page">' + html + '</div></div>';
    tkCanon = Array.prototype.slice.call(lane.querySelectorAll('.gm'));
    lane.setAttribute('data-slate-date', payload.slate_date || '');
    lane.setAttribute('data-render-sig', sig);
    lane.setAttribute('aria-busy', 'false');
    restoreRotation(lane, carried);
    refreshBreaking(lane);
    surfaceBreaking(lane);

    /* An insight that carries its own href (today, only the TrendSpotter one)
       takes the click; every other part of the card goes to the Handicapping Hub
       page for that specific game. */
    lane.querySelectorAll('.gm-in-l[data-href]').forEach(function (n) {
      if (!n.getAttribute('data-href')) return;
      n.addEventListener('click', function (ev) {
        var href = n.getAttribute('data-href');
        if (!href) return;
        ev.preventDefault(); ev.stopPropagation();
        window.location.href = href;
      });
    });

    applyGameFile();
    wireTickerControls();
    layoutTicker();
    startInsightRotate();
  }

  /* Split the single measuring row into groups that each fit the viewport width,
     then rebuild the track as one full-width page per group. Re-runnable on resize
     and after every data refresh; the active group index is preserved and clamped. */
  function layoutTicker() {
    var lane = el('.ticker .ticker-games'); if (!lane) return;
    var track = lane.querySelector('.ticker-track'); if (!track) return;

    var cards = Array.prototype.slice.call(track.querySelectorAll('.gm'));
    if (!cards.length) return;
    if (cards[0].classList.contains('is-msg') || cards[0].classList.contains('is-skel')) {
      tkPageIndex = 0; tkPageCount = 1;
      track.style.transform = 'translateX(0)';
      stopTickerRotate(); updateTickerNav();
      return;
    }

    /* The game on screen before this re-page, so the carousel stays on it. */
    var nowPage = track.children[tkPageIndex];
    var nowCard = nowPage && nowPage.querySelector ? nowPage.querySelector('.gm') : null;
    var anchorKey = tkAnchorKey || (nowCard ? cardKey(nowCard) : null);
    tkAnchorKey = null;
    /* Back into priority order: the carousel may have moved pages. */
    if (tkCanon) {
      var at = function (c) { var i = tkCanon.indexOf(c); return i < 0 ? tkCanon.length : i; };
      cards = cards.map(function (c, i) { return { c: c, i: i }; })
        .sort(function (x, y) { return (at(x.c) - at(y.c)) || (x.i - y.i); })
        .map(function (x) { return x.c; });
    }

    /* Flatten everything back into one row so natural card widths can be measured. */
    var row = document.createElement('div');
    row.className = 'ticker-page';
    cards.forEach(function (c) { row.appendChild(c); });
    track.innerHTML = '';
    track.appendChild(row);

    var vw = lane.clientWidth;
    var pinW = 0;
    cards.forEach(function (c) { if (c.offsetWidth > pinW) pinW = c.offsetWidth; });
    var narrow = false;
    try { narrow = !!(window.matchMedia && window.matchMedia('(max-width:1179px)').matches); } catch (e1) {}
    if (!narrow && pinW > 0) {
      lane.style.flex = '0 0 ' + pinW + 'px';
      lane.style.width = pinW + 'px';
      lane.style.maxWidth = pinW + 'px';
      lane.style.minWidth = pinW + 'px';
    } else {
      lane.style.flex = '';
      lane.style.width = '';
      lane.style.maxWidth = '';
      lane.style.minWidth = '';
    }

    var pages = [];
    if (vw <= 0) {
      pages = [cards.slice()];                 // hidden/unmeasurable: one group, no clipping
    } else {
      /* One game at a time in the left lane; leftover width is the center column. */
      cards.forEach(function (c) { pages.push([c]); });
    }

    track.innerHTML = '';
    pages.forEach(function (grp) {
      var pg = document.createElement('div');
      pg.className = 'ticker-page';
      grp.forEach(function (c) { pg.appendChild(c); });
      track.appendChild(pg);
    });

    var wasCount = tkPageCount;
    var wasIndex = tkPageIndex;
    var wasVisit = tkVisit.slice();
    tkPageCount = pages.length;
    var found = -1;
    if (anchorKey) {
      for (var pi = 0; pi < pages.length && found < 0; pi++) {
        for (var ci = 0; ci < pages[pi].length; ci++) {
          if (cardKey(pages[pi][ci]) === anchorKey) { found = pi; break; }
        }
      }
    }
    if (found >= 0) tkPageIndex = found;
    else if (tkPageIndex >= tkPageCount) tkPageIndex = 0;
    tkPagesCanon = Array.prototype.slice.call(track.children);
    tkVisit = visitSequence(pages);
    tkSportCount = pages.reduce(function (acc, grp) {
      var sp = grp[0] ? (grp[0].getAttribute('data-sport') || 'mlb') : 'mlb';
      if (acc.indexOf(sp) < 0) acc.push(sp);
      return acc;
    }, []).length;
    /* THE SEQUENCE POSITION SURVIVES A REBUILD. A live slate re-pages on most
       90s refreshes; restarting the sequence each time would replay its first
       few pages forever. Same sequence: keep the position. Otherwise find the
       page on screen from where the old position was. */
    var same = wasVisit.length === tkVisit.length && wasVisit.every(function (v, i) { return v === tkVisit[i]; });
    if (!same || tkVisit[tkVisitPos] !== tkPageIndex) tkVisitPos = visitFind(tkPageIndex, same ? tkVisitPos : 0);
    /* Same page still on screen: keep the countdown of the line that is up. */
    applyTickerPage(null, wasIndex === tkPageIndex && wasCount === tkPageCount);
    updateTickerNav();
    /* DO NOT RESTART A CAROUSEL THAT IS ALREADY RUNNING.
       This function is re-entered on every rebuild, and a live slate rebuilds
       whenever a score moves - which is most 90s refreshes during a night of
       baseball. startTickerRotate() clears the pending timer and starts a fresh
       TICKER_ROTATE_MS, so the page on screen kept banking a new full window on
       top of the time it had already served. Measured on production
       2026-08-25 over seven minutes: page dwells of 41s and 42s against a 24s
       window, and with eight one-game pages that stretched a full pass over
       every game from 192s to nearly four minutes - the last pages in the row
       (the finals) were seen once where the first were seen three times.
       The nodes the timer drives are page CONTAINERS, and the index is
       preserved above, so a running timer is still correct after a rebuild.
       It only needs (re)starting when there was no carousel or when the number
       of pages changed under it. */
    if (!tkRotTimer || wasCount !== tkPageCount) startTickerRotate();
  }

  /* THE PAGE THAT IS LEAVING TURNS ITS CARDS OVER ONE MORE TIME.

     A card is only on screen for the slice of the carousel its own page
     gets - one page in four means three quarters of the loop spent frozen on
     whichever line it was showing when it slid off. Without this, a reader
     who waits for a row of finals to come back round is shown the line they
     already read, and a ten line recap needs the best part of an hour to be
     seen. Advancing on the way OUT costs nothing and means every visit opens on
     something new.

     WHEN THE SLIDE HAS ACTUALLY FINISHED, not on a guess at how long it takes.
     The track animates transform for half a second, so turning the line over as
     the page leaves showed the reader a new sentence and swept it away before it
     could be read - the "flashing too fast" Nima has objected to from the start.
     Measured: with a 560ms timer the card was STILL inside the lane when it
     flipped, and a reader got that line for half a second.

     `transitionend` is the only thing that knows when the page is genuinely
     gone. The timer stays as a fallback for the cases where no transition runs
     at all - reduced motion, a hidden tab, a browser that drops the event - and
     is set well clear of the animation. */
  var TICKER_SLIDE_MS = 500;
  function advanceLeavingPage(track, fromIndex) {
    var page = track && track.children[fromIndex];
    if (!page || !page.querySelectorAll) return;
    /* WHICH GAMES ARE LEAVING, not which NODES. The turn below happens ~900ms
       after the slide starts, and the 90s refresh can rebuild the whole lane
       inside that window - at which point these nodes are detached and turning
       them over moves nothing a reader will ever see. The card then comes back
       showing exactly the sentence it left on, which is the one thing this
       function exists to prevent. Measured on production over eight minutes:
       two of twenty-three returns repeated their opening line, both alongside
       the short visits a rebuild produces.
       Games survive a rebuild; nodes do not. */
    var leaving = [];
    var pcards = page.querySelectorAll('.gm');
    for (var k = 0; k < pcards.length; k++) {
      leaving.push(cardKey(pcards[k]));
      /* THE SENTENCE THIS CARD IS LEAVING ON, recorded now rather than in the
         delayed turn below, because the whole point is to survive whatever
         happens to these nodes in the meantime. The arrival side reads it and
         heals the card if the turn did not reach it. */
      var st = pcards[k].querySelector('.gm-in');
      if (st && st.querySelectorAll('.gm-in-l').length > 1) {
        st.setAttribute('data-was', st.getAttribute('data-i') || '0');
      }
    }
    var done = false;
    var flip = function () {
      if (done) return;
      done = true;
      track.removeEventListener('transitionend', onEnd);
      /* The page may have come back in the meantime - a reader on the arrows
         outruns the animation - and turning over what is on screen is the very
         thing this exists to avoid. */
      if (track.children[tkPageIndex] === page) return;
      var live = page.isConnected === false ? null : page;
      var strips;
      if (live) {
        strips = live.querySelectorAll('.gm-in');
      } else {
        /* Rebuilt under us: find the same GAMES wherever they are now, and skip
           any that ended up on the page the reader is looking at. */
        var lane = el('.ticker .ticker-games');
        var onNow = track.children[tkPageIndex];
        var found = [];
        (lane ? lane.querySelectorAll('.gm') : []).forEach(function (card) {
          if (leaving.indexOf(cardKey(card)) === -1) return;
          if (onNow && onNow.contains(card)) return;
          var strip = card.querySelector('.gm-in');
          if (strip) found.push(strip);
        });
        strips = found;
      }
      for (var i = 0; i < strips.length; i++) {
        if (strips[i].querySelectorAll('.gm-in-l').length < 2) continue;
        insightAdvance(strips[i]);
        /* A WHOLE LAP IS NOT A NEW LINE. If this turn has brought the card back
           to the sentence it opened this visit on, take one more step: the
           reader is about to see it again and it has to have moved. One extra
           step only, and never on a card with a single line. */
        if (strips[i].getAttribute('data-open') != null
            && strips[i].getAttribute('data-i') === strips[i].getAttribute('data-open')) {
          insightAdvance(strips[i]);
        }
        strips[i].removeAttribute('data-open');
        strips[i].removeAttribute('data-was');
        strips[i].removeAttribute('data-left');
      }
    };
    var onEnd = function (ev) {
      if (!ev || ev.target !== track || ev.propertyName === 'transform') flip();
    };
    track.addEventListener('transitionend', onEnd);
    setTimeout(flip, TICKER_SLIDE_MS + 400);
  }

  function applyTickerPage(fromIndex, keepDwell) {
    var lane = el('.ticker .ticker-games'); if (!lane) return;
    var track = lane.querySelector('.ticker-track'); if (!track) return;
    if (fromIndex != null && fromIndex !== tkPageIndex) advanceLeavingPage(track, fromIndex);
    track.style.transform = 'translateX(-' + (tkPageIndex * 100) + '%)';
    /* A LINE THE READER IS ALREADY READING KEEPS ITS CLOCK. resetVisibleDwell
       exists for the page that has just slid IN, so it gets a full dwell in
       front of somebody rather than the remains of the last time round. A
       re-layout that leaves the same page on screen is not that: the row was
       re-split because it changed width (the LIVE ON TMR strip collapsing beside
       it, a window resize), and restarting the countdown there hands the reader
       a line that has already been up for ten seconds and then keeps it for
       another full dwell. Caught by the browser proof: a card sat on line one
       past 22s because the strip beside it collapsed and reset it. */
    if (!keepDwell) resetVisibleDwell();
    markPaged(track.children[tkPageIndex]);
    /* The lane label names the visible row: "Today" for the MLB slate, "NFL"
       for the football row (those games are mostly later in the week, so
       calling them Today would be wrong). Text node only - the dot and the
       label's layout are untouched. */
    var lbl = el('.ticker .tlbl');
    var pg = track.children[tkPageIndex];
    var first = pg && pg.querySelector ? pg.querySelector('.gm') : null;
    if (lbl && first) {
      /* A strip carrying more than one sport names every page's league,
         baseball included, so nobody has to work out which sport a card is.
         A baseball-only strip keeps "Today". */
      var sp = first.getAttribute('data-sport') || 'mlb';
      var want = sp === 'mlb' ? (tkSportCount > 1 ? 'MLB' : 'Today') : (SPORT_LABEL[sp] || 'Today');
      var tn = lbl.lastChild;
      if (tn && tn.nodeType === 3 && tn.nodeValue !== want) tn.nodeValue = want;
    }
  }

  /* ------------------------------------------------ THE VISITING SEQUENCE

     The strip shows one page at a time, and a page never mixes sports. Played
     front to back, a night of ten baseball pages and one football page shows
     the football game for 40 seconds in every seven minutes. So the carousel
     does not walk the pages in a straight line: the sports take turns, one
     page each, and a sport that has run out of new pages comes back round
     ONLY through its LIVE pages. A live game in the smaller sport is on screen
     every other turn; a final or an upcoming fixture is still visited exactly
     once a pass; a strip with one sport is the straight line it always was.
     Every page is reached inside one pass. */
  function visitSequence(pages) {
    /* Straight walk: tickerOrder already finished each league before the next. */
    var seq = [];
    pages.forEach(function (g, i) { seq.push(i); });
    return seq;
  }

  /* Position in the sequence of page `idx` (an index into tkPagesCanon),
     searching forward from `from` so a page that recurs keeps its place. */
  function visitFind(idx, from) {
    var n = tkVisit.length;
    for (var k = 0; k < n; k++) {
      var p = ((from || 0) + k) % n;
      if (tkVisit[p] === idx) return p;
    }
    return 0;
  }

  /* THE NEXT PAGE IS ALWAYS THE NEIGHBOUR. The track slides by whole pages,
     so a visit to a page six places back would sweep the reader across six
     pages in under a second. Instead the page to visit is moved to sit right
     after the one on screen, and the slide is the same one page move it has
     always been. If the move shifts the page on screen one place left, the
     track is re-positioned under it with the transition off, so nothing
     visibly moves. Returns the index of the page on screen after the move. */
  function bringNext(track, target) {
    var cur = track.children[tkPageIndex];
    if (!cur || !target || target === cur || target.parentNode !== track) return -1;
    if (cur.nextSibling !== target) {
      track.insertBefore(target, cur.nextSibling);
      var now = Array.prototype.indexOf.call(track.children, cur);
      if (now !== tkPageIndex) {
        var was = track.style.transition;
        track.style.transition = 'none';
        track.style.transform = 'translateX(-' + (now * 100) + '%)';
        void track.offsetWidth;
        track.style.transition = was;
        tkPageIndex = now;
      }
    }
    return tkPageIndex;
  }

  function advanceTicker() {
    var lane = el('.ticker .ticker-games');
    var track = lane && lane.querySelector('.ticker-track');
    var leaving = tkPageIndex;
    /* A PAGE WITH A MOMENT NOBODY HAS SEEN GOES NEXT, ahead of the sequence,
       which then carries on from where it was. */
    var hot = track ? breakingPage(track) : null;
    if (hot) {
      var fromHot = bringNext(track, hot);
      if (fromHot >= 0) {
        tkPageIndex = fromHot + 1;
        surfaceBreaking(hot, true);
        applyTickerPage(fromHot);
        return;
      }
    }
    /* A one-sport strip walks the pages in a straight line exactly as it always
       has, wrap included. */
    if (track && tkSportCount > 1 && tkVisit.length > 1 && tkPagesCanon.length === tkPageCount) {
      var pos = (tkVisitPos + 1) % tkVisit.length;
      var from = bringNext(track, tkPagesCanon[tkVisit[pos]]);
      if (from >= 0) {
        tkVisitPos = pos;
        tkPageIndex = from + 1;
        applyTickerPage(from);
        return;
      }
    }
    tkPageIndex = (tkPageIndex + 1) % tkPageCount;
    applyTickerPage(leaving);
  }

  function goTicker(delta) {
    if (tkPageCount <= 1) return;
    var leaving = tkPageIndex;
    tkPageIndex = (tkPageIndex + delta + tkPageCount) % tkPageCount;
    applyTickerPage(leaving);
    /* The arrows walk the pages as they sit; the sequence picks up from the
       page the reader chose. */
    var lane = el('.ticker .ticker-games');
    var track = lane && lane.querySelector('.ticker-track');
    var idx = track ? tkPagesCanon.indexOf(track.children[tkPageIndex]) : -1;
    if (idx >= 0) tkVisitPos = visitFind(idx, tkVisitPos);
    updateTickerNav();
    startTickerRotate();          // manual move resets the dwell timer
  }

  function updateTickerNav() {
    var prev = el('.ticker .tk-prev'), next = el('.ticker .tk-next');
    var show = tkPageCount > 1;
    if (prev) prev.hidden = !show;
    if (next) next.hidden = !show;
  }

  /* A CHAIN OF TIMEOUTS RATHER THAN ONE INTERVAL, so a paused row does not
     bank elapsed time and jump two pages the moment the reader leaves it. The
     window itself is unchanged: a page still holds the row for
     TICKER_ROTATE_MS. */
  function startTickerRotate() {
    stopTickerRotate();
    if (tkPageCount <= 1) return;
    var step = function () {
      tkRotTimer = setTimeout(function () {
        if (tkPaused || document.hidden) { step(); return; }
        advanceTicker();
        updateTickerNav();
        step();
      }, TICKER_ROTATE_MS);
    };
    step();
  }

  function stopTickerRotate() {
    if (tkRotTimer) { clearTimeout(tkRotTimer); tkRotTimer = null; }
  }

  /* ------------------------------------------------- INTEL STRIP ROTATION

     One timer for the whole strip, not one per card. Each card holds its own
     index and its own phase, so they advance on different beats off a single
     tick; N cards used to mean N intervals drifting against each other, and a
     row of eight cards flipping at once is exactly the noise this replaced.

     Paused with the rest of the ticker (hover, focus, hidden tab) so a visitor
     reading a line can finish it. */
  var inRotTimer = null;
  var inRotTick = 0;

  /* WHICH CARD IS THIS. game_pk keys both halves of a doubleheader apart;
     the ESPN sports carry no pk, so their two club abbreviations plus the
     sport identify them - the same pair cannot appear twice in one football,
     basketball or hockey row. */
  function cardKey(card) {
    var pk = card.getAttribute('data-game-pk');
    if (pk) return 'pk:' + pk;
    var teams = [];
    /* Both card shapes: the one-line card's team spans and the scorebug's team
       names. Without the second selector every college card keyed as 'cfb:' and
       the rotation restore matched the wrong game to the wrong sentence. */
    card.querySelectorAll('.gm-top .t, .gb-r .gb-tn').forEach(function (t) { teams.push(t.textContent.trim()); });
    return (card.getAttribute('data-sport') || 'mlb') + ':' + teams.join('@');
  }

  /* The sentence each card is showing right now, keyed by game. */
  /* ------------------------------------------------ LAST KNOWN GOOD SLATE

     Nima, 2026-09-15, after a backend deploy at 11:38 PM PDT: the API answered
     twice with an HTML page and once with an MLB row of zero games, and a
     homepage that happened to refresh inside that minute showed "Today's games
     are temporarily unavailable" or dropped baseball altogether. A restart, a
     malformed answer, a timeout or a momentarily empty row must not take down
     a strip that was showing good data a minute ago.

       * slateUsable() is the gate: JSON object, today's slate_date, a games
         array, not ok:false. Anything else (an HTML page never parses, a
         timeout never resolves) is a FAILED refresh.
       * holdRows() is the per sport fallback: a row that comes back missing, or
         empty when it had cards, or an MLB row the API itself flags degraded,
         keeps its last good cards for up to ROW_HOLD_MS. A row can genuinely
         empty out (last night's college finals leave at noon) so the hold ends;
         a restart is over long before it does.
       * The strip only shows the unavailable message after FAIL_LIMIT failed
         refreshes in a row AND with nothing recent enough to keep showing.
       * Past STALE_MS without a clean refresh the strip says so quietly (the
         label dot turns amber and reads "Delayed") instead of passing old
         scores off as current. Normal restarts never get that far.

     Pure functions, lifted by tests/ticker-last-known-good-test.cjs; the edge
     worker carries the same holdRows(). */
  var TK_ROW_KEYS = ['games', 'nfl_games', 'nba_games', 'nhl_games', 'cfb_games'];
  var TK_FAIL_LIMIT = 3;
  var TK_ROW_HOLD_MS = 5 * 60 * 1000;
  var TK_STALE_MS = 5 * 60 * 1000;
  var TK_LKG_MAX_MS = 30 * 60 * 1000;
  var TK_RETRY_MS = 15000;
  var TK_LKG_STORE = 'tmr.ticker.lkg.v1';

  function slateUsable(p, today) {
    return !!(p && typeof p === 'object' && !Array.isArray(p) && p.ok !== false
      && typeof p.slate_date === 'string' && (!today || p.slate_date === today)
      && Array.isArray(p.games));
  }

  function holdRows(p, lkg, now) {
    var out = {};
    for (var k in p) { if (Object.prototype.hasOwnProperty.call(p, k)) out[k] = p[k]; }
    var rowAt = {};
    var held = [];
    var same = !!(lkg && lkg.payload && lkg.payload.slate_date === p.slate_date);
    TK_ROW_KEYS.forEach(function (key) {
      var fresh = p[key];
      var old = same ? lkg.payload[key] : null;
      var oldAt = same && lkg.rowAt ? lkg.rowAt[key] : null;
      var hadCards = Array.isArray(old) && old.length > 0;
      var suspect = !Array.isArray(fresh)
        || (fresh.length === 0 && hadCards)
        || (key === 'games' && (p.degraded === true || p.mlb_available === false)
          && hadCards && fresh.length < old.length);
      if (suspect && hadCards && oldAt != null && now - oldAt <= TK_ROW_HOLD_MS) {
        out[key] = old;
        rowAt[key] = oldAt;
        held.push(key);
      } else {
        if (!Array.isArray(fresh)) out[key] = [];
        rowAt[key] = now;
      }
    });
    return { payload: out, rowAt: rowAt, held: held };
  }

  var tkLkg = null;          // { payload, rowAt, goodAt }
  var tkGoodAt = null;       // when the strip last showed a clean refresh
  var tkFailures = 0;
  var tkRetryTimer = null;
  var tkFetching = false;

  function saveLkg() {
    try { window.localStorage.setItem(TK_LKG_STORE, JSON.stringify(tkLkg)); } catch (e) { /* storage is optional */ }
  }

  function storedLkg(today, now) {
    try {
      var s = JSON.parse(window.localStorage.getItem(TK_LKG_STORE) || 'null');
      if (s && s.payload && slateUsable(s.payload, today) && s.goodAt && now - s.goodAt <= TK_LKG_MAX_MS) return s;
    } catch (e) { /* storage is optional */ }
    return null;
  }

  function laneHasToday(lane, today) {
    return !!(lane && lane.getAttribute('data-slate-date') === today
      && lane.querySelector('.gm:not(.is-skel):not(.is-msg)'));
  }

  function markStale() {
    var t = el('.ticker'); if (!t) return;
    var stale = tkGoodAt != null && Date.now() - tkGoodAt > TK_STALE_MS
      && laneHasToday(el('.ticker .ticker-games'), slateDatePT());
    if (t.classList.contains('is-stale') !== stale) t.classList.toggle('is-stale', stale);
  }

  /* A usable slate: merge, remember, draw. */
  function acceptSlate(payload) {
    var now = Date.now();
    var base = tkLkg || storedLkg(payload.slate_date, now);
    var merged = holdRows(payload, base, now);
    /* Clean means every row came back on its own and the API does not call
       itself degraded. Anything less is shown, but does not count as fresh. */
    var clean = !merged.held.length && payload.degraded !== true;
    tkLkg = { payload: merged.payload, rowAt: merged.rowAt,
      goodAt: clean ? now : (base ? base.goodAt : tkGoodAt || now) };
    if (!clean) {
      tkFailures += 1;
    } else {
      tkFailures = 0;
      tkGoodAt = now;
      saveLkg();
    }
    if (tkGoodAt == null) tkGoodAt = tkLkg.goodAt;
    renderTicker(merged.payload);
    markStale();
  }

  /* A refresh that produced nothing usable. */
  function slateFailed() {
    var now = Date.now();
    var today = slateDatePT();
    var lane = el('.ticker .ticker-games');
    tkFailures += 1;
    if (!laneHasToday(lane, today)) {
      var kept = (tkLkg && tkLkg.payload && tkLkg.payload.slate_date === today && now - tkLkg.goodAt <= TK_LKG_MAX_MS)
        ? tkLkg : storedLkg(today, now);
      if (kept) {
        tkLkg = kept;
        tkGoodAt = kept.goodAt;
        renderTicker(kept.payload);
        markStale();
        return;
      }
    }
    var recent = laneHasToday(lane, today) && tkGoodAt != null && now - tkGoodAt <= TK_LKG_MAX_MS;
    if (recent || (laneHasToday(lane, today) && tkGoodAt == null)) { markStale(); return; }
    if (tkFailures >= TK_FAIL_LIMIT) { renderTicker(null); return; }
    /* Nothing to show yet and not enough failures to say so: keep the loading
       lane and ask again soon rather than in ninety seconds. */
    if (!tkRetryTimer) {
      tkRetryTimer = setTimeout(function () { tkRetryTimer = null; if (!document.hidden) ticker(); }, TK_RETRY_MS);
    }
  }

  /* ------------------------------------------------ BREAKING MOMENTS

     Nima, 2026-09-14: the newest scoring play, turnover, home run or lead
     change "jumps to the front of that game's card for a few minutes", with
     how long ago it happened. The API sends the moment first in the card's
     insights with the wall clock time of the play (postgame/breakingMoments.js
     on the API); the window below matches the API's.

     Three things, each once per moment:
       * the card turns to the moment the first time it sees it, whatever line
         it was on (surfaceBreaking);
       * the carousel goes to the page holding a moment nobody has been shown
         yet before carrying on with its sequence (breakingPage);
       * the line wears a pulsing dot and "2m ago" until ten minutes have
         passed on the reader's clock, then reads as an ordinary line
         (refreshBreaking). */
  var BREAKING_WINDOW_MS = 10 * 60 * 1000;
  var BREAKING_SKEW_MS = 2 * 60 * 1000;
  var BREAKING_TICK_MS = 15000;
  var brkShown = {};
  var brkPaged = {};

  function brkAt(line) {
    var at = Date.parse(line.getAttribute('data-brk') || '');
    return isFinite(at) ? at : null;
  }

  function brkFresh(line, now) {
    var at = brkAt(line);
    return at != null && now - at <= BREAKING_WINDOW_MS && at - now <= BREAKING_SKEW_MS;
  }

  function brkKey(card, line) {
    return cardKey(card) + '|' + line.getAttribute('data-brk') + '|'
      + ((line.querySelector('b') || {}).textContent || '');
  }

  function refreshBreaking(root) {
    var now = Date.now();
    (root || document).querySelectorAll('.gm-in-l[data-brk]').forEach(function (line) {
      var chip = line.querySelector('.gm-ago');
      if (brkFresh(line, now)) {
        var mins = Math.floor(Math.max(0, now - brkAt(line)) / 60000);
        var text = mins < 1 ? 'Just now' : mins + 'm ago';
        if (!line.classList.contains('is-brk')) line.classList.add('is-brk');
        if (chip && chip.textContent !== text) chip.textContent = text;
      } else {
        line.classList.remove('is-brk');
        if (chip && chip.textContent) chip.textContent = '';
      }
    });
  }

  /* Turn a card to its newest fresh moment. `force` is the page arriving
     because of that moment, which shows it whether or not the card had already
     turned to it while nobody could see it. */
  function showBreaking(card, now, force) {
    var strip = card.querySelector('.gm-in');
    if (!strip) return;
    var lines = strip.querySelectorAll('.gm-in-l');
    for (var i = 0; i < lines.length; i++) {
      if (!lines[i].hasAttribute('data-brk') || !brkFresh(lines[i], now)) continue;
      var key = brkKey(card, lines[i]);
      if (brkShown[key] && !(force && !brkPaged[key])) return;
      brkShown[key] = true;
      for (var k = 0; k < lines.length; k++) {
        lines[k].classList.remove('is-on');
        lines[k].classList.remove('is-out');
      }
      lines[i].classList.add('is-on');
      strip.setAttribute('data-i', String(i));
      strip.removeAttribute('data-left');
      strip.removeAttribute('data-was');
      return;
    }
  }

  function surfaceBreaking(root, force) {
    var now = Date.now();
    (root || document).querySelectorAll('.gm').forEach(function (card) { showBreaking(card, now, force); });
  }

  function markPaged(page) {
    if (!page || !page.querySelectorAll) return;
    var now = Date.now();
    page.querySelectorAll('.gm').forEach(function (card) {
      card.querySelectorAll('.gm-in-l[data-brk]').forEach(function (line) {
        if (brkFresh(line, now)) brkPaged[brkKey(card, line)] = true;
      });
    });
  }

  function breakingPage(track) {
    var now = Date.now();
    var current = track.children[tkPageIndex];
    for (var p = 0; p < track.children.length; p++) {
      var page = track.children[p];
      if (page === current) continue;
      var cards = page.querySelectorAll('.gm');
      for (var c = 0; c < cards.length; c++) {
        var lines = cards[c].querySelectorAll('.gm-in-l[data-brk]');
        for (var l = 0; l < lines.length; l++) {
          if (brkFresh(lines[l], now) && !brkPaged[brkKey(cards[c], lines[l])]) return page;
        }
      }
    }
    return null;
  }

  function captureRotation(lane) {
    var out = {};
    lane.querySelectorAll('.gm').forEach(function (card) {
      var on = card.querySelector('.gm-in-l.is-on b');
      if (on) out[cardKey(card)] = on.textContent.trim();
    });
    return out;
  }

  /* Put each card back on the sentence it was showing. Matched on the TEXT:
     a card whose data changed can come back with its lines reordered, and an
     index would then restore a different fact than the one the reader was
     halfway through. A line that is simply gone leaves the card at its
     first, which is correct - that rotation no longer exists. */
  function restoreRotation(lane, carried) {
    if (!carried) return;
    lane.querySelectorAll('.gm').forEach(function (card) {
      var want = carried[cardKey(card)];
      if (!want) return;
      var strip = card.querySelector('.gm-in');
      var lines = card.querySelectorAll('.gm-in-l');
      if (!strip || lines.length < 2) return;
      for (var i = 0; i < lines.length; i++) {
        var b = lines[i].querySelector('b');
        if (!b || b.textContent.trim() !== want) continue;
        if (i === 0) return;
        for (var k = 0; k < lines.length; k++) {
          lines[k].classList.remove('is-on');
          lines[k].classList.remove('is-out');
        }
        lines[i].classList.add('is-on');
        strip.setAttribute('data-i', String(i));
        /* A fresh dwell: the reader has had this line for however long the
           old node lived, but the countdown died with that node. */
        strip.removeAttribute('data-left');
        return;
      }
    });
  }

  function insightAdvance(strip) {
    var lines = strip.querySelectorAll('.gm-in-l');
    if (lines.length < 2) return;
    var i = parseInt(strip.getAttribute('data-i'), 10) || 0;
    var next = (i + 1) % lines.length;
    /* is-out then is-on: the outgoing line fades down and out while the incoming
       one fades up into the same box. Both are absolutely positioned, so the
       card's height is the box's height and never the text's. */
    lines[i].classList.remove('is-on');
    lines[i].classList.add('is-out');
    lines[next].classList.remove('is-out');
    lines[next].classList.add('is-on');
    strip.setAttribute('data-i', String(next));
  }

  /* A card's own dwell, in milliseconds. Pregame cards all share
     INSIGHT_ROTATE_MS; a FINAL card carries its own value in data-dwell so the
     denser postgame lines get the seconds they need to be read.

     BUT A LINE ONLY COUNTS WHILE ITS CARD IS ON SCREEN. When the row pages,
     a card is up for TICKER_ROTATE_MS and no longer, so a 22s line inside a
     24s window means the reader is shown exactly ONE of the ten highlights
     that were written for that game - and if the per-card stagger pushed the
     first countdown past 24s, not even one. That is the defect Nima reported
     on 2026-08-25 ("Colorado-Washington shows only WP/LP"), and it is why
     the dwell is capped at HALF the window here: two lines per visit, each
     still inside the band the lines were written for, instead of one line
     forever. With the 2026-09-08 window of 40s that cap is 19.5s, up from
     11.5s, which is the whole of what "keep each highlight visible noticeably
     longer" means on a row that pages.
     A row that fits on a single page never pages, never truncates, and keeps
     the full 20-28s. */
  function pagedDwellCap() {
    return Math.floor((TICKER_ROTATE_MS - INSIGHT_TICK_MS) / 2);
  }

  function stripDwell(strip) {
    var d = parseInt(strip.getAttribute('data-dwell'), 10);
    if (!isFinite(d) || d < INSIGHT_TICK_MS) d = INSIGHT_ROTATE_MS;
    if (tkPageCount > 1) d = Math.min(d, pagedDwellCap());
    return Math.max(d, INSIGHT_TICK_MS);
  }

  /* The cards on the page currently slid into view. Falls back to the whole
     strip if the pager markup is not there, so a single-page row behaves
     exactly as it did before. */
  function visibleStrips() {
    var lane = el('.ticker .ticker-games');
    var track = lane && lane.querySelector('.ticker-track');
    var page = track && track.children[tkPageIndex];
    return (page || document).querySelectorAll('.gm-in');
  }

  /* A LINE STARTS ITS CLOCK WHEN IT BECOMES READABLE, not when it was drawn.
     Called as a page slides in: the countdown is cleared so each card gives its
     current line a full dwell in front of the reader instead of inheriting
     whatever fraction was left over from the last time round. */
  function resetVisibleDwell() {
    var strips = visibleStrips();
    for (var i = 0; i < strips.length; i++) {
      /* A CARD MUST NEVER COME BACK ON THE SENTENCE IT LEFT ON. The turn on the
         way out normally guarantees that, but it happens ~900ms after the slide
         starts and the 90s refresh can rebuild or re-paginate the row inside
         that window - and a card that ends up on the page the reader is looking
         at is skipped on purpose. Measured on production over eleven minutes,
         one return in thirty still repeated. This is the arrival-side floor:
         the sentence the card left on was stamped as it went, and if it is
         still showing it, it takes its step here instead. Nothing to see - the
         page is sliding in and the line cross-fades during the slide. */
      var was = strips[i].getAttribute('data-was');
      if (was != null) {
        if (strips[i].getAttribute('data-i') === was
            && strips[i].querySelectorAll('.gm-in-l').length > 1) {
          insightAdvance(strips[i]);
        }
        strips[i].removeAttribute('data-was');
      }
      strips[i].removeAttribute('data-left');
      /* WHICH SENTENCE THIS VISIT OPENED ON. Nima, 2026-08-25: "when they come
         back around it cycles to different highlights." The leaving-page turn
         gives every card one extra step, which is normally enough - but the
         number of steps a card takes inside a visit depends on its own dwell
         against the page window, and for a card holding exactly THREE lines the
         cadence lands on a whole lap: two turns while it is up, one on the way
         out, and it comes back saying the same thing it said last time.
         Measured on the postgame fixture: 823777 opened twice on "Tristan
         Peters: 2 for 4 with a homer, RBI and a walk".
         Remembering the opening index costs one attribute and lets the turn
         below know when it has gone all the way round. */
      strips[i].setAttribute('data-open', strips[i].getAttribute('data-i') || '0');
    }
  }

  function startInsightRotate() {
    stopInsightRotate();
    var strips = document.querySelectorAll('.ticker .gm-in');
    if (!strips.length) return;
    /* Nothing to rotate if every card landed a single insight. */
    var any = false;
    for (var i = 0; i < strips.length; i++) {
      if (strips[i].querySelectorAll('.gm-in-l').length > 1) { any = true; break; }
    }
    if (!any) return;
    /* ONE heartbeat, N countdowns. Each card holds its remaining time in
       data-left and advances when that reaches zero, so a 5s pregame card and a
       17s postgame card can sit side by side off the same timer. The first
       countdown is seeded with a per-card offset, which is what stops a row of
       eight cards flipping in unison. */
    inRotTick = 0;
    inRotTimer = setInterval(function () {
      if (tkPaused || document.hidden) return;
      /* ONLY THE PAGE THAT IS ON SCREEN. The pages are slid sideways with a
         transform, so every card in the row stays in the DOM and matched this
         query - which meant a card sitting on page two counted down and
         advanced its lines with nobody watching. Over a couple of rotations a
         reader could arrive to find the good line already spent, and the whole
         point of writing ninety-odd of them is that they get READ. */
      var all = visibleStrips();
      for (var n = 0; n < all.length; n++) {
        var strip = all[n];
        if (strip.querySelectorAll('.gm-in-l').length < 2) continue;
        var left = parseInt(strip.getAttribute('data-left'), 10);
        if (!isFinite(left)) {
          /* The stagger is what keeps a row of cards from flipping in unison,
             but it is not worth a card never turning over at all: on a paged
             row it is trimmed to whatever the page window can still afford. */
          var dwell = stripDwell(strip);
          var stagger = (n % 5) * INSIGHT_TICK_MS;
          if (tkPageCount > 1) {
            var room = TICKER_ROTATE_MS - INSIGHT_TICK_MS - dwell * 2;
            if (stagger > room) stagger = room > 0 ? room : 0;
          }
          left = dwell + stagger;
        }
        left -= INSIGHT_TICK_MS;
        if (left > 0) { strip.setAttribute('data-left', String(left)); continue; }
        insightAdvance(strip);
        strip.setAttribute('data-left', String(stripDwell(strip)));
      }
      inRotTick += 1;
    }, INSIGHT_TICK_MS);
  }

  function stopInsightRotate() {
    if (inRotTimer) { clearInterval(inRotTimer); inRotTimer = null; }
  }

  /* Hover-pause, prev/next clicks and resize re-layout are wired once. */
  var tkResizeTimer = null;
  function wireTickerControls() {
    if (tkWired) return;
    tkWired = true;
    /* How long ago a breaking moment happened, and when it stops being one. */
    setInterval(function () {
      var lane = el('.ticker .ticker-games');
      if (lane && !document.hidden) refreshBreaking(lane);
      markStale();
    }, BREAKING_TICK_MS);
    var ticker = el('.ticker');
    if (ticker) {
      ticker.addEventListener('mouseenter', function () { tkPaused = true; });
      ticker.addEventListener('mouseleave', function () { tkPaused = false; });
      ticker.addEventListener('focusin', function () { tkPaused = true; });
      ticker.addEventListener('focusout', function () { tkPaused = false; });
    }
    var prev = el('.ticker .tk-prev'), next = el('.ticker .tk-next');
    if (prev) prev.addEventListener('click', function () { goTicker(-1); });
    if (next) next.addEventListener('click', function () { goTicker(1); });
    window.addEventListener('resize', function () {
      if (tkResizeTimer) clearTimeout(tkResizeTimer);
      tkResizeTimer = setTimeout(layoutTicker, 180);
    });
  }

  function ticker() {
    loadGameFile();
    var lane = el('.ticker .ticker-games'); if (!lane) return;
    var today = slateDatePT();

    /* Any markup baked into the document at deploy time belongs to whatever slate
       date it was built on. If that is not today, drop it now rather than let a
       previous day's matchups sit on screen until the fetch resolves. */
    /* An EMPTY data-slate-date means "nothing baked" -- the shipped document ships
       its loading placeholder that way -- so it is NOT a stale slate and the
       placeholder stays. Only a real, different date is stale, and even then the
       lane keeps a visible loading card instead of being emptied: an empty lane
       has no .gm cards, which is what the integrity sweep used to read as a dead
       ticker and hide outright. */
    var baked = lane.getAttribute('data-slate-date');
    if (baked && baked !== today) laneSkeleton(lane);

    /* THE BAKE IS ONLY ADOPTED WHEN IT CAME FROM THIS BUILD.

       The tmr-home-ssr worker injects today's slate into the document at request
       time, using this file's own markup. When it has, the lane is already
       correct at first paint: lay it out and stop. Re-fetching it here would
       repaint identical cards (reloading every logo) for nothing — the 90s
       refresh below still picks up pitching changes, PPDs and finals.

       "USING THIS FILE'S OWN MARKUP" IS AN ASSUMPTION, AND IT CAN BE FALSE. The
       worker is deployed by wrangler and this file by a push to the site repo,
       so the two ship SEPARATELY and a window exists where the edge is baking
       the previous build's cards. Measured on production 2026-09-05, after the
       college scorebug shipped and before the worker was redeployed: the lane
       was adopted with 68 one-line college cards, and the reader sat looking at
       the old presentation for 91.6 SECONDS until the 90s refresh repainted it.
       That is the whole value of the change, invisible for a minute and a half,
       on the path almost every visitor takes.

       So the bake has to AGREE with what this build would draw. The scorebug
       sports are the test: this build renders them as .gm--bug, and a bake that
       has a college card which is not one was written by a different build.
       Cheap (one selector per scorebug sport), self-correcting (the moment the
       worker catches up the check passes and adoption resumes at no cost), and
       it costs nothing on the sports the two builds still agree about. */
    var bakeIsThisBuild = function () {
      for (var sp in SCOREBUG_SPORTS) {
        if (!Object.prototype.hasOwnProperty.call(SCOREBUG_SPORTS, sp)) continue;
        /* A started or finished game is a scorebug, an upcoming one is not
           (see renderTicker). The chip of an upcoming game carries no is-*
           state class, which is how either mismatch is recognised. */
        if (lane.querySelector('.gm--' + sp + ':not(.gm--bug) .st[class*="is-"]')) return false;
        if (lane.querySelector('.gm--' + sp + '.gm--bug:not(.gm--line) .st:not([class*="is-"])')) return false;
        /* An upcoming one-line card carries its date (2026-12-22); one that
           does not was baked by the build before. */
        if (lane.querySelector('.gm--' + sp + ':not(.gm--bug) .gm-top:not(:has(~ .gm-sp))')) return false;
      }
      return true;
    };

    if (!tickerAdoptChecked && baked === today &&
        lane.querySelector('.gm:not(.is-skel):not(.is-msg)') && bakeIsThisBuild()) {
      tickerAdoptChecked = true;
      tickerSettled = true;
      tickerSlateDate = today;
      lane.setAttribute('aria-busy', 'false');
      /* The edge baked its own last known good copy because the API was not
         answering cleanly: fetch the real thing shortly rather than in 90s. */
      var lkgAt = Number(lane.getAttribute('data-slate-lkg'));
      if (lane.hasAttribute('data-slate-lkg')) {
        tkGoodAt = lkgAt > 1e12 ? lkgAt : Date.now();
        setTimeout(function () { if (!document.hidden) ticker(); }, 5000);
      } else {
        tkGoodAt = Date.now();
        /* A BAKE IS NOT PROOF IT IS CURRENT (Nima, 2026-09-29: PHI at ATL was
           final, the homepage still showed "11:00 AM"). Measured the same day:
           a fresh tab painted a morning copy of the document - every MLB and NHL
           card on its pregame time - while the API and this page's own stored
           slate already had the final, and nothing repainted it for 90s. So
           the bake is checked straight away against the slate the head
           already requested (__tmrEarly), which costs no extra request, and
           renderTicker redraws the lane from it. */
        setTimeout(function () { if (!document.hidden) ticker(); }, 0);
      }
      refreshBreaking(lane);
      surfaceBreaking(lane);
      wireTickerControls();
      layoutTicker();
      /* The edge already painted the cards, so renderTicker() never runs on this
         path - and renderTicker() is where the rotation used to be started. On
         production that is the path almost every visitor takes, so the strip
         rendered correctly and then sat on its first insight forever (caught
         2026-08-21 against the live site; the fixture proof could not see it
         because a stubbed slate always takes the fetch path). */
      startInsightRotate();
      return;
    }
    tickerAdoptChecked = true;

    tickerSlateDate = today;
    tkFetching = true;
    var slateFetch = function (bypassCache) {
      var opts = { headers: { Accept: 'application/json' } };
      if (bypassCache) opts.cache = 'reload';
      /* A bare fetch here had no deadline, so a backend that HANGS rather than
         fails left this promise pending for the life of the page: renderTicker
         was never called, tickerSettled never flipped, and the lane sat on
         "Loading today's MLB slate..." forever. Seen on production 2026-08-04,
         when /api/nav/mlb-slate stopped answering while building a new slate
         date -- every visitor got a permanent loading message. A failed request
         and a hung one have to look the same to the rest of this file. */
      try { opts.signal = AbortSignal.timeout(SLATE_TIMEOUT_MS); } catch (e) {}
      return fetch(API + '/nav/mlb-slate', opts)
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; });
    };
    /* THE EARLY REQUEST, IF THE DOCUMENT ALREADY FIRED ONE. index.html fires
       /nav/mlb-slate during head parse (see EARLY DATA there), which is ~600ms
       before this file is even parsed. Adopt that answer rather than asking a
       second time; it is used ONCE and then dropped, so every later refresh is
       a real request. A missing or failed early promise falls straight through
       to the same slateFetch this always did. */
    var firstSlate = null;
    try {
      if (window.__tmrEarly && window.__tmrEarly.slate) {
        firstSlate = window.__tmrEarly.slate;
        window.__tmrEarly.slate = null;
      }
    } catch (e) { firstSlate = null; }
    (firstSlate || slateFetch(false)).then(function (payload) {
      if (slateUsable(payload, slateDatePT())) { tkFetching = false; acceptSlate(payload); return; }
      /* Missing, malformed, an HTML page, or a slate from another day: bypass
         caches and ask the server once more. What happens when that fails too is
         slateFailed()'s call, not an immediate unavailable message. */
      slateFetch(true).then(function (retry) {
        tkFetching = false;
        if (slateUsable(retry, slateDatePT())) { acceptSlate(retry); return; }
        slateFailed();
      });
    });
  }

  /* Periodic refresh keeps pitching changes, postponements, start-time moves,
     live status and final scores current. Paused while the tab is hidden so the
     source is not hammered, and re-run on return — with a hard clear first if the
     Pacific date rolled over while the tab sat in the background. */
  function startTickerRefresh() {
    if (tickerTimer) clearInterval(tickerTimer);
    tickerTimer = setInterval(function () {
      if (!document.hidden) ticker();
    }, TICKER_REFRESH_MS);

    /* A document restored from the back/forward cache (or a restored browser
       session) resumes with whatever slate markup it was frozen with - re-pull
       immediately rather than waiting out the refresh interval. */
    window.addEventListener('pageshow', function (ev) {
      if (ev.persisted) ticker();
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) return;
      if (slateDatePT() !== tickerSlateDate) {
        var lane = el('.ticker .ticker-games');
        // Never leave a previous day on screen — and never leave an EMPTY lane
        // either, which would collapse the strip and shove the hero upward.
        if (lane) { tickerSettled = false; laneSkeleton(lane); }
      }
      ticker();
    });
  }

  /* ---------- 2. LIVE PICKS — real graded/pending picks -------------------- */
  // A spread / run-line / puck-line pick stores ONLY the team name in
  // `selection` — the handicap lives in line_snapshot. Printing the selection
  // alone turns "Dodgers -1" into "Dodgers", which is a DIFFERENT bet and hides
  // whether a one-run win was a push. The homepage did that from launch until
  // 2026-08-11 because /users/trend-highlights did not even ship the column.
  // Formatting mirrors static/js/pick-display-format.js (TMR.formatPickDisplay)
  // so every surface prints the same string: trailing zeros trimmed, positive
  // lines signed, and never doubled when the selection already carries it.
  // Only spread-family markets get a suffix here; other markets keep the exact
  // label they rendered before line_snapshot existed in this payload.
  function spreadSuffix(p) {
    var mk = String((p && p.market_type) || '').toLowerCase();
    if (!/spread|run_?line|puck_?line/.test(mk)) return '';
    var raw = p.line_snapshot;
    if (raw == null || raw === '') return '';
    var n = Number(raw);
    if (!isFinite(n)) return '';
    var txt = (n > 0 ? '+' : '') + String(n);
    var sel = String(p.selection || '').trim();
    var tail = ' ' + txt;
    if (sel === txt || (sel.length > tail.length && sel.slice(-tail.length) === tail)) return '';
    return ' ' + txt;
  }

  /* PICK_MATCHUP_20260928. "Over (-110)" on its own names no game, so every
     row prints the matchup above the selection, and totals, team totals and
     player props carry their number ("Over 8.5", "Brock Purdy Over 199.5").
     Wording mirrors TMR.formatPickDisplay in static/js/pick-display-format.js. */
  function cleanTeam(s) { return String(s == null ? '' : s).replace(/_/g, ' ').replace(/\s+/g, ' ').trim(); }
  function pickMatchup(p) {
    var away = cleanTeam(p && p.away_team), home = cleanTeam(p && p.home_team);
    if (away && home) return away + ' @ ' + home;
    return away || home;
  }
  function pickSelection(p, mktLabel) {
    var mk = String((p && p.market_type) || '').toLowerCase();
    var sel = cleanTeam(p.selection || p.pick);
    if (!sel) return mktLabel || 'Pick';
    var n = (p.line_snapshot == null || p.line_snapshot === '') ? NaN : Number(p.line_snapshot);
    var abs = isFinite(n) ? String(Math.abs(n)) : '';
    var has = abs && (' ' + sel + ' ').indexOf(' ' + abs + ' ') !== -1;
    if (/team_?totals?/.test(mk)) {
      var m = sel.match(/^(.*?)\s+(over|under)$/i);
      if (m) return m[1] + ' Team Total ' + m[2].charAt(0).toUpperCase() + m[2].slice(1).toLowerCase() + (abs ? ' ' + abs : '');
      return has || !abs ? sel : sel + ' ' + abs;
    }
    if (/spread|run_?line|puck_?line/.test(mk)) return sel + spreadSuffix(p);
    if (/(^|_)h2h$|moneyline/.test(mk)) return /\b(ml|draw|tie)$/i.test(sel) ? sel : sel + ' ML';
    if (/\b(over|under)$/i.test(sel) && abs && !has) return sel + ' ' + abs;
    return sel;
  }

  function livePicks(users, emptyText, serverOrder) {
    var card = el('.board .card:nth-child(1) .body'); if (!card || !users) return;
    var rows = [];
    users.forEach(function (u) {
      (u.picks || []).forEach(function (p) { rows.push({ u: u, p: p }); });
    });
    /* LIVE_PICKS_DIVERSITY_20260928: live_picks arrives already ordered by
       the API (recent picks rotated by member, services/livePicksRotation.js),
       so it is rendered as sent. Re-sorting by time here would stack one
       prolific member's picks back on top. Only the legacy
       trend_highlights fallback is still sorted on the client. */
    if (!serverOrder) rows.sort(function (a, b) {
      return new Date(b.p.created_at || b.p.game_time || 0) - new Date(a.p.created_at || a.p.game_time || 0);
    });
    rows = rows.slice(0, 6);
    if (!rows.length) {
      // A sport tab with nothing settled says so; it never keeps another tab's rows.
      if (emptyText) card.innerHTML = '<div class="pk"><span class="bd"><span class="ln">' + esc(emptyText) + '</span></span></div>';
      return;
    }
    card.innerHTML = rows.map(function (r) {
      var p = r.p, u = r.u;
      var st = String(p.status || '').toLowerCase();
      var badge = st === 'won' ? '<span class="badge w">Win</span>'
                : st === 'lost' ? '<span class="badge l">Loss</span>'
                : st === 'push' || st === 'pushed' ? '<span class="badge d">Push</span>'
                : st === 'void' || st === 'voided' || st === 'cancelled' || st === 'canceled' ? '<span class="badge d">Void</span>'
                : '<span class="badge p">Pending</span>';
      var ru = num(p.result_units);
      var units = st === 'pending' || !st ? num(p.units).toFixed(1) + 'u'
                : '<span class="' + (ru >= 0 ? 'pos' : 'neg') + '">' + sign(ru) + 'u</span>';
      var mkt = p.market_type ? (window.TMR_MARKET_LABELS ? window.TMR_MARKET_LABELS.label(p.market_type, p.sport_key) : cleanTeam(p.market_type).replace(/\b\w/g, function (c) { return c.toUpperCase(); })) : '';
      var sel = pickSelection(p, mkt);
      var game = pickMatchup(p);
      var odds = p.odds_snapshot != null ? ' (' + (num(p.odds_snapshot) > 0 ? '+' : '') + p.odds_snapshot + ')' : '';
      var lg = (p.sport_title || (p.sport_key ? String(p.sport_key).split('_').pop() : '') || 'PICK').toString().toUpperCase().slice(0, 5);
      return '<div class="pk">' +
        '<span class="logo2"><span class="lgchip">' + esc(lg) + '</span></span>' +
        '<span class="bd">' +
          '<span class="who">' + avatar(u, 'ava') + '<a class="who-link" href="/u/' + encodeURIComponent(u.username) + '/"><b>' + esc(u.username) + '</b></a>&middot; ' + esc(timeAgo(p.created_at)) + '</span>' +
          (game ? '<span class="pk-game" title="' + esc(game) + '">' + esc(game) + '</span>' : '') +
          '<span class="ln">' + esc(sel) + esc(odds) + '</span>' +
          '<span class="mt"><span class="lgchip">' + esc(lg) + '</span>' + esc(mkt) + '</span>' +
        '</span>' +
        '<span class="rt">' + badge + '<span class="u">' + units + '</span></span>' +
      '</div>';
    }).join('');
  }

  /* LIVE_PICKS_20260915. The card used to render /home-bootstrap's
     trend_highlights: the 24 members with the most lifetime net units and
     their graded picks. Everybody else's picks never reached it, so it sat on
     Sunday's rows while newer ones existed; its tabs had no handler at all, and
     nothing re-read it inside an open tab. It now renders live_picks, the API's
     newest settled public picks from every member, six per tab (All and each
     sport group), and re-reads /users/live-picks every 60s while visible. The
     API drops that cache on every grading run, so a newly settled pick shows
     up on the next read with no deploy or bake. A backend that predates
     live_picks keeps the old trend_highlights rendering, filtered by tab. */
  var LP_REFRESH_MS = 60000;
  var lp = { data: null, legacy: null, tab: 'all', timer: null, bound: false };
  var LP_LEGACY_TAB = {
    mlb: function (k) { return k === 'baseball_mlb'; },
    nfl: function (k) { return k === 'americanfootball_nfl'; },
    soccer: function (k) { return /^soccer(_|$)/.test(k); }
  };

  function lpTabs() {
    return document.querySelectorAll('.board .card:nth-child(1) .tabs .tab');
  }
  function lpTabKey(btn) {
    return String(btn.getAttribute('data-tab') || btn.textContent || '').trim().toLowerCase();
  }
  function lpRender() {
    var tab = lp.tab;
    var label = tab.toUpperCase();
    lpTabs().forEach(function (b) {
      if (lpTabKey(b) === tab) label = b.textContent.trim();
    });
    var empty = tab === 'all' ? 'No settled picks yet' : 'No settled ' + label + ' picks yet';
    if (lp.data) {
      livePicks(lp.data[tab] || [], empty, true);
    } else if (lp.legacy) {
      var test = LP_LEGACY_TAB[tab];
      var users = !test ? lp.legacy : lp.legacy.map(function (u) {
        return Object.assign({}, u, { picks: (u.picks || []).filter(function (p) { return test(String(p.sport_key || '')); }) });
      });
      livePicks(users, empty);
    }
  }
  function lpBindTabs() {
    if (lp.bound) return;
    lp.bound = true;
    lpTabs().forEach(function (btn) {
      btn.addEventListener('click', function () {
        lp.tab = lpTabKey(btn);
        lpTabs().forEach(function (b) { b.classList.toggle('on', b === btn); });
        lpRender();
      });
    });
  }
  function lpRefresh() {
    if (document.hidden) return;
    j('/users/live-picks', 8000).then(function (d) {
      if (d && d.live_picks && d.live_picks.all) applyLivePicks(d.live_picks);
    });
  }
  function applyLivePicks(data) {
    lp.data = data;
    lpBindTabs();
    lpRender();
    if (!lp.timer) {
      lp.timer = setInterval(lpRefresh, LP_REFRESH_MS);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) lpRefresh(); });
    }
  }
  function applyLegacyPicks(users) {
    lp.legacy = users;
    lpBindTabs();
    lpRender();
  }

  /* ---------- 3. LEADERBOARD --------------------------------------------- */
  /* CANONICAL_RANKING_20260914: this card lists OFFICIALLY RANKED members only,
     in the API's official order, and prints each member's official rank. It
     used to re-sort by net units and print the row index, which numbered
     losing records. With no official ranks issued it says so. */
  function leaderboard(users) {
    var body = el('.board .card:nth-child(2) .body'); if (!body || !users) return;
    var ranked = users.filter(function (u) { return num(u.official_rank) > 0; })
                      .sort(function (a, b) { return num(a.official_rank) - num(b.official_rank); });
    if (!ranked.length) {
      body.innerHTML = '<div class="lbr lb-empty"><span class="nm"><b>No official ranks issued yet</b>' +
        '<span>A TMR rank needs 25 graded picks, recent activity, positive units and ROI, and 3 qualified handicappers.</span></span></div>';
      return;
    }
    body.innerHTML = ranked.slice(0, 10).map(function (u) {
      var r = num(u.official_rank);
      var rk = r <= 3 ? 'rk g' + r : 'rk';
      var w = u.wins != null ? u.wins + '-' + u.losses + (num(u.pushes) ? '-' + u.pushes : '') : num(u.total_picks) + ' picks';
      /* STATS_DRILLDOWN_SITEWIDE_20260927: the row opens every graded pick
         behind this record (static/js/tmr-drill.js; the board and the ledger
         count the same public picks). */
      var drill = u.wins != null
        ? ' data-drill-category="all" data-drill-bucket="" data-drill-user="' + esc(u.username) + '" data-drill-label="' + esc(u.username + ' full record') + '"' +
          ' data-drill-context="TMR rankings" data-drill-expect="' + esc(num(u.total_picks) + '|' + num(u.wins) + '-' + num(u.losses) + '-' + num(u.pushes) + '|' + num(u.net_units).toFixed(2)) + '" role="button" tabindex="0"'
        : '';
      return '<div class="lbr"' + drill + ' title="' + esc(u.ranking_status || '') + '"><span class="' + rk + '">' + r + '</span>' +
        avatar(u, 'ava') +
        '<span class="nm"><a href="/u/' + encodeURIComponent(u.username) + '/"><b>' + esc(u.username) + '</b></a><span>' + esc(w) + ' &middot; ' + num(u.total_picks) + ' picks</span></span>' +
        '<span class="un"><b class="' + (num(u.net_units) >= 0 ? 'pos' : 'neg') + '">' + sign(num(u.net_units)) + 'u</b>' +
        '<span>' + num(u.roi).toFixed(1) + '% ROI</span></span></div>';
    }).join('');
  }

  /* ---------- 4. LIVE COMPETITION -----------------------------------------
     The hero's right-hand card. Replaced the Capper of the Week spotlight on
     2026-08-16: TMR is a standing competition, and the card now says so by
     rotating through several live reads of it — units, the live ticker, hot
     streaks, ROI, today, this week.

     Every value comes from /api/users/competition (or the `competition` block
     of home-bootstrap), which builds each view from real graded picks and real
     standings movement. This file renders what it is handed and nothing else:
     it never invents a competitor, a number, a rank change or an event, and a
     view the backend left out of `views` — because there was not enough real
     data for it right now — simply is not in the rotation. That is the
     "fall back to another real view" rule, and it is enforced on the server so
     the client has nothing to fabricate with.

     Geometry: the card's height NEVER changes as views rotate. The stage is a
     fixed box (see .comp-stage in tmr-home-v2.css) and views are absolutely
     positioned layers inside it, so the outgoing and incoming views overlap
     rather than one pushing the other. Nothing here writes a height. ------- */

  /* Dwell per view, and the transition budget inside it. The progress rule is
     driven by the same constant, so the bar always finishes exactly when the
     next view starts — a bar that lies about the timing is worse than none. */
  var COMP_DWELL_MS = 5200;
  var COMP_SWAP_MS = 340;

  /* There is deliberately NO count-up on this card (removed 2026-08-17, Nima).
     A rolling counter has to display numbers the payload never contained on its
     way to the one it did — and once the card started ranking trivia points and
     forum posts alongside units, those intermediate values stopped reading as a
     figure settling and started reading as somebody's real score being wrong.
     A player with 28,511 points is shown 28,511 points, from the first frame. */

  var comp = {
    views: [],          // real views, server-ordered
    i: 0,               // index of the view on screen
    timer: null,
    paused: false,
    started: false,
    reduced: false,
    refresh: null,      // slow re-ask, so "standings update live" is literal
    asked: false,       // the standalone endpoint is tried once, never in a loop
    fromCache: false,   // the rows on screen came out of localStorage
    fresh: false,       // a live payload has landed this page view
  };
  try {
    comp.reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch (e) {}


  /* The TMR badge for a competitor whose favourite team has no club mark (a
     tennis player, an unmapped program): the club's colours and abbreviation.
     A member with NO team never reaches here - they get the neutral face. The
     identity is resolved server-side (utils/avatarIdentity.js) and travels ON
     the payload as competitor.avatar, so the edge and the page draw the exact
     same face with no extra request and no flash of an empty circle.
     Kept identical in workers/home-ssr/worker.mjs. */
  function compBadge(a, username) {
    var mark = esc(String(a.mark || initials(username) || 'TM').slice(0, 3));
    var font = mark.length >= 3 ? 34 : 41;
    return '<svg class="comp-av" viewBox="0 0 100 100" role="img" aria-label="' + esc(username || mark) + '">' +
      '<circle cx="50" cy="50" r="50" fill="' + esc(a.primary) + '"/>' +
      '<path d="M0 50a50 50 0 0 1 100 0Z" fill="#FFFFFF" opacity=".12"/>' +
      '<path d="M0 50a50 50 0 0 0 100 0Z" fill="#000000" opacity=".16"/>' +
      '<circle cx="50" cy="50" r="45.5" fill="none" stroke="' + esc(a.secondary || '#FFFFFF') + '" stroke-opacity=".85" stroke-width="3.5"/>' +
      '<text x="50" y="50" text-anchor="middle" dominant-baseline="central" fill="' + esc(a.ink || '#FFFFFF') + '"' +
      ' font-size="' + font + '" font-weight="800" letter-spacing="1">' + mark + '</text>' +
      '</svg>';
  }

  /* The club mark for a competitor whose face is their favourite team. The disc
     and the inset are inline rather than a class because this markup is baked at
     the edge and re-rendered by the page script: a style that lives in the CSS
     file would have to reach both, and the homepage's critical CSS is generated.
     CONTAINED, not cropped - a crest sliced to fill a circle is not a badge -
     and the inset is a percentage, so every breakpoint frames it identically.
     Kept identical in workers/home-ssr/worker.mjs. */
  function compMark(a, username) {
    var name = esc(a.team || username || '');
    return '<span class="comp-av" style="background:#FFFFFF;box-sizing:border-box;'
      + 'border:2px solid ' + esc(a.primary || '#1D4ED8') + ';display:inline-flex;'
      + 'align-items:center;justify-content:center;overflow:hidden">'
      + '<img src="' + esc(a.logo) + '" alt="' + name + '" loading="lazy" '
      + 'style="width:100%;height:100%;object-fit:contain;padding:14%;box-sizing:border-box;display:block" '
      + 'onerror="this.remove()"></span>';
  }

  /* A competitor with no avatar gets their badge, not a request that 404s into
     initials. The homepage has been bitten before by an <img> whose onerror
     raced the edge bake and rewrote the card after first paint; there is no
     reason to fire that request when the payload already carries the identity.
     Kept identical in workers/home-ssr/worker.mjs. */
  /* The neutral competitor face. Inline rather than a request, for the same
     reason the badge is: the payload already says there is nothing to fetch. */
  /* ASSIGNED PORTRAIT, NOT A SHARED SILHOUETTE (2026-09-08). This drew one grey
     figure for every member with no photo, so a leaderboard of twenty read as
     one account twenty times. It now points at the avatar route, which composes
     that member's own generated fan - their face, their haircut, their league's
     kit - so the homepage shows the same face as every other surface without
     this file having to carry the generator. */
  function compNeutral(username, id) {
    var key = (id != null && id !== '') ? id : username;
    return '<img class="comp-av" src="' + esc(((window.CONFIG && window.CONFIG.api && window.CONFIG.api.baseUrl) || 'https://api.trustmyrecord.com/api') + '/users/' + encodeURIComponent(key || '') + '/avatar') +
      '" alt="" loading="lazy" style="width:100%;height:100%;border-radius:50%;object-fit:cover;display:block">';
  }

  function compAvatar(c) {
    if (!c) return '<span class="comp-avl"></span>';
    if (!c.avatar_url && c.avatar && c.avatar.logo) return compMark(c.avatar, c.username);
    /* A CLUB abbreviation, only where there is a club. No team means the
       neutral mark below, never the member's initials. */
    if (!c.avatar_url && c.avatar && c.avatar.team) return compBadge(c.avatar, c.username);
    // The fallback markup inside the onerror attribute is entity-encoded rather
    // than written with raw angle brackets. Both parse to the same JS string,
    // but only one of them is BYTE-identical to what the edge renderer emits,
    // and byte-identical is the contract between the two (see
    // tests/homepage-live-competition-lock-test.js, which diffs them).
    if (c.avatar_url) return '<img class="comp-av" src="' + esc(c.avatar_url) + '" alt="" ' +
      'onerror="this.onerror=null;this.src=\'' + NEUTRAL_URI + '\'">';
    return compNeutral(c.username, c.id);
  }

  /* The movement chip. `delta` is positions gained against the same standings
     as they stood 24 hours ago; 0 means genuinely unchanged, and null means
     this competitor had no graded record 24 hours ago to compare against. */
  function compDelta(row) {
    if (row.is_new) return '<span class="comp-dl nw">NEW</span>';
    var d = row.delta;
    if (d == null) return '';
    if (d > 0) return '<span class="comp-dl up">&#9650;' + d + '</span>';
    if (d < 0) return '<span class="comp-dl dn">&#9660;' + Math.abs(d) + '</span>';
    return '<span class="comp-dl fl">&mdash;</span>';
  }

  /* Every one of the eight views renders through this one template, so a
     sportsbook standing and a trivia standing are the same object on screen and
     only the numbers mean different things.

     `tone` decides the primary value's colour. 'signed' is a units or ROI
     figure, where green and red carry real meaning. 'neutral' is a points or
     post count, where colouring it green would assert a profit the number is
     not. Trivia points are not units. */
  function compRowHtml(view, row, i) {
    var c = row.competitor || {};
    var href = c.href || (c.username ? '/u/' + encodeURIComponent(c.username) + '/' : '/handicappers/');
    var tone = view.tone === 'signed' ? (num(row.value) < 0 ? 'neg' : 'pos') : 'flat';
    /* STATS_DRILLDOWN_SITEWIDE_20260927: the all-time boards (units, ROI, win
       rate) open the member's graded record; the streak board opens the run.
       Boards counted on a grading-time window have no matching ledger and stay
       plain. */
    var drill = '';
    if (c.username && (view.key === 'units' || view.key === 'roi' || view.key === 'winrate')) {
      drill = ' data-drill-category="all" data-drill-bucket="" data-drill-user="' + esc(c.username) + '" data-drill-label="' + esc(c.username + ' full record') + '" data-drill-context="' + esc(view.label || 'Live competition') + '" role="button" tabindex="0"';
    } else if (c.username && view.key === 'streaks') {
      drill = ' data-drill-category="streak" data-drill-bucket="current" data-drill-user="' + esc(c.username) + '" data-drill-label="' + esc(c.username + ' current streak') + '" data-drill-context="Hot streaks" data-drill-expect="||" role="button" tabindex="0"';
    }
    return '<div class="comp-row' + (i === 0 ? ' r1' : '') + '"' + drill + '>' +
      /* An official rank, or a competition's own place. Never the row index:
         boards that are not rankings send rank null and show no number. */
      '<span class="comp-rk">' + (row.rank != null ? row.rank : '') + '</span>' +
      compAvatar(c) +
      '<span class="comp-id">' +
        '<a class="comp-nm" href="' + esc(href) + '">' + esc(c.username || '') + '</a>' +
        '<span class="comp-meta">' + esc(row.meta || '') + '</span>' +
      '</span>' +
      '<span class="comp-val">' +
        '<span class="comp-num ' + tone + '">' + esc(row.value_text || '') + '</span>' +
        compDelta(row) +
      '</span>' +
    '</div>';
  }


  function compRestartProgress() {
    var bar = el('.spot.comp .comp-prog'); if (!bar) return;
    bar.classList.remove('run');
    bar.style.setProperty('--comp-dwell', COMP_DWELL_MS + 'ms');
    // Force a reflow so the animation restarts from 0 on every view.
    void bar.offsetWidth;
    if (comp.views.length > 1) bar.classList.add('run');
  }

  function compFlash() {
    if (comp.reduced) return;
    var f = el('.spot.comp .comp-flash'); if (!f) return;
    f.classList.remove('go');
    void f.offsetWidth;
    f.classList.add('go');
  }

  /* Paint one view. The outgoing layer is kept in the DOM for the length of the
     cross-fade and then removed — two layers, never three, and the stage's
     height is fixed either way. */
  function compRender(view, animate) {
    var stage = el('.spot.comp .comp-stage'); if (!stage || !view) return;
    var cat = el('.spot.comp .comp-cat');
    var note = el('.spot.comp .comp-note');
    var card = el('.spot.comp');

    var next = document.createElement('div');
    next.className = 'comp-view';
    next.innerHTML = (view.rows || []).map(function (r, i) { return compRowHtml(view, r, i); }).join('');

    /* Only ever TWO layers: the one on screen and the one arriving. Two renders
       inside one swap window (a rotation tick landing on top of a re-apply of
       the payload) used to leave the middle layer behind with `is-on` still on
       it, and two full standings lists then sat on top of each other in the
       card. Take the newest layer as the outgoing one and drop anything older
       on the spot. */
    var layers = stage.querySelectorAll('.comp-view');
    for (var s = 0; s < layers.length - 1; s++) {
      if (layers[s].parentNode) layers[s].parentNode.removeChild(layers[s]);
    }
    var prev = layers.length ? layers[layers.length - 1] : null;
    stage.appendChild(next);
    // Two frames: one to get `next` into the layout tree, one to start the
    // animation, so the browser cannot collapse the two states into no
    // transition at all.
    requestAnimationFrame(function () {
      // The category line changes in the SAME frame the rows do. Written before
      // this point it named the incoming view over the outgoing view's rows for
      // a frame, which is the one thing a card like this must never do.
      if (cat) setText(cat, view.label || '');
      if (note) setText(note, view.note || '');
      /* The accent follows the SECTION, not the view: all four sportsbook
         boards share one colour so the card does not strobe through a palette
         while it rotates, and trivia / polls / forum each get their own. One
         class on the card, so the label, the leader's rank numeral and the
         dwell rule move together. */
      if (card) {
        var accent = 'comp-acc-' + (view.section || 'sportsbook');
        if (card.dataset.accent !== accent) {
          if (card.dataset.accent) card.classList.remove(card.dataset.accent);
          card.classList.add(accent);
          card.dataset.accent = accent;
        }
      }
      /* The footer CTA points at the board the visitor is looking at. The
         server sends the destination with the view (services/homeCompetition
         CTA map) so a category can never be added here with a link that 404s;
         a view with no cta leaves the last real one in place rather than
         emptying the link. */
      var cta = el('.spot.comp .comp-cta');
      if (cta && view.cta && view.cta.href && view.cta.label) {
        if (cta.getAttribute('href') !== view.cta.href) cta.setAttribute('href', view.cta.href);
        setText(cta, view.cta.label + ' →');
      }
      next.classList.add('is-on');
      if (animate && !comp.reduced) {
        next.classList.add('is-in');
        /* Take the class back off once the animation's time is up. `is-in`
           carries animation-fill-mode:both, which is what holds the staggered
           rows in their start state until their delay elapses — and which, on
           a compositor that is not running animations at all (occluded window,
           heavy tab), would hold the whole view at opacity 0 forever. The
           outgoing layer is removed on a timer, so that stall showed as an
           EMPTY card. Timers keep running when animations do not, so this is
           the guarantee that the rows are visible either way. */
        setTimeout(function () { next.classList.remove('is-in'); }, COMP_SWAP_MS + 320);
      }
      if (prev) {
        /* `is-in` carries animation-fill-mode:both, and an animation beats the
           opacity:0 that `is-off` sets. An outgoing layer that was still mid
           entrance would otherwise stay fully painted for its whole remaining
           run — the exact double-list frame this swap exists to avoid. */
        prev.classList.remove('is-on');
        prev.classList.remove('is-in');
        /* Only cross-fade when there is something to cross-fade WITH. A render
           that does not animate (the first real payload landing on the
           skeleton, or a re-apply of the payload) puts the incoming layer at
           full opacity in one frame, so an outgoing layer that fades out over
           its own timeline is simply a second legible list painted on top of
           the first. Drop it in the same frame instead. */
        if (!animate || comp.reduced) {
          if (prev.parentNode) prev.parentNode.removeChild(prev);
        } else {
          prev.classList.add('is-off');
          setTimeout(function () { if (prev.parentNode) prev.parentNode.removeChild(prev); },
            COMP_SWAP_MS);
        }
      }
    });

    if (animate) compFlash();
    compRestartProgress();
  }

  function compAdvance() {
    if (!comp.views.length) return;
    comp.i = (comp.i + 1) % comp.views.length;
    compRender(comp.views[comp.i], true);
  }

  function compSchedule() {
    if (comp.timer) { clearInterval(comp.timer); comp.timer = null; }
    if (comp.views.length < 2) return;
    comp.timer = setInterval(function () {
      // Never rotate into a tab nobody is looking at: the visitor would come
      // back mid-view with the progress rule already spent.
      if (comp.paused || document.hidden) return;
      compAdvance();
    }, COMP_DWELL_MS);
  }

  /* Hover holds the current view. Someone reading a row — or about to click a
     competitor's name — should not have it swapped out from under them. */
  function compBindPause() {
    var card = el('.spot.comp'); if (!card || card.dataset.compBound) return;
    card.dataset.compBound = '1';
    var hold = function () { comp.paused = true; var b = el('.spot.comp .comp-prog'); if (b) b.classList.remove('run'); };
    var go = function () { comp.paused = false; compRestartProgress(); };
    card.addEventListener('mouseenter', hold);
    card.addEventListener('mouseleave', go);
    card.addEventListener('focusin', hold);
    card.addEventListener('focusout', go);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { var b = el('.spot.comp .comp-prog'); if (b) b.classList.remove('run'); }
      else if (!comp.paused) compRestartProgress();
    });
  }

  /* ---------- LAST GOOD STANDINGS ----------------------------------------
     Nima, 2026-08-25: "the competition card sometimes appears with STANDINGS -
     Temporarily unavailable and empty placeholder rows. This makes the homepage
     look broken."

     It looked broken because the card had exactly two states: the payload, or
     nothing. Every slow minute the backend had - a cold Render process, a
     database that took longer than the 8s timeout, a bootstrap build that
     predated this module - put "Temporarily unavailable" on the front page
     under a row of em dashes, and the STANDINGS THEMSELVES HAD NOT CHANGED.

     So the last payload that actually rendered is kept, and it is what the card
     opens on. It is not invented and it is not a placeholder: it is the real
     table, as it stood when this browser last saw it, and it is replaced the
     moment a live one arrives. Twelve hours is the ceiling - a standings table
     older than that is stale enough to be worth a loading state instead.

     Everything here is wrapped: localStorage throws in a private window and in
     a browser with site data blocked, and the card must boot either way. */
  var COMP_CACHE_KEY = 'tmrCompStandingsV1';
  var COMP_CACHE_MAX_MS = 12 * 60 * 60 * 1000;

  function compValidViews(views) {
    return (Array.isArray(views) ? views : []).filter(function (v) {
      return v && Array.isArray(v.rows) && v.rows.length;
    });
  }

  function compCacheRead() {
    try {
      var raw = localStorage.getItem(COMP_CACHE_KEY);
      if (!raw) return null;
      var held = JSON.parse(raw);
      if (!held || typeof held.at !== 'number') return null;
      if (Date.now() - held.at > COMP_CACHE_MAX_MS) return null;
      var views = compValidViews(held.views);
      if (!views.length) return null;
      return { views: views, footer: held.footer || null };
    } catch (e) { return null; }
  }

  function compCacheWrite(views, footer) {
    try {
      localStorage.setItem(COMP_CACHE_KEY, JSON.stringify({
        at: Date.now(), views: views, footer: footer || null
      }));
    } catch (e) {}
  }

  /* Paint the held table before a single request has answered. Runs from boot,
     so on a return visit the card is a real standings table in the first frame
     the script touches, and the live payload only ever REPLACES it. */
  function compPaintCached() {
    if (comp.started) return false;
    var held = compCacheRead();
    if (!held) return false;
    comp.views = held.views;
    comp.i = 0;
    comp.started = true;
    comp.fromCache = true;
    compFooter(held.footer);
    compRender(held.views[0], false);
    compBindPause();
    compSchedule();
    var bd = el('.spot.comp .bd');
    if (bd) { bd.classList.remove('is-skel'); bd.setAttribute('aria-busy', 'false'); }
    lwReveal('tmr-lw-spot');
    return true;
  }

  /* THE HONEST EMPTY STATE. Nothing cached, nothing live: one deliberate line
     inside the stage the card already reserves, rather than three standings
     rows with an em dash where every name and number should be. The stage's
     height is stated in CSS and is not touched here, so this cannot shift the
     page on the way in or on the way out. */
  function compEmptyState(message) {
    var stage = el('.spot.comp .comp-stage'); if (!stage) return;
    if (stage.querySelector('.comp-row:not(.is-skel) .comp-nm[href]')) return;
    stage.innerHTML = '<div class="comp-empty"><span>' + esc(message) + '</span></div>';
    var cat = el('.spot.comp .comp-cat');
    if (cat) setText(cat, 'Standings');
    var note = el('.spot.comp .comp-note');
    if (note) setText(note, '');
  }

  /* No payload, or a payload with no view that had enough real data: leave the
     card's box exactly as it is and say so, rather than shimmer forever or
     print numbers nobody can stand behind. */
  function compSettled(exhausted) {
    var bd = el('.spot.comp .bd'); if (!bd) return;
    bd.classList.remove('is-skel');
    bd.setAttribute('aria-busy', 'false');
    /* THE CARD ON SCREEN IS NEVER CONTRADICTED. If cached standings are up -
       or a live payload has landed - a settle is a no-op: the old code dashed
       the skeletons out and wrote "Temporarily unavailable" over a card that
       was showing a real table, which is the defect Nima reported. */
    if (!comp.views.length) {
      compEmptyState(exhausted
        ? 'Standings unavailable right now'
        : 'Loading standings…');
    }
    var foot = el('.spot.comp .comp-foot');
    if (foot && foot.querySelector('.sk')) setText(foot, 'Standings update live');
  }

  function applyCompetition(data) {
    /* home-bootstrap is one aggregate served from a shared cache; a build of it
       that predates this module simply has no `competition` key. Ask the
       standalone endpoint rather than settling the card to dashes — this is the
       window where a frontend deploy has landed and the backend's is still
       rolling, and it is the difference between a card that fills a second late
       and a card that says "unavailable" on the front page. */
    if (!data || !Array.isArray(data.views)) { competitionOnly(); return; }
    try {
      var views = data.views.filter(function (v) {
        return v && Array.isArray(v.rows) && v.rows.length;
      });

      compFooter(data.footer);

      /* A payload that arrives without views changes NOTHING. Whatever is on
         the card - cached standings or the skeleton - is left alone, so a
         half-built bootstrap can never take a good table off the page. */
      if (!views.length) return;
      comp.fresh = true;
      compCacheWrite(views, data.footer || null);

      /* Replacing cached rows: swap the DATA, not the view on screen. The
         rotation is already running and the reader is already reading a row;
         restarting it at view 0 would visibly jump the card for a payload that
         is, on nearly every load, the same table it is already showing. The
         next rotation tick picks the fresh rows up. */
      if (comp.started && comp.fromCache) {
        comp.views = views;
        if (comp.i >= views.length) comp.i = 0;
        comp.fromCache = false;
        if (!comp.refresh) comp.refresh = setInterval(compRefresh, COMP_REFRESH_MS);
        return;
      }

      comp.views = views;
      comp.i = 0;
      comp.started = true;
      comp.fromCache = false;
      compRender(views[0], false);
      compBindPause();
      compSchedule();
      if (!comp.refresh) comp.refresh = setInterval(compRefresh, COMP_REFRESH_MS);
    } finally {
      compSettled();
      lwReveal('tmr-lw-spot');
    }
  }

  /* The footer says "standings update live". That has to be true inside an open
     tab, not only across reloads: a pick graded while somebody is reading the
     homepage moves the units table, and the card would otherwise sit on a
     snapshot from whenever the page loaded. So re-ask on a slow cadence — the
     same idea as the MLB ticker's 90s refresh a few pixels above.

     The new payload replaces the data, never the view on screen: the rotation
     keeps its own timing and picks the fresh rows up on its next tick, so a
     refresh is invisible unless something actually changed. */
  var COMP_REFRESH_MS = 120000;

  function compRefresh() {
    if (document.hidden) return;              // nothing to refresh for nobody
    j('/users/competition', 8000).then(function (d) {
      var views = (d && Array.isArray(d.views)) ? d.views.filter(function (v) {
        return v && Array.isArray(v.rows) && v.rows.length;
      }) : [];
      if (!views.length) return;              // a failed refresh changes nothing
      comp.fresh = true;
      comp.views = views;
      if (comp.i >= views.length) comp.i = 0;
      comp.fromCache = false;
      compFooter(d.footer);
      compCacheWrite(views, d.footer || null);
    });
  }

  function compFooter(f) {
    var foot = el('.spot.comp .comp-foot');
    if (!foot || !f || f.competitors == null || f.verified_picks == null) return;
    // Always en-US, for the same reason the stats stripe is: the baked snapshot
    // and the edge injection both format it that way, and a locale-dependent
    // rewrite of an unchanged number is a visible swap.
    setText(foot, num(f.competitors).toLocaleString('en-US') + ' competitors · ' +
      num(f.verified_picks).toLocaleString('en-US') + ' verified picks · standings update live');
  }

  /* Fallback when home-bootstrap is unavailable: one request to the standalone
     competition endpoint, which serves the identical payload. */
  function competitionOnly() {
    // One attempt, ever. applyCompetition calls back here when it is handed a
    // payload without views, so an endpoint that keeps answering without them
    // would otherwise bounce between the two forever.
    if (comp.asked) { compSettled(true); lwReveal('tmr-lw-spot'); return; }
    comp.asked = true;
    j('/users/competition', 8000).then(function (d) {
      if (d && Array.isArray(d.views)) { applyCompetition(d); return; }
      compSettled(true);
      lwReveal('tmr-lw-spot');
    });
  }

  /* ---------- 5. SPORTS TALK --------------------------------------------- */
  function sportsTalk() {
    var body = el('.board .card:nth-child(3) .body'); if (!body) { lwReveal('tmr-lw-b3'); return; }
    j('/forum/threads/recent?limit=6').then(function (d) {
      var t = (d && (d.threads || d.data)) || (Array.isArray(d) ? d : []);
      if (!t || !t.length) { lwReveal('tmr-lw-b3'); return; }
      body.innerHTML = t.slice(0, 6).map(function (x) {
        var cat = x.category_name || x.category || 'Forum';
        var cls = /mlb/i.test(cat) ? 'mlb' : /soccer|football/i.test(cat) ? 'soc' : 'str';
        var u = { id: x.user_id, username: x.username, avatar_url: x.avatar_url };
        var href = (x.id && x.slug) ? '/forum/thread/' + encodeURIComponent(x.id) + '/' + encodeURIComponent(x.slug) + '/'
                 : (x.id ? '/forum/?thread=' + encodeURIComponent(x.id) : '/forum/');
        return '<a class="fr" href="' + href + '">' + avatar(u, 'ava') +
          '<span class="fb"><span class="cat ' + cls + '">' + esc(cat) + '</span>' +
          '<div class="ft2">' + esc(x.title) + '</div>' +
          '<div class="fm">' + esc(x.username || '') + ' &middot; ' + esc(timeAgo(x.created_at)) + '</div></span></a>';
      }).join('');
    }).then(function () { lwReveal('tmr-lw-b3'); });
  }

  /* ---------- 6. POLL — Prediction Quiz of the Day teaser, real quiz data --- */
  function poll() {
    var card = document.querySelectorAll('.compete .ccard')[2]; if (!card) return;
    var qEl = el('.pollq', card), mEl = el('.pollmeta', card), cta = el('#tmrHomeQuizCta', card);
    var fail = function (msg) {
      if (qEl) qEl.textContent = msg;
      if (mEl) mEl.textContent = '';
      var chip = card.querySelector('.cch .st'); if (chip) chip.textContent = '';
    };
    j('/polls/featured').then(function (d) {
      var f = d && d.featured;
      if (!f) { fail('No quiz live right now.'); return; }

      if (qEl) qEl.textContent = f.title || 'Prediction Quiz';
      var qc = num(f.question_count), pts = num(f.points_available);
      if (mEl) mEl.textContent = (f.sport ? f.sport + ' · ' : '') + qc + (qc === 1 ? ' question' : ' questions') +
        ' · ' + pts + ' pts available';
      var chip = card.querySelector('.cch .st');
      if (chip) chip.textContent = f.featured_status === 'results' ? 'Results' : f.featured_status === 'pending' ? 'Pending' : 'Open';
      if (cta) {
        cta.href = '/polls/#poll-' + f.id;
        cta.textContent = f.featured_status === 'results' ? 'See Results →' : 'Take the Quiz →';
      }
    }).catch(function () { fail('Data unavailable'); });
  }

  /* ---------- 7. ARENA — real open challenges ----------------------------- */
  function arena() {
    var card = document.querySelectorAll('.compete .ccard')[1]; if (!card) return;
    j('/challenges/open').then(function (d) {
      var c = (d && d.challenges) || [];
      var chip = card.querySelector('.cch .st');
      if (chip) chip.textContent = c.length ? c.length + ' open' : 'Open to join';
      var grow = el('.grow', card); if (!grow) return;
      if (!c.length) {
        grow.innerHTML = '<div class="mrow"><span class="mt2"><b>No open challenges right now</b>' +
          '<span>Create one and any member can accept it</span></span><span class="go">Start</span></div>';
        return;
      }
      grow.innerHTML = c.slice(0, 3).map(function (x) {
        var u = { id: x.creator_id, username: x.creator_username, avatar_url: x.creator_avatar_url || x.creator_avatar };
        return '<div class="mrow">' + avatar(u, 'mav') +
          '<span class="mt2"><b>' + esc(x.creator_username || 'Member') + '</b>' +
          '<span>Open challenge &middot; ' + esc(x.sport_game || x.sport || 'Any sport') + '</span></span>' +
          '<span class="go">Accept</span></div>';
      }).join('');
    });
  }

  /* ---------- 8. PLATFORM STRIP live counters ----------------------------- */
  function platform(verifiedCount) {
    if (verifiedCount == null) return;
    var badges = document.querySelectorAll('.explore .ei .badge2');
    if (badges[2]) badges[2].innerHTML = '<span class="bl"></span>' + verifiedCount + ' public records';
  }

  /* ---------- stats application (shared by bootstrap + legacy paths) ------
     Picks tracked / verified cappers / members come from the same
     authoritative aggregates every other page reads (directory-metrics,
     leaderboard total), so no page can disagree. All writes go through
     setText: an already-accurate first paint (edge-injected or freshly
     baked) is never visibly rewritten.

     PICKS TRACKED reads metrics.total_graded_picks — the ONE site-wide count
     (backend: services/siteStatsService.js), the same field /handicappers/
     prints as "Total Graded Picks". It previously read the raw pick total from
     the raw directory ops endpoint, which counts every non-deleted row in
     the picks table including pending picks, voids, and picks belonging to
     banned, deleted and QA accounts: that is how this stripe came to say 3,022
     while /handicappers/ said 2,738 on the same afternoon. That endpoint is a
     debug view of the raw tables and must never be painted on a page.

     PICK MAKERS reads metrics.pick_makers — the same field, with the same
     definition, that /handicappers/ prints under the same "Pick Makers" label
     (members who have locked at least one pick). The tile was labelled
     "Verified Cappers" and fed from total_eligible_handicappers, which counts
     members with a GRADED pick. Both happen to be 37 today, but they are two
     different definitions and neither matched the word "verified", which on
     /handicappers/ means 25+ graded picks (14 members). Same label, same
     field, both pages. total_eligible_handicappers still feeds the "public
     records" badge below, where that is what the words actually say. */
  /* The stats path has finished — either it delivered, or every request it had
     has failed. Anything still on a skeleton is never arriving, so dash it now
     rather than wait out the 12s backstop. Nothing that already holds a value
     is touched. */
  function statsSettled() {
    document.querySelectorAll('#tmrEyebrowPicks, .bridge .s b').forEach(function (b) {
      if (b.querySelector('.sk')) b.textContent = '—';
    });
  }

  function applyStatCells(picksText, pickMakers, members) {
    var cells = document.querySelectorAll('.bridge .s b');
    if (picksText != null) {
      if (cells[0]) setText(cells[0], picksText);
      // Hero eyebrow duplicates the same "picks tracked" figure -- it must
      // never drift from the counter below it.
      setText(document.getElementById('tmrEyebrowPicks'), picksText);
    }
    if (pickMakers != null && cells[1]) setText(cells[1], String(pickMakers));
    if (members != null && cells[2]) setText(cells[2], String(members));
  }

  /* ---------- boot --------------------------------------------------------
     ONE bootstrap request carries everything the live modules need (stats,
     leaderboard, trend highlights, the full capper card). It is served from
     a shared 30s server-side aggregate cache, so it returns in well under a
     second instead of queueing behind a burst of heavy per-endpoint queries
     — the failure mode that used to leave gated regions blank for 7-10s.
     If it fails, the legacy per-endpoint path runs as the fallback. -------- */
  function boot() {
    /* FIRST, THE TABLE THIS BROWSER ALREADY HAS. Before a request is made, so
       the competition card is real standings in the first frame rather than a
       shimmer that may resolve into "Temporarily unavailable". */
    compPaintCached();
    ticker();
    startTickerRefresh();
    sportsTalk();
    poll();
    arena();

    /* Same adoption as the ticker: index.html fired this during head parse. */
    var firstBoot = null;
    try {
      if (window.__tmrEarly && window.__tmrEarly.bootstrap) {
        firstBoot = window.__tmrEarly.bootstrap;
        window.__tmrEarly.bootstrap = null;
      }
    } catch (e) { firstBoot = null; }
    (firstBoot || j('/users/home-bootstrap', 6000)).then(function (d) {
      if (!d) { legacyBoot(); return; }

      var m = d.metrics || {};
      var eligible = d.total_eligible_handicappers != null ? num(d.total_eligible_handicappers) : null;
      applyStatCells(
        // Always en-US: the baked snapshot and the edge injection format this
        // number as "2,397"; a locale-dependent format would rewrite it for
        // non-US visitors and cause a visible swap of an unchanged value.
        m.total_graded_picks != null ? num(m.total_graded_picks).toLocaleString('en-US') : null,
        m.pick_makers != null ? num(m.pick_makers) : null,
        m.total_members != null ? num(m.total_members) : null
      );
      // "N public records" badge — members with a graded public record, which
      // is a different figure from Pick Makers above and is labelled as such.
      if (eligible != null) platform(eligible);
      statsSettled();
      lwReveal('tmr-lw-stats');

      if (d.live_picks && d.live_picks.all) applyLivePicks(d.live_picks);
      else if (d.trend_highlights && d.trend_highlights.length) applyLegacyPicks(d.trend_highlights);
      lwReveal('tmr-lw-b1');

      var rows = d.leaderboard || [];
      leaderboard(rows);
      lwReveal('tmr-lw-b2');

      applyCompetition(d.competition);
    });
  }

  /* Legacy per-endpoint path, kept verbatim as the bootstrap fallback. */
  function legacyBoot() {
    competitionOnly();
    // Three requests feed the stats stripe; the counter fires when the last of
    // them has settled. Whatever they did not fill gets an honest dash then,
    // rather than shimmering until the 12s backstop.
    var revealStats = lwCounter(2, 'tmr-lw-stats');
    var statsDone = function () { revealStats(); statsSettled(); };

    j('/users/live-picks', 8000).then(function (lpd) {
      if (lpd && lpd.live_picks && lpd.live_picks.all) {
        applyLivePicks(lpd.live_picks);
        lwReveal('tmr-lw-b1');
        return;
      }
      j('/users/trend-highlights').then(function (d) {
        if (d && d.users && d.users.length) applyLegacyPicks(d.users);
        lwReveal('tmr-lw-b1');
      });
    });

    // ONE request carries all three stripe figures. Picks tracked, pick makers
    // and members come from the same response so they can't be served from two
    // different snapshots, and there is no second endpoint left that could
    // supply a different value for any of them.
    j('/users/directory-metrics', 8000).then(function (d) {
      var m = d && d.metrics; if (!m) { statsDone(); return; }
      applyStatCells(
        m.total_graded_picks != null ? num(m.total_graded_picks).toLocaleString('en-US') : null,
        m.pick_makers != null ? num(m.pick_makers) : null,
        num(m.total_members)
      );
      statsDone();
    });

    j('/users/leaderboard?sortBy=rank&limit=10', 8000).then(function (d) {
      if (!d) { statsDone(); lwReveal('tmr-lw-b2'); return; }
      var rows = d.leaderboard || [];
      leaderboard(rows);
      // Only the "public records" badge. The Pick Makers cell is owned by the
      // directory-metrics call above — feeding it from here too would put a
      // second definition behind one label again.
      platform(num(d.total_eligible_handicappers));
      statsDone();
      lwReveal('tmr-lw-b2');
    });
  }

  /* ---------- INTEGRITY SAFEGUARD -----------------------------------------
     Production must never show mock/demo/fallback engagement data. Any module
     whose live request failed is left with an honest state, never invented
     numbers. Runs after the data calls have had time to resolve.
     ----------------------------------------------------------------------- */
  function integritySweep() {
    // Reveal failsafe: whatever regions are still gated after 4s show their
    // baked snapshot rather than staying hidden. (Was 9s when every module
    // waited on its own heavy uncached endpoint; the single cached bootstrap
    // normally settles in well under a second.)
    ['tmr-lw-stats', 'tmr-lw-spot', 'tmr-lw-b1', 'tmr-lw-b2', 'tmr-lw-b3'].forEach(lwReveal);
    document.querySelectorAll('.loading').forEach(function (n) {
      n.textContent = 'Data unavailable';
    });
    /* NOTE: placeholders are NOT resolved here. This sweep runs at 4s, and a
       backend having a slow minute answers after it — dashing the figures out
       at 4s only to write the real ones at 5s is the same visible swap this
       whole change exists to remove. placeholderSweep() below is the deadline
       for that, and every request settles its own region the moment it lands. */
    /* The ticker is NEVER hidden here. Hiding was a one-shot decision a late slate
       could not undo: /nav/mlb-slate regularly answers after this 4s sweep, so the
       whole ticker vanished even though its data arrived seconds later. Report the
       honest state in the lane instead and leave the module on screen -- the 90s
       refresh keeps retrying, and renderTicker fills it whenever the slate lands. */
    var lane = document.querySelector('.ticker .ticker-games');
    /* Skeleton cards are .gm too, so they must not count as a populated lane.
       While the request is still in flight the skeleton is the correct state and
       is left alone; only a settled-and-empty lane gets the message. */
    if (lane && !lane.querySelectorAll('.gm:not(.is-skel)').length) {
      if (tickerSettled) laneMsg(lane, UNAVAILABLE_TEXT, '');
      else if (!lane.querySelector('.gm.is-skel')) laneSkeleton(lane);
    }
    showTicker();
  }
  setTimeout(integritySweep, 4000);

  /* ---------- PLACEHOLDER DEADLINE ----------------------------------------
     Last resort, well past every request's own timeout: anything still showing
     a skeleton is never going to be filled, so put an honest dash in its box
     rather than let it shimmer for the rest of the session. Deliberately later
     than integritySweep — see the note there. The boxes are size-reserved, so
     this changes no geometry either. -------------------------------------- */
  function placeholderSweep() {
    document.querySelectorAll('#tmrEyebrowPicks, .bridge .s b').forEach(function (b) {
      if (b.querySelector('.sk') || !b.textContent.trim()) b.textContent = '—';
    });
    compSettled(true);
    /* The ticker's own deadline. integritySweep only writes the honest message
       once tickerSettled is true, which never happens if the request neither
       resolves nor rejects. This is the backstop for that: a lane that is still
       nothing but skeletons this late is not loading, it is stuck, and saying so
       is what the reserved box is for. The 90s refresh keeps retrying and
       renderTicker replaces this the moment a slate arrives. */
    tickerBackstop();
  }
  /* Not while a request is still out or a retry is queued: a backend that is
     restarting answers late, and the lane keeps its loading state until
     slateFailed() has seen enough failures to say otherwise. */
  function tickerBackstop() {
    if (tkFetching || tkRetryTimer) { setTimeout(tickerBackstop, TK_RETRY_MS); return; }
    var lane = document.querySelector('.ticker .ticker-games');
    if (lane && !lane.querySelectorAll('.gm:not(.is-skel)').length &&
        !lane.querySelector('.gm.is-msg')) {
      laneMsg(lane, UNAVAILABLE_TEXT, '');
    }
  }
  setTimeout(placeholderSweep, 12000);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

// PWA installability on the homepage: link the web manifest + register the
// passthrough service worker (/sw.js). Idempotent, fail-safe, no markup impact. 20260908.
(function () {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    if (window.__tmrPwaInit) return; window.__tmrPwaInit = true;
    try {
        var head = document.head || document.documentElement;
        if (!document.querySelector('link[rel="manifest"]')) {
            var m = document.createElement('link'); m.rel = 'manifest'; m.href = '/manifest.webmanifest'; head.appendChild(m);
        }
        if (!document.querySelector('meta[name="theme-color"]')) {
            var t = document.createElement('meta'); t.name = 'theme-color'; t.content = '#0b0f14'; head.appendChild(t);
        }
        if (!document.querySelector('link[rel="apple-touch-icon"]')) {
            var a = document.createElement('link'); a.rel = 'apple-touch-icon'; a.href = '/static/media/pwa-icon-192.png'; head.appendChild(a);
        }
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
        }
    } catch (e) {}
})();

// Load the visible homepage install CTA (separate file). Idempotent, fail-safe. 20260908.
(function(){ if(window.__tmrCtaLoad)return; window.__tmrCtaLoad=1;
  try{ var s=document.createElement('script'); s.src='/static/js/tmr-install-cta.js?v=c70e966a9eb1'; s.defer=true;
       (document.head||document.documentElement).appendChild(s);}catch(e){} })();
