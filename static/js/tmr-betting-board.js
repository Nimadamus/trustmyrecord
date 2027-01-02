/* TMR Betting Board. One renderer for the TMR Pro board (/pro/picks/) and its public preview (/premium/ and
   signed out /pro/picks/).
   mode 'member': data is the /api/pro/pending-board answer, which only a paying member can read.
   mode 'public': data is { demo, live } where demo is one settled game and live is /api/pro/board-preview
   (totals, league game counts and up to 8 game titles). No live pick, side, price, stake or handicapper is ever sent to
   this mode, so there is nothing to hide in the page. */
(function (root) {
    'use strict';
    var PT = 'America/Los_Angeles', MIN = 60000;
    var LEAGUES = ['NFL', 'NCAAF', 'MLB', 'NBA', 'NCAAB', 'NHL', 'WNBA', 'EPL', 'SOCCER', 'UFC', 'TENNIS'];
    var PAGES = { games: 'Games', leaderboard: 'Leaderboard', following: 'Following' };
    var LEGACY = { cappers: 'leaderboard', picks: 'games', consensus: 'games', find: 'games', leaders: 'leaderboard', follow: 'following' };
    var WAGERS = [['all', 'All'], ['straight', 'Straight'], ['teaser', 'Teaser'], ['alt', 'Alt line'], ['props', 'Props']];
    var MARKETS = [['spread', 'Spread'], ['moneyline', 'Moneyline'], ['total', 'Total'], ['team_total', 'Team total'], ['prop', 'Props'], ['other', 'Other']];
    var SAMPLES = [0, 10, 25, 50, 100, 250];
    var ROWS = 50, PER_PAGE = 25, DELAYED = 30 * MIN, WITHHELD = 120 * MIN;

    function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function num(v) { return Number(v || 0).toLocaleString('en-US'); }
    function some(n, one, many) { return num(n) + ' ' + (n === 1 ? one : (many || one + 's')); }
    function signed(v, d) { if (v == null || isNaN(v)) return '—'; v = Number(v); return (v > 0 ? '+' : v < 0 ? '-' : '') + Math.abs(v).toFixed(d); }
    function tone(v) { return v > 0 ? 'pos' : v < 0 ? 'neg' : ''; }
    function price(o) { return o == null || o === '' || isNaN(o) ? '—' : (Number(o) > 0 ? '+' : '') + Number(o); }
    function rec(r) { return r ? r.w + '-' + r.l + (r.p ? '-' + r.p : '') : ''; }
    function when(iso, o) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('en-US', Object.assign({ timeZone: PT }, o)); }
    function clock(iso) { return when(iso, { hour: 'numeric', minute: '2-digit' }) + ' PT'; }
    function starts(iso, full) { return when(iso, { weekday: full ? 'long' : 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' PT'; }
    function dated(iso) { return when(iso, { month: 'short', day: 'numeric', year: 'numeric' }); }
    function safeUrl(u) { return /^https?:\/\//i.test(u || '') || /^\/[a-z0-9]/i.test(u || '') ? u : ''; }
    function srcKey(s) { s = String(s || '').toLowerCase(); return /^x$|twitter/.test(s) ? 'x' : /cover/.test(s) ? 'covers' : /rx/.test(s) ? 'therx' : /reddit/.test(s) ? 'reddit' : /trust|tmr/.test(s) ? 'tmr' : 'other'; }
    function srcTag(s) { return '<span class="tbb-src s-' + srcKey(s) + '">' + esc(s || 'Other') + '</span>'; }
    function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
    function gameKey(p) { return [slug(p.league), slug(p.away), slug(p.home), Math.floor(Date.parse(p.start) / MIN).toString(36)].join('~'); }
    /* A pick whose teams were not matched still carries its matchup text: use it for the names. */
    function named(p) {
        if (p.away && p.home) return p;
        var m = String(p.matchup || '').split(/\s+(?:@|at|vs\.?|v)\s+/i);
        return Object.assign({}, p, m.length === 2 && m[0] && m[1] ? { away: m[0], home: m[1] } : { away: p.away || p.matchup || p.league || 'Game', home: p.home || 'Matchup' });
    }
    function marketOf(p) {
        var m = String(p.market || p.bet_type || '').toLowerCase().replace(/ /g, '_');
        return p.player || /^player|prop/.test(m) ? 'prop' : m === 'spread' || m === 'moneyline' || m === 'total' || m === 'team_total' ? m : 'other';
    }
    function wagerOf(p) {
        var t = (p.bet_type || '') + ' ' + (p.wager || '');
        return /teaser/i.test(t) ? 'teaser' : /\balt/i.test(t) ? 'alt' : marketOf(p) === 'prop' ? 'props' : 'straight';
    }
    function tileOf(p) {
        var s = p.side;
        return p.mk === 'spread' || p.mk === 'moneyline' ? (s === 'away' || s === 'home' ? s : null) : p.mk === 'total' && (s === 'over' || s === 'under') ? s : null;
    }
    /* Same person, same game: opposite sides of one market family, or one side taken twice. */
    function markDoubles(picks) {
        var fam = {}, twice = {};
        picks.forEach(function (p) {
            p.flag = '';
            if (!p.side) return;
            var f = p.mk === 'spread' || p.mk === 'moneyline' ? 'team' : p.mk === 'total' ? 'ou' : p.mk === 'team_total' ? 'tt' + p.team_side : p.mk + (p.player || '') + (p.market || '');
            f = p.cap.key + '|' + p.game + '|' + (p.period || 'game') + '|' + f;
            var t = f + '|' + p.mk + '|' + p.side;
            (fam[f] = fam[f] || []).push(p); (twice[t] = twice[t] || []).push(p);
        });
        Object.keys(twice).forEach(function (k) { if (twice[k].length > 1) twice[k].forEach(function (p) { p.flag = 'twice'; }); });
        Object.keys(fam).forEach(function (k) { if (fam[k].some(function (p) { return p.side !== fam[k][0].side; })) fam[k].forEach(function (p) { p.flag = 'both'; }); });
    }
    function addPicks(caps) {
        var all = [];
        caps.forEach(function (c) {
            c.picks = c.picks.map(function (p, i) {
                p = named(p);
                p = Object.assign({}, p, { cap: c, game: gameKey(p), wt: wagerOf(p), mk: marketOf(p) });
                p.tile = tileOf(p); p.id = c.key + '#' + i; all.push(p); return p;
            });
        });
        markDoubles(all);
        return all;
    }

    function mount(el, opts) {
        var member = opts.mode === 'member', hooks = opts.hooks || {}, data = null, caps = [], picks = [], live = null, demoGame = null, demoGames = {}, failed = false, follows = opts.follows || {};
        var S = { page: 'games', lg: 'all', src: 'all', wager: 'all', min: 0, sort: 'time', q: '', game: null, side: null, mkt: 'all', ms: { k: 'units', d: -1 }, rows: ROWS, ls: { k: 'units', d: -1 }, lp: 0, sel: null, sheet: false, reveal: false, open: {}, drawer: null };
        var backY = 0, lastFocus = null;
        el.className = 'tbb ' + (member ? 'is-member' : 'is-public');

        /* ---------- address bar (member only: the public preview never changes the page address) ---------- */
        function readUrl() {
            if (!member) return;
            var q = new URLSearchParams(root.location.search), v = q.get('view') || 'games';
            S.page = PAGES[v] ? v : LEGACY[v] || 'games';
            S.lg = q.get('league') || 'all'; S.src = q.get('source') || 'all'; S.q = q.get('q') || '';
            S.wager = WAGERS.some(function (w) { return w[0] === q.get('wager'); }) ? q.get('wager') : 'all';
            S.min = q.get('proven') === '1' ? 25 : SAMPLES.indexOf(Number(q.get('min'))) > 0 ? Number(q.get('min')) : 0;
            S.sort = ['picks', 'units'].indexOf(q.get('sort')) >= 0 ? q.get('sort') : 'time';
            S.game = q.get('game') || null; S.side = null; S.mkt = 'all'; S.rows = ROWS;
        }
        function writeUrl(push) {
            if (!member) return;
            var q = new URLSearchParams(root.location.search);
            ['view', 'league', 'source', 'wager', 'min', 'sort', 'q', 'game', 'proven', 'win', 'sortG', 'bt'].forEach(function (k) { q.delete(k); });
            if (S.page !== 'games') q.set('view', S.page);
            if (S.lg !== 'all') q.set('league', S.lg);
            if (S.src !== 'all') q.set('source', S.src);
            if (S.wager !== 'all') q.set('wager', S.wager);
            if (S.min) q.set('min', S.min);
            if (S.sort !== 'time') q.set('sort', S.sort);
            if (S.q) q.set('q', S.q);
            if (S.game) q.set('game', S.game);
            var s = q.toString(), u = root.location.pathname + (s ? '?' + s : '') + root.location.hash;
            try { root.history[push ? 'pushState' : 'replaceState'](push ? { tbb: 1 } : root.history.state, '', u); } catch (e) { }
        }

        /* ---------- data ---------- */
        function setMember(d) {
            data = d; failed = false;
            caps = (d.handicappers || []).map(function (c) { return Object.assign({}, c, { picks: c.picks || [], scoped: {} }); });
            picks = addPicks(caps);
        }
        function setDemo(d) {
            var list = [{ game: d.game, handicappers: d.handicappers, picks: d.picks }].concat(Array.isArray(d.demos) ? d.demos : []);
            demoGame = d.game;
            demoGames = {};
            var R = function (a) { return a ? { record: { w: a[0], l: a[1], p: a[2] }, graded: a[0] + a[1] + a[2], units: a[3], roi: a[4] } : { record: null, graded: 0, units: null, roi: null }; };
            caps = [];
            list.forEach(function (entry, di) {
                var g = entry.game, base = { league: g.league, away: g.away, home: g.home, start: g.start };
                var gk = gameKey(base);
                demoGames[gk] = g;
                var localCaps = entry.handicappers.map(function (h, i) {
                    return Object.assign({ key: (di ? 'd' + di + '_' : 'd') + i, name: 'Handicapper ' + String(i + 1).padStart(3, '0'), source: h[0], picks: [], scoped: {}, lg: R(h[1]), lgName: g.league }, R(h[2]));
                });
                entry.picks.forEach(function (p) {
                    localCaps[p[0]].picks.push(Object.assign({ bet_type: p[1], market: p[2], period: p[3] === 'full' ? 'game' : p[3], side: p[4], team_side: p[5], selection: p[6], line: p[7], odds: p[8], ref: p[9], units: p[10], result: p[11], result_units: p[12] }, base));
                });
                caps = caps.concat(localCaps);
            });
            picks = addPicks(caps);
        }
        function age() {
            var t = member ? [data && data.generated_at, data && data.source_updated_at] : [live && live.updated_at];
            t = t.filter(Boolean).map(Date.parse).filter(isFinite);
            return t.length ? { at: Math.min.apply(null, t), ms: Date.now() - Math.min.apply(null, t) } : null;
        }
        function withheld() { var a = age(); return member && (!a || a.ms > WITHHELD); }
        function open(p) { return !member || Date.parse(p.start) > Date.now(); }   /* a started game leaves the board */
        /* The handicapper's own record in one league, or across every sport. */
        function scope(c, lg) {
            if (!lg || lg === 'all') return c;
            if (!c.scoped[lg]) c.scoped[lg] = member ? hooks.sportRow(c, lg) : (c.lgName ? lg === c.lgName : lg === demoGame.league) ? c.lg : { record: null, graded: 0, units: null, roi: null };
            return c.scoped[lg];
        }
        function roiOf(r) {
            if (r.roi != null) return r.roi;
            if (r.price_coverage_thin || r.priced === 0) return null;
            return r.flat_roi != null ? r.flat_roi : null;
        }
        function roiTxt(r) {
            var v = roiOf(r);
            if (v == null) return r.price_coverage_thin ? '<span title="ROI is hidden when fewer than 5 picks or fewer than 50% of graded picks carry a price">n/a</span>' : '—';
            return '<span class="' + tone(v) + '" title="' + (r.roi != null ? 'Net units divided by priced units risked (min 5 priced &amp; 50% price coverage)' : 'Flat-stake estimate: net units per decided pick') + '">' + signed(v, 1) + '%' + (r.roi == null ? '<sup>f</sup>' : '') + '</span>';
        }
        function winPct(r) { var n = r.record ? r.record.w + r.record.l : 0; return n ? 100 * r.record.w / n : null; }
        function unitsTxt(r) { return r.units == null || !r.graded ? '—' : '<b class="' + tone(r.units) + '">' + signed(r.units, 2) + 'u</b>'; }
        function shows(p, anyLeague) {
            return open(p) && (anyLeague || S.lg === 'all' || p.league === S.lg) && (S.src === 'all' || p.cap.source === S.src) && (S.wager === 'all' || p.wt === S.wager)
                && (!S.min || scope(p.cap, S.page === 'games' ? p.league : S.lg).graded >= S.min);
        }
        function hit(p) { var q = S.q.trim().toLowerCase(); return !q || [p.cap.name, p.away, p.home, p.league].join(' ').toLowerCase().indexOf(q) >= 0; }
        function games(list) {
            var g = {};
            list.forEach(function (p) {
                var x = g[p.game] = g[p.game] || { key: p.game, league: p.league, away: p.away, home: p.home, start: p.start, picks: [], n: { away: 0, home: 0, over: 0, under: 0, other: 0 }, caps: {} };
                x.picks.push(p); x.n[p.tile || 'other']++; (x.caps[p.cap.key] = x.caps[p.cap.key] || { c: p.cap, picks: [] }).picks.push(p);
            });
            return Object.keys(g).map(function (k) {
                var x = g[k];
                x.top = Object.keys(x.caps).map(function (c) { return x.caps[c]; }).sort(function (a, b) { return by(scope(a.c, x.league).units, scope(b.c, x.league).units, -1) || a.c.name.localeCompare(b.c.name); });
                return x;
            });
        }
        function by(a, b, d) { if (a == null || b == null) return a == null ? (b == null ? 0 : 1) : -1; return (typeof a === 'string' ? a.localeCompare(b) : a - b) * d; }
        function leagueList() {
            var n = {};
            if (member) picks.forEach(function (p) { if (shows(p, true)) n[p.league] = (n[p.league] || 0) + 1; });
            else if (live) (live.leagues || []).forEach(function (l) { n[l.league] = l.games; });
            if (S.lg !== 'all' && n[S.lg] == null) n[S.lg] = 0;
            if (!member) {
                Object.keys(demoGames).forEach(function (k) { var lg = demoGames[k].league; if (n[lg] == null) n[lg] = 0; });
                if (demoGame && n[demoGame.league] == null) n[demoGame.league] = 0;
            }
            return Object.keys(n).sort(function (a, b) { var i = LEAGUES.indexOf(a), j = LEAGUES.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || a.localeCompare(b); }).map(function (k) { return [k, n[k]]; });
        }

        /* ---------- pieces ---------- */
        function select(id, label, list, cur) {
            return '<label class="tbb-sel"><span>' + label + '</span><select data-set="' + id + '">' + list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(cur) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>';
        }
        function freshness() {
            var a = age();
            if (!a) return '<span class="tbb-fresh is-old"><i></i>' + (member ? 'Update time unknown' : 'Live totals unavailable') + '</span>';
            var state = a.ms > WITHHELD ? 'is-old' : a.ms > DELAYED || failed ? 'is-late' : 'is-live';
            return '<span class="tbb-fresh ' + state + '" title="' + esc(starts(a.at, true)) + '"><i></i>' + (failed ? 'Refresh failed. Last update ' : state === 'is-live' ? 'Live. Updated ' : state === 'is-late' ? 'Delayed. Last update ' : 'Feed stopped. Last update ') + clock(a.at) + '</span>';
        }
        function head() {
            var f = Object.keys(follows).length;
            return '<div class="tbb-bar"><div class="tbb-brand"><b>TMR</b> Betting Board</div><nav class="tbb-pages" aria-label="Betting Board">' + Object.keys(PAGES).map(function (k) {
                return '<button type="button" data-page="' + k + '"' + (S.page === k ? ' aria-current="page"' : '') + '>' + (k === 'following' ? '<span aria-hidden="true">★ </span>' : '') + PAGES[k] + (k === 'following' && f ? ' <em>' + f + '</em>' : '') + '</button>';
            }).join('') + '</nav><div class="tbb-upd">' + freshness() + (member ? '<button type="button" id="wdRefresh" class="tbb-btn">Refresh</button>' : '') + '</div></div>';
        }
        function chips() {
            var l = leagueList(), total = l.reduce(function (n, x) { return n + x[1]; }, 0) + (!member && live && live.other_league_games || 0);
            return '<div class="tbb-chips" role="group" aria-label="League">' + [['all', total]].concat(l).map(function (x) {
                return '<button type="button" data-lg="' + esc(x[0]) + '" aria-pressed="' + (S.lg === x[0]) + '">' + (x[0] === 'all' ? 'All' : esc(x[0])) + ' <em>' + num(x[1]) + '</em></button>';
            }).join('') + '<span class="tbb-chipnote">' + (member ? 'pending picks' : 'games with pending picks') + '</span></div>';
        }
        function filters() {
            if (S.page === 'following') return '';
            var src = {}, n = {}, grid = S.page === 'games' && !S.game;
            picks.forEach(function (p) { if (open(p)) { src[p.cap.source] = 1; n[p.wt] = (n[p.wt] || 0) + 1; n.all = (n.all || 0) + 1; } });
            if (S.src !== 'all') src[S.src] = 1;
            var dirty = S.src !== 'all' || S.wager !== 'all' || S.min || S.q || S.sort !== 'time';
            return '<div class="tbb-filters">' + select('src', 'Source', [['all', 'All sources']].concat(Object.keys(src).sort().map(function (s) { return [s, s]; })), S.src)
                + '<div class="tbb-seg" role="group" aria-label="Wager type">' + WAGERS.map(function (w) { return '<button type="button" data-wager="' + w[0] + '" aria-pressed="' + (S.wager === w[0]) + '">' + w[1] + ' <em>' + num(n[w[0]]) + '</em></button>'; }).join('') + '</div>'
                + select('min', 'Sample', SAMPLES.map(function (m) { return [m, m ? m + '+ graded picks' : 'All eligible tracked picks']; }), S.min)
                + (grid ? select('sort', 'Sort', [['time', 'Soonest first'], ['picks', 'Most picks'], ['units', 'Best league units']], S.sort) : '')
                + '<label class="tbb-search"><span>Search</span><input type="search" data-q placeholder="' + (grid ? 'Team or handicapper' : 'Handicapper or team') + '" value="' + esc(S.q) + '"></label>'
                + (dirty ? '<button type="button" class="tbb-btn" data-clear>Clear filters</button>' : '') + '</div>';
        }
        function empty(title, text) { return '<div class="tbb-empty"><h3>' + title + '</h3><p>' + text + '</p></div>'; }
        function bar(n) {
            var t = n.away + n.home;
            return '<div class="tbb-split' + (t ? '' : ' is-none') + '" role="img" aria-label="' + (t ? n.away + ' on the away team, ' + n.home + ' on the home team' : 'No side picks') + '">' + (t ? '<i class="a" style="width:' + (100 * n.away / t).toFixed(1) + '%"></i><i class="h" style="width:' + (100 * n.home / t).toFixed(1) + '%"></i>' : '') + '</div>';
        }
        function teams(g, n) {
            var row = function (name, v, c) { return '<div class="tbb-team ' + c + '"><strong>' + esc(name) + '</strong>' + (n ? '<b>' + v + '<small> ' + (v === 1 ? 'pick' : 'picks') + '</small></b>' : '') + '</div>'; };
            return '<div class="tbb-teams">' + row(g.away, n && n.away, 'away') + row(g.home, n && n.home, 'home') + '</div>';
        }
        function gameCard(g) {
            var demo = !member;
            return '<article class="tbb-card' + (demo ? ' is-demo' : '') + '" data-card="' + esc(g.key) + '"><div class="tbb-c1"><span class="tbb-lg">' + esc(g.league) + '</span>' + (demo ? '<span class="tbb-done">Settled game</span>' : '') + '<time>' + (demo ? dated(g.start) : starts(g.start)) + '</time></div>'
                + teams(g, g.n) + bar(g.n)
                + '<div class="tbb-sub"><span>Over ' + g.n.over + ' · Under ' + g.n.under + '</span><span>Other markets ' + g.n.other + '</span></div><ul class="tbb-top">'
                + g.top.slice(0, 3).map(function (x) {
                    var r = scope(x.c, g.league);
                    return '<li><span class="tbb-who">' + esc(x.c.name) + '</span><span class="tbb-smp">' + (r.graded ? num(r.graded) + ' graded' : 'no ' + esc(g.league) + ' record') + '</span>' + (r.graded ? unitsTxt(r) : '<b>—</b>') + '<span class="tbb-pk">' + x.picks.slice(0, 2).map(function (p) { return esc(label(p)); }).join(', ') + (x.picks.length > 2 ? ' +' + (x.picks.length - 2) : '') + '</span></li>';
                }).join('') + '</ul><div class="tbb-open"><span>' + some(g.top.length, 'handicapper') + ' · ' + some(g.picks.length, 'pick') + '</span><button type="button" data-g="' + esc(g.key) + '" aria-label="Open matchup: ' + esc(g.away + ' at ' + g.home) + '">Open matchup →</button></div></article>';
        }
        function label(p) {
            var s = String(p.selection || '');
            if (p.line != null && p.line !== '' && s.indexOf(String(Math.abs(Number(p.line)))) < 0) s += ' ' + (p.mk === 'spread' && p.line > 0 ? '+' : '') + p.line;
            return s;
        }
        function flags(p) {
            return (p.wt === 'alt' ? '<span class="tbb-flag alt">ALT</span>' : p.wt === 'teaser' ? '<span class="tbb-flag tea">TEASER</span>' : '')
                + (p.flag === 'both' ? '<span class="tbb-flag both" title="This handicapper has picks on both sides of this market">BOTH SIDES</span>' : p.flag === 'twice' ? '<span class="tbb-flag twice" title="This handicapper has this side more than once">SAME SIDE TWICE</span>' : '');
        }
        function star(c) {
            if (member && !opts.canFollow) return '';
            var on = !!follows[c.key];
            return '<button type="button" class="tbb-star' + (on ? ' on' : '') + '" data-follow="' + esc(c.key) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Unfollow ' : 'Follow ') + esc(c.name) + '">' + (on ? '★' : '☆') + '</button>';
        }
        function tiles(r, lab) {
            var w = winPct(r);
            return '<dl class="tbb-tiles"><div><dt>' + lab + ' units</dt><dd>' + unitsTxt(r) + '</dd></div><div><dt>Record</dt><dd>' + (r.graded ? rec(r.record) : '—') + '</dd></div><div><dt>ROI</dt><dd>' + roiTxt(r) + '</dd></div><div><dt>Win %</dt><dd>' + (w == null ? '—' : w.toFixed(1) + '%') + '</dd></div><div><dt>Graded</dt><dd>' + num(r.graded) + '</dd></div></dl>';
        }
        function result(p) {
            return '<span class="tbb-res ' + (p.result === 'won' ? 'pos' : p.result === 'lost' ? 'neg' : '') + '">' + (p.result === 'won' ? 'Won' : p.result === 'lost' ? 'Lost' : 'Push') + ' ' + signed(p.result_units, 2) + 'u</span>';
        }
        function pickCard(p) {
            return '<li class="tbb-pick"><div><span class="tbb-lg">' + esc(p.league) + '</span><time>' + (member ? starts(p.start) : dated(p.start)) + '</time></div><p>' + esc(p.away + ' @ ' + p.home) + '</p><strong>' + esc(label(p)) + '</strong> ' + flags(p)
                + '<div class="tbb-dim"><span>' + esc(p.bet_type) + '</span><span>Odds ' + price(p.odds) + '</span><span>' + (p.units == null ? 'Stake not posted' : 'Stake ' + esc(p.units) + 'u') + '</span></div>'
                + (!member && S.reveal ? result(p) : '') + '<button type="button" class="tbb-link" data-g="' + esc(p.game) + '">Open matchup →</button></li>';
        }

        /* ---------- Games ---------- */
        function pageGames() {
            var g = games(picks.filter(function (p) { return shows(p); })).filter(function (x) { return x.picks.some(hit); });
            var top = function (x) { return x.top[0] ? scope(x.top[0].c, x.league).units : null; };
            g.sort(function (a, b) { return (S.sort === 'picks' ? b.picks.length - a.picks.length : S.sort === 'units' ? by(top(a), top(b), -1) : 0) || Date.parse(a.start) - Date.parse(b.start) || a.key.localeCompare(b.key); });
            if (!member) return publicGames(g);
            var n = g.reduce(function (t, x) { return t + x.picks.length; }, 0);
            return '<div class="tbb-head"><h2>' + (S.lg === 'all' ? 'All upcoming games' : esc(S.lg) + ' upcoming games') + ' <span>' + some(g.length, 'game') + ' · ' + some(n, 'pending pick') + '</span></h2></div>'
                + (g.length ? '<div class="tbb-cards">' + g.map(gameCard).join('') + '</div>' : empty('No upcoming games match', picks.some(open) ? 'Clear a filter or pick another league.' : 'New picks land here as they post.'));
        }
        function publicGames(g) {
            var t = live && live.totals, q = S.q.trim().toLowerCase();
            var up = (live && live.games || []).filter(function (x) { return Date.parse(x.start) > Date.now() && (S.lg === 'all' || x.league === S.lg) && (!q || (x.away + ' ' + x.home).toLowerCase().indexOf(q) >= 0); });
            var lgn = S.lg === 'all' ? 0 : (leagueList().filter(function (l) { return l[0] === S.lg; })[0] || [0, 0])[1];
            var demoCount = Object.keys(demoGames).length || (demoGame ? 1 : 0);
            var upMeta = function (x) {
                var bits = [];
                if (x.handicappers > 0) bits.push(some(x.handicappers, 'handicapper'));
                if (x.picks > 0) bits.push(some(x.picks, 'pending pick'));
                return bits.length ? bits.join(' · ') + ' in TMR Pro' : 'Pending picks are in TMR Pro';
            };
            return '<div class="tbb-head"><h2>Try a settled matchup <span>' + (demoCount > 1 ? some(demoCount, 'real graded game') + ' across active leagues, open in full. Winners and losers included.' : 'One real graded game, open in full. Winners and losers included.') + '</span></h2></div>'
                + (g.length ? '<div class="tbb-cards' + (g.length === 1 ? ' is-one' : '') + '">' + g.map(gameCard).join('') + (g.length === 1 ? '<aside class="tbb-how"><h3>What members see on every upcoming game</h3><ol><li><b>Who is on each side.</b> Every tracked pick, by team and by total.</li><li><b>Their record in that league.</b> Wins, losses, units and ROI, graded by TMR.</li><li><b>The exact pick.</b> Line, odds and stake as posted, before the game starts.</li></ol></aside>' : '') + '</div>' : empty('No settled demo game matches these filters', 'Clear a filter or choose another league chip above to inspect a settled matchup.'))
                + '<div class="tbb-head"><h2>Upcoming games with pending picks <span>' + (t ? '<b>' + num(t.picks) + '</b> live picks · <b>' + num(t.handicappers) + '</b> handicappers · <b>' + num(t.games) + '</b> games' : 'Live totals are not available right now') + '</span></h2></div>'
                + (up.length ? '<div class="tbb-cards">' + up.map(function (x) {
                    return '<article class="tbb-card is-live"><div class="tbb-c1"><span class="tbb-lg">' + esc(x.league) + '</span><time>' + starts(x.start) + '</time></div>' + teams(x) + '<div class="tbb-open"><span>' + upMeta(x) + '</span><a href="' + esc(opts.buyUrl) + '" data-tbb-buy>See the picks →</a></div></article>';
                }).join('') + '</div>' : lgn ? empty(some(lgn, esc(S.lg) + ' game') + ' with pending picks', 'The next games to start are listed under All. Members see every game.') : empty('No upcoming games to list', 'New games are listed as picks post.'));
        }

        /* ---------- Matchup ---------- */
        var COLS = [['name', 'Handicapper'], ['source', 'Source'], ['record', 'Record'], ['units', 'Units'], ['roi', 'ROI'], ['win', 'Win %'], ['sel', 'Selection'], ['line', 'Line'], ['odds', 'Odds'], ['stake', 'Units bet']];
        function cell(p, k) {
            var r = scope(p.cap, p.league);
            return k === 'name' ? p.cap.name.toLowerCase() : k === 'source' ? String(p.cap.source || '') : k === 'record' ? (r.graded || null) : k === 'units' ? (r.graded ? r.units : null) : k === 'roi' ? roiOf(r) : k === 'win' ? winPct(r) : k === 'sel' ? label(p).toLowerCase() : k === 'line' ? p.line : k === 'odds' ? p.odds : k === 'stake' ? p.units : p.result_units;
        }
        function pageMatch() {
            var all = picks.filter(function (p) { return p.game === S.game && open(p); }), back = '<button type="button" class="tbb-back" data-back>← Back to All Games</button>';
            if (!all.length) return back + empty('This game is no longer on the board', 'Games leave the board when they start.');
            var g = games(all)[0], base = all.filter(function (p) { return (S.src === 'all' || p.cap.source === S.src) && (S.wager === 'all' || p.wt === S.wager) && (!S.min || scope(p.cap, g.league).graded >= S.min); });
            var n = { away: 0, home: 0, over: 0, under: 0 }, w = {}, mk = {}, won = 0, lost = 0;
            base.forEach(function (p) {
                if (p.result === 'won') won++; else if (p.result === 'lost') lost++;
                if (p.tile) { n[p.tile]++; var x = w[p.tile] = w[p.tile] || [0, 0]; if (p.result === 'won') x[0]++; else if (p.result === 'lost') x[1]++; }
                mk[p.mk] = (mk[p.mk] || 0) + 1;
            });
            var q = S.q.trim().toLowerCase();
            var rows = base.filter(function (p) { return (!S.side || p.tile === S.side) && (S.mkt === 'all' || p.mk === S.mkt) && (!q || (p.cap.name + ' ' + p.cap.source + ' ' + label(p) + ' ' + p.bet_type).toLowerCase().indexOf(q) >= 0); });
            rows.sort(function (a, b) { return by(cell(a, S.ms.k), cell(b, S.ms.k), S.ms.d) || by(cell(a, 'units'), cell(b, 'units'), -1) || a.cap.name.localeCompare(b.cap.name); });
            var show = !member && S.reveal, cols = COLS.concat(show ? [['result', 'Result']] : []);
            var tile = function (k, lab) { return '<button type="button" class="tbb-tile t-' + k + '" data-side="' + k + '" aria-pressed="' + (S.side === k) + '"><span>' + esc(lab) + '</span><b>' + n[k] + '<small> ' + (n[k] === 1 ? 'pick' : 'picks') + '</small></b>' + (show && w[k] ? '<em>' + w[k][0] + ' won, ' + w[k][1] + ' lost</em>' : '') + '</button>'; };
            var curDemo = demoGames[g.key] || demoGame;
            var finalTxt = curDemo && Array.isArray(curDemo.final) && curDemo.final.length === 2
                ? '<b>Final: ' + esc(g.away) + ' ' + curDemo.final[0] + ', ' + esc(g.home) + ' ' + curDemo.final[1] + '.</b> '
                : '<b>Graded results:</b> ';
            return back + '<div class="tbb-mhead"><div><span class="tbb-lg">' + esc(g.league) + '</span> <time>' + (member ? starts(g.start, true) : dated(g.start)) + '</time>' + (member ? '' : ' <span class="tbb-done">Settled game</span>') + '</div><h2 tabindex="-1">' + esc(g.away) + ' <i>at</i> ' + esc(g.home) + '</h2><p>' + some(g.top.length, 'handicapper') + ' · ' + some(all.length, 'pick') + '. Records, units and ROI are ' + esc(g.league) + ' only' + (member ? '.' : ', from games before this one.') + '</p></div>'
                + (member ? '' : '<div class="tbb-reveal">' + (show ? '<p>' + finalTxt + won + ' of these picks won and ' + lost + ' lost.</p><button type="button" class="tbb-btn" data-reveal>Hide the results</button>' : '<p>This is the board as it stood before game time. Decide who you would follow, then check.</p><button type="button" class="tbb-btn is-main" data-reveal>Reveal the results</button>') + '</div>')
                + '<div class="tbb-quick">' + tile('away', g.away) + tile('home', g.home) + tile('over', 'Over') + tile('under', 'Under') + '</div>' + bar(n)
                + '<div class="tbb-chips is-mkt" role="group" aria-label="Market"><button type="button" data-mkt="all" aria-pressed="' + (S.mkt === 'all') + '">All markets <em>' + base.length + '</em></button>' + MARKETS.filter(function (m) { return mk[m[0]] || S.mkt === m[0]; }).map(function (m) { return '<button type="button" data-mkt="' + m[0] + '" aria-pressed="' + (S.mkt === m[0]) + '">' + m[1] + ' <em>' + (mk[m[0]] || 0) + '</em></button>'; }).join('') + '</div>'
                + (rows.length ? '<div class="tbb-tw"><table class="tbb-table tbb-mt"><thead><tr><th class="tbb-n">#</th>' + cols.map(function (c) { return th(c, S.ms, 'ms'); }).join('') + '<th><span class="tbb-sr">Details</span></th></tr></thead><tbody>' + rows.slice(0, S.rows).map(function (p, i) { return matchRow(p, i, show); }).join('') + '</tbody></table></div>'
                    + '<div class="tbb-more">' + (rows.length > S.rows ? '<button type="button" class="tbb-btn" data-more>Show more</button>' : '') + '<span>' + Math.min(S.rows, rows.length) + ' of ' + some(rows.length, 'pick') + '</span></div>' : empty('No picks match these filters', 'Clear a filter or pick another side.'));
        }
        function th(c, s, set) { var on = s.k === c[0]; return '<th aria-sort="' + (on ? (s.d < 0 ? 'descending' : 'ascending') : 'none') + '" class="c-' + c[0] + '"><button type="button" data-' + set + '="' + c[0] + '">' + c[1] + (on ? (s.d < 0 ? ' ↓' : ' ↑') : '') + '</button></th>'; }
        function td(k, l, v) { return '<td class="c-' + k + '" data-l="' + l + '">' + v + '</td>'; }
        function matchRow(p, i, show) {
            var c = p.cap, r = scope(c, p.league), w = winPct(r), on = !!S.open[p.id], span = COLS.length + 2 + (show ? 1 : 0);
            return '<tr class="tbb-row r-' + (p.tile || 'other') + '"><td class="tbb-n">' + (i + 1) + '</td>'
                + td('name', '', star(c) + '<button type="button" class="tbb-name" data-cap="' + esc(c.key) + '">' + esc(c.name) + '</button>') + td('source', 'Source', srcTag(c.source))
                + td('record', 'Record', r.graded ? rec(r.record) + '<small>' + num(r.graded) + ' graded</small>' : '<small>no ' + esc(p.league) + ' record</small>') + td('units', 'Units', unitsTxt(r)) + td('roi', 'ROI', roiTxt(r)) + td('win', 'Win %', w == null ? '—' : w.toFixed(1) + '%')
                + td('sel', 'Pick', '<strong>' + esc(label(p)) + '</strong><small>' + esc(p.bet_type) + '</small>' + flags(p)) + td('line', 'Line', p.line == null ? '—' : (p.mk === 'spread' && p.line > 0 ? '+' : '') + esc(p.line)) + td('odds', 'Odds', price(p.odds) + (p.ref ? '<sup title="TMR reference price. The source post gave no price.">r</sup>' : '')) + td('stake', 'Units bet', p.units == null ? '—' : esc(p.units) + 'u') + (show ? td('result', 'Result', result(p)) : '')
                + '<td class="c-x"><button type="button" class="tbb-x" data-audit="' + esc(p.id) + '" aria-expanded="' + on + '" aria-label="Pick details for ' + esc(c.name) + '">' + (on ? '−' : '+') + '</button></td></tr>' + (on ? '<tr class="tbb-audit"><td colspan="' + span + '">' + audit(p) + '</td></tr>' : '');
        }
        function audit(p) {
            var c = p.cap, u = safeUrl(p.source_post) || safeUrl(c.source_url), pub = safeUrl(c.profile_url), f = function (a, b) { return '<div><dt>' + a + '</dt><dd>' + b + '</dd></div>'; };
            return '<dl class="tbb-facts">' + (member ? f('Posted', p.posted_at ? starts(p.posted_at) : 'Not given') : '') + f('Game starts', starts(p.start)) + f('Market', esc(p.bet_type) + (p.period && p.period !== 'game' ? ' (' + esc(String(p.period).toUpperCase()) + ')' : '')) + f('Wager type', WAGERS.filter(function (w) { return w[0] === p.wt; })[0][1])
                + f('Odds', p.odds == null ? 'Not posted' : price(p.odds) + (p.ref ? ' (TMR reference price)' : '')) + f('Stake', p.units == null ? 'Not posted' : esc(p.units) + 'u') + f('All sports record', c.graded ? rec(c.record) + ', ' + signed(c.units, 2) + 'u' : 'None yet') + '</dl><p>'
                + '<button type="button" class="tbb-btn" data-cap="' + esc(c.key) + '">Open analytics</button>' + (member && u ? ' <a class="tbb-link" href="' + esc(u) + '" target="_blank" rel="noopener nofollow">Source ↗</a>' : '') + (member && pub ? ' <a class="tbb-link" href="' + esc(pub) + '">Public record →</a>' : '') + '</p>';
        }

        /* ---------- Leaderboard ---------- */
        var LCOLS = [['name', 'Handicapper'], ['source', 'Source'], ['record', 'Record'], ['units', 'Units'], ['roi', 'ROI'], ['win', 'Win %'], ['graded', 'Graded'], ['pending', member ? 'Pending' : 'Picks']];
        function lval(x, k) { var r = x.r; return k === 'name' ? x.c.name.toLowerCase() : k === 'source' ? String(x.c.source || '') : k === 'units' ? (r.graded ? r.units : null) : k === 'roi' ? roiOf(r) : k === 'win' ? winPct(r) : k === 'pending' ? x.picks.length : r.graded || null; }
        function leaders() {
            var q = S.q.trim().toLowerCase();
            return caps.map(function (c) { return { c: c, r: scope(c, S.lg), picks: c.picks.filter(function (p) { return shows(p); }) }; }).filter(function (x) {
                return x.picks.length && (!q || x.c.name.toLowerCase().indexOf(q) >= 0 || x.picks.some(hit));
            }).sort(function (a, b) { return by(lval(a, S.ls.k), lval(b, S.ls.k), S.ls.d) || by(lval(a, 'units'), lval(b, 'units'), -1) || a.c.name.localeCompare(b.c.name); });
        }
        function pageLeaders() {
            var L = leaders(), pages = Math.max(1, Math.ceil(L.length / PER_PAGE)), lab = S.lg === 'all' ? 'All sports' : esc(S.lg);
            S.lp = Math.min(S.lp, pages - 1);
            if (hooks.onOrder) hooks.onOrder(L.map(function (x) { return { key: x.c.key, name: x.c.name }; }));
            var sel = L.filter(function (x) { return x.c.key === S.sel; })[0];
            if (!sel) { S.sheet = false; sel = L[S.lp * PER_PAGE]; }
            var sub = member ? some(L.length, 'handicapper') + ' with pending picks · ' + lab + ' records' : some(L.length, 'handicapper') + ' on the settled game · ' + (S.lg === 'all' ? 'all sports' : esc(S.lg)) + ' records before kickoff, ' + dated(demoGame.start);
            return '<div class="tbb-head"><h2>Leaderboard <span>' + sub + '</span></h2></div>'
                + (!L.length ? empty('No handicappers match', 'Clear a filter or pick another league.') : '<div class="tbb-panes"><div class="tbb-left"><div class="tbb-tw"><table class="tbb-table tbb-lt"><thead><tr><th class="tbb-n">#</th>' + LCOLS.map(function (c) { return th(c, S.ls, 'ls'); }).join('') + '</tr></thead><tbody>'
                    + L.slice(S.lp * PER_PAGE, (S.lp + 1) * PER_PAGE).map(function (x, i) {
                        var w = winPct(x.r), k = S.lp * PER_PAGE + i + 1;
                        return '<tr class="tbb-row' + (k <= 3 ? ' is-top' : '') + (x === sel ? ' is-sel' : '') + '" data-sel="' + esc(x.c.key) + '"><td class="tbb-n">' + k + '</td>' + td('name', '', star(x.c) + '<button type="button" class="tbb-name" data-pick="' + esc(x.c.key) + '">' + esc(x.c.name) + '</button>') + td('source', 'Source', srcTag(x.c.source)) + td('record', 'Record', x.r.graded ? rec(x.r.record) : '—') + td('units', 'Units', unitsTxt(x.r)) + td('roi', 'ROI', roiTxt(x.r)) + td('win', 'Win %', w == null ? '—' : w.toFixed(1) + '%') + td('graded', 'Graded', num(x.r.graded)) + td('pending', member ? 'Pending' : 'Picks', '<em class="tbb-cnt">' + x.picks.length + '</em>') + '</tr>';
                    }).join('') + '</tbody></table></div><div class="tbb-more"><button type="button" class="tbb-btn" data-lp="-1"' + (S.lp ? '' : ' disabled') + '>← Previous</button><span>Page ' + (S.lp + 1) + ' of ' + pages + '</span><button type="button" class="tbb-btn" data-lp="1"' + (S.lp < pages - 1 ? '' : ' disabled') + '>Next →</button></div></div>'
                    + '<aside class="tbb-right' + (S.sheet ? ' is-sheet' : '') + '" aria-label="Selected handicapper">' + person(sel.c, sel.picks, lab, sel.r) + '</aside></div>');
        }
        function person(c, list, lab, r) {
            var other = S.lg === 'all' ? [] : c.picks.filter(function (p) { return open(p) && p.league !== S.lg; }), pub = safeUrl(c.profile_url);
            return '<button type="button" class="tbb-close" data-sheetx aria-label="Close">×</button><p class="tbb-k">Selected handicapper</p><h3>' + esc(c.name) + '</h3><p>' + srcTag(c.source) + ' ' + follow(c) + '</p>' + tiles(r, lab)
                + '<p class="tbb-acts"><button type="button" class="tbb-btn is-main" data-cap="' + esc(c.key) + '">Full analytics</button>' + (member && pub ? '<a class="tbb-link" href="' + esc(pub) + '">Public record →</a>' : '') + '</p><h4>' + some(list.length, member ? 'pending pick' : 'pick') + (member ? '' : ' on the settled game') + '</h4><ul class="tbb-picks">' + byTime(list).map(pickCard).join('') + '</ul>'
                + (other.length ? '<h4>Also pending in other leagues</h4><ul class="tbb-picks">' + byTime(other).map(pickCard).join('') + '</ul>' : '');
        }
        function byTime(l) { return l.slice().sort(function (a, b) { return Date.parse(a.start) - Date.parse(b.start); }); }
        function follow(c) { return member && !opts.canFollow ? '' : '<button type="button" class="tbb-btn tbb-fol' + (follows[c.key] ? ' on' : '') + '" data-follow="' + esc(c.key) + '" aria-pressed="' + !!follows[c.key] + '">' + (follows[c.key] ? '★ Following' : '☆ Follow') + '</button>'; }

        /* ---------- Following: every league, never filtered ---------- */
        function pageFollowing() {
            var F = caps.filter(function (c) { return follows[c.key]; }).map(function (c) { return { c: c, picks: c.picks.filter(open) }; }).filter(function (x) { return x.picks.length; }).sort(function (a, b) { return by(a.c.units, b.c.units, -1); });
            var quiet = Object.keys(follows).length - F.length, n = F.reduce(function (t, x) { return t + x.picks.length; }, 0);
            if (hooks.onOrder) hooks.onOrder(F.map(function (x) { return { key: x.c.key, name: x.c.name }; }));
            return '<div class="tbb-head"><h2>Following <span>' + some(n, member ? 'live pending pick' : 'pick') + ' from ' + some(F.length, 'followed handicapper') + (member ? ', every league' : ' on the settled game') + '</span></h2></div>'
                + (F.length ? '<div class="tbb-fl">' + F.map(function (x) {
                    return '<section class="tbb-fb"><header><h3>' + esc(x.c.name) + '</h3>' + srcTag(x.c.source) + '<span>' + (x.c.graded ? rec(x.c.record) + ' · ' + unitsTxt(x.c) : 'No graded picks yet') + '</span><span class="tbb-acts"><button type="button" class="tbb-btn" data-cap="' + esc(x.c.key) + '">Full analytics</button>' + follow(x.c) + '</span></header><ul class="tbb-picks">' + byTime(x.picks).map(pickCard).join('') + '</ul></section>';
                }).join('') + '</div>' : empty(Object.keys(follows).length ? 'No pending picks right now' : 'You are not following anyone yet', 'Tap the star beside a handicapper on a matchup or the leaderboard. Their pending picks collect here.'))
                + (quiet > 0 && F.length ? '<p class="tbb-note">' + some(quiet, 'followed handicapper has', 'followed handicappers have') + ' no pending picks right now.</p>' : '')
                + (member && hooks.recap ? hooks.recap() : '');
        }

        /* ---------- public profile drawer (settled game only) ---------- */
        function drawer() {
            var c = S.drawer && caps.filter(function (x) { return x.key === S.drawer; })[0];
            if (!c) return '';
            var lgLabel = c.lgName || (demoGame && demoGame.league) || 'League';
            return '<div class="tbb-scrim" data-dx></div><aside class="tbb-drawer" role="dialog" aria-modal="true" aria-label="Handicapper profile"><button type="button" class="tbb-close" data-dx aria-label="Close">×</button><p class="tbb-k">Handicapper profile</p><h3>' + esc(c.name) + '</h3><p>' + srcTag(c.source) + '</p><h4>' + esc(lgLabel) + ' record before this game</h4>' + tiles(c.lg, esc(lgLabel)) + '<h4>All sports record before this game</h4>' + tiles(c, 'All') + '<h4>' + some(c.picks.length, 'pick') + ' on this game</h4><ul class="tbb-picks">' + c.picks.map(pickCard).join('')
                + '</ul><p class="tbb-note">We show public handles where available and use tracking IDs for other accounts. TMR Pro unlocks upcoming picks on the Live Betting Board, full graded histories, and breakdowns by sport, bet type and odds.</p></aside>';
        }

        /* ---------- draw ---------- */
        function body() {
            if (withheld()) return empty('Live picks are on hold', 'The pick feed has not updated in over two hours, so the board is not showing old picks. They return as soon as the feed updates.');
            return S.page === 'leaderboard' ? pageLeaders() : S.page === 'following' ? pageFollowing() : S.game ? pageMatch() : pageGames();
        }
        function foot() {
            return '<p class="tbb-note">' + (member ? 'Pending picks from handicappers outside TMR, tracked and graded by TMR. ' : 'Settled demonstration using real graded picks. We show public handles where available and use tracking IDs for other accounts. <sup>r</sup> marks a TMR reference price where the source gave none. ') + 'Units are net of the price. <sup>f</sup> marks ROI at one unit on every pick. Past results do not predict future results.</p>';
        }
        function draw() {
            if (member && data && S.lg !== 'all') {
                var l = {}; picks.forEach(function (p) { l[p.league.toLowerCase()] = p.league; });
                (hooks.sports ? hooks.sports(data) : []).forEach(function (s) { l[String(s).toLowerCase()] = s; });
                S.lg = l[S.lg.toLowerCase()] || 'all';
            }
            var a = document.activeElement, mine = a && a !== el && el.contains(a), inq = mine && a.hasAttribute('data-q') ? [a.selectionStart, a.selectionEnd] : null, key = mine && !inq ? focusKey(a) : null;
            var st = {}; ['.tbb-chips', '.tbb-seg', '.tbb-tw'].forEach(function (s) { var x = el.querySelector(s); if (x) st[s] = x.scrollLeft; });
            var right = el.querySelector('.tbb-right'), ry = right ? right.scrollTop : 0;
            el.innerHTML = head() + (withheld() ? '' : (S.page === 'following' || S.game ? '' : chips()) + filters()) + '<div class="tbb-body">' + body() + '</div>' + foot() + drawer();
            Object.keys(st).forEach(function (s) { var x = el.querySelector(s); if (x) x.scrollLeft = st[s]; });
            right = el.querySelector('.tbb-right'); if (right) right.scrollTop = ry;
            document.body.classList.toggle('tbb-locked', !!(S.drawer || S.sheet));
            if (inq) { var i = el.querySelector('[data-q]'); if (i) { i.focus({ preventScroll: true }); try { i.setSelectionRange(inq[0], inq[1]); } catch (e) { } } }
            else if (key) { var f = el.querySelector(key); if (f) f.focus({ preventScroll: true }); }
            if (hooks.onDraw) hooks.onDraw(S);
        }
        function focusKey(a) {
            for (var i = 0; i < a.attributes.length; i++) { var n = a.attributes[i]; if (/^data-/.test(n.name)) return '[' + n.name + '="' + CSS.escape(n.value) + '"]'; }
            return a.id ? '#' + a.id : null;
        }
        function go(push) { writeUrl(push); draw(); }
        function toTop() { root.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + root.scrollY - 84)); }
        function event(name, o) { if (hooks.event) hooks.event(name, o || {}); }
        function openGame(k) {
            if (!S.game) backY = root.scrollY;
            S.page = 'games'; S.game = k; S.side = null; S.mkt = 'all'; S.rows = ROWS; S.q = ''; S.open = {}; S.sheet = false; S.drawer = null; event('board_matchup_open'); go(true); toTop();
            var h = el.querySelector('.tbb-mhead h2'); if (h) h.focus({ preventScroll: true });
        }
        function closeGame() { S.game = null; S.side = null; S.mkt = 'all'; S.q = ''; go(true); root.scrollTo(0, backY); }
        function openCap(k) {
            if (member) {
                if (S.sheet) { S.sheet = false; draw(); }
                hooks.openCapper(k, S.game ? (picks.filter(function (p) { return p.game === S.game; })[0] || {}).league || 'all' : S.page === 'following' ? 'all' : S.lg);
                return;
            }
            lastFocus = '[data-cap="' + k + '"]'; S.sheet = false; S.drawer = k; draw(); var x = el.querySelector('.tbb-drawer .tbb-close'); if (x) x.focus();
        }
        function closeOver() { var was = S.drawer || S.sheet; S.drawer = null; S.sheet = false; if (was) { draw(); var f = lastFocus && el.querySelector(lastFocus); if (f) f.focus({ preventScroll: true }); } return !!was; }
        function nextSort(s, k) { return s.k === k ? { k: k, d: -s.d } : { k: k, d: ['name', 'source', 'sel'].indexOf(k) >= 0 ? 1 : -1 }; }
        el.addEventListener('click', function (e) {
            var t = e.target.closest ? e.target.closest('button,a,[data-dx],tr[data-sel],.tbb-card[data-card]') : null;
            if (!t || !el.contains(t)) return;
            var d = function (k) { return t.getAttribute('data-' + k); }, has = function (k) { return t.hasAttribute('data-' + k); }, v;
            if (t.id === 'wdRefresh') { hooks.refresh(); return; }
            if (has('tbb-buy')) { if (hooks.buy) hooks.buy(e); return; }
            if ((v = d('page'))) { S.page = v; S.game = null; S.q = ''; S.lp = 0; S.sheet = false; event('board_view', { view: v }); go(true); return; }
            if ((v = d('follow'))) { if (hooks.follow) hooks.follow(v, !follows[v], t); else { if (follows[v]) delete follows[v]; else follows[v] = true; draw(); } return; }
            if ((v = d('cap'))) { openCap(v); return; }
            if ((v = d('g') || d('card'))) { openGame(v); return; }
            if (has('back')) { closeGame(); return; }
            if (has('dx') || has('sheetx')) { closeOver(); return; }
            if (has('reveal')) { S.reveal = !S.reveal; if (!S.reveal && S.ms.k === 'result') S.ms = { k: 'units', d: -1 }; event('board_reveal'); draw(); return; }
            if (has('more')) { S.rows += ROWS; draw(); return; }
            if (has('clear')) { S.src = S.wager = 'all'; S.min = 0; S.sort = 'time'; S.q = ''; S.lp = 0; go(); return; }
            if ((v = d('lg'))) { S.lg = v; S.lp = 0; go(); return; }
            if ((v = d('wager'))) { S.wager = v; S.lp = 0; S.rows = ROWS; go(); return; }
            if ((v = d('side'))) { S.side = S.side === v ? null : v; S.rows = ROWS; draw(); return; }
            if ((v = d('mkt'))) { S.mkt = v; S.rows = ROWS; draw(); return; }
            if ((v = d('audit'))) { if (S.open[v]) delete S.open[v]; else S.open[v] = 1; draw(); return; }
            if ((v = d('ms'))) { S.ms = nextSort(S.ms, v); draw(); return; }
            if ((v = d('ls'))) { S.ls = nextSort(S.ls, v); S.lp = 0; draw(); return; }
            if ((v = d('lp'))) { S.lp += Number(v); S.sel = null; draw(); return; }
            if ((v = d('pick') || d('sel'))) { S.sel = v; S.sheet = root.innerWidth < 1000; lastFocus = '[data-pick="' + CSS.escape(v) + '"]'; draw(); if (S.sheet) { var x = el.querySelector('.tbb-right .tbb-close'); if (x) x.focus(); } }
        });
        el.addEventListener('change', function (e) { var k = e.target.getAttribute('data-set'); if (k) { S[k] = k === 'min' ? Number(e.target.value) : e.target.value; S.lp = 0; S.rows = ROWS; go(); } });
        el.addEventListener('input', function (e) { if (e.target.hasAttribute('data-q')) { S.q = e.target.value; S.lp = 0; S.rows = ROWS; go(); } });
        document.addEventListener('keydown', function (e) {
            if (e.key !== 'Escape' || !el.isConnected) return;
            var p = document.getElementById('wdPanel'); if (p && !p.hidden) return;
            if (!closeOver() && S.game && el.contains(document.activeElement) && document.activeElement.tagName !== 'INPUT') closeGame();
        }, true);
        root.addEventListener('popstate', function () { if (!member || !el.isConnected) return; var g = S.game; readUrl(); draw(); if (g && !S.game) root.scrollTo(0, backY); });

        readUrl();
        if (opts.demo) setDemo(opts.demo);
        if (opts.live) live = opts.live;
        if (opts.data) setMember(opts.data);
        draw(); if (member) writeUrl();
        return {
            state: S, redraw: draw,
            update: function (d) { if (member) setMember(d); else live = d; draw(); },
            fail: function () { failed = true; draw(); },
            source: function (s) { S.page = 'leaderboard'; S.src = s; S.game = null; S.lp = 0; go(true); toTop(); }
        };
    }

    /* The public preview: same board, one settled game plus live totals. Used by /premium/ and signed out /pro/picks/. */
    function preview(el, o) {
        var j = function (u, x) { return fetch(u, x).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function () { return null; }); };
        return Promise.all([j('/static/data/pro-board-demo.json'), j(o.api + '/pro/board-preview', { cache: 'no-store' })]).then(function (r) {
            if (!r[0]) { el.className = 'tbb'; el.innerHTML = '<div class="tbb-empty"><h3>The preview did not load</h3><p>Refresh the page to try again.</p></div>'; return null; }
            var b = mount(el, { mode: 'public', demo: r[0], live: r[1], buyUrl: o.buyUrl, hooks: { buy: o.onBuy, event: o.event } });
            setInterval(function () { if (!document.hidden && !el.contains(document.activeElement)) j(o.api + '/pro/board-preview', { cache: 'no-store' }).then(function (d) { if (d) b.update(d); }); }, 5 * MIN);
            return b;
        });
    }
    root.TMRBettingBoard = { mount: mount, preview: preview, _: { marketOf: marketOf, wagerOf: wagerOf, gameKey: gameKey, addPicks: addPicks } };
})(typeof window === 'undefined' ? globalThis : window);
