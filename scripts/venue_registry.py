#!/usr/bin/env python3
"""
venue_registry.py - where every Event "location" on TrustMyRecord comes from.

WHY THIS EXISTS (EVENT_ADDRESS_20261129)
----------------------------------------
Search Console, 2026-11-28: Events structured data, 'Missing field "address"
(in "location")'. Google's Event guide lists location.address (a
PostalAddress) as REQUIRED. Our Event builders wrote location as a bare
{"@type": "Place", "name": <venue>} whenever the data in hand (the /api/matchups
Game File, the ESPN tennis feed) carried a venue name but no address. 439 of
1,022 Event nodes on the site were shaped like that.

The fix is not a placeholder address. Every address here is copied from a feed:

  * ESPN scoreboards (the feed every hub already reads) give each game's own
    venue with city, state or region, and country. The venue is read for that
    GAME on that DATE, so neutral sites, international series, relocated and
    rescheduled games resolve to where the game was actually played, not to the
    home club's usual building.
  * The MLB Stats API venue directory adds street address and postal code for
    MLB parks (the same source scripts/build_mlb_matchup_pages.py uses).
  * Tennis: ESPN names a tournament site only as "City, Country". Google's guide
    says: "If the event happens without a well-defined location, use the city
    name or the most representative location." So the address is that city and
    country, exactly as the feed states it, and nothing more.

THE RULES
---------
  * Never invent a street, postal code or venue. A field is present only when a
    feed stated it. Country and region CODES are normalised from the stated name
    through fixed tables below (Ontario -> CA, "China PR" -> CN); nothing is
    guessed from a team's home city.
  * A Place without a resolvable address is not emitted. Callers that cannot get
    a complete location leave the Event node out (an Event with no location is
    a critical Search Console error; an Event with a name-only Place is the
    warning this file exists to end).
  * data/venues.json is the committed registry: venues by feed id, plus a
    per-game map (sport|date|away|home -> venue) so historical pages always
    resolve to the venue of THAT game. scripts/build_venue_registry.py fills it;
    resolve() also asks ESPN live for a game the file does not hold yet, so a new
    Game File baked by CI gets its address on the very first bake.
"""

import datetime as dt
import json
import os
import re
import unicodedata
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REGISTRY_PATH = os.path.join(ROOT, "data", "venues.json")
ESPN = "https://site.api.espn.com/apis/site/v2/sports/"

# The ESPN scoreboard each site sport code reads. Tennis is two tours.
ESPN_PATHS = {
    "mlb": ["baseball/mlb/scoreboard"],
    "nfl": ["football/nfl/scoreboard"],
    "nba": ["basketball/nba/scoreboard"],
    "wnba": ["basketball/wnba/scoreboard"],
    "nhl": ["hockey/nhl/scoreboard"],
    "ncaaf": ["football/college-football/scoreboard?groups=80&limit=400"],
    "ncaab": ["basketball/mens-college-basketball/scoreboard?groups=50&limit=400"],
    "soccer": ["soccer/all/scoreboard"],
    "tennis": ["tennis/atp/scoreboard", "tennis/wta/scoreboard"],
}

SPORT_ALIASES = {
    "baseball": "mlb", "major league baseball": "mlb",
    "national football league": "nfl", "american football": "nfl",
    "basketball": "nba", "national basketball association": "nba",
    "hockey": "nhl", "ice hockey": "nhl", "national hockey league": "nhl",
    "college football": "ncaaf", "cfb": "ncaaf",
    "college basketball": "ncaab", "cbb": "ncaab", "mens college basketball": "ncaab",
    "football": "soccer", "association football": "soccer",
}

