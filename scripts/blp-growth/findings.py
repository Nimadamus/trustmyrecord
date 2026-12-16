"""Build the homepage research showcase from the trusted BLP SQLite export.

Usage: python scripts/blp-growth/findings.py <export.sqlite>
Writes static/blp-findings/<id>.json (every game behind each number) and the
summary block between the FINDINGS markers in static/js/blp-discovery.js.

One window and one set of exclusions for every question. Questions are familiar
betting beliefs; results that do not support the belief stay in. Never hand edit
a number: rerun this, then node scripts/blp-growth/check.cjs.
"""
import json, math, pickle, sqlite3, sys
from collections import defaultdict
from datetime import date
from pathlib import Path

START, END = "2021-01-01", "2026-12-15"
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "static" / "blp-findings"
JS = ROOT / "static" / "js" / "blp-discovery.js"


def season(sport, d):
    if d.year == 2020 and sport in ("NBA", "NHL") and d.month >= 7:
        return 2020 if d.month < 12 else 2021  # the delayed 2020 playoffs ran into October
    if sport == "NFL":
        return d.year if d.month >= 3 else d.year - 1
    if sport == "NBA":
        return d.year + 1 if d.month >= 10 else d.year
    if sport == "NHL":
        return d.year + 1 if d.month >= 9 else d.year
    return d.year


def implied(odds):
    return -odds / (100 - odds) if odds < 0 else 100 / (odds + 100)


def wilson(w, n):
    z, p = 1.96, w / n
    k = 1 + z * z / n
    mid = (p + z * z / (2 * n)) / k
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / k
    return 100 * (mid - half), 100 * (mid + half)


def sign(x):
    return (x > 0) - (x < 0)


class Side:
    """One team's view of one game, with only what was known before it."""

    def __init__(self, g, home, days):
        self.g, self.home = g, home
        self.margin = g["margin"] if home else -g["margin"]
        self.line = None if g["line"] is None else (g["line"] if home else -g["line"])
        self.price = g["hml"] if home else g["aml"]
        self.opp_price = g["aml"] if home else g["hml"]
        self.days = days  # this season's earlier game days: [(date, [(margin, scored)...])]

    @property
    def last(self):
        """Previous game, or None when a doubleheader leaves the order unknown."""
        return self.days[-1][1][0] if self.days and len(self.days[-1][1]) == 1 else None

    @property
    def gap(self):
        return (self.g["day"] - self.days[-1][0]).days if self.days else None

    def streak(self, want, need):
        """Run of wins (1) or losses (-1). None when a split doubleheader decides it."""
        if not self.days:
            return None
        n = 0
        for _, games in reversed(self.days):
            hits = sum(sign(m) == want for m, _ in games)
            if hits < len(games):
                return None if n < need and hits and n + hits >= need else n
            n += hits
        return n


def load(path):
    db = sqlite3.connect(Path(path).resolve().as_uri() + "?mode=ro", uri=True)
    raw = defaultdict(list)
    for sport, blob in db.execute(
        "SELECT sport, blob FROM games WHERE date BETWEEN '2020-01-01' AND ? ORDER BY date, game_id", (END,)
    ):
        g = pickle.loads(blob)
        if g.get("HomeScore") is None or g.get("AwayScore") is None:
            continue
        spread = None if g.get("_spread_estimated") else g.get("Spread")
        total = None if g.get("_total_estimated") or g.get("_ou_grade_cleared") else g.get("Total")
        h, a = g.get("HomeMoneyline"), g.get("AwayMoneyline")
        if g.get("_ml_estimated") or h is None or a is None or min(abs(h), abs(a)) < 100 \
                or not 0.98 <= implied(h) + implied(a) <= 1.12:
            h = a = None
        day = date.fromisoformat(g["Date"][:10])
        raw[sport].append(dict(
            sport=sport, day=day, season=season(sport, day), away=g["AwayTeam"], home=g["HomeTeam"],
            ascore=int(g["AwayScore"]), hscore=int(g["HomeScore"]), margin=int(g["HomeScore"] - g["AwayScore"]),
            # Stored spread is home favorite positive except for the MLB run line.
            line=None if spread is None else (spread if sport == "MLB" else -spread),
            total=total, hml=h, aml=a, neutral=bool(g.get("_neutral_site")),
            roof=g.get("Weather_Roof"), wind=g.get("Weather_Wind")))
    sides = defaultdict(list)
    for sport, games in raw.items():
        sched = defaultdict(lambda: defaultdict(list))
        for g in games:
            sched[g["home"], g["season"]][g["day"]].append((g["margin"], g["hscore"]))
            sched[g["away"], g["season"]][g["day"]].append((-g["margin"], g["ascore"]))
        for g in games:
            if str(g["day"]) < START or g["neutral"]:
                continue
            pair = []
            for home in (True, False):
                days = sched[g["home"] if home else g["away"], g["season"]]
                if len(days[g["day"]]) > 1:  # doubleheader: game order is not recorded
                    break
                pair.append(Side(g, home, sorted((d, v) for d, v in days.items() if d < g["day"])))
            else:
                pair[0].opp, pair[1].opp = pair[1], pair[0]
                sides[sport].append(pair)
    return sides


