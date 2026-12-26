"""Packet 29 browser test: Customize My Feed for members and guests, sport filter, and the monthly contest card.

Run: python -B tests/pro-packet29-client.py [--shots DIR] [case names]
"""
from datetime import datetime, timedelta, timezone

from client_harness import *  # noqa: F401,F403

NOW = datetime.now(timezone.utc)
CONTROLS = ".tune, .quick button, .quick a, .tabbar button, .prefs button"
DEFAULT = {"posts": True, "picks": True, "polls": False, "games": True, "pickem": False, "sport": "all"}
CONTEST = {"title": "Monthly Contest", "sponsor": "TrustMyRecord", "sponsorUrl": "", "logo": "",
           "headline": "Longest Verified Streak This Month Wins", "prize": "1 Free Month of TMR Pro ($49.99 value)",
           "note": "Free to play."}


def ago(**k):
    return (NOW - timedelta(**k)).isoformat()


def post(i, name, text, sport):
    return {"id": i, "post_type": "text", "content": text, "created_at": ago(minutes=i), "context_team": None,
            "media_url": None, "username": name.lower(), "display_name": name, "user_id": 100 + i,
            "author_is_official_bot": False, "favorite_team": None, "sport": sport, "title": None, "body": None,
            "poll_id": None, "is_following": False, "saved": False, "can_remove": False, "comments_count": 0,
            "likes_count": 2, "liked": False, "favorite_team_known": False, "replies": {"total": 0, "comments": []},
            "record": {"won": 31, "lost": 24, "push": 1, "net_units": 5.2}, "mentions": []}


def picks(i, name, rows):
    return {"user_id": i, "day": NOW.date().isoformat(), "updated_at": ago(minutes=5), "entered": len(rows), "open": len(rows),
            "won": 0, "lost": 0, "push": 0, "day_units": None, "username": name.lower(), "display_name": name,
            "author_is_official_bot": False, "favorite_team": None, "favorite_team_known": False, "win_streak": 4,
            "record": {"won": 58, "lost": 44, "push": 2, "net_units": 9.4},
            "picks": [{"id": 9000 + i * 10 + n, "text": t, "market": m, "league": lg, "matchup": g, "odds": -110, "status": "open",
                       "locked_at": ago(minutes=5), "likes_count": 0, "liked": False, "comments_count": 0, "tails": 0, "fades": 0,
                       "reaction": None, "can_react": False, "started": False, "replies": {"total": 0, "comments": []}}
                      for n, (t, m, lg, g) in enumerate(rows)]}


def game(i, league, away, home, activity=0):
    return {"id": "g%d" % i, "league": league, "away": {"team": away, "label": away}, "home": {"team": home, "label": home},
            "starts_at": (NOW + timedelta(hours=2 + i)).isoformat(), "status": "upcoming", "picks": activity, "results": 0,
            "posts": 0, "activity": activity}


def zoo(saved=None, contest=CONTEST):
    """A small feed. The server half of the preferences is `saved`; a PUT merges into it."""
    store = {"prefs": {**DEFAULT, **(saved or {})}, "saved": saved is not None}

    def put(body):
        log.append(("PUTTED", "/root-zoo/preferences", {k: v for k, v in body.items() if k != "_auth"}))
        store["prefs"].update({k: v for k, v in body.items() if k in DEFAULT})
        store["saved"] = True
        return 200, store

    feed = [post(1, "Marcus", "Bengals secondary is thin today. Like the Colts passing game early.", "NFL"),
            post(2, "Renee", "Lakers bench has to win its minutes tonight.", "NBA"),
            post(3, "Tomas", "Who else is up early for a full day of games?", None)]
    routes.update({
        ("GET", "/root-zoo"): (200, {"items": feed, "more": False, "as_of": int(NOW.timestamp() * 1000)}),
        ("GET", "/root-zoo/pick-activity"): (200, {"items": [picks(51, "Dana", [
            ("Colts +8.5", "Spread", "NFL", "Cincinnati Bengals at Indianapolis Colts"),
            ("Under 223.5", "Total", "NBA", "Portland Trail Blazers at Washington Wizards")])], "more": False,
            "as_of": int(NOW.timestamp() * 1000)}),
        ("GET", "/root-zoo/teams"): (200, {"teams": []}),
        ("GET", "/root-zoo/games"): (200, {"games": [
            game(1, "NBA", "Portland Trail Blazers", "Washington Wizards", 1),
            game(2, "NFL", "Cincinnati Bengals", "Indianapolis Colts", 3),
            game(3, "NBA", "Charlotte Hornets", "Atlanta Hawks")]}),
        ("GET", "/root-zoo/site-activity"): (200, {"polls": [
            {"id": 77, "title": "Who wins the NFL late game?", "closes_at": (NOW + timedelta(days=2)).isoformat(), "created_at": ago(hours=1),
             "category": "Game Predictions", "sport": "NFL", "user_id": 101, "username": "marcus", "display_name": "Marcus",
             "author_is_official_bot": False, "comments_count": 0, "questions": 1, "vote_here": False}],
            "trivia": {"today": {"name": "Betting Knowledge", "slug": "betting"}, "mine": None, "scores": []}}),
        ("GET", "/root-zoo/daily-pickem"): (200, {"date": NOW.date().isoformat(), "games": [
            {"id": "g2", "sport": "NFL", "away_team": "Cincinnati Bengals", "home_team": "Indianapolis Colts",
             "starts_at": (NOW + timedelta(hours=4)).isoformat(), "winner": None, "away_score": None, "home_score": None,
             "locked": False, "total": 0, "away_pct": None, "home_pct": None, "my_call": None, "my_line": None,
             "my_call_at": None, "result": None}]}),
        ("GET", "/root-zoo/streaks"): (200, {"items": [], "sports": [], "more": False}),
        ("GET", "/root-zoo/preferences"): lambda b: (200, json.loads(json.dumps(store))),
        ("PUT", "/root-zoo/preferences"): put,
        ("GET", "/root-zoo/contest"): (200, {"contest": contest}),
    })
    return store


