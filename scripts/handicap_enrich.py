#!/usr/bin/env python3
"""Everything the redesigned handicapping pages need that the old builder never
asked for: club colours, venue, broadcast, real player photography, current
season team and player rates, and TrustMyRecord's own simulation of the game.

HANDICAP_REDESIGN_20260909.

WHERE EACH THING COMES FROM, AND WHY THAT SOURCE
  club colour, mark   ESPN site API team record. It is the club's OWN primary
                      and secondary, so a page is branded by the league's data
                      rather than by a colour somebody typed in.
  venue, broadcast    ESPN scoreboard for the kickoff date. The odds board
                      carries neither, which is why the old page could not say
                      where the game was or who was showing it.
  headshots           ESPN roster, which publishes a headshot href per athlete.
                      Football has no licensable still-photo feed, and this is
                      the league's own image, used the same way the site
                      already hotlinks the league's team marks.
  team rates          ESPN season statistics. The CURRENT season is asked for
                      first; if it has zero games played, which is the whole of
                      the preseason and week one, the page falls back to the
                      season just finished AND SAYS SO. It never prints a
                      last-year number as if it were this year's.
  player rates        ESPN athlete season statistics, same fallback rule.
  the model           TrustMyRecord's own NFL simulator, /api/nfl/public. It is
                      the same engine, the same rosters and the same 10,000
                      runs the visitor gets on /nfl-simulator/, so the model
                      block on a matchup page and the simulator agree by
                      construction rather than by coincidence.

NOTHING HERE IS INVENTED. Every function returns None or an empty dict when its
feed does not answer, and every caller renders nothing at all in that case
rather than filling the hole with an estimate. A failed enrichment call must
never fail a build: the page degrades to the data it does have.
"""

import base64
import datetime
import hashlib
import json
import os
import re
import time
import unicodedata
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)

# Cache lives OUTSIDE the published tree on purpose: it is scratch, it is large,
# and it must never be committed or crawled.
CACHE = os.environ.get(
    "TMR_HX_CACHE", os.path.join(os.path.dirname(REPO), "work", "handicap-cache"))
CACHE_TTL = int(os.environ.get("TMR_HX_CACHE_TTL", "10800"))  # 3h
# NO User-Agent override. Measured against ESPN's public API on 2026-09-09:
#   no header (python-urllib default)  200
#   curl/8.4.0                         200
#   TrustMyRecord-handicapping/1.0     403
#   a full Chrome UA string             403
# Their edge rejects both a named crawler agent and a browser agent that arrives
# without a browser's other headers, and answers a plain client. The first cut
# of this file sent a polite named agent, every enrichment call 403'd, and the
# page rendered with no colours, no photography and no venue - silently, because
# enrichment failures are caught. Leave this empty.
UA = {}

TMR_API = os.environ.get("TMR_API", "https://api.trustmyrecord.com/api")
# SIM_BAKE_NO_ARCHIVE_20261031. The page bake is not a visitor: with this key the
# NFL simulator answers exactly as it does for anyone, but does not write the run
# into the public run archive (sim_runs). Sent to the TrustMyRecord API only,
# never to a third-party feed. Unset = the old behaviour (runs are archived).
BAKE_KEY = os.environ.get("TMR_BAKE_KEY", "")

# ESPN's own path segments per sport. A sport that is not in here simply gets no
# enrichment, which is what keeps tennis and soccer from crashing the builder.
ESPN_PATH = {
    "nfl": "football/nfl",
    "nba": "basketball/nba",
    "nhl": "hockey/nhl",
    "mlb": "baseball/mlb",
    "ncaaf": "football/college-football",
    "ncaab": "basketball/mens-college-basketball",
}
SITE_API = "https://site.api.espn.com/apis/site/v2/sports/%s"
CORE_API = "https://sports.core.api.espn.com/v2/sports/%s/leagues/%s"
CORE_LEAGUE = {
    "nfl": ("football", "nfl"),
    "nba": ("basketball", "nba"),
    "nhl": ("hockey", "nhl"),
    "mlb": ("baseball", "mlb"),
    "ncaaf": ("football", "college-football"),
}


