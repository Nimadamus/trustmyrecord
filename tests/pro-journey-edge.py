"""Offline tests for guest availability, submission and sign-in recovery."""
from pathlib import Path
from urllib.parse import urlsplit, unquote
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://trustmyrecord.com'
CORS = {'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'content-type',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Credentials': 'true'}


def exercise(browser, width):
    page = browser.new_page(viewport=dict(width=width, height=844), service_workers='block')
    held, writes, checks = [], [], []

    def serve(r):
        url = urlsplit(r.request.url)
        if r.request.method == 'OPTIONS':
            return r.fulfill(status=204, headers=CORS)
        if url.path.endswith('/premium/checkout-status'):
            checks.append(url.path)
            return r.fulfill(status=503 if len(checks) == 1 else 200, headers=CORS,
                             json=dict(open_to_public=True, email_checkout=True))
        if r.request.method == 'POST':
            writes.append(url.path)
            if url.path.endswith('/auth/pro-start'):
                held.append(r)
                return
            return r.abort()
        path = (ROOT / url.path.lstrip('/')).resolve()
        if path.is_dir():
            path /= 'index.html'
        if url.hostname == 'trustmyrecord.com' and path.is_relative_to(ROOT) and path.is_file():
            return r.fulfill(path=path)
        return r.abort()

    page.route('**/*', serve)
    page.goto(SITE + '/premium/?src=atw_profile&return_to=%2Fpro%2Fpicks%2F', wait_until='domcontentloaded')
    hero = page.locator('#proHeroCta')
    expect(hero).to_have_text('Retry plan check')
    hero.click()
    field = page.locator('#pedEmail')
    expect(field).to_be_visible()
    expect(page.locator('[data-ped-plan=monthly]')).to_have_attribute('aria-checked', 'true')
    field.fill('invalid')
    go = page.locator('#pedGo')
    go.click()
    assert not held
    field.fill('offline@example.invalid')
    go.evaluate('(b)=>{b.click();b.click()}')
    expect(go).to_be_disabled()
    expect(field).to_have_js_property('readOnly', True)
    page.wait_for_function("document.querySelector('#pedGo').disabled")
    assert len(held) == 1
    held[0].fulfill(status=409, headers=CORS, json={'code': 'ACCOUNT_EXISTS'})
    link = page.locator('#pedMsg button')
    expect(link).to_be_visible()
    page.route('**/login/?**', lambda r: r.fulfill(body='Login'))
    link.click()
    page.wait_for_url('**/login/?**')
    href = unquote(unquote(page.url))
    assert 'monthly' in href and '/pro/picks/' in href, href
    page.goto(SITE + '/premium/', wait_until='domcontentloaded')
    expect(hero).to_have_text('Continue for $49.99/month')
    page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
    expect(hero).to_be_in_viewport(ratio=1)
    assert hero.evaluate('el=>el.scrollWidth<=el.clientWidth && el.getBoundingClientRect().right<=innerWidth')
    hero.click()
    field.fill('offline@example.invalid')
    go.click()
    expect(go).to_be_disabled()
    page.locator('#pedClose').click()
    assert len(held) == 2
    held[-1].fulfill(headers=CORS, json={'accessToken': 'fixture'})
    expect(go).to_be_enabled()
    page.wait_for_timeout(300)
    assert not [p for p in writes if '/premium/' in p], writes
    page.context.close()
    print(width, 'retry, CTA, duplicate submit, existing account and dismissal passed')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        for width in [390, 1440, 320]:
            exercise(browser, width)
        browser.close()
