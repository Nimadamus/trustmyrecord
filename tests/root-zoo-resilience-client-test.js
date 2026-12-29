/**
 * SESSION_RESILIENCE_20261224 -- a slow or failing server shows "Taking longer than usual" with a Retry button.
 * Only a real answer of "no" from the server asks a member to sign in again. The feed is asked for before the
 * side panels. No network: the shipped page code and the shipped API client run in a vm against a pretend server.
 *
 *   node tests/root-zoo-resilience-client-test.js
 */
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const zoo = read('root-zoo/zoo.js'), client = read('static/js/backend-api.js');
const cut = (a, b) => { const i = zoo.indexOf(a), j = zoo.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return zoo.slice(i, j); };
const line = (name) => { const m = zoo.match(new RegExp('^const ' + name + '=.*$', 'm')); assert.ok(m, name); return m[0]; };
const jwt = (left) => 'x.' + Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + left })).toString('base64') + '.x';
const settle = async () => { for (let i = 0; i < 60; i++) await new Promise(setImmediate); };
const fail = (name) => () => { const e = new Error(name); e.name = name; throw e; };
const say = (status, body = {}) => () => ({ ok: status < 400, status, text: async () => typeof body === 'string' ? body : JSON.stringify(body), json: async () => body });
const el = () => ({ innerHTML: '', hidden: false, value: '', attrs: {}, set textContent(v) { this.innerHTML = v; }, get childElementCount() { return this.innerHTML ? 1 : 0; },
  replaceChildren() { this.innerHTML = ''; }, querySelector(q) { return q === 'article' && this.innerHTML.includes('<article>') ? {} : null; }, querySelectorAll: () => [], removeAttribute() {}, setAttribute() {},
  insertAdjacentHTML(_, h) { this.innerHTML += h; }, close() {} });

