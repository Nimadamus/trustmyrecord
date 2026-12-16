#!/usr/bin/env python3
"""Bake data/rotation-samples.json, the small file behind the rotating samples
(static/js/tmr-rotator.js) on the homepage, TMR Pro, Tools and Simulators pages.

Nothing is typed in. Every number is copied from a source a visitor can open:
  games     data/featured-matchups.json (upcoming NFL games already on the NFL hub)
  watchdog  around-the-web/atw-board.json (the public Watchdog directory)
  trends    GET  /api/trendspotter/query     (Trend Spotter, fixed questions)
  models    POST /api/models/game-backtest   (Model Builder, fixed filters)
  findings  static/js/blp-discovery.js (the BetLegend Pro findings, first eight in page order)

The questions below were fixed before looking at their answers and stay put
whichever way the results go. Watchdog rows are chosen by rule: of the 60 most
graded accounts with a pick in the last 14 days, the five best and the five
worst by units, so losing records always show beside winning ones.

A row whose numbers do not add up is dropped. If a source cannot be read, the
last good rows stay. The file is written only when something changed.
"""
import datetime as dt
import json
import os
import re
import sys
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'rotation-samples.json')
API = 'https://api.trustmyrecord.com/api'

TRENDS = [
    dict(sport='NFL', market='spread', team='KC', side='team', situation='underdog'),
    dict(sport='NBA', market='total', team='BOS', side='over', rest='b2b'),
    dict(sport='NHL', market='moneyline', team='NYR', side='team', rest='b2b'),
    dict(sport='NFL', market='spread', team='DAL', side='team', situation='favorite'),
    dict(sport='MLB', market='moneyline', team='NYY', side='team', situation='underdog'),
    dict(sport='NBA', market='spread', team='LAL', side='team', situation='underdog'),
]
MODELS = [
    ('NFL', 'Every NFL home team since 2015', dict(sport_key='americanfootball_nfl', home_away='home', date_from='2015-01-01')),
    ('NBA', 'Every NBA road team since 2015', dict(sport_key='basketball_nba', home_away='away', date_from='2015-01-01')),
    ('NHL', 'Every NHL home team since 2015', dict(sport_key='icehockey_nhl', home_away='home', date_from='2015-01-01')),
    ('MLB', 'Every MLB road team since 2015', dict(sport_key='baseball_mlb', home_away='away', date_from='2015-01-01')),
]


