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
