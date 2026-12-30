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
  let pool = [], examples = [], index = 0;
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
  const formCache = new Map();
  async function recent(h,table) {
    const url = '/around-the-web/'+h.slug+'/';
    const loading = el('small','Loading recent form…');
    table.replaceWith(loading);
    try {
      if (!formCache.has(h.slug)) {
        // Parse only the free, signed-out summary. Never mount source markup.
        const doc = new DOMParser().parseFromString(await read(url,true),'text/html');
        const windows = new Map();
        for (const tr of doc.querySelectorAll('table tbody tr')) {
          const [period,picks,record,win,units,roi] = Array.from(tr.cells,c => c.textContent.trim());
          if (!/^Last (7|30|90) days$/.test(period) || !/^[0-9,]+$/.test(picks)) continue;
          if (![win,roi].every(v => /^(?:[+−-]?[0-9.]+%|n\/a|—)$/.test(v))) continue;
          windows.set(period,[period.slice(5),picks,win,roi]);
        }
        if (windows.size !== 3) throw new Error('Missing public windows');
        formCache.set(h.slug,Array.from(windows.values()));
      }
      table.setAttribute('aria-label','Recent form by date posted');
      table.querySelector('th').textContent = 'Window';
      const body = table.tBodies[0];
      body.replaceChildren();
      for (const values of formCache.get(h.slug)) {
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
    headRow.append(el('span', tier.text, 'wd-sg-badge ' + tier.cls));
    sample.replaceChildren(headRow);
    sample.append(el('small', h.source_label + ' · ' + fmt(h.graded) + ' graded picks · All time'));
    const line = el('div', null, 'splitstats');
    for (const [label,value,num] of [['W–L–P',h.record.split('-').length === 2 ? h.record+'-0' : h.record],['Units',signed(h.units,'u'),h.units],['ROI',signed(h.roi,'%'),h.roi]]) {
      const div = el('div');
      div.append(el('strong',value,tone(num)),label);
      line.append(div);
    }
    const [wins, losses, pushes = 0] = h.record.split('-').map(Number);
    const bar = el('div',null,'recordbar');
    bar.setAttribute('aria-hidden','true');
    for (const n of [wins,losses,pushes]) {
      const piece = el('span');
      piece.style.width = (100*n/h.graded)+'%';
      bar.append(piece);
    }
    const rate = wins+losses ? (100*wins/(wins+losses)).toFixed(1)+'% win rate' : 'No decisions';
    const legend = el('small',rate+' · Wins, losses and pushes');
    const table = el('table');
    table.setAttribute('aria-label','Most graded sports for this account');
    const head = table.createTHead().insertRow();
    ['Sport','Picks','Win rate','ROI'].forEach(t => head.append(el('th',t)));
    const body = table.createTBody();
    for (const [name,s] of leagues(h).slice(0,3)) {
      const row = body.insertRow();
      row.append(el('td',name),el('td',fmt(s.graded)),el('td',Number.isFinite(s.win_rate) ? s.win_rate.toFixed(1)+'%' : '—'),
        el('td',signed(s.roi,'%'),tone(s.roi)));
    }
    const lensKey = $('lens') ? $('lens').value : 'volume';
    sample.append(line,bar,legend,table,el('small',(LENS_LABEL[lensKey] || 'Most graded accounts')+' · '+(index+1)+' of '+examples.length+' · Unedited winners & losers'));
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
    sample.append(detail);
    $('profile').href = '/around-the-web/'+h.slug+'/';
    $('view').disabled = false;
    if ($('view').value === 'recent') recent(h,table);
    $('controls').hidden = false;
    // Hold the tallest record seen so the page below never moves when the record changes.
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
        box.querySelector(':focus-visible') || $('sample').querySelector('details[open]')) return;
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
      breakdown();
    } catch {
      $('metric').disabled = true;
      // STAT_SNAPSHOT_20261225: the last known totals stay on the page, with their date.
      $('activity').textContent = $('clock').textContent = '';
      $('coverage').textContent = 'Totals shown are from '+(document.querySelector('.metrics')?.dataset.asOf || 'the last update')+'.';
      retry($('sources'),'Source feed unavailable.',stats);
    }
  }
  async function boardSummary() {
    const box = $('mix');
    try {
      const d = await read('https://api.trustmyrecord.com/api/pro/pending-board/summary');
      if (!count(d.picks) || !count(d.handicappers) || !count(d.graded_25_handicappers) ||
          d.graded_25_handicappers > d.handicappers || !Array.isArray(d.leagues)) throw new Error('Summary');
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
      $('pending').textContent = 'Pro';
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
