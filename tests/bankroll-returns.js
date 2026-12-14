'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const app=fs.readFileSync('betlegend-pro/app/index.html','utf8');
const w=new JSDOM(app.replace(/<\/?template[^>]*>/g,''),{runScripts:'outside-only'}).window;
const $=id=>w.document.getElementById(id);
const part=(a,b)=>{const i=app.indexOf(a),j=app.indexOf(b,i);assert(i>=0&&j>i);return app.slice(i,j);};
const edge=w.Function('$',part('function breakEven(odds)','function isValidAmericanOdds')+
 part('function isValidAmericanOdds','\n    }')+'\n    }\n'+part('function updateEdgeNote()', "['simProb','simOdds','simStrategy'")+'return updateEdgeNote;')($);
const check=(p,o,strategy)=>{
 $('simProb').value=p;$('simOdds').value=o;$('simStrategy').value=strategy;edge();
 return $('simSensitivity').textContent;
};
for (const n of [1,3,8,12]) for (const [p,o] of [[50,100],[55,-110],[35,220],[70,-155]]) {
 $('simBets').value=n;$('simStake').value=25;
 const text=check(p,o,'flat');
 const outcomes=[];
 for(let mask=0;mask<2**n;mask++){
  let balance=1,mass=1;
  for(let j=0;j<n;j++){
   const win=mask & (1<<j);
   balance*=win?1+.25*(o>0?o/100:-100/o):.75;
   mass*=win?p/100:1-p/100;
  }
  outcomes.push({balance,mass});
 }
 outcomes.sort((a,b)=>a.balance-b.balance);
 const actual=[...$('simSensitivity').querySelectorAll('div strong')].slice(-3);
 for(const [i,q] of [.1,.5,.9].entries()){
  let sum=0;
  const x=outcomes.find(t=>(sum+=t.mass)>=q-1e-12);
  assert(Math.abs(parseFloat(actual[i].textContent)-100*(x.balance-1))<=.005001, text);
 }
 const half=outcomes.reduce((s,t)=>s+(t.balance<=.5?t.mass:0),0);
 assert(text.includes('or less is '+(half?(100*half).toFixed(2):'0')+'%'),text);
}
console.log('16 exhaustive return distributions passed');
