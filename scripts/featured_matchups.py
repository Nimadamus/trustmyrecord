#!/usr/bin/env python3
"""FEATURED MATCHUPS: one registry, every surface baked from it.

FEATURED_SOURCE_OF_TRUTH_20260914.

Why this exists. On 2026-09-14 the NFL Featured Matchups menu still opened
49ers at Rams, a game played the previous Thursday. The site had THREE
independent places that each stored "the featured NFL article":

  1. /matchup-of-the-day/nfl/, rewritten by build_matchup_articles.py on every
     hourly Matchup of the Day bake from the newest NFL Game File in the
     database, with no notion of kickoff;
  2. /nfl-game-of-the-week/, a forwarder edited by hand;
  3. the sportsbook strip, a FEATURES list typed into sportsbook/index.html.

The handicapping hub card then copied whatever door 1 said. On 2026-09-11 at
21:21 PT every slot was hand pointed at Bills at Texans (42c5779a52); at
05:06 PT the next morning the MLB lane's bake rewrote door 1 back to the
49ers Game File (1d80343de8) and the hub followed it. Nobody did anything
wrong on the day; the design guaranteed drift.

The rule now:

  * data/featured-matchups.json is the ONLY place a featured article is named.
  * resolve() picks the active one: of the entries with status "active" whose
    kickoff plus grace_minutes is still in the future (and whose optional
    start_utc has arrived), the one with the EARLIEST kickoff. So a game is
    featured up to and through its own broadcast and retires on the clock, and
    the next designated game takes over by itself. A finished game can never be
    the current feature. If nothing qualifies, the LATEST published entry
    (newest kickoff) stays the feature until the next one is registered: a
    door always opens a real article, never a placeholder page (Nima,
    2026-09-15: "in a case there's no update we will always show the latest
    page").
  * Every surface is baked from resolve() here, and static/js/tmr-featured.js
    runs the SAME rule in the browser against the same JSON, so a page baked
    before kickoff still rolls over at the right minute without a rebuild.
  * tests/featured-matchups-sync-test.js fails if a surface disagrees with the
    registry, if the Python and JS resolvers ever disagree, or if a hand kept
    feature list reappears anywhere.

EVERY SPORT (extended 2026-09-14 the same day, after NCAAF and soccer were
found opening games played two days earlier): mlb, ncaaf, nfl, soccer and
tennis doors, /matchup-of-the-day/today/ (an all sports door) and the section's
lead card all follow the clock, each sport with its own grace_minutes.

How an article gets featured, with no second edit anywhere:
  * Database Game File: the Matchup of the Day bake registers it with its
    kickoff (upsert_game_files).
  * Hand built page (e.g. /nfl/<slug>/): the page carries
    <meta name="tmr-featured" content="nfl"> and <meta name="tmr-featured-kickoff">
    (plus headline, matchup, when, label, cta, logos). discover_pages() folds it
    in on every sync, and a sync runs on EVERY push to main inside the Static
    Asset Versions workflow (scripts/version_static_refs.py), on every Matchup of
    the Day bake, and on the sport hub cron. Running it locally just makes it
    immediate.
  * To pull a feature early, set its registry status to "withdrawn".

  python scripts/featured_matchups.py sync            write every surface
  python scripts/featured_matchups.py sync --check    exit 1 if any surface is stale
  python scripts/featured_matchups.py resolve nfl     print the active entry
"""

import datetime as dt
import hashlib
import html
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REGISTRY = os.path.join(ROOT, "data", "featured-matchups.json")
SITE = "https://trustmyrecord.com"
RUNTIME_JS = "static/js/tmr-featured.js"
DEFAULT_GRACE_MINUTES = 210
# A game whose status the schedule rotation has marked with one of these is over
# for featuring purposes, whatever the clock says (NFL_SCHEDULE_ROTATION_20260915).
ENDED_STATES = ("final", "postponed", "canceled")


# ------------------------------------------------------------------ registry

def load(path=None):
    """The registry, or None when the file does not exist (a sandbox tree).

    A file that exists but does not parse is fatal: silently treating a broken
    registry as "nothing featured" would blank every surface on the site."""
    path = path or REGISTRY
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as fh:
        reg = json.load(fh)
    if not isinstance(reg.get("sports"), dict):
        raise ValueError("%s has no sports object" % path)
    return reg


def save(reg, path=None):
    path = path or REGISTRY
    text = json.dumps(reg, indent=2, ensure_ascii=False) + "\n"
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)


def managed_sports(reg):
    return sorted((reg or {}).get("sports", {}).keys())


def parse_utc(value):
    if not value or not isinstance(value, str):
        return None
    try:
        t = dt.datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    if t.tzinfo is None:
        return None
    return t.astimezone(dt.timezone.utc)


# Written Matchup of the Day articles, as opposed to schedule rotation pages.
EDITORIAL_SOURCES = ("game-file", "page")


def now_utc():
    return dt.datetime.now(dt.timezone.utc)


def resolve(reg, sport, now=None):
    """The featured entry for `sport`: the live one, else the latest published
    one, else None (only when the sport has no entry at all). Mirrors resolve()
    in static/js/tmr-featured.js line for line; the sync test holds them equal.

    A sport with "selection": "schedule" resolves only the entries the schedule
    rotation wrote (nfl_featured_rotation.py for the NFL, sports_featured_rotation.py
    for every other sport). A sport with "selection": "editorial" resolves only
    the written Matchup of the Day articles (source game-file or page), so a
    schedule rotation can never put an auto page behind that sport's door. An
    entry whose game_state is final, postponed or canceled is never live, so
    game status retires a game and the clock is only a safety cap."""
    now = now or now_utc()
    if sport == "*":
        return resolve_any(reg, now)[1]
    return resolve_live(reg, sport, now) or resolve_latest(reg, sport, now)


