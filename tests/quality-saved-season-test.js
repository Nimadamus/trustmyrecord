const {JSDOM}=require('jsdom');
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync('static/js/'+f+'.js','utf8');
const w=new JSDOM('',{url:'https://tmr.test/',runScripts:'outside-only'}).window;
w.eval(read('tmr-saved-sims').split("if (document.readyState === 'loading')")[0]+'window.render=x=>cardHtml(model(x));})();');
for(const sport of ['nba','nhl','mlb','nfl']){
 const linked=['nba','nhl'].includes(sport);
 const row={id:91,simulation_type:sport==='mlb'?'game':sport+'_game',created_at:new Date().toISOString(),
 input_parameters:{away:'A',home:'B',venue:'neutral',homeOut:['player1','player2'],sims:2000},
 summarized_result:{awayTeam:'A',homeTeam:'B',seed:82}};
 w.document.body.innerHTML=w.render(row);
 const get=act=>new URL(w.document.querySelector('[data-action="'+act+'"]').href).searchParams;
 if(linked){
  assert.equal(get('view').get('seed'),'82');
  assert.equal(get('view').get('shared'),'1');
  assert.equal(get('view').get('homeOut'),'player1,player2');
  assert.equal(get('view').get('venue'),'neutral');
  assert(!get('rerun').has('seed')&&!get('rerun').has('shared'));
  delete row.summarized_result.seed;
  w.document.body.innerHTML=w.render(row);
  assert(!w.document.querySelector('[data-action="view"]'));
 } else {
  assert.equal(get('view').get('mode'),'view');
  assert.equal(get('rerun').get('mode'),'rerun');
 }
}
const ui=require('../static/js/league-season-sim');
const result={sport:'nhl',teams:['A','B'].map(abbr=>({abbr,name:abbr,conference:'East',division:'A',points_mean:90,wins_mean:40}))};
const input={sport:'nhl',schedule:[false,true].map(extra_time=>({home:'A',away:'B',home_score:2,away_score:1,final:true,extra_time}))};
assert.match(ui.seasonTables(result,input),/2 GP · 1 pts/);
assert.match(ui.seasonTables(result,input),/2 GP · 4 pts/);
result.sport='nba';
result.teams.forEach(t=>Object.assign(t,{direct:0.4,playoffs:0.65}));
assert.match(ui.seasonTables(result),/25% via play-in/);
assert.match(ui.stamp(result,{}),/unavailable/);
console.log('Saved links across four leagues, NHL OT points, NBA play-in paths and missing timestamps passed');
