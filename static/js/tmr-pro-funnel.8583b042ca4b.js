/* TMR_PRO_FUNNEL_20260929 (Nima 2026-09-29: show the paid products where the traffic already is).

   Loaded on every page by tmr-ds-nav.js; it only acts where it has something real to show:
     - Picks Board (/sportsbook/): on each game that tracked outside handicappers have pending picks on,
       a line "N tracked handicappers have pending picks on this game". Count public, picks locked.
     - Homepage: a live Handicapper Watchdog block with real counts from the Watchdog.
     - Handicappers Around the Web: "N pending" on every tracked handicapper with open picks.
     - Leaderboards: a live Watchdog line (member picks stay private until kickoff, so members get no badge).
   Every one of them opens the same preview: TMR Pro members see the picks; everyone else sees counts,
   locked rows and the Pro offer (PAYWALL_20261024: the free daily reveal is closed).

   Also: loads GA4 on pages that never had it, and records the funnel source so checkout and purchase events
   say which page and component sent the buyer (window.TMRFunnel.src()).

   Adds nothing to the HTML a crawler reads: every element is created after load, no URL or metadata changes. */
(function () {
    'use strict';
    if (window.TMRFunnel) return;
    var API = 'https://api.trustmyrecord.com/api';
    var path = (location.pathname || '/').toLowerCase();
    var SRC_KEY = 'tmr_funnel_src';

    /* ------------------------------------------------------------ analytics */
    function ensureGA() {
        if (typeof window.gtag === 'function' || document.querySelector('script[src*="tmr-analytics"]')) return;
        var s = document.createElement('script');
        s.src = '/static/js/tmr-analytics.js?v=f99d44b4f6ae';
        s.async = true;
        document.head.appendChild(s);
    }
    function src() {
        try { var v = JSON.parse(localStorage.getItem(SRC_KEY) || 'null'); if (v && Date.now() - v.at < 7 * 864e5) return v; } catch (e) { }
        return null;
    }
    function setSrc(component, creative) {
        try { localStorage.setItem(SRC_KEY, JSON.stringify({ src: component, creative: creative, page: location.pathname, at: Date.now() })); } catch (e) { }
    }
    function track(name, params) {
        var p = params || {};
        var s = src();
        p.page_path = p.page_path || location.pathname;
        if (s && !p.funnel_source) { p.funnel_source = s.src; p.funnel_page = s.page; }
        try {
            window.dataLayer = window.dataLayer || [];
            if (typeof window.gtag !== 'function') window.gtag = function () { window.dataLayer.push(arguments); };
            window.gtag('event', name, p);
        } catch (e) { }
        try { proCount(name, p); } catch (e) { }
    }
    /* PRO_FUNNEL_20261103: anonymous counters of Pro prompts by entry point (no id, no IP). */
    function proPulse(step, entry, plan) { try { var b = JSON.stringify({ milestone: step === 'checkout_started' ? step : 'pro_prompt_' + step, simulator: 'unknown', detail: entry, arm: plan || 'pro' }); fetch('https://api.trustmyrecord.com/api/activation/pulse', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: b }).catch(function () { }); } catch (e) { } }
    function proEntry(c) {
        c = String(c || '');
        if (/^atw/.test(c)) return /\/around-the-web\/th-\d+/.test(location.pathname) ? 'handicapper_profile' : 'atw_directory';
        if (/^sim_meter/.test(c)) return 'sim_meter';
        if (/^sim/.test(c)) return 'simulator';
        if (/^home/.test(c)) return 'home';
        if (/^picks_board/.test(c)) return 'picks_board';
        if (/^sportsbook/.test(c)) return 'sportsbook';
        if (/^pending_picks/.test(c)) return 'watchdog_board';
        if (/^trendspotter/.test(c)) return 'trendspotter';
        if (/^model_?builder/.test(c)) return 'model_builder';
        if (/^leaderboards/.test(c)) return 'leaderboards';
        if (/^profile_viewers/.test(c)) return 'profile_viewers';
        if (/^account_menu/.test(c)) return 'account_menu';
        if (/^watchdog|^wd/.test(c)) return 'watchdog_preview';
        return 'other';
    }
    var pulsed = {};
    function proCount(name, p) {
        var step = (name === 'tmr_pro_impression' || name === 'watchdog_paywall_view') ? 'view'
            : ((name === 'tmr_pro_cta_click' || name === 'watchdog_unlock_click') ? 'click' : null);
        if (!step) return;
        var e = name.indexOf('watchdog_') === 0 ? 'watchdog_preview' : proEntry(p && p.component);
        if (p && p.placement === 'meter') return; // The meter owns its server pulse.
        if (step === 'view') { if (pulsed[e]) return; pulsed[e] = 1; }
        proPulse(step, e, 'pro');
        if (step === 'click') { try { sessionStorage.setItem('tmr_pro_entry', e); } catch (x) { } }
    }
    var seen = {};
    function once(name, params) { if (seen[name + (params && params.component || '')]) return; seen[name + (params && params.component || '')] = 1; track(name, params); }

    /* PRO_FUNNEL_PEOPLE_20261225: one row per person per step (user id when signed in, a random tab id when
       not), so opening the preview and pressing Unlock are counted apart. The server leaves out Pro members. */
    function proEvent(event, entry) {
        try {
            var sid = sessionStorage.getItem('tmr_pro_sid');
            if (!sid) { sid = Date.now().toString(36) + Math.random().toString(36).slice(2, 14) + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('tmr_pro_sid', sid); }
            var o = { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event: event, session: sid, entry: entry, traffic: navigator.webdriver ? 'qa' : undefined }) };
            (signedIn() ? S().authFetch(api() + '/activation/pro-event', o) : fetch(api() + '/activation/pro-event', o)).catch(function () { });
        } catch (e) { }
    }

    /* ------------------------------------------------------------ data */
    function S() { return window.TMRSession || null; }
    function api() { var s = S(); return (s && s.api) || API; }
    function token() {
        try {
            var keys = ['trustmyrecord_token', 'accessToken', 'access_token', 'token', 'tmr_token'];
            for (var i = 0; i < keys.length; i++) { var v = localStorage.getItem(keys[i]); if (v) return v; }
        } catch (e) { }
        return '';
    }
    function signedIn() { var s = S(); return !!((s && s.hasTokens && s.hasTokens()) || token()); }
    function authGet(p) {
        if (S() && S().authFetch) return S().authFetch(api() + p).then(function (r) { return r.json().then(function (b) { b.__status = r.status; return b; }); });
        var t = token();
        return fetch(api() + p, { headers: t ? { Authorization: 'Bearer ' + t } : {} }).then(function (r) { return r.json().then(function (b) { b.__status = r.status; return b; }); });
    }
    function authPost(p, body) {
        if (S() && S().authFetch) return S().authFetch(api() + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
            .then(function (r) { return r.json().then(function (b) { b.__status = r.status; return b; }); });
        var t = token(), h = { 'Content-Type': 'application/json' };
        if (t) h.Authorization = 'Bearer ' + t;
        return fetch(api() + p, { method: 'POST', headers: h, body: JSON.stringify(body || {}) })
            .then(function (r) { return r.json().then(function (b) { b.__status = r.status; return b; }); });
    }
    /* PAYWALL_20261024 (Nima): which games the proven handicappers are on is TMR Pro only. The API
       answers it to a signed in Pro member only; everyone else gets no game lines at all. */
    var gamesP = null;
    function proGames() {
        if (!signedIn()) return Promise.resolve({ games: [] });
        if (!gamesP) gamesP = authGet('/pro/watchdog/games').then(function (b) { if (b.__status === 200) { return b; } return { games: [] }; })
            .catch(function () { gamesP = null; return { games: [] }; });
        return gamesP;
    }
    var cache = {};
    function getJSON(p) {
        if (!cache[p]) cache[p] = fetch(api() + p, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); })
            .catch(function (e) { cache[p] = null; throw e; });
        return cache[p];
    }
    /* PRO_PUBLIC_ACTIVITY_20261223: zero-leak public aggregate Watchdog activity (SHA-256
       matchup hashes + league totals + redacted consensus spots). Never returns selections,
       sides, odds, lines, handicapper identities, or a cleartext game list. */
    function publicActivity() {
        return getJSON('/pro/watchdog/activity').catch(function () { return null; });
    }
    /* PHASE3_SETTLED_RECEIPTS_20261231: strictly settled (won/lost) Watchdog receipts only.
       Requires both a win and a loss so receipts never cherry-pick; zero pending/future picks. */
    function settledExamples() {
        return getJSON('/pro/watchdog/examples').then(function (d) {
            var list = (d && Array.isArray(d.examples) ? d.examples : []).filter(function (x) {
                return x && (x.result === 'won' || x.result === 'lost') && x.matchup && x.selection;
            }).slice(0, 4);
            var hasW = list.some(function (x) { return x.result === 'won'; });
            var hasL = list.some(function (x) { return x.result === 'lost'; });
            return (hasW && hasL) ? list : [];
        }).catch(function () { return []; });
    }
    function renderSettledReceipts(items) {
        if (!Array.isArray(items) || items.length < 2) return '';
        var cards = items.slice(0, 3).map(function (x) {
            var won = x.result === 'won';
            return '<div class="tpf-settled-item">'
                + '<div class="tpf-settled-top"><span class="tpf-settled-tag ' + (won ? 'is-w' : 'is-l') + '">' + (won ? 'WON' : 'LOST') + '</span><span>' + esc(x.platform || 'Tracked') + '</span></div>'
                + '<div class="tpf-settled-pick">' + esc(x.selection) + (x.odds != null ? ' (' + esc(odds(x.odds)) + ')' : '') + '</div>'
                + '<div class="tpf-settled-match">' + esc(x.matchup) + '</div></div>';
        }).join('');
        return '<div class="tpf-settled" aria-label="Recent settled Watchdog receipts">'
            + '<div class="tpf-settled-head"><b>Recent settled Watchdog receipts</b><span>Wins &amp; losses shown equally &middot; zero live picks leaked</span></div>'
            + '<div class="tpf-settled-grid">' + cards + '</div>'
            + '<div class="tpf-settled-foot">Settled results graded on final scores. Past results do not guarantee future outcomes.</div></div>';
    }
    var hashMemo = {};
    function matchupHash(a, b) {
        var x = norm(a), y = norm(b);
        if (!x || !y) return Promise.resolve('');
        var pair = x < y ? (x + '|' + y) : (y + '|' + x);
        if (hashMemo[pair]) return hashMemo[pair];
        if (window.crypto && window.crypto.subtle && typeof TextEncoder === 'function') {
            hashMemo[pair] = window.crypto.subtle.digest('SHA-256', new TextEncoder().encode('tmr:v1:' + pair))
                .then(function (buf) {
                    var bytes = new Uint8Array(buf), hex = '';
                    for (var i = 0; i < 8; i++) hex += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
                    return hex;
                }).catch(function () { return ''; });
            return hashMemo[pair];
        }
        return Promise.resolve('');
    }
    /* the biggest consensus on the board: the upcoming game the most handicappers outside TMR have picks on */
    function topGame(games) {
        var now = Date.now(), best = null;
        (games || []).forEach(function (g) {
            if (Date.parse(g.start) <= now) return;
            if (!best || g.handicappers > best.handicappers || (g.handicappers === best.handicappers && (g.proven || 0) > (best.proven || 0))) best = g;
        });
        return best;
    }
    /* same order, the five biggest, for the rotating line on the homepage */
    function topGames(games, n) {
        var now = Date.now();
        return (games || []).filter(function (g) { return Date.parse(g.start) > now; })
            .sort(function (a, b) { return b.handicappers - a.handicappers || (b.proven || 0) - (a.proven || 0); }).slice(0, n);
    }
    function boardFacts() {
        return Promise.all([getJSON('/pro/pending-board/summary').catch(function () { return {}; }),
                            proGames().catch(function () { return { games: [] }; }),
                            publicActivity().catch(function () { return null; })]).then(function (r) {
            var sm = r[0] || {}, games = r[1].games || [], act = r[2] || null;
            var actSm = (act && act.summary) || {};
            return {
                picks: sm.picks || actSm.pending_picks || 0,
                handicappers: sm.handicappers || actSm.handicappers || 0,
                provenHandicappers: sm.proven_handicappers || actSm.proven_handicappers || 0,
                consensusGames: sm.consensus_games || actSm.consensus_games || 0,
                strongConsensus: sm.strong_consensus_count || actSm.strong_consensus_count || 0,
                games: games.length || actSm.games || 0,
                proven3: games.filter(function (g) { return (g.proven || 0) >= 3; }).length,
                top: topGame(games),
                list: games,
                activity: act
            };
        });
    }
    function consensusText(g) {
        if (!g) return '';
        return '<b>' + esc(g.away) + ' at ' + esc(g.home) + '</b>: ' + g.handicappers + ' handicappers outside TMR'
            + (g.proven ? ' (' + g.proven + ' with 25+ graded picks)' : '') + ' have picks in, sides hidden';
    }
    function upsell(comp) {
        return boardFacts().then(function (f) {
            return '<div class="tpf-up"><div class="tpf-k">On the Watchdog board right now</div>'
                + '<div class="tpf-nums"><div><b>' + f.picks + '</b><small>pending picks</small></div><div><b>' + f.handicappers + '</b><small>handicappers outside TMR</small></div>'
                + '<div><b>' + f.games + '</b><small>upcoming games covered</small></div>' + (f.proven3 ? '<div><b>' + f.proven3 + '</b><small>games where 3+ handicappers with 25+ graded picks are on</small></div>' : '') + '</div>'
                + (f.top ? '<p class="tpf-muted">Biggest consensus: ' + consensusText(f.top) + '.</p>' : '')
                + '<p style="margin:10px 0 4px"><b>TMR Pro unlocks all of it:</b></p><ul class="tpf-ul">'
                + '<li>Every pending pick on the board, beside each handicapper&#39;s graded record, units, ROI and streak</li>'
                + '<li>Where the tracked handicappers line up, game by game, before kickoff</li>'
                + '<li>BetLegend Pro, unlimited simulators, Trend Spotter money figures and 15 tracked models</li></ul>'
                + '<div class="tpf-row">' + proCta(comp, 'Unlock the full Watchdog board') + '</div></div>';
        }).catch(function () { return '<div class="tpf-row">' + proCta(comp, 'Unlock all picks with TMR Pro') + '</div>'; });
    }

    var statusP = null;
    function myStatus() {
        if (!signedIn()) return Promise.resolve({ signedIn: false });
        if (!statusP) statusP = authGet('/pro/watchdog/reveal').then(function (b) { b.signedIn = true; return b; }).catch(function () { statusP = null; return { signedIn: true }; });
        return statusP;
    }
    var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); };
    function findGame(games, a, b) {
        var x = norm(a), y = norm(b);
        for (var i = 0; i < games.length; i++) {
            var g = games[i], h = norm(g.home), w = norm(g.away);
            if ((h === x && w === y) || (h === y && w === x)) return g;
        }
        return null;
    }
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var odds = function (o) { return o == null ? '' : (o > 0 ? '+' + o : String(o)); };
    var signed = function (n) { return n == null ? 'n/a' : (n > 0 ? '+' : '') + Number(n).toFixed(2); };
    /* SPORTSBOOK_PROOF_20261016 (Nima): the proven group's combined graded record on a game,
       straight from /pro/watchdog/games. Shown as it is, good or bad, with its window. */
    var WINDOW = { since: 'Sep 14' };
    function n0(v) { return Number(v || 0).toLocaleString('en-US'); }
    function proofText(g) {
        var r = g && g.proven_record;
        if (!r || !g.proven) return '';
        /* PRICE_SANITY_20261019: units are withheld (null) while some Watchdog grades carry futures prices */
        var u = g.proven_units == null ? null : Number(g.proven_units);
        return 'The ' + g.proven + ' handicapper' + (g.proven === 1 ? '' : 's') + ' with 25+ graded picks on this game: combined ' + n0(r.w) + '-' + n0(r.l) + (r.p ? '-' + n0(r.p) : '')
            + (u == null ? ' record' : ', ' + (u > 0 ? '+' : u < 0 ? '&minus;' : '') + Math.abs(u).toFixed(1) + 'u') + ' since ' + WINDOW.since + ' (graded by TMR)';
    }
    function kick(iso) { try { return new Date(iso).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles' }) + ' PT'; } catch (e) { return ''; } }

    /* ------------------------------------------------------------ styles */
    function injectStyle() {
        if (document.getElementById('tpfStyle')) return;
        var st = document.createElement('style');
        st.id = 'tpfStyle';
        st.textContent = [
            '.tpf-chip{display:inline-flex;align-items:center;gap:8px;margin:8px 0 2px;padding:7px 12px;border-radius:999px;border:1px solid rgba(245,197,66,.55);background:rgba(245,197,66,.10);color:#F5C542;font:700 12.5px/1.2 Inter,system-ui,sans-serif;cursor:pointer;text-align:left}',
            '.tpf-chip:hover{background:rgba(245,197,66,.18)}',
            '.tpf-chipline{display:block;width:100%;padding:0 12px 6px;box-sizing:border-box}',
            '.tpf-chipline .tpf-chip{margin:2px 0 4px;max-width:100%;white-space:normal}',
            '.tpf-chip b{color:#fff}',
            '.tpf-simline{margin:14px 0 6px}.tpf-simline .tpf-chip{max-width:100%;white-space:normal;border-radius:14px}',
            '.tpf-simlink{display:block;padding:10px 14px;border-radius:12px;border:1px solid rgba(140,196,255,.25);background:rgba(140,196,255,.06);color:inherit;text-decoration:none;font:500 13.5px/1.5 Inter,system-ui,sans-serif}',
            '.tpf-simlink u{color:#F5C542;font-weight:800}.tpf-simlink:hover{border-color:#F5C542}',
            '.tpf-offer{margin:14px 0;padding:16px 18px;border-radius:14px;border:1px solid rgba(245,197,66,.45);background:linear-gradient(180deg,rgba(245,197,66,.10),rgba(140,196,255,.05));color:inherit;font:500 14px/1.5 Inter,system-ui,sans-serif;max-width:100%;box-sizing:border-box}',
            '.tpf-offer-k{font:800 11px/1.3 Inter,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#F5C542;margin-bottom:6px}',
            '.tpf-offer-fine{display:block;margin-top:8px;font-size:12px;opacity:.75}',
            '.tpf-offer-h{display:block;font:800 17px/1.3 Inter,system-ui,sans-serif;margin-bottom:8px}',
            '.tpf-offer ul{margin:0 0 10px;padding-left:18px}.tpf-offer li{margin:3px 0}',
            '.tpf-spot{margin:0 0 12px;padding:8px 10px;border-radius:10px;background:rgba(140,196,255,.08);font-size:13px}',
            '.tpf-offer-btn{display:inline-block;padding:11px 22px;border-radius:10px;background:#F5C542;color:#111;font:800 15px/1 Inter,system-ui,sans-serif;text-decoration:none}.tpf-offer-btn:hover{filter:brightness(1.06)}',
            '@media (max-width:480px){.tpf-offer{padding:14px}.tpf-offer-btn{display:block;text-align:center}}',
            '.tpf-proof{display:block;margin-top:3px;font-weight:600;font-size:11.5px;color:#cbd8e6}',
            '.tpf-sbhead{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;margin:0 0 12px;padding:10px 14px;border-radius:12px;border:1px solid rgba(245,197,66,.45);background:rgba(245,197,66,.08);color:#dce8f5;text-decoration:none;font:600 14px/1.45 Inter,system-ui,sans-serif}',
            '.tpf-sbhead b{color:#fff}.tpf-sbhead u{color:#F5C542;font-weight:800}.tpf-sbhead:hover{border-color:#F5C542}',
            '.tpf-ctxcard{margin:14px 0 18px;padding:18px 20px;border-radius:16px;border:1px solid rgba(245,197,66,.48);background:linear-gradient(155deg,#0B1D34,#0F2C50);color:#dce8f5;box-shadow:0 16px 36px -22px rgba(3,10,20,.85);font:500 14.5px/1.5 Inter,system-ui,sans-serif;box-sizing:border-box;max-width:100%}',
            '.tpf-ctxcard-top{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:12px 18px}',
            '.tpf-ctxcard h2{margin:4px 0 6px!important;font:800 22px/1.15 Barlow,Inter,sans-serif!important;color:#fff!important;-webkit-text-fill-color:#fff!important;text-transform:none!important;letter-spacing:0!important}',
            '.tpf-ctxcard p{margin:0 0 10px!important;color:#c8d8ea!important;font-size:14px!important;line-height:1.5!important}',
            '.tpf-ctxcard-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 14px;margin:10px 0 14px!important;padding:0!important;list-style:none!important}',
            '.tpf-ctxcard-list li{position:relative;padding-left:16px;color:#e6f0fb;font-size:13.5px;line-height:1.4}',
            '.tpf-ctxcard-list li::before{content:"✓";position:absolute;left:0;color:#34d399;font-weight:900}',
            '.tpf-ctxcard-list b{color:#fff}',
            '.tpf-ctxcard-act{display:flex;flex-wrap:wrap;align-items:center;gap:10px 12px;margin-top:4px}',
            '.tpf-ctxcard-fine{margin:8px 0 0!important;font-size:12px!important;color:#93abc4!important}',
            '@media (max-width:640px){.tpf-ctxcard{padding:15px 14px}.tpf-ctxcard h2{font-size:19px!important}.tpf-ctxcard-list{grid-template-columns:1fr;gap:5px}.tpf-ctxcard-act .tpf-btn{width:100%;min-height:48px}}',
            '.tpf-ov{position:fixed;inset:0;z-index:99990;background:rgba(3,10,20,.72);display:flex;align-items:center;justify-content:center;padding:16px}',
            '.tpf-card{width:min(560px,100%);max-height:calc(100vh - 32px);overflow:auto;background:#0b1a2e;color:#dce8f5;border:1px solid rgba(140,196,255,.25);border-radius:16px;padding:22px;box-shadow:0 30px 80px -20px rgba(0,0,0,.8);font:15px/1.5 Inter,system-ui,sans-serif}',
            '.tpf-card h3{margin:0 0 6px;font:800 21px/1.2 Barlow,Inter,sans-serif;color:#fff}',
            '.tpf-k{font-size:11.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#F5C542}',
            '.tpf-x{float:right;background:none;border:0;color:#9fb5cc;font-size:24px;cursor:pointer;line-height:1;width:44px;height:44px;margin:-10px -12px 0 6px;padding:0}',
            '.tpf-muted{color:#9fb5cc;font-size:13px}',
            '.tpf-cap{display:block;margin:8px 0 10px;padding:10px 14px;border-radius:12px;border:1px solid rgba(140,196,255,.25);background:rgba(140,196,255,.06);color:inherit;font:500 13.5px/1.5 Inter,system-ui,sans-serif;box-sizing:border-box;max-width:100%;position:relative}',
            '.tpf-cap b{display:block;margin-bottom:6px}.tpf-cap-row{display:flex;gap:8px;flex-wrap:wrap}',
            '.tpf-cap input[type=email]{flex:1 1 200px;min-width:0;padding:8px 10px;border-radius:8px;border:1px solid rgba(140,196,255,.4);background:#fff;color:#0b1a2e;font:500 14px Inter,system-ui,sans-serif}',
            '.tpf-cap button{padding:8px 14px;border-radius:8px;border:1px solid #F5C542;background:transparent;color:inherit;font:700 13.5px Inter,system-ui,sans-serif;cursor:pointer}',
            '.tpf-cap label{display:flex;gap:8px;align-items:flex-start;margin-top:8px;font-size:12px;opacity:.85;text-align:left}.tpf-cap label input[type=checkbox]{width:16px!important;height:16px!important;min-width:16px;flex:0 0 16px;margin:2px 0 0!important;padding:0!important;appearance:auto;-webkit-appearance:checkbox}',
            '.tpf-cap .tpf-hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}.tpf-cap-msg{display:block;margin-top:6px;font-size:12.5px}',
            '.tpf-lock{display:flex;gap:10px;align-items:center;padding:10px 12px;border-top:1px solid rgba(140,196,255,.14)}',
            '.tpf-lock span{flex:1;height:9px;border-radius:5px;background:rgba(140,196,255,.18)}',
            '.tpf-box{margin:14px 0;border:1px solid rgba(140,196,255,.2);border-radius:12px;overflow:hidden}',
            '.tpf-pick{padding:14px;border:2px solid #F5C542;border-radius:12px;margin:12px 0;background:rgba(245,197,66,.06)}',
            '.tpf-pick .sel{font:800 20px/1.2 Barlow,Inter,sans-serif;color:#fff}',
            '.tpf-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px}',
            '.tpf-stats div{background:rgba(140,196,255,.08);border-radius:8px;padding:8px}',
            '.tpf-stats small{display:block;color:#9fb5cc;font-size:11px;text-transform:uppercase;letter-spacing:.05em}',
            '.tpf-stats b{color:#fff;font-size:15px}',
            '.tpf-btn{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 18px;border-radius:11px;font-weight:800;text-decoration:none;cursor:pointer;border:0;font-size:15px}',
            '.tpf-btn[disabled]{opacity:.7;cursor:default}',
            '.tpf-err{margin:10px 0 0;color:#ffb4b4;font-size:14px}.tpf-err[hidden]{display:none}',
            '.tpf-btn.gold{background:#F5C542!important;color:#111!important}',
            '.tpf-btn.ghost{background:transparent!important;color:#8cc4ff!important;border:1px solid rgba(140,196,255,.35)!important}',
            '.tpf-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}',
            '.tpf-live{margin:0 auto;max-width:1180px;padding:22px 20px;border-radius:18px;background:linear-gradient(160deg,#07182A,#0B2A4D);color:#dce8f5;border:1px solid rgba(140,196,255,.2);font:15px/1.5 Inter,system-ui,sans-serif}',
            '.tpf-livewrap{padding:28px 16px 8px}',
            '.tpf-live h2{margin:4px 0 6px;font:800 26px/1.15 Barlow,Inter,sans-serif;color:#fff}',
            '.tpf-nums{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0}',
            '.tpf-nums div{flex:1 1 150px;background:rgba(140,196,255,.08);border-radius:12px;padding:12px}',
            '.tpf-nums b{display:block;font:800 26px/1.1 Barlow,Inter,sans-serif;color:#fff;font-variant-numeric:tabular-nums}',
            '.tpf-nums small{color:#9fb5cc;font-size:12.5px}',
            '.tpf-leagues{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}',
            '.tpf-lgpill{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:rgba(84,230,255,.10);border:1px solid rgba(84,230,255,.28);color:#d7eeff;font:700 12px/1.2 Inter,system-ui,sans-serif}',
            '.tpf-lgpill b{color:#54e6ff}',
            '.tpf-spots{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px;margin:0 0 14px}',
            '.tpf-spotcard{display:flex;flex-direction:column;gap:6px;padding:12px 14px;border-radius:12px;background:rgba(140,196,255,.06);border:1px solid rgba(140,196,255,.18);color:#dce8f5;text-decoration:none;transition:border-color .15s}',
            '.tpf-spotcard:hover{border-color:#F5C542}',
            '.tpf-spothead{display:flex;align-items:center;justify-content:space-between;gap:8px;font:700 11.5px/1 Inter,system-ui,sans-serif}',
            '.tpf-spotlg{padding:3px 7px;border-radius:6px;background:rgba(31,143,255,.22);color:#7dd3fc;letter-spacing:.04em}',
            '.tpf-spotlock{display:inline-flex;align-items:center;gap:6px;padding:5px 8px;border-radius:8px;background:rgba(245,197,66,.08);border:1px dashed rgba(245,197,66,.35);color:#f7d47a;font:700 12px/1.25 Inter,system-ui,sans-serif}',
            '.tpf-chip-cons{display:inline-block;margin-left:4px;padding:1px 6px;border-radius:999px;background:rgba(52,211,153,.16);border:1px solid rgba(52,211,153,.4);color:#6ee7b7;font-size:10.5px;font-weight:800;letter-spacing:.03em;text-transform:uppercase}',
            '.tpf-games{display:grid;gap:8px}',
            '.tpf-game{display:flex;justify-content:space-between;gap:12px;align-items:center;padding:10px 12px;border-radius:10px;background:rgba(140,196,255,.06);border:1px solid rgba(140,196,255,.14);cursor:pointer;color:#dce8f5;text-align:left;font:inherit}',
            '.tpf-game:hover{border-color:#F5C542}',
            '.tpf-pill{white-space:nowrap;color:#F5C542;font-weight:800;font-size:13px}',
            '.tpf-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#34d399;margin-right:6px;box-shadow:0 0 0 4px rgba(52,211,153,.18)}',
            /* LOCKED_PENDING_20261227: the gold pill on a directory row and the locked box on a profile. */
            '.tpf-pend{display:inline-flex;align-items:center;justify-content:center;gap:6px;box-sizing:border-box;min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(245,197,66,.7);background:#2b2614;color:#ffe08a;font:800 13px/1.15 Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap;text-decoration:none}',
            '.tpf-pend:hover{background:#3d3517}.tpf-pend:focus-visible{outline:3px solid #7fd6ff;outline-offset:2px}',
            '@media(min-width:901px){.wdd-row.tpf-has{padding-top:8px;padding-bottom:10px}.wdd-row.tpf-has>.tpf-pend{grid-column:2/-1;grid-row:2;justify-self:start;margin-left:58px}}',
            '@media(max-width:900px){.wdd-row.tpf-has{grid-template-areas:"r id u" "r m m" "r p p"}.wdd-row.tpf-has>.tpf-pend{grid-area:p;justify-self:start}}',
            '.tpf-own{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px 24px;align-items:center;box-sizing:border-box;margin:16px 0;padding:18px 20px;border-radius:14px;border:1px solid rgba(245,197,66,.55);background:linear-gradient(135deg,#1c2436,#0c1a31);color:#e6eefb;font:500 15px/1.5 Inter,system-ui,sans-serif;text-align:left}',
            '.tpf-own h2{text-wrap:balance;margin:0 0 8px!important;padding:0!important;border:0!important;background:none!important;font:800 20px/1.3 Inter,system-ui,sans-serif!important;font-style:normal!important;color:#ffe08a!important;-webkit-text-fill-color:currentColor;letter-spacing:0!important;text-transform:none!important;text-shadow:none!important}',
            '.tpf-own p{margin:0 0 14px!important;color:#cddbf0!important;font-size:15px!important}.tpf-own .tpf-btn{min-height:48px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box}',
            '.tpf-own-rows{display:grid;gap:8px;min-width:0}.tpf-own-row{display:flex;align-items:center;gap:10px;min-height:42px;padding:8px 12px;box-sizing:border-box;border-radius:9px;border:1px dashed rgba(245,197,66,.4);background:rgba(255,255,255,.035)}',
            '.tpf-own-row i{flex:none;height:9px;border-radius:5px;background:rgba(203,221,244,.26);filter:blur(1.5px)}.tpf-own-row span{margin-left:auto;font:600 12px/1.25 Inter,system-ui,sans-serif;color:#b9cbe3;text-align:right}',
            '.tpf-own.is-pro{grid-template-columns:minmax(0,1fr)}.tpf-own.is-pro p{margin-bottom:12px}',
            '@media(max-width:740px){.tpf-own{grid-template-columns:minmax(0,1fr);padding:16px}.tpf-own .tpf-btn{width:100%}}',
            '.tpf-atw{margin-left:8px;padding:2px 8px;border-radius:999px;border:1px solid rgba(245,197,66,.55);background:rgba(245,197,66,.10);color:#b8860b;font-size:11.5px;font-weight:800;cursor:pointer;white-space:nowrap}',
            '.tpf-up{margin-top:14px;padding-top:14px;border-top:1px solid rgba(140,196,255,.18)}',
            '.tpf-ul{margin:0 0 4px;padding-left:18px}.tpf-ul li{margin:4px 0;color:#dce8f5}',
            '.tpf-ctx{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:12px 0;padding:11px 14px;border-radius:12px;border:1px solid rgba(245,197,66,.45);background:linear-gradient(90deg,#0b1a2e,#10305a);color:#dce8f5;box-shadow:0 10px 26px -14px rgba(3,10,20,.7);font:600 14px/1.45 Inter,system-ui,sans-serif;cursor:pointer;text-align:left;width:100%;box-sizing:border-box}',
            '.tpf-ctx b{color:#fff}.tpf-ctx u{color:#F5C542;font-weight:800;white-space:nowrap}.tpf-ctx:hover{border-color:#F5C542}',
            '.tpf-ctx .tpf-dot{margin-right:2px}',
            '.tpf-settled{margin:12px 0 14px;padding:12px 14px;border-radius:12px;border:1px solid rgba(148,163,184,.2);background:rgba(6,13,25,.78)}',
            '.tpf-settled-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:4px 10px;margin-bottom:8px;font-size:12px;color:#94a3b8}',
            '.tpf-settled-head b{color:#f8fafc;font-size:13px}',
            '.tpf-settled-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:8px}',
            '.tpf-settled-item{padding:8px 10px;border-radius:9px;border:1px solid rgba(148,163,184,.16);background:rgba(15,23,42,.75);font-size:12px;line-height:1.4}',
            '.tpf-settled-top{display:flex;justify-content:space-between;gap:6px;margin-bottom:3px;color:#94a3b8;font-size:11px}',
            '.tpf-settled-tag{font-weight:800;letter-spacing:.04em;padding:1px 6px;border-radius:999px;font-size:10.5px}',
            '.tpf-settled-tag.is-w{background:rgba(52,211,153,.18);color:#6ee7b7}',
            '.tpf-settled-tag.is-l{background:rgba(248,113,113,.18);color:#fca5a5}',
            '.tpf-settled-pick{color:#f8fafc;font-weight:700}',
            '.tpf-settled-match{color:#cbd5e1;font-size:11.5px;margin-top:2px}',
            '.tpf-settled-foot{margin-top:7px;font-size:11px;color:#94a3b8}',
            '.tpf-ctxcard .tpf-cap{margin:14px 0 0;padding:12px 0 0;border:0;border-top:1px solid rgba(148,163,184,.2);border-radius:0;background:transparent}',
            '@media (max-width:560px){.tpf-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.tpf-live h2{font-size:22px}.tpf-settled-grid{grid-template-columns:1fr}}'
        ].join('\n');
        document.head.appendChild(st);
    }

    /* ------------------------------------------------------------ the preview modal */
    function close(ov) { if (ov && ov.parentNode) ov.parentNode.removeChild(ov); document.removeEventListener('keydown', ov && ov.__k, true); }
    function openModal(html) {
        injectStyle();
        var ov = document.createElement('div');
        ov.className = 'tpf-ov';
        ov.setAttribute('role', 'dialog');
        ov.setAttribute('aria-modal', 'true');
        ov.innerHTML = '<div class="tpf-card"><button type="button" class="tpf-x" aria-label="Close">&times;</button>' + html + '</div>';
        ov.addEventListener('click', function (e) { if (e.target === ov || (e.target.classList && e.target.classList.contains('tpf-x'))) close(ov); });
        ov.__k = function (e) { if (e.key === 'Escape') close(ov); };
        document.addEventListener('keydown', ov.__k, true);
        document.body.appendChild(ov);
        return ov;
    }
    function proHref(component, hash) { var c = encodeURIComponent(component || 'unknown'); return '/premium/?from=' + c + '&src=' + c + (hash || '#pricing'); }
    function proCta(component, label) {
        return '<a class="tpf-btn gold" data-tpf-cta="' + esc(component) + '" href="' + proHref(component) + '">' + esc(label || 'Unlock Handicapper Watchdog') + '</a>';
    }
    function wireCtas(root) {
        [].forEach.call(root.querySelectorAll('[data-tpf-cta]'), function (a) {
            if (a.getAttribute('data-tpf-wired')) return;
            a.setAttribute('data-tpf-wired', '1');
            a.addEventListener('click', function () {
                var c = a.getAttribute('data-tpf-cta');
                setSrc(c);
                track('tmr_pro_cta_click', { component: c, page_path: location.pathname });
            });
        });
    }
    function observeImpression(el, comp) {
        if (!el || !comp) return;
        var fire = function () { once('tmr_pro_impression', { component: comp, page_path: location.pathname }); };
        if (!('IntersectionObserver' in window)) { fire(); return; }
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (e.isIntersecting && e.intersectionRatio >= 0.4) { fire(); io.unobserve(el); }
            });
        }, { threshold: [0.4] });
        io.observe(el);
    }
    function wireDirectOfferBtn(btn, errEl, comp, returnTo) {
        if (!btn) return;
        var opening = false, label = btn.textContent;
        function ready() { opening = false; btn.disabled = false; btn.removeAttribute('aria-busy'); btn.textContent = label; }
        window.addEventListener('pageshow', function (ev) { if (ev.persisted && opening) ready(); });
        btn.addEventListener('click', function (e) {
            e.preventDefault();
            if (opening) return;
            opening = true;
            if (errEl) errEl.hidden = true;
            btn.disabled = true;
            btn.setAttribute('aria-busy', 'true');
            setSrc(comp);
            var entry = proEntry(comp);
            track('tmr_pro_cta_click', { component: comp, page_path: location.pathname, signed_in: signedIn() ? 'yes' : 'no' });
            try {
                sessionStorage.setItem('tmr_pro_entry', entry);
                if (returnTo) sessionStorage.setItem('tmr_pro_return_to', returnTo);
            } catch (x) { }
            if (!signedIn()) {
                try { localStorage.setItem('tmr_pro_intent', JSON.stringify({ plan: 'monthly', return_to: returnTo || undefined, at: Date.now() })); } catch (x) { }
                btn.textContent = 'Opening checkout';
                window.location.href = plansHref(comp, true, returnTo);
                return;
            }
            btn.textContent = 'Opening secure checkout';
            track('tmr_pro_checkout_click', { component: comp, plan: 'monthly', value: 49.99, currency: 'USD', page_path: location.pathname });
            var timer, late = new Promise(function (_, no) { timer = setTimeout(function () { no(new Error('timeout')); }, 30000); });
            Promise.race([authPost('/premium/upgrade', { tier: 'pro', billing_period: 'monthly', entry: entry, return_to: returnTo || undefined }), late]).then(function (d) {
                clearTimeout(timer);
                if (d && d.url) {
                    try { sessionStorage.setItem('tmr_pro_plan', 'monthly'); } catch (x) { }
                    track('begin_checkout', { component: comp, plan: 'monthly', value: 49.99, currency: 'USD', page_path: location.pathname, items: [{ item_id: 'tmr_pro_monthly', item_name: 'TMR Pro monthly', price: 49.99, quantity: 1 }] });
                    proPulse('checkout_started', entry, 'pro');
                    window.location.href = d.url;
                    return;
                }
                if (d && d.__status === 401) {
                    try { localStorage.setItem('tmr_pro_intent', JSON.stringify({ plan: 'monthly', return_to: returnTo || undefined, at: Date.now() })); } catch (x) { }
                    window.location.href = plansHref(comp, true, returnTo);
                    return;
                }
                ready();
                if (errEl) {
                    errEl.textContent = (d && (d.__status === 409 || d.__status === 503) && d.error) || 'Checkout could not open. Nothing was charged. Please try again.';
                    errEl.hidden = false;
                }
            }).catch(function () {
                clearTimeout(timer);
                ready();
                if (errEl) {
                    errEl.textContent = 'Checkout could not open. Nothing was charged. Please try again.';
                    errEl.hidden = false;
                }
            });
        });
    }
    function revealCard(rv, extra) {
        var h = rv.handicapper || {}, p = rv.pick || {}, r = h.record || {};
        var line = [p.selection, p.line != null && String(p.selection || '').indexOf(String(Math.abs(p.line))) < 0 ? p.line : '', odds(p.odds)].filter(Boolean).join(' ');
        return '<div class="tpf-pick"><div class="tpf-k">' + esc(h.name) + ' &middot; ' + esc(h.source || '') + (h.proven ? ' &middot; 25+ graded' : '') + '</div>'
            + '<div class="sel">' + esc(line) + '</div>'
            + '<div class="tpf-muted">' + esc(p.league || '') + ' &middot; ' + esc(p.matchup || '') + ' &middot; ' + esc(p.bet_type || '') + ' &middot; starts ' + esc(kick(p.start)) + '</div>'
            + '<div class="tpf-stats">'
            + '<div><small>Record</small><b>' + (r.w || 0) + '-' + (r.l || 0) + (r.p ? '-' + r.p : '') + '</b></div>'
            + '<div><small>Units</small><b>' + signed(h.units) + 'u</b></div>'
            + '<div><small>ROI</small><b>' + (h.roi == null ? 'n/a' : Number(h.roi).toFixed(1) + '%') + '</b></div>'
            + '<div><small>Streak</small><b>' + (h.streak ? (h.streak > 0 ? 'W' : 'L') + Math.abs(h.streak) : 'n/a') + '</b></div>'
            + '<div><small>Last 10</small><b>' + (h.last10 ? h.last10.w + '-' + h.last10.l : 'n/a') + '</b></div>'
            + '<div><small>Graded picks</small><b>' + (h.graded || 0) + '</b></div></div>'
            + '<div class="tpf-row" style="margin-top:10px">'
            + (p.source_post ? '<a class="tpf-muted" href="' + esc(p.source_post) + '" target="_blank" rel="nofollow noopener">Original post</a>' : '')
            + (h.profile_url ? '<a class="tpf-muted" href="' + esc(h.profile_url.replace(/^https?:\/\/[^/]+/, '')) + '">Full record and history</a>' : '')
            + (p.home && p.away ? '<a class="tpf-muted" data-tpf-blp href="' + blpLink(p) + '">Research this matchup in Bet Legend Pro</a>' : '')
            + '</div></div>' + (extra || '');
    }
    function blpLink(p) {
        var lg = String(p.league || '').toUpperCase();
        var sport = { NFL: 'NFL', NBA: 'NBA', MLB: 'MLB', NHL: 'NHL' }[lg];
        return '/betlegend-pro/app/' + (sport ? '?sport=' + sport + '&away=' + encodeURIComponent(p.away) + '&home=' + encodeURIComponent(p.home) : '');
    }
    function lockedRows(n) {
        var h = '';
        for (var i = 0; i < Math.min(n, 5); i++) h += '<div class="tpf-lock">&#128274;<span></span><span style="flex:.5"></span><span style="flex:.3"></span></div>';
        return h ? '<div class="tpf-box">' + h + '</div>' : '';
    }

    /* WATCHDOG_UNLOCK_20261225 + P0_ROUTING_20261230: a signed in free member goes straight to Stripe.
       A signed out visitor lands on /premium/?checkout=monthly with the 1-field email checkout open. */
    function plansFirst(comp) { return comp === 'atw_directory' || comp === 'atw_profile'; }
    function plansHref(comp, checkout, returnTo) {
        return '/premium/?src=' + encodeURIComponent(comp)
            + (checkout ? '&checkout=monthly' : '')
            + (returnTo ? '&return_to=' + encodeURIComponent(returnTo) : '')
            + '#pricing';
    }
    function wireUnlock(ov, comp) {
        var btn = ov.querySelector('#tpfUnlock'), err = ov.querySelector('#tpfUnlockErr'), label = btn.textContent, opening = false;
        var open = function () { return document.body.contains(ov); };
        /* The server only sends a buyer back to these pages; anywhere else lands on the Pro picks page. */
        var here = /^\/(around-the-web|web-watchdog|pro\/picks|pro\/board)(\/|$)/.test(location.pathname) ? location.pathname : '';
        function ready() { opening = false; btn.disabled = false; btn.removeAttribute('aria-busy'); btn.textContent = label; }
        function saveIntent() {
            try {
                var intent = { plan: 'monthly', at: Date.now() };
                if (here) intent.return_to = here;
                localStorage.setItem('tmr_pro_intent', JSON.stringify(intent));
            } catch (e) { }
        }
        window.addEventListener('pageshow', function (ev) { if (ev.persisted && opening) ready(); });
        btn.addEventListener('click', function () {
            if (opening) return;
            opening = true;
            err.hidden = true;
            btn.disabled = true;
            btn.setAttribute('aria-busy', 'true');
            setSrc(comp);
            track('watchdog_unlock_click', { component: comp, signed_in: signedIn() ? 'yes' : 'no' });
            track('tmr_pro_cta_click', { component: comp });
            proEvent('watchdog_unlock_click', 'watchdog_preview');
            try {
                if (here) sessionStorage.setItem('tmr_pro_return_to', here); else sessionStorage.removeItem('tmr_pro_return_to');
            } catch (e) { }
            if (!signedIn()) {
                saveIntent();
                btn.textContent = 'Opening checkout';
                window.location.href = plansHref(comp, true, here || '/pro/picks/');
                return;
            }
            btn.textContent = 'Opening secure checkout';
            track('tmr_pro_checkout_click', { component: comp, plan: 'monthly', value: 49.99, currency: 'USD' });
            var timer, late = new Promise(function (_, no) { timer = setTimeout(function () { no(new Error('timeout')); }, 30000); });
            Promise.race([authPost('/premium/upgrade', { tier: 'pro', billing_period: 'monthly', entry: 'watchdog_preview', return_to: here || undefined }), late]).then(function (d) {
                clearTimeout(timer);
                if (!open()) return;           // closed while it was opening: stay on the page
                if (d.url) {
                    try { sessionStorage.setItem('tmr_pro_plan', 'monthly'); } catch (e) { }
                    track('begin_checkout', { component: comp, plan: 'monthly', value: 49.99, currency: 'USD', items: [{ item_id: 'tmr_pro_monthly', item_name: 'TMR Pro monthly', price: 49.99, quantity: 1 }] });
                    proPulse('checkout_started', 'watchdog_preview', 'pro');
                    window.location.href = d.url;
                    return;
                }
                if (d.__status === 401) {
                    saveIntent();
                    window.location.href = plansHref(comp, true, here || '/pro/picks/');
                    return;
                }
                fail((d.__status === 409 || d.__status === 503) && d.error);
            }).catch(function () { clearTimeout(timer); if (open()) fail(''); });
        });
        function fail(msg) {
            ready();
            err.textContent = msg || 'Checkout could not open. Nothing was charged. Please try again.';
            err.hidden = false;
        }
    }

    /* opts: {game: {home, away, league, start, handicappers, picks}} or {key, name, pending} ; component */
    function preview(opts) {
        var comp = opts.component || 'unknown';
        setSrc(comp);
        var g = opts.game, what = g ? esc(g.away) + ' at ' + esc(g.home) : esc(opts.name || 'this handicapper');
        var count = g ? g.handicappers : (opts.pending || 1);
        var pickCount = g ? (g.picks || count) : count;
        var head = '<div class="tpf-k">Handicapper Watchdog &middot; Live Betting Board</div><h3>' + what + '</h3>'
            + '<p class="tpf-muted">' + (g ? '<b>' + count + ' tracked handicapper' + (count === 1 ? '' : 's') + '</b> across the internet posted <b>' + pickCount + ' pick' + (pickCount === 1 ? '' : 's') + '</b> on this matchup' + (g.proven ? ' (<b>' + g.proven + '</b> with established graded records)' : '') + '.'
                : '<b>' + count + ' upcoming pick' + (count === 1 ? '' : 's') + '</b> locked before game time.')
            + ' Monitored across X, Reddit, Covers, TheRX, Sportsbook Review and Predictem — independently graded with losses included.</p>'
            + (g && proofText(g) ? '<p class="tpf-muted" style="margin-top:-2px">' + proofText(g) + '.</p>' : '');
        var ov = openModal(head + '<div id="tpfBody"><p class="tpf-muted">Loading&hellip;</p></div>');
        var body = ov.querySelector('#tpfBody');
        myStatus().then(function (st) {
            if (st.pro && g) {
                /* PRO_INLINE_20261016: a Pro member sees every pending pick on the game. */
                return authGet('/pro/pending-board').then(function (b) {
                    var rows = [];
                    (b.handicappers || []).forEach(function (c) {
                        (c.picks || []).forEach(function (p) {
                            if (findGame([{ home: p.home, away: p.away }], g.home, g.away)) rows.push(revealCard({ handicapper: c, pick: p }));
                        });
                    });
                    body.innerHTML = (rows.length ? rows.join('') : '<p>No pending pick is open for this game right now.</p>')
                        + '<div class="tpf-row"><a class="tpf-btn gold" href="' + proHref(comp, '#board') + '">Open Live Betting Board</a></div>';
                });
            }
            if (st.pro) {
                return authPost('/pro/watchdog/reveal', g ? { home: g.home, away: g.away, source: comp } : { key: opts.key, source: comp }).then(function (r) {
                    body.innerHTML = r.reveal ? revealCard(r.reveal) + '<div class="tpf-row"><a class="tpf-btn gold" href="' + proHref(comp, '#board') + '">Open Live Betting Board</a></div>'
                        : '<p>No pending pick is open for this right now.</p>';
                });
            }
            track('watchdog_paywall_view', { component: comp, signed_in: st.signedIn ? 'yes' : 'no' });
            track('watchdog_preview_open', { component: comp, signed_in: st.signedIn ? 'yes' : 'no' });
            proEvent('watchdog_preview_open', 'watchdog_preview');
            /* PAYWALL_20261024 (Nima): upcoming selections stay protected server-side; only safe public aggregates show here. */
            body.innerHTML = '<div class="tpf-stats" style="margin:10px 0 12px">'
                + '<div><small>Tracked Accounts</small><b>' + n0(count) + '</b></div>'
                + '<div><small>Posted Picks</small><b>' + n0(pickCount) + '</b></div>'
                + '<div><small>Platforms</small><b>6 Sources</b></div></div>'
                + lockedRows(count)
                + '<p><b>See who took each side and investigate their complete tracked betting histories in TMR Pro.</b> Every selection is independently graded on final scores — losses stay in — plus unlimited 4-sport simulators and BetLegend Pro.</p>'
                + '<div class="tpf-row"><button type="button" class="tpf-btn gold" id="tpfUnlock">Unlock Full History &amp; Live Picks — $49.99/mo</button>'
                + '<a class="tpf-btn ghost" href="/premium/?src=' + encodeURIComponent(comp) + '#watchdog-preview">Explore a finished game free</a></div>'
                + '<p class="tpf-err" id="tpfUnlockErr" role="alert" hidden></p>'
                + '<p class="tpf-muted" style="margin-top:10px">TMR Pro: $49.99/month, $500/year or $999 lifetime. Cancel anytime. Past results don&#39;t predict future outcomes. 21+. Gambling problem? Call 1-800-GAMBLER.</p>';
            wireUnlock(ov, comp);
        }).catch(function () { body.innerHTML = '<p>Handicapper Watchdog could not answer right now. Try again in a minute.</p>'; });
    }

    /* ------------------------------------------------------------ picks board */
    function mountBoard() {
        var host = document.getElementById('sbnBoardRows') || document.getElementById('sbnBoard');
        if (!host) return false;
        injectStyle();
        mountSportsbookCapture(host);
        /* SPORTSBOOK_UPSELL_FIX_20261215: mountBoardHeader only reads the public summary endpoint,
           so mount it unconditionally for guests and free members (previously unreachable when
           proGames() returned [] under PAYWALL_20261024). */
        mountBoardHeader(host);
        Promise.all([proGames().catch(function () { return { games: [] }; }), publicActivity()]).then(function (res) {
            var games = (res[0] && res[0].games) || [];
            var act = res[1] || null;
            var counts = (act && act.matchup_counts) || {};
            var hasPublicCounts = Object.keys(counts).length > 0;
            if (!games.length && !hasPublicCounts) return;
            function attachChip(row, g, isPublic) {
                if (row.querySelector('.tpf-chipline')) return;
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'tpf-chip';
                var proof = isPublic ? '' : proofText(g);
                var consTag = g.has_consensus ? ' <span class="tpf-chip-cons">Consensus</span>' : '';
                btn.innerHTML = '<span>&#128274; <b>' + g.handicappers + '</b> tracked handicapper' + (g.handicappers === 1 ? ' across the internet has posted a pick' : 's across the internet have posted picks') + ' on this matchup'
                    + (!isPublic && g.proven ? ' &middot; <b>' + g.proven + '</b> with established records' : '')
                    + consTag + ' &middot; <u>Preview their records</u>'
                    + (proof ? '<small class="tpf-proof">' + proof + '</small>' : '') + '</span>';
                btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); preview({ game: g, component: 'picks_board_game' }); });
                var wrap = document.createElement('div');
                wrap.className = 'tpf-chipline';
                wrap.appendChild(btn);
                var top = row.querySelector('.sbn-rowtop');
                if (top && top.parentNode === row) row.insertBefore(wrap, top.nextSibling); else row.appendChild(wrap);
                once('tmr_pro_impression', { component: 'picks_board_game' });
            }
            function paint() {
                [].forEach.call(document.querySelectorAll('article.sbn-row'), function (row) {
                    if (row.querySelector('.tpf-chipline') || row.getAttribute('data-tpf-checking')) return;
                    var bs = row.querySelectorAll('.sbn-rowmatch b');
                    if (bs.length < 2) return;
                    var awayName = bs[0].textContent.trim(), homeName = bs[bs.length - 1].textContent.trim();
                    if (games.length) {
                        var g = findGame(games, awayName, homeName);
                        if (g) attachChip(row, g, false);
                        return;
                    }
                    if (!hasPublicCounts) return;
                    row.setAttribute('data-tpf-checking', '1');
                    matchupHash(awayName, homeName).then(function (h) {
                        if (!h || !counts[h] || !(counts[h].handicappers > 0)) return;
                        var m = counts[h];
                        attachChip(row, {
                            away: awayName, home: homeName,
                            handicappers: m.handicappers, picks: m.pending_picks || m.handicappers,
                            has_consensus: !!m.has_consensus
                        }, true);
                    });
                });
            }
            paint();
            mountBoardHeader(host);
            new MutationObserver(function () { clearTimeout(paint.t); paint.t = setTimeout(paint, 250); }).observe(host.parentNode || host, { childList: true, subtree: true });
        }).catch(function () { });
        return true;
    }

    /* SPORTSBOOK_HEADER_20261016 + SALES_20261231: contextual Pro offer above the Picks Board
       with accurate live Watchdog availability, clear benefits, direct checkout, and attribution. */
    function mountBoardHeader(host) {
        if (document.getElementById('tpfSbHead')) return;
        Promise.all([boardFacts(), myStatus(), settledExamples()]).then(function (r) {
            var f = r[0] || {}, st = r[1] || {}, settled = r[2] || [];
            if (document.getElementById('tpfSbHead')) return;
            if (st.pro) {
                var proLink = document.createElement('a');
                proLink.id = 'tpfSbHead';
                proLink.className = 'tpf-sbhead';
                proLink.href = '/pro/board/';
                proLink.innerHTML = '<span class="tpf-dot"></span><b>TMR Pro active</b>'
                    + (f.picks > 0 ? ' &middot; <b>' + n0(f.picks) + '</b> live Watchdog pending picks right now.' : '.')
                    + ' <u>Open your Pro Watchdog Board &rarr;</u>';
                host.parentNode.insertBefore(proLink, host);
                return;
            }
            var byLeague = (f.activity && Array.isArray(f.activity.by_league) ? f.activity.by_league : []).slice(0, 4);
            var leagueBar = byLeague.length
                ? '<div class="tpf-leagues">' + byLeague.map(function (l) {
                    return '<span class="tpf-lgpill"><b>' + esc(l.league) + '</b> ' + n0(l.pending_picks) + ' pending</span>';
                }).join('') + '</div>'
                : '';
            var liveLine = f.picks > 0
                ? '<b>' + n0(f.picks) + ' live pending picks</b> from <b>' + n0(f.handicappers) + ' tracked outside handicappers</b>'
                  + (f.consensusGames > 0 ? ' across <b>' + n0(f.consensusGames) + ' consensus games</b> right now.' : ' on upcoming games right now.')
                : 'Live pending picks appear here as tracked outside handicappers post before kickoff — plus full graded records, unlimited simulators and Trend Spotter profit splits are open 24/7.';
            var box = document.createElement('section');
            box.id = 'tpfSbHead';
            box.className = 'tpf-ctxcard';
            box.setAttribute('aria-label', 'TMR Pro live Watchdog board');
            box.innerHTML = '<div class="tpf-k"><span class="tpf-dot"></span>Handicapper Watchdog &middot; Live Betting Board (TMR Pro)</div>'
                + '<h2>See who the internet is betting on — and check their entire tracked record</h2>'
                + '<p>' + liveLine + '</p>'
                + leagueBar
                + renderSettledReceipts(settled)
                + '<ul class="tpf-ctxcard-list">'
                + '<li><b>Upcoming picks before game time</b> across X, Reddit, Covers, TheRX, Sportsbook Review &amp; Predictem</li>'
                + '<li><b>Complete independently graded histories</b> — wins, losses, odds, units &amp; ROI</li>'
                + '<li><b>Unlimited 4-sport simulators</b> + BetLegend Pro (130,000+ historical games)</li>'
                + '<li><b>Trend Spotter money data</b> &amp; 15 Model Builder tracked models</li></ul>'
                + '<div class="tpf-ctxcard-act">'
                + '<button type="button" class="tpf-btn gold" id="tpfSbDirect">Unlock Full History &amp; Live Picks — $49.99/mo</button>'
                + (f.picks > 0 ? '<button type="button" class="tpf-btn ghost" id="tpfSbPreview">Preview their records</button>' : '')
                + '<a class="tpf-btn ghost" data-tpf-cta="sportsbook_header" href="/premium/?src=sportsbook_header#watchdog-preview">Explore a finished game free</a></div>'
                + '<p class="tpf-err" id="tpfSbErr" role="alert" hidden></p>'
                + '<p class="tpf-ctxcard-fine">TMR Pro: $49.99/month, $500/year or $999 lifetime. Cancel anytime. Past results don&#39;t predict future outcomes.</p>';
            host.parentNode.insertBefore(box, host);
            wireCtas(box);
            wireDirectOfferBtn(box.querySelector('#tpfSbDirect'), box.querySelector('#tpfSbErr'), 'sportsbook_header', '/sportsbook/');
            var prevBtn = box.querySelector('#tpfSbPreview');
            if (prevBtn) prevBtn.addEventListener('click', function () {
                if (f.top) preview({ game: f.top, component: 'sportsbook_header' });
                else preview({ key: null, name: 'Handicapper Watchdog', pending: f.picks, component: 'sportsbook_header' });
            });
            observeImpression(box, 'sportsbook_header');
        }).catch(function () { });
    }

    /* SIM_POSTRUN_20261016 (Nima): our one paying member came through the simulators. After a
       simulation finishes, one quiet line under the result: if outside handicappers have pending
       picks on the game just simulated, the same game line as the Picks Board (opens the same
       preview); otherwise a plain text link to TMR Pro. Never before a run, never a banner, never
       on the simulator landing state (NO_SIM_BANNERS_20261007 stands). */
    var SIMS = {
        '/mlb-simulator/': { sport: 'mlb', result: '#resultCard', away: '#awayTeamSelect', home: '#homeTeamSelect' },
        '/nfl-simulator/': { sport: 'nfl', result: '#result', away: '#t1', home: '#t2' },
        '/nba-simulator/': { sport: 'nba', result: '#result', away: '#awayTeam', home: '#homeTeam' },
        '/nhl-simulator/': { sport: 'nhl', result: '#result', away: '#awayTeam', home: '#homeTeam' }
    };
    function optText(sel) {
        var el = document.querySelector(sel);
        if (!el || el.tagName !== 'SELECT' || el.selectedIndex < 0) return '';
        return (el.options[el.selectedIndex].text || el.value || '').replace(/\(.*?\)/g, ' ').trim();
    }
    function sameTeam(a, b) {
        var x = norm(a), y = norm(b);
        if (!x || !y) return false;
        return x === y || x.indexOf(y) >= 0 || y.indexOf(x) >= 0;
    }
    function gameFor(games, a, b) {
        var now = Date.now();
        for (var i = 0; i < games.length; i++) {
            var g = games[i];
            if (Date.parse(g.start) <= now) continue;
            if ((sameTeam(g.home, a) && sameTeam(g.away, b)) || (sameTeam(g.home, b) && sameTeam(g.away, a))) return g;
        }
        return null;
    }
    /* CONSENSUS_CAPTURE_20261019 (Phase 9): text only email capture on the sportsbook and inside
       the simulator post run note. Explicit consent checkbox (unticked), honeypot, posts to
       /api/pro/consensus-signup which stores only; nothing is sent from there. Hidden for the
       rest of the visit once this browser signs up. */
    var CAP_CONSENT = 'I agree to receive the proven handicapper consensus and TrustMyRecord updates by email. Unsubscribe anytime.';
    function capDone() { try { return localStorage.getItem('tpf_cap_done') === '1'; } catch (e) { return false; } }
    function captureForm(source) {
        if (capDone()) return null;
        var f = document.createElement('form');
        f.className = 'tpf-cap';
        f.setAttribute('novalidate', '');
        f.innerHTML = '<b>Get tonight&#39;s handicapper consensus free.</b>'
            + '<div class="tpf-cap-row"><input type="email" name="email" autocomplete="email" placeholder="you@example.com" aria-label="Email address" required>'
            + '<button type="submit">Send it to me</button></div>'
            + '<input class="tpf-hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">'
            + '<label><input type="checkbox" name="consent"> <span>' + esc(CAP_CONSENT) + '</span></label>'
            + '<span class="tpf-cap-msg" role="status" aria-live="polite"></span>';
        var msg = f.querySelector('.tpf-cap-msg');
        f.addEventListener('submit', function (e) {
            e.preventDefault();
            var email = f.elements.email.value.trim();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = 'Enter a valid email address.'; return; }
            if (!f.elements.consent.checked) { msg.textContent = 'Tick the box to agree to receive the email.'; return; }
            var btn = f.querySelector('button'); btn.disabled = true; msg.textContent = 'Saving...';
            fetch(api() + '/pro/consensus-signup', { method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email, consent: true, source: source, website: f.elements.website.value }) })
                .then(function (r) { return r.json().catch(function () { return {}; }).then(function (b) { return { ok: r.ok, b: b }; }); })
                .then(function (x) {
                    if (x.ok) {
                        try { localStorage.setItem('tpf_cap_done', '1'); } catch (e2) { }
                        f.innerHTML = '<b>You are on the list.</b><span class="tpf-cap-msg">Unsubscribe anytime from any email we send.</span>';
                        track('tmr_consensus_signup', { component: source });
                    } else { btn.disabled = false; msg.textContent = (x.b && x.b.error) || 'Signup did not go through. Try again in a minute.'; }
                }).catch(function () { btn.disabled = false; msg.textContent = 'Signup did not go through. Try again in a minute.'; });
        });
        once('tmr_consensus_capture_impression', { component: source });
        return f;
    }
    function mountSportsbookCapture(host) {
        if (document.getElementById('tpfCapSb')) return;
        var f = captureForm('sportsbook');
        if (!f) return;
        f.id = 'tpfCapSb';
        host.parentNode.insertBefore(f, host);
    }

    // The existing gate reports finished games. Never infer success from a click or a loading state.
    function mountResearch(cfg) {
        var sport = cfg.sport, result = document.querySelector(cfg.result);
        if (!result) return;
        var control = document.createElement('div');
        control.className = 'cv-control';
        function placeControl() {
            var stage = document.querySelector('.bc-stage');
            if (stage) { stage.appendChild(control); return true; }
            return false;
        }
        if (!placeControl()) {
            result.before(control);
            var ready = new MutationObserver(function () { if (placeControl()) ready.disconnect(); });
            ready.observe(document.body, {childList:true, subtree:true});
            setTimeout(function () { ready.disconnect(); }, 8000);
        }
        var card = document.createElement('section');
        card.className = 'cv-card';
        card.hidden = true;
        card.setAttribute('aria-label', 'TMR Pro membership');
        result.after(card);
        var audience, finished = !!result.dataset.gameFinished, generation = 0;
        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting && entry.intersectionRatio >= .5 && document.visibilityState === 'visible') {
                    once('tmr_pro_impression', fields(entry.target.dataset.placement));
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: [.5] });
        // Off unless a release explicitly opts in. One browser keeps its arm across sports.
        function resultCreative() {
            if (document.documentElement.dataset.proExperiment !== 'headline_v1') return 'research_v1';
            try {
                var key = 'tmr_pro_headline_v1', arm = localStorage.getItem(key);
                if (arm !== 'research_v1' && arm !== 'slate_v1') {
                    arm = Math.random() < .5 ? 'research_v1' : 'slate_v1';
                    localStorage.setItem(key, arm);
                }
                return arm;
            } catch (e) { return 'research_v1'; }
        }
        var creative;
        function fields(slot) {
            return {component:'sim_' + slot + '_' + sport, sport:sport, placement:slot, creative:slot === 'postrun' ? creative : 'research_v1'};
        }
        function connect(link, slot, surface) {
            var data = fields(slot);
            var retPath = encodeURIComponent(location.pathname + location.search);
            link.href = '/premium/?from=' + data.component + '&src=' + data.component + '&return_to=' + retPath;
            link.addEventListener('click', function () {
                setSrc(data.component, data.creative);
                try { sessionStorage.setItem('tmr_pro_return_to', location.pathname + location.search); } catch (e) { }
                track('tmr_pro_cta_click', fields(slot));
            });
            surface.dataset.placement = slot;
            observer.observe(surface);
        }
        function display() {
            if (audience !== 'guest' && audience !== 'free') return;
            if (!finished) {
                control.innerHTML = '<a>Unlimited runs with TMR Pro <span aria-hidden="true">→</span></a>';
                connect(control.firstChild, 'controls', control.firstChild);
                return;
            }
            if (!card.hidden) return;
            control.replaceChildren();
            card.innerHTML =
                '<div class="cv-main"><strong class="cv-brand">TRUSTMYRECORD <b>PRO</b></strong>' +
                '<h2>Unlock the full power of TMR</h2>' +
                '<p>One membership for NBA, NFL, MLB and NHL research.</p>' +
                '<p class="cv-live-proof" id="cvSimLiveProof" hidden style="margin:0 0 10px;font-size:13px;color:#7fb8ff;font-weight:600;"></p>' +
                '<ul><li><b>Unlimited simulations</b>Compare projected scores and win probabilities across the slate.</li>' +
                '<li><b>Handicapper Watchdog</b>Check pending picks against each source’s graded results.</li>' +
                '<li><b>BetLegend Pro</b>Run unlimited historical reports on similar matchups.</li>' +
                '<li><b>Model Builder</b>Track up to 15 active models and compare their records.</li>' +
                '<li><b>Trend Spotter</b>See how units, ROI and average price change the picture.</li>' +
                '<li><b>Full pick history</b>Inspect individual graded picks behind a handicapper’s record.</li></ul></div>' +
                '<div class="cv-price"><div><b>$49.99</b> / month</div><a>Unlock TMR Pro <span aria-hidden="true">→</span></a>' +
                '<small id="cvSimPriceNote">Renews monthly. Cancel anytime.</small></div>';
            creative = resultCreative();
            if (creative === 'slate_v1') card.querySelector('h2').textContent = 'Research every game on the slate';
            card.hidden = false;
            connect(card.querySelector('a'), 'postrun', card);
            /* SIM_POSTRUN_PROOF_20261215 + PRO_PUBLIC_ACTIVITY_20261223: enrich guest/free post-run
               card with zero-leak matchup-specific Watchdog count (via SHA-256 hash) when available,
               otherwise live board + consensus counts, plus live trial copy and email capture. */
            Promise.all([getJSON('/pro/pending-board/summary').catch(function () { return null; }), publicActivity()]).then(function (r) {
                var sm = r[0] || {}, act = r[1] || null;
                var lp = document.getElementById('cvSimLiveProof');
                if (!lp) return;
                var awayName = optText(cfg.away), homeName = optText(cfg.home);
                var counts = (act && act.matchup_counts) || {};
                function showSummary() {
                    var picks = sm.picks || (act && act.summary && act.summary.pending_picks) || 0;
                    var cappers = sm.handicappers || (act && act.summary && act.summary.handicappers) || 0;
                    var cons = sm.consensus_games || (act && act.summary && act.summary.consensus_games) || 0;
                    if (picks > 0 && cappers > 0) {
                        lp.textContent = 'Watchdog live right now: ' + Number(picks).toLocaleString('en-US') + ' pending picks from '
                            + Number(cappers).toLocaleString('en-US') + ' tracked handicappers outside TMR'
                            + (cons > 0 ? ' (' + Number(cons).toLocaleString('en-US') + ' consensus games forming).' : '.');
                        lp.hidden = false;
                    }
                }
                if (awayName && homeName && Object.keys(counts).length) {
                    matchupHash(awayName, homeName).then(function (h) {
                        var m = h && counts[h];
                        if (m && m.handicappers > 0) {
                            lp.textContent = '\ud83d\udd12 Watchdog live on ' + awayName + ' at ' + homeName + ': '
                                + m.handicappers + ' tracked handicapper' + (m.handicappers === 1 ? ' outside TMR has a pending pick' : 's outside TMR have pending picks')
                                + (m.has_consensus ? ' (consensus forming)' : '') + ' — sides and graded records unlock in TMR Pro.';
                            lp.hidden = false;
                        } else { showSummary(); }
                    }).catch(showSummary);
                } else { showSummary(); }
            }).catch(function () { });
            getJSON('/premium/checkout-status').then(function (st) {
                var pn = document.getElementById('cvSimPriceNote');
                var td = st && Number(st.pro_monthly_trial_days) || 0;
                if (pn && td > 0) pn.textContent = td + '-day free trial on monthly, then $49.99/mo. Cancel anytime.';
            }).catch(function () { });
            if (!document.getElementById('cvSimCapWrap')) {
                var cap = captureForm('sim_' + sport);
                if (cap) {
                    var cw = document.createElement('div');
                    cw.id = 'cvSimCapWrap';
                    cw.style.marginTop = '10px';
                    cw.appendChild(cap);
                    card.parentNode.insertBefore(cw, card.nextSibling);
                }
            }
        }
        function check() {
            var id = ++generation;
            audience = null;
            card.hidden = true;
            control.replaceChildren();
            observer.disconnect();
            if (!signedIn()) {
                if (window.api && window.api.isLoggedIn && window.api.isLoggedIn()) return;
                audience = 'guest';
                display();
                return;
            }
            authGet('/premium/me').then(function (me) {
                if (id !== generation || me.__status !== 200) return;
                if (me.subscription) {
                    audience = 'paid';
                    if (!window.__tmrMatchProof) {
                        window.__tmrMatchProof = true;
                        mountSimPostRun(cfg);
                    }
                } else if (me.checkout_open && me.subscription === null) {
                    audience = 'free';
                    display();
                }
            }).catch(function () {}); // Unknown membership never gets a sales pitch.
        }
        document.addEventListener('tmr:game-finished', function () {
            finished = true;
            if (signedIn() !== (audience !== 'guest')) check(); else display();
        });
        document.addEventListener('tmr:meter-offer', function (event) {
            connect(event.detail, 'meter', event.detail);
        });
        window.addEventListener('pageshow', function (e) { if (e.persisted) check(); });
        window.addEventListener('storage', function (e) { if (/token|pro_member_hint/i.test(e.key || '')) check(); });
        check();
    }

    function mountSimPostRun(cfg) {
        var comp = 'sim_postrun_' + cfg.sport;
        var shownFor = null;
        /* Only after a run this page view: a Run click, or the simulator reporting a finished run.
           A result card already on screen at load (a saved or sample result) never counts. */
        var ranAt = 0, before = null;
        function resText() { var el = document.querySelector(cfg.result); return el ? el.textContent : ''; }
        document.addEventListener('click', function (e) {
            var t = e.target && e.target.closest && e.target.closest('button, input[type="submit"], [role="button"]');
            if (t && /simulat|run/i.test(t.textContent || t.value || '') && !/tpf-/.test(t.className || '')) { ranAt = Date.now(); before = resText(); shownFor = null; }
        }, true);
        (function hookGate(n) {
            var G = window.TMRSimGate;
            if (G && !G.__tpf) {
                G.__tpf = 1;
                ['markCompleted', 'runSucceeded'].forEach(function (m) {
                    var f = G[m]; if (typeof f !== 'function') return;
                    G[m] = function () { if (!ranAt) { ranAt = Date.now(); before = null; } return f.apply(this, arguments); };
                });
            } else if (!G && n < 40) setTimeout(function () { hookGate(n + 1); }, 500);
        })(0);
        function render() {
            if (!ranAt) return;
            var res = document.querySelector(cfg.result);
            if (!res || res.hidden || !res.offsetParent || !res.textContent.trim()) return;
            if (before !== null && res.textContent === before) return;
            var a = optText(cfg.away), b = optText(cfg.home);
            var sig = a + '|' + b;
            if (!a || !b || sig === shownFor) return;
            shownFor = sig;
            injectStyle();
            var old = document.getElementById('tpfSimLine'); if (old) old.parentNode.removeChild(old);
            proGames().catch(function () { return { games: [] }; }).then(function (d) {
                if (shownFor !== sig) return;
                var g = gameFor(d.games || [], a, b);
                var wrap = document.createElement('div');
                wrap.id = 'tpfSimLine';
                wrap.className = 'tpf-simline';
                if (g) {
                    /* PAID_SUBSCRIBER_UX_20261215: mountSimPostRun runs for active Pro subscribers —
                       never show a lock icon or guest email capture to a paying member. */
                    var proof = proofText(g);
                    wrap.innerHTML = '<button type="button" class="tpf-chip"><span>&#10003; <b>' + g.handicappers + '</b> handicapper' + (g.handicappers === 1 ? ' outside TMR has a pending pick' : 's outside TMR have pending picks')
                        + ' on ' + esc(g.away) + ' at ' + esc(g.home) + (g.proven ? ' &middot; <b>' + g.proven + '</b> with 25+ graded picks' : '') + ' &middot; <u>Open picks on your Pro Board</u>'
                        + (proof ? '<small class="tpf-proof">' + proof + '</small>' : '') + '</span></button>';
                    wrap.querySelector('button').addEventListener('click', function () { preview({ game: g, component: comp }); });
                } else return;
                res.parentNode.insertBefore(wrap, res.nextSibling);
                track('tmr_pro_impression', { component: comp, matched_game: 'yes' });
            });
        }
        new MutationObserver(function () { clearTimeout(render.t); render.t = setTimeout(render, 400); })
            .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'style', 'class'] });
    }

    /* ------------------------------------------------------------ homepage */
    function mountHome() {
        var hero = document.querySelector('section.hero');
        if (!hero || document.getElementById('tpfLive')) return;
        injectStyle();
        Promise.all([
            getJSON('/pro/pending-board/summary'),
            proGames().catch(function () { return { games: [] }; }),
            publicActivity()
        ]).then(function (r) {
            var sm = r[0] || {}, games = (r[1].games || []).slice(0, 4), act = r[2] || null;
            var net = sm.network || {}, dir = net.directory || {};
            var actSm = (act && act.summary) || {};
            var byLeague = (act && Array.isArray(act.by_league) ? act.by_league : []).slice(0, 5);
            var spots = (act && Array.isArray(act.preview_spots) ? act.preview_spots : []).slice(0, 3);
            var nums = [];
            if (dir.accounts) nums.push([Number(dir.accounts).toLocaleString('en-US'), 'accounts monitored']);
            if (dir.with_record) nums.push([Number(dir.with_record).toLocaleString('en-US'), 'handicappers with graded records']);
            nums.push([Number(sm.picks || actSm.pending_picks || 0).toLocaleString('en-US'), 'pending picks right now']);
            var consCount = sm.consensus_games || actSm.consensus_games || 0;
            if (consCount > 0) nums.push([Number(consCount).toLocaleString('en-US'), 'consensus games forming now']);
            else if (sm.posted_last_24h != null) nums.push([Number(sm.posted_last_24h).toLocaleString('en-US'), 'posted in the last 24 hours']);
            var leagueBar = byLeague.length
                ? '<div class="tpf-leagues" aria-label="Active leagues on Watchdog">' + byLeague.map(function (l) {
                    return '<span class="tpf-lgpill"><b>' + esc(l.league) + '</b> ' + n0(l.pending_picks) + ' picks &middot; ' + n0(l.handicappers) + ' cappers</span>';
                }).join('') + '</div>'
                : '';
            var previewHtml = '';
            if (games.length) {
                previewHtml = '<div class="tpf-games">' + games.map(function (g, i) {
                    return '<button type="button" class="tpf-game" data-i="' + i + '"><span><b>' + esc(g.away) + ' at ' + esc(g.home) + '</b><br><span class="tpf-muted">' + esc(g.league) + ' &middot; ' + esc(kick(g.start)) + '</span></span>'
                        + '<span class="tpf-pill">&#128274; ' + g.handicappers + ' handicapper' + (g.handicappers === 1 ? '' : 's') + ' outside TMR</span></button>';
                }).join('') + '</div>';
            } else if (spots.length) {
                previewHtml = '<div class="tpf-spots">' + spots.map(function (s) {
                    var ratio = s.unanimous
                        ? (s.aligned_cappers + ' aligned (unanimous)')
                        : (s.aligned_cappers + ' aligned vs ' + s.opposing_cappers + ' opposing');
                    return '<a class="tpf-spotcard" data-tpf-cta="home_live" href="' + proHref('home_live', '#watchdog-preview') + '">'
                        + '<div class="tpf-spothead"><span class="tpf-spotlg">' + esc(s.league) + ' &middot; ' + esc(s.market) + '</span><span class="tpf-muted">' + esc(s.tip_window) + '</span></div>'
                        + '<div><b>' + esc(ratio) + '</b>' + (s.proven_aligned > 0 ? '<br><span class="tpf-muted">' + n0(s.proven_aligned) + ' with 25+ graded picks</span>' : '') + '</div>'
                        + '<div class="tpf-spotlock">&#128274; Matchup, side &amp; records in TMR Pro</div></a>';
                }).join('') + '</div>';
            }
            var wrap = document.createElement('div');
            wrap.className = 'tpf-livewrap';
            wrap.id = 'tpfLive';
            wrap.innerHTML = '<section class="tpf-live" aria-label="Handicapper Watchdog live">'
                + '<div class="tpf-k"><span class="tpf-dot"></span>Handicapper Watchdog &middot; live</div>'
                + '<h2>What the handicappers around the web are betting right now</h2>'
                + '<p class="tpf-muted" style="font-size:15px;margin:0">The Watchdog monitors Covers, X, Reddit, TheRX, Sportsbook Review and Predictem around the clock, grades every pick and keeps a full record for every handicapper. Counts are live; matchups and picks are TMR Pro.</p>'
                + '<div class="tpf-nums">' + nums.map(function (n) { return '<div><b>' + esc(n[0]) + '</b><small>' + esc(n[1]) + '</small></div>'; }).join('') + '</div>'
                + leagueBar
                + (topGame(r[1].games) ? '<div id="tpfConsensus" style="margin:0 0 12px"><p style="margin:0">&#128274; Biggest consensus right now: ' + consensusText(topGame(r[1].games)) + '.</p></div>' : '')
                + previewHtml
                + '<div class="tpf-row"><a class="tpf-btn gold" data-tpf-cta="home_live" href="' + proHref('home_live', '#watchdog-preview') + '">Preview the live Watchdog desk</a>'
                + '<a class="tpf-btn ghost" href="/around-the-web/">Browse the tracked handicappers</a></div></section>';
            hero.parentNode.insertBefore(wrap, hero.nextSibling);
            [].forEach.call(wrap.querySelectorAll('.tpf-game'), function (b) {
                b.addEventListener('click', function () { preview({ game: games[+b.getAttribute('data-i')], component: 'home_live' }); });
            });
            var five = topGames(r[1].games, 5), line = wrap.querySelector('#tpfConsensus');
            if (line && five.length > 1 && window.TMRRotate) {
                window.TMRRotate.mount(line, five.map(function (g, i) {
                    return '<p style="margin:0">&#128274; ' + (i ? 'Consensus number ' + (i + 1) : 'Biggest consensus right now') + ': ' + consensusText(g) + '.</p>';
                }), { label: 'Biggest consensus' });
            }
            wireCtas(wrap);
            once('tmr_pro_impression', { component: 'home_live' });
        }).catch(function () { });
    }

    /* ------------------------------------------------------------ Around the Web directory */
    function mountAtw() {
        injectStyle();
        Promise.all([getJSON('/pro/watchdog/pending-by-profile'), myStatus()]).then(function (a) {
            var prof = a[0].profiles || {}, pro = !!a[1].pro;
            if (!Object.keys(prof).length) return;
            function paint() {
                /* Rows of handicappers who are up units and have picks pending. Only the count is public. */
                [].forEach.call(document.querySelectorAll('.wdd-row[href]'), function (row) {
                    if (row.querySelector('.tpf-pend')) return;
                    var x = prof[row.getAttribute('href').replace(/^https?:\/\/[^/]+/, '').replace(/\/?$/, '/')];
                    var units = row.querySelector('.c-units');
                    if (!x || !(x.pending > 0) || !units || !units.classList.contains('pos')) return;
                    var nm = row.querySelector('.wdd-nm b'), name = nm ? nm.textContent : '';
                    var b = document.createElement('button');
                    b.type = 'button';
                    b.className = 'tpf-pend';
                    b.innerHTML = pro ? n0(x.pending) + ' pending &rarr;' : '&#128274; ' + n0(x.pending) + ' pending today';
                    b.setAttribute('aria-label', (pro ? 'Open ' : 'Unlock ') + n0(x.pending) + ' pending ' + (x.pending === 1 ? 'pick' : 'picks') + ' from ' + name);
                    b.addEventListener('click', function (e) {
                        e.preventDefault(); e.stopPropagation();
                        if (pro) { window.location.href = '/pro/board/'; return; }
                        preview({ key: x.key, name: name, pending: x.pending, component: 'atw_directory' });
                    });
                    row.classList.add('tpf-has');
                    row.appendChild(b);
                    once('tmr_pro_impression', { component: 'atw_directory' });
                });
                [].forEach.call(document.querySelectorAll('.hm-row[data-href]'), function (row) {
                    if (row.querySelector('.tpf-atw')) return;
                    var href = row.getAttribute('data-href') || '';
                    var hp = href.replace(/^https?:\/\/[^/]+/, '');
                    var x = prof[hp] || prof[hp + '/'];
                    if (!x) return;
                    var name = row.querySelector('.hm-profile-name, strong');
                    var b = document.createElement('button');
                    b.type = 'button';
                    b.className = 'tpf-atw';
                    b.innerHTML = x.pending + ' pending &#128274;';
                    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); preview({ key: x.key, name: name ? name.textContent : '', pending: x.pending, component: 'atw_directory' }); });
                    (name && name.parentNode ? name.parentNode : row).appendChild(b);
                    once('tmr_pro_impression', { component: 'atw_directory' });
                });
            }
            paint();
            var host = document.getElementById('awRows') || document.body;
            new MutationObserver(function () { clearTimeout(paint.t); paint.t = setTimeout(paint, 250); }).observe(host, { childList: true, subtree: true });
        }).catch(function () { });
    }

    /* ------------------------------------------------------------ leaderboards (members: no pending badge) */
    function mountLeaderboards() {
        var h1 = document.querySelector('main h1, h1');
        if (!h1 || document.getElementById('tpfLb')) return;
        injectStyle();
        mountContext('leaderboards', h1.closest('header, section, div') || h1, 'tpfLb');
    }

    /* ------------------------------------------------------------ contextual Watchdog line (PRO_EXPOSURE_20261002) */
    /* Placed once, under the page heading, only on pages where the visitor is already weighing picks or handicappers:
       leaderboards, Around the Web profiles and the simulators. Live counts and the
       biggest consensus game; the sides stay locked. */
    function mountContext(comp, anchor, id, profileKey) {
        if (!anchor || document.getElementById(id)) return;
        injectStyle();
        boardFacts().then(function (f) {
            if (!f.picks || document.getElementById(id)) return;
            var b = document.createElement('button');
            b.type = 'button'; b.id = id; b.className = 'tpf-ctx';
            var own = profileKey && profileKey.pending;
            b.innerHTML = '<span class="tpf-dot"></span>' + (own
                ? '<span><b>' + own.pending + ' pending pick' + (own.pending === 1 ? '' : 's') + '</b> from this handicapper right now, locked until kickoff.</span><u>See the pick' + (own.pending === 1 ? '' : 's') + ' and record</u>'
                : '<span>Watchdog live: <b>' + n0(f.picks) + ' pending picks</b> from <b>' + n0(f.handicappers) + ' handicappers outside TMR</b>'
                  + (f.top ? '. Biggest consensus: ' + consensusText(f.top) + '.' : (f.consensusGames > 0 ? ' across <b>' + n0(f.consensusGames) + ' consensus games</b>.' : '.'))
                  + '</span><u>Preview the Watchdog board</u>');
            b.addEventListener('click', function () {
                if (own) preview({ key: own.key, name: profileKey.name, pending: own.pending, component: comp });
                else if (f.top) preview({ game: f.top, component: comp });
                else preview({ key: null, name: 'Handicapper Watchdog', pending: f.picks, component: comp });
            });
            anchor.parentNode.insertBefore(b, anchor.nextSibling);
            once('tmr_pro_impression', { component: comp });
            /* some pages re-render their header after load (Around the Web profiles): put the line back under the new one */
            var n = 0, keep = setInterval(function () {
                if (++n > 30) { clearInterval(keep); return; }
                if (document.body.contains(b)) return;
                var h = document.querySelector('main h1, h1');
                var a2 = h && (h.closest('header, section, div') || h);
                if (a2 && a2.parentNode) a2.parentNode.insertBefore(b, a2.nextSibling);
            }, 1000);
        }).catch(function () { });
    }
    /* The locked box near the top of a profile: a count and masked rows, nothing about any pick. */
    function ownBox(own, name, pro) {
        if (document.getElementById('tpfAtwP')) return;
        injectStyle();
        var n = own.pending, word = n === 1 ? 'Pick' : 'Picks', rows = '', w = [[74, 38], [56, 48], [84, 30]];
        for (var i = 0; i < Math.min(n, 3); i++) rows += '<div class="tpf-own-row"><i style="width:' + w[i][0] + 'px"></i><i style="width:' + w[i][1] + 'px"></i><span>Locked matchup &middot; side &middot; line and odds</span></div>';
        var box = document.createElement('section');
        box.id = 'tpfAtwP';
        box.className = 'tpf-own' + (pro ? ' is-pro' : '');
        box.setAttribute('aria-label', 'Pending picks');
        box.innerHTML = pro
            ? '<div><h2>' + n0(n) + ' Live Pending ' + word + ' Today</h2><p>' + esc(name) + ' has ' + (n === 1 ? 'a pick' : 'picks') + ' open on your Pro board.</p><a class="tpf-btn gold" href="/pro/board/">' + n0(n) + ' pending &rarr;</a></div>'
            : '<div><h2>&#128274; ' + n0(n) + ' Live Pending ' + word + ' Today: Locked for TMR Pro</h2><p>See the exact matchup, side, line and price from ' + esc(name) + ' before the game starts.</p><button type="button" class="tpf-btn gold">Unlock with TMR Pro</button></div>'
              + '<div class="tpf-own-rows" aria-hidden="true">' + rows + '</div>';
        var btn = box.querySelector('button');
        if (btn) btn.addEventListener('click', function () { preview({ key: own.key, name: name, pending: n, component: 'atw_profile' }); });
        function place() {
            var hero = document.querySelector('section.wdp-hero'), h = document.querySelector('main h1, h1');
            var at = hero || (h && (h.closest('header, section, div') || h));
            if (at && at.parentNode) at.parentNode.insertBefore(box, at.nextSibling);
        }
        place();
        once('tmr_pro_impression', { component: 'atw_profile' });
        var t = 0, keep = setInterval(function () {
            if (++t > 30) { clearInterval(keep); return; }
            if (!document.body.contains(box)) place();
        }, 1000);
    }
    /* the profile h1 also carries the page's search wording, so the breadcrumb is the plain name */
    function plainName(h) {
        var c = document.querySelectorAll('.wdp-crumbs > span:not([aria-hidden])'), n = c.length ? c[c.length - 1].textContent.trim() : '';
        return n || ((h.firstChild && h.firstChild.textContent) || h.textContent).trim();
    }
    function mountAtwProfile(tries) {
        var h1 = document.querySelector('main h1, h1');
        if (!h1) { if ((tries || 0) < 40) setTimeout(function () { mountAtwProfile((tries || 0) + 1); }, 500); return; }
        getJSON('/pro/watchdog/pending-by-profile').catch(function () { return { profiles: {} }; }).then(function (d) {
            var p = location.pathname.replace(/\/?$/, '/');
            var own = (d.profiles || {})[p];
            var hh = document.querySelector('main h1, h1') || h1;     /* the profile page re-renders its header after load */
            if (own && own.pending > 0) { myStatus().then(function (st) { ownBox(own, plainName(hh), !!st.pro); }); return; }
            mountContext('atw_profile', hh.closest('header, section, div') || hh, 'tpfAtwP', own ? { pending: own, name: hh.textContent } : null);
        });
    }

    /* LOCK_LIVE_20261019 (Phase 4): one live text line under the TrendSpotter units/ROI/avg price
       lock and the Model Builder 3rd model lock. The page script leaves a hidden
       [data-tpf-live="<component>"] slot; this fills it with the count of proven handicappers
       (25+ graded picks) whose picks are up on games that have not started, from the public
       summary. Stays hidden when the count is 0 or the API fails. No price, no record. */
    function fillLockLines() {
        var els = [].filter.call(document.querySelectorAll('[data-tpf-live]'), function (el) { return !el.getAttribute('data-tpf-done'); });
        if (!els.length) return;
        els.forEach(function (el) { el.setAttribute('data-tpf-done', '1'); });
        getJSON('/pro/pending-board/summary').then(function (sm) {
            var n = Math.floor(Number(sm && sm.proven_handicappers) || 0);
            if (n <= 0) return;
            els.forEach(function (el) {
                var comp = el.getAttribute('data-tpf-live');
                el.style.display = 'block';
                el.style.marginTop = '6px';
                el.innerHTML = '<a data-tpf-cta="' + esc(comp) + '" href="' + proHref(comp, '#board') + '"><b>' + n0(n) + '</b> handicapper'
                    + (n === 1 ? ' with 25+ graded picks has picks' : 's with 25+ graded picks have picks') + ' up on games that have not started. See the Watchdog board</a>';
                el.hidden = false;
                wireCtas(el);
                once('tmr_pro_impression', { component: comp });
            });
        }).catch(function () { });
    }
    function mountLockLines() {
        fillLockLines();
        new MutationObserver(function () { clearTimeout(fillLockLines.t); fillLockLines.t = setTimeout(fillLockLines, 300); })
            .observe(document.body, { childList: true, subtree: true });
    }

    /* PENDING_PICKS_PRO_20261231: contextual Pro offer on /pending-picks/ (#1 US page).
       Member picks below stay sealed until graded; Watchdog Pro unlocks live tracked outside picks
       before kickoff alongside unlimited simulators, BetLegend Pro, and Trend Spotter profit data. */
    function mountPendingPicks() {
        var bar = document.querySelector('.pp-bar');
        if (!bar || document.getElementById('tpfPendingOffer')) return;
        injectStyle();
        Promise.all([boardFacts(), myStatus(), settledExamples()]).then(function (r) {
            var f = r[0] || {}, st = r[1] || {}, settled = r[2] || [];
            if (document.getElementById('tpfPendingOffer')) return;
            if (st.pro) {
                var link = document.createElement('a');
                link.id = 'tpfPendingOffer';
                link.className = 'tpf-sbhead';
                link.style.marginTop = '18px';
                link.href = '/pro/board/';
                link.innerHTML = '<span class="tpf-dot"></span><b>TMR Pro active</b>'
                    + (f.picks > 0 ? ' &middot; <b>' + n0(f.picks) + '</b> live Watchdog pending picks open now.' : '.')
                    + ' <u>Open your Pro Watchdog Board &rarr;</u>';
                bar.parentNode.insertBefore(link, bar);
                return;
            }
            var byLeague = (f.activity && Array.isArray(f.activity.by_league) ? f.activity.by_league : []).slice(0, 4);
            var spots = (f.activity && Array.isArray(f.activity.preview_spots) ? f.activity.preview_spots : []).slice(0, 2);
            var leagueBar = byLeague.length
                ? '<div class="tpf-leagues">' + byLeague.map(function (l) {
                    return '<span class="tpf-lgpill"><b>' + esc(l.league) + '</b> ' + n0(l.pending_picks) + ' picks &middot; ' + n0(l.handicappers) + ' cappers</span>';
                }).join('') + '</div>'
                : '';
            var spotsHtml = spots.length
                ? '<div class="tpf-spots">' + spots.map(function (s) {
                    var ratio = s.unanimous ? (s.aligned_cappers + ' aligned (unanimous)') : (s.aligned_cappers + ' aligned vs ' + s.opposing_cappers + ' opposing');
                    return '<div class="tpf-spotcard"><div class="tpf-spothead"><span class="tpf-spotlg">' + esc(s.league) + ' &middot; ' + esc(s.market) + '</span><span class="tpf-muted">' + esc(s.tip_window) + '</span></div>'
                        + '<div><b>' + esc(ratio) + '</b>' + (s.proven_aligned > 0 ? ' &middot; <span class="tpf-muted">' + n0(s.proven_aligned) + ' proven (25+ grades)</span>' : '') + '</div>'
                        + '<div class="tpf-spotlock">&#128274; Matchup, side &amp; graded record unlock in TMR Pro</div></div>';
                }).join('') + '</div>'
                : '';
            var liveLead = f.picks > 0
                ? 'Member counts below stay sealed until graded — but <b>TMR Pro</b> unlocks <b>' + n0(f.picks) + ' live pending picks</b> from <b>' + n0(f.handicappers) + ' tracked outside handicappers</b> right now'
                  + (f.consensusGames > 0 ? ' (including <b>' + n0(f.consensusGames) + ' consensus games</b> forming before kickoff).' : ' before kickoff.')
                : 'Member counts below stay sealed until graded. <b>TMR Pro</b> unlocks live Watchdog pending picks as tracked outside handicappers post before kickoff, plus full graded histories, unlimited simulators and Trend Spotter profit data right now.';
            var box = document.createElement('section');
            box.id = 'tpfPendingOffer';
            box.className = 'tpf-ctxcard';
            box.style.marginTop = '20px';
            box.setAttribute('aria-label', 'Unlock live pending picks with TMR Pro');
            box.innerHTML = '<div class="tpf-k"><span class="tpf-dot"></span>TMR Pro &middot; Live Pending Picks Before Kickoff</div>'
                + '<h2>Want to see live picks before the games start?</h2>'
                + '<p>' + liveLead + '</p>'
                + leagueBar + spotsHtml
                + renderSettledReceipts(settled)
                + '<ul class="tpf-ctxcard-list">'
                + '<li><b>Live Watchdog picks &amp; consensus</b> with each handicapper&#39;s graded units, ROI &amp; streak</li>'
                + '<li><b>Unlimited simulations</b> on NFL, NBA, MLB &amp; NHL (no 1-run daily cap)</li>'
                + '<li><b>BetLegend Pro research engine</b> for historical matchup &amp; situational edge</li>'
                + '<li><b>Trend Spotter profit metrics</b> (units, ROI, closing price) &amp; 15 tracked models</li></ul>'
                + '<div class="tpf-ctxcard-act">'
                + '<button type="button" class="tpf-btn gold" id="tpfPendingDirect">Unlock TMR Pro &mdash; $49.99/mo</button>'
                + '<a class="tpf-btn ghost" data-tpf-cta="pending_picks" href="' + plansHref('pending_picks', false, '/pro/picks/') + '">Compare Monthly &amp; Yearly plans</a></div>'
                + '<p class="tpf-err" id="tpfPendingErr" role="alert" hidden></p>'
                + '<p class="tpf-ctxcard-fine">$49.99/month or $500/year. Cancel anytime. Instant access after Stripe checkout.</p>';
            var capPending = captureForm('pending_picks');
            if (capPending) { capPending.id = 'tpfCapPending'; box.appendChild(capPending); }
            bar.parentNode.insertBefore(box, bar);
            wireCtas(box);
            wireDirectOfferBtn(box.querySelector('#tpfPendingDirect'), box.querySelector('#tpfPendingErr'), 'pending_picks', '/pro/picks/');
            observeImpression(box, 'pending_picks');
        }).catch(function () { });
    }

    /* TRENDSPOTTER_PRO_20261231: contextual Pro offer on /trendspotter/ demonstrating the exact
       money/ROI metrics unlocked in Pro plus live Watchdog availability. */
    function mountTrendSpotter() {
        var slate = document.querySelector('section.ts-slate') || document.querySelector('header.ts-hero');
        if (!slate || document.getElementById('tpfTsOffer')) return;
        injectStyle();
        Promise.all([boardFacts(), myStatus(), settledExamples()]).then(function (r) {
            var f = r[0] || {}, st = r[1] || {}, settled = r[2] || [];
            if (st.pro || document.getElementById('tpfTsOffer')) return;
            var liveNote = f.picks > 0
                ? ' Plus instant access to <b>' + n0(f.picks) + ' live Watchdog pending picks</b> from <b>' + n0(f.handicappers) + ' tracked handicappers</b> right now.'
                : ' Plus instant access to the live Watchdog board whenever upcoming tracked picks are posted.';
            var box = document.createElement('section');
            box.id = 'tpfTsOffer';
            box.className = 'tpf-ctxcard';
            box.setAttribute('aria-label', 'Unlock Trend Spotter profit metrics with TMR Pro');
            box.innerHTML = '<div class="tpf-k"><span class="tpf-dot"></span>TMR Pro &middot; Trend Spotter Money &amp; ROI</div>'
                + '<h2>See whether a trend actually made money &mdash; not just its win rate</h2>'
                + '<p>Free Trend Spotter shows the record and game log. <b>TMR Pro</b> unlocks the real betting math on every filter you run.' + liveNote + '</p>'
                + renderSettledReceipts(settled)
                + '<ul class="tpf-ctxcard-list">'
                + '<li><b>Units won/lost &amp; ROI %</b> graded at every game&#39;s actual closing line</li>'
                + '<li><b>Average closing odds &amp; break-even rate</b> so heavy chalk never misleads you</li>'
                + '<li><b>Cumulative profitability chart</b> across seasons and situational splits</li>'
                + '<li><b>All TMR Pro tools included</b>: Watchdog board, BetLegend Pro &amp; unlimited simulators</li></ul>'
                + '<div class="tpf-ctxcard-act">'
                + '<button type="button" class="tpf-btn gold" id="tpfTsDirect">Unlock Trend Spotter Pro &mdash; $49.99/mo</button>'
                + '<a class="tpf-btn ghost" data-tpf-cta="trendspotter" href="' + plansHref('trendspotter', false, '/trendspotter/') + '">See all plans</a></div>'
                + '<p class="tpf-err" id="tpfTsErr" role="alert" hidden></p>'
                + '<p class="tpf-ctxcard-fine">$49.99/month or $500/year. Cancel anytime. Returns you straight back to Trend Spotter.</p>';
            var capTs = captureForm('trendspotter');
            if (capTs) { capTs.id = 'tpfCapTs'; box.appendChild(capTs); }
            slate.parentNode.insertBefore(box, slate.nextSibling);
            wireCtas(box);
            wireDirectOfferBtn(box.querySelector('#tpfTsDirect'), box.querySelector('#tpfTsErr'), 'trendspotter', '/trendspotter/');
            observeImpression(box, 'trendspotter');
        }).catch(function () { });
    }

    /* ------------------------------------------------------------ public API (BLP app, Pro page) */
    window.TMRFunnel = {
        track: track, setSrc: setSrc, src: src, preview: preview,
        games: function () { return proGames().then(function (d) { return d.games || []; }); },
        findGame: findGame
    };

    function start() {
        ensureGA();
        document.addEventListener('click', function (e) {
            var cta = e.target && e.target.closest && e.target.closest('[data-tpf-cta="profile_viewers"]');
            if (cta) { setSrc('profile_viewers'); track('tmr_pro_cta_click', { component: 'profile_viewers' }); }
            var mkt = e.target && e.target.closest && e.target.closest('[data-tmr-track]');
            if (mkt) {
                var slot = String(mkt.getAttribute('data-tmr-track') || '').slice(0, 48);
                if (slot) {
                    setSrc(slot);
                    track('watchdog_marketing_click', { component: slot, page_path: location.pathname, originating_site: 'trustmyrecord.com' });
                }
            }
        });
        var homeSpot = document.getElementById('homeWatchdogSpotlight');
        if (homeSpot) observeImpression(homeSpot, 'home_watchdog_spotlight');
        if (path === '/' || path === '/index.html') mountHome();
        else if (path.indexOf('/sportsbook') === 0) {
            if (!mountBoard()) { var n = 0, t = setInterval(function () { if (mountBoard() || ++n > 40) clearInterval(t); }, 500); }
        } else if (path.indexOf('/pending-picks') === 0) mountPendingPicks();
        else if (path === '/around-the-web/' || path === '/around-the-web') mountAtw();
        else if (path.indexOf('/leaderboards') === 0) mountLeaderboards();
        else if (/^\/around-the-web\/[^/]+\/?$/.test(path)) mountAtwProfile();
        else if (SIMS[path] || SIMS[path + '/']) mountResearch(SIMS[path] || SIMS[path + '/']);
        else if (path.indexOf('/trendspotter') === 0) { mountLockLines(); mountTrendSpotter(); }
        else if (path.indexOf('/model-builder') === 0) mountLockLines();
        /* NO_SIM_BANNERS_20261007 (Nima): no Watchdog line on the simulator pages.
           It mounted on /sports-simulators and the MLB, NFL, NBA and NHL hubs and
           showed an unrelated (often college football) consensus. Removed. */
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
