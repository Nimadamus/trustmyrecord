const {chromium}=require('playwright');
const path=require('node:path'), assert=require('node:assert/strict');

const root=path.resolve(__dirname,'../..');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {
 for(const [width,height,sport] of [[375,667,'nba'],[390,844,'nfl'],[360,740,'nhl'],[1366,768,'mlb']]){
  for(const member of [false,true]){
   const c=await browser.newContext({viewport:{width,height},serviceWorkers:'block'});
   const p=await c.newPage();
   await p.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.pathname==='/api/pro/pending-board/summary')return route.fulfill({json:{picks:72,handicappers:15,consensus_games:4},headers:{'access-control-allow-origin':'*'}});
    if(u.pathname==='/'+sport+'-simulator/')return route.fulfill({contentType:'text/html',body:'<!DOCTYPE html><body style="margin:0;background:#071525"></body>'});
    return route.abort();
   });
   await p.goto('https://trustmyrecord.com/'+sport+'-simulator/?mode=game');
   await p.evaluate(member=>{
    localStorage.setItem('tmr_sim_anon_free_used','1');
    window.calls=[];
    window.SIM_GATE_FLAGS={gate:true,resume:false,autoSave:false};
    window.api={isLoggedIn:()=>member,request:async (url,o)=>{
     window.calls.push([url,o?.body]);
     if(url.includes('/simulator-runs/status'))return {metered:true,freeAvailable:false,canAfford:false};
     if(url==='/premium/upgrade')throw new Error('mock checkout stopped');
     return {};
    }};
   },member);
   await p.addScriptTag({path:path.join(root,'static/js/sim-auth-gate.js')});
   await p.evaluate(sport=>{
    window.TMRSimGate.register({simulator:sport,label:sport.toUpperCase()+' matchup',returnPath:location.pathname});
    void window.TMRSimGate.authorizeRun({});
   },sport);
   const btn=p.locator(member?'#tsgMeterPro':'#tsgPro');
   await btn.waitFor({timeout:3500});
   await p.waitForTimeout(320);
   const box=await btn.boundingBox();
   const bottom=Math.ceil(box.y+box.height);
   console.log(sport,member?'member':'guest',bottom,'of',height);
   assert.ok(box.y>=0 && bottom<=height,'offer clipped before scrolling');
   assert.equal(await p.locator('.tsg-overlay').evaluate(e=>e.scrollTop),0);
   assert.ok((await btn.innerText()).includes(member?'Stripe':'$49.99'));
   if(process.env.TMR_PREVIEW_DIR && width===375) await p.screenshot({path:path.join(process.env.TMR_PREVIEW_DIR,(member?'member':'guest')+'.png')});
   assert.equal(await p.evaluate(()=>window.calls.filter(x=>x[0]==='/premium/upgrade').length),0);
   if(member){
    assert.equal(await p.locator('#tsgMeterIncludes li').count(),4);
    await btn.click();
    const calls=await p.evaluate(()=>window.calls.filter(x=>x[0]==='/premium/upgrade'));
    assert.equal(calls.length,1);
    assert.equal(calls[0][1].entry,'sim_meter');
    assert.equal(calls[0][1].billing_period,'monthly');
    assert.equal(calls[0][1].return_to,'/'+sport+'-simulator/?mode=game');
    await p.locator('#tsgMeterClose').click();
   }else{
    assert.ok(await p.locator('#tsgSignup').isVisible());
    assert.ok(await p.locator('#tsgLogin').isVisible());
    assert.equal(new URL(await btn.evaluate(e=>e.href)).searchParams.get('src'),'sim_meter');
    await p.locator('#tsgClose').click();
   }
   assert.equal(await p.locator('.tsg-overlay').count(),0);
   await c.close();
  }
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
