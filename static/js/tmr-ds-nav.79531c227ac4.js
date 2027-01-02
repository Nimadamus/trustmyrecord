/* =============================================================================
   TrustMyRecord — SHARED HEADER + FOOTER  (tmr-ds-nav.js)
   -----------------------------------------------------------------------------
   Renders the APPROVED homepage navigation bar and a footer in the approved
   treatment, on any page that opts into the design system (body.tmr-ds).

   Why this replaces tmr-sitewide.js rather than layering on top of it:
   tmr-sitewide.js installs a kill-switch stylesheet plus a MutationObserver that
   force-hides any `nav.nav` on the page — which is the exact class the approved
   homepage nav uses. The two cannot coexist. A page adopting the design system
   drops tmr-sitewide.css + tmr-sitewide.js and loads tmr-ds.css + this file.

   ROUTE PARITY: every href exposed by the old nav and footer is reproduced here.
   Nothing is dropped, renamed, or redirected — internal linking and crawl paths
   are preserved exactly.

   The signed-in cluster reuses the homepage's `v2nav-*` markup contract so the
   existing auth/notifications scripts drive this nav with no fork.

   Created Jul 20, 2026.
   ============================================================================= */
(function () {
  'use strict';

  var API = 'https://api.trustmyrecord.com/api';

  /* THE HEADER'S PLACE IN THE CASCADE (2026-08-31).

     Two things have to be true for one shared navbar to actually render the
     same on 671 documents, and neither of them is true by default:

     1. tmr-navbar.css has to be the LAST word on the bar's geometry. It was not
        everywhere: /profile/ links it and then links tmr-ds.css after it, so
        tmr-ds.css's `--nav-h:70px` beat tmr-navbar.css's scaled
        `calc(70px * var(--home-nav-scale))` on that page and its bar came out
        71px against every other page's 83px. Moving the existing link to the
        end of <head> fixes it for whatever page happens to have that order,
        without touching 671 heads or caring which ones they are.

     2. Page stylesheets must not be able to reach into the header at all — see
        the measurements in tmr-ds-header.css, which is appended after it.

     The tmr-ds-header.css injection here is now a FALLBACK. Every page that
     mounts the bar links that sheet from its own <head>, because a stylesheet
     added from script does not block rendering: measured on production,
     /about/ painted its nav at +213ms and did not get the right type until
     +381ms, so every internal page flashed the wrong bar for 168ms. The
     injection stays for any page that gains the component without the link. */

  /* Featured Matchups submenu. Shipped with the component rather than as a row
     in tmr-navbar.css so it cannot be missing on a page that linked an older
     copy of that sheet, and so 900+ baked pages need no new stylesheet URL.
     Colours, type and hover states for the rows themselves come from the
     existing .ds-menu-panel a rules, which match a descendant anchor; only the
     trigger and the flyout box are new. */
  var SUB_CSS =
    '.ds-menu-panel .ds-sub{position:relative;display:block}' +
    '.ds-menu-panel .ds-sub>.ds-sub-trigger{display:flex;align-items:center;justify-content:space-between;' +
      'gap:12px;width:100%;font:inherit;font-size:14.5px;font-weight:700;line-height:inherit;' +
      'color:#BBD0E6;background:none;border:0;cursor:pointer;text-align:left;' +
      'padding:9px 12px;border-radius:8px;white-space:nowrap}' +
    '.ds-menu-panel .ds-sub>.ds-sub-trigger::after{content:"";width:6px;height:6px;flex:none;' +
      'border-right:2px solid currentColor;border-bottom:2px solid currentColor;' +
      'transform:rotate(-45deg);opacity:.75}' +
    '.ds-menu-panel .ds-sub.is-current>.ds-sub-trigger{color:#4DA3FF;box-shadow:inset 3px 0 0 #4DA3FF}' +
    '@media (hover:hover){.ds-menu-panel .ds-sub:hover>.ds-sub-trigger,' +
      '.ds-menu-panel .ds-sub.is-open>.ds-sub-trigger{background:rgba(43,140,255,.16);color:#fff}}' +
    '.ds-menu-panel .ds-sub-trigger:focus-visible{outline:2px solid #4DA3FF;outline-offset:-2px}' +
    /* the flyout. -8px cancels the parent panel's own padding so the first row
       of the submenu lines up with the row that opened it. */
    '.ds-menu-panel .ds-sub-panel{display:none;position:absolute;top:-8px;left:calc(100% + 6px);z-index:5;' +
      'flex-direction:column;width:max-content;padding:8px;border-radius:12px;' +
      'background:linear-gradient(180deg,#070F1A,#03080F);border:1px solid rgba(43,140,255,.42);' +
      'box-shadow:0 24px 60px rgba(0,0,0,.8)}' +
    /* the 6px gap is bridged so the pointer can cross it without the flyout closing */
    '.ds-menu-panel .ds-sub-panel::before{content:"";position:absolute;top:0;left:-8px;width:8px;height:100%}' +
    '@media (hover:hover){.ds-menu-panel .ds-sub:hover>.ds-sub-panel{display:flex}}' +
    '.ds-menu-panel .ds-sub.is-open>.ds-sub-panel{display:flex}' +
    /* mobile: the sheet is one column, so the submenu expands underneath its
       trigger and indents, exactly like .ds-menu-panel does under its own. */
    '@media (max-width:1259px){' +
      '.ds-menu-panel .ds-sub-panel{position:static;left:auto;top:auto;padding:0 0 4px 14px;' +
        'background:none;border:0;box-shadow:none;width:auto}' +
      '.ds-menu-panel .ds-sub:hover>.ds-sub-panel{display:none}' +
      '.ds-menu-panel .ds-sub.is-open>.ds-sub-panel{display:flex}' +
      '.ds-menu-panel .ds-sub>.ds-sub-trigger{padding:11px 0;border-radius:0;background:none}' +
      '.ds-menu-panel .ds-sub.is-open>.ds-sub-trigger::after{transform:rotate(45deg)}' +
    '}';
  function injectSubmenuCSS() {
    if (document.getElementById('ds-sub-css')) return;
    var st = document.createElement('style');
    st.id = 'ds-sub-css';
    st.textContent = SUB_CSS;
    document.head.appendChild(st);
  }

  function injectHeaderCSS() {
    var nav = document.querySelector('link[href*="tmr-navbar.css"]');
    /* A page that mounts this component but never linked the geometry sheet
       renders it against tmr-ds.css's unscaled --nav-h and comes out 5-12px
       shorter than the rest of the site. That is not a per-page mistake to go
       and fix 129 times -- including 82 baked forum threads -- it is a missing
       dependency of the component, so the component supplies it. The homepage
       is the one page that must not get it: it carries its own inline copy of
       the same rules so that it cannot move, and it is identifiable by having
       --home-nav-scale already defined. */
    if (!nav) {
      var scale = '';
      try { scale = getComputedStyle(document.body).getPropertyValue('--home-nav-scale').trim(); } catch (e) {}
      if (!scale) {
        nav = document.createElement('link');
        nav.rel = 'stylesheet';
        nav.href = '/static/css/tmr-navbar.css?v=6cf1ec145b8d';
      }
    }
    if (nav) document.head.appendChild(nav);

    var HREF = '/static/css/tmr-ds-header.f8bb8c07cb36.css';
    if (document.querySelector('link[href^="' + HREF + '"]')) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = HREF;
    document.head.appendChild(l);
  }
  /* deferred to init(): it reads document.body */

  /* --- route tables --------------------------------------------------------
     Reconciled 2026-07-29: this nav had drifted from the homepage's own
     grouping (Handicappers/Compete/Community/Tools/TMR Coin) despite the
     header comment above saying it mirrors the approved homepage nav. This is
     the union of every destination from both — nothing dropped, renamed, or
     redirected — grouped to match the homepage's dropdown shape, with the
     items that only existed here (Sports Talk, Chat, Challenges, Contact Us,
     Report a Bug, the /tools/ hub itself) folded into the closest
     matching dropdown, plus a new Support dropdown for the two that didn't
     fit elsewhere. ------------------------------------------------------- */
  var SPORTSBOOK = [
    ['/sportsbook/', 'Make Picks'],
    /* FEATURED MATCHUPS, 2026-09-08. The four featured pages below used to be
       four sibling rows in this dropdown, and the list was going to grow by one
       row per sport forever. They are now one row that opens a submenu. Not one
       destination was removed or renamed: every URL and every label below is
       the one it had as a top-level row, and none of them appears anywhere else
       in this menu. A submenu row is [label, items]; see menu() for how it
       renders and flat() for how the current-page match still sees the leaves.

       Relabelled 2026-09-08: the rows are the sport name alone, because the row
       that opens them already says Featured Matchups and repeating 'Matchup of
       the Day' four times under it read as one phrase stuttered, not as four
       destinations. NFL Game of the Week keeps its full name: that lane is a
       weekly deep dive, not a daily Game File, and the name is the product.
       This is the one place the one-destination-one-wording rule is relaxed,
       and only because the parent row supplies the words that were dropped. */
    ['@sub', 'Featured Matchups', [
      /* FMENU rows are rewritten by scripts/featured_matchups.py on every
         rotation. The href is the current article. The third field is the
         stable door, so the browser can move the row when the game changes.
         The footer link to /nfl-game-of-the-week/ stays the section. */
      /*FMENU nfl-gotw*/ ['/handicapping/nfl/cincinnati-won-7-last-10-vs-ravens/', 'NFL Game of the Week', '/nfl-game-of-the-week/'],
      /* Added 2026-09-03, the day college football got its first Game File.
         /matchup-of-the-day/ncaaf/ is a stable door scoped to one sport: baked
         with the newest NCAAF Game File, canonicalised to it, and out of the
         sitemap so search consolidates on the article's own URL. */
      /*FMENU ncaaf*/ ['/matchup-of-the-day/texas-georgia-two-ranked-teams-meet/', 'NCAAF', '/matchup-of-the-day/ncaaf/'],
      /* Repointed 2026-09-04 from /today/ to /matchup-of-the-day/mlb/. /today/ is
         newest-wins across every sport, so once college football started publishing
         its own Game Files this entry and the NCAAF one both landed on whichever
         piece happened to be newest. Each entry now points at its own sport's
         stable door, so the two can never collapse onto the same page again. */
      /*FMENU mlb*/ ['/matchup-of-the-day/rays-brewers-bats-feast-on-righties/', 'MLB', '/matchup-of-the-day/mlb/'],
      /* Added 2026-09-29 with the NHL Featured Game of the Day
         (scripts/nhl_featured_game.py, cloud workflow nhl-featured-game.yml). */
      /*FMENU nhl*/ ['/nhl/panthers-predators-tkachuk-vs-forsberg/', 'NHL', '/matchup-of-the-day/nhl/'],
      /* Added 2026-09-07 with the tennis section. Same stable-door pattern:
         /matchup-of-the-day/tennis/ bakes with the newest tennis Game File. */
      /*FMENU tennis*/ ['/matchup-of-the-day/oz-pigossi-the-games-say-something-else/', 'Tennis', '/matchup-of-the-day/tennis/'],
      /* Added 2026-09-08, the day the soccer lane published its first Game
         File. The row went in only once /matchup-of-the-day/soccer/ was baked
         and serving: a menu entry pointing at a door that does not exist yet
         is a dead link, and this one waited for the page rather than the other
         way round. Seven competitions feed it: the Premier League, LaLiga,
         Bundesliga, Serie A, Ligue 1, the Champions League and MLS. */
      /*FMENU soccer*/ ['/matchup-of-the-day/celta-vigo-barcelona-the-table-says-one-side/', 'Soccer', '/matchup-of-the-day/soccer/'],
      /* Added 2026-09-09, the day the NFL lane published its first Game File.
         Same stable-door pattern: /matchup-of-the-day/nfl/ bakes with the newest
         NFL Game File and is canonicalised to it. */
      /*FMENU nfl*/ ['/handicapping/nfl/cincinnati-won-7-last-10-vs-ravens/', 'NFL', '/matchup-of-the-day/nfl/']
    ]],
    /* HANDICAPPING HUB, 2026-09-08. 'MLB Matchups Today' used to sit here as a
       SIBLING of 'Handicapping Hub', and that read as two separate sections
       when it is one: the MLB page is the hub's baseball room, not a rival of
       it. Same shape as Featured Matchups above now, one row that opens a
       submenu with a row per sport. Every row lands on that league's research
       page, and each of those pages opens on today's board for its league, so
       the destination is what the row promises.

       Featured Matchups stays its own row on purpose. Those are the games we
       spotlight; this is where a member researches every game on the board.

       All seven leagues, since 2026-09-08. NCAAF and Soccer shipped five rows
       short because /handicapping/ncaaf/ and /handicapping/soccer/ did not
       exist; Nima's answer was that they all belong in the hub, so both hubs
       were built and both rows went in with them. Those two are board-only
       pages: the graded game database behind the matchup pages carries MLB,
       NBA, NFL and NHL and nothing else, so they list the day's fixtures and
       markets and mint no per-matchup pages.

       '/handicapping/' itself is no longer a row: the submenu trigger is a
       button, and the chooser's only job was to hand a member the league they
       just picked here. It stays linked from the footer Explore block and from
       tmr-linkhub.js, and it is passed as alsoCurrent below so that landing on
       it still lights this dropdown. */
    ['@sub', 'Handicapping Hub', [
      ['/handicapping/mlb/', 'MLB'],
      ['/handicapping/nfl/', 'NFL'],
      ['/handicapping/ncaaf/', 'NCAAF'],
      ['/handicapping/nba/', 'NBA'],
      ['/handicapping/nhl/', 'NHL'],
      ['/handicapping/tennis/', 'Tennis'],
      ['/handicapping/soccer/', 'Soccer']
    ]],
    /* Added 2026-09-06. The affiliate sportsbook reviews shipped reachable
       only from a block partway down the homepage and the homepage footer,
       so on every other page on the site there was no way to reach it at
       all. It belongs in Sportsbook because choosing where to bet is the
       same job as choosing what to bet. */
    ['/best-online-sportsbooks/', 'Best Sportsbooks']
  ];
  var HANDICAPPERS = [
    ['/handicappers/', 'Find Handicappers'],
    /* PICK_INTEGRITY_20261001: who has picks locked in before game time. */
    ['/pending-picks/', 'Pending Picks'],
    /* Added 2026-09-15. Records of handicappers who post picks publicly on
       forums and X, monitored and graded by TMR. */
    ['/web-watchdog/', 'Handicapper Watchdog'],
    ['/around-the-web/', 'Handicappers Around the Web'],
    ['/leaderboards/', 'Leaderboards'],
    /* ONE marketplace entry, not three. 'Buy Picks' + 'Picks for TMR' as
       siblings is what taught members there were two marketplaces: they are the
       Cash and TMR Coin tabs of a single board over a single set of listings,
       and /marketplace/ opens on either (?pay=cash | ?pay=tmr). Selling stays a
       separate entry because it is a different job, not a different store. */
    ['/marketplace/', 'Pick Marketplace'],
    ['/marketplace/sell/', 'Sell Your Picks']
  ];
  /* SPORTS GAMING, added 2026-08-27. The video-game side of the site used to
     live as a single 'Arena' row inside Compete, which is a brand word: it told
     nobody, member or crawler, that the section is head-to-head MLB The Show,
     Madden, NBA 2K, EA FC and NHL. It also left /online-gaming/, the rankings,
     the leagues and every game page with no nav entry at all -- reachable only
     from the Arena page body and the crawlable directory.

     This is its own top-level menu because the section is its own vertical, and
     because keeping it inside Compete is what blurred it into the two PICK
     competitions that also live there. Compete now holds only those: the
     handicapper challenge (pick vs pick on real games) and the TMR Coin
     challenge and its order book. Video games are here. Nothing was dropped:
     /arena/ keeps its URL and its row, it is just named as the product it is. */
  /* ONE small section, consolidated 2026-08-28. This menu had ten rows, then
     six, and every one of them fronted the same /api/gaming area: a hub, a
     directory, the Arena, the open board. A member reading 'Online Games',
     'Online Gaming', 'Open Challenges' and 'Arena' as four separate rows cannot
     tell which one lets them actually play, and the answer was all of them.
     /online-gaming/ is the single destination now: the games and the live
     challenge board on one page, with the create form on it. Rankings and
     leagues stay as rows because they are genuinely different screens. The
     Arena, the hub and the five game pages keep their URLs and are linked from
     the body of /online-gaming/, so nothing was retired, only de-duplicated out
     of the menu. /online-games/ is an alias stub to /online-gaming/. */
  var SPORTS_GAMING = [
    ['/online-gaming/', 'Online Gaming'],
    ['/arena/rankings/', 'Gaming Rankings'],
    ['/arena/leagues/', 'Gaming Leagues']
  ];
  /* Lights the Sports Gaming trigger from the section pages that are not rows
     in the menu, so a visitor on one of them is not left with nothing lit. */
  var SPORTS_GAMING_ALSO = [
    '/sports-gaming/',
    '/arena/',
    '/online-games/',
    '/mlb-the-show-stat-league/',
    '/sports-gaming/mlb-the-show/',
    '/sports-gaming/madden/',
    '/sports-gaming/nba-2k/',
    '/sports-gaming/ea-fc/',
    '/sports-gaming/nhl/'
  ];
  var COMMUNITY = [
    ['/community/', 'Community Home'],
    /* LIVE_CHAT_20261228: polls, trivia, live chat and the member contests all live in The Root Zoo. Do not list them here. */
    ['/root-zoo/', 'The Root Zoo'],
    ['/feed/', 'TMR Activity'],
    ['/forum/', 'Forums'],
    ['/messages/', 'Messages'],
    /* TMR Coin rejoined the dropdowns on 2026-09-14 (Nima: the coin info page
       must be reachable from the menu). It left Tools on 2026-08-27 and was
       then only in the footer, so no dropdown led to /tmr-coin/. It sits here
       because the coin is the community's economy. */
    ['/tmr-coin/', 'TMR Coin'],
    ['@sub', 'Online Gaming', SPORTS_GAMING]
  ];
  /* TMR Coin was in this list from 2026-08-10 until 2026-08-27, when it was
     removed: Tools is for the analytical products (simulators, Trend Spotter,
     BetLegend Pro, Matchups, Handicapping Hub) and the coin belongs to the
     economy, not to them. The coin pill in the signed-in cluster on the right
     (see userHTML()) stays the single coin control, and /tmr-coin/ keeps its
     other entry points (footer Platform column, sitewide nav). */
  var TOOLS = [
    ['/tools/', 'Tools Hub'],
    ['/sports-simulators/', 'Sports Simulators'],
    ['/web-watchdog/', 'Handicapper Watchdog'],
    ['/consensus/', 'Consensus Ledger'],
    ['/trendspotter/', 'Trend Spotter'],
    ['/betlegend-pro/', 'BetLegend Pro'],
    ['/model-builder/', 'Model Builder'],
    ['/premium/', 'TMR Pro']
  ];

  /* CACHE NOTE 2026-09-08: the previous build of this file was requested at the
     edge before its deploy landed, so Cloudflare cached the 404 for four hours
     and every repointed page loaded no nav at all. Republished under a new hash
     the edge has never seen. Never GET a hashed asset URL before its deploy is
     live -- poll the HTML for the hash instead. */
  var FOOTER = [
    ['Platform', [
      ['/sportsbook/', 'Picks Board'],
      ['/profile/', 'My Record'],
      ['/marketplace/', 'Pick Marketplace'],
      ['/premium/', 'TMR Pro'],
      ['/affiliates/', 'Creator Affiliates (35%)']
    ]],
    ['Explore', [
      /* TMR Game Files joined Explore on 2026-08-10. Before this the entire
         /matchups/ section was reachable from exactly one place on the site —
         the homepage Matchup of the Day cover — and from nowhere in the nav or
         footer, so a visitor on any other page had no route to the archive and
         the crawl graph had a single entry point into a section meant to grow
         indefinitely. It sits in Explore rather than Tools because a Game File
         is editorial content, not a tool. One link, sitewide, crawlable. */
      /* Repointed 2026-08-11 to the daily section. /matchups/ is still a live,
         indexed archive of the Game Files published before the URL scheme
         changed, and it is linked from the new hub — but the sitewide nav entry
         belongs to the thing that publishes every day, not to the archive. */
      /* Relabelled 2026-09-05. These two carried 'Matchup of the Day' and 'MLB
         Matchups', one word off the Sportsbook menu's 'MLB Matchup of the Day'
         and 'MLB Matchups Today'. Near-identical labels on a screen that shows
         both (on /sportsbook/ the menu's links render inline above this footer)
         read as a duplicated menu, not as two sections. Rule now: one
         destination, one wording sitewide, and a different destination gets a
         visibly different name. /handicapping/mlb/ takes the menu's exact
         words; the section index takes its own name, Game Files, which is what
         the hub calls its pieces in its own copy. Neither link was removed. */
      ['/matchup-of-the-day/', 'Game Files'],
      ['/handicapping/mlb/', 'MLB Matchups'],
      /* Added 2026-09-07 with the Sportsbook menu entries. One destination, one
         wording sitewide: the footer takes the section's own name, Tennis; the
         menu keeps the two sport-scoped door labels. */
      ['/handicapping/tennis/', 'Tennis'],
      /* Added 2026-09-08 with the Sportsbook menu entry above. Same wording in
         both places, same destination, per the one-destination-one-wording rule. */
      ['/nfl-game-of-the-week/', 'NFL Game of the Week'],
      /* Sitewide crawlable entry for the video-game vertical, added
         2026-08-27 alongside the Sports Gaming dropdown. */
      ['/online-gaming/', 'Online Gaming'],
      ['/leaderboards/', 'Leaderboards'],
      ['/handicappers/', 'Browse Handicappers'],
      ['/pending-picks/', 'Pending Picks'],
      ['/around-the-web/', 'Handicappers Around the Web'],
      ['/verified-handicapper-records/', 'Verified Records'],
      ['/sports-betting-record-tracker/', 'Pick Trackers']
    ]],
    ['Community', [
      ['/root-zoo/?board=chat', 'Live Chat'],
      ['/forum/', 'Forum'],
      ['/feed/', 'TMR Activity'],
      ['/root-zoo/', 'The Root Zoo'],
      ['/hangout/', 'Hangout']
    ]],
    ['Support', [
      ['/how-it-works/', 'How It Works'],
      ['/about/', 'About'],
      ['/contact/', 'Contact'],
      ['/report-bug/', 'Report a Bug']
    ]]
  ];
  var RESOURCES = [
    ['/sports-betting-glossary/', 'Betting Glossary'],
    ['/sports-betting-roi-explained/', 'ROI Explained'],
    ['/stats/clv/', 'CLV'],
    ['/mlb-season-simulator/', 'MLB Season Simulator'],
    ['/nfl-season-simulator/', 'NFL Season Simulator'],
    ['/nfl-playoff-simulator/', 'NFL Playoff Simulator'],
    ['/nba-season-simulator/', 'NBA Season Simulator'],
    ['/nba-playoff-simulator/', 'NBA Playoff Simulator'],
    ['/nhl-season-simulator/', 'NHL Season Simulator'],
    ['/nhl-playoff-simulator/', 'NHL Playoff Simulator'],
    ['/model-builder/', 'Model Builder'],
    ['/tools/', 'All Tools']
  ];

  var path = (location.pathname || '/').toLowerCase();
  function isCurrent(href) {
    var h = href.toLowerCase();
    return path === h || (h !== '/' && path.indexOf(h) === 0);
  }
  /* ONE aria-current per list (2026-09-02). isCurrent() is a prefix match, so
     on /handicapping/mlb/ both '/handicapping/mlb/' and '/handicapping/'
     matched and two rows of the same dropdown rendered as the current page at
     once, on top of whichever row the pointer was over. Only the longest
     matching href in a list is the page you are on; the rest are ancestors. */
  /* A submenu row is ['@sub', label, items]. flat() returns only the leaves,
     which is what every "is this the page I am on" question needs to ask. */
  function isSub(r) { return r[0] === '@sub' && r[2] && r[2].length; }
  function flat(list) {
    var out = [];
    list.forEach(function (r) { if (isSub(r)) { out = out.concat(flat(r[2])); } else { out.push(r); } });
    return out;
  }
  function currentIn(list) {
    list = flat(list);
    var best = null;
    list.forEach(function (r) {
      if (isCurrent(r[0]) && (best === null || r[0].length > best.length)) best = r[0];
    });
    return best;
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function links(list) {
    var cur = currentIn(list);
    return flat(list).map(function (r) {
      return '<a href="' + r[0] + '"' + (r[0] === cur ? ' aria-current="page"' : '') + '>' + esc(r[1]) + '</a>';
    }).join('');
  }
  /**
   * TODAY_20260809: the one authenticated-only entry in the primary nav.
   *
   * Rendered ONLY when this browser already holds a session, which hasTokens()
   * can answer synchronously from localStorage - so the item is present in the
   * very first paint of the nav rather than appearing a moment later and
   * pushing the rest of the bar sideways.
   *
   * A logged-out visitor, and therefore every crawler, gets a nav that is
   * byte-identical to the one shipped before this release: the public,
   * crawlable link graph is unchanged. Asserted in tests/today-card-test.js.
   */
  /* Today is a `.ds-navitem` in LINK mode — the same top-level component the
     dropdowns use, just pointing at a route instead of opening a panel. It is
     not a bespoke nav element: everything about how it looks and spaces itself
     comes from `.ds-navitem` in tmr-ds.css, and `--link` only tells that
     component to leave the trailing chevron slot empty. `ds-todaylink` is kept
     purely as a hook for tests/analytics; it carries no styling. */
  /* REMOVED 2026-08-31 (requested): this rendered as the FIRST item in
     .ds-mainnav, i.e. immediately beside the wordmark, where it read as
     stray text rather than as part of the menu row. The /today/ route is
     untouched; only its slot in the top bar is gone. */
  function todayLink() {
    return '';
  }
  /* ROOT_ZOO_TOP_LINK_20261225: The Root Zoo sits in the bar on every page. The homepage used to
     add this link by itself, so it vanished on every tool and simulator page. */
  function zooLink() {
    return '<a class="ds-navitem ds-navitem--link" href="/root-zoo/"' +
      (isCurrent('/root-zoo/') ? ' aria-current="page"' : '') + '>Root Zoo</a>';
  }
  /* A page listed in two places lights ONE of them: the Watchdog lights Tools, and The Root Zoo
     lights its own link. The rows stay in both menus. */
  var LIT_ELSEWHERE = { handicappers: ['/web-watchdog/'], community: ['/root-zoo/'] };
  /* Routes that should light the Tools trigger even though they are no longer
     rows in the menu. Collapsing the four simulators behind /sports-simulators/
     would otherwise leave a visitor on /nhl-simulator/ with no lit trigger at
     all, which reads as "you are nowhere". */
  var TOOLS_ALSO = ['/sports-simulators/', '/mlb-simulator/', '/nfl-simulator/',
                    '/nba-simulator/', '/nhl-simulator/'];
  /* hideOnOwnPage: drop this trigger on the page it is named for. On
     /sportsbook/ the word SPORTSBOOK is the page you are already reading, not a
     destination. Opt-in per menu rather than a blanket rule, because
     /handicappers/ is an approved locked page and must keep its own tab.
     Requested 2026-08-31. */
  function menu(label, list, alsoCurrent, hideOnOwnPage, key) {
    if (hideOnOwnPage && list.length && isCurrent(list[0][0])) return '';
    var elsewhere = LIT_ELSEWHERE[key || label.toLowerCase()] || [];
    var on = flat(list).some(function (r) { return elsewhere.indexOf(r[0]) === -1 && isCurrent(r[0]); }) ||
      (alsoCurrent || []).some(function (h) { return isCurrent(h); });
    var cur = currentIn(list);
    /* data-menu names the dropdown for the stylesheet (tmr-navbar.css gives
       Sportsbook and Tools one shared width); it carries no behaviour. */
    return '<div class="ds-menu' + (on ? ' is-current' : '') + '" data-menu="' + esc(key || label.toLowerCase()) + '">' +
      '<button type="button" class="ds-navitem ds-navitem--trigger" aria-expanded="false" aria-haspopup="true">' + label + '</button>' +
      '<div class="ds-menu-panel" role="menu" aria-label="' + label + ' links">' +
      list.map(function (r) {
        if (!isSub(r)) {
          return '<a href="' + r[0] + '" role="menuitem"' + (r[0] === cur ? ' aria-current="page"' : '') + '>' + esc(r[1]) + '</a>';
        }
        var kids = flat(r[2]);
        var subOn = kids.some(function (k) { return k[0] === cur; });
        return '<div class="ds-sub' + (subOn ? ' is-current' : '') + '">' +
          '<button type="button" class="ds-sub-trigger" aria-haspopup="true" aria-expanded="false">' + esc(r[1]) + '</button>' +
          '<div class="ds-sub-panel" role="menu" aria-label="' + esc(r[1]) + ' links">' +
          kids.map(function (k) {
            var door = (typeof k[2] === 'string') ? ' data-tmr-door="' + k[2] + '"' : '';
            return '<a href="' + k[0] + '"' + door + ' role="menuitem"' + (k[0] === cur ? ' aria-current="page"' : '') + '>' + esc(k[1]) + '</a>';
          }).join('') + '</div></div>';
      }).join('') + '</div></div>';
  }

  /* TMR Pro as a direct top-level link (2026-09-29, Nima: a visitor must see
     that Pro exists without knowing the URL). Same .ds-navitem box as every
     other entry; only the colour differs so the paid product reads as one. */
  /* PRO_DASHBOARD_TO_BOARD_20261211 (Nima): a paying member's TMR Pro link opens the full
     Betting Board, the one subscriber experience. The hint is written by /pro/picks/ and
     /premium/ from /premium/me; visitors and free accounts still get /premium/. */
  function proMember() {
    try {
      var k = ['trustmyrecord_token', 'accessToken', 'access_token', 'token', 'tmr_token'];
      return !!localStorage.getItem('tmr_pro_member_hint') && k.some(function (x) { return !!localStorage.getItem(x); });
    } catch (e) { return false; }
  }
  function proLink() {
    var href = proMember() ? '/pro/picks/' : '/premium/';
    var cur = isCurrent(href);
    return '<a class="ds-navitem ds-navitem--link ds-prolink" href="' + href + '"' +
      (cur ? ' aria-current="page"' : '') + ' style="color:#F5C542">TMR Pro</a>';
  }

  var BRAND =
    '<a class="ds-logo" href="/">' +
      '<span class="mk">T</span>' +
      '<span class="wd">Trust<em>My</em>Record</span>' +
    '</a>';

  /* --- header -------------------------------------------------------------- */
  function buildNav() {
    if (document.querySelector('.ds-nav')) return;
    var nav = document.createElement('nav');
    nav.className = 'ds-nav';
    nav.setAttribute('aria-label', 'Primary');
    nav.innerHTML =
      '<div class="ds-nav-in">' +
        BRAND +
        '<button class="ds-nav-toggle" type="button" aria-expanded="false" aria-label="Toggle navigation">' +
          '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">' +
          '<path d="M3 6h18M3 12h18M3 18h18"/></svg>' +
        '</button>' +
        '<div class="ds-nav-panel">' +
          '<div class="ds-mainnav">' +
            todayLink() +
            zooLink() +
            '<a class="ds-navitem ds-navitem--link" href="/rules/"' +
              (isCurrent('/rules/') ? ' aria-current="page"' : '') + '>Rules</a>' +
            /* 'Picks Board', not 'Sportsbook' (2026-09-13): TrustMyRecord takes no wagers, and the
               old label implied it did. Keep visible on /sportsbook/ (NAV_CONSISTENCY_20261215) so
               Featured Matchups and Handicapping Hub stay reachable from the board itself. */
            menu('Picks Board', SPORTSBOOK, ['/handicapping/'], false, 'sportsbook') +
            menu('Handicappers', HANDICAPPERS) +
            menu('Tools', TOOLS, TOOLS_ALSO) +
            menu('Community', COMMUNITY, SPORTS_GAMING_ALSO) +
            proLink() +
          '</div>' +
          '<div class="ds-nav-right">' + initialNavRight() + '</div>' +
        '</div>' +
      '</div>';
    document.body.insertBefore(nav, document.body.firstChild);

    // dropdowns: click to open, click-away and Escape to close. Delegated on
    // the nav (rather than bound per-.ds-menu at build time) so the account
    // dropdown — injected later by renderUser(), once identity resolves —
    // opens correctly without a second wiring pass.
    /* Closing a dropdown must also collapse whatever submenu was open inside
       it, or the next open re-renders with the submenu already expanded. */
    function closeMenu(o) {
      o.classList.remove('is-open');
      var b = o.querySelector('button');
      if (b) b.setAttribute('aria-expanded', 'false');
      o.querySelectorAll('.ds-sub.is-open').forEach(function (sub) {
        sub.classList.remove('is-open');
        var t = sub.querySelector('.ds-sub-trigger');
        if (t) t.setAttribute('aria-expanded', 'false');
      });
    }
    nav.addEventListener('click', function (e) {
      var m = e.target.closest('.ds-menu');
      if (!m) return;
      var btn = e.target.closest('button');
      if (!btn || btn.parentElement !== m) return;   // ignore clicks on panel items
      e.stopPropagation();
      var open = m.classList.contains('is-open');
      nav.querySelectorAll('.ds-menu.is-open').forEach(closeMenu);
      if (!open) { m.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true'); }
    });
    /* Featured Matchups. On a pointer device the submenu already opens on
       hover (CSS); this is the tap path and the keyboard path, and it also
       stops the click reaching the document listener that closes everything. */
    nav.addEventListener('click', function (e) {
      var t = e.target.closest('.ds-sub-trigger');
      if (!t) return;
      e.preventDefault();
      e.stopPropagation();
      var sub = t.parentElement;
      var open = sub.classList.contains('is-open');
      sub.parentElement.querySelectorAll('.ds-sub.is-open').forEach(function (s2) {
        s2.classList.remove('is-open');
        var t2 = s2.querySelector('.ds-sub-trigger');
        if (t2) t2.setAttribute('aria-expanded', 'false');
      });
      if (!open) { sub.classList.add('is-open'); t.setAttribute('aria-expanded', 'true'); }
    });
    nav.addEventListener('click', function (e) {
      var lo = e.target.closest('[data-tmr-logout]');
      if (lo) { e.stopPropagation(); doLogout(lo); }
      var proA = e.target.closest('a[href^="/premium/"]');
      if (proA) {
        var navComp = proA.classList.contains('ds-prolink') ? 'nav_pro' : 'nav_tools_pro';
        try { sessionStorage.setItem('tmr_funnel_src', 'nav'); } catch (_) {}
        try { localStorage.setItem('tmr_funnel_src', JSON.stringify({ src: navComp, page: location.pathname, at: Date.now() })); } catch (_) {}
        try {
          if (typeof window.gtag === 'function') {
            window.gtag('event', 'tmr_pro_cta_click', {
              component: navComp,
              funnel_source: 'nav',
              page_path: location.pathname,
              transport_type: 'beacon'
            });
          }
        } catch (_) {}
      }
    });
    document.addEventListener('click', function () {
      nav.querySelectorAll('.ds-menu.is-open').forEach(closeMenu);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      nav.querySelectorAll('.ds-menu.is-open').forEach(closeMenu);
      nav.classList.remove('is-open');
    });

    var toggle = nav.querySelector('.ds-nav-toggle');
    toggle.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  /* --- footer -------------------------------------------------------------- */
  function buildFooter() {
    // Skip if the page already has ANY footer (not just a previous .ds-footer) --
    // pages with their own bespoke footer (e.g. the homepage) keep it as-is when
    // they opt into body.tmr-ds for the shared nav; this script's job here is
    // nav consolidation, not replacing footers that already work.
    if (document.querySelector('footer')) return;
    var f = document.createElement('footer');
    f.className = 'ds-footer';
    f.innerHTML =
      '<div class="ds-footer-in">' +
        '<div class="ds-footer-grid">' +
          '<div class="ds-footer-brand">' + BRAND +
            '<p>Transparent sports records, locked picks, and verified results.</p>' +
          '</div>' +
          FOOTER.map(function (sec) {
            return '<div><h3>' + sec[0] + '</h3><div class="ds-footer-links">' + links(sec[1]) + '</div></div>';
          }).join('') +
        '</div>' +
        '<nav class="ds-footer-res" aria-label="Resources">' +
          '<span class="ds-footer-res-label">Resources</span>' + links(RESOURCES) +
        '</nav>' +
        '<div class="ds-footer-bottom">' +
          '<nav class="ds-footer-legal" aria-label="Legal">' +
            '<span>&copy; 2026 TrustMyRecord</span>' +
            '<a href="/terms/">Terms</a><a href="/privacy/">Privacy</a>' +
            '<a href="/methodology/">Methodology</a><a href="/editorial-standards/">Editorial Standards</a>' +
            '<a href="/responsible-gambling/">Responsible Gambling</a>' +
          '</nav>' +
          '<p>TrustMyRecord is not a gambling platform. No real money is wagered on this site.</p>' +
        '</div>' +
      '</div>';
    f.addEventListener('click', function (e) {
      var proA = e.target.closest('a[href^="/premium/"]');
      if (!proA) return;
      try { sessionStorage.setItem('tmr_funnel_src', 'footer'); } catch (_) {}
      try { localStorage.setItem('tmr_funnel_src', JSON.stringify({ src: 'footer_pro', page: location.pathname, at: Date.now() })); } catch (_) {}
      try {
        if (typeof window.gtag === 'function') {
          window.gtag('event', 'tmr_pro_cta_click', {
            component: 'footer_pro',
            funnel_source: 'footer',
            page_path: location.pathname,
            transport_type: 'beacon'
          });
        }
      } catch (_) {}
    });
    document.body.appendChild(f);
  }

  /* --- signed-in state (same contract as the homepage nav) -----------------
     tmr-session.js owns token reading and the refresh-then-retry flow so a
     60-minute-old access token never renders as "logged out". The inline
     fallbacks keep this nav working if that file fails to load.             */
  var S = window.TMRSession || null;

  function token() {
    if (S) return S.getAccessToken();
    try {
      return localStorage.getItem('trustmyrecord_token') ||
             localStorage.getItem('tmr_token') ||
             localStorage.getItem('accessToken') || null;
    } catch (e) { return null; }
  }

  function hasTokens() {
    if (S) return S.hasTokens();
    if (token()) return true;
    try {
      return !!(localStorage.getItem('trustmyrecord_refresh_token') ||
                localStorage.getItem('refreshToken') ||
                localStorage.getItem('refresh_token') ||
                localStorage.getItem('tmr_refresh_token'));
    } catch (e) { return false; }
  }

  function cachedUser() { return S ? S.getCachedUser() : null; }

  var LOGGED_OUT_HTML =
    '<a class="login" href="/login/">Log in</a>' +
    '<a class="ds-btn p sm" href="/register/">Start Free</a>';

  // Neutral placeholder: shown when we KNOW there is a session but have not
  // resolved the identity yet. Never render "Log in / Start Free" in that
  // window — an authenticated member must not see a logged-out header, not
  // even for one frame. Inline styles so no CSS deploy is required.
  var LOADING_HTML =
    '<span class="ds-nav-authpending" aria-busy="true" aria-label="Loading account" ' +
      'style="display:inline-flex;align-items:center;gap:8px;opacity:.55">' +
      '<span style="width:26px;height:26px;border-radius:50%;background:currentColor;opacity:.18"></span>' +
      '<span style="width:74px;height:10px;border-radius:5px;background:currentColor;opacity:.18"></span>' +
    '</span>';

  // Synchronous first paint of the header's right-hand cluster.
  function initialNavRight() {
    if (!hasTokens()) return LOGGED_OUT_HTML;
    var u = cachedUser();
    return u ? userHTML(u) : LOADING_HTML;
  }
  function initials(n) { return String(n || '?').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase(); }

  /* The bell opens the alerts dropdown in place, which is owned by
     notifications.js (it anchors to #homeNotifBtn). The nav this replaces pulled
     that engine in via tmr-sitewide.js, so without it a signed-in user's bell
     would silently degrade to a plain link to /notifications/. Load the same
     chain the homepage loads, in order, and only what is actually missing. */
  var NOTIF_CHAIN = [
    '/static/js/config.js?v=1812e2a5d8a4',
    '/static/js/backend-api.js?v=5195d609c9bb',
    '/static/js/auth-persistent.js?v=b0b217feaa25',
    '/static/js/notifications.js?v=a159704be89d'
  ];

  /* REALM-LEVEL LOAD REGISTRY (2026-08-06)
     The old guard asked the DOM: "is there already a <script src=...> for this?"
     That is the wrong scope. document.open()/document.write() -- which
     tmr-profile-hydrate.js uses to mount the real /profile/ app at a
     /u/<username>/ URL -- replaces the DOM but KEEPS the JavaScript realm alive.
     renderUser() runs off an /api/users/me response, so on any load where that
     response landed either side of the swap the guard inspected a document that
     no longer contained (or did not yet contain) the tag, and injected a second
     copy of backend-api.js into a realm that already had one:
         Uncaught SyntaxError: Identifier 'TrustMyRecordAPI' has already been declared
     window survives the swap, so the load is recorded there. The DOM check is kept
     alongside it so a page that hard-codes the tag still short-circuits. */
  function loadedRegistry() {
    if (!window.__TMR_SCRIPTS_LOADED) window.__TMR_SCRIPTS_LOADED = {};
    return window.__TMR_SCRIPTS_LOADED;
  }

  function loadChain(list, i) {
    i = i || 0;
    if (i >= list.length) return;
    var base = list[i].split('?')[0];
    var reg = loadedRegistry();
    if (reg[base] || document.querySelector('script[src^="' + base + '"]')) {
      reg[base] = 1;
      return loadChain(list, i + 1);
    }
    reg[base] = 1;
    var s = document.createElement('script');
    s.src = list[i];
    s.onload = function () { loadChain(list, i + 1); };
    s.onerror = function () { loadChain(list, i + 1); };
    document.head.appendChild(s);
  }

  function userHTML(user) {
    var name = user.username || user.display_name || user.displayName || 'Account';
    // Only render an <img> when the account genuinely has an avatar. Deriving
    // /users/:id/avatar from the id called that route precisely when there was
    // nothing to serve — by design it 404s on a missing avatar — so every
    // avatar-less signed-in visitor fired a console 404 on every page before
    // falling back. The initials chip below is the fallback; use it directly.
    var src = user.avatar_url || user.avatarUrl || null;
    var av = src
      ? '<img class="v2nav-ava" src="' + esc(src) + '" alt="" onerror="this.outerHTML=\'<span class=&quot;v2nav-avl&quot;>' + initials(name) + '</span>\'">'
      : '<span class="v2nav-avl">' + initials(name) + '</span>';

    // DOM order IS the desktop reading order, left to right:
    //   coin balance -> bell -> My Record -> account.
    // It used to lead with the account block, which put the avatar between the
    // links and the CTA and left My Record hard against the right edge. The
    // mobile sheet pulls the account block back to the top with `order:-1`.
    return (
      // The single TMR Coin control. Hidden until populated so it never flashes
      // a stale/zero value; the homepage reserves its box so nothing shifts
      // when the real balance lands. Links to the wallet; the /tmr-coin/ page
      // itself is one click away under Tools.
      '<a class="v2nav-coins" id="navCoinPill" href="/wallet/" title="' +
        esc((window.TMR_TERMINOLOGY && window.TMR_TERMINOLOGY.full) || 'TMR Coin') + ' balance" hidden>' +
        '<img class="v2nav-coins-icon" src="/static/branding/tmr-coin/tmr-coin-logo.svg" alt="" aria-hidden="true"><span id="navCoinBalance">—</span></a>' +
      // Stays an <a href> so the bell is never a dead target if the alerts
      // engine has not finished loading.
      '<a class="v2nav-bell" id="homeNotifBtn" data-tmr-notifications href="/notifications/" aria-label="Alerts" title="Alerts" ' +
        'onclick="if(typeof toggleNotifications===\'function\'){toggleNotifications(event);return false;}">' +
        '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>' +
        '<span class="v2nav-badge" id="homeNotifBadge" hidden></span></a>' +
      // ROUTE FIX 2026-09-01: this pointed at /my-record/, which is a redirect
      // stub that forwarded to /sportsbook/#my-record -- the pick-entry board
      // with a section anchor, not the member's record page. /profile/ IS the
      // record page (record, win rate, units, ROI, advanced metrics, full pick
      // history) and is where /dashboard/ and /account/ already resolve. Linked
      // directly so the button costs no redirect hop.
      '<a class="ds-btn p sm" href="/profile/">My Record</a>' +
      '<div class="ds-menu v2nav-menu">' +
        '<button type="button" class="v2nav-user" aria-expanded="false" aria-haspopup="true" title="' + esc(name) + '">' +
          av + '<span class="v2nav-name">' + esc(name) + '</span>' +
        '</button>' +
        '<div class="ds-menu-panel v2nav-menu-panel" role="menu" aria-label="Account menu">' +
          '<a href="/home/" role="menuitem">My Dashboard</a>' +  // MEMBER_HOME_20261101
          '<a href="/u/' + encodeURIComponent(name) + '/" role="menuitem">My Profile</a>' +
          '<a href="/account/settings/" role="menuitem">Account Settings</a>' +  // ACCOUNT_SETTINGS_20261115
          (proMember()
            ? '<a href="/pro/picks/" role="menuitem">TMR Pro Dashboard</a>'
            : '<a href="/premium/?src=account_menu" role="menuitem">TMR Pro</a>') +
          '<a href="/contact/" role="menuitem">Help &amp; Support</a>' +
          '<button type="button" class="v2nav-logout" role="menuitem" data-tmr-logout>Log Out</button>' +
        '</div>' +
      '</div>');
  }

  function renderUser(user) {
    var right = document.querySelector('.ds-nav .ds-nav-right');
    if (!right || !user) return;
    right.innerHTML = userHTML(user);

    if (typeof window.toggleNotifications !== 'function') loadChain(NOTIF_CHAIN);

    // HEADER_READ_DEDUPE_20260915: where the page has the shared API client, read
    // through it so the header and the page's own badge code share one request.
    var sharedApi = window.api && typeof window.api.request === 'function' ? window.api : null;
    function headerRead(path) {
      if (sharedApi) return sharedApi.request(path).catch(function () { return null; });
      return (S ? S.authFetch(API + path)
        : fetch(API + path, { headers: { Accept: 'application/json', Authorization: 'Bearer ' + token() } }))
        .then(function (r) { return r.ok ? r.json() : null; });
    }

    // ACCOUNT_SETTINGS_20261115: the appearance saved on the account wins over
    // this browser's copy, read once per browser session. The head boot snippet
    // already painted the local copy before first paint; this only corrects a
    // device that has never seen the member's choice.
    try {
      if (!sessionStorage.getItem('tmr_theme_synced')) {
        headerRead('/account/appearance').then(function (d) {
          if (!d || ['dark', 'light', 'system'].indexOf(d.theme) < 0) return;
          try { sessionStorage.setItem('tmr_theme_synced', '1'); } catch (e) {}
          applyThemeChoice(d.theme);
        }).catch(function () {});
      }
    } catch (e) {}

    var unreadStarted = Date.now();
    headerRead('/notifications/unread-count')
      .then(function (d) {
        // A mark-read that happened while this count was in flight owns the
        // badge. Painting this answer would put the red number back.
        if (window.tmrNotifCountIsStale && window.tmrNotifCountIsStale(unreadStarted)) return;
        var n = d && (d.unreadCount != null ? d.unreadCount : (d.count != null ? d.count : d.unread));
        var b = document.getElementById('homeNotifBadge');
        if (!b || n == null || n === '') return;
        n = Number(n);
        if (n > 0) { b.textContent = n > 99 ? '99+' : String(n); b.hidden = false; b.style.display = 'inline'; }
        else { b.hidden = true; b.style.display = 'none'; b.textContent = ''; }
      }).catch(function () {});

    headerRead('/coins/balance')
      .then(function (d) {
        if (!d || d.balance == null) return;
        var pill = document.getElementById('navCoinPill');
        var bal = document.getElementById('navCoinBalance');
        if (bal) bal.textContent = Number(d.balance).toLocaleString('en-US');
        if (pill) { pill.hidden = false; if (d.is_frozen) pill.classList.add('is-frozen'); }
      }).catch(function () {});
  }

  // Pages that predate the head boot snippet have no window.TMRTheme: apply
  // the choice late there (one repaint) rather than ignore it.
  function applyThemeChoice(theme) {
    if (window.TMRTheme && typeof window.TMRTheme.set === 'function') {
      if (window.TMRTheme.get() !== theme) window.TMRTheme.set(theme);
      return;
    }
    try { localStorage.setItem('tmr_theme', theme); } catch (e) {}
    var light = theme === 'light' || (theme === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);
    if (!light) return;
    document.documentElement.setAttribute('data-tmr-theme', 'light');
    if (!document.getElementById('tmrThemeLight0')) {
      var l = document.createElement('link');
      l.rel = 'stylesheet'; l.id = 'tmrThemeLight0'; l.href = '/static/css/tmr-theme-light.css?v=9d19c92e1b5c';
      document.head.appendChild(l);
    }
  }

  function signOutHeader() {
    var right = document.querySelector('.ds-nav .ds-nav-right');
    if (right) right.innerHTML = LOGGED_OUT_HTML;
  }

  function clearStoredTokens() {
    if (S && S.clearTokens) { S.clearTokens(); return; }
    try {
      ['trustmyrecord_token', 'tmr_token', 'accessToken', 'trustmyrecord_refresh_token',
       'refreshToken', 'refresh_token', 'tmr_refresh_token'].forEach(function (k) {
        localStorage.removeItem(k);
      });
    } catch (e) {}
  }

  function doLogout(btn) {
    if (btn) { btn.disabled = true; btn.textContent = 'Logging Out…'; }
    function done() {
      clearStoredTokens();
      window.dispatchEvent(new CustomEvent('tmr-auth-changed', { detail: { loggedIn: false } }));
      window.location.href = '/';
    }
    try {
      if (window.auth && typeof window.auth.logout === 'function') window.auth.logout().then(done, done);
      else if (window.api && typeof window.api.logout === 'function') window.api.logout().then(done, done);
      else done();
    } catch (e) { done(); }
  }

  function init() {
    /* Opt-in only, in either mode. `tmr-ds` adopts the whole design system;
       `tmr-ds-shell` takes the shared header and footer and nothing else, for a
       mature page that keeps its own visual language (see the SHELL-ONLY
       ADOPTION note in tmr-ds.css).

       This gate previously tested the literal `tmr-ds` class, so a shell-mode
       page loaded the stylesheet, carried the class, and then got no navbar at
       all -- the CSS half of shell mode existed without the JS half. Caught on
       /sportsbook/ before it shipped: dsNav=false, dsFooter=false. */
    var cl = document.body.classList;
    if (!cl.contains('tmr-ds') && !cl.contains('tmr-ds-shell')) return;
    injectHeaderCSS();
    injectSubmenuCSS();
    buildNav();
    buildFooter();

    // A 60-minute-old ACCESS token is not a logged-out user — the refresh token
    // is valid for a year. resolveUser() refreshes and retries, and only reports
    // 'signed-out' when the server rejects the refresh token itself. 'unknown'
    // (offline / CORS / Render cold-start 5xx) leaves the header untouched.
    if (S) {
      if (!S.hasTokens()) { signOutHeader(); return; }
      S.resolveUser().then(function (res) {
        if (res.state === 'ok') renderUser(res.user);
        else if (res.state === 'signed-out') signOutHeader();
        else if (!cachedUser()) signOutHeader();   // unknown + nothing cached: no permanent skeleton
      });
      return;
    }

    // --- fallback: tmr-session.js missing ---------------------------------
    var t = token();
    if (!t) { signOutHeader(); return; }
    fetch(API + '/auth/me', { headers: { Accept: 'application/json', Authorization: 'Bearer ' + t } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d) renderUser(d.user || d); else signOutHeader(); })
      .catch(function () { signOutHeader(); });
  }

  /* MEMBER IDENTITY (2026-09-05). Every page that adopts the design system also
     gets the one avatar resolver, so no member renders as an empty circle
     anywhere on the site. This nav is the only file 684 pages already load, so
     it is the carrier; the module itself is independent of the nav and guards
     against being loaded twice. */
  loadChain(['/static/js/tmr-ds-avatar.1e6d2cc8193f.js']);

  /* FEATURED MATCHUPS DIRECT (2026-09-15). Every Featured Matchups menu entry
     (MLB, NCAAF, NFL, tennis, soccer, desktop and mobile) opens today's article
     itself, never the /matchup-of-the-day/<sport>/ door. tmr-featured.js reads
     data/featured-matchups.json and points each door link at its article. */
  loadChain(['/static/js/tmr-featured.js?v=89407293e640']);

  /* TMR PRO FUNNEL (2026-09-29, Nima: show the paid products where the traffic already
     is). Live Handicapper Watchdog counts on the Picks Board, homepage, Around the Web
     and leaderboards, the one-a-day free reveal, GA4 on pages that lacked it, and funnel
     source tracking. Adds page elements after load only; no URL or metadata change. */
  loadChain(['/static/js/tmr-pro-funnel.ff2f46564ae6.js']);

  // ACCOUNT_SETTINGS_20261115: Light appearance contrast guard. A coloured
  // fill (active tab, primary button) keeps its hue in light mode; where a page
  // rule gave its label a dark or same-hue colour, the label goes white. Only
  // runs while html[data-tmr-theme="light"] is set; undone when it is not.
  (function lightGuard() {
    function rgb(c) { var m = c && c.match(/[\d.]+/g); return m ? [+m[0], +m[1], +m[2], m.length > 3 ? +m[3] : 1] : null; }
    function lum(c) { var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }
    function fillOf(cs) {
      var c = rgb(cs.backgroundColor);
      if (c && c[3] > 0.6) return c;
      if (cs.backgroundImage && cs.backgroundImage.indexOf('gradient') >= 0 && cs.backgroundImage.indexOf('url(') < 0) {
        var m = cs.backgroundImage.match(/rgba?\([^)]*\)/); c = m && rgb(m[0]);
        if (c && c[3] > 0.6) return c;
      }
      return null;
    }
    function pass() {
      var light = document.documentElement.getAttribute('data-tmr-theme') === 'light';
      if (!light) {
        document.querySelectorAll('.tmr-lt-fix').forEach(function (e) { e.style.removeProperty('color'); e.style.removeProperty('-webkit-text-fill-color'); e.classList.remove('tmr-lt-fix'); });
        return;
      }
      document.querySelectorAll('a,button,[role="tab"],.active,.on,.is-active').forEach(function (e) {
        if (e.closest('.ds-nav,.ds-footer')) return;
        var cs = getComputedStyle(e), bg = fillOf(cs);
        if (!bg) { if (e.classList.contains('tmr-lt-fix')) { e.style.removeProperty('color'); e.style.removeProperty('-webkit-text-fill-color'); e.classList.remove('tmr-lt-fix'); } return; }
        var chroma = (Math.max(bg[0], bg[1], bg[2]) - Math.min(bg[0], bg[1], bg[2])) / 255;
        var lb = lum(bg);
        if (chroma < 0.25 || lb > 0.45) return;
        var fg = rgb(cs.color); if (!fg) return;
        var lf = lum(fg), cr = (Math.max(lf, lb) + 0.05) / (Math.min(lf, lb) + 0.05);
        if (cr >= 3) return;
        e.classList.add('tmr-lt-fix');
        e.style.setProperty('color', '#FFFFFF', 'important');
        e.style.setProperty('-webkit-text-fill-color', '#FFFFFF', 'important');
      });
    }
    var t = null;
    function soon(ms) { clearTimeout(t); t = setTimeout(pass, ms); }
    window.TMRLightGuard = pass;
    function start() { pass(); soon(1500); setTimeout(pass, 4000); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
    document.addEventListener('click', function () { if (document.documentElement.getAttribute('data-tmr-theme') === 'light') soon(120); }, true);
    try { new MutationObserver(function () { soon(60); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-tmr-theme'] }); } catch (e) {}
  })();

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* iOS input zoom guard (20261118). Separate from the install block below,
   which exits early on pages where config.js already ran. */
(function () {
    try {
        // iPhone zooms the whole page in when a field under 16px gets focus
        // (search boxes and filters here are 13-15px) and the installed app has
        // no easy way back out. maximum-scale=1 stops that on iOS while pinch
        // zoom keeps working there; Android is left alone because on Android
        // the same setting would block pinch zoom.
        var ua = navigator.userAgent || '';
        var iOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        var vp = document.querySelector('meta[name="viewport"]');
        if (iOS && vp && !/maximum-scale/i.test(vp.content || '')) {
            vp.setAttribute('content', (vp.content || 'width=device-width, initial-scale=1') + ', maximum-scale=1');
        }
    } catch (e) {}
})();

/* App install: every page that renders this header also carries the web
   manifest, the iOS home screen icon and the service worker, so "Install app" /
   "Add to Home Screen" works from any page, not only the homepage. Same block as
   static/js/config.js; the shared __tmrPwaInit flag makes it run once. 20261118. */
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
            var a = document.createElement('link'); a.rel = 'apple-touch-icon'; a.href = '/apple-touch-icon.png'; head.appendChild(a);
        }
        if ('serviceWorker' in navigator && location.pathname.indexOf('/betlegend-pro/') !== 0) {
            var reg = function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); };
            if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg);
        }
    } catch (e) {}
})();

