/**
 * POLL_COST_HARNESS_20261130 -- measures what a script's timers and DOM
 * observers cost per minute, in jsdom, on a virtual clock. No network.
 *
 *   const { measure } = require('./lib/poll-cost-harness');
 *   const r = await measure({ scripts: ['static/js/tmr-share.js'], seconds: 60,
 *                             mutateEveryMs: 1000, hidden: false });
 *
 * The page is a 1,500-element shell plus a live region whose 20 rows are
 * rewritten every `mutateEveryMs` (a ticker or live feed, the busiest common
 * case on the site). Counts, per run:
 *   fetch            network requests the script made
 *   timerFires       setInterval/setTimeout callbacks that ran
 *   observerCalls    MutationObserver callbacks that ran
 *   docQSA           querySelectorAll / querySelector calls on the whole document
 *   rects            getBoundingClientRect calls (forced layout in a browser)
 *   storageReads     localStorage / sessionStorage getItem calls
 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..', '..');

function shellHtml(extraBody) {
  let rows = '';
  for (let i = 0; i < 300; i++) rows += '<div class="row"><a href="/x/' + i + '">r' + i + '</a><span>a</span><span>b</span><i>c</i></div>';
  return '<!doctype html><html><head><title>t</title></head><body>' +
    '<header class="tmr-ds-header"></header><main id="main">' + rows +
    '<section id="live"></section>' + (extraBody || '') + '</main><footer class="tmr-global-footer"></footer></body></html>';
}

async function measure(opts) {
  const seconds = opts.seconds || 60;
  const dom = new JSDOM(opts.html || shellHtml(opts.extraBody), {
    url: opts.url || 'https://trustmyrecord.com/forum/',
    runScripts: 'outside-only',
    pretendToBeVisual: false,
  });
  const w = dom.window;
  const d = w.document;
  const c = { fetch: 0, timerFires: 0, observerCalls: 0, docQSA: 0, rects: 0, storageReads: 0, errors: [] };
  const fetched = [];

  // ---- virtual clock ----
  let now = 0;
  const base = Date.UTC(2026, 10, 30, 20, 0, 0);
  let seq = 1;
  const timers = new Map();
  w.Date.now = () => base + now;
  w.performance.now = () => now;
  // Who registered a timer or observer: the first static/js frame on the stack.
  const by = {};
  const origin = () => {
    const st = String(new Error().stack || '').split('\n');
    for (const l of st) { const m = /(static\/js\/[\w.-]+\.js|inline)/.exec(l); if (m && !/poll-cost-harness/.test(l)) return m[1]; }
    return 'other';
  };
  const slot = (o) => (by[o] = by[o] || { timerFires: 0, intervals: 0, observerCalls: 0, ms: 0 });
  const timed = (o, kind, fn, args) => {
    const t0 = process.hrtime.bigint();
    try { return fn.apply(null, args || []); } finally { const b = slot(o); b[kind]++; b.ms += Number(process.hrtime.bigint() - t0) / 1e6; }
  };
  w.setTimeout = (fn, ms) => { const id = seq++; timers.set(id, { fn, at: now + Math.max(0, +ms || 0), every: 0, o: origin() }); return id; };
  w.setInterval = (fn, ms) => { const id = seq++; const p = Math.max(1, +ms || 0); const o = origin(); timers.set(id, { fn, at: now + p, every: p, o, ms: p }); return id; };
  w.clearTimeout = w.clearInterval = (id) => { timers.delete(id); };
  w.requestAnimationFrame = (fn) => w.setTimeout(() => fn(now), 16);
  w.cancelAnimationFrame = w.clearTimeout;
  w.requestIdleCallback = (fn) => w.setTimeout(() => fn({ timeRemaining: () => 10, didTimeout: false }), 1);

  // ---- visibility ----
  let hidden = !!opts.hidden;
  Object.defineProperty(d, 'hidden', { configurable: true, get: () => hidden });
  Object.defineProperty(d, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });

  // ---- counters ----
  const D = w.Document.prototype, E = w.Element.prototype;
  ['querySelectorAll', 'querySelector'].forEach((m) => {
    const orig = D[m];
    D[m] = function () { if (this === d) c.docQSA++; return orig.apply(this, arguments); };
    const origE = E[m];
    E[m] = function () { if (this === d.documentElement || this === d.body) c.docQSA++; return origE.apply(this, arguments); };
  });
  // jsdom has no layout: report a box for anything connected and not hidden by
  // an inline style or the hidden attribute, so visibility checks behave as in
  // a browser instead of always reading "not on screen".
  E.getBoundingClientRect = function () {
    c.rects++;
    let shown = this.isConnected;
    for (let n = this; shown && n && n.nodeType === 1; n = n.parentElement) {
      if (n.hidden || (n.style && n.style.display === 'none')) shown = false;
    }
    const v = shown ? 20 : 0;
    return { x: 0, y: 0, top: 0, left: 0, right: v * 5, bottom: v, width: v * 5, height: v, toJSON() {} };
  };
  const gi = w.Storage.prototype.getItem;
  w.Storage.prototype.getItem = function () { c.storageReads++; return gi.apply(this, arguments); };
  const MO = w.MutationObserver;
  w.MutationObserver = function (cb) { const o = origin(); return new MO(function () { c.observerCalls++; return timed(o, 'observerCalls', cb, arguments); }); };
  w.MutationObserver.prototype = MO.prototype;
  w.fetch = async (u) => {
    c.fetch++; fetched.push(String(u));
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => (opts.fetchJson || {}), text: async () => '' };
  };
  (opts.storage || []).forEach(([k, v]) => w.localStorage.setItem(k, v));

  const parts = (opts.parts || []).slice();
  (opts.scripts || []).forEach((f) => parts.push({ file: f }));
  for (const p of parts) {
    const code = p.code != null ? p.code : fs.readFileSync(path.join(ROOT, p.file), 'utf8');
    try { w.eval(code + '\n//# sourceURL=' + (p.file || 'inline')); }
    catch (e) { c.errors.push((p.file || 'inline') + ': ' + e.message); }
  }
  const flush = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r)); };
  // jsdom fires DOMContentLoaded and load itself on the next tick, once each,
  // as a browser does. Dispatching them again here would boot every script twice.
  await flush();
  if (d.readyState !== 'complete') c.errors.push('document never reached readyState complete');

  // Let boot settle (first 10 virtual seconds), then reset the counters and measure.
  const live = d.getElementById('live') || (function () { const x = d.createElement('section'); x.id = 'live'; d.body.appendChild(x); return x; })();
  let tick = 0;
  async function mutate() {
    tick++;
    let html = '';
    for (let i = 0; i < 20; i++) html += '<div class="live-row"><b>' + tick + '</b><span>' + i + '</span></div>';
    live.innerHTML = html;
    await flush();
  }
  async function run(ms) {
    const end = now + ms;
    let nextMut = opts.mutateEveryMs ? now + opts.mutateEveryMs : Infinity;
    for (;;) {
      let next = null;
      for (const [id, t] of timers) if (!next || t.at < next[1].at) next = [id, t];
      const tAt = next ? next[1].at : Infinity;
      const at = Math.min(tAt, nextMut);
      if (at > end) break;
      now = at;
      if (at === nextMut) { await mutate(); nextMut += opts.mutateEveryMs; continue; }
      const [id, t] = next;
      if (t.every) t.at += t.every; else timers.delete(id);
      c.timerFires++;
      if (t.every) slot(t.o).intervals++;
      try { if (typeof t.fn === 'function') timed(t.o, 'timerFires', t.fn); } catch (e) { c.errors.push('timer(' + t.o + '): ' + e.message); }
      await flush();
    }
    now = end;
  }
  await run(opts.settleMs == null ? 10000 : opts.settleMs);
  Object.keys(c).forEach((k) => { if (typeof c[k] === 'number') c[k] = 0; });
  Object.keys(by).forEach((k) => delete by[k]);
  fetched.length = 0;
  if (opts.hideAfterSettle) { hidden = true; d.dispatchEvent(new w.Event('visibilitychange')); await flush(); }
  await run(seconds * 1000);
  const intervals = [...timers.values()].filter((t) => t.every).map((t) => t.o + '@' + t.ms + 'ms');
  // advance(ms): keep the virtual clock running after the measured minute.
  const result = { ...c, by, intervals, fetched: fetched.slice(), liveTimers: timers.size, window: w, advance: run };
  return result;
}

module.exports = { measure, shellHtml };