const ME = { user: { id: 7, username: 'dana', favorite_teams: [] } };
function world({ token = jwt(600), refresh = 'r1', member = { id: 7 }, answers = {} } = {}) {
  const host = {}, asked = [], said = [], store = {}, waits = [], listeners = [], drawn = [];
  if (token) store.trustmyrecord_token = token;
  if (refresh) store.trustmyrecord_refresh_token = refresh;
  const table = { '/health': say(200, { status: 'ok' }), '/auth/me': say(200, ME), '/auth/refresh': say(503), '/root-zoo/teams': say(200, { teams: [] }), '/root-zoo': say(200, { items: [], more: false }),
    '/root-zoo/pick-activity': say(200, { items: [] }), '/root-zoo/site-activity': say(200, { polls: [] }), '/root-zoo/daily-pickem': say(200, {}), '/root-zoo/games': say(200, { games: [] }), '/root-zoo/top-results': say(200, { items: [] }),
    '/root-zoo/pro-teaser': say(200, { show: false }), '/root-zoo/suggested-members': say(200, { members: [], following: 1 }), ...answers };
  const box = { host, said, drawn, URLSearchParams, URL, JSON, AbortSignal: { timeout: () => ({}) }, atob: (s) => Buffer.from(s, 'base64').toString(), console: { log() {}, warn() {}, error() {} },
    CONFIG: { api: { baseUrl: 'https://api.test/api' } }, CustomEvent: class { constructor(type, o) { this.type = type; this.detail = o?.detail; } },
    $: (q) => host[q] ||= el(), localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    sessionStorage: { v: {}, getItem(k) { return this.v[k] ?? null; }, setItem(k, v) { this.v[k] = v; } },
    location: { search: '', pathname: '/root-zoo/', hash: '', reloads: 0, reload() { this.reloads++; } }, history: { replaceState() {} },
    document: { body: { classList: { add() {}, remove() {} } }, querySelectorAll: () => [], addEventListener: (t, f) => { listeners.push(f); } },
    setTimeout: (f, ms) => { waits.push([f, ms]); return waits.length; }, clearTimeout() {},
    addEventListener() {}, fetch: async (url) => { const p = new URL(url).pathname.replace('/api', ''); asked.push(p); const a = table[p]; assert.ok(a, 'unexpected ' + p); return a(); } };
  box.window = box.globalThis = box; box.auth = { currentUser: member };
  vm.createContext(box); vm.runInContext(client, box);
  vm.runInContext(`(()=>{
    const icons=()=>{},safe=v=>String(v??''),notify=t=>said.push(t),btn=(a,l,i,v='')=>'<button data-a="'+a+'" data-v="'+v+'">'+l+'</button>',popup=$('#popup'),stream=$('#stream');
    ${line('apiCall')}
    ${line('memberOnly')}
    ${line('here')}
    ${line('openToAll')}
    ${line('loginUrl')}
    const pageWords=()=>{};let clubs=[],viewer=null,view='all',game='',gameInfo=null,games=[],team='',query='',generation=0,offset=0,items=[],drafts=[],timer,visiting=false,shared='',wonPick='',simDraft='',videoUploads=false,topDays=[],proTeaser=null,myScore=null,pickem=null,welcome,catalog=null,league='NFL',groupsIn=false,featured=null,siteQueue=[],pickQueue=[],streakTop=null;
    ${line('inRoom')}
    ${line('gamesHere')}
    ${line('PREFS')}let prefs={...PREFS};const wants=()=>true,sportOn=()=>false,mainFeed=()=>false,fitPosts=r=>r,openPrefs=()=>{},freshPrefs=()=>{},loadContest=()=>{};
    const noCtrl=()=>({on:true,hidden:[],types:[],fewer:[],sports:[],muted:[]});let ctrl=noCtrl(),undoLast=null,mgr=null,about=null,feedAsOf=0,picksAsOf=0;const stepped=new Set(),closeMenu=()=>{},openCtrl=()=>{},freshCtrl=()=>{},less=()=>false,sweep=()=>{},SKELETON='';let saving=0,prefLine;
    let pulseMark=0;const readAt=()=>{},setFresh=()=>{},wakePosts=()=>{};const drawGames=()=>{},freshGame=()=>{},roomInUrl=()=>'',boardInUrl=()=>false,onBoard=()=>false,trivia={playing:()=>false},loadStreaks=()=>{},drawStreaks=()=>{},openStreaks=()=>{},loadGames=()=>apiCall('/root-zoo/games').catch(()=>{}),enter=()=>load();const comeBack=()=>'/root-zoo/',resetSearch=()=>{},currentTab=()=>'all',pickTab=()=>false,chrome=()=>drawn.push('page'),drawSide=()=>drawn.push('side'),sidebar=()=>{$('#right').innerHTML='panels';drawn.push('panels')},
      showWelcome=()=>{},showPickem=()=>{},loadPickem=()=>apiCall('/root-zoo/daily-pickem').catch(()=>{}),loadWelcome=()=>apiCall('/root-zoo/suggested-members').catch(()=>{}),loadTop=()=>apiCall('/root-zoo/top-results').catch(()=>{}),loadTeaser=()=>apiCall('/root-zoo/pro-teaser').catch(()=>{}),
      loadFeatured=()=>{},loadPicks=()=>apiCall('/root-zoo/pick-activity').catch(()=>{}),loadSite=()=>apiCall('/root-zoo/site-activity').catch(()=>{}),withPicks=()=>'<article>post</article>',pickGroup=()=>'',wake=()=>{},watchReplies=()=>{},openWonPick=()=>{},openSimDraft=()=>{},ask=()=>{},held=null,sendHeld=async()=>'';
    window.TMRInlineComments={scan(){}};
    ${line('cleanViewer')}
    ${cut('function guest(', 'function avatar(')}
    ${cut('async function loadGroups(){', '// ROOT_ZOO_FEATURED_POLL')}
    ${cut('async function load(more=false,quiet=false){', '// Remember public feed tabs only')}
    ${cut("document.addEventListener('click',async e=>{", " b.disabled=true;\n try{")} if(a==='retry')await load()});
    ${cut('async function visit(){', '// Keeps start times')}
    this.page={start,load,get viewer(){return viewer},get visiting(){return visiting}};
  })()`, box);
  const all = () => (host['#start']?.hidden ? '' : host['#start']?.innerHTML || '') + (host['#stream']?.innerHTML || '');
  return { ...box, box, table, asked, waits, store, all, page: box.page,
    tap: async (a) => { assert.ok(all().includes(`data-a="${a}"`), a + ' is on the page'); const b = { dataset: { a, v: '' }, disabled: false }; b.closest = () => b; listeners.forEach((f) => f({ target: b })); await settle(); } };
}
const open = async (o) => { const w = world(o); w.page.start(); await settle(); return w; };
const slow = (w) => { assert.match(w.all(), /<h2>Taking longer than usual<\/h2>/); assert.match(w.all(), /data-a="retry"[^>]*>Retry</); assert.doesNotMatch(w.all(), /sign in|\/login\//i); assert.ok(w.store.trustmyrecord_refresh_token, 'the saved sign in is kept'); };
const signIn = (w) => { assert.match(w.all(), /Please sign in again/); assert.match(w.all(), /\/login\//); assert.doesNotMatch(w.all(), /Taking longer/); };
let n = 0; const check = async (name, fn) => { await fn(); n++; console.log('ok - ' + name); };

(async () => {
  for (const [name, answer] of [['timeout', fail('TimeoutError')], ['aborted request', fail('AbortError')], ['dropped connection', fail('TypeError')], ['500', say(500, { error: 'x' })], ['502 page', say(502, '<html>')], ['503', say(503, { error: 'x' })], ['504', say(504, '')], ['429', say(429, { error: 'x' })], ['401 page that is not from the app', say(401, '<html>')]])
    await check(`session check: ${name} shows Retry, never sign in`, async () => slow(await open({ answers: { '/auth/me': answer } })));
  await check('session check: a real 401 asks for sign in', async () => {
    signIn(await open({ refresh: null, answers: { '/auth/me': say(401, { error: 'x' }) } }));
    signIn(await open({ token: jwt(-60), answers: { '/auth/me': say(401, { error: 'x' }), '/auth/refresh': say(401, { error: 'x' }) } }));
    signIn(await open({ answers: { '/auth/me': say(401, { error: 'x' }), '/auth/refresh': say(200, { accessToken: jwt(900) }) } }));
  });
  await check('session check: a 403 asks for sign in', async () => signIn(await open({ answers: { '/auth/me': say(403, { error: 'x' }) } })));
  await check('an expired sign in that could not be renewed right now is a delay', async () => {
    for (const r of [fail('TimeoutError'), fail('TypeError'), say(503)]) slow(await open({ token: jwt(-60), answers: { '/auth/me': say(401, { error: 'x' }), '/auth/refresh': r } }));
  });
  await check('Retry starts over and opens the feed once the server answers', async () => {
    const w = await open({ answers: { '/auth/me': fail('TimeoutError') } }); slow(w);
    await w.tap('retry'); slow(w);
    w.table['/auth/me'] = say(200, ME); await w.tap('retry');
    assert.match(w.all(), /<article>/); assert.doesNotMatch(w.all(), /Taking longer|Sign in/); assert.strictEqual(w.page.viewer.id, 7); assert.strictEqual(w.location.reloads, 0);
  });
  await check('a member the page does not know yet gets Retry, and Retry reloads; another member still gets sign in', async () => {
    const w = world({ member: null }); w.page.start(); await settle(); assert.ok(!/Sign in/.test(w.all()));
    w.waits.find(([, ms]) => ms === 5000)[0](); await settle(); slow(w); await w.tap('retry'); assert.strictEqual(w.location.reloads, 1);
    assert.match((await open({ member: { id: 8 } })).all(), /\/login\//);
  });
  await check('a start up check that hangs stops holding the page after eight seconds', async () => {
    const w = world({ answers: { '/health': () => new Promise(() => {}) } }); w.page.start(); await settle(); assert.ok(!w.asked.includes('/auth/me'));
    w.waits.find(([, ms]) => ms === 8000)[0](); await settle(); assert.match(w.all(), /<article>/);
  });
  await check('feed: timeout and 5xx show Retry in the feed, a real 401 shows sign in', async () => {
    for (const a of [fail('TimeoutError'), fail('TypeError'), say(500, {}), say(503, '')]) { const w = await open({ answers: { '/root-zoo': a } }); slow(w); assert.strictEqual(w.page.viewer.id, 7); w.table['/root-zoo'] = say(200, { items: [] }); await w.tap('retry'); assert.match(w.all(), /<article>/); }
    const w = await open({ refresh: null, answers: { '/root-zoo': say(401, { error: 'x' }) } }); assert.match(w.all(), /Sign in again/); assert.strictEqual(w.page.viewer, null);
  });
  await check('Load more that fails keeps the feed on the page', async () => {
    const w = await open(); w.table['/root-zoo'] = fail('TimeoutError'); await w.page.load(true); assert.match(w.all(), /<article>/); assert.match(w.said.join(), /Tap Load more/);
  });
  const SIDE = ['/root-zoo/teams', '/root-zoo/top-results', '/root-zoo/pro-teaser', '/root-zoo/suggested-members'];
  await check('the feed is asked for first and side panels wait until it is drawn', async () => {
    let go; const w = world({ answers: { '/root-zoo': () => new Promise((r) => { go = () => r(say(200, { items: [] })()); }) } }); w.page.start(); await settle();
    assert.deepStrictEqual(w.asked.filter((p) => p.startsWith('/root-zoo')).sort(), ['/root-zoo', '/root-zoo/daily-pickem', '/root-zoo/games', '/root-zoo/pick-activity', '/root-zoo/site-activity']);
    go(); await settle(); for (const p of SIDE) assert.strictEqual(w.asked.filter((x) => x === p).length, 1, p);
  });
  await check('a feed that failed does not pile on more requests', async () => { const w = await open({ answers: { '/root-zoo': say(503, '') } }); for (const p of SIDE) assert.ok(!w.asked.includes(p), p); });
  await check('slow or failing fan groups never hold the feed, and are asked for again next time', async () => {
    assert.match((await open({ answers: { '/root-zoo/teams': () => new Promise(() => {}) } })).all(), /<article>/);
    const w = await open({ answers: { '/root-zoo/teams': say(503, '') } }); assert.match(w.said.join(), /Fan hubs unavailable/);
    w.table['/root-zoo/teams'] = say(200, { teams: [] }); await w.page.load(); await settle(); assert.ok(w.drawn.includes('side'));
  });
  await check('a visitor still gets the open page, with no session check', async () => {
    const w = await open({ token: null, refresh: null, member: null }); assert.ok(w.page.visiting); assert.match(w.all(), /<article>/); assert.ok(!w.asked.includes('/auth/me'));
  });
  await check('no dash or blame in the message', () => { assert.doesNotMatch(cut('const slowCard=', 'function slow('), /[–—]|server|database/); });
  console.log(`\n${n} passed`);
})().catch((e) => { console.error(e); process.exit(1); });
