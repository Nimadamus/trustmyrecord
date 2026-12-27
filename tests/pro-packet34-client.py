"""Packet 34 browser test: All opens with people and picks anyone can read, never a locked pick; the Picks tab shows one line
per member per day for hidden open picks; a graded day on All is one line with its plays behind a button.
Reuses the packet 33 fixture.

Run: python -B tests/pro-packet34-client.py [--shots DIR] [engine] [width] [case names]
"""
from pathlib import Path
from urllib.parse import parse_qs

_p33 = (Path(__file__).with_name("pro-packet33-client.py")).read_text(encoding="utf-8")
exec(compile(_p33.split("def feed_first")[0].replace("__file__", repr(str(Path(__file__)))), "pro-packet33-client.py", "exec"))
asked = threading.local()
_go = H.go


def with_query(self, method):
    asked.q = {k: v[0] for k, v in parse_qs(urlsplit(self.path).query).items()}
    _go(self, method)


H.go = with_query
YESTERDAY = (NOW - timedelta(days=1)).date().isoformat()
CONTROLS = "#stream summary, #stream .actions button"  # the card menu has its own wider touch area (packet 32 checks it)


def site(i, text, team, sport):
    return {**post(i, "TMRCommunity", text, sport), "user_id": 3120, "display_name": "TMR Community", "author_is_official_bot": True, "context_team": team}


def graded(i, name, results, league="NFL"):
    c = picks(i, name, [("Team %d -%d.5" % (n, n + 1), "Spread", league, "Away at Home") for n in range(len(results))])
    won, lost = results.count("won"), results.count("lost")
    for p, r in zip(c["picks"], results):
        p.update(status=r)
    return {**c, "day": YESTERDAY, "open": 0, "won": won, "lost": lost, "push": 0, "day_units": round(won * .91 - lost, 2), "league": league}


def lock(i, name, n, when=None):
    return {"user_id": i, "day": when or NOW.date().isoformat(), "picks": n, "username": name.lower(), "display_name": name, "author_is_official_bot": False}


def real(b, n, w, locked=None, member=True, path="/root-zoo/", feed=None, cards=None):
    """What the server answers now: people first and one site card after three; locked picks only with mode=open."""
    t = Tab(b, n, w, member)
    watch(t.page)
    account()
    t.modes = []
    routes[("GET", "/root-zoo/daily-pickem")] = (200, slate())
    routes[("GET", "/root-zoo")] = (200, {"items": feed if feed is not None else [
        post(1, "Marcus", "Bengals secondary is thin today.", "NFL"), post(2, "Renee", "Lakers bench has to win its minutes.", "NBA"),
        post(3, "Tomas", "Who else is up early for a full day of games?", None),
        site(4, "NFL game day thread: Jacksonville Jaguars at Dallas Cowboys\n\nDrop your prediction before it starts.", "Dallas Cowboys", "NFL"),
        post(5, "Kay", "Eagles by a lot.", "NFL")], "more": False, "as_of": 1})
    opens = [picks(61, "Dana", [("Jaguars +3.5", "Spread", "NFL", "Jaguars at Cowboys")]), picks(62, "Omar", [("Spurs -5.5", "Spread", "NBA", "Hawks at Spurs")]),
             picks(63, "Lee", [("Eagles", "Moneyline", "NFL", "49ers at Eagles")])]
    done = [graded(64, "Betty", ["won", "won", "lost", "won", "won"]), graded(65, "Solo", ["won"])]
    void = {**graded(66, "Voided", ["void", "void"]), "won": 0, "lost": 0, "day_units": None}

    def cards_for(_):
        m = asked.q.get("mode")
        t.modes.append(m)
        got = {"open": opens, "results": done, "all": opens + done + [void]}[m]
        return 200, {"items": json.loads(json.dumps(cards if cards is not None else got)), "more": False, "as_of": 1,
                     **({"locked": locked if locked is not None else [lock(70, "Sloane", 8)]} if m == "open" else {})}
    routes[("GET", "/root-zoo/pick-activity")] = cards_for
    p = t.go(path)
    p.wait_for_selector("#stream article, #stream .blank")
    p.wait_for_timeout(500)
    return t, p


def tab(p, name):
    p.locator("[data-a=view][data-v=%s]:visible" % name).first.click()
    p.wait_for_timeout(500)


def all_is_readable(b, n, w):
    t, p = real(b, n, w)
    text = p.text_content("#stream")
    assert "Locked a pick" not in text and "verified picks" not in text and not p.locator("#stream .lockline").count(), text[:400]
    keys = order(p)
    assert keys[:3] == ["post:1", "post:2", "post:3"], keys
    assert "post:4" in keys and "Voided" not in text, keys
    assert t.modes[0] == "all", t.modes
    t.layout(CONTROLS)
    t.close()


