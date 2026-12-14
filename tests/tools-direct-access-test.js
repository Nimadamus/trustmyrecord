'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');
const html=fs.readFileSync('tools/index.html','utf8');
const doc=new JSDOM(html).window.document;
const source=[...doc.scripts].find(s=>s.textContent.includes('getBetLegendProStatus')).textContent;
const links=[...doc.querySelectorAll('.tta-direct a')].map(a=>a.getAttribute('href'));
assert.equal(new Set(links).size,13);
for(const href of links)assert.ok(fs.existsSync('.'+href+'index.html'),href);
async function check(status,expected){
 const w=new JSDOM(html,{runScripts:'outside-only'}).window;
 w.api={isLoggedIn:()=>true,getBetLegendProStatus:async()=>status};
 w.eval(source);
 await new Promise(r=>setImmediate(r));
 assert.match(w.document.getElementById('blpAccess').textContent,expected);
 assert.equal(w.document.querySelector('#accountTools').getAttribute('href'),'/sports-simulators/saved/');
 for(const node of w.document.querySelectorAll('[data-member]'))assert.equal(node.textContent,node.dataset.member);
 w.close();
}
const base={access:{entitled:false},eligible:true,balance:9,cost:5,freeAvailable:false};
Promise.all([
 check(base,/costs 5/),check({...base,freeAvailable:true},/is available/),
 check({...base,access:{entitled:true}},/included/),check({...base,isFrozen:true},/unavailable/),
 check({},/Check your report allowance/),check({...base,eligible:false},/unavailable/)
]).then(()=>console.log('13 destinations and six access states passed'));
