'use strict';
const assert=require('node:assert/strict');
const paired=require('../static/js/sim-paired-scores');
const f=require('../nfl-simulator/accuracy-public.json');
const m=require('../data/mlb-sim-accuracy.json');
const h=require('../data/nhl-evaluation.json');
for (const [sport,data] of [['mlb',m],['nfl',f],['nhl',h]]) {
 const x=paired(sport,data);
 assert.ok(x && x.n>0);
 console.log(sport,x.date,x.n,x.model,x.market);
}
const r={to:'2026-12-01',sim:{games:20,brier:.19,market_games:10,market_brier:.22,model_minus_market_brier:.02}};
assert.equal(paired('nba',r).model.toFixed(3),'0.240');
for(const v of [null,undefined,Infinity,-1]) {
 assert.equal(paired('nba',{...r,sim:{...r.sim,model_minus_market_brier:v}}),null);
}
assert.equal(paired('nfl',{served:{...f.served,market_same_games:{...f.served.market_same_games,games:0}}}),null);
assert.equal(paired('nhl',{live:{...h.live,model_brier:null}}),null);
assert.equal(paired('mlb',{...m,replayedOn:null}),null);
for(const sport of ['nba','nhl','nfl','mlb']) {
 assert.equal(paired(sport,{}),null);
 assert.equal(paired(sport,{...r,stale:true}),null);
}
for (const [model,market,skill] of [[.125,.25,.5],[.25,.25,0],[.375,.25,-.5],[0,0,null],[.25,0,null]]) {
 const x=paired('nba',{...r,sim:{...r.sim,market_brier:market,model_minus_market_brier:model-market}});
 assert.equal(x.skill,skill);
}
