const assert=require('node:assert/strict');
const ui=require('../static/js/league-season-sim');
const team={name:'A & B',abbr:'AB',direct:.4,play_in:.3,playoffs:.55,round2:.2,conf_final:.1,final:.05,champion:.02};
const nba={sport:'nba',runs:100,teams:[team]};
const nhl={sport:'nhl',runs:100,teams:[{...team,playoffs:.7}]};
for(const render of [ui.seasonTables,ui.oddsTable]){
 const html=render(nba);
 assert.match(html,/15 \/ 30 · 50%/);
 assert.match(html,/20 \/ 55 · 36.4%/);
 assert.match(html,/2 \/ 5 · 40%/);
 assert.match(html,/A &amp; B/);
 assert.match(render(nhl),/Wild card.*30 \/ 100 · 30%/);
 assert.doesNotMatch(render({...nba,sport:'nhl'}),/club-path/);
 for(const patch of [{champion:.06},{direct:null},{play_in:.301},{round2:NaN},{playoffs:.8}]){
   assert.doesNotMatch(render({...nba,teams:[{...team,...patch}]}),/club-path/);
 }
 assert.match(render({...nba,teams:[{...team,final:0,champion:0}]}),/No qualifying runs/);
}
for(const bad of [null,undefined,-.01,1.01,NaN])assert.equal(ui.pct(bad),'—');
assert.equal(ui.pct(.0002),'&lt;0.1%');
assert.equal(ui.pct(.9999),'&gt;99.9%');
assert.equal(ui.pct(1),'100%');
console.log('Conditional denominators, missing and inconsistent paths, tails passed');
