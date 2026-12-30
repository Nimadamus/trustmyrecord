// Offline fixture rendering only. No production account or API requests.
const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const origin='https://review.invalid';
const moment='2026-12-19T12:00:00Z';
const picks=Array.from({length:5},(_,j)=>({league:j%2?'NBA':'NFL',matchup:'Away '+j+' @ Home '+j,selection:'Home '+j+' +3',bet_type:'Spread',start:'2035-01-02T19:00:00Z',odds:-110,units:1}));
const data={generated_at:moment,summary:{picks:80,leagues:['NFL','NBA']},handicappers:Array.from({length:16},(_,i)=>({
  name:'Test record '+i,key:'fixture'+i,source:i%2?'Covers':'X',record:{w:i+20,l:20,p:1},graded:41+i,units:i===0?null:i-10.45,roi:i===2?null:i-10.01,flat_roi:i-10.14,streak:i-5,last10:{units:i-12},picks
}))};
for(const width of [390,1440])for(const route of ['premium','pro/picks']){
 test(route+' '+width,async({page})=>{
   await page.setViewportSize({width,height:860});
   await page.clock.setFixedTime(new Date(moment));
   await page.route('**/*',async r=>{
     const u=new URL(r.request().url());
     if(u.pathname.endsWith('/premium/checkout-status'))
       return r.fulfill({json:{open_to_public:true,email_checkout:true,lifetime_available:true},headers:{'access-control-allow-origin':origin,'access-control-allow-credentials':'true'}});
     if(u.origin!==origin){
       let json=null;
       if(u.pathname.endsWith('/watchdog/stats')) json={accounts_monitored:5000,with_record:4000,graded_picks:150000,generated_at:moment};
       if(u.pathname.endsWith('/pending-board/summary'))json={...data.summary,generated_at:moment,strong_consensus_count:2};
       if(u.pathname.endsWith('/pro/consensus'))json={consensus:[{league:'NFL',matchup:'Away @ Home',selection:'Home +3',proven:4,profitable_proven:3,opposing_proven:2}]};
       if(u.pathname.endsWith('/watchdog/examples'))json={verified_at:moment,examples:[0,1,2,3].map(i=>({account:'Test '+i,platform:'X',market:'Spread',selection:'Home +3',matchup:'Game '+(i%3),odds:-110,result:i===1?'lost':'won',game_at:moment}))};
       return json?r.fulfill({json,headers:{'access-control-allow-origin':origin,'access-control-allow-credentials':'true'}}):r.abort();
     }
     // The scheduled rotation changes these figures daily. Keep the visual fixture
     // reproducible and check the published input independently below.
     if(route==='premium' && u.pathname==='/data/rotation-samples.json')
       return r.fulfill({path:path.join(__dirname,'fixtures','premium-rotation.json')});
     const name=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
     if(!name.startsWith(root+path.sep)||!fs.existsSync(name)||!fs.statSync(name).isFile())return r.abort();
     if(u.pathname==='/pro/picks/'){
       const body=fs.readFileSync(name,'utf8').replace('loadBoard(false);',"document.body.classList.add('is-pro-member');boardData="+JSON.stringify(data)+";drawBoard();");
       return r.fulfill({body,contentType:'text/html'});
     }
     return r.fulfill({path:name});
   });
   await page.goto(origin+'/'+route+'/');
   await page.addStyleTag({content:'*{animation:none!important;transition:none!important}.tmr-lc{visibility:hidden!important}'});
   await page.evaluate(()=>document.fonts.ready);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);
   if(route==='pro/picks'){
     await expect(page.locator('#tbbBoard [data-page="games"]')).toHaveAttribute('aria-current','page');
     await expect(page.locator('#tbbBoard [data-card]')).toHaveCount(5);
     await expect(page.locator('#board')).toHaveScreenshot('games-'+width+'.png');
     await page.locator('#tbbBoard [data-g]').first().click();
     await expect(page.locator('#tbbBoard [data-side]')).toHaveCount(4);
     await page.locator('#tbbBoard [data-back]').first().click();
     await page.locator('#tbbBoard [data-page="leaderboard"]').click();
     await expect(page.locator('.tbb-right h3')).toHaveText('Test record 15');
     await expect(page.locator('#tbbBoard tr[data-sel]').last()).toHaveAttribute('data-sel','fixture0');
     await page.locator('#tbbBoard [data-pick="fixture6"]').click();
     await expect(page.locator('.tbb-right h3')).toHaveText('Test record 6');
     await expect(page.locator('.tbb-right .tbb-picks>li')).toHaveCount(5);
     expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);
   }else{
     await expect(page.locator('.grades article')).toHaveCount(3);
     await expect(page.locator('.grades .selection')).toHaveCount(4);
     await expect(page.locator('#researchEvidence')).toHaveScreenshot(route.replace('/','-')+'-grades-'+width+'.png');
     if(route==='premium'){
       const published=JSON.parse(fs.readFileSync(path.join(root,'data/rotation-samples.json'),'utf8'));
       for(const [tool,key] of [['watchdog','watchdog'],['trends','trends'],['models','models']]){
         expect(published[key].length).toBeGreaterThan(0);
         const card=page.locator('#tools [data-tool="'+tool+'"]');
         await card.scrollIntoViewIfNeeded();
         await expect(card.locator('.trot-card')).toBeVisible();
       }
       await expect(page.locator('#proHeroCta')).toHaveText('Continue for $49.99/month');
       await expect(page.locator('#pricing [data-pro-buy="monthly"]')).toHaveText('Continue for $49.99/month');
       await expect(page.locator('#pricing [data-pro-buy="monthly"]')).toBeEnabled();
       await expect(page.locator('#tools .pm-tool')).toHaveCount(6);
       // Capture tall sections from their heading, with the sticky header above the content.
       async function alignSection(selector){
         await page.locator(selector).evaluate(el=>window.scrollTo({top:window.scrollY+el.getBoundingClientRect().top-96,behavior:'instant'}));
         const heading=page.locator(selector+' h2').first();
         await expect(heading).toBeInViewport();
         expect((await heading.boundingBox()).y).toBeGreaterThan(78);
       }
       await alignSection('#tools');
       await expect(page.locator('#tools')).toHaveScreenshot('tools-'+width+'.png');
       await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
       await expect(page.locator('.pm-head')).toHaveScreenshot('offer-'+width+'.png');
       await alignSection('#pricing');
       await expect(page.locator('#pricing')).toHaveScreenshot('pricing-'+width+'.png');
     }
   }
 });
}
