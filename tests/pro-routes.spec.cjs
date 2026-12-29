const {test,expect}=require('@playwright/test');
const path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'..'),origin='https://review.invalid';
const moment='2026-12-19T12:00:00Z';
const leagues=['NFL','NBA','MLB','NHL','NCAAF','NCAAB','WNBA','Premier League'];
const players=leagues.map((league,i)=>({name:'Record '+i,key:'key'+i,source:'Covers',record:{w:40+i,l:30,p:0},graded:70+i,units:i===1?null:i-2.45,roi:i+1,flat_roi:i+2,splits:{k:{[league+'|Spread|']:[40+i,30,0,i===1?0:i-2.45]}},picks:[{league,selection:'Fixture '+i,matchup:'Away @ Home',bet_type:'Spread',start:'2030-12-20T23:00:00Z',units:1,odds:-110}]}));
const stats={generated_at:moment,accounts_monitored:8,with_record:8,graded_picks:588};
async function setup(page,width){
 const ctrl={state:'monthly',errors:[],calls:[],writes:[]};
 page.on('pageerror',e=>ctrl.errors.push(e.message));
 await page.setViewportSize({width,height:860});
 await page.clock.setFixedTime(new Date(moment));
 await page.route('**/*',async r=>{
   const req=r.request(),u=new URL(req.url()),p=u.pathname,s=ctrl.state;
   if(!['GET','OPTIONS'].includes(req.method())){if(p!=='/api/activation/pulse') ctrl.writes.push(p);return r.abort()}
   if(p.includes('/api/')){
     ctrl.calls.push(p);
     const sub={source:s==='gift'?'gift':'stripe',status:s==='past_due'?s:'active',cancel_at_period_end:s==='ending',billing_period:s==='annual'?'yearly':'monthly'};
     const board=ctrl.board||{generated_at:moment,summary:{leagues,picks:8},handicappers:s==='empty'?[]:players,games:[]};
     const bodies={'/api/premium/me':{subscription:s==='free'?null:sub,can_manage_billing:s!=='gift'&&s!=='free'},'/api/pro/pending-board':board,'/api/pro/pending-board/summary':board.summary,'/api/pro/watchdog/stats':stats,'/api/pro/watchdog/following':{keys:[]},'/api/pro/consensus':{consensus:[]},'/api/premium/checkout-status':{open_to_public:true}};
     return r.fulfill({json:bodies[p]||{},status:s==='denied'&&p==='/api/pro/pending-board'?403:200,headers:{'access-control-allow-origin':origin,'access-control-allow-credentials':'true'}});
   }
   if(u.origin!==origin)return r.abort();
   if(p.includes('/tmr-session.'))return r.fulfill({contentType:'application/javascript',body:'window.TMRSession={api:"/api",getAccessToken:()=>null,resolveUser:async()=>({state:'+(s==='guest'?'\x22signed-out\x22':'\x22ok\x22')+',user:{username:\x22Preview\x22}}),getCachedUser:()=>null,hasTokens:()=>'+(s!=='guest')+',authFetch:(url,opt)=>fetch(url,opt)}'});
   const file=path.resolve(root,'.'+p+(/\/$/.test(p)?'index.html':''));
   return file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?r.fulfill({path:file}):r.abort();
 });
 return ctrl;
}
for(const width of [390,1440]) test('member routes '+width,async({page})=>{
 test.setTimeout(180000); page.setDefaultTimeout(15000);
 const c=await setup(page,width);
 const open=async(q='',s='monthly',base='/pro/picks/')=>{
   c.state=s;c.calls=[];
   await page.goto(origin+base+q,{waitUntil:'domcontentloaded'});
   await expect(page.locator('h1:visible').first()).toBeVisible({timeout:9000});
   if(!['guest','free','denied'].includes(s))await expect(page.locator('#tbbBoard .tbb-pages')).toHaveCount(1,{timeout:9000});
   expect(c.errors).toEqual([]);expect(c.writes).toEqual([]);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),q+s).toBe(0);
 };
 const chip=lg=>page.locator('#tbbBoard [data-lg="'+lg+'"]'),current=v=>expect(page.locator('#tbbBoard [data-page="'+v+'"]')).toHaveAttribute('aria-current','page');
 for(const [i,lg] of leagues.entries()){
   await open('?view=cappers&league='+encodeURIComponent(lg)+'&src=leaderboards#board');
   await expect(chip(lg)).toHaveAttribute('aria-pressed','true');
   await expect(page.locator('.tbb-right h3')).toHaveText('Record '+i);
   await expect(page.locator('#tbbBoard tr[data-sel]')).toHaveCount(1);
 }
 for(const s of ['annual','gift','ending','past_due','monthly']){
   await open('?league=nfl&min=25&view=legacy&utm_source=preview',s);
   await current('games');
   await expect(chip('NFL')).toHaveAttribute('aria-pressed','true');
   await expect(page.locator('#tbbBoard [data-set="min"]')).toHaveValue('25');
 }
 for(const q of ['?league=unknown','?from=checkout','?src=leaderboards#board','?purchase=canceled']){
   await open(q);await current('games');await expect(page.locator('#tbbBoard [data-card]')).toHaveCount(leagues.length);
 }
 await open('?view=cappers&league=all');await expect(page.locator('.tbb-right h3')).toHaveText('Record 7');
 await open('?league=NFL','monthly','/pro/picks/index.html');
 await chip('NBA').click();
 await page.locator('#tbbBoard [data-page="leaderboard"]').click();
 await expect(chip('NBA')).toHaveAttribute('aria-pressed','true');
 for(const [v,to] of [['consensus','games'],['following','following'],['games','games'],['picks','games'],['cappers','leaderboard']]){await open('?view='+v+'&league=NFL');await current(to)}
 await open('?view=find&league=NFL');
 await open('','empty');
 await expect(page.locator('#tbbBoard .tbb-empty')).toBeVisible();
 await open('?capper=key3&league=NHL');
 await expect(page.locator('#wdPanel')).toBeVisible();
 await page.goto(origin+'/pro/picks/?purchase=success&session_id=fixture');
 await expect(page.locator('#wdHello')).toBeVisible();
 for(const s of ['guest','free','denied']){
   await open('?league=NFL',s);
   await expect(page.locator('#proBoard')).not.toContainText('Fixture ');
   if(s==='denied')await expect(page.locator('#proBoard')).toContainText('could not load');
   else expect(c.calls).not.toContain('/api/pro/pending-board');
 }
 for(const s of ['guest','free','monthly','annual','ending','gift','past_due']){
   c.state=s;await page.goto(origin+'/premium/');
   if(s==='guest'||s==='free')await expect(page.locator('#pricing')).toContainText('$49.99');
   else await expect(page.locator('body')).toHaveClass(/is-pro-member/);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),s).toBe(0);
 }
 expect(c.errors).toEqual([]);expect(c.writes).toEqual([]);
});

