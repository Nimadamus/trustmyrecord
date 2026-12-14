"""LEADERBOARD_CARD_LAYOUT_20261130 (w13 round 5, N1/N2; round 6, D1/D2).

Renders /leaderboards/ in headless Chromium against a local static server with a
mocked leaderboard API carrying worst-case values (record 1021-980-40, ROI -100.00%,
units +105.20u / -136.40u, a 50 character display name with no spaces) at 360, 390
900 and 1280 px in light and dark. Asserts, for every row:
  - nothing inside a cell spills out of the cell (scrollWidth and descendant/text rects),
  - no two cells overlap and every cell stays inside its card,
  - the table wrap and the page have no horizontal overflow.
Round 6 (D1): also at 540, 600 and 768 px, and every card must follow the documented
rows: rank + name, then Record / ROI / Units, then Win% / Picks, then actions. Above
900 px every cell sits on one table row.
Round 6 (D2): every side rail (hot streaks, sample-size leaders, trivia question
creators, active matchups, recent winners) is filled with the 50 character name and
each rail item and its card must stay inside the viewport and its card, with no text
spilling, at 1440, 1280 and 390 px (plus the other widths).
Round 7 (review 6): also at 320 px; every stat value must sit on one line (no
"1021-980- / 40" breaks). Every green/red stat cell (td.pos / td.neg) must really be
green / red in both themes (the light theme used to force #07182A) and reach WCAG AA
contrast (>= 4.5:1) against its background, including the top-3 row tints.
Every non-GET and every non-localhost request is aborted.
usage: python tests/leaderboards-card-layout-test.py [screenshot_dir]
"""
import functools, http.server, json, os, sys, threading
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
LONG = 'Supercalifragilisticexpialidociousbettor_2026_xyz'
SPECS = [  # name, wins, losses, pushes, roi, units
    (LONG, 1021, 980, 40, -100.0, 105.2),
    ('worstcase_two', 1021, 980, 40, -100.0, -136.4),
    ('typical_row', 310, 164, 2, 11.5, 105.2),
    ('short', 51, 43, 0, 4.3, 20.95),
]
rows = []
for i, (n, w, l, p, roi, u) in enumerate(SPECS):
    rows.append({'id': i + 1, 'username': n, 'display_name': n, 'wins': w, 'losses': l, 'pushes': p,
                 'total_picks': w + l + p, 'roi': roi, 'net_units': u, 'total_units_wagered': 10234.56 if i < 2 else None, 'win_percentage': 55.0,
                 'current_streak': 12 if i == 0 else -12, 'official_rank': i + 10, 'qualified_count': 140,
                 'ranking_status': 'Ranked', 'movement': 'down', 'rank_change': -12})
BOARD = {'success': True, 'leaderboard': rows, 'ranking': {'min_graded_picks': 25, 'qualified_count': 140},
         'snapshot': {'as_of_date': '2026-11-29', 'computed_at': '2026-11-30T08:20:00Z'}}
blocked = []


def handler(route):
    req = route.request
    u = urlparse(req.url)
    if req.method != 'GET':
        blocked.append(req.method + ' ' + req.url)
        return route.abort()
    if '/users/leaderboard' in u.path and '/snapshots' not in u.path:
        return route.fulfill(status=200, content_type='application/json', body=json.dumps(BOARD))
    if u.hostname in ('127.0.0.1', 'localhost'):
        return route.continue_()
    blocked.append(req.method + ' ' + req.url)
    return route.abort()


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