# ---------------------------------------------------------------- transport

def _cache_path(url):
    return os.path.join(CACHE, hashlib.sha1(url.encode("utf-8")).hexdigest() + ".json")


def get(url, ttl=None, quiet=True):
    """A cached GET that returns None instead of raising.

    Cached because a 16 game slate would otherwise hit the same roster and the
    same team statistics endpoint a dozen times in one build, and because a
    rebuild minutes later should not re-pull a feed that changes daily."""
    ttl = CACHE_TTL if ttl is None else ttl
    path = _cache_path(url)
    try:
        if ttl > 0 and os.path.exists(path) and (time.time() - os.path.getmtime(path)) < ttl:
            with open(path, "r", encoding="utf-8") as fh:
                return json.load(fh)
    except (OSError, ValueError):
        pass
    for _ in range(2):
        try:
            req = urllib.request.Request(url)
            for k, v in UA.items():
                req.add_header(k, v)
            req.add_header("Accept", "application/json")
            if BAKE_KEY and url.startswith(TMR_API + "/"):
                req.add_header("x-tmr-bake-key", BAKE_KEY)
            with urllib.request.urlopen(req, timeout=45) as r:
                data = json.loads(r.read().decode("utf-8"))
            try:
                os.makedirs(CACHE, exist_ok=True)
                with open(path, "w", encoding="utf-8") as fh:
                    json.dump(data, fh)
            except OSError:
                pass
            return data
        except Exception as exc:  # noqa: BLE001 - enrichment is best effort
            last = exc
    if not quiet:
        print("  WARN  enrichment fetch failed: %s (%s)" % (url, last))
    return None


def norm_name(v):
    """Match a person across two feeds that spell them differently.

    TMR's depth chart says "Marcus Jones Jr.", ESPN's roster says "Marcus Jones
    Jr". Punctuation, accents, case and the generational suffix all have to come
    off before the two can be compared."""
    v = unicodedata.normalize("NFKD", str(v or ""))
    v = "".join(c for c in v if not unicodedata.combining(c))
    v = re.sub(r"[^a-z ]", "", v.lower())
    v = re.sub(r"\b(jr|sr|ii|iii|iv|v)\b", "", v)
    v = re.sub(r"\s+", " ", v).strip()
    # The league feed and our simulator say "LA Clippers", the odds board says
    # "Los Angeles Clippers". Unmatched, the club had no logo, form or projection.
    return "los angeles clippers" if v == "la clippers" else v


# ---------------------------------------------------------------- ESPN clubs

def scoreboard(sport, dates):
    """Every event ESPN is carrying across `dates` (YYYYMMDD or YYYYMMDD-YYYYMMDD).

    ESPN's scoreboard accepts a range in the query string and then answers it
    with an EMPTY event list. Measured 2026-09-16 on the NFL feed:
    ?dates=20260916-20260918 returns 0 events, ?dates=20260917 returns the one
    event that is actually there (DET @ BUF). A range therefore silently
    stripped every club id off the page, and with the id went the logos, the
    headshots, the season team stats and the whole comparison section. Ask a
    day at a time and merge, which is what the callers always meant.
    """
    a, _, b = dates.partition("-")
    if b and b != a:
        merged = {}
        try:
            d0 = datetime.datetime.strptime(a, "%Y%m%d").date()
            d1 = datetime.datetime.strptime(b, "%Y%m%d").date()
        except ValueError:
            return _scoreboard_day(sport, dates)
        # A guard, not a limit: no caller wants a year of scoreboards.
        if (d1 - d0).days > 14:
            d1 = d0 + datetime.timedelta(days=14)
        while d0 <= d1:
            merged.update(_scoreboard_day(sport, d0.strftime("%Y%m%d")))
            d0 += datetime.timedelta(days=1)
        return merged
    return _scoreboard_day(sport, a)


