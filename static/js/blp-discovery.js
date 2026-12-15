/* Contextual research. No automatic submissions or allowance checks. */
(() => {
  'use strict';
  // The parent owns both asset references so the versioned scripts never reference each other.
  const analyticsSrc = document.currentScript?.dataset.analyticsSrc;
  const path = location.pathname.replace(/index\.html$/, '');
  const $ = (selector, root = document) => root.querySelector(selector);
  const query = new URLSearchParams(location.search);
  const app = '/betlegend-pro/app/';
  const sports = ['NFL','NBA','MLB','NHL'];
  const focus = {
    NFL: ['after_blowout_loss','After a loss by 14+'],
    NBA: ['back_to_back','Back-to-back'],
    NHL: ['back_to_back','Back-to-back'],
    MLB: ['role','Favorite or underdog']
  };
  const sources = ['home','example','matchup','simulator','profile','analysis','catalog'];
  const src = sources.includes(query.get('blp_src')) ? query.get('blp_src') : 'catalog';
  const event = (step, placement = src, sport = '') => {
    try {
      window.gtag?.('event', 'blp_' + step, {placement, sport: sports.includes(sport) ? sport : ''});
    } catch (_) { /* Analytics must never interrupt navigation. */ }
  };
  const node = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  function trackLink(a, placement, sport) {
    a.addEventListener('click', () => event('placement_click',placement,sport));
    if (!window.IntersectionObserver) return;
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) {
        event('placement_view',placement,sport);
        io.disconnect();
      }
    });
    io.observe(a);
  }
  function report(label, placement, sport, away, home) {
    const args = new URLSearchParams({sport,blp_src:placement});
    if (away && home && away !== home) {
      args.set('away',away);
      args.set('home',home);
    } else {
      args.set('focus',focus[sport][0]);
      args.set('focusLabel',focus[sport][1]);
    }
    const a = node('a',label,'blg-link');
    const target = app + '?' + args;
    a.href = target;
    const route = () => {
      const member = window.api?.isLoggedIn?.() || window.TMRSession?.hasTokens?.();
      a.href = member ? target+'#matchup' : '/login/?next=' + encodeURIComponent(target);
    };
    route();
    a.addEventListener('click',route);
    trackLink(a, placement, sport);
    return a;
  }
  function auth() {
    const signup = path === '/register/';
    const raw = query.get(signup ? 'return' : 'next') || '';
    if (!/^\/betlegend-pro\/app\/(?:\?|$)/.test(raw)) return;
    const q = new URL(raw,location.origin).searchParams;
    const sport = q.get('sport');
    if (!sports.includes(sport)) return;
    const who = q.get('away') && q.get('home') ? q.get('away')+' at '+q.get('home') : '';
    const topic = [sport,who,q.get('focusLabel')].filter(Boolean).join(' · ').slice(0,130);
    const title = $('.content h1');
    if (!title) return;
    const panel = new URL(raw,location.origin).hash;
    if (/^#(matchup|trends|ask|bankroll|reports)$/.test(panel)) {
      const switchLink = $(signup ? '#registerToLogin' : '#loginToRegister');
      if (switchLink) switchLink.href = (signup ? '/login/?next=' : '/register/?return=') + encodeURIComponent(raw);
    }
    title.textContent = signup ? 'Create your account to continue' : 'Continue your research';
    $('.content .sub').textContent = topic + '. Your selections will carry over to BetLegend Pro.';
    $('aside h2').textContent = 'BetLegend Pro';
    $('aside h2 + p').textContent = 'One free report each day. Review your selections before running a report.';
    $('.trust-list').hidden = true;
    $('.trust-list').style.display = 'none';
    const note = node('p','One free report daily · No report runs when you sign in.','blg-note');
    $('.content .sub').after(note);
    const placement = sources.includes(q.get('blp_src')) ? q.get('blp_src') : 'catalog';
    event(signup ? 'registration_view' : 'login_view',placement,sport);
  }
  function instrument() {
    const sport = query.get('sport');
    const gate = $('#blpConsole')?.shadowRoot || document;
    const redesigned = window.BLPResearchVersion===2 || !!$('#advanced',gate);
    if (query.get('embed')!=='1') event(redesigned?'growth_arrival':'visit',src,sport);
    if (window.BLPResearchVersion!==2 && sports.includes(sport)) {
      const a = $('#authGate a[href^="/login/"]',gate);
      if (a) a.href = '/login/?next=' + encodeURIComponent(path+location.search+location.hash);
    }
    const api = window.api;
    if (!api) return;
    if (query.get('signedUp')==='1' && api.isLoggedIn?.()) {
      event('registration_return',src,sport);
      query.delete('signedUp');
      history.replaceState(history.state,'',path+'?'+query+location.hash);
    }
    if (window.BLPResearchVersion===2) return;
    for (const kind of ['Inquiry','Report','MatchupReport','HistoricalMatchup','Simulation']) {
      const key = 'submitBetLegendPro'+kind;
      const original = api[key];
      if (typeof original !== 'function') continue;
      api[key] = async function (...args) {
        const league = args[0]?.sport || sport;
        if (!redesigned) event('attempt',src,league);
        try {
          const result = await original.apply(this,args);
          if (result && !result.error && result.success !== false) {
            if (!redesigned) event('report',src,league);
            if (result.was_free_inquiry) event('free',src,league);
          } else if (!redesigned) event('failed',src,league);
          return result;
        } catch (err) {
          if (!redesigned) event('failed',src,league);
          throw err;
        }
      };
    }
  }
  function feature(anchor, placement) {
    const box = node('section',null,'blg');
    box.setAttribute('aria-label','Featured BetLegend Pro research');
    box.innerHTML = `
      <div class="blg-body"><div>
        <div class="blg-tag">BETLEGEND PRO <span>/</span> SITUATIONAL HANDICAPPING</div>
        <h2>Think you've found an edge? <em>Test it against history.</em></h2>
        <p>Combine conditions for both teams and inspect the games that matched.</p>
        <p class="blg-count">133,445 graded games · 84 research filters</p>
        <small>Across four sports. Filters and line coverage vary.</small>
      </div><div class="blg-study">
        <div class="blg-tag">Does the Trend Hold Up? &nbsp; / &nbsp; 01</div>
        <h3>Do NFL home teams bounce back after losing by 14 or more?</h3>
        <div class="blg-nums"><strong>51.3%</strong> covered <span>119–113–5 ATS</span></div>
        <p>2021–25 · 237 games, five pushes. All eligible home teams covered 49.6%. That small gap doesn’t establish an edge.</p>
        <button type="button" aria-expanded="false" aria-controls="blg-data">Inspect the games ↓</button>
      </div></div>
      <div id="blg-data" hidden></div>
      <div class="blg-foot"><span>One free report daily · Unlimited with <a href="/premium/?src=betlegend_pro">TMR Pro</a></span></div>`;
    const foot = $('.blg-foot',box);
    const premium = $('a',foot);
    premium.addEventListener('click',() => {
      try { sessionStorage.setItem('tmr_pro_entry','betlegend_pro'); } catch (_) {}
      event('membership_click',placement);
    });
    foot.prepend(report('Build an NFL report →',placement,'NFL'));
    const toggle = $('button',box), panel = $('#blg-data',box);
    let data, active='NFL';
    toggle.onclick = async () => {
      panel.hidden = !panel.hidden;
      toggle.setAttribute('aria-expanded',String(!panel.hidden));
      toggle.textContent = panel.hidden ? 'Inspect the games ↓' : 'Close game log ↑';
      if (panel.hidden || data) return;
      event('example_open',placement,active);
      panel.textContent = 'Loading game log…';
      try {
        const response = await fetch('/static/blp-cohorts.json');
        if (!response.ok) throw Error();
        data = await response.json();
        draw(panel,data,active);
        if (!panel.hidden && location.hash==='#blp-'+active.toLowerCase()) panel.scrollIntoView({block:'start'});
      } catch (_) { data = null; panel.textContent = 'Game log unavailable. Close and reopen to retry.'; }
    };
    anchor.after(box);
    if (placement==='home') {
      const deepLink=()=>{
        if (!/^#blp-(nba|nfl)$/.test(location.hash)) return;
        active=location.hash.slice(5).toUpperCase();
        if (panel.hidden) toggle.click();
        if (data) draw(panel,data,active);
        panel.scrollIntoView({block:'start'});
      };
      window.addEventListener('hashchange',deepLink);
      deepLink();
    }
  }
  function draw(panel,data,sport) {
    const nfl = sport==='NFL', other = nfl ? 'NBA' : 'NFL';
    const {rows,baseline,missing} = data[sport];
    const counts = [0,1,2].map(i => rows.filter(r=>r[6]===i).length);
    const pct = c => (100*c[0]/(c[0]+c[1])).toFixed(1)+'%';
    const switcher = node('button',nfl?'02 · NBA back-to-backs →':'← 01 · NFL bounce-backs');
    switcher.type = 'button';
    switcher.onclick = () => { draw(panel,data,other); $('button',panel).focus(); event('example_open','example',other); };
    const title = nfl ? 'How often did the home team cover after losing by 14+?' : 'Did games go over when the NBA home team played the night before?';
    const market = nfl ? 'Home covers' : 'Overs';
    panel.replaceChildren(switcher,node('h3',title),
      node('p',market+' · '+pct(counts)+' ('+counts.join('–')+', '+rows.length+' games) vs. '+pct(baseline)+' ('+baseline.join('–')+') across all eligible games.'),
      node('p','Calendar years 2021–25 · Includes postseason. Excludes marked neutral sites and teams with no prior game in the previous '+(nfl?21:10)+' days. '+missing+' matching games lacked a grade. Pushes count in records but not percentages. The comparison includes the subset. Repeated teams and different opponents limit what this tells us. No odds or profit test.'),
      node('p','This archive covers the league. In the builder, choose two teams and apply the highlighted filter to your side.'),
      report('Try this '+sport+' filter →','example',sport));
    const grid = node('div',null,'blg-grid');
    grid.tabIndex = 0;
    const table=node('table');
    const header=table.createTHead().insertRow();
    for (const name of ['Date','Away','Home','Score (A–H)',nfl?'Prior margin':'Days apart',nfl?'Home line':'Total','Result']) header.append(node('th',name));
    const body=table.createTBody();
    for (const [date,a,h,as,hs,line,index,margin,gap] of rows.slice().reverse()) {
      const tr=body.insertRow();
      for (const value of [date,a,h,as+'–'+hs,nfl?margin:gap,line,(nfl?['Cover','Miss','Push']:['Over','Under','Push'])[index]]) tr.insertCell().textContent=value;
    }
    grid.append(table);
    panel.append(grid);
  }
  function simulator(sport) {
    const run = $('#runBtn,#runSimulationButton');
    if (!run) return;
    const holder=node('div',null,'blg-slot');
    (sport==='NFL' ? $('h1') : run.parentElement).after(holder);
    // The simulator can move the run button into its stage after discovery loads.
    if (sport!=='NFL' && !run.closest('.bc-stage')) {
      const initial=run.parentElement;
      const moved=new MutationObserver(()=>{
        if (!run.parentElement || run.parentElement===initial) return;
        moved.disconnect();
        run.parentElement.after(holder);
      });
      moved.observe(initial,{childList:true});
    }
    let last='';
    const selected = id => {
      const o=$(id)?.selectedOptions[0];
      return o?.value && !/choose|loading|select/i.test(o.text) ? o.text.trim().replace(/^\d{4}\s+/,'') : '';
    };
    function update() {
      let away=selected('#awayTeam,#awayTeamSelect'), home=selected('#homeTeam,#homeTeamSelect');
      if (sport==='NFL') {
        if ($('#t1')?.offsetWidth) {
          away=selected('#t1');
          home=selected('#t2');
          if ($('#vHome.on')) [away,home]=[home,away];
        } else {
          const names=$('#games .sel')?.querySelectorAll('.nm');
          away=names?.[0]?.textContent;
          home=names?.[1]?.textContent;
          if ($('#vAway.on')) [away,home]=[home,away];
        }
        if ($('#vNeutral.on')) away=home='';
      }
      const key=JSON.stringify([away,home]);
      if (key===last) return;
      last=key;
      holder.replaceChildren(report('Explore the historical results · '+(away && home && away!==home ? away+' at '+home : focus[sport][1]),'simulator',sport,away,home));
    }
    update();
    let frame;
    const refresh=()=>{cancelAnimationFrame(frame); frame=requestAnimationFrame(update);};
    document.addEventListener('change',refresh);
    document.addEventListener('click',refresh);
    const observer=new MutationObserver(refresh);
    document.querySelectorAll('#games,#awayTeam,#homeTeam,#awayTeamSelect,#homeTeamSelect,#t1,#t2,#venueSeg').forEach(n=>observer.observe(n,{childList:true,subtree:true,attributes:true,attributeFilter:['class','selected']}));
  }
  function picks() {
    for (const root of document.querySelectorAll('#picksTableBody,#capHistoryBody')) {
      function update() {
        for (const row of root.rows) {
          if (row.cells.length<3 || $('.blg-link',row)) continue;
          const cap=root.id==='capHistoryBody';
          const sport=(cap ? row.cells[1] : $('.pick-sport',row))?.textContent.trim().toUpperCase();
          if (!sports.includes(sport)) continue;
          const cell=cap ? row.cells[2] : $('.col-game .ledger-pick-title',row);
          if (!cell) continue;
          const [away,home]=cell.textContent.split(' @ ');
          if (!away || !home) continue;
          const a=report('Research similar historical situations','profile',sport,away,home.replace(/\s*\(G(?:ame )?\d\)$/i,''));
          a.style.display='block';
          cell.append(a);
        }
      }
      update();
      new MutationObserver(update).observe(root,{childList:true});
    }
  }
  function matchup() {
    for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
      let data;
      try { data=JSON.parse(s.textContent); } catch (_) { continue; }
      const game=(data?.['@graph'] || [data]).find(x=>x?.['@type']==='SportsEvent');
      if (sports.includes(game?.sport) && game.awayTeam?.name && game.homeTeam?.name) {
        $('h1')?.after(report('Research this matchup · BetLegend Pro','matchup',game.sport,game.awayTeam.name,game.homeTeam.name));
        return;
      }
    }
  }
  function init() {
    const css=node('link');
    css.rel='stylesheet';
    css.href='/static/css/blp-discovery.css?v=68d02c14e31a';
    document.head.append(css);
    if (analyticsSrc && !document.querySelector('script[src*="tmr-analytics.js"],script[src*="googletagmanager.com/gtag/js"]')) {
      const tracker=node('script');
      tracker.src=analyticsSrc;
      document.head.append(tracker);
      window.dataLayer=window.dataLayer||[];
      window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};
    }
    if (path===app) return instrument();
    if (path==='/login/' || path==='/register/') return auth();
    if (path==='/profile/') return picks();
    if (path.startsWith('/betlegend-pro/nfl/')) {
      const link=$('a[href="/betlegend-pro/app/"]');
      if (!link) return;
      const teams=Array.from(new Set(Array.from(document.querySelectorAll('a[href^="/betlegend-pro/nfl/"]'))
        .filter(a=>/^\/betlegend-pro\/nfl\/[a-z0-9-]+\/$/.test(a.pathname) && !a.pathname.includes('-vs-'))
        .map(a=>a.textContent.trim()).filter(name=>name.length<35)));
      const pair=path.includes('-vs-') && teams.length>=2;
      const next=pair ? report('Research '+teams[0]+' at '+teams[1],'matchup','NFL',teams[0],teams[1])
        : report('Explore NFL bounce-backs','analysis','NFL');
      next.className=link.className;
      link.replaceWith(next);
      return;
    }
    if (path.startsWith('/matchup')) return matchup();
    if (path==='/') {
      const cards=$('.hx-cards');
      if (cards) {
        const subtitle=$('a[href="/betlegend-pro/"] .hx-cd',cards);
        if (subtitle) subtitle.textContent='Test a matchup against history. One free report daily.';
        feature(cards,'home');
      }
      return;
    }
    if (path==='/betlegend-pro/') {
      if (window.BLPResearchVersion===2 || $('#lab')) return;
      event('visit');
      const hero=$('#bxHero');
      if (hero) feature(hero,'catalog');
      return;
    }
    const sport=path.match(/nfl|nba|mlb|nhl/i)?.[0].toUpperCase();
    if (!sports.includes(sport)) return;
    if (path.includes('-simulator')) return simulator(sport);
    $('h1')?.after(report('Explore the underlying trends · '+focus[sport][1],'analysis',sport));
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
