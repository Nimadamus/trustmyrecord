/**
 * TEAM_HUBS_20261225 / INLINE_REPLIES_20261225 -- team rooms, the directory, reply previews and the reply box.
 * No network: the shipped pages' own code runs in jsdom or a vm.
 *
 *   node tests/root-zoo-team-hubs-test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { JSDOM } = require('jsdom');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const zoo = read('root-zoo/zoo.js'), css = read('root-zoo/zoo.css'), kit = read('static/js/feed-comments.js');
const line = (name) => { const m = zoo.match(new RegExp('^const ' + name + '=.*$', 'm')); assert.ok(m, name); return m[0]; };
const span = (a, b) => { const x = zoo.indexOf(a), y = zoo.indexOf(b, x); assert.ok(x >= 0 && y > x, a); return zoo.slice(x, y); };
const wait = () => new Promise((r) => setTimeout(r, 15));
const hub = (team, league, o = {}) => ({ team, label: team, league, slug: 'x', members: 0, joined: false, posts: 0, recent_posts: 0, picks: 0, results: 0, activity: 0, ...o });
const HUBS = [hub('Kansas City Chiefs', 'NFL', { members: 3, posts: 9, picks: 2, results: 4, activity: 8 }), hub('Los Angeles Lakers', 'NBA', { joined: true, members: 1 }), hub('Oakland Athletics', 'MLB', { label: 'Athletics' }), hub('Boston Bruins', 'NHL'), hub('<b>Fans', null)];

// The page: hub header, directory, cards, picks and the feed loader, exactly as shipped.
function page({ visiting = false } = {}) {
  const dom = new JSDOM('<div id="compose"></div><div id="right"></div><div id="stream"></div><dialog id="popup"></dialog>', { runScripts: 'outside-only', url: 'https://trustmyrecord.com/root-zoo/' });
  const w = dom.window; w.calls = []; w.replies = {}; w.asked = [];
  w.HTMLElement.prototype.scrollIntoView = () => {}; w.scrollTo = () => {}; w.CSS = { escape: (s) => s };
  w.eval(read('static/js/tmr-team-logo-catalog.js')); w.eval(read('static/js/tmr-team-logo.js'));
  w.eval(`(()=>{
   const $=q=>document.querySelector(q),stream=$('#stream'),popup=$('#popup'),safe=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),icon=()=>'',icons=()=>{},here=()=>true;
   ${line('btn')}\n${line('shorten')}\n${line('count')}\n${span('// An action nobody has used yet','const profile=')}\n${span('// ROOT_ZOO_FEATURED_POLL_20261224','const streamUrl=').replace('function sidebar(){','function oldSidebar(){')}
   ${line('inRoom')}\n${line('kind')}\n${line('pickTab')}\n${zoo.includes('const RENAMED=') && !span('// An action nobody has used yet','const profile=').includes('const RENAMED=') ? line('RENAMED') : ''}
   /* Packet 32: the card menu and its rules are covered by pro-packet32-client.py; here nothing is hidden. */ const tagged=()=>'',dots=()=>'',helpBtn='',dayKey=c=>'day:'+c.user_id,postType=()=>'posts',gone=()=>false,postGone=()=>false,dayGone=()=>false,less=()=>false,lessSport=()=>false,ctrl={on:true,hidden:[],types:[],fewer:[],sports:[],muted:[]},closeMenu=()=>{},sweep=()=>{},quietReplies=()=>{};const stepped=new Set();let feedAsOf=0,picksAsOf=0,saving=0,prefLine;
   const onBoard=()=>false,trivia={playing:()=>false},subNav=()=>'',CLUB_TABS={teams:'My Teams',hubs:'Fan Hubs',rooms:'Game Rooms'};let clubsTab='hubs';const pageWords=()=>{},asked=()=>new URLSearchParams(location.search),storyLink=p=>'/root-zoo/stories/'+p.id+'/';
   let viewer=${visiting ? 'null' : "{id:1,username:'dana'}"},visiting=${visiting},hubs=null,hubLeague='All',room='all',view='all',game='',gameInfo=null,games=[],team='',query='',shared='',generation=0,offset=0,items=[],drafts=[],clubs=[];
   const avatar=()=>'',speaker=()=>'',disclosure=()=>'',flair=()=>'',recordPill=()=>'',streakPill=()=>'',followButton=()=>'',articleText=p=>safe(p.body),profile=u=>'/profile/'+u+'/',names={},api={baseUrl:'https://api.test'},sidebar=()=>{},showWelcome=()=>{},loadRest=()=>{},turnedAway=()=>false,slowCard=()=>'slow',notify=()=>{},loginUrl=()=>'/login/',whoToFollow=()=>{},wants=()=>true,sportOn=()=>false,mainFeed=()=>false,fitPosts=r=>r,fitPicks=c=>c,inSport=()=>true;
   const dialog=(t,h)=>{popup.innerHTML='<h2>'+t+'</h2>'+h};const chrome=()=>{$('#compose').innerHTML=hubHead()};
   const apiCall=async u=>{calls.push(u);const k=Object.keys(window.replies).find(k=>u.startsWith(k));if(!k)throw Error('no '+u);return typeof window.replies[k]==='function'?window.replies[k](u):JSON.parse(JSON.stringify(window.replies[k]))};
   ${span('// TEAM_HUBS_20261225: every pro team','function chrome(){')}
   ${span('function card(p){','// Remember public feed tabs only.')}
   window.zoo={load,openHubs:()=>drawClubs(generation),loadHubs,drawHubs,hubHead,talk,seed,card,pickLine,items:()=>items,line:id=>pickLines.get(id),league:v=>{hubLeague=v;drawHubs()},go:(t,r='all')=>{team=t;room=r;chrome();return load()}};
  })()`);
  w.eval(kit);
  return w;
}
const said = (id, o = {}) => ({ id, username: 'sam', display_name: 'Sam <S>', content: 'text ' + id, created_at: new Date().toISOString(), likes_count: 0, liked_by_user: false, reply_count: 0, ...o });
const post = (id, replies) => ({ id, user_id: 5, username: 'pat', body: 'post ' + id, created_at: new Date().toISOString(), comments_count: replies ? replies.total : 0, replies: replies || { total: 0, comments: [] } });
const pick = (id, status, replies) => ({ id, text: 'Kansas City Chiefs -3', league: 'NFL', matchup: 'Denver Broncos at Kansas City Chiefs', odds: -110, status, likes_count: 0, comments_count: 0, can_react: status === 'open', replies: replies || { total: 0, comments: [] } });
const day = (user_id, picks, o) => ({ user_id, day: '2026-12-20', username: 'u' + user_id, display_name: 'U' + user_id, entered: picks.length, open: 0, won: 0, lost: 0, push: 0, record: null, picks, ...o });

let n = 0;
const check = async (name, fn) => { await fn(); n++; console.log('ok - ' + name); };
(async () => {
  await check('the directory filters by league, searches every league, and escapes names', async () => {
    const w = page(); w.replies['/root-zoo/team-hubs'] = { hubs: HUBS }; await w.zoo.loadHubs(); await w.zoo.openHubs();
    const rows = () => [...w.document.querySelectorAll('.hubrow b')].map((b) => b.textContent);
    assert.deepStrictEqual(rows(), ['Kansas City Chiefs', 'Los Angeles Lakers', 'Athletics', 'Boston Bruins', '<b>Fans']);
    for (const [l, t] of [['NFL', 'Kansas City Chiefs'], ['NBA', 'Los Angeles Lakers'], ['MLB', 'Athletics'], ['NHL', 'Boston Bruins']]) { w.zoo.league(l); assert.deepStrictEqual(rows(), [t]); assert.strictEqual(w.document.querySelector('[data-a=hubLeague][aria-pressed=true]').dataset.v, l); }
    const f = w.document.querySelector('#hubFind'); f.value = ' chief'; f.dispatchEvent(new w.Event('input', { bubbles: true }));
    assert.deepStrictEqual(rows(), ['Kansas City Chiefs']); assert.match(w.document.querySelector('.hubrow').textContent, /NFL · 3 members · 8 new in 30 days/);
    assert.ok(w.document.querySelector('.hubrow img').getAttribute('src'));
    f.value = 'zzz'; w.zoo.drawHubs(); assert.match(w.document.querySelector('#hubList').textContent, /No team found/);
    assert.strictEqual(w.document.querySelectorAll('img[src=""]').length, 0);
  });
  await check('the hub header has the logo, counts, Join, a tagged Post button and four tabs', async () => {
    const w = page(); w.replies['/root-zoo/team-hubs'] = { hubs: HUBS }; w.replies['/root-zoo?'] = { items: [], more: false }; w.replies['/root-zoo/pick-activity'] = { items: [], more: false };
    await w.zoo.loadHubs(); await w.zoo.go('Kansas City Chiefs'); const h = w.document.querySelector('.hub');
    assert.strictEqual(h.querySelector('h2').textContent, 'Chiefs Hub'); assert.match(h.textContent, /3 members9 posts2 open picks4 results|3 members 9 posts/);
    assert.match(h.querySelector('[data-a=write]').textContent, /Post in Chiefs Hub/); assert.strictEqual(h.querySelector('[data-a=join]').textContent, 'Join');
    assert.deepStrictEqual([...h.querySelectorAll('[data-a=room]')].map((b) => b.dataset.v), ['all', 'posts', 'picks', 'results']);
    assert.match(w.document.querySelector('#stream').textContent, /Start the Chiefs conversation/);
    assert.match(zoo, /name="team" aria-label="Team"[^`]*value="\$\{safe\(team\)\}"/); assert.match(zoo, /data-hub="\$\{safe\(team\)\}"/);
  });
  await check('a room mixes picks into the talk, and each tab asks only for its own kind', async () => {
    const w = page(); w.replies['/root-zoo?'] = { items: [1, 2, 3, 4].map((i) => post(i)), more: false };
    w.replies['/root-zoo/pick-activity'] = (u) => ({ items: [day(1, [pick(11, 'open')], { open: 1 }), day(2, [pick(12, 'won')], { won: 1 }), day(3, [pick(13, 'lost')], { lost: 1 })].filter((c) => /mode=all/.test(u) || (/mode=open/.test(u) ? c.open : !c.open)), more: false });
    await w.zoo.go('Kansas City Chiefs'); const order = [...w.document.querySelectorAll('#stream>*')].map((e) => e.classList.contains('hubmore') ? 'H' : e.classList.contains('pickday') ? 'K' : 'P').join('');
    assert.strictEqual(order, 'PPKPPKHK'); assert.ok(w.calls.some((u) => /pick-activity\?view=all&mode=all&offset=0&team=Kansas/.test(u)));
    const run = async (r) => { w.calls.length = 0; await w.zoo.go('Kansas City Chiefs', r); return { posts: w.calls.some((u) => u.startsWith('/root-zoo?')), picks: w.calls.filter((u) => u.includes('pick-activity')).join(), cards: [...w.document.querySelectorAll('[id^=pick-]')].map((e) => e.id).join() }; };
    let r = await run('posts'); assert.ok(r.posts && !r.picks && !r.cards);
    r = await run('picks'); assert.ok(!r.posts && /mode=open/.test(r.picks)); assert.strictEqual(r.cards, 'pick-11');
    r = await run('results'); assert.ok(!r.posts && /mode=results/.test(r.picks)); assert.strictEqual(r.cards, 'pick-12,pick-13');
  });
  await check('cards show the newest replies from the feed answer with no further requests, and View all when there are more', async () => {
    const w = page(); w.replies['/root-zoo?'] = { items: [post(1, { total: 5, comments: [said(1), said(2, { author_persona: { badge: 'Fan Voice' } })] }), post(2)], more: false };
    w.replies['/root-zoo/pick-activity'] = { items: [day(1, [pick(11, 'won', { total: 1, comments: [said(9, { is_official_bot: true })] })], { won: 1 })], more: false };
    const seen = []; w.fetch = async (u) => { seen.push(u); throw Error('no'); };
    await w.zoo.go('Kansas City Chiefs'); await wait(); const s = w.document.querySelector('#cs-fp-1');
    assert.strictEqual(seen.length, 0, 'no request per card'); assert.strictEqual(s.querySelectorAll('.ic-thread').length, 2); assert.match(s.querySelector('[data-ic-expand]').textContent, /View all 5 replies/);
    assert.match(s.textContent, /Sam <S>/); assert.match(s.querySelector('.ic-persona').textContent, /Fan Voice/); assert.ok(!s.classList.contains('shown'));
    assert.match(w.document.querySelector('#cs-pick-11').textContent, /Official/); assert.strictEqual(w.document.querySelector('#cs-fp-2').querySelectorAll('.ic-thread').length, 0);
    assert.match(w.document.querySelector('#post-1 .actions [data-a=comments]').textContent, /5 replies/);
  });
  await check('View all opens the whole thread in the card, and folding it brings the preview back', async () => {
    const w = page(); w.replies['/root-zoo?'] = { items: [post(1, { total: 3, comments: [said(2), said(3)] })], more: false }; w.replies['/root-zoo/pick-activity'] = { items: [], more: false };
    const all = { comments: [said(1), said(2), said(3)], total: 3 }; w.fetch = async () => ({ ok: true, status: 200, json: async () => all, text: async () => JSON.stringify(all) }); w.api = { request: async () => all, baseUrl: 'https://api.test' };
    await w.zoo.go('Kansas City Chiefs'); await wait(); const s = w.document.querySelector('#cs-fp-1');
    s.querySelector('[data-ic-expand]').click(); await wait(); assert.ok(s.classList.contains('shown')); assert.strictEqual(s.querySelectorAll('.ic-thread').length, 3); assert.match(s.textContent, /Show fewer replies/);
    s.querySelector('[data-ic-collapse]').click(); assert.ok(!s.classList.contains('shown')); assert.strictEqual(s.querySelectorAll('.ic-thread').length, 2);
  });
  await check('Reply opens the box in the card, and sending adds the reply and the count without a reload', async () => {
    const w = page(); w.replies['/root-zoo?'] = { items: [post(1)], more: false }; w.replies['/root-zoo/pick-activity'] = { items: [day(1, [pick(11, 'open')], { open: 1 })], more: false };
    const sent = []; const answer = { comment: said(50, { content: 'my take', username: 'dana', display_name: 'Dana' }) };
    w.auth = { currentUser: { id: 1, username: 'dana', display_name: 'Dana' }, isLoggedIn: () => true }; w.api = { baseUrl: 'https://api.test', token: 'x', request: async (u, o) => { sent.push([u, o]); return answer; } }; w.fetch = async (u, o) => { sent.push([u, o]); return { ok: true, status: 200, json: async () => answer, text: async () => JSON.stringify(answer) }; };
    w.localStorage.setItem('trustmyrecord_token', 'x'); w.localStorage.setItem('token', 'x'); w.localStorage.setItem('currentUser', JSON.stringify(w.auth.currentUser));
    await w.zoo.go('Kansas City Chiefs'); await wait();
    for (const [of, id, item, label] of [['fp', 1, w.zoo.items()[0], '#post-1 .actions [data-a=comments]'], ['pick', 11, w.zoo.line(11), '#pacts-11 [data-a=pickComments]']]) {
      w.zoo.talk(of, item); const s = w.document.querySelector(`#cs-${of}-${id}`), input = s.querySelector('form[data-ic-parent=""] .ic-input');
      assert.ok(s.classList.contains('shown')); assert.strictEqual(w.document.activeElement, input); assert.strictEqual(input.placeholder, 'Write a reply...');
      input.value = 'my take'; input.dispatchEvent(new w.Event('input', { bubbles: true })); input.form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await wait();
      assert.match(s.textContent, /Dana[\s\S]*my take/); assert.strictEqual(s.querySelector('form[data-ic-parent=""] .ic-input').value, ''); assert.match(w.document.querySelector(label).textContent, /1 reply/); assert.strictEqual(w.document.querySelector(label).getAttribute('aria-expanded'), 'true');
    }
    assert.strictEqual(sent.length, 2);
  });
  await check('signed out: Reply asks to join, reading stays open, and nothing in the hub needs an account', async () => {
    const open = zoo.match(/^const openToAll=new Set\(\[(.*)\]\);$/m)[1]; for (const a of ['clubs', 'team', 'room', 'hubLeague']) assert.ok(open.includes(`'${a}'`)); assert.ok(!open.includes("'pickComments'"));
    assert.match(zoo, /if\(own\)\{if\(visiting\)return ask\('reply'\)/); const w = page({ visiting: true }); w.replies['/root-zoo?'] = { items: [post(1, { total: 1, comments: [said(1)] })], more: false }; w.replies['/root-zoo/pick-activity'] = { items: [], more: false };
    await w.zoo.go('Kansas City Chiefs'); await wait(); assert.strictEqual(w.document.querySelectorAll('.ic-thread').length, 1); assert.doesNotMatch(w.document.querySelector('.hub').textContent, /Log In|Sign in/i);
  });
  await check('pick buttons stay on one row on phones, and closed cards hide the reply box', () => {
    assert.match(css, /@media\(max-width:560px\)[^{]*\{\.pacts\{flex-wrap:nowrap/); assert.match(css, /\.pacts button\{[^}]*min-width:44px;min-height:48px/);
    assert.match(css, /\.comments-section:not\(\.shown\) :is\(\.ic-form/); assert.match(css, /-webkit-line-clamp:2/);
  });
  console.log(n + ' passed');
})().catch((e) => { console.error('FAIL', e.stack.slice(0, 1500)); process.exit(1); });