def _scoreboard_day(sport, dates):
    """Every event ESPN is carrying on one `dates` value."""
    path = ESPN_PATH.get(sport)
    if not path:
        return {}
    d = get((SITE_API % path) + "/scoreboard?limit=200&dates=" + dates, ttl=3600)
    out = {}
    for e in (d or {}).get("events") or []:
        comps = e.get("competitions") or []
        if not comps:
            continue
        c = comps[0]
        entry = {"venue": None, "city": None, "indoor": None, "network": None,
                 "date": e.get("date"), "teams": {}}
        v = c.get("venue") or {}
        entry["venue"] = v.get("fullName")
        addr = v.get("address") or {}
        entry["city"] = ", ".join([x for x in (addr.get("city"), addr.get("state")) if x]) or None
        entry["indoor"] = v.get("indoor")
        nets = []
        for b in c.get("broadcasts") or []:
            nets += [n for n in (b.get("names") or []) if n]
        entry["network"] = "/".join(dict.fromkeys(nets)) or None
        for comp in c.get("competitors") or []:
            t = comp.get("team") or {}
            rec = None
            for r in comp.get("records") or []:
                if (r.get("type") or r.get("name", "").lower()) in ("total", "overall"):
                    rec = r.get("summary")
                    break
            entry["teams"][norm_name(t.get("displayName"))] = {
                "espn_id": t.get("id"),
                "abbr": t.get("abbreviation"),
                "name": t.get("displayName"),
                "short": t.get("shortDisplayName"),
                "nickname": t.get("name"),
                "location": t.get("location"),
                "color": _hex(t.get("color")),
                "alt": _hex(t.get("alternateColor")),
                "logo": t.get("logo"),
                "record": rec,
                "home": comp.get("homeAway") == "home",
            }
        out[e.get("id")] = entry
        # keyed by both sides' names too, since the odds board and ESPN do not
        # share an event id and the pair is what the builder actually has.
        key = tuple(sorted(entry["teams"].keys()))
        out[key] = entry
    return out


def dedash(v):
    """Take dashes out of prose that arrives from a feed.

    Standing house rule: no dashes in anything TrustMyRecord publishes. The
    engine and the league feeds both write them, so the page cleans the sentence
    on the way in rather than shipping somebody else's punctuation."""
    if v is None:
        return None
    v = str(v)
    for a, b in ((" — ", ", "), (" – ", ", "), ("—", ", "), ("–", ", "),
                 (" - ", ", ")):
        v = v.replace(a, b)
    return v


def contrast_pair(a_primary, a_alt, h_primary, h_alt):
    """Two club colours that can actually be told apart on one page.

    New England and Seattle both list #002a5c as their primary, so a page keyed
    on primaries alone renders one colour twice and every comparison bar becomes
    unreadable. When the two are close, the away club falls back to its own
    alternate mark before anything generic is considered."""
    def dist(x, y):
        if not x or not y:
            return 999
        xr, xg, xb = int(x[1:3], 16), int(x[3:5], 16), int(x[5:7], 16)
        yr, yg, yb = int(y[1:3], 16), int(y[3:5], 16), int(y[5:7], 16)
        return abs(xr - yr) + abs(xg - yg) + abs(xb - yb)

    a, h = a_primary, h_primary
    if dist(a, h) < 90:
        if a_alt and dist(a_alt, h) >= 90:
            a = a_alt
        elif h_alt and dist(a, h_alt) >= 90:
            h = h_alt
    return a, h


def _hex(v):
    v = (v or "").strip().lstrip("#")
    if not re.fullmatch(r"[0-9a-fA-F]{6}", v or ""):
        return None
    # A club whose primary is effectively black or white cannot carry a page.
    r, g, b = int(v[0:2], 16), int(v[2:4], 16), int(v[4:6], 16)
    lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
    if lum < 12 or lum > 240:
        return None
    return "#" + v.lower()


