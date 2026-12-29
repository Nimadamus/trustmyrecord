"""Packet 27 browser test: cancel survey, 30 day pause, resume, Watchdog Unlock, per person events.

Run: python -B tests/pro-packet27-client.py [--shots DIR] [case names]
Serves the repo from a local server that also plays the API, in WebKit and Chromium at 1440 and 390.
Nothing leaves this machine: every other host goes to a dead proxy.
Pictures are named by page width, for example 1440-01-cancel-survey-top.png.
"""
import json
import re
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from mimetypes import guess_type
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

REPO = Path(__file__).resolve().parents[1]
SHOTS = Path(sys.argv[sys.argv.index("--shots") + 1]) if "--shots" in sys.argv else None
PAID_TO, BACK_ON = "2027-01-20T18:00:00.000Z", "2027-02-20T18:00:00.000Z"
OFFER = {"paused_from": PAID_TO, "resumes_at": "2027-02-20T17:00:00.000Z", "next_charge_at": BACK_ON}
NO_PAUSE = {"paused": False, "paused_from": None, "resumes_at": None, "next_charge_at": None,
            "skipped_month_started": False, "available": True, "offer": OFFER, "next_available_at": None}
PAUSED = {**NO_PAUSE, **OFFER, "paused": True, "available": False, "offer": None}
USER = {"id": 7, "username": "fixture", "display_name": "Fixture"}
state, log = {}, []


def sub(**k):
    return {"tier": "pro", "status": "active", "source": "stripe", "billing_period": "monthly", "amount": 4999,
            "cancel_at_period_end": False, "current_period_end": PAID_TO, **k}


def api(method, path, body):
    log.append((method, path, body))
    if path in state.get("fail", {}):
        return state["fail"][path]
    s, p = state.get("sub"), state.get("pause")
    if path == "/premium/me":
        return 200, {"checkout_open": True, "can_manage_billing": bool(s or p), "subscription": s, "pause": p}
    if path == "/premium/pause":
        state["pause"] = dict(PAUSED)
        return 200, {"ok": True, **OFFER}
    if path == "/premium/cancel":
        if s:
            s["cancel_at_period_end"] = True
        elif p:
            p["ending"] = True
        return 200, {"ok": True, "access_until": PAID_TO if s else None}
    if path == "/premium/resume":
        if s and s["cancel_at_period_end"]:
            s["cancel_at_period_end"] = False
            return 200, {"ok": True}
        if not s:
            if not (p and p.pop("ending", None)):
                return 409, {"error": "Your skipped month has started.", "code": "pause_started"}
            return 200, {"ok": True}
        state.update(sub=sub(), pause={**NO_PAUSE, "available": False, "offer": None, "next_available_at": BACK_ON})
        return 200, {"ok": True}
    if path == "/premium/upgrade":
        return 200, {"url": "/__stripe", "session_id": "cs_fixture"}
    if path == "/pro/watchdog/reveal":
        return 200, {"pro": bool(state.get("sub"))}
    if path == "/pro/pending-board/summary":
        return 200, {"picks": 214, "handicappers": 61, "proven_handicappers": 20, "consensus_games": 9}
    if path == "/simulator-runs/status":
        return 200, {"metered": True, "freeAvailable": False, "remaining": 0, "cost": 5, "balance": 0}
    if path == "/auth/me":
        return 200, {"user": USER}
    if path in ("/activation/pro-event", "/activation/pulse", "/activation/milestone"):
        return 202, {"ok": True}
    return 200, {}


