"""Packet 29 browser test: Customize My Feed for members and guests, sport filter, the monthly contest card,
one tap actions, choices a visitor makes before joining, referral links and the side badge.

Run: python -B tests/pro-packet29-client.py [--shots DIR] [case names]
"""
from datetime import datetime, timedelta, timezone

from zoneinfo import ZoneInfo

from client_harness import *  # noqa: F401,F403

NOW = datetime.now(timezone.utc)
TODAY = NOW.astimezone(ZoneInfo("America/Los_Angeles")).date().isoformat()  # the board runs on the Pacific day
CONTROLS = ".tune, .quick button, .quick a, .tabbar button, .prefs button"
DEFAULT = {"posts": True, "picks": True, "polls": False, "games": True, "pickem": False, "daily": True, "sport": "all"}
CONTEST = {"title": "Monthly Contest", "sponsor": "TrustMyRecord", "sponsorUrl": "", "logo": "",
           "headline": "Longest Verified Streak Wins", "prize": "1 Free Month of TMR Pro ($49.99 value)",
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
        # Packet 32 added the card menu. Here its server switch is off, so these cases also prove the packet 29 routes still work alone.
        ("GET", "/root-zoo/controls"): (200, {"on": False}),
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
        ("GET", "/root-zoo/daily-pickem"): (200, {"date": TODAY, "games": [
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
      daily: [...document.querySelectorAll('#pickemRail .pkrail, #daily .ditem')].some(e => e.offsetParent !== null)})""".replace("stream.", "document.querySelector('#stream')."))


def shows(p, want, what):
    until(lambda: {k: seen(p)[k] for k in want} == want, what + " " + str(want), p)


def flip(p, key):
    p.click('.prefs [data-a=prefMode][data-v="%s:%s"]' % (key, "hide" if on(p, key) else "show"))


def on(p, key):
    return p.get_attribute('.prefs [data-a=prefMode][data-v="%s:show"]' % key, "aria-pressed") == "true"


def tab(p, name):
    p.click(".prefs [data-a=prefTab][data-v=%s]" % name)


def calm_default(b, n, w):
    for member in (False, True):
        t = Tab(b, n, w, member)
        zoo()
        p = t.go("/root-zoo/")
        ready(p)
        shows(p, {"posts": True, "nba": True, "picks": True, "nbaPick": True, "polls": False, "games": 3, "daily": True}, "calm feed")
        assert p.locator(".tune").count() == 1
        for link in ("pickemView", "streaks", "clubs"):  # the extras are one tap away at every width
            assert p.locator('[data-a=%s]:visible' % link).count(), link
        t.layout(CONTROLS)
        t.shot(1, "root-zoo-default-" + ("member" if member else "guest"))
        t.close()


def member_customizes(b, n, w):
    t = Tab(b, n, w, True)
    store = zoo()
    busy = set()
    t.page.on("request", lambda r: busy.add(r))
    t.page.on("requestfinished", lambda r: busy.discard(r))
    t.page.on("requestfailed", lambda r: busy.discard(r))
    p = t.go("/root-zoo/")
    ready(p)
    draft = p.locator("#compose textarea")
    if draft.count():
        draft.first.fill("Half written take")
    p.click(".tune")
    p.wait_for_selector(".prefs")
    assert {k: on(p, k) for k in ("posts", "picks", "polls", "games", "daily")} == {k: DEFAULT[k] for k in ("posts", "picks", "polls", "games", "daily")}
    assert p.locator(".prefs .moderow").count() == 5 and p.locator(".prefs [role=tab]").count() == 4
    t.layout(CONTROLS)
    t.shot(2, "customize-dialog")
    flip(p, "polls")
    shows(p, {"polls": True}, "polls on")
    assert p.evaluate("document.activeElement.dataset.v") == "polls:show", "focus left the switch"
    flip(p, "daily")
    shows(p, {"daily": False}, "daily off")
    flip(p, "games")
    shows(p, {"games": 0}, "games off")
    flip(p, "posts")
    shows(p, {"posts": False, "picks": True}, "posts off")
    until(lambda: len(puts()) == 4, "four saves", p)
    assert puts() == [{"polls": True}, {"daily": False}, {"games": False}, {"posts": False}], puts()
    flip(p, "posts")
    shows(p, {"posts": True}, "posts back on")
    p.click(".prefs [data-a=close]")
    until(lambda: p.evaluate("document.activeElement.dataset.a") == "customize", "focus returns to Customize", p)
    if draft.count():
        assert draft.first.input_value() == "Half written take", "the draft was lost"
    t.shot(3, "feed-with-polls-no-daily")
    until(lambda: store["prefs"]["posts"] is True, "last save", p)
    # A new device: nothing in this browser, the account's choices come back.
    p.evaluate("for (const k of Object.keys(localStorage)) if (k.startsWith('tmr_zoo_prefs')) localStorage.removeItem(k)")
    # A reload cancels a request still on its way, and Safari's engine logs that as an error.
    until(lambda: not [r for r in busy if "/api/" in r.url], "requests settle", p)
    p.reload(wait_until="domcontentloaded")
    p.wait_for_selector("#stream article")
    shows(p, {"polls": True, "daily": False, "games": 0, "posts": True}, "saved choices")
    p.click(".tune")
    p.click(".prefs [data-a=prefResetAsk]")
    p.click(".prefs [data-a=prefReset]")
    shows(p, {"polls": False, "daily": True, "games": 3}, "reset")
    until(lambda: store["prefs"] == DEFAULT, "reset saved", p)
    t.close()


def sport_filter(b, n, w):
    t = Tab(b, n, w, True)
    store = zoo()
    p = t.go("/root-zoo/")
    ready(p)
    p.click(".tune")
    tab(p, "sports")
    p.click(".prefsport [data-v=NFL]")
    shows(p, {"posts": True, "nba": False, "picks": True, "nbaPick": False, "games": 1}, "NFL only")
    until(lambda: store["prefs"]["sport"] == "NFL", "sport saved", p)
    p.click(".prefs [data-a=close]")
    assert "NFL" in p.get_attribute(".tune", "aria-label")
    t.layout(CONTROLS)
    t.shot(4, "sport-filter-nfl")
    p.click(".tune")
    tab(p, "sports")
    p.click(".prefsport [data-v=NFL]")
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
        for part in ("Monthly Contest · Presented by TrustMyRecord", "Longest Verified Streak Wins 1 Free Month of TMR Pro ($49.99 value).", "Free to play."):
            assert part in text, (part, text)
        assert p.locator(".contest").count() == 1
        p.wait_for_timeout(600)
        t.layout(".contest a, .contest button:not(.dots)")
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


def fails(t, part):
    """The server's own error lines are expected in this case."""
    t.errors[:] = [e for e in t.errors if part not in e]


def one_tap(b, n, w):
    t = Tab(b, n, w, True)
    zoo()
    calls = []

    def answer(name, code, body):
        def go(_):
            calls.append(name)
            return code, body
        return go
    routes[("POST", "/feed/1/like")] = answer("like", 200, {"ok": True})
    routes[("DELETE", "/feed/1/like")] = answer("unlike", 500, {"error": "down"})
    routes[("POST", "/social/follow/101")] = answer("follow", 200, {"ok": True})
    routes[("DELETE", "/social/follow/101")] = answer("unfollow", 500, {"error": "down"})
    p = t.go("/root-zoo/")
    ready(p)
    like = "#post-1 .actions [data-a=like]"
    first = p.text_content(like)
    p.click(like)
    until(lambda: calls == ["like"] and "3" in p.text_content(like), "liked with one tap", p)
    p.click(like)
    until(lambda: calls == ["like", "unlike"] and "3" in p.text_content(like), "a refused change goes back", p)
    assert first != p.text_content(like)
    follow = "#post-1 [data-a=follow]"
    p.click(follow)
    until(lambda: "follow" in calls, "followed with one tap ", p)
    assert not p.locator("dialog[open] [data-a=confirmFollow]").count() and "Follow this member" not in p.text_content("body")
    until(lambda: "Following @marcus" in p.text_content("body"), "says so", p)
    fails(t, "/feed/1/like")
    fails(t, "500")
    t.close()


def guest_pick_kept(b, n, w):
    t = Tab(b, n, w, False)
    zoo()
    p = t.go("/root-zoo/?board=pickem")
    side = '[data-a=call][data-v="away:g2"]'
    p.wait_for_selector(side)
    p.click(side)
    p.wait_for_selector(".savepick")
    assert "Save your pick & join today\u2019s leaderboard" in p.text_content(".savepick")
    assert p.get_attribute(side, "aria-pressed") == "true"
    assert not [x for x in list(log) if x[1] == "/root-zoo/daily-pickem/pick"], "nothing is sent for a guest"
    assert p.locator('.savepick a[href*="/register/"]').count() and p.locator('.savepick a[href*="/login/"]').count()
    t.layout(".savepick a")
    t.shot(8, "guest-pick-kept")
    kept = p.evaluate("localStorage.getItem('tmr.rootZoo.held')")
    t.close()
    # They joined: the pick is sent once, then forgotten.
    t = Tab(b, n, w, True)
    zoo()
    got = []

    def pick(body):
        got.append({k: v for k, v in body.items() if k != "_auth"})
        board = json.loads(json.dumps(routes[("GET", "/root-zoo/daily-pickem")][1]))
        board["games"][0].update(my_call="away", my_call_at=NOW.isoformat())
        return 200, board
    routes[("POST", "/root-zoo/daily-pickem/pick")] = pick
    t.page.add_init_script("if(!sessionStorage.seeded){sessionStorage.seeded=1;localStorage.setItem('tmr.rootZoo.held',%s)}" % json.dumps(kept))
    p = t.go("/root-zoo/?board=pickem")
    until(lambda: got == [{"side": "away", "game_id": "g2"}], "the kept pick is sent once " + str(got), p)
    until(lambda: "Your pick is saved" in p.text_content("body"), "says it is saved", p)
    assert p.evaluate("localStorage.getItem('tmr.rootZoo.held')") is None
    t.close()


def guest_vote_kept(b, n, w):
    t = Tab(b, n, w, False)
    zoo()
    routes[("GET", "/root-zoo/site-activity")][1]["polls"][0]["vote_here"] = True
    routes[("GET", "/polls/77")] = (200, {"poll": {
        "id": 77, "title": "Who wins the NFL late game?", "status": "active", "closed": False, "category": "Game Predictions",
        "closes_at": (NOW + timedelta(days=2)).isoformat()}, "user_vote": None, "total_votes": 0,
        "options": [{"id": 1, "option_text": "Bengals", "text": "Bengals", "vote_count": 0, "votes": 0},
                    {"id": 2, "option_text": "Colts", "text": "Colts", "vote_count": 0, "votes": 0}]})
    p = t.go("/root-zoo/")
    ready(p)
    p.click(".tune")
    flip(p, "polls")
    p.click(".prefs [data-a=close]")
    p.wait_for_selector(".tmrp-opt[data-option-id]")
    p.locator(".tmrp-opt[data-option-id]").first.click()
    p.wait_for_selector(".savepick")
    assert "Save your vote & join the conversation" in p.text_content(".savepick")
    assert "/root-zoo/" in p.url and not [x for x in list(log) if x[1].endswith("/vote")]
    t.layout(".savepick a")
    t.shot(9, "guest-vote-kept")
    t.close()


def referral_kept(b, n, w):
    t = Tab(b, n, w, False)
    zoo()
    p = t.go("/root-zoo/?ref=marcus")
    ready(p)
    assert p.evaluate("JSON.parse(localStorage.getItem('tmr_ref')).u") == "marcus"
    p.wait_for_selector('a[href*="/register/"][href*="ref=marcus"]', state="attached")
    # The share cards: the sharer's name goes on, an odd name never does.
    link = p.evaluate("""() => [TMRReceipt.withRef('https://api.trustmyrecord.com/s/pick/5', 'Dana'),
      TMRReceipt.withRef('https://api.trustmyrecord.com/s/pick/5?x=1', 'Dana'), TMRReceipt.withRef('https://api.trustmyrecord.com/s/pick/5', '')]""")
    assert link[0].endswith("/s/pick/5?ref=Dana") and link[1].endswith("?x=1&ref=Dana") and "ref=" not in link[2], link
    t.close()
    t = Tab(b, n, w, False)
    p = t.go("/premium/")
    p.evaluate("localStorage.setItem('tmr_ref', JSON.stringify({u:'marcus',at:Date.now()}))")
    t.close()


def side_badge(b, n, w):
    t = Tab(b, n, w, True)
    zoo()
    row = routes[("GET", "/root-zoo")][1]["items"][0]
    row["on_side"] = "Colts +8.5"
    p = t.go("/root-zoo/")
    ready(p)
    until(lambda: "On Colts +8.5" in p.text_content("#post-1"), "the badge", p)
    assert "On Colts" not in p.text_content("#post-2")
    t.layout(CONTROLS)
    t.page.locator("#post-1").scroll_into_view_if_needed()
    t.shot(10, "on-side-badge")
    t.close()


run([calm_default, member_customizes, sport_filter, guest_keeps_choices, save_fails_quietly, contest_card, contest_sponsor,
     one_tap, guest_pick_kept, guest_vote_kept, referral_kept, side_badge])