def lift(hexv, floor=86):
    """Raise a club colour until an 8px bar of it is visible on the dark ramp.

    Seattle and New England both list #002a5c, which scores 36 against a #0C2138
    panel: the first render of the comparison bars looked like one club led every
    category, because the other club's bar was the same colour as the track.
    Rejecting a dark mark outright throws the club's identity away, so it is
    mixed toward white instead - still navy, still theirs, now legible. Every
    accent on these pages is drawn on a dark surface, so this applies to all of
    them."""
    if not hexv:
        return hexv
    r, g, b = int(hexv[1:3], 16), int(hexv[3:5], 16), int(hexv[5:7], 16)
    for _ in range(14):
        if 0.2126 * r + 0.7152 * g + 0.0722 * b >= floor:
            break
        r = min(255, int(r + (255 - r) * 0.16) + 6)
        g = min(255, int(g + (255 - g) * 0.16) + 6)
        b = min(255, int(b + (255 - b) * 0.16) + 6)
    return "#%02x%02x%02x" % (r, g, b)


# ---------------------------------------------------------------- ESPN stats

def feed_year(sport, season):
    """The year the league feed files a season under.

    SEASON_END_YEAR_20261222: callers hold the START year (2026 for 2026-27). The
    feed files NBA, NHL and college basketball seasons under the END year, so asking
    for 2026 printed last season's completed 82 games as if they were this one's."""
    return season + 1 if sport in ("nba", "nhl", "ncaab") else season


def season_label(sport, season):
    """"2026 season" for a one-year sport, "2026-27 season" for a winter one."""
    if sport in ("nba", "nhl", "ncaab"):
        return "%d-%02d season" % (season, (season + 1) % 100)
    return "%d season" % season


def team_stats(sport, espn_id, season):
    """A club's per-game rates for the current season, or the last completed one.

    Returns (stats, season_used, is_previous). The caller MUST print the season
    it was handed: in week one every one of these numbers is last year's, and a
    page that does not say so is publishing a stale season as if it were live."""
    league = CORE_LEAGUE.get(sport)
    if not league or not espn_id:
        return {}, None, False
    base = CORE_API % league
    for yr, prev in ((season, False), (season - 1, True)):
        d = get("%s/seasons/%d/types/2/teams/%s/statistics" % (base, feed_year(sport, yr), espn_id), ttl=21600)
        cats = ((d or {}).get("splits") or {}).get("categories") or []
        flat = {}
        for c in cats:
            for s in c.get("stats") or []:
                flat["%s.%s" % (c.get("name"), s.get("name"))] = s
        gp = flat.get("general.gamesPlayed") or {}
        if cats and float(gp.get("value") or 0) > 0:
            flat.update(_record_stats(base, feed_year(sport, yr), espn_id))
            return flat, yr, prev
    return {}, None, False


def _record_stats(base, season, espn_id):
    """Points for, points against and differential.

    The statistics endpoint carries only what a club DID, never what was done to
    it, so on its own it cannot answer the first question a handicapper asks. The
    record endpoint carries both sides, which is what makes an offence versus
    defence row possible at all."""
    d = get("%s/seasons/%d/types/2/teams/%s/record" % (base, season, espn_id), ttl=21600)
    out = {}
    for item in (d or {}).get("items") or []:
        if (item.get("name") or "").lower() not in ("overall", "total"):
            continue
        for st in item.get("stats") or []:
            out["record.%s" % st.get("name")] = st
        if item.get("summary"):
            out["record.summary"] = {"displayValue": item["summary"], "value": None}
        break
    return out