class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def out(self, code, body, kind):
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        self.go("POST")

    def do_GET(self):
        self.go("GET")

    def go(self, method):
        raw = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        path = urlsplit(self.path).path
        if path.startswith("/api/"):
            try:
                body = json.loads(raw or b"{}")
            except ValueError:
                body = {}
            body = {**body, "_auth": bool(self.headers.get("Authorization"))} if isinstance(body, dict) else {}
            code, data = api(method, path[4:], body)
            return self.out(code, json.dumps(data).encode(), "application/json")
        if path == "/__stripe":
            return self.out(200, b"<!doctype html><title>stripe</title>checkout", "text/html")
        f = REPO / path.lstrip("/")
        if f.is_dir():
            f = f / "index.html"
        # Pages load a published copy with a hash in its name; serve the source being tested instead.
        src = f.with_name(re.sub(r"\.[0-9a-f]{12}\.js$", ".js", f.name))
        if src.name in ("tmr-pro-funnel.js", "sim-auth-gate.js"):
            f = src
        if f.is_file():
            data = f.read_bytes()
        else:  # a sparse checkout keeps most pictures in git only
            got = subprocess.run(["git", "show", "HEAD:" + f.relative_to(REPO).as_posix()], cwd=REPO, capture_output=True,
                                 creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            if got.returncode or got.stdout.startswith(b"tree HEAD:"):
                return self.out(404, b"", "text/plain")
            data = got.stdout
        if f.suffix in (".html", ".js"):
            data = data.replace(b"https://api.trustmyrecord.com", ORIGIN.encode())
            data = data.replace(b"http://localhost:3000", ORIGIN.encode())  # what some scripts use off the live site
            data = data.replace(b"https://trustmyrecord.com/api", ORIGIN.encode() + b"/api")
        self.out(200, data, guess_type(f.name)[0] or "application/octet-stream")


srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
srv.handle_error = lambda *a: None  # a closed tab drops its open connections
ORIGIN = "http://127.0.0.1:%d" % srv.server_port
threading.Thread(target=srv.serve_forever, daemon=True).start()
results = []


class Tab:
    def __init__(self, browser, name, width, member, **st):
        state.clear()
        state.update(st)
        log.clear()
        self.ctx = browser.new_context(viewport={"width": width, "height": 844 if width == 390 else 900},
                                       has_touch=width == 390, service_workers="block")
        if member:
            self.ctx.add_init_script("""if (!sessionStorage.fx) { sessionStorage.fx = 1;
              for (const k of ['trustmyrecord_token','accessToken','access_token','token','tmr_token','trustmyrecord_refresh_token','refreshToken'])
                localStorage.setItem(k, 'x.' + btoa(JSON.stringify({exp: 4102444800, userId: 7})) + '.x');
              for (const k of ['currentUser','trustmyrecord_session','tmr_current_user'])
                localStorage.setItem(k, '%s'); }""" % json.dumps({**USER, "user": USER}))
        self.page, self.name, self.width, self.errors = self.ctx.new_page(), name, width, []
        self.page.on("pageerror", lambda e: self.errors.append("pageerror " + str(e)))
        self.page.on("console", self.seen)

    def seen(self, m):
        # Fonts, analytics and logos live on other hosts, which this test cuts off on purpose.
        url = (m.location or {}).get("url", "")
        if m.type == "error" and "127.0.0.1" in (m.text + url):
            self.errors.append(m.text[:200] + " " + url)

    def go(self, path):
        self.page.goto(ORIGIN + path, wait_until="domcontentloaded")
        return self.page

    def shot(self, n, label):
        if SHOTS and self.name == ("webkit" if self.width == 390 else "chromium"):
            self.page.wait_for_timeout(500)
            self.page.screenshot(path=str(SHOTS / ("%d-%02d-%s.png" % (self.width, n, label))))

    def layout(self, sel):
        """No sideways scroll; on a phone every visible control in `sel` is at least 44px tall."""
        assert self.page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "page scrolls sideways"
        small = self.page.evaluate("""s => [...document.querySelectorAll(s)].filter(e => e.offsetParent !== null)
            .map(e => [e.id || e.textContent.trim().slice(0, 30), Math.round(e.getBoundingClientRect().height * 10) / 10, e.scrollWidth - e.clientWidth])
            .filter(r => (innerWidth < 500 && r[1] < 44) || r[2] > 1)""", sel)
        assert not small, small

    def close(self):
        self.ctx.close()
        assert not self.errors, self.errors


def sent(path):
    return [b for m, p, b in list(log) if m == "POST" and p == path]


def until(fn, what, page, secs=12):
    end = time.time() + secs
    while time.time() < end:
        if fn():
            return
        page.wait_for_timeout(100)
    raise AssertionError("never happened: " + what)


def events(name):
    return [b for b in sent("/activation/pro-event") if b["event"] == name]


CARD = "#proResume, #proCancel, #proManage"
DIALOG = "#proCancelDialog .pcd-opt, #proCancelDialog button, #proCancelDialog textarea"


def open_survey(t):
    p = t.go("/premium/")
    p.wait_for_selector("#proCancel:visible")
    p.click("#proCancel")
    p.wait_for_selector("#proCancelDialog[open]")
    return p


def cancel_flow(b, n, w):
    t = Tab(b, n, w, True, sub=sub(), pause=dict(NO_PAUSE))
    p = open_survey(t)
    assert p.locator("#pcdReasons input[type=radio]").count() == 7
    assert [x.strip() for x in p.locator("#pcdReasons .pcd-opt").all_inner_texts()] == [
        "Didn't use it enough / forgot to come back", "Need more sports (e.g., College Basketball, College Football, UFC)",
        "Only needed it for a specific game or weekend", "Simulators or tools weren't what I expected",
        "Price feels too high for what I'm using", "Technical issue or bug", "Other"]
    t.layout(DIALOG)
    text = p.inner_text("#pcdPauseText")
    assert re.search(r"Jan\w* 20, 2027", text) and re.search(r"Feb\w* 20, 2027", text) and "$49.99" in text, text
    assert not re.search(r"discount|coupon|% off", p.inner_text("#proCancelDialog"), re.I)
    assert p.evaluate("document.getElementById('pcdPauseBtn').compareDocumentPosition(document.getElementById('pcdSubmit')) & 4"), \
        "pause sits above the final cancel button"
    t.shot(1, "cancel-survey-top")
    p.click("#pcdSubmit")
    assert "reason" in p.inner_text("#pcdErr") and not sent("/premium/cancel")
    p.click("#pcdReasons .pcd-opt >> nth=1")
    assert p.inner_text("#pcdErr") == "", "the warning clears once a reason is picked"
    for blank in ("", "   ", "no"):
        p.fill("#pcdComment", blank)
        p.click("#pcdSubmit")
        assert "sentence" in p.inner_text("#pcdErr") and not sent("/premium/cancel"), "a written reason is required"
    t.shot(16, "cancel-survey-sentence-required")
    p.fill("#pcdComment", "College basketball sims")
    assert p.inner_text("#pcdErr") == "", "the warning clears once they write"
    p.locator("#pcdSubmit").scroll_into_view_if_needed()
    t.shot(2, "cancel-survey-pause-option")
    p.click("#pcdSubmit")
    until(lambda: sent("/premium/cancel"), "cancel request", p)
    c = sent("/premium/cancel")[0]
    assert (c["reason"], c["comment"]) == ("more_sports", "College basketball sims")
    p.wait_for_selector("#proCancelDialog", state="hidden")
    p.wait_for_selector("#proResume:visible")
    assert not sent("/premium/pause")
    p.wait_for_timeout(3500)
    assert not events("pricing_view"), "a member is not a buyer"
    t.close()


def pause_flow(b, n, w):
    t = Tab(b, n, w, True, sub=sub(), pause=dict(NO_PAUSE))
    p = open_survey(t)
    p.click("#pcdPauseBtn")
    until(lambda: sent("/premium/pause"), "pause request", p)
    p.wait_for_selector("#proResume:visible")
    assert not sent("/premium/cancel")
    facts = p.inner_text("#pdxFacts")
    assert "paused" in facts.lower() and "2027" in facts, facts
    t.layout(CARD)
    p.evaluate("document.getElementById('proStatus').scrollIntoView()")
    t.shot(3, "paused-membership")
    p.click("#proResume")
    until(lambda: sent("/premium/resume"), "resume request", p)
    assert sent("/premium/resume")[0] == {"_auth": True}, "resume sends nothing but the sign in"
    p.wait_for_selector("#proResume", state="hidden")
    # Already used: the offer becomes a date, and cancel is still there.
    p.click("#proCancel")
    assert not p.is_visible("#pcdPauseBtn") and "90 days" in p.inner_text("#pcdPauseText")
    assert p.is_enabled("#pcdSubmit")
    t.close()


def pause_error_never_blocks(b, n, w):
    t = Tab(b, n, w, True, sub=sub(), pause=dict(NO_PAUSE), fail={"/premium/pause": (503, {"error": "Not right now."})})
    p = open_survey(t)
    p.click("#pcdPauseBtn")
    p.wait_for_function("document.getElementById('pcdErr').textContent === 'Not right now.'")
    p.click("#pcdReasons .pcd-opt >> nth=6")
    p.fill("#pcdComment", "Season is over for me")
    p.click("#pcdSubmit")
    until(lambda: sent("/premium/cancel"), "cancel after a failed pause", p)
    p.wait_for_selector("#proCancelDialog", state="hidden")
    t.errors = [e for e in t.errors if "503" not in e]
    t.close()


def skipped_month(b, n, w):
    t = Tab(b, n, w, True, pause={**PAUSED, "skipped_month_started": True})
    p = t.go("/premium/")
    p.wait_for_selector("#proCancel:visible")
    assert not p.is_visible("#proResume"), "nothing to resume by hand once the skipped month has started"
    card = p.inner_text("#proStatus")
    assert "restarts automatically" in card and re.search(r"Feb\w* 20, 2027", card) and "cancel any time" in card, card
    assert "resume" not in card.lower(), card
    assert not p.is_visible("#proHeroCta") and not p.is_visible("#proHeroPrice")
    t.layout(CARD)
    p.evaluate("document.getElementById('proStatus').scrollIntoView()")
    t.shot(4, "paused-pro-off")
    p.wait_for_timeout(3300)
    assert not sent("/premium/upgrade") and not events("pricing_view")
    assert not sent("/premium/resume")
    t.close()


def pause_starts_while_open(b, n, w):
    """The paid time runs out with the page open: the old button is refused and the page redraws."""
    t = Tab(b, n, w, True, sub=sub(), pause=dict(PAUSED))
    p = t.go("/premium/")
    p.wait_for_selector("#proResume:visible")
    state.update(sub=None, pause={**PAUSED, "skipped_month_started": True})
    p.click("#proResume")
    p.wait_for_selector("#proResume", state="hidden")
    assert "restarts automatically" in p.inner_text("#proStatus") and p.is_visible("#proCancel")
    t.errors = [e for e in t.errors if "409" not in e]
    t.close()


def skipped_month_cancel(b, n, w):
    t = Tab(b, n, w, True, pause={**PAUSED, "skipped_month_started": True})
    p = open_survey(t)
    assert not p.is_visible("#pcdPause")
    p.click("#pcdReasons .pcd-opt >> nth=0")
    p.fill("#pcdComment", "Season is over for me")
    p.click("#pcdSubmit")
    until(lambda: sent("/premium/cancel"), "cancel while paused", p)
    p.wait_for_selector("#proCancel", state="hidden")
    assert "Invalid Date" not in p.inner_text("body")
    assert p.text_content("#proResume").strip() == "Undo cancellation", p.text_content("#proResume")
    p.click("#proResume")
    p.wait_for_selector("#proResume", state="hidden")
    assert "restarts automatically" in p.inner_text("#proStatus")
    t.close()


def open_preview(t):
    p = t.go("/leaderboards/")
    p.wait_for_selector("#tpfLb")
    p.click("#tpfLb")
    return p


def unlock_signed_in(b, n, w):
    t = Tab(b, n, w, True)
    p = open_preview(t)
    p.wait_for_selector("#tpfUnlock")
    until(lambda: events("watchdog_preview_open"), "preview event", p)
    assert not events("watchdog_unlock_click"), "opening is not unlocking"
    assert p.locator(".tpf-ov .tpf-lock").count() >= 1 and not sent("/pro/watchdog/reveal")
    t.layout("#tpfUnlock, .tpf-ov .tpf-x")
    p.wait_for_load_state("networkidle")  # WebKit reports a request cut off by leaving the page as an error
    t.shot(5, "watchdog-preview")
    p.click("#tpfUnlock")
    p.wait_for_url("**/__stripe")
    assert len(sent("/premium/upgrade")) == 1
    u = sent("/premium/upgrade")[0]
    assert (u["tier"], u["billing_period"], u["entry"]) == ("pro", "monthly", "watchdog_preview") and u["_auth"]
    e = events("watchdog_unlock_click")
    assert len(e) == 1 and e[0]["_auth"] and re.fullmatch(r"[A-Za-z0-9_-]{8,64}", e[0]["session"])
    assert e[0]["session"] == events("watchdog_preview_open")[0]["session"]
    pulses = [x["milestone"] for x in sent("/activation/pulse") if x.get("detail") == "watchdog_preview"]
    assert pulses.count("pro_prompt_click") == 1 and "checkout_started" in pulses, pulses
    t.close()


def unlock_failure(b, n, w):
    t = Tab(b, n, w, True, fail={"/premium/upgrade": (503, {"error": "Checkout is paused for a minute."})})
    p = open_preview(t)
    p.click("#tpfUnlock")
    p.wait_for_selector("#tpfUnlockErr:visible")
    assert p.inner_text("#tpfUnlockErr") == "Checkout is paused for a minute." and p.is_enabled("#tpfUnlock")
    t.shot(6, "watchdog-checkout-error")
    t.errors = [e for e in t.errors if "503" not in e]
    t.close()


def unlock_signed_out(b, n, w):
    t = Tab(b, n, w, False)
    p = open_preview(t)
    p.click("#tpfUnlock")
    p.wait_for_url("**/register/**")
    assert "plan=monthly" in p.url and "watchdog_preview" in p.url and not sent("/premium/upgrade")
    assert json.loads(p.evaluate("localStorage.getItem('tmr_pro_intent')"))["plan"] == "monthly"
    e = events("watchdog_unlock_click")
    assert len(e) == 1 and not e[0]["_auth"]
    t.close()


def signup_continues_to_stripe(b, n, w):
    """What the visitor lands on after signing up: Stripe opens by itself, credited to the Watchdog."""
    t = Tab(b, n, w, True)
    t.ctx.add_init_script("if (!sessionStorage.fy) { sessionStorage.fy = 1; localStorage.setItem('tmr_pro_intent', JSON.stringify({plan:'monthly', at: Date.now()})); }")
    p = t.go("/premium/?src=watchdog_preview")
    p.wait_for_url("**/__stripe")
    assert sent("/premium/upgrade")[0]["entry"] == "watchdog_preview"
    t.close()


def pro_member_preview(b, n, w):
    t = Tab(b, n, w, True, sub=sub(), pause=dict(NO_PAUSE))
    p = open_preview(t)
    p.wait_for_function("!/Loading/.test(document.getElementById('tpfBody').textContent)")
    p.wait_for_timeout(500)
    assert not p.locator("#tpfUnlock").count()
    assert not events("watchdog_preview_open") and not events("watchdog_unlock_click")
    t.close()


def pricing_view(b, n, w):
    for member in (True, False):
        t = Tab(b, n, w, member)
        p = t.go("/premium/")
        until(lambda: events("pricing_view"), "pricing view", p)
        p.wait_for_timeout(800)
        assert len(events("pricing_view")) == 1 and events("pricing_view")[0]["_auth"] is member
        t.layout("#proHeroCta")
        t.close()


def sim_limit(b, n, w):
    t = Tab(b, n, w, True)
    p = t.go("/mlb-simulator/")
    p.wait_for_function("window.TMRSimGate && TMRSimGate.isLoggedIn()")
    p.evaluate("void TMRSimGate.authorizeRun({trigger: 'test'})")
    p.wait_for_selector("#tsgMeterPro")
    until(lambda: events("sim_limit_hit"), "limit event", p)
    e = events("sim_limit_hit")
    assert len(e) == 1 and e[0]["_auth"] and e[0]["simulator"] == "mlb" and e[0]["entry"] == "sim_meter", e
    p.wait_for_load_state("networkidle")  # WebKit reports a request cut off by leaving the page as an error
    p.click("#tsgMeterPro")
    p.wait_for_url("**/__stripe")
    assert sent("/premium/upgrade")[0]["entry"] == "sim_meter"
    t.close()


CASES = [cancel_flow, pause_flow, pause_error_never_blocks, skipped_month, pause_starts_while_open, skipped_month_cancel, unlock_signed_in, unlock_failure,
         unlock_signed_out, signup_continues_to_stripe, pro_member_preview, pricing_view, sim_limit]
only = [a for a in sys.argv[1:] if a in {c.__name__ for c in CASES}]

with sync_playwright() as pw:
    for engine in ("chromium", "webkit"):
        browser = getattr(pw, engine).launch(headless=True, proxy={"server": "http://127.0.0.1:9", "bypass": "127.0.0.1"})
        for width in (1440, 390):
            for case in CASES:
                if only and case.__name__ not in only:
                    continue
                try:
                    case(browser, engine, width)
                    results.append(True)
                    print("PASS", engine, width, case.__name__, flush=True)
                except Exception as e:
                    results.append(False)
                    print("FAIL", engine, width, case.__name__, type(e).__name__, str(e)[:500].replace("\n", " "), flush=True)
        browser.close()
print("%d passed, %d failed" % (results.count(True), results.count(False)))
sys.exit(0 if results and all(results) else 1)