def call(path, body=None):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body else None,
                                 headers={'content-type': 'application/json', 'user-agent': 'rotation-samples/1.0', 'X-TMR-QA': '1'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def games(now):
    with open(os.path.join(ROOT, 'data', 'featured-matchups.json'), encoding='utf-8') as f:
        rows = json.load(f)['sports']['nfl']['features']
    stamp = now.strftime('%Y-%m-%dT%H:%M:%SZ')
    keep = [r for r in rows if r.get('source') == 'rotation' and r.get('status') == 'active' and r.get('href')
            and (r.get('kickoff_utc') or '') > stamp and r.get('game_state') not in ('final', 'postponed', 'canceled')]
    return [dict(away=r['away'], home=r['home'], title=r['headline'], label=r['label'], when=r['when'], kickoff=r['kickoff_utc'],
                 away_logo=r['away_logo'], home_logo=r['home_logo'], href=r['href'])
            for r in sorted(keep, key=lambda r: r['kickoff_utc'])[:5]]


def watchdog(now):
    with open(os.path.join(ROOT, 'around-the-web', 'atw-board.json'), encoding='utf-8') as f:
        rows = json.load(f)['handicappers']
    since = (now - dt.timedelta(days=14)).isoformat()
    good = []
    for r in rows:
        slug, rec = r.get('slug') or '', r.get('record') or ''
        if not re.fullmatch(r'th-\d+', slug) or not re.fullmatch(r'\d+-\d+(-\d+)?', rec):
            continue
        n, units, roi = r.get('graded') or 0, r.get('units'), r.get('roi')
        if sum(map(int, rec.split('-'))) != n or (r.get('unit_picks') or 0) < 200 or units is None or roi is None:
            continue
        if abs(units / r['unit_picks'] * 100 - roi) > 0.2 or (r.get('last_pick_at') or '') < since:
            continue
        if not os.path.exists(os.path.join(ROOT, 'around-the-web', slug, 'index.html')):
            continue
        good.append(r)
    good = sorted(sorted(good, key=lambda r: -r['graded'])[:60], key=lambda r: -r['units'])
    if len(good) < 20:
        raise ValueError('only %d usable accounts' % len(good))
    pick = [x for pair in zip(good[:5], good[:-6:-1]) for x in pair]
    return [dict(slug=r['slug'], source=r['source_label'], record=r['record'], graded=r['graded'],
                 units=r['units'], roi=r['roi'], win_rate=r['win_rate']) for r in pick]


def trends():
    out = []
    for q in TRENDS:
        d = call('/trendspotter/query?' + urllib.parse.urlencode(q))
        s = d['summary']
        w, l, p = s['wins'], s['losses'], s['pushes']
        if not d.get('statement') or w + l + p != s['sample'] or s['sample'] < 100 or abs(100 * w / (w + l) - s['win_rate']) > .06:
            print('dropped trend', q, file=sys.stderr)
            continue
        out.append(dict(sport=q['sport'], market=q['market'], text=d['statement'], pct=s['win_rate'], sample=s['sample'],
                        to=s['date_range']['to'][:10]))
    return out


def models():
    out = []
    for sport, label, filters in MODELS:
        m = call('/models/game-backtest', {'filters': filters})['model']
        ml = (m.get('closing_market') or {}).get('moneyline')
        ats = (m.get('closing_market') or {}).get('ats')
        if not ml or ml['wins'] + ml['losses'] + ml['ties'] != ml['games'] or abs(ml['net_units'] / ml['games'] * 100 - ml['roi']) > .05:
            print('dropped model', label, file=sys.stderr)
            continue
        row = dict(sport=sport, text=label, games=ml['games'], record=ml['record'], units=ml['net_units'], roi=ml['roi'], to=m['last_date'][:10])
        if sport in ('NFL', 'NBA') and ats and ats['wins'] + ats['losses'] + ats['pushes'] == ats['games']:
            row['ats'] = ats['record']
        out.append(row)
    return out


def findings():
    with open(os.path.join(ROOT, 'static', 'js', 'blp-discovery.js'), encoding='utf-8') as f:
        rows = [json.loads(x.strip().rstrip(',')) for x in f if x.lstrip().startswith('{"id":')]
    out = []
    for r in rows[:8]:
        w, l, p = r['rec']
        if w + l + p != r['n'] or abs(100 * w / (w + l) - r['pct']) > .06:
            raise ValueError('finding %s does not add up' % r['id'])
        out.append({k: r[k] for k in ('id', 's', 'm', 'q', 'pct', 'rec', 'n', 'from', 'to')})
    return out


def main():
    now = dt.datetime.now(dt.timezone.utc)
    old = {}
    if os.path.exists(OUT):
        with open(OUT, encoding='utf-8') as f:
            old = json.load(f)
    new = {}
    for key, fn in (('games', lambda: games(now)), ('watchdog', lambda: watchdog(now)), ('trends', trends), ('models', models), ('findings', findings)):
        try:
            new[key] = fn()
            if not new[key] and key != 'games':  # no NFL games left is a real answer
                raise ValueError('no usable rows')
        except Exception as e:  # keep the last good rows for this source only
            print('%s kept as it was: %s' % (key, e), file=sys.stderr)
            new[key] = old.get(key, [])
    text = json.dumps(new, ensure_ascii=False, indent=1) + '\n'
    if new != old:
        with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
            f.write(text)
    print({k: len(v) for k, v in new.items()}, 'unchanged' if new == old else 'written')


if __name__ == '__main__':
    main()
