/* Rotating samples. One small carousel, TMRRotate.mount(), plus the page pieces that use it.
   Real data only: data/rotation-samples.json (scripts/bake_rotation_samples.py) and public API reads.
   When a source is missing the page keeps what it already shows. */
(() => {
  'use strict';
  if (window.TMRRotate) return;
  const API = 'https://api.trustmyrecord.com/api';
  const DWELL = 9000, HOLD = 20000, TICK = 500;
  const still = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const num = v => Number(v).toLocaleString('en-US');
  const rec = v => esc(v).replace(/\d+(?:-\d+){1,2}/g, m => `<span style="white-space:nowrap">${m}</span>`);
  const signed = v => (v < 0 ? '-' : '+') + Math.abs(v).toFixed(2);
  const pct = v => (v < 0 ? '-' : '+') + Math.abs(v).toFixed(1) + '%';
  const day = v => { const d = new Date(String(v).slice(0, 10) + 'T12:00:00Z'); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }); };

  const CSS = `
.trot{min-width:0;text-align:left}
.trot-stage{display:grid}
.trot-s{grid-area:1/1;min-width:0;opacity:0;visibility:hidden;transition:opacity .3s ease,visibility 0s .3s}
.trot-s.on{opacity:1;visibility:visible;transition:opacity .5s ease .3s,visibility 0s .3s}
.trot-nav{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px}
.trot-dots{display:flex;flex:1 1 auto;min-width:0}
.trot .trot-dots button{all:unset;box-sizing:border-box;flex:0 1 22px;min-width:0;height:28px;display:grid;place-items:center;cursor:pointer}
.trot .trot-dots button::before{content:"";width:7px;height:7px;border-radius:9px;background:#8296ad;opacity:.55;transition:width .2s,opacity .2s}
.trot .trot-dots button[aria-current]::before{width:16px;opacity:1;background:#d99f1b}
.trot .trot-pause{all:unset;box-sizing:border-box;flex:none;cursor:pointer;padding:6px 10px;border-radius:8px;border:1px solid rgba(130,150,173,.45);font:700 12px/1.2 Inter,system-ui,sans-serif;color:inherit}
.trot .trot-dots button:focus-visible,.trot .trot-pause:focus-visible{outline:2px solid #4DA3FF;outline-offset:1px}
.trot-live{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.trc{display:flex;flex-direction:column;gap:5px;height:100%;box-sizing:border-box;font:400 14px/1.4 Inter,system-ui,sans-serif;color:inherit!important;text-decoration:none!important}
.trc-k{display:flex;align-items:center;justify-content:space-between;gap:8px;font:800 11px/1.3 Inter,system-ui,sans-serif;letter-spacing:.07em;text-transform:uppercase;opacity:.86}
.trc-h{font:800 19px/1.2 Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums}
.trc-h.m{font-size:15.5px;line-height:1.35}
.trc-d{font-size:13px;line-height:1.4;opacity:.86;font-variant-numeric:tabular-nums}
.trc-go{margin-top:auto;font-weight:700;font-size:13.5px}
.trc-t{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.trc-t img{width:24px;height:24px;object-fit:contain}
.trc-p{flex:none;padding:3px 7px;border-radius:6px;font:800 11px/1.2 Inter,system-ui,sans-serif;letter-spacing:.03em;text-transform:none;color:#fff;background:#475a70}
.trc-p.y{background:#15803d}.trc-p.n{background:#b91c1c}
.trot-card{margin:14px 0 4px;padding:13px 14px 8px;border-radius:12px;border:1px solid rgba(130,150,173,.35);background:rgba(130,150,173,.09)}
.ccard .trot-card{padding:16px 18px 10px;margin:18px 0}
.ccard .trc{gap:7px}.ccard .trc-k{font-size:12px}.ccard .trc-h{font-size:24px}.ccard .trc-h.m{font-size:18px}.ccard .trc-d{font-size:15.5px;line-height:1.45}.ccard .trc-go{font-size:15.5px}
.nhlfg .trot-nav{padding:0 30px 14px;margin:0}
html[data-tmr-theme="light"] body.tta .tta-vis.tta-vis.tta-vis.tta-vis:has(.trot){background:linear-gradient(180deg,#0f2a55,#0a1a36)!important}
html[data-tmr-theme="light"] .tta-vis .trot{color:#e8f1fb!important}
.nhlfg .trot-s>a.nhlfg-in{height:100%;box-sizing:border-box}
@media (max-width:640px){.trot .trot-dots button{flex-basis:26px;height:44px}.trot .trot-pause{min-height:44px;padding:10px 12px}.nhlfg .trot-nav{padding:0 20px 12px}}
@media (prefers-reduced-motion:reduce){.trot-s,.trot-s.on{transition:none}}`;

  /* slides: array of nodes or HTML strings. The tallest one reserves the height, so nothing on the page moves. */
  function mount(box, slides, opts) {
    if (!box || !slides.length) return null;
    if (!document.getElementById('trotCss')) {
      const st = document.createElement('style');
      st.id = 'trotCss'; st.textContent = CSS; document.head.append(st);
    }
    const label = (opts && opts.label) || 'Featured';
    box.classList.add('trot');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-roledescription', 'carousel');
    box.setAttribute('aria-label', label);
    const stage = document.createElement('div');
    stage.className = 'trot-stage';
    const items = slides.map(s => {
      const d = document.createElement('div');
      d.className = 'trot-s';
      if (typeof s === 'string') d.innerHTML = s; else d.append(s);
      return d;
    });
    stage.append(...items);
    box.replaceChildren(stage);
    let at = 0, elapsed = 0, hovering = false, visible = true, paused = still;
    const dots = [];
    const show = i => {
      at = (i + items.length) % items.length;
      items.forEach((n, k) => n.classList.toggle('on', k === at));
      dots.forEach((b, k) => k === at ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
    };
    if (items.length > 1) {
      const nav = document.createElement('div'); nav.className = 'trot-nav';
      const row = document.createElement('div'); row.className = 'trot-dots';
      const live = document.createElement('span'); live.className = 'trot-live'; live.setAttribute('role', 'status');
      items.forEach((n, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', label + ' ' + (i + 1) + ' of ' + items.length);
        b.onclick = () => { elapsed = DWELL - HOLD; show(i); live.textContent = n.textContent.replace(/\s+/g, ' ').trim(); };
        dots.push(b); row.append(b);
      });
      const p = document.createElement('button');
      p.type = 'button'; p.className = 'trot-pause';
      const name = () => { p.textContent = paused ? 'Play' : 'Pause'; p.setAttribute('aria-label', (paused ? 'Play' : 'Pause') + ' rotation: ' + label); };
      p.onclick = () => { paused = !paused; elapsed = 0; name(); };
      name();
      nav.append(row, p); box.append(nav, live);
      box.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') hovering = true; });
      box.addEventListener('pointerleave', () => { hovering = false; });
      if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; }).observe(box);
      setInterval(() => {
        if (paused || hovering || !visible || document.hidden || box.querySelector(':focus-visible')) return;
        elapsed += TICK;
        if (elapsed >= DWELL) { elapsed = 0; show(at + 1); }
      }, TICK);
    }
    show(0);
    return { show };
  }
  window.TMRRotate = { mount };

  /* ---------------------------------------------------------------- data */
  const cache = {};
  const json = url => cache[url] || (cache[url] = fetch(url, { credentials: 'omit' }).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); }));
  const samples = () => json('/data/rotation-samples.json');
  const near = (node, fn) => {
    if (!node) return;
    const run = () => Promise.resolve().then(fn).catch(() => { });
    if (!('IntersectionObserver' in window)) return void run();
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); run(); } }, { rootMargin: '700px' });
    io.observe(node);
  };
  const card = cls => { const d = document.createElement('div'); d.className = cls || 'trot-card'; return d; };
  const slide = o => `<${o.href ? `a href="${esc(o.href)}"` : 'div'} class="trc"><span class="trc-k"><span>${o.k}</span>${o.pill || ''}</span>${o.h}${o.d ? `<span class="trc-d">${o.d}</span>` : ''}${o.go ? `<span class="trc-go">${o.go} &rarr;</span>` : ''}</${o.href ? 'a' : 'div'}>`;
  const big = t => `<span class="trc-h">${t}</span>`, mid = t => `<span class="trc-h m">${t}</span>`;
  const logo = a => `<img src="https://a.espncdn.com/i/teamlogos/nfl/500/${esc(String(a).toLowerCase())}.png" alt="" width="24" height="24" loading="lazy">`;

  const watchdogSlides = link => samples().then(d => d.watchdog.map(r => slide({
    href: link && '/around-the-web/' + r.slug + '/',
    k: esc(r.source) + ' &middot; Account #' + esc(r.slug.slice(3)),
    pill: `<span class="trc-p ${r.units > 0 ? 'y' : 'n'}">${r.units > 0 ? 'Up' : 'Down'} ${Math.abs(r.units).toFixed(2)} units</span>`,
    h: big(rec(r.record)),
    d: `${num(r.graded)} picks graded &middot; ${pct(r.roi)} ROI`,
    go: link && 'Open this record'
  })));
  const MARKET = { spread: 'Against the spread', total: 'Totals', moneyline: 'Moneyline' };
  const trendSlides = () => samples().then(d => d.trends.map(r => slide({
    k: esc(r.sport) + ' &middot; ' + MARKET[r.market], h: mid(rec(r.text)),
    d: `${r.pct.toFixed(1)}% without pushes &middot; ${num(r.sample)} games through ${day(r.to)}`
  })));
  const modelSlides = () => samples().then(d => d.models.map(r => slide({
    k: esc(r.sport) + ' &middot; Moneyline, one unit a game', pill: `<span class="trc-p ${r.units > 0 ? 'y' : 'n'}">${pct(r.roi)} ROI</span>`,
    h: mid(`${esc(r.text)}: ${rec(r.record)}`),
    d: `${signed(r.units)} units${r.ats ? ' &middot; ' + rec(r.ats) + ' against the spread' : ''} &middot; through ${day(r.to)}`
  })));

  const findingSlides = () => samples().then(d => d.findings.map(r => slide({
    k: esc(r.s) + ' &middot; ' + ({ ATS: 'Against the spread', ML: 'Moneyline', OU: 'Totals, over-under' }[r.m] || ''),
    h: mid(esc(r.q)), d: `${rec(r.rec[2] ? r.rec.join('-') : r.rec[0] + '-' + r.rec[1])} (${r.pct.toFixed(1)}%) in ${num(r.n)} games through ${day(r.to)}`
  })));

  /* Simulator results: the latest NFL forecasts in the order they were graded, hits and misses as they fell,
     then each league's whole graded record beside the market where the same games are measured. */
  const ok = p => p.catch(() => null);
  function simSlides(games) {
    return Promise.all([ok(json(API + '/nfl/public/accuracy')), ok(json(API + '/nhl/ledger/report')), ok(json(API + '/nba/ledger/report'))]).then(([nfl, nhl, nba]) => {
      const out = [], s = nfl && nfl.served;
      const one = s ? (s.games || []).filter(g => g.final && g.final.home !== g.final.away && g.home_win_prob !== .5 && g.home_win_prob > 0)
        .sort((a, b) => Date.parse(b.kickoff_utc) - Date.parse(a.kickoff_utc)).slice(0, games).map(g => {
          const home = g.home_win_prob > .5, hit = home === (g.final.home > g.final.away);
          const won = g.final.home > g.final.away ? g.home : g.away, hi = Math.max(g.final.home, g.final.away), lo = Math.min(g.final.home, g.final.away);
          return slide({
            k: 'NFL &middot; ' + new Date(g.kickoff_utc).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/Los_Angeles' }),
            pill: `<span class="trc-p ${hit ? 'y' : 'n'}">${hit ? 'Right' : 'Missed'}</span>`,
            h: `<span class="trc-h m trc-t">${logo(g.away)}${esc(g.away)} at ${logo(g.home)}${esc(g.home)}</span>`,
            d: `Simulator before kickoff: ${esc(home ? g.home : g.away)} ${((home ? g.home_win_prob : 1 - g.home_win_prob) * 100).toFixed(1)}%. Final: ${esc(won)} won ${hi}-${lo}.`
          });
        }) : [];
      const recs = [];
      const total = (lg, n, rate, when, extra) => {
        if (!(n > 0) || !(rate > 0 && rate < 1)) return;
        const r = Math.round(n * rate);
        recs.push(slide({ k: lg + ' simulator &middot; live record', h: big(`${num(r)} right, ${num(n - r)} wrong`), d: `${(rate * 100).toFixed(1)}% of winners, forecast before the game. ${extra || ''}${when}` }));
      };
      if (s && s.model_same_games) total('NFL', s.model_same_games.winner_n || 0, s.model_same_games.winner_accuracy, `${s.period.first_pt} to ${s.period.last_pt}.`,
        s.market_same_games ? `Betting favorites on the same games: ${(s.market_same_games.winner_accuracy * 100).toFixed(1)}%. ` : '');
      if (nhl && nhl.cumulative) total('NHL', nhl.cumulative.games, nhl.cumulative.favourite_won, `${day(nhl.from)} to ${day(nhl.to)}.`);
      if (nba && nba.sim) total('NBA', nba.sim.games, nba.sim.favourite_won, `${day(nba.from)} to ${day(nba.to)}.`);
      // game, record, game, record, then the remaining games
      for (let i = 0; i < Math.max(one.length, recs.length); i++) { if (one[i]) out.push(one[i]); if (recs[i]) out.push(recs[i]); }
      return out;
    });
  }

  /* --------------------------------------------------------------- pages */
  function homepage() {
    const nhl = document.querySelector('.nhlfg');
    near(nhl, () => Promise.all([samples(), ok(json(API + '/trendspotter/matchups?sport=NFL'))]).then(([d, b]) => {
      const first = nhl.querySelector('a.nhlfg-in');
      const list = (d.games || []).filter(g => Date.parse(g.kickoff) > Date.now());
      if (!first || !list.length) return;
      const line = v => (v > 0 ? '+' : '') + v;
      const more = list.map(g => {
        const row = ((b && b.matchups) || []).find(x => x.away_id === g.away && x.home_id === g.home && Math.abs(Date.parse(x.commence_time) - Date.parse(g.kickoff)) < 36e5), m = row && row.market;
        const [away, home] = g.title.split(' at ');
        const chips = m ? [[away, m.away_ml && line(m.away_ml)], [home, m.home_ml && line(m.home_ml)], ['Total', m.total]].filter(x => x[1]).map(x => `<span>${esc(x[0])}<b>${esc(x[1])}</b></span>`).join('') : '';
        return `<a class="nhlfg-in" href="${esc(g.href)}"><div><span class="nhlfg-k">${esc(g.label)}</span><div class="nhlfg-teams"><img src="${esc(g.away_logo)}" alt="" width="54" height="54" loading="lazy"><b>${esc(away)} <i>@</i> ${esc(home)}</b><img src="${esc(g.home_logo)}" alt="" width="54" height="54" loading="lazy"></div><p class="nhlfg-when">${esc(g.when)}</p></div><div class="nhlfg-side">${chips ? `<div class="nhlfg-line">${chips}</div>` : ''}<p class="nhlfg-trend">This game and the rest of the NFL week are on the NFL hub.</p><span class="nhlfg-cta">Open the NFL hub &rarr;</span></div></a>`;
      });
      const box = document.createElement('div');
      nhl.append(box);
      nhl.setAttribute('aria-label', 'Featured games');
      mount(box, [first, ...more], { label: 'Featured game' });
    }));

    const cards = document.querySelectorAll('.compete .ccard');
    if (cards.length < 3) return;
    let shown = false;
    const show = () => {
      if (shown) return;
      shown = true;
      watchdogSlides(true).then(s => {
        const grow = cards[0].querySelector('.grow');
        if (!grow || !s.length) return;
        // the two lines under the snapshot repeat the paragraph above; real records take their place
        [...grow.querySelectorAll('.crow')].slice(1).forEach(n => { n.hidden = true; n.style.display = 'none'; });
        const box = card(); grow.after(box);
        mount(box, s, { label: 'Graded record' });
      }).catch(() => { });

      const games = [
        ['mlb-the-show', 'MLB The Show 26', 'Link your PlayStation or Xbox username and every online game posts with a box score and a verified record.'],
        ['madden', 'Madden NFL 26', 'Play head to head against other members.'],
        ['nba-2k', 'NBA 2K26', 'Play head to head against other members.'],
        ['ea-fc', 'EA FC 26', 'Play head to head against other members.'],
        ['nhl', 'NHL 26', 'Play head to head against other members.']
      ].map(g => slide({ href: '/sports-gaming/' + g[0] + '/', k: 'Games you can play', h: big(g[1]), d: g[2], go: 'Open ' + g[1] }));
      const ag = cards[1].querySelector('.grow');
      if (ag) { ag.style.flex = '0 0 auto'; const box = card(); ag.after(box); mount(box, games, { label: 'Arena game' }); }

      const trivia = [
        ['nfl', 'NFL', 'Quarterbacks, Super Bowls, records and draft history.'],
        ['nba', 'NBA', 'Finals history, scoring records, MVPs and draft classes.'],
        ['mlb', 'MLB', 'World Series history, career records and Hall of Famers.'],
        ['nhl', 'NHL', 'Stanley Cup history, scoring records and goaltenders.']
      ].map(t => slide({ href: '/trivia/' + t[0] + '/', k: 'Play now &middot; Timed trivia', h: big(t[1] + ' trivia'), d: t[2], go: 'Play ' + t[1] + ' trivia' }));
      const meta = cards[2].querySelector('.pollmeta');
      if (!meta) return;
      ok(json(API + '/polls/history?limit=12')).then(h => {
        const done = ((h && h.contests) || []).filter(c => c.entries >= 2 && c.winners && c.winners[0] && c.winners[0].username && c.winners[0].final_points > 0).slice(0, 2)
          .map(c => slide({ href: '/polls/', k: 'Quiz result &middot; ' + day(c.poll_date), h: mid(esc(c.title)), d: `${esc(c.winners[0].username)} won with ${num(c.winners[0].final_points)} points, ${num(c.entries)} entries.`, go: 'See the quizzes' }));
        const box = card(); meta.after(box);
        mount(box, trivia.concat(done), { label: 'Quiz and trivia' });
      });
    };
    [cards[0], cards[1], cards[2]].forEach(c => near(c, show));
  }

  function premium() {
    const tool = n => document.querySelector(`.pm-tool[data-tool="${n}"]`);
    const put = (el, make, label) => near(el, () => make().then(s => {
      if (!s.length) return;
      let box = el.querySelector('.pmx-vis');
      if (box) { box.removeAttribute('aria-hidden'); box.classList.remove('pmx-vis'); }
      else { box = document.createElement('div'); el.querySelector('.pm-btn').before(box); }
      box.className = 'trot-card';
      box.style.margin = '4px 0 20px';
      mount(box, s, { label });
    }));
    put(tool('sims'), () => simSlides(5), 'Simulator result');
    put(tool('watchdog'), () => watchdogSlides(true), 'Graded record');
    put(tool('trends'), trendSlides, 'Trend Spotter result');
    put(tool('models'), modelSlides, 'Model Builder result');
  }

  function tools() {
    const put = (sel, make, label) => {
      const vis = document.querySelector(sel);
      near(vis, () => make().then(s => {
        if (!s.length) return;
        const box = document.createElement('div');
        vis.removeAttribute('aria-hidden');
        vis.style.cssText += ';height:auto;min-height:186px;justify-content:space-between;color:#e8f1fb';
        vis.replaceChildren(box);
        mount(box, s, { label });
      }));
    };
    put('.tta-vis-sim', () => simSlides(5), 'Simulator result');
    put('.tta-vis-blp', findingSlides, 'BetLegend Pro finding');
    put('.tta-vis-model', modelSlides, 'Model Builder result');
  }

  function simulators() {
    const after = document.querySelector('.simhero'); // the sections below it are folded away by tmr-sim-broadcast.js
    near(after, () => simSlides(8).then(s => {
      if (!s.length) return;
      const sec = document.createElement('section');
      sec.className = 'trot-card';
      sec.style.cssText = 'margin:22px 0;padding:18px 20px 10px';
      sec.innerHTML = '<h2 style="margin:0 0 10px;font-size:1.25rem">How the simulators did</h2><div></div>';
      after.after(sec);
      mount(sec.lastElementChild, s, { label: 'Simulator result' });
    }));
  }

  function start() {
    const p = location.pathname.replace(/index\.html$/, '');
    if (p === '/') homepage();
    else if (p === '/premium/') premium();
    else if (p === '/tools/') tools();
    else if (p === '/sports-simulators/') simulators();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
})();
