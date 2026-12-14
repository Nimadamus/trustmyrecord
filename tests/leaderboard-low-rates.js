const fs=require('fs'),assert=require('node:assert/strict');
const s=fs.readFileSync('leaderboards/index.html','utf8');
const norm=Function(s.slice(s.indexOf('function num(value)'),s.indexOf('function pct(value)'))+s.slice(s.indexOf('function normalizeEntry(entry)'),s.indexOf('function rankMoveMark(entry)'))+'return normalizeEntry')();
for(const [wins,losses,expected] of [[0,0,null],[1,99,1],[1,199,.5],[0,10,0],[4,4,50]])assert.equal(norm({wins,losses,pushes:7,win_rate:expected}).winRate,expected);
assert.equal(norm({win_rate:0.5}).winRate,.5);
console.log('Canonical low percentages and no-decision rows passed');
