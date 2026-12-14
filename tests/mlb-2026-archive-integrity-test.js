const assert=require('node:assert/strict');
const data=require('../data/mlb-final-2026.json');
const clubs=new Set(data.teams.map(t=>t.espn_abbr));
assert.equal(clubs.size,30);
assert.equal(data.teams.reduce((n,t)=>n+t.w,0),2429);
assert.equal(data.teams.reduce((n,t)=>n+t.l,0),2429);
assert.equal(data.series.length,11);
assert.deepEqual(data.archive.map(s=>s.stage),['F','D','L','W']);
for(const snap of data.archive){
 assert(snap.committed*1000<Date.parse(snap.cutoff));
 assert.match(snap.revision,/^[0-9a-f]{40}$/);
 if(snap.stage==='D'){
  assert.equal(snap.title,null,'Stale Division Series forecast must remain excluded');
  continue;
 }
 const field=new Set(data.series.filter(s=>s.round===snap.stage || snap.stage==='F').flatMap(s=>[s.a,s.b]));
 assert.deepEqual(new Set(Object.keys(snap.title)),clubs);
 assert.deepEqual(new Set(Object.keys(snap.title).filter(k=>snap.title[k]!=='0%')),field);
}
const final=data.archive[3];
assert.equal(final.title.MIL,'62%');
assert.equal(final.title.TB,'38%');
console.log('Archived fields, record totals, timestamps and excluded stale round passed');
