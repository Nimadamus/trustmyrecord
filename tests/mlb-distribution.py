"""Run after the four TMR_MLB_DISTRIBUTION shards. Historical inputs are public Retrosheet regular-season logs."""
from collections import defaultdict
import csv, hashlib, io, json, math, statistics as stats, urllib.request, zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1] / 'artifacts'
mean = stats.mean

def history(year):
    file = root / f'gl{year}.zip'
    if not file.exists():
        data = urllib.request.urlopen(f'https://www.retrosheet.org/gamelogs/gl{year}.zip', timeout=45).read()
        with file.open('xb') as out:
            out.write(data)
    print(year, hashlib.sha256(file.read_bytes()).hexdigest()[:16])
    with zipfile.ZipFile(file) as z:
        rows = list(csv.reader(io.StringIO(z.read(next(n for n in z.namelist() if n.lower()==f'gl{year}.txt')).decode('latin1'))))
    assert len(rows) in range(2400,2432) and all(r[0][:4] == str(year) for r in rows)
    return [(int(r[9]),int(r[10])) for r in rows]

def describe(label, games):
    totals = [a+h for a,h in games]
    print(label, len(games), 'avg sd home% 0-4% 5-9% 10-15% 16+% 21+%',
          *(round(v,3) for v in [mean(totals), stats.stdev(totals),
          100*mean(h>a for a,h in games), *[100*mean(lo<=x<hi for x in totals)
          for lo,hi in [(0,5),(5,10),(10,16),(16,1000),(21,1000)]]]))

def interval(values):
    center = mean(values)
    width = 1.96 * stats.stdev(values)/math.sqrt(len(values))
    return [round(x,4) for x in (center, center-width, center+width)]

real = []
for year in range(2023,2026):
    games = history(year)
    describe(year,games)
    real.extend(games)
describe('historical',real)
ref = mean(a+h>=16 for a,h in real)
print('P(30+ in 240) if iid historical', sum(math.comb(240,k)*ref**k*(1-ref)**(240-k) for k in range(30,241)))
rows = sorted([json.loads(line) for i in range(4)
               for line in (root / f'mlb-distribution-{i}.jsonl').read_text().splitlines()],key=lambda r:r['i'])
assert [r['i'] for r in rows] == list(range(1200))
assert all(len(r['scores'])==20 and 0<=r['p']<=1 for r in rows)
assert len({tuple(map(tuple,r['scores'])) for r in rows})==1200
assert all(a!=h and min(a,h)>=0 for r in rows for a,h in r['scores'])
assert all(sum(r['mode']==mode for r in rows)==n for mode,n in
           [('balanced',600),('current',200),('historical',200),('mixed',200)])
assert len({(r['away'],r['home']) for r in rows[600:]})==600
assert all(len({r[side] for r in rows[600:]})==30 for side in ['home','away'])
# Each fixture contributes one observation to uncertainty estimates, including its 20 draws.
for label in ('original','current','historical','mixed','balanced'):
    group = [r for r in rows if (r['i']<600 if label=='original' else r['mode']==label)]
    describe(label,[g for r in group for g in r['scores']])
    pairs = defaultdict(list)
    for r in group:
        pairs[r['away'],r['home']].extend(a+h for a,h in r['scores'])
    assert len({len(v) for v in pairs.values()})==1
    print('pairs',len(pairs),'16+ rate, pair-clustered approximate 95% CI',
          interval([mean(x>=16 for x in v) for v in pairs.values()]))
    if label in ('original','balanced'):
        totals = [x for v in pairs.values() for x in v]
        assert .05 <= mean(x>=16 for x in totals) <= .11
        assert mean(x>=21 for x in totals) <= .025
        assert 8.2 <= mean(totals) <= 9.8
        assert 8 <= mean(r['expected'] for r in group) <= 9.5
    print('forecast minus simulated home wins',interval([r['p']-mean(h>a for a,h in r['scores']) for r in group]),
          'expected minus scored',interval([r['expected']-mean(a+h for a,h in r['scores']) for r in group]))
    if label=='balanced':
        print('internal Brier',mean((r['p']-int(h>a))**2 for r in group for a,h in r['scores']))
        for lo,hi in [(0,.4),(.4,.5),(.5,.6),(.6,1.01)]:
            sub=[r for r in group if lo<=r['p']<hi]
            if sub:
                print(lo,len(sub),round(mean(r['p'] for r in sub),4),round(mean(h>a for r in sub for a,h in r['scores']),4))
