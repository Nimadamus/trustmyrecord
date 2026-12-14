const P=require('../static/js/playoff-bracket'),assert=require('node:assert/strict');
const seriesCfg={league:'nba',prob:{k:['a','b'],p:[[0,.61],[.55,0]]}};
let independent=0;
for(let bits=0;bits<128;bits++){
 let wins=0,mass=1;
 for(let i=0;i<7;i++){
  const home=[0,1,4,6].includes(i),prob=home?.61:.45;
  if(bits&(1<<i)){wins++;mass*=prob;}else mass*=1-prob;
 }
 if(wins>=4) independent+=mass;
}
assert(Math.abs(independent-P.seriesP(seriesCfg,'a','b'))<1e-12);
console.log('Series sum matches 128 independent paths');
