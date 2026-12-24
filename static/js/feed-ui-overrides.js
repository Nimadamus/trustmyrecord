/* Feed UI override: render real backend activity as compact social timeline cards. */
function feedId(value) {
    return String(value == null ? '' : value).replace(/[^a-zA-Z0-9_-]/g, '_');
}

function jsArg(value) {
    return "'" + String(value == null ? '' : value).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
}

function getDisplayName(item) {
    return item.display_name || item.displayName || item.creator_display_name || item.user_display_name || item.username || item.creator_username || 'User';
}

function getUsername(item) {
    return item.username || item.creator_username || item.user_username || item.handle || '';
}

const TMR_GENERATED_USER_RE = /^(qa_|test|audit|tmrverify|tmrtest|tmrcheck|tmrflow|tmrhangout|tmrlogin|tmrfast|tmrnhl|tmrlive|tmrpick|tmrprobe|tmrtokens|tmr_ui_|tmr_probe_|nhlverify|flowverify|cleanprobe|freshcool|freshafter|sportsbook_|user_|probe|signup_test|smoke_|playwright|cypress|demo)|(^|[_-])(test|demo|mock|seed|sample|fixture|dummy|placeholder|synthetic|fake)([_-]|[0-9]|$)/i;

function isRealPublicFeedUser(item) {
    const username = String(getUsername(item) || '').trim();
    const display = String(getDisplayName(item) || '').trim();
    if (username && TMR_GENERATED_USER_RE.test(username)) return false;
    if (display && TMR_GENERATED_USER_RE.test(display)) return false;
    return true;
}

function getAvatarHtml(item, className) {
    const display = getDisplayName(item);
    const src = item.avatar_url || item.avatar || item.profile_image || item.profile_image_url || item.user_avatar_url;
    if (src) {
        return '<div class="' + className + '"><img src="' + esc(src) + '" alt="' + esc(display) + ' avatar" loading="lazy"></div>';
    }
    /* NO_LETTER_FLASH_20260907: no picture is the resolver route, not an initial.
       It answers the upload, else the favourite-team club mark, else the neutral
       silhouette - the same face the member wears everywhere else. */
    return '<div class="' + className + '"><img src="' + esc((((window.CONFIG && window.CONFIG.api && window.CONFIG.api.baseUrl) || 'https://api.trustmyrecord.com/api') + '/users/' + encodeURIComponent((item.username || display) || '') + '/avatar?s=96')) + '" alt="' + esc(display) + ' avatar" loading="lazy"></div>';
}

/* LIFETIME record only. Every field read here is attached by the backend from
   services/canonicalUserStats.js -- the same module the profile page reads --
   so a card's record is the profile's record by construction.

   Never read a per-batch field here. `batch_net_units` is the units from ONE
   day's grading run; rendering it on this line is what produced
   "Current overall record: 326-284-8, +3.02u" against a profile showing
   +13.07u on 2026-08-16. */
function getRecordText(item) {
    const wins = item.record_wins ?? item.wins ?? item.user_wins;
    const losses = item.record_losses ?? item.losses ?? item.user_losses;
    const pushes = item.record_pushes ?? item.pushes ?? item.user_pushes;
    const units = item.net_units ?? item.user_net_units;
    const winRate = item.win_rate ?? item.user_win_rate;
    if (wins != null || losses != null || pushes != null) {
        const record = pushes != null && Number(pushes) > 0 ? [wins || 0, losses || 0, pushes || 0].join('-') : [wins || 0, losses || 0].join('-');
        const parts = [record];
        /* Units and win rate are omitted rather than defaulted to 0 when the
           payload does not carry them -- a fabricated "+0.00u" beside a real
           record is exactly the kind of quiet disagreement this fix removes. */
        if (units != null) {
            const unitsNum = Number(units);
            parts.push((unitsNum >= 0 ? '+' : '') + unitsNum.toFixed(2) + 'u');
        }
        if (winRate != null) parts.push(Number(winRate).toFixed(1) + '%');
        return parts.join(', ');
    }
    return 'public record pending';
}

// Builds a privacy-safe aggregate breakdown of a graded-pick batch.
// Distinguishes picks PROCESSED from picks that COUNT toward the win/loss record
// (pushes, voids, and cancellations are processed but record-neutral). Never
// exposes individual pick details. Returns '' when batch outcome data is absent
// or incoherent (e.g. cumulative vs. batch scope mismatch).
/* STATS_DRILLDOWN_SITEWIDE_20260927: the poster's lifetime record is the
   canonical profile record, so it opens drilldown category "record" for that
   member, checked against the exact fields the line printed. */
function recordDrillAttrs(item, context) {
    const username = getUsername(item);
    const wins = item.record_wins ?? item.wins ?? item.user_wins;
    const losses = item.record_losses ?? item.losses ?? item.user_losses;
    const pushes = item.record_pushes ?? item.pushes ?? item.user_pushes;
    if (!username || (wins == null && losses == null && pushes == null)) return '';
    if (!(Number(wins || 0) + Number(losses || 0) + Number(pushes || 0))) return '';
    const units = item.net_units ?? item.user_net_units;
    const expect = '|' + [wins || 0, losses || 0, pushes || 0].join('-') + '|' + (units != null ? Number(units).toFixed(2) : '');
    return ' data-drill-category="record" data-drill-bucket="" data-drill-user="' + esc(username) + '"' +
        ' data-drill-label="' + esc(username) + ' lifetime record" data-drill-context="' + esc(context) + '"' +
        ' data-drill-expect="' + esc(expect) + '" role="button" tabindex="0" title="View the picks behind this record"';
}

function getGradedBreakdownText(item) {
    const processed = Number(item.pick_count || item.count || 0);
    const wins = Number(item.wins_count || 0);
    const losses = Number(item.losses_count || 0);
    const pushes = Number(item.pushes_count || 0);
    const voids = Number(item.voids_count || 0);
    const counted = wins + losses + pushes + voids;
    // Only render when batch counts are present and consistent with the processed total.
    if (counted === 0 || counted > processed) return '';
    const parts = [];
    if (wins > 0) parts.push(wins + (wins === 1 ? ' win' : ' wins'));
    if (losses > 0) parts.push(losses + (losses === 1 ? ' loss' : ' losses'));
    const neutral = pushes + voids;
    if (neutral > 0) parts.push(neutral + ' push/void/ineligible');
    const unresolved = processed - counted;
    if (unresolved > 0) parts.push(unresolved + ' pending');
    if (!parts.length) return '';
    return processed + ' pick' + (processed === 1 ? '' : 's') + ' processed: ' + parts.join(', ');
}

function getSportOrTeam(item) {
    const sport = formatSport(item.sport || item.sport_key || item.league || item.primary_sport);
    return esc(sport || 'Verified record');
}

function renderFeedHeader(item, actionHtml) {
    const username = getUsername(item);
    const display = getDisplayName(item);
    const profile = username ? '/profile/?user=' + encodeURIComponent(username) : '/handicappers/';
    return '<div class="fi-header">' +
        getAvatarHtml(item, 'fi-avatar') +
        '<div class="fi-meta">' +
            '<div class="fi-top-row">' +
                '<span class="fi-name"><a href="' + profile + '">' + esc(display) + '</a></span>' +
                (username ? '<span class="fi-handle">@' + esc(username) + '</span>' : '') +
                '<span class="fi-dot">&bull;</span>' +
                '<span class="fi-time">' + esc(timeAgo(item.created_at || item.locked_at || item.graded_at || item.updated_at)) + '</span>' +
            '</div>' +
            '<div class="fi-user-subline">' +
                '<span class="fi-sport">' + getSportOrTeam(item) + '</span>' +
                '<span class="fi-dot">&bull;</span>' +
                '<span class="fi-record"' + recordDrillAttrs(item, 'TMR Activity') + '>Record: ' + esc(getRecordText(item)) + '</span>' +
            '</div>' +
        '</div>' +
    '</div>' +
    '<div class="fi-action-label">' + actionHtml + '</div>';
}

function renderActionRow(itemId, type, liked, likesCount, commentsCount) {
    const likeFn = type === 'pick' ? 'likePick' : 'likeFeedPost';
    const idArg = jsArg(itemId);
    const typeArg = jsArg(type);
    return '<div class="fi-actions">' +
        '<button class="fi-action ' + (liked ? 'is-liked liked' : '') + '" onclick="' + likeFn + '(' + idArg + ', this)"><i class="fas fa-heart"></i> Like <span>' + (Number(likesCount) || 0) + '</span></button>' +
        '<button class="fi-action" onclick="toggleComments(' + idArg + ', ' + typeArg + ')"><i class="fas fa-comment"></i> Comment <span>' + (Number(commentsCount) || 0) + '</span></button>' +
        '<button class="fi-action" onclick="sharePost(' + idArg + ')"><i class="fas fa-share"></i> Share</button>' +
    '</div>' +
    '<div class="comments-section" id="cs-' + (type === 'pick' ? 'pick' : 'fp') + '-' + feedId(itemId) + '"></div>';
}

function normalizePickStatus(item) {
    return String(item.status || item.result || item.pick_status || '').toLowerCase();
}

function followingBuyLink(item) {
    if (typeof currentFilter === 'undefined' || currentFilter !== 'following') return '';
    const username = getUsername(item);
    if (!username) return '';
    return '<div style="margin-top:8px;"><a href="/marketplace/seller/?u=' + encodeURIComponent(username) + '">View available picks</a></div>';
}

