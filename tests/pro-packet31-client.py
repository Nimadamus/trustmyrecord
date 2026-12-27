"""Packet 31 browser test: the server written Root Zoo pages (team hubs, Game Rooms, stories, posts, streaks and
Daily Pick'em) turn into the normal app, lead away from themselves cleanly and never keep text the app cannot confirm.

The page text comes from tests/fixtures/root-zoo-pages.json, written by the real server code.
Run: python -B tests/pro-packet31-client.py [--shots DIR] [case names]
"""
from datetime import datetime, timedelta, timezone

from client_harness import *  # noqa: F401,F403

NOW = datetime.now(timezone.utc)
PAGES = json.loads((REPO / "tests/fixtures/root-zoo-pages.json").read_text(encoding="utf8"))
TAPS = ".zpage .crumbs a, .zpage .pagekey, .zpage .more a, .zpage .faq summary, .readon"
FULL = "Division games in the cold come down to the line of scrimmage, and this one is no different.\n\nSecond, field position."


def ago(**k):
    return (NOW - timedelta(**k)).isoformat()


def post(i, name, text, title=None, **k):
    return {"id": i, "post_type": "blog" if title else "text", "content": text, "created_at": ago(minutes=i), "context_team": "Chicago Bears",
            "media_url": None, "username": name.lower(), "display_name": name, "user_id": 100 + i,
            "author_is_official_bot": False, "favorite_team": None, "sport": "NFL", "title": title, "body": text if title else None,
            "poll_id": None, "is_following": False, "saved": False, "can_remove": False, "comments_count": 0,
            "likes_count": 2, "liked": False, "favorite_team_known": False, "replies": {"total": 0, "comments": []},
            "record": {"won": 31, "lost": 24, "push": 1, "net_units": 5.2}, "mentions": [], **k}


def game():
    return {"id": "g1", "league": "NFL", "away": {"team": "Green Bay Packers", "label": "Packers"},
            "home": {"team": "Chicago Bears", "label": "Bears"}, "starts_at": (NOW + timedelta(hours=5)).isoformat(),
            "status": "upcoming", "picks": 1, "results": 0, "posts": 1, "activity": 2}


STORY = post(11, "Marcus", FULL, "Three things that decide Packers at Bears")
TAKE = post(8, "Marcus", "Bears defense at home in January is a different team. Green Bay has to run the ball to keep up.")


def zoo(items=None):
    stamp = int(NOW.timestamp() * 1000)
    routes.update({
        ("GET", "/root-zoo"): (200, {"items": [TAKE, STORY] if items is None else items, "more": False, "as_of": stamp}),
        ("GET", "/root-zoo/pick-activity"): (200, {"items": [], "more": False, "as_of": stamp}),
        ("GET", "/root-zoo/teams"): (200, {"teams": [{"team": "Chicago Bears", "league": "NFL"}]}),
        ("GET", "/root-zoo/team-hubs"): (200, {"hubs": []}),
        ("GET", "/root-zoo/games"): (200, {"games": [game()]}),
        ("GET", "/root-zoo/game"): (200, {"game": game()}),
        ("GET", "/root-zoo/site-activity"): (200, {"polls": [], "trivia": None}),
        ("GET", "/root-zoo/daily-pickem"): (200, {"date": NOW.date().isoformat(), "games": []}),
        ("GET", "/root-zoo/daily-pickem/leaderboard"): (200, {"items": [], "more": False}),
        ("GET", "/root-zoo/streaks"): (200, {"items": [], "sports": [], "more": False}),
        ("GET", "/root-zoo/contest"): (200, {"contest": None}),
    })


def built(page):
    """The shell with the server's blocks in place, the way routes/zooPages.js puts them."""
    html = (REPO / "root-zoo/index.html").read_text(encoding="utf8")
    html = re.sub(r'<title>.*?</title>|<meta name="description"[^>]*>|<link rel="canonical"[^>]*>|<meta name="robots"[^>]*>'
                  r'|<meta (?:property|name)="(?:og|twitter):[^>]*>', "", html, flags=re.S)
    html = html.replace("<head>", "<head>" + page["head"], 1).replace('"./', '"/root-zoo/')
    html = html.replace("<main>", "<main>" + page["top"], 1).replace("</main>", page["end"] + "</main>", 1)
    html = html.replace('<div id="start"', '<div id="start" hidden', 1)
    return html.replace("https://api.trustmyrecord.com", ORIGIN)


