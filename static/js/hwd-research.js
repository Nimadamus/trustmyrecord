/* Optional related research. No visitor identifiers, no purchase interstitial. */
(function () {
  'use strict';
  var page = location.pathname.split('/')[1];
  var placements = {
    'handicappers':['rank','cappers.html','Compare more public records','Check how recent form compares with the full tracked record.'],
    'around-the-web':['web','cappers.html','Check the history behind the ranking','Explore public records across sports, with recent and full results.'],
    'web-watchdog':['split','cappers.html','Take a second look at the numbers','Compare a short run with the full record and look for differences in posted odds.'],
    'nfl-handicappers':['nfl','sports/nfl.html','Explore NFL records','Compare public NFL results across tracked accounts.'],
    'nba-handicappers':['nba','sports/nba.html','Explore NBA records','Look beyond a streak and compare NBA records over time.'],
    'mlb-handicappers':['mlb','sports/mlb.html','Explore MLB records','Check the sample size and posted prices behind an MLB record.']
  };
  var cfg = placements[page], main = document.querySelector('main'), running = false;
  if (!cfg || !main) return;
  var shown='tmr_hwd_seen', mute='tmr_hwd_muted', exp='tmr_hwd_exp1';
  function muted() {
    try { return !!sessionStorage.getItem(shown) || Date.now()-Number(localStorage.getItem(mute))<2592000000; }
    catch (_) { return true; }
  }
  function track(action,cell) {
    try { if (window.gtag) window.gtag('event','hwd_research_'+action,{placement:cfg[0],experiment_cell:cell}); } catch (_) {}
  }
  function node(tag,txt) { var n=document.createElement(tag); n.textContent=txt; return n; }
  async function eligible() {
    if(running || muted() || !('IntersectionObserver' in window))return;
    running=true;
    try {
      var S=window.TMRSession;
      if (!S || !S.hasTokens() || !S.authFetch || String(S.api).replace(/\/$/,'')!=='https://api.trustmyrecord.com/api') return;
      var res=await S.authFetch('https://api.trustmyrecord.com/api/premium/me');
      if (!res.ok)return;
      var p=await res.json();
      if (!p || p.subscription!==null || p.is_pro || p.has_access || p.is_premium || p.error ||
          (p.tier && p.tier!=='free') || (p.trial && p.trial.active) || !S.hasTokens() || muted()) return;
      var cell=localStorage.getItem(exp);
      if(!cell){cell=Math.random()<0.1?'B':'A';localStorage.setItem(exp,cell);}
      sessionStorage.setItem(shown,'1');track('eligible',cell);
      if(cell!=='B')return;
      var panel=node('aside','');panel.id='tmr-hwd-research';panel.setAttribute('aria-label','Related record research');
      var link=node('a','Open free HWD records ↗');
      link.href='https://handicapperwatchdog.com/'+cfg[1]+'?utm_source=tmr_'+cfg[0]+'_b';
      link.rel='noreferrer';link.onclick=function(){track('click',cell);};
      var close=node('button','Dismiss');close.type='button';
      close.onclick=function(){panel.remove();track('dismiss',cell);try{localStorage.setItem(mute,String(Date.now()));}catch(_){}};
      panel.append(node('strong',cfg[2]),node('p',cfg[3]+' Explore free records on our related site, Handicapper Watchdog. No purchase required.'),link,close);
      var anchor=main.querySelector('.hm-table-wrap,.wdd-table-wrap,.seo-faq,.frame.block.split');
      if(anchor)anchor.after(panel);else main.append(panel);
      var io=new IntersectionObserver(function(entries){if(entries[0].isIntersecting){track('view',cell);io.disconnect();}});
      io.observe(panel);
      window.addEventListener('pagehide',function(){io.disconnect();panel.remove();},{once:true});
    }catch(_){ /* unknown membership or unavailable storage: suppress */ }
  }
  function interact(e) {
    if(e.target && e.target.closest('select,input[type="search"],#hmSearch,#awSearch,[aria-sort],th button,#prev,#next,details[open]')) eligible();
  }
  main.addEventListener('change',interact);
  main.addEventListener('click',interact);
  main.addEventListener('toggle',interact,true);
  if(/^(nba|nfl|mlb)-handicappers$/.test(page)){
    var marker=main.querySelector('.seo-faq');
    if(marker && 'IntersectionObserver' in window){
      var observer=new IntersectionObserver(function(e){if(e[0].isIntersecting){observer.disconnect();eligible();}});
      observer.observe(marker);
    }
  }
})();