function renderPickCard(item) {
    const id = item.pick_id || item.id || item.item_id;
    const status = normalizePickStatus(item);
    const isPending = status === 'pending' || status === 'locked';
    const count = Number(item.pick_count || item.count || 1);
    const action = isPending
        ? '<i class="fas fa-lock"></i> Submitted locked picks'
        : '<i class="fas fa-clipboard-check"></i> Picks graded';
    let body;
    if (isPending) {
        body = '<div class="pick-embed is-private">' +
            '<div class="pe-row"><span class="pe-chip is-sport"><i class="fas fa-lock"></i> Status: Awaiting grade</span><span class="pe-chip">' + count + ' locked pick' + (count === 1 ? '' : 's') + '</span></div>' +
            '<div class="pe-team">Pick details hidden until eligible for public record.</div>' +
            followingBuyLink(item) +
        '</div>';
    } else {
        const breakdown = getGradedBreakdownText(item);
        body = '<div class="pick-embed">' +
            '<div class="pe-row">' +
                '<span class="pe-chip is-sport">Verified record update</span>' +
                '<span class="pe-chip is-won">' + count + ' pick' + (count === 1 ? '' : 's') + ' processed</span>' +
            '</div>' +
            (breakdown
                ? '<div class="pe-team">' + esc(breakdown) + '</div>'
                : '<div class="pe-team">Verified record updated.</div>') +
            '<div style="margin-top:5px;color:var(--text-muted);font-size:0.86rem;"' + recordDrillAttrs(item, 'TMR Activity, graded pick update') + '>Current overall record: ' + esc(getRecordText(item)) + (recordDrillAttrs(item, '') && window.TMRDrill ? window.TMRDrill.ctaHtml('View picks') : '') + '</div>' +
            followingBuyLink(item) +
        '</div>';
    }

    return '<div class="feed-item" data-id="' + esc(id) + '" data-type="pick">' +
        renderFeedHeader(item, action) +
        body +
        renderActionRow(id, 'pick', item.liked_by_user || item.user_liked, item.likes_count, item.comments_count) +
    '</div>';
}

function renderTextPost(item) {
    const id = item.post_id || item.id || item.item_id;
    const isHotTake = String(item.post_type || '').toLowerCase() === 'hot_take' || String(item.type || '').toLowerCase() === 'hot-take';
    const action = isHotTake ? '<i class="fas fa-fire"></i> posted a hot take' : '<i class="fas fa-pen"></i> posted';
    return '<div class="feed-item" data-id="' + esc(id) + '" data-type="feed_post">' +
        renderFeedHeader(item, action) +
        '<div class="fi-content">' + esc(item.content || item.body || item.text || '') + '</div>' +
        renderTakeContext(item) +
        renderActionRow(id, 'feed_post', item.liked_by_user || item.user_liked, item.likes_count, item.comments_count) +
    '</div>';
}

/* SHARE_YOUR_TAKE_20260927: what a Take was about (simulation, team, game),
   written by static/js/tmr-take.js. context_url is a same-site path only
   (validated server side and again here). */
