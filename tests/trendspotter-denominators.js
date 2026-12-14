'use strict';
const fs = require('node:fs'),assert = require('node:assert/strict');
const js=fs.readFileSync('static/js/trendspotter.js','utf8');
const hash=require('node:crypto').createHash('sha256').update(js).digest('hex').slice(0,12);
assert.ok(fs.readFileSync('trendspotter/index.html','utf8').includes('trendspotter.js?v='+hash));
const helpers=new Function(js.match(/var ROLL_WINDOWS = .*;/)[0]+js.slice(js.indexOf('var MIN_PRICED_GAMES'),js.indexOf('  /* One line under the metrics'))+
 js.slice(js.indexOf('function sampleBreakdown'),js.indexOf('function detailsHtml'))+
 'return {buildChartData,sampleBreakdown}')();
const summary={sample:13,decided_games:12,priced_games:12,unpriced_games:0,pushes:1};
const rows=Array.from({length:12},(_,i)=>({price:i%2?-200:100,outcome:i%2?'win':'loss',date:'2026-01-01'}));
rows.push({price:-110,outcome:'push',date:'2026-01-02'});
const a=helpers.buildChartData(summary,rows,{});
assert.equal(a.units.length,12);
assert.equal(a.breakEven.toFixed(2),'58.33');
rows[0].price=null;
const partial={...summary,priced_games:11,unpriced_games:1};
assert.equal(helpers.buildChartData(partial,rows,{}).breakEven,null);
const data={considered:15,exclusions:{total:2},summary:partial};
assert.match(helpers.sampleBreakdown(data),/15 checked.*2 excluded.*13 matched.*12 decided.*11 decisions with prices/);
assert.doesNotMatch(helpers.sampleBreakdown({...data,considered:1}),/checked/);
console.log('Verified complete and partial coverage, push, count reconciliation and cache key');