# cond(side) -> None when it cannot be judged, False when it fails, else the value shown in the log.
def known(value, test):
    return None if value is None else (value if test(value) else False)


def lastgame(i, test):
    return lambda s: None if s.last is None else known(s.last[i], test)



def tired_road(s):
    if s.gap is None or s.opp.gap is None:
        return None
    return s.opp.gap if s.gap == 1 and s.opp.gap >= 2 else False


def bye(s):
    if s.gap is None or s.opp.gap is None:
        return None
    return s.gap if s.gap >= 13 and s.opp.gap <= 8 else False


def run(want, need):
    def test(s):
        n = s.streak(want, need)
        return None if n is None else (n if n >= need else False)
    return test


def wind(s):
    g = s.g
    return None if g["roof"] != "outdoors" or g["wind"] is None else known(int(g["wind"]), lambda w: w >= 10)


HOME, ROAD, ANY = "home", "road", "any"
VIG = "Market estimate, vig removed"
HALF = "Every team, by definition"
# id, sport, market, side, condition, log column, question, benchmark label, take, rule, filter keys, filter label
Q = [
 ("nfl-bounce","NFL","ATS",HOME,lastgame(0,lambda m:m<=-14),"Last margin",
  "Do NFL home teams bounce back after losing by 14 or more?","All home teams with a prior game",
  "They covered a little more often than other home teams, but a gap this small can easily be luck.",
  "Home teams whose previous game that season was a loss by 14 or more.","after_blowout_loss","After a loss by 14+"),
 ("nba-tired","NBA","ATS",ROAD,tired_road,"Host days between",
  "Should you fade a tired NBA road team?",HALF,
  "The popular answer is yes. Road teams playing on no rest against a rested host still covered about half the time.",
  "Road teams that played the day before, facing a home team that did not.","back_to_back,opp_rest_days","Road back to back vs rested host"),
 ("mlb-skid","MLB","ML",ANY,run(-1,7),"Losing streak",
  "Is an MLB team on a 7 game skid due for a win?",VIG,
  "“Due” is not a pattern here. These teams won less often than their odds implied, though the gap is still within the range of chance.",
  "Teams that had lost at least 7 straight that season.","su_streak","Losing streak of 7+"),
 ("nhl-tired","NHL","ML",ROAD,tired_road,"Host days between",
  "How much does a back to back hurt an NHL road team?",VIG,
  "More than the odds implied in this sample. That is worth digging into, not a reason to assume it continues.",
  "Road teams that played the day before, facing a home team that did not.","back_to_back,opp_rest_days","Road back to back vs rested host"),
 ("nfl-wind","NFL","OU",HOME,wind,"Wind mph",
  "Does 10 mph wind drag NFL games Under?","All outdoor games with a wind reading",
  "Overs landed less often once the wind reached 10 mph. Interesting, but a few hundred games cannot prove the next total is off.",
  "Outdoor games with a recorded wind speed of 10 mph or more.","wind","Wind of 10 mph or more"),
 ("nba-hot","NBA","ATS",ANY,run(1,5),"Win streak",
  "Do NBA teams on a 5 game win streak keep covering?",HALF,
  "Hot teams attract attention. Against the spread, they covered slightly less than half the time.",
  "Teams that had won at least 5 straight that season.","su_streak","Win streak of 5+"),
 ("mlb-heavy","MLB","ML",ANY,lambda s:known(s.price,lambda p:p<=-200),None,
  "How safe is an MLB favorite of -200 or more?",VIG,
  "They won often, close to what the odds implied. At the listed prices they needed {be}% just to break even.",
  "Teams with a moneyline of -200 or a bigger favorite.","moneyline_range","Favorite of -200 or more"),
 ("nhl-total","NHL","OU",HOME,lambda s:known(s.g["total"],lambda t:t>=6.5),None,
  "Do NHL games with a total of 6.5 or more go Over?","All graded totals",
  "A high total looks like a promise of goals. Fewer than half of these games got there.",
  "Games with a posted total of 6.5 or more. Many 2022 and 2023 games have no recorded total and are left out.","total_range","Total of 6.5 or more"),
 ("nfl-bigfav","NFL","ATS",ANY,lambda s:known(s.line,lambda l:l<=-10),None,
  "Are double digit NFL favorites a trap?",HALF,
  "“Never lay that many points” is old advice. These favorites covered about as often as anyone else.",
  "Teams favored by 10 points or more.","spread_range","Favorite of 10+"),
 ("nba-b2b","NBA","OU",HOME,lambda s:known(s.gap,lambda d:d==1),"Days between",
  "Do games go Over when the NBA home team played last night?","All games with a prior home team date",
  "Slightly more often than usual, and not by enough to rule out luck.",
  "Games where the home team had played the day before.","back_to_back","Home team on a back to back"),
 ("mlb-high","MLB","OU",HOME,lambda s:known(s.g["total"],lambda t:t>=11),None,
  "When an MLB total is 11 or higher, is the Over easy?","All graded totals",
  "Big numbers suggest fireworks. The Over still landed less than half the time.",
  "Games with a posted total of 11 or more.","total_range","Total of 11 or more"),
 ("nhl-heavy","NHL","ML",ANY,lambda s:known(s.price,lambda p:p<=-200),None,
  "How safe is an NHL favorite of -200 or more?",VIG,
  "They won about as often as the odds implied. At the listed prices they needed {be}% just to break even.",
  "Teams with a moneyline of -200 or a bigger favorite.","moneyline_range","Favorite of -200 or more"),
 ("nfl-homedog","NFL","ATS",HOME,lambda s:known(s.line,lambda l:l>0),None,
  "Are NFL home underdogs the sharp side?","All home teams",
  "It is one of the oldest rules in football betting. In this window it was close to a coin flip.",
  "Home teams getting points.","role","Home underdog"),
 ("nba-bigfav","NBA","ATS",ANY,lambda s:known(s.line,lambda l:l<=-10),None,
  "Do big NBA favorites let the cover slip away?",HALF,
  "Late garbage time is a familiar complaint. Favorites of 10 or more covered almost exactly half the time.",
  "Teams favored by 10 points or more.","spread_range","Favorite of 10+"),
 ("mlb-shutout","MLB","ML",ANY,lastgame(1,lambda r:r==0),"Last runs",
  "Do MLB teams bounce back after being shut out?",VIG,
  "Their win rate landed very close to the market estimate. One quiet night told us little.",
  "Teams that scored no runs in their previous game that season.","prev_points_scored","Shut out last game"),
 ("nhl-hot","NHL","ML",ANY,run(1,5),"Win streak",
  "Should you ride a hot NHL team?",VIG,
  "Teams on a 5 game win streak kept winning more than they lost, about as often as the odds implied.",
  "Teams that had won at least 5 straight that season.","su_streak","Win streak of 5+"),
 ("nfl-bye","NFL","ATS",ANY,bye,"Days between",
  "Does a bye week beat the spread?",HALF,
  "Extra rest sounds like an edge. Teams off a bye against a team on normal rest covered just under half the time.",
  "Teams with 13 or more days between games, facing a team with 8 or fewer.","rest_days_range,opp_rest_days","Off a bye vs normal rest"),
 ("nba-blowout","NBA","ATS",ANY,lastgame(0,lambda m:m<=-20),"Last margin",
  "Do NBA teams answer a 20 point loss?",HALF,
  "The angry team angle sounds right. Against the spread, the next game was a coin flip.",
  "Teams whose previous game that season was a loss by 20 or more.","prev_margin","After a loss by 20+"),
 ("mlb-runs","MLB","ML",ANY,lastgame(1,lambda r:r>=10),"Last runs",
  "Do MLB bats go cold after a 10 run game?",VIG,
  "The hangover is hard to find. These teams won about as often as the odds implied.",
  "Teams that scored 10 or more runs in their previous game that season.","prev_points_scored","Scored 10+ last game"),
 ("nhl-shutout","NHL","ML",ANY,lastgame(1,lambda r:r==0),"Last goals",
  "Do NHL teams respond after being shut out?",VIG,
  "No sign of an extra response. They won slightly less often than the odds implied, within the range of chance.",
  "Teams that scored no goals in their previous game that season.","prev_points_scored","Shut out last game"),
 ("nfl-thursday","NFL","OU",HOME,lambda s:"Thu" if s.g["day"].weekday()==3 else False,None,
  "Do Thursday NFL games go Under?","All graded totals",
  "Short weeks are supposed to hurt scoring. Overs and Unders split almost evenly.",
  "All games played on a Thursday, including Thanksgiving and season openers.","day_of_week","Thursday games"),
 ("nba-high","NBA","OU",HOME,lambda s:known(s.g["total"],lambda t:t>=240),None,
  "Is an NBA total of 240 or more too high?","All graded totals",
  "It looks enormous on the board. Overs still came within a few games of even.",
  "Games with a posted total of 240 or more.","total_range","Total of 240 or more"),
 ("mlb-homedog","MLB","ML",HOME,lambda s:None if s.price is None or s.price==s.opp_price else s.price>s.opp_price and "Dog",None,
  "Are MLB home underdogs overlooked?",VIG,
  "They won a touch more than the market estimate, but at the listed prices they still needed {be}% to break even.",
  "Home teams with the longer moneyline price.","role","Home underdog"),
 ("nhl-blowout","NHL","ML",ANY,lastgame(0,lambda m:m<=-4),"Last margin",
  "Do NHL teams bounce back after losing by 4 or more?",VIG,
  "A little more often than the odds implied, and not by enough to rule out luck.",
  "Teams whose previous game that season was a loss by 4 or more goals.","prev_margin","After a loss by 4+"),
]