def athlete_stats(sport, athlete_id, season):
    league = CORE_LEAGUE.get(sport)
    if not league or not athlete_id:
        return {}, None, False
    base = CORE_API % league
    for yr, prev in ((season, False), (season - 1, True)):
        d = get("%s/seasons/%d/types/2/athletes/%s/statistics" % (base, yr, athlete_id), ttl=21600)
        cats = ((d or {}).get("splits") or {}).get("categories") or []
        flat = {}
        for c in cats:
            for s in c.get("stats") or []:
                flat["%s.%s" % (c.get("name"), s.get("name"))] = s
        gp = flat.get("general.gamesPlayed") or {}
        if cats and float(gp.get("value") or 0) > 0:
            return flat, yr, prev
    return {}, None, False


def stat(flat, key, default=None):
    s = (flat or {}).get(key) or {}
    return s.get("displayValue", default)


def statf(flat, key):
    s = (flat or {}).get(key) or {}
    try:
        return float(s.get("value"))
    except (TypeError, ValueError):
        return None


# ---------------------------------------------------------------- ESPN people

def roster(sport, espn_id):
    """{normalised name: athlete} for one club, carrying the league's headshot."""
    path = ESPN_PATH.get(sport)
    if not path or not espn_id:
        return {}
    d = get((SITE_API % path) + "/teams/%s/roster" % espn_id, ttl=21600)
    out = {}
    groups = (d or {}).get("athletes") or []
    items = []
    for g in groups:
        if isinstance(g, dict) and g.get("items") is not None:
            items += g.get("items") or []
        elif isinstance(g, dict):
            items.append(g)
    for a in items:
        name = a.get("fullName") or a.get("displayName")
        if not name:
            continue
        pos = (a.get("position") or {})
        out[norm_name(name)] = {
            "id": a.get("id"),
            "name": name,
            "short": a.get("shortName"),
            "pos": pos.get("abbreviation") or pos.get("name"),
            "jersey": a.get("jersey"),
            "headshot": ((a.get("headshot") or {}).get("href")),
            "height": a.get("displayHeight"),
            "weight": a.get("displayWeight"),
            "age": a.get("age"),
            "college": ((a.get("college") or {}).get("name")
                        if isinstance(a.get("college"), dict) else a.get("college")),
            "experience": ((a.get("experience") or {}).get("years")
                           if isinstance(a.get("experience"), dict) else None),
            "injuries": a.get("injuries") or [],
        }
    return out


