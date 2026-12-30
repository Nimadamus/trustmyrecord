"""Offline browser regression. Run with python -B tests/pro-funnel-local.py."""
import json
import os
import re
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

repo = Path(__file__).resolve().parents[1]
for base in (Path.home(), Path.home() / "OneDrive", Path(os.getenv("OneDrive", str(Path.home())))):
    if repo.is_relative_to((base / "Desktop").resolve()):
        raise RuntimeError("Use a project workspace")
for name in ("TEMP", "TMP", "TMPDIR"):
    os.environ[name] = str(repo)
tempfile.tempdir = str(repo)
site = "https://fixture.invalid"
pages = {}
for surface, marker in (("register", "function trackProRegistration"), ("register", "window.api.register("),
                        ("premium", "function startCheckout(")):
    html = (repo / surface / "index.html").read_text(encoding="utf8")
    inline = re.findall(r"<script\b[^>]*>(.*?)</script>", html, re.S | re.I)
    assert sum(marker in s for s in inline) == 1
    # Keep the actual document elements and production controllers. No third party loaders.
    pages["/" + surface + "/"] = re.sub(
        r"<script\b[^>]*>.*?</script>",
        lambda m: m[0] if any(x in m[0] for x in
            ("trackProRegistration", "window.api.register(", "function startCheckout(")) else "",
        html, flags=re.S | re.I)

pages["/register/"] = pages["/register/"].replace(
    "</body>", '<script src="/static/js/analytics.js"></script></body>')
analytics = (repo / "static/js/analytics.js").read_text(encoding="utf8")

def route(req):
    target = urlsplit(req.request.url)
    if target.hostname == "fixture.invalid" and req.request.method == "GET":
        if target.path == "/static/js/analytics.js":
            return req.fulfill(content_type="application/javascript", body=analytics)
        return req.fulfill(content_type="text/html", body=pages.get(target.path, "<body>fixture</body>"))
    req.abort()

init = """
const cfg = CONFIG;
const emit = (name, params={}) => {
    if (cfg.silent) throw Error('analytics disabled');
    if (name === 'pro_offer_ready') window.offerObserved = true;
    console.log('fixture:'+JSON.stringify([name,params]));
};
if (cfg.disabled) window.CONFIG = {analytics:{enabled:false}};
if (location.pathname === '/register/') {
    window.dataLayer = [];
    window.dataLayer.push = function(entry) {
        if (entry[0] === 'event') emit(entry[1],entry[2]);
        return Array.prototype.push.call(this,entry);
    };
} else {
    window.gtag = (_,name,params)=>emit(name,params);
}
window.api = {register: async () => cfg.reject ? {} : {user:{},tokens:{}}};
window.fetch = async () => {
    if (cfg.offline) throw Error('offline');
    return Response.json({open_to_public:!cfg.closed});
};
window.TMRSession = {
    hasTokens:()=>!!cfg.member,
    authFetch: async (url, options) => {
        if (url.endsWith('/premium/me')) return Response.json({
            checkout_open:!cfg.closed, subscription:cfg.sub || null
        });
        if (!url.endsWith('/premium/upgrade')) throw Error('unexpected endpoint');
        emit('fixtureRequest',JSON.parse(options.body));
        if (cfg.fail==='network') throw Error('offline');
        return Response.json(cfg.fail ? {} : {url:'/fixture-checkout/'},
            {status:cfg.fail==='unauthorized'?401:cfg.fail==='rejected'?503:200});
    }
};
if (cfg.intent && location.pathname===cfg.seedPath)
    localStorage.setItem('tmr_pro_intent', JSON.stringify({plan:cfg.intent,at:Date.now()-(cfg.age||0)}));
"""

def check(browser, width, path, **cfg):
    ctx = browser.new_context(viewport={"width":width, "height":844 if width==390 else 900},
                              is_mobile=width==390, has_touch=width==390, service_workers="block")
    ctx.route("**/*", route)
    cfg["seedPath"] = urlsplit(path).path
    ctx.add_init_script(init.replace("CONFIG", json.dumps(cfg), 1))
    page = ctx.new_page()
    events, errors = [], []
    page.on("console", lambda msg: events.append(json.loads(msg.text[8:])) if msg.text.startswith("fixture:") else None)
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.set_default_timeout(3500)
    page.goto(site + path)
    page.wait_for_function("document.readyState === 'complete'")
    if "purchase=success" in path:
        page.wait_for_url("**/pro/picks/**")
    elif not cfg.get("silent") and not cfg.get("disabled") and path.startswith("/premium/"):
        page.wait_for_function("window.offerObserved === true")
    page.wait_for_timeout(100)
    def hits(key):
        return [v for k,v in events if k==key]
    def finish():
        assert not errors, (cfg, path, errors)
        ctx.close()
    return page, hits, finish

