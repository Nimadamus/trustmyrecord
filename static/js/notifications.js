// ==================== TRUST MY RECORD - NOTIFICATIONS SYSTEM ====================
// Uses backend API (window.api from backend-api.js)
// Include config.js and backend-api.js BEFORE this script on every page.

// Cadence. A flat 60s meant a graded pick could sit unseen for a minute even
// with the tab in front of you, which is what made the bell feel dead. Poll
// briskly only while the tab is actually visible, back off hard when it is not,
// and fetch immediately on the way back. Two small indexed queries per poll.
// Overridable so the regression suite can drive the same code paths without
// sitting through real backoffs; production never sets these globals.
function _notifTunable(name, fallback) {
    try {
        const v = window[name];
        if (typeof fallback === 'number') return typeof v === 'number' && v > 0 ? v : fallback;
        return Array.isArray(v) && v.length ? v : fallback;
    } catch (e) { return fallback; }
}

const TMR_NOTIF_POLL_VISIBLE_MS = _notifTunable('TMR_NOTIF_POLL_VISIBLE_MS', 20000);
const TMR_NOTIF_POLL_HIDDEN_MS = _notifTunable('TMR_NOTIF_POLL_HIDDEN_MS', 120000);

// A 401 here is recoverable -- backend-api.js refreshes the access token on the
// next request -- so it must pause, not kill. Backoff caps so a genuinely dead
// session cannot spin.
const TMR_NOTIF_AUTH_BACKOFF_MS = _notifTunable('TMR_NOTIF_AUTH_BACKOFF_MS', [30000, 60000, 120000, 300000]);

let _notifPollTimer = null;
let _notifPollIntervalMs = null;
let _notifCache = { notifications: [], unreadCount: 0 };
// A list or badge fetch that started before "mark read" must not paint the old
// unread rows back over the click. Opening the dropdown and the 20s poll both
// fire that fetch, and on a slow answer it lands after the mark has already
// succeeded. _notifEpoch is the generation those in-flight answers belong to.
// Acks keep a response that started after the click but before the save
// committed from putting the same rows back, while a newer created_at (a
// resurfaced like, or a truly new alert) still shows as unread.
let _notifEpoch = 0;
let _notifAckIds = Object.create(null);
let _notifAckWatermark = 0;
let _notifAckAll = false;
let _notifAckSnap = null;
let _notifMarkAllBusy = false;
let _notifSaveError = '';
function notifRowMs(n) {
    const t = Date.parse(n && (n.created_at || n.createdAt) || '');
    return Number.isFinite(t) ? t : 0;
}
function beginNotifAck() {
    _notifEpoch += 1;
    _notifAckSnap = {
        ids: Object.assign({}, _notifAckIds),
        watermark: _notifAckWatermark,
        all: _notifAckAll
    };
    try {
        window.__tmrNotifReadAt = Date.now();
        window.__tmrNotifAckUntil = 0;
    } catch (e) {}
    return _notifEpoch;
}
function settleNotifAck() {
    _notifAckSnap = null;
    try { window.__tmrNotifAckUntil = Date.now(); } catch (e) {}
}
function cancelNotifAck() {
    if (_notifAckSnap) {
        _notifAckIds = _notifAckSnap.ids;
        _notifAckWatermark = _notifAckSnap.watermark;
        _notifAckAll = _notifAckSnap.all;
    }
    _notifAckSnap = null;
    _notifEpoch += 1;
    try {
        window.__tmrNotifReadAt = 0;
        window.__tmrNotifAckUntil = 0;
    } catch (e) {}
}
function rememberNotifReads(rows, markAll) {
    const list = Array.isArray(rows) ? rows : [];
    let maxMs = _notifAckWatermark;
    list.forEach(function (n) {
        if (!n || n.id == null) return;
        const ms = notifRowMs(n);
        _notifAckIds[String(n.id)] = ms || Date.now();
        if (ms > maxMs) maxMs = ms;
    });
    if (markAll) {
        _notifAckAll = true;
        if (maxMs) _notifAckWatermark = maxMs;
    }
}
// Header badges fetch /unread-count on their own. A count that was already in
// flight when the member marked read, or that started before the save
// finished, is the old number.
function tmrNotifCountIsStale(startedAt) {
    if (!startedAt) return false;
    let readAt = 0;
    let until = 0;
    try {
        readAt = window.__tmrNotifReadAt || 0;
        until = window.__tmrNotifAckUntil || 0;
    } catch (e) {}
    if (readAt && startedAt <= readAt) return true;
    if (readAt && !until) return true;
    if (until && startedAt < until) return true;
    return false;
}
function applyNotifSnapshot(rows, serverUnread) {
    const list = Array.isArray(rows) ? rows : [];
    let visibleServerUnread = 0;
    const out = list.map(function (n) {
        const copy = Object.assign({}, n);
        if (!copy.is_read) visibleServerUnread += 1;
        const id = String(copy.id);
        const ms = notifRowMs(copy);
        const ackMs = _notifAckIds[id];
        if (ackMs && ms > ackMs) {
            delete _notifAckIds[id];
        } else if (ackMs || (_notifAckWatermark && ms && ms < _notifAckWatermark)) {
            copy.is_read = true;
        }
        return copy;
    });
    const visibleNow = out.filter(function (n) { return !n.is_read; }).length;
    const hidden = Math.max(0, (Number(serverUnread) || 0) - visibleServerUnread);
    return { notifications: out, unreadCount: visibleNow + (_notifAckAll ? 0 : hidden) };
}
function setNotifSaveError(message) {
    _notifSaveError = message || '';
    const el = document.getElementById('notifSaveError');
    if (!el) return;
    el.hidden = !_notifSaveError;
    el.textContent = _notifSaveError;
}
window.tmrNotifCountIsStale = tmrNotifCountIsStale;
window.__tmrBeginNotifAck = beginNotifAck;
window.__tmrSettleNotifAck = settleNotifAck;
window.__tmrCancelNotifAck = cancelNotifAck;
window.__tmrRememberReads = rememberNotifReads;
let _notifAuthListenerBound = false; // declared before initNotifications IIFE (TDZ fix)
let _notifAuthFailures = 0;
let _notifPauseUntil = 0;
let _notifAuthWarned = false;
let _notifVisibilityBound = false;

function hasBackendNotificationSession() {
    if (!window.api || typeof api.isLoggedIn !== 'function') return false;
    if (typeof api.loadTokens === 'function') {
        try { api.loadTokens(); } catch (error) {}
    }
    return !!(api.isLoggedIn() && (api.token || api.refreshToken));
}

function hasFrontendAuthSession() {
    return !!(window.auth && typeof auth.isLoggedIn === 'function' && auth.isLoggedIn());
}

(function initNotifications() {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', setupNotifications);
    } else {
        setupNotifications();
    }
})();

function stopNotificationsPolling() {
    if (_notifPollTimer) {
        clearInterval(_notifPollTimer);
        _notifPollTimer = null;
    }
    _notifPollIntervalMs = null;
}

// Run the timer at the cadence the current tab state deserves, replacing it only
// when the cadence actually changes so visibilitychange churn cannot orphan it.
function startNotificationsPolling() {
    const wanted = (typeof document !== 'undefined' && document.hidden)
        ? TMR_NOTIF_POLL_HIDDEN_MS
        : TMR_NOTIF_POLL_VISIBLE_MS;
    if (_notifPollTimer && _notifPollIntervalMs === wanted) return;
    stopNotificationsPolling();
    _notifPollIntervalMs = wanted;
    _notifPollTimer = setInterval(fetchNotifications, wanted);
}

function bindNotificationVisibility() {
    if (_notifVisibilityBound || typeof document === 'undefined') return;
    _notifVisibilityBound = true;
    document.addEventListener('visibilitychange', function () {
        if (!_notifPollTimer && !_notifPauseUntil) return;
        startNotificationsPolling();
        // Coming back to the tab is the moment the user expects to be current.
        if (!document.hidden) fetchNotifications();
    });
}


