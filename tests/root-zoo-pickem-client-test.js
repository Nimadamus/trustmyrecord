/**
 * DAILY_PICKEM_20261224 -- the "Call Today's Games" card, its draft post and its receipt.
 * No network: the shipped code is lifted out and run in a vm.
 *
 *   node tests/root-zoo-pickem-client-test.js
 */
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'root-zoo', f), 'utf8').replace(/\r\n/g, '\n');
const zoo = read('zoo.js'), page = read('index.html');
const from = zoo.indexOf('let pickem=null,pickemLine'), to = zoo.indexOf('async function loadPicks(');
assert.ok(from > 0 && to > from, 'pickem block not found');
const line = (name) => { const m = zoo.match(new RegExp('^const ' + name + '=.*$', 'm')); assert.ok(m, name); return m[0]; };
const host = { dataset: {}, innerHTML: '', get childElementCount() { return this.innerHTML ? 1 : 0; }, contains: () => false, querySelectorAll: () => [] };
const LOGOS = { 'Philadelphia Eagles': 'phi', 'Houston Texans': 'hou' };
const kit = { urlLight: (n) => LOGOS[n] ? 'https://logos.test/' + LOGOS[n] + '.png' : null, initials: (n) => n.split(' ').map((w) => w[0]).join('') };
const box = { window: { TMRTeamLogo: kit }, URLSearchParams, Intl, host, sent: [], reply: null, tickers: [], document: { hidden: false, activeElement: null }, setInterval: (f, ms) => box.tickers.push([f, ms]) };
vm.runInNewContext(read('receipt.js'), box);
vm.runInNewContext(`const safe=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');/* Packet 32: the card menu and its rules are covered by pro-packet32-client.py; here nothing is hidden. */ const tagged=()=>'',dots=()=>'',helpBtn='',dayKey=c=>'day:'+c.user_id,postType=()=>'posts',gone=()=>false,postGone=()=>false,dayGone=()=>false,less=()=>false,lessSport=()=>false,ctrl={on:true,hidden:[],types:[],fewer:[],sports:[],muted:[]},closeMenu=()=>{},sweep=()=>{},quietReplies=()=>{};
  const icon=()=>'',icons=()=>{},clock=v=>'[time '+v+']',here=()=>true;
  ${line('btn')}
  ${line('count')}
  ${zoo.slice(zoo.indexOf('function mark('), zoo.indexOf("addEventListener('error'"))}
  ${zoo.match(/^const pacificDay=.*$|^function pacificDay[\s\S]*?\n\}/m)[0]}
  const notes=[],notify=(m,b='')=>notes.push([m,b]),games=[],gameState=g=>'[live '+g.id+']',pickemTab='today',pickemWindow='streak';
  const prefs={pickem:true};let game='';const inRoom=()=>Boolean(team||game);${line('gamesHere')}
  const $=q=>q==='#pickem'?host:null,stream={children:[]},document={querySelectorAll:()=>[],hidden:false,activeElement:null};this.doc=document;
  let viewer={id:1},visiting=false,view='all',team='',query='',shared='';
  const apiCall=async(path,method='GET',body)=>{sent.push([path,method,body]);const r=typeof reply==='function'?await reply(path,method,body):reply;if(r&&r.stack)throw r;return r};
  ${zoo.slice(from, to)}
  const freshGame=()=>{},loadGames=()=>{};let held=null;const hold=v=>{held=v},joinLinks=()=>'<a href="/register/">Join free</a>';${zoo.slice(zoo.indexOf('const savePrompt='), zoo.indexOf("document.addEventListener('click',e=>{", zoo.indexOf('function holdCall(')))}${zoo.slice(zoo.indexOf('setInterval(',zoo.indexOf('if(pickem?.games?.some')-200), zoo.indexOf('},60000);',zoo.indexOf('if(pickem?.games?.some'))+9)}
  this.api={notes,pickemToday,pickemOpen,pickemPill,want:v=>{prefs.pickem=v},pickemCard,showPickem,loadPickem,makeCall,callsDraft,shortTeam,set:o=>{if('viewer'in o)viewer=o.viewer;if('visiting'in o)visiting=o.visiting;if('view'in o)view=o.view;if('team'in o)team=o.team;if('game'in o)game=o.game;if('query'in o)query=o.query;if('shared'in o)shared=o.shared;if('pickem'in o)pickem=o.pickem},get:()=>pickem};`, box);
