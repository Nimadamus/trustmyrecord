#!/usr/bin/env python3
"""
backfill_event_address.py - give every already baked Event its venue address
(EVENT_ADDRESS_20261129).

Search Console, 2026-11-28: 'Missing field "address" (in "location")'. The
generators are fixed at the source (schema_event.place_node,
sports_featured_rotation, build_tennis_rundown, nhl_featured_render), but
featured, tennis and copied pages are written once and never re-baked, so this
repairs them in place.

ONLY the JSON-LD of Event nodes changes. Visible HTML, canonical, robots,
sitemap and URLs are not touched. For each Event whose location has no
address:
  * location becomes this game's venue with a PostalAddress resolved by
    scripts/venue_registry.py (registry first, then ESPN for that date);
    the page's own venue name is kept, so the markup matches the page;
  * a tennis Event's players are typed Person (they were SportsTeam);
  * a featured Event named with the article headline is renamed to the
    fixture ("A vs B" / "A at B"), as the generator now does;
  * the "Unlisted" placeholder venue is removed;
  * an Event whose address cannot be read from a feed is REMOVED from the
    page's JSON-LD (along with any "about" pointer to it), never given an
    invented one. Each such page is printed.

    python scripts/backfill_event_address.py --dry-run
    python scripts/backfill_event_address.py
"""

import argparse
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import venue_registry as vr  # noqa: E402
from build_venue_registry import SKIP_DIRS, sport_of  # noqa: E402
from schema_event import event_is_complete  # noqa: E402

LD = re.compile(r'(<script[^>]+application/ld\+json[^>]*>)(.*?)(</script>)', re.S | re.I)
PARTY_KEYS = ("awayTeam", "homeTeam", "competitor", "performer")


def is_event(node):
    types = node.get("@type") if isinstance(node, dict) else None
    types = types if isinstance(types, list) else [types]
    return any(t in ("Event", "SportsEvent") for t in types)


def needs_fix(node):
    loc = node.get("location")
    return not (isinstance(loc, dict) and isinstance(loc.get("address"), dict)
                and loc["address"].get("addressLocality"))


def complete_address(node, sport):
    """An address that has a city but no country, or empty fields: add the
    country (from an unambiguous state/province, else this game's registry
    venue) and drop the empty strings. Returns True if anything changed."""
    loc = node.get("location")
    if needs_fix(node):
        return False
    addr = loc["address"]
    empty = [k for k, v in addr.items() if isinstance(v, str) and not v.strip()]
    if addr.get("addressCountry") and not empty:
        return False
    for k in empty:
        del addr[k]
    if not addr.get("addressCountry"):
        country = (vr.normalise_address(addr) or {}).get("addressCountry")
        if not country:
            away, home = parties(node)
            hit = vr.resolve(sport, loc.get("name"), node.get("startDate"), away, home)
            if hit and vr.norm(hit[1].get("addressLocality")) == vr.norm(addr.get("addressLocality")):
                country = hit[1].get("addressCountry")
                if not addr.get("addressRegion") and hit[1].get("addressRegion"):
                    addr["addressRegion"] = hit[1]["addressRegion"]
        if country:
            addr["addressCountry"] = country
    return True


def parties(node):
    def name(v):
        return v.get("name") if isinstance(v, dict) else None
    away, home = name(node.get("awayTeam")), name(node.get("homeTeam"))
    if not (away and home):
        comp = [name(c) for c in node.get("competitor") or []]
        if len(comp) == 2:
            away, home = comp
    return away, home


def style_of(raw):
    """The json.dumps arguments that reproduce this block byte for byte, or None."""
    body = raw.strip()
    data = json.loads(body)
    for kw in ({"indent": 2}, {"indent": 1}, {"indent": 4}, {"separators": (",", ":")}, {},
               {"indent": 2, "separators": (",", ": ")}):
        for ascii_ in (False, True):
            if json.dumps(data, ensure_ascii=ascii_, **kw) == body:
                return dict(kw, ensure_ascii=ascii_)
    return None


