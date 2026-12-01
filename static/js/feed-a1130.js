/* FEED_A1130: community feed redesign layer (feed page only).
 * Adds: Analysis post type (backend "article"), composer type chips, sport filter,
 * compact/expanded view, multi pick slate summary, pick status styling, team logos,
 * record sparkline (viewer's own graded picks), Recently Active rail card.
 * Every number shown is read from data already on the page or from the viewer's
 * own /picks rows. Nothing here invents engagement, presence or records.
 */
(function () {
    'use strict';
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
    function escH(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    /* ---------- Analysis post type ---------- */
    try { if (typeof FV_TYPE_LABELS === 'object') FV_TYPE_LABELS.analysis = 'Analysis'; } catch (e) {}
    var baseResolve = window.resolveBackendPostType;
    if (typeof baseResolve === 'function') {
        window.resolveBackendPostType = function (uiType) {
            if (uiType === 'analysis') return 'article';
            return baseResolve.apply(this, arguments);
        };
    }
    var baseKind = window.fvKind;
    if (typeof baseKind === 'function') {
        window.fvKind = function (item) {
            var pt = String((item && item.post_type) || '').toLowerCase();
            if (pt === 'article') return { cls: 'analysis', icon: 'fa-chart-line', label: 'Analysis' };
            return baseKind.apply(this, arguments);
        };
    }

    function currentType() { try { return postType; } catch (e) { return 'post'; } }
    function syncChips() {
        var t = currentType();
        $$('#faChips [data-fa-type]').forEach(function (b) {
            var on = b.getAttribute('data-fa-type') === t;
            b.classList.toggle('is-on', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        var ab = $('#faAnalysisBtn');
        if (ab) ab.classList.toggle('active-analysis', t === 'analysis');
        var input = $('#compInput');
        if (input && t === 'analysis') input.placeholder = 'Publish your breakdown: the matchup, the numbers, and your angle...';
    }
    var baseToggle = window.toggleType;
    if (typeof baseToggle === 'function') {
        window.toggleType = function (type) {
            var out = baseToggle.apply(this, arguments);
            syncChips();
            return out;
        };
    }
    // The composer collapses when the text box loses focus; keep the chip row
    // open while a mouse press or keyboard focus is on one of its chips.
    document.addEventListener('mousedown', function (e) {
        if (e.target.closest && e.target.closest('#faChips .fa-chip')) e.preventDefault();
    });
    document.addEventListener('focusin', function (e) {
        if (!(e.target.closest && e.target.closest('#faChips'))) return;
        var card = $('#composerCard');
        if (card) card.classList.add('is-open');
    });
    document.addEventListener('click', function (e) {
        var chip = e.target.closest && e.target.closest('#faChips [data-fa-type]');
        if (!chip) return;
        var want = chip.getAttribute('data-fa-type');
        var now = currentType();
        if (want === 'post') { if (now !== 'post') window.toggleType(now); }
        else if (want !== now) window.toggleType(want);
        var input = $('#compInput');
        if (input) input.focus();
        syncChips();
    });

    /* ---------- sport + view controls ---------- */
    var SOCCER = /^(SOCCER|EPL|MLS|UCL|UEL|LALIGA|LA LIGA|SERIE A|BUNDESLIGA|LIGUE 1|FIFA|WORLD CUP|EURO)/;
    function normSport(s) {
        s = String(s || '').trim().toUpperCase();
        if (!s) return '';
        if (SOCCER.test(s)) return 'SOCCER';
        if (s === 'CBB' || s === 'NCAAM' || s === 'NCAA BASKETBALL') return 'NCAAB';
        if (s === 'CFB' || s === 'NCAA FOOTBALL') return 'NCAAF';
        return s;
    }
    function sportsOf(card) {
        var out = [];
        $$('[data-fa-sport]', card).forEach(function (n) { out.push(n.getAttribute('data-fa-sport')); });
        $$('.fi-sport, .fpg-sports b', card).forEach(function (n) {
            var t = (n.textContent || '').replace(/^\d+\s*/, '');
            if (t && !/MULTI/i.test(t)) out.push(normSport(t));
        });
        return out;
    }
    function selectedSport() { var s = $('#faSport'); return s ? s.value : ''; }
    function applySport() {
        var want = selectedSport();
        var list = $('#feedList');
        if (!list) return;
        var shown = 0, total = 0;
        $$('#feedList > .feed-item').forEach(function (card) {
            total++;
            if (!want) { card.classList.remove('fa-hide'); $$('.fa-hide', card).forEach(function (r) { r.classList.remove('fa-hide'); }); shown++; return; }
            var rows = $$('.fpg-row[data-fa-sport]', card);
            var ok;
            if (rows.length) {
                var any = false;
                rows.forEach(function (r) { var m = r.getAttribute('data-fa-sport') === want; r.classList.toggle('fa-hide', !m); if (m) any = true; });
                ok = any;
            } else {
                ok = sportsOf(card).indexOf(want) !== -1;
            }
            card.classList.toggle('fa-hide', !ok);
            if (ok) shown++;
        });
        var note = $('#faSportNote');
        if (want && total && !shown) {
            if (!note) {
                note = document.createElement('div');
                note.id = 'faSportNote';
                note.className = 'fa-sport-note';
                list.appendChild(note);
            }
            note.innerHTML = '<i class="fas fa-filter"></i><div><strong>No ' + escH(want === 'SOCCER' ? 'soccer' : want) + ' activity in the posts loaded so far.</strong><span>Load more to search older activity, or switch back to All Sports.</span></div>';
            note.hidden = false;
        } else if (note) { note.hidden = true; }
    }
    function setView(mode) {
        var compact = mode === 'compact';
        document.body.classList.toggle('fa30-compact', compact);
        $$('.fa-view-btn').forEach(function (b) {
            var on = b.getAttribute('data-fa-view') === (compact ? 'compact' : 'expanded');
            b.classList.toggle('is-on', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        try { localStorage.setItem('tmr_feed_view', compact ? 'compact' : 'expanded'); } catch (e) {}
    }

    /* ---------- card decoration ---------- */
    var LEAGUE_LOGO = { NFL: 'nfl', NBA: 'nba', MLB: 'mlb', NHL: 'nhl' };
    function leagueMark(sport) {
        var k = LEAGUE_LOGO[sport];
        if (!k) return '<span class="fa-lg-txt">' + escH(sport || '') + '</span>';
        return '<img class="fa-lg-img" src="https://a.espncdn.com/combiner/i?img=/i/teamlogos/leagues/500/' + k + '.png&h=64&w=64" alt="' + escH(sport) + '" width="26" height="26" loading="lazy" decoding="async" onerror="this.outerHTML=\'<span class=&quot;fa-lg-txt&quot;>' + escH(sport) + '</span>\'">';
    }
    function teamMarks(selection, matchup) {
        var TL = window.TMRTeamLogo;
        if (!TL || !matchup) return '';
        var m = String(matchup).split(/\s+[@·]\s+|\s+vs\.?\s+/i);
        if (m.length < 2) return '';
        var away = m[0].trim(), home = m[1].replace(/\s+·.*$/, '').trim();
        var sel = String(selection || '').toLowerCase();
        var team = sel.indexOf(home.toLowerCase()) === 0 ? home : sel.indexOf(away.toLowerCase()) === 0 ? away : '';
        if (team) return TL.html(team, { className: 'fa-tl' });
        var a = TL.html(away, { className: 'fa-tl' }), h = TL.html(home, { className: 'fa-tl' });
        return (a && h) ? '<span class="fa-tl-pair">' + a + h + '</span>' : '';
    }
    function statusOf(text) {
        var t = String(text || '').trim().toUpperCase();
        if (/IN PLAY|LIVE/.test(t)) return 'live';
        if (/^WON|^WIN|^W$/.test(t)) return 'won';
        if (/^LOST|^LOSS|^L$/.test(t)) return 'lost';
        if (/PUSH|VOID/.test(t)) return 'push';
        if (/PENDING|OPEN|LOCKED|UPCOMING/.test(t)) return 'pending';
        return '';
    }
    function americanToDec(o) { return o > 0 ? 1 + o / 100 : 1 + 100 / Math.abs(o); }
    function decToAmerican(d) { if (d <= 1) return null; return d >= 2 ? Math.round((d - 1) * 100) : Math.round(-100 / (d - 1)); }
    function fmtOdds(o) { return o == null ? '' : (o > 0 ? '+' + o : String(o)); }

    function decorateRow(row) {
        if (row.getAttribute('data-fa-done')) return;
        row.setAttribute('data-fa-done', '1');
        var lg = $('.fpg-lg', row);
        var sport = normSport(lg ? lg.textContent : '');
        row.setAttribute('data-fa-sport', sport);
        if (lg) { lg.innerHTML = leagueMark(sport); lg.classList.add('fa-lg'); }
        var text = $('.fpg-row-text', row);
        var smalls = text ? $$('small', text) : [];
        var meta = smalls[0] ? smalls[0].textContent : '';
        var odds = /(?:^|\s|·)([+-]\d{3,4})(?:\s|·|$)/.exec(meta);
        var units = /([\d.]+)\s*u\b/i.exec(meta);
        if (odds) row.setAttribute('data-fa-odds', odds[1]);
        if (units) row.setAttribute('data-fa-units', units[1]);
        var chip = $('.fv-chip', row);
        var main = $('.fpg-row-main', row);
        var st = statusOf(chip ? chip.textContent : '');
        if (st) row.classList.add('fa-st-' + st);
        if (odds && !$('.fa-row-odds', row)) {
            var o = document.createElement('b');
            o.className = 'fa-row-odds';
            o.textContent = odds[1];
            if (main && chip) main.insertBefore(o, chip); else if (main) main.appendChild(o);
        }
        var sel = text ? $('b', text) : null;
        var mk = teamMarks(sel ? sel.textContent : '', smalls[1] ? smalls[1].textContent : '');
        if (mk && sel) sel.insertAdjacentHTML('beforebegin', '<span class="fa-row-tl">' + mk + '</span>');
        var acts = $('.fpg-row-actions', row);
        if (acts) {
            row.classList.add('fa-row-collapsible');
            row.setAttribute('tabindex', '0');
            row.setAttribute('aria-expanded', 'false');
            if (main && !$('.fa-row-caret', row)) main.insertAdjacentHTML('beforeend', '<i class="fas fa-chevron-down fa-row-caret" aria-hidden="true"></i>');
        }
    }

    function slateBox(card) {
        if ($('.fa-slate', card)) return;
        var rows = $$('.fpg-row', card);
        if (rows.length < 2) return;
        var decs = [], units = 0, unitsN = 0, st = { live: 0, pending: 0, won: 0, lost: 0, push: 0 };
        rows.forEach(function (r) {
            var o = parseInt(r.getAttribute('data-fa-odds'), 10);
            if (!isNaN(o) && Math.abs(o) >= 100) decs.push(americanToDec(o));
            var u = parseFloat(r.getAttribute('data-fa-units'));
            if (!isNaN(u)) { units += u; unitsN++; }
            ['live', 'pending', 'won', 'lost', 'push'].forEach(function (k) { if (r.classList.contains('fa-st-' + k)) st[k]++; });
        });
        var avg = decs.length ? decToAmerican(decs.reduce(function (a, b) { return a + b; }, 0) / decs.length) : null;
        var rec = $('.fi-record', card);
        var recTxt = rec ? rec.textContent.replace(/^\s*Record:\s*/i, '') : '';
        var recParts = recTxt.split(',').map(function (s) { return s.trim(); });
        var lines = [];
        if (recParts[0]) lines.push(['Record', escH(recParts[0]) + (recParts[2] ? ' <em>(' + escH(recParts[2]) + ')</em>' : ''), '']);
        if (recParts[1]) lines.push(['Net units', escH(recParts[1]), /^-/.test(recParts[1]) ? 'fa-neg' : 'fa-pos']);
        if (avg != null && decs.length === rows.length) lines.push(['Avg odds', fmtOdds(avg), '']);
        if (unitsN === rows.length) lines.push(['Total risk', units.toFixed(units % 1 ? 1 : 0) + 'u', '']);
        var stBits = [];
        if (st.live) stBits.push(st.live + ' in play');
        if (st.pending) stBits.push(st.pending + ' pending');
        if (st.won) stBits.push(st.won + ' won');
        if (st.lost) stBits.push(st.lost + ' lost');
        if (st.push) stBits.push(st.push + ' push');
        var box = document.createElement('aside');
        box.className = 'fa-slate';
        box.innerHTML = '<div class="fa-slate-h">' + rows.length + '-Pick Slate</div>' +
            lines.map(function (l) { return '<div class="fa-slate-r"><span>' + l[0] + '</span><b class="' + l[2] + '">' + l[1] + '</b></div>'; }).join('') +
            (stBits.length ? '<div class="fa-slate-st">' + escH(stBits.join(' · ')) + '</div>' : '');
        var list = $('.fpg-list', card);
        if (!list) return;
        var wrap = document.createElement('div');
        wrap.className = 'fa-slate-wrap';
        list.parentNode.insertBefore(wrap, list);
        wrap.appendChild(list);
        wrap.appendChild(box);
        var user = card.querySelector('.fi-name a');
        var href = user ? user.getAttribute('href') : '';
        if (href && !$('.fa-slate-foot', card)) {
            var foot = document.createElement('div');
            foot.className = 'fa-slate-foot';
            foot.innerHTML = '<span class="fa-slate-hint"><i class="fas fa-hand-pointer"></i> Tap a pick to tail, fade or share it</span><a class="fa-outline-btn" href="' + escH(href + (href.indexOf('?') === -1 ? '?' : '&') + 'view=picks') + '">View All Picks <i class="fas fa-chevron-right"></i></a>';
            wrap.parentNode.insertBefore(foot, wrap.nextSibling);
        }
    }

    function decorateCard(card) {
        var type = card.getAttribute('data-type') || '';
        $$('.fpg-row', card).forEach(decorateRow);
        if (card.classList.contains('fpg-card')) slateBox(card);
        if (card.getAttribute('data-fa-done')) return;
        card.setAttribute('data-fa-done', '1');
        if (type === 'open_pick') {
            var chip = $('.fv-pick-box .fv-chip', card) || $('.fv-chip', card);
            var st = statusOf(chip ? chip.textContent : '') || 'pending';
            card.classList.add('fa-st-' + st);
            var line = $('.fv-pick-line', card), sub = $('.fv-pick-sub', card);
            var mk = teamMarks(line ? line.textContent : '', sub ? sub.textContent : '');
            if (mk && line) line.insertAdjacentHTML('afterbegin', '<span class="fa-pick-tl">' + mk + '</span>');
        } else if (type === 'pick') {
            var net = $('.fv-pr--net', card);
            var v = net ? parseFloat(String(net.textContent).replace(/[^\d.+-]/g, '')) : NaN;
            if (!isNaN(v)) card.classList.add(v > 0 ? 'fa-st-won' : v < 0 ? 'fa-st-lost' : 'fa-st-push');
        } else if (card.classList.contains('fpg-card')) {
            card.classList.add('fa-st-slate');
        }
        var kind = $('.fv-kind', card);
        if (kind && /analysis/i.test(kind.textContent)) card.classList.add('fa-is-analysis');
    }

    var decoTimer = null;
    function decorateAll() {
        clearTimeout(decoTimer);
        decoTimer = setTimeout(function () {
            $$('#feedList > .feed-item').forEach(function (c) { try { decorateCard(c); } catch (e) {} });
            applySport();
        }, 40);
    }
    document.addEventListener('click', function (e) {
        var row = e.target.closest && e.target.closest('.fpg-row.fa-row-collapsible');
        if (!row || e.target.closest('button, a, input, textarea, select, .fpg-row-actions, .fop-note')) return;
        var open = !row.classList.contains('is-open');
        row.classList.toggle('is-open', open);
        row.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var row = e.target;
        if (!row.classList || !row.classList.contains('fa-row-collapsible')) return;
        e.preventDefault();
        var open = !row.classList.contains('is-open');
        row.classList.toggle('is-open', open);
        row.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    /* ---------- record sparkline (viewer's own graded picks) ---------- */
    var sparkFor = null;
    function viewer() { try { return (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : null; } catch (e) { return null; } }
    function drawSpark(box, username) {
        if (!window.api || typeof api.request !== 'function') return;
        api.request('/picks?username=' + encodeURIComponent(username) + '&limit=100').then(function (data) {
            var rows = ((data && data.picks) || (Array.isArray(data) ? data : [])).filter(function (p) {
                return /^(won|lost|push)$/.test(String(p.status || '')) && p.graded_at && p.result_units != null && !isNaN(parseFloat(p.result_units));
            });
            if (rows.length < 2 || !document.body.contains(box)) return;
            rows.sort(function (a, b) { return new Date(a.graded_at) - new Date(b.graded_at); });
            var cum = 0, pts = [0];
            rows.forEach(function (p) { cum += parseFloat(p.result_units); pts.push(cum); });
            var W = 220, H = 46, min = Math.min.apply(null, pts), max = Math.max.apply(null, pts), span = (max - min) || 1;
            var xy = pts.map(function (v, i) { return [(i / (pts.length - 1)) * W, H - 3 - ((v - min) / span) * (H - 6)]; });
            var d = xy.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
            var up = cum >= 0;
            var z = H - 3 - ((0 - min) / span) * (H - 6);
            var old = $('.fa-spark', box); if (old) old.remove();
            var wrap = document.createElement('div');
            wrap.className = 'fa-spark ' + (up ? 'is-up' : 'is-down');
            wrap.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Units over your last ' + rows.length + ' graded picks: ' + (up ? '+' : '') + cum.toFixed(2) + 'u">' +
                '<line x1="0" x2="' + W + '" y1="' + z.toFixed(1) + '" y2="' + z.toFixed(1) + '" class="fa-spark-zero"/>' +
                '<path d="' + d + ' L' + W + ' ' + H + ' L0 ' + H + ' Z" class="fa-spark-fill"/>' +
                '<path d="' + d + '" class="fa-spark-line"/></svg>' +
                '<small>Last ' + rows.length + ' graded picks <b class="' + (up ? 'fv-pos' : 'fv-neg') + '">' + (up ? '+' : '') + cum.toFixed(2) + 'u</b></small>';
            var rec = $('.fv-rec', box);
            if (rec && rec.nextSibling) box.insertBefore(wrap, rec.nextSibling); else box.appendChild(wrap);
        }).catch(function () {});
    }
    function enhanceStats() {
        var box = $('#sidebarMyStats');
        if (!box || !$('.fv-rec', box)) return;
        var cta = $('.fv-rec-cta .fv-view-picks', box);
        if (cta && !cta.classList.contains('fa-outline-btn')) { cta.classList.add('fa-outline-btn'); cta.innerHTML = 'View My Picks <i class="fas fa-chevron-right"></i>'; }
        var v = viewer();
        if (!v || !v.username) return;
        if ($('.fa-spark', box) && sparkFor === v.username) return;
        if (sparkFor === v.username + ':loading') return;
        sparkFor = v.username + ':loading';
        drawSpark(box, v.username);
        setTimeout(function () { sparkFor = v.username; }, 4000);
    }

    /* ---------- Recently Active (from feed items already loaded) ---------- */
    var activeSeen = {};
    function updateActive(items) {
        try { if (currentFilter !== 'all') return; } catch (e) { return; }
        var cutoff = Date.now() - 24 * 3600 * 1000;
        (items || []).forEach(function (i) {
            var u = (typeof getUsername === 'function') ? getUsername(i) : (i.username || '');
            if (!u) return;
            if (typeof isRealPublicFeedUser === 'function' && !isRealPublicFeedUser(i)) return;
            var t = new Date(i.graded_at || i.created_at || i.locked_at || 0).getTime();
            if (!t || t < cutoff) return;
            if (!activeSeen[u] || activeSeen[u].t < t) activeSeen[u] = { t: t, name: (typeof getDisplayName === 'function' ? getDisplayName(i) : u) || u };
        });
        var names = Object.keys(activeSeen).sort(function (a, b) { return activeSeen[b].t - activeSeen[a].t; });
        var card = $('#faActiveCard'), list = $('#faActiveList');
        if (!card || !list) return;
        if (!names.length) { card.hidden = true; return; }
        var base = (window.api && api.baseUrl) || 'https://api.trustmyrecord.com/api';
        var show = names.slice(0, 7);
        list.innerHTML = show.map(function (u) {
            var a = activeSeen[u];
            return '<a class="fa-active-ava" href="/profile/?user=' + encodeURIComponent(u) + '" title="' + escH(a.name) + '"><img src="' + escH(base + '/users/' + encodeURIComponent(u) + '/avatar?s=96') + '" alt="' + escH(a.name) + '" width="40" height="40" loading="lazy" decoding="async" onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{textContent:this.alt.charAt(0).toUpperCase()}))"></a>';
        }).join('') + (names.length > show.length ? '<span class="fa-active-more">+' + (names.length - show.length) + '</span>' : '');
        var n = $('#faActiveN');
        if (n) n.textContent = '(' + names.length + ')';
        var note = $('#faActiveNote');
        if (note) note.textContent = 'Members who posted or had picks graded in the last 24 hours.';
        card.hidden = false;
    }
    var baseAfter = window.fvAfterFeed;
    if (typeof baseAfter === 'function') {
        window.fvAfterFeed = function (items) {
            var out = baseAfter.apply(this, arguments);
            try { updateActive(items); } catch (e) {}
            decorateAll();
            return out;
        };
    }

    /* ---------- More filters reflect on the sort label ---------- */
    function syncMoreActive() {
        var mil = $('#faTabMil'), poll = $('#faTabPoll');
        $$('.fa-menu-filter').forEach(function (b, i) {
            var on = (i === 0 ? mil : poll);
            b.classList.toggle('is-on', !!(on && on.classList.contains('active')));
        });
        var sortBtn = $('#fvSortBtn');
        if (sortBtn) sortBtn.classList.toggle('fa-has-filter', !!((mil && mil.classList.contains('active')) || (poll && poll.classList.contains('active'))));
    }

    function boot() {
        var sel = $('#faSport');
        if (sel) sel.addEventListener('change', applySport);
        $$('.fa-view-btn').forEach(function (b) { b.addEventListener('click', function () { setView(b.getAttribute('data-fa-view')); }); });
        var saved = 'expanded';
        try { saved = localStorage.getItem('tmr_feed_view') || 'expanded'; } catch (e) {}
        setView(saved);
        var list = $('#feedList');
        if (list && typeof MutationObserver === 'function') new MutationObserver(decorateAll).observe(list, { childList: true });
        var tabs = $('.feed-tabs');
        if (tabs && typeof MutationObserver === 'function') new MutationObserver(syncMoreActive).observe(tabs, { attributes: true, subtree: true, attributeFilter: ['class'] });
        var stats = $('#sidebarMyStats');
        if (stats && typeof MutationObserver === 'function') new MutationObserver(enhanceStats).observe(stats, { childList: true });
        enhanceStats();
        decorateAll();
        syncChips();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
