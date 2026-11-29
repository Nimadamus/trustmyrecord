#!/usr/bin/env python3
"""EVENT_ADDRESS_20261129 regression test.

Search Console, 2026-11-28: Events structured data, 'Missing field "address"
(in "location")'. This test fails if it can come back:

  1. RENDERED HTML: every Event / SportsEvent node in every baked page carries
     name, startDate, and a location Place with a name and a PostalAddress
     holding addressLocality and addressCountry; no empty strings; no
     "Unlisted"/"TBD" placeholder venue; tennis players typed Person.
  2. GENERATOR: schema_event never emits a name-only Place; an unresolvable
     venue yields no location and event_is_complete() is False.
  3. REGISTRY: neutral-site, international, relocated, tennis city-only and
     unknown venues resolve to the venue of THAT game or to nothing, offline,
     from data/venues.json alone.

    python tests/event-address-schema-test.py
"""
import json
import os
import re
import sys

os.environ["TMR_VENUE_OFFLINE"] = "1"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import schema_event as se  # noqa: E402
import venue_registry as vr  # noqa: E402

LD = re.compile(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>', re.S | re.I)
SKIP = {".git", "node_modules", "backups", "_archive", "dist", "build"}
PLACEHOLDER = {"unlisted", "tbd", "tba", "unknown", ""}
fails = []


def bad(msg):
    fails.append(msg)


def walk(node):
    if isinstance(node, dict):
        yield node
        for v in node.values():
            yield from walk(v)
    elif isinstance(node, list):
        for v in node:
            yield from walk(v)


def empties(node, path=""):
    if isinstance(node, dict):
        for k, v in node.items():
            yield from empties(v, path + "." + k)
    elif isinstance(node, list):
        for i, v in enumerate(node):
            yield from empties(v, "%s[%d]" % (path, i))
    elif isinstance(node, str) and not node.strip():
        yield path


# ---- 1. rendered HTML ---------------------------------------------------------
events = pages = 0
for dirpath, dirnames, files in os.walk(ROOT):
    dirnames[:] = [d for d in dirnames if d not in SKIP]
    for name in files:
        if not name.endswith(".html"):
            continue
        path = os.path.join(dirpath, name)
        try:
            text = open(path, encoding="utf-8").read()
        except (OSError, UnicodeDecodeError):
            continue
        if "ld+json" not in text:
            continue
        rel = os.path.relpath(path, ROOT).replace(os.sep, "/")
        seen = False
        for m in LD.finditer(text):
            try:
                doc = json.loads(m.group(1))
            except ValueError:
                continue
            for node in walk(doc):
                t = node.get("@type")
                if not any(x in ("Event", "SportsEvent") for x in (t if isinstance(t, list) else [t])):
                    continue
                events += 1
                seen = True
                where = "%s: %s" % (rel, node.get("name"))
                if not node.get("name"):
                    bad("%s: Event has no name" % rel)
                if not node.get("startDate"):
                    bad("%s: no startDate" % where)
                loc = node.get("location")
                if not isinstance(loc, dict):
                    bad("%s: no location" % where)
                    continue
                if str(loc.get("name") or "").strip().lower() in PLACEHOLDER:
                    bad("%s: placeholder venue %r" % (where, loc.get("name")))
                addr = loc.get("address")
                if not isinstance(addr, dict) or addr.get("@type") != "PostalAddress":
                    bad("%s: location.address is not a PostalAddress" % where)
                    continue
                if not addr.get("addressLocality") or not addr.get("addressCountry"):
                    bad("%s: address lacks locality or country: %s" % (where, addr))
                for p in empties(loc):
                    bad("%s: empty string at location%s" % (where, p))
                if "tennis" in str(node.get("sport") or "").lower():
                    for key in ("awayTeam", "homeTeam"):
                        if isinstance(node.get(key), dict) and node[key].get("@type") != "Person":
                            bad("%s: tennis %s is %s, not Person" % (where, key, node[key].get("@type")))
        pages += seen
if events < 500:
    bad("only %d Event nodes found; the scan is not reading the site" % events)

# ---- 2. generator -------------------------------------------------------------
ev = se.sports_event("https://x/", "Nowhere FC", "Elsewhere FC", "Soccer", "d",
                     start_iso="2026-11-28T20:00:00Z", venue="An Unknown Ground", league="soccer")
if "location" in ev or se.event_is_complete(ev):
    bad("generator: unknown venue produced a location %s" % ev.get("location"))
if se.place_node("Some Arena") is not None:
    bad("generator: place_node returned a name-only Place")
ev = se.sports_event("https://x/", "A", "B", "Baseball", "d", start_iso="2026-06-01T23:05:00Z",
                     venue="Test Park", venue_address={"address1": "1 Main St", "city": "Town",
                                                       "stateAbbrev": "MO", "postalCode": "63102", "country": "USA"})
if not se.event_is_complete(ev) or ev["location"]["address"].get("postalCode") != "63102":
    bad("generator: feed address not carried through: %s" % ev.get("location"))
ev = se.sports_event("https://x/", "Ann Li", "Zheng Qinwen", "Tennis", "d",
                     start_iso="2026-10-13T06:00:00Z", venue="Wuhan, China PR", league="tennis")
if ev["awayTeam"]["@type"] != "Person" or ev["location"]["address"] != {
        "@type": "PostalAddress", "addressLocality": "Wuhan", "addressCountry": "CN"}:
    bad("generator: tennis city fallback wrong: %s %s" % (ev["awayTeam"], ev.get("location")))
if se.postal_address({"city": "", "state": ""}) is not None:
    bad("generator: empty feed address became a PostalAddress")

# ---- 3. registry --------------------------------------------------------------
reg = vr.load()
if len(reg.get("venues", {})) < 150 or len(reg.get("games", {})) < 350:
    bad("registry: data/venues.json is missing or thin (%d venues, %d games)"
        % (len(reg.get("venues", {})), len(reg.get("games", {}))))
for vid, entry in reg.get("venues", {}).items():
    addr = entry.get("address") or {}
    if not addr.get("addressLocality") or not addr.get("addressCountry"):
        bad("registry: venue %s %s lacks locality/country" % (vid, entry.get("name")))
    for p in empties(addr):
        bad("registry: venue %s empty field %s" % (vid, p))
hit = vr.resolve("ncaab", "Stephen C. O'Connell Center", "2026-11-06T23:00:00Z",
                 "Jacksonville Dolphins", "Florida Gators", live=False)
if not hit or hit[1].get("addressLocality") != "Gainesville":
    bad("registry: game-map lookup failed: %s" % (hit,))
if vr.resolve("nhl", "Arena That Does Not Exist", "2026-11-28T00:00:00Z", "X", "Y", live=False):
    bad("registry: unknown venue resolved to something")
a = vr.normalise_address({"city": "Toronto", "state": "Ontario"})
if a != {"@type": "PostalAddress", "addressLocality": "Toronto", "addressRegion": "ON", "addressCountry": "CA"}:
    bad("registry: Toronto/Ontario normalised to %s" % a)
a = vr.normalise_address({"city": "London", "country": "England"})
if a != {"@type": "PostalAddress", "addressLocality": "London", "addressRegion": "England", "addressCountry": "GB"}:
    bad("registry: London/England normalised to %s" % a)
a = vr.normalise_address({"city": "Mexico City", "country": "Mexico"})
if a.get("addressCountry") != "MX":
    bad("registry: Mexico City normalised to %s" % a)
if vr.city_country("Somewhere") is not None or vr.city_country("Town, Atlantis") is not None:
    bad("registry: city_country invented a country")
if vr.fix_text("Estadio MartÃ­nez Valero") != "Estadio Martínez Valero":
    bad("registry: mojibake not repaired")
if vr.fix_text("Santiago Bernabéu") != "Santiago Bernabéu":
    bad("registry: clean text altered")
# a relocated / rescheduled game: same teams, a date with no game in the map
# must not borrow another game's venue through the game map.
if vr.game_key("mlb", "2026-04-01T00:00:00Z", "A", "B") in reg.get("games", {}):
    bad("registry: fabricated game key present")

if fails:
    print("FAIL event-address-schema: %d problem(s)" % len(fails))
    for f in fails[:60]:
        print("  - " + f)
    sys.exit(1)
print("PASS event-address-schema: %d Event nodes on %d pages all carry location.address "
      "(PostalAddress with locality + country); generator and registry cases pass" % (events, pages))