def puts():
    return [b for m, p, b in list(log) if m == "PUTTED"]


def ready(p):
    p.wait_for_selector("#stream article")
    p.wait_for_selector("#games .gtile")


def seen(p):
    return p.evaluate("""() => ({posts: /Bengals secondary/.test(stream.textContent), nba: /Lakers bench/.test(stream.textContent),
      picks: /Colts \\+8\\.5/.test(stream.textContent), nbaPick: /Under 223\\.5/.test(stream.textContent),
      polls: /Who wins the NFL late game/.test(stream.textContent), games: document.querySelectorAll('#games .gtile').length,
      pickem: Boolean(document.querySelector('#pickem')?.textContent.trim())})""".replace("stream.", "document.querySelector('#stream')."))


def shows(p, want, what):
    until(lambda: {k: seen(p)[k] for k in want} == want, what + " " + str(want), p)


def flip(p, key):
    p.click('.prefs [data-a=prefToggle][data-v=%s]' % key)


def on(p, key):
    return p.get_attribute('.prefs [data-a=prefToggle][data-v=%s]' % key, "aria-checked") == "true"


def calm_default(b, n, w):
    for member in (False, True):
        t = Tab(b, n, w, member)
        zoo()
        p = t.go("/root-zoo/")
        ready(p)
        shows(p, {"posts": True, "nba": True, "picks": True, "nbaPick": True, "polls": False, "games": 3, "pickem": False}, "calm feed")
        assert p.locator(".tune").count() == 1
        for link in ("pickemView", "streaks", "clubs"):  # the extras are one tap away at every width
            assert p.locator('[data-a=%s]:visible' % link).count(), link
        t.layout(CONTROLS)
        t.shot(1, "root-zoo-default-" + ("member" if member else "guest"))
        t.close()


def member_customizes(b, n, w):
    t = Tab(b, n, w, True)
    store = zoo()
    p = t.go("/root-zoo/")
    ready(p)
    draft = p.locator("#compose textarea")
    if draft.count():
        draft.first.fill("Half written take")
    p.click(".tune")
    p.wait_for_selector(".prefs")
    assert {k: on(p, k) for k in ("posts", "picks", "polls", "games", "pickem")} == {k: DEFAULT[k] for k in ("posts", "picks", "polls", "games", "pickem")}
    assert p.locator(".prefs [role=switch]").count() == 5 and p.locator(".prefsport [aria-pressed]").count() == 6
    t.layout(CONTROLS)
    t.shot(2, "customize-dialog")
    flip(p, "polls")
    shows(p, {"polls": True}, "polls on")
    assert p.evaluate("document.activeElement.dataset.v") == "polls", "focus left the switch"
    flip(p, "pickem")
    shows(p, {"pickem": True}, "pickem on")
    flip(p, "games")
    shows(p, {"games": 0}, "games off")
    flip(p, "posts")
    shows(p, {"posts": False, "picks": True}, "posts off")
    until(lambda: len(puts()) == 4, "four saves", p)
    assert puts() == [{"polls": True}, {"pickem": True}, {"games": False}, {"posts": False}], puts()
    flip(p, "posts")
    shows(p, {"posts": True}, "posts back on")
    p.click(".prefs [data-a=close]")
    until(lambda: p.evaluate("document.activeElement.dataset.a") == "customize", "focus returns to Customize", p)
    if draft.count():
        assert draft.first.input_value() == "Half written take", "the draft was lost"
    t.shot(3, "feed-with-polls-and-pickem")
    until(lambda: store["prefs"]["posts"] is True, "last save", p)
    # A new device: nothing in this browser, the account's choices come back.
    p.evaluate("for (const k of Object.keys(localStorage)) if (k.startsWith('tmr_zoo_prefs')) localStorage.removeItem(k)")
    p.reload(wait_until="domcontentloaded")
    p.wait_for_selector("#stream article")
    shows(p, {"polls": True, "pickem": True, "games": 0, "posts": True}, "saved choices")
    p.click(".tune")
    p.click(".prefs [data-a=prefReset]")
    shows(p, {"polls": False, "pickem": False, "games": 3}, "reset")
    until(lambda: store["prefs"] == DEFAULT, "reset saved", p)
    t.close()


