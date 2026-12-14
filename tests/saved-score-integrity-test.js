const {JSDOM}=require('jsdom');
const assert=require('node:assert/strict'),fs=require('node:fs');
const w=new JSDOM('',{url:'https://tmr.test/',runScripts:'outside-only'}).window;
const source=fs.readFileSync('static/js/tmr-saved-sims.js','utf8');
w.eval(source.split("if (document.readyState === 'loading')")[0]+'window.render=x=>cardHtml(model(x));})();');
for(const sport of ['nba','nfl','nhl','mlb']){
 function render(extra){
  const row={id:91,simulation_type:sport==='mlb'?'game':sport+'_game',created_at:'2026-01-03T00:00Z',
   input_parameters:{away:'A',home:'B'},summarized_result:{awayTeam:'A',homeTeam:'B',awayAbbr:'A',homeAbbr:'B',awayScore:3,winner:'A',...extra}};
  w.document.body.innerHTML=w.render(row);
  return w.document.body;
 }
 for(const value of [undefined,null,' ',false,-1,'--']){
  let card=render({homeScore:value,winProbability:'A 131%'});
  assert(!card.querySelector('.is-win'));
  assert(!card.textContent.includes('Score total'));
  assert(!card.textContent.includes('131%'));
 }
 assert(render({homeScore:0}).textContent.includes('Score total3'));
 assert(render({homeScore:3}).textContent.includes('Level'));
 assert(render({scoreKind:'projected',awayScore:4.1,homeScore:4.8}).textContent.includes('by 0.7'));
}
console.log('Four leagues passed missing, invalid, shutout, tie and decimal scores');