async function setupNotifications() {
    // Ensure a notifications container exists
    addNotificationDropdown();

    // Bind bell click. Skip when the trigger carries its own inline onclick
    // (the forum header and the sitewide global-nav bell both do) -- that
    // inline handler survives even when the sitewide nav re-renders the
    // account chip (login/logout, tab-visibility refresh) and destroys/
    // recreates the #notificationsBtn node, whereas a listener attached here
    // would be silently orphaned on the old node.
    const bell = getNotificationTrigger();
    if (bell && !bell.getAttribute('onclick')) {
        bell.addEventListener('click', toggleNotificationsDropdown);
    }

    // Close dropdown on outside click. A row click re-renders the list before
    // the event finishes bubbling, which detaches the target. contains() then
    // says the click was outside and the panel snaps shut. composedPath is the
    // path from when the click started, so a click inside the panel stays inside.
    document.addEventListener('click', function(e) {
        const dropdown = getNotificationsContainer();
        const bellBtn = getNotificationTrigger();
        if (!dropdown || !bellBtn) return;
        const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
        if (path.indexOf(dropdown) !== -1 || path.indexOf(bellBtn) !== -1) return;
        if (dropdown.contains(e.target) || bellBtn.contains(e.target)) return;
        dropdown.style.display = 'none';
    });

    if (!_notifAuthListenerBound) {
        _notifAuthListenerBound = true;
        // The sitewide nav resolves the logged-in user asynchronously and
        // re-renders on login/logout without a page reload. Re-check session
        // state each time instead of only once at initial page load, or the
        // badge/polling can get stuck on whatever state existed at load.
        window.addEventListener('tmr-auth-changed', refreshNotificationSession);
    }

    await refreshNotificationSession();
}

async function refreshNotificationSession() {
    // Wait for API to be ready then start polling
    if (window.api) {
        try { await api.ready; } catch(e) {}
    }
    // Start polling for notifications (works with backend or localStorage)
    const loggedIn = hasBackendNotificationSession() &&
        (!window.auth || typeof auth.isLoggedIn !== 'function' || hasFrontendAuthSession());
    if (loggedIn) {
        // A fresh session invalidates any auth backoff from the previous one.
        _notifAuthFailures = 0;
        _notifPauseUntil = 0;
        _notifAuthWarned = false;
        bindNotificationVisibility();
        await fetchNotifications();
        startNotificationsPolling();
    } else {
        stopNotificationsPolling();
        _notifPauseUntil = 0;
        updateNotifBadge(0);
        clearNotificationToasts();
    }
}

function getNotificationTrigger() {
    // Prefer a VISIBLE bell. On the homepage the sitewide global-nav bell
    // (#notificationsBtn) is display:none and the visible bell lives in the
    // baked premium header (#homeNotifBtn); anchoring the dropdown to the
    // hidden node would drop it at 0,0.
    var ids = ['notificationsBtn', 'notificationBtn', 'homeNotifBtn'];
    var firstFound = null;
    for (var i = 0; i < ids.length; i++) {
        var el = document.getElementById(ids[i]);
        if (!el) continue;
        if (firstFound === null) firstFound = el;
        if (el.offsetParent !== null || el.getClientRects().length) return el;
    }
    return firstFound;
}

// A legacy #notificationsPanel counts as the real container ONLY when it is a
// populated, visible panel (e.g. the notifications page). Some pages (the
// sportsbook board) ship an EMPTY, force-hidden <div id="notificationsPanel">
// stub; latching onto it made the bell a dead click target -- toggle set
// display:block on an element pinned to display:none !important, so the panel
// never opened and the real #notificationsDropdown was never built.
function isUsablePanel(el) {
    if (!el) return false;
    if (el.hasAttribute('hidden')) return false;
    if (!el.children || el.children.length === 0) return false;
    return true;
}

function getNotificationsContainer() {
    const dropdown = document.getElementById('notificationsDropdown');
    if (dropdown) return dropdown;
    const panel = document.getElementById('notificationsPanel');
    return isUsablePanel(panel) ? panel : null;
}

function getNotificationsListElement() {
    return document.getElementById('notificationsList');
}

function getUnreadCountElement() {
    return document.getElementById('unreadCount');
}

function addNotificationDropdown() {
    // Reuse the legacy notifications panel ONLY when it is a real, populated,
    // visible panel. An empty/hidden stub must not block building the dropdown.
    if (isUsablePanel(document.getElementById('notificationsPanel'))) return;

    // Only add the dropdown container if it doesn't exist yet
    if (document.getElementById('notificationsDropdown')) return;

    // Inject styles
    if (!document.getElementById('notifications-styles')) {
        const style = document.createElement('style');
        style.id = 'notifications-styles';
        style.textContent = `
            /* v2 design system (matches the approved homepage): light panel,
               navy header, teal accents, Barlow Condensed display type. */
            .notifications-dropdown {
                position: fixed;
                top: 60px;
                right: 20px;
                width: 392px;
                max-width: calc(100vw - 20px);
                max-height: 72vh;
                background: #FFFFFF;
                border: 1px solid #B7C8DA;
                border-radius: 12px;
                box-shadow: 0 18px 44px rgba(7, 24, 42, 0.22);
                z-index: 100000;
                display: none;
                overflow: hidden;
                font-family: Inter, 'Segoe UI', Arial, sans-serif;
            }

            .notifications-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 13px 16px;
                background: #08192B;
                border-bottom: 1px solid rgba(255, 255, 255, 0.10);
            }

            .notifications-header h4 {
                font-family: 'Barlow Condensed', Inter, sans-serif;
                margin: 0;
                color: #fff;
                font-size: 19px;
                font-weight: 900;
                letter-spacing: .03em;
                text-transform: uppercase;
            }

            .notifications-header button {
                background: transparent;
                border: none;
                color: #7FEBDC;
                cursor: pointer;
                font-size: 12.5px;
                font-weight: 800;
                padding: 4px 7px;
                border-radius: 6px;
                transition: background .15s, color .15s;
            }
            .notifications-header button:hover {
                background: rgba(34, 210, 192, 0.14);
                color: #A9F5EA;
                text-decoration: none;
            }
            .notifications-save-error {
                margin: 0;
                padding: 8px 14px;
                background: #FEF2F2;
                color: #991B1B;
                font-size: 13px;
                font-weight: 700;
            }

            .notifications-list {
                max-height: calc(72vh - 104px);
                overflow-y: auto;
            }

            .notification-item {
                display: flex;
                align-items: flex-start;
                gap: 12px;
                padding: 12px 16px;
                border-bottom: 1px solid #D2DEEA;
                cursor: pointer;
                transition: background 0.13s;
                position: relative;
            }
            .notification-item:last-child { border-bottom: 0; }
            .notification-item:hover { background: #F6F9FC; }
            .notification-item.unread { background: #DEF4F2; }
            .notification-item.unread:hover { background: #CFEFEB; }

            .notification-icon {
                width: 36px;
                height: 36px;
                border-radius: 9px;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                margin-top: 1px;
            }
            .notification-icon svg { width: 18px; height: 18px; display: block; }

            /* Type tones: soft tinted chip + matching stroke, v2 palette. */
            .notification-icon.tone-win     { background: #DFF3E8; color: #0A8B4E; }
            .notification-icon.tone-loss    { background: #FAE9E7; color: #BC372E; }
            .notification-icon.tone-like    { background: #FAE9E7; color: #D1495B; }
            .notification-icon.tone-follow  { background: #EBE7F9; color: #5940AE; }
            .notification-icon.tone-reply   { background: #DEF4F2; color: #07736D; }
            .notification-icon.tone-tail    { background: #DFF3E8; color: #0B6B43; }
            .notification-icon.tone-fade    { background: #FBF1D8; color: #8A6200; }
            .notification-icon.tone-mention { background: #E3ECFB; color: #1E5BBF; }
            .notification-icon.tone-forum   { background: #E6EDF5; color: #2E4459; }
            .notification-icon.tone-mod     { background: #FBF1D8; color: #B98505; }
            .notification-icon.tone-message { background: #DEF4F2; color: #07736D; }
            .notification-icon.tone-challenge{background: #FBF1D8; color: #B98505; }
            .notification-icon.tone-premium { background: #FBF1D8; color: #B98505; }
            .notification-icon.tone-system  { background: #E6EDF5; color: #2E4459; }

            .notification-content { flex: 1; min-width: 0; }

            .notification-message {
                font-size: 13.5px;
                line-height: 1.45;
                color: #07182A;
                overflow-wrap: anywhere;
            }
            .notification-message .res-win  { color: #0A8B4E; font-weight: 800; }
            .notification-message .res-loss { color: #BC372E; font-weight: 800; }

            .notification-time {
                font-size: 11.5px;
                color: #5E7590;
                font-weight: 600;
                margin-top: 3px;
            }

            .notification-empty {
                padding: 36px 20px;
                text-align: center;
                color: #5E7590;
                font-size: 13.5px;
            }

            .notification-dot {
                width: 8px;
                height: 8px;
                background: #0C948C;
                border-radius: 50%;
                margin-top: 6px;
                flex-shrink: 0;
                box-shadow: 0 0 0 3px rgba(12, 148, 140, 0.16);
            }

            /* The bell is a peek at the latest alerts; this is the way through to
               the full archive + per-type settings on /notifications/. */
            .notifications-footer {
                display: block;
                padding: 12px 16px;
                text-align: center;
                background: #F6F9FC;
                border-top: 1px solid #D2DEEA;
                color: #07736D;
                font-size: 13.5px;
                font-weight: 800;
                text-decoration: none;
            }
            .notifications-footer:hover { background: #DEF4F2; color: #0C948C; text-decoration: none; }

            .notification-item.no-destination { cursor: default; }
            .notification-actor {
                color: #07736D;
                font-weight: 800;
                text-decoration: none;
                cursor: pointer;
            }
            .notification-actor:hover { text-decoration: underline; }
            .notification-actor--disabled {
                color: #5E7590;
                font-weight: 700;
                cursor: not-allowed;
                text-decoration: line-through;
            }
        `;
        document.head.appendChild(style);
    }

    // Create dropdown element
    const dropdown = document.createElement('div');
    dropdown.id = 'notificationsDropdown';
    dropdown.className = 'notifications-dropdown';
    dropdown.innerHTML = `
        <div class="notifications-header">
            <h4>Notifications</h4>
            <button type="button" onclick="if(window.__tmrMarkAllNotificationsRead){window.__tmrMarkAllNotificationsRead(event);}">Mark all read</button>
        </div>
        <p id="notifSaveError" class="notifications-save-error" hidden></p>
        <div class="notifications-list" id="notificationsList">
            <div class="notification-empty">No notifications yet</div>
        </div>
        <a class="notifications-footer" href="/notifications/">View all notifications</a>
    `;
    document.body.appendChild(dropdown);
}

