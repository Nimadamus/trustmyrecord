'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {JSDOM} = require('jsdom');

async function scenario(first) {
  const dom = new JSDOM('<main></main>', {runScripts:'outside-only', url:'https://localhost/'});
  const w = dom.window, pane=w.document.querySelector('main');
  const timers=[];
  let requests=0;
  w.TMRSim = {SimApp:function(){}};
  w.TMRSim.SimApp.prototype.render=function(){};
  w.TMRNbaSim={sport:'nba',nodes:{schedulePane:pane}};
  w.setTimeout=(fn,ms)=>timers.push({fn,ms});
  w.fetch=async (url,opts)=>{
    assert.equal(opts.cache,'no-store');
    requests++;
    if (requests===1 && first==='network') throw new Error('offline');
    const t=new Date(Date.now()+3600000).toISOString();
    const games=requests<3?[]:[{game_id:'a',commence_time:t,home:{key:'CHA',abbr:'CHA'},away:{key:'TOR',abbr:'TOR'},
      betting:{market:{game_id:'a',commence_time:t},moneyline:{basis:'market',book_home_price:104}}}];
    return {ok:true,json:async()=>({sport:'nba',games,generated_at:new Date().toISOString()})};
  };
  w.eval(fs.readFileSync('static/js/tmr-sim-bettor.js','utf8'));
  const settle=()=>new Promise(r=>setImmediate(r));
  await settle();
  assert.equal(timers.length,1);
  assert.equal(timers[0].ms,6500);
  timers.shift().fn();
  await settle();
  assert.equal(requests,2);
  assert.equal(timers.length,0);
  assert.equal(pane.querySelectorAll('.tb-status').length,1);
  pane.querySelector('.tb-more').click();
  await settle();
  assert.equal(requests,3);
  assert.equal(pane.querySelectorAll('.tb-status').length,0);
  assert.match(pane.textContent,/TOR @ CHA/);
  assert.match(pane.textContent,/starts from the no-vig/);
  dom.window.close();
}
(async()=>{await scenario('network');await scenario('empty');console.log('PASS limited retry, manual recovery, fixture and market disclosure')})().catch(e=>{console.error(e);process.exitCode=1;});
