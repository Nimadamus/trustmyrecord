// Run with node tests/root-zoo-sidebar.cjs. Serve the checkout in memory.
// Use deterministic responses for the same UI paths as the public and member pages.
// Only scroll the document when testing the widget column. Scrolling individual
// controls into view would also scroll a clipped ancestor and mask this bug.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {
 const page=await browser.newPage({serviceWorkers:'block'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
   const url=new URL(route.request().url()),p=url.pathname;
   if(url.host!=='local.test')return route.abort();
   if(p.endsWith('/avatar'))return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><circle cx="20" cy="14" r="8" fill="#7088a1"/><circle cx="20" cy="39" r="15" fill="#7088a1"/></svg>'});
   const file=path.resolve(root,'.'+(p==='/root-zoo/'?p+'index.html':p));
   if(file.startsWith(root+path.sep) &&
      (/^\/root-zoo\//.test(p)||/\.(css|woff2?)$/.test(p)||/\/(tmr-team-logo(-catalog)?|poll-widget|feed-comments|tmr-zoo-bridge|tmr-ds-nav\.[\da-f]+)\.js$/.test(p)) && fs.existsSync(file))
      return route.fulfill({path:file});
   return route.fulfill({body:'',contentType:'application/javascript'});
 });
 await page.addInitScript(()=>{
   const mode=new URLSearchParams(location.search).get('fixture');
   const user={id:1,username:'Dana',account_type:'real'};
   window.CONFIG={api:{baseUrl:'/api'}};
   window.auth={currentUser:user};
   const rows=['Jordan','Sam','Avery','Morgan','Alex'].map((username,i)=>({username,user_id:i+2,day:'2026-12-27',wins:7-i,losses:1,won:8-i,lost:1,net_units:6-i,current_streak:6-i,best_streak:8-i,streak:5-i}));
   window.api={ready:Promise.resolve(),isLoggedIn:()=>mode!=='guest',getCurrentUser:async()=>user,baseUrl:'/api',request:async p=>{
     if(p.startsWith('/root-zoo/game?'))return {game:{
       id:'game1',league:'NBA',status:'upcoming',starts_at:new Date(Date.now()+3600000).toISOString(),
       away:{team:'Denver Nuggets',label:'Denver Nuggets'},home:{team:'Boston Celtics',label:'Boston Celtics'},
       picks:1,results:0,posts:2,activity:3
     }};
     if(p.startsWith('/root-zoo/streaks')){
       if(mode==='late')await new Promise(resolve=>setTimeout(resolve,350));
       return {items:mode==='empty'||mode==='best'&&!p.includes('mode=best')?[]:rows};
     }
     if(p.startsWith('/root-zoo?'))return {items:Array.from({length:mode==='long'?24:1},(_,i)=>({
       id:i+1,user_id:5,username:'Sam',post_type:'text',content:'Who takes the series this week? Game '+(i+1),
       created_at:new Date().toISOString(),comments_count:2,likes_count:0,mentions:[]
     }))};
     if(mode==='long'&&p==='/root-zoo/pro-teaser')return {show:true,monitored:10};
     if(mode==='long'&&p==='/root-zoo/daily-pickem')return {games:[{id:'game1',sport:'NBA',home_team:'Boston Celtics',away_team:'Denver Nuggets',starts_at:new Date(Date.now()+3600000).toISOString()}]};

     if(p.startsWith('/root-zoo/daily-pickem/leaderboard'))return {leaders:mode==='empty'?[]:rows};
     if(p==='/root-zoo/top-results')return {items:rows};
     if(p==='/polls/42')return {poll:{id:42,title:'Who wins tonight?',username:'Jordan',poll_type:'opinion',status:'active',created_at:new Date().toISOString()},options:['Boston','Denver'].map((text,i)=>({id:i+1,text,option_text:text,votes:0})),total_votes:0};
     return {items:[],teams:[],games:[],leaders:[],polls:[],drafts:[],messages:[],comments:[],rooms:[]};
   }};
 });
 page.setDefaultTimeout(15000);

 async function check(name,width,height){
   await page.setViewportSize({width,height});
   await page.evaluate(()=>document.fonts.ready);
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   const result=await page.evaluate(()=>{
     const rail=document.querySelector('#right'),main=document.querySelector('main');
     const cards=[...rail.querySelectorAll('.card')];
     const failures=[];
     if(rail.scrollHeight>rail.clientHeight+1||!rail.clientHeight)failures.push('clipped column');
     if(innerWidth<=810&&rail.offsetTop<main.offsetTop+main.offsetHeight-1)failures.push('overlap');
     const header=document.querySelector('body>header').getBoundingClientRect().bottom;
     const bottom=innerHeight-document.querySelector('#dock').offsetHeight;
     const side=document.querySelector('#side');
     if(side.offsetWidth&&side.scrollHeight>side.clientHeight){
       side.scrollTop=side.scrollHeight;
       if(side.scrollTop+side.clientHeight<side.scrollHeight-1)failures.push('left navigation');
       side.scrollTop=0;
     }
     for(const el of rail.querySelectorAll('.card,h2,a,button')){
       const r=el.getBoundingClientRect();
       if(!r.height||r.left<0||r.right>innerWidth+1){failures.push('bounds '+el.className);continue}
       const top=r.top+scrollY;
       for(const offset of [5,r.height-5]){
         const y=top+offset;
         scrollTo({top:y-(header+bottom)/2,behavior:'instant'});
         const hit=document.elementFromPoint(r.left+r.width/2,y-scrollY);
         if(!el.contains(hit))failures.push('covered '+el.className+' by '+hit?.className);
       }
     }
     return {cards:cards.length,main:main.offsetHeight,rail:rail.clientHeight,failures};
   });
   console.log(name,width,height,JSON.stringify(result));
   assert.deepEqual(result.failures,[]);
   assert.ok(result.cards>=5);
   if(name==='long')assert.ok(result.main>result.rail);
   if(name==='poll')assert.ok(result.main<result.rail);
 }
 const views={poll:'board=polls&poll=42',long:'',all:'',guest:'',best:'',late:'',empty:'',post:'post=1',team:'team=Boston+Celtics',game:'game=game1'};
 for(const board of ['polls','trivia','chat','compete','clubs','locker','streaks','pickem'])views[board]='board='+board;
 for(const [name,query] of Object.entries(views)){
   await page.goto('https://local.test/root-zoo/?fixture='+name+'&'+query);
   await page.waitForSelector('#right .trust',{state:'attached'});
   if(!['streaks','empty'].includes(name))await page.waitForSelector('#right .streaks a',{state:'attached'});
   else assert.equal(await page.locator('#right .streaks').count(),0);
   if(name==='game')await page.waitForSelector('.gamehub [data-a=room]');
   if(name==='best')assert.match(await page.locator('#right .streaks').innerText(),/Longest verified/);
   if(name==='poll')assert.equal(await page.locator('#right .streaks a').count(),8);
   if(name==='long')await page.waitForSelector('#right .pkrail');

   const sizes=[[1366,822],[390,844]];
   if(['poll','long'].includes(name))sizes.push([1280,600],[981,640],[980,640],[811,600],[810,600],[320,568],[667,375]);
   for(const [w,h] of sizes){
     await check(name,w,h);
   }
   // Exercise the same navigation events as the feed, locker and room tabs.
   const room=['team','game'].includes(name);
   const tabs=room?['posts','picks','results']:name==='all'?['posts','picks','results','following','trending','teams','blogs']:name==='locker'?['saved','drafts']:[];
   for(const tab of tabs){
     await page.evaluate(({room,tab})=>{
       const selector='[data-a="'+(room?'room':'view')+'"][data-v="'+tab+'"]';
       let button=document.querySelector(selector);
       if(!button){
         if(room||!['teams','blogs'].includes(tab))throw Error('Missing tab '+tab);
         // Older feed filters still use the delegated view handler.
         button=document.createElement('button');
         button.dataset.a='view';button.dataset.v=tab;
         document.body.append(button);
         button.click();button.remove();
       }else button.click();
     },{room,tab});
     await page.waitForSelector('#right .streaks a');
     for(const [w,h] of [[1366,768],[390,844]])await check(name+'/'+tab,w,h);
   }
 }
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