async function fetchNotifications() {
    // Backend API is mandatory
    if (!window.api || typeof api.getNotifications !== 'function') return;

    // Check if user is logged in via API
    if (!hasBackendNotificationSession()) return;

    // Paused after an auth failure. The timer keeps running so the very next
    // tick after the backoff expires picks the session back up on its own.
    if (_notifPauseUntil && Date.now() < _notifPauseUntil) return;

    const epoch = _notifEpoch;
    const startedAt = Date.now();
    try {
        const data = await api.getNotifications({ limit: 20 });
        // Mark read won while this snapshot was on the wire, or this request
        // started before the save finished. Drop it. The next poll reads the
        // saved state. A newer alert still arrives on that later poll.
        if (epoch !== _notifEpoch || tmrNotifCountIsStale(startedAt)) return;
        const applied = applyNotifSnapshot(
            data.notifications || [],
            data.unreadCount ?? data.unread_count ?? 0
        );
        _notifCache.notifications = applied.notifications;
        _notifCache.unreadCount = applied.unreadCount;

        // Recovered.
        if (_notifAuthFailures || _notifPauseUntil) {
            _notifAuthFailures = 0;
            _notifPauseUntil = 0;
            _notifAuthWarned = false;
        }

        updateNotifBadge(_notifCache.unreadCount);
        maybeToastNewNotifications(_notifCache.notifications);

        // If the dropdown is currently visible, re-render
        const dropdown = document.getElementById('notificationsDropdown');
        if (dropdown && dropdown.style.display === 'block') {
            renderNotificationsList(_notifCache.notifications);
        }
    } catch (err) {
        if (epoch !== _notifEpoch) return;
        if (err && (err.status === 401 || err.status === 403)) {
            // AUTH_PAUSE_20260819: this used to call stopNotificationsPolling(),
            // which killed the bell for the rest of the page's life -- badge
            // stuck at 0, no alert (including a graded pick) ever arriving again
            // until a full reload. backend-api.js refreshes the access token on
            // the next request, and the codebase deliberately never auto-logs a
            // user out, so a 401 is a pause, not a death. Back off, keep the
            // timer, recover silently on the first success.
            _notifPauseUntil = Date.now() + TMR_NOTIF_AUTH_BACKOFF_MS[
                Math.min(_notifAuthFailures, TMR_NOTIF_AUTH_BACKOFF_MS.length - 1)
            ];
            _notifAuthFailures += 1;
            updateNotifBadge(0);
            if (!_notifAuthWarned) {
                _notifAuthWarned = true; // once per outage, not once per tick
                console.warn('[Notifications] Session not accepted; pausing polling until it refreshes.');
            }
            return;
        }
        console.error('[Notifications] Fetch error:', err);
    }
}

function updateNotifBadge(count) {
    const badges = [
        document.getElementById('notifBadge'),
        document.getElementById('notificationBadge'),
        document.getElementById('homeNotifBadge')
    ].filter(Boolean);
    const unreadCount = getUnreadCountElement();

    const n = Number(count) || 0;
    badges.forEach(function(badge) {
        if (n > 0) {
            badge.hidden = false;
            badge.textContent = n > 99 ? '99+' : String(n);
            badge.style.display = (badge.id === 'notifBadge' || badge.id === 'homeNotifBadge') ? 'inline' : 'block';
        } else {
            // Zero unread: hide AND empty it. Leaving a literal "0" behind meant
            // any stylesheet that re-showed the span painted a red "0" pill.
            // .v2nav-badge display rules outrank the hidden attribute, so the
            // inline display has to go too.
            badge.hidden = true;
            badge.style.display = 'none';
            badge.textContent = '';
        }
    });

    if (unreadCount) {
        unreadCount.textContent = count > 99 ? '99+' : String(count || 0);
    }
}

function positionNotificationsDropdown(dropdown) {
    // Anchor under the actual bell instead of a hardcoded top/right guess --
    // header height/layout differs across pages (forum's own header vs. the
    // sitewide global nav vs. mobile).
    const bell = getNotificationTrigger();
    if (!bell || dropdown.id !== 'notificationsDropdown') return;
    const rect = bell.getBoundingClientRect();
    // clientWidth, not innerWidth: innerWidth counts a desktop scrollbar.
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(380, vw - 20);
    let left = rect.right - width;
    left = Math.max(10, Math.min(left, vw - width - 10));
    dropdown.style.width = width + 'px';
    dropdown.style.left = left + 'px';
    dropdown.style.right = 'auto';
    // On phones the bell sits low in the scrolled menu panel, so "under the
    // bell" put most of the panel (up to 72vh tall) below the screen. Keep the
    // whole panel on screen. 20261118
    let top = Math.round(rect.bottom + 10);
    const maxTop = Math.round(vh - vh * 0.72 - 10);
    if (top > maxTop) top = Math.max(10, maxTop);
    dropdown.style.top = top + 'px';
}

function toggleNotificationsDropdown(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();

    const dropdown = getNotificationsContainer();
    if (!dropdown) return;

    if (dropdown.style.display === 'block') {
        dropdown.style.display = 'none';
    } else {
        positionNotificationsDropdown(dropdown);
        dropdown.style.display = 'block';
        renderNotificationsList(_notifCache.notifications);
        // Refresh from server when opened
        fetchNotifications();
    }
}

