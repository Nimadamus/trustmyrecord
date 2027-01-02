(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const api = 'https://api.trustmyrecord.com/api/pro/watchdog/';
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const fmt = n => count(n) ? n.toLocaleString('en-US') : '—';
  const signed = (n, suffix) => Number.isFinite(n) ? (n > 0 ? '+' : '') + n.toFixed(suffix === '%' ? 1 : 2) + suffix : '—';
  const tone = n => n < 0 ? 'down' : n > 0 ? 'up' : '';
  const stamp = t => Number.isFinite(Date.parse(t)) ? new Date(t).toLocaleString('en-US', {
    year:'numeric', month:'short', day:'numeric', hour:'numeric', minute:'2-digit', timeZone:'America/Los_Angeles', timeZoneName:'short'
  }) : 'unavailable';
  function el(tag, value, cls) {
    const node = document.createElement(tag);
    if (value != null) node.textContent = value;
    if (cls) node.className = cls;
    return node;
  }
  async function read(url, html = false) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const r = await fetch(url, {signal:controller.signal, credentials:'omit', cache:'no-cache'});
      if (!r.ok) throw new Error(String(r.status));
      return html ? await r.text() : await r.json();
    } finally { clearTimeout(timer); }
  }
  function retry(target, message, action) {
    const button = el('button', 'Retry');
    button.onclick = () => { button.disabled = true; action(); };
    target.replaceChildren(document.createTextNode(message + ' '), button);
  }
  function track(action) {
    if (typeof window.gtag === 'function') window.gtag('event', 'watchdog_landing', {action});
  }
  $('wd').addEventListener('click', e => {
    const link = e.target.closest('a');
    if (!link) return;
    track(link.id === 'profile' ? 'profile' : link.pathname);
    if (link.pathname === '/premium/' || link.pathname === '/premium') {
      try { localStorage.setItem('tmr_funnel_src', JSON.stringify({ src: 'watchdog_landing', at: Date.now(), page: '/web-watchdog/' })); } catch (_) {}
      if (typeof window.gtag === 'function') window.gtag('event', 'tmr_pro_cta_click', { component: 'watchdog_landing' });
    }
  });

  // Only read fields used in the public directory. Never fetch individual pick histories.
  let pool = [], examples = [], index = 0, pro = false;
  const LENS_LABEL = {
    volume: 'Most graded accounts',
    top_roi: 'Top ROI (25+ graded)',
    cold_roi: 'Cold / negative ROI (25+ graded)'
  };
  function sampleTier(graded) {
    if (graded >= 100) return { cls: 'is-deep', text: '100+ graded · Deep track record' };
    if (graded >= 25) return { cls: 'is-qual', text: '25+ graded · Qualified sample' };
    return { cls: 'is-early', text: '<25 graded · Early sample' };
  }
  function applyLens() {
    const lens = $('lens') ? $('lens').value : 'volume';
    let list;
    if (lens === 'top_roi') {
      list = pool.filter(h => h.graded >= 25 && Number.isFinite(h.roi) && count(h.unit_picks) && h.unit_picks >= 20)
        .sort((a, b) => b.roi - a.roi || b.graded - a.graded).slice(0, 12);
    } else if (lens === 'cold_roi') {
      list = pool.filter(h => h.graded >= 25 && Number.isFinite(h.roi) && h.roi < 0 && count(h.unit_picks) && h.unit_picks >= 20)
        .sort((a, b) => a.roi - b.roi || b.graded - a.graded).slice(0, 12);
    } else {
      list = pool.slice().sort((a, b) => b.graded - a.graded).slice(0, 12);
    }
    examples = list.length ? list : pool.slice().sort((a, b) => b.graded - a.graded).slice(0, 12);
    index = 0;
  }
  const leagues = h => Object.entries(h.by_sport || {}).filter(([,v]) => v && count(v.graded) && v.graded)
    .sort((a,b) => b[1].graded - a[1].graded);
  const tabs = [...document.querySelectorAll('#wd [role=tab]')];
  function activate(tab) {
    for (const t of tabs) {
      const on = t===tab;
      t.setAttribute('aria-selected',String(on));
      t.tabIndex=on ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden=!on;
    }
    track(tab.id);
  }
  tabs.forEach((tab,i)=>{
    tab.onclick=()=>activate(tab);
    tab.onkeydown=e=>{
      const n={Home:0,End:2,ArrowRight:(i+1)%3,ArrowLeft:(i+2)%3}[e.key];
      if(n===undefined)return;
      e.preventDefault();activate(tabs[n]);tabs[n].focus();
    };
  });
  // A public profile reports nested trailing totals, not a daily pick log.
  const forms=new Map();
  const unitNumber=text=>/^[+−-]?[\d,]+(?:\.\d+)?u$/.test(text) ? Number(text.replace('−','-').replaceAll(',','').slice(0,-1)) : null;
  function publicResults(h) {
    if (!forms.has(h.slug)) forms.set(h.slug,(async()=>{
      const doc=new DOMParser().parseFromString(await read('/around-the-web/'+h.slug+'/',true),'text/html');
      const windows=[];
      let all;
      for(const tr of doc.querySelectorAll('table tbody tr')){
        const [period,picks,record,win,units,roi]=Array.from(tr.cells,c=>c.textContent.trim());
        if(!/^(Last (7|30|90) days|All tracked)$/.test(period)||!/^[\d,]+$/.test(picks))continue;
        const value={n:Number(picks.replaceAll(',','')),units:unitNumber(units),values:[period.slice(5),picks,win,roi]};
        if(period==='All tracked')all=value;
        else windows.push({...value,days:parseInt(period.slice(5),10)});
      }
      if(!all||windows.length!==3)throw Error('Missing windows');
      return {windows:windows.sort((a,b)=>a.days-b.days),all};
    })().catch(e=>{forms.delete(h.slug);throw e;}));
    return forms.get(h.slug);
  }
  async function checkpoints(h,days) {
    const {all,windows}=await publicResults(h);
    if(!Number.isFinite(h.units)||all.n!==h.graded||all.units===null||Math.abs(all.units-h.units)>.011)throw Error('Snapshot mismatch');
    const base=days?windows.find(w=>w.days===days):all;
    if(!base?.n||base.units===null)throw Error('Empty window');
    const pts=[];
    for(const w of windows.slice().reverse()){
      if((days && w.days>days)||w.units===null||!w.n||w.n>base.n)continue;
      if(!days && w.n===base.n)continue;
      pts.push([w.days+'d ago',base.units-w.units]);
    }
    pts.push(['Latest',base.units]);
    if(pts.length<2)throw Error('Not enough public history');
    return {pts,detail:false};
  }
  async function ledger(h,days){
    const r=await window.TMRSession.authFetch('https://api.trustmyrecord.com/api/tracked/'+h.slug+'/metrics',{signal:AbortSignal.timeout(9000)});
    if(!r.ok)throw Error('Metrics unavailable');
    const data=await r.json(), curve=data.equity_curve;
    if(!Array.isArray(curve)||curve.length<2||data.summary?.total_picks!==h.graded||
       !Number.isFinite(h.units)||!Number.isFinite(data.summary.net_units)||
       Math.abs(data.summary.net_units-h.units)>.011||data.ledger_reconciled===false||
       Math.abs(curve.at(-1).units-h.units)>.005*curve.length+.01)throw Error('Ledger mismatch');
    const pts=[],start=days?Date.now()-days*86400000:0;
    let prev=0,base=0;
    for(const p of curve){
      const at=Date.parse(p.at);
      if(!Number.isFinite(p.units)||!Number.isFinite(at)||at<prev)throw Error('Invalid curve');
      prev=at;
      if(at<start){base=p.units;continue;}
      pts.push([new Date(at).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'}),p.units-base]);
    }
    if(pts.length<2)throw Error('Short window');
    // The API rounds the curve after each result. Never shift the curve to match the aggregate.
    const rounding=!days && Math.abs(h.units-curve.at(-1).units)>.005;
    return {pts,detail:true,rounding};
  }
  function draw({pts,detail,rounding},h) {
    const plot=$('plot'), note=$('chartNote');
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    const add=(name,attrs,text)=>{
      const node=document.createElementNS(ns,name);
      for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
      if(text!=null)node.textContent=text;
      svg.append(node);return node;
    };
    const ys=pts.map(p=>p[1]),lo=Math.min(0,...ys),hi=Math.max(0,...ys);
    const margin=(hi-lo||1)*.16, min=lo-margin,max=hi+margin;
    const y=v=>12+128*(max-v)/(max-min), x=i=>54+334*i/(pts.length-1);
    const color=ys.at(-1)<0?'#ff897f':'#39efcb';
    svg.setAttribute('viewBox','0 0 440 170');
    svg.setAttribute('role','img');
    svg.setAttribute('aria-label','Account '+h.slug+' cumulative units. '+(detail?pts.length+' priced results. Latest '+signed(ys.at(-1),'u'):pts.map(([label,v])=>label+' '+signed(v,'u')).join(', ')));
    for(const v of new Set([lo,0,hi])){
      add('line',{x1:48,x2:395,y1:y(v),y2:y(v),stroke:v?'#335573':'#6289aa'});
      if(v && Math.abs(y(v)-y(0))<19)continue;
      add('text',{x:43,y:y(v)+5,'text-anchor':'end'},+v.toFixed(1)+'u');
    }
    const marks=detail?[0,Math.floor((pts.length-1)/2),pts.length-1]:pts.map((_,i)=>i);
    for(const i of new Set(marks)){
      add('line',{x1:x(i),x2:x(i),y1:8,y2:140,stroke:'#254662'});
      if(detail && i>0 && i<pts.length-1 && pts.length<5)continue;
      add('text',{x:x(i),y:161,'text-anchor':'middle'},pts[i][0]);
    }
    const points=pts.map((p,i)=>x(i).toFixed(2)+','+y(p[1]).toFixed(2)).join(' ');
    const grad=add('linearGradient',{id:'area',x1:0,x2:0,y1:0,y2:1});
    for(const [offset,opacity] of [[0,.43],[1,.035]])grad.append(add('stop',{offset,'stop-color':color,'stop-opacity':opacity}));
    if(detail)add('polygon',{points:x(0)+','+y(0)+' '+points+' '+x(pts.length-1)+','+y(0),fill:'url(#area)'});
    add('polyline',{points,stroke:color,'stroke-width':2.6,'stroke-dasharray':detail?'none':'6 5',fill:'none'});
    if(!detail)pts.forEach((p,i)=>{
      add('line',{x1:x(i),x2:x(i),y1:y(0),y2:y(p[1]),stroke:p[1]<0?'#ff897f':color,'stroke-width':22,opacity:.24});
      add('circle',{cx:x(i),cy:y(p[1]),r:5,fill:p[1]<0?'#ff897f':color});
    });
    const marker=add('circle',{cy:0,cx:0,r:6,fill:'#fff',visibility:'hidden'});
    const caption=rounding?'Rounded per result '+signed(ys.at(-1),'u')+' · Record total '+signed(h.units,'u'):detail?'Cumulative units by priced result · Pro':'Public checkpoints by posting date · Select a point';
    let i=pts.length-1;
    function inspect(n){
      i=Math.max(0,Math.min(pts.length-1,n));
      marker.setAttribute('cx',x(i));marker.setAttribute('cy',y(pts[i][1]));marker.setAttribute('visibility','visible');
      note.textContent=pts[i][0]+'  ·  '+signed(pts[i][1],'u')+(detail?'  ·  Result '+(i+1)+' of '+pts.length:'  ·  Public checkpoint');
    }
    function reset(){marker.setAttribute('visibility','hidden');note.textContent=caption;}
    svg.onpointermove=svg.onpointerdown=e=>{
      const box=svg.getBoundingClientRect();
      inspect(Math.round(((e.clientX-box.left)*440/box.width-54)/334*(pts.length-1)));
    };
    plot.tabIndex=0;plot.setAttribute('aria-label','Explore units with left and right arrows');
    plot.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();inspect(i+(e.key==='ArrowRight'?1:-1));}};
    plot.onfocus=()=>inspect(i);
    plot.onblur=reset;svg.onpointerleave=e=>{if(e.pointerType==='mouse')reset();};
    plot.replaceChildren(svg);reset();
  }
  let requestId=0;
  async function paint(h){
    const id=++requestId,days=Number($('range').value);
    const plot=$('plot');
    plot.removeAttribute('tabindex');plot.onkeydown=plot.onfocus=plot.onblur=null;
    plot.textContent='Loading results…';$('chartNote').textContent='';$('range').disabled=false;
    try {
      const data=pro?await ledger(h,days).catch(()=>checkpoints(h,days)):await checkpoints(h,days);
      if(id===requestId)draw(data,h);
    }catch{
      if(id!==requestId)return;
      retry(plot,'No verified trend for this period.',()=>paint(h));
      $('chartNote').textContent='See the full record for available results.';
    }
  }
  $('range').onchange=()=>paint(examples[index]);

  async function recent(h,table) {
    const url = '/around-the-web/'+h.slug+'/';
    const loading = el('small','Loading recent form…');
    table.replaceWith(loading);
    try {
      const form = await publicResults(h);
      table.setAttribute('aria-label','Recent form by date posted');
      table.querySelector('th').textContent = 'Window';
      const body = table.tBodies[0];
      body.replaceChildren();
      for (const {values} of form.windows) {
        const tr = body.insertRow();
        values.forEach((v,i) => tr.append(el('td',v,i===3 ? tone(parseFloat(v.replace('−','-'))) : '')));
      }
      loading.replaceWith(table);
    } catch {
      const link = el('a','Open public record →');
      link.href = url;
      loading.replaceChildren('Recent form unavailable. ',link);
    }
  }
  function syncLensPills() {
    const val = $('lens') ? $('lens').value : 'volume';
    const box = $('wdLensPills');
    if (!box) return;
    for (const b of box.querySelectorAll('button[data-lens]')) {
      b.disabled = false;
      b.setAttribute('aria-pressed',String(b.dataset.lens===val));
      b.classList.toggle('is-on', b.getAttribute('data-lens') === val);
    }
  }
  $('view').onchange = () => { showRecord(); track('view_'+$('view').value); };
  if ($('lens')) $('lens').onchange = () => { applyLens(); syncLensPills(); showRecord(); track('lens_'+$('lens').value); };
  if ($('wdLensPills')) {
    $('wdLensPills').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-lens]');
      if (!btn || btn.disabled || !$('lens')) return;
      $('lens').value = btn.getAttribute('data-lens');
      applyLens(); syncLensPills(); showRecord(); track('lens_'+$('lens').value);
    });
  }
  function showRecord() {
    const h = examples[index];
    const sample = $('sample');
    const headRow = el('div', null, 'wd-rec-head');
    headRow.append(el('h3', 'Account #' + h.slug.slice(3)));
    const tier = sampleTier(h.graded);

    sample.replaceChildren(headRow);
    sample.append(el('small', h.source_label + ' · ' + fmt(h.graded) + ' graded picks · All time'));
    const line = el('div', null, 'splitstats');
    for (const [label,value,num] of [['W–L–P',h.record.split('-').length === 2 ? h.record+'-0' : h.record],['Units',signed(h.units,'u'),h.units],['ROI',signed(h.roi,'%'),h.roi]]) {
      const div = el('div');
      div.append(el('strong',value,tone(num)),label);
      line.append(div);
    }
    const [wins, losses, pushes = 0] = h.record.split('-').map(Number);
    const rate = wins+losses ? (100*wins/(wins+losses)).toFixed(1)+'% win rate' : 'No decisions';
    const legend = el('small',rate+' · Wins, losses and pushes');
    const table = el('table');
    table.setAttribute('aria-label','Most graded sports for this account');
    const head = table.createTHead().insertRow();
    ['Sport','Picks','Win rate','ROI'].forEach(t => head.append(el('th',t)));
    const body = table.createTBody();
    for (const [name,s] of leagues(h)) {
      const row = body.insertRow();
      row.append(el('td',name),el('td',fmt(s.graded)),el('td',Number.isFinite(s.win_rate) ? s.win_rate.toFixed(1)+'%' : '—'),
        el('td',signed(s.roi,'%'),tone(s.roi)));
    }
    const lensKey = $('lens') ? $('lens').value : 'volume';
    sample.append(line,legend);
    $('accountDetail').replaceChildren(table,el('small',(LENS_LABEL[lensKey] || 'Most graded accounts')+' · '+(index+1)+' of '+examples.length+' · Unedited winners & losers'));
    const detail = el('details');
    const summary = el('summary','Check the sample and grading');
    summary.style.cssText='cursor:pointer;min-height:44px;display:flex;align-items:center;text-decoration:underline';
    detail.append(summary,el('p',fmt(wins+losses)+' decisions · '+fmt(pushes)+' pushes. Win rate excludes pushes.'));
    if (count(h.unit_picks) && h.unit_picks<=h.graded) {
      detail.append(el('p',fmt(h.unit_picks)+' of '+fmt(h.graded)+' graded picks have unit results. '+fmt(h.graded-h.unit_picks)+' excluded from units.'));
    }
    detail.append(el('p','Last pick time · '+stamp(h.last_pick_at)));
    const link=el('a','Open the underlying record →');
    link.href='/around-the-web/'+h.slug+'/';
    detail.append(link);
    $('accountDetail').append(detail);
    $('position').textContent=tier.text;
    paint(h);
    $('profile').href = '/around-the-web/'+h.slug+'/';
    $('view').disabled = false;
    if ($('view').value === 'recent') recent(h,table);
    $('controls').hidden = false;
    // Reserve the tallest record height while rotating accounts.
    if (innerWidth !== heldWidth) { heldWidth = innerWidth; held = 0; sample.style.minHeight = ''; }
    if (!sample.querySelector('details[open]')) {
      held = Math.max(held, sample.offsetHeight);
      sample.style.minHeight = held + 'px';
    }
  }
  let held = 0, heldWidth = 0;
  // The explorer moves on its own every 9 seconds and waits 20 after a visitor picks something.
  function rotate() {
    const box = $('explore'), DWELL = 9000, HOLD = 20000, TICK = 500;
    const pause = el('button');
    pause.type = 'button';
    pause.id = 'pause';
    pause.style.cssText = 'width:auto;padding:0 12px;margin-right:6px;font-size:14px';
    let elapsed = 0, hovering = false, visible = true;
    let paused = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const label = () => { pause.textContent = paused ? 'Play' : 'Pause'; pause.setAttribute('aria-label', (paused ? 'Play' : 'Pause') + ' rotating records'); };
    pause.onclick = () => { paused = !paused; elapsed = 0; label(); };
    label();
    $('prev').before(pause);
    box.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') hovering = true; });
    box.addEventListener('pointerleave', () => { hovering = false; });
    for (const type of ['click','change']) box.addEventListener(type, e => { if (e.target !== pause) elapsed = DWELL-HOLD; });
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[es.length-1].isIntersecting; }).observe(box);
    setInterval(() => {
      if (paused || hovering || !visible || document.hidden || examples.length < 2 || $('view').value === 'recent' ||
        $('filters').open || $('recordsPanel').hidden || box.querySelector(':focus-visible') || $('sample').querySelector('details[open]')) return;
      elapsed += TICK;
      if (elapsed < DWELL) return;
      elapsed = 0;
      index = (index+1)%examples.length;
      $('sample').setAttribute('aria-live','off');
      showRecord();
      setTimeout(() => $('sample').setAttribute('aria-live','polite'), 300);
    }, TICK);
  }
  for (const [id,delta] of [['next',1],['prev',-1]]) $(id).onclick = () => {
    index = (index+delta+examples.length)%examples.length;
    showRecord();
    track('record_'+id);
  };
  async function directory() {
    try {
      const {handicappers:rows,totals} = await read('/around-the-web/atw-board.json');
      const graded = rows.reduce((n,h) => n + (count(h.graded) ? h.graded : NaN),0);
      const records = rows.filter(h => h.graded > 0);
      if (!records.length || graded !== totals.graded || records.length !== totals.with_record) throw new Error('Totals');
      // Project the same public feed as the directory onto a display-only allowlist.
      pool = records.map(({slug,source_label,record,graded,units,roi,by_sport,unit_picks,last_pick_at}) =>
        ({slug,source_label,record,graded,units,roi,by_sport,unit_picks,last_pick_at})).filter(h => /^th-\d+$/.test(h.slug) && /^\d+-\d+(-\d+)?$/.test(h.record) &&
          h.record.split('-').reduce((sum,n) => sum+Number(n),0) === h.graded && leagues(h).length);
      applyLens();
      if (!examples.length) throw new Error('No preview');
      if ($('lens')) $('lens').disabled = false;
      syncLensPills();
      showRecord();
      if (!$('pause')) rotate();
    } catch {
      $('plot').textContent='No account selected.';
      retry($('sample'),'Directory preview unavailable. Browse free records or try again.',directory);
    }
  }
  let sources = [];
  function breakdown() {
    const key = $('metric').value;
    const rows = sources.slice().sort((a,b) => b[key]-a[key]);
    $('sources').replaceChildren();
    for (const s of rows) {
      const line = el('div',null,'bar');
      const bar = el('div',null,'track');
      const fill = el('i');
      fill.style.width = (100*s[key]/(rows[0][key] || 1))+'%';
      bar.append(fill);
      line.append(el('span',s.label),bar,el('b',fmt(s[key])));
      $('sources').append(line);
    }
  }
  $('metric').onchange = () => { breakdown(); track('coverage_'+$('metric').value); };
  async function stats() {
    try {
      const d = await read(api+'stats');
      if (!d.sources?.length || d.sources.length !== d.platforms || !count(d.posts_captured) ||
          ['graded_picks','pending_picks','accounts_monitored'].some(k =>
            d.sources.some(s => !count(s[k])) || d.sources.reduce((n,s) => n+s[k],0) !== d[k])) throw new Error('Totals');
      if (!['with_record','accounts_discovered','accounts_with_verified_pick'].every(k=>count(d[k]))) throw Error('Missing totals');
      $('graded').textContent = fmt(d.graded_picks);
      $('records').textContent = fmt(d.with_record);
      sources = d.sources;
      $('metric').disabled = false;
      $('posts').textContent = fmt(d.posts_captured);
      $('monitored').textContent = fmt(d.accounts_monitored);
      $('coverage').textContent = fmt(d.accounts_discovered)+' external accounts discovered, '+fmt(d.accounts_with_verified_pick)+' with a verified pick. These are separate from TMR members. '+fmt(d.platforms)+' platforms across '+fmt(d.communities)+' communities. Compare source activity by graded picks, monitored accounts or picks still awaiting results.';
      $('activity').textContent = fmt(d.picks_captured_today)+' picks captured today · '+fmt(d.new_accounts_today)+' new accounts (Pacific time)';

      $('clock').textContent = 'Snapshot '+stamp(d.generated_at)+' | Last capture '+stamp(d.last_capture_at)+' · Last grade '+stamp(d.last_graded_at);
      $('fresh').textContent=Date.now()-Date.parse(d.generated_at)<900000 && Date.parse(d.generated_at)<=Date.now()+60000?'Live':'Snapshot';
      $('fresh').classList.toggle('live',$('fresh').textContent==='Live');
      $('fresh').title=$('clock').textContent;
      breakdown();
    } catch {
      $('metric').disabled = true;
      $('fresh').classList.remove('live');$('fresh').textContent='Offline';
      for(const id of ['posts','records','monitored','graded']) $(id).textContent='—';
      $('activity').textContent = $('clock').textContent = '';
      $('coverage').textContent = 'Tracking totals are temporarily unavailable.';
      retry($('sources'),'Source feed unavailable.',stats);
    }
  }
  async function boardSummary() {
    const box = $('mix');
    try {
      const d = await read('https://api.trustmyrecord.com/api/pro/pending-board/summary');
      if (!count(d.picks) || !count(d.handicappers) || !count(d.graded_25_handicappers) ||
          d.graded_25_handicappers > d.handicappers || !Array.isArray(d.leagues)) throw new Error('Summary');
      $('pendingTotal').textContent = fmt(d.picks);
      $('pending').textContent = fmt(d.picks)+' pending picks';
      const strongLine = count(d.strong_consensus_count) && d.strong_consensus_count > 0
        ? fmt(d.strong_consensus_count)+' high-conviction consensus spots (2+ profitable 25+ aligned)'
        : null;
      const nodes = [el('div',fmt(d.handicappers)+' accounts · '+fmt(d.graded_25_handicappers)+' with 25+ graded picks')];
      if (strongLine) nodes.push(el('div', strongLine, 'wd-cons-pulse'));
      box.replaceChildren(...nodes);
      const sports = el('div',null,'sports');
      for (const league of d.leagues) sports.append(el('span',league));
      box.append(sports,el('small','Board snapshot '+stamp(d.generated_at)));
    } catch {
      $('pendingTotal').textContent='—'; $('pending').textContent = 'Live Betting Board';
      retry(box,'Board summary unavailable.',boardSummary);
    }
  }
  function windowMetrics(p) {
    if (!count(p?.picks) || ![p.w,p.l,p.p].every(count) || p.w+p.l+p.p!==p.picks) return null;
    const decisions=p.w+p.l;
    const priced=[p.risked,p.at_posted_price,p.at_reference_price,p.graded_without_price].every(count) &&
      p.at_posted_price+p.at_reference_price===p.risked && p.graded_without_price+p.risked===p.picks;
    const roi=priced && p.risked && Number.isFinite(p.units) && p.units>=-p.risked ? p.units*100/p.risked : null;
    const valid=roi!==null && Number.isFinite(p.roi_pct) && Math.abs(p.roi_pct-roi)<=0.005001+0.5/p.risked;
    return {decisions,priced,valid,rate:decisions ? (100*p.w/decisions).toFixed(1)+'%' : 'Unavailable'};
  }
  let perfTimer;
  async function performanceReport(attempt = 0) {
    clearTimeout(perfTimer);
    const out = $('performance');
    try {
      const d = await read(api+'performance');
      if (!Number.isFinite(Date.parse(d.verified_at)) || Date.parse(d.verified_at)>Date.now()) throw new Error('Unverified');
      const lines = [el('b',(d.stale?'Last verified performance':'Verified performance')+' · Accounts with 25+ prior graded picks')];
      for (const [label,key] of [['Last 30 days','last_30_days'],['Since tracking began','since_tracking']]) {
        const p=d[key], window=d.windows?.[key], m=windowMetrics(p);
        if (!m) throw new Error('Incomplete');
        const summary=el('div');
        summary.style.cssText='margin:12px 0;padding:12px;border:1px solid #64748b;border-radius:10px;overflow-wrap:anywhere';
        summary.append(el('strong',label+' · '+fmt(p.picks)+' graded'));
        summary.append(el('div',[p.w,p.l,p.p].join('–')+' W–L–P · '+m.rate+' win rate on '+fmt(m.decisions)+' decisions'));
        summary.append(el('div',m.valid ? signed(p.units,'u')+' · '+signed(p.roi_pct,'%')+' ROI on '+fmt(p.risked)+' units risked' :
          'Units and ROI unavailable until price totals reconcile.',m.valid?tone(p.units):''));
        if (m.priced) {
          const detail=el('details');
          detail.append(el('summary','Price coverage · '+fmt(p.risked)+' of '+fmt(p.picks)));
          detail.append(el('p',fmt(p.at_posted_price)+' at the posted price · '+fmt(p.at_reference_price)+' at a TMR reference price · '+
            fmt(p.graded_without_price)+' without prices. Unpriced grades count toward the record only. Each priced pick risks one unit.'));
          if (count(p.excluded_price_check)) detail.append(el('p','Outside this sample · '+fmt(p.excluded_price_check)+' excluded by price checks.'));
          summary.append(detail);
        }
        if (Date.parse(window?.from)<Date.parse(window?.to) && Date.parse(window.to)<=Date.now()) {
          summary.append(el('small',stamp(window.from)+' through '+stamp(window.to)));
        }
        lines.push(summary);
      }
      lines.push(el('small',(d.stale ? 'Update delayed. Last verified ' : 'Verified ')+stamp(d.verified_at)+'. Settled picks only.'));
      out.replaceChildren(...lines);
    } catch (err) {
      const msg = 'Verified performance report temporarily unavailable.';
      retry(out,msg,() => performanceReport());
      const link = el('a','Browse public records →');
      link.href = '/around-the-web/';
      out.append(' ',link);
      if (!attempt && err.message === '503') perfTimer = setTimeout(() => performanceReport(1),60000);
    }
  }
  async function member() {
    const session = window.TMRSession;
    if (!session?.hasTokens?.() || !session.authFetch) return;
    try {
      const r = await session.authFetch('https://api.trustmyrecord.com/api/premium/me');
      if (!r.ok) return;
      const sub = (await r.json()).subscription;
      if (!['pro','elite','ultimate'].includes(sub?.tier)) return;
      if (sub.expires_at && !(Date.parse(sub.expires_at) > Date.now())) return;
      pro=true; if(examples[index]) paint(examples[index]);
      document.querySelectorAll('#wd [data-plan]').forEach(link => {
        link.textContent = 'Open the Pro board';
        link.href = '/pro/picks/';
      });
    } catch { /* The server decides board access. */ }
  }
  $('sample').prepend('Loading records… ');
  directory();
  stats();
  boardSummary();
  performanceReport();
  member();
  setInterval(() => { if (!document.hidden) { stats(); boardSummary(); } }, 300000);
})();