def resolve_latest(reg, sport, now=None):
    """The active entry with the newest kickoff that has already started its
    window (start_utc reached). The fallback feature when nothing is live."""
    now = now or now_utc()
    s = (reg or {}).get("sports", {}).get(sport)
    if not s:
        return None
    scheduled = s.get("selection") == "schedule"
    editorial = s.get("selection") == "editorial"
    best, best_k = None, None
    for f in s.get("features") or []:
        if not isinstance(f, dict) or (f.get("status") or "active") != "active":
            continue
        if not f.get("href"):
            continue
        if scheduled and f.get("source") != "rotation":
            continue
        if editorial and f.get("source") not in EDITORIAL_SOURCES:
            continue
        if f.get("game_state") in ("postponed", "canceled"):
            continue
        k = parse_utc(f.get("kickoff_utc"))
        if k is None:
            continue
        if f.get("start_utc"):
            st = parse_utc(f.get("start_utc"))
            if st is None or now < st:
                continue
        if best is None or k > best_k:
            best, best_k = f, k
    return best


def resolve_live(reg, sport, now=None):
    """The live featured entry for `sport` (earliest kickoff not yet past its
    grace), or None."""
    now = now or now_utc()
    s = (reg or {}).get("sports", {}).get(sport)
    if not s:
        return None
    grace = dt.timedelta(minutes=grace_minutes(reg, sport))
    scheduled = s.get("selection") == "schedule"
    editorial = s.get("selection") == "editorial"
    best, best_k = None, None
    for f in s.get("features") or []:
        if not isinstance(f, dict) or (f.get("status") or "active") != "active":
            continue
        if not f.get("href"):
            continue
        if scheduled and f.get("source") != "rotation":
            continue
        if editorial and f.get("source") not in EDITORIAL_SOURCES:
            continue
        if f.get("game_state") in ENDED_STATES:
            continue
        k = parse_utc(f.get("kickoff_utc"))
        if k is None:
            continue
        if f.get("start_utc"):
            st = parse_utc(f.get("start_utc"))
            if st is None or now < st:
                continue
        if now >= k + grace:
            continue
        if best is None or k < best_k:
            best, best_k = f, k
    return best


def grace_minutes(reg, sport):
    """How long after kickoff a game stays featured. Per sport when the sport
    sets it (a tennis match runs longer than a soccer match), else the registry
    default."""
    s = (reg or {}).get("sports", {}).get(sport) or {}
    if s.get("grace_minutes") is not None:
        return float(s["grace_minutes"])
    return float((reg or {}).get("grace_minutes", DEFAULT_GRACE_MINUTES))


def resolve_any(reg, now=None):
    """(sport, entry) with the earliest live kickoff across every sport, for the
    all sports surfaces (/matchup-of-the-day/today/ and the section's lead card)."""
    now = now or now_utc()
    best = (None, None)
    for sport in managed_sports(reg):
        f = resolve_live(reg, sport, now)
        if f and (best[1] is None or parse_utc(f["kickoff_utc"]) < parse_utc(best[1]["kickoff_utc"])):
            best = (sport, f)
    if best[1] is None:
        for sport in managed_sports(reg):
            f = resolve_latest(reg, sport, now)
            if f and (best[1] is None or parse_utc(f["kickoff_utc"]) > parse_utc(best[1]["kickoff_utc"])):
                best = (sport, f)
    return best


def expires_at(reg, sport, feature):
    k = parse_utc((feature or {}).get("kickoff_utc"))
    if k is None:
        return ""
    return (k + dt.timedelta(minutes=grace_minutes(reg, sport))).strftime("%Y-%m-%dT%H:%M:%SZ")


# --------------------------------------------------------------- page discovery

META = re.compile(r'<meta\s+name="(tmr-featured(?:-[a-z-]+)?)"\s+content="([^"]*)"\s*/?>', re.I)
DISCOVERY_SKIP = {".git", "node_modules", "static", "tests", "scripts", "data", "matchup-of-the-day"}