function renderNotificationsList(notifications) {
    const list = getNotificationsListElement();
    if (!list) return;

    if (!notifications || notifications.length === 0) {
        list.innerHTML = '<div class="notification-empty">No notifications yet</div>';
        return;
    }

    list.innerHTML = notifications.map(n => {
        const tone = getNotifTone(n.type);
        const isRead = n.is_read;
        const timeStr = timeAgo(n.created_at);
        const actor = getNotifActor(n);

        // Always an inline SVG keyed to the alert type -- never a font glyph or a
        // remote avatar, so there are no empty tinted boxes or broken images.
        const iconHtml = `<div class="notification-icon tone-${tone}" aria-hidden="true">${getNotifIconSvg(n.type)}</div>`;

        const destination = getNotificationDestination(n) || (actor.available ? actor.href : null);
        const rowClass = destination ? '' : 'no-destination';

        return `
            <div class="notification-item ${isRead ? '' : 'unread'} ${rowClass}" data-type="${getLegacyFilterType(n.type)}" onclick="if(window.__tmrHandleNotifClick){window.__tmrHandleNotifClick('${n.id}', null, event);}">
                ${iconHtml}
                <div class="notification-content">
                    <div class="notification-message">${renderNotifMessage(n, actor)}</div>
                    <div class="notification-time">${timeStr}</div>
                </div>
                ${isRead ? '' : '<div class="notification-dot"></div>'}
            </div>
        `;
    }).join('');
}

// Resolve the actor (the user who triggered the notification) straight from the
// payload -- related_user_id + the joined username/display_name/avatar. Never
// from the message display text. When related_user_id points at a deleted or
// deactivated account the LEFT JOIN yields no username, so we mark it
// unavailable and render a disabled (non-link) state instead of a broken URL.
function getNotifActor(notification) {
    if (!notification) return { referenced: false, available: false, username: '', display: '', href: null };
    const id = notification.related_user_id || notification.relatedUserId || notification.actor_id || notification.actorId;
    const username = notification.username || notification.actor_username || notification.from_username || '';
    const display = notification.display_name || notification.displayName || username || '';
    const referenced = !!(id || username);
    const available = !!username;
    return {
        referenced: referenced,
        available: available,
        username: username,
        display: display,
        href: available ? '/profile/?user=' + encodeURIComponent(username) : null
    };
}

// Turn the actor's leading name in the message into a profile link. Only the
// payload's real display_name/username is linkified (never arbitrary text), and
// only when it is the leading token, so we never fabricate a URL from copy.
// Never render a raw object, JSON.stringify payload, or arbitrary metadata as
// notification text. Coerce non-strings and serialized-object content to a safe,
// human-readable fallback so a malformed/legacy row can never leak backend fields.
function coerceSafeNotifText(notification) {
    var type = String((notification && notification.type) || '').toLowerCase();
    var fallback = type === 'support_submission' ? 'New support request' : 'New notification';
    var raw = notification && (notification.message != null ? notification.message : notification.content);
    if (raw == null) return fallback;
    if (typeof raw !== 'string') return fallback;
    var trimmed = raw.trim();
    if (trimmed && (trimmed.charAt(0) === '{' || trimmed.charAt(0) === '[')) {
        try {
            var parsed = JSON.parse(trimmed);
            if (parsed && typeof parsed === 'object') return fallback;
        } catch (e) { /* not JSON -> render as-is */ }
    }
    return scrubFollowDisplay(type, raw);
}

function scrubFollowDisplay(type, text) {
    if (!/^follow_(new_thread|new_post|new_pick|grade)$/.test(type)) return text;
    const leaked = /(^|[^A-Za-z])[+\-]\d{2,4}\b/.test(text)
        || /\d+\.5\b/.test(text)
        || / @ /.test(text)
        || /\b(over|under)\b/i.test(text)
        || /created a new thread:/i.test(text)
        || /replied in:/i.test(text)
        || /\bpicked\b/i.test(text);
    if (!leaked) return text;
    if (type === 'follow_new_pick') return 'Someone you follow locked a new pick. The play stays private until you buy it or it is graded.';
    if (type === 'follow_grade') return 'Someone you follow had picks graded. The verified record is on their profile.';
    if (type === 'follow_new_post') return 'Someone you follow posted in the forum.';
    return 'Someone you follow started a forum thread.';
}

function renderNotifMessage(notification, actor) {
    const message = coerceSafeNotifText(notification);
    const safe = escapeHtml(message);
    if (!actor || !actor.referenced) return highlightResult(safe, notification.type);

    const token = [actor.display, actor.username].find(function(t) {
        return t && message.indexOf(t) === 0;
    });
    if (!token) return highlightResult(safe, notification.type); // name not leading
    const safeToken = escapeHtml(token);
    const rest = highlightResult(safe.slice(safeToken.length), notification.type);
    const inner = actor.available
        ? '<a href="' + actor.href + '" class="notification-actor" onclick="handleActorClick(event, \'' + notification.id + '\')">' + safeToken + '</a>'
        : '<span class="notification-actor notification-actor--disabled" title="This account is no longer available">' + safeToken + '</span>';
    return inner + rest;
}

// Color ONLY the result word and the unit amount (green win / red loss) inside
// an already-escaped message -- never the whole row. Operates on escaped text,
// so the inserted <span>s are the only markup. Applied to graded-pick alerts
// and any message that carries an explicit +/- unit figure.
function highlightResult(safeHtml, type) {
    if (!safeHtml) return safeHtml;
    const t = String(type || '').toLowerCase();
    const isWin = /win|won/.test(t);
    const isLoss = /lost|loss/.test(t);
    let out = safeHtml;
    // Standalone result words FIRST, while the string still has no <span> markup
    // (the class names below contain "win"/"loss", so doing this after would
    // re-match inside the attribute and corrupt the HTML).
    if (isWin) out = out.replace(/\b(won|win)\b/gi, '<span class="res-win">$1</span>');
    if (isLoss) out = out.replace(/\b(lost|loss)\b/gi, '<span class="res-loss">$1</span>');
    // Then signed unit amounts, e.g. "+2.5 units", "-1 unit".
    out = out.replace(/([+\-]\d+(?:\.\d+)?\s*units?)/gi, function(m) {
        const cls = m.trim().charAt(0) === '-' ? 'res-loss' : 'res-win';
        return '<span class="' + cls + '">' + m + '</span>';
    });
    return out;
}

// Click on the actor name/avatar: mark read (awaited so it persists) then open
// the profile. stopPropagation prevents the row handler firing a second time.
function handleActorClick(e, notifId) {
    if (e) { if (e.stopPropagation) e.stopPropagation(); if (e.preventDefault) e.preventDefault(); }
    const notification = _notifCache.notifications.find(function(x){ return String(x.id) === String(notifId); });
    const actor = getNotifActor(notification);
    if (!actor.available) return;
    handleNotifClick(notifId, actor.href);
}

function getLegacyFilterType(type) {
    const normalized = String(type || '').toLowerCase();
    if (normalized.indexOf('follow_new_pick') !== -1 || normalized === 'follow_grade' || normalized === 'follow_public_pick') return 'picks';
    if (normalized.indexOf('follow_new_thread') !== -1 || normalized.indexOf('follow_new_post') !== -1) return 'alerts';
    if (normalized.indexOf('forum') !== -1) return 'alerts';
    if (['friend_request', 'friend_accept', 'follow', 'profile_view', 'mention', 'like', 'comment', 'milestone_congrats', 'award_received'].includes(normalized)) return 'social';
    if (['challenge_invite', 'challenge_result', 'challenge', 'system'].includes(normalized)) return 'alerts';
    if (['pick_won', 'pick_lost', 'bet_won', 'bet_lost', 'pick_graded'].includes(normalized)) return 'picks';
    return 'all';
}