def open_page(b, n, w, member, key, items=None, query="", scripts=True):
    t = Tab(b, n, w, member)
    if not scripts:
        t.ctx.close()
        t.ctx = b.new_context(viewport={"width": w, "height": 844}, java_script_enabled=False, service_workers="block")
        t.page = t.ctx.new_page()
    zoo(items)
    pages = {one["path"]: one for one in PAGES.values()}

    def serve(route):
        one = pages[urlsplit(route.request.url).path]
        route.fulfill(status=one["status"], content_type="text/html; charset=utf-8", body=built(one))

    t.ctx.route(lambda url: urlsplit(url).path in pages, serve)
    if PAGES[key]["status"] != 200:  # the browser itself reports the page's own 404
        t.page.remove_listener("console", t.seen)
    return t, t.go(PAGES[key]["path"] + query)


def heading(page):
    return re.sub(r"<[^>]+>", "", re.search(r"<h1>(.*?)</h1>", page["top"], re.S)[1])


def drawn(p):
    p.wait_for_selector("#start", state="hidden")
    until(lambda: p.evaluate("document.querySelector('#stream').textContent.trim().length > 0"), "the app drew", p)


def title_of(key):
    import html
    return html.unescape(re.search(r"<title>(.*?)</title>", PAGES[key]["head"], re.S)[1])


def one_page(b, n, w, member, key, num, landed):
    t, p = open_page(b, n, w, member, key)
    drawn(p)
    p.wait_for_function(landed)
    assert p.locator("h1").count() == 1, "one main heading"
    assert p.locator("h1").inner_text() == heading(PAGES[key]).replace("&#39;", "'"), p.locator("h1").inner_text()
    assert p.locator("h1").is_visible() and p.locator("#pageEnd").is_visible()
    assert p.title() == title_of(key), p.title()
    assert urlsplit(p.url).path == PAGES[key]["path"], p.url
    t.layout(TAPS)
    t.shot(num + (0 if member else 1), key + ("-member" if member else "-guest"))
    return t, p


def team_page(b, n, w):
    for m in (True, False):
        t, p = one_page(b, n, w, m, "team", 1, "/Bears defense/.test(document.querySelector('#stream').textContent)")
        assert p.locator("#pageBody").count() == 0, "the server's list goes once the feed is drawn"
        assert p.locator('.zpage a[href="/nfl-simulator/teams/chicago-bears/"]').is_visible()
        t.close()


def game_page(b, n, w):
    for m in (True, False):
        t, p = one_page(b, n, w, m, "game", 3, "/Packers/.test(document.querySelector('#compose').textContent + document.querySelector('#stream').textContent)")
        assert ("GET", "/root-zoo/game") in [(x, y) for x, y, _ in log], "opened the Game Room"
        t.close()


def story_page(b, n, w):
    for m in (True, False):
        t, p = open_page(b, n, w, m, "story", [STORY])
        drawn(p)
        p.wait_for_selector("#stream article")
        assert p.locator("article.story").is_visible() and "Third, patience" in p.locator("article.story").inner_text()
        assert not p.locator("#stream .story").first.is_visible(), "the article is on the page once"
        assert p.locator("h1").count() == 1 and p.title() == title_of("story")
        t.layout(TAPS)
        t.shot(5 if m else 6, "story-" + ("member" if m else "guest"))
        t.close()


def post_page(b, n, w):
    for m in (True, False):
        t, p = open_page(b, n, w, m, "post", [TAKE])
        drawn(p)
        p.wait_for_selector("#stream article")
        assert p.locator("#pageBody").count() == 0 and p.locator("h1").count() == 1
        t.layout(TAPS)
        t.shot(7 if m else 8, "post-" + ("member" if m else "guest"))
        t.close()


def boards(b, n, w):
    for m in (True, False):
        t, p = one_page(b, n, w, m, "streaks", 9, "true")
        until(lambda: any(y == "/root-zoo/streaks" for _, y, _ in log), "the streak board opened", p)
        t.close()
        t, p = one_page(b, n, w, m, "pickem", 11, "true")
        p.wait_for_selector("#pickemNow", state="attached")
        t.close()