US_STATES = {
    "AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas", "CA": "California",
    "CO": "Colorado", "CT": "Connecticut", "DE": "Delaware", "DC": "District of Columbia",
    "FL": "Florida", "GA": "Georgia", "HI": "Hawaii", "ID": "Idaho", "IL": "Illinois",
    "IN": "Indiana", "IA": "Iowa", "KS": "Kansas", "KY": "Kentucky", "LA": "Louisiana",
    "ME": "Maine", "MD": "Maryland", "MA": "Massachusetts", "MI": "Michigan", "MN": "Minnesota",
    "MS": "Mississippi", "MO": "Missouri", "MT": "Montana", "NE": "Nebraska", "NV": "Nevada",
    "NH": "New Hampshire", "NJ": "New Jersey", "NM": "New Mexico", "NY": "New York",
    "NC": "North Carolina", "ND": "North Dakota", "OH": "Ohio", "OK": "Oklahoma", "OR": "Oregon",
    "PA": "Pennsylvania", "RI": "Rhode Island", "SC": "South Carolina", "SD": "South Dakota",
    "TN": "Tennessee", "TX": "Texas", "UT": "Utah", "VT": "Vermont", "VA": "Virginia",
    "WA": "Washington", "WV": "West Virginia", "WI": "Wisconsin", "WY": "Wyoming",
    "PR": "Puerto Rico",
}
CA_PROVINCES = {
    "AB": "Alberta", "BC": "British Columbia", "MB": "Manitoba", "NB": "New Brunswick",
    "NL": "Newfoundland and Labrador", "NS": "Nova Scotia", "ON": "Ontario",
    "PE": "Prince Edward Island", "QC": "Quebec", "SK": "Saskatchewan",
}
MX_STATES = {"Nuevo Leon", "Nuevo León", "Jalisco", "Ciudad de Mexico", "Ciudad de México", "Baja California"}
_STATE_BY_NAME = {v.lower(): k for k, v in US_STATES.items()}
_PROV_BY_NAME = {v.lower(): k for k, v in CA_PROVINCES.items()}
_PROV_BY_NAME["québec"] = "QC"

# Country names as ESPN states them -> ISO 3166-1 alpha-2 (Google's recommended
# form). UK home nations keep their nation as addressRegion.
COUNTRIES = {
    "usa": "US", "united states": "US", "us": "US", "united states of america": "US",
    "canada": "CA", "mexico": "MX", "méxico": "MX",
    "england": "GB", "scotland": "GB", "wales": "GB", "northern ireland": "GB",
    "united kingdom": "GB", "great britain": "GB", "uk": "GB",
    "spain": "ES", "germany": "DE", "france": "FR", "italy": "IT", "portugal": "PT",
    "netherlands": "NL", "belgium": "BE", "turkey": "TR", "türkiye": "TR", "turkiye": "TR",
    "greece": "GR", "austria": "AT", "switzerland": "CH", "denmark": "DK", "sweden": "SE",
    "norway": "NO", "finland": "FI", "poland": "PL", "czech republic": "CZ", "czechia": "CZ",
    "croatia": "HR", "serbia": "RS", "ukraine": "UA", "russia": "RU", "romania": "RO",
    "hungary": "HU", "slovakia": "SK", "slovenia": "SI", "bulgaria": "BG", "ireland": "IE",
    "republic of ireland": "IE", "cyprus": "CY", "israel": "IL", "azerbaijan": "AZ",
    "kazakhstan": "KZ", "georgia": "GE", "monaco": "MC", "luxembourg": "LU",
    "china pr": "CN", "china": "CN", "japan": "JP", "south korea": "KR", "korea republic": "KR",
    "korea": "KR", "hong kong": "HK", "chinese taipei": "TW", "taiwan": "TW", "india": "IN",
    "thailand": "TH", "singapore": "SG", "malaysia": "MY", "indonesia": "ID", "philippines": "PH",
    "vietnam": "VN", "australia": "AU", "new zealand": "NZ", "qatar": "QA",
    "united arab emirates": "AE", "uae": "AE", "saudi arabia": "SA", "bahrain": "BH",
    "argentina": "AR", "brazil": "BR", "chile": "CL", "colombia": "CO", "peru": "PE",
    "uruguay": "UY", "paraguay": "PY", "ecuador": "EC", "bolivia": "BO", "venezuela": "VE",
    "morocco": "MA", "egypt": "EG", "south africa": "ZA", "tunisia": "TN",
    "dominican republic": "DO", "puerto rico": "PR", "bosnia and herzegovina": "BA",
    "estonia": "EE", "latvia": "LV", "lithuania": "LT", "iceland": "IS", "montenegro": "ME",
    "uzbekistan": "UZ", "mongolia": "MN", "kenya": "KE", "nigeria": "NG",
}
UK_NATIONS = {"england", "scotland", "wales", "northern ireland"}