def team_form(sport, espn_id, season, limit=5):
    """Real results, most recent first, from the league's own schedule feed.

    HUB_FORM_20260909. This is the shape the soccer room already uses and the
    reason its cards read as research: not "W10" as a word, but the actual last
    five games with who they were against and what the score was. Returns
    (pills, record, note) where pills is a list of dicts.

    Falls back to the previous season when the current one has not started, so a
    week one card still shows form instead of an empty strip."""
    league = ESPN_PATH.get(sport)
    if not league or not espn_id:
        # FORM_ARITY_20261222: this returned three values, so one club the league
        # feed could not match took the whole NBA hub down to the plain board.
        return [], None, None, {}
    for yr, prev in ((season, False), (season - 1, True)):
        d = get("%s/teams/%s/schedule?season=%d" % (SITE_API % league, espn_id, feed_year(sport, yr)), ttl=21600)
        out = []
        for ev in (d or {}).get("events") or []:
            comp = (ev.get("competitions") or [{}])[0]
            sides = comp.get("competitors") or []
            if len(sides) != 2:
                continue
            mine = next((c for c in sides if str((c.get("team") or {}).get("id")) == str(espn_id)), None)
            them = next((c for c in sides if c is not mine), None)
            if not mine or not them:
                continue
            my_score = ((mine.get("score") or {}).get("displayValue"))
            their_score = ((them.get("score") or {}).get("displayValue"))
            if my_score is None or their_score is None:
                continue          # not played yet
            if mine.get("winner") is True:
                res = "W"
            elif them.get("winner") is True:
                res = "L"
            else:
                res = "T"
            # A hockey loss past regulation is its own column in the standings.
            late = sport == "nhl" and ((comp.get("status") or {}).get("period") or 0) > 3
            out.append({"r": res, "otl": late and res == "L", "for": my_score, "against": their_score,
                        "opp": (them.get("team") or {}).get("abbreviation") or "",
                        "home": mine.get("homeAway") == "home",
                        "date": (ev.get("date") or "")[:10]})
        if out:
            out.reverse()
            recent = out[:limit]

            # SITUATIONAL_SPLITS_20260909. Counted from the same game log, so it
            # opens no new request. Real ATS is NOT here: the free schedule feed
            # carries no closing number, and a true record would mean a per-event
            # odds call for 17 games across 32 clubs, 544 a build. Left out
            # rather than approximated.
            def split(rows):
                ww = sum(1 for x in rows if x["r"] == "W")
                ll = sum(1 for x in rows if x["r"] == "L" and not x["otl"])
                if sport == "nhl":
                    return "%d-%d-%d" % (ww, ll, sum(1 for x in rows if x["otl"]))
                tt = sum(1 for x in rows if x["r"] == "T")
                return "%d-%d%s" % (ww, ll, ("-%d" % tt) if tt else "")

            def avg(rows, key):
                vals = []
                for x in rows:
                    try:
                        vals.append(float(str(x[key]).replace(",", "")))
                    except (TypeError, ValueError):
                        pass
                return round(sum(vals) / len(vals), 1) if vals else None

            rec = split(out)
            extra = {"home": split([x for x in out if x["home"]]),
                     "road": split([x for x in out if not x["home"]]),
                     "pf5": avg(recent, "for"), "pa5": avg(recent, "against"),
                     "games": len(out)}
            return recent, rec, season_label(sport, yr), extra
    return [], None, None, {}


def depth_starter(sport, espn_id, season, position="qb"):
    """The rank 1 athlete at a position, from the league's own depth chart.

    HUB_DEPTH_20260909. The unattended bake has no NFL_ADMIN_TOKEN, so it cannot
    read TrustMyRecord's depth chart, and the first keyless fallback picked the
    lowest jersey. That put Mac Jones on the 49ers card ahead of Brock Purdy and
    Tyler Huntley on the Ravens ahead of Lamar Jackson, which is a wrong fact
    published as a fact. ESPN publishes the real depth chart keylessly and ranks
    it, so rank 1 is the answer. Returns an athlete id, or None."""
    league = CORE_LEAGUE.get(sport)
    if not league or not espn_id:
        return None
    base = CORE_API % league
    for yr in (season, season - 1):
        d = get("%s/seasons/%d/teams/%s/depthcharts" % (base, yr, espn_id), ttl=21600)
        for item in (d or {}).get("items") or []:
            pos = (item.get("positions") or {}).get(position) or {}
            best = None
            for a in pos.get("athletes") or []:
                try:
                    rank = int(a.get("rank"))
                except (TypeError, ValueError):
                    continue
                if rank == 1:
                    best = a
                    break
            if best:
                m = re.search(r"/athletes/(\d+)", str((best.get("athlete") or {}).get("$ref") or ""))
                if m:
                    return m.group(1)
    return None


LEADER_CATEGORY = {"nhl": ("points", "PTS"), "nba": ("pointsPerGame", "PPG")}   # short: the phone cell clips a longer label