def repair_event(node, sport, headline):
    """Fix one Event in place. Returns 'fixed', 'removed' or None (untouched)."""
    if not needs_fix(node):
        return "fixed" if complete_address(node, sport) else None
    away, home = parties(node)
    loc = node.get("location") if isinstance(node.get("location"), dict) else {}
    venue = loc.get("name")
    if venue and venue.strip().lower() in ("unlisted", "tbd", "tba", "unknown"):
        venue = None
    place = vr.place(sport, venue, node.get("startDate"), away, home) if venue else None
    if not place and not venue and away and home:
        # No venue name on the page: the registry may still know this game's venue.
        hit = vr.resolve(sport, None, node.get("startDate"), away, home)
        place = {"@type": "Place", "name": hit[0], "address": hit[1]} if hit else None
    if not place:
        return "removed"
    node["location"] = place
    if sport == "tennis":
        for key in PARTY_KEYS:
            val = node.get(key)
            for party in (val if isinstance(val, list) else [val]):
                if isinstance(party, dict) and party.get("@type") == "SportsTeam":
                    party["@type"] = "Person"
    if headline and away and home and node.get("name") == headline:
        node["name"] = "%s %s %s" % (away, "vs" if sport == "tennis" else "at", home)
    return "fixed" if event_is_complete(node) else "removed"


def drop_refs(obj, ids):
    if isinstance(obj, dict):
        for key in list(obj):
            val = obj[key]
            if isinstance(val, dict) and val.get("@id") in ids and len(val) == 1:
                del obj[key]
            else:
                drop_refs(val, ids)
    elif isinstance(obj, list):
        for item in obj:
            drop_refs(item, ids)


def repair_doc(doc, top):
    counts = {"fixed": 0, "removed": 0}
    removed_ids = set()
    graph = doc.get("@graph") if isinstance(doc, dict) and isinstance(doc.get("@graph"), list) else None
    headline = next((n.get("headline") for n in (graph or [doc]) if isinstance(n, dict) and n.get("headline")), None)

    def visit(container):
        if isinstance(container, list):
            keep = []
            for item in container:
                if isinstance(item, dict) and is_event(item):
                    res = repair_event(item, sport_of(item, top), headline)
                    if res:
                        counts[res] += 1
                    if res == "removed":
                        if item.get("@id"):
                            removed_ids.add(item["@id"])
                        continue
                else:
                    visit(item)
                keep.append(item)
            container[:] = keep
        elif isinstance(container, dict):
            for key in list(container):
                val = container[key]
                if isinstance(val, dict) and is_event(val):
                    res = repair_event(val, sport_of(val, top), headline)
                    if res:
                        counts[res] += 1
                    if res == "removed":
                        if val.get("@id"):
                            removed_ids.add(val["@id"])
                        del container[key]
                else:
                    visit(val)
                    if isinstance(val, list) and not val and key in ("about", "itemListElement"):
                        del container[key]

    visit(doc)
    if removed_ids:
        drop_refs(doc, removed_ids)
    return counts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--root", default=vr.ROOT)
    args = ap.parse_args()
    totals = {"pages": 0, "fixed": 0, "removed": 0, "style_fallback": 0}
    for dirpath, dirnames, files in os.walk(args.root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for name in files:
            if not name.endswith(".html"):
                continue
            path = os.path.join(dirpath, name)
            try:
                with open(path, encoding="utf-8", newline="") as fh:
                    text = fh.read()
            except (OSError, UnicodeDecodeError):
                continue
            if "ld+json" not in text or ("SportsEvent" not in text and '"Event"' not in text):
                continue
            rel = os.path.relpath(path, args.root).replace(os.sep, "/")
            top = rel.split("/")[0]
            page = {"fixed": 0, "removed": 0}

            def sub(m):
                raw = m.group(2)
                try:
                    doc = json.loads(raw)
                except ValueError:
                    return m.group(0)
                counts = repair_doc(doc, top)
                if not (counts["fixed"] or counts["removed"]):
                    return m.group(0)
                for k in counts:
                    page[k] += counts[k]
                style = style_of(raw)
                if style is None:
                    totals["style_fallback"] += 1
                    style = {"indent": 2, "ensure_ascii": False}
                lead = raw[:len(raw) - len(raw.lstrip())]
                tail = raw[len(raw.rstrip()):]
                return m.group(1) + lead + json.dumps(doc, **style) + tail + m.group(3)

            new = LD.sub(sub, text)
            if new != text:
                totals["pages"] += 1
                totals["fixed"] += page["fixed"]
                totals["removed"] += page["removed"]
                if page["removed"]:
                    print("REMOVED %d event(s), no feed address: %s" % (page["removed"], rel))
                if not args.dry_run:
                    with open(path, "w", encoding="utf-8", newline="") as fh:
                        fh.write(new)
    if not args.dry_run:
        vr.save()
    print(json.dumps(totals))


if __name__ == "__main__":
    main()