function getNotifIconClass(type) {
    const map = {
        friend_request: 'friend', friend_accept: 'friend', profile_view: 'friend',
        new_message: 'message', message: 'message',
        forum_thread_reply: 'message', forum_post_reply: 'message',
        forum_mention: 'message', forum_post_like: 'friend',
        follow_new_thread: 'message', follow_new_post: 'message', follow_new_pick: 'bet', follow_grade: 'bet', follow_public_pick: 'bet',
        challenge_invite: 'challenge', challenge_result: 'challenge', challenge: 'challenge',
        pick_won: 'bet', pick_lost: 'bet', bet_won: 'bet', bet_lost: 'bet',
        premium_upgrade: 'premium', premium_expired: 'premium',
        mention: 'message', system: 'system'
    };
    return map[type] || 'system';
}

// Map a notification type to a colour tone (drives the icon chip + stroke).
function getNotifTone(type) {
    const t = String(type || '').toLowerCase();
    if (t === 'award_received' || t === 'milestone_congrats' || t.indexOf('award') !== -1 || t.indexOf('milestone') !== -1) return 'challenge';
    if (/pick_won|bet_won/.test(t) || (t.indexOf('graded') !== -1 && /win|won/.test(t))) return 'win';
    if (/pick_lost|bet_lost/.test(t) || (t.indexOf('graded') !== -1 && /lost|loss/.test(t))) return 'loss';
    if (t.indexOf('like') !== -1) return 'like';
    if (t === 'friend_request' || t === 'friend_accept' || t === 'follow' || t === 'profile_view' || t === 'forum_thread_follow' || t === 'follow_grade' || t === 'follow_public_pick' || t.indexOf('follow_new') !== -1) return 'follow';
    if (t.indexOf('mention') !== -1) return 'mention';
    if (t === 'forum_mod_action') return 'mod';
    if (t === 'pick_tail') return 'tail';
    if (t === 'pick_fade') return 'fade';
    if (t === 'comment' || t.indexOf('reply') !== -1 || t.indexOf('subscription') !== -1 || t.indexOf('quote') !== -1) return 'reply';
    if (t === 'new_message' || t === 'message') return 'message';
    if (t === 'poll_results') return 'challenge';
    if (t.indexOf('challenge') !== -1) return 'challenge';
    if (t.indexOf('premium') !== -1) return 'premium';
    if (t.indexOf('forum') !== -1) return 'forum';
    return 'system';
}

// Inline SVG icons (stroke = currentColor). Always render regardless of whether
// a font icon library is loaded on the host page -- this is what replaces the
// empty FontAwesome boxes. 24x24 viewBox, 2px stroke, rounded.
const NOTIF_SVG = {
    win:    '<path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="9"/>',
    loss:   '<circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/>',
    like:   '<path d="M20.8 8.6a5 5 0 0 0-8.8-3.2A5 5 0 0 0 3.2 8.6c0 3.6 4.2 6.7 8.8 10.4 4.6-3.7 8.8-6.8 8.8-10.4z"/>',
    follow: '<circle cx="9" cy="8" r="3.2"/><path d="M4 19c0-2.8 2.2-5 5-5s5 2.2 5 5"/><path d="M18 8v6M15 11h6"/>',
    reply:  '<path d="M21 12a7 7 0 0 1-7 7H7l-4 3V9a7 7 0 0 1 7-7h4a7 7 0 0 1 7 7z"/>',
    mention:'<circle cx="12" cy="12" r="4"/><path d="M16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1"/>',
    tail:   '<path d="M7 10v11H3V10zM7 10l4-8a3 3 0 0 1 3 3v4h5.5a2 2 0 0 1 2 2.3l-1.4 8a2 2 0 0 1-2 1.7H7"/>',
    fade:   '<path d="M17 14V3h4v11zM17 14l-4 8a3 3 0 0 1-3-3v-4H4.500a2 2 0 0 1-2-2.3l1.400-8a2 2 0 0 1 2-1.7H17"/>',
    mod:    '<path d="M12 3l7 3v5c0 4.4-3 8.3-7 9.5C8 19.3 5 15.4 5 11V6z"/><path d="M9.5 12l1.8 1.8 3.2-3.6"/>',
    message:'<path d="M4 5h16v11H8l-4 3z"/>',
    challenge:'<path d="M7 4h10v3a5 5 0 0 1-10 0z"/><path d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3M9 15h6M10 15l-.5 4h5l-.5-4"/>',
    premium:'<path d="M4 8l4 3 4-6 4 6 4-3-2 10H6z"/>',
    forum:  '<path d="M4 5h16v10H10l-4 3v-3H4z"/>',
    system: '<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/>'
};

function getNotifIconSvg(type) {
    const inner = NOTIF_SVG[getNotifTone(type)] || NOTIF_SVG.system;
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
         + 'stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>';
}

