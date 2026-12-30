"""Exercise the visible board CTA against repository files, or anonymous production with --live."""
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
import sys
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://trustmyrecord.com"
LIVE = "--live" in sys.argv


def exercise(browser, width, state):
    context = browser.new_context(viewport={"width": width, "height": 844}, service_workers="block")
    page = context.new_page()
    if state in ("paid", "free"):
        page.add_init_script("localStorage.setItem('trustmyrecord_token','fixture')")

    pending = []

    def route(r):
        url = urlsplit(r.request.url)
        if r.request.method != "GET":
            return r.abort()
        if state == "slow" and url.path.endswith("/premium/checkout-status") and not pending:
            pending.append(r)
            return
        if LIVE:
            return r.continue_()
        if url.path.startswith("/api/") or url.hostname == "api.trustmyrecord.com":
            sub = {"billing_period": "monthly", "source": "stripe"} if state == "paid" else None
            data = {
                "/premium/checkout-status": {"open_to_public": state != "closed", "email_checkout": True},
                "/premium/me": {"subscription": sub, "checkout_open": True},
                "/auth/me": {"id": 3, "username": "fixture"},
                "/pro/pending-board/summary": {"picks": 5, "handicappers": 3, "leagues": ["NBA"]},
            }
            return r.fulfill(json=data.get(url.path.removeprefix("/api"), {}),
                             headers={"Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Credentials": "true"})
        path = (ROOT / url.path.lstrip("/")).resolve()
        if url.hostname != "trustmyrecord.com" or not path.is_relative_to(ROOT):
            return r.abort()
        if path.is_dir():
            path /= "index.html"
        return r.fulfill(path=path) if path.is_file() else r.abort()

    context.route("**/*", route)
    try:
        page.goto(SITE + "/pro/board/", wait_until="domcontentloaded")
        link = page.locator(".tmr-pro-desk #boardPlanLink")
        expect(link).to_be_visible(timeout=15000)
        if state == "slow":
            expect(link).to_have_attribute("href", "/premium/?checkout=monthly&src=watchdog_board&return_to=%2Fpro%2Fpicks%2F")
            assert pending
            pending[0].abort()
            link.click()
            expect(page.locator("#pedEmail")).to_be_visible(timeout=15000)
            expect(page.locator('[data-ped-plan="monthly"]')).to_have_attribute("aria-checked", "true")
        elif state == "paid":
            expect(link).to_have_text("Manage Plan")
            expect(link).to_have_attribute("href", "/premium/#account")
        elif state == "guest":
            expect(link).to_have_text("Get TMR Pro", timeout=15000)
            for item in [link, page.locator(".wdv-stage a.wdv-cta").first]:
                expect(item).to_be_visible(timeout=15000)
                assert parse_qs(urlsplit(item.get_attribute("href")).query) == {
                    "src": ["watchdog_board"], "checkout": ["monthly"], "return_to": ["/pro/picks/"]}
            link.click()
            expect(page.locator("#pedEmail")).to_be_visible(timeout=15000)
            expect(page.locator('[data-ped-plan="monthly"]')).to_have_attribute("aria-checked", "true")
        else:
            page.wait_for_load_state("load")
            expect(link).to_have_text("View Plans")
            assert "checkout=" not in link.get_attribute("href")
        print("PASS", width, state, "live" if LIVE else "offline", flush=True)
    finally:
        context.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        for viewport in (390, 1440):
            for scenario in (["guest"] if LIVE else ["guest", "paid", "free", "closed", "slow"]):
                exercise(browser, viewport, scenario)
        browser.close()
