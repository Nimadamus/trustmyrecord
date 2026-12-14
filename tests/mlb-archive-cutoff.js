const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const src=fs.readFileSync('static/js/mlb-history26.js','utf8');
const data=require('../data/mlb-final-2026.json');
const page=new JSDOM('<section id="mlbHistory26" data-mode="results"></section>',{url:'https://tmr.test/?club26=MIL',runScripts:'outside-only'}).window;
const late=data.archive.find(s=>s.stage==='W');
late.committed=Date.parse(late.cutoff)/1000;
data.archive.find(s=>s.stage==='L').title.MIL='150%';
page.fetch=async()=>({ok:true,json:async()=>data});
page.eval(src);
setImmediate(()=>{
 const text=page.document.querySelector('.delta26').textContent;
 assert(text.includes('Unverified cutoff excluded') && !text.includes('62%'));
 assert(!text.includes('150%') && text.includes('Unavailable'));
 console.log('Late archive and impossible title chance excluded');
});
