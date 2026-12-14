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
assert.match(check(55,-110,'quarter_kelly'),/1.375%.*6.69%/);
assert.match(check(50,100,'kelly'),/stake is zero/);
assert.match($('simEdgeNote').textContent,/exactly break-even/);
assert.match(check(40,150,'half_kelly'),/stake is zero/);
assert.match(check(60,100,'flat'),/2.000%.*9.61%/);
assert.equal(check(55,0,'flat'),'');
assert.equal(check(55.5,120,'flat'),'');
// Direct enumeration is independent of the preview's binomial recurrence.
for(const n of [1,2,5,10])for(const [pct,odds] of [[55,-110],[40,150],[50,100],[75,-200]]){
 $('simBets').value=n;
 const output=check(pct,odds,'flat');
 let sum=0,min=n+1;
 for(let path=0;path<2**n;path++){
  let bank=1,mass=1,wins=0;
  for(let j=0;j<n;j++){
   const won=path&(1<<j);
   if(won)wins++;
   bank*=won?1+.02*(odds>0?odds/100:-100/odds):.98;
   mass*=won?pct/100:1-pct/100;
  }
  if(bank>1+1e-12){sum+=mass;min=Math.min(min,wins);}
 }
 assert.ok(output.includes((100*sum).toFixed(2)+'% chance'),output);
 assert.ok(output.includes(min+' of '+n+'.'));
}
$('simBets').value=1000;
assert.match(check(1,100,'flat'),/<0.01% chance/);
assert.match(check(99,100,'flat'),/>99.99% chance/);
$('simBets').value=1001;
assert.doesNotMatch(check(55,100,'flat'),/chance/);
const replies={};
w.api={getBetLegendProHistoryDetail:id=>new Promise(resolve=>{replies[id]=resolve;})};
$('libDetail').scrollIntoView=()=>{};
const factory=w.Function('$','skeleton','esc','emptyState',part('var libLoading = false','    // The signed-out first screen.')+'return openLibraryItem;');
const open=factory($,()=>'',String,()=>'<p>Archived</p>');
(async()=>{
 const a=open('1'),b=open('2');
 replies[2]({id:2,kind:'matchup_report',created_at:'2025-01-02T12:00:00Z'});await b;
 const newer=$('libDetail').innerHTML;
 assert.match(newer,/Stored result/);
 replies[1]({id:1,kind:'matchup_report',created_at:'2024-01-02T12:00:00Z'});await a;
 assert.equal($('libDetail').innerHTML,newer);
 const bad=open('3');replies[3]({id:4});await bad;
 assert.match($('libDetail').textContent,/Could not open/);
 console.log('BetLegend sensitivity, break-even, invalid input, late history and mismatched ID checks passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
