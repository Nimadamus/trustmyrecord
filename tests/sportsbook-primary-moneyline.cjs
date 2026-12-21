// Run with node tests/sportsbook-primary-moneyline.cjs. Offline, no pick submission.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const script = fs.readFileSync(path.join(root, 'static/js/sportsbook-next.js'), 'utf8');
const pageHTML = fs.readFileSync(path.join(root, 'sportsbook/index.html'), 'utf8')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const home = 'Orlando Magic', away = 'Sacramento Kings';
const team = (name, price, point) => ({name, price, point});
function fixture(ml, other, flip = false) {
  const lines = [{key:'h2h', outcomes:[team(home,ml),team(away,other)]},
    {key:'spreads', outcomes:[team(home,-114,-10.5),team(away,-102,10.5)]},
    {key:'totals', outcomes:[team('Over',-106,218.5),team('Under',-110,218.5)]}];
  return {id:'fixture-sac-orl', sport_key:'basketball_nba', home_team:flip?away:home,
    away_team:flip?home:away, commence_time:new Date(Date.now()+3600000).toISOString(),
    bookmakers:[{key:'espnbet',title:'ESPN BET',markets:lines}],market_groups:[],has_sportsbook_odds:true};
}
async function verify(browser, width) {
  const context = await browser.newContext({viewport:{width,height:900},serviceWorkers:'block',
    isMobile:width===390,hasTouch:width===390});
  let game;
  const errors=[],writes=[];
  await context.route('**/*',r=>{
    const req=r.request(), u=new URL(req.url());
    if (!['GET','HEAD','OPTIONS'].includes(req.method())) {writes.push(u.pathname);return r.abort();}
    if (u.pathname==='/sportsbook/') return r.fulfill({contentType:'text/html',body:pageHTML});
    if (u.pathname.endsWith('/games/board/basketball_nba'))
      return r.fulfill({headers:{'access-control-allow-origin':'*'},json:{games:[game]}});
    return r.abort();
  });
  try {
    const p=await context.newPage();
    p.setDefaultTimeout(5000);
    p.on('pageerror',e=>errors.push(e.message));
    async function load(f) {
      game=f;
      await p.goto('https://fixture.invalid/sportsbook/?sport=NBA');
      await p.addScriptTag({path:path.join(root,'static/js/sportsbook-next-embed.js')});
      await p.addScriptTag({content:script});
      await p.waitForFunction(()=>window.__sbNext && window.__sbNext.state.games.length>0);
      assert.deepEqual(errors,[]);
      return p.locator('#sbnBoard article').first().locator('button[data-pick]').evaluateAll(
        nodes=>nodes.map(n=>JSON.parse(n.dataset.pick)));
    }
    for(const [price,opposite,flip,expected] of [
      [-526,420,false,true],[-526,420,true,true],[-500,390,false,true],[-501,400,false,true],
      [-20001,420,false,false],[-99,420,false,false],[null,420,false,false],
      ['bad',420,false,false],[-526,null,false,false],[-526,-110,false,false],
      [-526,20001,false,false],[-526,99,false,false]
    ]) {
      const picks=await load(fixture(price,opposite,flip));
      const ml=picks.find(x=>x.marketType==='h2h'&&x.selection===home);
      assert.equal(Boolean(ml),expected,'price '+price+' opponent '+opposite);
      if(expected){
        assert.equal(picks.length,6);
        assert.equal(ml.odds,price);
        assert.equal(ml.book,'ESPN BET');
        assert.equal(ml.line,null);
        assert.equal(picks.find(x=>x.marketType==='h2h'&&x.selection===away).odds,opposite);
      }
    }
    const broken=fixture(-526,420);
    broken.bookmakers[0].markets[0].outcomes[1].name='Different team';
    assert(!(await load(broken)).some(x=>x.marketType==='h2h'&&x.selection===home));
    const three=fixture(-526,420);
    three.bookmakers[0].markets[0].outcomes.push(team('Draw',600));
    assert(!(await load(three)).some(x=>x.marketType==='h2h'&&x.selection===home));
    const incomplete=fixture(-526,420);
    incomplete.bookmakers[0].markets[0].outcomes.pop();
    incomplete.bookmakers.push({key:'second',title:'Other',markets:[{key:'h2h',outcomes:[team(away,420)]}]});
    assert(!(await load(incomplete)).some(x=>x.marketType==='h2h'&&x.selection===home));
    const nonstandard=fixture(-526,420);
    nonstandard.bookmakers[0].markets[0].outcomes[0].point=-1;
    assert(!(await load(nonstandard)).some(x=>x.marketType==='h2h'&&x.selection===home));
    const spread=fixture(-526,420);
    spread.bookmakers[0].markets[1].outcomes[0].price=-526;
    spread.bookmakers[0].markets[2].outcomes[0].price=-526;
    const prices=await load(spread);
    assert.equal(prices.filter(x=>x.odds===-526).length,1);
    assert.equal(await p.evaluate(()=>window.__sbNext.validOdds(-526)),false);
    assert.equal(await p.evaluate(()=>window.__sbNext.validOdds(-500)),true);
    await load(fixture(-526,420));
    assert.equal(await p.evaluate(team=>window.__sbNext.preselect({gameId:'fixture-sac-orl',team}).status,home),'ok');
    assert.deepEqual(errors,[]);
    assert.deepEqual(writes,[]);
    console.log(width,'passed, primary team prices preserved; no writes');
  } finally {await context.close();}
}
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--disable-background-networking']});
  try {for(const w of [1440,390]) await verify(browser,w);}
  finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
