/* PRO_DISCOVERY_20261210: the "Find" view of Member Picks. Screens the handicappers on the
   board by sport, bet type, timeframe and graded record, using the splits the board API sends
   with each handicapper. Follow and Record use the page's own .wd-follow and [data-full]
   handlers. A figure the data cannot support stays blank, and filtering on it leaves that
   handicapper out. */
(function () {
    'use strict';
    var PAGE = 24, STORE = 'tmr_pro_screens_v1';
    var WIN = { 0: 0, 90: 1, 30: 2, 7: 3 };
    var WINNAME = { 0: 'All time', 90: 'Last 90 days', 30: 'Last 30 days', 7: 'Last 7 days' };
    var BASE = { days: 0, sp: '', mk: '', min: 25, sort: 'units', minRoi: '', minUnits: '', minWin: '', maxDd: '', focus: '', consist: '', active: '', up30: false, following: false, q: '' };
    var PRESETS = [
        ['established', 'Established', { min: 100, sort: 'units' }],
        ['consistent', 'Consistent winners', { min: 50, consist: 66, minRoi: 0.1, sort: 'cons' }],
        ['hot', 'Hot this month', { days: 30, min: 10, minUnits: 0.1, sort: 'units' }],
        ['steady', 'Low drawdown', { min: 50, maxDd: 8, minRoi: 0.1, sort: 'roi' }],
        ['special', 'Sport specialists', { min: 50, focus: 80, minRoi: 0.1, sort: 'roi', needSport: true }]
    ];
    var SORTS = [['units', 'Units won'], ['roi', 'ROI'], ['win', 'Win %'], ['n', 'Most graded picks'], ['dd', 'Smallest drawdown'], ['cons', 'Profitable months'], ['u30', 'Last 30 days'], ['last', 'Most recently active']];
    var st = Object.assign({}, BASE), more = false, limit = PAGE, cmp = [], showCmp = false, preset = '';

    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function has(v) { return v !== '' && v != null; }
    function signed(n, d) { var v = Number(n).toFixed(d); return (Number(v) > 0 ? '+' : '') + (Number(v) === 0 ? (0).toFixed(d) : v); }
    function tone(n) { return n == null ? '' : n > 0 ? 'up' : n < 0 ? 'down' : ''; }
    function r2(n) { return Math.round(n * 100) / 100; }
    function lastDate(s) { if (!s) return 'n/a'; var d = new Date(s + 'T12:00:00Z'); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); }

    /* totals for one handicapper in the chosen sport, bet type and window */
    function slice(c, f) {
        var s = c.splits || { k: {} }, o = (WIN[f.days] || 0) * 4, w = 0, l = 0, p = 0, u = 0, risk = 0, total = 0;
        Object.keys(s.k || {}).forEach(function (key) {
            var i = key.indexOf('|'), a = s.k[key], here = a[o] + a[o + 1] + a[o + 2];
            total += here;
            if ((f.sp && key.slice(0, i) !== f.sp) || (f.mk && key.slice(i + 1) !== f.mk)) return;
            w += a[o]; l += a[o + 1]; p += a[o + 2]; u += a[o + 3];
            var q = s.rk && s.rk[key] ? s.rk[key][o / 4] : null;
            if (here) risk = (risk == null || q == null) ? null : risk + q;
        });
        return { w: w, l: l, p: p, n: w + l + p, units: r2(u), roi: risk ? 100 * u / risk : null, total: total };
    }

    function screen(d, f, follow, today) {
        var q = f.q.trim().toLowerCase(), plain = !f.sp && !f.mk && !+f.days, out = [];
        (d.handicappers || []).forEach(function (c) {
            if (q && String(c.name).toLowerCase().indexOf(q) < 0) return;
            if (f.following && !follow[c.key]) return;
            var s = c.splits || {}, x;
            if (plain) {
                var rec = c.record || { w: 0, l: 0, p: 0 };
                x = c.units == null ? null : { w: rec.w, l: rec.l, p: rec.p, n: rec.w + rec.l + rec.p, units: c.units, roi: c.roi != null ? c.roi : c.flat_roi, total: rec.w + rec.l + rec.p };
            } else x = slice(c, f);
            if (!x || !x.n || x.n < +f.min) return;
            var win = x.w + x.l ? 100 * x.w / (x.w + x.l) : null;
            var focus = (f.sp || f.mk) && x.total ? 100 * x.n / x.total : null;
            var arr = f.mk ? null : f.sp ? (s.ds || {})[f.sp] : s.dd;
            var dd = arr ? arr[WIN[f.days] || 0] : null;
            var cons = s.months >= 3 ? 100 * s.months_up / s.months : null;
            var idle = s.last ? Math.round((today - Date.parse(s.last + 'T12:00:00Z')) / 86400000) : null;
            var m30 = slice(c, { sp: f.sp, mk: f.mk, days: 30 });
            if (has(f.focus) && (f.sp || f.mk) && !(focus != null && focus >= +f.focus)) return;
            if (has(f.minRoi) && !(x.roi != null && x.roi >= +f.minRoi)) return;
            if (has(f.minUnits) && !(x.units >= +f.minUnits)) return;
            if (has(f.minWin) && !(win != null && win >= +f.minWin)) return;
            if (has(f.maxDd) && !(dd != null && dd <= +f.maxDd)) return;
            if (has(f.consist) && !(cons != null && cons >= +f.consist)) return;
            if (has(f.active) && !(idle != null && idle <= +f.active)) return;
            if (f.up30 && !(m30.n && m30.units > 0)) return;
            out.push({ c: c, key: c.key, name: String(c.name), w: x.w, l: x.l, p: x.p, n: x.n, units: x.units, roi: x.roi, win: win, focus: focus, dd: dd, cons: cons, months: s.months || 0, months_up: s.months_up || 0, last: s.last || '', u30: m30.n ? m30.units : null, n30: m30.n });
        });
        var k = f.sort, dir = k === 'dd' ? 1 : -1;
        return out.sort(function (a, b) {
            var x = a[k], y = b[k];
            if (x == null || x === '') return (y == null || y === '') ? b.n - a.n : 1;
            if (y == null || y === '') return -1;
            if (typeof x === 'string') return x.localeCompare(y) * dir || b.n - a.n;
            return (x - y) * dir || b.n - a.n;
        });
    }

    function saved() { try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch (e) { return []; } }
    function store(list) { try { localStorage.setItem(STORE, JSON.stringify(list.slice(0, 12))); } catch (e) { } }

    /* sport and bet type options, busiest first */
    function options(d, part, sp) {
        var o = {};
        (d.handicappers || []).forEach(function (c) {
            var k = (c.splits || {}).k || {};
            Object.keys(k).forEach(function (key) {
                var x = key.split('|');
                if (part === 1 && sp && x[0] !== sp) return;
                o[x[part]] = (o[x[part]] || 0) + k[key][0] + k[key][1];
            });
        });
        return Object.keys(o).filter(function (v) { return v !== 'Other'; }).sort(function (a, b) { return o[b] - o[a]; });
    }

    var CSS = '.pfd{--bg:#0b0e13;--card:#131923;--line:#232d3b;--ink:#f1f4f8;--ink2:#cfd6e0;--dim:#94a0b1;--pos:#34d399;--neg:#f87171;--acc:#5aa9ff;background:var(--bg);border:1px solid var(--line);border-radius:16px;padding:18px;color:var(--ink2);font:14px/1.4 Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums}'
        + '.pfd *{box-sizing:border-box}.pfd .up{color:var(--pos)}.pfd .down{color:var(--neg)}'
        + '.pfd-h{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;margin-bottom:12px}.pfd-h h2{margin:0;font-size:20px;color:var(--ink);letter-spacing:-.01em}.pfd-h p{margin:0;color:var(--dim);font-size:13px}'
        + '.pfd-chips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}'
        + '#board .pfd button{font:600 13px/1 Inter,system-ui,sans-serif;cursor:pointer;min-height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--ink2);white-space:nowrap;width:auto;margin:0}'
        + '#board .pfd button.on{background:#e8eef8;border-color:#e8eef8;color:#0b1220}#board .pfd button.link{background:none;border:0;color:var(--acc);padding:0 4px;min-height:30px}'
        + '.pfd-f{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;margin-bottom:10px}'
        + '.pfd-f label{display:flex;flex-direction:column;gap:5px;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--dim);min-width:0}'
        + '#board .pfd select,#board .pfd input[type=number],#board .pfd input[type=search]{width:100%;min-width:0;height:40px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);padding:0 10px;font:500 14px Inter,system-ui,sans-serif;margin:0}'
        + '.pfd-adv{border-top:1px solid var(--line);padding-top:10px}.pfd-checks{display:flex;flex-wrap:wrap;gap:8px 20px;margin-bottom:10px}.pfd-checks label{display:flex;align-items:center;gap:7px;font-size:13px}'
        + '.pfd-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:4px 0 14px}.pfd-bar .n{margin-right:auto}.pfd-bar .n b{color:var(--ink);font-size:16px}'
        + '#board .pfd .pfd-x{min-height:30px;padding:0 10px;font-size:12px;color:var(--acc)}'
        + '.pfd-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}'
        + '.pfd-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:12px;min-width:0}.pfd-card.sel{border-color:var(--acc)}'
        + '.pfd-top{display:flex;gap:10px;align-items:flex-start;justify-content:space-between}.pfd-top h3{margin:0;font-size:16px;color:var(--ink);overflow-wrap:anywhere}.pfd-top small{color:var(--dim)}'
        + '.pfd-u{text-align:right;white-space:nowrap}.pfd-u b{display:block;font-size:22px;line-height:1.1}.pfd-u small{color:var(--dim)}'
        + '.pfd-st{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 8px}.pfd-st i{display:block;font-style:normal;font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:var(--dim)}.pfd-st b{font-size:14.5px;color:var(--ink)}.pfd-st b.up{color:var(--pos)}.pfd-st b.down{color:var(--neg)}'
        + '.pfd-act{display:flex;gap:8px;margin-top:auto}#board .pfd .pfd-act button{flex:1;padding:0 8px}#board .pfd .pfd-act button.pfd-fol.on{background:#0f3d2e;border-color:#1c6b50;color:#8ef0c6}'
        + '.pfd-cmp{position:fixed;left:50%;transform:translateX(-50%);width:calc(100% - 20px);max-width:1000px;max-height:70vh;overflow:auto;box-sizing:border-box;bottom:10px;z-index:900;background:#172033;border:1px solid var(--acc);border-radius:14px;padding:12px;box-shadow:0 12px 30px rgba(0,0,0,.45)}'
        + '.pfd-cmp .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.pfd-cmp .row span{margin-right:auto;color:var(--ink);font-weight:600}'
        + '.pfd-tw{overflow-x:auto;margin-top:10px}.pfd table{min-width:0!important;width:100%;border-collapse:collapse;font-size:13px;background:none}.pfd th,.pfd td{padding:8px;border-bottom:1px solid var(--line);text-align:right;color:var(--ink2);background:none}.pfd th:first-child,.pfd td:first-child{text-align:left;color:var(--dim)}.pfd thead th{color:var(--ink);font-size:13px;text-transform:none}.pfd td.best{font-weight:800;color:var(--ink);background:rgba(90,169,255,.14)}'
        + '.pfd-empty{border:1px dashed var(--line);border-radius:14px;padding:26px;text-align:center}'
        + '@media(max-width:900px){.pfd-f{grid-template-columns:repeat(3,minmax(0,1fr))}}'
        + '@media(max-width:560px){.pfd{padding:12px}.pfd-f{grid-template-columns:repeat(2,minmax(0,1fr))}.pfd-grid{grid-template-columns:1fr}.pfd th,.pfd td{padding:7px 5px;font-size:12px}}';

    function select(id, label, opts, cur) {
        return '<label>' + label + '<select data-f="' + id + '">' + opts.map(function (o) {
            return '<option value="' + esc(o[0]) + '"' + (String(cur) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
        }).join('') + '</select></label>';
    }
    function num(id, label, ph) { return '<label>' + label + '<input type="number" inputmode="decimal" data-f="' + id + '" placeholder="' + ph + '" value="' + esc(st[id]) + '"></label>'; }
    function stat(label, value, cls) { return '<div><i>' + label + '</i><b class="' + (cls || '') + '">' + value + '</b></div>'; }

    function card(r, ctx) {
        var on = cmp.indexOf(r.key) >= 0, fol = !!ctx.follow[r.key];
        return '<article class="pfd-card' + (on ? ' sel' : '') + '"><div class="pfd-top"><div><h3>' + esc(r.name) + '</h3><small>' + esc(r.c.source || '') + (r.last ? ' &middot; last graded pick ' + lastDate(r.last) : '') + '</small></div>'
            + '<div class="pfd-u"><b class="' + tone(r.units) + '">' + signed(r.units, 2) + 'u</b><small>' + WINNAME[st.days] + '</small></div></div>'
            + '<div class="pfd-st">'
            + stat('Record', r.w + '-' + r.l + (r.p ? '-' + r.p : ''))
            + stat('ROI', r.roi == null ? 'n/a' : signed(r.roi, 1) + '%', tone(r.roi))
            + stat('Win %', r.win == null ? 'n/a' : r.win.toFixed(1) + '%')
            + stat('Max drawdown', r.dd == null ? 'n/a' : r.dd.toFixed(2) + 'u')
            + stat('Winning months', r.cons == null ? 'n/a' : r.months_up + ' of ' + r.months)
            + (r.focus != null ? stat('Share of picks', r.focus.toFixed(0) + '%') : stat('Last 30 days', r.u30 == null ? 'n/a' : signed(r.u30, 2) + 'u', tone(r.u30)))
            + '</div><div class="pfd-act">'
            + (ctx.canFollow ? '<button type="button" class="wd-follow pfd-fol' + (fol ? ' on' : '') + '" data-follow="' + esc(r.key) + '">' + (fol ? 'Following' : 'Follow') + '</button>' : '')
            + '<button type="button" data-full="' + esc(r.key) + '">Full record</button>'
            + '<button type="button" data-cmp="' + esc(r.key) + '" aria-pressed="' + on + '" class="' + (on ? 'on' : '') + '">' + (on ? 'Added' : 'Compare') + '</button></div></article>';
    }

    function compare(all) {
        if (!cmp.length) return '';
        var rows = cmp.map(function (k) { return all.filter(function (r) { return r.key === k; })[0]; }).filter(Boolean);
        var head = '<div class="pfd-cmp"><div class="row"><span>' + cmp.length + ' selected to compare</span>'
            + (cmp.length > 1 ? '<button type="button" id="pfdCmpOpen">' + (showCmp ? 'Hide comparison' : 'Compare side by side') + '</button>' : '<small>Pick one more</small>')
            + '<button type="button" id="pfdCmpClear">Clear</button></div>';
        if (!showCmp || rows.length < 2) return head + '</div>';
        var line = function (label, key, fmt, low) {
            var vals = rows.map(function (r) { return r[key]; }).filter(function (v) { return v != null; });
            var best = vals.length ? (low ? Math.min : Math.max).apply(null, vals) : null;
            return '<tr><td>' + label + '</td>' + rows.map(function (r) { return '<td class="' + (r[key] != null && r[key] === best ? 'best' : '') + '">' + (r[key] == null ? 'n/a' : fmt(r)) + '</td>'; }).join('') + '</tr>';
        };
        return head + '<div class="pfd-tw"><table><thead><tr><th>' + WINNAME[st.days] + '</th>' + rows.map(function (r) { return '<th>' + esc(r.name) + '</th>'; }).join('') + '</tr></thead><tbody>'
            + line('Units', 'units', function (r) { return signed(r.units, 2) + 'u'; })
            + line('ROI', 'roi', function (r) { return signed(r.roi, 1) + '%'; })
            + line('Win %', 'win', function (r) { return r.win.toFixed(1) + '%'; })
            + line('Graded picks', 'n', function (r) { return r.w + '-' + r.l + (r.p ? '-' + r.p : ''); })
            + line('Drawdown', 'dd', function (r) { return r.dd.toFixed(2) + 'u'; }, true)
            + line('Winning months', 'cons', function (r) { return r.months_up + ' of ' + r.months; })
            + line('Last 30 days', 'u30', function (r) { return signed(r.u30, 2) + 'u'; })
            + '</tbody></table></div></div>';
    }

    function active() {
        var out = [];
        var add = function (k, label) { out.push('<button type="button" class="pfd-x" data-x="' + k + '" aria-label="Remove ' + esc(label) + '">' + esc(label) + ' &times;</button>'); };
        if (st.sp) add('sp', st.sp);
        if (st.mk) add('mk', st.mk);
        if (+st.days) add('days', WINNAME[st.days]);
        if (has(st.minRoi)) add('minRoi', 'ROI ' + st.minRoi + '%+');
        if (has(st.minUnits)) add('minUnits', 'Units ' + st.minUnits + '+');
        if (has(st.minWin)) add('minWin', 'Win ' + st.minWin + '%+');
        if (has(st.maxDd)) add('maxDd', 'Drawdown ' + st.maxDd + 'u or less');
        if (has(st.focus) && (st.sp || st.mk)) add('focus', st.focus + '%+ of picks here');
        if (has(st.consist)) add('consist', st.consist + '%+ winning months');
        if (has(st.active)) add('active', 'Graded in last ' + st.active + ' days');
        if (st.up30) add('up30', 'Up last 30 days');
        if (st.following) add('following', 'Following only');
        return out.join('');
    }

    var last = { d: null, ctx: null, rows: [] };
    /* the last filters used come back on the next visit; the name search does not */
    var STATE = 'tmr_pro_find_v1';
    try {
        var kept = JSON.parse(localStorage.getItem(STATE)) || {};
        Object.keys(BASE).forEach(function (k) { if (k !== 'q' && k in kept) st[k] = kept[k]; });
    } catch (e) { }
    function remember() { try { localStorage.setItem(STATE, JSON.stringify(Object.assign({}, st, { q: '' }))); } catch (e) { } }

    function csv(rows) {
        var cell = function (v) {
            v = v == null ? '' : String(v);
            if (/^[=+@\t\r]|^-(?![\d.])/.test(v)) v = "'" + v; /* a name never runs as a spreadsheet formula */
            return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
        };
        var num = function (v, d) { return v == null ? '' : (+v).toFixed(d); };
        return [['Handicapper', 'Wins', 'Losses', 'Pushes', 'Units', 'ROI %', 'Max drawdown units']].concat(rows.map(function (r) {
            return [r.name, r.w, r.l, r.p, num(r.units, 2), num(r.roi, 1), num(r.dd, 2)];
        })).map(function (line) { return line.map(cell).join(','); }).join('\r\n');
    }
    function html(d, ctx) {
        var today = Date.parse(d.generated_at) || Date.now();
        var rows = screen(d, st, ctx.follow, today);
        last = { d: d, ctx: ctx, rows: rows };
        remember();
        /* the comparison keeps a handicapper even after a filter hides the card */
        var every = screen(d, Object.assign({}, st, BASE, { sp: st.sp, mk: st.mk, days: st.days, min: 0 }), ctx.follow, today);
        var sports = options(d, 0), types = options(d, 1, st.sp);
        var views = saved();
        var opt = function (list, all) { return [['', all]].concat(list.map(function (v) { return [v, v]; })); };
        return '<style>' + CSS + '</style><section class="pfd">'
            + '<div class="pfd-h"><h2>Find handicappers</h2><p>Screens the ' + (d.handicappers || []).length + ' handicappers with a pick pending right now.</p></div>'
            + '<div class="pfd-chips">' + PRESETS.map(function (p) { return '<button type="button" data-preset="' + p[0] + '" class="' + (preset === p[0] ? 'on' : '') + '">' + p[1] + '</button>'; }).join('')
            + views.map(function (v, i) { return '<button type="button" data-view-saved="' + i + '">&#9733; ' + esc(v.name) + '</button>'; }).join('') + '</div>'
            + '<div class="pfd-f">'
            + select('days', 'Timeframe', [[0, 'All time'], [90, 'Last 90 days'], [30, 'Last 30 days'], [7, 'Last 7 days']], st.days)
            + select('sp', 'Sport', opt(sports, 'All sports'), st.sp)
            + select('mk', 'Bet type', opt(types, 'All bet types'), st.mk)
            + select('min', 'Graded picks', [[0, 'Any'], [10, '10+'], [25, '25+'], [50, '50+'], [100, '100+'], [250, '250+']], st.min)
            + select('sort', 'Sort by', SORTS, st.sort)
            + '<label>Name<input type="search" data-f="q" placeholder="Search" value="' + esc(st.q) + '"></label></div>'
            + (more ? '<div class="pfd-adv"><div class="pfd-f">' + num('minRoi', 'Min ROI %', 'Any') + num('minUnits', 'Min units', 'Any') + num('minWin', 'Min win %', 'Any') + num('maxDd', 'Max drawdown', 'Any')
                + num('consist', 'Winning months %', 'Any') + select('active', 'Last graded pick', [['', 'Any time'], [3, 'Within 3 days'], [7, 'Within 7 days'], [30, 'Within 30 days']], st.active) + '</div>'
                + '<div class="pfd-checks"><label><input type="checkbox" data-c="up30"' + (st.up30 ? ' checked' : '') + '> Up units in the last 30 days</label>'
                + '<label><input type="checkbox" data-c="following"' + (st.following ? ' checked' : '') + '> Only handicappers I follow</label>'
                + (st.sp || st.mk ? '<label><input type="checkbox" data-c="focus"' + (has(st.focus) ? ' checked' : '') + '> Specialists: 80%+ of picks in this selection</label>' : '') + '</div></div>' : '')
            + '<div class="pfd-bar"><span class="n"><b>' + rows.length + '</b> match</span>' + active()
            + '<button type="button" class="link" id="pfdMore">' + (more ? 'Fewer filters' : 'More filters') + '</button>'
            + '<button type="button" class="link" id="pfdSave">Save view</button>'
            + (rows.length ? '<button type="button" class="link" id="pfdCsv">Download CSV</button>' : '')
            + (views.length ? '<button type="button" class="link" id="pfdForget">Delete saved views</button>' : '')
            + '<button type="button" class="link" id="pfdReset">Reset</button></div>'
            + (rows.length ? '<div class="pfd-grid">' + rows.slice(0, limit).map(function (r) { return card(r, ctx); }).join('') + '</div>'
                : '<div class="pfd-empty">No handicapper on the board meets all of these. Remove a filter or lower the graded pick minimum.</div>')
            + (rows.length > limit ? '<p style="text-align:center;margin:14px 0 0"><button type="button" id="pfdShow">Show more (' + (rows.length - limit) + ' left)</button></p>' : '')
            + compare(every) + '</section>';
    }

    function bind(root, redraw) {
        var box = root.querySelector('.pfd');
        if (!box) return;
        var keep = function (fn) { var y = window.scrollY; fn(); redraw(); window.scrollTo(0, y); };
        var each = function (sel, ev, fn) { Array.prototype.forEach.call(box.querySelectorAll(sel), function (el) { el.addEventListener(ev, function (e) { fn(el, e); }); }); };
        each('[data-f]', 'change', function (el) {
            keep(function () { st[el.getAttribute('data-f')] = el.value; if (el.getAttribute('data-f') === 'sp') st.mk = ''; preset = ''; limit = PAGE; });
            var next = root.querySelector('.pfd [data-f="' + el.getAttribute('data-f') + '"]'); if (next) try { next.focus({ preventScroll: true }); } catch (e) { }
        });
        each('[data-c]', 'change', function (el) { keep(function () { var k = el.getAttribute('data-c'); if (k === 'focus') st.focus = el.checked ? 80 : ''; else st[k] = el.checked; preset = ''; }); });
        each('[data-preset]', 'click', function (el) {
            keep(function () {
                var p = PRESETS.filter(function (x) { return x[0] === el.getAttribute('data-preset'); })[0];
                if (preset === p[0]) { preset = ''; st = Object.assign({}, BASE); return; }
                var sp = st.sp;
                st = Object.assign({}, BASE, p[2]); preset = p[0]; limit = PAGE;
                if (p[2].needSport) st.sp = sp || options(last.d, 0)[0] || '';
                delete st.needSport;
            });
        });
        each('[data-view-saved]', 'click', function (el) { keep(function () { var v = saved()[+el.getAttribute('data-view-saved')]; if (v) { st = Object.assign({}, BASE, v.f); preset = ''; limit = PAGE; } }); });
        each('[data-x]', 'click', function (el) { keep(function () { var k = el.getAttribute('data-x'); st[k] = BASE[k]; preset = ''; }); });
        each('[data-cmp]', 'click', function (el) {
            keep(function () {
                var k = el.getAttribute('data-cmp'), i = cmp.indexOf(k);
                if (i >= 0) cmp.splice(i, 1); else { if (cmp.length >= 4) cmp.shift(); cmp.push(k); }
                if (cmp.length < 2) showCmp = false;
            });
        });
        each('#pfdCsv', 'click', function () {
            var a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([csv(last.rows)], { type: 'text/csv' }));
            a.download = 'tmr-pro-handicappers.csv';
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
        });
        each('#pfdCmpOpen', 'click', function () { keep(function () { showCmp = !showCmp; }); });
        each('#pfdCmpClear', 'click', function () { keep(function () { cmp = []; showCmp = false; }); });
        each('#pfdMore', 'click', function () { keep(function () { more = !more; }); });
        each('#pfdReset', 'click', function () { keep(function () { st = Object.assign({}, BASE); preset = ''; limit = PAGE; }); });
        each('#pfdShow', 'click', function () { keep(function () { limit += PAGE; }); });
        each('#pfdSave', 'click', function (el) {
            /* named from the filters themselves, so saving needs no dialog */
            var name = [st.sp, st.mk, +st.days ? WINNAME[st.days] : '', st.min ? st.min + '+ picks' : '', (SORTS.filter(function (s) { return s[0] === st.sort; })[0] || [])[1]].filter(Boolean).join(', ');
            keep(function () { store([{ name: name, f: Object.assign({}, st) }].concat(saved().filter(function (v) { return v.name !== name; }))); });
        });
        each('#pfdForget', 'click', function () { keep(function () { store([]); }); });
    }

    window.TMRDiscovery = { html: html, bind: bind, screen: screen, slice: slice };
})();
