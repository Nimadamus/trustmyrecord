const assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('betlegend-pro/app/index.html','utf8');
const host={},callbacks=[],counts=[];
const retry={addEventListener:(e,f)=>{retry.run=f}};
const api={previewBetLegendProHistoricalMatchup:()=>new Promise(r=>callbacks.push(r))};
const state={sport:'MLB',team_1:'A',team_2:'B'};
const app=Function('window','$','currentPayload','setTimeout','clearTimeout','paintTrail',
 src.slice(src.indexOf('var trailTimer ='),src.indexOf('    /** The period control'))+
 'function trailReady(){return true;}'+src.slice(src.indexOf('async function runTrail()'),src.indexOf('    /** A trail step'))+
 'return {runTrail,scheduleTrail}')({api},id=>id==='trail'?host:retry,()=>({...state}),()=>{},()=>{},v=>counts.push(v.qualifying_games));
(async()=>{
 const one=app.runTrail();
 state.team_1='C';app.scheduleTrail();
 assert(host.hidden);
 state.team_1='A';app.scheduleTrail();
 const two=app.runTrail();
 callbacks[1]({...state,total_meetings:10,qualifying_games:4});await two;
 callbacks[0]({...state,total_meetings:10,qualifying_games:2});await one;
 assert.deepEqual(counts,[4]);
 state.team_2='D';app.scheduleTrail();
 const bad=app.runTrail();callbacks[2]({...state,team_2:'X',total_meetings:5,qualifying_games:4});await bad;
 assert.match(host.innerHTML,/Retry free count/);
 const valid=retry.run();callbacks[3]({...state,total_meetings:4,qualifying_games:0});await valid;
 assert.deepEqual(counts,[4,0]);
 console.log('Late A-B-A responses, team mismatch, retry and zero count passed');
})().catch(e=>{console.error(e);process.exitCode=1});