function getNotificationDestination(notification) {
    const type = String(notification?.type || '').toLowerCase();
    const resourceType = String(notification?.resource_type || notification?.resourceType || '').toLowerCase();
    const relatedThreadId = notification?.related_thread_id || notification?.relatedThreadId;
    const relatedPostId = notification?.related_post_id || notification?.relatedPostId;
    const threadId = notification?.thread_id || notification?.threadId || relatedThreadId || (resourceType === 'forum_thread' ? notification?.resource_id || notification?.resourceId : null);
    const postId = notification?.post_id || notification?.postId || relatedPostId || (resourceType === 'forum_post' ? notification?.resource_id || notification?.resourceId : null);

    // WIN_RECEIPT_20261224: a public win opens its Verified Receipt, ready to share.
    if (resourceType === 'win_receipt') {
        const wonId = Number(notification?.resource_id || notification?.resourceId);
        if (Number.isInteger(wonId) && wonId > 0) return '/root-zoo/?receipt=' + wonId;
    }
    if (type === 'follow_new_pick') {
        const seller = notification?.username || notification?.actor_username || notification?.from_username;
        return seller ? '/marketplace/seller/?u=' + encodeURIComponent(seller) : '/marketplace/';
    }
    // FOLLOW_PUBLIC_PICK_20261125: a followed member's PUBLIC pick opens that
    // member's picks, never the viewer's own My Picks.
    if (type === 'follow_public_pick') {
        const author = notification?.username || notification?.actor_username || notification?.from_username;
        return author ? '/profile/?user=' + encodeURIComponent(author) + '&view=picks' : '/feed/?filter=following';
    }
    if (type === 'follow_grade') {
        const capper = notification?.username || notification?.actor_username || notification?.from_username;
        return capper ? '/profile/?user=' + encodeURIComponent(capper) : '/feed/?filter=following';
    }
    if (type === 'award_received') {
        // Land on the recipient's own Awards Received tab.
        const me = (window.auth && auth.currentUser && auth.currentUser.username) || notification?.username;
        return me ? '/profile/?user=' + encodeURIComponent(me) + '#awards' : '/profile/#awards';
    }
    // NOTIFY_MILESTONE_POST_20261117: Congrats and comments on a milestone (a new
    // member's join post included) open that card, not the Milestones list or nowhere.
    if (type === 'milestone_congrats' || type === 'milestone_comment' || resourceType === 'milestone') {
        const mid = notification?.resource_id || notification?.resourceId;
        if (mid && /^\d+$/.test(String(mid))) return '/feed/?post=' + encodeURIComponent('milestone:' + mid);
        if (type === 'milestone_congrats') return '/feed/?filter=milestones';
    }
    if (type === 'friend_request' || type === 'friend_accept') return '/friends/';
    if (type === 'new_message' || type === 'message') {
        // Deep-link straight into the conversation with the sender so the row
        // click opens the thread ready to reply, not the generic inbox.
        const un = notification?.sender_username || notification?.from_username || notification?.username || notification?.actor_username;
        return un ? '/messages/?to=' + encodeURIComponent(un) : '/messages/';
    }
    // NOTIFY_LINKS_20261114: every challenge family opens its own page. Video
    // game challenges live in the Arena, coin challenges open the exact
    // challenge, and the free net-units challenges open /root-zoo/challenges/.
    if (type.indexOf('gaming_') === 0 || type.indexOf('arena_') === 0) return '/arena/';
    if (type.indexOf('tmr_challenge') === 0 || resourceType === 'tmr_challenge') {
        const cid = notification?.resource_id || notification?.resourceId;
        return cid ? '/root-zoo/tmr-challenges/?id=' + encodeURIComponent(cid) : '/root-zoo/tmr-challenges/';
    }
    if (type.indexOf('challenge') === 0) return '/root-zoo/challenges/';
    // OUTCOME_ALERTS_20261114: the result of a pick you tailed, faded or linked opens its verified receipt.
    if (resourceType === 'pick_receipt') {
        const rid = notification?.resource_id || notification?.resourceId;
        return rid ? '/pick/?id=' + encodeURIComponent(rid) : '/feed/';
    }
    // A tail or fade on one of your public open picks opens that card in the feed.
    if (resourceType === 'open_pick') {
        const oid = notification?.resource_id || notification?.resourceId;
        return oid ? '/feed/?post=' + encodeURIComponent('openpick:' + oid) : '/feed/';
    }
    // A feed alert (like, comment, quote, mention) opens the post it is about.
    if (resourceType === 'feed_post') {
        const fid = notification?.resource_id || notification?.resourceId;
        return fid ? '/root-zoo/?post=' + encodeURIComponent(fid) : '/root-zoo/';
    }
    if (type === 'premium_upgrade' || type === 'premium_expired') return '/premium/';
    // Graded poll -> the permanent final results page with everyone's standings.
    if (type === 'poll_results' || resourceType === 'poll_results') {
        const rid = notification?.resource_id || notification?.resourceId;
        return rid ? '/polls/history/?poll=' + encodeURIComponent(rid) : '/polls/history/';
    }
    // Daily featured Prediction Quiz reminder -> deep-link straight to the quiz.
    if (type === 'daily_quiz' || resourceType === 'quiz') {
        const qid = notification?.resource_id || notification?.resourceId;
        return qid ? '/polls/#poll-' + encodeURIComponent(qid) : '/polls/';
    }
    if (type.indexOf('forum') !== -1 || resourceType === 'forum_thread' || resourceType === 'forum_post') {
        // thread_area (from GET /api/notifications) says which frontend owns the
        // thread: Live Chat topics open in The Root Zoo, everything
        // else keeps the betting forum destination.
        var forumBase = String(notification?.thread_area || '').toLowerCase() === 'sports_talk' ? '/root-zoo/?board=chat' : '/forum/';
        return threadId ? forumBase + (forumBase.indexOf('?') === -1 ? '?' : '&') + 'thread=' + encodeURIComponent(threadId) + (postId ? '#post-' + encodeURIComponent(postId) : '') : forumBase;
    }
    // Own-pick alerts (graded/won/lost/pushed, liked, commented) carry the pick
    // id -- deep-link straight to that pick in My Picks so the row click opens
    // the exact result, not the generic list. The sportsbook page reads ?pick=
    // and highlights the card. ('like'/'comment' types are only ever created by
    // the pick like/comment routes; forum likes are 'forum_post_like' and are
    // handled by the forum branch above.)
    const relatedPickId = notification?.related_pick_id || notification?.relatedPickId
        || (resourceType === 'pick' ? (notification?.resource_id || notification?.resourceId) : null);
    // MENTIONS_20261225: someone named you under a pick that may not be yours: open that pick's public card.
    if (relatedPickId && type === 'mention') return '/root-zoo/?receipt=' + encodeURIComponent(relatedPickId);
    if (relatedPickId && (type.indexOf('pick') !== -1 || resourceType === 'pick' || type === 'like' || type === 'comment')) {
        return '/sportsbook/?pick=' + encodeURIComponent(relatedPickId) + '#mypicks';
    }
    if (type.indexOf('pick') !== -1 || resourceType === 'pick') {
        const un = notification?.username || notification?.actor_username || notification?.from_username;
        return un ? '/profile/?user=' + encodeURIComponent(un) + '&view=picks' : '/mypicks/';
    }
    if ((type === 'follow' || type === 'profile_view') && (notification?.username)) {
        return '/profile/?user=' + encodeURIComponent(notification.username);
    }
    // Older feed alerts were stored without the post: open the feed, never a dead row.
    if (type === 'quote' || type === 'mention' || ((type === 'like' || type === 'comment') && !relatedPickId)) return '/feed/';

    return null;
}

async function handleNotifClick(notifId, overrideHref, e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const notification = _notifCache.notifications.find(x => String(x.id) === String(notifId));

    // Paint the read state first, then persist. A list fetch already in flight
    // belongs to the previous generation and is dropped. A fetch that starts
    // before the save commits is overlaid with this ack. A failed save puts
    // this row back and says so, instead of leaving for the destination.
    if (window.api && api.isLoggedIn()) {
        const wasUnread = !!(notification && !notification.is_read);
        beginNotifAck();
        if (wasUnread) {
            rememberNotifReads([notification], false);
            notification.is_read = true;
            _notifCache.unreadCount = Math.max(0, _notifCache.unreadCount - 1);
            updateNotifBadge(_notifCache.unreadCount);
            renderNotificationsList(_notifCache.notifications);
        }
        setNotifSaveError('');
        try {
            await api.markNotificationRead(notifId);
            settleNotifAck();
        } catch (err) {
            console.error('[Notifications] Mark read error:', err);
            cancelNotifAck();
            if (wasUnread && notification) {
                notification.is_read = false;
                _notifCache.unreadCount += 1;
                updateNotifBadge(_notifCache.unreadCount);
                renderNotificationsList(_notifCache.notifications);
            }
            setNotifSaveError('Could not save. This alert is still unread.');
            return false;
        }
    }

    let destination = overrideHref || getNotificationDestination(notification);
    if (!destination) {
        const actor = getNotifActor(notification);
        if (actor.available) destination = actor.href;
    }
    if (destination) {
        window.location.href = destination;
    }
    return true;
}

async function markAllNotificationsRead(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    if (!window.api || !api.isLoggedIn()) return false;
    if (_notifMarkAllBusy) return true;
    _notifMarkAllBusy = true;

    beginNotifAck();
    const priorRows = _notifCache.notifications.map(function (n) { return Object.assign({}, n); });
    const priorCount = _notifCache.unreadCount;
    rememberNotifReads(_notifCache.notifications, true);
    _notifCache.notifications.forEach(function (n) { n.is_read = true; });
    _notifCache.unreadCount = 0;
    updateNotifBadge(0);
    renderNotificationsList(_notifCache.notifications);
    setNotifSaveError('');

    try {
        await api.markAllNotificationsRead();
        settleNotifAck();
        return true;
    } catch (err) {
        console.error('[Notifications] Mark all read error:', err);
        cancelNotifAck();
        _notifCache.notifications = priorRows;
        _notifCache.unreadCount = priorCount;
        updateNotifBadge(priorCount);
        renderNotificationsList(_notifCache.notifications);
        setNotifSaveError('Could not save. These alerts are still unread.');
        return false;
    } finally {
        _notifMarkAllBusy = false;
    }
}

function timeAgo(timestamp) {
    const date = typeof timestamp === 'string' ? new Date(timestamp) : new Date(timestamp);
    const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
    if (seconds < 60) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
}

function filterNotifications(type) {
    const items = document.querySelectorAll('#notificationsList .notification-item');
    const buttons = document.querySelectorAll('.notif-filter-btn');

    buttons.forEach(function(btn) {
        btn.classList.toggle('active', btn.textContent.trim().toLowerCase() === type);
    });

    items.forEach(function(item) {
        const itemType = item.dataset.type || 'all';
        item.style.display = (type === 'all' || itemType === type) ? 'flex' : 'none';
    });
}

