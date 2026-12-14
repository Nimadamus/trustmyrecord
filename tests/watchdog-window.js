const assert=require('node:assert/strict'),s=require('fs').readFileSync('static/js/tmr-web-watchdog.js','utf8');
const metric=Function('count',s.slice(s.indexOf('function windowMetrics'),s.indexOf('let perfTimer'))+'return windowMetrics;')(n=>Number.isSafeInteger(n)&&n>=0);
const row={w:5,l:3,p:2,picks:10,at_posted_price:5,at_reference_price:2,graded_without_price:3,risked:7,roi_pct:10,units:.7};
assert.deepEqual(metric(row),{valid:true,priced:true,decisions:8,rate:'62.5%'});
for (const key of ['roi_pct','risked','units','at_reference_price','graded_without_price']) assert(!metric({...row,[key]:42}).valid);
assert.equal(metric({...row,picks:11}),null);
console.log('Reconciled decision, price and risk denominators passed');
