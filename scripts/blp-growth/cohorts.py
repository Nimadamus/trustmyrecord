"""Generate the fixed, pregame cohorts from the trusted BLP SQLite export."""
import json, pickle, sqlite3, sys
from datetime import date
from pathlib import Path

db = sqlite3.connect(Path(sys.argv[1]).resolve().as_uri() + "?mode=ro", uri=True)
output = {}
for sport in ("NFL", "NBA"):
    previous = {}
    baseline, rows, missing = [0,0,0], [], 0
    for blob, in db.execute("SELECT blob FROM games WHERE sport=? AND date BETWEEN '2020-01-01' AND '2025-12-31' ORDER BY date,game_id", (sport,)):
        g = pickle.loads(blob)
        a,h = g["AwayTeam"],g["HomeTeam"]
        day = date.fromisoformat(g["Date"])
        if g.get("HomeScore") is None or g.get("AwayScore") is None:
            continue
        margin = g["HomeScore"] - g["AwayScore"]
        last = previous.get(h)
        previous[h],previous[a] = (day,margin),(day,-margin)
        if day.year < 2021 or g.get("_neutral_site") or not last:
            continue
        gap = (day-last[0]).days
        if not 1 <= gap <= (21 if sport=="NFL" else 10):
            continue
        match = last[1] <= -14 if sport=="NFL" else gap==1
        grade = g.get("_calc_ATS" if sport=="NFL" else "_calc_OU")
        labels = ("home_cover","away_cover","push") if sport=="NFL" else ("over","under","push")
        line = g.get("Spread" if sport=="NFL" else "Total")
        if line is None or grade not in labels:
            missing += int(match)
            continue
        delta = margin-line if sport=="NFL" else g["HomeScore"]+g["AwayScore"]-line
        assert labels[0 if delta>0 else 1 if delta<0 else 2]==grade, (g["GameID"],grade,delta)
        baseline[labels.index(grade)] += 1
        if match:
            rows.append([str(day),a,h,g["AwayScore"],g["HomeScore"],-line if sport=="NFL" else line,labels.index(grade),last[1],gap])
    print(sport,baseline,len(rows),[sum(r[6]==i for r in rows) for i in range(3)],missing)
    output[sport]=dict(baseline=baseline,rows=rows,missing=missing)
Path("static/blp-cohorts.json").write_text(json.dumps(output,separators=(",",":")))
