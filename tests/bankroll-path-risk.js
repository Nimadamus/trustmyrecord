const assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync('betlegend-pro/app/index.html','utf8');
const hit=Function(html.slice(html.indexOf('function hitHalf('),html.indexOf('function riskLabel('))+'return hitHalf')();
const kpis=Function('pct','fmtInt',html.slice(html.indexOf('function ruinShare('),html.indexOf('var simSubmit ='))+'return bankrollKpis')(v=>v*100+'%',String);
for(const n of [3,6,11,14])for(const [p,f,b] of [[.55,.25,100/110],[.6,.12,1.5],[.45,1-Math.sqrt(.5),1]]){
 let exact=0;
 for(let mask=0;mask<2**n;mask++){
  let balance=1,mass=1,min=1;
  for(let i=0;i<n;i++){
   const won=mask&(1<<i);
   balance*=won?1+f*b:1-f;
   min=Math.min(min,balance);
   mass*=won?p:1-p;
  }
  if(min<=.5+1e-12)exact+=mass;
 }
 assert(Math.abs(hit(n,p,Math.log1p(b*f),Math.log1p(-f))-exact)<1e-10);
}
assert.equal(kpis({bust_rate:-1,ruin_rate:4,profit_probability:null,mean_final_bankroll:'0',median_final_bankroll:-1,avg_max_drawdown:2},{}).length,0);
assert.match(kpis({ruin_rate:.1},{})[0].l,/unavailable/);
assert.equal(kpis({ruin_rate:.1},{ruin_threshold_pct:.05})[0].l,'Fell below 5% of start');
assert.equal(kpis({bust_rate:0},{})[0].v,'0%');
console.log('12 exhaustive path checks and incomplete risk response checks passed');
const peak=Function(html.slice(html.indexOf('function peakRisk('),html.indexOf('function riskLabel('))+'return peakRisk')();
for(const n of [1,3,7,13])for(const [p,f,b] of [[.51,.2,1],[.7,.12,2],[.43,.07,.8],[.9,.25,.25]]){
 let risk=0;
 for(let mask=0;mask<2**n;mask++){
  let balance=1,top=1,mass=1,dd=0;
  for(let i=0;i<n;i++){
   const won=mask&(1<<i);
   balance*=won?1+f*b:1-f;
   top=Math.max(top,balance);
   dd=Math.max(dd,1-balance/top);
   mass*=won?p:1-p;
  }
  if(dd>=.2-1e-12)risk+=mass;
 }
 assert(Math.abs(peak(n,p,Math.log1p(f*b),Math.log1p(-f))-risk)<1e-10);
}
assert(Math.abs(peak(100,.55,Math.log1p(.02*100/110),Math.log1p(-.02))-.28772875007572374)<1e-12);
for(const n of [1000]){
 const r=peak(n,.55,Math.log1p(.02*100/110),Math.log1p(-.02));
 assert(r>=.28772875&&r<=1+1e-12);
}
console.log('Peak risk, 16 path sets, independent 100-bet reference and 1000-bet limit passed');