def run(browser,width):
    for dest,plan,age in [
        ("",None,0),("?ref=sample",None,0),("?plan=bad",None,0),
        ("?return=%2Fpremium-other%2F",None,0),
        ("?return=%2Fpro%2F","annual",0),("?plan=yearly","annual",0),
        ("?return=%2Fpremium%2F&plan=monthly","monthly",0),
        ("?return=%2Fpremium%2F","annual",0),("?return=%2Fpremium%2F","monthly",1900000),
        ("?return=%2Fpremium%2F","monthly",-60000),
        ("?return=%2Fnfl-simulator%2F%3FsimResume%3D1",None,0),
        ("?plan=monthly","monthly",0),("?plan=annual","annual",0)]:
        p,h,end=check(browser,width,"/register/"+dest,intent="annual",age=age)
        assert p.locator("#proRegSummary").is_visible()==bool(plan),dest
        assert h("pro_registration_view")==([{"plan":plan}] if plan else []),dest
        if not dest:
            assert p.locator("#submitBtn").inner_text()=="CREATE ACCOUNT"
        end()
    for selector,plan,origin in [("#proHeroCta","monthly","hero"),
                                 ("[data-pro-buy=annual]","annual","pricing"),
                                 ("[data-pro-buy=monthly]","monthly","pricing")]:
        p,h,end=check(browser,width,"/premium/")
        assert h("pro_offer_ready")==[{"mode":"signin"}], (selector,h("pro_offer_ready"))
        p.locator(selector).click()
        p.wait_for_url("**/register/**")
        p.wait_for_timeout(60)
        assert h("pro_plan_selected")==[{"plan":plan,"origin":origin,"mode":"signin"}]
        assert len(h("pro_hero_cta_click"))==int(origin=="hero")
        assert h("pro_registration_view")==[{"plan":plan}]
        assert not h("fixtureRequest")
        if plan=="annual":
            p.goto(site+"/register/")
            assert not p.locator("#proRegSummary").is_visible()
            assert p.locator("#submitBtn").inner_text()=="CREATE ACCOUNT"
        else:
            p.locator("#proRegLoginTop").click()
            p.wait_for_url("**/login/**")
            assert len(h("pro_login_selected"))==1
        end()
    for fail in ["network","unauthorized","invalid_response","rejected",None]:
        p,h,end=check(browser,width,"/premium/",member=True,fail=fail)
        p.evaluate("()=>{const b=document.querySelector('[data-pro-buy=annual]'); b.click(); b.click()}")
        p.wait_for_timeout(300)
        assert h("pro_offer_ready")==[{"mode":"buy"}]
        assert len(h("fixtureRequest"))==1 and h("fixtureRequest")[0]["billing_period"]=="yearly"
        assert len(h("pro_plan_selected"))==len(h("pro_checkout_click"))==1
        assert len(h("begin_checkout"))==int(not fail)
        assert [e["reason"] for e in h("pro_checkout_error")]==([fail] if fail else [])
        if fail and fail!="unauthorized":
            p.locator("[data-pro-buy=annual]").click()
            p.wait_for_timeout(90)
            assert len(h("fixtureRequest"))==2 and len(h("pro_checkout_error"))==2
        end()
    for mode,cfg in [("closed",dict(closed=True)),("unresolved",dict(offline=True)),
                     ("subscribed",dict(member=True,sub=dict(tier="pro",status="active")))]:
        p,h,end=check(browser,width,"/premium/",**cfg)
        assert h("pro_offer_ready")==[{"mode":mode}],mode
        assert not h("fixtureRequest")
        end()
    p,h,end=check(browser,width,"/premium/?signedUp=1",member=True,intent="monthly")
    p.wait_for_timeout(260)
    assert len(h("pro_intent_resumed"))==len(h("begin_checkout"))==1 and not h("pro_plan_selected")
    assert h("fixtureRequest")[0]["billing_period"]=="monthly"
    end()
    for reject,plan in [(True,"annual"),(False,"monthly"),(False,""),(False,"annual")]:
        p,h,end=check(browser,width,"/register/?plan="+plan,reject=reject)
        for field,value in [("username","fixture"),("email","test@example.invalid"),
                            ("password","ExampleOnly1"),("confirm","ExampleOnly1")]:
            p.locator("#"+field+"Value").fill(value)
        p.locator("#heardAboutValue").select_option("google_search")
        p.locator("#direct-register-form").dispatch_event("submit")
        p.wait_for_timeout(150)
        assert len(h("signup_completed"))==int(not reject)
        assert h("pro_registration_success")==([{"plan":plan}] if plan and not reject else [])
        end()
    for cfg in (dict(disabled=True),dict(silent=True)):
        p,h,end=check(browser,width,"/premium/",**cfg)
        p.locator("#proHeroCta").click()
        p.wait_for_url("**/register/**")
        p.wait_for_timeout(100)
        assert p.locator("#proRegSummary").is_visible()
        assert not any(h(k) for k in ("pro_plan_selected","pro_offer_ready","pro_registration_view"))
        end()
    for state in ("active","trialing"):
        sub=dict(tier="pro",status=state,source="stripe",billing_period="monthly",amount=4999)
        p,h,end=check(browser,width,"/premium/?purchase=success&session_id=cs_live_FixtureOnly",member=True,sub=sub)
        assert len(h("purchase")) == len(h("tmr_pro_purchase")) == int(state=="active")
        p.goto(site+"/premium/?purchase=success&session_id=cs_live_FixtureOnly")
        p.wait_for_url("**/pro/picks/**")
        p.wait_for_timeout(100)
        assert len(h("purchase"))==int(state=="active")
        assert not h("fixtureRequest")
        end()
    p,h,end=check(browser,width,"/premium/?purchase=canceled",member=True,intent="annual")
    assert len(h("pro_checkout_canceled"))==1 and not h("fixtureRequest") and not h("purchase")
    end()
    print(width,"passed",flush=True)

if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True,args=["--disable-background-networking"])
        for width in [1440,390]:
            run(browser,width)
        browser.close()
