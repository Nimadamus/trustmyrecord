/**
 * CHECKOUT_RECOVERY_20261222 -- what a buyer sees when checkout does not go straight through.
 * Runs the real /premium/, /pro/board/ and /pro/picks/ pages in jsdom with a stubbed API. No network, no charges.
 *
 *   NODE_PATH=<dir holding jsdom> node tests/checkout-recovery-dom-test.js
 */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const SPEED = 100;   // page timers run this many times faster
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Waits for a state, up to 10 seconds: a busy machine is slow, not wrong.
const until = async (f) => { for (let i = 0; i < 500 && !f(); i++) await wait(20); };
const pages = {};
const read = (p) => pages[p] || (pages[p] = fs.readFileSync(path.join(__dirname, '..', p), 'utf8'));
const FREE = { subscription: null, checkout_open: true };
const PAID = { subscription: { tier: 'pro', source: 'stripe', status: 'active', billing_period: 'monthly', amount: 4999 }, can_manage_billing: true };
let pass = 0, fail = 0;
const ok = (c, m, got) => { if (c) pass++; else { fail++; console.log('FAIL', m, got === undefined ? '' : JSON.stringify(got)); } };

/** o: page, search, signedIn, me (value, function, or 'network'/'hang'/status number), upgrade, session, local */
async function open(o) {
  const calls = [], nav = [], errors = [], shown = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => { if (!/Not implemented|Could not (load|parse)/.test(e.message)) errors.push(e.message + (e.detail ? ' ' + e.detail : '')); });
  const answer = (v) => {
    if (typeof v === 'function') v = v();
    if (v === 'network') return Promise.reject(new TypeError('Failed to fetch'));
    if (v === 'hang') return new Promise(() => {});
    const status = typeof v === 'number' ? v : (v && v.__status) || 200;
    const body = typeof v === 'number' ? {} : v;
    return Promise.resolve({ ok: status < 400, status, json: async () => body });
  };
  // Every page navigation the script asks for is recorded instead of performed.
  const html = read(o.page || 'premium/index.html')
    .replace(/window\.location\.href = /g, 'window.__nav.href = ')
    .replace(/window\.location\.replace\(/g, 'window.__nav.replace(')
    .replace(/<script\b[^>]*\bsrc=[^>]*><\/script>/g, '');
  const dom = new JSDOM(html, {
    url: 'https://trustmyrecord.com/' + (o.page || 'premium/index.html').replace('index.html', '') + (o.search || ''),
    runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      const st = w.setTimeout.bind(w);
      w.setTimeout = (fn, ms, ...a) => st(fn, (ms || 0) / SPEED, ...a);
      w.__nav = { set href(v) { nav.push(v); }, replace: (v) => nav.push(v) };
      w.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
      w.scrollTo = () => {};
      w.Element.prototype.scrollIntoView = function () { shown.push(this.id); };
      if (o.below) w.Element.prototype.getBoundingClientRect = () => ({ top: 1100, bottom: 1250, left: 0, right: 0, width: 300, height: 150 });
      w.IntersectionObserver = class { observe() {} disconnect() {} unobserve() {} };
      for (const [k, v] of Object.entries(o.session || {})) w.sessionStorage.setItem(k, v);
      for (const [k, v] of Object.entries(o.local || {})) w.localStorage.setItem(k, v);
      const api = (url, opts) => {
        const u = String(url).replace(/^.*\/api/, '');
        calls.push({ u, body: opts && opts.body ? String(opts.body) : '' });
        if (u === '/premium/me' && o.raw) return o.raw();
        if (u === '/premium/me') return answer(o.me === undefined ? FREE : o.me);
        if (u === '/premium/upgrade') return answer(o.upgrade);
        if (u === '/premium/checkout-status') return answer({ open_to_public: true });
        return answer({});
      };
      w.fetch = api;
      w.TMRSession = { api: 'https://api.trustmyrecord.com/api', hasTokens: () => o.signedIn !== false, authFetch: api, getCachedUser: () => null, resolveUser: async () => ({ state: 'unknown' }), getAccessToken: () => 'x' };
    },
  });
  await wait(o.settle || 80);
  const d = dom.window.document;
  const p = {
    w: dom.window, d, calls, nav, errors, shown,
    btn: (k) => d.querySelector(`[data-pro-buy="${k}"]`),
    banner: () => { const b = d.getElementById('proBanner'); return b.hidden ? '' : b.textContent; },
    action: () => d.getElementById('proBannerAction'),
    box: () => { const b = d.getElementById('pmAbandonRecovery'); return b && !b.hidden ? d.getElementById('pmAbandonMsg').textContent : ''; },
    upgrades: () => calls.filter((c) => c.u === '/premium/upgrade'),
    mes: () => calls.filter((c) => c.u === '/premium/me').length,
  };
  return p;
}
const done = (p, name) => { ok(!p.errors.length, name + ': no script errors', p.errors.slice(0, 2)); p.w.close(); };