def grade(market, s):
    g = s.g
    if market == "ATS":
        return None if s.line is None else sign(s.margin + s.line)
    if market == "OU":
        return None if g["total"] is None else sign(g["hscore"] + g["ascore"] - g["total"])
    return None if s.price is None or not s.margin else sign(s.margin)


def pct(c):
    return 100 * c[0] / (c[0] + c[1])


def build(sides):
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.json"):
        old.unlink()
    summary = []
    for key, sport, market, who, cond, col, q, bench_label, take, rule, focus, label in Q:
        base, count, rows, need, fair, missing = [0,0,0], [0,0,0], [], 0, 0, 0
        for pair in sides[sport]:
            for s in pair:
                if who == HOME and not s.home or who == ROAD and s.home:
                    continue
                value = cond(s)
                if value is None:
                    continue
                result = grade(market, s)
                hit = value is not False
                if result is None:
                    missing += hit
                    continue
                i = {1: 0, -1: 1, 0: 2}[result]
                base[i] += 1
                if not hit:
                    continue
                count[i] += 1
                g = s.g
                if market == "ML":
                    need += implied(s.price)
                    fair += implied(s.price) / (implied(s.price) + implied(s.opp_price))
                num = g["total"] if market == "OU" else s.line if market == "ATS" else s.price
                rows.append([str(g["day"]), g["away"], g["home"], g["ascore"], g["hscore"], int(s.home), num,
                             s.opp_price if market == "ML" else None, value if col else None, i])
        n = sum(count)
        # In "any team" spread questions each game holds one cover and one miss, so the benchmark is 50%.
        if market == "ML":
            bench, bench_rec = 100 * fair / n, None
        elif bench_label == HALF:
            bench, bench_rec = 50.0, None
        else:
            bench, bench_rec = pct(base), base
        lo, hi = wilson(count[0], count[0] + count[1])
        out = not lo <= bench <= hi
        be = 100 * need / n if market == "ML" else 52.4
        f = dict(id=key, s=sport, m=market, q=q, pct=round(pct(count), 1), rec=count, n=n, from_=rows[0][0], to=rows[-1][0],
                 bench=round(bench, 1), bl=bench_label, be=round(be, 1), lo=round(lo, 1), hi=round(hi, 1), out=int(out),
                 take=take.format(be=f"{be:.1f}"), rule=rule, focus=focus, label=label)
        f["from"] = f.pop("from_")
        summary.append(f)
        (OUT / f"{key}.json").write_text(json.dumps(
            dict(id=key, market=market, col=col, base=bench_rec, missing=missing, rows=rows), separators=(",", ":")), encoding="utf-8")
        print(f"{key:13s}{market:4s}{'-'.join(map(str,count)):15s}n={n:<6d}{f['pct']:5.1f}% vs {f['bench']:5.1f} "
              f"be {f['be']:.1f} [{f['lo']},{f['hi']}] {'OUT' if out else 'in '} missing={missing} {f['from']}..{f['to']}")
    js = JS.read_text(encoding="utf-8")
    a, b = "/* FINDINGS: generated by scripts/blp-growth/findings.py */", "/* END FINDINGS */"
    head, rest = js.split(a)
    tail = rest.split(b)[1]
    lines = ",\n    ".join(json.dumps(f, ensure_ascii=False, separators=(",", ":")) for f in summary)
    JS.write_text(f"{head}{a}\n  const findings = [\n    {lines}\n  ];\n  {b}{tail}", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    build(load(sys.argv[1]))
