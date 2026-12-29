'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {rank,value,numeric,metrics} = require('../static/js/watchdog-ranking');
for(const v of [null,undefined,NaN,Infinity,'',' ','n/a','—','10x',false]) assert.equal(numeric(v),null);
assert.equal(numeric('−13.05%'),-13.05);
assert.equal(numeric('+1.23u'),1.23);
const rows=Array.from({length:501},(_,i)=>({
  units:i===27?null:(i-250)/10, graded:501-i, roi:i===2?null:(i-300)+'%', flat_roi:300-i,
  name:'Handle '+i,source:'Source '+i,record:{w:500-i,l:i},key:'c'+i,streak:i-220,last10:{units:300-i},shown:{length:i+1}
}));
for(const key of Object.keys(metrics)){
  for(const dir of [1,-1]){
    const result=rank(rows,{key,dir});
    for(let i=1;i<result.length;i++){
      const a=value(result[i-1],key),b=value(result[i],key);
      assert.ok(b===null || (a!==null && (dir===1?a<=b:a>=b)),key);
    }
    if(key==='units') assert.equal(result.at(-1).key,'c27');
    if(key==='roi') assert.equal(result.at(-1).key,'c2');
  }
}
assert.equal(rank(rows,{key:'units',dir:-1})[0].key,'c500');
assert.equal(value({record:{w:1,l:3,p:1}},'pct'),25);
assert.equal(value({record:{w:0,l:0}},'pct'),null);
const load=p=>fs.readFileSync(require('node:path').join(__dirname,'..',p),'utf8');
const page=load('pro/picks/index.html');
for(const marker of ['accounts_monitored','watchdesk.css','tmr-betting-board.css','tmr-betting-board.js','TMRBettingBoard.mount(','S.authFetch(API + \'/pro/pending-board\'','id="tbbBoard"'])assert.ok(page.includes(marker),marker);
const board=load('static/js/tmr-betting-board.js');
for(const marker of ["games: 'Games', leaderboard: 'Leaderboard', following: 'Following'","ls: { k: 'units', d: -1 }",'data-follow','PER_PAGE = 25'])assert.ok(board.includes(marker),marker);
const premium=load('premium/index.html');
for(const marker of ['id="proHeroCta"','id="proManage"','id="proResume"','id="pmValueCalc"','data-tool="blp"','data-tool="watchdog"','data-tool="sims"','$49.99','$500','studio.css'])assert.ok(premium.includes(marker),marker);
assert.ok(load('static/js/studio-research-evidence.js').includes('groups.get(key)'));
for(const f of ['pro/picks','pro/board','premium','web-watchdog']){
  const html=load(f+'/index.html');
  for(const [,attrs,code] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)){
    if(!/src=|application\/|text\/template/i.test(attrs))new Function(code);
  }
}
console.log('Watchdog ranking and Pro templates passed.');