for(const width of [390,1440]) test('all headings and pages '+width,async({page})=>{
 test.setTimeout(100000);
 const c=await setup(page,width);
 const rows=Array.from({length:19},(_,i)=>({
   ...players[0],key:'f'+i,name:'Player '+(100+i),source:i%2?'Covers':'X',graded:80+i,
   record:{w:50+i,l:30,p:0},units:i===9?null:i-10.75,
   last10:{units:i===5?null:9.7-i},streak:i===2?null:i-11,
   roi:i===4?null:4.75-i,flat_roi:i===3?null:i-3.3,
   picks:Array.from({length:i+1},(_,j)=>({...players[0].picks[0],matchup:'Match '+i+' @ '+j}))
 }));
 c.board={handicappers:rows,summary:{leagues:['NFL'],picks:190},generated_at:moment};
 await page.goto(origin+'/pro/picks/?view=cappers');
 const keys=()=>page.locator('#tbbBoard tr[data-sel]').evaluateAll(rs=>rs.map(r=>r.dataset.sel));
 await expect(page.locator('.tbb-right h3')).toHaveText('Player 118');
 for(const key of ['units','win','graded','pending','name']){
   const val=r=>key==='win'?r.record.w/(r.record.w+r.record.l):key==='pending'?r.picks.length:r[key];
   for(const dir of key==='name'?[1,-1]:key==='units'?[1,-1]:[-1,1]){
     const ordered=[...rows].sort((a,b)=>{const x=val(a),y=val(b);return (x===null)-(y===null)||dir*(x>y?1:x<y?-1:0)});
     await page.locator('#tbbBoard th [data-ls="'+key+'"]').dispatchEvent('click');
     expect(await keys(),key+' '+dir).toEqual(ordered.map(r=>r.key));
   }
 }
 await page.selectOption('#tbbBoard [data-set="src"]','Covers');await page.selectOption('#tbbBoard [data-set="min"]','25');
 await page.locator('#tbbBoard th [data-ls="units"]').dispatchEvent('click');
 await page.fill('#tbbBoard [data-q]','Player 11');expect(await keys()).toEqual(['f17','f15','f13','f11']);
 await page.locator('#tbbBoard [data-pick="f15"]').click();
 await expect(page.locator('.tbb-right h3')).toHaveText('Player 115');
 await expect(page.locator('.tbb-right .tbb-picks>li')).toHaveCount(16);
 expect(c.errors).toEqual([]);expect(c.writes).toEqual([]);
});
