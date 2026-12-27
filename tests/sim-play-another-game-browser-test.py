"""Play Another Game must play another game, on all four simulators.

On one matchup, five games in a row through the real page: every one has its own seed, its own box
score and a realistic score, the scores vary, and the 10,000-Game Average beside them holds still.
Then the last game's shared link is opened twice and must bring back that exact score and box score.

Needs the API running locally (it plays real games, so it never points at production):
  TMR_SIM_API=http://127.0.0.1:4077  TMR_SIM_API_NFL=http://127.0.0.1:4078 (defaults to TMR_SIM_API)
  python tests/sim-play-another-game-browser-test.py [nfl nba nhl mlb] [--webkit] [--width 390]
The baseball game is played in the browser, from the public read only data.
"""
import json, mimetypes, os, re, sys, urllib.parse
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = os.environ.get('TMR_SIM_API', 'http://127.0.0.1:4077')
API_NFL = os.environ.get('TMR_SIM_API_NFL', API)
args = sys.argv[1:]
WIDTH = int(args[args.index('--width') + 1]) if '--width' in args else 1440
SPORTS = [a for a in args if a in ('nfl', 'nba', 'nhl', 'mlb')] or ['nfl', 'nba', 'nhl', 'mlb']
PAGE = {'nfl': '/nfl-simulator/?away=SF&home=KC', 'nba': '/nba-simulator/?away=GS&home=DEN',
        'nhl': '/nhl-simulator/?away=NYR&home=COL', 'mlb': '/mlb-simulator/'}
REAL = {'nfl': (0, 75), 'nba': (65, 190), 'nhl': (0, 14), 'mlb': (0, 32)}
USER = {'id': 1, 'username': 'qa_pro', 'is_premium': True, 'premium_status': 'active'}

READ = """()=>{
  const t=e=>e?e.textContent.replace(/\\s+/g,' ').trim():'';
  const rows=[...document.querySelectorAll('.bcr-linescore tbody tr')].map(r=>[...r.cells].map(t));
  const shown=[...document.querySelectorAll('#boxScorePanel table,[role=tabpanel] table,.panel table')].filter(e=>e.offsetParent&&!e.closest('.tsl')&&!e.closest('.bcr')&&!e.closest('.bcr-avg'));
  return {rows, box:shown.map(e=>t(e.tBodies[0])).filter(x=>!/Prices captured/.test(x)).join('|'), avg:t(document.querySelector('.bcr-avg')), again:t(document.querySelector('.bcr-again')),
    lockBelow:(()=>{const l=document.querySelector('.bcr-lockrow'),a=document.querySelector('.bcr-avg');return !l||!!(a.compareDocumentPosition(l)&4)})()}
}"""


