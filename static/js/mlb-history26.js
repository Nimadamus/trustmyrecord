(function () {
  'use strict';
  const root = document.getElementById('mlbHistory26');
  if (!root) return;
  const mode = root.dataset.mode;
  const season = mode === 'season';
  const replay = mode === 'replay';
  const page = { season:'mlb-season-simulator', replay:'mlb-playoff-simulator', results:'mlb-playoff-odds' };
  const labels = { season:'Season predictions', replay:'Replay bracket', results:'Final results' };
  const style = document.createElement('style');
  style.textContent = `
    #mlbHistory26{background:#101e31;color:#eef5ff;border:1px solid #31445c;border-radius:14px;padding:16px;margin:16px auto;font:15px/1.5 Inter,system-ui,sans-serif;text-align:left}
    #mlbHistory26 summary{display:flex;align-items:center;justify-content:space-between;gap:12px;list-style:none;cursor:pointer;color:#ffda83;font-weight:700;min-height:44px}
    #mlbHistory26 summary::-webkit-details-marker{display:none}
    #mlbHistory26 summary::after{content:"+";flex:none;font-size:18px;line-height:1}
    #mlbHistory26 details[open]>summary::after{content:"\\2212"}
    #mlbHistory26 .compare26{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:12px}
    #mlbHistory26 select,#mlbHistory26 input{display:block;width:100%;box-sizing:border-box;min-height:44px;background:#081424;border:1px solid #506783;border-radius:8px;padding:8px;color:white;font:16px Inter,system-ui,sans-serif}
    #mlbHistory26 select{appearance:none;-webkit-appearance:none;padding-right:36px;text-overflow:ellipsis;background:#081424 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' fill='none' stroke='%239fb8d6' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M1 1.5l5 5 5-5'/%3E%3C/svg%3E") no-repeat right 14px center}
    #mlbHistory26 output{display:block;color:#bcd2eb;margin:10px 0}
    #mlbHistory26 strong{color:#fff;font-size:18px}
    #mlbHistory26 a{display:inline-block;color:#83e4cf;margin:8px 18px 0 0;text-decoration:underline}
    #mlbHistory26 table{table-layout:fixed;overflow-wrap:anywhere;min-width:0;width:100%;color:inherit;font-size:14px}
    #mlbHistory26 td,#mlbHistory26 th{min-width:0;text-align:left;padding:5px;white-space:normal}
  `;
  document.head.appendChild(style);
  fetch('/data/mlb-final-2026.json?v=115736999c2a').then(r => {
    if (!r.ok) throw Error();
    return r.json();
  }).then(data => {
    const teams = data.teams.sort((a,b) => b.w-a.w || a.name.localeCompare(b.name));
    const series = data.series;
    if (data.year !== 2026 || teams.length !== 30 || new Set(teams.map(t=>t.espn_abbr)).size !== 30 ||
        series.length !== 11 || teams.reduce((n,t)=>n+t.w,0)!==2429) throw Error();
    const byCode = new Map(teams.map(t=>[t.espn_abbr,t]));
    const rounds = {F:'Wild Card', D:'Division Series', L:'League Championship', W:'World Series'};
    const snapshots = (Array.isArray(data.archive) ? data.archive : []).map(snap=>{
      const cutoff=Date.parse(snap.cutoff);
      const valid=Number.isFinite(cutoff) && Number.isSafeInteger(snap.committed) &&
        snap.committed>0 && snap.committed*1000<cutoff && snap.stage!=='D';
      return valid ? snap : {...snap,title:null};
    });
    function priceAt(snap,code) {
      const raw=snap.title && snap.title[code];
      return typeof raw==='string' && /^\d+(\.\d+)?%$/.test(raw) && parseFloat(raw)<=100 ? raw : null;
    }
    const query = new URLSearchParams(location.search).get('club26');
    const start = byCode.has(query) ? query : series.find(s=>s.round==='W').a;
    root.innerHTML = '<details' + (replay ? '' : ' open') + '><summary>' +
      (replay ? 'Reveal actual 2026 series results' : 'Compare clubs · 2026 final records') +
      '</summary><div class="compare26"></div><div class="delta26" aria-live="polite"></div><nav aria-label="MLB season tools"></nav></details>';
    const grid = root.querySelector('.compare26');
    const controls = [];
    function club(label,code) {
      const panel=document.createElement('label');
      panel.textContent=label;
      const sel=document.createElement('select');
      sel.setAttribute('aria-label',label);
      teams.forEach(t=>sel.add(new Option(t.name,t.espn_abbr)));
      sel.value=code;
      const out=document.createElement('output');
      panel.append(sel,out);
      grid.append(panel);
      controls.push({sel,out});
    }
    club('Club',start);
    if (!season && !replay) club('Compare with',start==='TB'?'MIL':'TB');
    const targets=new Map();
    let target;
    if (season) {
      const label=document.createElement('label');
      label.textContent='2027 win target · unsaved';
      target=document.createElement('input');
      Object.assign(target,{type:'number',min:'0',max:'162',step:'1',value:byCode.get(start).w});
      label.append(target);
      grid.append(label);
      target.addEventListener('input',render);
    }
    const signed=n=>(n>0?'+':'')+n;
    function render() {
      const delta=root.querySelector('.delta26');
      const selected=controls.map(({sel,out})=>{
        const t=byCode.get(sel.value);
        const rank=1+teams.filter(o=>o.division===t.division && o.w>t.w).length;
        const head=document.createElement('strong');
        head.textContent=t.w+'–'+t.l+' · '+signed(t.rs-t.ra)+' run differential';
        out.replaceChildren(head,document.createElement('br'),t.division+' · '+(rank-1)+' clubs with more wins · '+t.rs+' scored / '+t.ra+' allowed');
        return t;
      });
      const a=selected[0], b=selected[1], k=a.espn_abbr;
      if (target) {
        const v=target.valueAsNumber;
        delta.textContent=Number.isInteger(v) && v>=0 && v<=162 ?
          v+'–'+(162-v)+' · '+signed(v-a.w)+' wins vs 2026. This estimate stays separate from your contest entry.' :
          'Enter a whole number from 0 to 162.';
        if (Number.isInteger(v) && v>=0 && v<=162) {
          targets.set(k,v);
          const wins=t=>targets.get(t.espn_abbr) ?? t.w;
          const budget=document.createElement('p');
          budget.id='winBudget';
          const games=teams.length*162/2;
          const sum=teams.reduce((total,t)=>total+wins(t),0);
          const gap=sum-games;
          budget.textContent='League check · '+sum.toLocaleString()+' target wins across '+games.toLocaleString()+
            ' games if every club plays 162. '+(gap===0?'Totals balance. Individual matchups can still conflict.':
            (gap>0?'Remove ':'Add ')+Math.abs(gap)+' win'+(Math.abs(gap)===1?'':'s')+' across the league to balance the targets.')+
            ' Unedited clubs use 2026 wins. The 2026 schedule finished one game short of this total.';
          delta.append(budget);
          const rivals=teams.filter(t=>t.division===a.division).sort((x,y)=>wins(y)-wins(x)||x.name.localeCompare(y.name));
          const title=document.createElement('h3');
          title.textContent=a.division+' · win targets';
          const table=document.createElement('table');
          table.id='divisionTargets';
          const head=table.createTHead().insertRow();
          ['Club','2026 W','Target','Behind'].forEach(text=>{
            const th=document.createElement('th');
            th.scope='col';th.textContent=text;head.append(th);
          });
          const body=table.createTBody();
          function action(text,run) {
            const button=document.createElement('button');
            button.type='button';button.textContent=text;
            button.style.cssText='min-height:44px;padding:6px 10px;background:#162f48;color:#83e4cf;border:1px solid #477293;border-radius:8px;cursor:pointer';
            button.onclick=run;
            return button;
          }
          rivals.forEach(t=>{
            const row=body.insertRow();
            const edit=action(t.espn_abbr,()=>{
              controls[0].sel.value=t.espn_abbr;
              controls[0].sel.dispatchEvent(new Event('change'));
              target.focus();target.select();
            });
            edit.setAttribute('aria-label','Edit '+t.name+' win target');
            row.insertCell().append(edit);
            [t.w,wins(t),wins(rivals[0])-wins(t)].forEach(n=>row.insertCell().textContent=n);
            if (t===a) row.style.cssText='background:#21425b;color:white;font-weight:700';
          });
          const caption=document.createElement('p');
          caption.textContent='Select a club to edit. Other clubs start at 2026 wins. Behind shows wins below the highest target. Ties stand. These independent targets do not account for the schedule or predict playoff odds.';
          delta.append(title,table,caption,action('Reset all targets',()=>{
            targets.clear();target.value=a.w;render();target.focus();
          }));
        }
      } else if (b) {
        delta.textContent=a===b?'Select two different clubs.':a.name+' vs '+b.name+' · '+signed(a.w-b.w)+' wins · '+signed(a.rs-a.ra-b.rs+b.ra)+' run differential gap';
      } else {
        const games=series.filter(s=>s.a===k || s.b===k).sort((x,y)=>'FDLW'.indexOf(x.round)-'FDLW'.indexOf(y.round));
        delta.replaceChildren();
        if (!games.length) delta.textContent='Missed the 2026 postseason.';
        games.forEach(s=>{
          const other=s.a===k?s.b:s.a;
          const row=document.createElement('div');
          row.textContent=rounds[s.round]+' vs '+byCode.get(other).name+' · '+(s.wins[k]>s.wins[other]?'W ':'L ')+s.wins[k]+'–'+s.wins[other];
          const archive=snapshots.find(x=>x.stage===s.round);
          if (archive) {
            const chance=priceAt(archive,k);
            const note=document.createElement('p');
            if (chance) {
              note.textContent='World Series chance before this round '+chance+' · '+archive.read+
                '. This was the chance to win the title, not this series.';
              row.append(note);
            }
          }
          delta.append(row);
        });
      }
      if (mode === 'results' && snapshots.length && a!==b) {
        const title=document.createElement('h3');
        title.textContent='World Series title chance before each round';
        const table=document.createElement('table');
        const header=table.createTHead().insertRow();
        ['Round',a.short || a.espn_abbr,b.short || b.espn_abbr].forEach(label=>{
          const th=document.createElement('th');
          th.scope='col';
          th.textContent=label;
          header.append(th);
        });
        const body=table.createTBody();
        const sources=document.createElement('details');
        const summary=document.createElement('summary');
        summary.textContent='When each forecast was made';
        sources.append(summary);
        // Only rounds with a forecast made before that round for the clubs still in it.
        snapshots.filter(snap=>snap.title).forEach(snap=>{
          const tr=body.insertRow();
          tr.insertCell().textContent=rounds[snap.stage];
          selected.forEach(t=>{tr.insertCell().textContent=priceAt(snap,t.espn_abbr) || '–';});
          const note=document.createElement('p');
          note.textContent=rounds[snap.stage]+' · '+snap.read+'.';
          sources.append(note);
        });
        const actual=body.insertRow();
        actual.insertCell().textContent='Actual finish';
        selected.forEach(t=>{
          const last=series.filter(s=>Object.hasOwn(s.wins,t.espn_abbr)).sort((x,y)=>'FDLW'.indexOf(y.round)-'FDLW'.indexOf(x.round))[0];
          const won=last && last.round==='W' && last.wins[t.espn_abbr]===4;
          actual.insertCell().textContent=won?'Champion':last?'Lost '+rounds[last.round]:'Missed playoffs';
        });
        const limits=document.createElement('p');
        limits.textContent='TMR projections from 10,000 simulations each, saved before the round began and shown exactly as they were published.';
        sources.append(limits);
        delta.append(title,table,sources);
        const stages=snapshots.filter(s=>s.title);
        const prices=document.createElement('details');
        const priceLabel=document.createElement('summary');
        priceLabel.textContent='Break-even American odds by round';
        prices.append(priceLabel);
        const explainer=document.createElement('p');
        explainer.textContent='Approximate fair prices from rounded title probabilities. Positive prices show profit per 100 staked. Negative prices show the stake for 100 profit. These are not live offers.';
        prices.append(explainer);
        stages.forEach(s=>{
          const line=document.createElement('p');
          line.textContent=rounds[s.stage]+' · '+selected.map(t=>{
            const raw=priceAt(s,t.espn_abbr);
            const prob=/^\d+(\.\d+)?%$/.test(raw) ? parseFloat(raw)/100 : NaN;
            const odds=prob>0 && prob<1 ? (prob<=0.5?'+'+Math.round(100*(1-prob)/prob):'−'+Math.round(100*prob/(1-prob))) : '—';
            return t.espn_abbr+' '+odds;
          }).join(' · ');
          prices.append(line);
        });
        delta.append(prices);
      }
      const nav=root.querySelector('nav');
      nav.replaceChildren();
      Object.keys(page).filter(p=>p!==mode).forEach(p=>{
        const link=document.createElement('a');
        link.href='/'+page[p]+'/?club26='+encodeURIComponent(k)+'#mlbHistory26';
        link.textContent=labels[p];
        nav.append(link);
      });
    }
    controls.forEach(({sel})=>sel.addEventListener('change',()=>{
      if (target) target.value=targets.get(sel.value) ?? byCode.get(sel.value).w;
      render();
    }));
    render();
  }).catch(()=>{root.textContent='2026 comparisons are unavailable. Refresh to retry.';});
}());