def discover_pages(reg, root=ROOT):
    """A hand built feature page registers ITSELF. It carries

        <meta name="tmr-featured" content="nfl">
        <meta name="tmr-featured-kickoff" content="2026-09-15T00:15:00Z">
        <meta name="tmr-featured-headline" content="...">   (plus optional
        -matchup, -when, -label, -cta, -away-logo, -home-logo)

    and every sync folds it into the registry keyed by its URL, so publishing the
    page IS designating it; nobody has to remember a second edit. Database Game
    Files are registered by the bake instead (upsert_game_files). Returns True
    when the registry changed."""
    if not reg:
        return False
    changed = False
    for dirpath, dirnames, filenames in os.walk(root):
        rel_dir = os.path.relpath(dirpath, root).replace(os.sep, "/")
        if rel_dir == ".":
            dirnames[:] = [d for d in dirnames if d not in DISCOVERY_SKIP]
        if "index.html" not in filenames:
            continue
        path = os.path.join(dirpath, "index.html")
        with open(path, encoding="utf-8", errors="replace") as fh:
            head = fh.read(20000)
        if 'name="tmr-featured"' not in head:
            continue
        meta = {k.lower(): html.unescape(v) for k, v in META.findall(head)}
        sport = meta.get("tmr-featured", "").strip().lower()
        s = reg["sports"].get(sport)
        if not s:
            raise ValueError("%s declares tmr-featured=%r, which is not a sport in the registry" % (path, sport))
        k = parse_utc(meta.get("tmr-featured-kickoff"))
        if k is None:
            raise ValueError("%s declares tmr-featured but has no valid tmr-featured-kickoff (UTC, with Z)" % path)
        href = "/" + rel_dir.strip("/") + "/"
        entry = {
            "id": "page:" + href, "source": "page", "status": "active", "href": href,
            "headline": meta.get("tmr-featured-headline") or meta.get("tmr-featured-matchup") or href,
            "matchup": meta.get("tmr-featured-matchup", ""),
            "when": meta.get("tmr-featured-when", ""),
            "label": meta.get("tmr-featured-label") or "%s Featured Matchup" % s.get("label", sport.upper()),
            "cta": meta.get("tmr-featured-cta") or "Read the full breakdown",
            "away_logo": meta.get("tmr-featured-away-logo", ""),
            "home_logo": meta.get("tmr-featured-home-logo", ""),
            "kickoff_utc": k.strftime("%Y-%m-%dT%H:%M:%SZ"),
        }
        features = s.setdefault("features", [])
        current = next((f for f in features if f.get("href") == href), None)
        if current is None:
            features.append(entry)
            changed = True
            continue
        for key, value in entry.items():
            if key == "status":
                continue      # a withdrawal made in the registry survives
            if current.get(key) != value:
                current[key] = value
                changed = True
    return changed


def upsert_game_files(reg, articles):
    """Register every published, featured database Game File of a managed sport.

    Returns True when the registry changed. Existing entries keep their status,
    so an editor can withdraw a Game File from the feature without the next bake
    putting it back."""
    if not reg:
        return False
    changed = False
    for a in articles or []:
        sport = a.get("sport")
        s = reg["sports"].get(sport)
        # Every published Game File of the sport, not only the day's cover: the
        # door used to open whichever was newest, so an extra piece on a busy day
        # has to stay eligible. The clock decides between them.
        if not s or not a.get("angle_key"):
            continue
        if (a.get("status") or "published") not in ("published", "updated"):
            continue
        k = parse_utc(a.get("game_time_utc"))
        if k is None:
            continue
        href = "/%s/%s/" % ("matchup-of-the-day", a["slug"])
        entry = {
            "id": "game-file-%s" % a.get("id"),
            "source": "game-file",
            "status": "active",
            "href": href,
            "headline": a.get("h1") or "%s vs. %s" % (a.get("away_team"), a.get("home_team")),
            "matchup": "%s vs. %s" % (a.get("away_team"), a.get("home_team")),
            "when": "",
            "label": "%s Matchup of the Day" % s.get("label", sport.upper()),
            "cta": "Read the full breakdown",
            "away_logo": "",
            "home_logo": "",
            "kickoff_utc": k.strftime("%Y-%m-%dT%H:%M:%SZ"),
        }
        features = s.setdefault("features", [])
        current = next((f for f in features if f.get("id") == entry["id"]), None)
        if current is None:
            features.append(entry)
            changed = True
            continue
        for key in ("href", "headline", "matchup", "kickoff_utc"):
            if current.get(key) != entry[key]:
                current[key] = entry[key]
                changed = True
    return changed


# ----------------------------------------------------------------- rendering

def esc(value):
    return html.escape("" if value is None else str(value), quote=True)


def runtime_src(root=ROOT):
    """/static/js/tmr-featured.js pinned to its content hash, computed exactly as
    scripts/version_static_refs.py does, so the asset workflow never re-pins it."""
    path = os.path.join(root, RUNTIME_JS)
    try:
        with open(path, "rb") as fh:
            tag = hashlib.sha256(fh.read()).hexdigest()[:12]
        return "/%s?v=%s" % (RUNTIME_JS, tag)
    except OSError:
        return "/" + RUNTIME_JS


DOOR_TEMPLATE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="index, follow">
<!-- FEATURED_SOURCE_OF_TRUTH_20260914. Baked by scripts/featured_matchups.py
     from data/featured-matchups.json. Do not edit by hand: the next bake
     overwrites it, and tmr-featured.js re-resolves the registry on load. -->
