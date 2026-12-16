// Offline fixtures: no credentials, billing, reports or analytics requests.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');
const js=fs.readFileSync('static/js/blp-discovery.js','utf8');
const catalog=JSON.parse(fs.readFileSync('static/js/blp-catalog.js','utf8').split('window.BLP_CATALOG=')[1].trim().replace(/;$/,''));
assert.equal(Object.keys(catalog.filters).length,84);
// Every showcased number is recomputed here from the published game rows.
const findings=JSON.parse('['+js.split('const findings = [')[1].split('];')[0]+']');
const logs=Object.fromEntries(findings.map(f=>[f.id,JSON.parse(fs.readFileSync('static/blp-findings/'+f.id+'.json','utf8'))]));
assert.equal(fs.readdirSync('static/blp-findings').length,findings.length);
assert.equal(new Set(findings.map(f=>f.id)).size,findings.length);
const implied=o=>o<0?-o/(100-o):100/(o+100);
const near=(a,b)=>assert(Math.abs(a-b)<=.0501,a+' vs '+b);
const leagues=['NFL','NBA','MLB','NHL'];
let graded=0;
for (const s of leagues) assert(findings.filter(f=>f.s===s).length>=5);
findings.forEach((f,i)=>{
  assert.equal(f.s,leagues[i%4]);
  const {rows,base}=logs[f.id];
  graded+=rows.length;
  const c=[0,0,0];
  let need=0,fair=0;
  for (const [date,a,h,as,hs,home,num,other,,result] of rows) {
    assert(date>='2021-01-01' && date<='2026-12-15' && a && h);
    const margin=home?hs-as:as-hs;
    const diff=f.m==='OU'?as+hs-num:f.m==='ATS'?margin+num:margin;
    assert.equal(result,diff>0?0:diff<0?1:2);
    c[result]++;
    if (f.m==='ML') { need+=implied(num); fair+=implied(num)/(implied(num)+implied(other)); }
  }
  assert.equal(new Set(rows.map(r=>r.slice(0,6).join('|'))).size,rows.length);
  assert.deepEqual(c,f.rec);
  assert.equal(rows.length,f.n);
  assert.deepEqual([rows[0][0],rows.at(-1)[0]],[f.from,f.to]);
  const n=c[0]+c[1],p=c[0]/n,z=1.96,k=1+z*z/n,mid=(p+z*z/2/n)/k,half=z*Math.sqrt(p*(1-p)/n+z*z/4/n/n)/k;
  near(100*p,f.pct); near(100*(mid-half),f.lo); near(100*(mid+half),f.hi);
  const bench=f.m==='ML'?100*fair/f.n:base?100*base[0]/(base[0]+base[1]):50;
  near(bench,f.bench);
  near(f.m==='ML'?100*need/f.n:52.4,f.be);
  assert.equal(f.out,bench<100*(mid-half)||bench>100*(mid+half)?1:0);
  for (const key of f.focus.split(',')) assert(catalog.filters[key] && catalog.sports[f.s].on.includes(key),f.id+' '+key);
  assert(f.label.length<=80);
  assert(!/[–—]/.test(f.q+f.take+f.rule+f.label));
});
async function mount(path,html,api) {
  const w=new JSDOM(html,{url:'https://trustmyrecord.com'+path,runScripts:'outside-only',pretendToBeVisual:true}).window;
  w.api=api;
  w.events=[];
  w.gtag=(e,n,p)=>w.events.push(n);
  w.eval(js);
  await new Promise(resolve=>setImmediate(resolve));
  return w;
}
function params(w,selector='.blg-link') {
  const link=w.document.querySelector(selector);
  assert(link);
  const target=new URL(link.href).searchParams.get('next');
  assert(target.startsWith('/betlegend-pro/app/?'));
  return new URL(target,w.location.origin).searchParams;
}
(async()=>{
  const read=file=>fs.readFileSync(file+'/index.html','utf8');
  const vm=require('node:vm');
  const target='/betlegend-pro/app/?sport=NFL&focus=after_blowout_loss&focusLabel=14%2B%20%26%20rest&blp_src=home';
  const login=read('login');
  const registration=read('register');
  const redirect=login.slice(login.indexOf('function safeNextPath(raw)'),login.indexOf("if (redirect === 'picks'"));
  const afterSignup=registration.slice(registration.indexOf('var returnParams = new URLSearchParams'),registration.indexOf('// WELCOME_20260809:',registration.indexOf('var returnParams = new URLSearchParams')));
  const origin='https://trustmyrecord.com';
  let dest;
  const context={URL,URLSearchParams,sessionStorage:{getItem:()=> 'picks',removeItem(){}},window:{location:{origin,replace:s=>dest=s}}};
  context.location=context.window.location;
  context.location.search='?next='+encodeURIComponent(target);
  vm.runInNewContext(redirect+'} finishLoginRedirect({});',context);
  assert.equal(dest,target+'#matchup');
  context.location.search='?return='+encodeURIComponent(target);
  vm.runInNewContext('(function(){'+afterSignup+'})();',context);
  assert.equal(dest,target+'&signedUp=1#matchup');
  context.location.search='?return='+encodeURIComponent(target+'#trends');
  vm.runInNewContext('(function(){'+afterSignup+'})();',context);
  assert.equal(dest,target+'&signedUp=1#trends');
  assert.equal(context.safeNextPath('//outside.invalid/'),'');
  assert.equal(context.safeNextPath('/%5Coutside.invalid/'),'');
  const home=async(hash='')=>{
    const w=new JSDOM('<nav class="hx-cards"></nav>',{url:origin+'/'+hash,runScripts:'outside-only',pretendToBeVisual:true}).window;
    w.HTMLElement.prototype.scrollIntoView=()=>{};
    w.fetch=async url=>({ok:true,json:async()=>logs[url.match(/blp-findings\/(.+)\.json/)[1]]});
    w.setInterval=fn=>{w.tick=fn;};
    w.eval(js);
    await new Promise(resolve=>setImmediate(resolve));
    w.focusQuery=()=>params(w,'.blg-foot .blg-link');
    w.matches=f=>{
      assert.equal(w.document.querySelectorAll('.blg-slide.on').length,1);
      assert.equal(w.document.querySelector('.blg-slide.on h3').textContent,f.q);
      const q=w.focusQuery();
      assert.deepEqual([q.get('sport'),q.get('focus'),q.get('focusLabel')],[f.s,f.focus,f.label]);
      assert(w.document.querySelector('.blg-foot .blg-link').textContent.includes(f.s));
    };
    return w;
  };
  const turn=(w,n)=>{for(let i=0;i<n;i++) w.tick();};
  const demo=await home();
  const doc=demo.document, box=doc.querySelector('.blg'), inspect=doc.querySelector('.blg-inspect');
  // 18 half second ticks make one nine second turn; a full cycle visits every finding.
  for (const f of findings) { demo.matches(f); assert(inspect.textContent.includes(f.n.toLocaleString('en-US'))); turn(demo,17); demo.matches(f); turn(demo,1); }
  demo.matches(findings[0]);
  const hover=type=>box.dispatchEvent(new demo.Event(type));
  hover('pointerenter'); turn(demo,60); demo.matches(findings[0]);
  hover('pointerleave'); turn(demo,18); demo.matches(findings[1]);
  doc.querySelector('.blg-pause').click(); turn(demo,60); demo.matches(findings[1]);
  doc.querySelector('.blg-pause').click(); turn(demo,18); demo.matches(findings[2]);
  doc.querySelectorAll('.blg-sports button')[3].click(); demo.matches(findings[3]);
  doc.querySelectorAll('.blg-dots button')[4].click(); demo.matches(findings[19]);
  turn(demo,39); demo.matches(findings[19]); turn(demo,1); demo.matches(findings[20]);
  inspect.click(); await new Promise(resolve=>setImmediate(resolve));
  turn(demo,60); demo.matches(findings[20]);
  assert.equal(doc.querySelector('#blg-data h3').textContent,findings[20].q);
  const panelLink=params(demo,'#blg-data .blg-link');
  assert.equal(panelLink.get('focus'),findings[20].focus);
  doc.querySelectorAll('.blg-dots button')[0].click(); await new Promise(resolve=>setImmediate(resolve));
  assert.equal(doc.querySelector('#blg-data h3').textContent,findings[0].q);
  demo.close();
  for (const [hash,id] of [['#blp-nfl','nfl-bounce'],['#blp-nba','nba-b2b'],...findings.map(f=>['#blp-'+f.id,f.id])]) {
    const w=await home(hash), f=findings.find(x=>x.id===id);
    w.matches(f);
    const body=w.document.querySelector('.blg-grid tbody'), more=w.document.querySelector('.blg-grid + button');
    while (!more.hidden) more.click();
    assert.equal(body.rows.length,f.n);
    assert.equal(body.rows[0].cells.length,w.document.querySelectorAll('.blg-grid th').length);
    assert(!/undefined|null|NaN/.test(w.document.querySelector('#blg-data').textContent));
    w.close();
  }
  for (const [path,file,selector] of [
    ['/matchup-of-the-day/yankees-rays-schlittler-is-missing-bats/','matchup-of-the-day/yankees-rays-schlittler-is-missing-bats','.blg-link'],
    ['/betlegend-pro/nfl/colts-vs-texans/','betlegend-pro/nfl/colts-vs-texans','.cta-actions .btn']
  ]) {
    const w=await mount(path,read(file));
    const q=params(w,selector);
    assert.deepEqual([q.get('away'),q.get('home')],file.startsWith('matchup')?['New York Yankees','Tampa Bay Rays']:['Indianapolis Colts','Houston Texans']);
    w.close();
  }
  for (const sport of ['nba','nhl','mlb','nfl']) {
    const w=await mount('/handicapping/'+sport+'/','<h1>Research</h1>');
    const q=params(w);
    assert.equal(q.get('sport'),sport.toUpperCase());
    assert(catalog.filters[q.get('focus')]);
    w.close();
  }
  const w=await mount('/profile/','<table><tbody id="capHistoryBody"></tbody></table>');
  w.document.querySelector('tbody').innerHTML='<tr><td>Dec 1</td><td>NBA</td><td>Utah Jazz @ Boston Celtics</td></tr><tr><td>Dec 2</td><td>Soccer</td><td>Test @ Test</td></tr>';
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(w.document.querySelectorAll('.blg-link').length,1);
  assert.equal(params(w).get('home'),'Boston Celtics');
  w.close();
  const api={isLoggedIn:()=>true,submitBetLegendProReport:async arg=>arg,submitBetLegendProInquiry:async()=>{throw Error('offline')}};
  const app=await mount('/betlegend-pro/app/?sport=NBA&blp_src=profile&signedUp=1','',api);
  const response={was_free_inquiry:true};
  assert.equal(await api.submitBetLegendProReport(response),response);
  await assert.rejects(api.submitBetLegendProInquiry(),/offline/);
  assert.deepEqual(app.events,['blp_visit','blp_registration_return','blp_attempt','blp_report','blp_free','blp_attempt','blp_failed']);
  app.close();
  const v2=new JSDOM('<div id="authGate"><a href="/login/?next=retained">Login</a></div>',{url:'https://trustmyrecord.com/betlegend-pro/app/?sport=NFL&blp_src=home#trends',runScripts:'outside-only'}).window;
  v2.BLPResearchVersion=2;
  const original=async()=>({});
  v2.api={submitBetLegendProReport:original};
  v2.eval(js);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(v2.api.submitBetLegendProReport,original);
  assert.equal(v2.document.querySelector('a').getAttribute('href'),'/login/?next=retained');
  v2.close();
  console.log('PASS: '+graded.toLocaleString('en-US')+' grades, '+findings.length+' findings, rotation, links, catalog, two matchup types, four hubs, dynamic picks, successful/free and failed report events.');
})().catch(e=>{console.error(e);process.exitCode=1;});
