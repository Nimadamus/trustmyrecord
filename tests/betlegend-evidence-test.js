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