CHECK = """() => {
  const out = [];
  const wrap = document.getElementById('leaderboardWrap');
  const W = wrap.getBoundingClientRect();
  if (wrap.scrollWidth > wrap.clientWidth + 1) out.push('wrap overflow ' + wrap.scrollWidth + '>' + wrap.clientWidth);
  const de = document.documentElement;
  if (de.scrollWidth > de.clientWidth + 1) out.push('page overflow ' + de.scrollWidth + '>' + de.clientWidth);
  const inside = (a, b) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
  const overlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const trs = [...document.querySelectorAll('#leaderboardBody tr')].filter((tr) => tr.children.length === 8);
  if (trs.length < 4) out.push('expected 4 rows, got ' + trs.length);
  trs.forEach((tr, r) => {
    const T = tr.getBoundingClientRect();
    if (!inside(T, W)) out.push('row ' + r + ' outside wrap');
    const tds = [...tr.children];
    const rects = tds.map((td) => td.getBoundingClientRect());
    tds.forEach((td, i) => {
      const R = rects[i];
      if (R.width < 1) return;
      if (!inside(R, T)) out.push('row ' + r + ' cell ' + (i + 1) + ' outside card');
      if (td.scrollWidth > td.clientWidth + 1) out.push('row ' + r + ' cell ' + (i + 1) + ' scrollWidth ' + td.scrollWidth + '>' + td.clientWidth);
      td.querySelectorAll('*').forEach((el) => {
        const e = el.getBoundingClientRect();
        if (e.width > 0 && e.height > 0 && getComputedStyle(el).position !== 'absolute' && !inside(e, R))
          out.push('row ' + r + ' cell ' + (i + 1) + ' child ' + el.className + ' spills');
      });
      const walker = document.createTreeWalker(td, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        if (!n.textContent.trim()) continue;
        const pcs = getComputedStyle(n.parentElement);
        if (pcs.textOverflow === 'ellipsis' && pcs.overflowX === 'hidden') continue; // clipped with an ellipsis; the element itself is checked above
        const rg = document.createRange(); rg.selectNodeContents(n);
        for (const q of rg.getClientRects()) if (q.width > 0 && !inside(q, R)) out.push('row ' + r + ' cell ' + (i + 1) + ' text "' + n.textContent.trim().slice(0, 20) + '" spills');
      }
      for (let j = i + 1; j < tds.length; j++) if (rects[j].width > 0 && overlap(R, rects[j])) out.push('row ' + r + ' cells ' + (i + 1) + '/' + (j + 1) + ' overlap');
    });
  });
  // D1: which row each stat lands on. Two cells share a row when their boxes overlap
  // vertically; a later group must start below the bottom of the earlier group.
  const same = (a, b) => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const below = (a, b) => b.top >= a.bottom - 1;
  const NAMES = ['rank', 'name', 'record', 'roi', 'units', 'win%', 'picks', 'actions'];
  const card = window.innerWidth <= 900;
  trs.forEach((tr, r) => {
    const R = [...tr.children].map((td) => td.getBoundingClientRect());
    const groups = card ? [[0, 1], [2, 3, 4], [5, 6], [7]] : [[0, 1, 2, 3, 4, 5, 6, 7]];
    groups.forEach((g, gi) => {
      for (let k = 1; k < g.length; k++) if (!same(R[g[0]], R[g[k]]))
        out.push('row ' + r + ' ' + NAMES[g[k]] + ' not on the ' + NAMES[g[0]] + ' row');
      if (gi === 0) return;
      groups[gi - 1].forEach((a) => g.forEach((b) => { if (!below(R[a], R[b]))
        out.push('row ' + r + ' ' + NAMES[b] + ' not below ' + NAMES[a]); }));
    });
    if (card) [2, 3, 4, 5, 6].forEach((i) => {  // review 6 D2: a value never breaks mid-value
      const td = tr.children[i];
      const tops = new Set();
      const w = document.createTreeWalker(td, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { if (!n.textContent.trim()) continue;
        const rg = document.createRange(); rg.selectNodeContents(n);
        for (const q of rg.getClientRects()) if (q.width > 0) tops.add(Math.round(q.top)); }
      if (tops.size > 1) out.push('row ' + r + ' ' + NAMES[i] + ' value "' + td.textContent.trim() + '" breaks over ' + tops.size + ' lines');
    });
    if (card) {  // the stat rows fill the card width (no lone half-empty row)
      const T = tr.getBoundingClientRect();
      [[2, 4], [5, 6]].forEach(([a, b]) => { if (R[b].right - R[a].left < (T.width - 24) * 0.9)
        out.push('row ' + r + ' ' + NAMES[a] + '..' + NAMES[b] + ' does not fill the card'); });
    }
  });
  // review 6 D1: green/red survive the theme and pass AA contrast.
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null;
    const v = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1]; };
  const over = (f, b) => [0, 1, 2].map((k) => f[k] * f[3] + b[k] * (1 - f[3]));
  const lum = (c) => { const x = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * x[0] + 0.7152 * x[1] + 0.0722 * x[2]; };
  const ratio = (a, b) => { const [lo, hi] = [lum(a), lum(b)].sort((p, q) => p - q); return (hi + 0.05) / (lo + 0.05); };
  document.querySelectorAll('#leaderboardBody td.pos, #leaderboardBody td.neg').forEach((td, k) => {
    const chain = []; for (let e = td; e; e = e.parentElement) chain.unshift(e);
    let base = [255, 255, 255]; const stops = [];
    chain.forEach((e) => { const cs = getComputedStyle(e); const c = parse(cs.backgroundColor);
      if (c && c[3] > 0) base = over(c, base);
      (cs.backgroundImage.match(/rgba?\([^)]+\)/g) || []).forEach((g) => stops.push(parse(g))); });
    const bgs = [base].concat(stops.filter((g) => g && g[3] > 0).map((g) => over(g, base)));
    const fg = parse(getComputedStyle(td).color);
    const isPos = td.classList.contains('pos');
    const hueOk = isPos ? fg[1] > fg[0] + 40 && fg[1] > fg[2] : fg[0] > fg[1] + 40 && fg[0] > fg[2];
    if (!hueOk) out.push('stat ' + k + ' ' + (isPos ? 'pos' : 'neg') + ' colour ' + getComputedStyle(td).color + ' is not ' + (isPos ? 'green' : 'red'));
    const worst = Math.min(...bgs.map((b) => ratio(fg.slice(0, 3), b)));
    if (worst < 4.5) out.push('stat ' + k + ' ' + (isPos ? 'pos' : 'neg') + ' contrast ' + worst.toFixed(2) + ' < 4.5');
  });
  return {problems: out, rowH: trs.map((t) => Math.round(t.getBoundingClientRect().height))};
}"""

