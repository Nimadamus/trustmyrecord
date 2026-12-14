const assert = require('node:assert/strict'),fs=require('fs'),{JSDOM}=require('jsdom');
const w=new JSDOM('<main><section><p class="mm-lede"></p><table class="mm-table"><tbody><tr><td><a href="/handicapping/nba/boston-vs-denver-123/">Boston at Denver</a></td></tr></tbody></table></section></main>',{url:'https://tmr.test/handicapping/nba/',runScripts:'outside-only',pretendToBeVisual:true}).window;
const $=s=>w.document.querySelector(s);
const game={id:'an_basketball_nba_123',away_team:'Boston',home_team:'Denver',commence_time:'2031-01-03T01:00:00Z',bookmakers:[{markets:[{key:'h2h',outcomes:[{name:'Boston',price:150},{name:'Denver',price:-170}]}]}]};
const queue=[];
w.fetch=()=>new Promise(r=>queue.push(d=>r({ok:true,json:()=>d})));
const tick=()=>new Promise(r=>setImmediate(r));
const refresh=()=>w.poll();
w.setInterval=f=>{w.poll=f;};
(async()=>{
 w.eval(fs.readFileSync('static/js/tmr-hub-live.js','utf8'));
 await tick();
 queue.shift()({games:[game,{...game,id:'an_basketball_nba_124'}, {...game,id:125,status:'Postponed'}, {...game,id:126,commence_time:'2020-01-01'}]});
 await tick();
 assert.equal(w.document.querySelectorAll('tbody tr').length,2);
 assert.equal(w.document.querySelectorAll('tbody a').length,1);
 assert.match($('tbody').textContent,/Jan 2/);
 assert.match($('tbody').textContent,/Denver -170/);
 refresh();refresh();
 queue.pop()({games:[{...game,home_team:'Seattle'}]}); await tick();
 queue.shift()({games:[game]}); await tick();
 assert.doesNotMatch($('tbody').textContent,/Denver|150/);
 assert.equal($('tbody a'),null);
 for(const response of [{games:[game,game]}, {games:[]}]){
  refresh();queue.shift()(response);await tick();assert($('table').hidden);
 }
 refresh();queue.shift()({games:[game],stale:true}); await tick();
 assert(!$('table').hidden);
 assert.match($('.mm-lede').textContent,/Prices withheld/);
 assert.match($('tbody').textContent,/Boston at Denver/);
 assert.doesNotMatch($('tbody').textContent,/150|170/);
 w.close();
 const src=fs.readFileSync('static/js/sportsbook-next.js','utf8');
 const get=(x,y)=>src.slice(src.indexOf(x),src.indexOf(y,src.indexOf(x)));
 const pick=Function('chipBtn','findPick','pickKey','toast','togglePick',get('function started(iso)','// A board can carry')+get('if (chipBtn) {','var catBtn ='));
 for(const [date,live,selected,ok] of [['2020-01-01',false,false,false],['bad',false,false,false],['2020-01-01',true,false,true],['2020-01-01',false,true,true],['2031-01-01',false,false,true]]){
  let result=null;
  pick({closest:()=>live,getAttribute:()=>JSON.stringify({snapshot:{commence_time:date}})},()=>selected?0:-1,()=>'',()=>result=false,()=>result=true);
  assert.equal(result,ok);
 }
 console.log('Event identity, stale responses, out-of-order feeds, kickoff, removal and halftime guards passed');
})().catch(e=>{w.close();throw e});