// Global access for legacy compatibility
window.TMR = window.TMR || {};
window.TMR.notify = function(to, message, type) {
    // In backend mode, notifications are created server-side.
    // This is a no-op stub for backward compatibility.
    console.log('[Notifications] TMR.notify called (server-side only):', { to, message, type });
};
window.TMR.refreshNotifications = fetchNotifications;
window.toggleNotifications = toggleNotificationsDropdown;
window.markAllRead = markAllNotificationsRead;
window.markAllNotificationsRead = markAllNotificationsRead;
window.__tmrMarkAllNotificationsRead = markAllNotificationsRead;
window.handleNotifClick = handleNotifClick;
window.__tmrHandleNotifClick = handleNotifClick;
window.filterNotifications = filterNotifications;

/* =====================================================================
   GRADED-PICK TOASTS (2026-08-19)
   ---------------------------------------------------------------------
   The alerts were always being created -- production had 45 graded-pick
   rows on 08-19 and BetLegend was sitting on 10 unread -- but nothing on
   the page ever announced one. No toast, no sound, no title change, no
   push. The only surface was a number on the bell you had to happen to
   look at, refreshed by a silent 60s poll. That is why graded picks read
   as "we never got notified".

   Rules this obeys:
     * The BELL stays authoritative. A toast never marks anything read and
       never touches the unread count; it is a second view of a row that is
       already in the list.
     * Old unread alerts are NEVER replayed as new. The first poll in a
       fresh browser seeds the seen-set silently, so a week-old backlog
       cannot blast you on your next visit.
     * One toast per notification id, ever, across reloads (localStorage).
     * At most MAX_VISIBLE real toasts; the rest collapse into one summary
       row so ten picks grading at once cannot bury the page.
   ===================================================================== */

const TMR_TOAST_TYPES = ['pick_won', 'pick_lost', 'pick_pushed', 'pick_graded'];
const TMR_TOAST_SEEN_KEY = 'tmr_toasted_notification_ids';
const TMR_TOAST_SEEDED_KEY = 'tmr_toast_seeded_v1';
const TMR_TOAST_SEEN_CAP = 300;
const TMR_TOAST_MAX_VISIBLE = 3;
const TMR_TOAST_TTL_MS = 9000;

const _toastTimers = new Map();

function toastStore() {
    try {
        return window.localStorage;
    } catch (e) {
        return null; // private mode / blocked storage: degrade to no toasts
    }
}

function readToastedIds() {
    const store = toastStore();
    if (!store) return null;
    try {
        const raw = JSON.parse(store.getItem(TMR_TOAST_SEEN_KEY) || '[]');
        return Array.isArray(raw) ? raw.map(String) : [];
    } catch (e) {
        return [];
    }
}

function writeToastedIds(ids) {
    const store = toastStore();
    if (!store) return;
    try {
        store.setItem(TMR_TOAST_SEEN_KEY, JSON.stringify(ids.slice(-TMR_TOAST_SEEN_CAP)));
    } catch (e) { /* quota / blocked: toasts simply repeat less reliably */ }
}

function isToastableNotification(n) {
    if (!n) return false;
    if (n.is_read) return false; // already dealt with; the bell still lists it
    return TMR_TOAST_TYPES.indexOf(String(n.type || '').toLowerCase()) !== -1;
}

/* Decide what deserves a toast, then show it. Returns the ids toasted so the
   regression suite can assert on the decision, not on the DOM. */
function maybeToastNewNotifications(notifications) {
    const list = Array.isArray(notifications) ? notifications : [];
    const store = toastStore();
    if (!store) return [];

    const seen = readToastedIds();
    if (seen === null) return [];
    const seenSet = new Set(seen);

    // First run in this browser: adopt everything currently on the server as
    // already-seen and stay silent. Without this, opening the site after a week
    // away would fire a toast for every unread alert in the backlog.
    let seeded = false;
    try { seeded = store.getItem(TMR_TOAST_SEEDED_KEY) === '1'; } catch (e) { seeded = false; }
    if (!seeded) {
        const allIds = list.map(function (n) { return String(n.id); });
        writeToastedIds(seen.concat(allIds.filter(function (id) { return !seenSet.has(id); })));
        try { store.setItem(TMR_TOAST_SEEDED_KEY, '1'); } catch (e) {}
        return [];
    }

    const fresh = list.filter(function (n) {
        return isToastableNotification(n) && !seenSet.has(String(n.id));
    });
    if (!fresh.length) return [];

    // Oldest first so the newest ends up nearest the user.
    fresh.sort(function (a, b) {
        return new Date(a.created_at || 0) - new Date(b.created_at || 0);
    });

    const toastedIds = fresh.map(function (n) { return String(n.id); });
    writeToastedIds(seen.concat(toastedIds));

    const shown = fresh.slice(-TMR_TOAST_MAX_VISIBLE);
    const hidden = fresh.length - shown.length;
    shown.forEach(function (n) { showNotificationToast(n); });
    if (hidden > 0) showNotificationToastSummary(hidden);

    return toastedIds;
}

function ensureToastContainer() {
    let host = document.getElementById('tmrNotifToasts');
    if (host) return host;
    if (!document.body) return null;

    injectToastStyles();
    host = document.createElement('div');
    host.id = 'tmrNotifToasts';
    host.className = 'tmr-toast-host';
    // polite, not assertive: a graded pick is news, not an emergency, and
    // assertive would interrupt a screen reader mid-sentence.
    host.setAttribute('role', 'status');
    host.setAttribute('aria-live', 'polite');
    host.setAttribute('aria-atomic', 'false');
    document.body.appendChild(host);
    return host;
}

function injectToastStyles() {
    if (document.getElementById('tmrNotifToastStyles')) return;
    const style = document.createElement('style');
    style.id = 'tmrNotifToastStyles';
    // Under the nav on desktop, above the thumb on mobile. z-index sits below
    // modal/dialog layers so a toast can never trap a control.
    style.textContent = [
        '.tmr-toast-host{position:fixed;top:76px;right:16px;z-index:9990;',
        'display:flex;flex-direction:column;gap:10px;width:min(360px,calc(100vw - 32px));',
        'pointer-events:none;}',
        '.tmr-toast{pointer-events:auto;display:flex;align-items:flex-start;gap:12px;',
        'background:#141821;color:#f2f5f9;border:1px solid #2a3040;border-left:4px solid #6b7280;',
        'border-radius:12px;padding:12px 14px;box-shadow:0 10px 28px rgba(0,0,0,.45);',
        'font:500 14px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        'cursor:pointer;opacity:0;transform:translateY(-8px);',
        'transition:opacity .22s ease,transform .22s ease;}',
        '.tmr-toast.is-in{opacity:1;transform:translateY(0);}',
        '.tmr-toast.is-out{opacity:0;transform:translateY(-8px);}',
        '.tmr-toast--win{border-left-color:#22c55e;}',
        '.tmr-toast--loss{border-left-color:#ef4444;}',
        '.tmr-toast--push{border-left-color:#eab308;}',
        '.tmr-toast--summary{border-left-color:#3b82f6;}',
        '.tmr-toast__icon{flex:0 0 auto;width:22px;height:22px;margin-top:1px;}',
        '.tmr-toast__icon svg{width:22px;height:22px;fill:none;stroke-width:2;',
        'stroke-linecap:round;stroke-linejoin:round;}',
        '.tmr-toast--win .tmr-toast__icon svg{stroke:#22c55e;}',
        '.tmr-toast--loss .tmr-toast__icon svg{stroke:#ef4444;}',
        '.tmr-toast--push .tmr-toast__icon svg{stroke:#eab308;}',
        '.tmr-toast--summary .tmr-toast__icon svg{stroke:#3b82f6;}',
        '.tmr-toast__body{flex:1 1 auto;min-width:0;}',
        '.tmr-toast__title{font-weight:700;font-size:14px;margin:0 0 2px;letter-spacing:.01em;}',
        '.tmr-toast--win .tmr-toast__title{color:#4ade80;}',
        '.tmr-toast--loss .tmr-toast__title{color:#f87171;}',
        '.tmr-toast--push .tmr-toast__title{color:#facc15;}',
        '.tmr-toast__text{margin:0;font-size:14px;color:#cbd3e1;overflow-wrap:anywhere;}',
        '.tmr-toast__meta{margin:4px 0 0;font-size:13px;color:#94a3b8;}',
        // 32px box, 44px effective touch target via the negative margin, so the
        // dismiss control is reachable on mobile without a giant button.
        '.tmr-toast__close{flex:0 0 auto;width:32px;height:32px;margin:-4px -6px -4px 0;',
        'display:flex;align-items:center;justify-content:center;background:transparent;',
        'border:0;border-radius:8px;color:#94a3b8;font-size:20px;line-height:1;cursor:pointer;}',
        '.tmr-toast__close:hover{background:rgba(255,255,255,.08);color:#f2f5f9;}',
        '.tmr-toast__close:focus-visible{outline:2px solid #60a5fa;outline-offset:2px;}',
        '@media (max-width:640px){',
        '.tmr-toast-host{top:auto;bottom:16px;right:12px;left:12px;width:auto;}',
        '.tmr-toast{padding:12px;}',
        '}',
        '@media (prefers-reduced-motion:reduce){',
        '.tmr-toast{transition:none;transform:none;}',
        '.tmr-toast.is-out{opacity:0;}',
        '}'
    ].join('');
    document.head.appendChild(style);
}

