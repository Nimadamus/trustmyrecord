const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {JSDOM}=require('jsdom');
const read=file=>fs.readFileSync(file,'utf8');
function segment(src,start,end) {
 const i=src.indexOf(start),j=src.indexOf(end,i);
 assert(i>=0 && j>i);
 return src.slice(i,j);
}
const away={abbr:'A'},home={abbr:'H'};
function cards(sport,d,projected=true){
 const js=read('static/js/'+sport+'-simulator-app.js');
 const src=sport==='nba'?segment(js,'var distributions = d.result','box.appendChild(S.predictionKpis'):
 segment(js,'var volume = projected','ensureHeroCss();');
 const out=[];
 vm.runInNewContext(src,{away,home,d,projected,el:()=>null,box:{appendChild:x=>out.push(x)},
 S:{means:(rows,k)=>rows.map(r=>r.stats[k].mean),kpis:x=>x}});
 return out[0];
}
const stats={points:{mean:111},ftm:{mean:20},fga:{mean:90},tpa:{mean:36},fta:{mean:25}};
const nba={result:{player_distributions:{away:[{stats}],home:[{stats}]}}};
assert.equal(cards('nba',nba)[0].v,'A 50.6%');
assert.equal(cards('nba',nba)[1].s,'H 40.0%');
assert.equal(cards('nba',nba)[2].v,'A 27.8');
assert.equal(cards('nba',nba,false),undefined);
stats.ftm.mean=null;
assert.equal(cards('nba',nba),undefined);
const nhl={matchup:{away,home,projected_shots:{away:24,home:36},starting_goalies:{home:{name:'Test',status:'selected'}}}};
assert.equal(cards('nhl',nhl)[0].v,'40.0%');
assert.equal(cards('nhl',nhl)[1].s,'Test · Your selection');
assert.equal(cards('nhl',nhl,false)[0].v,'Unavailable');
const ts=read('static/js/trendspotter.js');
const ctx={URLSearchParams,esc:x=>x,resultKey:()=> 'team=CHA&sport=NBA&market=total&totalMin=210.5&lastN=20&unknown=drop'};
vm.runInNewContext(segment(ts,'var URL_KEYS =',';')+';'+segment(ts,'function researchLinks(q)','\n  }')+'\n}',ctx);
const doc=new JSDOM(ctx.researchLinks({team:'Charlotte Hornets',market:'total',sport:'NBA'}),{url:'https://tmr.test'}).window.document;
assert.equal(doc.links.length,2);
for(const a of doc.links){
 const params=new URL(a.href).searchParams;
 const original=new URLSearchParams(params.get('sourceTrend'));
 assert.equal(original.get('team'),'CHA');
 assert.equal(original.get('totalMin'),'210.5');
 assert.equal(original.get('lastN'),'20');
 assert(!original.has('unknown'));
}
console.log('Projection profiles, insufficient inputs, goalie status and research transfer passed');
