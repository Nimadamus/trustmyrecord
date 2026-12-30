/* PROFILE_VIEWERS_PRO_20261218: "Who viewed your profile" on a member's own
   profile. Owner only (the API needs their sign in). Every member sees the
   counts; TMR Pro members also see which members looked. Each member has a
   "browse privately" switch. If the API does not offer this yet the section
   is simply left out. */
(function () {
    'use strict';
    if (window.TMRProfileViewers) return;

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function profileName() {
        try {
            var q = new URLSearchParams(location.search);
            var u = q.get('user') || q.get('username');
            if (u) return u;
            var m = location.pathname.match(/^\/u\/([^\/]+)\/?/);
            if (m) return decodeURIComponent(m[1]);
            if (/^\/profile\/?$/.test(location.pathname) && window.auth && window.auth.currentUser) return window.auth.currentUser.username;
        } catch (e) {}
        return null;
    }
    function ago(iso) {
        var t = Date.parse(iso); if (!isFinite(t)) return '';
        var s = Math.max(0, Math.round((Date.now() - t) / 1000));
        if (s < 60) return 'just now';
        if (s < 3600) return Math.floor(s / 60) + 'm ago';
        if (s < 86400) return Math.floor(s / 3600) + 'h ago';
        if (s < 86400 * 30) return Math.floor(s / 86400) + 'd ago';
        return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
    function num(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; }
    function safeImg(u) { return typeof u === 'string' && /^(https:\/\/|\/(?!\/))/.test(u) ? u : ''; }

    function viewerRow(v) {
        var name = String(v.username || '');
        if (!name) return '';
        var shown = v.display_name || name;
        var img = safeImg(v.avatar_url);
        var avatar = img
            ? '<img class="tmr-pv-av" src="' + esc(img) + '" alt="" loading="lazy" decoding="async" width="36" height="36">'
            : '<span class="tmr-pv-av tmr-pv-av-i" aria-hidden="true">' + esc(shown.charAt(0).toUpperCase()) + '</span>';
        var n = num(v.views);
        return '<li><a class="tmr-pv-row" href="/profile/?user=' + encodeURIComponent(name) + '">' + avatar +
            '<span class="tmr-pv-who"><span class="tmr-pv-name">' + esc(shown) + '</span>' +
            '<span class="tmr-pv-handle">@' + esc(name) + '</span></span>' +
            '<span class="tmr-pv-meta">' + (n > 1 ? '<span class="tmr-pv-n">' + n + ' views</span>' : '') +
            '<span class="tmr-pv-time">' + esc(ago(v.last_viewed_at)) + '</span></span></a></li>';
    }

    function sectionHtml(d) {
        if (!d || typeof d !== 'object' || d.views == null) return '';
        var views = num(d.views), members = num(d.members), visitors = num(d.visitors), days = num(d.days) || 7;
        var span = days === 7 ? 'this week' : 'in the last ' + days + ' days';
        var chip = function (n, one, many) { return '<span class="tmr-pa-stat"><b>' + n + '</b> ' + (n === 1 ? one : many) + '</span>'; };
        var body;
        if (d.pro) {
            var rows = (Array.isArray(d.viewers) ? d.viewers : []).map(viewerRow).join('');
            body = rows
                ? '<ul class="tmr-pv-list">' + rows + '</ul>'
                : '<p class="tmr-pv-note">No member names to show yet. Members who view your profile while signed in will appear here.</p>';
        } else {
            var tease = members > 0
                ? (members === 1 ? '1 member' : members + ' members') + ' viewed your profile ' + span + '.'
                : 'See which members view your profile.';
            body = '<div class="tmr-pv-lock">' +
                '<i class="fas fa-lock" aria-hidden="true"></i>' +
                '<div class="tmr-pv-lock-text"><b>' + esc(tease) + '</b>' +
                '<span>Names, timestamps, deeper personal pick splits, BetLegend Pro ($49/mo value) and the live Betting Board are included with TMR Pro ($49.99/mo or $500/yr).</span></div>' +
                '<a class="tmr-pv-cta" data-tpf-cta="profile_viewers" href="/premium/?checkout=monthly&amp;src=profile_viewers&amp;from=profile_viewers">Unlock TMR Pro</a>' +
            '</div>';
        }
        var priv = !!d.browse_privately;
        return '<div class="tmrx-section" id="tmrxViewers">' +
            '<div class="tmrx-section-head"><div>' +
            '<div class="tmrx-section-title">Who Viewed Your Profile</div>' +
            '<div class="tmrx-section-sub">Only you can see this. Counts cover ' + (days === 7 ? 'the last 7 days' : 'the last ' + days + ' days') + '.</div></div></div>' +
            '<div class="tmr-pa-stats">' + chip(views, 'profile view', 'profile views') + chip(members, 'member', 'members') + chip(visitors, 'signed out visitor', 'signed out visitors') + '</div>' +
            body +
            '<label class="tmr-pv-private"><input type="checkbox" id="tmrPvPrivate"' + (priv ? ' checked' : '') + '>' +
            '<span class="tmr-pv-private-text"><b>Browse privately</b>' +
            '<span id="tmrPvPrivateNote">' + privateNote(priv) + '</span></span></label>' +
        '</div>';
    }
    // PROFILE_VISITOR_IP_20261218: signed out visitors, their address and
    // approximate place. The API sends this list to site staff only; for
    // everyone else it is absent and this card is left out.
    function visitorRow(v) {
        var ip = String(v.ip || '');
        if (!ip) return '';
        var n = num(v.views);
        return '<li><div class="tmr-pv-row">' +
            '<span class="tmr-pv-who"><span class="tmr-pv-name">' + esc(v.location || 'Location not known') + '</span>' +
            '<span class="tmr-pv-ip">' + esc(ip) + '</span></span>' +
            '<span class="tmr-pv-meta">' + (n > 1 ? '<span class="tmr-pv-n">' + n + ' views</span>' : '') +
            '<span class="tmr-pv-time">' + esc(ago(v.last_viewed_at)) + '</span></span></div></li>';
    }
    function visitorsHtml(d) {
        if (!d || typeof d !== 'object' || !Array.isArray(d.offsite)) return '';
        var days = num(d.days) || 7;
        var rows = d.offsite.map(visitorRow).join('');
        return '<div class="tmrx-section" id="tmrxVisitors">' +
            '<div class="tmrx-section-head"><div>' +
            '<div class="tmrx-section-title">Signed Out Visitors</div>' +
            '<div class="tmrx-section-sub">Only you can see this. People who viewed your profile without signing in, last ' + days + ' days.</div></div></div>' +
            (rows
                ? '<ul class="tmr-pv-list">' + rows + '</ul>'
                : '<p class="tmr-pv-note">No signed out visitors to show yet.</p>') +
            '<p class="tmr-pv-credit">Locations are approximate. <a href="https://db-ip.com" target="_blank" rel="noopener nofollow">IP Geolocation by DB-IP</a></p>' +
        '</div>';
    }
    function privateNote(on) {
        return on
            ? 'On. Your name is not shown when you view other profiles.'
            : 'Off. Members with TMR Pro can see that you viewed their profile.';
    }

    var done = false, cached = '', tries = 0, gen = 0;
    // The profile re-renders its stats block after data loads, which drops
    // anything inserted into it; put the card back from the last good answer.
    function place() {
        var anchor = document.getElementById('tmrxPublicLedger');
        if (!cached || !anchor || document.getElementById('tmrxViewers')) return;
        anchor.insertAdjacentHTML('beforebegin', cached);
    }
    function mount() {
        if (done) { place(); return; }
        var anchor = document.getElementById('tmrxPublicLedger');
        var name = profileName();
        var me = window.auth && window.auth.currentUser && window.auth.currentUser.username;
        var c = window.api;
        if (!anchor || !name || !me || !c || typeof c.request !== 'function') return;
        if (String(name).toLowerCase() !== String(me).toLowerCase()) return;   // somebody else's profile: nothing
        done = true;
        tries++;
        var asked = gen;
        c.request('/users/profile-views/mine').then(function (d) {
            if (asked !== gen) return;   // signed out or switched account while this was loading
            cached = sectionHtml(d) || '';
            if (cached) cached += visitorsHtml(d);
            unmountNode();
            place();
        }).catch(function () {
            // Not offered by this API, or the sign-in was not ready yet: no
            // section. Try again a couple of times, then leave it alone.
            if (asked === gen && tries < 3) setTimeout(function () { if (asked === gen) { done = false; mount(); } }, 4000);
        });
    }
    function unmountNode() {
        ['tmrxViewers', 'tmrxVisitors'].forEach(function (id) {
            var old = document.getElementById(id);
            if (old && old.parentNode) old.parentNode.removeChild(old);
        });
    }
    function unmount() {
        cached = ''; tries = 0; gen++;
        unmountNode();
    }

    document.addEventListener('change', function (e) {
        var box = e.target;
        if (!box || box.id !== 'tmrPvPrivate') return;
        var c = window.api, want = !!box.checked, note = document.getElementById('tmrPvPrivateNote');
        if (!c || typeof c.request !== 'function') { box.checked = !want; return; }
        box.disabled = true;
        var saved = false;
        c.request('/users/profile-views/privacy', { method: 'PUT', body: { browse_privately: want } }).then(function (r) {
            var on = !!(r && r.browse_privately);
            box.checked = on;
            if (note) note.textContent = privateNote(on);
            saved = true;
            if (on) box.setAttribute('checked', ''); else box.removeAttribute('checked');
        }).catch(function () {
            box.checked = !want;
            if (note) note.textContent = 'That did not save. Please try again.';
        }).then(function () {
            box.disabled = false;
            var live = document.getElementById('tmrxViewers');
            var extra = document.getElementById('tmrxVisitors');
            if (saved && live) cached = live.outerHTML + (extra ? extra.outerHTML : '');
        });
    });

    function boot() {
        mount();
        try {
            var pending = false;
            new MutationObserver(function () {
                if (pending || (done && (!cached || document.getElementById('tmrxViewers')))) return;
                pending = true;
                setTimeout(function () { pending = false; mount(); }, 300);
            }).observe(document.documentElement, { childList: true, subtree: true });
        } catch (e) {}
        window.addEventListener('tmr-auth-changed', function () { done = false; unmount(); mount(); });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

    window.TMRProfileViewers = { _sectionHtml: sectionHtml, _visitorsHtml: visitorsHtml, _ago: ago };
})();