const TMR_TOAST_SVG = {
    win: '<svg viewBox="0 0 24 24"><path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="9"/></svg>',
    loss: '<svg viewBox="0 0 24 24"><path d="M15 9l-6 6M9 9l6 6"/><circle cx="12" cy="12" r="9"/></svg>',
    push: '<svg viewBox="0 0 24 24"><path d="M8 12h8"/><circle cx="12" cy="12" r="9"/></svg>',
    summary: '<svg viewBox="0 0 24 24"><path d="M6 8h12M6 12h12M6 16h8"/></svg>'
};

function toastVariant(type) {
    const t = String(type || '').toLowerCase();
    if (t === 'pick_won') return 'win';
    if (t === 'pick_lost') return 'loss';
    if (t === 'pick_pushed') return 'push';
    return 'summary';
}

function toastTitle(variant) {
    if (variant === 'win') return 'Pick won';
    if (variant === 'loss') return 'Pick lost';
    if (variant === 'push') return 'Pick pushed';
    return 'Pick graded';
}

/* The server message already reads "Your pick was graded: WON (+1.20u)". The
   toast headline says won/lost on its own, so strip that prefix and keep the
   part that carries the units. */
function toastDetailText(notification) {
    const raw = coerceSafeNotifText(notification);
    const trimmed = String(raw || '').replace(/^(Your pick was graded:|Winner!)\s*/i, '').trim();
    return trimmed || 'Your pick was graded.';
}

function toastMetaText(notification) {
    const bits = [];
    const sel = notification.selection || notification.pick_selection;
    const market = notification.market_type || notification.market;
    const game = notification.game_label || notification.matchup;
    if (sel) bits.push(String(sel));
    if (game) bits.push(String(game));
    else if (market) bits.push(String(market).replace(/_/g, ' '));
    return bits.join(' · ');
}

function showNotificationToast(notification) {
    const host = ensureToastContainer();
    if (!host) return null;

    const variant = toastVariant(notification.type);
    const el = document.createElement('div');
    el.className = 'tmr-toast tmr-toast--' + variant;
    el.setAttribute('data-notif-id', String(notification.id));
    el.setAttribute('data-variant', variant);

    const meta = toastMetaText(notification);
    el.innerHTML =
        '<div class="tmr-toast__icon" aria-hidden="true">' + TMR_TOAST_SVG[variant] + '</div>' +
        '<div class="tmr-toast__body">' +
            '<p class="tmr-toast__title">' + escapeHtml(toastTitle(variant)) + '</p>' +
            '<p class="tmr-toast__text">' + highlightResult(escapeHtml(toastDetailText(notification)), notification.type) + '</p>' +
            (meta ? '<p class="tmr-toast__meta">' + escapeHtml(meta) + '</p>' : '') +
        '</div>' +
        '<button type="button" class="tmr-toast__close" aria-label="Dismiss notification">×</button>';

    // Dismiss removes the toast ONLY. The row stays unread in the bell, which is
    // the authoritative surface -- dismissing a popup is not reading it.
    el.querySelector('.tmr-toast__close').addEventListener('click', function (e) {
        e.stopPropagation();
        dismissNotificationToast(el);
    });

    // Body click: same destination as the bell row, and that path marks it read.
    el.addEventListener('click', function () {
        dismissNotificationToast(el);
        try { handleNotifClick(String(notification.id)); } catch (err) {}
    });

    // Hovering means the user is reading it; do not yank it away mid-sentence.
    el.addEventListener('mouseenter', function () { clearToastTimer(el); });
    el.addEventListener('mouseleave', function () { armToastTimer(el); });

    host.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('is-in'); });
    armToastTimer(el);
    return el;
}

function showNotificationToastSummary(count) {
    const host = ensureToastContainer();
    if (!host) return null;
    const el = document.createElement('div');
    el.className = 'tmr-toast tmr-toast--summary';
    el.setAttribute('data-notif-summary', String(count));
    el.innerHTML =
        '<div class="tmr-toast__icon" aria-hidden="true">' + TMR_TOAST_SVG.summary + '</div>' +
        '<div class="tmr-toast__body">' +
            '<p class="tmr-toast__title">' + count + ' more pick' + (count === 1 ? '' : 's') + ' graded</p>' +
            '<p class="tmr-toast__text">Open your alerts to see them all.</p>' +
        '</div>' +
        '<button type="button" class="tmr-toast__close" aria-label="Dismiss notification">×</button>';

    el.querySelector('.tmr-toast__close').addEventListener('click', function (e) {
        e.stopPropagation();
        dismissNotificationToast(el);
    });
    el.addEventListener('click', function () {
        dismissNotificationToast(el);
        const bell = getNotificationTrigger();
        if (bell) bell.click();
        else window.location.href = '/notifications/';
    });
    el.addEventListener('mouseenter', function () { clearToastTimer(el); });
    el.addEventListener('mouseleave', function () { armToastTimer(el); });

    host.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('is-in'); });
    armToastTimer(el);
    return el;
}

function armToastTimer(el) {
    clearToastTimer(el);
    _toastTimers.set(el, setTimeout(function () { dismissNotificationToast(el); }, TMR_TOAST_TTL_MS));
}

function clearToastTimer(el) {
    const t = _toastTimers.get(el);
    if (t) { clearTimeout(t); _toastTimers.delete(el); }
}

function dismissNotificationToast(el) {
    if (!el || !el.parentNode) return;
    clearToastTimer(el);
    el.classList.remove('is-in');
    el.classList.add('is-out');
    setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
    }, 220);
}

function clearNotificationToasts() {
    const host = document.getElementById('tmrNotifToasts');
    if (!host) return;
    Array.prototype.slice.call(host.children).forEach(function (el) {
        clearToastTimer(el);
        if (el.parentNode) el.parentNode.removeChild(el);
    });
}

// Exposed for tests/notification-toast-test.js, the Playwright spec, and manual
// verification from the console.
if (typeof window !== 'undefined') {
    window.tmrNotifications = window.tmrNotifications || {};
    window.tmrNotifications.maybeToastNewNotifications = maybeToastNewNotifications;
    window.tmrNotifications.showNotificationToast = showNotificationToast;
    window.tmrNotifications.dismissNotificationToast = dismissNotificationToast;
    window.tmrNotifications.clearNotificationToasts = clearNotificationToasts;
    window.tmrNotifications.fetchNotifications = fetchNotifications;
    window.tmrNotifications.getState = function () {
        return {
            unreadCount: _notifCache.unreadCount,
            authFailures: _notifAuthFailures,
            pauseUntil: _notifPauseUntil,
            polling: !!_notifPollTimer,
            intervalMs: _notifPollIntervalMs
        };
    };
}
