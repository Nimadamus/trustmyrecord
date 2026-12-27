/**
 * ROOT_ZOO_WELCOME_20261224 -- the "Personalize Your Root Zoo" card and "Who to follow".
 * No network: the shipped code is lifted out and run in a vm.
 *
 *   node tests/root-zoo-onboarding-client-test.js
 */
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'root-zoo', f), 'utf8').replace(/\r\n/g, '\n');
const zoo = read('zoo.js'), page = read('index.html'), css = read('zoo.css');
const cut = (a, b) => { const i = zoo.indexOf(a), j = zoo.indexOf(b, i); assert.ok(i > 0 && j > i, a); return zoo.slice(i, j); };
const line = (name) => { const m = zoo.match(new RegExp('^const ' + name + '=.*$', 'm')); assert.ok(m, name); return m[0]; };
const el = () => ({ innerHTML: '', get childElementCount() { return this.innerHTML ? 1 : 0; }, replaceChildren() { this.innerHTML = ''; }, scrollLeft: 0 });
const control = () => { const c = { on: null, attrs: {} }; c.classList = { toggle: (k, v) => { c.on = v; } }; c.setAttribute = (k, v) => { c.attrs[k] = v; }; return c; };

const TEAMS = { sports: [{ label: 'NFL', teams: [{ name: 'Denver Broncos' }, { name: 'New York Giants' }] }, { label: 'NBA', teams: [{ name: 'Portland Trail Blazers' }] },
  { label: 'NHL', teams: [{ name: 'Utah Hockey Club' }] }, { label: 'MLB', teams: [{ name: 'San Francisco Giants' }, { name: 'Oakland Athletics' }] }, { label: 'NCAAF', teams: [{ name: 'Alabama Crimson Tide' }] }] };
const person = (o = {}) => ({ user_id: 5, username: 'dana', display_name: 'Dana', favorite_team: 'Denver Broncos', favorite_team_known: true, record: { won: 7, lost: 3, push: 0, net_units: 7.12 }, reason: 'Profitable record', ...o });

