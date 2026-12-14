const assert = require('node:assert/strict');
const src = require('fs').readFileSync('betlegend-pro/app/index.html','utf8');
function part(a,b) {
 const i=src.indexOf(a),j=src.indexOf(b,i);
 assert(i>=0 && j>i);
 return src.slice(i,j);
}
const ask = Function(part('function esc(v)','function uuid()')+
 part('function billingPill(res)','async function refreshStatus()')+
 part('var UNAVAILABLE_RE', 'var askSubmit =')+
 part('function renderAsk(res)','var askLastKey')+'return renderAsk')();
function report(confidence_rating,sources,billed) {
 return ask({result:{report:{confidence_rating,sources}},billed});
}
const missing=report({level:'High'},[]);
assert.doesNotMatch(missing,/class="meter"|Not charged/);
assert.match(missing,/No sources were supplied/);
assert.match(missing,/Billing status unavailable/);
const valid=report({level:'Medium',score:61},[{label:'<test>',timestamp:'unknown'}],false);
assert.match(valid,/61\/100/);
assert.match(valid,/Timestamp unavailable/);
assert.match(valid,/&lt;test&gt;/);
assert.match(valid,/Not charged/);
for (const score of [0,NaN,101,-1]) assert.doesNotMatch(report({score},[]),/class="meter"/);
console.log('Report evidence, escaped sources, unavailable scores and billing passed');
const times=[{source:'report_generated_at',timestamp:'2025-08-11T16:20:00Z'},
 {source:'historical_games_dataset',timestamp:'2025-02-30T12:00:00Z'},
 {source:'live_odds_snapshot',timestamp:'2025-08-11T10:00:00-06:00'}];
const response=rows=>ask({result:{data_timestamps:rows,report:{}}});
assert.match(response(times),/20 minutes before generation/);
assert.match(response(times),/Historical file updated · Time unavailable/);
assert.match(response(times.concat(times[2])),/Stored odds snapshot · Time unavailable/);
assert.match(response([...times.slice(0,2),{source:'live_odds_snapshot',timestamp:'2025-08-11T17:00:00Z'}]),/after report generation/);
assert.match(response([]),/no verified data timestamp/);
console.log('Ask service timestamps, invalid dates, duplicates and ordering passed');
