const fs=require('node:fs'),assert=require('node:assert/strict');
const js=fs.readFileSync('static/js/trendspotter.js','utf8');
const interval=Function(js.slice(js.indexOf('function rateInterval'),js.indexOf('function confidenceHtml'))+'return rateInterval')();
const sample=(wins,losses,n=wins+losses)=>interval({wins,losses,decided_games:n});
assert.match(sample(0,10),/0.0% to 27.8%/);
assert.match(sample(10,0),/72.2% to 100.0%/);
assert.match(sample(50,50),/40.4% to 59.6%/);
for(const x of [[0,0],[4,4,7],[-1,3],[1.2,1.8],[null,1]])assert.equal(sample(...x),'');
console.log('Wilson bounds and invalid samples passed');
