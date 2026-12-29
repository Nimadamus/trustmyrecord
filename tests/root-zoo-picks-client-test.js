/**
 * ROOT_ZOO_PICKS_20261223 -- pick cards stay small, carry the social buttons and never crowd out posts.
 * No network: the shipped functions are lifted out and run in a vm.
 *
 *   node tests/root-zoo-picks-client-test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const zoo = fs.readFileSync(path.join(__dirname, '..', 'root-zoo', 'zoo.js'), 'utf8').replace(/\r\n/g, '\n');
const from = zoo.indexOf('let pickQueue='), to = zoo.indexOf('async function load(');
assert.ok(from > 0 && to > from, 'pick card block not found');
const line = (name) => { const m = zoo.match(new RegExp('^const ' + name + '=.*$', 'm')); assert.ok(m, name); return m[0]; };
const span = (a, b) => { const x = zoo.indexOf(a), y = zoo.indexOf(b, x); assert.ok(x > 0 && y > x, a); return zoo.slice(x, y); };
const box = { URLSearchParams, calls: [], heard: {}, addEventListener(n, f) { box.heard[n] = f; }, window: {}, els: {}, site: { polls: [], trivia: null }, reply: { items: [], more: false } };
vm.runInNewContext(`const safe=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  ${line('btn')}
  ${line('shorten')}
  ${line('count')}
  ${span('// An action nobody has used yet','const profile=')}
  ${span('// ROOT_ZOO_FEATURED_POLL_20261224','const streamUrl=').replace('function sidebar(){','function realSidebar(){')}
  ${line('flair')}
  // Packet 32: nothing hidden or turned down here; the card menu has its own test.
  const helpBtn='',tagged=()=>'',dots=()=>'',closeMenu=()=>{};const stepped=new Set();let picksAsOf=0,feedAsOf=0;let ctrl={on:true,hidden:[],types:[],fewer:[],sports:[],muted:[]};
  const recordPill=()=>'',streakPill=()=>'';${line('netUnits')}
  const names={},viewer={id:1},clubs=[];let items=[],streakTop=null,visiting=false;const here=()=>true,loginUrl=()=>'/login/?next=%2Froot-zoo%2F';let sides=0;const sidebar=()=>{sides++},icons=()=>{};
  const icon=()=>'',avatar=()=>'',speaker=p=>p.author_persona?'<span class="who persona">Persona</span>':'',disclosure=()=>'',profile=u=>'/profile/'+encodeURIComponent(u)+'/',card=p=>'[post '+p.id+']';
  const $=q=>els[q]||null;
  ${line('quotable')} ${line('tipButton')} ${line('tipTotal')}
  ${span('function quoteActions(p){','// Picks members entered on one day')}
  ${line('pickTab')}
  ${line('inRoom')}
  ${line('gamesHere')}
  ${line('kind')}
  const tabs={all:1,posts:1,picks:1,results:1,following:1};${line('PREFS')}let prefs={...PREFS,polls:true};${span('const PREF_SPORTS=','let prefs=')}${span('const mainFeed=','const customizeBtn=')}
  const stream={children:[]},document={querySelectorAll:()=>[],createElement:()=>({contains:()=>false,dataset:{},childElementCount:0}),addEventListener:(n,f)=>{heard['doc_'+n]=f}};let room='all';
  const onBoard=()=>false;const polls={link:id=>'/root-zoo/?board=polls'+(id?'&poll='+id:'')},trivia={link:v=>'/root-zoo/?board=trivia'+(v?'&play='+v:'')};
  const pageWords=()=>{};let view='all',game='',team='',query='',shared='',generation=1;
  const apiCall=async u=>{calls.push(u);if(u.includes('site-activity'))return site;if(reply instanceof Error)throw reply;return reply};
  ${zoo.slice(from, to)}
  this.api={mark,teamBtn,sportPill,likes,replies,realSidebar,featuredCard,leadPoll,loadFeatured,lead:v=>{featured=v},hold:v=>{items=v},proCard,loadTeaser,tease:v=>{proTeaser=v},teased:()=>proTeaser,owner:id=>pickOwners.get(id),score:()=>myScore,flair,topCard,prefer:o=>{prefs={...PREFS,...o}},loadTop,onlyMode,picksList,verified,sides:()=>sides,pickCard,withPicks,pickGroup,loadPicks,loadSite,pickLine,pickActions,pollCard,triviaCard,shorten,pickTalk,dare,pollTalk,queue:()=>pickQueue,visit:v=>{visiting=v},set:o=>{({view=view,room=room,team=team,query=query,shared=shared,generation=generation}=o)}};`, box);
const { api } = box;
const member = (i, extra = {}) => ({ user_id: i, day: '2026-12-20', username: 'fan' + i, display_name: 'Fan ' + i, entered: 7, open: 2, won: 3, lost: 1, push: 1,
  record: { won: 40, lost: 30, push: 2 }, picks: Array.from({ length: 5 }, (_, k) => ({ id: i * 100 + k, text: 'Over ' + k, odds: k ? 120 : -110, league: 'NFL', matchup: 'A at B', status: 'open', likes_count: 1, liked: false, comments_count: 0, tails: 2, fades: 1, reaction: null, can_react: true })), ...extra });
const posts = (n, start = 0) => Array.from({ length: n }, (_, i) => ({ id: start + i }));
const cards = (html) => (html.match(/class="card pickday"/g) || []).length;

let n = 0;
const check = async (name, fn) => { await fn(); n++; console.log('ok - ' + name); };
(async () => {
  await check('a card shows one pick, the record badge and the profile link, with the rest closed', () => {
    const html = api.pickCard(member(1, { won: 0, lost: 0, push: 0, entered: 7, open: 7 })), closed = html.slice(0, html.indexOf('<details>'));
    assert.ok(html.includes('<details><summary>') && !/<details[^>]* open/.test(html));
    assert.match(closed, /<span>40–30–2<\/span><span class="vtag">Verified record</); assert.match(closed, /class="full" href="\/profile\/fan1\/"[^>]*>Full stats</);
    assert.match(html, /7 picks Dec 20/); assert.match(html, /7 open/); assert.match(html, /2 more, plus full stats and history/);
    assert.strictEqual((closed.match(/<li /g) || []).length, 1); assert.strictEqual((html.match(/<li /g) || []).length, 5);
    assert.doesNotMatch(html, /units|ROI|stake/i);
    assert.doesNotMatch(api.pickCard(member(1, { entered: 1, picks: [member(1).picks[0]] })), /<details/);
  });
  await check('a member with no graded picks, and a persona, show no record', () => {
    assert.doesNotMatch(api.pickCard(member(1, { record: { won: 0, lost: 0, push: 0 } })), /Verified record|class="net/);
    assert.doesNotMatch(api.pickCard(member(1, { record: null })), /Verified record/);
  });
  await check('names and pick text are escaped', () => {
    const html = api.pickCard(member(1, { display_name: '<img src=x>', picks: [{ id: 1, text: '<b>x</b>', odds: null, league: '"', matchup: '', status: 'won' }] }));
    assert.doesNotMatch(html, /<img|<b>x/);
  });
  await check('at most one card per three posts, counted across pages', async () => {
    box.reply = { items: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => member(i)), more: true };
    await api.loadPicks(1, false);
    const first = api.withPicks(posts(15)); assert.strictEqual(cards(first), 5); assert.ok(first.startsWith('[post 0][post 1][post 2]<article'));
    assert.strictEqual(cards(api.withPicks(posts(2, 15))), 0); assert.strictEqual(cards(api.withPicks(posts(1, 17))), 1);
  });
  await check('what is left when posts run out: up to three cards stay open, more is one closed group', async () => {
    let html = api.pickGroup(); assert.doesNotMatch(html, /<details class="pickgroup"/); assert.strictEqual(cards(html), 2); assert.strictEqual(api.queue().length, 0); assert.strictEqual(api.pickGroup(), '');
    box.reply = { items: [1, 2, 3, 4].map((i) => member(i)), more: false }; await api.loadPicks(1, false);
    html = api.pickGroup(); assert.ok(html.startsWith('<details class="pickgroup"><summary>')); assert.strictEqual(cards(html), 4);
    box.reply = { items: [1, 2].map((i) => member(i)), more: false };
  });
  await check('a repeated card is dropped', async () => { await api.loadPicks(1, true); assert.strictEqual(api.queue().length, 0); });
  await check('search, shared post and saved views ask for no picks', async () => {
    for (const o of [{ team: '', query: 'x' }, { query: '', shared: '9' }, { shared: '', view: 'saved' }]) { api.set(o); box.calls.length = 0; await api.loadPicks(1, false); assert.strictEqual(box.calls.length, 0); }
    // TEAM_HUBS_20261225: a team room asks for that team's picks, except on its Posts tab.
    for (const [room, mode] of [['all', 'all'], ['picks', 'open'], ['results', 'results'], ['posts', null]]) {
      api.set({ view: 'all', team: 'Chicago Bears', room }); box.calls.length = 0; box.reply = { items: [], more: false }; await api.loadPicks(1, false);
      assert.strictEqual(box.calls.length, mode ? 1 : 0, room); if (mode) { assert.match(String(box.calls[0]), new RegExp('mode=' + mode)); assert.match(String(box.calls[0]), /team=Chicago/); }
    }
    api.set({ view: 'all', team: '', room: 'all' });
  });
  await check('a failed or late answer leaves the posts alone', async () => {
    box.reply = new Error('down'); await api.loadPicks(1, false); assert.strictEqual(cards(api.withPicks(posts(6))), 0);
    box.reply = { items: [member(1)], more: false }; await api.loadPicks(99, false); assert.strictEqual(api.queue().length, 0);
  });
  await check('every pick has Like and Reply; Tail and Fade only while the server allows them', () => {
    const p = member(1).picks[0], open = api.pickActions({ ...p, reaction: 'tail', liked: true });
    assert.match(open, /aria-pressed="true"[^>]*data-a="pickLike"/); assert.match(open, /aria-pressed="true"[^>]*data-a="tail"/); assert.match(open, /aria-pressed="false"[^>]*data-a="fade"/);
    assert.match(open, /1 like</); assert.match(open, />Reply</);
    const shut = api.pickActions({ ...p, can_react: false }); assert.doesNotMatch(shut, /data-a="(tail|fade)"/); assert.match(shut, /2 tails · 1 fade/);
    const done = api.pickActions({ id: 1, status: 'won', likes_count: 0, comments_count: 2 }); assert.doesNotMatch(done, /tail|fade/i); assert.match(done, /data-a="pickLike"/); assert.match(done, /data-a="pickComments"/);
  });
  const now = () => new Date().toISOString(), today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
  const poll = (id) => ({ id, title: '<b>Who</b> wins?', username: 'fan1', comments_count: 1, vote_here: true });
  const trivia = { today: { name: 'NFL', slug: 'nfl' }, mine: null, scores: [{ username: 'fan2', correct: 8, total: 10, category: 'NFL', slug: 'nfl', author_persona: { key: 'x' } }] };
  await check('every pick line says when it was locked, and when it was graded once settled', () => {
    const ago = new Date(Date.now() - 5 * 864e5).toISOString(), html = (o) => api.pickLine({ ...member(1).picks[0], ...o });
    const open = html({ locked_at: now() }); assert.match(open, /Locked <time datetime="[^"]+Z" title="[^"]*\d{4}[^"]*">\d+:\d\d [AP]M<\/time>/); assert.doesNotMatch(open, /Graded/);
    const won = html({ status: 'won', locked_at: ago, graded_at: now() }); assert.match(won, /Locked <time[^>]*>[A-Z][a-z]{2} \d+, \d+:\d\d [AP]M<\/time>/); assert.match(won, /Graded <time[^>]*>\d+:\d\d [AP]M</);
    assert.match(html({ status: 'void', locked_at: ago, graded_at: now() }), /Voided <time/); assert.doesNotMatch(html({ status: 'open', graded_at: now() }), /Graded/);
    for (const o of [{}, { locked_at: 'x', graded_at: null, status: 'won' }]) assert.doesNotMatch(html(o), /<time|Locked|Graded|Invalid|1970/);
    assert.match(api.pickCard(member(1, { updated_at: now() })), /Updated <time[^>]*>[A-Z][a-z]{2} \d+, \d+:\d\d/); assert.doesNotMatch(api.pickCard(member(1)), /Updated/);
  });
  await check('polls show when they were asked and close, scores when they were posted', () => {
    const p = api.pollCard({ ...poll(5), created_at: '2026-12-01T18:00:00Z', closes_at: '2026-12-30T18:00:00Z' });
    assert.match(p, /Asked the community · <time datetime="2026-12-01T18:00:00.000Z"/); assert.match(p, /class="closes">Closes <time datetime="2026-12-30/);
    assert.doesNotMatch(api.pollCard({ ...poll(5), closes_at: null }), /Closes/);
    const t = api.triviaCard({ ...trivia, mine: { correct: 9, total: 10, category: 'NFL', at: now() }, scores: trivia.scores.map((s) => ({ ...s, at: now() })) });
    assert.strictEqual((t.match(/ · <time/g) || []).length, trivia.scores.length + 1);
  });
  await check('a quiet day leads with the new posts, then picks, polls and trivia, then older posts', async () => {
    box.reply = { items: [1, 2, 3, 4].map((i) => member(i, { day: today() })), more: false }; box.site = { polls: [poll(5), poll(6)], trivia };
    await Promise.all([api.loadPicks(1, false), api.loadSite(1, false)]);
    const rows = [{ id: 1, created_at: now() }, { id: 2, created_at: now(), author_persona: { key: 'x' } }, ...posts(6, 10).map((p) => ({ ...p, created_at: '2026-01-01' }))];
    const html = api.withPicks(rows, true), lead = html.slice(0, html.indexOf('[post 2]'));
    assert.ok(html.startsWith('[post 1]<article class="card pickday"')); assert.ok(html.indexOf('site-poll-5') > html.indexOf('class="card pickday"')); assert.strictEqual(cards(lead), 3); assert.strictEqual((lead.match(/sitecard/g) || []).length, 1); assert.strictEqual((html.match(/id="site-poll-5"/g) || []).length, 1);
    for (const p of rows) assert.strictEqual(html.split('[post ' + p.id + ']').length, 2);
  });
  await check('a busy day keeps posts first: one pick card per three posts and one poll or trivia card per six', async () => {
    await Promise.all([api.loadPicks(1, false), api.loadSite(1, false)]);
    const html = api.withPicks(posts(6).map((p) => ({ ...p, created_at: now() })), true);
    assert.ok(html.startsWith('[post 0][post 1][post 2]<article class="card pickday"')); assert.match(html, /\[post 4\]<article class="card sitecard" id="site-poll-5"/); assert.strictEqual(cards(html), 2); assert.strictEqual((html.match(/sitecard/g) || []).length, 1);
  });
  // REAL_CONTENT_FIRST_20261227
  await check('with no new post and no fresh pick, a member post still comes before any poll or trivia', async () => {
    box.reply = { items: [], more: false }; await Promise.all([api.loadPicks(1, false), api.loadSite(1, false)]);
    assert.ok(api.withPicks(posts(6).map((p) => ({ ...p, created_at: '2026-01-01' })), true).startsWith('[post 0][post 1][post 2][post 3][post 4]<article class="card sitecard" id="site-poll-5"'));
  });
  await check('All shows a graded day as one line with the plays closed, and only settled numbers', () => {
    const won = (id, status = 'won', league = 'NFL') => ({ id, text: 'Side ' + id, odds: -110, league, matchup: 'A at B', status, likes_count: 0, comments_count: 0 });
    const day = { user_id: 5, username: 'BetLegend', display_name: 'Bet Legend', day: '2026-12-20', entered: 5, open: 0, won: 4, lost: 1, push: 0, day_units: 3.2, league: 'NFL', picks: [won(1), won(2), won(3), won(4), won(5, 'lost')] };
    const html = api.pickCard(day), closed = html.slice(0, html.indexOf('<details>'));
    assert.match(closed, /@BetLegend went 4–1 \(<span class="up">\+3\.20u<\/span>\) on NFL<\/b> <small>Dec 20/); assert.doesNotMatch(closed, /<li /); assert.strictEqual((html.match(/<li /g) || []).length, 5); assert.match(html, /Show plays/);
    assert.doesNotMatch(api.pickCard({ ...day, league: null, picks: [won(1), won(2), won(3), won(4), won(5, 'lost', 'NBA')] }), / on N/);
    assert.match(api.pickCard({ ...day, day_units: null }), /went 4–1 on NFL</); assert.match(api.pickCard({ ...day, username: '<i>x' }), /@&#60;i&#62;x went/);
    const one = api.pickCard({ ...day, entered: 1, won: 1, lost: 0, picks: [won(1)] }); assert.doesNotMatch(one, /class="recap"/); assert.match(one, /<li /);
    const mix = api.pickCard({ ...day, entered: 6, open: 1 }); assert.doesNotMatch(mix, /class="recap"/);
    api.set({ view: 'results' }); assert.doesNotMatch(api.pickCard(day), /class="recap"/); api.set({ view: 'all' });
  });
  await check('hidden open picks are one line per member and day on Picks, a count only, and never on All', async () => {
    const lock = (i, picks = 8) => ({ user_id: i, username: 'sharpe' + i, display_name: 'S', day: today(), picks, sport: 'NFL', text: 'Chiefs -3', odds: -110 });
    for (const view of ['picks', 'all', 'following', 'results']) {
      api.set({ view }); box.reply = { items: [member(1), member(2), member(3)], more: false, locked: [lock(11), lock(12, 1), lock(13), lock(14), lock(15), lock(16)] }; await api.loadPicks(1, false);
      const html = api.picksList(api.queue(), true), lines = (html.match(/class="card lockline"/g) || []).length;
      if (view !== 'picks') { assert.strictEqual(lines, 0, view); continue; }
      assert.strictEqual(lines, 6); assert.strictEqual((html.match(/class="pickgroup lockgroup"/g) || []).length, 1); assert.match(html, /Show 2</);
      assert.match(html, /@sharpe11<\/b><\/a> locked 8 verified picks today <small>Details reveal once graded</); assert.match(html, /@sharpe12<\/b><\/a> locked 1 verified pick today/);
      assert.doesNotMatch(html, /Chiefs|Locked a pick/); assert.ok(html.indexOf('lockline') > html.indexOf('fan2')); assert.ok(html.indexOf('lockline') < html.indexOf('fan3'));
      assert.doesNotMatch(api.picksList(api.queue(), false), /lockline/);
    }
    api.set({ view: 'all' });
  });
  await check('poll and trivia cards are escaped, link to their own pages and label personas', () => {
    const html = api.pollCard(poll(5)); assert.doesNotMatch(html, /<b>Who/); assert.match(html, /href="\/root-zoo\/\?board=polls&poll=5"/); assert.match(html, /data-a="pollComments"/);
    const t = api.triviaCard(trivia); assert.match(t, /href="\/root-zoo\/\?board=trivia&#38;play=nfl"/); assert.match(t, /8\/10/); assert.match(t, /Beat it/); assert.match(t, /who persona/);
    assert.strictEqual((t.match(/<article/g) || []).length, 1);
  });
  await check('the Picks tab loads every member, and a failure there is reported', async () => {
    api.set({ view: 'picks' }); box.calls.length = 0; box.reply = { items: [], more: false }; await api.loadPicks(1, false); assert.match(box.calls[0], /view=all&mode=open/);
    box.reply = new Error('down'); await assert.rejects(api.loadPicks(1, false)); api.set({ view: 'results' }); await assert.rejects(api.loadPicks(1, false)); api.set({ view: 'all' });
  });
  // ROOT_ZOO_TABS_20261224
  const mixed = () => [member(1, { picks: [{ ...member(1).picks[0], id: 11 }, { ...member(1).picks[1], id: 12, status: 'won', can_react: false }] }), member(2, { open: 0, picks: [{ id: 21, text: 'Under 5', status: 'lost', tails: 3, fades: 1, likes_count: 0, comments_count: 0 }] }), member(3, { won: 0, lost: 0, push: 0, picks: [{ ...member(3).picks[0], id: 31 }] })];
  await check('the five tabs are All, Posts, Picks, Results, Following, with My Teams and Trending in the menu', () => {
    assert.match(zoo, /^const tabs=\{all:'All',posts:'Posts',picks:'Picks',results:'Results',following:'Following'\};$/m);
    assert.match(zoo, /const feeds=\{\.\.\.tabs,teams:'My Teams',trending:'Trending'\}/); assert.doesNotMatch(zoo, /params\.set\('view','all'\)/);
  });
  await check('Picks and Following ask for open picks and show no graded card, even from an older server', async () => {
    for (const view of ['picks', 'following']) {
      api.set({ view }); box.calls.length = 0; box.reply = { items: mixed(), more: false }; await api.loadPicks(1, false);
      assert.match(box.calls[0], new RegExp('view=' + (view === 'following' ? 'following' : 'all') + '&mode=open'));
      const q = api.queue(); assert.deepStrictEqual([...q].map((c) => c.user_id), [1, 3]); const html = q.map(api.pickCard).join('');
      assert.doesNotMatch(html, /class="st (won|lost|push|rec)"/); assert.match(html, /data-a="tail"/);
    }
  });
  await check('Results asks for graded picks and shows no open pick, Tail or Fade', async () => {
    api.set({ view: 'results' }); box.calls.length = 0; box.reply = { items: mixed(), more: true }; await api.loadPicks(1, false);
    assert.match(box.calls[0], /view=all&mode=results/); const q = api.queue(); assert.deepStrictEqual([...q].map((c) => c.user_id), [1, 2]);
    const html = q.map(api.pickCard).join(''); assert.doesNotMatch(html, /class="st open"|data-a="(tail|fade)"|\d tails/); assert.match(html, /class="st rec">3–1–1</); assert.match(html, /data-a="pickLike"/); assert.match(html, /data-a="pickComments"/);
  });
  await check('Posts asks for no pick at all, only polls from members', async () => {
    api.set({ view: 'posts' }); box.calls.length = 0; box.site = { polls: [poll(5)], trivia: null }; await api.loadPicks(1, false); await api.loadSite(1, false);
    assert.deepStrictEqual([...box.calls], ['/root-zoo/site-activity?view=posts']); const html = api.withPicks(posts(6), true) + api.pickGroup(); assert.strictEqual(cards(html), 0); assert.match(html, /site-poll-5/); api.set({ view: 'all' });
  });
  await check('All asks for open and graded picks together and leaves out voided ones', async () => {
    api.set({ view: 'all' }); box.calls.length = 0; box.site = { polls: [], trivia: null };
    box.reply = { items: [member(2, { day: today(), entered: 1, open: 0, won: 0, lost: 1, push: 0, picks: [{ id: 21, text: 'Under 5', status: 'lost' }] }), member(3, { day: today(), entered: 1, open: 0, won: 0, lost: 0, push: 0, picks: [{ id: 31, text: 'Over 9', status: 'void' }] })], more: false };
    await Promise.all([api.loadPicks(1, false), api.loadSite(1, false)]); assert.ok(box.calls.some((u) => /view=all&mode=all/.test(u)));
    const html = api.withPicks(posts(3), true) + api.pickGroup(); assert.strictEqual(cards(html), 1); assert.match(html, /Under 5/); assert.doesNotMatch(html, /Over 9/);
  });

  await check('Top results shows at most four days with a way to Results, and nothing when empty or failed', async () => {
    box.els = { '#right': { childElementCount: 1 } }; const day = (i) => ({ user_id: i, username: 'fan' + i, display_name: '<b>Fan', day: today(), won: 20, lost: 13, push: 0 });
    box.reply = null; await api.loadTop(1); assert.strictEqual(api.topCard(), '');
    box.reply = { items: [1, 2, 3, 4, 5].map(day) }; await api.loadTop(99); assert.strictEqual(api.topCard(), ''); await api.loadTop(1); assert.strictEqual(api.sides(), 1);
    const html = api.topCard(); assert.strictEqual((html.match(/<a /g) || []).length, 4); assert.match(html, /<strong>20-13<\/strong> today/); assert.match(html, /data-a="view"[^>]*data-v="results"/); assert.doesNotMatch(html, /<b><b>/);
    box.reply = { items: [] }; await api.loadTop(1); assert.strictEqual(api.topCard(), '');
  });
  // ROOT_ZOO_FLAIR_20261224
  await check('net units lead the record: plus, minus, zero, and left out when the server sends none', () => {
    const r = (net_units) => api.verified({ won: 27, lost: 12, push: 3, net_units });
    assert.match(r(30.46), /<b class="net up">\+30\.46u<\/b> · 27–12–3</); assert.match(r(-5.2), /<b class="net down">−5\.20u<\/b> · 27–12–3</); assert.match(r(0), /<b class="net ">0\.00u</); assert.match(r(1204.5), /\+1,204\.50u/);
    for (const x of [undefined, null, '<b>', NaN]) assert.doesNotMatch(r(x), /class="net/);
  });
  await check('team flair opens that team, is escaped, sits outside the profile link and is left out when there is none', () => {
    const html = api.pickCard(member(1, { favorite_team: '<i>"Wolves', favorite_team_known: true })); assert.match(html, /class="fan"><button [^>]*data-a="team"/); assert.doesNotMatch(html, /<i>/); assert.ok(html.indexOf('</a>') < html.indexOf('class="fan"'));
    assert.strictEqual(api.flair({ favorite_team: null }), ''); assert.doesNotMatch(api.pickCard(member(1)), /class="fan"/); assert.match(zoo.slice(zoo.indexOf('function card(p)'), zoo.indexOf('function card(p)') + 900), /\$\{flair\(p,\(x=>x&&x\+helpBtn\)\(recordPill\(p\)\)\+streakPill\(p\)\)\}<\/div>/);
  });
  // ROOT_ZOO_PUBLIC_20261224
  await check('a team a member typed in themselves is a plain badge that opens nothing', () => {
    for (const known of [false, undefined, null, 'yes']) {
      const html = api.flair({ favorite_team: '<i>Any team that wins', favorite_team_known: known });
      assert.match(html, /<span class="flair static"/); assert.match(html, /Any team that wins/); assert.doesNotMatch(html, /<button|data-a=|<a |<i>/);
    }
  });
  await check('a visitor sees Tail and Fade on open picks before the game only, never as chosen', () => {
    const p = { id: 9, status: 'open', tails: 2, fades: 1, likes_count: 1, comments_count: 0, liked: false, reaction: null, can_react: false, started: false };
    assert.doesNotMatch(api.pickActions(p), /data-a="tail"/);
    api.visit(true);
    try {
      assert.match(api.pickActions(p), /data-a="tail"/); assert.match(api.pickActions(p), /data-a="fade"/); assert.doesNotMatch(api.pickActions(p), /aria-pressed="true"/);
      assert.doesNotMatch(api.pickActions({ ...p, started: true }), /data-a="tail"/); assert.doesNotMatch(api.pickActions({ ...p, status: 'won' }), /data-a="tail"/);
    } finally { api.visit(false); }
  });
  await check('a visitor can only read: every other button asks them to join, and both links come back here', () => {
    const allowed = [...zoo.match(/^const openToAll=new Set\(\[(.*)\]\);$/m)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
    assert.deepStrictEqual(allowed, ['pickemMore', 'call', 'quickPick', 'quickRetry', 'home', 'view', 'team', 'game', 'streaks', 'streakPick', 'pickemView', 'pickemWindow', 'clubs', 'room', 'hubLeague', 'comments', 'pollComments', 'play', 'share', 'sharePoll', 'receipt', 'scoreReceipt', 'saveReceipt', 'copyReceipt', 'copyReceiptLink', 'streakCard', 'more', 'next', 'fresh', 'retry', 'customize', 'menu', 'cardDo', 'undoCtrl', 'explain', 'explainEnd', 'gamesAll', 'prefTab', 'prefMode', 'prefSport', 'prefResetAsk', 'prefResetNo', 'prefReset', 'unrule']);
    const gate = zoo.indexOf("if(visiting&&(!openToAll.has(a)||a==='view'&&memberOnly.includes(v)))return ask(a);");
    assert.ok(gate > 0 && gate < zoo.indexOf("case 'account':return dialog"), 'the check runs before any action');
    assert.match(zoo, /const memberOnly=\['following','teams','saved','drafts'\];/);
    const links = (shared) => vm.runInNewContext(`const onBoard=()=>false,game='',team='',view='all',roomInUrl=()=>'',boardInUrl=()=>false,teamInUrl=()=>'',shared=${JSON.stringify(shared)},wonPick="",simDraft="";${line('comeBack')}${line('loginUrl')}const cameFrom=()=>'';${line('joinUrl')}[loginUrl(),joinUrl()]`, { encodeURIComponent });
    assert.deepStrictEqual([...links('')], ['/login/?next=%2Froot-zoo%2F', '/register/?return=%2Froot-zoo%2F']);
    assert.deepStrictEqual([...links('77')], ['/login/?next=%2Froot-zoo%2F%3Fpost%3D77', '/register/?return=%2Froot-zoo%2F%3Fpost%3D77']);
  });
  await check('the visitor menus hold nothing personal and offer the four pillars with Join in the middle', () => {
    const block = zoo.slice(zoo.indexOf('function visitorChrome(){'), zoo.indexOf('async function loadGroups(){'));
    assert.ok(block.length > 500); assert.doesNotMatch(block, /viewer|following|saved|drafts|My |Dashboard|btn\('write'/);
    assert.match(block, /\$\('#side'\)\.innerHTML=pillarNav\(\);/); assert.match(block, /\$\('#dock'\)\.innerHTML=dockNav\(`<a class="gold" href="\$\{joinUrl\(\)\}">[^`]*Join<\/a>`\);/);
    assert.match(zoo, /^const dockNav=middle=>pillarBtn\('clubhouse'\)\+pillarBtn\('contests'\)\+middle\+pillarBtn\('clubs'\)\+pillarBtn\('locker'\);/m);
  });
  await check('the reply button opens and folds in place, and focuses the reply box inside the tap', () => {
    const classes = new Set(), attrs = {}; let asked = 0, focused = 0, painted = false; const p = { id: 7 };
    const host = { classList: { toggle: (c, on) => { on ? classes.add(c) : classes.delete(c); } }, hasAttribute: () => true, querySelector: (q) => { assert.strictEqual(q, 'form[data-ic-parent=""] .ic-input'); return painted ? { focus() { assert.ok(classes.has('shown')); focused++; } } : null; } };
    box.els = { '#cs-pick-7': host, '#pacts-7 [data-a=pickComments]': { setAttribute: (k, v) => { attrs[k] = v; } } };
    box.window.toggleComments = (id, kind) => { asked++; assert.strictEqual(kind, 'pick'); assert.ok(classes.has('shown')); };
    for (let i = 1; i <= 7; i++) { painted = i > 1; api.pickTalk(p); assert.strictEqual(classes.has('shown'), i % 2 === 1, 'click ' + i); assert.strictEqual(p.talk, i % 2 === 1); assert.strictEqual(attrs['aria-expanded'], String(i % 2 === 1)); }
    assert.strictEqual(asked, 1); assert.strictEqual(focused, 3);
    api.pickTalk(p, true); assert.ok(classes.has('shown')); assert.match(api.pickActions(p), /aria-expanded="true"/);
    assert.match(api.pickActions({ id: 8 }), /aria-expanded="false"/);
  });
  await check('Beat it only above the viewer, Match it only for a perfect score they have not reached', () => {
    const s = (correct, total = 10) => ({ correct, total });
    assert.strictEqual(api.dare(s(8), s(7)), 'Beat it'); assert.strictEqual(api.dare(s(8), null), 'Beat it'); assert.strictEqual(api.dare(s(10), s(9)), 'Match it');
    assert.strictEqual(api.dare(s(8), s(9)), 'Play'); assert.strictEqual(api.dare(s(8), s(8)), 'Play'); assert.strictEqual(api.dare(s(10), s(10)), 'Play'); assert.strictEqual(api.dare(s(4, 5), s(7)), 'Beat it');
  });
  await check('poll replies show display names and labels, escaped', async () => {
    const host = {}; box.els = { '#site-talk-5': host };
    box.reply = { comments: [{ username: 'dana_b', display_name: 'Dana <b>', content: '<i>hi</i>', created_at: new Date(Date.now() - 2 * 36e5).toISOString() }, { username: 'robo', display_name: 'Robo', author_persona: { key: 'x' }, content: 'yo' }], pagination: { total: 2 } };
    await api.pollTalk(5); assert.match(host.innerHTML, /<b>Dana &#60;b&#62;<\/b>/); assert.match(host.innerHTML, /<b>Robo<\/b><\/a><span class="who persona">/); assert.doesNotMatch(host.innerHTML, /<i>|<b>dana_b/);
    assert.match(host.innerHTML, /<\/a> <time datetime=[^>]*>2h<\/time><p>/); assert.strictEqual((host.innerHTML.match(/<time/g) || []).length, 1);
  });
  await check('the thumb bar is the four pillars with Post in the middle, Saved sits in My Locker, and no Blogs', () => {
    assert.match(zoo, /^ \$\('#dock'\)\.innerHTML=dockNav\(btn\('write','Post','plus','text','gold'\)\);/m);
    assert.match(zoo, /locker:\(\)=>tab\('board','locker','My Profile'.*'view','saved','Saved'.*'view','drafts','Drafts'/); assert.doesNotMatch(zoo, /btn\('view','[^']*','[^']*','blogs'/);
  });
  await check('long titles are cut at a word', () => {
    assert.strictEqual(api.shorten('Who has the best home crowd in football right now', 20), 'Who has the best…'); assert.strictEqual(api.shorten('Short', 20), 'Short'); assert.strictEqual(api.shorten('x'.repeat(30), 20), 'x'.repeat(20) + '…');
  });
  await check('every pick line has a receipt button tied to its own card, for members and visitors', () => {
    const c = member(6); let html = api.pickCard(c);
    assert.strictEqual((html.match(/data-a="receipt"/g) || []).length, 5); assert.strictEqual(api.owner(603), c);
    api.visit(true); html = api.pickCard(member(7, { picks: member(7).picks.map((p) => ({ ...p, status: 'won', can_react: false })) })); api.visit(false);
    assert.strictEqual((html.match(/data-a="receipt"/g) || []).length, 5);
  });
  await check('Share score shows only with a score today', () => {
    const t = { today: { slug: 'nfl', name: 'NFL' }, scores: [], mine: null };
    assert.doesNotMatch(api.triviaCard(t), /scoreReceipt/); assert.strictEqual(api.score(), null);
    assert.match(api.triviaCard({ ...t, mine: { correct: 8, total: 10, category: 'NFL' } }), /data-a="scoreReceipt"/); assert.strictEqual(api.score().correct, 8);
  });
  await check('the Pro card shows counts, escapes its league and is absent when the server says so', () => {
    api.tease(null); assert.strictEqual(api.proCard(), ''); api.tease({ show: false }); assert.strictEqual(api.proCard(), '');
    api.tease({ show: true, consensus: { league: 'NFL', handicappers: 3, today: true, team: 'SECRET', line: 'SECRET' }, monitored: 5449 });
    let html = api.proCard(); assert.match(html, /3 profitable handicappers agree on 1 NFL side today/); assert.match(html, /5,449 monitored handicappers · Independent game simulators/); assert.match(html, /href="\/pro\/picks\/">Unlock TMR Pro/); assert.doesNotMatch(html, /SECRET/);
    api.tease({ show: true, consensus: { league: '<img>', handicappers: 2, today: false }, monitored: null }); html = api.proCard(); assert.doesNotMatch(html, /<img>|today|null/);
    api.tease({ show: true, consensus: null, monitored: 5449 }); html = api.proCard(); assert.doesNotMatch(html, /Consensus|class="locked"/); assert.match(html, /5,449 monitored/); api.tease(null);
  });
  // ROOT_ZOO_STEP11_20261224
  const kit = {};
  for (const f of ['tmr-team-logo-catalog.js', 'tmr-team-logo.js']) new Function('window', fs.readFileSync(path.join(__dirname, '..', 'static', 'js', f), 'utf8'))(kit);
  await check('team logos: all four leagues, letters or a shield when there is none, and nothing unescaped', () => {
    box.window.TMRTeamLogo = kit.TMRTeamLogo; box.window.TMRTeamLogoCatalog = kit.TMRTeamLogoCatalog;
    for (const [t, l] of [['Denver Broncos', 'nfl'], ['Los Angeles Lakers', 'nba'], ['Boston Bruins', 'nhl'], ['New York Yankees', 'mlb']]) assert.match(api.mark(t), new RegExp('class="tlogo has".*<img loading="lazy"[^>]*alt=""[^>]*src="https://a\\.espncdn\\.com/[^"]*' + l));
    for (const t of ['Springfield Isotopes', '', null, undefined, '<img src=x onerror=alert(1)>']) { const h = api.mark(t); assert.doesNotMatch(h, /<img|onerror/, String(t)); assert.match(h, /class="alt"/); }
    const b = api.teamBtn('"><script>x</script>'); assert.doesNotMatch(b, /<script|"">/);
    box.window.TMRTeamLogo = { urlLight: () => 'https://x/"onload="y', initials: () => '<b>' }; const odd = api.mark('A'); assert.doesNotMatch(odd, /"onload|<b>/);
    box.window.TMRTeamLogo = { urlLight() { throw new Error('x'); }, initials: () => 'AB' }; assert.match(api.mark('A B'), />AB</);
    box.window.TMRTeamLogo = undefined; assert.match(api.mark('Denver Broncos'), /class="alt"/);
  });
  await check('a logo that fails to load is taken away and its fallback shows', () => {
    let gone = 0; const cls = []; const img = { matches: (q) => q === '.tlogo img', parentNode: { classList: { remove: (c) => cls.push(c) } }, remove() { gone++; } };
    box.heard.error({ target: img }); assert.strictEqual(gone, 1); assert.deepStrictEqual(cls, ['has']);
    box.heard.error({ target: { matches: () => false } }); box.heard.error({ target: {} }); assert.strictEqual(gone, 1);
  });
  await check('a pick shows its team, a total shows both, and the league is a pill', () => {
    box.window.TMRTeamLogo = kit.TMRTeamLogo; const base = { id: 7, league: 'NFL', matchup: 'Denver Broncos at Kansas City Chiefs', status: 'open' };
    const logos = (h) => (h.match(/class="tlogo/g) || []).length;
    assert.strictEqual(logos(api.pickLine({ ...base, text: 'Denver Broncos +3.5' })), 1); assert.strictEqual(logos(api.pickLine({ ...base, text: 'Over 47.5' })), 2);
    assert.strictEqual(logos(api.pickLine({ ...base, text: 'Over 47.5', matchup: '' })), 0);
    for (const l of ['NFL', 'NBA', 'NHL', 'MLB', 'NCAAF', 'NCAAB']) assert.ok(api.pickLine({ ...base, text: 'x', league: l }).includes('class="sport ' + l.toLowerCase() + '">' + l + '<'));
    assert.match(api.sportPill('<b>'), /sport other">&#60;/); assert.strictEqual(api.sportPill(''), '');
  });
  await check('no button shows a zero, and every count from one up is shown', () => {
    const zero = { id: 1, status: 'open', can_react: true, tails: 0, fades: 0, likes_count: 0, comments_count: 0 }, names = (h) => [...h.matchAll(/>([^<>]+)<\/button>/g)].map((m) => m[1]);
    assert.deepStrictEqual(names(api.pickActions(zero)), ['Like', 'Reply', 'Tail', 'Fade', 'Receipt']);
    assert.deepStrictEqual(names(api.pickActions({ ...zero, tails: 4, fades: 1, likes_count: 3, comments_count: 2 })), ['3 likes', '2 replies', 'Tail 4', 'Fade 1', 'Receipt']);
    assert.match(api.pickActions({ ...zero, can_react: false, tails: 2 }), /class="tf">2 tails</);
    assert.strictEqual(api.likes('0'), 'Like'); assert.strictEqual(api.likes('1'), '1 like'); assert.strictEqual(api.replies(1), '1 reply');
    assert.match(api.pollCard({ ...poll(5), comments_count: 0 }), />Reply</); assert.doesNotMatch(zoo, /\+' likes'|' replies'\)/);
  });
  await check('trivia with no scores yet is an invitation', () => {
    const t = api.triviaCard({ today: { slug: 'nfl', name: 'NFL' }, mine: null, scores: [] }); assert.ok(t.includes('Today’s NFL Trivia is live. Set the score to beat!')); assert.doesNotMatch(t, /Nobody has posted/);
    assert.ok(api.triviaCard({ today: { slug: 'x', name: 'NBA Trivia' }, mine: null, scores: [] }).includes('Today’s NBA Trivia is live'));
  });
  await check('Active discussions gives its place to the featured poll while nobody has replied', () => {
    const right = { innerHTML: '', prepend() {} }; box.els = { '#right': right }; const q = { ...poll(9), title: 'NFL Fantasy Poll: <3 games', questions: 6, author_is_official_bot: true };
    api.hold([{ id: 1, comments_count: 0, title: 'x' }]); api.lead(q); api.realSidebar();
    assert.doesNotMatch(right.innerHTML, /Active discussions|Start the conversation/); assert.match(right.innerHTML, /Featured Fantasy Poll/); assert.match(right.innerHTML, /href="\/root-zoo\/\?board=polls&poll=9">Make your picks/); assert.doesNotMatch(right.innerHTML, /<3/);
    api.lead(null); api.realSidebar(); assert.match(right.innerHTML, /href="\/root-zoo\/\?board=polls&make=fantasy"/);
    api.lead(undefined); api.realSidebar(); assert.doesNotMatch(right.innerHTML, /Featured|Active discussions/);
    api.hold([{ id: 1, comments_count: 2, title: 'Talk' }]); api.lead(q); api.realSidebar(); assert.match(right.innerHTML, /Active discussions/); assert.doesNotMatch(right.innerHTML, /Featured/); api.hold([]);
  });
  await check('with polls switched on, the first poll is the official Fantasy Poll, after five posts, only on All, and Posts carries none', async () => {
    const fan = { ...poll(1), title: 'Fan Fantasy Poll', author_is_official_bot: false }, own = { ...poll(2), title: 'NFL Fantasy Poll', author_is_official_bot: true };
    assert.strictEqual(api.leadPoll([poll(3), fan, own]).id, 2); assert.strictEqual(api.leadPoll([poll(3), fan]).id, 1); assert.strictEqual(api.leadPoll([]), null);
    box.site = { polls: [poll(3), fan, own], trivia: null }; api.set({ view: 'all' }); api.prefer({ polls: false }); await api.loadSite(1, false); assert.doesNotMatch(api.withPicks(posts(6), true), /sitecard/); api.prefer({}); box.reply = { items: [], more: false }; await api.loadPicks(1, false); await api.loadSite(1, false); assert.ok(api.withPicks(posts(6), true).startsWith('[post 0][post 1][post 2][post 3][post 4]<article class="card sitecard" id="site-poll-2"'));
    for (const other of [{ view: 'posts' }, { view: 'following' }]) { api.set(other); await api.loadSite(1, false); assert.ok(!api.withPicks(posts(6), true).includes('id="site-poll-2"')); }
    api.set({ view: 'all' }); box.site = { polls: [], trivia: null }; await api.loadSite(1, false);
    const talk = { id: 77, author_is_official_bot: true, title: 'NFL game day thread: A at B' }; assert.ok(api.withPicks([{ id: 1 }, talk], true).startsWith('[post 1]')); api.prefer({}); assert.ok(api.withPicks([{ id: 1 }, talk], true).startsWith('[post 1]')); api.prefer({ polls: true });
  });
  await check('Top results puts units first and leaves them out when the server sends none', async () => {
    box.els = { '#right': { childElementCount: 0 } }; const d = (net_units) => ({ user_id: 1, username: 'a', display_name: 'A', day: today(), won: 4, lost: 0, push: 0, net_units });
    box.reply = { items: [d(6.4), d(null), d(-2)] }; await api.loadTop(1); const h = api.topCard();
    assert.match(h, /<span class="up">\+6\.40u<\/span> · 4-0<\/strong> today/); assert.strictEqual((h.match(/<strong>4-0</g) || []).length, 1); assert.match(h, /<span class="down">−2\.00u<\/span> · 4-0</); assert.doesNotMatch(h, /-2|nullu|stake/);
  });
  await check('the tighter desktop chrome keeps every other way in', () => {
    const own = span('function chrome(){', 'function visitorChrome(){'); assert.doesNotMatch(own, /Make Picks|My Dashboard/);
    const css = fs.readFileSync(path.join(__dirname, '..', 'root-zoo', 'zoo.css'), 'utf8'); assert.match(css, /@media\(min-width:900px\)\{body:not\(\.visiting\) \.top \.tools #account\{display:none\}\}/);
    assert.match(zoo, /part\('Blocked members'/); // Packet 32: the list lives in Customize, under Manage
  });
  // ROOT_ZOO_POLISH_20261225
  const bars = (who, o) => {
    const els = {}, at = (q) => els[q] ||= { innerHTML: '', setAttribute() {}, replaceChildren() {} };
    const bar = { view: 'all', team: '', query: '', clubs: [{ team: 'Chicago Bears', joined: false }], ...o }, sandbox = { at, bar };
    vm.runInNewContext(`const safe=v=>String(v??''),icon=()=>'',icons=()=>{},profile=u=>'/profile/'+u+'/',teamBtn=()=>'',myTeams=()=>[],joinUrl=()=>'/register/',loginUrl=()=>'/login/',$=at;const addEventListener=()=>{},MutationObserver=class{observe(){}},stream={};const popup={addEventListener(){},querySelector(){return null}};let game='',gameInfo=null,games=[];const inRoom=()=>false,pickemNav=()=>'',pickemPill=()=>'',onBoard=()=>false,pickemTab='today',clubsTab='teams',CLUB_TABS={teams:'My Teams',hubs:'Fan Hubs',rooms:'Game Rooms'};let viewer=${who === 'member' ? "{id:1,username:'dana'}" : 'null'},visiting=${who === 'visitor'},{view,team,query,clubs}=bar,hubs=bar.hubs||null,room=bar.room||'all',hubLeague='All';const document={addEventListener(){}},count=(n,o)=>n+' '+o,shown=n=>n,mark=()=>'',sportPill=l=>l||'',shortTeam=n=>n.split(' ').pop();window={api:{baseUrl:'https://api.test'}};
      ${line('btn')}\n${line('tabs')}\n${line('feeds')}\n${line('names')}\n${line('joinLinks')}\n${span('function avatar(', '// ROOT_ZOO_WELCOME')}\n${span('// CUSTOMIZE_20261226', 'async function loadGroups(){')}\nchrome();this.avatar=avatar;this.unset=()=>{window.api.baseUrl=''}`, sandbox);
    return { bar: sandbox, html: (q) => at(q).innerHTML, all: Object.values(els).map((e) => e.innerHTML).join('\n') };
  };
  await check('signed out: one Log In per screen size, one Join in the page, one Join in the thumb bar, no Blogs', () => {
    const b = bars('visitor'); assert.strictEqual((b.all.match(/Log In/g) || []).length, 2); assert.match(b.html('#compose'), /class="card welcome"[\s\S]*Join Free[\s\S]*Log In/);
    assert.doesNotMatch(b.html('#side'), /login|register|Join|Blogs/); assert.match(b.html('#dock'), /register[\s\S]*Join/); assert.match(b.html('#account'), /Log In/); assert.ok(fs.readFileSync(path.join(__dirname, '..', 'root-zoo', 'zoo.css'), 'utf8').includes('@media(min-width:651px){.visiting .top .tools #account{display:none}}'), 'the second Log In shows only on phones, where the banner has none');
  });
  await check('the signed out banner leads with the verified record, and the trust card closes the right rail for everyone', () => {
    const h = bars('visitor').html('#compose'); assert.match(h, /<h2>The Only Sports Feed Where Nobody Can Fake Their Record<\/h2><p>Every pick shows the member’s full verified record right beside it: locked before the game, graded automatically, no deleted losses\./); assert.match(h, /No betting needed/);
    assert.doesNotMatch(bars('member').html('#compose'), /Nobody Can Fake/);
    const card = vm.runInNewContext(`const icon=n=>'<i data-lucide="'+n+'"></i>';${line('trustCard')};trustCard()`);
    assert.match(card, /Why The Root Zoo\?/); assert.strictEqual((card.match(/data-lucide="check"/g) || []).length, 4);
    for (const t of ['Full verified record shown on every pick', 'Locked before kickoff, never edited', 'Graded automatically, zero deleted losses', 'No betting needed to post, vote or play']) assert.ok(card.includes(`<span>${t}</span>`), t);
    assert.match(span('function sidebar(){', 'const streamUrl='), /TMR Activity<\/a><\/section>\$\{trustCard\(\)\}`;/);
  });
  await check('members keep every other room in the rail and the Blog option in the composer', () => {
    const b = bars('member'); for (const t of ['Clubhouse', 'Contests', 'Team Clubs', 'My Locker', 'My teams', 'Edit favorites', 'Create post']) assert.ok(b.html('#side').includes(t), t); // FOUR_PILLARS_20261228
    assert.match(zoo, /href="\/forum\/">\$\{icon\('messages-square'\)\}Forums/); assert.doesNotMatch(b.html('#side'), /Blogs/); assert.match(b.html('#side'), /data-v="locker"/); assert.match(zoo, /btn\('view','Saved posts','bookmark','saved'/); assert.match(b.html('#compose'), /data-v="blog"[^>]*>Blog</);
    assert.match(zoo, /blogs:'Member blogs'/);
  });
  await check('the tab bar shows on the main tabs and is gone in every room with its own heading', () => {
    for (const who of ['visitor', 'member']) {
      for (const view of ['all', 'posts', 'picks', 'results']) { const h = bars(who, { view }).html('#compose'); assert.strictEqual((h.match(/class="subrow"/g) || []).length, 1, view); assert.strictEqual((h.match(/class="subnav"/g) || []).length, 1, view); assert.strictEqual((h.match(/aria-current="page"/g) || []).length, 1, view); assert.doesNotMatch(h, /class="views"/); assert.doesNotMatch(h, /spread filter/); }
      for (const o of [{ view: 'trending' }, { view: 'blogs' }, { view: 'saved' }, { view: 'drafts' }, { view: 'teams' }]) { const h = bars(who, o).html('#compose'); assert.doesNotMatch(h, /class="views"|<div class="card"><\/div>/, JSON.stringify(o)); assert.match(h, ['blogs', 'teams'].includes(o.view) ? /spread filter"><h2>[^<]+/ : /class="subnav"[\s\S]*aria-current="page"[^>]*>(Debates|Saved|Drafts)</, JSON.stringify(o)); } // the lit tab is the heading
      assert.match(bars(who, { query: 'eagles' }).html('#compose'), /class="subnav"/);
    }
  });
  await check('no img is ever written without an address', () => {
    const b = bars('member'); assert.match(b.bar.avatar('dana'), /<img [^>]*src="https:\/\/api\.test\/users\/dana\/avatar/);
    for (const u of ['', null, undefined]) assert.doesNotMatch(b.bar.avatar(u), /<img/); b.bar.unset(); assert.doesNotMatch(b.bar.avatar('dana'), /<img/);
    assert.doesNotMatch(api.mark(''), /<img/); assert.doesNotMatch(zoo + fs.readFileSync(path.join(__dirname, '..', 'root-zoo', 'index.html'), 'utf8'), /<img[^>]*src=(""|'')/);
  });
  await check('the Top results card asks once, links to Results, escapes names and hides when empty', async () => {
    const d = (i) => ({ user_id: i, username: 'fan' + i, display_name: '<i>Fan', day: today(), won: 3, lost: 0, push: 0, net_units: 11.85 }); box.reply = { items: [1, 2, 3, 4, 5].map(d) }; box.calls.length = 0; await api.loadTop(1);
    assert.deepStrictEqual([...box.calls], ['/root-zoo/top-results']); const h = api.topCard(); assert.ok((h.match(/<a href="\/profile\/fan/g) || []).length >= 4);
    assert.match(h, /data-v="results"/); assert.match(h, /\+11\.85u/); assert.doesNotMatch(h, /<i>Fan/);
    box.reply = { items: [] }; await api.loadTop(1); assert.strictEqual(api.topCard(), '');
    const css = fs.readFileSync(path.join(__dirname, '..', 'root-zoo', 'zoo.css'), 'utf8'); assert.doesNotMatch(css, /topstrip/);
    assert.match(css, /\.head time\{white-space:nowrap\}/); assert.match(css, /\.pacts\{flex-wrap:nowrap/);
  });
  console.log(n + ' passed');
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