def team_leader(sport, espn_id, season):
    """The club's scoring leader THIS season, from the league's own leaders feed.

    HUB_FACES_LEADERS_20261112. NHL and NBA hub cards carried no player at all.
    The scoring leader is a fact the feed states outright (no depth chart guess,
    no projected starter), so it is safe to print. Current season only: last
    season's leader may have changed clubs. Returns (athlete id, value, unit)
    or None."""
    league = CORE_LEAGUE.get(sport)
    want = LEADER_CATEGORY.get(sport)
    if not league or not want or not espn_id or not season:
        return None
    d = get("%s/seasons/%d/types/2/teams/%s/leaders?limit=50" % (CORE_API % league, season, espn_id),
            ttl=21600)
    for cat in (d or {}).get("categories") or []:
        if cat.get("name") != want[0]:
            continue
        top = (cat.get("leaders") or [{}])[0]
        m = re.search(r"/athletes/(\d+)", str((top.get("athlete") or {}).get("$ref") or ""))
        val = top.get("displayValue")
        if m and val:
            return m.group(1), str(val), want[1]
    return None


def injuries(sport, espn_id):
    """Who is out or questionable, from the league's own roster feed.

    HUB_INJURIES_20260909. TrustMyRecord's injury table needs NFL_ADMIN_TOKEN,
    which the unattended bake does not carry. ESPN publishes the same thing on
    the roster, keylessly, so availability reaches the hub on every run. Ordered
    by how much the status matters, because a card has room for three names and
    they should be the three that move a line."""
    ORDER = {"out": 0, "injured reserve": 1, "doubtful": 2, "questionable": 3}
    out = []
    for person in (roster(sport, espn_id) or {}).values():
        for i in person.get("injuries") or []:
            status = (i.get("status") or "").strip()
            if not status:
                continue
            out.append({"name": person.get("name"), "pos": person.get("pos"),
                        "status": status, "rank": ORDER.get(status.lower(), 9)})
    out.sort(key=lambda x: (x["rank"], x["name"] or ""))
    return out


def initials(name):
    parts = [p for p in re.split(r"\s+", str(name or "").strip()) if p]
    if not parts:
        return "?"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[-1][0]).upper()


# ---------------------------------------------------------------- TMR model

SIM_API = TMR_API + "/nfl/public"


def sim_ref(event_id):
    """The simulator addresses a game by the base64 of the board's own event id.

    Derived rather than looked up, so a matchup page never has to pull the whole
    weekly schedule to find the reference for the one game it is about."""
    raw = str(event_id or "")
    if not raw:
        return None
    return base64.b64encode(raw.encode("ascii")).decode("ascii").rstrip("=")


_SIM_INDEX = {}


def sim_index(season):
    """Every fixture the simulator carries, keyed on the two clubs.

    SIM_JOIN_BY_PAIR_20260909. The reference was being derived as base64 of the
    ODDS BOARD's event id, which looked right and worked for three games. It is
    wrong: the simulator keeps its own ids, so 13 of 16 answered "That game
    could not be found" and the model quietly vanished from those cards. The
    clubs and the date are the only stable join between the two feeds."""
    if _SIM_INDEX:
        return _SIM_INDEX
    for week in range(1, 24):
        d = get("%s/schedule?season=%d&week=%d" % (SIM_API, season, week), ttl=21600)
        games = (d or {}).get("games") or []
        if not games:
            break
        for g in games:
            if not g.get("ref"):
                continue
            key = (norm_name(g.get("away")), norm_name(g.get("home")))
            _SIM_INDEX[key] = g["ref"]
    return _SIM_INDEX


def simulate_pair(away, home, season, sims=10000, seed=None, window=None):
    """The projection for a fixture, found by club rather than by id."""
    ref = sim_index(season).get((norm_name(away), norm_name(home)))
    if not ref:
        return None
    if seed is None:
        seed = int(hashlib.sha1(("%s|%s" % (away, home)).encode()).hexdigest()[:8], 16)
    q = "sims=%d&seed=%d" % (sims, seed)
    if window:
        q += "&window=%s" % window
    for attempt in range(3):
        d = get("%s/simulate/%s?%s" % (SIM_API, ref, q), ttl=21600)
        if d and (d.get("projection") or {}).get("score"):
            return d
        if attempt < 2:
            time.sleep(5)
    return None


_SIM_TEAMS = {}


