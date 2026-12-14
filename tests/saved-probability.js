const fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync('static/js/tmr-saved-sims.js','utf8');
const check=Function(source.slice(source.indexOf('function winProbability'),source.indexOf('function configChips'))+'return winProbability;')();
const model={away:{abbr:'ABC',name:'Away'},home:{abbr:'DEF',name:'Home'}};
for (const text of ['XYZ 60%','ABC -12%', 'ABC 105%', 'ABC 55% or 65%', 'ABC 12% extra','-5%', '−5%']) {
 assert.equal(check(model,{winner:'Home',winProbability:text}),null);
}
assert.equal(check(model,{winner:'Outside',winProbability:'44%'}),null);
assert.equal(check(model,{winner:'Home',winProbability:'ABC 51.5%'}).team,'Away');
assert.equal(check(model,{winner:'Home',winProbability:'51.5%'}).team,'Home');
assert.equal(check({...model,away:{abbr:'DEF',name:'Other'}},{winProbability:'DEF 55%'}),null);
console.log('Probability association checks passed');
