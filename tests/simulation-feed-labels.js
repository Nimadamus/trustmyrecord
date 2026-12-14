const assert=require('node:assert/strict'),html=require('fs').readFileSync('sports-simulators/today/index.html','utf8');
const row=Function(html.slice(html.indexOf('var ENT ='),html.indexOf('  var find =')).replace(/var refresh=document.*;/,'')+'return row')();
const r={sport:'mlb',game_date:'2026-12-14',away:{abbr:'CWS',score:6},home:{abbr:'BAL',score:5},n_sims:1};
const output=row(r);
assert(output.includes('Simulation slate date 2026-12-14')&&!output.includes('1 simulations'));
assert(row({...r,n_sims:10}).includes('10 simulations'));
console.log('Slate date and count labels passed');