# D2: fill every rail with the long name, then check each rail item stays inside its
# card and the viewport. Trivia and online rails live on other tabs; their loaders run
# (API requests aborted -> failure state), then the page's own renderers are called.
FILL_RAILS = """async (LONG) => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const tab = (name) => { activateTab(name); };
  const out = {};
  const sel = (id) => document.getElementById(id);
  const probe = (ids) => {
    const vw = document.documentElement.clientWidth;
    const inside = (a, b) => a.left >= b.left - 1 && a.right <= b.right + 1;
    const res = [];
    ids.forEach((id) => {
      const list = sel(id);
      const items = [...list.querySelectorAll('.rail-item')];
      if (!items.length) { res.push(id + ': no rail items rendered'); return; }
      const cardEl = list.closest('.card');
      const C = cardEl.getBoundingClientRect();
      if (C.width < 1) { res.push(id + ': card not visible'); return; }
      if (C.left < -1 || C.right > vw + 1) res.push(id + ': card ' + Math.round(C.left) + '-' + Math.round(C.right) + ' outside viewport ' + vw);
      items.forEach((it, i) => {
        const R = it.getBoundingClientRect();
        if (!inside(R, C)) res.push(id + ' item ' + i + ': ' + Math.round(R.left) + '-' + Math.round(R.right) + ' outside card ' + Math.round(C.left) + '-' + Math.round(C.right));
        if (R.right > vw + 1) res.push(id + ' item ' + i + ': right ' + Math.round(R.right) + ' > viewport ' + vw);
        if (it.scrollWidth > it.clientWidth + 1) res.push(id + ' item ' + i + ': scrollWidth ' + it.scrollWidth + '>' + it.clientWidth);
        const w = document.createTreeWalker(it, NodeFilter.SHOW_TEXT); let n;
        while ((n = w.nextNode())) {
          if (!n.textContent.trim()) continue;
          const rg = document.createRange(); rg.selectNodeContents(n);
          for (const q of rg.getClientRects()) if (q.width > 0 && !inside(q, R)) { res.push(id + ' item ' + i + ': text "' + n.textContent.trim().slice(0, 16) + '" spills'); break; }
        }
      });
    });
    return res;
  };
  out.handicappers = probe(['streakRail', 'volumeRail']);
  const settle = async (done) => { for (let k = 0; k < 80 && !done(); k++) await wait(100); await wait(200); };
  tab('trivia'); await settle(() => !sel('triviaCreatorRail').querySelector('.loading'));
  renderTriviaCreators([{username: LONG, display_name: LONG, questions_created: 42}], false);
  await wait(100);
  out.trivia = probe(['triviaCreatorRail']);
  tab('online');
  await settle(() => ['onlineActiveState', 'onlineCompletedState'].every((id) => sel(id).style.display === 'block'));
  const ch = {id: 7, game: 'chess', challenger_display: LONG, challenger_username: LONG, challenged_display: LONG + '_b',
              challenged_username: LONG + '_b', status: 'in_progress', winner_username: LONG,
              completed_at: '2026-11-29T20:00:00Z', created_at: '2026-11-29T19:00:00Z'};
  renderActiveChallenges([ch], false);
  renderCompletedChallenges([ch], false);
  await wait(100);
  out.online = probe(['onlineActiveWrap', 'onlineCompletedWrap']);
  const de = document.documentElement;
  if (de.scrollWidth > de.clientWidth + 1) out.online.push('page overflow ' + de.scrollWidth + '>' + de.clientWidth);
  tab('handicappers');
  return out;
}"""


