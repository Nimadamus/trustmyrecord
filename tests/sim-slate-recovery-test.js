'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {JSDOM} = require('jsdom');

async function scenario(first) {
  const dom = new JSDOM('<main></main>', {runScripts:'outside-only', url:'https://localhost/'});
  const w = dom.window, pane=w.document.querySelector('main');
  const timers=[];
  let requests=0;
  let now=Date.now();
  w.Date.now=()=>now;
  w.TMRSim = {SimApp:function(){}};
  w.TMRSim.SimApp.prototype.render=function(){};
  w.TMRNbaSim={sport:'nba',nodes:{schedulePane:pane}};
  w.setTimeout=(fn,ms)=>timers.push({fn,ms});
  w.fetch=async (url,opts)=>{
    assert.equal(opts.cache,'no-store');
    requests++;
    if (requests===1 && first==='network') throw new Error('offline');
    const t=new Date(now+3600000).toISOString();
    const games=requests<3?[]:[{game_id:'a',commence_time:t,home:{key:'CHA',abbr:'CHA'},away:{key:'TOR',abbr:'TOR'},
      betting:{market:{game_id:'a',commence_time:t,captured_at:new Date(now-510000).toISOString()},moneyline:{basis:'market',book_home_price:104}}}];
    if (requests===4) return new Promise(()=>{});
    if (games.length) {
      function copy(id, age) {
        const g=JSON.parse(JSON.stringify(games[0]));
        g.game_id=g.betting.market.game_id=id;
        g.betting.market.captured_at=new Date(now-age).toISOString();
        return g;
      }
      games.push(copy('expired',600000),copy('future',-1),copy('dup',1000),copy('dup',2000),null);
      const earlier=copy('early',1000);
      earlier.commence_time=earlier.betting.market.commence_time=new Date(now+330000).toISOString();
      games.push(earlier);
    }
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
  assert.match(pane.textContent,/run before any market price is read/);
  assert.deepEqual(w.TMRNbaSim.upcomingBoard.map(g=>g.game_id),['a','early']);
  assert.equal(timers[0].ms,30000);
  now+=31000;
  w.document.dispatchEvent(new w.Event('visibilitychange'));
  w.dispatchEvent(new w.Event('pageshow'));
  assert.equal(requests,4);
  assert.equal(w.TMRNbaSim.upcomingBoard.length,0);
  assert.doesNotMatch(pane.textContent,/TOR @ CHA/);
  dom.window.close();
}
(async()=>{await scenario('network');await scenario('empty');console.log('PASS limited retry, manual recovery, fixture and market disclosure')})().catch(e=>{console.error(e);process.exitCode=1;});
