/* PRO_PICKS_FEED_20261209: the picks-first view of Member Picks.
   Reads the same /api/pro/pending-board data as the leaderboard. Handicapper
   names open the record panel through the page's own .wd-row handler, and
   Follow uses the page's own .wd-follow handler. */
(function () {
    'use strict';
    var PAGE = 40, SEEN = 'tmrPicksSeen';
    var st = { league: 'all', bt: 'all', graded: false, following: false, fresh: false, q: '', sort: 'time', limit: PAGE };
    var seenAt = 0;
    /* The member's league, bet type, sort and toggles come back on the next visit. Search text does not. */
    var PREFS = 'tmr_pro_feed_v1', KEPT = ['league', 'bt', 'sort', 'graded', 'following'];
    try {
        var was = JSON.parse(localStorage.getItem(PREFS)) || {};
        KEPT.forEach(function (k) { if (typeof was[k] === typeof st[k]) st[k] = was[k]; });
    } catch (e) { }
    function remember() {
        var o = {}; KEPT.forEach(function (k) { o[k] = st[k]; });
        try { localStorage.setItem(PREFS, JSON.stringify(o)); } catch (e) { }
    }
    try {
        seenAt = Number(localStorage.getItem(SEEN)) || 0;
        localStorage.setItem(SEEN, String(Date.now()));
    } catch (e) { }

    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function fmtOdds(o) { if (o == null || o === '') return ''; var n = Number(o); return isNaN(n) ? String(o) : (n > 0 ? '+' + n : String(n)); }
    function signed(n, d) { var v = Number(n).toFixed(d); return (Number(v) > 0 ? '+' : '') + v; }
    function tone(n) { return n == null ? '' : n > 0 ? 'up' : n < 0 ? 'down' : ''; }
    function wilson(r) { var n = r.w + r.l; if (!n) return -1; var p = r.w / n, z = 1.96; return (p + z * z / (2 * n) - z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / (1 + z * z / n); }
    function ago(iso, now) {
        var t = Date.parse(iso); if (isNaN(t)) return '';
        var m = Math.max(0, Math.round((now - t) / 60000));
        if (m < 60) return m + 'm ago';
        if (m < 1440) return Math.floor(m / 60) + 'h ago';
        return Math.floor(m / 1440) + 'd ago';
    }
    var PT = 'America/Los_Angeles';
    function dayKey(ms) { return new Date(ms).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: PT }); }
    function clock(ms) { return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: PT }); }
    function selection(p) {
        var s = String(p.selection || '');
        if (p.line != null && s.indexOf(String(Math.abs(Number(p.line)))) === -1) s += ' ' + p.line;
        return s;
    }
    function sideKey(p) { return [p.league, p.matchup, p.start, p.bet_type, p.selection].join('|'); }

    /* one row per pending pick */
    function flatten(d, now) {
        var rows = [], backers = {};
        (d.handicappers || []).forEach(function (c) {
            var seen = {};
            (c.picks || []).forEach(function (p) {
                var start = Date.parse(p.start);
                if (isNaN(start) || start <= now) return;
                var dk = [sideKey(p), p.line].join('|');
                if (seen[dk]) return; seen[dk] = 1;
                var k = sideKey(p);
                (backers[k] = backers[k] || {})[c.key] = 1;
                rows.push({ c: c, p: p, start: start, posted: Date.parse(p.posted_at) || 0, side: k });
            });
        });
        rows.forEach(function (r) { r.others = Object.keys(backers[r.side]).length - 1; });
        return rows;
    }

    function matches(r, follow, skip) {
        var c = r.c, p = r.p;
        if (skip !== 'league' && st.league !== 'all' && p.league !== st.league) return false;
        if (st.bt !== 'all' && p.bet_type !== st.bt) return false;
        if (st.graded && !c.proven) return false;
        if (st.following && !follow[c.key]) return false;
        if (st.fresh && !(seenAt && r.posted > seenAt)) return false;
        var q = st.q.trim().toLowerCase();
        return !q || [c.name, c.source, p.league, p.bet_type, p.matchup, p.selection, p.home, p.away].join(' ').toLowerCase().indexOf(q) !== -1;
    }

    var SORTS = {
        time: function (a, b) { return a.start - b.start || wilson(b.c.record) - wilson(a.c.record); },
        newest: function (a, b) { return b.posted - a.posted; },
        record: function (a, b) { return wilson(b.c.record) - wilson(a.c.record) || a.start - b.start; },
        units: function (a, b) { return (b.c.units == null ? -1e9 : b.c.units) - (a.c.units == null ? -1e9 : a.c.units) || a.start - b.start; },
        roi: function (a, b) { return (b.c.roi == null ? -1e9 : b.c.roi) - (a.c.roi == null ? -1e9 : a.c.roi) || a.start - b.start; }
    };

    function stat(label, value, cls) { return '<span class="pf-stat"><i>' + label + '</i><b class="' + (cls || '') + '">' + value + '</b></span>'; }

    function card(r, ctx, now) {
        var c = r.c, p = r.p, rec = c.record || { w: 0, l: 0, p: 0 };
        var roi = c.roi != null ? stat('ROI', signed(c.roi, 1) + '%', tone(c.roi))
            : c.flat_roi != null ? stat('Flat ROI', signed(c.flat_roi, 1) + '%', tone(c.flat_roi)) : '';
        var l10 = (c.last10_results || []).slice(0, 10).map(function (x) { return '<i class="' + (x === 'W' ? 'w' : x === 'L' ? 'l' : 'p') + '"></i>'; }).join('');
        var isNew = seenAt && r.posted > seenAt;
        var follow = !!ctx.follow[c.key];
        return '<article class="pf-card" data-lg="' + esc(String(p.league || '').toUpperCase()) + '">'
            + '<div class="pf-game"><span class="pf-lg">' + esc(p.league) + '</span><span class="pf-mu">' + esc(p.matchup) + '</span><time>' + esc(clock(r.start)) + ' PT</time></div>'
            + '<div class="pf-pick"><div class="pf-sel">' + esc(selection(p)) + '</div>' + (p.odds != null ? '<span class="pf-odds">' + esc(fmtOdds(p.odds)) + '</span>' : '<span class="pf-odds none">odds not posted</span>') + '</div>'
            + '<div class="pf-meta"><span>' + esc(p.bet_type || 'Pick') + '</span><span>' + (p.units != null ? esc(p.units) + 'u stake' : 'stake not stated') + '</span>'
            + (r.posted ? '<span>posted ' + ago(p.posted_at, now) + '</span>' : '') + (isNew ? '<span class="pf-new">New</span>' : '')
            + (r.others > 0 ? '<span class="pf-agree">' + r.others + ' more on this side</span>' : '') + '</div>'
            + '<div class="pf-who"><button type="button" class="pf-name wd-row" data-key="' + esc(c.key) + '">' + esc(c.name) + '<em>Full record &rsaquo;</em></button>'
            + (ctx.canFollow ? '<button type="button" class="wd-follow pf-follow' + (follow ? ' on' : '') + '" data-follow="' + esc(c.key) + '">' + (follow ? 'Following' : 'Follow') + '</button>' : '') + '</div>'
            + '<div class="pf-stats">' + stat('Record', rec.w + '-' + rec.l + (rec.p ? '-' + rec.p : ''))
            + stat('Units', c.units == null ? 'n/a' : signed(c.units, 2) + 'u', tone(c.units)) + roi
            + (l10 ? '<span class="pf-stat"><i>Last 10</i><span class="pf-dots">' + l10 + '</span></span>' : '') + '</div>'
            + '<div class="pf-src"><span class="pf-ext">Externally tracked</span>' + (c.graded < 25 ? '<span class="pf-small">Small sample: ' + (c.graded || 0) + ' graded</span>' : '<span class="pf-small">' + c.graded + ' graded</span>') + (c.source ? '<span class="pf-small">' + esc(c.source) + '</span>' : '') + '</div>'
            + '</article>';
    }

    /* PRO_DESK_20261210: today's command center, built from the same pending rows.
       A side is a team (spread or moneyline) or Over/Under; one handicapper counts once per side. */
    function sideOf(p) {
        var s = String(p.selection || '');
        if (p.bet_type === 'Total') { var m = /^(over|under)\b/i.exec(s); return m ? (m[1].toLowerCase() === 'over' ? 'Over' : 'Under') : ''; }
        if (p.bet_type !== 'Spread' && p.bet_type !== 'Moneyline' && p.bet_type !== 'Alt spread') return '';
        if (p.home && s.indexOf(p.home) === 0) return p.home;
        if (p.away && s.indexOf(p.away) === 0) return p.away;
        return '';
    }
    function backed(all) {
        var g = {};
        all.forEach(function (r) {
            var side = sideOf(r.p); if (!side) return;
            var market = r.p.bet_type === 'Total' ? 'total' : 'side';
            var k = [r.p.league, r.p.matchup, r.p.start, market].join('|');
            var m = g[k] || (g[k] = { league: r.p.league, matchup: r.p.matchup, start: r.start, market: market, sides: {} });
            (m.sides[side] || (m.sides[side] = {}))[r.c.key] = !!r.c.proven;
        });
        var out = [];
        Object.keys(g).forEach(function (k) {
            var m = g[k], names = Object.keys(m.sides);
            names.forEach(function (side) {
                var keys = Object.keys(m.sides[side]);
                if (keys.length < 2) return;
                out.push({ league: m.league, matchup: m.matchup, start: m.start, market: m.market, side: side, n: keys.length,
                    proven: keys.filter(function (x) { return m.sides[side][x]; }).length,
                    against: names.reduce(function (n, o) { return o === side ? n : n + Object.keys(m.sides[o]).length; }, 0) });
            });
        });
        return out.sort(function (a, b) { return (b.n - b.against) - (a.n - a.against) || b.n - a.n || a.start - b.start; });
    }
    /* Who is up over the last 30 days and has a pick starting in the next 24 hours. Needs the per window splits. */
    function hotToday(all, now) {
        var slice = window.TMRDiscovery && window.TMRDiscovery.slice, by = {};
        if (!slice) return [];
        all.forEach(function (r) {
            if (r.start - now > 864e5) return;
            var h = by[r.c.key] || (by[r.c.key] = { c: r.c, next: r, n: 0 });
            h.n++; if (r.start < h.next.start) h.next = r;
        });
        return Object.keys(by).map(function (k) { var h = by[k]; h.x = slice(h.c, { days: 30, sp: '', mk: '' }); return h; })
            .filter(function (h) { return h.x.n >= 10 && h.x.units > 0; })
            .sort(function (a, b) { return b.x.units - a.x.units; }).slice(0, 5);
    }
    /* Everything a TMR Pro plan opens, one tap from the Today desk. */
    var TOOLS = [['Find handicappers', '/pro/picks/?view=find'], ['Consensus', '/pro/picks/?view=consensus'], ['Simulators', '/sports-simulators/'],
        ['Bet Legend Pro', '/betlegend-pro/app/'], ['Trend Spotter', '/trendspotter/'], ['Model Builder', '/model-builder/'], ['Saved sims', '/my-sims/'], ['All features', '/pro/picks/#dashboard']];
    function desk(all, follow, canFollow, now) {
        if (!all.length) return '';
        var soon = all.filter(function (r) { return r.start - now <= 864e5; }).length;
        var posted = all.filter(function (r) { return r.posted && now - r.posted <= 864e5; }).length;
        var next = all.reduce(function (a, r) { return !a || r.start < a.start ? r : a; }, null);
        var mine = all.filter(function (r) { return follow[r.c.key]; }).length;
        var tile = function (label, value, sub, attr) {
            return '<' + (attr ? 'button type="button" ' + attr : 'div') + ' class="pf-tile"><i>' + label + '</i><b>' + value + '</b><span>' + sub + '</span></' + (attr ? 'button' : 'div') + '>';
        };
        var out = '<section class="pf-desk" aria-label="Today"><h3>Today</h3><div class="pf-tiles">'
            + tile('Next start', esc(clock(next.start)) + ' PT', esc(dayKey(next.start)), 'data-pf-game="' + esc(next.p.matchup) + '"')
            + tile('Starting in 24 hours', soon, 'of ' + all.length + ' pending picks')
            + tile('Posted in 24 hours', posted, 'still pending')
            + (canFollow ? tile('From your follows', mine, mine ? 'tap to show them' : 'follow a handicapper below', mine ? 'data-pf-mine="1"' : '') : '')
            + '</div>'
            + '<nav class="pf-tools" aria-label="Your TMR Pro tools"><i>Your tools</i>' + TOOLS.map(function (t) { return '<a href="' + t[1] + '">' + t[0] + '</a>'; }).join('') + '</nav>';
        var top = backed(all).slice(0, 5);
        if (top.length) {
            out += '<h4>Most backed sides</h4><ol class="pf-backed">' + top.map(function (t) {
                return '<li><button type="button" data-pf-game="' + esc(t.matchup) + '"><span class="pf-lg">' + esc(t.league) + '</span>'
                    + '<span class="pf-bk-main"><b>' + esc(t.side) + (t.market === 'total' ? ' total' : '') + '</b><small>' + esc(t.matchup) + ' &middot; ' + esc(dayKey(t.start)) + '</small></span>'
                    + '<span class="pf-bk-n"><b>' + t.n + ' to ' + t.against + '</b><small>' + t.proven + ' with 25+ graded</small></span></button></li>';
            }).join('') + '</ol><p class="pf-note">Handicappers on this side against handicappers on the other side. Spread and moneyline count together and lines can differ. Agreement is not a prediction.</p>';
        }
        var yours = canFollow ? all.filter(function (r) { return follow[r.c.key]; }).sort(function (a, b) { return a.start - b.start; }).slice(0, 5) : [];
        if (yours.length) {
            out += '<h4>Next up from your follows</h4><ol class="pf-backed">' + yours.map(function (r) {
                return '<li><button type="button" data-pf-game="' + esc(r.c.name) + '">'
                    + '<span class="pf-bk-main"><b>' + esc(r.c.name) + '</b><small>' + esc(selection(r.p)) + ' &middot; ' + esc(r.p.matchup) + '</small></span>'
                    + '<span class="pf-bk-n"><b>' + esc(clock(r.start)) + ' PT</b><small>' + esc(dayKey(r.start)) + '</small></span></button></li>';
            }).join('') + '</ol>';
        }
        var hot = hotToday(all, now);
        if (hot.length) {
            out += '<h4>Up over 30 days, playing in the next 24 hours</h4><ol class="pf-backed">' + hot.map(function (h) {
                var p = h.next.p, x = h.x;
                return '<li><button type="button" data-pf-game="' + esc(h.c.name) + '">'
                    + '<span class="pf-bk-main"><b>' + esc(h.c.name) + '</b><small>' + esc(selection(p)) + ' &middot; ' + esc(clock(h.next.start)) + ' PT' + (h.n > 1 ? ' &middot; ' + (h.n - 1) + ' more' : '') + '</small></span>'
                    + '<span class="pf-bk-n"><b class="up">' + signed(x.units, 2) + 'u</b><small>' + x.w + '-' + x.l + (x.p ? '-' + x.p : '') + ' in 30 days</small></span></button></li>';
            }).join('') + '</ol>';
        }
        return out + '</section>';
    }

    function html(d, ctx) {
        var now = ctx.now || Date.now();
        if (ctx.filters && (ctx.filters.league !== 'all' || ctx.filters.feedOpened)) st.league = ctx.filters.league;
        var all = flatten(d, now), follow = ctx.follow || {};
        if (!ctx.filters && all.length && st.league !== 'all' && !all.some(function (r) { return r.p.league === st.league; })) st.league = 'all';
        if (ctx.filters) {
            if (!ctx.filters.feedOpened && ctx.filters.league === 'all' && !all.some(r=>r.p.league===st.league)) st.league='all';
            ctx.filters.league=st.league;
            ctx.filters.feedOpened=true;
        }
        if (all.length && st.bt !== 'all' && !all.some(function (r) { return r.p.bet_type === st.bt; })) st.bt = 'all';
        var leagues = {}, types = {};
        all.forEach(function (r) {
            if (r.p.bet_type) types[r.p.bet_type] = 1;
            if (matches(r, follow, 'league')) leagues[r.p.league] = (leagues[r.p.league] || 0) + 1;
        });
        var rows = all.filter(function (r) { return matches(r, follow); }).sort(SORTS[st.sort] || SORTS.time);
        var shown = rows.slice(0, st.limit);
        var freshN = all.filter(function (r) { return seenAt && r.posted > seenAt; }).length;
        var chip = function (attr, val, label, on) { return '<button type="button" class="pf-chip' + (on ? ' on' : '') + '" ' + attr + '="' + esc(val) + '" aria-pressed="' + !!on + '">' + label + '</button>'; };
        var total = Object.keys(leagues).reduce(function (n, k) { return n + leagues[k]; }, 0);

        var out = '<div class="pf">';
        out += desk(all, follow, ctx.canFollow, now);
        out += '<div class="pf-chips">' + chip('data-pf-lg', 'all', 'All <b>' + total + '</b>', st.league === 'all')
            + Object.keys(leagues).sort(function (a, b) { return leagues[b] - leagues[a]; }).map(function (l) { return chip('data-pf-lg', l, esc(l) + ' <b>' + leagues[l] + '</b>', st.league === l); }).join('') + '</div>';
        out += '<div class="pf-bar"><input type="search" id="pfSearch" placeholder="Team or handicapper" aria-label="Search team or handicapper" value="' + esc(st.q) + '">'
            + '<select id="pfSort" aria-label="Sort picks">' + [['time', 'Starting soonest'], ['newest', 'Just posted'], ['record', 'Best record'], ['units', 'Most units won'], ['roi', 'Best ROI']].map(function (o) { return '<option value="' + o[0] + '"' + (st.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>'
            + '<select id="pfType" aria-label="Bet type"><option value="all">All bet types</option>' + Object.keys(types).sort().map(function (t) { return '<option' + (st.bt === t ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>'
            + chip('data-pf-tog', 'graded', '25+ graded', st.graded)
            + (ctx.canFollow ? chip('data-pf-tog', 'following', 'Following', st.following) : '')
            + (freshN ? chip('data-pf-tog', 'fresh', 'New since last visit <b>' + freshN + '</b>', st.fresh) : '') + '</div>';
        out += '<p class="pf-note">These are public picks tracked and graded by TMR Watchdog, not TMR member records. <a href="/leaderboards/">See verified TMR members</a></p>';
        if (!shown.length) {
            out += '<div class="pf-empty">' + (all.length ? 'No picks match these filters.' : 'No pending picks right now. New picks appear here as they post.')
                + (all.length ? ' <button type="button" class="pf-chip" data-pf-clear="1">Clear filters</button>' : '') + '</div>';
        } else {
            var lastDay = null, open = false;
            shown.forEach(function (r) {
                var group = st.sort === 'time' ? dayKey(r.start) : '';
                if (group !== lastDay || !open) {
                    if (open) out += '</div>';
                    if (group) out += '<h3 class="pf-day">' + esc(group) + '</h3>';
                    out += '<div class="pf-grid">'; open = true; lastDay = group;
                }
                out += card(r, ctx, now);
            });
            out += '</div>';
            if (rows.length > shown.length) out += '<button type="button" class="pf-more" data-pf-more="1">Show ' + Math.min(PAGE, rows.length - shown.length) + ' more of ' + (rows.length - shown.length) + '</button>';
        }
        return out + '</div>';
    }

    function bind(root, redraw) {
        var keep = function () { var y = window.scrollY; redraw(st.league); window.scrollTo(0, y); };
        var each = function (sel, fn) { Array.prototype.forEach.call(root.querySelectorAll(sel), fn); };
        var click = function (attr, fn, show) {
            each('[' + attr + ']', function (b) {
                b.addEventListener('click', function () {
                    fn(b.getAttribute(attr)); keep();
                    /* desk taps filter the cards below, so bring them into view */
                    var top = show && root.querySelector('.pf-chips'); if (top) { top.style.scrollMarginTop = '80px'; top.scrollIntoView(); }
                });
            });
        };
        click('data-pf-lg', function (v) { st.league = v; st.limit = PAGE; remember(); });
        click('data-pf-tog', function (v) { st[v] = !st[v]; st.limit = PAGE; remember(); });
        click('data-pf-game', function (v) { st.q = v; st.league = 'all'; st.bt = 'all'; st.graded = st.following = st.fresh = false; st.limit = PAGE; }, true);
        click('data-pf-mine', function () { st.following = true; st.q = ''; st.league = 'all'; st.limit = PAGE; }, true);
        click('data-pf-more', function () { st.limit += PAGE; });
        click('data-pf-clear', function () { st.league = 'all'; st.bt = 'all'; st.q = ''; st.graded = st.following = st.fresh = false; });
        var on = function (id, ev, fn) { var el = root.querySelector('#' + id); if (el) el.addEventListener(ev, fn); };
        on('pfSort', 'change', function (e) { st.sort = e.target.value; st.limit = PAGE; remember(); keep(); });
        on('pfType', 'change', function (e) { st.bt = e.target.value; st.limit = PAGE; remember(); keep(); });
        on('pfSearch', 'input', function (e) {
            st.q = e.target.value; st.limit = PAGE; var pos = e.target.selectionStart; keep();
            var s = root.querySelector('#pfSearch'); if (s) { s.focus(); try { s.setSelectionRange(pos, pos); } catch (x) { } }
        });
    }

    var api = { html: html, bind: bind, state: st, backed: backed, sideOf: sideOf };
    if (typeof window !== 'undefined') window.TMRPicks = api;
    if (typeof module !== 'undefined') module.exports = api;
})();
