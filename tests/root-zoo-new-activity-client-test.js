/**
 * NEW_ACTIVITY_20261225 -- the "N new updates" pill on the main feed and in Game Rooms. The whole shipped page runs in jsdom against a pretend server. No network.
 *
 *   node tests/root-zoo-new-activity-client-test.js
 */
const assert = require('assert'), fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const html = read('root-zoo/index.html'), zoo = read('root-zoo/zoo.js');
const body = html.slice(html.indexOf('<body'), html.indexOf('</body>')).replace(/<script[\s\S]*?<\/script>/g, '');
const settle = (ms = 25) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now(), at = (s) => new Date(T0 + s * 1000).toISOString();
const post = (id, o = {}) => ({ id, user_id: 5, username: 'pat', display_name: 'Pat', body: 'post ' + id, content: 'post ' + id, post_type: 'text', created_at: at(-id), comments_count: 0, likes_count: 0, mentions: [], ...o });
const pick = (id, s) => ({ id, text: 'Packers -3.5', odds: -110, league: 'NFL', matchup: 'Packers at Bears', status: 'open', locked_at: at(s), likes_count: 0, liked: false, comments_count: 0, tails: 0, fades: 0, reaction: null, can_react: true });
const day = (user, picks) => ({ user_id: user, username: 'u' + user, display_name: 'U' + user, day: '2026-12-25', at: picks[0].locked_at, picks, open: picks.length, won: 0, lost: 0, push: 0, entered: picks.length, more: 0 });

