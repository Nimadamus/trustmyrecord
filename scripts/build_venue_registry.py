#!/usr/bin/env python3
"""
build_venue_registry.py - fill data/venues.json (EVENT_ADDRESS_20261129).

Reads every fixture the site has published an Event for:
  * every Game File in /api/matchups (or --from-file <payload.json>), and
  * every SportsEvent already baked into a static page,
then asks ESPN for that game on that date, so each page resolves to the venue
of THAT game (neutral sites and relocated games included). MLB parks then get
street and postal code from the MLB Stats API venue directory.

Nothing is invented: a fixture ESPN does not list stays unresolved and is
reported, so its page carries no Event rather than a made-up address.

    python scripts/build_venue_registry.py [--from-file payload.json] [--report out.json]
"""

import argparse
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import venue_registry as vr  # noqa: E402

API = "https://api.trustmyrecord.com/api/matchups"
LD = re.compile(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>', re.S | re.I)
SKIP_DIRS = {".git", "node_modules", "backups", "_archive", "dist", "build"}
SPORT_WORDS = {"baseball": "mlb", "american football": "nfl", "basketball": "nba",
               "ice hockey": "nhl", "hockey": "nhl", "tennis": "tennis", "soccer": "soccer",
               "football": "soccer"}


def walk(node):
    if isinstance(node, dict):
        yield node
        for value in node.values():
            yield from walk(value)
    elif isinstance(node, list):
        for value in node:
            yield from walk(value)


def sport_of(event, top):
    sport = vr.sport_code(event.get("sport") or "")
    if sport in vr.ESPN_PATHS:
        if sport == "soccer" and top == "ncaaf":
            return "ncaaf"
        if sport == "nba" and top == "ncaab":
            return "ncaab"
        if sport == "nfl" and top == "ncaaf":
            return "ncaaf"
        return sport
    for word, code in SPORT_WORDS.items():
        if word in (event.get("sport") or "").lower():
            return code
    return top if top in vr.ESPN_PATHS else ""


def static_fixtures(root):
    out = []
    for dirpath, dirnames, files in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for name in files:
            if not name.endswith(".html"):
                continue
            path = os.path.join(dirpath, name)
            try:
                text = open(path, encoding="utf-8").read()
            except (OSError, UnicodeDecodeError):
                continue
            if "SportsEvent" not in text and '"Event"' not in text:
                continue
            rel = os.path.relpath(path, root).replace(os.sep, "/")
            top = rel.split("/")[0]
            for match in LD.finditer(text):
                try:
                    data = json.loads(match.group(1))
                except ValueError:
                    continue
                for node in walk(data):
                    types = node.get("@type")
                    types = types if isinstance(types, list) else [types]
                    if not any(t in ("Event", "SportsEvent") for t in types):
                        continue
                    away = (node.get("awayTeam") or {}).get("name") if isinstance(node.get("awayTeam"), dict) else None
                    home = (node.get("homeTeam") or {}).get("name") if isinstance(node.get("homeTeam"), dict) else None
                    if not (away and home):
                        comp = [c.get("name") for c in node.get("competitor") or [] if isinstance(c, dict)]
                        if len(comp) == 2:
                            away, home = comp
                    loc = node.get("location") if isinstance(node.get("location"), dict) else {}
                    out.append({"page": rel, "sport": sport_of(node, top), "away": away, "home": home,
                                "when": node.get("startDate"), "venue": loc.get("name"),
                                "has_address": bool(loc.get("address"))})
    return out


def mlb_directory():
    try:
        data = vr._get("https://statsapi.mlb.com/api/v1/venues?sportId=1&hydrate=location")
    except Exception:
        return {}
    out = {}
    for venue in data.get("venues") or []:
        addr = vr.normalise_address(venue.get("location") or {})
        if addr:
            out[vr.norm(venue.get("name"))] = (venue.get("id"), venue.get("name"), addr)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--from-file")
    ap.add_argument("--root", default=vr.ROOT)
    ap.add_argument("--report")
    args = ap.parse_args()

    if args.from_file:
        payload = json.load(open(args.from_file, encoding="utf-8"))
    else:
        payload = vr._get(API)
    fixtures = [{"page": a.get("path") or a.get("slug"), "sport": vr.sport_code(a.get("sport")),
                 "away": a.get("away_team"), "home": a.get("home_team"), "when": a.get("game_time_utc"),
                 "venue": a.get("venue_name"), "source": "api"} for a in payload.get("articles") or []]
    # Static Events that already carry an address are left as they are.
    fixtures += [dict(f, source="static") for f in static_fixtures(args.root) if not f["has_address"]]

    reg = vr.load()
    resolved, unresolved = [], []
    for fx in fixtures:
        if not (fx["sport"] and fx["away"] and fx["home"] and fx["when"]):
            unresolved.append(dict(fx, why="fixture lacks sport, teams or start"))
            continue
        hit = vr.resolve(fx["sport"], fx["venue"], fx["when"], fx["away"], fx["home"], live=True, reg=reg)
        (resolved if hit else unresolved).append(dict(fx, resolved=hit[1] if hit else None,
                                                     why=None if hit else "ESPN lists no such game"))

    # MLB parks: street + postal code from the league's own venue directory.
    mlb = mlb_directory()
    upgraded = 0
    for vid, entry in reg["venues"].items():
        if "mlb" not in entry.get("sports", []):
            continue
        hit = mlb.get(vr.norm(entry.get("name")))
        if hit and len(hit[2]) > len(entry.get("address") or {}):
            # Same building (matched by name); keep the ESPN country if MLB omits it.
            addr = dict(hit[2])
            addr.setdefault("addressCountry", (entry.get("address") or {}).get("addressCountry"))
            entry["address"] = {k: v for k, v in addr.items() if v}
            entry["source"] = "espn-scoreboard+mlb-statsapi"
            entry["mlb_venue_id"] = hit[0]
            upgraded += 1
    vr.save(reg)

    by_sport = {}
    for fx in resolved:
        by_sport.setdefault(fx["sport"], [0, 0])[0] += 1
    for fx in unresolved:
        by_sport.setdefault(fx["sport"] or "?", [0, 0])[1] += 1
    print("fixtures %d resolved %d unresolved %d venues %d games %d mlb_upgraded %d" % (
        len(fixtures), len(resolved), len(unresolved), len(reg["venues"]), len(reg["games"]), upgraded))
    for sport, (ok, bad) in sorted(by_sport.items()):
        print("  %-7s resolved %4d unresolved %3d" % (sport, ok, bad))
    if args.report:
        with open(args.report, "w", encoding="utf-8") as fh:
            json.dump({"resolved": resolved, "unresolved": unresolved}, fh, indent=1, ensure_ascii=False)


if __name__ == "__main__":
    main()