def lost_page(b, n, w):
    t, p = open_page(b, n, w, False, "lost")
    p.wait_for_selector("h1")
    assert "not available" in p.locator("h1").inner_text()
    drawn(p)
    assert p.locator("#pageTop").is_visible(), "the message stays above the feed"
    t.layout(TAPS)
    t.shot(13, "missing-page")
    t.close()


def leaving_and_back(b, n, w):
    t, p = open_page(b, n, w, True, "team")
    drawn(p)
    p.evaluate("() => [...document.querySelectorAll('[data-a=home],[data-a=view][data-v=all]')].find(e => e.offsetParent).click()")
    until(lambda: urlsplit(p.url).path == "/root-zoo/" and not urlsplit(p.url).query, "the address left the page", p)
    until(lambda: not p.locator("#pageTop").is_visible() and not p.locator("#pageEnd").is_visible(), "the page's words left", p)
    assert p.title() == "The Root Zoo | TrustMyRecord", p.title()
    p.evaluate("history.back()")
    until(lambda: urlsplit(p.url).path == PAGES["team"]["path"] and p.locator("#pageTop").is_visible(), "Back restores the page", p)
    assert p.title() == title_of("team")
    t.close()


def removed_story(b, n, w):
    """Taken down or blocked since the page was cached: the app's answer wins."""
    t, p = open_page(b, n, w, True, "story", [])
    p.wait_for_selector("#start", state="hidden")
    until(lambda: "Third, patience" not in p.locator("main").inner_text(), "the old text goes", p)
    t.close()


def feed_links(b, n, w):
    t = Tab(b, n, w, True)
    zoo()
    p = t.go("/root-zoo/")
    p.wait_for_selector(".readon")
    assert p.get_attribute(".readon", "href") == PAGES["story"]["path"], p.get_attribute(".readon", "href")
    t.layout(".readon")
    t.shot(14, "feed-story-link")
    t.close()


def no_scripts(b, n, w):
    for key in ("team", "game", "story", "post", "streaks", "pickem"):
        t, p = open_page(b, n, w, False, key, scripts=False)
        words = p.locator("main").inner_text()
        assert p.locator("h1").count() == 1 and len(words) > 250, (key, words[:200])
        assert "Loading" not in words, key
        t.ctx.close()


def fallback(b, n, w):
    """Until the server answers these addresses, the site's own 404 page opens the same thing in the feed."""
    cases = {"/root-zoo/teams/nfl/chicago-bears/": "team=Chicago+Bears", "/root-zoo/teams/mlb/st-louis-cardinals/": "team=St.+Louis+Cardinals",
             "/root-zoo/stories/three-things-that-decide-packers-at-bears-11/": "post=11", "/root-zoo/post/8/?ref=dana": "post=8&ref=dana",
             "/root-zoo/pick/52/?ref=dana": "receipt=52&ref=dana", "/root-zoo/streaks/nfl/": "board=streaks&sport=NFL",
             "/root-zoo/daily-pickem/": "board=pickem", "/root-zoo/games/nfl/a-vs-b-2027-01-03/": ""}
    page404 = (REPO / "404.html").read_text(encoding="utf8").replace("https://api.trustmyrecord.com", ORIGIN)
    for path, want in cases.items():
        ctx = b.new_context(viewport={"width": w, "height": 844}, service_workers="block")
        went = []
        ctx.route(lambda url: urlsplit(url).path.startswith("/root-zoo/") and urlsplit(url).path != "/root-zoo/",
                  lambda r: r.fulfill(status=404, content_type="text/html", body=page404))
        ctx.route(lambda url: urlsplit(url).path == "/root-zoo/", lambda r: (went.append(r.request.url), r.fulfill(content_type="text/html", body="ok")))
        p = ctx.new_page()
        try:
            p.goto(ORIGIN + path, wait_until="domcontentloaded")
        except Exception:
            pass  # the page moves on before it finishes loading, which is the point
        until(lambda: went, path, p)
        assert urlsplit(went[0]).query == want, (path, went)
        ctx.close()


if __name__ == "__main__":
    run([team_page, game_page, story_page, post_page, boards, lost_page, leaving_and_back, removed_story, feed_links, no_scripts, fallback])