const cases = {
  async 'cancel return keeps the plan and starts nothing by itself'() {
    for (const [plan, period] of [['annual', 'yearly'], ['monthly', 'monthly']]) {
      const p = await open({ search: '?purchase=canceled', session: { tmr_pro_plan: plan }, local: { tmr_pro_intent: JSON.stringify({ plan: 'monthly', at: Date.now() }) }, upgrade: { url: 'https://checkout.stripe.com/x' } });
      ok(/not charged/.test(p.box()) && p.box().includes(plan), plan + ': box names the plan', p.box());
      ok(p.banner() === '', plan + ': one message, not two', p.banner());
      ok(p.upgrades().length === 0, plan + ': no automatic checkout');
      ok(p.w.location.search === '', plan + ': address cleaned');
      p.d.getElementById('pmAbandonResume').click(); await wait(40);
      ok(p.upgrades().length === 1 && JSON.parse(p.upgrades()[0].body).billing_period === period, plan + ': resume opens the same plan', p.upgrades());
      ok(p.nav[0] === 'https://checkout.stripe.com/x', plan + ': goes to Stripe', p.nav);
      done(p, 'cancel ' + plan);
    }
  },
  async 'older cancel links still work'() {
    for (const s of ['?canceled=1', '?checkout=canceled', '?status=canceled']) { const p = await open({ search: s }); ok(/not charged/.test(p.box()), s, p.box()); done(p, s); }
  },
  async 'cancel return: unknown plan, dismiss, Ultimate'() {
    let p = await open({ search: '?purchase=canceled', below: true });
    ok(p.shown.includes('pmAbandonRecovery'), 'a box below the fold is brought into view', p.shown); done(p, 'canceled below fold');
    p = await open({ search: '?purchase=success&session_id=cs_x', signedIn: false, below: true });
    ok(p.shown.includes('proBanner'), 'a payment message below the fold is brought into view', p.shown); done(p, 'success below fold');
    p = await open({ me: 'network', below: true });
    ok(!p.shown.includes('proBanner'), 'an ordinary visit is not scrolled', p.shown); done(p, 'plain visit');
    p = await open({ search: '?purchase=canceled' });
    ok(p.d.getElementById('pmAbandonResume').textContent === 'See plans', 'no plan: See plans');
    p.d.getElementById('pmAbandonResume').click(); await wait(20); ok(p.upgrades().length === 0, 'no plan: never guesses');
    p.d.getElementById('pmAbandonDismiss').click(); ok(p.box() === '', 'dismiss closes it'); done(p, 'no plan');
    p = await open({ search: '?purchase=canceled', session: { tmr_pro_plan: 'ultimate' } });
    ok(p.d.getElementById('pmAbandonResume').textContent === 'See plans', 'old Ultimate checkout: See plans');
    p.d.getElementById('pmAbandonResume').click(); await wait(20); ok(!p.nav.length && !p.upgrades().length, 'old Ultimate checkout is never reopened', p.nav); done(p, 'ultimate');
  },
  async 'cancel return: already a member, signed out, API down'() {
    let p = await open({ search: '?purchase=canceled', me: PAID, session: { tmr_pro_plan: 'annual' } });
    ok(p.box() === '' && /is active/.test(p.banner()), 'member sees active, no box', [p.box(), p.banner()]); done(p, 'member');
    p = await open({ search: '?purchase=canceled', signedIn: false, session: { tmr_pro_plan: 'annual' } });
    ok(p.box().includes('annual'), 'signed out sees box'); p.d.getElementById('pmAbandonResume').click();
    ok(/plan=annual/.test(p.nav[0] || ''), 'signed out keeps annual', p.nav); done(p, 'signed out');
    p = await open({ search: '?purchase=canceled', me: 'network' });
    ok(p.box() !== '' && /could not load/.test(p.banner()) && p.action(), 'API down: box and try again', p.banner()); done(p, 'down');
  },
  async 'account answers after the deadline: the warning gives way to the membership'() {
    let turn = 0, late = [];
    const later = (v) => () => { const n = turn++; return new Promise((r) => { late[n] = () => r({ ok: true, status: 200, json: async () => v }); }); };
    for (const [name, v, member] of [['member', PAID, true], ['free', FREE, false]]) {
      turn = 0; late = [];
      const p = await open({ raw: later(v), settle: 300 }); await until(() => p.action());
      ok(/could not load your membership/.test(p.banner()) && p.action(), name + ': deadline warns first', p.banner());
      late[0](); await wait(30);
      ok(p.banner() === '', name + ': late answer clears the warning', p.banner());
      ok(p.d.body.classList.contains('is-pro-member') === member, name + ': late answer draws the account');
      if (!member) ok(!p.btn('monthly').disabled && !p.btn('annual').disabled, 'free: plans can be bought');
      ok(p.mes() === 1, name + ': no extra request', p.mes()); done(p, 'late ' + name);
    }
    turn = 0; late = [];
    const p = await open({ raw: later(PAID), settle: 300 }); await until(() => p.action());
    p.action().click(); await wait(20); late[0](); await wait(20);
    ok(/Loading your membership/.test(p.banner()), 'an older answer does not end a newer try', p.banner());
    late[1](); await wait(30);
    ok(p.banner() === '' && p.d.body.classList.contains('is-pro-member'), 'the newer try finishes', p.banner()); done(p, 'late retry');
  },
  async 'network failure opening checkout'() {
    let mode = 'network';
    const p = await open({ upgrade: () => mode });
    p.btn('annual').click(); await wait(40);
    ok(/could not reach checkout\. Nothing was charged/.test(p.banner()), 'message', p.banner());
    ok(!p.btn('annual').disabled && !p.btn('monthly').disabled, 'buttons back');
    mode = { url: 'https://checkout.stripe.com/y' };
    p.action().click(); await wait(40);
    ok(JSON.parse(p.upgrades()[1].body).billing_period === 'yearly' && p.nav[0] === 'https://checkout.stripe.com/y', 'try again keeps annual', p.nav);
    done(p, 'network');
  },
  async 'network fully down: buttons do not stay on Opening checkout'() {
    let me = FREE; const p = await open({ me: () => me, upgrade: 'network' }); me = 'network';
    p.btn('monthly').click(); await wait(60);
    ok(p.btn('monthly').textContent !== 'Opening checkout' && !p.btn('monthly').disabled, 'reset', p.btn('monthly').textContent); done(p, 'all down');
  },
  async 'checkout request that never answers'() {
    const p = await open({ upgrade: 'hang' });
    p.btn('monthly').click(); await wait(20); ok(p.btn('monthly').disabled && p.btn('annual').disabled, 'both plans locked while opening');
    await wait(400); ok(/too long/.test(p.banner()) && !p.btn('monthly').disabled, 'times out with a message', p.banner()); done(p, 'hang');
  },
  async 'server refusals show the server message; 401 keeps the plan'() {
    let p = await open({ upgrade: { __status: 409, error: 'You already have a checkout open.', code: 'checkout_already_open' } });
    p.btn('monthly').click(); await wait(40); ok(/already have a checkout open/.test(p.banner()), '409', p.banner()); ok(!p.nav.length, '409 stays'); done(p, '409');
    p = await open({ upgrade: 401 }); p.btn('annual').click(); await wait(40);
    ok(/^\/login\//.test(p.nav[0]) && JSON.parse(p.w.localStorage.getItem('tmr_pro_intent')).plan === 'annual', '401 to sign in with plan saved', p.nav); done(p, '401');
  },
  async 'double click opens one checkout'() {
    const p = await open({ upgrade: { url: 'https://checkout.stripe.com/z' } });
    p.btn('monthly').click(); p.btn('monthly').click(); p.btn('annual').click(); p.d.getElementById('proHeroCta').click(); await wait(60);
    ok(p.upgrades().length === 1 && p.nav.length === 1, 'one request, one redirect', [p.upgrades().length, p.nav]); done(p, 'double');
  },
  async 'Back from Stripe restores a frozen page'() {
    const p = await open({ upgrade: { url: 'https://checkout.stripe.com/z' } });
    p.btn('annual').click(); await wait(40); ok(p.btn('annual').disabled, 'still locked after leaving');
    const ev = new p.w.Event('pageshow'); Object.defineProperty(ev, 'persisted', { value: true }); p.w.dispatchEvent(ev); await wait(40);
    ok(!p.btn('annual').disabled && p.box().includes('annual'), 'unlocked with box', p.box()); done(p, 'bfcache');
  },
  async 'success: active at once, and active late'() {
    for (const late of [0, 4]) {
      let n = 0; const p = await open({ search: '?purchase=success&session_id=cs_test_1', me: () => (n++ >= late ? PAID : FREE), settle: 250 }); await until(() => p.nav.length);
      ok(p.nav[0] === '/pro/picks/?from=checkout', 'late ' + late + ': sent to the product', p.nav);
      ok(!p.w.sessionStorage.getItem('tmr_pro_confirming'), 'confirm state cleared'); done(p, 'success ' + late);
    }
  },
  async 'success but not switched on: ends, no second purchase, check again works'() {
    let me = FREE; const p = await open({ search: '?purchase=success&session_id=cs_test_2', me: () => me, settle: 700, upgrade: { url: 'x' } }); await until(() => p.action());
    ok(/not on yet/.test(p.banner()) && /do not buy again/.test(p.banner()) && p.action(), 'final message', p.banner());
    const n = p.mes(); await wait(100); ok(p.mes() === n && n === 16, 'polling stopped', n);
    ok(p.btn('monthly').disabled && p.btn('annual').disabled, 'plans locked');
    p.d.getElementById('proHeroCta').click(); await wait(20); ok(!p.upgrades().length, 'hero cannot buy either');
    me = PAID; p.action().click(); await wait(60); ok(p.nav[0] === '/pro/picks/?from=checkout', 'check again', p.nav); done(p, 'stalled');
  },
  async 'success, then the page is refreshed: keeps checking'() {
    const p = await open({ session: { tmr_pro_confirming: JSON.stringify({ sid: 'cs_test_3', at: Date.now() - 6e4 }) }, settle: 100, upgrade: { url: 'x' } });
    ok(p.btn('monthly').disabled && p.mes() > 1, 'still confirming'); done(p, 'refresh');
    const q = await open({ session: { tmr_pro_confirming: JSON.stringify({ sid: 'cs_test_3', at: Date.now() - 2 * 36e5 }) } });
    ok(!q.btn('monthly').disabled, 'released after an hour'); done(q, 'refresh old');
  },
  async 'success with every request failing, hanging, or signed out'() {
    let p = await open({ search: '?purchase=success', me: 'network', settle: 700 }); await until(() => p.action());
    ok(/could not reach your account/.test(p.banner()) && p.action(), 'network', p.banner()); done(p, 's network');
    p = await open({ search: '?purchase=success', me: 'hang', settle: 3400 }); await until(() => p.action());
    ok(/could not reach your account/.test(p.banner()), 'hang ends', p.banner()); done(p, 's hang');
    for (const o of [{ signedIn: false }, { me: 401 }]) {
      p = await open(Object.assign({ search: '?purchase=success&session_id=cs_test_4' }, o));
      ok(/Sign in with the account/.test(p.banner()) && p.btn('monthly').disabled, 'sign in message', p.banner());
      p.action().click(); ok(/^\/login\//.test(p.nav[0]), 'goes to sign in'); ok(!!p.w.sessionStorage.getItem('tmr_pro_confirming'), 'keeps confirming after sign in'); done(p, 's signed out');
    }
  },
  async 'ordinary visits are unchanged'() {
    let p = await open({}); ok(p.box() === '' && p.banner() === '' && !p.btn('monthly').disabled, 'free member'); done(p, 'free');
    p = await open({ me: PAID }); ok(p.box() === '' && p.btn('monthly').disabled && p.d.body.classList.contains('is-pro-member'), 'member'); done(p, 'paid');
    p = await open({ signedIn: false }); ok(!p.btn('annual').disabled, 'visitor'); p.btn('annual').click(); ok(/plan=annual/.test(p.nav[0]), 'visitor to register', p.nav); done(p, 'visitor');
    p = await open({ local: { tmr_pro_intent: JSON.stringify({ plan: 'annual', at: Date.now() }) }, upgrade: { url: 'https://checkout.stripe.com/i' } });
    ok(p.upgrades().length === 1 && p.nav[0] === 'https://checkout.stripe.com/i', 'saved plan still resumes after sign up', p.nav); done(p, 'intent');
  },
  async 'other pages with a Pro checkout say when the network failed'() {
    for (const page of ['pro/board/index.html', 'pro/picks/index.html']) {
      const p = await open({ page, upgrade: 'network', settle: 150 });
      p.btn('monthly').click(); await wait(60);
      ok(/could not reach checkout\. Nothing was charged/.test(p.banner()) && !p.btn('monthly').disabled, page, p.banner()); p.w.close();
    }
  },
};

(async () => {
  // One page at a time: the waits below are real time, and parallel page loads would distort them.
  for (const [name, fn] of Object.entries(cases)) {
    try { await fn(); } catch (e) { fail++; console.log('FAIL', name, e.stack.split('\n').slice(0, 3).join(' | ')); }
  }
  console.log(`checkout recovery: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