<title>{title}</title>
<meta name="description" content="{description}">
<link rel="canonical" href="{canonical}">
{refresh}<link rel="icon" type="image/svg+xml" href="/static/favicon.svg">
<style>
  html,body{{margin:0;background:#070910;color:#CBD5E1;
    font:500 15px/1.6 Inter,system-ui,-apple-system,'Segoe UI',sans-serif}}
  .t{{max-width:34rem;margin:0 auto;padding:22vh 24px 0}}
  .t p{{color:#8A97A8;margin:0 0 14px;font-size:12px;font-weight:800;
    letter-spacing:.16em;text-transform:uppercase}}
  .t a{{color:#F7F9FC;font-size:1.4rem;font-weight:800;line-height:1.25;
    letter-spacing:-.02em;text-decoration:none;border-bottom:2px solid #35E0CB}}
  .t small{{display:block;margin-top:18px;color:#8A97A8;font-size:.9rem}}
</style>
</head>
<body>
<main class="t" data-tmr-featured-door="{sport}" data-baked-href="{baked}" data-baked-kickoff="{kickoff}" data-grace="{grace}" data-hub="{hub}">
  <p>{eyebrow}</p>
  <a href="{target}">{headline}</a>{note}
</main>
<script src="{runtime}"></script>
<script>window.TMRFeatured&&TMRFeatured.door(document.querySelector('[data-tmr-featured-door]'));</script>
</body>
</html>
"""


def door_html(reg, sport, door, feature, root=ROOT, feature_sport=None):
    """A stable door. sport "*" is an all sports door: it opens whichever game
    in any sport is next up, and links the Matchup of the Day section when
    nothing is."""
    if sport == "*":
        s = {"label": "Matchup of the Day", "hub": door.get("hub") or "/matchup-of-the-day/"}
        grace = grace_minutes(reg, feature_sport) if feature_sport else DEFAULT_GRACE_MINUTES
    else:
        s = reg["sports"][sport]
        grace = grace_minutes(reg, sport)
    hub = door.get("hub") or s.get("hub") or "/"
    if feature:
        return DOOR_TEMPLATE.format(
            title=esc("%s: %s | TrustMyRecord" % (door["eyebrow"], feature.get("matchup") or feature.get("headline"))),
            description=esc("%s: %s. Opening the full analysis." % (door["eyebrow"], feature.get("matchup") or feature.get("headline"))),
            canonical=esc(SITE + feature["href"]),
            target=esc(feature["href"]),
            kickoff=esc(feature.get("kickoff_utc") or ""),
            hub=esc(hub), sport=esc(sport), eyebrow=esc(door["eyebrow"]),
            headline=esc(feature.get("headline") or feature.get("matchup")),
            note="", runtime=esc(runtime_src(root)), baked=esc(feature["href"]), grace=int(grace),
            refresh='<noscript><meta http-equiv="refresh" content="0; url=%s"></noscript>\n'
                    % esc(feature["href"]))
    # A sport with no article at all: no placeholder page, forward straight to
    # the hub (canonical and refresh agree, as seo-indexability requires).
    return DOOR_TEMPLATE.format(
        title=esc("%s | TrustMyRecord" % door["eyebrow"]),
        description=esc(door["eyebrow"]),
        canonical=esc(SITE + hub), target=esc(hub), kickoff="", hub=esc(hub),
        sport=esc(sport), eyebrow=esc(door["eyebrow"]), headline=esc(door["eyebrow"]),
        note="", runtime=esc(runtime_src(root)), baked=esc(hub), grace=int(grace),
        refresh='<meta http-equiv="refresh" content="0; url=%s">\n' % esc(hub))


CARD_CSS = (
    ".mm-gotw[hidden]{display:none!important}"
    ".mm-gotw-card{display:block;text-decoration:none;color:inherit;padding:18px 20px;"
    "border-radius:16px;background:linear-gradient(120deg,rgba(255,201,60,.13),"
    "rgba(0,53,148,.16) 58%,rgba(170,0,0,.15));border:1px solid rgba(255,201,60,.4)}"
    ".mm-gotw-card:hover{border-color:#FFC93C}"
    ".mm-gotw-tag{display:inline-block;font:800 .68rem/1 'Barlow Condensed',Inter,sans-serif;"
    "letter-spacing:.18em;text-transform:uppercase;color:#04101c;background:#FFC93C;"
    "padding:6px 10px;border-radius:5px}"
    ".mm-gotw-teams{display:block;margin:13px 0 9px}"
    ".mm-gotw-teams b{font:900 1.25rem/1.15 'Barlow Condensed',Inter,sans-serif;"
    "text-transform:uppercase}"
    ".mm-gotw-when{display:block;color:#93a4bb;font-size:.9rem;margin:-4px 0 8px}"
    ".mm-gotw-when:empty{display:none}"
    ".mm-gotw-cta{display:inline-block;margin-top:4px;font-weight:800;color:#FFC93C;font-size:.9rem}"
    ".mm-gotw-archive{margin:10px 2px 0;font-size:.84rem;line-height:1.7;color:#93a4bb}"
    ".mm-gotw-archive span{font-weight:800;color:#cbd5e1;margin-right:6px}"
    ".mm-gotw-archive a{color:#9fc6ff!important;text-decoration:none}"
    ".mm-gotw-archive a:hover{text-decoration:underline}")


def card_html(reg, sport, feature, root=ROOT, now=None):
    """The hub card, wrapped in MK markers so sync can refresh it between hub
    rebakes. Rendered hidden when nothing is featured, so the browser can still
    fill it if the registry moves on before the next bake."""
    f = feature or {}
    hidden = "" if feature else " hidden"
    when = " · ".join(x for x in (f.get("matchup"), f.get("when")) if x)
    return (
        '        <!--MK:featured-card-%s-->\n'
        '        <section class="mm-sec mm-gotw" data-tmr-featured="%s" data-tmr-featured-role="card"%s>\n'
        '            <a class="mm-gotw-card" data-feat-link href="%s">\n'
        '                <span class="mm-gotw-tag" data-feat="label">%s</span>\n'
        '                <span class="mm-gotw-teams"><b data-feat="headline">%s</b></span>\n'
        '                <span class="mm-gotw-when" data-feat="matchup_when">%s</span>\n'
        '                <span class="mm-gotw-cta"><span data-feat="cta">%s</span> &rsaquo;</span>\n'
        '            </a>\n'
        '        </section>\n'
        '%s'
        '        <style>%s</style>\n'
        '        <script src="%s" defer></script>\n'
        '        <!--/MK:featured-card-%s-->\n'
    ) % (esc(sport), esc(sport), hidden,
         esc(f.get("href") or reg["sports"][sport].get("hub") or "/"),
         esc(f.get("label") or "%s Featured Matchup" % reg["sports"][sport].get("label", "")),
         esc(f.get("headline") or ""), esc(when),
         esc(f.get("cta") or "Read the full breakdown"),
         archive_html(reg, sport, now) if reg["sports"][sport].get("archive") else "", CARD_CSS, esc(runtime_src(root)), esc(sport))


def motd_card_html(feature, root=ROOT):
    """The lead card of /matchup-of-the-day/. MOTD_NEVER_BLANK_20261225.

    The section used to show only a daily Game File and hid it when that game
    ended, so a day without a new Game File left the section empty. It now shows
    the next featured game of any sport, and the browser re-resolves it from the
    same registry, so a finished game is replaced instead of hidden."""
    f = feature or {}
    when = " \u00b7 ".join(x for x in (f.get("matchup"), f.get("when")) if x)

    def logo(key):
        src = f.get(key)
        return '<img data-feat-img="%s" src="%s" alt="" width="44" height="44"%s>' % (
            key, esc(src or ""), "" if src else " hidden")
    return (
        '<article class="gf-card gf-card--lead" data-tmr-featured="*" data-tmr-featured-role="lead">'
        '<p class="gf-card-kicker" data-feat="label">%s</p>'
        '<div class="gf-card-logos">%s%s</div>'
        '<h3><a data-feat-link href="%s"><span data-feat="headline">%s</span></a></h3>'
        '<p class="gf-card-meta"><span data-feat="matchup_when">%s</span></p></article>'
        '<script src="%s" defer></script>'
    ) % (esc(f.get("label") or ""), logo("away_logo"), logo("home_logo"),
         esc(f.get("href") or "/handicapping/"), esc(f.get("headline") or ""),
         esc(when), esc(runtime_src(root)))


def archive_html(reg, sport, now=None, limit=12):
    """Every finished feature of the sport, newest first. A featured article
    leaves the card when its game ends; this list keeps it one click from its
    hub for good, so a retired feature never becomes an orphan page."""
    now = now or now_utc()
    s = reg["sports"][sport]
    grace = dt.timedelta(minutes=float(reg.get("grace_minutes", DEFAULT_GRACE_MINUTES)))
    past = []
    for f in s.get("features") or []:
        k = parse_utc(f.get("kickoff_utc"))
        if (f.get("href") and k is not None and now >= k + grace
                and f is not resolve(reg, sport, now)
                and (f.get("status") or "active") != "withdrawn"):
            past.append((k, f))
    past.sort(key=lambda kf: kf[0], reverse=True)
    # A rotation entry and the hand built page it links share one href.
    current = resolve(reg, sport, now)
    seen = {current.get("href")} if current else set()
    unique = []
    for k, f in past:
        if f["href"] in seen or f.get("game_state") in ("postponed", "canceled"):
            continue
        seen.add(f["href"])
        unique.append((k, f))
    past = unique
    if not past:
        return ""
    links = " &middot; ".join('<a href="%s">%s</a>' % (esc(f["href"]), esc(f.get("headline") or f.get("matchup")))
                              for _, f in past[:limit])
    return ('        <p class="mm-gotw-archive"><span>Earlier %s features</span> %s</p>\n'
            % (esc(s.get("label", sport.upper())), links))


def strip_html(reg, sport, feature, root=ROOT):
    """The sportsbook strip body. The strip's CSS stays in sportsbook/index.html."""
    f = feature or {}
    hidden = "" if feature else " hidden"
    return (
        '\n        <a class="sb-gotw" id="sbFeatureStrip" data-tmr-featured="%s" data-tmr-featured-role="strip" data-feat-link href="%s"%s>\n'
        '            <span class="sb-gotw-tag" data-feat="label">%s</span>\n'
        '            <span class="sb-gotw-main">\n'
        '                <img data-feat-img="away_logo" src="%s" alt="" width="32" height="32" loading="lazy">\n'
        '                <b data-feat="matchup">%s</b>\n'
        '                <img data-feat-img="home_logo" src="%s" alt="" width="32" height="32" loading="lazy">\n'
        '                <em data-feat="when">%s</em>\n'
        '            </span>\n'
        '            <span class="sb-gotw-cta"><span data-feat="cta">%s</span> <i class="fas fa-arrow-right" aria-hidden="true"></i></span>\n'
        '        </a>\n'
        '        <script src="%s" defer></script>\n        '
    ) % (esc(sport), esc(f.get("href") or reg["sports"][sport].get("hub") or "/"), hidden,
         esc(f.get("label") or ""), esc(f.get("away_logo") or ""), esc(f.get("matchup") or ""),
         esc(f.get("home_logo") or ""), esc(f.get("when") or ""),
         esc(f.get("cta") or "Read the full breakdown"), esc(runtime_src(root)))


def _replace_marker(text, key, payload, path):
    pattern = re.compile(r"(<!--MK:%s-->)(.*?)(<!--/MK:%s-->)" % (re.escape(key), re.escape(key)), re.S)
    if not pattern.search(text):
        raise RuntimeError("marker MK:%s not found in %s" % (key, path))
    return pattern.sub(lambda m: m.group(1) + payload + m.group(3), text, count=1)


LEGACY_CARD = re.compile(r'        <section class="mm-sec mm-gotw">.*?</section>\n        <style>[^<]*</style>\n', re.S)
CARD_BLOCK = re.compile(r"        <!--MK:featured-card-(\w+)-->\n.*?<!--/MK:featured-card-\1-->\n", re.S)


def _asset(root, src):
    try:
        with open(os.path.join(root, "static", "ds-assets.json"), encoding="utf-8") as fh:
            manifest = json.load(fh)
    except (OSError, ValueError):
        manifest = {}
    return manifest.get(src) or ("/" + src)


def _child_pages(root, index):
    """Permanent pages already published under this section. The section URL
    itself is not one of them."""
    base = os.path.join(root, os.path.dirname(index["file"]))
    prefix = index["url"].rstrip("/") + "/"
    found = []
    if not os.path.isdir(base):
        return found
    for name in sorted(os.listdir(base)):
        page = os.path.join(base, name, "index.html")
        if not os.path.isfile(page):
            continue
        try:
            with open(page, encoding="utf-8") as fh:
                text = fh.read(4000)
        except OSError:
            continue
        title = re.search(r"<title>([^<]*)</title>", text)
        label = html.unescape(title.group(1)).split(" | ")[0].strip() if title else name
        found.append((prefix + name + "/", label))
    return found


def section_html(reg, sport, index, feature, root, now):
    """A stable section. The URL, title, h1 and canonical never become the
    matchup. The matchup is a link to its own permanent page."""
    url = index["url"]
    title = index.get("title") or index.get("h1") or "Featured"
    h1 = index.get("h1") or title
    lede = index.get("lede") or ""
    feature = feature or {}
    href = feature.get("href") or reg["sports"][sport].get("hub") or "/"
    headline = feature.get("headline") or feature.get("matchup") or "Open the current matchup"
    when = " · ".join(x for x in (feature.get("matchup"), feature.get("when")) if x)
    seen = {url, href}
    links = []
    for child_href, label in _child_pages(root, index):
        if child_href in seen:
            continue
        seen.add(child_href)
        links.append((child_href, label))
    archive = archive_html(reg, sport, now)
    # archive_html returns a hub paragraph. Pull its anchors into this page.
    for match in re.finditer(r'<a href="([^"]+)">([^<]+)</a>', archive):
        if match.group(1) in seen:
            continue
        seen.add(match.group(1))
        links.append((match.group(1), html.unescape(match.group(2))))
    earlier = "".join('<li><a href="%s">%s</a></li>' % (esc(link), esc(label)) for link, label in links)
    earlier_block = "<h2>Earlier games</h2><ul>%s</ul>" % earlier if earlier else ""
    css = _asset(root, "static/css/tmr-ds.css")
    header = _asset(root, "static/css/tmr-ds-header.css")
    nav = _asset(root, "static/js/tmr-ds-nav.js")
    runtime = runtime_src(root)
    return """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>%s | TrustMyRecord</title>
<meta name="description" content="%s">
<meta name="robots" content="index, follow">
<link rel="canonical" href="%s">
<meta property="og:title" content="%s">
<meta property="og:url" content="%s">
<link rel="icon" type="image/png" href="/static/favicon.png">
<link rel="stylesheet" href="%s">
<link rel="stylesheet" href="/static/css/tmr-navbar.css">
<link rel="stylesheet" href="%s">
<style>
  body{margin:0;background:#070910;color:#e8eef7}
  main{max-width:40rem;margin:0 auto;padding:48px 24px 72px}
  h1{font:800 2.2rem/1.15 Inter,system-ui,sans-serif;letter-spacing:-.02em;margin:0 0 12px}
  p{font:500 1.05rem/1.6 Inter,system-ui,sans-serif;color:#c8d6e6}
  .now{display:block;margin:22px 0;padding:18px 20px;border-radius:16px;text-decoration:none;color:inherit;border:1px solid rgba(255,201,60,.4);background:linear-gradient(120deg,rgba(255,201,60,.13),rgba(0,53,148,.16))}
  .now b{display:block;font:800 1.25rem/1.25 Inter,system-ui,sans-serif}
  .now span{display:block;margin-top:6px;color:#93a4bb}
  h2{font:800 1rem/1.3 Inter,system-ui,sans-serif;margin:28px 0 8px}
  ul{padding:0;list-style:none}
  li{margin:8px 0}
  a{color:#9fc6ff}
  /* SITEWIDE_APLUS_20261113: section door in the site look */
  main{max-width:60rem}
  .now{position:relative;padding:22px 24px;border-radius:18px;box-shadow:0 18px 44px rgba(0,0,0,.35);transition:transform .2s,border-color .2s}
  .now:hover{transform:translateY(-2px);border-color:rgba(255,201,60,.75)}
  .now b{font:italic 800 1.4rem/1.2 Montserrat,Inter,system-ui,sans-serif;letter-spacing:-.01em}
  ul{display:grid;grid-template-columns:repeat(auto-fill,minmax(17rem,1fr));gap:10px}
  li{margin:0}
  li a{display:block;height:100%%;box-sizing:border-box;padding:14px 16px;border-radius:14px;border:1px solid rgba(120,170,255,.2);background:linear-gradient(180deg,rgba(18,36,72,.72),rgba(8,18,40,.82));color:#dbe6f7;text-decoration:none;font:600 .95rem/1.4 Inter,system-ui,sans-serif;transition:border-color .15s}
  li a:hover{border-color:#2fb4ff;color:#fff}
</style>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Barlow+Condensed:wght@700;800&family=Montserrat:ital,wght@0,700;0,800;1,800&display=swap">
<link rel="stylesheet" href="/static/css/tmr-aplus.css?v=20261113">
<script defer src="/static/js/tmr-aplus.js?v=20261113"></script>
</head>
<body class="tmr-ds-shell tmr-aplus" data-aplus="picks">
<main>
<h1>%s</h1>
<p>%s</p>
<section data-tmr-featured="%s" data-tmr-featured-role="card">
  <a class="now" data-feat-link href="%s">
    <b data-feat="headline">%s</b>
    <span data-feat="matchup_when">%s</span>
  </a>
</section>
%s
</main>
<script src="/static/js/config.js"></script>
<script src="%s"></script>
<script src="%s" defer></script>
</body>
</html>
""" % (
        esc(title), esc(lede), esc(SITE + url), esc(title), esc(SITE + url),
        esc(css), esc(header), esc(h1), esc(lede), esc(sport), esc(href),
        esc(headline), esc(when), earlier_block, esc(nav), esc(runtime))


def render_surfaces(reg, now=None, root=ROOT, read=None):
    """Every featured surface as (absolute path, new text). Pure: writes nothing.

    `read(path)` returns the current text of a file that is patched in place
    (hub, sportsbook); doors are whole files and are always regenerated."""
    if not reg:
        return []
    read = read or (lambda p: open(p, encoding="utf-8").read())
    writes = []
    for sport in managed_sports(reg):
        s = reg["sports"][sport]
        feature = resolve(reg, sport, now)
        for door in s.get("doors") or []:
            writes.append((os.path.join(root, door["file"]), door_html(reg, sport, door, feature, root)))
        for index in s.get("indexes") or []:
            section = section_html(reg, sport, index, feature, root, now)
            # Asset pinning regenerates this page after the global theme pass.
            if index["file"] == "nfl-game-of-the-week/index.html":
                if __package__:
                    from .inject_theme_boot import snippet
                else:
                    from inject_theme_boot import snippet
                charset = '<meta charset="UTF-8">'
                section = section.replace(charset, charset + snippet(index["file"], section).rstrip(), 1)
            writes.append((os.path.join(root, index["file"]), section))
        # A hub that has no card slot yet (never baked with one) is left alone.
        hub_file = s.get("hub_file")
        if hub_file and os.path.exists(os.path.join(root, hub_file)):
            path = os.path.join(root, hub_file)
            text = read(path)
            card = card_html(reg, sport, feature, root, now)
            m = CARD_BLOCK.search(text)
            if m and m.group(1) == sport:
                writes.append((path, text[:m.start()] + card + text[m.end():]))
            else:
                # A hub baked before this system carries the old unmarked card,
                # which copied the door. Swap it for the marked one in place.
                legacy = LEGACY_CARD.search(text)
                if legacy:
                    writes.append((path, text[:legacy.start()] + card + text[legacy.end():]))
        for strip in s.get("strips") or []:
            path = os.path.join(root, strip["file"])
            if os.path.exists(path):
                writes.append((path, _replace_marker(read(path), strip["marker"],
                                                     strip_html(reg, sport, feature, root), path)))
    any_sport, any_feature = resolve_any(reg, now)
    for door in reg.get("all_doors") or []:
        writes.append((os.path.join(root, door["file"]),
                       door_html(reg, "*", door, any_feature, root, feature_sport=any_sport)))
    return writes


def write_preserving_newlines(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    newline = "\n"
    if os.path.exists(path):
        with open(path, "rb") as fh:
            existing = fh.read()
        crlf = existing.count(b"\r\n")
        if crlf > existing.count(b"\n") - crlf:
            newline = "\r\n"
    with open(path, "w", encoding="utf-8", newline=newline) as fh:
        fh.write(text)


def _normalise(text):
    return text.replace("\r\n", "\n")


MENU_SPORT = {"nfl-gotw": "nfl", "nfl": "nfl", "ncaaf": "ncaaf", "mlb": "mlb",
              "tennis": "tennis", "soccer": "soccer", "nhl": "nhl"}
FMENU = re.compile(r"/\*FMENU (\S+)\*/\s*\[\s*(['\"])([^'\"]+)\2")


def _menu_targets(reg):
    urls = set()
    for spec in (reg.get("sports") or {}).values():
        if spec.get("hub"):
            urls.add(spec["hub"])
        for door in spec.get("doors") or []:
            if door.get("url"):
                urls.add(door["url"])
        for index in spec.get("indexes") or []:
            if index.get("url"):
                urls.add(index["url"])
    return urls


def rewrite_menus(reg, now=None, root=ROOT, write=True):
    """Point each Featured Matchups row at that sport's current article.

    The third field on the row stays the stable door, so a later game can
    move the row without editing the label. A hub or a section URL is never
    written into the row."""
    now = now or now_utc()
    blocked = _menu_targets(reg)
    paths = ["static/js/tmr-ds-nav.js", "static/js/tmr-sitewide.js"]
    try:
        with open(os.path.join(root, "static", "ds-assets.json"), encoding="utf-8") as fh:
            manifest = json.load(fh)
        hashed = (manifest.get("static/js/tmr-ds-nav.js") or "").lstrip("/")
        if hashed:
            paths.append(hashed)
    except (OSError, ValueError):
        pass
    stale = []

    def repl(match):
        sport = MENU_SPORT.get(match.group(1))
        feature = resolve(reg, sport, now) if sport else None
        href = (feature or {}).get("href")
        if not href or href in blocked:
            return match.group(0)
        return match.group(0).replace(match.group(3), href, 1)

    for rel in paths:
        path = os.path.join(root, rel)
        if not os.path.isfile(path):
            continue
        with open(path, encoding="utf-8") as fh:
            text = fh.read()
        updated = FMENU.sub(repl, text)
        if updated == text:
            continue
        stale.append(rel)
        if write:
            with open(path, "w", encoding="utf-8", newline="\n") as fh:
                fh.write(updated)
    return stale


def sync(check=False, now=None, root=ROOT):
    reg = load(os.path.join(root, "data", "featured-matchups.json"))
    if not reg:
        print("featured: no registry at data/featured-matchups.json; nothing to sync")
        return 0
    stale = []
    reg_path = os.path.join(root, "data", "featured-matchups.json")
    if discover_pages(reg, root):
        stale.append("data/featured-matchups.json")
        if not check:
            save(reg, reg_path)
    for path, text in render_surfaces(reg, now=now, root=root):
        current = open(path, encoding="utf-8").read() if os.path.exists(path) else None
        if current is not None and _normalise(current) == _normalise(text):
            continue
        stale.append(os.path.relpath(path, root))
        if not check:
            write_preserving_newlines(path, text)
    stale.extend(rewrite_menus(reg, now=now, root=root, write=not check))
    for sport in managed_sports(reg):
        f = resolve(reg, sport, now)
        print("featured: %s -> %s" % (sport, f["href"] + " (" + f["id"] + ")" if f else "none active"))
    if check and stale:
        print("featured: STALE surfaces: " + ", ".join(stale))
        return 1
    print("featured: %s" % ("rewrote " + ", ".join(stale) if stale else "every surface already current"))
    return 0


def rotate(dry=False, now=None, root=ROOT, fetch=None):
    """Read the real schedules, queue the next featured game for every sport,
    and bake every surface. One feed being down leaves that sport as it is and
    never fails the caller. NFL stays on nfl_featured_rotation. Every other
    sport in the registry is sports_featured_rotation, including a sport added
    later by a "feed" object on its registry entry."""
    import nfl_featured_rotation as rot
    import sports_featured_rotation as others
    now = now or now_utc()
    reg_path = os.path.join(root, "data", "featured-matchups.json")
    reg = load(reg_path)
    if not reg:
        print("featured rotation: no registry; nothing to rotate")
        return 0
    changed = False
    if rot.SPORT in reg.get("sports", {}):
        try:
            raw = (fetch or rot.fetch_events)(now)
        except Exception as exc:  # noqa: BLE001 - a feed outage must not fail a bake
            print("featured rotation: WARN NFL schedule unreadable (%s); NFL registry left as it is" % exc)
            raw = None
        games = [g for g in (rot.normalize(e) for e in (raw or [])) if g] if raw else []
        if raw is not None and not games:
            print("featured rotation: WARN NFL schedule returned no games; NFL registry left as it is")
        elif games:
            discover_pages(reg, root)
            did, lines, picks = rot.apply(reg, games, now, root, resolve)
            changed = changed or did
            print("featured rotation: %d NFL games read, next featured slots:" % len(games))
            print(rot.describe(picks, reg, root))
            if lines:
                print("\n".join(lines))
            current = resolve(reg, rot.SPORT, now)
            print("featured rotation: current NFL feature %s" % (
                "%s (%s) -> %s" % (current.get("matchup"), current.get("game_state"), current.get("href")) if current else "none"))
    try:
        did, reports = others.apply_all(reg, now, root, resolve, write=not dry)
    except Exception as exc:  # noqa: BLE001 - one sport feed must not fail the bake
        print("featured rotation: WARN other sports (%s)" % exc)
        did, reports = False, []
    changed = changed or did
    for line in reports:
        print(line)
    if dry:
        return 0
    if changed:
        save(reg, reg_path)
    code = sync(now=now, root=root)
    submit_featured(reg, root)
    return code


def submit_featured(reg, root):
    """Ask Search Console to read the sitemap and inspect the current articles.

    The Indexing API is not used. A machine without the local credential file
    skips this; the sitemap in the deploy is still how Google finds the pages.
    """
    if os.path.abspath(root) != os.path.abspath(ROOT):
        return 0
    script = r"C:\Users\BL\tools\gsc_submit.py"
    creds = r"C:\Users\BL\google_credentials.json"
    if not os.path.exists(script) or not os.path.exists(creds):
        print("featured index: sitemap updated; Search Console submit skipped")
        return 0
    urls = []
    for sport in managed_sports(reg):
        feature = resolve(reg, sport)
        href = (feature or {}).get("href") or ""
        if href.startswith("/") and href not in _menu_targets(reg):
            urls.append(SITE + href)
    if not urls:
        return 0
    print("featured index: submitting %d articles" % len(urls))
    result = subprocess.run([sys.executable, script] + urls, check=False)
    return result.returncode


def main(argv):
    if len(argv) >= 2 and argv[1] == "resolve":
        reg = load()
        sport = argv[2] if len(argv) > 2 else "nfl"
        print(json.dumps(resolve(reg, sport), indent=2, ensure_ascii=True))
        return 0
    if len(argv) >= 2 and argv[1] == "rotate":
        return rotate(dry="--dry" in argv)
    if len(argv) >= 2 and argv[1] == "sync":
        return sync(check="--check" in argv)
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv))
