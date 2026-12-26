/* TMR Coins on the page: "+5 TMR earned!", the header coin count, and the Tip popover.
 * COIN_COMMUNITY_20261226. The server decides everything: who may tip, every limit, every award.
 * This file only asks, then shows what came back. The terms are printed exactly as the server sends them. */
(function (w, d) {
    'use strict';
    if (w.TMRCoins) return;
    var AMOUNTS = [5, 10, 25];
    var COIN = '/static/branding/tmr-coin/tmr-coin-64.png';
    var totals = {}, asked = {}, keys = {}, balance = null, terms = null, toastTimer = 0, fillTimer = 0, box = null, turn = 0;

    function h(v) {
        return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function num(n) { return Number(n).toLocaleString('en-US'); }
    function call(path, method, body) {
        return w.api.request(path, body ? { method: method, body: body } : { method: method || 'GET' });
    }
    function coin(size) { return '<img src="' + COIN + '" width="' + size + '" height="' + size + '" alt="">'; }
    function whole(n) { return n != null && Number.isFinite(Number(n)); }

    function style() {
        if (d.getElementById('tmrcStyle')) return;
        var s = d.createElement('style');
        s.id = 'tmrcStyle';
        s.textContent =
            '.tmrc-toast{position:fixed;z-index:100000;top:calc(76px + env(safe-area-inset-top));left:50%;transform:translate(-50%,-14px);display:flex;align-items:center;gap:9px;padding:9px 17px 9px 11px;border-radius:30px;background:#0d2238;color:#fff;border:1px solid #c99a2e;font:700 15px/1.2 Inter,system-ui,sans-serif;white-space:nowrap;box-shadow:0 10px 30px rgba(6,18,33,.32);opacity:0;pointer-events:none;transition:opacity .2s,transform .2s}' +
            '.tmrc-toast.is-on{opacity:1;transform:translate(-50%,0)}.tmrc-toast img{display:block}' +
            '.tmrc-total{display:inline-flex;align-items:center;gap:5px;color:#76591a;font:700 13px/1 Inter,system-ui,sans-serif;white-space:nowrap}.tmrc-total[hidden]{display:none}.tmrc-total img{display:block}' +
            'dialog.tmrc-tip{position:fixed;margin:0;inset:auto;box-sizing:border-box;width:330px;max-width:calc(100vw - 24px);max-height:calc(100dvh - 24px);overflow:auto;padding:16px;border:1px solid #d5dee8;border-radius:16px;background:#fff;color:#10243a;font:400 14px/1.45 Inter,system-ui,sans-serif;box-shadow:0 18px 50px rgba(6,18,33,.28)}' +
            'dialog.tmrc-tip::backdrop{background:rgba(8,20,35,.28)}' +
            '.tmrc-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:-6px -8px 0 0}.tmrc-top h2{margin:0;font:800 18px/1.25 Inter,system-ui,sans-serif;color:#10243a;overflow-wrap:anywhere}' +
            '.tmrc-x{flex:none;width:44px;height:44px;border:0;border-radius:50%;background:none;color:#42586f;font-size:25px;line-height:1;cursor:pointer}' +
            '.tmrc-bal{margin:0 0 12px;color:#42586f}.tmrc-bal b{color:#10243a}' +
            '.tmrc-row{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}' +
            '.tmrc-row button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:74px;border:1px solid #d9bd77;border-radius:12px;background:#fffaf0;color:#10243a;font:800 15px/1.2 Inter,system-ui,sans-serif;cursor:pointer}' +
            '.tmrc-row button:hover:not(:disabled){background:#fdf0d2;border-color:#b98a1e}.tmrc-row button:disabled{opacity:.45;cursor:default}' +
            '.tmrc-tip button:focus-visible{outline:3px solid #1f6fb8;outline-offset:2px}' +
            '.tmrc-err{margin:10px 0 0;color:#a51d2d;font-weight:600}.tmrc-err:empty{display:none}' +
            '.tmrc-terms{margin:13px 0 0;padding-top:11px;border-top:1px solid #e3e9f0;color:#4d6176;font-size:12px;line-height:1.5}.tmrc-terms a{color:#155d9b;text-decoration:underline}' +
            '@media(max-width:650px){dialog.tmrc-tip{left:12px!important;right:12px;top:auto!important;bottom:calc(12px + env(safe-area-inset-bottom));width:auto;max-width:none;padding:18px}}' +
            '@media(prefers-reduced-motion:reduce){.tmrc-toast{transition:none}}';
        d.head.appendChild(s);
    }

    /* The header pill. It is only ever set to a number the server sent. */
    function setBalance(n) {
        if (!whole(n)) return;
        balance = Number(n);
        var text = d.getElementById('navCoinBalance');
        if (text) text.textContent = num(n);
        ['navCoinPill', 'navCoinChip'].forEach(function (id) { var el = d.getElementById(id); if (el && text) el.hidden = false; });
        d.dispatchEvent(new CustomEvent('tmr:coin-balance', { detail: { balance: balance } }));
    }
    function toast(text) {
        style();
        var el = d.getElementById('tmrcToast');
        if (!el) {
            el = d.createElement('div');
            el.id = 'tmrcToast'; el.className = 'tmrc-toast';
            el.setAttribute('role', 'status');
            d.body.appendChild(el);
        }
        el.innerHTML = coin(22) + '<span>' + h(text) + '</span>';
        clearTimeout(toastTimer);
        requestAnimationFrame(function () { el.classList.add('is-on'); });
        toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 3600);
    }
    function earned(e) {
        if (!e || !(Number(e.amount) > 0)) return;
        setBalance(e.balance_after);
        toast('+' + num(e.amount) + ' TMR earned!');
    }

    /* One place listens for awards, so posts, votes, pick'em, picks and trivia all behave the same. */
    function hook() {
        var api = w.api;
        if (!api || typeof api.request !== 'function' || api.__tmrCoins) return Boolean(api && api.__tmrCoins);
        var ask = api.request;
        api.__tmrCoins = true;
        api.request = function () {
            var out = ask.apply(this, arguments);
            if (out && typeof out.then === 'function') {
                out.then(function (r) { try { if (r && r.earned) earned(r.earned); } catch (e) {} }, function () {});
            }
            return out;
        };
        return true;
    }

    /* Tip totals. A target with no tips shows nothing. */
    function total(type, id) {
        style();
        var key = type + ':' + Number(id), n = totals[key];
        return '<span class="tmrc-total" data-tip-total="' + h(key) + '"' + (n ? '' : ' hidden') + '>' + (n ? label(n) : '') + '</span>';
    }
    function label(n) { return coin(16) + '<span>' + num(n) + ' TMR</span>'; }
    function show(key) {
        d.querySelectorAll('[data-tip-total="' + key + '"]').forEach(function (el) {
            var n = totals[key];
            el.hidden = !n;
            el.innerHTML = n ? label(n) : '';
            if (n) el.title = num(n) + ' TMR in tips';
        });
    }
    function fill() {
        clearTimeout(fillTimer);
        fillTimer = setTimeout(function () {
            var want = {}, round = turn;
            d.querySelectorAll('[data-tip-total]').forEach(function (el) {
                var key = el.dataset.tipTotal;
                if (asked[key]) return;
                asked[key] = true;
                var at = key.indexOf(':');
                (want[key.slice(0, at)] = want[key.slice(0, at)] || []).push(key.slice(at + 1));
            });
            Object.keys(want).forEach(function (type) {
                for (var i = 0; i < want[type].length; i += 60) (function (ids) {
                    call('/wallet/tips?type=' + type + '&ids=' + ids.join(',')).then(function (r) {
                        if (round !== turn) return;
                        Object.keys(r.totals || {}).forEach(function (id) { totals[type + ':' + id] = Number(r.totals[id]) || 0; show(type + ':' + id); });
                    }, function () { ids.forEach(function (id) { delete asked[type + ':' + id]; }); });
                })(want[type].slice(i, i + 60));
            });
        }, 60);
    }

    function getTerms() {
        return terms ? Promise.resolve(terms) : call('/coins/terms').then(function (t) {
            if (!t || !t.summary) throw new Error('No terms');
            return (terms = t.summary);
        });
    }
    function newKey() { return 'tip-' + (w.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2)); }
    function place(from) {
        if (!from || w.innerWidth <= 650) return;
        var r = from.getBoundingClientRect(), b = box.getBoundingClientRect();
        var top = r.bottom + 8 + b.height > w.innerHeight - 12 ? r.top - b.height - 8 : r.bottom + 8;
        box.style.left = Math.max(12, Math.min(r.left + r.width / 2 - b.width / 2, w.innerWidth - b.width - 12)) + 'px';
        box.style.top = Math.max(12, Math.min(top, w.innerHeight - b.height - 12)) + 'px';
    }

    /* openTip({type, id, name, from}) One tap on an amount sends it. The same try keeps the same key, so a
     * lost connection can never send a tip twice. */
    function openTip(o) {
        style();
        if (box) box.close();
        var target = o.type + ':' + Number(o.id), busy = false, ready = false, mine = d.createElement('dialog');
        box = mine;
        mine.className = 'tmrc-tip';
        mine.setAttribute('aria-labelledby', 'tmrcTitle');
        mine.innerHTML = '<div class="tmrc-top"><h2 id="tmrcTitle">Tip @' + h(o.name) + '</h2><button type="button" class="tmrc-x" aria-label="Close">&times;</button></div>' +
            '<p class="tmrc-bal">Your balance: <b>...</b></p><div class="tmrc-row">' +
            AMOUNTS.map(function (n) { return '<button type="button" data-tip="' + n + '" disabled>' + coin(24) + '<span>' + n + ' TMR</span></button>'; }).join('') +
            '</div><p class="tmrc-err" role="alert"></p><p class="tmrc-terms"></p>';
        d.body.appendChild(mine);
        var err = mine.querySelector('.tmrc-err');
        function refresh() {
            mine.querySelectorAll('[data-tip]').forEach(function (b) { b.disabled = busy || !ready || whole(balance) && balance < Number(b.dataset.tip); });
            mine.querySelector('.tmrc-bal b').textContent = whole(balance) ? num(balance) + ' TMR' : '...';
        }
        mine.addEventListener('close', function () {
            mine.remove();
            if (box === mine) box = null;
            var back = o.from && o.from.isConnected ? o.from : null;
            if (back) { back.disabled = false; back.focus({ preventScroll: true }); }
        });
        mine.addEventListener('click', function (e) {
            if (e.target === mine || e.target.closest('.tmrc-x')) return mine.close();
            var b = e.target.closest('[data-tip]');
            if (!b || busy) return;
            var amount = Number(b.dataset.tip), slot = target + ':' + amount, round = turn;
            busy = true; err.textContent = ''; refresh();
            keys[slot] = keys[slot] || newKey();
            call('/wallet/tip', 'POST', { targetType: o.type, targetId: Number(o.id), amount: amount, idempotencyKey: keys[slot] }).then(function (r) {
                delete keys[slot];
                if (round !== turn) return;
                setBalance(r.balance_after);
                if (whole(r.tip_total)) { totals[target] = Number(r.tip_total); asked[target] = true; show(target); }
                mine.close();
                toast('You tipped @' + o.name + ' ' + num(r.amount || amount) + ' TMR');
            }, function (e) {
                busy = false; refresh();
                err.textContent = e && e.data && e.data.error || 'That tip did not go through. Try again.';
            });
        });
        mine.showModal();
        place(o.from);
        Promise.all([getTerms(), call('/coins/balance')]).then(function (got) {
            if (box !== mine) return;
            ready = true;
            mine.querySelector('.tmrc-terms').innerHTML = h(got[0]) + ' <a href="/how-tmr-coin-works/">How TMR Coins work</a>';
            setBalance(got[1].balance);
            refresh();
            if (whole(balance) && balance < AMOUNTS[0]) err.textContent = 'You need at least ' + AMOUNTS[0] + ' TMR to tip.';
            place(o.from);
            var first = mine.querySelector('[data-tip]:not(:disabled)');
            if (first) first.focus({ preventScroll: true });
        }).catch(function () {
            if (box === mine) err.textContent = 'Tipping could not load. Close this and try again.';
        });
    }
    /* Sign out: nothing from one member stays on the page for the next. */
    function reset() {
        turn++;
        totals = {}; asked = {}; keys = {}; balance = null;
        if (box) box.close();
    }

    w.TMRCoins = { earned: earned, setBalance: setBalance, toast: toast, total: total, fill: fill, openTip: openTip, terms: getTerms, reset: reset };
    if (!hook()) {
        d.addEventListener('DOMContentLoaded', hook);
        w.addEventListener('load', hook);
    }
})(window, document);
