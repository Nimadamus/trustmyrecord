/**
 * SHARE_PREVIEW_20261224 -- post, receipt and poll links open through the link card page; Daily Pick'em and trivia stay on the Root Zoo.
 * No network: the shipped share code is lifted out and run in a vm.
 *
 *   node tests/root-zoo-share-links-test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const zoo = fs.readFileSync(path.join(__dirname, '..', 'root-zoo', 'zoo.js'), 'utf8').replace(/\r\n/g, '\n');
const page = { window: {}, URLSearchParams, Intl };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'root-zoo', 'receipt.js'), 'utf8'), page);
const R = page.window.TMRReceipt;
const span = (a, b) => { const x = zoo.indexOf(a), y = zoo.indexOf(b, x); assert.ok(x > 0 && y > x, a); return zoo.slice(x, y); };
const box = { copied: [], said: [], opened: [], deny: false };
box.navigator = { clipboard: { writeText: async (t) => { if (box.deny) throw new Error('no'); box.copied.push(t); } } };
box.TMRReceipt = R;
vm.runInNewContext(`/* Packet 32: the card menu and its rules are covered by pro-packet32-client.py; here nothing is hidden. */ const tagged=()=>'',dots=()=>'',helpBtn='',dayKey=c=>'day:'+c.user_id,postType=()=>'posts',gone=()=>false,postGone=()=>false,dayGone=()=>false,less=()=>false,lessSport=()=>false,ctrl={on:true,hidden:[],types:[],fewer:[],sports:[],muted:[]},closeMenu=()=>{},sweep=()=>{},quietReplies=()=>{};
  const polls={link:id=>'/root-zoo/?board=polls'+(id?'&poll='+id:'')},trivia={link:v=>'/root-zoo/?board=trivia'+(v?'&play='+v:'')};
  let viewer=null;const safe=v=>String(v??''),icon=()=>'',avatar=()=>'',speaker=()=>'',disclosure=()=>'',labelled=(a,b)=>a+' '+b,clock=()=>'now',replies=()=>'Reply',profile=u=>'/profile/'+u+'/';
  const btn=(action,label,mark,id)=>'<button data-action="'+action+'" data-id="'+id+'">'+label+'</button>',notify=m=>said.push(m),here=()=>true,dialog=(t,h)=>opened.push(t+' '+h),popup={querySelector:()=>({select(){}})};
  ${span('function pollCard(q){', 'const playLink=')}
  ${zoo.match(/^const openToAll=.*$/m)[0]}
  this.api={as:v=>{viewer=v},pollCard,openToAll,share:async(a,id)=>{switch(a){${span("case 'share':case 'sharePoll':{", "case 'receipt':{")}}}};`, box);
const { api } = box;
const card = { user_id: 5, username: 'RailBird', display_name: 'Rail Bird', record: { won: 2, lost: 1, push: 0, net_units: 6.23 } };
let n = 0; const check = async (name, fn) => { await fn(); n++; console.log('ok - ' + name); };

(async () => {
  await check('Share on a post copies its link card address', async () => { await api.share('share', 321); assert.deepStrictEqual([box.copied.pop(), box.said.pop()], ['https://trustmyrecord.com/root-zoo/post/321/', 'Post link copied']); });
  await check('a member’s share carries their name so a new member is credited to them', async () => { api.as({ username: 'RailBird' }); await api.share('share', 321); assert.ok(box.copied.pop().endsWith('?ref=RailBird')); box.said.pop(); api.as(null); });
  await check('polls and fantasy polls have a Share button that does the same', async () => {
    for (const title of ['Week 16 Fantasy Poll', 'Who wins?']) assert.match(api.pollCard({ id: 77, title, username: 'RailBird', questions: 5 }), /<button data-action="sharePoll" data-id="77">Share</);
    await api.share('sharePoll', 77); assert.deepStrictEqual([box.copied.pop(), box.said.pop()], ['https://trustmyrecord.com/root-zoo/poll/77/', 'Poll link copied']);
  });
  await check('visitors may share too', () => { for (const a of ['share', 'sharePoll', 'copyReceiptLink']) assert.ok(api.openToAll.has(a), a); });
  await check('with no clipboard the link is shown to copy', async () => { box.deny = true; await api.share('sharePoll', 77); assert.match(box.opened.pop(), /Share this poll .*value="https:\/\/trustmyrecord\.com\/root-zoo\/poll\/77\/"/); });
  await check('a pick receipt shares its link card, on X as well', () => {
    const d = R.pick(card, { id: 45, text: 'Over 41.5', odds: -110, status: 'won' });
    assert.strictEqual(d.link, 'https://trustmyrecord.com/root-zoo/pick/45/'); assert.strictEqual(new URL(R.xLink(d)).searchParams.get('url'), d.link);
    for (const id of ['1/../../x', 0, -4, '1e3', undefined, '"><script>']) assert.strictEqual(R.pick(card, { id, text: 'x', status: 'open' }).link, 'https://trustmyrecord.com/profile/?user=RailBird');
  });
  await check('Daily Pick’em and trivia still link to the Root Zoo', () => { const src = fs.readFileSync(path.join(__dirname, '..', 'root-zoo', 'receipt.js'), 'utf8'); assert.strictEqual((src.match(/link:SITE\+'\/root-zoo\/'/g) || []).length, 2); });
  console.log(n + ' passed');
})().catch((e) => { console.error(e); process.exit(1); });
