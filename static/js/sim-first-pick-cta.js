/* SIM_FIRST_PICK_CTA_20261220
   Wording only, on the post-result "Take the {team}" buttons the simulators
   already render. For a visitor with no pick yet it reads "Make My First Pick".
   It adds no button, handler or event and submits nothing: the click still runs
   the simulator's own handoff, and the member confirms in the sportsbook.
   Anyone with a pick, or whose status cannot be read, keeps the usual wording. */
(function () {
    'use strict';
    var HEADING = 'The simulator has made its prediction. What\u2019s yours?';
    var PREFIX = 'Make My First Pick: ';
    var asked = {};
    var original = new WeakMap();

    function get(key) {
        try { return localStorage.getItem(key); } catch (e) { return null; }
    }
    function token() {
        return get('trustmyrecord_token') || get('tmr_token') || get('accessToken') || get('access_token') || '';
    }

    /* true = no pick yet, false = has one or unknown, null = still asking. */
    function eligible() {
        if (get('tmr_has_posted_pick') === '1') return false;
        var t = token();
        if (!t) return true;
        if (t in asked) return asked[t];
        asked[t] = null;
        var base = (window.CONFIG && window.CONFIG.api && window.CONFIG.api.baseUrl) || 'https://api.trustmyrecord.com/api';
        fetch(base.replace(/\/$/, '') + '/picks/activation-status', { headers: { Authorization: 'Bearer ' + t } })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (d) { asked[t] = !!d && d.hasPicks === false; apply(); })
            .catch(function () { asked[t] = false; });
        return null;
    }

    function label(node, replacement, show) {
        if (!node) return;
        if (show) {
            if (node.textContent === replacement) return;
            original.set(node, { text: node.textContent, replacement: replacement });
            node.textContent = replacement;
        } else if (original.has(node)) {
            var saved = original.get(node);
            original.delete(node);
            if (node.textContent === saved.replacement) node.textContent = saved.text;
        }
    }

    function apply() {
        var buttons = document.querySelectorAll('button[data-sim-take-team]');
        if (!buttons.length) return;
        var show = eligible() === true;
        Array.prototype.forEach.call(buttons, function (b) {
            var text = b.textContent;
            if (!show || text.indexOf(PREFIX) !== 0) {
                label(b, PREFIX + text.replace(/^Take (the )?/, ''), show);
            }
            var panel = b.closest('#simConvertPanel, #simv2PickPanel');
            var h = panel && panel.querySelector('h2, h3');
            label(h, HEADING, show);
        });
    }

    function boot() {
        window.addEventListener('storage', apply);
        new MutationObserver(apply).observe(document.body, { childList: true, subtree: true });
        apply();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
