const fs=require('fs'),assert=require('node:assert/strict');
const src=fs.readFileSync('handicappers/index.html','utf8');
const fn=name=>{const i=src.indexOf('function '+name+'(');assert(i>0);return src.slice(i,src.indexOf('\n        }',i)+10)};
const stats=Function('window','normalizeSportName','extractSports',`
 const VOID_PICK_STATUSES=new Set(['void','cancelled']), DIRECTORY_MIN_GRADED=1;
 ${['pickNumber','pickPrice','pickRisk','pickPL','completeSum','statsFromPicks','isDirectoryEligible','gradedCount','buildComparator'].map(fn).join('\n')}
 ${src.slice(src.indexOf('const SORT_KEYS ='),src.indexOf('function buildComparator('))}
 return {pickRisk,pickPL,statsFromPicks,isDirectoryEligible,buildComparator}
`)({},()=>null,()=>[]);
assert(!stats.isDirectoryEligible({stats:{gradedPicks:0,totalPicks:2}}));
assert(stats.isDirectoryEligible({stats:{wins:0,losses:0,pushes:1}}));
const row={_status:'won',units:2,odds_snapshot:-125};
assert.equal(stats.pickRisk(row),2.5);
assert.equal(stats.pickPL(row),2);
assert.equal(stats.pickPL({...row,odds_snapshot:125}),2.5);
const missing={_status:'lost',units:1};
const incomplete=stats.statsFromPicks({},[row,missing]);
assert.equal(incomplete.units,null);assert.equal(incomplete.roi,null);
const closed=stats.statsFromPicks({},[row,{...missing,result_units:-1}]);
assert.equal(closed.units,1);assert.equal(closed.roi,null);
for (const field of ['units','winRate','roi']) for(const dir of ['asc','desc']){
 const sorted=[null,0,-1,1].map(v=>({stats:{[field]:v}})).sort(stats.buildComparator(field,dir));
 assert.deepEqual(sorted.map(r=>r.stats[field]),dir==='asc'?[-1,0,1,null]:[1,0,-1,null]);
}
console.log('Directory eligibility, missing prices, settled units and bidirectional sorting passed');