def fix_text(value):
    """Repair UTF-8 read as Latin-1 ("MartÃ\xadnez" -> "Martínez"), else unchanged."""
    text = " ".join(str(value or "").split())
    if "Ã" in text or "Â" in text:
        try:
            repaired = text.encode("latin-1").decode("utf-8")
            if repaired:
                return repaired
        except (UnicodeEncodeError, UnicodeDecodeError):
            pass
    return text


def norm(value):
    text = unicodedata.normalize("NFKD", fix_text(value)).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def sport_code(sport):
    key = norm(sport)
    if key.replace(" ", "") in ESPN_PATHS:
        return key.replace(" ", "")
    return SPORT_ALIASES.get(key, key)


def country_code(name):
    if not name:
        return ""
    raw = fix_text(name).strip()
    if len(raw) == 2 and raw.isalpha() and raw.upper() == raw:
        return raw
    return COUNTRIES.get(raw.lower(), "")


def normalise_address(addr, fallback_country=""):
    """Feed address dict -> schema.org PostalAddress, or None without a city.

    Accepts ESPN keys (city, state, zipCode, country), MLB keys (address1, city,
    stateAbbrev, postalCode, country) and schema.org keys. Copies; never derives
    anything but the ISO codes named in the tables above.
    """
    if not isinstance(addr, dict):
        return None
    pick = lambda *keys: next((fix_text(addr[k]) for k in keys if addr.get(k) and fix_text(addr[k])), "")
    street = pick("streetAddress", "address1")
    city = pick("addressLocality", "city")
    region = pick("addressRegion", "stateAbbrev", "state")
    postal = pick("postalCode", "zipCode", "zip")
    country_raw = pick("addressCountry", "country") or fallback_country
    if not city:
        return None
    country = country_code(country_raw)
    if country_raw.lower() in UK_NATIONS and not region:
        region = country_raw
    # Region names to codes, and the country they imply. A US state or Canadian
    # province is unambiguous; anything else is kept as the feed wrote it.
    rkey = region.strip()
    if rkey.upper() in US_STATES and (not country or country == "US"):
        region, country = rkey.upper(), country or "US"
    elif rkey.lower() in _STATE_BY_NAME and (not country or country == "US"):
        region, country = _STATE_BY_NAME[rkey.lower()], country or "US"
    elif rkey.upper() in CA_PROVINCES and (not country or country == "CA"):
        region, country = rkey.upper(), country or "CA"
    elif rkey.lower() in _PROV_BY_NAME and (not country or country == "CA"):
        region, country = _PROV_BY_NAME[rkey.lower()], country or "CA"
    elif rkey in MX_STATES and not country:
        country = "MX"
    if not country and country_raw:
        country = country_raw
    node = {"@type": "PostalAddress"}
    for key, val in (("streetAddress", street), ("addressLocality", city),
                     ("addressRegion", region), ("postalCode", postal), ("addressCountry", country)):
        if val:
            node[key] = val
    return node


def city_country(text):
    """'Shanghai, China PR' -> PostalAddress(Shanghai, CN); only for a known country."""
    parts = [p.strip() for p in fix_text(text).split(",") if p.strip()]
    if len(parts) < 2:
        return None
    code = country_code(parts[-1])
    if not code:
        return None
    node = {"@type": "PostalAddress", "addressLocality": parts[0], "addressCountry": code}
    if len(parts) >= 3:
        node["addressRegion"] = parts[-2]
    elif parts[-1].lower() in UK_NATIONS:
        node["addressRegion"] = parts[-1]
    return node


# ---------------------------------------------------------------- registry file
_REG = None


def load():
    global _REG
    if _REG is None:
        try:
            with open(REGISTRY_PATH, encoding="utf-8") as fh:
                _REG = json.load(fh)
        except (OSError, ValueError):
            _REG = {}
        _REG.setdefault("venues", {})
        _REG.setdefault("games", {})
        _REG.setdefault("aliases", {})
    return _REG