/* Phones: the alerts bell lives inside the collapsed menu panel, so a member on
   a phone (or in the installed app) never saw that they had unread alerts. Mirror
   the bell badge as a red dot on the menu button. Follows #homeNotifBadge
   whoever updates it (unread-count fetch, mark-read, live alerts). 20261118. */
(function () {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    if (window.__tmrNavUnreadDot) return; window.__tmrNavUnreadDot = true;
    var tries = 0;
    function css() {
        if (document.getElementById('tmr-nav-unread-css')) return;
        var s = document.createElement('style'); s.id = 'tmr-nav-unread-css';
        s.textContent = '.ds-nav-toggle{position:relative}' +
            '.ds-nav-toggle.has-unread::after{content:"";position:absolute;top:5px;right:5px;width:9px;height:9px;' +
            'border-radius:50%;background:#ef4444;box-shadow:0 0 0 2px #02050A;pointer-events:none}' +
            '.ds-nav.is-open .ds-nav-toggle.has-unread::after{display:none}';
        (document.head || document.documentElement).appendChild(s);
    }
    function sync(badge, toggle) {
        var on = !badge.hidden && badge.style.display !== 'none' && (badge.textContent || '').trim() !== '';
        toggle.classList.toggle('has-unread', on);
        if (on) toggle.setAttribute('aria-label', 'Toggle navigation, ' + badge.textContent.trim() + ' unread alerts');
        else toggle.setAttribute('aria-label', 'Toggle navigation');
    }
    function hook() {
        var badge = document.getElementById('homeNotifBadge');
        var toggle = document.querySelector('.ds-nav-toggle');
        if (!badge || !toggle) { if (++tries < 40) setTimeout(hook, 250); return; }
        css();
        sync(badge, toggle);
        new MutationObserver(function () { sync(badge, toggle); })
            .observe(badge, { attributes: true, attributeFilter: ['hidden', 'style'], childList: true, characterData: true, subtree: true });
    }
    try {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook); else hook();
    } catch (e) {}
})();

