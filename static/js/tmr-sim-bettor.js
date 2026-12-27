/* SIM_BETTOR_PANEL_20261121. "The bet" panel on every game simulator result.
 *
 * Reads projection.betting from the simulator API (services/simBetting.js on the
 * backend): the book's line and price, the book's no-vig probability, the
 * simulated probability, the simulator's fair price and the difference. Plus an
 * alternate line calculator priced from the exact simulated distribution.
 *
 * Rules it keeps: every projection is our own model and the book is only printed
 * beside it, every market says whether its number is the book's or the model's,
 * and nothing is ever called an edge. Hidden entirely when the API sends no betting block, so
 * an older API simply shows the page as before.
 */
(function () {
  'use strict';
  var global = window;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function pct(p) { return (p == null || !isFinite(p)) ? '–' : (Math.round(p * 1000) / 10).toFixed(1) + '%'; }
  function am(v) { return (v == null || !isFinite(v)) ? '–' : (v > 0 ? '+' + v : String(v)); }
  function line(v) { return (v == null || !isFinite(v)) ? '–' : (v > 0 ? '+' + v : (v === 0 ? 'PK' : String(v))); }
  function diff(v) {
    if (v == null || !isFinite(v)) return '–';
    if (Math.abs(v) < 0.5) return 'Same as book';
    return (v > 0 ? '+' : '−') + Math.abs(v).toFixed(1) + ' pts';
  }
  function fairAmerican(p) {
    if (!isFinite(p) || p <= 0 || p >= 1) return null;
    return Math.round(p >= 0.5 ? -100 * p / (1 - p) : 100 * (1 - p) / p);
  }
  // Exact split of a curve [[x, share], ...] around a line.
  function split(curve, at) {
    var o = { above: 0, at: 0, below: 0 };
    if (!Array.isArray(curve) || !curve.every(function(q) {
      return Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]) && q[1] >= 0;
    })) return o;
    curve.forEach(function (q) {
      if (Math.abs(q[0] - at) < 1e-8) o.at += q[1];
      else if (q[0] > at) o.above += q[1];
      else o.below += q[1];
    });
    // Curves are serialized with rounded shares. Normalize all three outcomes together.
    var mass = o.above + o.at + o.below;
    if (mass > 0 && Number.isFinite(mass)) {
      o.above /= mass; o.at /= mass; o.below /= mass;
    }
    return o;
  }

  var CSS = '' +
    '.tmr-bet{background:var(--card,#0f1b2d);border:1px solid var(--line,#24344d);border-radius:var(--r,12px);padding:16px;margin:14px 0}' +
    '.tmr-bet h3{margin:0 0 4px;font-size:1.05rem;letter-spacing:.02em}' +
    '.tmr-bet .tb-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin-bottom:10px}' +
    '.tmr-bet .tb-badge{display:inline-block;font-size:.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.06em;padding:3px 8px;border-radius:999px;border:1px solid currentColor}' +
    '.tmr-bet .tb-badge.market{color:#7fb8ff}.tmr-bet .tb-badge.model{color:#f2c14e}' +
    '.tmr-bet .tb-src{font-size:.78rem;opacity:.75}' +
    '.tmr-bet .tb-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}' +
    '.tmr-bet .tb-card{border:1px solid var(--line,#24344d);border-radius:10px;padding:10px 12px;min-width:0}' +
    '.tmr-bet .tb-card h4{margin:0 0 6px;font-size:.8rem;text-transform:uppercase;letter-spacing:.06em;opacity:.8;display:flex;justify-content:space-between;gap:6px}' +
    '.tmr-bet .tb-card h4 span{font-weight:600;text-transform:none;letter-spacing:0;opacity:.85}' +
    '.tmr-bet table{width:100%;border-collapse:collapse;font-size:.84rem;font-variant-numeric:tabular-nums}' +
    '.tmr-bet th,.tmr-bet td{padding:3px 2px;text-align:right;white-space:nowrap}' +
    '.tmr-bet th:first-child,.tmr-bet td:first-child{text-align:left;opacity:.8}' +
    '.tmr-bet thead th{font-size:.7rem;font-weight:600;opacity:.65;text-transform:uppercase}' +
    '.tmr-bet .tb-note{font-size:.78rem;opacity:.75;margin:10px 0 0;line-height:1.45}' +
    '.tmr-bet .tb-ind{font-size:.82rem;margin:8px 0 0}' +
    '.tmr-bet .tb-alt{margin-top:12px;border-top:1px solid var(--line,#24344d);padding-top:10px}' +
    '.tmr-bet .tb-alt form{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end}' +
    '.tmr-bet .tb-alt label{display:flex;flex-direction:column;font-size:.74rem;gap:3px;opacity:.9}' +
    '.tmr-bet .tb-alt input{width:96px;padding:8px;border-radius:8px;border:1px solid var(--line,#24344d);background:transparent;color:inherit;font-size:16px}' +
    '.tmr-bet .tb-out{font-size:.84rem;margin-top:8px;line-height:1.5;font-variant-numeric:tabular-nums}' +
    '.tmr-bet .tb-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}' +
    '.tmr-bet .tb-props table{min-width:560px}' +
    '.tmr-bet .tb-gaps{margin:0 0 14px}.tmr-bet .tb-gaps h4{margin:0 0 8px;font-size:1rem}' +
    '.tmr-bet .tb-gaplist{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}' +
    '.tmr-bet .tb-gap{display:grid;gap:3px;padding:12px 14px;border:1px solid rgba(127,140,160,.35);border-left:4px solid #d9a520;border-radius:10px;color:inherit;text-decoration:none}' +
    '.tmr-bet .tb-gap:hover{border-color:#d9a520}.tmr-bet .tb-gap:focus-visible{outline:3px solid #d9a520;outline-offset:2px}' +
    '.tmr-bet .tb-gapnum{font-size:1.4rem;line-height:1.15}.tmr-bet .tb-gapgame{font-size:.88rem;font-weight:600}.tmr-bet .tb-gapours,.tmr-bet .tb-gaptheirs{font-size:.88rem}' +
    '.tmr-bet .tb-boardtbl{min-width:720px}' +
    '.tmr-bet .tb-captured{font-size:11px;opacity:.72;font-weight:400}' +
    '.tmr-bet .tb-rest>summary{min-height:48px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-weight:700;border:1px solid var(--line,#24405f);border-radius:12px;margin:4px 0 12px;list-style:none}' +
    '.tmr-bet .tb-rest>summary::-webkit-details-marker{display:none}' +
    '.tmr-bet .tb-rest[open]>summary{display:none}' +
    '.tmr-bet .tb-boardtbl td:first-child a{color:inherit;font-weight:600;text-decoration:underline;text-underline-offset:2px}' +
    '.tmr-bet .tb-lock{color:#f2c14e;font-weight:600;text-decoration:none;display:inline-flex;align-items:center;min-height:44px}' +
    '.tmr-bet td.tb-lockcell{text-align:center}' +
    '.tmr-bet .tb-cards{display:none}' +
    '.tmr-bet .tb-gcard{margin-top:8px;padding:10px 12px}' +
    '.tmr-bet .tb-ghead{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:6px;font-size:.9rem}' +
    '.tmr-bet .tb-ghead a{display:inline-flex;align-items:center;min-height:44px;min-width:44px;color:inherit;font-weight:700;text-decoration:underline;text-underline-offset:2px}' +
    '.tmr-bet .tb-ghead span{font-size:.78rem;opacity:.75}' +
    '.tmr-bet .tb-grow{display:grid;grid-template-columns:78px 1fr auto;gap:6px;font-size:.82rem;padding:3px 0;font-variant-numeric:tabular-nums;border-top:1px solid rgba(255,255,255,.05)}' +
    '.tmr-bet .tb-glabel{opacity:.7}.tmr-bet .tb-gsim{font-weight:700;text-align:right}' +
    '.tmr-bet .tb-glock{grid-template-columns:1fr;text-align:center;padding-top:6px}' +
    '@media (max-width:640px){.tmr-bet .tb-board-scroll,.tmr-bet.tb-board .tb-scroll{display:none}.tmr-bet .tb-cards{display:block}body:has(.tmr-bet.tb-board) .tmr-lc:not(.is-open){position:relative;inset:auto;margin:12px 16px 24px auto;width:fit-content}}' +
    '.tmr-bet .tb-more{margin-top:8px;background:transparent;color:inherit;border:1px solid var(--line,#24344d);border-radius:8px;padding:8px 12px;min-height:44px;font-size:.82rem;cursor:pointer}' +
    '.tmr-bet .tb-ev-pos{color:#4ade80;font-weight:700}.tmr-bet .tb-ev-neg{color:#94a3b8;font-weight:600}' +
    '.tmr-bet .tb-kelly{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;font-size:.74rem;font-weight:700;background:rgba(74,222,128,.12);color:#4ade80;border:1px solid rgba(74,222,128,.32)}' +
    '.tmr-bet .tb-kelly.pass{background:rgba(148,163,184,.1);color:#94a3b8;border-color:rgba(148,163,184,.22)}' +
    '.tmr-bet .tb-qodds{display:inline-flex;gap:5px;align-items:center;margin-left:4px}' +
    '.tmr-bet .tb-qodds button{padding:4px 8px;border-radius:6px;border:1px solid var(--line,#24344d);background:transparent;color:#94a3b8;font-size:.74rem;font-weight:700;cursor:pointer}' +
    '.tmr-bet .tb-qodds button:hover,.tmr-bet .tb-qodds button.is-on{border-color:#38bdf8;color:#7dd3fc;background:rgba(56,189,248,.12)}' +
    '.tmr-bet .tb-src-pill{display:inline-flex;align-items:center;gap:6px;margin:0 0 8px;padding:4px 10px;border-radius:8px;font-size:.76rem;font-weight:700;line-height:1.3}' +
    '.tmr-bet .tb-src-pill.is-model{background:rgba(245,197,66,.12);color:#fde68a;border:1px solid rgba(245,197,66,.35)}' +
    '.tmr-bet .tb-src-pill.is-book{background:rgba(56,189,248,.12);color:#7dd3fc;border:1px solid rgba(56,189,248,.35)}' +
    '@media (max-width:760px){.tmr-bet .tb-grid{grid-template-columns:1fr}.tmr-bet{padding:12px}}';

  function injectCss() {
    if (document.getElementById('tmr-bet-css')) return;
    var s = el('style'); s.id = 'tmr-bet-css'; s.textContent = CSS; document.head.appendChild(s);
  }

  function table(head, rows) {
    var t = el('table');
    var th = el('thead'); var tr = el('tr');
    head.forEach(function (h) { tr.appendChild(el('th', '', h)); });
    th.appendChild(tr); t.appendChild(th);
    var tb = el('tbody');
    rows.forEach(function (r) {
      var row = el('tr');
      r.forEach(function (c) { row.appendChild(el('td', '', c)); });
      tb.appendChild(row);
    });
    t.appendChild(tb);
    return t;
  }

  function basisText() { return 'Model'; }

  function card(title, basis, rows) {
    var c = el('div', 'tb-card');
    var h = el('h4', '', title);
    if (basis) h.appendChild(el('span', '', basisText(basis)));
    c.appendChild(h);
    c.appendChild(table(['', 'Book', 'No-vig', 'Sim', 'Fair'], rows));
    return c;
  }

  function amToDec(o) {
    if (!isFinite(o) || (o > -100 && o < 100) || o === 0) return null;
    return o > 0 ? (1 + o / 100) : (1 + 100 / Math.abs(o));
  }
  function evSummary(p, bookOdds, pushProb) {
    var dec = amToDec(bookOdds);
    if (p == null || !isFinite(p) || p <= 0 || p >= 1 || !dec || !Number.isFinite(pushProb) || pushProb < 0 || pushProb >= 1) return null;
    var be = 1 / dec;
    var bNet = dec - 1;
    // A push returns the stake. Kelly uses conditional odds, EV uses all trials.
    var ev = (1 - pushProb) * (p * bNet - (1 - p));
    var fullKelly = (p * bNet - (1 - p)) / bNet;
    var qKellyUnits = fullKelly > 0 ? Math.min(3.0, Math.round(fullKelly * 0.25 * 1000) / 10) : 0;
    return { be: be, evPct: ev * 100, qKelly: qKellyUnits };
  }

  function build(d) {
    var p = d && d.projection; var b = p && p.betting;
    if (!b || !b.moneyline) return null;
    injectCss();
    var m = d.matchup || {};
    var H = (m.home && (m.home.abbr || m.home.name)) || 'Home';
    var A = (m.away && (m.away.abbr || m.away.name)) || 'Away';
    var box = el('section', 'tmr-bet');
    box.setAttribute('aria-label', 'Simulation against the sportsbook');

    var top = el('div', 'tb-top');
    var left = el('div');
    left.appendChild(el('h3', '', 'The bet'));
    var src = b.market && b.market.book
      ? 'Book: ' + b.market.book + ' · ' + priceTime(b)
      : 'Simulator fair prices';
    left.appendChild(el('div', 'tb-src', src));
    top.appendChild(left);
    var badge = el('span', 'tb-badge ' + 'model', 'Our own model');
    badge.title = 'Every projected number comes from our own simulation. The book line is shown beside it and never changes it.';
    top.appendChild(badge);
    box.appendChild(top);

    var grid = el('div', 'tb-grid');
    var ml = b.moneyline;
    var hasBook = ml.book_novig_home_prob != null;
    // The win chances are the result's own, in the same whole percents.
    var awayWin = Math.round((1 - ml.sim_home_win_prob) * 100), homeWin = 100 - awayWin;
    grid.appendChild(card('Moneyline', ml.basis, [
      [A, hasBook ? am(ml.book_away_price) : '–', hasBook ? pct(1 - ml.book_novig_home_prob) : '–', awayWin + '%', am(ml.fair_away_price)],
      [H, hasBook ? am(ml.book_home_price) : '–', hasBook ? pct(ml.book_novig_home_prob) : '–', homeWin + '%', am(ml.fair_home_price)],
    ]));
    if (b.spread) {
      var s = b.spread;
      var hc = s.home_cover_ex_push;
      grid.appendChild(card('Spread', s.basis, [
        [A + ' ' + line(-s.home_line), am(s.book_away_price), s.book_novig_home_prob != null ? pct(1 - s.book_novig_home_prob) : '–', hc != null ? pct(1 - hc) : '–', am(s.fair_away_price)],
        [H + ' ' + line(s.home_line), am(s.book_home_price), pct(s.book_novig_home_prob), pct(hc), am(s.fair_home_price)],
      ]));
    }
    if (b.total) {
      var t = b.total;
      var ov = t.over_ex_push;
      grid.appendChild(card('Total ' + t.line, t.basis, [
        ['Over', am(t.book_over_price), pct(t.book_novig_over_prob), pct(ov), am(t.fair_over_price)],
        ['Under', am(t.book_under_price), t.book_novig_over_prob != null ? pct(1 - t.book_novig_over_prob) : '–', ov != null ? pct(1 - ov) : '–', am(t.fair_under_price)],
      ]));
    }
    box.appendChild(grid);

    // Differences, said plainly in one line per market.
    var diffs = [];
    if (hasBook) diffs.push(H + ' wins ' + homeWin + '% vs book ' + pct(ml.book_novig_home_prob));
    if (b.spread && b.spread.book_novig_home_prob != null) diffs.push(H + ' ' + line(b.spread.home_line) + ' covers ' + pct(b.spread.home_cover_ex_push) + ' vs book ' + pct(b.spread.book_novig_home_prob));
    if (b.total && b.total.book_novig_over_prob != null) diffs.push('Over ' + b.total.line + ' ' + pct(b.total.over_ex_push) + ' vs book ' + pct(b.total.book_novig_over_prob));
    if (diffs.length) box.appendChild(el('p', 'tb-ind', 'Sim vs book (vig removed): ' + diffs.join(' · ')));
    var pushes = [];
    if (b.spread && b.spread.push > 0.0005) pushes.push('spread push ' + pct(b.spread.push));
    if (b.total && b.total.push > 0.0005) pushes.push('total push ' + pct(b.total.push));
    if (pushes.length) box.appendChild(el('p', 'tb-note', 'Pushes are left out of the percentages above (' + pushes.join(', ') + ').'));

    // PHASE4_20261215: Alternate lines + Live EV & Quarter-Kelly calculator from the exact simulated distribution.
    var alt = el('div', 'tb-alt');
    alt.appendChild(el('h4', '', 'Price any line & check EV / Quarter-Kelly'));
    var form = el('form');
    form.setAttribute('novalidate', '');
    function field(lbl, val, step) {
      var l = el('label', '', lbl);
      var i = el('input'); i.type = 'number'; i.step = step; i.inputMode = 'decimal';
      if (val != null) i.value = val;
      l.appendChild(i); form.appendChild(l); return i;
    }
    function roundHalf(v) {
      if (v == null || !isFinite(v)) return null;
      return Math.round(v * 2) / 2;
    }
    /* PHASE5_20261215: clearly distinguish actual posted sportsbook lines from
       simulator-projected lines whenever no sportsbook spread/total is posted yet. */
    var hasBookSpread = !!(b.spread && b.spread.home_line != null);
    var hasBookTotal = !!(b.total && b.total.line != null);
    var projHomeLine = null;
    if (hasBookSpread) {
      projHomeLine = b.spread.home_line;
    } else if (p && isFinite(Number(p.home_score)) && isFinite(Number(p.away_score))) {
      projHomeLine = roundHalf(Number(p.away_score) - Number(p.home_score));
    } else if (p && p.score && isFinite(Number(p.score.home)) && isFinite(Number(p.score.away))) {
      projHomeLine = roundHalf(Number(p.score.away) - Number(p.score.home));
    } else if (p && isFinite(Number(p.margin_mean))) {
      projHomeLine = roundHalf(-Number(p.margin_mean));
    }
    var projTotal = null;
    if (hasBookTotal) {
      projTotal = b.total.line;
    } else if (p && isFinite(Number(p.total))) {
      projTotal = roundHalf(Number(p.total));
    } else if (p && isFinite(Number(p.total_mean))) {
      projTotal = roundHalf(Number(p.total_mean));
    } else if (p && isFinite(Number(p.home_score)) && isFinite(Number(p.away_score))) {
      projTotal = roundHalf(Number(p.home_score) + Number(p.away_score));
    }
    var usingModelLine = !hasBookSpread || !hasBookTotal;
    var srcNote = el('div', 'tb-src-pill ' + (usingModelLine ? 'is-model' : 'is-book'),
      usingModelLine
        ? 'No sportsbook line posted \u2014 pre-filled with simulator-projected lines (not actual book odds). Enter your book\u2019s line & price to compare.'
        : 'Pre-filled with posted sportsbook lines (' + ((b.market && b.market.book) || 'Sportsbook') + ') \u2014 adjust line or price to check alt EV.');
    srcNote.setAttribute('data-line-source', usingModelLine ? 'model_projected' : 'sportsbook');
    alt.appendChild(srcNote);

    var spIn = field(H + ' spread ' + (hasBookSpread ? '(Book)' : '(Sim proj.)'), projHomeLine, '0.5');
    var ttIn = field('Total ' + (hasBookTotal ? '(Book)' : '(Sim proj.)'), projTotal, '0.5');
    var odIn = field('Your book odds', -110, '1');
    var qWrap = el('span', 'tb-qodds');
    [-110, -105, 100, 110].forEach(function (val) {
      var qb = el('button', val === -110 ? 'is-on' : '', am(val));
      qb.type = 'button';
      qb.addEventListener('click', function () {
        odIn.value = String(val);
        qWrap.querySelectorAll('button').forEach(function (x) { x.classList.toggle('is-on', x === qb); });
        calc();
      });
      qWrap.appendChild(qb);
    });
    form.appendChild(qWrap);
    alt.appendChild(form);
    var out = el('div', 'tb-out'); alt.appendChild(out);
    function renderEvRow(prefix, p, pushProb, bookOdds) {
      var row = el('div', '');
      if (p == null) { row.textContent = prefix + ' · No decided outcomes'; return row; }
      row.appendChild(document.createTextNode(prefix + ': ' + pct(p) + ' (fair ' + am(fairAmerican(p)) + ')' + (pushProb > 0.0005 ? ' of decisions, push ' + pct(pushProb) : '')));
      var m = evSummary(p, bookOdds, pushProb);
      if (m) {
        row.appendChild(document.createTextNode(' \u00b7 at ' + am(bookOdds) + ' (BE ' + pct(m.be) + '): '));
        row.appendChild(el('span', m.evPct > 0 ? 'tb-ev-pos' : 'tb-ev-neg', (m.evPct >= 0 ? '+' : '') + m.evPct.toFixed(1) + '% EV'));
        row.appendChild(el('span', 'tb-kelly' + (m.qKelly > 0 ? '' : ' pass'), m.qKelly > 0 ? ('\u00bc-Kelly: ' + m.qKelly.toFixed(2) + '% of bankroll (3% cap)') : 'Pass'));
      }
      return row;
    }
    function calc() {
      out.textContent = '';
      var bo = parseFloat(odIn.value);
      var sv = parseFloat(spIn.value);
      if (isFinite(sv) && b.curves && b.curves.margin) {
        var x = split(b.curves.margin, -sv); var dec = x.above + x.below;
        var hp = dec > 0 ? x.above / dec : null;
        out.appendChild(renderEvRow(H + ' ' + line(sv), hp, x.at, bo));
        if (hp != null) out.appendChild(renderEvRow(A + ' ' + line(-sv), 1 - hp, x.at, bo));
      }
      var tv = parseFloat(ttIn.value);
      if (isFinite(tv) && b.curves && b.curves.total) {
        var y = split(b.curves.total, tv); var dt = y.above + y.below;
        var op = dt > 0 ? y.above / dt : null;
        out.appendChild(renderEvRow('Over ' + tv, op, y.at, bo));
        if (op != null) out.appendChild(renderEvRow('Under ' + tv, 1 - op, y.at, bo));
      }
    }
    spIn.addEventListener('input', calc); ttIn.addEventListener('input', calc); odIn.addEventListener('input', calc);
    form.addEventListener('submit', function (e) { e.preventDefault(); calc(); });
    calc();
    box.appendChild(alt);

    box.appendChild(el('p', 'tb-note', 'Every projected number comes from our own simulation. '
      + 'Priced from the model projection. ' + (b.disclaimer || '')));
    return box;
  }

  /* ---------- player props: book main line vs the simulated distribution ---------- */

  var PROP_KEYS = {
    nba: { 'points': 'points', 'rebounds': 'rebounds', 'assists': 'assists', 'threes': 'threes',
      'points + rebounds': 'points_rebounds', 'points + assists': 'points_assists', 'rebounds + assists': 'rebounds_assists',
      'points + rebounds + assists': 'points_rebounds_assists' },
    nhl: { 'points': 'points', 'assists': 'assists', 'shots on goal': 'shots', 'goals': 'goals' },
  };
  var BOARD_KEYS = { nba: 'basketball_nba', nhl: 'icehockey_nhl' };
  var propBoards = {};
  function propBoard(sport) {
    if (!propBoards[sport]) {
      var host = (global.TMRSim && global.TMRSim.API_HOST) || 'https://api.trustmyrecord.com';
      propBoards[sport] = fetch(host + '/api/games/props/' + BOARD_KEYS[sport], { headers: { Accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : { games: [] }; })
        .catch(function () { delete propBoards[sport]; return { games: [] }; });
    }
    return propBoards[sport];
  }
  function nameKey(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, '').replace(/[^a-z]/g, '');
  }
  function implied(a) { a = Number(a); if (!isFinite(a) || a === 0) return null; return a > 0 ? 100 / (a + 100) : -a / (-a + 100); }
  // P(stat > line) and P(stat == line) from the exact simulated counts.
  function overOf(dist, ln) {
    if (!dist || !dist.counts || !dist.runs) return null;
    var above = 0; var at = 0;
    for (var i = 0; i < dist.counts.length; i += 1) {
      var v = (dist.from || 0) + i;
      if (Math.abs(v - ln) < 0.05) at += dist.counts[i]; else if (v > ln) above += dist.counts[i];
    }
    var dec = dist.runs - at;
    return dec > 0 ? { over: above / dec, push: at / dist.runs, n: dist.runs } : null;
  }
  /** Rows: every book prop that has a main line (Over and Under at one line) and a simulated player. */
  function propRows(sport, d, board) {
    var keys = PROP_KEYS[sport]; var m = d.matchup || {};
    var pd = d.result && d.result.player_distributions;
    if (!keys || !pd || !board) return [];
    // Same team when the full names match or the board name ends with the nickname ("Los Angeles Clippers" / "LA Clippers").
    var tk = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
    var same = function (boardName, t) { var b = tk(boardName); return !!t && (b === tk(t.name) || (!!t.nickname && tk(t.nickname).length >= 4 && String(boardName || '').trim().split(/\s+/).some(function (_, i, words) {
      return i > 0 && tk(words.slice(i).join(' ')) === tk(t.nickname);
    }))); };
    var matching = (board.games || []).filter(function (x) {
      return !x.completed && !x.live && (!x.commence_time || Date.parse(x.commence_time) > Date.now())
        && same(x.home_team, m.home) && same(x.away_team, m.away);
    });
    if (matching.length !== 1) return [];
    var g = matching[0];
    var players = {};
    ['home', 'away'].forEach(function (side) {
      (pd[side] || []).forEach(function (p) { players[nameKey(p.name)] = { p: p, side: side }; });
    });
    var rows = [];
    (g.prop_groups || []).forEach(function (gr) {
      (gr.markets || []).forEach(function (mk) {
        var stat = keys[String(mk._stat || '').toLowerCase()];
        var who = players[nameKey(mk._player)];
        if (!stat || !who || !who.p.stats || !who.p.stats[stat]) return;
        var byLine = {};
        (mk.outcomes || []).forEach(function (o) {
          var k = String(o.line); byLine[k] = byLine[k] || {}; byLine[k][String(o.selection).toLowerCase()] = o.odds;
        });
        var main = Object.keys(byLine).filter(function (k) { return byLine[k].over != null && byLine[k].under != null; })[0];
        if (main == null) return;
        var ln = Number(main); var o = byLine[main];
        var po = implied(o.over); var pu = implied(o.under);
        var sim = overOf(who.p.stats[stat].dist, ln);
        if (!po || !pu || !sim) return;
        var nv = po / (po + pu);
        rows.push({ player: who.p.name, side: who.side, prop: mk._stat, line: ln, over_price: o.over, under_price: o.under,
          book_over: nv, sim_over: sim.over, push: sim.push, fair_over: fairAmerican(sim.over), diff: (sim.over - nv) * 100, n: sim.n });
      });
    });
    return rows.sort(function (a, b) { return Math.abs(b.diff) - Math.abs(a.diff); });
  }
  function propsSection(rows, d, source) {
    var m = d.matchup || {};
    var wrap = el('div', 'tb-alt tb-props');
    var h = el('h4', '', 'Player props');
    wrap.appendChild(h);
    var shown = 10;
    var tableHost = el('div');
    function draw() {
      tableHost.textContent = '';
      tableHost.appendChild(table(['Player', 'Prop', 'Book over', 'No-vig', 'Sim over', 'Fair', 'Sim − book'],
        rows.slice(0, shown).map(function (r) {
          var abbr = r.side === 'home' ? (m.home && m.home.abbr) : (m.away && m.away.abbr);
          return [r.player + (abbr ? ' (' + abbr + ')' : ''), r.prop + ' ' + r.line, am(r.over_price), pct(r.book_over), pct(r.sim_over), am(r.fair_over), diff(r.diff)];
        })));
    }
    draw();
    wrap.appendChild(el('div', 'tb-scroll')).appendChild(tableHost);
    if (rows.length > shown) {
      var more = el('button', 'tb-more', 'Show all ' + rows.length + ' props');
      more.type = 'button';
      more.addEventListener('click', function () { shown = rows.length; draw(); more.remove(); });
      wrap.appendChild(more);
    }
    wrap.appendChild(el('p', 'tb-note', 'Book main lines' + (source ? ' from ' + String(source).split('+').map(function (s) { return ({ fanduel: 'FanDuel', espn: 'ESPN', draftkings: 'DraftKings', bovada: 'Bovada' })[s] || s; }).join(' and ') : '') + ', vig removed. Sim over is the share of simulated games the player played in, pushes left out. Prop probabilities are the simulator’s own (not anchored to the book).'));
    return wrap;
  }
  // PROPS HELD BACK (11/21): on the 11/21 slate the simulated player lines sat
  // 10 to 20 points under the book on 85 to 90 percent of props, a calibration
  // gap, not a finding. The section only renders in preview (?props_preview=1)
  // until the prop ledger shows the distributions are calibrated.
  function propsEnabled() {
    try { return global.TMR_SIM_PROPS === true || /[?&]props_preview=1\b/.test(global.location.search); } catch (e) { return false; }
  }
  function addProps(panel, app, d) {
    var sport = app && app.sport;
    if (!BOARD_KEYS[sport] || !propsEnabled()) return;
    propBoard(sport).then(function (board) {
      if (!panel.isConnected && panel.parentNode == null) return;
      var rows = propRows(sport, d, board);
      if (!rows.length) return;
      var note = panel.querySelector('.tb-note:last-child');
      panel.insertBefore(propsSection(rows, d, board && board.source), note || null);
    });
  }

  /* ---------- tonight's board: every game's read, from /slate-bets ---------- */

  // Today's games show the time; a game on another day leads with the weekday.
  // Reuse locale formatters across the table, mobile cards and refreshes.
  var clock = { hour:'numeric', minute:'2-digit', timeZoneName:'short' };
  var captureFormat = new Intl.DateTimeFormat(undefined, Object.assign({month:'short',day:'numeric'}, clock));
  var todayFormat = new Intl.DateTimeFormat(undefined, clock);
  var laterFormat = new Intl.DateTimeFormat(undefined, Object.assign({weekday:'short'}, clock));
  function priceTime(b) {
    var stamp = Date.parse(b.market && b.market.captured_at);
    return Number.isFinite(stamp) ? 'Prices captured ' + captureFormat.format(stamp) : 'Price time unavailable';
  }
  function startText(iso) {
    var d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return 'time unavailable';
    return (d.toDateString() === new Date().toDateString() ? todayFormat : laterFormat).format(d);
  }
  // SIM_BOARD_MODEL_20261226: the model's own win chance, spread and total. Finished before a price is read.
  function abbrs(g) { return { H: (g.home && (g.home.abbr || g.home.key)) || '', A: (g.away && (g.away.abbr || g.away.key)) || '' }; }
  function modelLine(g) {
    if (g.model_line) return g.model_line;
    var s = g.projected_score;
    return s && isFinite(s.home) && isFinite(s.away) ? { margin: s.home - s.away, total: Number(s.home) + Number(s.away) } : null;
  }
  function winText(g) {
    var ml = (g.betting && g.betting.moneyline) || {}; var n = abbrs(g); var p = ml.sim_home_win_prob;
    if (p == null) return '–';
    return p >= 0.5 ? n.H + ' ' + pct(p) : n.A + ' ' + pct(1 - p);
  }
  function modelSpread(g) {
    var m = modelLine(g); var n = abbrs(g);
    if (!m) return '–';
    if (Math.abs(m.margin) < 0.05) return 'Even';
    /* a coin flip: the average margin and the share of wins may lean opposite ways, so name neither side */
    var p = ((g.betting && g.betting.moneyline) || {}).sim_home_win_prob;
    if (p != null && Math.abs(m.margin) < 0.5 && (p >= 0.5) !== (m.margin > 0)) return 'Even';
    return (m.margin > 0 ? n.H : n.A) + ' -' + Math.abs(m.margin).toFixed(1);
  }
  /* The market is quoted for the same team the model names, so the two columns read straight across. */
  function marketWin(g) {
    var ml = (g.betting && g.betting.moneyline) || {}; var n = abbrs(g); var p = ml.sim_home_win_prob;
    var home = p == null || p >= 0.5; var q = ml.book_novig_home_prob;
    var price = home ? ml.book_home_price : ml.book_away_price;
    if (price == null) return 'Not posted';
    return (home ? n.H : n.A) + ' ' + am(price) + (q != null ? ' · ' + pct(home ? q : 1 - q) : '');
  }
  function marketSpread(g, none) {
    var sp = (g.betting && g.betting.spread) || {}; var n = abbrs(g);
    if (sp.home_line == null) return none;
    var said = g.locked ? '' : modelSpread(g); var away = said.indexOf(n.A + ' ') === 0;
    return (away ? n.A : n.H) + ' ' + line(away && sp.home_line ? -sp.home_line : sp.home_line);
  }
  function modelTotal(g) { var m = modelLine(g); return m ? Number(m.total).toFixed(1) : '–'; }
  function gameHref(sport, g) {
    if (g.ref) return '?ref=' + encodeURIComponent(g.ref);
    var n = abbrs(g);
    return '?away=' + encodeURIComponent(n.A.toLowerCase()) + '&home=' + encodeURIComponent(n.H.toLowerCase());
  }
  /* SIM_DISAGREE_20261227: the open games where our own simulated numbers sit furthest from the
     posted line, in points. Arithmetic on two printed numbers after both exist: nothing here goes
     back into a simulator, and a gap is a difference of opinion, never called an edge. */
  function disagreements(data) {
    var out = [];
    (data.games || []).forEach(function (g) {
      var m = g.locked ? null : modelLine(g); if (!m) return;
      var b = g.betting || {}; var home = b.spread && b.spread.home_line; var tl = b.total && b.total.line;
      var gaps = [];
      if (home != null && isFinite(m.margin)) gaps.push({ kind: 'Spread', gap: Math.abs(Number(m.margin) + Number(home)), model: modelSpread(g), market: marketSpread(g, '') });
      if (tl != null && isFinite(m.total)) gaps.push({ kind: 'Total', gap: Math.abs(Number(m.total) - Number(tl)), model: modelTotal(g), market: String(tl) });
      gaps.sort(function (x, y) { return y.gap - x.gap; });
      if (gaps[0] && gaps[0].gap >= 0.5) { gaps[0].g = g; out.push(gaps[0]); }
    });
    return out.sort(function (x, y) { return y.gap - x.gap; }).slice(0, 3);
  }
  function disagreeStrip(sport, data) {
    var top = disagreements(data); if (!top.length) return null;
    var unit = sport === 'nhl' ? 'goal' : 'point';
    var box = el('div', 'tb-gaps');
    box.appendChild(el('h4', '', 'Biggest Disagreements'));
    var list = el('div', 'tb-gaplist');
    top.forEach(function (x) {
      var n = abbrs(x.g); var a = el('a', 'tb-gap');
      a.href = gameHref(sport, x.g);
      var v = x.gap.toFixed(1);
      a.appendChild(el('span', 'tb-gapgame', n.A + ' @ ' + n.H + ' · ' + x.kind));
      a.appendChild(el('b', 'tb-gapnum', v + ' ' + unit + (v === '1.0' ? '' : 's') + ' apart'));
      a.appendChild(el('span', 'tb-gapours', 'Our model: ' + x.model));
      a.appendChild(el('span', 'tb-gaptheirs', 'Market: ' + x.market));
      list.appendChild(a);
    });
    box.appendChild(list);
    return box;
  }
  function boardTable(sport, data) {
    var box = el('section', 'tmr-bet tb-board');
    box.setAttribute('aria-label', 'Upcoming games: model projection beside the market');
    var top = el('div', 'tb-top');
    var left = el('div');
    left.appendChild(el('h3', '', 'Model Projection vs. Market'));
    left.appendChild(el('div', 'tb-src', 'Upcoming games · Updated ' + startText(data.generated_at)));
    top.appendChild(left);
    box.appendChild(top);
    var gaps = disagreeStrip(sport, data);
    if (gaps) box.appendChild(gaps);
    var rows = (data.games || []).map(function (g) {
      var b = g.betting || {}; var ml = b.moneyline || {}; var sp = b.spread || {}; var t = b.total || {};
      var H = (g.home && (g.home.abbr || g.home.key)) || ''; var A = (g.away && (g.away.abbr || g.away.key)) || '';
      var when = startText(g.commence_time);
      var book = [am(ml.book_away_price) + ' / ' + am(ml.book_home_price), marketSpread(g, '–'), t.line != null ? String(t.line) : '–'];
      if (g.locked) return [A + ' @ ' + H, when].concat(book, ['TMR Pro', '', '']);
      return [A + ' @ ' + H, when].concat(book, [winText(g), modelSpread(g), modelTotal(g)]);
    });
    var scroll = el('div', 'tb-scroll');
    var tbl = table(['Game', 'Start', 'Market moneyline', 'Market spread', 'Market total', 'Model win', 'Model spread', 'Model total'], rows);
    tbl.className = 'tb-boardtbl';
    // Each game opens the simulator with that matchup selected.
    Array.prototype.forEach.call(tbl.querySelectorAll ? tbl.querySelectorAll('tbody tr') : [], function (tr, i) {
      var g = data.games[i]; if (!g) return;
      var a = el('a', '', tr.firstChild.textContent);
      a.href = gameHref(sport, g);
      tr.firstChild.textContent = ''; tr.firstChild.appendChild(a);
      if (g.betting) tr.children[1].appendChild(el('div', 'tb-captured', priceTime(g.betting)));
      if (g.locked) {
        var retQ = encodeURIComponent(global.location.pathname + global.location.search);
        var lk = el('a', 'tb-lock', 'Unlock with TMR Pro'); lk.href = '/premium/?entry=sim_board&return_to=' + retQ;
        var cell = tr.children[5]; cell.textContent = ''; cell.className = 'tb-lockcell'; cell.appendChild(lk);
        cell.setAttribute('colspan', '3'); if (tr.children[7]) tr.removeChild(tr.children[7]); if (tr.children[6]) tr.removeChild(tr.children[6]);
      }
    });
    scroll.appendChild(tbl);
    box.appendChild(scroll);
    // Phones: one card per game, every number on screen (the table needs 720px).
    var cards = el('div', 'tb-cards');
    // Two locked cards show what Pro opens; the rest wait behind one tap so the phone page stays short.
    var OPEN_LOCKED = 2, OPEN_READ = 4, lockedSeen = 0, readSeen = 0;
    var lockedAll = (data.games || []).filter(function (g) { return !!g.locked; }).length;
    var readAll = (data.games || []).length - lockedAll;
    var foldRead = readAll > OPEN_READ + 1, foldLocked = lockedAll > OPEN_LOCKED + 1;
    var rest = null;
    if (foldRead || foldLocked) {
      rest = el('details', 'tb-rest');
      rest.appendChild(el('summary', '', 'Show ' + ((foldRead ? readAll - OPEN_READ : 0) + (foldLocked ? lockedAll - OPEN_LOCKED : 0)) + ' more games'));
    }
    (data.games || []).forEach(function (g) {
      var b = g.betting || {}; var ml = b.moneyline || {}; var sp = b.spread || {}; var t = b.total || {};
      var H = (g.home && (g.home.abbr || g.home.key)) || ''; var A = (g.away && (g.away.abbr || g.away.key)) || '';
      var c = el('div', 'tb-card tb-gcard');
      var hd = el('div', 'tb-ghead');
      var a = el('a', '', A + ' @ ' + H);
      a.href = gameHref(sport, g);
      hd.appendChild(a);
      hd.appendChild(el('span', '', startText(g.commence_time)));
      c.appendChild(hd);
      c.appendChild(el('div', 'tb-note', priceTime(b)));
      function row(label, bookTxt, simTxt) {
        var r = el('div', 'tb-grow');
        r.appendChild(el('span', 'tb-glabel', label));
        r.appendChild(el('span', 'tb-gbook', bookTxt));
        if (simTxt != null) r.appendChild(el('span', 'tb-gsim', simTxt));
        c.appendChild(r);
      }
      if (g.locked) {
        row('Moneyline', H + ' ' + am(ml.book_home_price));
        row('Spread', sp.home_line != null ? H + ' ' + line(sp.home_line) : '–');
        row('Total', t.line != null ? String(t.line) : '–');
        var retQ = encodeURIComponent(global.location.pathname + global.location.search);
        var lk = el('a', 'tb-lock', 'Unlock the sim read with TMR Pro'); lk.href = '/premium/?entry=sim_board&return_to=' + retQ;
        var lr = el('div', 'tb-grow tb-glock'); lr.appendChild(lk); c.appendChild(lr);
      } else {
        row('', 'Market', 'Model');
        row('Win', marketWin(g), winText(g));
        row('Spread', marketSpread(g, 'Not posted'), modelSpread(g));
        row('Total', t.line != null ? String(t.line) : 'Not posted', modelTotal(g));
      }
      if (g.locked) lockedSeen++; else readSeen++;
      ((g.locked ? foldLocked && lockedSeen > OPEN_LOCKED : foldRead && readSeen > OPEN_READ) ? rest : cards).appendChild(c);
    });
    if (rest) cards.appendChild(rest);
    box.appendChild(cards);
    var gamesList = (data && data.games) || [];
    var lockedCount = gamesList.filter(function (g) { return !!g.locked; }).length;
    var notes = 'The model columns come from our own simulation, run before any market price is read. The market columns are shown beside it for comparison only.';
    if (!data.pro && data.free_games && lockedCount > 0) {
      notes += ' The first ' + data.free_games + ' games are open to everyone; ' + lockedCount + ' more ' + (lockedCount === 1 ? 'game is' : 'games are') + ' unlocked with TMR Pro.';
    }
    box.appendChild(el('p', 'tb-note', notes));
    return box;
  }
  var boardDone = {};
  /* The slate already lists games to play: a note about the comparison table
     above it would only read as "nothing is on". */
  function listsUpcoming(app) {
    var games = (app.slate && app.slate.games) || [];
    if (app.slateHost) return !!document.querySelector(app.listSelector || '#games .game,#games button');
    return games.some(function (g) { return g && g.state !== 'post' && g.state !== 'in'; });
  }
  function mountBoard(app, attempt) {
    var sport = app && app.sport;
    if (['nba', 'nhl', 'nfl'].indexOf(sport) < 0 || boardDone[sport]) return;
    var pane = app.nodes && (app.nodes.schedulePane || app.nodes.result);
    if (!pane) return;
    boardDone[sport] = true;
    var host = (global.TMRSim && global.TMRSim.API_HOST) || 'https://api.trustmyrecord.com';
    var headers = { Accept: 'application/json' };
    try { if (global.api && global.api.token) headers.Authorization = 'Bearer ' + global.api.token; } catch (e) { /* anonymous */ }
    function retryOrExplain(empty) {
      app.upcomingBoard = [];
      if (!pane.isConnected) { boardDone[sport] = false; return; }
      injectCss();
      var note = el('section', 'tmr-bet tb-status');
      note.setAttribute('role', 'status');
      note.appendChild(el('p', 'tb-note', !attempt ? 'Checking upcoming games again…'
        : empty ? 'No upcoming games have a verified price comparison yet. You can still choose a matchup.'
        : 'The price comparison is unavailable. You can still choose a matchup.'));
      function retry() {
        note.remove();
        boardDone[sport] = false;
        if (pane.isConnected) mountBoard(app, true);
      }
      if (!attempt) global.setTimeout(retry, 6500);
      else {
        var btn = el('button', 'tb-more', 'Refresh upcoming games');
        btn.type = 'button';
        btn.addEventListener('click', retry, { once: true });
        note.appendChild(btn);
      }
      pane.insertBefore(note, pane.firstChild);
      var cards = app.nodes && app.nodes.games;
      note.hidden = listsUpcoming(app);
      if (cards && global.MutationObserver) {
        var seen = new global.MutationObserver(function () {
          if (!note.isConnected) { seen.disconnect(); return; }
          note.hidden = listsUpcoming(app);
        });
        seen.observe(cards, { childList: true });
      }
    }
    fetch(host + '/api/' + sport + '/public/slate-bets', { headers: headers, cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data || data.sport !== sport || !Array.isArray(data.games)) return retryOrExplain(false);
        var now = Date.now(), expires = Infinity;
        var ids = new Map();
        data.games.forEach(function (g) {
          if (g && g.game_id) ids.set(g.game_id, (ids.get(g.game_id) || 0) + 1);
        });
        data.games = data.games.filter(function (g) {
          if (!g || ids.get(g.game_id) !== 1) return false;
          var m = g.betting && g.betting.market;
          var captured = Date.parse(m && m.captured_at);
          var end = Math.min(captured + 600000, Date.parse(g.commence_time) - 300000);
          var valid = captured <= now && end > now && m.game_id === g.game_id && Date.parse(m.commence_time) === Date.parse(g.commence_time)
            && g.home && g.away && g.home.key && g.away.key
            && g.home.key === g.home.abbr && g.away.key === g.away.abbr && g.home.key !== g.away.key;
          if (valid) expires = Math.min(expires, end);
          return valid;
        });
        if (!data.games.length) return retryOrExplain(true);
        app.upcomingBoard = data.games;
        if (app.pickUpcoming) app.pickUpcoming();
        injectCss();
        var board = boardTable(sport, data);
        pane.insertBefore(board, pane.firstChild);
        // Retire expired prices even when this tab stays open.
        function retire() {
          if (Date.now() < expires) {
            global.clearTimeout(timer);
            timer = global.setTimeout(retire, expires - Date.now());
            return;
          }
          global.clearTimeout(timer);
          document.removeEventListener('visibilitychange', retire);
          global.removeEventListener('pageshow', retire);
          app.upcomingBoard = [];
          board.remove();
          boardDone[sport] = false;
          if (pane.isConnected) mountBoard(app);
        }
        var timer = global.setTimeout(retire, Math.max(0, expires - Date.now()));
        document.addEventListener('visibilitychange', retire);
        global.addEventListener('pageshow', retire);
      })
      .catch(function () { retryOrExplain(false); });
  }

  /* SIM_BETTOR_NFL_20261121: the NFL page is its own app (no TMRSim). It calls this after
     each result with its output node and the API body ({ game, projection.betting }). */
  function mountNfl(out, d) {
    if (!out || !d || d.unavailable || !d.projection || !d.projection.betting) return;
    var old = out.querySelector('.tmr-bet'); if (old) old.remove();
    var g = d.game || {};
    var panel = build({ projection: d.projection, matchup: {
      home: { name: g.home, abbr: g.home_abbr || g.home }, away: { name: g.away, abbr: g.away_abbr || g.away } } });
    if (!panel) return;
    var kpis = out.querySelector('.kpis');
    if (kpis && kpis.parentNode) kpis.parentNode.insertBefore(panel, kpis.nextSibling);
    else out.insertBefore(panel, out.firstChild ? out.firstChild.nextSibling : null);
  }

  function mount(app, d) {
    var host = app && app.nodes && app.nodes.result;
    if (!host) return;
    var old = host.querySelector('.tmr-bet'); if (old) old.remove();
    var panel = build(d);
    if (!panel) return;
    // Right under the score and win chance, the first things a bettor reads.
    // Broadcast view: under the win chance bar (.bc-odds); classic view: under the scoreboard.
    var anchor = null;
    ['.bcr', '.bc-odds', '.sb', '.scoreboard', '.kpis', '.panel'].some(function (sel) { anchor = host.querySelector(sel); return anchor && anchor.parentNode === host; });
    var after = anchor && anchor.parentNode === host ? anchor.nextSibling : host.firstChild;
    host.insertBefore(panel, after);
    addProps(panel, app, d);
  }

  function hook() {
    var S = global.TMRSim;
    if (!S || !S.SimApp || !S.SimApp.prototype.render || S.SimApp.prototype.__tmrBet) return !!(S && S.SimApp && S.SimApp.prototype.__tmrBet);
    var render = S.SimApp.prototype.render;
    S.SimApp.prototype.render = function (d) {
      var r = render.apply(this, arguments);
      try { mount(this, d); } catch (e) { /* the page works without the panel */ }
      return r;
    };
    S.SimApp.prototype.__tmrBet = true;
    // Tonight's board goes up once the page's app exists.
    var tries = 0;
    (function waitApp() {
      var app = global.TMRNbaSim || global.TMRNhlSim;
      if (app) { try { mountBoard(app); } catch (e) { /* the page works without it */ } return; }
      if ((tries += 1) < 40) global.setTimeout(waitApp, 250);
    }());
    return true;
  }
  /* SIM_SLATE_HOST_20261226: pages without the league app (NFL) name the place for the
     board with <div id="slateBoard" data-sport="nfl">. */
  function hostBoard() {
    var host = document.getElementById('slateBoard');
    var sport = host && host.getAttribute('data-sport');
    if (sport !== 'nfl') return;
    try { mountBoard({ sport: sport, slateHost: true, nodes: { schedulePane: host, games: document.getElementById('games') } }); } catch (e) { /* the page works without it */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hostBoard);
  else hostBoard();
  global.TMRSimBettor = { mountBoard: mountBoard, injectCss: injectCss, build: build, evSummary: evSummary, mount: mount, mountNfl: mountNfl, split: split, fairAmerican: fairAmerican, propRows: propRows, propsSection: propsSection, overOf: overOf, boardTable: boardTable };
  if (!hook()) document.addEventListener('DOMContentLoaded', hook);
}());