def simulate_teams(sport, away, home, sims=10000):
    """TrustMyRecord's own NBA or NHL projection for a fixture, or None.

    HUB_MODEL_NBA_NHL_20261222. The same public simulator the visitor runs, asked
    by club, seeded off the fixture so a rebuild only moves when the inputs do.
    Returned in the shape the hub card reads."""
    if sport not in ("nba", "nhl"):
        return None
    base = "%s/%s/public" % (TMR_API, sport)
    if not _SIM_TEAMS.get(sport):
        d = get(base + "/teams", ttl=3600)
        _SIM_TEAMS[sport] = {norm_name(t.get("name")): t
                             for t in (d or {}).get("teams") or [] if t.get("ref")}
    refs = _SIM_TEAMS[sport]
    a, h = refs.get(norm_name(away)), refs.get(norm_name(home))
    if not a or not h:
        return None
    link = "/%s-simulator/?away=%s&home=%s" % (sport, a.get("slug"), h.get("slug"))
    a, h = a["ref"], h["ref"]
    seed = int(hashlib.sha1(("%s|%s" % (away, home)).encode()).hexdigest()[:8], 16) % 1000000000
    url = "%s/simulate?home=%s&away=%s&seed=%d&sims=%d" % (
        base, urllib.parse.quote(h, safe=""), urllib.parse.quote(a, safe=""), seed, sims)
    for attempt in range(3):
        p = (get(url, ttl=3600) or {}).get("projection") or {}
        sc, wp = p.get("projected_score") or {}, p.get("win_probability") or {}
        if None not in (sc.get("home"), sc.get("away"), wp.get("home"), wp.get("away")):
            fmt = "%.1f" if sport == "nba" else "%.2f"
            return {"link": link, "projection": {
                "score": {"away": fmt % float(sc["away"]), "home": fmt % float(sc["home"])},
                "win_probability": {"away": wp["away"], "home": wp["home"]},
                "projected_total": (p.get("total") or {}).get("mean")}}
        if attempt < 2:
            time.sleep(5)
    return None


def simulate(event_id, sims=10000, seed=None, window=None):
    """TrustMyRecord's own projection for this game, or None.

    A page is baked once and read for a week, so the run is SEEDED off the event
    id: the projection printed on the page is reproducible, and a rebuild does
    not silently move the projected score by a point because the sampler drew
    differently. Anyone can re-run it live on /nfl-simulator/."""
    ref = sim_ref(event_id)
    if not ref:
        return None
    if seed is None:
        seed = int(hashlib.sha1(str(event_id).encode()).hexdigest()[:8], 16)
    q = "sims=%d&seed=%d" % (sims, seed)
    if window:
        q += "&window=%s" % window
    url = "%s/simulate/%s?%s" % (SIM_API, ref, q)
    # The simulator runs on Render's free tier and answers 503 sim_busy when a
    # slate is being baked, which left the model on 3 of 16 cards. It is the
    # single most useful number on the page, so it is worth waiting for: three
    # attempts with a short backoff, then give up and render the card without it.
    for attempt in range(3):
        d = get(url, ttl=21600)
        if d and (d.get("projection") or {}).get("score"):
            return d
        if attempt < 2:
            time.sleep(6)
    return None


# ---------------------------------------------------------------- derived

def implied(price):
    """American price to implied probability. Arithmetic, not a model."""
    try:
        p = float(price)
    except (TypeError, ValueError):
        return None
    if p == 0:
        return None
    return (-p) / ((-p) + 100.0) if p < 0 else 100.0 / (p + 100.0)


def novig(a, b):
    """Two implied probabilities with the book's margin taken out of both."""
    if a is None or b is None:
        return None, None
    s = a + b
    if s <= 0:
        return None, None
    return a / s, b / s


def pct(v, digits=0):
    if v is None:
        return None
    return ("%." + str(digits) + "f%%") % (v * 100.0)