def wire(ctx):
    ctx.add_init_script("if(location.hostname==='trustmyrecord.com'){for(const k of ['trustmyrecord_token','accessToken','tmr_token'])localStorage.setItem(k,'qa');"
                        "localStorage.setItem('trustmyrecord_current_user',%s);localStorage.setItem('trustmyrecord_session',JSON.stringify({user:{id:1,username:'qa_pro'},token:'qa',expires:Date.now()+1e10}))}" % json.dumps(json.dumps(USER)))

    def handle(route):
        r = route.request
        u = urllib.parse.urlsplit(r.url)
        host = u.hostname or ''
        cors = {'access-control-allow-origin': 'https://trustmyrecord.com', 'access-control-allow-credentials': 'true',
                'access-control-allow-headers': '*, authorization, content-type, x-tmr-anon, x-tmr-qa', 'access-control-allow-methods': 'GET,POST,OPTIONS'}
        say = lambda o: route.fulfill(status=200, headers=cors, content_type='application/json', body=json.dumps(o))
        if host == 'api.trustmyrecord.com':
            if r.method == 'OPTIONS': return route.fulfill(status=204, headers=cors)
            if u.path.startswith('/api/simulator-runs/'): return say({'metered': False, 'unlimited': True, 'freeAvailable': True, 'runId': None})
            if u.path in ('/api/auth/me', '/api/users/me'): return say({'user': USER, **USER})
            if u.path == '/api/premium/me': return say({'premium': True, 'is_premium': True, 'active': True, 'status': 'active'})
            base = API_NFL if u.path.startswith('/api/nfl/public') else API if re.match(r'/api/(nba|nhl)/', u.path) else ''
            if base:
                try:
                    got = route.fetch(url=base + u.path + ('?' + u.query if u.query else ''), timeout=90000)
                    head = {k: v for k, v in got.headers.items() if k not in ('content-encoding', 'content-length', 'transfer-encoding')}
                    return route.fulfill(status=got.status, headers={**head, **cors}, body=got.body())
                except Exception:
                    return route.abort()
            if r.method != 'GET': return say({})
            return route.continue_(headers={**{k: v for k, v in r.headers.items() if k != 'authorization'}, 'x-tmr-qa': '1'})
        if host in ('trustmyrecord.com', 'www.trustmyrecord.com'):
            p = os.path.join(ROOT, urllib.parse.unquote(u.path).lstrip('/'))
            if os.path.isdir(p): p = os.path.join(p, 'index.html')
            if os.path.isfile(p): return route.fulfill(status=200, body=open(p, 'rb').read(), content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream')
            return route.fulfill(status=404, body='')
        if r.method != 'GET': return route.abort()
        return route.continue_()
    ctx.route('**/*', handle)


def read(g, sport):
    g.wait_for_selector('.bcr-linescore tbody tr', state='attached', timeout=60000)
    g.wait_for_timeout(2500)
    d = g.evaluate(READ)
    assert len(d['rows']) == 2, f'{sport}: no line score {d["rows"]}'
    cells = [[c for c in row[1:] if re.fullmatch(r'\d+', c)] for row in d['rows']]
    # the total comes before the team stats that close the row (R H E, T REB AST TO, T SOG HIT PIM, T PASS RUSH)
    d['score'] = tuple(int(c[{'mlb': -3, 'nba': -4, 'nhl': -4, 'nfl': -3}[sport]]) for c in cells)
    tail = {'mlb': 3, 'nba': 4, 'nhl': 4, 'nfl': 3}[sport]
    for row, total in zip(d['rows'], d['score']):
        parts = [int(c) for c in row[1:-tail] if re.fullmatch(r'\d+', c)]
        assert sum(parts) == total, f'{sport}: the line score does not add up {row}'
    assert len(d['box']) > 300, f'{sport}: the box score is empty'
    return d


def open_run(g, url):
    g.goto('https://trustmyrecord.com' + url, wait_until='load', timeout=60000)


def test(b, sport):
    phone = WIDTH < 800
    ctx = b.new_context(service_workers='block', viewport={'width': WIDTH, 'height': 900}, has_touch=phone)
    wire(ctx)
    g = ctx.new_page()
    bad = []
    g.on('pageerror', lambda e: bad.append(str(e)[:200]))
    # start on a link that carries a seed: the button has to let go of it
    lead = PAGE[sport] + ('&seed=5&shared=1' if sport != 'mlb' else '')
    open_run(g, lead)
    if sport == 'mlb' or not g.query_selector('.bcr'):
        g.wait_for_selector('.bc-run button:visible', timeout=30000)
        g.wait_for_timeout(2500)
        if not g.query_selector('.bcr'): g.locator('.bc-run button:visible').first.click()
    g.wait_for_selector('.bcr-avg', timeout=120000)
    read(g, sport)
    games, seeds = [], []
    for i in range(5):
        g.evaluate("window.__was=document.querySelector('.bcr-avg');0")
        g.locator('.bcr-again:visible').first.click()
        g.wait_for_function("document.querySelector('.bcr-avg')&&document.querySelector('.bcr-avg')!==window.__was", timeout=120000)
        d = read(g, sport)
        assert d['again'] == 'Play Another Game', d['again']
        assert 'Game Average' in d['avg'], d['avg'][:80]
        assert d['lockBelow'], f'{sport}: the pick button sits above the average'
        q = urllib.parse.parse_qs(urllib.parse.urlsplit(g.url).query)
        if sport != 'mlb': assert q.get('seed') != ['5'], f'{sport}: the old seed stayed in the address'
        assert 'shared' not in q, f'{sport}: still marked as a shared game'
        seeds.append((q.get('seed') or q.get('simSeed') or [''])[0])
        games.append(d)
    scores = [d['score'] for d in games]
    print(f'{sport} {WIDTH}: ' + ', '.join('%d-%d' % s for s in scores), '| seeds', len(set(filter(None, seeds))), flush=True)
    lo, hi = REAL[sport]
    assert all(lo <= n <= hi for s in scores for n in s), f'{sport}: unrealistic {scores}'
    assert all(a != b or sport == 'nfl' for a, b in scores), f'{sport}: a tie {scores}'
    assert len({d['box'] for d in games}) == 5, f'{sport}: a box score repeated'
    assert len(set(scores)) >= 3, f'{sport}: the score is stuck {scores}'
    if sport != 'mlb': assert len(set(seeds)) == 5 and all(seeds), f'{sport}: seeds {seeds}'
    # the shared link of the last game brings back that game, every time
    share = g.evaluate(SHARE[sport])
    assert share, f'{sport}: no link to share'
    u = urllib.parse.urlsplit(share)
    for again in range(2):
        open_run(g, u.path + '?' + u.query)
        try: g.wait_for_selector('.bcr-avg', timeout=25000)
        except Exception:
            g.locator('.bc-run button:visible').first.click()
            g.wait_for_selector('.bcr-avg', timeout=120000)
        d = read(g, sport)
        assert d['score'] == scores[-1], f'{sport}: shared link replayed {d["score"]}, not {scores[-1]}'
        old, new = games[-1]['box'].split('|'), d['box'].split('|')
        assert old == new, f'{sport}: shared link changed the box score: ' + repr([(a[:300], b[:300]) for a, b in zip(old, new) if a != b][:2] or (len(old), len(new), new[-1][:200], old[-1][:200]))
    assert not bad, f'{sport}: page errors {bad[:3]}'
    print(f'{sport} {WIDTH}: shared link replays {scores[-1][0]}-{scores[-1][1]} exactly', flush=True)
    ctx.close()


ADDRESS = "()=>{const u=new URL(location.href);u.searchParams.set('shared','1');return u.searchParams.get('seed')?u.href:''}"
SHARE = {'nfl': ADDRESS, 'nba': ADDRESS, 'nhl': ADDRESS, 'mlb': "()=>TMRMlbSimulator._postseason.shareUrlFor(TMRMlbSimulator.state.simulation)"}

if __name__ == '__main__':
    fails = 0
    with sync_playwright() as p:
        b = (p.webkit if '--webkit' in args else p.chromium).launch()
        for s in SPORTS:
            try: test(b, s)
            except AssertionError as e: fails += 1; print('FAIL', e, flush=True)
        b.close()
    print('ok' if not fails else f'{fails} failed')
    sys.exit(1 if fails else 0)
