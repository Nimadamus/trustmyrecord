'use strict';
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const read = name => fs.readFileSync(require.resolve('../static/js/'+name+'.js'),'utf8');
const js = read('model-builder-shell');
const risk = vm.runInNewContext('('+js.slice(js.indexOf('function dailyRisk('),js.indexOf('function renderResults(')).trim()+')');
const context = {window:{},document:{addEventListener(){}}};
vm.runInNewContext(read('tmr-sim-bettor'), context);
const B = context.window.TMRSimBettor;
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);
function points(days) {
  let total=0;
  return days.map((day_units,i)=>({date:'2026-01-0'+(i+1),day_units,cumulative_units:total+=day_units}));
}
// Independent brute force over every start and end, including starting equity.
for(let i=0;i<3125;i++){
  const days=Array.from({length:5},(_,j)=>Math.floor(i/5**j)%5-2);
  const r=risk(points(days));
  let dd=0;
  for(let j=0;j<5;j++) for(let k=j+1;k<=5;k++)
    dd=Math.max(dd,-days.slice(j,k).reduce((a,b)=>a+b,0));
  close(r.drawdown,dd);
  close(r.worst,Math.min(...days));
  close(r.withoutBest,days.sort((a,b)=>a-b).slice(0,-1).reduce((a,b)=>a+b,0));
}
const rounded=points([1.01,-.31]);
rounded[1].cumulative_units=.71;
close(risk(rounded).worst,-.31);
assert.equal(risk(rounded.reverse()),null);
assert.equal(risk(points([1,NaN])),null);
assert.equal(risk(points([1,2]).map(r=>({...r,day_units:5}))),null);
let cases=0;
for(const odds of [-250,-110,-100,100,120,300]){
  for(let w=1;w<=12;w++)for(let l=1;l<=12;l++)for(let push=0;push<=4;push++){
    const mass=w+l+push;
    const x=B.split([[1,w/31],[0,push/31],[-1,l/31]],0);
    const r=B.evSummary(x.above/(x.above+x.below),odds,x.at);
    const profit=odds<0?100/-odds:odds/100;
    close(r.evPct,100*(w*profit-l)/mass);
    close(r.be,1/(profit+1));
    const k=25*(w-l/profit)/(w+l);
    assert.ok(Math.abs(r.qKelly-Math.max(0,Math.min(k,3)))<=.05000001);
    cases++;
  }
}
close(B.split([[1,0.33],[0,0.33],[-1,0.33]],0).at,1/3);
close(B.split([[0,1]],.01).below,1);
console.log('PASS',cases,'EV, break-even and Kelly cases, 3125 daily equity paths, rounding and invalid inputs');
