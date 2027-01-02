/* ============================================================================
 * SPORTSBOOK_NEXT_20260903 — redesigned sportsbook, PREVIEW ONLY.
 *
 * Lives at /sportsbook/next/ and shares NOTHING with the production page except
 * the read-only board APIs, the proven api.createPick submit path and the
 * existing auth session. Nothing in this file is loaded by /sportsbook/.
 *
 * Design reference: DraftKings-style organisation (compact game cards, fixed
 * market order, market-group tabs, More Markets, right-hand slip). Branding and
 * implementation are TMR's own.
 *
 * Data integrity (audited 2026-09-03, ALT_ODDS_AUDIT):
 *   - a game's alternate ladder must come from ONE sportsbook. The board feed
 *     blends FanDuel + Bovada items into one group while the primary markets are
 *     DraftKings, which is what made alt prices fail a sanity check against the
 *     moneyline. We keep the single best-covered book per ladder and name it.
 *   - alternate ladder prices worse than -500, |price| > 20000, or inside (-100, 100) are dropped
 *     (ALT_LINE_INTEGRITY_20260530 thresholds), as are non-numeric line/price.
 *   - a ladder must be monotonic: a harder line may never pay less than an
 *     easier one. Offending rungs are dropped, never rewritten.
 *   - MLB team totals below 2.5 stay dropped.
 * Nothing is ever estimated or back-filled: if a market cannot be validated it
 * is hidden.
 * ========================================================================== */
