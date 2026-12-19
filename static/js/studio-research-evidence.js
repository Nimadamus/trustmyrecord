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
  const status = box.querySelector('p[data-status]');
  try {
    const {examples,verified_at} = await read('examples');
    if (!Array.isArray(examples) || examples.length<4 || examples.length>20 ||
        !['won','lost'].every(result=>examples.some(p=>p.result===result))) throw Error('Incomplete');
    const list = document.createElement('div');
    list.className='grades';
    const groups=new Map();
    for (const p of examples) {
      if (!['won','lost'].includes(p.result) || !Number.isInteger(p.odds) || Math.abs(p.odds)<100 ||
          !p.account || !p.platform || !p.matchup || !p.selection) throw Error('Invalid');
      const key=JSON.stringify([p.matchup,p.game_at,p.sport]);
      let game=groups.get(key);
      if (!game) {
        game=document.createElement('article');
        game.append(make('small','Game start · '+date(p.game_at)),make('h3',p.matchup));
        list.append(game);
        groups.set(key,game);
      }
      const row=document.createElement('div');
      row.className='selection '+p.result;
      const title=make('b',[p.market,p.selection].filter(Boolean).join(' · '));
      const source=make('span',p.platform+' · '+p.account);
      row.append(title,make('strong',p.result==='won'?'Won':'Lost'),source,
        make('span',(p.odds>0?'+':'')+p.odds));
      if (p.posted_at) row.append(make('small','Posted '+date(p.posted_at)));
      game.append(row);
    }
    status.textContent='Verified '+date(verified_at)+' · Settled picks only';
    const note=document.createElement('details');
    note.append(make('summary','How are these picks selected?'),make('p','The latest four wins or losses by game start come from reconciled external profiles with 25+ graded picks and original odds. The sample expands to include both outcomes, up to 20 picks. It cannot estimate a win rate.'));
    box.append(list,note);
  } catch {
    status.textContent='Verified settled picks are temporarily unavailable.';
  }
})();