def save(reg=None):
    reg = reg or load()
    reg["generated_by"] = "scripts/build_venue_registry.py"
    os.makedirs(os.path.dirname(REGISTRY_PATH), exist_ok=True)
    with open(REGISTRY_PATH, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(reg, fh, indent=1, ensure_ascii=False, sort_keys=True)
        fh.write("\n")


def game_key(sport, when, away, home):
    day = ""
    if when:
        stamp = parse_when(when)
        day = stamp.strftime("%Y-%m-%d") if stamp else str(when)[:10]
    return "|".join([sport_code(sport), day, norm(away), norm(home)])


def parse_when(when):
    if isinstance(when, dt.datetime):
        return when if when.tzinfo else when.replace(tzinfo=dt.timezone.utc)
    try:
        stamp = dt.datetime.fromisoformat(str(when).replace("Z", "+00:00"))
    except ValueError:
        try:
            stamp = dt.datetime.strptime(str(when)[:10], "%Y-%m-%d")
        except ValueError:
            return None
    return stamp if stamp.tzinfo else stamp.replace(tzinfo=dt.timezone.utc)


def _alias_key(sport, name):
    return "%s|%s" % (sport_code(sport), norm(re.sub(r"\s*\([^)]*\)", "", fix_text(name))))


def remember(reg, venue_id, name, address, source, sport=None, game=None, aliases=()):
    """Add a venue (and optionally the game it hosted) to the registry."""
    if not address:
        return None
    vid = str(venue_id)
    entry = reg["venues"].get(vid) or {}
    entry.update({"name": fix_text(name) or entry.get("name", ""), "source": source})
    # Never downgrade an address: keep the fuller of the two.
    if len(address) >= len(entry.get("address") or {}):
        entry["address"] = address
    sports = set(entry.get("sports") or [])
    if sport:
        sports.add(sport_code(sport))
    entry["sports"] = sorted(sports)
    reg["venues"][vid] = entry
    for label in (name,) + tuple(aliases):
        if label and sport:
            key = _alias_key(sport, label)
            prior = reg["aliases"].get(key)
            # A name two different venues share inside one sport is not an alias.
            reg["aliases"][key] = vid if prior in (None, vid) else "AMBIGUOUS"
    if game:
        reg["games"][game] = vid
    return vid


# ---------------------------------------------------------------- live ESPN read
_SCOREBOARDS = {}


def _get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (TMR venue registry)"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def scoreboard(sport, day):
    """Every competition ESPN lists for that sport on that YYYYMMDD day."""
    key = (sport, day)
    if key in _SCOREBOARDS:
        return _SCOREBOARDS[key]
    out = []
    for path in ESPN_PATHS.get(sport, []):
        url = ESPN + path + ("&" if "?" in path else "?") + "dates=" + day
        try:
            data = _get(url)
        except Exception:  # a failed read resolves nothing; it never guesses
            continue
        for event in data.get("events") or []:
            ev_venue = event.get("venue") or {}
            comps = list(event.get("competitions") or [])
            for group in event.get("groupings") or []:
                comps.extend(group.get("competitions") or [])
            for comp in comps:
                names = []
                for side in comp.get("competitors") or []:
                    who = side.get("team") or side.get("athlete") or {}
                    labels = {norm(who.get(k)) for k in ("displayName", "shortDisplayName", "name",
                                                         "location", "fullName", "shortName", "nickname")
                              if who.get(k)}
                    if who.get("location") and who.get("name"):
                        labels.add(norm("%s %s" % (who["location"], who["name"])))
                    names.append((side.get("homeAway"), labels - {""}))
                out.append({"venue": comp.get("venue") or ev_venue, "names": names,
                            "date": comp.get("date") or event.get("date"),
                            "neutral": bool(comp.get("neutralSite"))})
    _SCOREBOARDS[key] = out
    return out


def _matches(label, labels):
    key = norm(label)
    if not key:
        return False
    if key in labels:
        return True
    words = key.split()
    for cand in labels:
        if cand and (cand.endswith(" " + key) or key.endswith(" " + cand) or cand.startswith(key + " ")):
            return True
        # tennis: "Daniel Altmaier" vs "D. Altmaier"
        if len(words) >= 2 and cand.split()[-1:] == words[-1:] and cand[:1] == key[:1]:
            return True
    return False


def espn_place(venue):
    """ESPN competition venue -> (venue_id, name, PostalAddress) or None."""
    if not venue:
        return None
    name = fix_text(venue.get("fullName") or venue.get("displayName") or "")
    address = normalise_address(venue.get("address") or {})
    vid = venue.get("id")
    if not address and name:
        address = city_country(name)  # tennis: the site IS a city
        vid = vid or "city:" + norm(name).replace(" ", "-")
    if not address or not name:
        return None
    return ("espn:%s" % vid) if not str(vid).startswith("city:") else vid, name, address


def find_game(sport, when, away, home):
    """The ESPN competition for this fixture, searched on the UTC day and the
    day either side (a 7 pm Pacific start is the next UTC day)."""
    stamp = parse_when(when)
    if not stamp:
        return None
    sport = sport_code(sport)
    best = None
    for delta in (0, -1, 1):
        day = (stamp + dt.timedelta(days=delta)).strftime("%Y%m%d")
        for comp in scoreboard(sport, day):
            sides = [labels for _, labels in comp["names"]]
            if len(sides) < 2:
                continue
            hit = ((_matches(away, sides[0]) and _matches(home, sides[1])) or
                   (_matches(away, sides[1]) and _matches(home, sides[0])))
            if not hit:
                continue
            start = parse_when(comp.get("date"))
            gap = abs((start - stamp).total_seconds()) if start else 10 ** 9
            if best is None or gap < best[0]:
                best = (gap, comp)
        if best and best[0] < 6 * 3600:
            break
    # A same-teams game more than 36 h from our start is another game.
    if not best or best[0] > 36 * 3600:
        return None
    return best[1]


def resolve(sport, venue_name=None, when=None, away=None, home=None, live=True, reg=None):
    """PostalAddress for this fixture's venue, or None. Order:
    1. the game map (the venue of THIS game on THIS date),
    2. a live ESPN read of that date (when allowed), cached into the registry,
    3. the venue name, inside the same sport, when unambiguous,
    4. a "City, Country" venue string (tennis sites; Google's city fallback).
    Returns (name, PostalAddress) so callers can keep the feed's venue name."""
    reg = reg or load()
    gkey = game_key(sport, when, away, home) if (away and home and when) else None
    if gkey and gkey in reg["games"]:
        entry = reg["venues"].get(reg["games"][gkey])
        if entry and entry.get("address"):
            return entry["name"], entry["address"]
    if gkey and live and os.environ.get("TMR_VENUE_OFFLINE") != "1":
        comp = find_game(sport, when, away, home)
        hit = espn_place(comp.get("venue")) if comp else None
        if hit:
            vid, name, address = hit
            remember(reg, vid, name, address, "espn-scoreboard", sport=sport, game=gkey,
                     aliases=(venue_name,) if venue_name else ())
            return name, address
    if venue_name:
        vid = reg["aliases"].get(_alias_key(sport, venue_name))
        if vid and vid != "AMBIGUOUS":
            entry = reg["venues"].get(vid) or {}
            if entry.get("address"):
                return entry["name"], entry["address"]
        address = city_country(venue_name)
        if address:
            return fix_text(venue_name), address
    return None


def place(sport, venue_name=None, when=None, away=None, home=None, address=None, live=True):
    """A complete Place (name + PostalAddress) or None. `address` from the
    caller's own feed wins when it carries a city."""
    postal = normalise_address(address) if isinstance(address, dict) else None
    name = fix_text(venue_name)
    if not postal:
        hit = resolve(sport, venue_name, when, away, home, live=live)
        if hit:
            reg_name, postal = hit
            # Keep the page's own venue wording when it has one; it is what
            # the visible page says. The registry name fills a blank.
            name = name or reg_name
    if not postal or not name:
        return None
    return {"@type": "Place", "name": name, "address": postal}