function renderTakeContext(item) {
    const label = item.context_label || item.context_team;
    if (!label) return '';
    const url = String(item.context_url || '');
    const safe = /^\/(?!\/)[^\s<>"']*$/.test(url) ? url : '';
    const icon = item.context_source === 'simulator' ? 'fa-chart-bar' : 'fa-tag';
    const inner = '<i class="fas ' + icon + '"></i> ' + esc(label);
    return '<div class="fi-take-context" style="margin:6px 0 2px;font-size:12px;font-weight:600;opacity:.85">' +
        (safe ? '<a href="' + esc(safe) + '" style="color:inherit;text-decoration:none">' + inner + '</a>' : inner) +
    '</div>';
}

function renderPollCard(item) {
    const id = item.poll_id || item.id || item.item_id;
    const opts = Array.isArray(item.options) ? item.options : [];
    const questionCount = Number(item.question_count || item.total_questions || 0);
    // A prediction quiz NEVER renders its questions or answer controls in the
    // feed - the feed only ever gets a compact preview that links to the quiz
    // page. This holds whether or not the payload happens to carry an options
    // array for the first question.
    const isQuiz = questionCount > 1 || item.is_game === true || item.game_mode === true ||
        String(item.poll_type || item.type || '') === 'game';
    let body;
    if (isQuiz) {
        const qLabel = questionCount > 1 ? questionCount + '-question prediction quiz' : 'Prediction quiz';
        body = '<div class="tmrp" data-poll-id="' + esc(id) + '">' +
            '<a class="tmrp-opt tmrp-link" href="/polls/#poll-' + esc(id) + '">' +
            '<span class="tmrp-label">' + esc(qLabel) + '</span>' +
            '<span class="tmrp-pct">Play Quiz &rarr;</span></a></div>';
    } else if (window.TMRPoll) {
        body = window.TMRPoll.optionsHTML(item);
    } else {
        body = '<a class="tmrp-opt tmrp-link" href="/polls/#poll-' + esc(id) + '"><span class="tmrp-label">Open this poll to vote</span><span class="tmrp-pct">View &rarr;</span></a>';
    }
    return '<div class="feed-item" data-id="' + esc(id) + '" data-type="feed_post">' +
        renderFeedHeader(item, '<i class="fas fa-square-poll-vertical"></i> created a poll') +
        '<div class="fi-content">' + esc(item.content || item.title || '') + '</div>' +
        '<div class="pick-embed">' + body + '</div>' +
        renderActionRow(id, 'feed_post', item.liked_by_user || item.user_liked, item.likes_count, item.comments_count) +
    '</div>';
}

// ==================== COMMUNITY MILESTONES ====================
var MILESTONE_META = {
    joined: { icon: 'fa-user-plus', label: 'joined the community' },
    first_pick: { icon: 'fa-flag-checkered', label: 'made their first official pick' },
    first_win: { icon: 'fa-medal', label: 'recorded their first win' },
    pick_count: { icon: 'fa-chart-line', label: 'hit a pick milestone' },
    verified: { icon: 'fa-certificate', label: 'earned Verified Handicapper status' },
    win_streak: { icon: 'fa-fire', label: 'is heating up' },
    first_follower: { icon: 'fa-user-group', label: 'gained their first follower' },
    profitable_month: { icon: 'fa-arrow-trend-up', label: 'finished a profitable month' },
    award: { icon: 'fa-trophy', label: 'earned an award' },
    joined_summary: { icon: 'fa-users', label: 'community update' }
};

function renderMilestoneCard(item) {
    const mtype = String(item.post_type || item.milestone_type || 'milestone');
    const meta = MILESTONE_META[mtype] || { icon: 'fa-star', label: 'community milestone' };
    const badge = '<span class="fi-badge fi-badge-milestone"><i class="fas ' + meta.icon + '"></i> Milestone</span>';
    const id = String(item.item_id || '');
    const username = getUsername(item);

    // Daily signup summary rows have no single user — render a compact site card.
    if (mtype === 'joined_summary' || !username) {
        return '<div class="feed-item fi-milestone" data-id="' + esc(id) + '" data-type="milestone">' +
            '<div class="fi-header">' +
                '<div class="fi-avatar fi-avatar-site"><i class="fas fa-users"></i></div>' +
                '<div class="fi-meta"><div class="fi-top-row">' +
                    '<span class="fi-name">TrustMyRecord</span>' +
                    '<span class="fi-dot">&bull;</span>' +
                    '<span class="fi-time">' + esc(timeAgo(item.created_at)) + '</span>' +
                '</div></div>' +
            '</div>' +
            '<div class="fi-action-label">' + badge + '</div>' +
            '<div class="fi-content">' + esc(item.content || '') + '</div>' +
        '</div>';
    }

    const action = badge + ' <i class="fas ' + meta.icon + '"></i> ' + meta.label;
    let detailLink = '';
    if (mtype === 'award') {
        detailLink = '<a class="fi-milestone-link" href="/profile/?user=' + encodeURIComponent(username) + '#awards"><i class="fas fa-trophy"></i> View awards</a>';
    } else if (['pick_count', 'win_streak', 'first_win', 'first_pick', 'verified', 'profitable_month'].indexOf(mtype) !== -1) {
        detailLink = '<a class="fi-milestone-link" href="/profile/?user=' + encodeURIComponent(username) + '&view=picks"><i class="fas fa-clipboard-list"></i> View record</a>';
    }

    const congrats = '<div class="fi-actions">' +
        '<button class="fi-action fi-congrats ' + (item.congratsed_by_user ? 'is-congratsed' : '') + '" onclick="toggleCongrats(' + jsArg(id) + ', this)">' +
            '<i class="fas fa-hands-clapping"></i> Congrats <span>' + (Number(item.likes_count) || 0) + '</span>' +
        '</button>' +
        (mtype === 'joined'
            ? '<button class="fi-action" onclick="toggleComments(' + jsArg(id) + ', ' + jsArg('milestone') + ')"><i class="fas fa-comment"></i> Comment <span id="cc-ms-' + feedId(id) + '">' + (Number(item.comments_count) || 0) + '</span></button>'
            : '') +
    '</div>' +
    (mtype === 'joined' ? '<div class="comments-section" id="cs-ms-' + feedId(id) + '"></div>' : '');

    return '<div class="feed-item fi-milestone" data-id="' + esc(id) + '" data-type="milestone">' +
        renderFeedHeader(item, action) +
        '<div class="fi-content">' + esc(item.content || '') + (detailLink ? ' ' + detailLink : '') + '</div>' +
        congrats +
    '</div>';
}

async function toggleCongrats(itemId, btn) {
    const viewer = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : null;
    if (!viewer) { openModal('login'); return; }
    const mid = String(itemId).replace(/^milestone:/, '');
    if (!/^\d+$/.test(mid)) return;
    const isOn = btn.classList.contains('is-congratsed');
    btn.disabled = true;
    try {
        const res = await api.request('/milestones/' + mid + '/congrats', { method: isOn ? 'DELETE' : 'POST' });
        btn.classList.toggle('is-congratsed', !isOn);
        const span = btn.querySelector('span');
        if (span && res && typeof res.congrats_count !== 'undefined') span.textContent = String(res.congrats_count);
    } catch (e) {}
    btn.disabled = false;
}

// Milestone privacy preference (small row near the feed tabs, logged-in only).
async function initMilestonePref() {
    const row = document.getElementById('milestonePrefRow');
    if (!row) return;
    const viewer = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : null;
    if (!viewer) { row.style.display = 'none'; return; }
    try {
        const s = await api.request('/milestones/settings');
        row.style.display = 'flex';
        renderMilestonePref(row, s.milestones_public !== false);
    } catch (e) { row.style.display = 'none'; }
}

function renderMilestonePref(row, isOn) {
    row.innerHTML = '<span><i class="fas fa-bullhorn"></i> Public milestone announcements</span>' +
        '<button class="milestone-pref-toggle ' + (isOn ? 'is-on' : '') + '" onclick="toggleMilestonePref(this)">' + (isOn ? 'On' : 'Off') + '</button>';
}

async function toggleMilestonePref(btn) {
    const row = document.getElementById('milestonePrefRow');
    const next = !btn.classList.contains('is-on');
    btn.disabled = true;
    try {
        const res = await api.request('/milestones/settings', { method: 'PUT', body: { milestones_public: next } });
        renderMilestonePref(row, res.milestones_public !== false);
    } catch (e) { btn.disabled = false; }
}

function renderActivityCard(item) {
    const type = item.notif_type || item.activity_type || item.type || 'activity';
    const labels = {
        pick_graded: '<i class="fas fa-clipboard-check"></i> pick was graded',
        challenge_joined: '<i class="fas fa-trophy"></i> joined a challenge',
        challenge_won: '<i class="fas fa-trophy"></i> won a challenge',
        challenge_lost: '<i class="fas fa-trophy"></i> lost a challenge',
        trivia_created: '<i class="fas fa-question-circle"></i> created trivia',
        trivia_answered: '<i class="fas fa-question-circle"></i> answered trivia',
        comment_created: '<i class="fas fa-comment"></i> commented on a feed item',
        reply_created: '<i class="fas fa-reply"></i> replied to a post'
    };
    return '<div class="feed-item" data-id="' + esc(item.item_id || item.id || '') + '" data-type="activity">' +
        renderFeedHeader(item, labels[type] || '<i class="fas fa-bell"></i> public activity') +
        '<div class="fi-content">' + esc(item.content || item.message || '') + '</div>' +
    '</div>';
}

function renderPollActivityCard(item) {
    item.post_type = 'poll';
    return renderPollCard(item);
}

function renderTriviaActivityCard(item) {
    return '<div class="feed-item" data-id="' + esc(item.item_id || item.id || '') + '" data-type="trivia_activity">' +
        renderFeedHeader(item, '<i class="fas fa-question-circle"></i> created trivia') +
        '<div class="fi-content">' + esc(item.content || item.title || 'Trivia activity') + '</div>' +
    '</div>';
}

function openModal(type) {
    const modal = document.getElementById(type + 'Modal');
    if (modal) {
        closeModals();
        modal.classList.add('show');
        return;
    }
    window.location.href = type === 'signup' ? '/register/' : '/login/';
}

function commentsElId(id, normalizedType) {
    const prefix = normalizedType === 'pick' ? 'cs-pick-' : (normalizedType === 'milestone' ? 'cs-ms-' : 'cs-fp-');
    return prefix + feedId(id);
}

function milestoneNumericId(id) {
    return String(id).replace(/^milestone:/, '');
}

async function toggleComments(id, type) {
    const normalizedType = type === 'pick' ? 'pick' : (type === 'milestone' ? 'milestone' : 'feed_post');
    const elId = commentsElId(id, normalizedType);
    const el = document.getElementById(elId);
    if (!el) return;

    if (el.classList.contains('show')) {
        el.classList.remove('show');
        return;
    }

    el.classList.add('show');
    el.innerHTML = '<div style="padding:12px;color:var(--text-muted);font-size:0.85rem;">Loading comments...</div>';

    try {
        const endpoint = normalizedType === 'pick' ? '/picks/' + encodeURIComponent(id) + '/comments'
            : normalizedType === 'milestone' ? '/milestones/' + encodeURIComponent(milestoneNumericId(id)) + '/comments'
            : '/feed/' + encodeURIComponent(id) + '/comments';
        const data = await api.request(endpoint);
        const comments = data.comments || [];
        const user = (typeof auth !== 'undefined') ? auth.currentUser : null;
        let html = '';

        if (user) {
            html += '<div class="cmt-input-row">' +
                '<input class="cmt-input" id="ci-' + normalizedType + '-' + feedId(id) + '" placeholder="' + (normalizedType === 'milestone' ? 'Write a welcome...' : 'Write a comment...') + '" onkeypress="if(event.key===\'Enter\')postComment(' + jsArg(id) + ',' + jsArg(normalizedType) + ')">' +
                '<button class="cmt-submit" onclick="postComment(' + jsArg(id) + ',' + jsArg(normalizedType) + ')">Post</button>' +
            '</div>';
        } else {
            // FEED_MS_COMMENT_SIGNIN_20261116: signed out, the thread had no way in.
            html += '<div class="ic-signin" style="padding:8px 12px;"><a href="/login/?next=' + encodeURIComponent(location.pathname + location.search) + '">Log in</a> to ' + (normalizedType === 'milestone' ? 'welcome them' : 'join the conversation') + '</div>';
        }

        if (comments.length) {
            html += comments.map(c => {
                const username = c.username || '';
                return '<div class="cmt-item">' +
                    '<div class="cmt-avatar"><img src="' + esc(c.avatar_url || (((window.CONFIG && window.CONFIG.api && window.CONFIG.api.baseUrl) || 'https://api.trustmyrecord.com/api') + '/users/' + encodeURIComponent(username || '') + '/avatar?s=96')) + '" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover;border-radius:50%;"></div>' +
                    '<div class="cmt-body">' +
                        '<div class="cmt-author"><a href="/profile/?user=' + encodeURIComponent(username) + '">' + esc(c.display_name || c.username || 'User') + '</a>' +
                            (c.is_official_bot ? ' <span class="cmt-official" title="Official TrustMyRecord account"><i class="fas fa-circle-check"></i> Official</span>' : '') +
                        '</div>' +
                        '<div class="cmt-text">' + esc(c.content) + '</div>' +
                        '<div class="cmt-time">' + esc(timeAgo(c.created_at)) + '</div>' +
                    '</div>' +
                '</div>';
            }).join('');
        } else {
            html += '<div style="padding:8px 12px;color:var(--text-muted);font-size:0.85rem;">No comments yet</div>';
        }

        el.innerHTML = html;
    } catch(e) {
        el.innerHTML = '<div style="padding:12px;color:var(--accent-red);font-size:0.85rem;">Failed to load comments</div>';
    }
}

// One click = one comment: a post in flight blocks every other submit for the
// same box (Enter and the Post button both call this), and the button stays
// disabled until the server answers.
const _commentInFlight = {};

function commentErrorText(e) {
    const status = e && e.status;
    if (status === 401 || status === 403) return 'Your session expired. Log in again to comment.';
    if (status === 404) return 'This post is no longer available.';
    if (status === 400 || status === 422) return (e && e.message) || 'Comments must be 1 to 1000 characters.';
    if (status === 429) return 'Slow down a moment, then try again.';
    return 'Could not reach TrustMyRecord. Your comment is still in the box, tap Post to try again.';
}

async function postComment(id, type) {
    const normalizedType = type === 'pick' ? 'pick' : (type === 'milestone' ? 'milestone' : 'feed_post');
    const inputId = 'ci-' + normalizedType + '-' + feedId(id);
    const input = document.getElementById(inputId);
    if (!input || !input.value.trim()) return;
    if (_commentInFlight[inputId]) return;
    _commentInFlight[inputId] = true;
    const row = input.closest('.cmt-input-row');
    const btn = row ? row.querySelector('.cmt-submit') : null;
    const errEl = row ? row.parentNode.querySelector('.cmt-error') : null;
    if (errEl) errEl.remove();
    input.disabled = true;
    if (btn) { btn.disabled = true; btn.textContent = 'Posting...'; }

    try {
        const endpoint = normalizedType === 'pick' ? '/picks/' + encodeURIComponent(id) + '/comment'
            : normalizedType === 'milestone' ? '/milestones/' + encodeURIComponent(milestoneNumericId(id)) + '/comment'
            : '/feed/' + encodeURIComponent(id) + '/comment';
        const res = await api.request(endpoint, { method: 'POST', body: { content: input.value.trim() } });
        input.value = '';
        if (normalizedType === 'milestone' && !(res && res.duplicate)) {
            const count = document.getElementById('cc-ms-' + feedId(id));
            if (count) count.textContent = String((Number(count.textContent) || 0) + 1);
        }
        const el = document.getElementById(commentsElId(id, normalizedType));
        if (el) el.classList.remove('show');
        await toggleComments(id, normalizedType);
    } catch(e) {
        console.error('Post comment failed:', e && e.status, e && e.message);
        input.disabled = false;
        if (btn) { btn.disabled = false; btn.textContent = 'Post'; }
        if (row) {
            const msg = document.createElement('div');
            msg.className = 'cmt-error';
            msg.setAttribute('role', 'alert');
            msg.textContent = commentErrorText(e);
            row.insertAdjacentElement('afterend', msg);
        } else {
            alert(commentErrorText(e));
        }
    } finally {
        _commentInFlight[inputId] = false;
    }
}

let _feedFollowingStatePromise = null;

// LATE_AUTH_20261114: one place paints the composer or the sign in panel, so it
// can run again when the sign in finishes after the first paint (a member whose
// saved profile is missing is only known once /auth/me answers).
function applyFeedAuthUi(user) {
    const composerCard = document.getElementById('composerCard');
    const loginBanner = document.getElementById('loginBanner');
    const compAvatar = document.getElementById('compAvatar');

    if (user) {
        if (loginBanner) loginBanner.style.display = 'none';
        if (composerCard) composerCard.style.display = 'block';
        if (compAvatar) {
            const avatar = user.avatar_url || user.avatar || user.profile_image_url;
            compAvatar.innerHTML = '<img src="' + esc(avatar || (((window.CONFIG && window.CONFIG.api && window.CONFIG.api.baseUrl) || 'https://api.trustmyrecord.com/api') + '/users/' + encodeURIComponent(user.username || '') + '/avatar?s=96')) + '" alt="' + esc(user.username || 'User') + ' avatar" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">';
        }
        loadSidebarStats(user);
        // Follow state only feeds the Suggested rail, which loads after the feed,
        // so fetch it alongside the feed instead of in front of it.
        _feedFollowingStatePromise = hydrateFollowingState();
    } else {
        if (composerCard) composerCard.style.display = 'none';
        if (loginBanner) loginBanner.style.display = 'flex';
    }
}

// MEMBER_FIX2_20261201: with a stored session and no restored profile, the sign in panel stays
// hidden (html.tmr-auth-pending, set before the first paint) until auth answers either way:
// tmr-auth-changed with the member, the session cleared, or a fallback timer.
function _feedAuthStoredGone() {
    try {
        if (typeof api !== 'undefined' && typeof api.loadTokens === 'function') { api.loadTokens(); return !(api.token || api.refreshToken); }
    } catch (e) {}
    return false;
}
let _feedAuthPending = false;
let _feedAuthTimer = null;
function settleFeedAuth() {
    if (!_feedAuthPending) return;
    _feedAuthPending = false;
    if (_feedAuthTimer) { clearTimeout(_feedAuthTimer); _feedAuthTimer = null; }
    const user = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : null;
    viewerUser = user;
    try { applyFeedAuthUi(user); } catch (e) {}
    document.documentElement.classList.remove('tmr-auth-pending');
}

window.addEventListener('tmr-auth-changed', function () {
    if (_feedAuthPending) { settleFeedAuth(); return; }
    const user = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : null;
    if (!!user === !!viewerUser) return;
    viewerUser = user;
    try { applyFeedAuthUi(user); } catch (e) {}
});

async function initAuth() {
    // Only a stored session needs the backend probe before auth state is read;
    // anonymous visitors skip the (up to 2.5s) wait so the feed starts at once.
    // A member whose profile is already restored from storage does not need it
    // either: the feed request carries their token regardless.
    let hasStoredSession = true;
    try { if (typeof api !== 'undefined' && typeof api.loadTokens === 'function') { api.loadTokens(); hasStoredSession = !!(api.token || api.refreshToken); } } catch (e) {}
    const storedUser = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : null;
    if (hasStoredSession && !storedUser && typeof api !== 'undefined' && api.ready) {
        try {
            await Promise.race([
                api.ready,
                new Promise(resolve => setTimeout(resolve, 2500))
            ]);
        } catch(e) {}
    }
    const user = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : null;
    viewerUser = user;
    if (!user && hasStoredSession && !_feedAuthStoredGone()) {
        // The member is still being resolved: show neither the composer nor the sign in panel yet.
        _feedAuthPending = true;
        const composerCard = document.getElementById('composerCard');
        if (composerCard) composerCard.style.display = 'none';
        document.documentElement.classList.add('tmr-auth-pending');
        _feedAuthTimer = setTimeout(settleFeedAuth, 8000);
    } else {
        applyFeedAuthUi(user);
        document.documentElement.classList.remove('tmr-auth-pending');
    }

    const compInput = document.getElementById('compInput');
    const postBtn = document.getElementById('postBtn');
    if (compInput && postBtn) {
        compInput.addEventListener('input', function(e) {
            postBtn.disabled = e.target.value.trim().length === 0;
        });
    }
}

function normalizePublicPick(item) {
    const activityCount = Number(item.activity_count || item.pick_count || 0);
    return {
        item_id: item.item_id || item.id || item.pick_id,
        item_type: 'pick',
        post_type: 'pick',
        pick_id: item.pick_id || item.id || item.item_id,
        status: item.status || item.pick_status,
        sport: item.sport || item.pick_sport_key || item.sport_key,
        username: item.username,
        display_name: item.display_name,
        avatar_url: item.avatar_url,
        user_id: item.user_id,
        likes_count: item.likes_count,
        comments_count: item.comments_count,
        liked_by_user: item.liked_by_user,
        graded_at: item.graded_at || item.grade_verified_at,
        created_at: item.graded_at || item.grade_verified_at || item.created_at || item.locked_at,
        pick_count: activityCount || undefined,
        /* Lifetime record, straight from the canonical fields the backend
           attaches. record_* wins over wins/losses/pushes because on a pick row
           those bare names can be this batch's counts. */
        record_wins: item.record_wins != null ? item.record_wins : item.wins,
        record_losses: item.record_losses != null ? item.record_losses : item.losses,
        record_pushes: item.record_pushes != null ? item.record_pushes : item.pushes,
        net_units: item.net_units, flair: item.flair || null, /* CREDIBILITY_FLAIR_20261114 */
        roi: item.roi,
        win_rate: item.win_rate,
        total_public_graded: item.total_public_graded,
        /* This batch only. Kept separate so it can never reach getRecordText. */
        batch_net_units: item.batch_net_units,
        /* FEED_V2_20261113: a backend summary row (one per member per grading
           day) already counts that day's picks; a single discover pick carries
           its own result instead. Kept apart so the two are never added up. */
        _summary: item.batch_net_units != null || /^[a-z_]+:\d+:\d{8}$/.test(String(item.item_id || '')),
        result_units: item.result_units,
        wins_count: item.wins_count,
        losses_count: item.losses_count,
        pushes_count: item.pushes_count,
        voids_count: item.voids_count
    };
}

/* The feed used to fetch /users/<name> once per author to decorate each card.
   With 20 items that was 13 extra round trips on top of /api/feed, each of
   them 2.8-6.1s against production, and every field it wanted is already in
   the feed payload: avatar_url, verification_status, record_wins/losses/
   pushes, net_units and favorite_sports all ship with the item. So the map is
   built from the response we already have - no network, same shape. */
function buildUserMapFromFeed(items) {
    const out = {};
    (items || []).forEach(item => {
        const username = getUsername(item);
        if (!username || out[username]) return;
        /* Lifetime fields ONLY. This used to fall back to wins_count /
           losses_count / pushes_count -- this batch's outcomes -- whenever a
           row had no record_*, which then propagated a single day's results
           across every card that author had in the timeline. */
        out[username] = {
            avatar_url: item.avatar_url,
            favorite_sports: Array.isArray(item.favorite_sports) ? item.favorite_sports : undefined,
            verification_status: item.verification_status,
            record_wins: item.record_wins,
            record_losses: item.record_losses,
            record_pushes: item.record_pushes,
            net_units: item.net_units, flair: item.flair || null, /* CREDIBILITY_FLAIR_20261114 */
            roi: item.roi,
            win_rate: item.win_rate,
            total_public_graded: item.total_public_graded
        };
    });
    return out;
}

function attachUserRecord(item, user) {
    if (!user) return item;
    /* fill gaps only. This used to assign the fetched user's fields
       unconditionally, which is safe when they come from /users/<name> but
       would blank a value the feed item already carries. */
    const keep = (a, b) => (a != null && a !== '' ? a : b);
    return {
        ...item,
        avatar_url: keep(item.avatar_url, user.avatar_url),
        verification_status: keep(item.verification_status, user.verification_status),
        primary_sport: keep(item.primary_sport, Array.isArray(user.favorite_sports) ? user.favorite_sports[0] : null),
        record_wins: keep(item.record_wins, user.record_wins),
        record_losses: keep(item.record_losses, user.record_losses),
        record_pushes: keep(item.record_pushes, user.record_pushes),
        net_units: keep(item.net_units, user.net_units),
        flair: keep(item.flair, user.flair), /* CREDIBILITY_FLAIR_20261114 */
        roi: keep(item.roi, user.roi),
        win_rate: keep(item.win_rate, user.win_rate),
        total_public_graded: keep(item.total_public_graded, user.total_public_graded)
    };
}

function pickActivityBucket(item) {
    const status = normalizePickStatus(item);
    if (status === 'pending' || status === 'locked') return 'locked';
    return 'graded';
}

function aggregateFeedItems(items) {
    const nonPicks = [];
    const pickGroups = new Map();
    items.forEach(item => {
        const isPick = item.item_type === 'pick' || item.post_type === 'pick' || item.post_type === 'pick_share';
        if (!isPick) {
            nonPicks.push(item);
            return;
        }
        const username = getUsername(item) || String(item.user_id || 'user');
        // FEED_LOCAL_DAY_20261116: the viewer's own calendar day, not UTC. A US
        // evening slate crossed midnight UTC and split one night's grading into
        // two cards for the same member.
        const when = new Date(item.graded_at || item.created_at || item.locked_at || Date.now());
        const day = isNaN(when.getTime()) ? 'unknown' : when.getFullYear() + '-' + String(when.getMonth() + 1).padStart(2, '0') + '-' + String(when.getDate()).padStart(2, '0');
        const bucket = pickActivityBucket(item);
        const key = username + '|' + bucket + '|' + day;
        const existing = pickGroups.get(key);
        const itemCount = Number(item.pick_count || item.activity_count || 1) || 1;
        /* FEED_V2_20261113: the day's backend summary and the same day's
           discover picks describe the SAME picks. Adding them printed
           "2 picks processed: 1 win, 1 pending" for a member with one graded
           pick. The summary is the count of record; discover picks only fill a
           group that has no summary, with the outcome read from their status. */
        const isSummary = item._summary === true;
        const rawStatus = String(item.status || '').toLowerCase();
        const single = isSummary ? null : {
            wins: rawStatus === 'won' || rawStatus === 'win' ? 1 : 0,
            losses: rawStatus === 'lost' || rawStatus === 'loss' ? 1 : 0,
            pushes: rawStatus === 'push' ? 1 : 0,
            voids: rawStatus === 'void' || rawStatus === 'cancelled' || rawStatus === 'canceled' ? 1 : 0
        };
        const pickIds = (!isSummary && /^\d+$/.test(String(item.pick_id || ''))) ? [String(item.pick_id)] : [];
        const singleUnits = (!isSummary && bucket === 'graded' && item.result_units != null && isFinite(Number(item.result_units))) ? Number(item.result_units) : null;
        const fresh = () => ({
            ...item,
            item_id: 'pick_group_' + feedId(key),
            pick_id: 'pick_group_' + feedId(key),
            pick_count: itemCount,
            wins_count: single ? single.wins : Number(item.wins_count || 0),
            losses_count: single ? single.losses : Number(item.losses_count || 0),
            pushes_count: single ? single.pushes : Number(item.pushes_count || 0),
            voids_count: single ? single.voids : Number(item.voids_count || 0),
            batch_net_units: isSummary ? item.batch_net_units : (singleUnits != null ? singleUnits : undefined),
            _has_summary: isSummary,
            _pick_ids: pickIds,
            status: bucket === 'locked' ? 'pending' : 'graded'
        });
        if (!existing) {
            pickGroups.set(key, fresh());
            return;
        }
        if (existing._has_summary && !isSummary) {
            // Already counted by the summary; keep the pick id so a one-pick
            // card can still be liked and commented on.
            existing._pick_ids = existing._pick_ids.concat(pickIds);
            return;
        }
        if (!existing._has_summary && isSummary) {
            const replaced = fresh();
            replaced._pick_ids = existing._pick_ids;
            replaced.likes_count = existing.likes_count;
            replaced.comments_count = existing.comments_count;
            replaced.liked_by_user = existing.liked_by_user;
            pickGroups.set(key, replaced);
            return;
        }
        existing.pick_count += itemCount;
        existing._attach_only = !!existing._attach_only && !!item._attach_only;
        existing._pick_ids = existing._pick_ids.concat(pickIds);
        if (singleUnits != null) existing.batch_net_units = Number(existing.batch_net_units || 0) + singleUnits;
        else if (isSummary && item.batch_net_units != null) existing.batch_net_units = Number(existing.batch_net_units || 0) + Number(item.batch_net_units);
        existing.wins_count = Number(existing.wins_count || 0) + (single ? single.wins : Number(item.wins_count || 0));
        existing.losses_count = Number(existing.losses_count || 0) + (single ? single.losses : Number(item.losses_count || 0));
        existing.pushes_count = Number(existing.pushes_count || 0) + (single ? single.pushes : Number(item.pushes_count || 0));
        existing.voids_count = Number(existing.voids_count || 0) + (single ? single.voids : Number(item.voids_count || 0));
        // FEED_SUMMARY_SPORT_20261116: one card for a day across sports says Multi.
        const sportOf = x => String(x.sport || x.sport_key || x.pick_sport_key || '');
        if (sportOf(item) && sportOf(existing) && sportOf(item) !== sportOf(existing)) {
            existing.sport = 'multi'; existing.sport_key = ''; existing.pick_sport_key = '';
        }
        const existingTime = new Date(existing.graded_at || existing.created_at || 0).getTime();
        const itemTime = new Date(item.graded_at || item.created_at || 0).getTime();
        if (itemTime > existingTime) {
            existing.created_at = item.created_at;
            existing.graded_at = item.graded_at;
        }
    });
    return [...pickGroups.values()].filter(g => !g._attach_only).concat(nonPicks);
}

async function loadHydratedActivePolls(pollData) {
    const activePolls = (pollData.polls || []).filter(isRealPublicFeedUser);
    // /polls/active does not include the per-option array, which left
    // feed poll cards rendering "Poll options are not available."
    // Hydrate the options (and true vote totals) from each poll detail.
    return Promise.all(activePolls.map(async p => {
        const questionCount = parseInt(p.question_count) || 0;
        let options = Array.isArray(p.options) ? p.options : [];
        let totalVotes = parseInt(p.total_votes != null ? p.total_votes : p.vote_count) || 0;
        let userVote = null;
        let allowChange = p.allow_vote_change;
        if (!options.length && questionCount <= 1) {
            try {
                const detail = await api.request('/polls/' + p.id);
                options = (detail.options || []).map(o => ({
                    id: o.id,
                    text: o.option_text,
                    votes: parseInt(o.vote_count) || 0
                }));
                totalVotes = parseInt(detail.total_votes) || totalVotes;
                userVote = detail.user_vote || null;
                if (detail.poll && detail.poll.allow_vote_change != null) allowChange = detail.poll.allow_vote_change;
            } catch(e) {}
        }
        return { p: p, options: options, totalVotes: totalVotes, questionCount: questionCount, userVote: userVote, allowChange: allowChange };
    }));
}

async function loadFeed() {
    try {
        await loadFeedItems();
    } finally {
        if (_feedFollowingStatePromise) {
            try { await _feedFollowingStatePromise; } catch (e) {}
        }
    }
}

// FEED_PARALLEL_20260914: the side sources used to be fetched one after another
// behind /feed. They are independent reads, so they all start together and are
// merged in the original order once they land.
function startFeedSources(filter, offset) {
    // FEED_POLLS_TAB_20261116: the API has no 'polls' filter (it answered
    // "Invalid value" and the tab showed "Feed unavailable"). Poll posts are
    // posts; active polls come from /polls/active below.
    const filterParam = (filter === 'hot-takes' || filter === 'polls' || filter === 'analysis') ? 'posts'
        : filter === 'site-updates' ? 'site_updates'
        : filter;
    const viewer = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : null;
    const fetchFeedPage = () => api.request('/feed?limit=' + FEED_LIMIT + '&offset=' + offset + '&filter=' + encodeURIComponent(filterParam));
    const sources = {
        filter: filter,
        offset: offset,
        viewerName: viewer ? String(viewer.username || viewer.id || '') : '',
        startedAt: Date.now(),
        fetchFeedPage: fetchFeedPage,
        feed: fetchFeedPage(),
        // FEED_LOAD_MORE_20261113: the side sources are not paged, so they belong
        // to the first page only. Fetching them again for "load more" re-merged
        // the same picks, polls and notifications into every later page.
        discover: (offset === 0 && (filter === 'all' || filter === 'picks'))
            ? fetchDiscoverTop(12, true).catch(() => null) : null,
        polls: (offset === 0 && (filter === 'all' || filter === 'polls'))
            ? api.request('/polls/active?limit=5').then(loadHydratedActivePolls).catch(() => null) : null,
        notifViewer: viewer,
        notif: (offset === 0 && (filter === 'all' || filter === 'following') && viewer)
            ? api.request('/notifications?limit=20').catch(() => null) : null
    };
    sources.feed.catch(() => {});
    return sources;
}

// FEED_PREFETCH_20260914: the first page of sources is started as soon as this
// script runs (see the bottom of the file), which on a slow phone is close to a
// second before DOMContentLoaded. The first loadFeed() adopts it when it is for
// the same tab, offset and viewer and is still fresh; anything else fetches anew.
let _feedPrefetchedSources = null;
function takeFeedSources() {
    const pre = _feedPrefetchedSources;
    _feedPrefetchedSources = null;
    const viewer = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : null;
    const viewerName = viewer ? String(viewer.username || viewer.id || '') : '';
    if (pre && pre.filter === currentFilter && pre.offset === feedOffset && pre.viewerName === viewerName && Date.now() - pre.startedAt < 15000) {
        return pre;
    }
    return startFeedSources(currentFilter, feedOffset);
}

function renderFollowingPeople(list) {
    const host = document.getElementById('followingPeople');
    if (!host) return;
    if (typeof currentFilter === 'undefined' || currentFilter !== 'following') {
        host.hidden = true;
        host.innerHTML = '';
        return;
    }
    const people = Array.isArray(list) ? list : [];
    // FEED_FOLLOWING_EMPTY_ONCE_20261116: following nobody, this box and the
    // empty state under it said the same thing twice. The empty state says it.
    if (!people.length) {
        host.hidden = true;
        host.innerHTML = '';
        return;
    }
    host.hidden = false;
    const chips = people.map(function(u) {
        const un = u.username || '';
        const name = esc(u.display_name || un || 'Handicapper');
        const id = Number(u.id);
        return '<span style="display:inline-flex;align-items:center;gap:6px;margin:0 8px 8px 0;padding:4px 8px;border:1px solid rgba(255,255,255,.12);border-radius:999px;">' +
            '<a href="/profile/?user=' + encodeURIComponent(un) + '">' + name + '</a>' +
            '<a href="/marketplace/seller/?u=' + encodeURIComponent(un) + '">Picks</a>' +
            (id ? '<button type="button" onclick="unfollowFromFollowingTab(' + id + ')" style="background:none;border:0;color:#c9a2a2;cursor:pointer;">Unfollow</button>' : '') +
            '</span>';
    }).join('');
    host.innerHTML = '<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:baseline;margin-bottom:8px;">' +
        '<strong>Handicappers you follow</strong>' +
        '<span><a href="/handicappers/">Discover</a> · <a href="/usercp/#ucpFollowingBox">Notification settings</a></span></div>' +
        (chips || '<span>You are not following anyone yet. Discover handicappers and follow them for free. Paid plays stay locked.</span>') +
        '<div style="margin-top:8px;font-size:12px;opacity:.75;">Following is free. It does not unlock paid picks.</div>';
}

async function loadFollowingPeople() {
    const host = document.getElementById('followingPeople');
    if (!host) return;
    if (typeof currentFilter === 'undefined' || currentFilter !== 'following') {
        host.hidden = true;
        host.innerHTML = '';
        return;
    }
    const user = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : null;
    if (!user || !window.api || typeof api.getFollowingManage !== 'function') {
        host.hidden = false;
        host.innerHTML = '<a href="/login/">Sign in</a> to follow handicappers. Following is free and does not reveal paid picks. <a href="/handicappers/">Discover handicappers</a>.';
        return;
    }
    try {
        const data = await api.getFollowingManage({ sort: 'name' });
        renderFollowingPeople(data.following || []);
    } catch (e) {
        renderFollowingPeople([]);
    }
}

async function unfollowFromFollowingTab(userId) {
    if (!window.api || typeof api.unfollowUser !== 'function') return;
    try {
        await api.unfollowUser(userId);
        await loadFollowingPeople();
        if (typeof loadFeed === 'function') loadFeed();
    } catch (e) {}
}

// FEED_TAB_RACE_20261113: every load takes a ticket. A response that lands after
// a newer tab click, sort change or "load more" is dropped instead of being
// painted under the wrong tab. Before this, a slow Milestones response arriving
// after a click on Hot Takes was filtered as hot takes and rendered as an empty
// "No activity yet." list, or as another tab's posts.
let _feedLoadSeq = 0;
// FEED_LOAD_MORE_MERGE_20261114: the pages loaded so far, before grouping. A
// later page is grouped together with them, so a handicapper's graded-picks card
// that spans two pages is updated in place instead of the later part being dropped.
let _feedRawItems = [];

// SOCIAL_VISIBILITY_20261223: a poll started in Root Zoo is one poll with one
// post. When its vote card is on the page the post is the same poll again, so
// only the card stays. With no card on the page, the post stays.
function dropPostsOfShownPolls(items, earlier) {
    const shown = new Set(earlier.concat(items)
        .filter(i => i && i.item_type === 'poll' && i.poll_id != null).map(i => String(i.poll_id)));
    if (!shown.size) return items;
    let wanted = '';
    try { wanted = new URLSearchParams(window.location.search).get('post') || ''; } catch (e) {}
    return items.filter(i => i.item_type !== 'feed_post' || i.poll_id == null
        || !shown.has(String(i.poll_id)) || String(i.item_id) === wanted);
}

// Signed in means a hydrated user or a stored session token: the token check keeps
// a member who opens the page on the Following tab from seeing the sign-in card
// in the moment before their profile has loaded.
function feedViewerSignedIn() {
    if (typeof auth !== 'undefined' && auth && auth.currentUser) return true;
    if (typeof api !== 'undefined' && api && api.token) return true;
    try {
        return !!(localStorage.getItem('trustmyrecord_token') || localStorage.getItem('accessToken') ||
            localStorage.getItem('access_token') || localStorage.getItem('token') || localStorage.getItem('tmr_token'));
    } catch (e) { return false; }
}

async function loadFeedItems() {
    const c = document.getElementById('feedList');
    if (!c) return;
    const seq = ++_feedLoadSeq;
    const isStaleLoad = () => seq !== _feedLoadSeq;
    c.setAttribute('aria-busy', 'true');
    loadFollowingPeople();

    // FEED_FOLLOWING_SIGNED_OUT_20261113: a signed-out visitor follows nobody, and
    // the API answers filter=following with the general feed for them. The tab
    // showed the For You timeline under a "Following" label; it now says so.
    if (currentFilter === 'following' && !feedViewerSignedIn()) {
        c.removeAttribute('aria-busy');
        const more = document.getElementById('loadMore');
        if (more) more.style.display = 'none';
        c.innerHTML = '<div class="empty-state"><i class="fas fa-user-group"></i><h3>Follow handicappers to build this tab.</h3>' +
            '<p>Sign in and follow the handicappers you trust. Their posts and graded results show up here. Following is free.</p>' +
            '<div class="empty-state-actions"><a class="is-primary" href="/login/?next=%2Ffeed%2F">Sign In</a>' +
            '<a href="/handicappers/">Discover Handicappers</a></div></div>';
        return;
    }

    // FEED_LOAD_MORE_20261113: a later page is added under the posts already on
    // screen. It used to replace them, so "Load More" threw away what the reader
    // had just scrolled through.
    const appending = feedOffset > 0;
    let rawPageCount = 0;
    let rawPage = [];
    let pageOnlyItems = [];
    let items = [];
    try {
        if (api && typeof api.request === 'function') {
            const sources = takeFeedSources();
            const fetchFeedPage = sources.fetchFeedPage;
            const discoverPromise = sources.discover;
            const pollsPromise = sources.polls;
            const notifViewer = sources.notifViewer;
            const notifPromise = sources.notif;
            let data;
            try {
                data = await sources.feed;
            } catch (firstErr) {
                // One retry covers a transient API restart before showing "unavailable".
                await new Promise(resolve => setTimeout(resolve, 1500));
                data = await fetchFeedPage();
            }
            rawPageCount = (data.feed || []).length;
            items = (data.feed || []).filter(isRealPublicFeedUser).map(item => {
                if (
                    item.item_type === 'pick' ||
                    item.item_type === 'pick_activity' ||
                    item.post_type === 'pick' ||
                    item.post_type === 'pick_share' ||
                    item.post_type === 'graded_pick_summary' ||
                    item.post_type === 'locked_pick_summary'
                ) return normalizePublicPick(item);
                return item;
            });

            if (currentFilter === 'all' || currentFilter === 'picks') {
                try {
                    const discover = await discoverPromise;
                    if (!discover) throw new Error('discover unavailable');
                    const picks = (discover.picks || [])
                        .filter(isRealPublicFeedUser)
                        .filter(p => p && p.is_public !== false && !p.is_private && !['pending', 'locked'].includes(String(p.status || '').toLowerCase()))
                        .map(normalizePublicPick);
                    const seen = new Map(items.map((i, idx) => [String(i.pick_id || i.item_id || i.id), idx]));
                    // FEED_DISCOVER_NO_PARTIAL_20261116: the 12 latest graded picks used to
                    // build a member's day card on their own ("KenBcapper 4 picks 0-4") before
                    // the day's summary (181 picks) had loaded. The summary is the count of
                    // record and arrives with the feed pages; discover now only fills in
                    // picks that are already on the page.
                    picks.forEach(p => {
                        const key = String(p.pick_id || p.item_id || p.id);
                        if (seen.has(key)) {
                            items[seen.get(key)] = { ...items[seen.get(key)], ...p };
                        } else {
                            // attach-only: lends its pick id (Like / Comment on a
                            // one-pick card) to that day's summary, never a card alone
                            seen.set(key, items.length);
                            items.push({ ...p, _attach_only: true });
                        }
                    });
                } catch(e) {}
            }

            if (currentFilter === 'all' || currentFilter === 'polls') {
                try {
                    const hydrated = await pollsPromise;
                    if (!hydrated) throw new Error('polls unavailable');
                    hydrated.forEach(h => items.push({
                        item_type: 'poll',
                        post_type: 'poll',
                        item_id: 'poll_' + h.p.id,
                        poll_id: h.p.id,
                        content: h.p.title,
                        description: h.p.description,
                        username: h.p.creator_username || h.p.username,
                        display_name: h.p.creator_display_name || h.p.display_name || h.p.username,
                        avatar_url: h.p.avatar_url,
                        sport: h.p.sport,
                        created_at: h.p.created_at,
                        options: h.options,
                        total_votes: h.totalVotes,
                        question_count: h.questionCount,
                        status: h.p.status,
                        voting_deadline: h.p.voting_deadline,
                        allow_vote_change: h.allowChange,
                        user_vote: h.userVote,
                        likes_count: 0,
                        comments_count: 0
                    }));
                } catch(e) {}
            }

            // Authenticated viewers: merge real notifications as activity rows so
            // graded picks, friend accepts, challenge wins, comments, replies, and
            // trivia events surface in the feed when the backend emits them.
            if (currentFilter === 'all' || currentFilter === 'following') {
                try {
                    const viewer = notifViewer;
                    const notif = viewer ? await notifPromise : null;
                    if (viewer && notif) {
                        const allowed = new Set(['pick_graded','friend_accepted','achievement','challenge_joined','challenge_won','challenge_lost','trivia_created','trivia_answered','comment_created','reply_created','poll_voted','blog_published','recap_posted','follow','followed']);
                        (notif.notifications || []).filter(n => allowed.has(String(n.type))).filter(isRealPublicFeedUser).forEach(n => items.push({
                            item_type: 'activity',
                            post_type: 'activity',
                            item_id: 'notif_' + n.id,
                            content: n.content || n.message || '',
                            username: n.actor_username || n.username || viewer.username,
                            display_name: n.actor_display_name || n.display_name || n.username || viewer.username,
                            avatar_url: n.actor_avatar_url || n.avatar_url,
                            sport: n.sport,
                            created_at: n.created_at,
                            notif_type: n.type,
                            activity_type: n.type,
                            likes_count: 0,
                            comments_count: 0
                        }));
                    }
                } catch(e) {}
            }

            items = dropPostsOfShownPolls(items, appending ? _feedRawItems : []);
            const userMap = buildUserMapFromFeed(items);
            items = items.map(i => attachUserRecord(i, userMap[getUsername(i)]));
            rawPage = items;
            if (appending) {
                // FEED_PAGE_OVERLAP_20261116: pages are by offset, so a pick posted
                // between two loads shifts the next page and repeats the last item
                // (a summary then counted twice, an open pick listed twice).
                const rawKey = i => String(i.item_type || '') + '|' + String(i.item_id != null ? i.item_id : (i.pick_id != null ? i.pick_id : (i.id != null ? i.id : '')));
                const had = new Set(_feedRawItems.map(rawKey));
                rawPage = rawPage.filter(i => /\|$/.test(rawKey(i)) || !had.has(rawKey(i)));
            }
            if (appending) {
                pageOnlyItems = aggregateFeedItems(rawPage.map(i => ({ ...i })));
                items = _feedRawItems.concat(rawPage).map(i => ({ ...i }));
            } else {
                items = rawPage.map(i => ({ ...i }));
            }
            items = aggregateFeedItems(items);
            items.sort((a, b) => new Date(b.graded_at || b.created_at || b.locked_at || 0) - new Date(a.graded_at || a.created_at || a.locked_at || 0));
            // FEED_TAKES_TEXT_POSTS: plain member posts ("46-40 lol") belong on the
            // member-posts tab too; only hot_take matched, so they showed nowhere but For You.
            if (currentFilter === 'hot-takes') items = items.filter(i => i.post_type === 'hot_take' || (i.item_type === 'feed_post' && (i.post_type === 'text' || i.post_type === 'status')));
            if (currentFilter === 'picks') items = items.filter(i => i.item_type === 'pick' || i.item_type === 'open_pick' || i.post_type === 'pick' || i.post_type === 'pick_share');
            if (currentFilter === 'polls') items = items.filter(i => i.item_type === 'poll' || i.post_type === 'poll');
            // FEED_A1130: Analysis = long form breakdowns and pick recaps.
            if (currentFilter === 'analysis') items = items.filter(i => i.post_type === 'article' || i.post_type === 'pick_recap');
            if (currentFilter === 'milestones') items = items.filter(i => i.item_type === 'milestone');
            if (typeof fvSortItems === 'function') items = fvSortItems(items);
        }
    } catch(e) {
        if (isStaleLoad()) return;
        c.removeAttribute('aria-busy');
        if (appending) {
            // Keep the posts on screen and step back so the button retries this page.
            feedOffset = Math.max(0, feedOffset - FEED_LIMIT);
            // FEED_LOAD_MORE_FAIL_20261116: say so; the button used to sit unchanged.
            const lmWrap = document.getElementById('loadMore');
            const lmBtn = lmWrap && typeof lmWrap.querySelector === 'function' ? lmWrap.querySelector('.load-more-btn') : null;
            if (lmBtn) {
                lmBtn.textContent = 'Could not load. Tap to try again';
                clearTimeout(lmBtn._fvReset);
                lmBtn._fvReset = setTimeout(() => { lmBtn.textContent = 'Load More'; }, 5000);
            }
            return;
        }
        renderFeedUnavailable('Live feed data is temporarily unavailable. TrustMyRecord does not substitute fake feed posts when the backend is unavailable.');
        return;
    }

    if (isStaleLoad()) return;
    c.removeAttribute('aria-busy');
    // FEED_SORT_LOAD_MORE_20261116: under Most Liked / Most Discussed a later page
    // can hold the top post, so the whole list is re-ranked instead of appended
    // (appending left the most discussed take buried at the bottom).
    if (appending && typeof fvSort !== 'undefined' && fvSort !== 'latest') {
        _feedRawItems = _feedRawItems.concat(rawPage);
        c.innerHTML = items.map(renderFeedItem).join('');
        const more = document.getElementById('loadMore');
        if (more) more.style.display = rawPageCount >= FEED_LIMIT ? 'block' : 'none';
        return;
    }
    if (appending) {
        _feedRawItems = _feedRawItems.concat(rawPage);
        const idOf = html => {
            const m = /data-id="([^"]*)"/.exec(html);
            return m ? m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>') : '';
        };
        const nodes = Array.from(c.querySelectorAll('.feed-item'));
        const onPage = new Set(nodes.map(n => n.getAttribute('data-id')));
        // grouped pick cards this page added picks to
        const grown = new Set(pageOnlyItems.map(item => idOf(renderFeedItem(item))).filter(id => id.indexOf('pick_group_') === 0));
        const fresh = [];
        const order = []; // every card of the merged list, in sort order; html only for new ones
        items.forEach(item => {
            const html = renderFeedItem(item);
            const id = idOf(html);
            // FEED_GROUPS_20261116: a grouped card (pick session, results roll-up)
            // lists its members. It is re-rendered when this page changed it, and a
            // member that was on screen as its own card is folded into it.
            const members = Array.isArray(item._member_ids) ? item._member_ids : null;
            if (id && onPage.has(id)) {
                if (grown.has(id)) {
                    const node = nodes.find(n => n.getAttribute('data-id') === id);
                    if (node) node.outerHTML = html;
                    grown.delete(id);
                } else if (members) {
                    const node = nodes.find(n => n.getAttribute('data-id') === id);
                    const m = /data-group-sig="([^"]*)"/.exec(html);
                    if (node && m && node.getAttribute('data-group-sig') !== m[1]) node.outerHTML = html;
                    // a member that was its own card on screen is now inside this
                    // group: drop the stand-alone copy (it showed the same member twice)
                    nodes.forEach(n => {
                        if (n.parentNode === c && n.getAttribute('data-id') !== id && members.indexOf(n.getAttribute('data-id')) !== -1) n.remove();
                    });
                }
                order.push({ id: id, html: null });
                return;
            }
            if (members) {
                // the group takes the place of its top-most member on screen
                const folded = nodes.filter(n => n.parentNode === c && members.indexOf(n.getAttribute('data-id')) !== -1);
                if (folded.length) {
                    folded.slice(1).forEach(n => n.remove());
                    folded[0].outerHTML = html;
                    if (id) onPage.add(id);
                    order.push({ id: id, html: null });
                    return;
                }
            }
            if (id) onPage.add(id);
            fresh.push(html);
            order.push({ id: id, html: html });
        });
        // FEED_LOAD_MORE_ORDER_20261116: the first page also carries older graded
        // picks from discover, so a later page can hold cards NEWER than the bottom
        // of the screen. Under Latest each new card goes in front of the next card
        // already on screen that sorts after it, instead of always at the bottom.
        const liveNode = (nid) => {
            if (!nid || typeof c.querySelector !== 'function') return null;
            try { return c.querySelector(':scope > .feed-item[data-id="' + nid.replace(/[\\"]/g, '\\$&') + '"]'); } catch (e) { return null; }
        };
        const placeable = typeof c.querySelector === 'function' && (typeof fvSort === 'undefined' || fvSort === 'latest');
        if (placeable && fresh.length) {
            order.forEach((entry, i) => {
                if (!entry.html) return;
                let anchor = null;
                for (let j = i + 1; j < order.length && !anchor; j++) {
                    if (!order[j].html) anchor = liveNode(order[j].id);
                }
                if (anchor) anchor.insertAdjacentHTML('beforebegin', entry.html);
                else c.insertAdjacentHTML('beforeend', entry.html);
            });
        } else if (fresh.length) c.insertAdjacentHTML('beforeend', fresh.join(''));
        const more = document.getElementById('loadMore');
        if (more) more.style.display = rawPageCount >= FEED_LIMIT ? 'block' : 'none';
        return;
    }
    _feedRawItems = rawPage;
    updateHeroCounts(items.length);
    if (typeof fvAfterFeed === 'function') { try { fvAfterFeed(items); } catch (e) {} }
    if (!items.length) {
        // FEED_EMPTY_BY_TAB_20261116: each tab says what it is waiting for.
        const emptyByTab = {
            polls: ['fa-chart-simple', 'No open polls right now.', 'Start one from the composer above, or see past results on the <a href="/polls/">Polls page</a>.'],
            'hot-takes': ['fa-fire', 'No hot takes yet.', 'Post the first one from the composer above.'],
            milestones: ['fa-trophy', 'No milestones yet.', 'Milestones show up here as members hit records, streaks and firsts.'],
            following: ['fa-user-group', 'Nothing in your Following feed yet.', '<a href="/handicappers/">Discover handicappers</a> to follow. Their picks, posts and results show up here.'],
            'site-updates': ['fa-bullhorn', 'No site updates yet.', ''],
            analysis: ['fa-chart-line', 'No analysis posts yet.', 'Publish a breakdown from the composer above with the Analysis button.']
        };
        const em = emptyByTab[currentFilter] || ['fa-stream', 'No activity yet.', 'Follow handicappers or make your first pick to start building the feed.'];
        c.innerHTML = '<div class="empty-state"><i class="fas ' + em[0] + '"></i><h3>' + em[1] + '</h3>' + (em[2] ? '<p>' + em[2] + '</p>' : '') + '</div>';
        const lm = document.getElementById('loadMore');
        if (lm) lm.style.display = 'none';
        return;
    }

    c.innerHTML = items.map(renderFeedItem).join('');
    // This file replaces social-home.js's loadFeed wholesale, so the shared-link
    // (?post=) highlight has to be re-invoked here too - otherwise a shared feed
    // URL lands on an undifferentiated timeline.
    if (typeof focusSharedFeedItem === 'function') focusSharedFeedItem();
    const lm = document.getElementById('loadMore');
    // FEED_GROUPS_20261116: grouped cards are fewer than the rows fetched, so a
    // full page from the API still means there is more to load.
    if (lm) lm.style.display = (rawPageCount >= FEED_LIMIT || items.length >= FEED_LIMIT) ? 'block' : 'none';

    if (!window.__msPrefInit) {
        window.__msPrefInit = true;
        try { initMilestonePref(); } catch (e) {}
    }
}

function updateHeroCounts(visibleCount) {
    const activityEl = document.getElementById('heroActivityCount');
    const visibleEl = document.getElementById('heroVisibleCount');
    const filterEl = document.getElementById('heroFilterLabel');
    const labels = {
        all: 'For You',
        picks: 'Picks',
        milestones: 'Milestones',
        'hot-takes': 'Hot Takes',
        polls: 'Polls',
        following: 'Following',
        'site-updates': 'Site Updates',
        analysis: 'Analysis'
    };

    if (activityEl) activityEl.textContent = visibleCount > 0 ? String(visibleCount) : 'Live';
    if (visibleEl) visibleEl.textContent = String(visibleCount || 0);
    if (filterEl) filterEl.textContent = labels[currentFilter] || 'For You';
}

function compactPickLabel(p) {
    const status = String(p.status || p.pick_status || '').toLowerCase();
    return status === 'pending' || status === 'locked' ? 'Locked picks submitted' : 'Picks graded';
}

// DISCOVER_SHARED_20260914: the feed, Trending and Arena Watch each asked for
// /social/discover (limit 12, 5 and 3) on every load. The endpoint orders by the
// same keys, so the top 5 and top 3 are the first rows of the limit=12 answer;
// fetch it once and slice. The feed always fetches fresh; the rails reuse that
// answer for 60s at most.
let _discoverTopPromise = null;
let _discoverTopAt = 0;
function fetchDiscoverTop(limit, fresh) {
    if (fresh || !_discoverTopPromise || Date.now() - _discoverTopAt > 60000) {
        _discoverTopAt = Date.now();
        _discoverTopPromise = api.request('/social/discover?limit=12');
        _discoverTopPromise.catch(() => { _discoverTopPromise = null; });
    }
    return _discoverTopPromise.then(data => Object.assign({}, data, { picks: ((data && data.picks) || []).slice(0, limit) }));
}

async function loadTrending() {
    const el = document.getElementById('trendingList');
    if (!el) return;
    try {
        const data = await fetchDiscoverTop(5);
        const picks = (data.picks || []).filter(isRealPublicFeedUser).filter(p => p.is_public !== false && !p.is_private && !['pending', 'locked'].includes(String(p.status || '').toLowerCase()));
        if (picks.length) {
            const grouped = {};
            picks.forEach(p => {
                const username = p.username || p.display_name || 'User';
                grouped[username] = (grouped[username] || 0) + 1;
            });
            el.innerHTML = Object.keys(grouped).slice(0, 3).map((username, i) => {
                const count = grouped[username];
                return '<div class="rs-item"><span class="rs-rank">' + (i + 1) + '</span><span class="rs-text">' + esc(username) + ' had picks graded<span class="rs-count">' + count + ' record update' + (count === 1 ? '' : 's') + '</span></span></div>';
            }).join('');
            return;
        }
    } catch(e) {}
    el.innerHTML = '<div class="rs-empty">Public graded picks will surface here as real records update. Pending pick details stay private.</div>';
}

async function loadTopCappers() {
    const el = document.getElementById('topCappersList');
    if (!el) return;
    try {
        /* The canonical ranked leaderboard, not the directory list re-sorted in
           the browser. /users?limit=10 returns the ten most PROLIFIC members;
           sorting those by units produced a "Top Cappers" order that disagreed
           with /leaderboards/ and with the rank printed on a profile. This is
           the same endpoint and the same ordering the leaderboard page uses. */
        // CANONICAL_RANKING_20260914: "Top Cappers" means officially ranked
        // members, in official order. A losing record is never a top capper.
        const data = await api.request('/users/leaderboard?sortBy=rank&limit=10');
        const users = (data.leaderboard || data.users || [])
            .filter(isRealPublicFeedUser)
            .filter(u => Number(u.official_rank) > 0);
        if (users.length) {
            el.innerHTML = users.slice(0, 3).map(u => {
                const units = Number(u.net_units || 0);
                const sign = units >= 0 ? '+' : '';
                const display = u.display_name || u.username || 'User';
                /* NO_LETTER_FLASH: no upload is the resolver route, not an initial. */
                const avaSrc = u.avatar_url || (((window.CONFIG && window.CONFIG.api && window.CONFIG.api.baseUrl) || 'https://api.trustmyrecord.com/api') + '/users/' + encodeURIComponent(u.username || '') + '/avatar?s=96');
                const avatar = '<img src="' + esc(avaSrc) + '" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">';
                /* STATS_DRILLDOWN_SITEWIDE_20260927: an overall leaderboard row is the
                   /metrics rule, drilldown category "all". */
                const drill = u.username ? ' data-drill-category="all" data-drill-bucket="" data-drill-user="' + esc(u.username) + '"' +
                    ' data-drill-label="' + esc(display) + ' overall record" data-drill-context="Top Cappers"' +
                    ' data-drill-expect="' + esc(String(u.total_picks || 0) + '||' + units.toFixed(2)) + '" role="button" tabindex="0"' : '';
                return '<div class="rs-user"' + drill + '><div class="rs-user-avatar">' + avatar + '</div><div class="rs-user-info"><div class="rs-user-name"><a href="/profile/?user=' + encodeURIComponent(u.username || '') + '">' + esc(display) + '</a></div><div class="rs-user-detail">' + esc(String(u.total_picks || 0)) + ' picks - <span style="color:' + (units >= 0 ? 'var(--accent-green)' : 'var(--accent-red)') + ';font-weight:700;">' + sign + units.toFixed(2) + 'u</span>' + (u.roi != null ? ' - ' + Number(u.roi).toFixed(1) + '% ROI' : '') + '</div>' + (drill && window.TMRDrill ? window.TMRDrill.ctaHtml('View picks') : '') + '</div></div>';
            }).join('');
            return;
        }
    } catch(e) {}
    el.innerHTML = '<div class="rs-empty">Top cappers appear once members earn an official TMR rank: 25 graded picks, recent activity, positive units and ROI, and 3 qualified handicappers.</div>';
}

async function loadArenaWatch() {
    const el = document.getElementById('arenaWatchList');
    if (!el) return;
    try {
        const data = await fetchDiscoverTop(3);
        const picks = (data.picks || []).filter(isRealPublicFeedUser).filter(p => p.is_public !== false && !p.is_private && !['pending', 'locked'].includes(String(p.status || '').toLowerCase()));
        if (picks.length) {
            const grouped = {};
            picks.forEach(p => {
                const username = p.display_name || p.username || 'User';
                grouped[username] = (grouped[username] || 0) + 1;
            });
            el.innerHTML = Object.keys(grouped).slice(0, 3).map(username => {
                return '<div class="rs-item"><span class="rs-rank"><i class="fas fa-circle-check"></i></span><span class="rs-text">' + esc(username) + ' had picks graded<span class="rs-count">Verified record updated</span></span></div>';
            }).join('');
            return;
        }
    } catch(e) {}
    el.innerHTML = '<div class="rs-empty">Arena challenges, forum momentum, polls, trivia, and graded record updates will appear here as real activity builds.</div>';
}

function toggleType(type) {
    const takeBtn = document.getElementById('takeBtn');
    const pollBtnEl = document.getElementById('pollBtn');
    const recapBtn = document.getElementById('recapBtn');
    const pb = document.getElementById('pollBuilder');
    [takeBtn, pollBtnEl, recapBtn].forEach(btn => {
        if (btn) btn.classList.remove('active-take', 'active-poll', 'active-recap');
    });
    if (pb) pb.classList.remove('show');

    if (postType === type) {
        postType = 'post';
    } else {
        postType = type;
        if (type === 'hot-take' && takeBtn) takeBtn.classList.add('active-take');
        if (type === 'poll') {
            if (pollBtnEl) pollBtnEl.classList.add('active-poll');
            if (pb) pb.classList.add('show');
        }
        if (type === 'pick-recap' && recapBtn) recapBtn.classList.add('active-recap');
    }
    const input = document.getElementById('compInput');
    if (input) input.placeholder = postType === 'hot-take' ? 'What is your hottest take?' : postType === 'poll' ? 'Ask the community a sports question...' : postType === 'pick-recap' ? 'Recap a graded pick or angle...' : 'What is your take?';
}

// Honor /feed/?filter=<tab> deep links (used by milestone notifications).
(function () {
    try {
        const f = new URLSearchParams(location.search).get('filter');
        const valid = ['all', 'picks', 'milestones', 'hot-takes', 'polls', 'following', 'site-updates', 'analysis'];
        if (f && valid.indexOf(f) !== -1 && typeof currentFilter !== 'undefined') {
            currentFilter = f;
            document.addEventListener('DOMContentLoaded', function () {
                document.querySelectorAll('.feed-tab').forEach(b => {
                    b.classList.toggle('active', (b.getAttribute('onclick') || '').indexOf("'" + f + "'") !== -1);
                });
            });
        }
    } catch (e) {}
})();

(function () {
    try {
        if (!document.getElementById('feedList') || typeof api === 'undefined' || !api || typeof api.request !== 'function') return;
        _feedPrefetchedSources = startFeedSources(currentFilter, feedOffset);
    } catch (e) {
        _feedPrefetchedSources = null;
    }
})();
