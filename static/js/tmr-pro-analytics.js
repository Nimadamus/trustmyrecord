/* PRO_ANALYTICS_TABS_20261209: sorts the record panel into sections and adds
   breakdown charts. Charts are computed from the same graded rows the panel's
   tables use, so they follow the sport and bet type filters. */
(function () {
    'use strict';
    var PT = 'America/Los_Angeles';
    var TABS = [['over', 'Overview'], ['trend', 'Trends'], ['split', 'Splits'], ['team', 'Teams'], ['log', 'Pick log']];
    var METRICS = [['u', 'Units'], ['roi', 'ROI'], ['win', 'Win %']];
    var ODDS = ['-200 or shorter', '-199 to -140', '-139 to -100', '+100 to +150', '+151 to +250', '+251 or longer'];
    var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    var TEAM = /^(Team splits|Teams |Conferences|Divisions|Home vs away by sport)/;
    /* research tables that repeat a filtered table already on the panel */
    var REPEAT = /^(Odds ranges|Day of week \(full\)|Month by month|Sport)$/;

    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function signed(v, d) { var s = Number(v).toFixed(d); return (Number(s) > 0 ? '+' : '') + s; }
    function tone(v) { return v > 0 ? 'up' : v < 0 ? 'down' : ''; }
    function title(box) { var h = box.querySelector('.an-bh'); return h && h.firstChild ? h.firstChild.textContent.trim() : ''; }

    function agg(rows) {
        var a = { n: rows.length, w: 0, l: 0, p: 0, u: 0 }, ru = 0, risk = 0, noRisk = 0;
        rows.forEach(function (x) { if (x.result === 'won') a.w++; else if (x.result === 'lost') a.l++; else a.p++; a.u += Number(x.units) || 0; if (x.units == null) return; if (Number(x.stake) > 0) { ru += Number(x.units); risk += Number(x.stake); } else if (x.result !== 'push') noRisk++; });
        a.u = Math.round(a.u * 100) / 100;
        a.roi = !noRisk && risk > 0 ? 100 * ru / risk : null;
        a.win = a.w + a.l ? 100 * a.w / (a.w + a.l) : null;
        return a;
    }
    function group(rows, fn) {
        var g = {};
        rows.forEach(function (x) { var k = fn(x); if (k == null || k === '') return; (g[k] = g[k] || []).push(x); });
        return g;
    }
    function odds(x) { var o = Number(x.odds); return x.odds == null || x.odds === '' || isNaN(o) || !o ? null : o; }
    function bucket(x) {
        var o = odds(x); if (o == null) return null;
        return ODDS[o <= -200 ? 0 : o <= -140 ? 1 : o <= -100 ? 2 : o <= 150 ? 3 : o <= 250 ? 4 : 5];
    }
    function weekday(x) { var t = new Date(x.date); return isNaN(t) ? null : t.toLocaleDateString('en-US', { weekday: 'short', timeZone: PT }); }
    function month(x) { var t = new Date(x.date); return isNaN(t) ? null : t.toLocaleDateString('en-CA', { year: 'numeric', month: '2-digit', timeZone: PT }).slice(0, 7); }

    function lines(rows, fn, order, limit) {
        var g = group(rows, fn);
        var keys = order ? order.filter(function (k) { return g[k]; }) : Object.keys(g).sort(function (a, b) { return g[b].length - g[a].length; });
        if (limit) keys = keys.slice(0, limit);
        return keys.map(function (k) { var a = agg(g[k]); a.key = k; return a; });
    }
    function value(a, m) { return m === 'u' ? a.u : m === 'roi' ? a.roi : a.win; }
    function label(v, m) { return v == null ? 'n/a' : m === 'u' ? signed(v, 2) + 'u' : m === 'roi' ? signed(v, 1) + '%' : v.toFixed(1) + '%'; }

    /* diverging bars: units and ROI grow from zero, win rate grows from 50% */
    function bars(name, list, m) {
        if (!list.length) return '';
        var base = m === 'win' ? 50 : 0;
        var max = Math.max.apply(null, list.map(function (a) { var v = value(a, m); return v == null ? 0 : Math.abs(v - base); })) || 1;
        return '<div class="an-box an-bars"><div class="an-bh">' + name + (m === 'win' ? ' <span>from 50%</span>' : '') + '</div>' + list.map(function (a) {
            var v = value(a, m), d = v == null ? 0 : v - base, w = (Math.abs(d) / max * 50).toFixed(1);
            var rec = a.w + '-' + a.l + (a.p ? '-' + a.p : '');
            return '<div class="an-bar" title="' + esc(a.key + ': ' + rec + ', ' + label(a.u, 'u') + ', ROI ' + label(a.roi, 'roi')) + '">'
                + '<span class="an-bl">' + esc(a.key) + '<i>' + rec + '</i></span>'
                + '<span class="an-bt"><span class="an-bf ' + (d < 0 ? 'down neg' : 'up pos') + '" style="width:' + w + '%"></span></span>'
                + '<b class="' + tone(d) + '">' + label(v, m) + '</b></div>';
        }).join('') + '</div>';
    }

    function breakdowns(rows, m) {
        var seg = '<div class="an-seg" role="group" aria-label="Chart measure">' + METRICS.map(function (x) {
            return '<button type="button" data-anm="' + x[0] + '" aria-pressed="' + (m === x[0]) + '" class="' + (m === x[0] ? 'on' : '') + '">' + x[1] + '</button>';
        }).join('') + '</div>';
        return '<div class="an-mhead"><h4>Where the results come from</h4>' + seg + '</div><div class="an-grid">'
            + bars('By sport', lines(rows, function (x) { return x.league; }, null, 8), m)
            + bars('By bet type', lines(rows, function (x) { return x.bet_type; }, null, 8), m)
            + bars('By odds range', lines(rows, bucket, ODDS), m)
            + bars('By day (PT)', lines(rows, weekday, DAYS), m)
            + '</div>';
    }

    var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    function months(rows) {
        var g = group(rows, month), keys = Object.keys(g).sort().slice(-12);
        if (keys.length < 2) return '';
        var list = keys.map(function (k) { var a = agg(g[k]); a.key = MON[Number(k.slice(5)) - 1] + ' ' + k.slice(2, 4); return a; });
        var max = Math.max.apply(null, list.map(function (a) { return Math.abs(a.u); })) || 1;
        return '<div class="an-box"><div class="an-bh">Units by month <span>last ' + list.length + ' months with graded picks</span></div><div class="an-cols">' + list.map(function (a) {
            var h = (Math.abs(a.u) / max * 100).toFixed(1);
            return '<div class="an-col" title="' + esc(a.key + ': ' + a.w + '-' + a.l + (a.p ? '-' + a.p : '') + ', ' + label(a.u, 'u')) + '">'
                + '<b class="' + tone(a.u) + '">' + signed(a.u, 1) + '</b>'
                + '<span class="an-ct1">' + (a.u > 0 ? '<span class="an-cb up pos" style="height:' + h + '%"></span>' : '') + '</span>'
                + '<span class="an-ct0">' + (a.u < 0 ? '<span class="an-cb down neg" style="height:' + h + '%"></span>' : '') + '</span>'
                + '<i>' + a.key + '</i></div>';
        }).join('') + '</div></div>';
    }

    function enhance(panel, rows, st) {
        var sheet = panel.querySelector('.an-sheet');
        if (!sheet || !rows.length) return;
        var kids = Array.prototype.slice.call(sheet.children);
        var tiles = kids.filter(function (e) { return e.classList.contains('an-tiles'); });
        if (!tiles.length) return;
        var charts = kids.filter(function (e) { return e.classList.contains('an-chart'); });
        var grids = kids.filter(function (e) { return e.classList.contains('an-grid'); });
        var pending = kids.filter(function (e) { return e.querySelector && e.querySelector('.an-pend'); })[0];
        var log = kids.filter(function (e) { return e.querySelector && e.querySelector('.an-log'); })[0];
        var kick = kids.filter(function (e) { return e.classList.contains('an-kick'); })[0];

        st.tab = st.tab || 'over';
        st.metric = st.metric || 'u';
        var pane = {};
        TABS.forEach(function (t) { var p = document.createElement('div'); p.className = 'an-pane'; p.setAttribute('data-pane', t[0]); pane[t[0]] = p; });
        var add = function (p, el) { if (el) pane[p].appendChild(el); };
        var addHtml = function (p, h) { if (h) pane[p].insertAdjacentHTML('beforeend', h); };

        add('over', tiles[0]);
        add('over', pending);
        add('over', charts[0]);
        var mix = document.createElement('div');
        mix.innerHTML = breakdowns(rows, st.metric);
        add('over', mix);

        if (kick) add('trend', kick);
        add('trend', tiles[1]);
        charts.slice(1).forEach(function (c) { add('trend', c); });
        addHtml('trend', months(rows));

        ['split', 'team'].forEach(function (p) { var g = document.createElement('div'); g.className = 'an-grid'; pane[p].appendChild(g); });
        var seen = {};
        grids.forEach(function (g, gi) {
            if (gi > 0 && (st.lg !== 'all' || st.bt !== 'all' || st.per)) {
                ['split', 'team'].forEach(function (p) { pane[p].firstChild.insertAdjacentHTML('beforeend', '<div class="an-kick" style="grid-column:1/-1;margin:6px 0 10px">Tables below cover all graded picks</div>'); });
            }
            Array.prototype.slice.call(g.children).forEach(function (box) {
                var t = title(box);
                if (REPEAT.test(t) || (t === 'Favorite or underdog' && seen[t])) { box.remove(); return; }
                seen[t] = 1;
                pane[TEAM.test(t) ? 'team' : 'split'].firstChild.appendChild(box);
            });
            g.remove();
        });
        add('log', log);

        var have = TABS.filter(function (t) { return pane[t[0]].textContent.trim() !== ''; });
        if (!have.some(function (t) { return t[0] === st.tab; })) st.tab = 'over';
        var nav = document.createElement('div');
        nav.className = 'an-tabs';
        nav.setAttribute('role', 'tablist');
        nav.innerHTML = have.map(function (t) { return '<button type="button" role="tab" data-antab="' + t[0] + '">' + t[1] + '</button>'; }).join('');

        var anchor = kids.filter(function (e) { return e.classList.contains('an-foot'); })[0] || null;
        sheet.insertBefore(nav, anchor);
        have.forEach(function (t) { sheet.insertBefore(pane[t[0]], anchor); });

        var show = function (k) {
            st.tab = k;
            have.forEach(function (t) { pane[t[0]].hidden = t[0] !== k; });
            Array.prototype.forEach.call(nav.children, function (b) {
                var on = b.getAttribute('data-antab') === k;
                b.className = on ? 'on' : ''; b.setAttribute('aria-selected', on);
            });
        };
        show(st.tab);
        nav.addEventListener('click', function (e) {
            var k = e.target.getAttribute('data-antab');
            if (!k) return;
            show(k);
            if (sheet.scrollTop > nav.offsetTop) sheet.scrollTop = nav.offsetTop;
        });
        var bind = function () {
            Array.prototype.forEach.call(mix.querySelectorAll('[data-anm]'), function (b) {
                b.addEventListener('click', function () { st.metric = b.getAttribute('data-anm'); mix.innerHTML = breakdowns(rows, st.metric); bind(); });
            });
        };
        bind();
    }

    var api = { enhance: enhance };
    if (typeof window !== 'undefined') window.TMRAnalytics = api;
    if (typeof module !== 'undefined') module.exports = api;
})();
