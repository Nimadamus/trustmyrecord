"""LEADERBOARD_CARD_LAYOUT_20261130 (w13 round 5, N1/N2).

Renders /leaderboards/ in headless Chromium against a local static server with a
mocked leaderboard API carrying worst-case values (record 1021-980-40, ROI -100.00%,
units +105.20u / -136.40u, a 50 character display name with no spaces) at 360, 390
900 and 1280 px in light and dark. Asserts, for every row:
  - nothing inside a cell spills out of the cell (scrollWidth and descendant/text rects),
  - no two cells overlap and every cell stays inside its card,
  - the table wrap and the page have no horizontal overflow.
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
                 'total_picks': w + l + p, 'roi': roi, 'net_units': u, 'win_percentage': 55.0,
                 'current_streak': -12, 'official_rank': i + 10, 'qualified_count': 140,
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
  return {problems: out, rowH: trs.map((t) => Math.round(t.getBoundingClientRect().height))};
}"""


def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    failures = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        for theme in ('light', 'dark'):
            for w in (360, 390, 900, 1280):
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
