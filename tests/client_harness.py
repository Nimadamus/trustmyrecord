"""Shared browser test harness: serves the repo from a local server that also plays the API.

A test sets `state[...]`, may add `routes[(METHOD, path)] = (code, body) or fn(body)`, and drives `Tab`.
Nothing leaves this machine: every other host goes to a dead proxy.
"""
import base64
import json
import re
import subprocess
import sys
import threading
import time
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from mimetypes import guess_type
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

REPO = Path(__file__).resolve().parents[1]
SHOTS = Path(sys.argv[sys.argv.index("--shots") + 1]) if "--shots" in sys.argv else None
PAID_TO, BACK_ON = "2027-01-20T18:00:00.000Z", "2027-02-20T18:00:00.000Z"
OFFER = {"paused_from": PAID_TO, "resumes_at": "2027-02-20T17:00:00.000Z", "next_charge_at": BACK_ON}
NO_PAUSE = {"paused": False, "paused_from": None, "resumes_at": None, "next_charge_at": None,
            "skipped_month_started": False, "available": True, "offer": OFFER, "next_available_at": None}
PAUSED = {**NO_PAUSE, **OFFER, "paused": True, "available": False, "offer": None}
USER = {"id": 7, "username": "fixture", "display_name": "Fixture"}
TOKEN = "x." + base64.b64encode(b'{"exp":4102444800,"userId":91}').decode() + ".x"
state, log, routes = {}, [], {}


def sub(**k):
    return {"tier": "pro", "status": "active", "source": "stripe", "billing_period": "monthly", "amount": 4999,
            "cancel_at_period_end": False, "current_period_end": PAID_TO, **k}


def api(method, path, body):
    log.append((method, path, body))
    if (method, path) in routes:
        r = routes[(method, path)]
        return r(body) if callable(r) else r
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
    if path == "/premium/checkout-status":
        return 200, {"open_to_public": True, "pro_monthly_trial_days": 0, **state.get("offer", {})}
    if path == "/auth/pro-start":
        return 201, {"user": {"id": 91, "username": "member_0123456789", "display_name": "member_0123456789"},
                     "accessToken": TOKEN, "refreshToken": TOKEN, "setupPending": True}
    if path == "/auth/pro-start/status":
        return 200, {"pending": state.get("pending", True)}
    if path == "/auth/pro-start/finish":
        state["name"] = body.get("username")
        return 200, {"ok": True, "username": body.get("username")}
    if path == "/premium/upgrade":
        return 200, {"url": "/__stripe", "session_id": "cs_fixture"}
    if path == "/pro/watchdog/reveal":
        return 200, {"pro": bool(state.get("sub"))}
    if path == "/pro/pending-board/summary":
        return 200, {"picks": 214, "handicappers": 61, "proven_handicappers": 20, "consensus_games": 9}
    if path == "/simulator-runs/status":
        return 200, {"metered": True, "freeAvailable": False, "remaining": 0, "cost": 5, "balance": 0}
    if path == "/auth/me":
        return 200, {"user": {**USER, "username": state["name"]} if state.get("name") else USER}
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

    def do_PUT(self):
        self.go("PUT")

    def do_DELETE(self):
        self.go("DELETE")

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
        if f.is_dir() or path.endswith("/"):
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


logos = {}


def logo(route):
    url = route.request.url
    try:
        if url not in logos:
            logos[url] = urlopen(url, timeout=8).read()
        route.fulfill(body=logos[url], content_type="image/png")
    except Exception:
        route.abort()


class Tab:
    def __init__(self, browser, name, width, member, **st):
        state.clear()
        state.update(st)
        log.clear()
        self.ctx = browser.new_context(device_scale_factor=2 if SHOTS else 1, viewport={"width": width, "height": 844 if width < 800 else 900},
                                       has_touch=width < 800, service_workers="block")
        if member:
            self.ctx.add_init_script("""if (!sessionStorage.fx) { sessionStorage.fx = 1;
              for (const k of ['trustmyrecord_token','accessToken','access_token','token','tmr_token','trustmyrecord_refresh_token','refreshToken'])
                localStorage.setItem(k, 'x.' + btoa(JSON.stringify({exp: 4102444800, userId: 7})) + '.x');
              for (const k of ['currentUser','trustmyrecord_session','tmr_current_user'])
                localStorage.setItem(k, '%s'); }""" % json.dumps({**USER, "user": USER}))
        if SHOTS:  # team logos only, so a review picture looks like the real page
            self.ctx.route("https://a.espncdn.com/**", logo)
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
        if SHOTS and self.name == ("webkit" if self.width < 800 else "chromium"):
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


def run(cases, widths=(1440, 430, 390, 375)):
    only = [a for a in sys.argv[1:] if a in {c.__name__ for c in cases}]
    widths = [w for w in widths if str(w) in sys.argv] or widths
    with sync_playwright() as pw:
        for engine in [e for e in ("chromium", "webkit") if e in sys.argv] or ("chromium", "webkit"):
            browser = getattr(pw, engine).launch(headless=True, proxy={"server": "http://127.0.0.1:9", "bypass": "127.0.0.1" + (",a.espncdn.com" if SHOTS else "")})
            for width in widths:
                for case in cases:
                    if only and case.__name__ not in only:
                        continue
                    routes.clear()
                    try:
                        case(browser, engine, width)
                        results.append(True)
                        print("PASS", engine, width, case.__name__, flush=True)
                    except Exception as e:
                        results.append(False)
                        at = [f.lineno for f in traceback.extract_tb(e.__traceback__) if f.filename.endswith("-client.py")]
                        print("FAIL", engine, width, case.__name__, "line", at, type(e).__name__, str(e)[:500].replace("\n", " "), flush=True)
                    for ctx in list(browser.contexts):
                        ctx.close()
            browser.close()
    print("%d passed, %d failed" % (results.count(True), results.count(False)))
    sys.exit(0 if results and all(results) else 1)