(function () {
    'use strict';

    var API = (window.TMR_CONFIG && window.TMR_CONFIG.baseUrl) ||
        (window.api && window.api.baseUrl) || 'https://api.trustmyrecord.com/api';
    var BOARD_LIMIT = 60;
    // A props request that has not answered in this long is treated as a
    // recoverable failure rather than an indefinite spinner.
    var PROPS_TIMEOUT_MS = 12000;
    var PROPS_WARM_TIMEOUT_MS = 30000;
    /* PROPS_LAZY_20260911. Verification switch, not a feature flag for users.
     *
     * Until the board stops inlining player props there is nothing to lazy-load,
     * so the endpoint-driven panel could not be compared against the
     * board-driven one on the same live slate. `?props=lazy` makes the client
     * ignore whatever props the board inlined and fetch them from the per-game
     * endpoint instead, which is exactly the post-cutover code path. `?props=board`
     * forces the old path. With no parameter the client behaves as it always
     * has, so real traffic is untouched and rollback is the absence of a flag. */
    var PROPS_MODE = (function () {
        // Read once at parse time from the query string, and fall back to
        // localStorage so the switch survives a navigation or anything that
        // rewrites the URL. A query value is also persisted, so ?props=lazy
        // once is enough for a whole verification session, and ?props=board
        // turns it back off.
        var m = null, ls = null;
        try { m = /[?&]props=(lazy|board)\b/.exec(window.location.search || ''); } catch (e) { m = null; }
        try { ls = window.localStorage.getItem('tmr_props_mode'); } catch (e) { ls = null; }
        if (m) { try { window.localStorage.setItem('tmr_props_mode', m[1]); } catch (e) {} }
        /* PROPS_LAZY_DEFAULT_20260912. Lazy is the DEFAULT for every
         * visitor now: no query string, no localStorage, no flag. A normal
         * page load fetches props per game from
         * /api/games/board/:sportKey/props/:gameId when the Player Props
         * tab is opened, and the prices the board still inlines are
         * dropped rather than rendered.
         *
         * `?props=board`, or localStorage tmr_props_mode=board, is the
         * OPT-OUT and therefore the rollback switch: it restores the old
         * behaviour in one browser with no deploy. `?props=lazy` is still
         * accepted so the default can be forced back on.
         *
         * The board still SENDS player_props, deliberately, as rollback
         * insurance. Nothing in the lazy path reads those prices. */
        var chosen = m ? m[1] : (ls === 'lazy' || ls === 'board' ? ls : '');
        return chosen === 'board' ? 'board' : 'lazy';
    })();

    /* PROPS_STATE_20260912. Observability, not behaviour. The verification
     * switch could not be confirmed to engage from outside the closure, which
     * is what blocked the browser half of this work: a panel that renders rows
     * looks identical whether the rows came from the board or the endpoint.
     * This publishes the answer. Read-only, and nothing in the page consumes
     * it. */
    function publishPropsDebug() {
        try {
            var games = {};
            (state.games || []).forEach(function (g) {
                var grp = g.groups && g.groups.player_props;
                if (!grp) return;
                var st = state.props[g.id];
                games[g.id] = {
                    // itemsOnBoard is what the panel would RENDER from. In lazy
                    // mode it is 0 until the endpoint answers, which is the
                    // whole point: 0 proves the inline prices are not in play.
                    itemsOnBoard: grp.items.length,
                    // What the board actually sent, recorded and never rendered.
                    inlineItemsSeen: typeof grp.inlineItemsSeen === 'number' ? grp.inlineItemsSeen : null,
                    totalItems: grp.totalItems || 0,
                    lazy: !!grp.lazy,
                    load: st ? st.state : null,
                    reason: st ? st.reason : null,
                    attempts: st ? st.attempts : 0,
                    renderedItems: st && st.items ? st.items.length : 0
                };
            });
            window.__TMR_PROPS_DEBUG = {
                mode: PROPS_MODE,
                stateModuleLoaded: !!(window.TMRPropsState && window.TMRPropsState.classify),
                fetches: PROPS_FETCH_COUNT,
                // Last 20 requests: which game, what the endpoint said, and how
                // many prices came back. Market data and game ids only; nothing
                // about the viewer, no credentials, no tokens.
                log: PROPS_FETCH_LOG.slice(-20),
                games: games
            };
        } catch (e) { /* observability must never break a render */ }
    }
    var PROPS_FETCH_COUNT = 0;
    var PROPS_FETCH_LOG = [];
    function logPropsFetch(entry) {
        try {
            PROPS_FETCH_LOG.push(entry);
            if (PROPS_FETCH_LOG.length > 40) PROPS_FETCH_LOG.splice(0, PROPS_FETCH_LOG.length - 40);
        } catch (e) {}
    }
    var ALT_PREVIEW = 6;      // rungs shown per ladder before "Show all"

    var SPORTS = [
        { key: 'MLB', label: 'MLB', sub: 'Baseball', api: 'baseball_mlb' },
        { key: 'NFL', label: 'NFL', sub: 'Pro Football', api: 'americanfootball_nfl' },
        { key: 'NCAAF', label: 'NCAAF', sub: 'College Football', api: 'americanfootball_ncaaf' },
        { key: 'NBA', label: 'NBA', sub: 'Pro Basketball', api: 'basketball_nba' },
        { key: 'NCAAB', label: 'NCAAB', sub: 'College Basketball', api: 'basketball_ncaab' },
        { key: 'WNBA', label: 'WNBA', sub: 'Pro Basketball', api: 'basketball_wnba' },
        { key: 'NHL', label: 'NHL', sub: 'Hockey', api: 'icehockey_nhl' },
        { key: 'NPB', label: 'Japan NPB', sub: 'Baseball', api: 'baseball_npb' },
        { key: 'Soccer', label: 'Soccer', sub: 'All leagues', api: 'soccer' },
        { key: 'UFC', label: 'UFC', sub: 'Mixed Martial Arts', api: 'mma_ufc' }
    ];
    // The first market column is a fixed +/-1.5 line on these boards, so the
    // PRICE carries the information there, not the line.
    var FIXED_LINE_SPORTS = { MLB: 1, NPB: 1, NHL: 1 };
    var SPREAD_LABEL = { MLB: 'Run Line', NPB: 'Run Line', NHL: 'Puck Line', Soccer: 'Handicap' };

    var state = {
        sport: 'MLB',
        games: [],
        loading: false,
        picks: [],            // [{ key, game, market, betType, selection, label, line, odds, units, book }]
        stakeMode: 'risk',
        cat: 'game_lines',    // selected market category (see categories())
        drawer: null,         // gameId whose full market list is open
        drawerCat: null,      // category the drawer scrolled to
        // NFL_PLAYER_PROPS_20260909: which prop market (Receiving Yards,
        // Receptions, ...) the Player Props panel is showing. One enormous
        // undifferentiated list is unreadable once a football game posts 400
        // prices, so the panel shows one market at a time, by player.
        drawerProp: null,
        error: null,
        reqId: 0,
        // SECOND_HALF_20260905 — the halftime board, kept in its own slice of
        // state so nothing about the pre-game board changes.
        live: { games: [], loading: false, error: null, at: null, reqId: 0 },
        liveTimer: null,
        // MLB_STARTERS_20260907 - probable pitchers, its own slice so nothing
        // about the odds board's own state changes.
        starters: { games: [], hands: {}, at: null, reqId: 0, timer: null },
        // SUBMIT_CONFIRMATION_20260907 - what the slip shows after a submit.
        // `confirm` is only ever set from a response the API confirmed saved,
        // never optimistically, and it holds the confirmed rows so the panel can
        // name the pick back to the user. `subError` is the visible failure
        // message; the failed picks themselves stay on the slip.
        confirm: null,        // { items: [{ label, game, odds, groupLabel }], failed: n }
        confirmTimer: null,
        subError: '',
        // DUPLICATE_PICK_GUARD_20260911 - wagers the API refused because the
        // member already holds them. One entry per refused slip pick, carrying
        // the existing ticket the server named, so the slip can offer to add the
        // units to that pick instead of pretending a second one was recorded.
        dupes: [],
        submitting: false,
        /* PROPS_LAZY_20260911. Per-game player-prop load state, keyed by game
         * id: { status, items, book, message, retryable }.
         *   'loading' -> spinner row
         *   'ready'   -> items rendered
         *   'empty'   -> the game genuinely has no pickable props
         *   'retry'   -> the board cache needs warming; the endpoint named the
         *                board URL to warm, so this is a real retry, not an
         *                error the user has to interpret
         *   'error'   -> network or unexpected shape; retry offered
         * Kept for the life of the page: reopening a panel never refetches, and
         * switching sport clears it with the rest of the slate state. */
        props: {}
    };

    // ---- small helpers -----------------------------------------------------
    function esc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function num(v) { var n = Number(v); return Number.isFinite(n) ? n : null; }
    function fmtOdds(o) { var n = num(o); if (n == null) return ''; return n > 0 ? '+' + n : String(n); }
    function fmtLine(v, signed) {
        var n = num(v); if (n == null) return '';
        var s = String(n);
        return (signed && n > 0) ? '+' + s : s;
    }
    /* OU_LINE_UNSIGNED_20260918: an Over/Under names its side in words, so its
       number never carries a sign ("Over 22.5", not "Over +22.5"). Spreads,
       run lines, puck lines and odds keep theirs. isTotal() below excludes team
       totals on purpose (bucketing), so the sign decision uses this instead.
       Display only: pick payloads, stored labels and API data are unchanged. */
    function isOverUnder(mt, side) {
        return /total/i.test(String(mt || '')) || /_rounds$/.test(String(mt || '')) ||
            /^(over|under)$/i.test(String(side || ''));
    }
    // The feed's selection_label signs totals ("Under +24.5"). Strip only a "+"
    // that directly follows the word Over/Under; nothing else is touched.
    function ouText(t) { return String(t == null ? '' : t).replace(/\b(Over|Under)(\s+)\+(?=\d)/gi, '$1$2'); }
    function impliedProb(o) {
        var n = num(o); if (n == null) return null;
        return n > 0 ? 100 / (n + 100) : Math.abs(n) / (Math.abs(n) + 100);
    }
    function whenText(iso) {
        if (!iso) return '';
        try {
            var d = new Date(iso);
            return d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
        } catch (_) { return ''; }
    }
    function started(iso) { var t = Date.parse(iso); return Number.isFinite(t) && t <= Date.now(); }
    // A board can carry more than one calendar day: MLB posts tomorrow's slate
    // beside tonight's, so the same matchup appears twice with a different
    // starter and a different price. Rows are grouped under a day bar so the
    // second copy can never read as a duplicate or an invented line. The keys
    // are local-time, which is what every row's own time stamp already shows.
    function dayKey(v) {
        var d = (v instanceof Date) ? v : new Date(v);
        if (isNaN(d.getTime())) return '';
        return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    }
    function dayLabel(iso) {
        var d = new Date(iso);
        if (isNaN(d.getTime())) return '';
        var stamp = d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
        var now = new Date();
        var key = dayKey(d);
        if (key === dayKey(now)) return 'Today · ' + stamp;
        if (key === dayKey(new Date(now.getTime() + 86400000))) return 'Tomorrow · ' + stamp;
        return stamp;
    }
    function el(id) { return document.getElementById(id); }

    // ---- validation --------------------------------------------------------
    // A price we are willing to show. Never adjusted, only accepted or dropped.
    function validOdds(o) {
        var n = num(o);
        if (n == null) return false;
        if (n > -100 && n < 100) return false;      // not a real American price
        if (Math.abs(n) > 20000) return false;      // junk rung (-50000 etc.)
        if (n < -500) return false;                 // ALT_LINE_INTEGRITY_20260530
        return true;
    }
    function validLine(v) { return num(v) != null; }
    // PROP_PRICE_GATE_20260909. validOdds refuses anything under -500 because
    // on an ALT LINE ladder a -1200 rung is a broken price, not a market. On a
    // PLAYER PROP it is a real one: an anytime-touchdown favourite and the low
    // rungs of an alternate receiving-yards ladder are routinely -1000 or
    // shorter, and the ladder is the market. So props keep the sanity bound and
    // drop the ladder-integrity rule.
    function validPropOdds(o) {
        var n = num(o);
        if (n == null) return false;
        if (n > -100 && n < 100) return false;
        if (Math.abs(n) > 20000) return false;
        return true;
    }

    // Keep the single best-covered sportsbook for a ladder, so a game's
    // alternates are one book's prices rather than a blend of several.
    function singleBook(items) {
        var byBook = {}, best = null, bestN = 0;
        items.forEach(function (i) {
            var b = i.book || '(unknown)';
            byBook[b] = (byBook[b] || 0) + 1;
            if (byBook[b] > bestN) { bestN = byBook[b]; best = b; }
        });
        if (!best) return { book: null, items: [] };
        return { book: best === '(unknown)' ? null : best, items: items.filter(function (i) { return (i.book || '(unknown)') === best; }) };
    }
    // SBN_BOOK_SCOPE_20260904: one book per GROUP threw real markets away. Player
    // props are several ladders in one group and the feed prices them at
    // different books (pitcher walks at DraftKings, the batter markets at
    // FanDuel), so scoping the rule to the group dropped pitcher walks entirely.
    // Alt ladders mix books by rung (Bovada posts the whole numbers, FanDuel the
    // half points), so the same rule dropped every whole number line. Scope the
    // rule to what is actually one market.
    // ALT_TEAM_TOTALS_20260906: a team-total group is a ladder too. The feed
    // posts the main number at one book and the alternate rungs at another
    // (DraftKings prices Braves 4.5, FanDuel prices 2.5 through 11.5), so the
    // one-book rule threw the main line away and left the tab showing whichever
    // rung happened to come first. Merge the rungs instead, exactly as the alt
    // spread and alt total ladders already do.
    // CONTEST_MARKETS_ONLY_20260917 (Nima): in Contest Mode (?contest=...) the book shows only what the
    // contest accepts: moneyline, run line, total (Game Lines), team totals and First 5 (moneyline, run line,
    // total). Alt lines, alt totals, player props, 1st inning, halves and periods are removed before anything renders.
    var CONTEST_MODE = (function () { try { return !!new URLSearchParams(window.location.search).get('contest'); } catch (e) { return false; } })();
    // CONTEST_POSTED_LINES_ONLY_20260917: inside the allowed groups, keep only lines the book
    // actually posts (the board's bookmakers). The First 5 group carries alternate F5 run lines and
    // totals and one team total ladder carried a second book's rung; the server refuses those, so
    // they are not offered on the contest page at all.
    function postedKey(mt, sel, line) {
        // A moneyline has no number (the page normalises it to 0, the book omits it).
        var noLine = /(^|_)h2h$/.test(String(mt)) || line == null || line === '';
        return String(mt) + '|' + String(sel || '').toLowerCase() + '|' + (noLine ? '' : Number(line));
    }
    function contestOnly(g, raw) {
        if (!CONTEST_MODE || !g || !g.groups) return g;
        var posted = {};
        ((raw && raw.bookmakers) || []).forEach(function (b) {
            ((b && b.markets) || []).forEach(function (m) {
                ((m && m.outcomes) || []).forEach(function (o) {
                    var sel = m.key === 'team_totals' || /team_totals$/.test(m.key) ? (o.description + ' ' + o.name) : o.name;
                    posted[postedKey(m.key, sel, o.point)] = 1;
                });
            });
        });
        Object.keys(g.groups).forEach(function (k) {
            if (!LINE_GROUPS[k] && !isTeamTotalKey(k) && k !== 'first_5') { delete g.groups[k]; return; }
            var grp = g.groups[k];
            if (!grp || !Array.isArray(grp.items)) return;
            grp.items = grp.items.filter(function (i) { return posted[postedKey(i.marketType, i.selection, i.line)] === 1; });
            if (!grp.items.length) delete g.groups[k];
        });
        return g;
    }
    function isTeamTotalKey(key) { return /team[_ -]?totals?$/.test(String(key || '')); }
    function scopeBooks(key, items) {
        if (key === 'alt_spreads' || key === 'alt_totals' || isTeamTotalKey(key)) return mergeLadder(items);
        var buckets = {}, order = [];
        items.forEach(function (i) {
            var k = i.marketType || key;
            if (!buckets[k]) { buckets[k] = []; order.push(k); }
            buckets[k].push(i);
        });
        var out = [], books = {};
        order.forEach(function (k) {
            var one = singleBook(buckets[k]);
            if (one.book) books[one.book] = 1;
            out = out.concat(one.items);
        });
        return { book: onlyBook(books), items: out };
    }
    // Rungs from different books may share a ladder, but a side and line may
    // never carry two prices. When both books post the same rung, the book that
    // prices more of this ladder wins. The monotonicity pass below still throws
    // out any rung the merge leaves incoherent.
    function mergeLadder(items) {
        var count = {};
        items.forEach(function (i) { var b = i.book || '(unknown)'; count[b] = (count[b] || 0) + 1; });
        var at = {}, out = [], books = {};
        items.forEach(function (i) {
            var k = String(i.selection) + '|' + i.line;
            if (at[k] == null) { at[k] = out.length; out.push(i); return; }
            var cur = out[at[k]];
            if ((count[i.book || '(unknown)'] || 0) > (count[cur.book || '(unknown)'] || 0)) out[at[k]] = i;
        });
        out.forEach(function (i) { if (i.book) books[i.book] = 1; });
        return { book: onlyBook(books), items: out };
    }
    // A group header names a book only when every price in it came from that
    // book. Mixed groups name the book on the pick itself instead.
    function onlyBook(books) {
        var names = Object.keys(books);
        return names.length === 1 ? names[0] : null;
    }
    // A harder rung may never pay less than an easier one. Drop the rungs that
    // break the ladder instead of "fixing" a price.
    function monotonic(items, harderIsLowerLine) {
        var out = items.slice().sort(function (a, b) { return a.line - b.line; });
        if (harderIsLowerLine) out.reverse();   // walk easiest -> hardest
        var kept = [], lastProb = null;
        out.forEach(function (i) {
            var p = impliedProb(i.odds);
            if (p == null) return;
            if (lastProb != null && p > lastProb + 0.0001) return; // harder yet likelier: drop
            lastProb = p; kept.push(i);
        });
        return kept.sort(function (a, b) { return a.line - b.line; });
    }

    // ---- feed normalisation -------------------------------------------------
    function readMain(g) {
        var bk = (g.bookmakers || [])[0];
        if (!bk || !bk.markets) return null;
        var pick = function (k) {
            var m = null;
            bk.markets.forEach(function (x) { if (x && x.key === k) m = x; });
            if (!m || !m.outcomes) return null;
            var list = m.outcomes.map(function (o) {
                return { selection: o.name, line: o.point == null ? null : num(o.point), odds: num(o.price) };
            }).filter(function (o) { return o.odds != null && o.odds > -100000; });
            return list.length ? list : null;
        };
        var main = { book: bk.title || bk.key || null, spread: pick('spreads'), h2h: pick('h2h'), total: pick('totals') };
        return (main.spread || main.h2h || main.total) ? main : null;
    }
    /* PROPS_LAZY_20260911. One pipeline, two callers.
     *
     * Player props no longer arrive inside the board response: the board ships
     * the group with total_items and an empty items array, and the full set is
     * fetched per game from /api/games/board/:sportKey/props/:gameId when the
     * user opens the Player Props tab. Measured 2026-09-11, the inline props
     * were 7,584,126 of the MLB board's 8,738,352 bytes (86.8%, 9,572 items)
     * while the collapsed card renders four rows.
     *
     * Those lazily fetched items MUST go through exactly the same normalize,
     * filter and book-scoping pipeline the board items went through, or the
     * panel would show different markets, different prices or a different book
     * than it did before. So that pipeline lives here, is called by readGroups
     * for the board and by loadProps for the endpoint, and is never duplicated.
     */
    /* SECOND_HALF_STRICT_20260912. The 2nd Half tab is a filter, so what
     * reaches it is decided by the feed's own period metadata and nothing
     * else: an item belongs only when its market_type is one of these exact
     * keys. Sitting in the group, a label, or a pattern on the name is not
     * enough, and a missing or unknown type fails closed. While the tab is
     * selected the whole board is scoped to it (see scopedCat): only games
     * with a real 2H price, the tally counts only 2H prices, and a card's
     * market count and expanded panel show only its 2H markets. */
    var STRICT_CATS = {
        second_half: { second_half_h2h: 1, second_half_spreads: 1, second_half_totals: 1 },
        // FIRST_3_7_INNINGS_20261006: FanDuel First 3 / First 7 innings. Same
        // fail closed rule: only the exact segment market types belong, so an
        // F5 or full game price can never be shown or submitted as F3 / F7.
        first_3: { f3_h2h: 1, f3_spreads: 1, f3_totals: 1 },
        first_7: { f7_h2h: 1, f7_spreads: 1, f7_totals: 1 }
    };
    /* The F3 / F7 result is THREE WAY (Tie is a real outcome, a club pick loses
     * on a tie), so its column says Result, never Moneyline, and every chip
     * carries the feed's own label ("First 3 Innings Result: Tie"). */
    var INNING_CATS = { first_3: 1, first_7: 1 };
    function strictItems(key, items) {
        var allow = STRICT_CATS[key];
        if (!allow) return items;
        return items.filter(function (i) { return allow[String(i.marketType || '')] === 1; });
    }
    function mapGroupItems(grp, sport) {
        var items = (grp.items || []).map(function (i) {
                return {
                    selection: i.selection != null ? i.selection : i.selection_label,
                    label: i.selection_label || i.selection,
                    line: num(i.line),
                    odds: num(i.odds),
                    book: i.book_title || null,
                    side: i.side || null,
                    player: i.player_name || null,
                    playerTeam: i.player_team || null,
                    propLabel: i.prop_label || null,
                    // FOOTBALL_PROPS_20260909: football props arrive already
                    // filed under a category (Passing / Rushing / Receiving /
                    // Touchdowns / Kicking / Defense). MLB carries none, so the
                    // panel falls back to chipping by market there.
                    propGroup: i.prop_group || null,
                    propGroupLabel: i.prop_group_label || null,
                    marketType: i.market_type || i.market_key || grp.key,
                    // ALT_TEAM_TOTALS_COVERAGE_20260907: which rung is the main
                    // number is the backend's answer now, not a guess made here.
                    mainLine: i.is_main_line === true,
                    displayOnly: i.display_only === true,
                    pickable: i.pickable !== false
                };
            }).filter(function (i) {
                if (i.displayOnly || !i.pickable) return false;
                // A moneyline has no line, so requiring one dropped every
                // moneyline-only market: 62 of 80 NCAAF games were losing their
                // Second Half group outright because it held nothing else.
                var needsLine = !/(^|_)h2h$/.test(String(i.marketType || ''));
                var oddsOkHere = grp.key === 'player_props' ? validPropOdds(i.odds) : validOdds(i.odds);
                if (!i.selection || !oddsOkHere) return false;
                if (needsLine && !validLine(i.line)) return false;
                // MLB team totals below 2.5 are unit-farming lines, not markets.
                if (/team_totals/.test(grp.key) && sport === 'MLB' && Math.abs(i.line) < 2.5) return false;
                return true;
            });
        items = strictItems(grp.key, items);
        if (!items.length) return null;
        var one = scopeBooks(grp.key, items);
        return { key: grp.key, label: grp.label || grp.key, book: one.book, items: one.items };
    }

    function readGroups(g, sport) {
        var out = {};
        (g.market_groups || []).forEach(function (grp) {
            if (!grp || !grp.key) return;
            var built = mapGroupItems(grp, sport);
            // PROPS_LAZY_20260911. A group the board deliberately sent empty is
            // still a real group: total_items says how many prices are waiting
            // behind the endpoint. Keeping the shell is what makes the tab
            // appear, keeps the game on the slate when props are its only
            // market, and gives loadProps somewhere to put the result. Without
            // total_items this behaves exactly as before, so a board that still
            // inlines its props needs no client change and rollback is free.
            var totalItems = Number(grp.total_items);
            if (!isFinite(totalItems) || totalItems < 0) totalItems = built ? built.items.length : 0;
            if (grp.key === 'player_props' && PROPS_MODE === 'lazy') {
                /* The inlined prices are DROPPED, not deferred and not cached:
                 * `items` is empty and nothing in the lazy path ever reads what
                 * the board sent. inlineItemsSeen records only how many arrived,
                 * for verification and for the parity comparison, and no render
                 * path reads it. That is what makes "no hidden fallback to
                 * inline props" checkable rather than asserted. */
                out[grp.key] = {
                    key: grp.key,
                    label: grp.label || grp.key,
                    book: null,
                    items: [],
                    totalItems: Math.max(totalItems, built ? built.items.length : 0),
                    inlineItemsSeen: built ? built.items.length : 0,
                    lazy: true
                };
                return;
            }
            if (!built) {
                if (grp.key !== 'player_props' || totalItems <= 0) return;
                out[grp.key] = {
                    key: grp.key,
                    label: grp.label || grp.key,
                    book: null,
                    items: [],
                    totalItems: totalItems,
                    lazy: true
                };
                return;
            }
            built.totalItems = Math.max(totalItems, built.items.length);
            built.lazy = grp.key === 'player_props' && built.totalItems > built.items.length;
            out[grp.key] = built;
        });
        // Ladders get the monotonicity pass, bucketed per side.
        ['alt_spreads', 'alt_totals'].forEach(function (k) {
            var grp = out[k];
            if (!grp) return;
            var buckets = {};
            grp.items.forEach(function (i) {
                var side = k === 'alt_totals'
                    ? (String(i.selection).toLowerCase() === 'under' ? 'Under' : 'Over')
                    : i.selection;
                (buckets[side] = buckets[side] || []).push(i);
            });
            var kept = [];
            Object.keys(buckets).forEach(function (side) {
                // spreads: a LOWER line is harder. totals: Over harder as the line rises,
                // Under harder as it falls.
                var harderIsLower = (k === 'alt_spreads') ? true : (side === 'Under');
                kept = kept.concat(monotonic(buckets[side], harderIsLower));
            });
            grp.items = kept;
            if (!kept.length) delete out[k];
        });
        return out;
    }
    /* PROPS_LAZY_20260911. Fetch one game's player props on demand.
     *
     * The endpoint answers HTTP 200 for every ordinary outcome and carries the
     * reason in `status`, so a cache miss is never a mystery 5xx for the user:
     *   ok                   -> render
     *   no_props_for_game    -> "no props" (final, no retry offered)
     *   game_already_started  }
     *   game_not_on_board     } -> final, the card is stale; refresh the board
     *   board_not_cached      }
     *   board_cache_expired   } -> retryable; warm_with names the board URL,
     *                             and the board request is the one this page
     *                             already makes, so the retry is real work
     *                             rather than a hopeful second attempt.
     * A non-2xx or an unparseable body is the only thing treated as an error.
     */
    function propsApi() {
        // No local fallback on purpose. If props-state.js failed to load, the
        // panel must say so loudly rather than quietly inventing a second,
        // untested copy of the state machine.
        return (typeof window !== 'undefined' && window.TMRPropsState) || null;
    }

    function storeProps(g, viewObj, patch) {
        var prev = state.props[g.id] || {};
        var next = { state: viewObj.state, message: viewObj.message, retryable: viewObj.retryable,
            reason: viewObj.reason, warmWith: viewObj.warmWith || null,
            attempts: prev.attempts || 0, items: prev.items || null, book: prev.book || null };
        if (patch) { for (var k in patch) { if (Object.prototype.hasOwnProperty.call(patch, k)) next[k] = patch[k]; } }
        state.props[g.id] = next;
        var grp = g.groups && g.groups.player_props;
        if (grp && next.state === 'ok' && next.items) {
            grp.items = next.items;
            grp.book = next.book;
            grp.lazy = false;
            grp.totalItems = Math.max(grp.totalItems || 0, next.items.length);
        }
        return next;
    }

    /* PROPS_LAZY_20260911 + PROPS_STATE_20260912. Fetch one game's props.
     *
     * Every decision about what happens next lives in TMRPropsState, so this
     * function only performs the request and hands the outcome over. `manual`
     * is true only when the user pressed Try again, which is what separates a
     * designed retry from a loop: render() calls this without `manual`, and
     * shouldFetch() refuses a second automatic attempt.
     *
     * Rule 6: nothing here ever falls back to inline board props. A failure
     * leaves grp.items exactly as it was (empty, once the board stops sending
     * them), so a stale price can never be shown as current.
     */
    function loadProps(g, manual) {
        if (!g || !g.id) return;
        var grp = g.groups && g.groups.player_props;
        if (!grp) return;
        // The board still carried the whole group: nothing to fetch, ever.
        if (!grp.lazy && grp.items.length) return;

        var api = propsApi();
        if (!api) {
            state.props[g.id] = { state: 'error', retryable: false, reason: 'state_module_missing',
                message: 'Player props are unavailable on this page. Refresh to try again.', attempts: 0 };
            return;
        }

        var entry = state.props[g.id];
        if (!api.shouldFetch(entry, !!manual)) {
            // At the cap, replace the retry offer with something honest.
            if (manual && entry && entry.retryable && (entry.attempts || 0) >= api.MAX_ATTEMPTS) {
                storeProps(g, api.exhaustedView(entry));
                render();
            }
            return;
        }

        var attempt = ((entry && entry.attempts) || 0) + 1;
        // No render() here when called from render(): setting the state before
        // the HTML is built is what paints the loading row.
        storeProps(g, api.loadingView(grp.totalItems || 0), { attempts: attempt });
        if (manual) render();

        var sportKey = g.sportKey || sportMeta(state.sport).api;
        var url = API.replace(/\/$/, '') + '/games/board/' + encodeURIComponent(sportKey)
            + '/props/' + encodeURIComponent(g.id);

        var settled = false;
        var timer = setTimeout(function () {
            if (settled) return;
            settled = true;
            finish({ timedOut: true });
        }, PROPS_TIMEOUT_MS);

        function finish(outcome, items, book) {
            clearTimeout(timer);
            var v = api.classify(outcome, items);
            logPropsFetch({
                gameId: g.id,
                sportKey: sportKey,
                attempt: attempt,
                httpStatus: outcome && outcome.httpStatus ? outcome.httpStatus : null,
                endpointStatus: outcome && outcome.body && outcome.body.status ? outcome.body.status : null,
                timedOut: !!(outcome && outcome.timedOut),
                networkError: !!(outcome && outcome.networkError),
                renderedItems: items ? items.length : 0,
                state: v.state,
                reason: v.reason
            });
            storeProps(g, v, v.state === 'ok' ? { items: items, book: book } : null);
            render();
        }

        /* PROPS_WARM_20261001. board_not_cached / board_cache_expired mean the
         * API's board cache for this sport was dropped (it holds 4 sports and
         * evicts after 10 minutes), NOT that props are coming. Before this the
         * panel printed "still loading" and its Try again re-asked the props
         * endpoint only, which can never warm the cache, so the panel stayed
         * stuck until some other visitor happened to load the same board.
         * Now the panel does what the endpoint asks: it requests the board
         * named in warm_with (the same request this page makes on load), then
         * asks for the props once more. If they are still missing after that,
         * classify() turns it into a retryable fault, never a loading line. */
        function requestProps(warmed) {
            PROPS_FETCH_COUNT += 1;
            logPropsFetch({ gameId: g.id, sportKey: sportKey, attempt: attempt, warmed: warmed, requested: url.slice(url.indexOf('/games/board/')) });
            fetch(url, { cache: 'no-store' })
                .then(function (r) {
                    return r.text().then(function (text) {
                        var body = null;
                        try { body = JSON.parse(text); } catch (e) { body = null; }
                        return { ok: r.ok, httpStatus: r.status, body: body, warmed: warmed };
                    });
                })
                .then(function (outcome) {
                    if (settled) return;
                    var st = outcome.body && outcome.body.status;
                    if (!warmed && (st === 'board_not_cached' || st === 'board_cache_expired')) {
                        warmBoard(outcome.body.warm_with);
                        return;
                    }
                    settled = true;
                    var items = null, book = null;
                    if (outcome.body && outcome.body.status === 'ok') {
                        var built = mapGroupItems({
                            key: 'player_props',
                            label: (outcome.body.group && outcome.body.group.label) || 'Player Props',
                            items: (outcome.body.group && outcome.body.group.items) || []
                        }, state.sport);
                        items = built ? built.items : [];
                        book = built ? built.book : null;
                    }
                    finish(outcome, items, book);
                })
                .catch(function () {
                    if (settled) return;
                    settled = true;
                    finish({ networkError: true });
                });
        }

        function warmBoard(warmWith) {
            // A cold board build takes 5-22s, so the warm gets its own budget
            // rather than eating the props timeout.
            clearTimeout(timer);
            timer = setTimeout(function () {
                if (settled) return;
                settled = true;
                finish({ timedOut: true });
            }, PROPS_WARM_TIMEOUT_MS);
            logPropsFetch({ gameId: g.id, sportKey: sportKey, attempt: attempt, warming: true });
            // warm_with is the server's own board path ("/api/games/board/x");
            // the sport key is the fallback if a server ever omits it.
            var path = (typeof warmWith === 'string' && /^\/api\/games\/board\/[^?#]+$/.test(warmWith))
                ? warmWith.replace(/^\/api/, '')
                : '/games/board/' + encodeURIComponent(sportKey);
            // `warm` keeps this off tmr-board-dedupe.js's 15s memo: a memoised
            // board answers from the browser and warms nothing on the server.
            fetch(API.replace(/\/$/, '') + path + '?limit=' + BOARD_LIMIT + '&warm=' + Date.now(), { cache: 'no-store' })
                .then(function (r) {
                    return r.text().then(function (text) {
                        var d = null;
                        try { d = JSON.parse(text); } catch (e) { d = null; }
                        logPropsFetch({ gameId: g.id, sportKey: sportKey, attempt: attempt, warmHttp: r.status,
                            warmCache: d && d.diagnostics ? d.diagnostics.cache_status || null : null,
                            warmGames: d && d.games ? d.games.length : null });
                    });
                })
                .catch(function () { logPropsFetch({ gameId: g.id, sportKey: sportKey, attempt: attempt, warmHttp: 0 }); })
                .then(function () { if (!settled) requestProps(true); });
        }

        requestProps(false);
    }

    function normalise(g, sport) {
        return {
            id: g.id,
            sportKey: g.sport_key,
            away: g.away_team,
            home: g.home_team,
            when: g.commence_time,
            started: !Number.isFinite(Date.parse(g.commence_time)) || started(g.commence_time) ||
                g.completed===true || /^(final|postponed|canceled|cancelled|in.progress|live)$/i.test(g.status||''),
            main: readMain(g),
            groups: readGroups(g, sport),
            raw: g
        };
    }

    // ---- data --------------------------------------------------------------
    function sportMeta(key) {
        for (var i = 0; i < SPORTS.length; i++) if (SPORTS[i].key === key) return SPORTS[i];
        return SPORTS[0];
    }
    function load(sportKey, fallback) {
        var meta = sportMeta(sportKey);
        // DEFAULT_SPORT_FALLBACK_20261102: only the automatic first load passes
        // a fallback list. A visitor who picks a sport (rail or ?sport=) always
        // gets that sport, empty or not.
        fallback = Array.isArray(fallback) ? fallback : null;
        var id = ++state.reqId;
        state.sport = sportKey; state.cat = 'game_lines'; state.loading = true; state.error = null; state.games = [];
        // PROPS_LAZY_20260911: prop loads are per game and per slate. A new
        // sport means new game ids, so stale entries could never be read, and
        // leaving them would grow unbounded across a long session.
        state.props = {};
        state.live = { games: [], loading: !!LIVE_SPORTS[sportKey], error: null, at: null, reqId: state.live.reqId };
        state.starters = { games: [], hands: state.starters.hands, at: null, reqId: state.starters.reqId, timer: state.starters.timer };
        render();
        loadLive(sportKey);
        startLivePolling(sportKey);
        loadStarters(sportKey);
        startStartersPolling(sportKey);
        /* BOARD_TRANSIENT_RETRY_20260912. A deploy or an out-of-memory restart
         * takes the single API instance away for about a minute and a half
         * (measured 2026-09-11: deploy started 23:44:01Z, first request served
         * 23:45:47Z). Before this, any board request landing in that window
         * ended at a terminal error and the page stayed broken until the user
         * reloaded it by hand.
         *
         * THREE attempts in total: now, then +1.5s, then +4s. After that it
         * stops and says so. Deliberately not a polling loop: a fixed, tiny
         * number of attempts, only ever for a request that failed, each one
         * scheduled from the previous failure rather than on an interval, and
         * the whole chain abandoned the moment the user switches sport
         * (state.reqId).
         *
         * Each attempt also carries its own 10s abort. A restart that refuses
         * the connection rejects immediately, but one that accepts and then
         * hangs would otherwise sit on "Loading" for ever with no retry and no
         * error; the abort turns that into an ordinary failed attempt.
         *
         * Verified live 2026-09-12 against the real page:
         *   fail 1 then succeed  -> 2 requests, board renders
         *   fail 2 then succeed  -> 3 requests, board renders
         *   all attempts fail    -> exactly 3 requests, then the error, no loop
         * Note the observed gaps run longer than the configured delays (2.3s
         * and 4.8s against 1.5s and 4s) because this page's main thread is busy
         * rendering a large slate. That is why an earlier read of this as
         * "the retry chain dies" was wrong: the second retry was still pending,
         * not cancelled. */
        var BOARD_RETRY_DELAYS = [1500, 4000];
        var BOARD_ATTEMPT_TIMEOUT_MS = 10000;

        function boardRetry(tryIndex) {
            if (tryIndex >= BOARD_RETRY_DELAYS.length) return false;
            setTimeout(function () {
                if (id !== state.reqId) return;
                attemptBoard(tryIndex + 1);
            }, BOARD_RETRY_DELAYS[tryIndex]);
            return true;
        }

        function boardFailed() {
            /* PHASE5_20261215: on automatic initial load, if the default sport's odds feed is
               unavailable/stale, fall back to the next active in-season sport instead of dead-ending. */
            if (fallback && fallback.length) {
                load(fallback[0], fallback.slice(1));
                return;
            }
            state.loading = false;
            state.error = 'The odds feed is temporarily unavailable. Refresh to try again.';
            render();
        }

        function attemptBoard(tryIndex) {
            var settled = false;
            var ctrl = null;
            try { ctrl = typeof AbortController === 'function' ? new AbortController() : null; } catch (e) { ctrl = null; }
            var timer = setTimeout(function () {
                if (settled) return;
                settled = true;
                if (ctrl) { try { ctrl.abort(); } catch (e) {} }
                if (id !== state.reqId) return;
                if (!boardRetry(tryIndex)) boardFailed();
            }, BOARD_ATTEMPT_TIMEOUT_MS);

            var init = { cache: 'no-store' };
            if (ctrl) init.signal = ctrl.signal;

            fetch(API.replace(/\/$/, '') + '/games/board/' + encodeURIComponent(meta.api) + '?limit=' + BOARD_LIMIT, init)
                .then(function (r) { return r.ok ? r.json() : null; })
                .then(function (d) {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timer);
                    if (id !== state.reqId) return;
                    // A response that carried no board (a 5xx, or a body that
                    // would not parse) is a transient condition too, so it
                    // retries on the same schedule rather than rendering a
                    // permanently empty slate.
                    if (!d) {
                        if (!boardRetry(tryIndex)) boardFailed();
                        return;
                    }
                    if (!Array.isArray(d.games)) {
                        if (!boardRetry(tryIndex)) boardFailed();
                        return;
                    }
                    var games = d.games;
                    var built = games.map(function (g) { return contestOnly(normalise(g, sportKey), g); })
                        .filter(function (g) { return !g.started && (g.main || Object.keys(g.groups).length); });
                    /* BOARD_STALE_SHOWN_20261218 (Nima: "odds feed is down, happening
                     * too much"). stale: true only means the API answered from its
                     * provider cache while a refresh runs behind it; the board is
                     * complete and at most a few minutes old. Refusing it (added
                     * 2026-12-15) sent about 29% of NFL board answers into the retry
                     * chain and, when all three landed stale, to "The odds feed is
                     * temporarily unavailable" with the feed healthy (measured
                     * 2026-12-18: 270 stale of 933 NFL board builds in 13 h, zero 5xx).
                     * A stale board WITH games is now shown. Display only: a pick
                     * is priced server side at submission, never from this board.
                     * A stale board with no games still retries while tries remain. */
                    if (d.stale === true && !built.length && boardRetry(tryIndex)) return;
                    state.games = built;
                    // A later attempt succeeding must leave no trace of the
                    // earlier failures: no stale error, no stuck spinner, and
                    // the lazy props path works from here exactly as it does on
                    // a first-try load.
                    // DEFAULT_SPORT_FALLBACK_20261102: the page opened on MLB all
                    // year, so out of season every visitor landed on "No
                    // upcoming MLB games" with NBA/NHL/NFL boards full. On the
                    // automatic first load only, an empty slate moves on to the
                    // next sport that has games.
                    if (!state.games.length && fallback && fallback.length) {
                        load(fallback[0], fallback.slice(1));
                        return;
                    }
                    state.loading = false;
                    state.error = null;
                    render();
                })
                .catch(function () {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timer);
                    if (id !== state.reqId) return;
                    if (!boardRetry(tryIndex)) boardFailed();
                });
        }
        attemptBoard(0);
    }

    /* ========================================================================
     * SECOND_HALF_20260905 — the halftime board.
     *
     * TMR does not offer live betting and this does not change that. A second
     * half is the one market that cannot exist before kickoff: it is priced at
     * the halftime break and it settles on the half nobody has played yet.
     *
     * The rules this surface holds to:
     *   - only SECOND-HALF markets ever appear here. The backend endpoint
     *     serves nothing else, so a live full-game price cannot reach the page.
     *   - whether a game is at halftime is decided server side against the live
     *     scoreboard. Nothing on this page can assert it.
     *   - a game drops off this board the moment the second half kicks off, so
     *     entry closes on its own without anyone having to remember to close it.
     * ===================================================================== */
    var LIVE_SPORTS = { NFL: 1, NCAAF: 1, NBA: 1, NCAAB: 1, WNBA: 1 };
    var LIVE_REFRESH_MS = 30000;

    // A live second-half moneyline on a game already decided is a real price
    // (-2500 on a three-touchdown lead is what the book is actually posting).
    // The -500 floor exists for ALTERNATE ladders, where a short price is a
    // symptom of a bad rung; applying it here would hide the market instead.
    function validLiveOdds(o) {
        var n = num(o);
        if (n == null) return false;
        if (n > -100 && n < 100) return false;
        if (Math.abs(n) > 20000) return false;
        return true;
    }

    function normaliseLive(g) {
        var grp = (g.market_groups || [])[0];
        var items = ((grp && grp.items) || []).map(function (i) {
            return {
                selection: i.selection != null ? i.selection : i.selection_label,
                label: i.selection_label || i.selection,
                line: num(i.line),
                odds: num(i.odds),
                book: i.book_title || null,
                side: i.side || null,
                marketType: i.market_type || i.market_key
            };
        }).filter(function (i) {
            if (!i.selection || !validLiveOdds(i.odds)) return false;
            // A moneyline has no line; everything else must carry one.
            if (!/(^|_)h2h$/.test(String(i.marketType)) && !validLine(i.line)) return false;
            return true;
        });
        items = strictItems('second_half', items);
        return {
            id: g.id,
            sportKey: g.sport_key,
            away: g.away_team,
            home: g.home_team,
            when: g.commence_time,
            live: g.live || {},
            secondHalfOpen: g.second_half_open === true,
            main: null,
            groups: items.length
                ? { second_half: { key: 'second_half', label: 'Second Half', book: (items[0] || {}).book, items: items } }
                : {},
            raw: { bookmakers: g.bookmakers || [] }
        };
    }

    function loadLive(sportKey) {
        var meta = sportMeta(sportKey);
        if (!LIVE_SPORTS[sportKey]) {
            state.live = { games: [], loading: false, error: null, at: null, reqId: state.live.reqId };
            return;
        }
        var id = ++state.live.reqId;
        state.live.loading = state.live.games.length === 0;
        fetch(API.replace(/\/$/, '') + '/games/live/' + encodeURIComponent(meta.api), { cache: 'no-store' })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (d) {
                if (id !== state.live.reqId || state.sport !== sportKey) return;
                var games = ((d && d.games) || [])
                    .filter(function (g) { return g && g.second_half_open; })
                    .map(normaliseLive)
                    .filter(function (g) { return Object.keys(g.groups).length > 0; });
                var had = state.live.games.length;
                state.live = { games: games, loading: false, error: null, at: Date.now(), reqId: id };
                if (games.length && !had) {
                    announce(games.length + ' game' + (games.length === 1 ? ' is' : 's are') +
                        ' at halftime. Second-half lines are open.');
                }
                render();
            })
            .catch(function () {
                if (id !== state.live.reqId) return;
                state.live.loading = false;
                render();
            });
    }

    function startLivePolling(sportKey) {
        if (state.liveTimer) { clearInterval(state.liveTimer); state.liveTimer = null; }
        if (!LIVE_SPORTS[sportKey]) return;
        state.liveTimer = setInterval(function () { loadLive(sportKey); }, LIVE_REFRESH_MS);
    }


    /* ---- MLB starting pitchers ---------------------------------------------
       MLB_STARTERS_20260907. A baseball price is read against who is throwing,
       and the row named the two clubs and nothing else. The pitcher comes from
       the SAME MLB feed the simulator already uses (statsapi schedule,
       hydrate=probablePitcher) plus one batched people lookup for the throwing
       hand, so no new data source enters the site. It is matched by CLUB PAIR
       AND FIRST PITCH, never by club alone, so a doubleheader or the next game
       of a series cannot put the wrong arm on a card, and a game the feed has no
       arm for reads "Starter TBD" rather than leaving a gap. MLB only: every
       other board keeps the untouched one-line name cell. */
    var MLB_STATS = 'https://statsapi.mlb.com/api/v1';
    var STARTERS_REFRESH_MS = 300000;           // probables move; re-read every 5 min
    var STARTERS_WINDOW_MS = 8 * 3600 * 1000;   // board time may drift from the feed
    function mlbKey(name) {
        var s = String(name == null ? '' : name).toLowerCase();
        if (s.normalize) s = s.normalize('NFD');
        return s.replace(/[^a-z0-9]/g, '');
    }
    function mlbDay(offset) {
        var d = new Date(Date.now() + offset * 86400000);
        var m = String(d.getMonth() + 1), day = String(d.getDate());
        return d.getFullYear() + '-' + (m.length < 2 ? '0' + m : m) + '-' + (day.length < 2 ? '0' + day : day);
    }
    function loadStarters(sportKey) {
        if (sportKey !== 'MLB') return;
        var id = ++state.starters.reqId;
        var url = MLB_STATS + '/schedule?sportId=1&startDate=' + mlbDay(-1) + '&endDate=' + mlbDay(5) +
            '&hydrate=' + encodeURIComponent('probablePitcher');
        fetch(url, { cache: 'no-store' })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (d) {
                if (id !== state.starters.reqId || state.sport !== 'MLB') return;
                var list = [];
                ((d && d.dates) || []).forEach(function (dt) {
                    (dt.games || []).forEach(function (g) {
                        var t = g.teams || {};
                        var away = (t.away && t.away.team) || {}, home = (t.home && t.home.team) || {};
                        if (!away.name || !home.name) return;
                        list.push({
                            away: mlbKey(away.name), home: mlbKey(home.name),
                            at: Date.parse(g.gameDate),
                            pp: {
                                away: (t.away && t.away.probablePitcher) || null,
                                home: (t.home && t.home.probablePitcher) || null
                            }
                        });
                    });
                });
                state.starters.games = list;
                state.starters.at = Date.now();
                render();
                loadPitchHands(list);
            })
            .catch(function () { /* the board is complete without it; rows read TBD */ });
    }
    function loadPitchHands(list) {
        var want = [];
        list.forEach(function (g) {
            ['away', 'home'].forEach(function (side) {
                var p = g.pp[side];
                if (p && p.id && state.starters.hands[p.id] === undefined && want.indexOf(p.id) < 0) want.push(p.id);
            });
        });
        if (!want.length) return;
        fetch(MLB_STATS + '/people?personIds=' + want.join(',') + '&fields=people,id,pitchHand,code', { cache: 'no-store' })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (d) {
                var got = (d && d.people) || [];
                if (!got.length) return;
                got.forEach(function (p) { state.starters.hands[p.id] = (p.pitchHand && p.pitchHand.code) || null; });
                if (state.sport === 'MLB') render();
            })
            .catch(function () { /* the name still shows, only the hand is missing */ });
    }
    function startStartersPolling(sportKey) {
        if (state.starters.timer) { clearInterval(state.starters.timer); state.starters.timer = null; }
        if (sportKey !== 'MLB') return;
        state.starters.timer = setInterval(function () { loadStarters(sportKey); }, STARTERS_REFRESH_MS);
    }
    /* The board game and the feed game have to be the SAME game: the same two
       clubs and a first pitch inside the window. Nearest start wins, which is
       what settles a doubleheader. */
    function startersFor(g) {
        var away = mlbKey(g.away), home = mlbKey(g.home), when = Date.parse(g.when);
        if (!away || !home || !isFinite(when)) return null;
        var best = null, bestGap = Infinity;
        for (var i = 0; i < state.starters.games.length; i++) {
            var f = state.starters.games[i];
            if (f.away !== away || f.home !== home) continue;
            var gap = Math.abs(f.at - when);
            if (!isFinite(gap) || gap > STARTERS_WINDOW_MS) continue;
            if (gap < bestGap) { bestGap = gap; best = f; }
        }
        return best;
    }
    function starterHtml(g, isAway) {
        if (state.sport !== 'MLB') return '';
        var f = startersFor(g);
        var p = f && f.pp[isAway ? 'away' : 'home'];
        if (!p || !p.fullName) return '<span class="sbn-sp is-tbd">Starter TBD</span>';
        var hand = p.id != null ? state.starters.hands[p.id] : null;
        // The hand is its own cell and never shrinks: on a phone the column is
        // narrow enough to clip the name, and a clipped "RHP" is the half worth
        // keeping.
        return '<span class="sbn-sp"><span class="sbn-spname">' + esc(p.fullName) + '</span>' +
            (hand === 'R' || hand === 'L' ? '<i>' + hand + 'HP</i>' : '') + '</span>';
    }
    /* The name cell. MLB stacks the starter under the club; every other board
       gets exactly the markup it had. */
    function tnameCell(g, team, isAway) {
        var sp = starterHtml(g, isAway);
        if (!sp) return '<span class="sbn-tname">' + crest(team) + '<b>' + esc(team) + '</b></span>';
        return '<span class="sbn-tname sbn-tname--sp">' + crest(team) +
            '<span class="sbn-tstack"><b>' + esc(team) + '</b>' + sp + '</span></span>';
    }

    // ---- pick slip ----------------------------------------------------------
    function pickKey(p) { return [p.gameId, p.marketType, p.selection, p.line == null ? '' : p.line].join('|'); }
    function findPick(k) { for (var i = 0; i < state.picks.length; i++) if (state.picks[i].key === k) return i; return -1; }
    function togglePick(p) {
        if (state.submitting) return;
        // A new selection is the user moving on from whatever the last submit
        // said, so the failure message goes with it.
        state.subError = '';
        p.key = pickKey(p);
        var i = findPick(p.key);
        if (i >= 0) { state.picks.splice(i, 1); }
        else {
            if (state.picks.length >= 12) { announce('The slip holds 12 picks. Remove one first.'); return; }
            p.units = 1;
            state.picks.push(p);
        }
        syncChips();
        paintSlip();
    }
    function announce(msg) {
        var live = el('sbnLive'); if (live) live.textContent = msg;
    }
    function stakeFor(p) {
        var dec = p.odds > 0 ? p.odds / 100 : 100 / Math.abs(p.odds);
        return state.stakeMode === 'to_win'
            ? { risk: p.units / dec, win: p.units }
            : { risk: p.units, win: p.units * dec };
    }

    // ---- submission ---------------------------------------------------------
    /* SUBMIT_CONFIRMATION_20260907
       A submit the API confirmed has to be unmistakable. Three things fire
       together, and only once every confirmation is in:
         - the success panel at the top of the slip, naming the picks,
         - the toast at the top of the screen,
         - the live region, for a screen reader.
       Nothing here runs on an optimistic assumption: the panel is built from
       the responses, with the count the responses actually gave. */
    var TOAST_MS = 4200;      // the small banner
    var CONFIRM_MS = 6500;    // the slip panel, inside the 5-8s asked for
    var toastTimer = null;
    function toastEl() {
        var t = document.getElementById('sbnToast');
        if (!t) {
            t = document.createElement('div');
            t.id = 'sbnToast';
            t.className = 'sbn-toast';
            t.setAttribute('role', 'status');
            document.body.appendChild(t);
        }
        // The board is mounted inside the production page, whose header opens a
        // stacking context. Same reason the drawer is reparented: at the body
        // the z-index means what it says.
        if (t.parentNode !== document.body) document.body.appendChild(t);
        return t;
    }
    function toast(msg, kind) {
        var t = toastEl();
        t.className = 'sbn-toast is-' + (kind || 'ok');
        t.innerHTML = '<span class="sbn-toast-ico" aria-hidden="true">' + (kind === 'bad' ? '!' : '✓') + '</span>' +
            '<span class="sbn-toast-msg">' + esc(msg) + '</span>';
        void t.offsetWidth;   // restart the entry animation if one is already up
        t.classList.add('is-on');
        // On a phone the slip is a full-height overlay whose top edge is where
        // the toast sits, so the panel would open underneath it. The flag lets
        // the CSS hold the panel below the toast for as long as one is up, and
        // release it the moment the toast goes.
        document.documentElement.classList.add('sbn-toasting');
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
            t.classList.remove('is-on');
            document.documentElement.classList.remove('sbn-toasting');
            toastTimer = null;
        }, TOAST_MS);
    }
    function clearConfirm() {
        if (state.confirmTimer) { clearTimeout(state.confirmTimer); state.confirmTimer = null; }
        state.confirm = null;
    }
    function showConfirm(items, failed) {
        clearConfirm();
        state.confirm = { items: items, failed: failed };
        state.confirmTimer = setTimeout(function () {
            state.confirmTimer = null; state.confirm = null; paintSlip();
        }, CONFIRM_MS);
    }
    function seed() {
        try { if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID(); } catch (_) {}
        return 'sbn-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    }
    function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(16); }
    function payloadFor(p) {
        var st = stakeFor(p);
        var round = function (n) { return Math.round(n * 100) / 100; };
        var body = {
            game_id: p.gameId,
            external_game_id: p.gameId,
            sport_key: p.sportKey,
            market_type: p.marketType,
            bet_type: p.marketType,
            selection: p.selection,
            selection_label: p.label,
            line_snapshot: p.line == null ? null : p.line,
            odds_snapshot: p.odds,
            units: p.units,
            stake_mode: state.stakeMode,
            units_mode: state.stakeMode,
            risk_units: round(st.risk),
            to_win_units: round(st.win),
            book_title: p.book || 'Sportsbook feed',
            book_key: '',
            market_key: p.marketType,
            market_label: p.groupLabel || 'Full Game',
            source_type: 'sportsbook',
            game_snapshot: p.snapshot,
            reasoning: ''
        };
        body.submission_batch_id = (p.seed || (p.seed = seed())) + ':' +
            hash([body.game_id, body.market_type, body.selection, body.line_snapshot, body.odds_snapshot, body.units, body.stake_mode].join('|'));
        body.submission_item_key = String(body.game_id || 'single') + '|' + body.market_type + '|' + body.selection;
        return body;
    }
    function loggedIn() {
        try {
            if (window.auth && typeof window.auth.isLoggedIn === 'function' && window.auth.isLoggedIn()) return true;
            if (window.api && typeof window.api.isLoggedIn === 'function' && window.api.isLoggedIn()) return true;
        } catch (_) {}
        return false;
    }
    /* SIM_HANDOFF_NEXT_20261105: this used to send /login/?return=<path>, but
     * /login/ reads ?next= only, so every logged out Lock ended on /home/ with
     * the pick gone (GA4, 30 days to 11/05: 9 people took that URL). The query
     * string now survives too: ?simpick=1 is what puts a sim pick back on the
     * slip, and a sim visitor usually has no account yet, so they start at
     * sign up, the same place the MLB Simulator pick panel sends them. */
    // Persist identities only. Never restore a payload or a price from storage.
    var draftKey = 'sbn-return-v1:' + location.pathname + ':' + (new URLSearchParams(location.search).get('contest') || '');
    function identity(p) {
        var g = p.snapshot || {};
        return JSON.stringify([p.gameId, p.sportKey, g.away_team, g.home_team, g.commence_time,
            p.marketType, p.selection, p.line, p.odds, p.book, p.groupLabel, p.label]);
    }
    function rememberSlip() {
        try {
            window.sessionStorage.setItem(draftKey, JSON.stringify({
                at: Date.now(), mode: state.stakeMode, sport: state.sport,
                items: state.picks.map(function (p) { return [identity(p), p.units]; })
            }));
        } catch (_) {}
    }
    function recoverSlip(board) {
        if (state.loading || state.error || !loggedIn()) return;
        var draft;
        try {
            var raw = window.sessionStorage.getItem(draftKey);
            if (!raw) return;
            window.sessionStorage.removeItem(draftKey);
            draft = JSON.parse(raw);
        } catch (_) { return; }
        if (!draft || state.picks.length || !Array.isArray(draft.items) || draft.items.length > 12) return;
        var age = Date.now() - draft.at;
        var found = new Map();
        if (age >= 0 && age < 900000 && state.sport === draft.sport) {
            board.querySelectorAll('.sbn-chip[data-pick]:not(:disabled)').forEach(function (chip) {
                if (chip.closest('.is-2h')) return;
                try {
                    var p = JSON.parse(chip.getAttribute('data-pick'));
                    if (Date.parse(p.snapshot.commence_time) > Date.now()) found.set(identity(p), p);
                } catch (_) {}
            });
        }
        draft.items.forEach(function (item) {
            if (!Array.isArray(item)) return;
            var p = found.get(item[0]), u = item[1];
            if (!p || !Number.isFinite(u) || u < 0.5 || u > 5 || u % 0.5 || findPick(pickKey(p)) >= 0) return;
            p.units = u;
            p.key = pickKey(p);
            state.picks.push(p);
        });
        if (state.picks.length) {
            state.stakeMode = draft.mode === 'to_win' ? 'to_win' : 'risk';
            syncChips();
        }
        var msg = 'Restored ' + state.picks.length + ' of ' + draft.items.length + ' picks. Review your slip before locking.';
        if (state.picks.length < draft.items.length) msg += ' Select expired, changed or unavailable markets again from the current board.';
        toast(msg, state.picks.length < draft.items.length ? 'bad' : 'ok');
        announce(msg);
    }
    function sendToAuth() {
        rememberSlip();
        announce('Log in to lock these picks to your record.');
        var params = new URLSearchParams(location.search || '');
        params.set('sport', state.sport);
        var back = location.pathname + '?' + params.toString();
        var fromSim = /[?&]simpick=1(&|$)/.test(location.search || '');
        try {
            if (fromSim && window.TMRAnalytics && typeof window.TMRAnalytics.track === 'function') {
                window.TMRAnalytics.track('simulator_pick_auth_required', {});
            }
        } catch (_) {}
        window.location.href = (fromSim ? '/register/?return=' : '/login/?next=') + encodeURIComponent(back);
    }
    function submitAll() {
        if (!state.picks.length || state.submitting) return;
        if (!loggedIn()) { sendToAuth(); return; }
        var btn = el('sbnSubmit'); if (btn) { btn.disabled = true; btn.textContent = 'Locking…'; }
        var client = window.api;
        if (!client || typeof client.createPick !== 'function') {
            state.subError = 'The pick service is unavailable right now. Your selections are still here, so press lock again in a moment.';
            announce(state.subError);
            toast('Pick could not be submitted. Your slip was kept.', 'bad');
            if (btn) { btn.disabled = false; btn.textContent = 'Lock picks'; }
            paintSlip();
            return;
        }
        state.submitting = true;
        state.subError = '';
        state.dupes = [];
        clearConfirm();
        var queue = state.picks.slice(), saved = [], failed = 0;
        (function next(i) {
            if (i >= queue.length) {
                // Only the picks the API refused stay on the slip, so a retry is
                // one press away and nothing the user chose is lost.
                state.picks = state.picks.filter(function (p) { return p.__failed; });
                state.picks.forEach(function (p) { delete p.__failed; });
                state.submitting = false;
                if (saved.length) {
                    showConfirm(saved, failed);
                    toast(CONTEST_MODE
                        ? (saved.length === 1 ? 'Contest pick submitted. It stays sealed until first pitch.' : saved.length + ' contest picks submitted. They stay sealed until first pitch.')
                        : (saved.length === 1 ? 'Pick successfully submitted to your record.' : saved.length + ' picks successfully submitted to your record.'));
                }
                if (failed) {
                    state.subError = failed + (failed === 1 ? ' pick could not be saved.' : ' picks could not be saved.') +
                        ' The selection is still on your slip, so press lock to try again.';
                    if (!saved.length) toast('Pick could not be submitted. Your slip was kept.', 'bad');
                }
                announce((saved.length ? saved.length + (saved.length === 1 ? ' pick submitted to your record.' : ' picks submitted to your record.') : '') +
                    (failed ? ' ' + state.subError : '') +
                    (state.dupes.length ? ' ' + state.dupes.length + (state.dupes.length === 1
                        ? ' pick is already on your record.' : ' picks are already on your record.') : ''));
                if (state.picks.some(function (p) { return p.__closed; })) {
                    state.subError = 'Pregame lock closed or start time unavailable. Remove those selections before retrying.';
                    announce(state.subError);
                }
                if (btn) { btn.disabled = false; btn.textContent = 'Lock picks'; }
                syncChips();
                paintSlip();
                return;
            }
            var p = queue[i];
            if (!p.halftime && !(Date.parse(p.snapshot && p.snapshot.commence_time) > Date.now())) {
                failed++;
                p.__failed = true;
                p.__closed = true;
                return next(i + 1);
            }
            Promise.resolve().then(function () { return client.createPick(payloadFor(p)); }).then(function (res) {
                // The confirmation IS the saved row coming back with an id.
                // Anything else is a failure, however the call resolved.
                if (res && res.pick && res.pick.id != null) {
                    saved.push({ id: res.pick.id, label: p.label, game: p.game, odds: p.odds, groupLabel: p.groupLabel, units: p.units });
                } else { failed++; p.__failed = true; }
            }).catch(function (err) {
                // DUPLICATE_PICK_GUARD_20260911: this is not a failure to fix by
                // pressing lock again -- the member already holds this exact
                // wager, and the record may only ever carry it once. Take it off
                // the retry path and offer the one thing that is allowed:
                // adding these units to the pick that already exists.
                if (err && err.code === 'DUPLICATE_PICK' && err.data && err.data.existing_pick) {
                    state.dupes.push({
                        existing: Object.assign({}, err.data.existing_pick, {
                            units_remaining: err.data.units_remaining,
                            max_units_per_wager: err.data.max_units_per_wager
                        }),
                        label: p.label,
                        game: p.game,
                        units: p.units,
                        stakeMode: state.stakeMode,
                        busy: false,
                        done: ''
                    });
                    return;
                }
                failed++; p.__failed = true;
            })
                .then(function () { next(i + 1); });
        })(0);
    }

    // ---- rendering ----------------------------------------------------------
    function chip(opts) {
        // opts: { top, bottom, sel, disabled, data, botLine, single }
        var single = opts.single || opts.bottom == null || opts.bottom === '';
        var cls = 'sbn-chip' + (opts.sel ? ' is-sel' : '') + (opts.disabled ? ' is-off' : '') + (single ? ' is-single' : '');
        if (opts.disabled) {
            return '<span class="' + cls + '" aria-hidden="true"><span class="sbn-chip-top">&mdash;</span></span>';
        }
        var body = '<span class="sbn-chip-top">' + esc(opts.top) + '</span>' +
            (single ? '' : '<span class="sbn-chip-bot' + (opts.botLine ? ' is-line' : '') + '">' + esc(opts.bottom) + '</span>');
        return '<button type="button" class="' + cls + '"' + (opts.sel ? ' aria-pressed="true"' : '') +
            ' data-pick="' + esc(JSON.stringify(opts.data)) + '">' + body + '</button>';
    }
    /* SIM_HANDOFF_NEXT_20261105: the one way another script puts a game line on
     * this slip (sim-pick-prefill.js after a simulator or poll handoff). It
     * builds the same pick the board chip carries, at the board's own price,
     * and it only adds: nothing here submits, and a pick already on the slip
     * stays on it. want: { gameId, team } or { gameId, side, line }. */
    function preselect(want) {
        var g = null;
        state.games.forEach(function (x) { if (String(x.id) === String(want.gameId)) g = x; });
        var m = g && catLines(g, 'game_lines');
        if (!m) return { status: 'no_price' };
        var cat = null;
        categories().forEach(function (c) { if (c.key === 'game_lines') cat = c; });
        var data = null;
        if (want.market === 'spread' && want.team) {
            // FEED_SPREAD_HANDOFF_20261116: a spread from the feed, at the line the member saw.
            var sp = findSel(m.spread, want.team);
            if (!sp || !oddsOk(cat, sp.odds)) return { status: 'no_price' };
            if (Number(sp.line) !== Number(want.line)) return { status: 'moved', line: sp.line };
            data = pickData(g, sp.marketType || 'spreads', want.team, want.team + ' ' + fmtLine(sp.line, true), sp.line, sp.odds, cat && cat.long, m.book);
        } else if (want.team) {
            var ml = findSel(m.h2h, want.team);
            if (!teamMoneylineOk(g, cat, ml)) return { status: 'no_price' };
            data = pickData(g, ml.marketType || 'h2h', want.team, want.team + ' ML', null, ml.odds, cat && cat.long, m.book);
        } else {
            var to = findSide(m.total, want.side === 'Over');
            if (!to || !oddsOk(cat, to.odds)) return { status: 'no_price' };
            if (Number(to.line) !== Number(want.line)) return { status: 'moved', line: to.line };
            data = pickData(g, to.marketType || 'totals', want.side, want.side + ' ' + fmtLine(to.line), to.line, to.odds, cat && cat.long, m.book);
        }
        if (started(g.when)) return { status:'game_not_on_board' };
        if (findPick(pickKey(data)) < 0) togglePick(data);
        try { keepInView(g.id); } catch (_) {}
        return { status: 'ok' };
    }

    function pickData(g, marketType, selection, label, line, odds, groupLabel, book) {
        return {
            gameId: g.id, sportKey: g.sportKey, marketType: marketType, selection: selection,
            label: label, line: line == null ? null : line, odds: odds, groupLabel: groupLabel || '',
            book: book || (g.main && g.main.book) || '', game: g.away + ' @ ' + g.home,
            snapshot: { id: g.id, sport_key: g.sportKey, home_team: g.home, away_team: g.away, commence_time: g.when, bookmakers: g.raw.bookmakers || [] }
        };
    }
    function isSel(g, marketType, selection, line) {
        return findPick([g.id, marketType, selection, line == null ? '' : line].join('|')) >= 0;
    }


    // ---- Team crests ---------------------------------------------------------
    // Same source the live board uses: the ESPN logo CDN, keyed by team slug.
    // a.espncdn.com is an image host (no CORS/API involved), so this is safe from
    // the browser. Anything not in the map falls back to a clean initials badge,
    // never a broken image.
    var LOGO_BASE = 'https://a.espncdn.com/i/teamlogos/';
    var SLUGS = {
        baseball_mlb: { 'arizona diamondbacks': 'ari', 'atlanta braves': 'atl', 'baltimore orioles': 'bal', 'boston red sox': 'bos', 'chicago cubs': 'chc', 'chicago white sox': 'chw', 'cincinnati reds': 'cin', 'cleveland guardians': 'cle', 'colorado rockies': 'col', 'detroit tigers': 'det', 'houston astros': 'hou', 'kansas city royals': 'kc', 'los angeles angels': 'laa', 'los angeles dodgers': 'lad', 'miami marlins': 'mia', 'milwaukee brewers': 'mil', 'minnesota twins': 'min', 'new york mets': 'nym', 'new york yankees': 'nyy', 'athletics': 'oak', 'oakland athletics': 'oak', 'philadelphia phillies': 'phi', 'pittsburgh pirates': 'pit', 'san diego padres': 'sd', 'san francisco giants': 'sf', 'seattle mariners': 'sea', 'st. louis cardinals': 'stl', 'st louis cardinals': 'stl', 'tampa bay rays': 'tb', 'texas rangers': 'tex', 'toronto blue jays': 'tor', 'washington nationals': 'wsh' },
        americanfootball_nfl: { 'arizona cardinals': 'ari', 'atlanta falcons': 'atl', 'baltimore ravens': 'bal', 'buffalo bills': 'buf', 'carolina panthers': 'car', 'chicago bears': 'chi', 'cincinnati bengals': 'cin', 'cleveland browns': 'cle', 'dallas cowboys': 'dal', 'denver broncos': 'den', 'detroit lions': 'det', 'green bay packers': 'gb', 'houston texans': 'hou', 'indianapolis colts': 'ind', 'jacksonville jaguars': 'jax', 'kansas city chiefs': 'kc', 'las vegas raiders': 'lv', 'los angeles chargers': 'lac', 'los angeles rams': 'lar', 'miami dolphins': 'mia', 'minnesota vikings': 'min', 'new england patriots': 'ne', 'new orleans saints': 'no', 'new york giants': 'nyg', 'new york jets': 'nyj', 'philadelphia eagles': 'phi', 'pittsburgh steelers': 'pit', 'san francisco 49ers': 'sf', 'seattle seahawks': 'sea', 'tampa bay buccaneers': 'tb', 'tennessee titans': 'ten', 'washington commanders': 'wsh' },
        basketball_nba: { 'atlanta hawks': 'atl', 'boston celtics': 'bos', 'brooklyn nets': 'bkn', 'charlotte hornets': 'cha', 'chicago bulls': 'chi', 'cleveland cavaliers': 'cle', 'dallas mavericks': 'dal', 'denver nuggets': 'den', 'detroit pistons': 'det', 'golden state warriors': 'gs', 'houston rockets': 'hou', 'indiana pacers': 'ind', 'la clippers': 'lac', 'los angeles clippers': 'lac', 'los angeles lakers': 'lal', 'memphis grizzlies': 'mem', 'miami heat': 'mia', 'milwaukee bucks': 'mil', 'minnesota timberwolves': 'min', 'new orleans pelicans': 'no', 'new york knicks': 'ny', 'oklahoma city thunder': 'okc', 'orlando magic': 'orl', 'philadelphia 76ers': 'phi', 'phoenix suns': 'phx', 'portland trail blazers': 'por', 'sacramento kings': 'sac', 'san antonio spurs': 'sa', 'toronto raptors': 'tor', 'utah jazz': 'utah', 'washington wizards': 'wsh' },
        icehockey_nhl: { 'anaheim ducks': 'ana', 'boston bruins': 'bos', 'buffalo sabres': 'buf', 'calgary flames': 'cgy', 'carolina hurricanes': 'car', 'chicago blackhawks': 'chi', 'colorado avalanche': 'col', 'columbus blue jackets': 'cbj', 'dallas stars': 'dal', 'detroit red wings': 'det', 'edmonton oilers': 'edm', 'florida panthers': 'fla', 'los angeles kings': 'la', 'minnesota wild': 'min', 'montreal canadiens': 'mtl', 'nashville predators': 'nsh', 'new jersey devils': 'nj', 'new york islanders': 'nyi', 'new york rangers': 'nyr', 'ottawa senators': 'ott', 'philadelphia flyers': 'phi', 'pittsburgh penguins': 'pit', 'san jose sharks': 'sj', 'seattle kraken': 'sea', 'st. louis blues': 'stl', 'tampa bay lightning': 'tb', 'toronto maple leafs': 'tor', 'utah hockey club': 'utah', 'vancouver canucks': 'van', 'vegas golden knights': 'vgk', 'washington capitals': 'wsh', 'winnipeg jets': 'wpg' }
    };
    var LEAGUE_PATH = { baseball_mlb: 'mlb', americanfootball_nfl: 'nfl', basketball_nba: 'nba', icehockey_nhl: 'nhl' };
    function initials(name) {
        var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return '--';
        if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase();
        return (parts[parts.length - 2].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
    }
    /* NO_LOGO_NO_PLACEHOLDER_20260907: a club, country or player with no crest
       gets NOTHING - no initials badge, no empty 26px box. The crest is a flex
       item beside the name, so removing it closes the gap and the name simply
       starts at the left edge of its cell. */
    function crest(team) {
        var api = sportMeta(state.sport).api;
        var url = crestUrl(api, team);
        if (!url) return '';
        return '<img class="sbn-crest" src="' + url + '" alt="" loading="lazy" ' +
            'onerror="if(this.parentNode){this.parentNode.removeChild(this);}">';
    }
    // The generated map (sportsbook-next-logos.js) covers every league; the small
    // hand map below stays as a fallback if that file ever fails to load.
    // ESPN_LOGO_THUMB_20260912: the crest slot is 19-28px and the source is
    // ESPN's 500px master (~18KB each, ~1MB a board). Route it through the
    // ESPN combiner at 96px, which covers a 32px slot at 3x for ~3.5KB. The
    // helper is defined in the page head; falling back to the raw URL keeps
    // this working anywhere the page has not loaded it.
    function crestUrl(api, team) {
        var raw = crestUrlFull(api, team);
        return window.TMR_ESPN_THUMB ? window.TMR_ESPN_THUMB(raw) : raw;
    }
    function crestUrlFull(api, team) {
        var L = window.TMR_SBN_LOGOS, canon = window.TMR_SBN_LOGO_CANON;
        if (L && canon && L[api]) {
            var m = L[api];
            var key = canon(team);
            var hit = m[key];
            // College feeds append a nickname our source and ESPN do not always
            // share ("Nicholls State Colonels" against "Nicholls State"), so drop
            // trailing words until the location matches. Two words is the floor,
            // below which a name is too generic to match safely.
            var parts = key.split(' ');
            while (!hit && parts.length > 2) { parts.pop(); hit = m[parts.join(' ')]; }
            if (hit) return hit.charAt(0) === '~' ? (window.TMR_SBN_LOGO_PREFIX || '') + hit.slice(1) : hit;
        }
        var slug = SLUGS[api] && SLUGS[api][String(team || '').trim().toLowerCase()];
        var pathPart = LEAGUE_PATH[api];
        return slug && pathPart ? LOGO_BASE + pathPart + '/500/' + slug + '.png' : '';
    }

    // ---- Market categories ---------------------------------------------------
    // Built from the inventory the feed actually returns for the loaded sport.
    // Nothing here is invented: a category appears only when at least one game
    // carries that group_key, and its long name is the feed's own group_label.
    var CAT_ORDER = ['game_lines', 'alt_spreads', 'alt_totals', 'team_totals', 'player_props',
        'first_3', 'first_5', 'first_7', 'first_inning', 'first_half', 'second_half',
        'period_1', 'period_2', 'period_3', 'period_4'];
    // Shorter tab captions for our own long labels. The full feed label is kept
    // as the tab's title attribute and as the drawer heading.
    var CAT_SHORT = {
        alt_spreads: 'Alt Lines', alt_totals: 'Alt Totals', team_totals: 'Team Totals',
        player_props: 'Player Props', first_3: 'First 3', first_5: 'First 5', first_7: 'First 7', first_inning: '1st Inning',
        first_half: '1st Half', second_half: '2nd Half'
    };
    var LINE_GROUPS = { full_game: 1, spread: 1, total: 1 };   // folded into Game Lines
    function catLabel(key, long) {
        if (key === 'game_lines') return 'Game Lines';
        return CAT_SHORT[key] || long || key;
    }
    function catLayout(key) {
        if (isTeamTotalKey(key)) return 'ttgrid';
        if (key === 'alt_spreads' || key === 'alt_totals' || key === 'player_props') return 'strip';
        return 'lines';   // game lines, halves, periods, First 5: h2h + spread + total
    }
    function categories() {
        var count = {}, long = {};
        state.games.forEach(function (g) {
            var seen = {};
            if (g.main) seen.game_lines = 1;
            Object.keys(g.groups).forEach(function (k) {
                if (LINE_GROUPS[k]) { seen.game_lines = 1; return; }
                seen[k] = 1; long[k] = g.groups[k].label || k;
            });
            Object.keys(seen).forEach(function (k) { count[k] = (count[k] || 0) + 1; });
        });
        // Keep a real, selectable category on populated slates. When no prices
        // are posted, the existing player props view explains that for each game.
        if (count.game_lines && !count.player_props) count.player_props = 0;
        var keys = Object.keys(count).sort(function (a, b) {
            var ia = CAT_ORDER.indexOf(a), ib = CAT_ORDER.indexOf(b);
            if (ia < 0) ia = 99; if (ib < 0) ib = 99;
            return ia - ib || a.localeCompare(b);
        });
        return keys.map(function (k) {
            return { key: k, label: catLabel(k, long[k]), long: long[k] || catLabel(k, null), games: count[k], layout: catLayout(k) };
        });
    }
    function activeCat() {
        var cats = categories();
        for (var i = 0; i < cats.length; i++) if (cats[i].key === state.cat) return cats[i];
        return cats[0] || null;
    }
    // SECOND_HALF_STRICT_20260912: the selected tab when it scopes the whole
    // board, else null. Every other tab keeps the full-inventory board as is.
    function scopedCat() {
        var a = activeCat();
        return a && STRICT_CATS[a.key] ? a.key : null;
    }
    function boardGames(scope) {
        if (!scope) return state.games;
        return state.games.filter(function (g) { return !!catLines(g, scope); });
    }
    function scopedPrices(g, scope) {
        if (!scope) return countPrices(g);
        var grp = g.groups[scope];
        return grp ? grp.items.length : 0;
    }

    // ---- Reading one category out of a game ---------------------------------
    // Period / half / First 5 buckets hold three market types at once. Split them
    // the same way the primary board is split so every category reads alike.
    function isH2H(mt) { return /(^|_)h2h$/.test(mt); }
    function isSpread(mt) { return /spreads$/.test(mt) && !/team/.test(mt); }
    // UFC posts its round market as mma_total_rounds, which does not end in
    // "totals", so it matched no column and the tab priced nothing at all.
    function isTotal(mt) { return (/totals$/.test(mt) || /_rounds$/.test(mt)) && !/team/.test(mt); }
    function catLines(g, key) {
        if (key === 'game_lines') return g.main;
        var grp = g.groups[key];
        if (!grp) return null;
        var out = { book: grp.book, spread: [], h2h: [], total: [] };
        grp.items.forEach(function (i) {
            var mt = String(i.marketType || '');
            if (isH2H(mt)) out.h2h.push(i);
            else if (isSpread(mt)) out.spread.push(i);
            else if (isTotal(mt)) out.total.push(i);
        });
        if (!out.spread.length && !out.h2h.length && !out.total.length) return null;
        return out;
    }
    function catStrips(g, key) {
        var grp = g.groups[key];
        if (!grp || !grp.items.length) return [];
        var buckets = {}, order = [];
        grp.items.forEach(function (i) {
            var label;
            if (key === 'alt_totals') label = String(i.side || i.selection).toLowerCase() === 'under' ? 'Under' : 'Over';
            else if (key === 'player_props') label = (i.player || i.selection) + ' \u00b7 ' + (i.propLabel || '');
            else label = i.selection;
            if (!buckets[label]) { buckets[label] = []; order.push(label); }
            buckets[label].push(i);
        });
        return order.map(function (l) {
            return { label: l, book: grp.book, items: buckets[l].slice().sort(function (a, b) { return (a.line || 0) - (b.line || 0); }) };
        });
    }

    // ---- Board rows ----------------------------------------------------------
    function findSel(list, team) {
        if (!list) return null;
        for (var i = 0; i < list.length; i++) if (list[i].selection === team) return list[i];
        return null;
    }
    function findSide(list, over) {
        if (!list) return null;
        for (var i = 0; i < list.length; i++) {
            var t = String(list[i].side || list[i].selection).toLowerCase();
            if (over ? t === 'over' : t === 'under') return list[i];
        }
        return null;
    }
    function linesCols(cat) {
        var has = { spread: false, total: false, h2h: false };
        state.games.forEach(function (g) {
            var m = catLines(g, cat.key);
            if (!m) return;
            if ((m.spread || []).length) has.spread = true;
            if ((m.total || []).length) has.total = true;
            if ((m.h2h || []).length) has.h2h = true;
        });
        var cols = [];
        if (has.spread) cols.push('spread');
        if (has.total) cols.push('total');
        if (has.h2h) cols.push('h2h');
        return cols.length ? cols : ['spread', 'total', 'h2h'];
    }
    // The halftime panel prices a live market, where a short moneyline is real
    // rather than a broken ladder rung; every other category keeps the board's
    // standing price gate exactly as it was.
    function oddsOk(cat, odds) {
        return (cat && cat.live) ? validLiveOdds(odds) : validOdds(odds);
    }
    // The -500 ladder floor must not hide a primary two-team favourite.
    // Require both named sides from readMain's single book. Never create a price.
    function teamMoneylineOk(g, cat, ml) {
        if (!ml) return false;
        if (oddsOk(cat, ml.odds)) return true;
        if (!cat || cat.key !== 'game_lines' || cat.live || !g.main || !g.main.book) return false;
        var pair = g.main.h2h;
        if (!pair || pair.length !== 2 || pair.indexOf(ml) < 0 || ml.line != null) return false;
        var other = pair[0] === ml ? pair[1] : pair[0];
        return ((ml.selection === g.home && other.selection === g.away) ||
                (ml.selection === g.away && other.selection === g.home)) &&
            ml.odds < -500 && validLiveOdds(ml.odds) &&
            other.line == null && other.odds >= 100 && validOdds(other.odds);
    }
    function linesCells(g, cat, team, isAway, cols) {
        var m = catLines(g, cat.key);
        var blank = cols.map(function () { return chip({ disabled: true }); }).join('');
        if (!m) return blank;
        var fixed = cat.key === 'game_lines' && !!FIXED_LINE_SPORTS[state.sport];
        var sp = findSel(m.spread, team), ml = findSel(m.h2h, team), to = findSide(m.total, isAway);
        var gl = cat.long, bk = m.book;
        var own = !!INNING_CATS[cat.key];
        var cell = {};
        cell.spread = sp && oddsOk(cat, sp.odds)
            ? chip({ top: fixed ? fmtOdds(sp.odds) : fmtLine(sp.line, true),
                bottom: fixed ? fmtLine(sp.line, true) : fmtOdds(sp.odds), botLine: fixed,
                sel: isSel(g, sp.marketType || 'spreads', team, sp.line),
                data: pickData(g, sp.marketType || 'spreads', team, own && sp.label ? sp.label : team + ' ' + fmtLine(sp.line, true), sp.line, sp.odds, gl, own && sp.book ? sp.book : bk) })
            : chip({ disabled: true });
        cell.total = to && oddsOk(cat, to.odds)
            ? chip({ top: (isAway ? 'O ' : 'U ') + fmtLine(to.line), bottom: fmtOdds(to.odds),
                sel: isSel(g, to.marketType || 'totals', isAway ? 'Over' : 'Under', to.line),
                data: pickData(g, to.marketType || 'totals', isAway ? 'Over' : 'Under', own && to.label ? to.label : (isAway ? 'Over ' : 'Under ') + fmtLine(to.line), to.line, to.odds, gl, own && to.book ? to.book : bk) })
            : chip({ disabled: true });
        cell.h2h = teamMoneylineOk(g, cat, ml)
            ? chip({ top: fmtOdds(ml.odds), single: true,
                sel: isSel(g, ml.marketType || 'h2h', team, null),
                data: pickData(g, ml.marketType || 'h2h', team, own && ml.label ? ml.label : team + ' ML', null, ml.odds, gl, own && ml.book ? ml.book : bk) })
            : chip({ disabled: true });
        return cols.map(function (c) { return cell[c]; }).join('');
    }
    /* SOCCER_DRAW_ROW_20261006. A three way moneyline (soccer, and a soccer
     * half) has a third outcome that is neither club. The board only drew one
     * row per club, so the Draw price was reachable only inside All markets.
     * It now gets its own row under the clubs: the Draw price in the Moneyline
     * column and nothing in the handicap or total columns, which have no Draw
     * side. The chip carries exactly the data the drawer's Draw chip carries. */
    function drawRow(g, cat, cols, sp) {
        var m = catLines(g, cat.key);
        // Soccer posts the third outcome as "Draw", FanDuel's F3 / F7 result as "Tie".
        var ml = m && (findSel(m.h2h, 'Draw') || findSel(m.h2h, 'Tie'));
        if (!ml || !oddsOk(cat, ml.odds)) return '';
        var word = ml.selection;
        var own = !!INNING_CATS[cat.key];
        var spacer = (crest(g.away) || crest(g.home)) ? '<span class="sbn-crest" aria-hidden="true"></span>' : '';
        var cells = cols.map(function (c) {
            if (c !== 'h2h') return '<span class="sbn-drawgap" aria-hidden="true"></span>';
            return chip({ top: fmtOdds(ml.odds), single: true,
                sel: isSel(g, ml.marketType || 'h2h', word, null),
                data: pickData(g, ml.marketType || 'h2h', word, own && ml.label ? ml.label : word + ' ML', null, ml.odds, cat.long, own && ml.book ? ml.book : m.book) });
        }).join('');
        return '<div class="sbn-trow sbn-trow--draw' + sp + '"><span class="sbn-tname">' + spacer + '<b>' + esc(word) + '</b></span>' + cells + '</div>';
    }
    function ouCells(g, cat, team) {
        var grp = g.groups[cat.key];
        var pick = function (over) {
            if (!grp) return null;
            var want = team + (over ? ' Over' : ' Under');
            for (var i = 0; i < grp.items.length; i++) if (grp.items[i].selection === want) return grp.items[i];
            return null;
        };
        return [true, false].map(function (over) {
            var it = pick(over);
            if (!it || !validOdds(it.odds)) return chip({ disabled: true });
            var selName = team + (over ? ' Over' : ' Under');
            return chip({ top: (over ? 'O ' : 'U ') + fmtLine(it.line), bottom: fmtOdds(it.odds),
                sel: isSel(g, it.marketType, selName, it.line),
                data: pickData(g, it.marketType, selName, it.label || selName + ' ' + fmtLine(it.line), it.line, it.odds, cat.long, it.book || grp.book) });
        }).join('');
    }
    /* ---- Team totals: every posted rung, grouped by club ---------------------
     * ALT_TEAM_TOTALS_20260906 (Nima). The feed already carries the alternate
     * team totals; the board only ever read the first Over and the first Under
     * per club, so a ten-rung ladder rendered as a single number. These read
     * every rung the group holds and lay it out the way a book does: one block
     * per club, one row per number, lowest to highest, Over and Under as the
     * two price columns.
     *
     * A team total is priced on ONE club's runs (or points), so it is never
     * folded in with the game total: the rungs stay in their own group_key and
     * carry their own market_type straight from the feed, which is what the
     * grader reads back.
     */
    function ttTeamOf(sel) {
        return String(sel == null ? '' : sel).replace(/\s+(over|under)\s*$/i, '').trim();
    }
    function ttSideOf(sel) {
        var m = /\s+(over|under)\s*$/i.exec(String(sel == null ? '' : sel));
        return m ? m[1].toLowerCase() : '';
    }
    // Away block first, then home — the same order every other card uses.
    function ttLadder(g, cat) {
        var grp = g.groups[cat.key];
        var teams = [{ team: g.away }, { team: g.home }];
        teams.forEach(function (t) {
            t.rows = []; t.byLine = {}; t.main = null; t.key = String(t.team || '').toLowerCase();
        });
        if (!grp) return teams;
        grp.items.forEach(function (i) {
            var side = ttSideOf(i.selection);
            if (side !== 'over' && side !== 'under') return;
            if (!validOdds(i.odds) || !validLine(i.line)) return;
            var who = ttTeamOf(i.selection).toLowerCase();
            var t = null;
            for (var n = 0; n < teams.length; n++) if (teams[n].key === who) t = teams[n];
            if (!t) return;
            var row = t.byLine[i.line];
            if (!row) { row = { line: i.line, over: null, under: null }; t.byLine[i.line] = row; t.rows.push(row); }
            // mergeLadder already settled which book prices a rung, so the first
            // item for a side is the only one: never overwrite it here.
            if (!row[side]) row[side] = i;
            /* ALT_TEAM_TOTALS_COVERAGE_20260907. This used to call the FIRST
               two-sided rung in feed order the main number, which held only
               while a club had one or two rungs. A club now carries the book's
               whole ladder, ordered by line, so that rule would have pinned the
               "Main" badge on the lowest rung of every game. The backend flags
               the rung the book leads with, and only that rung is badged: a
               ladder nobody posted a main number for shows none rather than a
               wrong one. */
            if (i.mainLine) t.main = row.line;
        });
        teams.forEach(function (t) {
            t.rows.sort(function (a, b) { return a.line - b.line; });
            delete t.byLine;
        });
        return teams;
    }
    function ttCell(g, cat, team, row, over) {
        var i = over ? row.over : row.under;
        if (!i) return chip({ disabled: true });
        var sel = team + (over ? ' Over' : ' Under');
        return chip({
            top: fmtOdds(i.odds), single: true,
            sel: isSel(g, i.marketType, sel, i.line),
            data: pickData(g, i.marketType, sel, sel + ' ' + fmtLine(i.line), i.line, i.odds,
                cat.long, i.book || (g.groups[cat.key] && g.groups[cat.key].book))
        });
    }
    function ttBlock(g, cat, t) {
        if (!t.rows.length) {
            return '<div class="sbn-ttteam"><div class="sbn-ttname">' + crest(t.team) + '<b>' + esc(t.team) + '</b></div>' +
                '<div class="sbn-ttnone">Not posted for this club.</div></div>';
        }
        var rows = t.rows.map(function (row) {
            var isMain = t.main != null && row.line === t.main;
            return '<div class="sbn-ttrow' + (isMain ? ' is-main' : '') + '">' +
                '<span class="sbn-ttline">' + esc(fmtLine(row.line)) +
                (isMain ? '<i class="sbn-ttmain">Main</i>' : '') + '</span>' +
                ttCell(g, cat, t.team, row, true) + ttCell(g, cat, t.team, row, false) +
                '</div>';
        }).join('');
        return '<div class="sbn-ttteam">' +
            '<div class="sbn-ttname">' + crest(t.team) + '<b>' + esc(t.team) + '</b></div>' +
            '<div class="sbn-tthead"><span>Team total</span><span>Over</span><span>Under</span></div>' +
            rows + '</div>';
    }
    function ttGrid(g, cat) {
        var teams = ttLadder(g, cat);
        if (!teams[0].rows.length && !teams[1].rows.length) {
            return '<div class="sbn-norow">Not posted for this game.</div>';
        }
        return teams.map(function (t) { return ttBlock(g, cat, t); }).join('');
    }

    var STRIP_MAX = 6;
    // A ladder holds far more rungs than a row can show. Pick the window around
    // the line the game is actually priced at rather than the first six, which
    // would be the longest shots on the board.
    function anchorLine(g, cat, row) {
        var m = g.main;
        if (!m) return null;
        if (cat.key === 'alt_spreads') {
            var sp = findSel(m.spread, row.label);
            return sp ? sp.line : null;
        }
        if (cat.key === 'alt_totals') {
            var to = findSide(m.total, row.label !== 'Under');
            return to ? to.line : null;
        }
        return null;
    }
    function ladderWindow(items, anchor, size) {
        if (items.length <= size) return { shown: items, from: 0 };
        var at = 0;
        if (anchor != null) {
            var best = Infinity;
            items.forEach(function (i, idx) {
                var d = Math.abs((i.line == null ? 0 : i.line) - anchor);
                if (d < best) { best = d; at = idx; }
            });
        } else {
            at = Math.floor(items.length / 2);
        }
        var from = Math.max(0, Math.min(items.length - size, at - Math.floor(size / 2)));
        return { shown: items.slice(from, from + size), from: from };
    }
    var STRIP_ROWS = { alt_spreads: 2, alt_totals: 2, player_props: 4 };
    function stripRow(g, cat, row) {
        var win = ladderWindow(row.items, anchorLine(g, cat, row), STRIP_MAX);
        var shown = win.shown;
        var rest = row.items.length - shown.length;
        var cells = shown.map(function (i) {
            var isOU = cat.key !== 'alt_spreads';
            var sel = cat.key === 'alt_totals' ? row.label : i.selection;
            var top = cat.key === 'alt_spreads' ? fmtLine(i.line, true)
                : (cat.key === 'alt_totals' ? (row.label === 'Under' ? 'U ' : 'O ') + fmtLine(i.line)
                    : ((i.side === 'Under' ? 'U ' : 'O ') + fmtLine(i.line)));
            if (cat.key === 'player_props') sel = i.selection;
            return chip({ top: top, bottom: fmtOdds(i.odds),
                sel: isSel(g, i.marketType, sel, i.line),
                data: pickData(g, i.marketType, sel, i.label || (sel + ' ' + fmtLine(i.line)), i.line, i.odds, cat.long, i.book || row.book) });
        }).join('');
        // no crest on the rung label: a ladder card carries its crests once, in
        // the matchup header, so every strip market reads the same way and no
        // card ever shows two sets
        return '<div class="sbn-strip">' +
            '<span class="sbn-striplabel"><b>' + esc(row.label) + '</b></span>' +
            '<div class="sbn-striptrack">' + cells +
            (rest > 0 ? '<button type="button" class="sbn-more" data-drawer="' + esc(g.id) + '" data-drawercat="' + esc(cat.key) + '">+' + rest + '</button>' : '') +
            '</div></div>';
    }

    var PRIMARY_KEYS = { h2h: 1, spreads: 1, totals: 1, moneyline: 1,
        full_game: 1, spread: 1, total: 1, run_line: 1, puck_line: 1, game_total: 1 };
    function deepKeys(g) {
        return Object.keys(g.groups).filter(function (k) {
            return !PRIMARY_KEYS[k] && g.groups[k].items.length;
        });
    }
    function countPrices(g) {
        var n = g.main ? ((g.main.spread || []).length + (g.main.h2h || []).length + (g.main.total || []).length) : 0;
        Object.keys(g.groups).forEach(function (k) { if (!LINE_GROUPS[k]) n += g.groups[k].items.length; });
        return n;
    }
    /* The logo rule for the whole board: a matchup shows exactly ONE set of
       crests. Game Lines, Team Totals, First 5, 1st Inning and Alt Lines put a
       crest on every team row, so their header is names only. Every ladder
       market (Alt Lines, Alt Totals, Team Totals ladders, Player Props, and
       any strip market added later) labels its rungs with a side, a line or a
       player, so the crests go in the header there and the rung labels carry
       none. One set per matchup either way.
       Every card names its own matchup, whatever market it is showing. On Game
       Lines the two club names are the rows themselves, but on Alt Totals the
       rows are Over and Under, on Player Props they are players, and the card
       had nothing on it that said which game those prices belonged to. The
       header is built from the same game object the prices come from, so it
       cannot drift onto the wrong card. It rides in the existing top line, so
       the card does not get taller. */
    function matchHead(g, withCrests) {
        return '<span class="sbn-rowmatch">' +
            (withCrests ? crest(g.away) : '') + '<b>' + esc(g.away) + '</b>' +
            '<i>vs</i>' +
            (withCrests ? crest(g.home) : '') + '<b>' + esc(g.home) + '</b>' +
            '</span>';
    }
    function gameCard(g, cat, cols) {
        var body;
        if (cat.layout === 'strip') {
            var want = STRIP_ROWS[cat.key] || 3;
            var all = catStrips(g, cat.key);
            var rows = all.slice(0, want);
            var restRows = all.length - rows.length;
            // PROPS_EMPTY_STATE_20260909: a book posts player props on the
            // games it expects action on and on nothing else. Say that, rather
            // than showing a card with an empty track.
            /* PROPS_WARM_20261001. Since BOARD_PROPS_NOT_INLINED the board
             * ships a COUNT of a game's props and no prices, so a lazy group has
             * zero rows here while hundreds are posted. It used to fall into the
             * empty branch and tell every visitor props were not posted, with no
             * way to open them. A lazy group with a count now offers the drawer,
             * which fetches the prices for that one game. */
            var lazyProps = cat.key === 'player_props' && !rows.length && g.groups.player_props
                && g.groups.player_props.lazy && g.groups.player_props.totalItems > 0;
            body = rows.length ? rows.map(function (r) { return stripRow(g, cat, r); }).join('')
                : lazyProps ? '<div class="sbn-norow">' + g.groups.player_props.totalItems.toLocaleString()
                    + ' player prop prices posted for this game.</div>'
                : '<div class="sbn-norow">' + (cat.key === 'player_props'
                    ? 'Player props are not currently available for this game.'
                    : 'Not posted for this game.') + '</div>';
            // pad so every card in this category is exactly the same height
            for (var pad = rows.length; rows.length && pad < want; pad++) body += '<div class="sbn-strip is-blank"></div>';
            if (rows.length || lazyProps) body += '<button type="button" class="sbn-striprest" data-drawer="' + esc(g.id) +
                '" data-drawercat="' + esc(cat.key) + '">' +
                (lazyProps ? 'See every ' + cat.label + ' price'
                    : restRows > 0 ? restRows + ' more in ' + cat.label : 'See every ' + cat.label + ' price') + '</button>';
        } else if (cat.layout === 'ttgrid') {
            body = ttGrid(g, cat);
        } else {
            var sp = state.sport === 'MLB' ? ' sbn-trow--sp' : '';
            body = '<div class="sbn-trow' + sp + '">' + tnameCell(g, g.away, true) + linesCells(g, cat, g.away, true, cols) + '</div>' +
                '<div class="sbn-trow' + sp + '">' + tnameCell(g, g.home, false) + linesCells(g, cat, g.home, false, cols) + '</div>' +
                drawRow(g, cat, cols, sp);
        }
        var ncol = cat.layout === 'ttgrid' ? 2 : (cols ? cols.length : 3);
        // INLINE_EXPAND_20260909. Deeper markets open inside the card, under the
        // matchup header that is already there, with the rest of the board still
        // on screen. Nothing here covers the page.
        var open = state.drawer === g.id;
        var simPath = ({ NBA: '/nba-simulator/', NHL: '/nhl-simulator/', NFL: '/nfl-simulator/', MLB: '/mlb-simulator/' })[state.sport] || '';
        var simHref = simPath
            ? (simPath + (g.away && g.home ? ('?away=' + encodeURIComponent(g.away) + '&home=' + encodeURIComponent(g.home)) : ''))
            : '';
        var researchLinks = simHref
            ? '<span class="sbn-rowtools" style="display:inline-flex;gap:8px;align-items:center;margin-left:auto;margin-right:8px;font-size:11.5px;font-weight:700;">' +
                '<a href="' + esc(simHref) + '" style="color:#54e6ff;text-decoration:none;white-space:nowrap;" title="Run 10,000-trial simulation for this matchup">Simulate \u2197</a>' +
              '</span>'
            : '';
        return '<article class="sbn-row sbn-row--' + cat.layout + ' sbn-cols' + ncol +
            (open ? ' is-expanded' : '') + '" data-game="' + esc(g.id) + '">' +
            '<div class="sbn-rowtop">' +
            matchHead(g, cat.layout === 'strip') +
            '<span class="sbn-rowtime">' + esc(whenText(g.when)) + '</span>' +
            researchLinks +
            '<button type="button" class="sbn-deep' + (open ? ' is-on' : '') +
            '" data-drawer="' + esc(g.id) + '" aria-expanded="' + (open ? 'true' : 'false') +
            '" aria-controls="' + expId(g.id) + '">' +
            (open ? 'Hide markets' : 'All markets <b>' + scopedPrices(g, STRICT_CATS[cat.key] ? cat.key : null) + '</b>') +
            '<i class="sbn-deepcaret" aria-hidden="true"></i></button>' +
            '</div>' +
            '<div class="sbn-teams">' + body + '</div>' +
            (open ? expandHtml(g) : '') +
            '</article>';
    }
    var COL_NAME = { spread: 'Spread', total: 'Total', h2h: 'Moneyline' };
    function colHead(cat, cols) {
        if (cat.layout === 'strip' || cat.layout === 'ttgrid') return '';
        var names = cols.map(function (c) {
            if (INNING_CATS[cat.key]) return c === 'spread' ? 'Run Line' : c === 'h2h' ? 'Result' : COL_NAME[c];
            return c === 'spread' && cat.key === 'game_lines' ? (SPREAD_LABEL[state.sport] || 'Spread') : COL_NAME[c];
        });
        return '<div class="sbn-colhead sbn-colhead--' + cat.layout + ' sbn-cols' + names.length + '"><span></span>' +
            names.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</div>';
    }
    // A11Y_20260904. The market chips are a tablist; these two give each tab a
    // stable id and name the panel it controls, so a screen reader announces
    // "Game Lines, tab, selected, 1 of 7" and can jump to the board it labels.
    var BOARD_PANEL_ID = 'sbnBoardRows';
    function catTabId(key) {
        return 'sbnCat-' + String(key).replace(/[^A-Za-z0-9_-]/g, '');
    }

    function catNav() {
        var cats = categories();
        if (!cats.length) return '';
        var active = activeCat();
        var scope = scopedCat();
        var shown = boardGames(scope);
        var total = shown.reduce(function (n, g) { return n + scopedPrices(g, scope); }, 0);
        return '<div class="sbn-toolbar">' +
            '<span class="sbn-boardname">' + esc(sportMeta(state.sport).label) + '</span>' +
            // A11Y_20260904: these controls switch which market the board below
            // is showing, which is a tablist, so they say so. Roles and state
            // only - the classes, the markup order and the styling are
            // untouched, so nothing about the look or the click behaviour
            // changes. tabindex is roving (the selected tab is the one in the
            // tab order) and catTabId() ties each tab to the panel it labels.
            '<nav class="sbn-cats" role="tablist" aria-label="Market categories">' +
            cats.map(function (c) {
                var on = !!(active && c.key === active.key);
                return '<button type="button" role="tab" id="' + catTabId(c.key) +
                    '" class="sbn-cat' + (on ? ' is-on' : '') +
                    '" data-cat="' + esc(c.key) +
                    '" aria-selected="' + (on ? 'true' : 'false') +
                    '" aria-controls="' + BOARD_PANEL_ID +
                    '" tabindex="' + (on ? '0' : '-1') +
                    '" title="' + esc(c.long) + '">' +
                    esc(c.label) + '<i>' + c.games + '</i></button>';
            }).join('') +
            '</nav>' +
            '<span class="sbn-tally">' + shown.length + (shown.length === 1 ? ' game' : ' games') + ' \u00b7 ' + total.toLocaleString() + ' prices</span>' +
            '</div>';
    }

    // ---- Drawer: the whole market inventory for one game ---------------------
    function drawerGroup(g, key, title, book, items, open) {
        if (!items || !items.length) return '';
        var buckets = {}, order = [];
        items.forEach(function (i) {
            var side;
            if (key === 'player_props') side = (i.player || i.selection) + ' \u00b7 ' + (i.propLabel || '');
            else if (isTotal(String(i.marketType)) || key === 'alt_totals') side = String(i.side || i.selection).toLowerCase() === 'under' ? 'Under' : 'Over';
            else side = i.selection;
            if (!buckets[side]) { buckets[side] = []; order.push(side); }
            buckets[side].push(i);
        });
        /* SOCCER_DRAW_ROW_20261006. Rows came out in feed order and cells were
         * sorted by line with a moneyline read as line 0, so a club taking +0.5
         * showed ML then handicap while the club laying -0.5 showed handicap
         * then ML, the Draw sat under Over and Under, and the columns did not
         * line up. Rows now read like the board (away, home, Draw, Over,
         * Under, then anything else in feed order) and every row leads with
         * its moneyline, so the ML column is the same column on every row. */
        if (key !== 'player_props') {
            var rank = function (side) {
                if (side === g.away) return 0;
                if (side === g.home) return 1;
                if (side === 'Draw' || side === 'Tie') return 2;
                if (side === 'Over') return 3;
                if (side === 'Under') return 4;
                return 5;
            };
            order = order.map(function (side, idx) { return { side: side, idx: idx }; })
                .sort(function (a, b) { return (rank(a.side) - rank(b.side)) || (a.idx - b.idx); })
                .map(function (x) { return x.side; });
        }
        var body = order.map(function (side) {
            var list = buckets[side].slice().sort(function (a, b) {
                var ha = isH2H(String(a.marketType || '')) ? 0 : 1, hb = isH2H(String(b.marketType || '')) ? 0 : 1;
                return (ha - hb) || ((a.line || 0) - (b.line || 0));
            });
            var cells = list.map(function (i) {
                var mt = i.marketType;
                var ou = /^(Over|Under)$/.test(side);
                // A moneyline has no line to lead with, so the price is the hero there,
                // exactly as it is in the Moneyline column on the board.
                // SECOND_HALF_STRICT_20260912: num() reads a missing line as 0,
                // so a 2H moneyline rendered "0" here. Its type says it has no line.
                var noLine = i.line == null || (!!STRICT_CATS[key] && isH2H(String(mt)));
                // a moneyline has no line, and an empty left half reads as a
                // broken cell in a panel this wide, so it says what it is
                var top = ou ? ((side === 'Under' ? 'U ' : 'O ') + fmtLine(i.line))
                    : (noLine ? (INNING_CATS[key] ? 'Result' : 'ML') : fmtLine(i.line, !isOverUnder(mt, i.side)));
                var bottom = fmtOdds(i.odds);
                var sel = ou && key !== 'player_props' ? side : i.selection;
                var label = i.label || (sel + (noLine ? '' : ' ' + fmtLine(i.line)));
                return '<span class="sbn-dcell">' + chip({
                    top: top, bottom: bottom, sel: isSel(g, mt, sel, i.line),
                    data: pickData(g, mt, sel, label, i.line, i.odds, title, i.book || book)
                }) + '</span>';
            }).join('');
            return '<div class="sbn-drow"><span class="sbn-dside">' + esc(ouText(side)) + '</span><div class="sbn-dgrid">' + cells + '</div></div>';
        }).join('');
        return '<section class="sbn-dsec' + (open ? ' is-open' : '') + '"><h4>' + esc(title) +
            '<span class="sbn-count">' + items.length + '</span>' +
            (book ? '<span class="sbn-book">' + esc(book) + '</span>' : '') + '</h4>' + body + '</section>';
    }
    // ---- Player Props: one market at a time, grouped by player -------------
    // A football game posts several hundred player prices. Stacking them in one
    // list the way every other category is stacked is unreadable, and it also
    // read wrong: the generic renderer leads a rung with its line ("+3.5"),
    // which says nothing about which side of the number you are taking. So the
    // props panel gets its own market chips and its own row shape, where the
    // row is the PLAYER and every rung says Over or Under out loud.
    // Football props are filed under a category by the feed, so the chips are
    // Passing / Rushing / Receiving / Touchdowns / Kicking and the panel then
    // splits the chosen category into one section per market. A feed with no
    // category (MLB) keeps chipping by market, which is what it did before.
    var PROP_CAT_ORDER = ['passing', 'rushing', 'receiving', 'touchdowns', 'kicking', 'defense', 'other'];
    function propCatsOf(items) {
        var list = items || [];
        var grouped = list.length && list.some(function (i) { return i.propGroup; });
        var seen = {}, label = {}, order = [];
        list.forEach(function (i) {
            var k = grouped ? (i.propGroup || 'other') : (i.propLabel || 'Player Props');
            if (seen[k] == null) { seen[k] = 0; order.push(k); label[k] = grouped ? (i.propGroupLabel || 'Other') : k; }
            seen[k]++;
        });
        if (grouped) {
            order.sort(function (a, b) {
                var ia = PROP_CAT_ORDER.indexOf(a), ib = PROP_CAT_ORDER.indexOf(b);
                return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
            });
        }
        return order.map(function (k) {
            return { key: k, label: label[k], n: seen[k], grouped: grouped };
        });
    }
    function propCatKey(item, grouped) {
        return grouped ? (item.propGroup || 'other') : (item.propLabel || 'Player Props');
    }
    function drawerPlayerProps(g, title, book, items) {
        var byPlayer = {}, order = [];
        (items || []).forEach(function (i) {
            var p = i.player || i.selection || '—';
            if (!byPlayer[p]) { byPlayer[p] = []; order.push(p); }
            byPlayer[p].push(i);
        });
        var body = order.map(function (p) {
            var list = byPlayer[p].slice().sort(function (a, b) {
                return ((a.line == null ? 0 : a.line) - (b.line == null ? 0 : b.line))
                    || (String(a.side).toLowerCase() === 'under' ? 1 : -1);
            });
            // The feed's own name for the club, not a shortened one. Taking the
            // last word reads as the nickname for a pro club ("Detroit Tigers"
            // -> Tigers) and as nonsense for a college one ("Miami Florida" ->
            // Florida, "North Carolina State" -> State), which is exactly what
            // it did once college props arrived. The badge is small caps and
            // wraps cleanly, so the full name stays.
            var team = (list[0] && list[0].playerTeam) || '';
            var cells = list.map(function (i) {
                var top = (String(i.side).toLowerCase() === 'under' ? 'U ' : 'O ') + fmtLine(i.line);
                return '<span class="sbn-dcell">' + chip({
                    top: top, bottom: fmtOdds(i.odds),
                    sel: isSel(g, i.marketType, i.selection, i.line),
                    data: pickData(g, i.marketType, i.selection,
                        i.label || (i.selection + ' ' + fmtLine(i.line)),
                        i.line, i.odds, title, i.book || book)
                }) + '</span>';
            }).join('');
            return '<div class="sbn-drow sbn-drow--prop"><span class="sbn-dside">' + esc(p) +
                (team ? '<em class="sbn-dteam">' + esc(team) + '</em>' : '') +
                '</span><div class="sbn-dgrid">' + cells + '</div></div>';
        }).join('');
        return '<section class="sbn-dsec is-open"><h4>' + esc(title) +
            '<span class="sbn-count">' + (items || []).length + '</span>' +
            (book ? '<span class="sbn-book">' + esc(book) + '</span>' : '') + '</h4>' + body + '</section>';
    }

    // The expanded view is a wide panel, not a sidebar: it carries the whole
    // market inventory for one game, so it gets category tabs of its own and
    // shows one category at a time rather than stacking every price in a
    // column 84px wide.
    /* PROPS_LAZY_20260911. What the user sees while, or instead of, props.
     * Never a status code, never a stack trace, never an empty panel. A retry
     * is offered only when retrying can actually change the answer. */
    function propsStatusHtml(g) {
        var api = propsApi();
        if (!api) {
            // props-state.js did not load. Say so; never a blank panel.
            return '<div class="sbn-note">Player props are unavailable on this page. Refresh to try again.</div>';
        }
        var st = state.props[g.id];
        var v = st || api.loadingView((g.groups.player_props || {}).totalItems || 0);
        return api.noteHtml(v, g.id, esc);
    }

    function drawerCats(g) {
        var out = [];
        if (g.main && ((g.main.spread || []).length + (g.main.total || []).length + (g.main.h2h || []).length))
            out.push({ key: 'game_lines', label: 'Game Lines' });
        // PROPS_LAZY_20260911: a lazy group has no items yet but does have a
        // count, and the tab has to exist for the user to be able to ask for it.
        Object.keys(g.groups).filter(function (k) {
            var grp = g.groups[k];
            return !LINE_GROUPS[k] && (grp.items.length || grp.totalItems > 0);
        })
            .sort(function (a, b) {
                var ia = CAT_ORDER.indexOf(a), ib = CAT_ORDER.indexOf(b);
                if (ia < 0) ia = 99; if (ib < 0) ib = 99;
                return ia - ib || a.localeCompare(b);
            })
            .forEach(function (k) { out.push({ key: k, label: g.groups[k].label || k }); });
        return out;
    }
    // Stable ids so the toggle can name the region it opens and each tab can
    // name the panel it labels.
    function expId(gid) { return 'sbnExp-' + String(gid).replace(/[^A-Za-z0-9_-]/g, ''); }
    function expTabId(gid, key) { return expId(gid) + '-t-' + String(key).replace(/[^A-Za-z0-9_-]/g, ''); }
    function expPanelId(gid) { return expId(gid) + '-panel'; }

    // INLINE_EXPAND_20260909. The market inventory renders INSIDE the game card,
    // directly under the prices that card is already showing, so the matchup
    // header, the rest of the slate and the pick slip all stay where they were.
    // No overlay, no backdrop, no scroll lock: the only thing that changes on
    // the page is that one card gets taller.
    function expandHtml(g) {
        var cats = drawerCats(g);
        var scope = scopedCat();
        if (scope) cats = cats.filter(function (c) { return c.key === scope; });
        var on = null;
        for (var c = 0; c < cats.length; c++) if (cats[c].key === state.drawerCat) on = cats[c];
        if (!on) on = cats[0];
        var secs = '';
        var pcats = [], onProp = null;
        if (on && on.key === 'game_lines') {
            var mainItems = [];
            (g.main.spread || []).forEach(function (x) { mainItems.push({ selection: x.selection, label: x.selection + ' ' + fmtLine(x.line, true), line: x.line, odds: x.odds, marketType: 'spreads' }); });
            (g.main.total || []).forEach(function (x) { mainItems.push({ selection: x.selection, label: x.selection + ' ' + fmtLine(x.line), line: x.line, odds: x.odds, marketType: 'totals', side: x.selection }); });
            (g.main.h2h || []).forEach(function (x) { mainItems.push({ selection: x.selection, label: x.selection + ' ML', line: null, odds: x.odds, marketType: 'h2h' }); });
            secs = drawerGroup(g, 'game_lines', 'Game Lines', g.main.book, mainItems, true);
        } else if (on && on.key === 'player_props') {
            var pgrp = g.groups.player_props;
            /* PROPS_LAZY_20260911. The group can legitimately be empty here:
             * the board ships it as a shell and the prices arrive from the
             * per-game endpoint. Paint the load state instead of an empty
             * panel, and never show a raw failure. */
            if (!pgrp.items.length) {
                secs = propsStatusHtml(g);
                pcats = [];
            } else {
            pcats = propCatsOf(pgrp.items);
            for (var q = 0; q < pcats.length; q++) if (pcats[q].key === state.drawerProp) onProp = pcats[q];
            if (!onProp) onProp = pcats[0];
            var wantProp = onProp ? onProp.key : null;
            var isGrouped = !!(onProp && onProp.grouped);
            var pitems = (pgrp.items || []).filter(function (i) { return propCatKey(i, isGrouped) === wantProp; });
            if (isGrouped) {
                // A category holds several markets (Passing = yards, TDs,
                // attempts, completions, interceptions), so it is split into one
                // section per market rather than listed as one run of players.
                var byMkt = {}, mktOrder = [];
                pitems.forEach(function (i) {
                    var k = i.propLabel || 'Player Props';
                    if (!byMkt[k]) { byMkt[k] = []; mktOrder.push(k); }
                    byMkt[k].push(i);
                });
                secs = mktOrder.map(function (k) {
                    return drawerPlayerProps(g, k, pgrp.book, byMkt[k]);
                }).join('');
            } else {
                secs = drawerPlayerProps(g, (onProp && onProp.label) || (pgrp.label || 'Player Props'), pgrp.book, pitems);
            }
            }
        } else if (on) {
            var grp = g.groups[on.key];
            secs = drawerGroup(g, on.key, grp.label || on.key, grp.book, grp.items, true);
        }
        var league = { NBA:'basketball_nba', NFL:'americanfootball_nfl', MLB:'baseball_mlb', NHL:'icehockey_nhl' }[state.sport];
        if (league && g.away && g.home && !CONTEST_MODE && on && on.key === 'game_lines') {
            secs += '<div style="padding:12px;display:flex;gap:12px;flex-wrap:wrap">Backtest moneyline picks ' +
                [g.away,g.home].map(function (name) {
                    return '<a style="text-decoration:underline;color:inherit" href="/model-builder/?from=sportsbook&amp;league='
                        + league + '&amp;team=' + encodeURIComponent(name) + '">' + esc(name) + '</a>';
                }).join('') + '</div>';
        }
        var nav = cats.map(function (c) {
            var isOn = !!(on && c.key === on.key);
            return '<button type="button" role="tab" id="' + expTabId(g.id, c.key) +
                '" class="sbn-dcat' + (isOn ? ' is-on' : '') +
                '" data-dcat="' + esc(c.key) + '" data-dgame="' + esc(g.id) +
                '" aria-selected="' + (isOn ? 'true' : 'false') +
                '" aria-controls="' + expPanelId(g.id) +
                '" tabindex="' + (isOn ? '0' : '-1') + '">' + esc(c.label) + '</button>';
        }).join('');
        return '<div class="sbn-expand" id="' + expId(g.id) + '">' +
            (cats.length ? '<nav class="sbn-dcats" role="tablist" aria-label="Markets for ' +
                esc(g.away + ' vs ' + g.home) + '">' + nav + '</nav>' : '') +
            (pcats.length > 1 ? '<nav class="sbn-dprops" aria-label="Player prop markets">' + pcats.map(function (c) {
                return '<button type="button" class="sbn-dprop' + (onProp && c.key === onProp.key ? ' is-on' : '') +
                    '" data-dprop="' + esc(c.key) + '" data-dgame="' + esc(g.id) + '">' + esc(c.label) +
                    '<span class="sbn-dpropn">' + c.n + '</span></button>';
            }).join('') + '</nav>' : '') +
            '<div class="sbn-dbody" id="' + expPanelId(g.id) + '" role="tabpanel"' +
            (on ? ' aria-labelledby="' + expTabId(g.id, on.key) + '"' : '') + '>' +
            (secs || '<div class="sbn-note">No markets are posted for this game.</div>') + '</div>' +
            '<div class="sbn-expfoot">' +
            '<button type="button" class="sbn-expclose" data-drawerclose="1">' +
            'Collapse<span class="sbn-expmatch"> ' + esc(g.away) + ' vs ' + esc(g.home) + '</span></button>' +
            (state.picks.length
                ? '<span class="sbn-expslip"><b>' + state.picks.length + '</b> ' +
                  (state.picks.length === 1 ? 'selection' : 'selections') + ' on your slip</span>'
                : '') +
            '</div></div>';
    }

    /* SUBMIT_CONFIRMATION_20260907
       The panel that answers "did that work?". It sits at the top of the slip,
       above everything else, and it is built from the confirmed rows, so it can
       name the pick back rather than say something generic. Market-agnostic:
       every board writes p.label and p.game the same way, so a total, a prop and
       a moneyline all read correctly here with no per-sport branch. */
    function confirmHtml() {
        var c = state.confirm;
        if (!c || !c.items.length) return '';
        var rows = c.items.map(function (it) {
            return '<li class="sbn-okrow"><span class="sbn-oksel">' + esc(ouText(it.label)) + ' <b>' + fmtOdds(it.odds) + '</b></span>' +
                '<span class="sbn-okgame">' + esc(it.game) + (it.groupLabel ? ' &middot; ' + esc(it.groupLabel) : '') + '</span></li>';
        }).join('');
        return '<div class="sbn-ok" role="status">' +
            '<div class="sbn-okhead"><span class="sbn-okico" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M20 6 9 17l-5-5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '</span><strong>Pick' + (c.items.length === 1 ? '' : 's') + ' submitted</strong></div>' +
            '<ul class="sbn-oklist">' + rows + '</ul>' +
            '<p class="sbn-oknote">' + (c.items.length === 1 ? 'Your pick has' : 'Your picks have') + ' been added to your record.</p>' +
            '<a class="sbn-okcta" href="/my-pending-picks/">View pending picks</a>' +
            '</div>';
    }
    /* DUPLICATE_PICK_GUARD_20260911
       A wager may exist on the record exactly once. When the API refuses a
       submit because the member already holds it, the slip does not say
       "could not be saved" -- that would read like a glitch and invite another
       press. It names the pick they already have and offers the only honest way
       to put more behind it: add the units to that ticket, which stays one pick
       and grades once. */
    function dupesHtml() {
        if (!state.dupes.length) return '';
        var rows = state.dupes.map(function (d, i) {
            var ex = d.existing || {};
            var desc = ex.description || d.label;
            // UNIT_CAP_PER_WAGER_20260911: one wager carries at most five units,
            // so the control here can only ever offer the room that is left. At
            // the ceiling there is no control at all, because a button that is
            // going to be refused is worse than a sentence saying why.
            var cap = maxUnitsPerWager(d);
            var room = unitsRoom(d);
            var chosen = chosenAdd(d);
            var atCap = room <= 0;
            // Said in full whenever what they asked for does not fit, which is
            // the moment the number on the control stops matching the slip.
            var capNote = (!atCap && Number(d.units) > room)
                ? '<p class="sbn-oknote">This wager has a ' + cap + '-unit maximum. You currently have ' +
                  fmtUnits(ex.units) + 'u on this pick, so you can add up to ' + fmtUnits(room) + 'u more.</p>'
                : '';
            var control = '<div class="sbn-dupunits">' +
                '<label for="sbnDupU' + i + '">Add</label>' +
                '<button type="button" class="sbn-step" data-dupstep="' + i + '" data-dir="-1" aria-label="Fewer units"' +
                (d.busy || chosen <= 0.5 ? ' disabled' : '') + '>&minus;</button>' +
                '<input id="sbnDupU' + i + '" type="number" min="0.5" max="' + room + '" step="0.5" value="' + chosen +
                '" data-dupunitsinput="' + i + '"' + (d.busy ? ' disabled' : '') + '>' +
                '<button type="button" class="sbn-step" data-dupstep="' + i + '" data-dir="1" aria-label="More units"' +
                (d.busy || chosen >= room ? ' disabled' : '') + '>+</button>' +
                '<span class="sbn-dupmax">of ' + fmtUnits(room) + 'u available</span>' +
                '</div>';
            var action = d.done
                ? '<p class="sbn-oknote">' + esc(d.done) + '</p>'
                : (atCap
                    ? '<p class="sbn-oknote"><span class="sbn-dupcap">MAX ' + cap + 'U</span> This wager is already at the ' +
                      cap + '-unit maximum, so there is nothing to add.</p>'
                    : capNote + control +
                      '<div class="sbn-dupacts">' +
                        '<button type="button" class="sbn-okcta sbn-dupadd" data-addunits="' + i + '"' +
                        (d.busy ? ' disabled' : '') + '>' +
                        (d.busy ? 'Adding&hellip;' : 'Add ' + fmtUnits(chosen) + (chosen === 1 ? ' unit' : ' units') + ' to my existing pick') +
                        '</button>' +
                        '<button type="button" class="sbn-clear" data-dupdismiss="' + i + '">Keep it as it is</button>' +
                      '</div>');
            return '<li class="sbn-okrow">' +
                '<span class="sbn-oksel">You already have this pick: ' + esc(desc) + '</span>' +
                '<span class="sbn-okgame">' + esc(d.game || '') +
                (ex.ticket ? ' &middot; Ticket #' + esc(ex.ticket) : '') +
                (ex.units != null ? ' &middot; ' + fmtUnits(ex.units) + 'u of ' + cap + 'u on it now' : '') + '</span>' +
                action + '</li>';
        }).join('');
        return '<div class="sbn-fail sbn-dup" role="alert">' +
            '<div class="sbn-okhead"><span class="sbn-failico" aria-hidden="true">!</span>' +
            '<strong>You cannot submit the same pick twice</strong></div>' +
            '<ul class="sbn-oklist">' + rows + '</ul>' +
            '</div>';
    }
    // ---- the five-unit ceiling, as the slip presents it ---------------------
    // The server is the authority: it refuses anything over the cap whatever
    // the page does. These read the room IT reported, so the control can never
    // offer a number the API is going to turn down.
    function maxUnitsPerWager(d) {
        var cap = d && d.existing && d.existing.max_units_per_wager;
        return Number(cap) > 0 ? Number(cap) : 5;
    }
    function fmtUnits(n) {
        var v = Math.round(Number(n) * 100) / 100;
        return String(Number.isFinite(v) ? v : 0);
    }
    /** Units still available on the wager they already hold. 0 means it is full. */
    function unitsRoom(d) {
        var room = d && d.existing && d.existing.units_remaining;
        room = (room == null) ? maxUnitsPerWager(d) : Number(room);
        return room > 0 ? Math.round(room * 100) / 100 : 0;
    }
    /** What the control is set to: their own figure, held inside the room left. */
    function chosenAdd(d) {
        var room = unitsRoom(d);
        if (room <= 0) return 0;
        var want = (d.add == null) ? Number(d.units) : Number(d.add);
        if (!(want > 0)) want = 0.5;
        return Math.round(Math.min(Math.max(want, 0.5), room) * 100) / 100;
    }
    function setDupUnits(i, value) {
        var d = state.dupes[i];
        if (!d || d.busy || d.done) return;
        d.add = value;
        d.add = chosenAdd(d);
        paintSlip();
    }
    function addUnitsToExisting(i) {
        var d = state.dupes[i];
        if (!d || d.busy || d.done) return;
        var room = chosenAdd(d);
        if (room <= 0) return;
        var client = window.api;
        if (!client || typeof client.addUnitsToPick !== 'function') {
            d.done = 'Adding units is unavailable right now. Your existing pick is unchanged.';
            paintSlip();
            return;
        }
        d.busy = true;
        paintSlip();
        client.addUnitsToPick(d.existing.id, room, d.stakeMode).then(function (res) {
            d.busy = false;
            d.done = 'Added ' + room + (room === 1 ? ' unit. ' : ' units. ') +
                'Ticket #' + (d.existing.ticket || d.existing.id) + ' is now ' +
                (res && res.units_after != null ? res.units_after + 'u ' : '') +
                'and still grades as one pick.';
            toast('Units added to your existing pick.');
            announce(d.done);
            paintSlip();
        }).catch(function (err) {
            d.busy = false;
            d.done = (err && err.message) ? err.message : 'Those units could not be added. Your existing pick is unchanged.';
            toast('Units could not be added.', 'bad');
            announce(d.done);
            paintSlip();
        });
    }

    function subErrorHtml() {
        if (!state.subError) return '';
        return '<div class="sbn-fail" role="alert">' +
            '<span class="sbn-failico" aria-hidden="true">!</span>' +
            '<span>' + esc(state.subError) + '</span></div>';
    }

    function slipHtml() {
        var n = state.picks.length;
        var rows = state.picks.map(function (p, i) {
            var st = stakeFor(p);
            var oNum = Number(p.odds);
            var beTxt = (isFinite(oNum) && (oNum <= -100 || oNum >= 100))
                ? (' &middot; <span style="color:#54e6ff;font-weight:700;" data-sbn-be="1">BE ' +
                    (oNum < 0 ? (Math.abs(oNum) / (Math.abs(oNum) + 100)) * 100 : (100 / (oNum + 100)) * 100).toFixed(1) + '%</span>')
                : '';
            return '<div class="sbn-sliprow">' +
                '<div class="sbn-slipmain"><div class="sbn-slipsel">' + esc(ouText(p.label)) + '</div>' +
                '<div class="sbn-slipgame">' + esc(p.game) + '</div>' +
                '<div class="sbn-slipmeta">' + esc(p.groupLabel || 'Full Game') + ' &middot; <b>' + fmtOdds(p.odds) + '</b>' +
                beTxt +
                (p.book ? ' &middot; ' + esc(p.book) : '') + '</div></div>' +
                '<button type="button" class="sbn-slipx" data-remove="' + i + '" aria-label="Remove ' + esc(ouText(p.label)) + '">&times;</button>' +
                // A11Y_20260904: the "Units" label was floating free - no `for`,
                // so it named nothing and the field leaned on an aria-label that
                // duplicated it. Associated properly now, one id per slip row.
                '<div class="sbn-slipunits"><label for="sbnUnits' + i + '">Units</label>' +
                '<button type="button" class="sbn-step" data-units="' + i + '" data-dir="-1" aria-label="Decrease units">&minus;</button>' +
                '<input id="sbnUnits' + i + '" type="number" min="0.5" max="5" step="0.5" value="' + p.units + '" data-unitsinput="' + i + '">' +
                '<button type="button" class="sbn-step" data-units="' + i + '" data-dir="1" aria-label="Increase units">+</button>' +
                '<span class="sbn-slipcalc">' + (state.stakeMode === 'to_win' ? 'Risk ' + (Math.round(st.risk * 100) / 100) : 'To win ' + (Math.round(st.win * 100) / 100)) + 'u</span>' +
                '</div></div>';
        }).join('');
        var totalRisk = state.picks.reduce(function (a, p) { return a + stakeFor(p).risk; }, 0);
        var totalWin = state.picks.reduce(function (a, p) { return a + stakeFor(p).win; }, 0);
        return confirmHtml() + dupesHtml() + subErrorHtml() +
            '<div class="sbn-sliphead"><h3>Pick slip</h3><span class="sbn-slipcount">' + n + '</span>' +
            (n ? '<button type="button" class="sbn-clear" data-clear="1">Clear</button>' : '') + '</div>' +
            (n ? '<div class="sbn-mode" role="group" aria-label="Stake mode">' +
                '<button type="button" class="sbn-modebtn' + (state.stakeMode === 'risk' ? ' is-on' : '') + '" data-mode="risk">Risk</button>' +
                '<button type="button" class="sbn-modebtn' + (state.stakeMode === 'to_win' ? ' is-on' : '') + '" data-mode="to_win">To win</button></div>' : '') +
            '<div class="sbn-sliplist">' + (n ? rows : '<div class="sbn-slipempty"><strong>Your slip is empty</strong>Tap any price to add a pick.</div>') + '</div>' +
            (n ? '<div class="sbn-sliptotals"><span>Total risk <b>' + (Math.round(totalRisk * 100) / 100) + 'u</b></span>' +
                '<span>To win <b>' + (Math.round(totalWin * 100) / 100) + 'u</b></span></div>' +
                '<div style="margin:6px 0 8px;text-align:center;font-size:11.5px;"><a href="/pro/picks/#board" style="color:#54e6ff;text-decoration:none;font-weight:700;" data-sbn-consensus="1">Compare with Watchdog 25+ Consensus \u2197</a></div>' +
                '<button type="button" class="sbn-submit" id="sbnSubmit">Lock ' + n + (n === 1 ? ' pick' : ' picks') + '</button>' : '');
    }

    /* ---- The 2ND HALF panel -------------------------------------------------
       Sits at the top of the board so a game reaching halftime is impossible to
       miss, and reads exactly like every other lines category underneath it. */
    var LIVE_CAT = { key: 'second_half', label: '2nd Half', long: 'Second Half', layout: 'lines', live: true };

    function liveScoreLine(g) {
        var ht = g.live && g.live.halftime_score;
        if (ht && Number.isFinite(Number(ht.home)) && Number.isFinite(Number(ht.away))) {
            return esc(g.away) + ' ' + ht.away + ', ' + esc(g.home) + ' ' + ht.home + ' at the half';
        }
        var live = g.live || {};
        if (live.away_score != null && live.home_score != null) {
            return esc(g.away) + ' ' + live.away_score + ', ' + esc(g.home) + ' ' + live.home_score;
        }
        return '';
    }

    function liveCard(g, cols) {
        var body = '<div class="sbn-trow"><span class="sbn-tname">' + crest(g.away) + '<b>' + esc(g.away) + '</b></span>' +
            linesCells(g, LIVE_CAT, g.away, true, cols) + '</div>' +
            '<div class="sbn-trow"><span class="sbn-tname">' + crest(g.home) + '<b>' + esc(g.home) + '</b></span>' +
            linesCells(g, LIVE_CAT, g.home, false, cols) + '</div>';
        var book = (g.groups.second_half || {}).book;
        return '<article class="sbn-row sbn-row--lines sbn-cols' + cols.length + ' is-2h" data-game="' + esc(g.id) + '">' +
            '<div class="sbn-rowtop">' +
            '<span class="sbn-2hpill">Halftime</span>' +
            '<span class="sbn-rowtime">' + liveScoreLine(g) + '</span>' +
            (book ? '<span class="sbn-2hbook">' + esc(book) + '</span>' : '') +
            '</div>' +
            '<div class="sbn-teams">' + body + '</div></article>';
    }

    function liveHtml() {
        if (!LIVE_SPORTS[state.sport]) return '';
        var games = state.live.games;
        if (!games.length) {
            if (state.live.loading) {
                return '<section class="sbn-2h is-quiet"><div class="sbn-2hhead">' +
                    '<span class="sbn-2hbadge">2nd Half</span>' +
                    '<span class="sbn-2hsub">Checking for games at halftime\u2026</span></div></section>';
            }
            return '';
        }
        // Only the columns the books have actually posted across these games.
        var has = { spread: false, total: false, h2h: false };
        games.forEach(function (g) {
            var m = catLines(g, 'second_half');
            if (!m) return;
            if ((m.spread || []).length) has.spread = true;
            if ((m.total || []).length) has.total = true;
            if ((m.h2h || []).length) has.h2h = true;
        });
        var cols = [];
        if (has.spread) cols.push('spread');
        if (has.total) cols.push('total');
        if (has.h2h) cols.push('h2h');
        if (!cols.length) return '';
        var names = cols.map(function (c) { return COL_NAME[c]; });
        return '<section class="sbn-2h" aria-label="Second half betting">' +
            '<div class="sbn-2hhead">' +
            '<span class="sbn-2hbadge">2nd Half</span>' +
            '<h2 class="sbn-2htitle">Second half is open</h2>' +
            '<span class="sbn-2hsub">' + games.length + (games.length === 1 ? ' game' : ' games') +
            ' at halftime. These settle on the second half only, and they close when it kicks off.</span>' +
            '</div>' +
            '<div class="sbn-colhead sbn-colhead--lines sbn-colhead--2h sbn-cols' + cols.length + '"><span></span>' +
            names.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</div>' +
            games.map(function (g) { return liveCard(g, cols); }).join('') +
            '</section>';
    }

    /* SLIP_PAINT_20261025
       Changing units, the stake mode, or locking a pick used to call render(),
       which replaces #sbnBoard. The pro funnel watches that subtree and puts a
       chip line back on every game a moment later. Lines above the viewport
       make scroll anchoring move the document, and the page's smooth scroll
       animates that jump against the user. These paths only change the slip
       and the selected-chip marker, so they must not rebuild the board. */
    function blurSlipFocus() {
        var slip = el('sbnSlip');
        var ae = document.activeElement;
        if (!slip || !ae || !slip.contains(ae) || ae === slip) return;
        if (!slip.hasAttribute('tabindex')) slip.setAttribute('tabindex', '-1');
        try { slip.focus({ preventScroll: true }); }
        catch (e) { try { ae.blur(); } catch (e2) {} }
    }
    function updateBar() {
        var bar = el('sbnBar');
        if (!bar) return;
        bar.classList.toggle('is-on', state.picks.length > 0);
        var text = bar.querySelector('.sbn-bartext');
        if (text) {
            text.textContent = state.picks.length
                ? state.picks.length + (state.picks.length === 1 ? ' pick' : ' picks') + ' on your slip'
                : (state.confirm ? 'Pick submitted to your record' : 'Tap a price to start');
        }
        bar.classList.toggle('is-ok', !state.picks.length && !!state.confirm);
    }
    function syncChips() {
        var nodes = document.querySelectorAll('.sbn-chip[data-pick]');
        for (var i = 0; i < nodes.length; i++) {
            var btn = nodes[i];
            var data = null;
            try { data = JSON.parse(btn.getAttribute('data-pick')); } catch (e) { continue; }
            var on = !!(data && findPick(pickKey(data)) >= 0);
            btn.classList.toggle('is-sel', on);
            if (on) btn.setAttribute('aria-pressed', 'true');
            else btn.removeAttribute('aria-pressed');
        }
    }
    function paintSlip() {
        var slip = el('sbnSlip');
        if (slip) {
            var html = slipHtml();
            blurSlipFocus();
            slip._sbnHtml = html;
            slip.innerHTML = html;
        }
        updateBar();
    }
    function money(n) { return Math.round(n * 100) / 100; }
    function calcText(p) {
        var st = stakeFor(p);
        return state.stakeMode === 'to_win'
            ? ('Risk ' + money(st.risk) + 'u')
            : ('To win ' + money(st.win) + 'u');
    }
    function paintTotals() {
        var box = document.querySelector('#sbnSlip .sbn-sliptotals');
        if (!box) return false;
        var totalRisk = 0, totalWin = 0, i;
        for (i = 0; i < state.picks.length; i++) {
            var st = stakeFor(state.picks[i]);
            totalRisk += st.risk;
            totalWin += st.win;
        }
        var spans = box.querySelectorAll('span');
        if (spans[0]) spans[0].innerHTML = 'Total risk <b>' + money(totalRisk) + 'u</b>';
        if (spans[1]) spans[1].innerHTML = 'To win <b>' + money(totalWin) + 'u</b>';
        return true;
    }
    function paintUnits(i) {
        var p = state.picks[i];
        var input = p && document.getElementById('sbnUnits' + i);
        if (!p || !input) { paintSlip(); return; }
        var shown = String(p.units);
        if (input.value !== shown) input.value = shown;
        var row = input.closest('.sbn-sliprow');
        var calc = row && row.querySelector('.sbn-slipcalc');
        if (calc) calc.textContent = calcText(p);
        if (!paintTotals()) paintSlip();
    }
    function paintStakeMode() {
        var btns = document.querySelectorAll('#sbnSlip .sbn-modebtn');
        if (!btns.length) { paintSlip(); return; }
        for (var b = 0; b < btns.length; b++) {
            btns[b].classList.toggle('is-on', btns[b].getAttribute('data-mode') === state.stakeMode);
        }
        for (var i = 0; i < state.picks.length; i++) paintUnits(i);
    }

    function render() {
        /* PROPS_LAZY_20260911. One hook for every way the Player Props tab can
         * be opened: click, the in-card tab row, keyboard arrow navigation, a
         * "See every" button, or a future path nobody has written yet. Hooking
         * render() rather than each handler is what keeps those in step. It
         * runs BEFORE the HTML is built, so the pass that opens the panel is
         * also the pass that paints the loading row. loadProps is idempotent
         * and never calls render() synchronously, so this cannot recurse. */
        if (state.drawer && state.drawerCat === 'player_props') {
            for (var gi = 0; gi < state.games.length; gi++) {
                if (state.games[gi].id === state.drawer) { loadProps(state.games[gi]); break; }
            }
        }
        publishPropsDebug();
        var rail = el('sbnRail');
        if (rail && !rail.dataset.built) {
            rail.innerHTML = SPORTS.map(function (s) {
                return '<button type="button" class="sbn-railbtn" data-sport="' + esc(s.key) + '">' +
                    '<b>' + esc(s.label) + '</b><small>' + esc(s.sub) + '</small></button>';
            }).join('');
            rail.dataset.built = '1';
        }
        if (rail) {
            [].forEach.call(rail.querySelectorAll('.sbn-railbtn'), function (b) {
                b.classList.toggle('is-on', b.getAttribute('data-sport') === state.sport);
            });
        }
        var title = el('sbnTitle'); if (title) title.textContent = sportMeta(state.sport).label + ' board';
        var board = el('sbnBoard');
        if (board) {
            // The halftime panel renders in every board state, including the ones
            // with no pre-game slate left to show: a game reaching halftime is
            // exactly when the rest of the board has emptied out.
            var liveSection = liveHtml();
            var html;
            if (state.loading) html = liveSection + '<div class="sbn-note">Loading ' + esc(sportMeta(state.sport).label) + ' odds…</div>';
            else if (state.error) html = liveSection + '<div class="sbn-note">' + esc(state.error) + '</div>';
            else if (!state.games.length) html = liveSection + '<div class="sbn-note">No upcoming ' + esc(sportMeta(state.sport).label) + ' games with posted odds right now.</div>';
            else {
                var cat = activeCat();
                var cols = cat.layout === 'lines' ? linesCols(cat) : null;
                var shownGames = boardGames(scopedCat());
                // The rows are the tab's panel. An unstyled block wrapper: it
                // adds no padding, border or display of its own, so the column
                // header and the rows lay out exactly as they did.
                html = liveSection + catNav() +
                    '<div id="' + BOARD_PANEL_ID + '" role="tabpanel" aria-labelledby="' +
                    catTabId(cat.key) + '">' +
                    colHead(cat, cols) +
                    (!shownGames.length ? '<div class="sbn-note">No ' + esc(cat.label) + ' lines available.</div>' : '') +
                    (function () {
                        var lastDay = '';
                        return shownGames.map(function (g) {
                            var key = dayKey(g.when), bar = '';
                            if (key && key !== lastDay) {
                                lastDay = key;
                                bar = '<div class="sbn-daybar">' + esc(dayLabel(g.when)) + '</div>';
                            }
                            return bar + gameCard(g, cat, cols);
                        }).join('');
                    })() +
                    '</div>';
            }
            // An unchanged odds refresh must not wipe the rows. A real price
            // change still rebuilds them. The pro chip lines live in those
            // rows, so a bare wipe shortens the board until the funnel paints
            // them back. Hold the lines across the swap and put them on the
            // same games before the browser paints. ODDS_HEIGHT_20261025
            if (board._sbnHtml !== html) {
                var heldLines = [];
                var oldLines = board.querySelectorAll('article.sbn-row .tpf-chipline');
                var hi;
                for (hi = 0; hi < oldLines.length; hi++) {
                    var oldRow = oldLines[hi].closest('article.sbn-row');
                    var gid = oldRow && oldRow.getAttribute('data-game');
                    if (!gid) continue;
                    heldLines.push({ gid: gid, node: oldLines[hi] });
                }
                for (hi = 0; hi < heldLines.length; hi++) {
                    var held = heldLines[hi].node;
                    if (held.parentNode) held.parentNode.removeChild(held);
                }
                board._sbnHtml = html;
                board.innerHTML = html;
                var nextRows = board.querySelectorAll('article.sbn-row[data-game]');
                var rowByGame = {};
                for (hi = 0; hi < nextRows.length; hi++) rowByGame[nextRows[hi].getAttribute('data-game')] = nextRows[hi];
                for (hi = 0; hi < heldLines.length; hi++) {
                    var dest = rowByGame[heldLines[hi].gid];
                    if (!dest || dest.querySelector('.tpf-chipline')) continue;
                    var rowTop = dest.querySelector('.sbn-rowtop');
                    if (rowTop && rowTop.parentNode === dest) dest.insertBefore(heldLines[hi].node, rowTop.nextSibling);
                    else dest.insertBefore(heldLines[hi].node, dest.firstChild);
                }
            }
        }
        if (board) recoverSlip(board);
        var slip = el('sbnSlip');
        if (slip) {
            var slipNext = slipHtml();
            if (slip._sbnHtml !== slipNext) {
                blurSlipFocus();
                slip._sbnHtml = slipNext;
                slip.innerHTML = slipNext;
            }
        }
        // INLINE_EXPAND_20260909. The deep markets render inside the game card
        // now, so the old body-level overlay mount is emptied and the page is
        // never scroll-locked.
        var dw = el('sbnDrawer');
        if (dw) { dw.innerHTML = ''; dw.classList.remove('is-open'); }
        document.documentElement.classList.remove('sbn-locked');
        if (state.drawer) showActiveTab();
        updateBar();
    }

    // ---- events -------------------------------------------------------------

    // A11Y_20260904: a tablist is expected to be walked with the arrow keys,
    // Home and End - that is what the roving tabindex is for. Only fires when
    // focus is already on a market tab, so it takes no key away from the page.
    // Selecting re-renders the tablist and throws away the focused node, so
    // focus is put back on its replacement or the next arrow press would go
    // nowhere.
    function onTabKey(ev) {
        if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft'
            && ev.key !== 'Home' && ev.key !== 'End') return;
        var t = ev.target;
        var current = t && t.closest && t.closest('.sbn-cats [role="tab"], .sbn-dcats [role="tab"]');
        if (!current) return;
        var inCard = !!current.getAttribute('data-dgame');
        var list = current.parentNode;
        var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
        var i = tabs.indexOf(current);
        if (i === -1) return;
        var next;
        if (ev.key === 'Home') next = tabs[0];
        else if (ev.key === 'End') next = tabs[tabs.length - 1];
        else next = tabs[(i + (ev.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        if (!next || next === current) return;
        ev.preventDefault();
        if (inCard) {
            var cardGame = next.getAttribute('data-dgame');
            state.drawer = cardGame;
            state.drawerCat = next.getAttribute('data-dcat');
            state.drawerProp = null;
            render();
            var inCardNext = document.getElementById(expTabId(cardGame, state.drawerCat));
            if (inCardNext) inCardNext.focus({ preventScroll: true });
            return;
        }
        var key = next.getAttribute('data-cat');
        next.focus();
        state.cat = key;
        render();
        var replacement = document.getElementById(catTabId(key));
        if (replacement && replacement !== document.activeElement) replacement.focus();
    }

    // Collapsing rebuilds the board, so the button that was clicked is gone.
    // Focus goes back to the card's own toggle, which is where the user was.
    function collapse(focusToggle) {
        var gid = state.drawer;
        state.drawer = null; state.drawerCat = null; state.drawerProp = null;
        render();
        if (!focusToggle || !gid) return;
        var card = cardFor(gid);
        var btn = card && card.querySelector('.sbn-deep');
        if (btn) { btn.focus({ preventScroll: true }); nudgeIntoView(card); }
    }
    function cardFor(gid) {
        var rows = document.querySelectorAll('.sbn-row[data-game]');
        for (var i = 0; i < rows.length; i++) {
            if (rows[i].getAttribute('data-game') === String(gid)) return rows[i];
        }
        return null;
    }
    // The tab strip scrolls sideways on a narrow board, so the selected tab is
    // pulled into it. Only the strip moves: the page is never scrolled by this.
    function showActiveTab() {
        var on = document.querySelector('.sbn-expand .sbn-dcat.is-on');
        if (!on || !on.parentNode) return;
        var nav = on.parentNode;
        if (nav.scrollWidth <= nav.clientWidth) return;
        // measured off the boxes themselves: offsetLeft answers to whatever
        // positioned ancestor the page happens to have, which is not this strip
        var navR = nav.getBoundingClientRect(), r = on.getBoundingClientRect();
        if (r.left < navR.left + 12) nav.scrollLeft -= (navR.left + 12 - r.left);
        else if (r.right > navR.right - 12) nav.scrollLeft += (r.right - (navR.right - 12));
    }
    // Opening makes one card taller. If its header has scrolled off, bring it
    // back so the user still sees which game they opened.
    function keepInView(gid) { nudgeIntoView(cardFor(gid)); }
    // Whatever is pinned across the top of the screen - the site's own nav, the
    // board's column header - is MEASURED, not guessed at, so the matchup header
    // of the card being opened never lands underneath it. The board is embedded
    // in a page whose chrome it does not own, so the only reliable way to know
    // what covers the top is to ask what is painted there.
    function stickyPad() {
        var pad = 12;
        if (!document.elementsFromPoint) return pad + 72;
        var x = Math.round(window.innerWidth / 2);
        for (var y = 4; y <= 200; y += 8) {
            var els = document.elementsFromPoint(x, y) || [];
            var covered = false;
            for (var i = 0; i < els.length; i++) {
                var n = els[i];
                if (n === document.body || n === document.documentElement) continue;
                var pos = (window.getComputedStyle(n) || {}).position;
                if (pos !== 'fixed' && pos !== 'sticky') continue;
                var b = n.getBoundingClientRect().bottom;
                if (b > window.innerHeight * 0.5) continue;   // a full-height rail is not a top bar
                covered = true;
                if (b > pad) pad = b;
            }
            if (!covered && y > pad) break;
        }
        return pad + 10;
    }
    function nudgeIntoView(card) {
        if (!card || !card.getBoundingClientRect) return;
        var top = card.getBoundingClientRect().top;
        var pad = stickyPad();
        if (top >= pad && top <= window.innerHeight * 0.55) return;
        var y = window.pageYOffset + top - pad;
        try { window.scrollTo({ top: y, behavior: 'smooth' }); }
        catch (_) { window.scrollTo(0, y); }
    }

    function onClick(ev) {
        if (state.submitting && ev.target.closest && ev.target.closest('.sbn-chip[data-pick],[data-remove],[data-clear],[data-units],.sbn-modebtn')) {
            announce('Wait for the current submission to finish.');
            return;
        }
        var t = ev.target;
        var railBtn = t.closest && t.closest('.sbn-railbtn');
        if (railBtn) { load(railBtn.getAttribute('data-sport')); return; }
        var chipBtn = t.closest && t.closest('.sbn-chip[data-pick]');
        if (chipBtn) {
            var data = null;
            try { data = JSON.parse(chipBtn.getAttribute('data-pick')); } catch (_) { return; }
            if (!chipBtn.closest('.is-2h') && findPick(pickKey(data)) < 0 &&
                (!data.snapshot || !Number.isFinite(Date.parse(data.snapshot.commence_time)) || started(data.snapshot.commence_time))) {
                toast('Pregame selection closed. Refresh for the latest board.', 'error');
                return;
            }
            data.halftime = !!chipBtn.closest('.is-2h');
            togglePick(data);
            return;
        }
        var catBtn = t.closest && t.closest('[data-cat]');
        if (catBtn) { state.cat = catBtn.getAttribute('data-cat'); render(); return; }
        var dOpen = t.closest && t.closest('[data-drawer]');
        if (dOpen) {
            var gid = dOpen.getAttribute('data-drawer');
            var want = dOpen.getAttribute('data-drawercat') || state.cat;
            // One click opens, the same click closes. A "+3" or "See every"
            // button on a card that is already open switches it to that market
            // rather than collapsing, which is what it was clicked for.
            var sameCard = state.drawer === gid;
            var switching = sameCard && dOpen.hasAttribute('data-drawercat') && state.drawerCat !== want;
            if (sameCard && !switching) { collapse(true); return; }
            state.drawer = gid;
            state.drawerCat = want;
            state.drawerProp = null;
            render();
            keepInView(gid);
            return;
        }
        var dcat = t.closest && t.closest('[data-dcat]');
        if (dcat) {
            var dgame = dcat.getAttribute('data-dgame');
            if (dgame) state.drawer = dgame;
            state.drawerCat = dcat.getAttribute('data-dcat');
            state.drawerProp = null;
            render();
            var back = document.getElementById(expTabId(state.drawer, state.drawerCat));
            if (back) back.focus({ preventScroll: true });
            return;
        }
        /* PROPS_LAZY_20260911. Retry means clear the state and let render()'s
         * hook fetch again, so there is exactly one fetch path. */
        var pretry = t.closest && t.closest('[data-propretry]');
        if (pretry) {
            var rgid = pretry.getAttribute('data-propretry');
            state.drawer = rgid;
            state.drawerCat = 'player_props';
            // A MANUAL attempt. The state is kept, not deleted, so the attempt
            // counter survives and TMRPropsState.shouldFetch can stop offering
            // a retry that would never succeed.
            for (var ri = 0; ri < state.games.length; ri++) {
                if (state.games[ri].id === rgid) { loadProps(state.games[ri], true); break; }
            }
            render();
            return;
        }
        var dprop = t.closest && t.closest('[data-dprop]');
        if (dprop) {
            var pgame = dprop.getAttribute('data-dgame');
            if (pgame) state.drawer = pgame;
            state.drawerProp = dprop.getAttribute('data-dprop');
            render();
            return;
        }
        if (t.closest && t.closest('[data-drawerclose]')) { collapse(true); return; }
        var rm = t.closest && t.closest('[data-remove]');
        if (rm) { state.picks.splice(parseInt(rm.getAttribute('data-remove'), 10), 1); syncChips(); paintSlip(); return; }
        var addU = t.closest && t.closest('[data-addunits]');
        if (addU) { addUnitsToExisting(parseInt(addU.getAttribute('data-addunits'), 10)); return; }
        var dupStep = t.closest && t.closest('[data-dupstep]');
        if (dupStep) {
            var di = parseInt(dupStep.getAttribute('data-dupstep'), 10);
            var ddir = parseInt(dupStep.getAttribute('data-dir'), 10);
            var dd = state.dupes[di];
            if (dd) setDupUnits(di, chosenAdd(dd) + ddir * 0.5);
            return;
        }
        var dupX = t.closest && t.closest('[data-dupdismiss]');
        if (dupX) { state.dupes.splice(parseInt(dupX.getAttribute('data-dupdismiss'), 10), 1); paintSlip(); return; }
        var clear = t.closest && t.closest('[data-clear]');
        if (clear) { state.picks = []; state.subError = ''; state.dupes = []; clearConfirm(); syncChips(); paintSlip(); return; }
        var mode = t.closest && t.closest('[data-mode]');
        if (mode) { state.stakeMode = mode.getAttribute('data-mode'); paintStakeMode(); return; }
        var step = t.closest && t.closest('[data-units]');
        if (step) {
            var i = parseInt(step.getAttribute('data-units'), 10);
            var dir = parseInt(step.getAttribute('data-dir'), 10);
            var p = state.picks[i]; if (!p) return;
            p.units = Math.min(5, Math.max(0.5, Math.round((p.units + dir * 0.5) * 2) / 2));
            paintUnits(i);
            return;
        }
        if (t.closest && t.closest('#sbnSubmit')) { submitAll(); return; }
        if (t.closest && t.closest('#sbnBar')) { document.documentElement.classList.toggle('sbn-slip-open'); return; }
        if (t.closest && t.closest('.sbn-slipclose')) { document.documentElement.classList.remove('sbn-slip-open'); return; }
    }
    function onChange(ev) {
        var dupInp = ev.target.closest && ev.target.closest('[data-dupunitsinput]');
        if (dupInp) {
            setDupUnits(parseInt(dupInp.getAttribute('data-dupunitsinput'), 10), parseFloat(dupInp.value));
            return;
        }
        var inp = ev.target.closest && ev.target.closest('[data-unitsinput]');
        if (state.submitting && inp) { paintSlip(); return; }
        if (!inp) return;
        var i = parseInt(inp.getAttribute('data-unitsinput'), 10);
        var p = state.picks[i]; if (!p) return;
        var v = Math.round(parseFloat(inp.value) * 2) / 2;
        p.units = Number.isFinite(v) ? Math.min(5, Math.max(0.5, v)) : 1;
        paintUnits(i);
    }

    function boot() {
        // The engine only runs where it has a mount: the standalone preview
        // shell, or the nodes the embed script inserts into the live page when
        // its rollout flag is on. Loading this file alone changes nothing.
        if (!el('sbnBoard')) return;
        document.addEventListener('click', onClick, false);
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state.drawer) { collapse(true); } }, false);
        document.addEventListener('keydown', onTabKey, false);
        document.addEventListener('change', onChange, false);
        var q = new URLSearchParams(location.search || '');
        var s = q.get('sport');
        if (s && sportMeta(s).key === s) load(s);
        else {
            /* DEFAULT_SPORT_SEASON_20261218: from November to March there is
             * no MLB slate, so starting on MLB spent the first request (and,
             * on a slow load, its retries) on a board known to be empty before
             * any odds could show. Same list, same fallback walk; only the
             * starting point follows the calendar. */
            var order = ['MLB', 'NFL', 'NBA', 'NHL', 'NCAAF', 'NCAAB', 'Soccer', 'UFC', 'WNBA', 'NPB'];
            var mo = new Date().getMonth();
            if (mo >= 10 || mo <= 2) order = ['NFL', 'NBA', 'NHL', 'NCAAF', 'NCAAB', 'Soccer', 'UFC', 'MLB', 'WNBA', 'NPB'];
            load(order[0], order.slice(1));
        }
        window.__sbNext = { state: state, load: load, validOdds: validOdds, singleBook: singleBook,
            monotonic: monotonic, categories: categories, render: render,
            loadLive: loadLive, normaliseLive: normaliseLive, liveHtml: liveHtml, validLiveOdds: validLiveOdds,
            loadStarters: loadStarters, startersFor: startersFor, starterHtml: starterHtml, mlbKey: mlbKey,
            preselect: preselect };
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