/* FIRST_TOUCH_20261130: record where a visitor first arrived from, on every page
   that loads this shared script (homepage included). Same record and key as
   static/js/analytics.js captureFirstTouch(), which only 86 pages load, so a
   visitor who landed on the homepage from a forum link reached /register/ with
   only an internal referrer and the real source was lost. First visit wins. */
(function () {
    try {
        if (localStorage.getItem('tmr_first_touch')) return;
        var params = new URLSearchParams(window.location.search);
        var touch = {
            referrer: (document.referrer || '').slice(0, 500),
            landing: (window.location.pathname + window.location.search).slice(0, 500),
            ts: new Date().toISOString()
        };
        ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'].forEach(function (key) {
            var value = params.get(key);
            if (value) touch[key] = value.slice(0, 500);
        });
        localStorage.setItem('tmr_first_touch', JSON.stringify(touch));
    } catch (e) { /* storage unavailable */ }
})();

/* DIRECT_GA4_BOOT_20270101: boot GA4 directly from the shared nav script so pages
   do not wait for the 3-hop tmr-ds-nav -> tmr-pro-funnel -> tmr-analytics chain.
   Skips non-prod/webdriver traffic and no-ops when gtag/js is already present. */
(function () {
    try {
        if (navigator.webdriver || !/^(www\.)?trustmyrecord\.com$/i.test(location.hostname || '')) return;
        if (window.__tmrGa4Configured || document.querySelector('script[src*="googletagmanager.com/gtag/js"]')) return;
        var id = 'G-V5MCVXS2HE';
        window.dataLayer = window.dataLayer || [];
        if (typeof window.gtag !== 'function') window.gtag = function () { window.dataLayer.push(arguments); };
        window.gtag('js', new Date());
        window.gtag('config', id, { transport_type: 'beacon' });
        window.__tmrGa4Configured = true;
        var s = document.createElement('script');
        s.async = true;
        s.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
        (document.head || document.documentElement).appendChild(s);
    } catch (e) {}
})();
