/* MLB_SLATE_BOARD_20261226. "Model Projection vs. Market" for the MLB slate.
 *
 * The MLB engine runs in the browser, so this file plays the slate here. Order matters and
 * is tested: every game is simulated first, from a context with no sportsbook row in it, and
 * the market numbers are joined to the finished result afterwards for display only.
 *
 * First two games are open to everyone. The rest are listed with their market line and only
 * simulated for TMR Pro. It never uses a free run and never saves a run.
 */
(function (root) {
    'use strict';
    var FREE_GAMES = 2, WINDOW_MS = 36 * 3600000, FRESH_MS = 10 * 60000, SAMPLES = 2000;

    function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z]/g, ''); }
    function apiBase() {
        try { return (root.CONFIG && root.CONFIG.api && root.CONFIG.api.baseUrl) || 'https://api.trustmyrecord.com/api'; }
        catch (e) { return 'https://api.trustmyrecord.com/api'; }
    }
    function implied(a) { a = Number(a); if (!isFinite(a) || Math.abs(a) < 100) return null; return a > 0 ? 100 / (a + 100) : -a / (100 - a); }

    /** One book's numbers for one game, or null. Display only. */
    function marketOf(row) {
        var books = (row && row.bookmakers) || [];
        for (var i = 0; i < books.length; i += 1) {
            var by = {};
            (books[i].markets || []).forEach(function (m) { by[m.key] = m.outcomes || []; });
            var side = function (key, name) { return (by[key] || []).filter(function (o) { return o.name === name; })[0] || {}; };
            var hp = side('h2h', row.home_team).price, ap = side('h2h', row.away_team).price;
            var a = implied(ap), h = implied(hp);
            if (a == null || h == null) continue;
            var sp = side('spreads', row.home_team).point, tot = ((by.totals || [])[0] || {}).point;
            return {
                home_price: hp, away_price: ap, novig: h / (h + a),
                spread: isFinite(sp) && sp != null ? Number(sp) : null, total: isFinite(tot) && tot != null ? Number(tot) : null,
                captured_at: (by.h2h && books[i].last_update) || row.updated_at || null
            };
        }
        return null;
    }
    /** Games still to start whose clubs we know and whose price is recent. */
    function upcoming(rows, teams, now) {
        var seen = {};
        return (rows || []).map(function (row) {
            var find = function (name) { return teams.filter(function (t) { return norm(t.name) === norm(name); })[0]; };
            var start = Date.parse(row && row.commence_time), market = marketOf(row);
            var away = find(row && row.away_team), home = find(row && row.home_team);
            if (!row || !row.id || seen[row.id] || !market || !away || !home || away === home) return null;
            var age = now - Date.parse(market.captured_at);
            if (!(start > now + 5 * 60000) || start > now + WINDOW_MS || !(age <= FRESH_MS)) return null;
            seen[row.id] = 1;
            return { id: row.id, start: row.commence_time, away: away, home: home, market: market };
        }).filter(Boolean).sort(function (x, y) { return Date.parse(x.start) - Date.parse(y.start); });
    }
    /** Play one game with nothing from a sportsbook anywhere in its inputs. */
    function play(S, away, home, id) {
        var state = S.state, load = S.loadForBoard || function () { return Promise.resolve(); };
        return Promise.all([S.fetchTeamRoster(away), S.fetchTeamRoster(home), load(away, home)]).then(function () {
            var live = S.selectedLiveContext(away, home);
            var context = live ? Object.assign({}, live, { boardGame: null, odds: null }) : null;
            var keep = { activeLiveContext: state.activeLiveContext, liveInputs: state.liveInputs, dataMode: state.dataMode, simulationCount: state.simulationCount };
            state.activeLiveContext = context;
            state.simulationCount = 1;
            try {
                var r = S.simulate(away, home, context, 'board-' + id, false, 'clear', {
                    awayPitcher: S.pitcherOptionsFor(away, 'away', context)[0],
                    homePitcher: S.pitcherOptionsFor(home, 'home', context)[0],
                    wpSamples: SAMPLES
                });
                return { homeWin: Number(r.homeWin), margin: Number(r.homeRuns) - Number(r.awayRuns), total: Number(r.homeRuns) + Number(r.awayRuns) };
            } finally { Object.assign(state, keep); }
        });
    }
    /** The finished model numbers and the market, side by side, in the shared board's shape. */
    function rowFor(g, model) {
        var m = g.market;
        return {
            game_id: g.id, commence_time: g.start, locked: !model,
            away: { key: g.away.abbreviation, name: g.away.name, abbr: g.away.abbreviation },
            home: { key: g.home.abbreviation, name: g.home.name, abbr: g.home.abbreviation },
            model_line: model ? { margin: Math.round(model.margin * 10) / 10, total: Math.round(model.total * 10) / 10 } : null,
            betting: {
                market: { captured_at: m.captured_at, game_id: g.id, commence_time: g.start },
                moneyline: { sim_home_win_prob: model ? model.homeWin : null, book_home_price: m.home_price, book_away_price: m.away_price, book_novig_home_prob: m.novig },
                spread: { home_line: m.spread }, total: { line: m.total }
            }
        };
    }
    function buildSlate(S, games, pro) {
        var out = [], chain = Promise.resolve();
        games.forEach(function (g, i) {
            chain = chain.then(function () {
                if (!pro && i >= FREE_GAMES) { out.push(rowFor(g, null)); return null; }
                // A breath between games keeps the page answering taps.
                return new Promise(function (ok) { setTimeout(ok, 30); })
                    .then(function () { return play(S, g.away, g.home, g.id); })
                    .then(function (m) { if (isFinite(m.homeWin) && isFinite(m.margin) && isFinite(m.total)) out.push(rowFor(g, m)); }, function () { /* one club without a roster never hides the others */ });
            });
        });
        return chain.then(function () { return { sport: 'mlb', generated_at: new Date().toISOString(), free_games: FREE_GAMES, pro: pro, games: out }; });
    }
    function json(url, headers) {
        return fetch(url, { headers: headers || {}, cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)); });
    }
    function isPro() {
        var token = null;
        try { token = root.api && root.api.token; } catch (e) { token = null; }
        if (!token) return Promise.resolve(false);
        return json(apiBase() + '/simulator-runs/status?sim=mlb', { Authorization: 'Bearer ' + token }).then(function (s) { return !!s && s.unlimited === true; }, function () { return false; });
    }
    function note(host, text, retry) {
        host.textContent = '';
        var B = root.TMRSimBettor; if (B && B.injectCss) B.injectCss();
        var box = document.createElement('section'); box.className = 'tmr-bet tb-status'; box.setAttribute('role', 'status');
        var h = document.createElement('h3'); h.textContent = 'Model Projection vs. Market'; box.appendChild(h);
        var p = document.createElement('p'); p.className = 'tb-note'; p.textContent = text; box.appendChild(p);
        if (retry) {
            var b = document.createElement('button'); b.type = 'button'; b.className = 'tb-more'; b.textContent = 'Refresh upcoming games';
            b.addEventListener('click', retry, { once: true }); box.appendChild(b);
        }
        host.appendChild(box);
    }
    function choose(g) {
        var S = root.TMRMlbSimulator, cur = document.getElementById('currentModeButton');
        if (cur && !cur.classList.contains('active')) cur.click();
        [['awayTeamSelect', g.away.name], ['homeTeamSelect', g.home.name]].forEach(function (pair) {
            var sel = document.getElementById(pair[0]);
            var opt = sel && Array.prototype.filter.call(sel.options, function (o) { return norm(o.textContent) === norm(pair[1]); })[0];
            if (opt) { sel.value = opt.value; sel.dispatchEvent(new Event('change', { bubbles: true })); }
        });
        var ws = document.querySelector('.sim-workspace'); if (S && ws) ws.scrollIntoView({ block: 'start' });
    }
    var timer = null;
    function mount() {
        var host = document.getElementById('slateBoard');
        if (!host || host.getAttribute('data-sport') !== 'mlb') return Promise.resolve();
        clearTimeout(timer);
        var S = root.TMRMlbSimulator, B = root.TMRSimBettor;
        if (!S || !B) return Promise.resolve();
        return json(apiBase() + '/games/board/baseball_mlb').then(function (d) {
            var list = Array.isArray(d) ? d : (d && d.games) || [];
            var games = upcoming(list, S.state.teams.current || [], Date.now());
            if (!games.length) {
                note(host, list.length ? 'No upcoming MLB game has a current price to compare yet. You can still simulate any matchup.'
                    : 'No MLB games are on the board right now. When games are scheduled, the model projection for each one appears here beside the market. You can still simulate any matchup.');
                return null;
            }
            note(host, 'Simulating the upcoming games…');
            return isPro().then(function (pro) { return Promise.resolve(S.state.liveContextPromise).catch(function () {}).then(function () { return buildSlate(S, games, pro); }); }).then(function (data) {
                if (!data.games.length) return note(host, 'The upcoming games could not be simulated just now.', mount);
                B.injectCss();
                var board = B.boardTable('mlb', data);
                board.addEventListener('click', function (e) {
                    var a = e.target.closest && e.target.closest('td:first-child a,.tb-ghead a'); if (!a) return;
                    var hit = data.games.filter(function (g) { return a.textContent === g.away.abbr + ' @ ' + g.home.abbr; })[0];
                    if (hit) { e.preventDefault(); choose(hit); }
                });
                host.textContent = ''; host.appendChild(board);
                // Prices older than ten minutes are not shown as current.
                timer = setTimeout(mount, FRESH_MS);
                return null;
            });
        }).catch(function () { note(host, 'The price comparison is unavailable. You can still simulate any matchup.', mount); });
    }
    root.TMRMlbSlateBoard = { marketOf: marketOf, upcoming: upcoming, play: play, rowFor: rowFor, buildSlate: buildSlate, mount: mount, FREE_GAMES: FREE_GAMES };
    if (typeof document === 'undefined') return;
    var start = function () { (root.requestIdleCallback || function (f) { setTimeout(f, 800); })(mount); };
    if (document.readyState === 'complete') start(); else root.addEventListener('load', start);
}(typeof window !== 'undefined' ? window : globalThis));