def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    failures = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        for theme in ('light', 'dark'):
            for w in (320, 360, 390, 540, 600, 768, 900, 1280, 1440):
                ctx = b.new_context(viewport={'width': w, 'height': 900})
                ctx.add_init_script("try{localStorage.setItem('tmr_theme','%s')}catch(e){}" % theme)
                ctx.route('**/*', handler)
                pg = ctx.new_page()
                pg.goto('http://127.0.0.1:%d/leaderboards/' % port, wait_until='domcontentloaded')
                pg.wait_for_selector('#leaderboardBody tr.lb-drill-row', timeout=20000)
                pg.wait_for_timeout(600)
                res = pg.evaluate(CHECK)
                print('%s %d rowH %s problems %d' % (theme, w, res['rowH'], len(res['problems'])))
                failures += ['%s %d: %s' % (theme, w, x) for x in res['problems']]
                rails = pg.evaluate(FILL_RAILS, LONG)
                rp = [x for k in ('handicappers', 'trivia', 'online') for x in rails[k]]
                print('%s %d rails problems %d' % (theme, w, len(rp)))
                failures += ['%s %d rail: %s' % (theme, w, x) for x in rp]
                if SHOTS:
                    os.makedirs(SHOTS, exist_ok=True)
                    pg.evaluate("() => { document.querySelector('#leaderboardBody tr').scrollIntoView({block: 'start'}); window.scrollBy(0, -80); }")
                    pg.screenshot(path=os.path.join(SHOTS, 'card_%s_%d.png' % (theme, w)))
                ctx.close()
        b.close()
    srv.shutdown()
    non_get = [x for x in blocked if not x.startswith('GET')]
    print('blocked requests %d, non-GET %d' % (len(blocked), len(non_get)))
    if non_get:
        failures.append('non-GET attempted: %s' % non_get[:3])
    if failures:
        print('\n'.join(failures[:40]))
        print('leaderboards-card-layout-test: FAIL (%d)' % len(failures))
        sys.exit(1)
    print('leaderboards-card-layout-test: OK')


if __name__ == '__main__':
    main()