const { api } = box, R = box.window.TMRReceipt, plain = (v) => JSON.parse(JSON.stringify(v));
const game = (o = {}) => ({ id: 'g1', sport: 'NFL', away_team: 'Philadelphia Eagles', home_team: 'Houston Texans', starts_at: '2026-12-25T01:15:00Z', winner: null, away_score: null, home_score: null, locked: false, my_call: null, my_call_at: null, total: 25, away_pct: 64, home_pct: 36, result: null, ...o });
const none = { wins: 0, losses: 0, pushes: 0, streak: 0 };
const day = (games, me = none, today = { picked: false, locked: false }) => ({ date: '2026-12-24', games, me, today });
const picked = { picked: true, locked: false }, shut = { picked: true, locked: true };
const done = (o = {}) => game({ locked: true, winner: 'away', away_score: 24, home_score: 17, my_call: 'away', my_call_at: '2026-12-24T19:12:30Z', result: 'won', ...o });
let n = 0; const check = async (name, fn) => { await fn(); n++; console.log('ok - ' + name); };

(async () => {
  await check('an uncalled game shows two buttons and the start time, and a member sees no split before calling', () => {
    const html = api.pickemCard(day([game(), game({ id: 'g2' }), game({ id: 'g3' })]));
    assert.strictEqual((html.match(/data-a="call"/g) || []).length, 6); assert.strictEqual((html.match(/aria-pressed="false"/g) || []).length, 6);
    assert.ok(html.includes('data-v="away&#58;g1"') || html.includes('data-v="away:g1"')); assert.match(html, /\[time 2026-12-25T01:15:00Z\]/);
    assert.doesNotMatch(html, /64%|called it|Post my calls|Receipt|disabled|class="pkscore"/);
  });
  await check('after a tap the split, the callers, the pressed team and Post my pick appear', () => {
    const html = api.pickemToday(day([game({ my_call: 'away', my_call_at: '2026-12-24T19:12:30Z' }), game({ id: 'g2' })], none, picked));
    assert.match(html, /<b>64%<\/b> Eagles · <b>36%<\/b> Texans/); assert.match(html, /25 fans called it/); assert.match(html, /You called Eagles/); assert.match(html, /Post my pick/); assert.match(html, /Today’s Pick: Eagles/); assert.match(html, /Tap another play to switch/);
    assert.strictEqual((html.match(/aria-pressed="true"/g) || []).length, 1); assert.strictEqual((html.match(/64%<\/b>/g) || []).length, 1);
  });
  await check('a started game is locked and shows the split to everyone', () => {
    const html = api.pickemToday(day([game({ locked: true })]));
    assert.strictEqual((html.match(/ disabled/g) || []).length, 2); assert.match(html, /Locked at/); assert.match(html, /64%/);
  });
  await check('a visitor sees the slate and the split, with no member buttons', () => {
    api.set({ viewer: null, visiting: true }); const html = api.pickemCard({ ...day([game()]), me: null }); api.set({ viewer: { id: 1 }, visiting: false });
    assert.match(html, /64%/); assert.doesNotMatch(html, /Post my calls|Receipt|pkscore|disabled/);
    const open = zoo.match(/^const openToAll=.*$/m)[0]; assert.doesNotMatch(open, /postCalls|pickemReceipt/); assert.match(zoo, /case 'call':if\(visiting\)holdCall\(v\);else await makeCall\(v\);break;/, 'a visitor tap is kept, never sent'); assert.match(zoo, /call:'make your free daily pick'/);
  });
  await check('nobody counted yet shows no empty bar', () => assert.doesNotMatch(api.pickemToday(day([game({ my_call: 'home', total: 0, away_pct: null, home_pct: null })])), /pksplit|null|NaN/));
  await check('a finished game shows the score, the result, the badge and the receipt button', () => {
    const html = api.pickemToday(day([done()], { wins: 9, losses: 3, pushes: 0, streak: 4 }, shut));
    assert.match(html, /Pick’em: 9-3 · 4W streak/); assert.match(html, /<em>24<\/em>/); assert.match(html, /pkresult won">Won/); assert.match(html, /Share Pick’em Receipt/);
    assert.match(api.pickemToday(day([done()], { wins: 0, losses: 1, pushes: 1, streak: 0 })), /Pick’em: 0-1-1<\/span>/);
  });
  await check('names from the server are escaped everywhere on the card', () => {
    const bad = '"><img src=x onerror=alert(1)>', html = api.pickemToday(day([done({ id: bad, sport: bad, away_team: bad, home_team: bad, result: bad })]));
    assert.doesNotMatch(html, /<img|"><img/);
  });
  await check('both team buttons carry the real logo of their own team, picked, locked or final', () => {
    for (const g of [game(), game({ my_call: 'home', my_call_at: '2026-12-24T19:12:30Z' }), game({ locked: true }), done()]) {
      const sides = api.pickemToday(day([g])).match(/<button[^>]*data-a="call"[\s\S]*?<\/button>/g); assert.strictEqual(sides.length, 2);
      assert.match(sides[0], /class="tlogo has"[\s\S]*src="https:\/\/logos\.test\/phi\.png"[\s\S]*Eagles/); assert.match(sides[1], /src="https:\/\/logos\.test\/hou\.png"[\s\S]*Texans/);
    }
  });
  await check('a team with no logo, or no logo kit at all, shows letters or a shield and never an img', () => {
    const none = api.pickemCard(day([game({ away_team: 'Boise State', home_team: '' })])); assert.doesNotMatch(none, /<img/); assert.match(none, /<i class="alt">BS<\/i>/);
    box.window.TMRTeamLogo = undefined; try { const html = api.pickemCard(day([game()])); assert.doesNotMatch(html, /<img/); assert.strictEqual((html.match(/class="tlogo"/g) || []).length, 2); assert.match(html, /Eagles/); } finally { box.window.TMRTeamLogo = kit; }
  });
  await check('the card shows on All only, stays away on an off day, and waits for the member to ask for it', async () => {
    box.reply = day([game()]); await api.loadPickem(); assert.match(host.innerHTML, /<\/section>$/); api.want(false); api.showPickem(); assert.strictEqual(host.innerHTML, ''); api.want(true); api.showPickem(); assert.match(host.innerHTML, /<\/section>$/);
    api.set({ view: 'results' }); api.showPickem(); assert.strictEqual(host.innerHTML, ''); api.set({ view: 'all' });
    box.reply = day([]); await api.loadPickem(); assert.strictEqual(host.innerHTML, '');
  });
  await check('short names keep two word teams whole and colleges in full', () => {
    const say = (t, s) => api.shortTeam(t, s);
    assert.deepStrictEqual([say('Philadelphia Eagles', 'NFL'), say('Boston Red Sox', 'MLB'), say('Portland Trail Blazers', 'NBA'), say('Toronto Maple Leafs', 'NHL'), say('Ohio State Buckeyes', 'NCAAF')], ['Eagles', 'Red Sox', 'Trail Blazers', 'Maple Leafs', 'Ohio State Buckeyes']);
  });
  await check('only the All tab shows it, and an off day leaves nothing behind', async () => {
    box.reply = day([game()]); await api.loadPickem(); assert.match(host.innerHTML, /pickem/);
    for (const o of [{ view: 'posts' }, { view: 'following' }, { view: 'picks' }, { view: 'all', team: 'Bears' }, { team: '', query: 'x' }, { query: '', shared: '9' }]) { api.set(o); box.sent.length = 0; api.showPickem(); assert.strictEqual(host.innerHTML, ''); await api.loadPickem(); assert.strictEqual(box.sent.length, 0); }
    api.set({ shared: '', view: 'all' }); box.reply = day([]); await api.loadPickem(); assert.strictEqual(host.innerHTML, '');
    box.reply = new Error('down'); await api.loadPickem(); assert.strictEqual(host.innerHTML, '');
  });
  await check('a tap sends the game and side, and a refused one reports the error and refreshes', async () => {
    box.reply = day([game({ my_call: 'home' })]); box.sent.length = 0; await api.makeCall('home:odds:77');
    assert.deepStrictEqual(plain(box.sent), [['/root-zoo/daily-pickem/pick', 'POST', { side: 'home', game_id: 'odds:77' }]]);
    box.reply = (p, m) => m === 'POST' ? new Error('That game has started. Calls are locked.') : day([game({ locked: true })]);
    await assert.rejects(api.makeCall('away:g1'), /started/); await api.loadPickem(); assert.strictEqual(api.get().games[0].locked, true);
  });
  await check('the box is in the feed only while a pick is left to make today', () => {
    const show = (d) => api.pickemCard(d) !== '';
    assert.strictEqual(show(day([game()])), true); assert.match(api.pickemCard(day([game()])), /Pick 1 Play Today/);
    assert.strictEqual(show(day([game({ my_call: 'away' }), game({ id: 'g2' })], none, picked)), false, 'gone once picked');
    assert.strictEqual(show(day([done(), game({ id: 'g2' })], none, shut)), false, 'gone once locked');
    assert.strictEqual(show(day([game({ locked: true }), done({ my_call: null })])), false, 'gone once every game has started');
    assert.strictEqual(show(day([game({ locked: true }), game({ id: 'g2' })])), true, 'one game still open');
    api.set({ viewer: null, visiting: true }); assert.strictEqual(show({ ...day([game()]), me: null, today: null }), true, 'visitors still see it'); api.set({ viewer: { id: 1 }, visiting: false });
  });
  await check('a locked pick shows alone and no button can be pressed, even on a game that has not started', () => {
    const html = api.pickemToday(day([game({ locked: true, my_call: 'away' }), game({ id: 'g2' })], none, shut));
    assert.strictEqual((html.match(/<li>/g) || []).length, 1); assert.strictEqual((html.match(/data-a="call"/g) || []).length, (html.match(/ disabled/g) || []).length); assert.match(html, /new pick opens tomorrow/); assert.match(html, /Post my pick/);
  });
  await check('after the pick the toast offers one button that opens the post', async () => {
    api.notes.length = 0; box.reply = day([game({ my_call: 'away' })], none, picked); await api.makeCall('away:g1');
    assert.strictEqual(api.notes.length, 1); assert.match(api.notes[0][0], /You’re on Eagles/); assert.match(api.notes[0][1], /data-a="postCalls"[\s\S]*Post your pick to Root Zoo/);
    assert.match(api.pickemPill(), />✓</); api.set({ pickem: day([], { ...none, streak: 1 }, picked) }); assert.match(api.pickemPill(), />✓ 1W</); api.set({ viewer: null }); assert.strictEqual(api.pickemPill(), ''); api.set({ viewer: { id: 1 }, pickem: null });
  });
  await check('two quick taps are answered in order', async () => {
    let first; box.sent.length = 0;
    box.reply = (p, m, b) => b.game_id === 'g1' ? new Promise((r) => { first = () => r(day([game({ my_call: 'away' })])); }) : day([game({ my_call: 'away' }), game({ id: 'g2', my_call: 'home' })]);
    const a = api.makeCall('away:g1'), b = api.makeCall('home:g2'); await new Promise((r) => setImmediate(r)); assert.strictEqual(box.sent.length, 1);
    first(); await a; await b; assert.strictEqual(api.get().games.length, 2);
  });
  await check('an answer for someone who signed out is dropped', async () => {
    api.set({ pickem: null }); let go; box.reply = () => new Promise((r) => { go = () => r(day([game()])); });
    const wait = api.loadPickem(); await new Promise((r) => setImmediate(r)); api.set({ viewer: null }); go(); await wait; assert.strictEqual(api.get(), null); api.set({ viewer: { id: 1 } });
    assert.match(zoo.match(/^const cleanViewer=.*$/m)[0], /pickem=null.*'#pickem'/);
  });
  await check('the draft post is plain text and goes through the escaped composer', () => {
    const text = api.callsDraft(day([game({ my_call: 'away' }), game({ id: 'g2' }), done({ id: 'g3', my_call: 'home', result: 'lost' })]));
    assert.strictEqual(text, 'My Daily Pick’em calls:\nEagles over Texans (NFL)\nTexans over Eagles (NFL) · Lost\n\nWho do you have?');
    const bad = api.callsDraft(day([game({ sport: 'NCAAF', away_team: 'A\u202E\u0000\n</textarea><script>x</script>', my_call: 'away' })]));
    assert.doesNotMatch(bad, /[\u202E\u0000]/); assert.strictEqual(bad.split('\n').length, 4); assert.strictEqual(api.callsDraft(day([game()])), '');
    assert.match(zoo, /case 'postCalls':\{const body=callsDraft\(pickem\);if\(body\)\{[^\n]*write\('text',\{body\}\)/); assert.match(api.callsDraft(day([game({ my_call: 'away' })])), /^My Daily Pick’em pick:/); assert.match(zoo, /<textarea required name="content"[^\n]*>\$\{safe\(draft\?\.body\)\}<\/textarea>/);
  });
  const who = { username: 'fan1', display_name: 'Fan One', favorite_team: 'Eagles', email: 'SECRET', wins: 'SECRET', net_units: 'SECRET' };
  const three = [done(), done({ id: 'g2', sport: 'NBA', away_team: 'Boston Celtics', home_team: 'New York Knicks', away_score: 101, home_score: 99 }), done({ id: 'g3', winner: 'home', my_call: 'home' })];
  await check('the receipt has the daily score, the games and exact Pacific lock times', () => {
    const d = plain(R.pickem(who, three, '2026-12-24'));
    assert.strictEqual(d.score, '3-0'); assert.strictEqual(d.sweep, true); assert.strictEqual(d.day, 'Dec 24, 2026'); assert.strictEqual(d.link, 'https://trustmyrecord.com/root-zoo/'); assert.strictEqual(d.shown, 'trustmyrecord.com/root-zoo/');
    assert.deepStrictEqual(d.rows[0], { team: 'Philadelphia Eagles', matchup: 'Philadelphia Eagles 24 at Houston Texans 17', sport: 'NFL', locked: 'Locked Dec 24, 2026, 11:12 AM PT', status: 'WON' });
    assert.strictEqual(R.pickem(who, [{ ...three[0], away_short: 'Eagles', home_short: 'Texans' }], '').rows[0].matchup, 'Eagles 24 at Texans 17');
    assert.match(R.alt(d), /3-0 SWEEP/); assert.strictEqual(R.fileName(d), 'trustmyrecord-fan1-pickem.png');
  });
  await check('a sweep needs every game on the card called and won', () => {
    const s = (g) => plain(R.pickem(who, g, '2026-12-24'));
    assert.strictEqual(s([three[0], three[1], game({ id: 'x' })]).sweep, false); assert.strictEqual(s([three[0], three[1], done({ result: 'lost' })]).score, '2-1');
    const p = s([three[0], done({ result: 'push' }), game({ my_call: 'away' })]); assert.strictEqual(p.score, '1-0-1'); assert.strictEqual(p.sweep, false); assert.strictEqual(p.rows[2].status, 'OPEN');
  });
  await check('it is labeled a Daily Pick’em receipt and never a verified or betting record', () => {
    const d = R.pickem(who, three, '2026-12-24'), src = read('receipt.js');
    assert.match(src, /pickem:'DAILY PICK’EM RECEIPT'/); assert.match(src, /d\.kind==='pickem'\?'PLAYED ON TRUSTMYRECORD\.COM'/); assert.match(zoo, /data\.kind==='pickem'\?'Share Pick’em Receipt':'Share Verified Receipt'/);
    assert.doesNotMatch(JSON.stringify([d, R.words(d), R.alt(d)]), /SECRET|verified|betting|units|record"/i);
    assert.strictEqual('record' in d, false);
  });
  await check('the refresh runs once a minute and rests when hidden or finished', () => {
    assert.strictEqual(box.tickers.length, 1); const [f, ms] = box.tickers[0]; assert.strictEqual(ms, 60000);
    box.sent.length = 0; box.doc.hidden = true; api.set({ pickem: day([game()]) }); f(); box.doc.hidden = false; api.set({ pickem: day([done()]) }); f(); assert.strictEqual(box.sent.length, 0);
  });
  await check('the page has the card’s place and pins the files it loads', () => {
    assert.match(page, /<div id="compose"><\/div><div id="welcome"><\/div><div id="pickem"><\/div><div id="pulse" role="status"><\/div><div id="stream">/);
    for (const f of ['zoo.js', 'receipt.js', 'zoo.css']) assert.ok(page.includes(f + '?v=' + crypto.createHash('sha256').update(read(f)).digest('hex').slice(0, 12)), f);
  });
  console.log(`ROOT_ZOO_PICKEM_CLIENT PASSED (${n} checks)`);
})().catch((e) => { console.error(e); process.exit(1); });
