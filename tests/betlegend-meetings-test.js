const assert=require('node:assert/strict'),fs=require('fs'),{JSDOM}=require('jsdom');
const source=fs.readFileSync('betlegend-pro/app/index.html','utf8');
function extract(name){
 const a=source.indexOf('function '+name+'(');
 assert(a>0);
 return source.slice(a,source.indexOf('\n    }',a))+'\n}';
}
const table=Function("const filters={},DASH='—',FIXED_LINE_SPORTS={MLB:1,NHL:1},fmtInt=String,signed=String;"+extract('esc')+extract('meetingsTable')+';return meetingsTable')();
const g={team:'A',opponent:'B',venue:'Home',team_score:3,opponent_score:2,result:'W',closing_total:7,moneyline:110,opponent_moneyline:-120};
const html=table({sport:'MLB',team_1:'A',team_2:'B',team_1_report:{games:[g,{...g,result:'L',venue:null,closing_total_available:false},{...g,team_score:null,result:null,moneyline:null}]}});
const rows=new JSDOM(html).window.document.querySelectorAll('tbody tr');
assert.equal(rows[0].cells[1].textContent,'B at A');
assert.equal(rows[0].cells[5].textContent,'1');
assert.equal(rows[1].cells[1].textContent,'A vs B');
assert.equal(rows[1].cells[4].textContent,'Unverified');
assert.equal(rows[2].cells[3].textContent,'Unavailable');
assert.equal(rows[2].cells[4].textContent,'Unverified');
assert.match(html,/Missing closing total · 1. Missing two-sided moneyline · 1/);
const search=Function('sitSearch','library','const focus=null,STRUCTURAL={},STREAK_TWIN={};'+extract('areaGroups')+';return areaGroups("t1")');
const lib={groups:[{label:'Price',filters:[{label:'Spread at close',id:'spread',help:'Last price',available:true}]}]};
assert.equal(search({t1:'price spread'},lib).length,1);
assert.equal(search({t1:'price pitcher'},lib).length,0);
console.log('Missing scores, conflicting winner, venue, coverage and multi-term search passed');
