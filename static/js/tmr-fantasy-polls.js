/* Fantasy polls: many multiple choice questions on one card, each choice worth its own points.
 * Two screens on /polls/: the builder inside the Create a Poll window, and the poll itself.
 * Questions, points and grading all come from the API (services/fantasyPolls.js). Uses the page's own helpers. */
(function () {
    'use strict';
    var CAPTAIN = 200;            // user_answer.confidence_level on the question that pays double
    var MIN = 3, MAX = 25;
    var GROUPS = {
        nfl: [['QB', 'Quarterbacks'], ['RB', 'Running backs'], ['WR', 'Receivers'], ['K', 'Kickers'], ['TEAM', 'Teams and spreads'], ['VS', 'Player vs player']],
        nba: [['PTS', 'Points'], ['REB', 'Rebounds'], ['AST', 'Assists'], ['3PT', 'Threes'], ['TEAM', 'Teams and spreads'], ['VS', 'Player vs player']]
    };
    var esc = function (v) { return escHtml(v == null ? '' : String(v)); };
    var by = function (id) { return document.getElementById(id); };
    var num = function (n) { return Number(n || 0).toLocaleString('en-US'); };
    var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many); };

    /* ---------- pictures ---------- */
    function logo(league, abbr, cls) {
        if (!abbr) return '';
        return '<img class="fp-logo ' + (cls || '') + '" loading="lazy" alt="" src="https://a.espncdn.com/i/teamlogos/' + (league === 'nba' ? 'nba' : 'nfl') +
            '/500/' + esc(String(abbr).toLowerCase()) + '.png" onerror="this.style.visibility=\'hidden\'">';
    }
    function head(league, id, abbr, cls) {
        if (!id) return logo(league, abbr, cls);
        var lg = league === 'nba' ? 'nba' : 'nfl';
        return '<img class="fp-head ' + (cls || '') + '" loading="lazy" alt="" src="https://a.espncdn.com/i/headshots/' + lg + '/players/full/' + esc(id) +
            '.png" onerror="this.onerror=null;this.className=\'fp-logo ' + (cls || '') + '\';this.src=\'https://a.espncdn.com/i/teamlogos/' + lg + '/500/' + esc(String(abbr || '').toLowerCase()) + '.png\'">';
    }
    function kick(at) {
        var d = new Date(at);
        return isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
    }
    function subject(d) {
        if (d && d.player) return head(d.league, d.player.id, d.player.abbr, 'big');
        if (d && d.team) return logo(d.league, d.team.abbr, 'big');
        var g = d && d.games && d.games[0];
        return g && d.games.length === 1 ? '<span class="fp-pair">' + logo(d.league, g.away.abbr) + logo(d.league, g.home.abbr) + '</span>'
            : '<span class="fp-ic"><i class="fas fa-' + esc((d && d.icon) || 'chart-simple') + '" aria-hidden="true"></i></span>';
    }
    function where(d) {
        var g = (d && d.games) || [];
        if (g.length === 1) return g[0].away.abbr + ' at ' + g[0].home.abbr + ' · ' + kick(g[0].kickoff);
        return g.length ? g.length + ' games · first ' + kick(g[0].kickoff) : '';
    }
    function choicePic(d, o) {
        var s = o && o.show;
        if (!s) return '';
        return s.player ? head(d.league, s.player, s.abbr, 'small') : logo(d.league, s.abbr, 'small');
    }

    /* ---------- the builder ---------- */
    var b = null;
    function open(league) {
        if (!isLoggedIn()) { window.location.href = '/login/'; return; }
        by('createPollModal').classList.add('is-open');
        ['createTypeStep', 'createFormStep', 'createPreviewStep'].forEach(function (id) { by(id).style.display = 'none'; });
        by('createFantasyStep').style.display = '';
        by('createPollModal').classList.add('is-fantasy');
        by('createPollHeading').textContent = 'Create a Fantasy Poll';
        b = { league: league || 'nfl', menus: {}, picked: [], tab: 'mine', group: '', event: '', find: '', mix: 0, title: '', show: 30, busy: false };
        load();
    }
    function hide() {
        by('createFantasyStep').style.display = 'none';
        by('createPollModal').classList.remove('is-fantasy');
    }
    async function load() {
        var mine = b, league = b.league;
        if (!b.menus[league]) {
            draw('<div class="tmr-loading"><i class="fas fa-circle-notch fa-spin" aria-hidden="true"></i> Loading questions…</div>');
            try { mine.menus[league] = await api.request('/polls/fantasy/menu?league=' + league); }
            catch (e) { mine.menus[league] = null; }
            if (mine !== b || league !== b.league) return;
        }
        if (menu() && !b.picked.length) shuffle(); else draw();
    }
    function menu() { return b.menus[b.league]; }
    function item(key) { return ((menu() || {}).items || []).find(function (i) { return i.key === key; }); }
    function shuffle() {
        var mixes = menu().mixes || [];
        if (mixes.length) { b.picked = mixes[b.mix % mixes.length].slice(); b.mix++; }
        b.tab = b.picked.length ? 'mine' : 'all';
        draw();
    }
    function matches() {
        var q = b.find.trim().toLowerCase();
        return menu().items.filter(function (i) {
            if (b.group && i.group !== b.group) return false;
            if (b.event && i.events.map(String).indexOf(b.event) < 0) return false;
            if (!q) return true;
            var g = i.display.games || [];
            return (i.title + ' ' + i.display.type + ' ' + g.map(function (x) { return x.away.abbr + ' ' + x.home.abbr; }).join(' ') + ' ' +
                i.options.map(function (o) { return o.text; }).join(' ')).toLowerCase().indexOf(q) >= 0;
        });
    }
    function row(i) {
        var on = b.picked.indexOf(i.key) >= 0;
        return '<div class="fp-item' + (on ? ' on' : '') + '">' + subject(i.display) + '<div class="fp-itemtext"><small>' + esc(i.display.type) + ' · ' + esc(where(i.display)) + '</small>' +
            '<b>' + esc(i.title) + '</b><p>' + i.options.map(function (o) { return '<span>' + esc(o.text) + ' <i>' + o.pts + '</i></span>'; }).join('') + '</p></div>' +
            '<button type="button" class="fp-toggle" data-fp="' + (on ? 'drop' : 'add') + '" data-key="' + esc(i.key) + '" aria-label="' + (on ? 'Remove' : 'Add') + ': ' + esc(i.title) + '">' + (on ? 'Remove' : 'Add') + '</button></div>';
    }
    function listHtml() {
        var found = matches();
        return (found.length ? found.slice(0, b.show).map(row).join('') : '<p class="fp-none">No questions match. Try another player, team or game.</p>') +
            (found.length > b.show ? '<button type="button" class="fp-more" data-fp="more">Show more questions</button>' : '');
    }
    function draw(message) {
        var host = by('createFantasyStep');
        if (!host || !b) return;
        var m = menu();
        var top = '<div class="fp-leagues" role="group" aria-label="League">' + ['nfl', 'nba'].map(function (l) {
            return '<button type="button" data-fp="league" data-league="' + l + '" aria-pressed="' + (b.league === l) + '">' + l.toUpperCase() + '</button>';
        }).join('') + '</div>';
        if (message || !m || !m.items.length) {
            host.innerHTML = top + (message || '<p class="fp-none">No ' + b.league.toUpperCase() + ' questions are open right now. Try the other league.</p>');
            return;
        }
        var mine = b.picked.map(item).filter(Boolean), n = mine.length;
        var body;
        if (b.tab === 'mine') {
            body = '<div class="fp-bar"><p>Harder answers pay more points. Players choose one captain question that pays double.</p><button type="button" class="fp-mix" data-fp="mix"><i class="fas fa-shuffle" aria-hidden="true"></i> New mix</button></div>' +
                '<div class="fp-list">' + (n ? mine.map(row).join('') : '<p class="fp-none">Nothing here yet. Tap New mix, or add your own questions.</p>') + '</div>';
        } else {
            body = '<div class="fp-find"><input type="search" id="fpFind" placeholder="Find a player or team" aria-label="Find a player or team" value="' + esc(b.find) + '">' +
                '<select id="fpGame" aria-label="Game"><option value="">All games</option>' + m.games.map(function (g) {
                    return '<option value="' + esc(g.event_id) + '"' + (b.event === String(g.event_id) ? ' selected' : '') + '>' + esc(g.away.abbr + ' at ' + g.home.abbr + ' · ' + kick(g.kickoff)) + '</option>';
                }).join('') + '</select></div>' +
                '<div class="fp-chips"><button type="button" data-fp="group" data-group="" aria-pressed="' + !b.group + '">All</button>' + GROUPS[b.league].map(function (g) {
                    return '<button type="button" data-fp="group" data-group="' + g[0] + '" aria-pressed="' + (b.group === g[0]) + '">' + g[1] + '</button>';
                }).join('') + '</div><div class="fp-list" id="fpList">' + listHtml() + '</div>';
        }
        var old = host.querySelector('.fp-list'), at = old && old.dataset.tab === b.tab ? old.scrollTop : 0;
        host.innerHTML = top + '<div class="fp-tabs"><button type="button" data-fp="tab" data-tab="mine" aria-pressed="' + (b.tab === 'mine') + '">Your card (' + n + ')</button>' +
            '<button type="button" data-fp="tab" data-tab="all" aria-pressed="' + (b.tab === 'all') + '">Add questions</button></div>' + body +
            '<div class="fp-foot"><div class="tmr-modal-error" id="fpError" role="alert"></div><input type="text" id="fpTitle" maxlength="120" placeholder="Name your poll (optional)" aria-label="Poll name" value="' + esc(b.title) + '">' +
            '<button type="button" class="tmr-btn tmr-btn-primary" data-fp="publish"' + (n < MIN || b.busy ? ' disabled' : '') + '>' +
            (b.busy ? 'Publishing…' : n < MIN ? 'Add ' + (MIN - n) + ' more' : 'Publish ' + n + ' questions') + '</button></div>';
        var list = host.querySelector('.fp-list');
        list.dataset.tab = b.tab; list.scrollTop = at;
    }
    async function publish() {
        if (b.busy) return;
        var mine = b, title = b.title.trim();
        var problem = title && title.length < 5 ? 'Use at least 5 characters for the name, or leave it empty.' : '';
        if (!problem) {
            b.busy = true; draw();
            try {
                var made = await api.request('/polls/fantasy', { method: 'POST', body: { league: b.league, title: title || undefined, keys: b.picked } });
                if (mine === b) closeCreatePollModal();
                showToast('Your fantasy poll is live. Make your picks.', 'success');
                loadSection();
                openPoll(made.id);
                return;
            } catch (e) {
                problem = (e && e.message) || 'Could not publish. Please try again.';
            }
            if (mine !== b) return;
            b.busy = false;
            // A game may have started while the card was open: take a fresh list and drop what closed.
            try { b.menus[b.league] = await api.request('/polls/fantasy/menu?league=' + b.league); } catch (e) { /* keep the old list */ }
            if (mine !== b) return;
            b.picked = b.picked.filter(item);
            draw();
        }
        var box = by('fpError');
        if (box) { box.textContent = problem; box.classList.add('is-shown'); }
    }

    /* ---------- the poll ---------- */
    var captain = null;
    function answerOf(q) { return q.user_answer || null; }
    function closed(q) { return q.graded || String(q.status) === 'resolved' || (q.voting_deadline && new Date(q.voting_deadline).getTime() <= Date.now()); }
    function captainOf(g) {
        var c = g.questions.find(function (q) { return answerOf(q) && Number(answerOf(q).confidence_level) === CAPTAIN; });
        return c ? Number(c.id) : null;
    }
    function questionHtml(q, i, can) {
        var d = q.display || {}, ua = answerOf(q), shut = closed(q) || !can, chose = ua && ua.option_id != null ? Number(ua.option_id) : null;
        var voided = String(q.status) === 'resolved' && !q.graded, cap = captain === Number(q.id), closest = q.scoring_mode === 'closest';
        var note = voided ? '<span class="fp-tag">No result, no points</span>' : q.graded ? '<span class="fp-tag done">Final</span>' : closed(q) ? '<span class="fp-tag">Locked</span>' : '';
        var body;
        if (closest) {
            var guess = ua && ua.numeric_value != null ? Number(ua.numeric_value) : null;
            body = shut ? '<p class="fp-guess">' + (guess != null ? 'Your number: <b>' + guess + '</b>' : 'Closest number wins the tie.') + (q.graded && q.numeric_target != null ? ' · Result: <b>' + Number(q.numeric_target) + '</b>' : '') + '</p>'
                : '<input type="number" inputmode="numeric" step="1" min="0" class="tmr-q-numinput fp-number" data-qid="' + q.id + '" aria-label="' + esc(q.title) + '" placeholder="Your number"' + (guess != null ? ' value="' + guess + '"' : '') + '>';
        } else {
            var votes = q.total_votes || 0, right = (q.options || []).findIndex(function (o) { return truthy(o.is_correct); });
            body = '<div class="fp-opts' + ((q.options || []).some(function (o) { return o.text ? o.text.length > 26 : String(o.option_text).length > 26; }) ? ' wide' : '') + '">' + (q.options || []).map(function (o, n) {
                var mine = chose === Number(o.id), won = q.graded && n === right, near = q.graded && mine && !won && Number(ua.points_earned) > 0;
                var share = votes ? Math.round((parseInt(o.vote_count, 10) || 0) / votes * 100) : 0;
                var inner = choicePic(d, o) + '<span class="fp-name">' + esc(o.option_text) + '</span>';
                if (!shut) return '<label class="fp-opt' + (mine ? ' on' : '') + '"><input type="radio" name="q_' + q.id + '" value="' + o.id + '" data-pts="' + (o.pts || 0) + '"' + (mine ? ' checked' : '') + '>' + inner + '<span class="fp-pts">' + (o.pts || 0) + '</span></label>';
                return '<div class="fp-opt shut' + (mine ? ' on' : '') + (won ? ' won' : '') + (near ? ' near' : '') + '">' + inner +
                    (won ? '<span class="fp-tag done">Correct</span>' : near ? '<span class="fp-tag gold">Close</span>' : mine ? '<span class="fp-tag you">You</span>' : '') +
                    '<span class="fp-pts">' + (closed(q) && votes ? share + '%' : (o.pts || 0)) + '</span></div>';
            }).join('') + '</div>';
        }
        var earned = q.graded && ua && ua.points_earned != null && !closest ? '<span class="fp-earned' + (Number(ua.points_earned) > 0 ? ' up' : '') + '">+' + num(ua.points_earned) + '</span>' : '';
        var star = closest ? '' : !shut ? '<button type="button" class="fp-cap" data-fp="captain" data-qid="' + q.id + '" aria-pressed="' + cap + '"><i class="fas fa-star" aria-hidden="true"></i> ' + (cap ? 'Captain, pays double' : 'Make captain') + '</button>'
            : cap ? '<span class="fp-cap" data-on><i class="fas fa-star" aria-hidden="true"></i> Captain, pays double</span>' : '';
        return '<section class="tmr-q fp-q' + (cap ? ' is-cap' : '') + '" data-q="' + q.id + '"><div class="fp-qtop">' + subject(d) + '<div><small>' + esc(closest ? 'Tiebreaker' : d.type) + ' · ' + esc(where(d)) + '</small><h4>' + (i + 1) + '. ' + esc(q.title) + '</h4></div>' + (earned || note) + '</div>' +
            body + (star || (q.near_miss && !q.graded) ? '<div class="fp-qfoot">' + (q.near_miss && !q.graded ? '<span>One range off still earns 30%</span>' : '<span></span>') + star + '</div>' : '') + '</section>';
    }
    function boardHtml(g, state) {
        var rows = g.leaderboard || [];
        if (!rows.length) return '';
        var list = state === 'final' ? rows : rows.slice(0, 10);
        return '<aside class="tmr-leaders"><div class="tmr-leaders-head"><h3><i class="fas fa-ranking-star"></i> ' + (state === 'awaiting' ? 'Entries' : 'Leaders') + '</h3><span>' +
            (state === 'final' ? 'Final standings' : plural(rows.length, 'player', 'players')) + '</span></div><ul class="tmr-leaders-list">' + list.map(function (l) {
                var pts = state === 'awaiting' ? null : state === 'final' ? l.final_points : l.live_points;
                var sub = state === 'awaiting' ? plural(l.questions_answered || 0, 'pick', 'picks') + ' in'
                    : state === 'partial' ? l.correct_answers + ' correct so far'
                    : [l.correct_count + '/' + l.questions_resolved + ' correct', l.placement_bonus ? '+' + l.placement_bonus + ' place' : '', l.perfect_bonus ? '+' + l.perfect_bonus + ' perfect card' : ''].filter(Boolean).join(' · ');
                return '<li class="tmr-leader"><span class="tmr-leader-rank">' + (state === 'awaiting' ? '' : l.rank || '') + '</span><span><span class="tmr-leader-name"><a href="/profile/?user=' + encodeURIComponent(l.username) + '">' + esc(l.username) + '</a></span>' +
                    '<span class="tmr-leader-sub">' + esc(sub) + '</span></span>' + (pts == null ? '<span></span>' : '<span class="tmr-leader-pts">' + num(pts) + '</span>') + '</li>';
            }).join('') + '</ul></aside>';
    }
    function render(g) {
        var p = g.parent, qs = g.questions || [], user = isLoggedIn(), over = p.status === 'resolved', off = p.status === 'canceled' || p.status === 'cancelled';
        var state = over ? 'final' : qs.some(function (q) { return q.graded; }) ? 'partial' : 'awaiting';
        var openQs = over || off ? [] : qs.filter(function (q) { return !closed(q); });
        captain = captainOf(g);
        var asked = qs.filter(function (q) { return q.scoring_mode !== 'closest'; });
        var had = qs.some(answerOf), started = openQs.length < qs.length;
        var mine = user && p.username && String(p.username).toLowerCase() === String(currentUsername() || '').toLowerCase();
        var stuck = qs.filter(function (q) { return !q.graded && q.pending_reason && q.pending_reason.needs_attention; }).length;
        var board = boardHtml(g, state);
        var nextLock = openQs.map(function (q) { return q.voting_deadline; }).filter(Boolean).sort()[0];
        var action = !openQs.length ? '' : !user ? '<div class="tmr-game-submit-row is-sticky fp-submit"><span class="fp-total">Every choice shows its points</span><a class="tmr-poll-vote-btn" href="/login/">Log in to play</a></div>'
            : '<div class="tmr-game-submit-row is-sticky fp-submit"><span class="fp-total" id="fpTotal" aria-live="polite"></span><button class="tmr-poll-vote-btn" type="button" id="gameSubmitBtn" data-fp="submit">' + (had ? 'Update picks' : 'Lock in picks') + '</button></div>';
        by('pollDetail').innerHTML = '<div class="tmr-game fp-game' + (board ? '' : ' is-solo') + '"><div class="tmr-game-main"><div class="tmr-game-head"><div><div class="tmr-game-title">' + esc(p.title) + '</div>' +
            '<div class="tmr-game-sub">By <strong data-tmr-username="' + esc(p.username) + '">' + esc(p.username) + '</strong> · ' + plural(asked.length, 'question', 'questions') + (asked.length < qs.length ? ' and a tiebreaker' : '') + (nextLock ? ' · Next lock ' + esc(kick(nextLock)) : '') + '</div></div>' +
            '<span class="tmr-poll-status ' + (over || off ? 'closed' : openQs.length ? 'active' : 'expired') + '">' + (off ? 'Cancelled' : over ? 'Final' : openQs.length ? 'Open' : 'Locked') + '</span></div>' +
            (stuck ? '<div class="tmr-empty-msg fp-stuck"><strong>Grading delayed</strong> on ' + plural(stuck, 'question', 'questions') + '.</div>' : '') +
            '<ul class="fp-rules"><li><b>50 to 300</b> points per choice. Harder answers pay more.</li><li><b>Double</b> on your captain question.</li><li><b>30%</b> when you land one range off.</li><li><b>+25%</b> for a perfect card.</li></ul>' +
            '<div id="gameQuestions">' + qs.map(function (q, i) { return questionHtml(q, i, user && !over && !off); }).join('') + '</div>' + action +
            (mine && !over && !off && !started ? '<p class="fp-owner"><button type="button" data-fp="cancel">Cancel this poll</button></p>' : '') +
            discussionShellHtml(p.id) + '</div>' + board + '</div>';
        total();
        mountDiscussion(p.id);
    }
    function total() {
        var out = by('fpTotal');
        if (!out) return;
        var g = window.TMRFantasyGame(), done = 0, most = 0, openCount = 0;
        g.questions.forEach(function (q) {
            var card = document.querySelector('.fp-q[data-q="' + q.id + '"]');
            var pick = card && card.querySelector('input[type=radio]:checked'), n = card && card.querySelector('.fp-number');
            if (closed(q)) return;
            openCount++;
            if (n) { if (n.value.trim() !== '') done++; return; }
            if (pick) { done++; most += Number(pick.dataset.pts) * (captain === Number(q.id) ? 2 : 1); }
        });
        out.innerHTML = '<b>' + done + ' of ' + openCount + '</b> answered' + (most ? ' · up to <b>' + num(most) + '</b> pts' : '') + (captain ? '' : ' · <span class="fp-hint">choose a captain</span>');
    }
    function paintCaptain() {
        document.querySelectorAll('.fp-q').forEach(function (card) {
            var on = captain === Number(card.dataset.q), star = card.querySelector('button.fp-cap');
            card.classList.toggle('is-cap', on);
            if (star) { star.setAttribute('aria-pressed', on); star.innerHTML = '<i class="fas fa-star" aria-hidden="true"></i> ' + (on ? 'Captain, pays double' : 'Make captain'); }
        });
        total();
    }
    async function submit(button) {
        var g = window.TMRFantasyGame(), id = g.parent.id;
        var answers = collectGameAnswers().map(function (a) { return a.numeric_value != null ? { question_id: a.question_id, numeric_value: a.numeric_value } : { question_id: a.question_id, option_id: a.option_id }; });
        if (!answers.length) { showToast('Answer at least one question first.', 'error'); return; }
        var body = { answers: answers }, held = g.questions.find(function (q) { return Number(q.id) === captain; });
        if (held && !closed(held)) {
            if (!answers.some(function (a) { return Number(a.question_id) === captain; })) { showToast('Answer your captain question, or pick another captain.', 'error'); return; }
            body.captain = captain;
        }
        var label = button.textContent;
        button.disabled = true; button.textContent = 'Saving…';
        try {
            var res = await api.request('/polls/' + id + '/game/vote', { method: 'POST', body: body });
            var late = Array.isArray(res.locked) ? res.locked.length : Number(res.locked) || 0;
            showToast(late ? 'Saved. ' + plural(late, 'question', 'questions') + ' had already locked.' : 'Your picks are in. You can change each one until its game starts.', 'success');
            if (window.TMRFantasyGame(res.game, id)) render(res.game);
            loadSection();
        } catch (e) {
            showToast((e && e.message) || 'Could not save your picks. Please try again.', 'error');
            button.disabled = false; button.textContent = label;
        }
    }
    async function cancel(button) {
        if (button.dataset.sure !== '1') { button.dataset.sure = '1'; button.textContent = 'Tap again to cancel it for everyone'; return; }
        button.disabled = true;
        var id = window.TMRFantasyGame().parent.id;
        try { await api.request('/polls/' + id + '/cancel', { method: 'PUT', body: {} }); showToast('Poll cancelled.', 'success'); closePollDetail(); loadSection(); }
        catch (e) { showToast((e && e.message) || 'Could not cancel this poll.', 'error'); button.disabled = false; }
    }

    /* ---------- taps ---------- */
    document.addEventListener('click', function (e) {
        var t = e.target.closest && e.target.closest('[data-fp]');
        if (!t) return;
        var d = t.dataset;
        if (d.fp === 'captain') { captain = captain === Number(d.qid) ? null : Number(d.qid); if (captain === null && captainOf(window.TMRFantasyGame())) { captain = Number(d.qid); showToast('Pick another question to move your captain.'); } paintCaptain(); return; }
        if (d.fp === 'submit') { submit(t); return; }
        if (d.fp === 'cancel') { cancel(t); return; }
        if (!b || b.busy) return;
        if (d.fp === 'league') { if (b.league !== d.league) { b.league = d.league; b.picked = []; b.group = b.event = b.find = ''; b.show = 30; load(); } }
        else if (d.fp === 'tab') { b.tab = d.tab; draw(); }
        else if (d.fp === 'mix') shuffle();
        else if (d.fp === 'group') { b.group = d.group; b.show = 30; by('fpList').scrollTop = 0; draw(); by('fpList').scrollTop = 0; }
        else if (d.fp === 'more') { b.show += 30; by('fpList').innerHTML = listHtml(); }
        else if (d.fp === 'add') { if (b.picked.length >= MAX) showToast('A card holds up to ' + MAX + ' questions.', 'error'); else { b.picked.push(d.key); draw(); } }
        else if (d.fp === 'drop') { b.picked = b.picked.filter(function (k) { return k !== d.key; }); draw(); }
        else if (d.fp === 'publish') publish();
    });
    document.addEventListener('input', function (e) {
        if (b && e.target.id === 'fpFind') { b.find = e.target.value; b.show = 30; by('fpList').innerHTML = listHtml(); }
        else if (b && e.target.id === 'fpTitle') b.title = e.target.value;
        else if (e.target.classList && e.target.classList.contains('fp-number')) total();
    });
    document.addEventListener('change', function (e) {
        if (b && e.target.id === 'fpGame') { b.event = e.target.value; b.show = 30; by('fpList').innerHTML = listHtml(); }
        else if (e.target.matches && e.target.matches('.fp-opt input[type=radio]')) {
            e.target.closest('.fp-opts').querySelectorAll('.fp-opt').forEach(function (o) { o.classList.toggle('on', o.contains(e.target)); });
            total();
        }
    });

    window.TMRFantasy = { open: open, hide: hide, render: render };
})();
