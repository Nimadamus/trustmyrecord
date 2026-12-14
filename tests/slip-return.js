const {JSDOM}=require('jsdom'),fs=require('fs'),assert=require('node:assert/strict');
const w=new JSDOM('<div id="sbnBoard"></div><div id="sbnSlip"></div>',{url:'https://tmr.test/sportsbook/',runScripts:'outside-only'}).window;
const src=fs.readFileSync('static/js/sportsbook-next.js','utf8');
w.eval(src.slice(0,src.lastIndexOf('    if (document.readyState'))+
 'window.test={state,rememberSlip,recoverSlip,submitAll,onClick,onChange};})();');
const {state,rememberSlip,recoverSlip,submitAll,onClick,onChange}=w.test;
const board=w.document.querySelector('#sbnBoard');
const pick={gameId:'abc',sportKey:'basketball_nba',marketType:'h2h',selection:'Boston',label:'Boston ML',game:'Boston @ Denver',units:2.5,odds:125,book:'test',snapshot:{home_team:'Denver',away_team:'Boston',commence_time:'2035-05-01T00:00:00Z'}};
let calls=[],resolve;
w.api={isLoggedIn:()=>true,createPick:body=>new Promise(r=>{calls.push(body);resolve=r})};
function run(change,expected){
 Object.assign(state,{picks:[pick],sport:'NBA',loading:false,error:null,stakeMode:'to_win'});
 rememberSlip();
 state.picks=[];state.stakeMode='risk';
 board.innerHTML='<button class="sbn-chip"></button>';
 board.firstChild.dataset.pick=JSON.stringify({...pick,...change,units:1});
 recoverSlip(board);
 assert.equal(state.picks.length,expected);
 assert.equal(w.sessionStorage.length,0);
}
run({odds:130},0);run({snapshot:{...pick.snapshot,home_team:'Utah'}},0);
run({gameId:'xyz'},0);run({line:2},0);run({book:'other'},0);
run({},1);assert.equal(state.picks[0].units,2.5);assert.equal(state.stakeMode,'to_win');
state.picks.push({...pick,gameId:'past',snapshot:{commence_time:'2021-01-01'}});
const tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
 submitAll();submitAll();await tick();
 assert.equal(calls.length,1);
 const clear=w.document.createElement('button');clear.dataset.clear='1';
 onClick({target:clear});assert.equal(state.picks.length,2);
 resolve({pick:{id:123}});await tick();
 assert.equal(calls.length,1);assert.equal(state.picks.length,1);
 assert.match(state.subError,/closed/);
 state.picks[0].halftime=true;w.api.createPick=()=>{throw Error('fixture')};
 submitAll();await tick();assert(!state.submitting);assert.equal(state.picks.length,1);
 console.log('Exact sign-in recovery, moved lines, changed teams, batch lock, kickoff and failure recovery passed');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>w.close());
