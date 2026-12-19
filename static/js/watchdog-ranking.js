/* The board endpoint returns all qualifying handicappers in one response.
   Keep unavailable values distinct from zero, including when direction changes. */
(function(root) {
  const numeric = v => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v !== 'string') return null;
    const s = v.trim().replace(/^−/, '-').replace(/[%u]$/i, '').trim();
    return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s) ? Number(s) : null;
  };
  const metrics = {
    units: 'Net units', record: 'Wins', roi: 'ROI', flat_roi:'Flat ROI',
    pct:'Win %', graded:'Picks', last10:'Last 10', pending:'Pending', streak:'Streak',
    name:'Handicapper', source:'Source'
  };
  function value(c,k) {
    const w=numeric(c.record?.w), l=numeric(c.record?.l);
    switch(k) {
      case 'source': case 'name': return c[k]?.trim().toLowerCase() || null;
      case 'record': return w;
      case 'pct': return w!==null && l!==null && w+l>0 ? 100*w/(w+l) : null;
      case 'pending': return c.shown?.length ?? null;
      case 'last10': return numeric(c.last10?.units);
      default: return numeric(c[k]);
    }
  }
  function compare(a,b,dir) {
    if (a===null || b===null) return (a===null)-(b===null);
    return dir*(a<b?-1:a>b?1:0);
  }
  function rank(rows,{key,dir}) {
    return rows.slice().sort((a,b)=>compare(value(a,key),value(b,key),dir)
      || compare(value(a,'graded'),value(b,'graded'),-1)
      || String(a.key).localeCompare(String(b.key)));
  }
  const api={numeric,metrics,value,rank};
  if (typeof module==='object') module.exports=api;
  else root.WatchdogRanking=api;
})(globalThis);
