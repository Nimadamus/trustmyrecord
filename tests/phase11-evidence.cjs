'use strict';
// Offline browser checks. No fixture is included in the deployed scripts.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'..');
const base='https://trustmyrecord.com';
const fixture=process.env.TMR_SAMPLE_DIR;
const snapshot=name=>JSON.parse(fs.readFileSync(path.join(fixture,name+'-snapshot.json'),'utf8'));
const stats=fixture?snapshot('stats'):{
  accounts:401,accounts_discovered:401,accounts_monitored:105,accounts_with_verified_pick:80,
  with_record:64,graded_picks:1200,pending_picks:12,platforms:1,posts_captured:455,
  generated_at:'2026-11-15T16:30:00Z',sources:[{source:'Forum',accounts_monitored:105,graded_picks:1200,pending_picks:12}]
};
const home=fixture?snapshot('home'):{metrics:{total_members:123,pick_makers:88,total_graded_picks:456},generated_at:stats.generated_at};
const examples=Array.from({length:4},(_,i)=>({account:'Sample',platform:'Forum',game_at:stats.generated_at,matchup:'Team A vs Team B',selection:'B',odds:-110,result:i===1?'lost':'won'}));
const number=n=>n.toLocaleString('en-US');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {
  for(const width of [390,1366]){
   const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
   page.setDefaultTimeout(6500);
   await page.route('**/*',async route=>{
     const u=new URL(route.request().url()),p=u.pathname;
     if(p.endsWith('/watchdog/stats'))return route.fulfill({json:stats});
     if(p.endsWith('/home-bootstrap'))return route.fulfill({json:home});
     if(p.endsWith('/watchdog/examples'))return route.fulfill({json:{verified_at:stats.generated_at,examples}});
     if(u.origin===base && !p.startsWith('/api/')){
       const file=path.resolve(root,'.'+p+(p.endsWith('/')?'index.html':''));
       if(file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});
     }
     return route.fulfill({json:{}});
   });
   for(const url of ['/','/premium/','/pro/board/','/pro/picks/','/web-watchdog/']){
     await page.goto(base+url,{waitUntil:'domcontentloaded'});
     const check=async(selector,expected)=>{
       await page.waitForFunction(([s,t])=>document.querySelector(s)?.textContent.includes(t),[selector,expected]).catch(async e=>{
         throw Error(url+' '+selector+' expected '+expected+' saw '+await page.locator(selector).first().textContent());
       });
     };
     if(url==='/'){
       await check('#memberSnapshot','PT');
       await check('#wdSnapshot',number(stats.accounts_monitored));
       await check('#tmrStatMembers',number(home.metrics.total_members));
       await check('#tmrStatCappers',number(home.metrics.pick_makers));
       await check('#tmrStatPicks',number(home.metrics.total_graded_picks));
     }else{
       await check('#researchEvidence','Posted odds -110');
       const box=page.locator('#researchEvidence');
       assert(await box.isVisible(),url);
       assert(await box.evaluate(e=>e.scrollWidth<=e.clientWidth+1),url);
       assert.match(await box.innerText(),/Lost/);
       assert.match(await box.innerText(),/Won/);
       if(url==='/web-watchdog/'){
         await check('#clock','Snapshot');
         await check('#graded',number(stats.graded_picks));
         await check('#monitored',number(stats.accounts_monitored));
       }else{
         await check('[data-pxh="accounts"]',number(stats.accounts_discovered));
         await check('#researchEvidence',number(stats.accounts_monitored));
       }
     }
     console.log('PASS',width,url);
   }
   await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