function world({ following = 0, members = [person()], store = {}, broken = false, ...state } = {}) {
  const host = { '#welcome': el(), '#teamStrip': el(), '#teamFind': { value: '' } }, stream = { ...el(), querySelector: () => null }, sent = [], said = [];
  const box = { host, stream, sent, said, URLSearchParams, store, document: { addEventListener() {}, querySelectorAll: () => [] },
    localStorage: broken ? { getItem() { throw Error('off'); }, setItem() { throw Error('off'); } } : { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    reply: (p) => JSON.parse(JSON.stringify(p === '/teams/catalog' ? TEAMS : { following, members })) };
  vm.runInNewContext(`${zoo.match(/^\s*const safe=.*$/m)?.[0] || "const safe=v=>String(v??'').replace(/[&<>\"']/g,c=>'&#'+c.charCodeAt(0)+';')"};
    const icon=()=>'',icons=()=>{},mark=()=>'',avatar=()=>'',notify=t=>said.push(t),chrome=()=>said.push('sidebar'),profile=u=>'/profile/?user='+encodeURIComponent(u);
    ${line('btn')}
    ${line('RENAMED')}
    ${line('shown')}
    ${line('netUnits')}
    ${line('score')}
    ${cut('function verified(', 'const pacificDay')}
    ${line('PICKEM_TWO')}
    ${cut('function shortTeam(', 'const pickemTally')}
    ${line('inRoom')}
    const addEventListener=()=>{},MutationObserver=class{observe(){}};const popup={addEventListener(){},querySelector:()=>null};
    const pickemHere=()=>gamesHere();
    const $=q=>host[q]||null,here=()=>Boolean(viewer||visiting),followButton=()=>'';
    let game='',viewer={id:1,favorite_teams:[]},visiting=false,view='all',team='',query='',shared='',clubs=[],items=[],generation=1;
    const apiCall=async(path,method='GET',body)=>{sent.push([path,method,body]);return reply(path)};
    ${cut('const LEAGUES=', 'function chrome(){')}
    groupsIn=true;
    this.api={loadWelcome,showWelcome,welcomeDone,whoToFollow,followSuggested,pickTeam,followed,drawTeams,myTeams,set:o=>{for(const k of Object.keys(o))eval(k+'=o[k]')},get:k=>eval(k)};`, box);
  box.api.set(state);
  return { ...box, card: () => host['#welcome'].innerHTML, strip: () => host['#teamStrip'].innerHTML };
}
let n = 0; const check = async (name, fn) => { await fn(); n++; console.log('ok - ' + name); };
const shows = async (o) => { const w = world(o); await w.api.loadWelcome(); return Boolean(w.card()); };
const teams = { viewer: { id: 1, favorite_teams: ['Denver Broncos'] } };

(async () => {
  await check('All shows it only to a member with no team, whoever they follow', async () => {
    assert.ok(await shows()); assert.ok(await shows({ following: 3 }));
    for (const has of [teams, { clubs: [{ team: 'New York Giants', joined: true }] }]) for (const following of [0, 2]) {
      const w = world({ ...has, following }); await w.api.loadWelcome(); w.api.showWelcome();
      assert.strictEqual(w.card(), '', JSON.stringify([has, following])); assert.strictEqual(w.sent.length, 0);
    }
    assert.ok(await shows({ clubs: [{ team: 'New York Giants', joined: false }] }));
  });
  await check('a visitor never sees it and nothing is asked of the server', async () => {
    const w = world({ viewer: null, visiting: true }); await w.api.loadWelcome(); w.api.showWelcome();
    assert.strictEqual(w.card(), ''); assert.strictEqual(w.sent.length, 0);
    assert.doesNotMatch(line('openToAll'), /teamPick|suggest|welcomeSkip|league/);
  });
  await check('only on the All tab, never over a team, a search or a shared post', async () => {
    for (const o of [{ view: 'posts' }, { view: 'following' }, { team: 'x' }, { query: 'x' }, { shared: '9' }]) assert.ok(!await shows(o), JSON.stringify(o));
  });
  await check('groups that did not load, or the server switch off, draw nothing', async () => { assert.ok(!await shows({ groupsIn: false })); assert.ok(!await shows({ following: null, members: [] })); });
  await check('Skip for now hides it for good, for that member only', async () => {
    const store = {}, w = world({ store }); await w.api.loadWelcome(); assert.match(w.card(), /Skip for now/);
    w.api.welcomeDone(); w.api.showWelcome(); assert.strictEqual(w.card(), '');
    const again = world({ store }); await again.api.loadWelcome(); assert.strictEqual(again.card(), ''); assert.strictEqual(again.sent.length, 0);
    assert.ok(await shows({ store, viewer: { id: 2, favorite_teams: [] } }));
  });
  await check('a browser with storage turned off still shows it and still lets it be skipped', async () => {
    const w = world({ broken: true }); await w.api.loadWelcome(); assert.ok(w.card()); w.api.welcomeDone(); w.api.showWelcome(); assert.strictEqual(w.card(), '');
  });
  await check('a team tap saves, fills My teams, and with a follow finishes the card', async () => {
    const w = world(), b = control(); await w.api.loadWelcome(); await w.api.pickTeam('New York Giants', b);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(w.sent.at(-1))), ['/root-zoo/teams', 'PUT', { team: 'New York Giants', joined: true }]);
    assert.strictEqual(b.on, true); assert.ok(w.said.includes('sidebar')); assert.strictEqual(w.api.myTeams().join(), 'New York Giants'); assert.ok(!w.store.tmr_zoo_welcome_1);
    await w.api.followSuggested(5); assert.deepStrictEqual([...w.sent.at(-1)].slice(0, 2), ['/social/follow/5', 'POST']); assert.strictEqual(w.store.tmr_zoo_welcome_1, 'done');
    assert.ok(w.card(), 'stays up while the member is still choosing'); w.api.showWelcome(); assert.strictEqual(w.card(), '');
    await w.api.followSuggested(5); assert.strictEqual(w.sent.at(-1)[1], 'DELETE');
  });
  await check('following a TMR run account does not count as following a person', async () => {
    const w = world(); await w.api.loadWelcome(); w.api.followed(99, true, false); assert.strictEqual(w.api.get('welcome').following, 0); w.api.followed(98, true); assert.strictEqual(w.api.get('welcome').following, 1);
  });
  await check('the four leagues only, search across all of them, current club names over the saved ones', async () => {
    const w = world(); await w.api.loadWelcome(); assert.match(w.strip(), /Broncos/); assert.doesNotMatch(w.strip(), /Blazers|Alabama/);
    const find = (q) => { w.host['#teamFind'].value = q; w.api.drawTeams(); return w.strip(); };
    assert.strictEqual((find('giants').match(/teamPick/g) || []).length, 2); assert.match(find('blazers'), /<span>Trail Blazers</); assert.match(find('alabama'), /No team found/);
    assert.match(find('mammoth'), /data-v="Utah Hockey Club"[^>]*aria-label="Utah Mammoth"/); assert.match(find('athletics'), /data-v="Oakland Athletics"[^>]*aria-label="Athletics"/);
  });
  await check('units always sit next to the record, even after one graded pick', async () => {
    const w = world({ members: [person(), person({ user_id: 6, username: 'one', record: { won: 1, lost: 0, push: 0, net_units: 0.91 }, reason: 'Active this week' })] }); await w.api.loadWelcome();
    assert.match(w.card(), /\+7\.12u/); assert.match(w.card(), /7–3/); assert.match(w.card(), /\+0\.91u/); assert.match(w.card(), /1–0/);
  });
  await check('an empty Following tab offers people, even after the card was skipped', async () => {
    const fan = world({ ...teams, view: 'following' }); await fan.api.whoToFollow(1); assert.match(fan.stream.innerHTML, /Who to follow/);
    const w = world({ view: 'following', store: { tmr_zoo_welcome_1: 'done' } }); await w.api.whoToFollow(1);
    assert.match(w.stream.innerHTML, /Who to follow/); assert.match(w.stream.innerHTML, /data-a="suggest"/); assert.strictEqual(w.card(), '');
    const late = world({ view: 'following' }); await late.api.whoToFollow(0); assert.strictEqual(late.stream.innerHTML, '');
    const none = world({ view: 'following', members: [] }); await none.api.whoToFollow(1); assert.strictEqual(none.stream.innerHTML, '');
    assert.match(zoo, /if\(empty&&!quietTab&&view==='following'\)whoToFollow\(ticket\)/);
  });
  await check('names, teams and reasons are escaped', async () => {
    const bad = '"><img src=x onerror=alert(1)>', w = world({ members: [person({ username: bad, display_name: bad, favorite_team: bad, reason: bad, user_id: bad }), person({ display_name: bad, record: { won: 0, lost: 0, push: 0 }, reason: bad })] });
    await w.api.loadWelcome(); assert.doesNotMatch(w.card(), /<img src=x/); await w.api.whoToFollow(1); assert.doesNotMatch(w.stream.innerHTML, /<img src=x/);
  });
  await check('phone sizes, the page slot and sign out clean up', () => {
    assert.match(css, /#teamFind\{[^}]*height:44px[^}]*font-size:16px/); assert.match(css, /\.picks2 \.follow\{[^}]*min-height:44px/); assert.match(css, /\.pills button\{[^}]*min-height:44px/);
    assert.match(page, /<div id="daily"><\/div><div id="compose"><\/div><div id="welcome"><\/div>/); assert.match(line('cleanViewer'), /welcome=undefined.*'#welcome'/);
  });
  console.log(`\n${n} passed`);
})().catch((e) => { console.error(e); process.exit(1); });
