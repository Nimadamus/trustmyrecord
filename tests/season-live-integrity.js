const fs=require('node:fs'), assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const code=fs.readFileSync('static/js/lsim-live-count.js','utf8');
async function check(sport,mode) {
 const url='https://localhost/'+sport+'-season-simulator/';
 const html=fs.readFileSync(sport+'-season-simulator/index.html','utf8');
 const stamp=html.match(/<p id="lsimStamp">.*?<\/p>/)[0];
 const w=new JSDOM(stamp,{url,runScripts:'outside-only'}).window;
 const el=w.document.querySelector('p');
 const [_,b,t]=el.textContent.match(/([\d,]+) of (?:the )?([\d,]+) /).map(x=>Number(x.replaceAll(',','')));
 const n=b+(mode==='diff'?1:0);
 const games=Array.from({length:t},(_,i)=>({id:i+1,ref:'n'+i,status:i<n?'final':'scheduled',final:i<n}));
 if(mode==='duplicate') games[1]=games[0];
 const data={season:2026,sport,season_label:'2026-27',schedule:games,games:games.concat({ref:'P',is_postseason:true,status:'final'})};
 if(mode==='wrong') data.season=data.season_label='2025';
 w.fetch=async()=>({ok:true,json:async()=>data});
 w.eval(code);
 if(mode==='race')el.textContent='New projection';
 await new Promise(r=>setImmediate(r));
 assert.equal(el.dataset.liveCount,mode==='race'?undefined:['wrong','duplicate'].includes(mode)?'unavailable':mode,sport+' '+mode);
 if(mode==='diff')assert.ok(el.textContent.includes(n+' completed games'));
 w.close();
}
Promise.all(['nba','nhl','nfl'].flatMap(s=>['match','diff','duplicate','wrong','race'].map(m=>check(s,m)))).then(()=>console.log('15 schedule checks passed'));