def graded_day_is_one_line(b, n, w):
    t, p = real(b, n, w, cards=[graded(64, "Betty", ["won", "won", "lost", "won", "won"]), graded(65, "Solo", ["won"])],
                feed=[post(i, "Fan%d" % i, "Take number %d for today." % i, None) for i in range(1, 10)])
    card = p.locator("#stream .pickday", has=p.locator(".recap"))
    assert card.count() == 1, "one pick is not a slate"
    said = card.locator(".recap b").text_content()
    assert said == "@betty went 4\u20131 (+2.64u) on NFL", said
    assert card.locator("li").first.is_hidden(), "plays wait"
    card.locator("summary").click()
    assert card.locator("li:visible").count() == 5
    t.layout(CONTROLS)
    t.close()


def recap_on_a_busy_day(b, n, w):
    """The first eight cards are all open: the next page is read, so a graded slate still shows near the top."""
    busy = [picks(80 + i, "Busy%d" % i, [("Team %d +3.5" % i, "Spread", "NFL", "Away at Home")]) for i in range(8)]
    asks = []

    def pages(_):
        asks.append((asked.q.get("offset"), asked.q.get("mode")))
        at = int(asked.q.get("offset") or 0)
        got = busy if at == 0 else [graded(64, "Betty", ["won", "won", "lost", "won", "won"])] if at == 8 else [graded(65, "Late", ["won", "won"])]
        return 200, {"items": json.loads(json.dumps(got)), "more": True, "as_of": 1}
    t, p = real(b, n, w, feed=[post(i, "Fan%d" % i, "Take number %d for today." % i, None) for i in range(1, 10)])
    routes[("GET", "/root-zoo/pick-activity")] = pages
    p.reload()
    p.wait_for_selector("#stream article")
    p.wait_for_timeout(500)
    assert asks == [("0", "all"), ("8", "all")], asks
    assert p.locator("#stream .recap").count() == 1, order(p)
    t.layout(CONTROLS)
    t.close()


def locked_is_one_line(b, n, w):
    t, p = real(b, n, w)
    tab(p, "picks")
    line = p.locator("#stream .lockline")
    assert line.count() == 1 and t.modes[-1] == "open", t.modes
    said = " ".join(line.text_content().split())
    assert "@sloane locked 8 verified picks today" in said and "Details reveal once graded" in said, said
    assert line.bounding_box()["height"] <= (100 if w < 800 else 70), line.bounding_box()
    kinds = p.evaluate("[...document.querySelectorAll('#stream > article')].map(e => e.classList.contains('lockline') ? 'L' : 'P').join('')")
    assert kinds == "PPLP", kinds
    t.layout(CONTROLS)
    tab(p, "results")
    assert not p.locator("#stream .lockline").count()
    tab(p, "all")
    assert not p.locator("#stream .lockline").count()
    t.close()


def many_lines_fold(b, n, w):
    t, p = real(b, n, w, [lock(70 + i, "Member%d" % i, i + 1) for i in range(9)])
    tab(p, "picks")
    assert p.locator("#stream .lockline:visible").count() == 4
    assert "1 verified pick today" in " ".join(p.locator("#stream .lockline").first.text_content().split())
    p.locator("#stream .lockgroup summary").click()
    assert p.locator("#stream .lockline:visible").count() == 9
    t.layout(CONTROLS)
    t.close()


def only_locked(b, n, w):
    """Nobody has an open pick in public: the lines alone, not an empty page."""
    t, p = real(b, n, w, cards=[])
    tab(p, "picks")
    assert p.locator("#stream .lockline").count() == 1 and not p.locator("#stream .blank").count()
    t.close()


def line_menu(b, n, w):
    t, p = real(b, n, w)
    tab(p, "picks")
    key = p.locator("#stream .lockline").get_attribute("data-key")
    before = order(p)
    assert menu(p, key)
    act(p, "hide")
    until(lambda: key not in order(p), "hidden", p)
    r = rules()[-1]
    assert r["action"] == "hide" and r["key"] == key and "NFL" not in json.dumps(r), r
    undo(p, before)
    t.close()


def visitor(b, n, w):
    t, p = real(b, n, w, member=False)
    assert order(p)[:3] == ["post:1", "post:2", "post:3"]
    tab(p, "picks")
    assert p.locator("#stream .lockline").count() == 1
    t.layout(CONTROLS)
    t.close()


def quiet_day(b, n, w):
    """Nothing by people: the site's own cards still fill the page."""
    t, p = real(b, n, w, feed=[site(4, "NFL game day thread: Jaguars at Cowboys", "Dallas Cowboys", "NFL")], cards=[])
    assert "post:4" in order(p) and not p.locator("#stream .blank").count()
    t.close()


CASES = [all_is_readable, graded_day_is_one_line, recap_on_a_busy_day, locked_is_one_line, many_lines_fold, only_locked, line_menu, visitor, quiet_day]
if "--no-run" not in sys.argv:
    run(CASES)
