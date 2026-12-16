// Public, read-only sample. Never render a pending selection or a fallback price.
(async function () {
  'use strict';
  const box = document.getElementById('researchEvidence');
  if (!box) return;
  const api = 'https://api.trustmyrecord.com/api/pro/watchdog/';
  function date(value) {
    if (!value || !Number.isFinite(Date.parse(value))) throw Error('Timestamp missing');
    return new Date(value).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Los_Angeles'})+' PT';
  }
  const make = (tag,text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  };
  async function read(path) {
    const r = await fetch(api+path,{signal:AbortSignal.timeout(8000)});
    if (!r.ok) throw Error('Unavailable');
    return r.json();
  }
  if (!document.getElementById('coverage')) read('stats').then(d => {
    const stats = ['accounts_discovered','accounts_monitored','accounts_with_verified_pick','with_record','graded_picks'];
    const labels = ['discovered','monitored','with a verified pick','with a graded record','graded picks'];
    if (!stats.every(k=>Number.isSafeInteger(d[k]) && d[k]>=0)) return;
    box.prepend(make('p','External Watchdog accounts · '+stats.map((k,i)=>d[k].toLocaleString('en-US')+' '+labels[i]).join(' · ')+'. Snapshot '+date(d.generated_at)+'. TMR member records are counted separately.'));
  }).catch(()=>{});
  const status = box.querySelector('p[data-status]');
  try {
    const {examples,verified_at} = await read('examples');
    if (!Array.isArray(examples) || examples.length<4 || examples.length>20 ||
        !['won','lost'].every(result=>examples.some(p=>p.result===result))) throw Error('Incomplete');
    const list = document.createElement('div');
    list.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:12px';
    for (const p of examples) {
      if (!['won','lost'].includes(p.result) || !Number.isInteger(p.odds) || Math.abs(p.odds)<100 ||
          !p.account || !p.platform || !p.matchup || !p.selection) throw Error('Invalid');
      const card = document.createElement('article');
      card.style.cssText='padding:16px;border-radius:12px;background:#102239;border:1px solid #34516d;line-height:1.5';
      const result = make('strong',p.result==='won'?'Won':'Lost');
      result.style.color=p.result==='won'?'#77edc9':'#ffb4a7';
      card.append(result,make('div',p.matchup),make('b',[p.market,p.selection].filter(Boolean).join(' · ')),
        make('div','Posted odds '+(p.odds>0?'+':'')+p.odds),
        make('small',p.platform+' · '+p.account),make('div','Game start '+date(p.game_at)));
      if (p.posted_at) card.append(make('div','Posted '+date(p.posted_at)));
      list.append(card);
    }
    status.textContent='Verified '+date(verified_at)+'. Latest four wins or losses by game start from reconciled external profiles with 25+ graded picks and original odds. We extend the sequence until both outcomes appear, up to 20. This sample cannot estimate a win rate.';
    box.append(list,make('p','Use the full record to check volume and results by sport before weighing a pending pick. The price matters because the same winning selection can pay very different amounts.'));
  } catch {
    status.textContent='Verified settled picks are temporarily unavailable.';
  }
})();