// The page's own clock is held still: `tick` runs the one waiting check.
async function open({ url = '', answers = {} } = {}) {
  const dom = new JSDOM('<!doctype html>' + body, { runScripts: 'outside-only', url: 'https://trustmyrecord.com/root-zoo/' + url, pretendToBeVisual: true }), w = dom.window;
  const table = { '/root-zoo/games': { games: [] }, '/root-zoo/game?': { game: { id: 'nfl1', league: 'NFL', away: { team: 'Green Bay Packers', label: 'Packers' }, home: { team: 'Chicago Bears', label: 'Bears' }, starts_at: at(9999), status: 'upcoming', picks: 0, results: 0, posts: 0 } }, '/root-zoo/pick-activity': { items: [], more: false, as_of: T0 + 5 },
    '/root-zoo/daily-pickem': { games: [], me: {} }, '/root-zoo/top-results': { items: [] }, '/root-zoo/site-activity': { polls: [] }, '/root-zoo/suggested-members': { members: [] }, '/root-zoo/team-hubs': { teams: [], hubs: [] }, '/root-zoo/teams': { teams: [] }, '/root-zoo?': { items: [post(1), post(2)], more: false, as_of: T0 }, '/root-zoo/pulse': { posts: 0, picks: 0 }, ...answers };
  w.calls = []; w.table = table; w.waits = []; let hidden = false; Object.defineProperty(w.document, 'hidden', { get: () => hidden });
  const real = w.setTimeout.bind(w); w.setTimeout = (fn, ms, ...a) => { if (fn?.name === 'checkPulse') { w.waits.push(ms); w.pending = fn; return 987654; } return real(fn, ms, ...a); };
  const clear = w.clearTimeout.bind(w); w.clearTimeout = (id) => { if (id === 987654) w.pending = null; else clear(id); };
  w.HTMLElement.prototype.scrollIntoView = () => {}; w.scrollTo = () => {}; w.CSS = { escape: (s) => s }; w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); }; w.HTMLDialogElement.prototype.close = function () { if (this.hasAttribute('open')) { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); } };
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }; w.AbortSignal.timeout ||= () => new w.AbortController().signal;
  w.CONFIG = { api: { baseUrl: 'https://api.test/api' } }; w.errors = []; w.console.error = (...a) => w.errors.push(a.join(' ')); w.auth = { currentUser: { id: 1 } };
  w.api = { baseUrl: 'https://api.test/api', ready: Promise.resolve(), isLoggedIn: () => true, getCurrentUser: async () => ({ user: { id: 1, username: 'dana', favorite_teams: [] } }),
    request: async (p) => { w.calls.push(p); const k = Object.keys(table).sort((a, b) => b.length - a.length).find((k) => p.startsWith(k)); if (!k) return {}; const v = table[k]; return JSON.parse(JSON.stringify(typeof v === 'function' ? v(p) : v)); } };
  for (const f of ['static/js/tmr-team-logo-catalog.js', 'static/js/tmr-team-logo.js', 'root-zoo/receipt.js', 'static/js/feed-comments.js']) w.eval(read(f));
  w.eval(read('root-zoo/zoo-polls.js')); w.eval(read('root-zoo/zoo-trivia.js')); w.eval(read('root-zoo/zoo-chat.js')); w.eval(zoo); await settle(60);
  w.q = (s) => w.document.querySelector(s); w.all = (s) => [...w.document.querySelectorAll(s)]; w.pill = () => w.q('#pulse button')?.textContent.trim() || '';
  w.tick = async () => { const f = w.pending; w.pending = null; if (f) { f(); await settle(); } return Boolean(f); };
  w.pulses = () => w.calls.filter((p) => p.startsWith('/root-zoo/pulse'));
  w.show = async (on) => { hidden = !on; w.document.dispatchEvent(new w.Event('visibilitychange')); await settle(5); };
  w.tap = async (s) => { const b = w.q(s); assert.ok(b, 'missing ' + s); b.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); await settle(60); };
  return w;
}
let n = 0; const check = async (name, fn) => { await fn(); n++; console.log('ok - ' + name); };
const order = (w) => w.all('#stream article').map((a) => a.id || a.dataset.card);
(async () => {
  await check('asks about every 50 seconds since the older of the two reads, and shows nothing when nothing is new', async () => {
    const w = await open(); assert.ok(w.waits.every((x) => x >= 45000 && x <= 60000), w.waits.join()); await w.tick();
    assert.deepStrictEqual(w.pulses(), ['/root-zoo/pulse?since=' + T0]); assert.strictEqual(w.pill(), ''); assert.ok(w.pending, 'waits again'); assert.deepStrictEqual(w.errors, []);
  });
  await check('the pill counts posts and picks, reads right for one, and stops at 99+', async () => {
    for (const [d, want] of [[{ posts: 2, picks: 1 }, '3 new updates'], [{ posts: 1, picks: 0 }, '1 new update'], [{ posts: 100, picks: 100 }, '99+ new updates'], [{}, '']]) { const w = await open({ answers: { '/root-zoo/pulse': d } }); await w.tick(); assert.strictEqual(w.pill(), want); }
  });
  await check('a hidden tab asks nothing, and coming back picks up again', async () => {
    const w = await open(); await w.show(false); assert.strictEqual(await w.tick(), false); assert.strictEqual(w.pulses().length, 0); await w.show(true); await w.tick(); assert.strictEqual(w.pulses().length, 1);
  });
  await check('errors wait longer each time, quietly, up to ten minutes, and one good answer resets it', async () => {
    let down = true; const w = await open({ answers: { '/root-zoo/pulse': () => { if (down) throw Error('down'); return { posts: 1, picks: 0 }; } } }); w.waits.length = 0;
    for (let i = 0; i < 6; i++) await w.tick(); assert.deepStrictEqual(w.waits, [100000, 200000, 400000, 600000, 600000, 600000]); assert.strictEqual(w.pill(), ''); assert.strictEqual(w.q('#stream article') !== null, true);
    down = false; await w.tick(); assert.strictEqual(w.waits.at(-1), 50000); assert.strictEqual(w.pill(), '1 new update');
  });
  await check('never while typing or with a window open, and it comes back afterwards', async () => {
    const w = await open({ answers: { '/root-zoo/pulse': { posts: 2, picks: 0 } } }), box = w.document.createElement('textarea'); w.document.body.append(box); box.focus(); await w.tick(); assert.strictEqual(w.pill(), ''); box.blur(); await settle(); assert.strictEqual(w.pill(), '2 new updates');
    box.focus(); await settle(); assert.strictEqual(w.pill(), ''); box.blur(); await settle(); w.q('#popup, dialog').showModal(); await w.tick(); assert.strictEqual(w.pill(), ''); w.q('#popup, dialog').close(); await settle(); assert.strictEqual(w.pill(), '2 new updates');
  });
  await check('tapping puts new posts and picks on top, newest first, once each, and leaves the rest alone', async () => {
    const w = await open({ answers: { '/root-zoo/pick-activity': { items: [day(7, [pick(70, -50)])], more: false, as_of: T0 }, '/root-zoo/pulse': { posts: 2, picks: 1 } } }), kept = w.q('#post-1'); await w.tick();
    w.table['/root-zoo?'] = { items: [post(4, { created_at: at(30) }), post(3, { created_at: at(10) }), post(1)], more: false, as_of: T0 + 40000 }; w.table['/root-zoo/pick-activity'] = { items: [day(8, [pick(80, 20)]), day(7, [pick(70, -50)])], more: false, as_of: T0 + 41000 };
    await w.tap('#pulse button'); assert.ok(w.calls.some((p) => p === '/root-zoo?view=all&since=' + T0));
    assert.deepStrictEqual(order(w).slice(0, 3), ['post-4', '8:2026-12-25', 'post-3']); assert.strictEqual(w.all('#post-1').length, 1); assert.strictEqual(w.q('#post-1'), kept, 'the old card was not redrawn'); assert.strictEqual(w.all('[data-card="7:2026-12-25"]').length, 1);
    assert.strictEqual(w.pill(), ''); await w.tick(); assert.strictEqual(w.pulses().at(-1), '/root-zoo/pulse?since=' + (T0 + 40000)); assert.deepStrictEqual(w.errors, []);
  });
  await check('a member who adds a pick gets one updated card on top, not two', async () => {
    const w = await open({ answers: { '/root-zoo/pick-activity': { items: [day(7, [pick(70, -50)])], more: false, as_of: T0 }, '/root-zoo/pulse': { posts: 0, picks: 1 } } }); await w.tick();
    w.table['/root-zoo?'] = { items: [], more: false, as_of: T0 + 9 }; w.table['/root-zoo/pick-activity'] = { items: [day(7, [pick(71, 5), pick(70, -50)])], more: false, as_of: T0 + 9 }; await w.tap('#pulse button');
    assert.strictEqual(w.all('[data-card="7:2026-12-25"]').length, 1); assert.strictEqual(order(w)[0], '7:2026-12-25');
  });
  await check('a reply being written on a card is never thrown away', async () => {
    const w = await open({ answers: { '/root-zoo/pick-activity': { items: [day(7, [pick(70, -50)])], more: false, as_of: T0 }, '/root-zoo/pulse': { posts: 0, picks: 1 } } }); await w.tick(); const t = w.document.createElement('textarea'); t.value = 'half a reply'; w.q('[data-card]').append(t);
    w.table['/root-zoo?'] = { items: [], more: false, as_of: T0 + 9 }; w.table['/root-zoo/pick-activity'] = { items: [day(7, [pick(71, 5)])], more: false, as_of: T0 + 9 }; await w.tap('#pulse button'); assert.ok(t.isConnected); assert.strictEqual(w.all('[data-card]').length, 1);
  });
  await check('more than a page of news reads the whole feed again', async () => {
    const w = await open({ answers: { '/root-zoo/pulse': { posts: 30, picks: 0 } } }); await w.tick(); w.table['/root-zoo?'] = { items: [post(9)], more: true, as_of: T0 + 9 }; await w.tap('#pulse button'); assert.ok(w.calls.filter((p) => p.startsWith('/root-zoo?')).some((p, i) => i > 1 && !p.includes('since')));
    assert.ok(w.q('#post-9') && !w.q('#post-1'));
  });
  await check('a Game Room asks about its own game only', async () => {
    const w = await open({ url: '?game=nfl1', answers: { '/root-zoo/pulse': { posts: 1, picks: 1 } } }); await w.tick(); assert.deepStrictEqual(w.pulses(), [`/root-zoo/pulse?since=${T0}&game=nfl1`]); assert.strictEqual(w.pill(), '2 new updates');
  });
  await check('other tabs, search, and a server without the clock never ask', async () => {
    for (const o of [{ tap: '[data-a=view][data-v=picks]' }, { answers: { '/root-zoo?': { items: [post(1)], more: false }, '/root-zoo/pick-activity': { items: [], more: false } } }]) { const w = await open(o); if (o.tap) await w.tap(o.tap); await w.tick(); assert.strictEqual(w.pulses().length, 0, JSON.stringify(o.tap)); }
  });
  await check('phones: every small control is given a 44px reach', async () => {
    const css = read('root-zoo/zoo.css'), t = css.slice(css.indexOf('/* TAP_TARGETS_20261225')); for (const s of ['.head .follow::after', '.head [data-a=bookmark]::after', '.flair::after', '.gamechip::after', '.tag.teamlink,.sub{min-height:44px}', '.head .by::after', '.mention::after', '.ic-name::after', '.ic-av::after']) assert.ok(t.includes(s), s); assert.match(css, /\.freshpill\{[^}]*min-height:44px/);
  });
  console.log(n + ' passed'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
