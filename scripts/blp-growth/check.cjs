// Offline fixtures: no credentials, billing, reports or analytics requests.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');
const js=fs.readFileSync('static/js/blp-discovery.js','utf8');
const data=JSON.parse(fs.readFileSync('static/blp-cohorts.json'));
const catalog=JSON.parse(fs.readFileSync('static/js/blp-catalog.js','utf8').split('window.BLP_CATALOG=')[1].trim().replace(/;$/,''));
assert.equal(Object.keys(catalog.filters).length,84);
for (const [league,counts] of Object.entries({NFL:[119,113,5],NBA:[537,505,9]})) {
  const {rows}=data[league];
  assert.deepEqual([0,1,2].map(i=>rows.filter(r=>r[6]===i).length),counts);
  assert.equal(new Set(rows.map(r=>r.slice(0,3).join('|'))).size,rows.length);
  for (const [date,a,h,away,home,line,result,margin,gap] of rows) {
    assert(date>='2021-01-01' && date<'2026-01-01');
    assert(league==='NFL'?margin<=-14 && gap>0 && gap<=21:gap===1);
    const diff=league==='NFL'?home-away+line:home+away-line;
    assert.equal(result,diff>0?0:diff<0?1:2);
  }
}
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
  const demo=new JSDOM('<nav class="hx-cards"></nav>',{url:origin+'/#blp-nba',runScripts:'outside-only'}).window;
  demo.HTMLElement.prototype.scrollIntoView=()=>{};
  demo.fetch=async()=>({ok:true,json:async()=>data});
  demo.eval(js);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(demo.document.querySelectorAll('.blg-grid tbody tr').length,1051);
  demo.close();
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
  console.log('PASS: 1,288 grades, catalog, two matchup types, four hubs, dynamic picks, successful/free and failed report events.');
})().catch(e=>{console.error(e);process.exitCode=1;});
