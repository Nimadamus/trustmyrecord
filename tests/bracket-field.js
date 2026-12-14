const P=require('../static/js/playoff-bracket'),fs=require('fs'),assert=require('node:assert/strict');
for(const l of ['nba','nhl','nfl']){
 const html=fs.readFileSync(l+'-playoff-simulator/index.html','utf8');
 const cfg=JSON.parse(html.split('data-playoff-bracket>')[1].split('</script>')[0].split('application/json">')[1]);
 const original=JSON.stringify(cfg),start=performance.now(),rows=P.fieldOdds(cfg,cfg.seeds);
 console.log(l,rows.length,Math.round(performance.now()-start),'ms');
 assert.equal(JSON.stringify(cfg),original);
 assert.equal(rows.length,{nfl:14,nba:20,nhl:16}[l]);
 const near=(a,b)=>assert(Math.abs(a-b)<1e-10,a+' vs '+b);
 near(rows.reduce((s,t)=>s+t.title,0),1);
 for(const c of cfg.confs)near(rows.filter(t=>cfg.teams[t.id].c===c).reduce((s,t)=>s+t.final,0),1);
 for(const r of rows)assert(r.title>=0&&r.title<=r.final);
 if(l==='nfl'){cfg.prob.hfa=0;for(const k in cfg.prob.r)cfg.prob.r[k]=0;}
 else cfg.prob.p=cfg.prob.p.map(row=>row.map(()=>.5));
 for(const r of P.fieldOdds(cfg,cfg.seeds)){
  const i=l==='nhl'?0:cfg.seeds[cfg.teams[r.id].c].indexOf(r.id);
  const expected=l==='nba'?(i<6?1:i<8?.75:.25)/16:l==='nfl'?(i===0?1/8:1/16):1/16;
  near(r.title,expected);
 }
}