def sport_filter(b, n, w):
    t = Tab(b, n, w, True)
    store = zoo()
    p = t.go("/root-zoo/")
    ready(p)
    p.click(".tune")
    p.click(".prefsport [data-v=NFL]")
    shows(p, {"posts": True, "nba": False, "picks": True, "nbaPick": False, "games": 1}, "NFL only")
    until(lambda: store["prefs"]["sport"] == "NFL", "sport saved", p)
    p.click(".prefs [data-a=close]")
    assert "NFL" in p.get_attribute(".tune", "aria-label")
    t.layout(CONTROLS)
    t.shot(4, "sport-filter-nfl")
    p.click(".tune")
    p.click(".prefsport [data-v=MLB]")
    p.wait_for_selector("#stream .blank")
    assert "No MLB" in p.text_content("#stream .blank")
    p.click(".prefsport [data-v=all]")
    shows(p, {"posts": True, "nba": True, "games": 3}, "all sports")
    t.close()


def guest_keeps_choices(b, n, w):
    t = Tab(b, n, w, False)
    zoo()
    p = t.go("/root-zoo/")
    ready(p)
    p.click(".tune")
    flip(p, "picks")
    shows(p, {"picks": False, "posts": True}, "picks off")
    p.reload(wait_until="domcontentloaded")
    ready(p)
    shows(p, {"picks": False, "posts": True}, "kept in this browser")
    assert not puts() and not [x for x in list(log) if x[1] == "/root-zoo/preferences"], "a guest never calls the account route"
    t.close()


def save_fails_quietly(b, n, w):
    t = Tab(b, n, w, True)
    zoo()
    routes[("PUT", "/root-zoo/preferences")] = (500, {"error": "down"})
    p = t.go("/root-zoo/")
    ready(p)
    p.click(".tune")
    flip(p, "games")
    shows(p, {"games": 0}, "still applied")
    until(lambda: "Saved on this device" in p.text_content("body"), "plain message", p)
    t.errors[:] = [e for e in t.errors if "/root-zoo/preferences" not in e]
    t.close()


def contest_card(b, n, w):
    for i, board in enumerate(("pickem", "streaks")):
        t = Tab(b, n, w, i == 0)
        zoo()
        p = t.go("/root-zoo/?board=" + board)
        p.wait_for_selector(".contest")
        text = " ".join(p.text_content(".contest").split())
        for part in ("Monthly Contest · Presented by TrustMyRecord", "Longest Verified Streak This Month Wins 1 Free Month of TMR Pro ($49.99 value).", "Free to play."):
            assert part in text, (part, text)
        assert p.locator(".contest").count() == 1
        p.wait_for_timeout(600)
        t.layout(".contest a, .contest button")
        t.shot(5 + i, "contest-" + board)
        t.close()


def contest_sponsor(b, n, w):
    t = Tab(b, n, w, False)
    zoo(contest={**CONTEST, "title": "January Contest", "sponsor": "Sample Sponsor", "sponsorUrl": "https://example.com/offer",
                 "logo": "/static/img/tmr-logo.png", "prize": "a $100 gift card"})
    routes_logo(t)
    p = t.go("/root-zoo/?board=pickem")
    p.wait_for_selector(".contest img")
    assert p.get_attribute(".contest a", "rel") == "sponsored noopener" and p.get_attribute(".contest img", "alt") == "Sample Sponsor"
    assert "a $100 gift card" in p.text_content(".contest")
    t.layout(".contest a")
    t.shot(7, "contest-sample-sponsor")
    t.close()
    t = Tab(b, n, w, False)
    zoo(contest=None)
    p = t.go("/root-zoo/?board=pickem")
    until(lambda: any(x[1] == "/root-zoo/contest" for x in list(log)), "contest read", p)
    p.wait_for_timeout(500)
    assert not p.locator(".contest").count()
    t.close()


def routes_logo(t):
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" width="176" height="88" viewBox="0 0 176 88"><rect width="176" height="88" rx="12" fill="#0b2a4a"/>'
           '<text x="88" y="54" font-family="Arial" font-weight="700" font-size="28" fill="#fff" text-anchor="middle">SPONSOR</text></svg>')
    t.page.route("**/static/img/tmr-logo.png", lambda r: r.fulfill(status=200, content_type="image/svg+xml", body=svg))


run([calm_default, member_customizes, sport_filter, guest_keeps_choices, save_fails_quietly, contest_card, contest_sponsor])
