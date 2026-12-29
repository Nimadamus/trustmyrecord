#!/usr/bin/env python3
"""
build_profile_pages.py — generate static, crawler-visible public profile pages
at /u/<username>/index.html for TrustMyRecord (GitHub Pages, no SSR).

Why: /profile/?user=X is a single client-rendered shell whose canonical only
rewrites in JS. Search engines need a real, self-canonical, no-JS page per
public verified record. This bakes that page and regenerates sitemap.xml.

INDEXING: every public profile is `index, follow`. This site NEVER uses noindex,
on any page, for any reason (owner rule, restated July 15 2026: "There's no reason
to noindex anything. If Google doesn't want to index them they won't."). The old
GRADED_MIN noindex gate is GONE. Do not reintroduce a noindex gate here under any
rationale.

SOFT404_20260809: there is now ONE template. `compact` (below GRADED_MIN) used to
mean a second, divergent template that baked no record data at all -- it emitted
"Loading record" and an empty #uDeep and left every number to client-side
hydration. ~70 live /u/ URLs therefore served 200 OK with ~500 characters of
crawlable text, and Search Console filed them as "Soft 404". `compact` now only
changes the title wording, adds the "building a record" note, and keeps the page
out of the sitemap. All factual blocks -- stat tiles, sport splits, recent graded
picks, ProfilePage JSON-LD -- are baked identically. Do not fork this template
again: the fork is what let the whole family drift into an empty shell.

A member with zero graded picks still gets no record blocks. Nothing is invented
to pad a page.

Sitemap: only full profiles are submitted. Compact profiles are still fully
indexable and reachable via internal links; they are simply not listed. That is a
submission choice, NOT a noindex, and it is deliberate (owner instruction).

Pending/void picks are never written into the crawlable SEO HTML.

DESIGN SYSTEM (July 20, 2026): these pages are GENERATED, so the design system
has to be applied HERE, not to the output. Hand-editing /u/*/index.html is
pointless — the scheduled prerender workflow regenerates all 59 files and reverts
it (that is exactly what happened once already). Every page now emits
tmr-ds.css + tmr-ds-user.css + tmr-ds-nav.js and `<body class="tmr-ds">`, so the
crawler/no-JS view carries the shared nav and footer instead of shipping with no
site header at all. Asset URLs are content-hashed and read from
static/ds-assets.json at build time, so a CSS change never leaves these stale.

Build only. Does NOT commit or deploy. Run from the repo root:
    python scripts/build_profile_pages.py
Add --dry-run to print the eligible/excluded sets without writing files.
"""
import gzip, json, os, sys, html, urllib.request, urllib.error, urllib.parse, datetime, re, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from prerender_report import record
import api_etag_cache
import profile_research

API   = "https://api.trustmyrecord.com/api"
SITE  = "https://trustmyrecord.com"
ROOT  = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # repo root


def _ds_assets():
    """Content-hashed design-system asset URLs, read from the manifest that
    scripts/build_ds_assets.py writes. Hashing is required because the CDN in
    front of this site caches by path and ignores the query string, so `?v=`
    bumps serve stale bytes. Falls back to the unhashed names if the manifest is
    missing, which still renders correctly, just without cache-busting."""
    try:
        with open(os.path.join(ROOT, "static", "ds-assets.json"), encoding="utf-8") as fh:
            m = json.load(fh)
        return (m["static/css/tmr-ds.css"],
                m["static/css/tmr-ds-user.css"],
                m["static/js/tmr-ds-nav.js"],
                m["static/js/tmr-profile-hydrate.js"])
    except Exception:
        return ("/static/css/tmr-ds.css",
                "/static/css/tmr-ds-user.css",
                "/static/js/tmr-ds-nav.js",
                "/static/js/tmr-profile-hydrate.js")


_DS_CSS, _DS_USER_CSS, _DS_NAV, _HYDRATE = _ds_assets()

# Head block: the design system replaces tmr-sitewide.css. These pages also named
# 'Inter' and 'Barlow' in CSS while loading NEITHER, so they rendered in the
# system fallback font from the day they were created; the real request is here.
DS_HEAD = (
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n'
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
    '<link href="https://fonts.googleapis.com/css2?family=Anton&amp;family=Barlow+Condensed:wght@600;700;800;900'
    '&amp;family=Inter:wght@400;500;600;700;800;900&amp;display=swap" rel="stylesheet">\n'
    f'<link rel="stylesheet" href="{_DS_CSS}">\n'
    f'<link rel="stylesheet" href="{_DS_USER_CSS}">\n'
    # NAV_20260721: shared breadcrumb / related-links / footer component.
    '<link rel="stylesheet" href="/static/css/tmr-linkhub.css?v=20260721nav4">\n'
    # NAVBAR_20260831: the one approved navbar. Without it these pages rendered
    # the shared header at the design system's unscaled size in Inter 13px -- a
    # visibly different bar from every other page on the site.
    '<link rel="stylesheet" href="/static/css/tmr-navbar.css?v=1">'
    '<link rel="stylesheet" href="/static/css/tmr-ds-header.e37e473f8d74.css">'
)
# Shared nav + footer, so these pages are no longer chrome-less dead ends.
#
# BOOT_20260806: these ship INERT (type="text/tmr-fallback"), and
# tmr-profile-hydrate.js activates them only if the /profile/ app swap fails.
# On the success path this whole document is replaced within ~100ms and the app
# shell loads all of these itself; running them here as well meant executing the
# same files twice in one JS realm (document.write replaces the DOM, not the
# realm), which is what produced duplicate script downloads, duplicate listeners,
# duplicate /api/auth/me calls, and -- via tmr-ds-nav.js's notifications
# dependency chain re-injecting backend-api.js -- the visitor-facing
#   Uncaught SyntaxError: Identifier 'TrustMyRecordAPI' has already been declared
# A browser does not fetch or execute a <script> with an unknown type, so this
# costs nothing on the fast path. A no-JS client never needed them either.
DS_FOOT = (f'<script type="text/tmr-fallback" data-src="{_DS_NAV}"></script>'
           '<script type="text/tmr-fallback" data-src="/static/js/tmr-linkhub.js?v=20260721nav4"></script>')

# ---------------------------------------------------------------------------
# SHARE_SYSTEM_PHASE1_20260721
# Share assets + the per-member Open Graph card endpoint. The card is rendered
# by the API from this member's live ledger; if that renderer is unavailable
# the endpoint serves the existing static site card, so a preview degrades
# rather than breaking.
# ---------------------------------------------------------------------------
OG_CARD_BASE = "https://api.trustmyrecord.com/api/share/og"
SHARE_HEAD = (
    '<link rel="stylesheet" href="/static/css/tmr-share.css?v=20260721share1">\n'
    # Inert until the fallback path needs it -- see the DS_FOOT note above.
    '<script type="text/tmr-fallback" data-src="/static/js/tmr-share.js?v=20260721share1"></script>'
)


# ---------------------------------------------------------------------------
# BOOT_20260806 -- first-paint contract for /u/<username>/
#
# These pages are a baked SEO snapshot (refreshed on a 30-minute cron), and
# tmr-profile-hydrate.js replaces them with the live /profile/ app. Until now the
# baked snapshot was the first paint, so a visitor saw an out-of-date profile for
# as long as the swap took. Two changes fix that at the HTML level, with no JS
# required for either:
#
#   1. <body class="tmr-u-booting"> + inline <head> CSS hides the baked snapshot
#      and shows a branded skeleton from the very first paint. A <noscript> block
#      immediately reverses both, so crawlers and no-JS clients still get the full
#      baked content -- the indexable payload is unchanged.
#   2. An inline <head> script starts the /profile/ shell fetch (and the public
#      metrics fetch) before the body is even parsed, ~120ms earlier than the
#      deferred hydrate script could, so the swap generally lands before the
#      skeleton has been on screen long enough to read.
#
# The skeleton mirrors the real profile's geometry (avatar + name + 4 stat tiles
# + table) so the swap is not a layout jump.
# PROFILE_UI_20260917 -- the baked /u/ page is not just an SEO snapshot: it is what a
# visitor sees whenever the /profile/ app swap does not land (slow shell fetch, or the
# API health gate saying no). It has to look like a TMR handicapper page on its own.
# Held as a plain constant, NOT inline in the f-string template, so the braces do not
# have to be doubled and the stylesheet stays readable.
PROFILE_CSS = """\
/* Ground colour, so the dark profile never sits on the light site ramp even if
   tmr-ds-user.css (which owns the finished look) fails to load. */
body.tmr-ds{background:#0b0b12;}
:root{--u-blue:#00aeff;--u-blue-d:#0067d6;--u-pos:#22e08a;--u-neg:#ff5f70;--u-ink:#eef1f8;--u-mute:#8e98b4;--u-line:#23233a;}
.u-wrap{max-width:1180px;margin:0 auto;padding:18px 20px 64px;color:var(--u-ink);font-family:'Inter',system-ui,sans-serif;}
.u-wrap a{color:var(--u-blue);text-decoration:none;}
.u-wrap a:hover{text-decoration:underline;}
.u-crumb{font-size:12px;color:var(--u-mute);margin:0 0 12px;letter-spacing:.02em;}
.u-crumb span{color:#c9d0e4;}
.u-head{display:grid;grid-template-columns:auto minmax(0,1fr);gap:20px;align-items:center;position:relative;overflow:hidden;
  background:linear-gradient(135deg,rgba(0,174,255,.13),rgba(0,174,255,0) 46%),linear-gradient(180deg,#13131f,#0d0d15);
  border:1px solid var(--u-line);border-radius:18px;padding:20px 22px;margin:0 0 14px;}
.u-head::before{content:"";position:absolute;left:0;right:0;top:0;height:2px;background:linear-gradient(90deg,var(--u-blue),var(--u-blue-d) 55%,transparent);}
.u-id{min-width:0;}
.u-avatar{width:92px;height:92px;border-radius:50%;object-fit:cover;background:#0b0b12;flex:none;
  border:2px solid rgba(0,174,255,.55);box-shadow:0 0 0 4px rgba(0,174,255,.10),0 10px 26px rgba(0,0,0,.45);}
img.u-avatar{display:block;}
.u-avatar--mono{display:grid;place-items:center;font-family:'Barlow Condensed','Barlow',Inter,sans-serif;font-weight:900;font-size:34px;letter-spacing:.02em;color:#fff;}
.u-avatar--team{display:grid;place-items:center;padding:11px;}
.u-avatar--team img{width:100%;height:100%;object-fit:contain;display:block;}
.u-name{margin:0;font-family:'Barlow Condensed','Barlow',Inter,sans-serif;font-weight:900;font-size:clamp(28px,3.4vw,42px);line-height:1.02;letter-spacing:.005em;color:#fff;overflow-wrap:anywhere;}
.u-tag{color:var(--u-mute);font-size:13px;margin:5px 0 0;}
.u-tag b{color:var(--u-blue);font-weight:700;}
.u-bio{color:#b9c2d8;margin:8px 0 0;font-size:14px;line-height:1.55;max-width:68ch;}
.u-bio-text,p.u-bio{white-space:pre-line;overflow-wrap:break-word;}
details.u-bio > summary{display:block;list-style:none;cursor:pointer;}
details.u-bio > summary::-webkit-details-marker{display:none;}
details.u-bio > summary::marker{content:"";}
details.u-bio > summary:focus-visible{outline:2px solid rgba(77,163,255,.55);outline-offset:3px;border-radius:6px;}
details.u-bio .u-bio-text{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;line-clamp:4;overflow:hidden;}
details.u-bio[open] .u-bio-text{display:block;-webkit-line-clamp:unset;line-clamp:unset;overflow:visible;}
.u-bio-more{display:inline-block;margin-top:8px;color:#4DA3FF;font-weight:800;font-size:13px;letter-spacing:.02em;}
details.u-bio[open] .u-bio-more-open,details.u-bio:not([open]) .u-bio-more-close{display:none;}
.u-chips{display:flex;flex-wrap:wrap;gap:7px;margin:11px 0 0;}
.u-chip{display:inline-flex;align-items:center;gap:6px;font-size:10.5px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;
  color:#b9c2d8;background:rgba(255,255,255,.045);border:1px solid var(--u-line);border-radius:999px;padding:5px 11px;}
.u-chip b{color:#fff;font-weight:800;letter-spacing:.04em;}
.u-chip--rank{color:#ffd86a;border-color:rgba(255,216,106,.32);background:rgba(255,216,106,.08);}
.u-chip--verified{color:var(--u-pos);border-color:rgba(34,224,138,.32);background:rgba(34,224,138,.08);}
.u-actions{margin:0 0 14px;}
.u-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0;}
.u-stat{display:flex;flex-direction:column-reverse;gap:7px;position:relative;overflow:hidden;
  background:linear-gradient(165deg,#15151f,#0e0e17);border:1px solid var(--u-line);border-radius:14px;padding:13px 15px 14px;}
.u-stat::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:#262638;}
.u-stat b{font-family:'Barlow Condensed','Barlow',Inter,sans-serif;font-weight:900;font-size:clamp(21px,2.1vw,27px);line-height:1;letter-spacing:.01em;color:#fff;font-variant-numeric:tabular-nums;}
.u-stat span{color:#7f89a6;font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.1em;line-height:1.25;}
.u-stat.is-pos::before{background:linear-gradient(180deg,#2bf59a,#00b869);}
.u-stat.is-neg::before{background:linear-gradient(180deg,#ff7b88,#d62b3e);}
.u-stat:has(b.pos)::before{background:linear-gradient(180deg,#2bf59a,#00b869);}
.u-stat:has(b.neg)::before{background:linear-gradient(180deg,#ff7b88,#d62b3e);}
.u-stat.is-pos b,.u-stat b.pos{color:var(--u-pos);}
.u-stat.is-neg b,.u-stat b.neg{color:var(--u-neg);}
.u-asof{margin:9px 0 0;}
.u-block{margin-top:22px;}
.u-block h2{font-family:'Barlow Condensed','Barlow',Inter,sans-serif;font-weight:900;font-size:15px;letter-spacing:.13em;text-transform:uppercase;color:#dfe5f3;margin:0 0 10px;display:flex;align-items:center;gap:9px;}
.u-block h2::before{content:"";width:3px;height:15px;border-radius:2px;background:linear-gradient(180deg,var(--u-blue),var(--u-blue-d));}
.u-table{width:100%;border-collapse:separate;border-spacing:0;font-size:13.5px;background:#11111b;border:1px solid var(--u-line);border-radius:14px;overflow:hidden;font-variant-numeric:tabular-nums;}
.u-table th,.u-table td{text-align:left;padding:10px 14px;border-bottom:1px solid #1b1b28;}
.u-table th{color:#7f89a6;font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.1em;background:#15151f;white-space:nowrap;}
.u-table td:first-child{color:#e7ebf6;font-weight:600;}
.u-table tbody tr:nth-child(even){background:rgba(255,255,255,.017);}
.u-table tbody tr:hover{background:rgba(0,174,255,.055);}
.u-table tbody tr:last-child td{border-bottom:0;}
.u-t--split th:not(:first-child),.u-t--split td:not(:first-child){text-align:right;}
.u-t--picks th:nth-last-child(-n+3),.u-t--picks td:nth-last-child(-n+3){text-align:right;}
.u-win{color:var(--u-pos);font-weight:800;}.u-loss{color:var(--u-neg);font-weight:800;}.u-push{color:var(--u-mute);font-weight:800;}
.u-note{color:#7f89a6;font-size:12px;margin:9px 0 0;line-height:1.5;}.u-risk{color:#aab3cc;}
.u-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;}
.u-how{background:linear-gradient(180deg,#13131f,#0d0d15);border:1px solid var(--u-line);border-radius:14px;padding:15px 18px;color:#aeb7cd;line-height:1.6;font-size:13.5px;margin-top:20px;}
.u-how strong{color:#e7ebf6;}
.u-cta{display:inline-block;margin-top:16px;background:linear-gradient(135deg,#ffd700,#f0a800);color:#1a1200;font-family:'Barlow Condensed','Barlow',Inter,sans-serif;font-weight:900;font-size:17px;letter-spacing:.06em;text-transform:uppercase;padding:13px 26px;border-radius:12px;box-shadow:0 8px 22px rgba(255,190,0,.18);}
.u-cta:hover{text-decoration:none!important;filter:brightness(1.06);}
.u-links{margin-top:14px;font-size:13.5px;color:#8e98b4;line-height:2;}
.u-links strong{color:#e7ebf6;}
.u-awards{margin-top:22px;background:linear-gradient(145deg,rgba(17,24,39,.98),rgba(7,10,18,.98));border:1px solid rgba(255,215,0,.24);border-radius:16px;padding:18px 20px;}
.u-awards-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:13px;}
.u-awards h2{margin:0;font-family:'Barlow Condensed','Barlow',Inter,sans-serif;font-weight:900;font-size:15px;letter-spacing:.13em;text-transform:uppercase;color:#f3e7bd;}
.u-awards-kicker{color:#aab6c9;font-size:12px;margin:4px 0 0;}
.u-awards-count{color:#ffd86a;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;}
.u-award-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;}
.u-award-card{display:grid;grid-template-columns:58px 1fr;gap:12px;align-items:center;min-height:92px;padding:13px;border-radius:13px;background:rgba(255,255,255,.035);border:1px solid rgba(255,215,0,.18);}
.u-award-badge{display:grid;place-items:center;width:54px;height:54px;border-radius:50%;background:radial-gradient(circle at 35% 25%,rgba(255,244,180,.28),rgba(255,193,7,.06) 62%,transparent 63%);border:1px solid rgba(255,215,0,.35);}
.u-award-badge svg{width:42px;height:42px;}
.u-award-name{color:#f8fafc;font-weight:800;font-size:15px;line-height:1.25;}
.u-award-period{color:#ffd86a;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;margin-top:4px;}
.u-award-stats{color:#b7c2d4;font-size:12px;line-height:1.5;margin-top:5px;}
.u-award-stat{white-space:nowrap;}.u-award-stat + .u-award-stat::before{content:" · ";color:#68758b;}
@media(max-width:860px){.u-stats,.u-substats{grid-template-columns:repeat(2,minmax(0,1fr));}}
@media(max-width:620px){
.u-wrap{padding:14px 14px 56px;}
.u-head{gap:14px;padding:16px;border-radius:15px;}
.u-avatar{width:68px;height:68px;}
.u-avatar--mono{font-size:25px;}
.u-avatar--team{padding:8px;}
.u-name{font-size:26px;}
.u-chip{font-size:10px;padding:4px 9px;}
.u-table{font-size:12.5px;}
.u-table th,.u-table td{padding:9px 10px;}
}"""

BOOT_CSS = """
body.tmr-u-booting>main,body.tmr-u-booting>.tmr-global-nav,body.tmr-u-booting>footer{visibility:hidden!important;}
#tmrUBoot{display:none;}
body.tmr-u-booting #tmrUBoot{display:block;position:fixed;inset:0;z-index:2147483000;background:#0b0b12;overflow:hidden;}
.tmr-uboot-wrap{max-width:1180px;margin:0 auto;padding:22px 20px;}
.tmr-uboot-brand{display:flex;align-items:center;gap:9px;font-family:'Barlow Condensed','Barlow',Inter,system-ui,sans-serif;font-weight:800;letter-spacing:.06em;font-size:19px;color:#e8e8f0;text-transform:uppercase;}
.tmr-uboot-mark{display:grid;place-items:center;width:30px;height:30px;border-radius:8px;background:linear-gradient(135deg,#00aeff,#0067d6);color:#fff;font-size:12px;letter-spacing:0;}
.tmr-uboot-brand em{font-style:normal;color:#00aeff;}
.tmr-uboot-head{display:flex;gap:20px;align-items:center;margin:24px 0 6px;}
.tmr-uboot-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:18px 0;}
.tmr-uboot-card{background:linear-gradient(165deg,#15151f,#0e0e17);border:1px solid #23233a;border-radius:14px;padding:14px;}
.tmr-uboot-rows{background:#13131c;border:1px solid #262636;border-radius:12px;padding:14px;margin-top:22px;}
.tmr-uboot-b{background:#1c1c28;border-radius:6px;position:relative;overflow:hidden;}
.tmr-uboot-b+.tmr-uboot-b{margin-top:10px;}
.tmr-uboot-b::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,rgba(255,255,255,.06),transparent);animation:tmrUBootShim 1.25s infinite;}
@keyframes tmrUBootShim{100%{transform:translateX(100%);}}
@media (prefers-reduced-motion:reduce){.tmr-uboot-b::after{animation:none;}}
@media(max-width:860px){.tmr-uboot-stats{grid-template-columns:repeat(2,minmax(0,1fr));}}
"""

BOOT_NOSCRIPT = ('<noscript><style>body.tmr-u-booting>main,body.tmr-u-booting>.tmr-global-nav,'
                 'body.tmr-u-booting>footer{visibility:visible!important;}'
                 'body.tmr-u-booting #tmrUBoot{display:none!important;}</style></noscript>')

BOOT_SKELETON = (
    '<div id="tmrUBoot" role="status" aria-live="polite" aria-label="Loading verified profile">'
    '<div class="tmr-uboot-wrap">'
    '<div class="tmr-uboot-brand"><span class="tmr-uboot-mark">TMR</span>'
    '<span>Trust<em>My</em>Record</span></div>'
    '<div class="tmr-uboot-head">'
    '<div class="tmr-uboot-b" style="width:92px;height:92px;border-radius:50%"></div>'
    '<div style="flex:1">'
    '<div class="tmr-uboot-b" style="width:min(240px,62%);height:24px"></div>'
    '<div class="tmr-uboot-b" style="width:min(160px,44%);height:12px"></div>'
    '</div></div>'
    '<div class="tmr-uboot-stats">'
    + ('<div class="tmr-uboot-card">'
       '<div class="tmr-uboot-b" style="width:66%;height:20px"></div>'
       '<div class="tmr-uboot-b" style="width:86%;height:10px"></div></div>') * 4 +
    '</div>'
    '<div class="tmr-uboot-rows">'
    + '<div class="tmr-uboot-b" style="height:14px"></div>' * 6 +
    '</div></div></div>'
)


def boot_script(un):
    """Inline <head> preflight. Starts the app-shell fetch before the body parses.

    The metrics preload carries the visitor's own bearer token when there is one,
    because GET /api/users/:username/metrics is viewer-dependent (routes/users.js
    gates non-public picks on isOwner) -- preloading it anonymously would show an
    owner the public-only version of their own record, which is exactly the
    "incorrect profile information" this whole fix exists to prevent. Any non-200
    resolves to null and the app just makes its own request. Everything here is an
    optimisation: a throw leaves the normal deferred path untouched."""
    u = json.dumps(un)
    return (
        '<script>window.__TMR_PROFILE_USERNAME=' + u + ';(function(){try{'
        "var s=fetch('/profile/',{headers:{Accept:'text/html'},credentials:'omit'});"
        # Park a no-op rejection handler NOW. tmr-profile-hydrate.js is deferred, so
        # on a failing network this promise can reject before anything attaches a
        # handler, and the browser reports that as an uncaught "Failed to fetch" in
        # the console. The handler below is inert -- hydrate still chains off `s`
        # and still runs its own fallback on rejection.
        's.catch(function(){});window.__TMR_SHELL_PROMISE=s;'
        'var t=null;try{t=localStorage.getItem("trustmyrecord_token")||localStorage.getItem("tmr_token")'
        '||localStorage.getItem("accessToken")||null;}catch(e){}'
        'var h={Accept:"application/json","Cache-Control":"no-cache"};if(t)h.Authorization="Bearer "+t;'
        'var b=(window.CONFIG&&window.CONFIG.api&&window.CONFIG.api.baseUrl)'
        '||"https://api.trustmyrecord.com/api";'
        'window.__TMR_PROFILE_PRELOAD={username:' + u + ',authed:!!t,'
        'metrics:fetch(b+"/users/"+encodeURIComponent(' + u + ')+"/metrics",{headers:h,cache:"no-store"})'
        '.then(function(r){return r.ok?r.json():null;}).catch(function(){return null;})};'
        '}catch(e){}})();</script>'
    )


def share_description(disp, w, l, p, graded, units, roi):
    """Social description built from the numbers already baked into the page.

    Never invents a stat: a member with nothing graded yet gets the plain
    verification sentence instead of a zeroed record."""
    if not graded:
        return (f"{disp} on TrustMyRecord. Every pick is locked before game time and graded "
                f"from the final result — no edits, no deletions.")
    rec = f"{w}-{l}" + (f"-{p}" if p else "")
    units_s = ("+" if units > 0 else "") + f"{units:.2f}"
    roi_s = ("+" if roi > 0 else "") + f"{roi:.2f}"
    return (f"{disp}: {rec} on {graded} graded picks, {units_s} units, {roi_s}% ROI. "
            f"Every pick is locked before game time and graded from the final result "
            f"on TrustMyRecord.")


def share_button(un, disp):
    """Share control for a baked profile page. Real button, real aria-label,
    keyboard reachable; the menu itself comes from tmr-share.js.

    PROFILE_SHARE_OWNER_ONLY_20260722: a baked page cannot know who is looking
    at it, so the button is emitted for every profile and tmr-share.js removes
    it at runtime for anyone who is not the profile owner. Do not treat this
    markup as evidence that a visitor can share someone else's profile."""
    e = html.escape
    return (
        '<div class="u-actions">'
        f'<button type="button" class="tmrsh-btn" data-tmr-share data-share-type="profile" '
        f'data-share-id="{e(un)}" data-share-url="{SITE}/u/{urllib.parse.quote(un)}/" '
        f'title="Share this profile" aria-label="Share {e(disp)}’s verified record">'
        '<svg viewBox="0 0 24 24" aria-hidden="true" width="15" height="15" fill="currentColor">'
        '<path d="M18 16.1c-.8 0-1.5.3-2 .8l-7.1-4.2c.1-.2.1-.5.1-.7s0-.5-.1-.7L16 7.1c.5.5 1.2.8 2 .8 '
        '1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3c0 .2 0 .5.1.7L8 9.8c-.5-.5-1.2-.8-2-.8-1.7 0-3 1.3-3 3s1.3 3 3 3c.8 0 '
        '1.5-.3 2-.8l7.1 4.2c-.1.2-.1.4-.1.7 0 1.6 1.3 2.9 2.9 2.9s2.9-1.3 2.9-2.9-1.2-3-2.8-3z"/></svg>'
        '<span>Share</span></button></div>'
    )
UDIR  = os.path.join(ROOT, "u")
SITEMAP = os.path.join(ROOT, "sitemap.xml")

# ---------------------------------------------------------------------------
# EDGE_FALLBACK_20260810 — the bake is not, and cannot be, instant.
#
# /u/<username>/ is a STATIC file. The API publishes that exact URL the second
# an account exists (`GET /api/users/newest-member` returns
# profile_url:"/u/<username>/", and the forum + /handicappers/ "newest member"
# widgets link straight to it), but the file only appears after this script
# runs in CI, the SEO gate passes, the commit lands and GitHub Pages
# redeploys. Measured on 2026-08-10 for member `whocares67`: registered
# 21:24:53Z, backend repository_dispatch fired 21:24:56Z (3s — the notifier
# works), workflow finished 21:34:40Z, page live ~21:35:13Z. The canonical
# public URL of a real, verified member was a genuine 404 for 10m20s, and the
# newest-member widget pointed at it for every one of those seconds.
#
# The 2026-08-09 fixes (services/prerenderNotifier.js notifyMemberJoined in the
# backend; the /u/ branch in 404.html) only SHRANK that window — the 404.html
# branch deliberately leaves "page just not baked yet" as a genuine 404. A
# shrunken race is still a race, which is why this recurred.
#
# The fix is to stop making existence depend on the bake: this template is a
# real compact profile page rendered by the SAME renderer as every baked page
# (page_html/compact_html — do NOT fork it, that is the SOFT404_20260809
# lesson), with the username replaced by a placeholder. The Cloudflare worker
# workers/home-ssr/worker.mjs serves it with HTTP 200 for any /u/<name>/ that
# the origin 404s AND the API confirms is a real member, so the URL is valid
# from the instant the account exists and self-heals to the full bake minutes
# later. Nothing is invented: a brand-new member's record genuinely is 0-0.
#
# It lives under /static/ (not /u/) on purpose: it must not itself become a
# crawlable member URL. It is not linked anywhere and not in the sitemap, and
# it self-canonicals to the placeholder /u/ URL rather than to itself.
#
# The placeholder is alphanumeric so HTML-escaping and URL-encoding are both
# the identity function on it; the worker only substitutes usernames matching
# ^[A-Za-z0-9_-]+$ for the same reason, and passes the honest 404 through for
# anything else.
EDGE_SENTINEL   = "TMREDGEUSERNAME"
EDGE_PLACEHOLDER = "__TMR_USERNAME__"
EDGE_TEMPLATE   = os.path.join(ROOT, "static", "prerender", "u-fallback.html")

GRADED_MIN = 25   # minimum settled (won/lost/push) picks to index a profile (trust-first)

# Internal/system/test accounts to exclude even if they otherwise look eligible.
INTERNAL_DENYLIST = {"admin", "test", "tmr", "system", "support", "demo"}
# is_admin accounts are excluded UNLESS allowlisted here. BetLegend is the
# brand's flagship public handicapper record, not an internal account.
ADMIN_ALLOWLIST   = {"BetLegend"}

SPORT_LABELS = {
    "baseball_mlb": "MLB", "basketball_nba": "NBA", "basketball_wnba": "WNBA",
    "icehockey_nhl": "NHL", "americanfootball_nfl": "NFL",
    "americanfootball_ncaaf": "CFB", "basketball_ncaab": "CBB",
    "tennis": "Tennis",
}
def sport_label(key):
    key = key or ""
    if key in SPORT_LABELS:
        return SPORT_LABELS[key]
    if key.startswith("soccer"):
        return "Soccer"
    if key.startswith("tennis"):
        return "Tennis"
    return key.replace("_", " ").upper() if key else "Other"

SPORT_TRACKER = {
    "MLB": "/mlb-pick-tracker/", "NBA": "/nba-pick-tracker/",
    "NFL": "/nfl-pick-tracker/", "NHL": "/nhl-pick-tracker/",
    "Soccer": "/soccer-pick-tracker/",
}
def sport_cell(lab):
    """Sport label linked to its pick-tracker hub when one exists (internal mesh)."""
    href = SPORT_TRACKER.get(lab)
    return f'<a href="{href}">{html.escape(lab)}</a>' if href else html.escape(lab)

# PARALLEL_PREFETCH_20261119: ~2,700 sequential GETs no longer fit the 420 s stage
# budget once the prerender key stopped the 429s that used to cut the run short
# (stage timed out every run since 11/19 09:37Z). prefetch() warms this memo with
# a small thread pool; get() then answers from it. Failures are memoised too, so
# every caller sees exactly the outcome a sequential call would have had.
_MEMO = {}

def _get_raw(url):
    # BANDWIDTH_ETAG_20261102: conditional GET via scripts/api_etag_cache.py (304 = reuse last run's body).
    return api_etag_cache.get_json(url, {"Accept": "application/json", "Accept-Encoding": "gzip"}, timeout=45)

def get(url):
    hit = _MEMO.pop(url, None)
    if hit is None:
        return _get_raw(url)
    ok, val = hit
    if ok:
        return val
    raise val

def _warm(url):
    try:
        _MEMO[url] = (True, _get_raw(url))
    except Exception as ex:
        _MEMO[url] = (False, ex)

def prefetch(fn, items, workers=6):
    """Run fn over items on a thread pool purely to warm _MEMO via _warm()."""
    from concurrent.futures import ThreadPoolExecutor
    global get
    real = get
    def warming_get(url):
        if url not in _MEMO:
            _warm(url)
        ok, val = _MEMO[url]
        if ok:
            return val
        raise val
    get = warming_get
    try:
        with ThreadPoolExecutor(max_workers=workers) as ex:
            list(ex.map(lambda x: _safe(fn, x), items))
    finally:
        get = real

def _safe(fn, x):
    try:
        fn(x)
    except Exception:
        pass

def list_users():
    """Every verified public-directory member, regardless of graded-pick count.

    GET /api/users (the search/browse endpoint) additionally requires a
    settled public pick so search results never show an empty profile -- that
    filter is correct there, but it means a brand-new member with zero picks
    never appears in it, so this discovery loop used to never see them and
    never baked even a compact page for them (a guaranteed 404 the moment
    /api/users/newest-member surfaced them). /api/users/directory-usernames
    applies the same publicDirectoryUserWhere member filter WITHOUT the
    settled-pick requirement, so it can't miss anyone this script needs to
    guarantee a page for.
    """
    out, off = [], 0
    while True:
        d = get(f"{API}/users/directory-usernames?limit=200&offset={off}")
        u = d.get("users", [])
        out += u
        if len(u) < 200:
            break
        off += 200
    return out

def num(v, default=0.0):
    try:
        return float(v)
    except (TypeError, ValueError):
        return default

def graded_count(d):
    """Settled picks = wins+losses+pushes (the public graded record)."""
    return int(num(d.get("wins"))) + int(num(d.get("losses"))) + int(num(d.get("pushes")))

def eligible(detail):
    un = detail.get("username", "")
    if detail.get("verification_status") != "verified":
        return False, "not verified"
    if un.lower() in INTERNAL_DENYLIST:
        return False, "internal denylist"
    if detail.get("is_admin") and un not in ADMIN_ALLOWLIST:
        return False, "is_admin (not allowlisted)"
    g = graded_count(detail)
    if g < GRADED_MIN:
        return False, f"only {g} graded picks (< {GRADED_MIN})"
    return True, "ok"

# QA / audit accounts. These are created by test runs and BLP audits, are not
# real members, and must never become public SEO surfaces. INTERNAL_DENYLIST is
# exact-match only, so it never caught e.g. `qa_audit_20260726`,
# `nimaqacheck0801v2`, `blpauditacct1`, `blpanalyzercheck2026` -- all four were
# live, indexable /u/ pages.
TEST_ACCOUNT_RE = re.compile(
    r"(?:^qa[_-])|(?:qacheck)|(?:^test[_-])|(?:[_-]test$)|(?:auditacct)|"
    r"(?:analyzercheck)|(?:^blpaudit)|(?:^tmr_qa)|(?:^smoke[_-])|(?:^e2e[_-])",
    re.I)


def test_account(un):
    return bool(un) and bool(TEST_ACCOUNT_RE.search(un))


def confirmed_gone(un):
    """True ONLY when the API positively reports this member does not exist.

    Anything else (timeout, 5xx, rate limit, malformed JSON) returns False so the
    existing page is kept. See the ZOMBIE_20260809 note in main() for why this
    has to fail closed.
    """
    try:
        get(f"{API}/users/{urllib.parse.quote(un)}")
        return False
    except urllib.error.HTTPError as ex:
        if ex.code in (404, 410):
            return True
        return False
    except Exception:
        return False


def fetch_picks(un):
    """All public picks for a user (paginate; API caps limit at 100)."""
    out, off = [], 0
    while off < 900:
        try:
            d = get(f"{API}/picks?username={un}&limit=100&offset={off}")
        except Exception:
            break
        ps = d.get("picks", [])
        out += ps
        if len(ps) < 100:
            break
        off += 100
    return out

def fetch_metrics(un):
    """Live aggregator — the SAME source the /profile/ dashboard and the
    /handicappers/ leaderboard (pick-log recompute) use, so the baked public
    numbers match them instead of the lagging materialized /api/users columns."""
    try:
        return get(f"{API}/users/{un}/metrics")
    except Exception:
        return None

def fetch_awards(un):
    """Fetch the member's public awards and remove any repeated API rows."""
    try:
        data = get(f"{API}/awards/user/{urllib.parse.quote(un)}")
    except Exception:
        return []
    out, seen = [], set()
    for award in data.get("awards", []) or []:
        key = ("id", award.get("id")) if award.get("id") is not None else (
            "fallback", award.get("title"), award.get("period_label"), award.get("awarded_at"))
        if key not in seen:
            seen.add(key)
            out.append(award)
    return out

def award_period(award):
    if award.get("period_label"):
        return str(award["period_label"])
    month, year = award.get("awarded_for_month"), award.get("awarded_for_year")
    if month and year:
        try:
            return f"{MONTHS[int(month)]} {int(year)}"
        except (TypeError, ValueError, IndexError):
            pass
    return "Special Recognition"

def award_details(award):
    meta = award.get("metadata") or {}
    details = []
    if meta.get("record"):
        details.append(str(meta["record"]))
    elif meta.get("wins") is not None or meta.get("losses") is not None:
        rec = f"{int(num(meta.get('wins')))}-{int(num(meta.get('losses')))}"
        if meta.get("pushes") is not None:
            rec += f"-{int(num(meta.get('pushes')))}"
        details.append(f"{rec} record")
    if meta.get("graded") is not None:
        details.append(f"Record: {int(num(meta['graded']))} graded picks")
    if meta.get("net_units") is not None:
        units = num(meta["net_units"])
        details.append(f"{'+' if units > 0 else ''}{units:.2f} units")
    if meta.get("roi_pct") is not None:
        roi = num(meta["roi_pct"])
        details.append(f"{'+' if roi > 0 else ''}{roi:.2f}% ROI")
    if not details and award.get("description"):
        details.append(str(award["description"]))
    return details

def award_badge():
    return ('<span class="u-award-badge" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none">'
            '<path d="M19 10h26v14c0 9-5.8 16-13 16S19 33 19 24V10Z" fill="url(#uAwardGold)"/>'
            '<path d="M19 15H9c0 8 3.4 13 10.4 14.7M45 15h10c0 8-3.4 13-10.4 14.7M29 40h6v8h-6zM21 50h22l3 7H18l3-7Z" stroke="#ffe58a" stroke-width="3" stroke-linejoin="round"/>'
            '<path d="M25 50h14" stroke="#fff6c2" stroke-width="2" stroke-linecap="round"/>'
            '<defs><linearGradient id="uAwardGold" x1="32" y1="10" x2="32" y2="40" gradientUnits="userSpaceOnUse"><stop stop-color="#fff2a6"/><stop offset=".45" stop-color="#f6c453"/><stop offset="1" stop-color="#a96b12"/></linearGradient></defs>'
            '</svg></span>')

def awards_html(awards):
    if not awards:
        return ""
    e = html.escape
    cards = []
    for award in awards:
        stats = award_details(award)
        stats_html = ('<div class="u-award-stats">' +
                      ''.join(f'<span class="u-award-stat">{e(x)}</span>' for x in stats) +
                      '</div>' if stats else '')
        cards.append(
            '<article class="u-award-card">' + award_badge() +
            f'<div><div class="u-award-name">{e(award.get("title") or "TrustMyRecord Award")}</div>'
            f'<div class="u-award-period">{e(award_period(award))}</div>{stats_html}</div></article>')
    return ('<section class="u-awards" id="uAwards">'
            '<div class="u-awards-head"><div><h2>Awards Received</h2>'
            '<p class="u-awards-kicker">Performance awards and special recognition earned on TrustMyRecord.</p></div>'
            f'<span class="u-awards-count">{len(cards)} {"award" if len(cards) == 1 else "awards"}</span></div>'
            f'<div class="u-award-grid">{"".join(cards)}</div></section>')

def amer_to_dec(o):
    o = num(o)
    if o > 0:
        return 1 + o / 100.0
    if o < 0:
        return 1 + 100.0 / abs(o)
    return 0.0

def dec_to_amer(d):
    if d <= 1:
        return 0
    return round((d - 1) * 100) if d >= 2 else round(-100 / (d - 1))

def fmt_amer(o):
    o = int(round(o))
    return (f"+{o}" if o > 0 else str(o))

def tone_of(v):
    """'pos' / 'neg' / '' from the sign of an already-computed number."""
    v = num(v)
    return "pos" if v > 0 else "neg" if v < 0 else ""


def fmt_units(v):
    v = num(v)
    return ("+" if v > 0 else "") + f"{v:.2f}u"

def pt_stamp(iso):
    """'Sep 13, 2026 7:41 PM PT' from an ISO UTC timestamp, or '' when unparseable."""
    try:
        t = datetime.datetime.fromisoformat(str(iso).replace("Z", "+00:00"))
        try:
            from zoneinfo import ZoneInfo
            t = t.astimezone(ZoneInfo("America/Los_Angeles"))
        except Exception:
            # No tzdata: US Pacific is UTC-7 from the second Sunday of March to the first Sunday of November.
            t = t.astimezone(datetime.timezone(datetime.timedelta(hours=-7 if 3 < t.month < 11 else -8)))
        return f"{MONTHS[t.month]} {t.day}, {t.year} {t.strftime('%I:%M %p').lstrip('0')} PT"
    except Exception:
        return ""

MONTHS = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
def short_date(iso):
    try:
        t = datetime.datetime.fromisoformat(str(iso).replace("Z", "+00:00"))
        return f"{MONTHS[t.month]} {t.day}"
    except Exception:
        return ""

def short_team(name):
    name = (name or "").strip()
    return name.split()[-1] if name else ""

def derive(picks):
    """Return (graded_list_recent5, avg_odds_amer, sport_rows) from graded picks."""
    graded = [p for p in picks if p.get("status") in ("won", "lost", "push")]
    decs = [amer_to_dec(p.get("odds_snapshot")) for p in graded if num(p.get("odds_snapshot"))]
    avg_amer = dec_to_amer(sum(decs) / len(decs)) if decs else None
    # sport breakdown: count + W-L-P per sport
    by = {}
    for p in graded:
        lab = sport_label(p.get("sport_key"))
        rec = by.setdefault(lab, [0, 0, 0])
        st = p.get("status")
        if st == "won": rec[0] += 1
        elif st == "lost": rec[1] += 1
        else: rec[2] += 1
    sport_rows = sorted(by.items(), key=lambda kv: sum(kv[1]), reverse=True)
    # recent 5 graded by graded_at desc
    graded_sorted = sorted(graded, key=lambda p: p.get("graded_at") or "", reverse=True)
    # PROFILE_RESEARCH_20260929: the research section needs the whole graded
    # list (teams, earlier picks). Keyed by the member the picks belong to.
    for p in graded_sorted[:1]:
        if p.get("username"):
            GRADED_BY_USER[p["username"]] = graded_sorted
    return graded_sorted[:5], avg_amer, sport_rows, len(graded)


GRADED_BY_USER = {}

_HEX_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


def _hex(v, fallback):
    """Only ever let a real #rrggbb out of the API and into a style attribute."""
    v = (v or "").strip()
    return v if _HEX_RE.match(v) else fallback


def _initials(name):
    parts = [p for p in re.split(r"[\s._-]+", (name or "").strip()) if p]
    if not parts:
        return "?"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[1][0]).upper()


def avatar_markup(d, disp, avatar_url):
    """AVATAR_PARITY_20260917.

    The API moved a member's face onto a structured `avatar` object on 2026-09-05
    ("every member has a face, everywhere on the site"): {kind:'team-logo'|...,
    mark, primary, secondary, ink, logo}. `avatar_url` is null for most members
    now, and this builder only ever read `avatar_url` -- so the baked header
    rendered NO face at all while the app rendered the team crest. Read the new
    object first, fall back to the stored URL, and fall back again to the same
    initials monogram the app draws. Nothing here is invented: the mark, the
    colours and the crest all come from the member's own profile.
    """
    e = html.escape
    av = d.get("avatar") if isinstance(d.get("avatar"), dict) else None
    logo = (av or {}).get("logo") or ""
    if av and av.get("kind") == "team-logo" and logo.startswith("http"):
        bg = _hex(av.get("primary"), "#101018")
        ring = _hex(av.get("secondary"), "#00aeff")
        return (f'<span class="u-avatar u-avatar--team" style="background:{bg};border-color:{ring}">'
                f'<img src="{e(logo)}" alt="{e(disp)} avatar" width="70" height="70" '
                f'onerror="this.remove()"></span>')
    if avatar_url:
        return (f'<img class="u-avatar" src="{e(avatar_url)}" alt="{e(disp)} avatar" '
                f'width="92" height="92" onerror="this.remove()">')
    mark = ((av or {}).get("mark") or _initials(disp))[:2].upper()
    c1 = _hex((av or {}).get("primary"), "#00aeff")
    c2 = _hex((av or {}).get("secondary"), "#0067d6")
    ink = _hex((av or {}).get("ink"), "#ffffff")
    return (f'<span class="u-avatar u-avatar--mono" aria-hidden="true" '
            f'style="background:linear-gradient(135deg,{c1},{c2});color:{ink}">{e(mark)}</span>')


def member_since(iso):
    """'May 2026' from the API timestamp. Blank when there is nothing to say."""
    try:
        t = datetime.datetime.fromisoformat(str(iso).replace("Z", "+00:00"))
    except Exception:
        return ""
    return t.strftime("%b %Y")


def identity_chips(d, graded_total):
    """The line of status pills under the handle.

    Every pill is a fact already on the member's own /api/users record -- rank
    label, verification status, ledger size, join month, favourite teams. A pill
    whose field is empty is simply not rendered; nothing is padded.
    """
    e = html.escape
    chips = []
    if d.get("verification_status") == "verified":
        chips.append('<span class="u-chip u-chip--verified">Verified record</span>')
    rank = (d.get("rank_label") or d.get("ranking_status") or "").strip()
    if rank:
        chips.append(f'<span class="u-chip u-chip--rank">Rank <b>{e(rank)}</b></span>')
    if graded_total:
        chips.append(f'<span class="u-chip">Ledger <b>{int(graded_total)} graded</b></span>')
    since = member_since(d.get("created_at"))
    if since:
        chips.append(f'<span class="u-chip">Member since <b>{e(since)}</b></span>')
    if int(num(d.get("follower_count"))):
        chips.append(f'<span class="u-chip">Followers <b>{int(num(d.get("follower_count")))}</b></span>')
    teams = [str(t).strip() for t in (d.get("favorite_teams") or []) if str(t).strip()]
    if teams:
        chips.append(f'<span class="u-chip">Fan of <b>{e(", ".join(teams[:2]))}</b></span>')
    if d.get("is_founding_member"):
        chips.append('<span class="u-chip">Founding member</span>')
    return f'<div class="u-chips">{"".join(chips)}</div>' if chips else ""


# SHELL_BIO_PREVIEW_20261025: no-JS visitors and the shell fallback see this
# markup. The full biography stays in the HTML for crawlers and assistive tech.
# A long one is a native disclosure clamped to four lines. A short one stays a
# paragraph, so it does not grow a control that opens nothing. The /profile/
# app replaces this document when JavaScript runs and uses its own Read more.
SHELL_BIO_PREVIEW_CHARS = 68 * 4

def shell_bio_is_long(text):
    raw = (text or "").replace("\r\n", "\n").strip()
    if not raw:
        return False
    return raw.count("\n") >= 3 or len(raw) > SHELL_BIO_PREVIEW_CHARS

def shell_bio_html(text, escape):
    raw = (text or "").replace("\r\n", "\n").strip()
    if not raw:
        return ""
    body = escape(raw)
    if not shell_bio_is_long(raw):
        return f'<p class="u-bio">{body}</p>'
    return (
        '<details class="u-bio"><summary>'
        f'<span class="u-bio-text">{body}</span>'
        '<span class="u-bio-more"><span class="u-bio-more-open">Read more</span>'
        '<span class="u-bio-more-close">Show less</span></span>'
        '</summary></details>'
    )

def page_html(d, recent, avg_amer, sport_rows, m=None, siblings=None, awards=None,
              compact=False):
    """Render a /u/<username>/ page.

    SOFT404_20260809: `compact` no longer means "render an empty shell". It used
    to: the compact template emitted `<b>&mdash;</b><span>Loading record</span>`
    and an empty `#uDeep`, so ~70 profiles shipped ~500 characters of crawlable
    text with every real number arriving only after tmr-profile-hydrate.js ran.
    Google classifies that as a soft 404 (200 OK for a page that says nothing),
    which is exactly what the Search Console "Soft 404" bucket was full of.

    The record data was already being fetched at build time for the full
    template, so there was never a reason to withhold it here. `compact` now
    only means: below GRADED_MIN, so keep the modest title, add the
    "building a record" note, and stay out of the sitemap (owner instruction).
    Everything factual -- stats tiles, sport splits, recent graded picks,
    ProfilePage markup -- is baked exactly as it is for a full profile.

    Nothing here is invented: a member with no graded picks still gets no
    record blocks, because there is no record to state.
    """
    e = html.escape
    un    = d["username"]
    # IDENTITY_REVERT_20260809 (owner-approved). Unifying the templates on
    # 2026-08-09 pulled the FULL template's identity presentation onto the 61
    # compact pages as an unintended side effect: display_name replaced the
    # username in <h1>/<title>/og:title/JSON-LD (so /u/cfunesti/ started
    # announcing itself as "c$"), the tagline changed, and 23 titles gained the
    # member's win-loss record. None of that was requested; the approved change
    # was to bake the RECORD DATA, not to restyle whose page it is.
    #
    # A compact page therefore keeps its pre-2026-08-09 identity exactly:
    # username in the heading and title, the original tagline, the original
    # description. Only the body content (stat tiles, sport splits, recent
    # graded picks, ProfilePage markup, related links) is new.
    #
    # Full profiles are untouched by this and always used display_name.
    disp  = un if compact else (d.get("display_name") or un)
    tagline = "Public pick record" if compact else "Verified sports betting record"
    bio   = (d.get("bio") or "").strip()
    avatar= d.get("avatar_url") or ""
    if avatar.startswith("data:") or len(avatar) > 300:
        avatar = ""
    # Prefer the live aggregator (metrics) so the baked numbers match the
    # leaderboard + own dashboard; fall back to the /api/users detail columns.
    summ = (m or {}).get("summary") or {}
    strk = (m or {}).get("streaks") or {}
    if summ:
        w = int(num(summ.get("wins")))
        l = int(num(summ.get("losses")))
        p = int(num(summ.get("pushes")))
        tp = int(num(summ.get("total_picks"))) or (w + l + p)
        wr = num(summ.get("win_rate"))
        roi = num(summ.get("roi"))
        units = num(summ.get("net_units"))
        cur = int(num(strk.get("current", d.get("current_streak"))))
        best = int(num(strk.get("best", d.get("best_streak"))))
        if summ.get("avg_odds") is not None:
            avg_amer = int(num(summ.get("avg_odds")))
    else:
        w, l, p = int(num(d.get("wins"))), int(num(d.get("losses"))), int(num(d.get("pushes")))
        tp    = graded_count(d)
        wr    = num(d.get("win_rate"))
        roi   = num(d.get("roi"))
        units = num(d.get("net_units"))
        cur   = int(num(d.get("current_streak")))
        best  = int(num(d.get("best_streak")))
    rec   = f"{w}-{l}" + (f"-{p}" if p else "")
    url   = f"{SITE}/u/{un}/"
    # IDENTITY_REVERT_20260809: a compact page's <title> and description are the
    # pre-2026-08-09 strings, byte for byte. Putting a member's win-loss record in
    # the indexed title of their own page is a product decision, not an SEO fix,
    # and it was never approved -- do not reintroduce it here.
    if compact:
        title = f"{disp} | TrustMyRecord"
        desc  = (f"Public TrustMyRecord profile for {disp} - verified locked-pick record, units, "
                 f"ROI, and history. Building toward the featured leaderboard.")
    else:
        title = f"{disp} - Verified Sports Betting Record, ROI & Public Picks | TrustMyRecord"
        desc  = (f"View {disp}'s verified TrustMyRecord betting record, including graded picks, "
                 f"units, ROI, win percentage, streaks, and public performance history.")
    desc  = e(desc)
    # SHARE_SYSTEM_PHASE1_20260721: one card PER MEMBER, rendered on demand by
    # the API from this member's live ledger, instead of the single generic
    # og-profile.png that every profile used to share. The endpoint falls back
    # to that static image if the renderer is unavailable, so this can only
    # improve a preview, never break one.
    og_card = OG_CARD_BASE + "/profile/" + urllib.parse.quote(un) + ".png"
    # IDENTITY_REVERT_20260809: share/social identity strings also revert to the
    # pre-2026-08-09 compact wording. The og:image CARD still renders the live
    # record from the API -- that was never changed and is not identity text.
    compact_share_desc = (f"Public TrustMyRecord profile for {disp} - verified locked-pick record, "
                          f"units, ROI and history. Every pick is locked before game time and "
                          f"graded from the final result.")
    og_desc = e(compact_share_desc if compact
                else share_description(disp, w, l, p, tp, units, roi))
    og_social_title = (f"{disp} | TrustMyRecord" if compact
                       else f"{disp} - Verified Sports Betting Record | TrustMyRecord")
    og_img = (f'\n<meta property="og:image" content="{og_card}">'
              '\n<meta property="og:image:width" content="1200">'
              '\n<meta property="og:image:height" content="630">'
              f'\n<meta property="og:image:alt" content="{e(disp)} - verified record on TrustMyRecord">'
              '\n<meta name="twitter:card" content="summary_large_image">'
              f'\n<meta name="twitter:title" content="{e(og_social_title)}">'
              f'\n<meta name="twitter:description" content="{og_desc}">'
              f'\n<meta name="twitter:image" content="{og_card}">')
    # onerror: this page renders NOTHING when a member has no avatar, so an
    # unreachable URL degrades to exactly that supported state instead of the
    # browser's broken-image glyph. A stored avatar_url can be the API's
    # /users/<id>/avatar proxy, which 204s on an empty avatar and 404s on any
    # query error.
    avatar_html = avatar_markup(d, disp, avatar)
    chips_html = identity_chips(d, tp)
    bio_html = shell_bio_html(bio, e)
    share_html = share_button(un, disp)

    def stat(big, lab, tone=""):
        # tone is PRESENTATION ONLY -- it colours the tile from the sign of a number
        # that is computed exactly as before. No value is rounded, re-derived or
        # re-ordered here.
        card = "u-stat" + (f" is-{tone}" if tone else "")
        bcls = f' class="u-num {tone}"' if tone else ""
        return f'<div class="{card}"><b{bcls}>{e(big)}</b><span>{e(lab)}</span></div>'
    stats = [
        stat(rec, f"Record (W-L{'-P' if p else ''})"),
        stat(fmt_units(units), "Net Units", tone_of(units)),
        # Signed, 1-decimal: the exact format the profile app's ROI tile uses
        # (fmtSigned(s.roi,'%',1)), so the baked value never visibly flips
        # (e.g. -10.41% -> -10.4%) when the app hydrates over this page.
        stat(("+" if roi > 0 else "") + f"{roi:.1f}%", "ROI", tone_of(roi)),
        stat(f"{wr:.1f}%", "Win Rate"),
        stat(str(tp), "Graded Picks"),
        stat(("W" + str(cur)) if cur > 0 else ("L" + str(abs(cur))) if cur < 0 else "0",
             "Current Streak", tone_of(cur)),
    ]
    if best:
        stats.append(stat("W" + str(best), "Best Streak", "pos"))
    if avg_amer is not None:
        stats.append(stat(fmt_amer(avg_amer), "Avg Odds"))
    stats_html = "".join(stats)
    as_of = pt_stamp((m or {}).get("generated_at")) if m else ""
    # A member with nothing graded gets one honest tile, not a grid of zeros
    # that reads like broken data.
    if tp < 1:
        stats_html = stat("0", "Graded Picks")

    # Sport breakdown: rich (units/ROI/win%) when metrics is available, else
    # the record-only fallback from the pick log.
    sport_html = ""
    by_sport = (m or {}).get("splits", {}).get("by_sport") if m else None
    if by_sport:
        def sgn_u(v):
            v = num(v); return ("+" if v > 0 else "") + f"{v:.2f}u"
        def sgn_p(v):
            v = num(v); return ("+" if v > 0 else "") + f"{v:.2f}%"
        def clz(v):
            v = num(v); return "u-win" if v > 0 else "u-loss" if v < 0 else "u-push"
        # Merge competitions that share a display label (e.g. all soccer_* -> Soccer).
        merged = {}
        order = []
        for s in by_sport:
            lab = sport_label(s.get("key"))
            if lab not in merged:
                merged[lab] = {"w": 0, "l": 0, "p": 0, "t": 0, "net": 0.0, "risked": 0.0}
                order.append(lab)
            g = merged[lab]
            g["w"] += int(num(s.get("wins"))); g["l"] += int(num(s.get("losses")))
            g["p"] += int(num(s.get("pushes"))); g["t"] += int(num(s.get("total")))
            g["net"] += num(s.get("net")); g["risked"] += num(s.get("risked"))
        srows = []
        for lab in order:
            g = merged[lab]
            roi = (g["net"] / g["risked"] * 100) if g["risked"] else 0.0
            wr = (g["w"] / (g["w"] + g["l"]) * 100) if (g["w"] + g["l"]) else 0.0
            srows.append((lab, g, roi, wr))
        srows.sort(key=lambda x: -x[1]["t"])
        rows = "".join(
            f'<tr><td>{sport_cell(lab)}</td>'
            f'<td>{g["w"]}-{g["l"]}' + (f'-{g["p"]}' if g["p"] else '') + '</td>'
            f'<td>{g["t"]}</td>'
            f'<td class="{clz(g["net"])}">{e(sgn_u(g["net"]))}</td>'
            f'<td class="{clz(roi)}">{e(sgn_p(roi))}</td>'
            f'<td>{wr:.1f}%</td></tr>'
            for lab, g, roi, wr in srows)
        sport_html = (
            '<section class="u-block"><h2>Sport-by-sport breakdown</h2>'
            '<div class="u-scroll"><table class="u-table u-t--split"><thead><tr><th>Sport</th><th>Record</th>'
            '<th>Picks</th><th>Units</th><th>ROI</th><th>Win %</th></tr></thead>'
            f'<tbody>{rows}</tbody></table></div></section>')
    elif sport_rows:
        rows = "".join(
            f'<tr><td>{sport_cell(lab)}</td><td>{c[0]}-{c[1]}' + (f'-{c[2]}' if c[2] else '') + f'</td><td>{c[0]+c[1]+c[2]}</td></tr>'
            for lab, c in sport_rows)
        sport_html = (
            '<section class="u-block"><h2>Sport breakdown</h2>'
            '<table class="u-table u-t--split"><thead><tr><th>Sport</th><th>Record</th><th>Graded</th></tr></thead>'
            f'<tbody>{rows}</tbody></table></section>')

    recent_html = ""
    if recent:
        rows = []
        for r in recent:
            matchup = f"{short_team(r.get('away_team'))} @ {short_team(r.get('home_team'))}".strip(" @")
            sel = (r.get("selection") or "").strip()
            line = (r.get("line_snapshot") or "").strip()
            pick = (sel + (f" {line}" if line and line not in sel else "")).strip()
            odds = fmt_amer(num(r.get("odds_snapshot"))) if num(r.get("odds_snapshot")) else ""
            st = r.get("status")
            badge = {"won": "WON", "lost": "LOST", "push": "PUSH"}.get(st, st.upper())
            cls = {"won": "win", "lost": "loss", "push": "push"}.get(st, "")
            # STAKE IS NOT RESULT (2026-09-13). The old single "Units" column printed the
            # stake as "+5.00u" beside LOST and PUSH, which reads as profit. Risk is shown
            # unsigned, and Net is the graded result_units, signed and coloured by outcome.
            risk = num(r.get("risk_units")) or num(r.get("units"))
            net = num(r.get("result_units")) if r.get("result_units") is not None else (
                -risk if st == "lost" else 0.0 if st == "push" else None)
            net_s = "" if net is None else ("+" if net > 0 else "") + f"{net:.2f}u"
            d_s = short_date(r.get("graded_at") or r.get("commence_time"))
            rows.append(
                f'<tr><td>{e(d_s)}</td><td>{e(sport_label(r.get("sport_key")))}</td>'
                f'<td>{e(matchup)}</td><td>{e(pick)}{(" (" + odds + ")") if odds else ""}</td>'
                f'<td class="u-risk">{e(f"{risk:.2f}u")}</td><td class="u-{cls}">{e(net_s)}</td>'
                f'<td class="u-{cls}">{e(badge)}</td></tr>')
        recent_html = (
            '<section class="u-block"><h2>Recent graded picks</h2>'
            '<div class="u-scroll"><table class="u-table u-t--picks"><thead><tr><th>Date</th><th>Sport</th><th>Matchup</th>'
            '<th>Pick</th><th>Risk</th><th>Net</th><th>Result</th></tr></thead>'
            f'<tbody>{"".join(rows)}</tbody></table></div>'
            '<p class="u-note">Graded picks only. Pending picks are excluded until they settle. '
            'Risk is the stake; Net is what the pick won or lost after grading.</p></section>')

    related_html = ""
    if siblings:
        sib_links = " · ".join(
            f'<a href="/u/{e(s)}/">{e(s)}</a>' for s in siblings[:6])
        related_html = (
            '<section class="u-block"><h2>Compare verified records</h2>'
            f'<p class="u-links">{sib_links}</p></section>')
    ld = json.dumps({
        "@context": "https://schema.org", "@type": "ProfilePage",
        "mainEntity": {"@type": "Person", "name": disp, "url": url,
                       **({"image": avatar} if avatar else {})},
        "url": url,
    })
    # Below GRADED_MIN: say so plainly. This is the ONLY copy difference between
    # a compact and a full profile now -- the data blocks above are identical.
    building_html = ""
    if compact:
        building_html = (
            '<p class="u-how">Building a public record. '
            f'Full SEO feature listing unlocks at {GRADED_MIN} graded picks; '
            'the stats above are the live graded totals and update automatically '
            'as picks settle.</p>')
    # PROFILE_RESEARCH_20260929: research section from the metrics aggregator and
    # the graded pick list. Nothing invented; empty modules are omitted.
    research_html = profile_research.research_html(
        disp, un, m, GRADED_BY_USER.get(un) or [], tp, sport_label, short_team,
        joined=member_since(d.get("created_at")))
    # "How this record is verified" describes an existing record. Don't assert one
    # for a member who has never had a pick graded.
    how_html = "" if tp < 1 else (
        '<div class="u-how">'
        f'<strong>How this record is verified:</strong> every pick {e(disp)} makes is timestamped and\n'
        '    locked before the game starts, then graded automatically when the result settles. Wins and\n'
        '    losses both stay on this public record, so the units, ROI, and win percentage above reflect\n'
        '    the full graded history, not a highlight reel.\n'
        '  </div>')
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="index, follow">
<link rel="canonical" href="{url}">
<title>{e(title)}</title>
<meta name="description" content="{desc}">
<meta property="og:type" content="profile">
<meta property="og:title" content="{e(og_social_title)}">
<meta property="og:url" content="{url}">
<meta property="og:description" content="{og_desc}">{og_img}
<link rel="icon" type="image/svg+xml" href="/static/favicon.svg">
{DS_HEAD}
{SHARE_HEAD}
<script type="application/ld+json">
{ld}
</script>
<style>
{PROFILE_CSS}
{BOOT_CSS}</style>
{BOOT_NOSCRIPT}
{boot_script(un)}
</head>
<body class="tmr-ds tmr-u-booting">
{BOOT_SKELETON}
<main class="u-wrap">
  <nav class="u-crumb" aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/handicappers/">Handicappers</a> &rsaquo; <span>{e(disp)}</span></nav>
  <div class="u-head">
    {avatar_html}
    <div class="u-id">
      <h1 class="u-name">{e(disp)}</h1>
      <p class="u-tag"><b>@{e(un)}</b> · {e(tagline)}</p>
      {bio_html}
      {chips_html}
    </div>
  </div>
  {share_html}
  <section class="u-stats" id="uStats">
    {stats_html}
  </section>
  {('<p class="u-note u-asof">Record updated ' + e(as_of) + '</p>') if as_of else ''}
  {awards_html(awards or [])}
  <div id="uDeep">
  {sport_html}
  {recent_html}
  {related_html}
  </div>
  {research_html}
  {building_html}
  {how_html}
  <a class="u-cta" href="/register/">Start Your Free Verified Record</a>
  <div class="u-links">
    <strong>More from {e(disp)}:</strong>
    <a href="/profile/?user={e(un)}">Full interactive profile</a> ·
    <a href="/profile/?user={e(un)}#record">Picks &amp; record</a> ·
    <a href="/profile/?user={e(un)}#charts">Performance charts</a> ·
    <a href="/profile/?user={e(un)}#challenges">Challenges entered</a> ·
    <a href="/profile/?user={e(un)}#followers">Followers &amp; following</a> ·
    <a href="/forum/">Forum posts</a> ·
    <a href="/marketplace/seller/?u={e(un)}">Pick storefront</a>
  </div>
  <div class="u-links">
    <strong>Explore TrustMyRecord:</strong>
    <a href="/">Home</a> ·
    <a href="/sportsbook/">Make a Verified Pick</a> ·
    <a href="/leaderboards/">Verified Leaderboards</a> ·
    <a href="/handicappers/">Handicappers</a> ·
    <a href="/handicapping/">Handicapping Hub</a> ·
    <a href="/tools/">Tools &amp; Simulators</a> ·
    <a href="/root-zoo/challenges/">Challenges</a> ·
    <a href="/contests/">Contests</a> ·
    <a href="/forum/">Forum</a> ·
    <a href="/feed/">TMR Activity</a> ·
    <a href="/how-it-works/">How It Works</a>
  </div>
</main>
<script src="{_HYDRATE}" defer></script>
<script type="text/tmr-fallback" data-src="/static/js/tmr-public-awards.js?v=20260731awards1"></script>
{DS_FOOT}
</body>
</html>
"""

def compact_html(un, awards=None, d=None, recent=None, avg_amer=None,
                 sport_rows=None, m=None, siblings=None):
    """A below-GRADED_MIN profile, rendered by the SAME template as a full one.

    SOFT404_20260809: this used to be a second, divergent template that baked no
    record data at all -- just `Loading record` and an empty `#uDeep` -- so ~70
    live URLs returned 200 with ~500 characters of text and Google filed them
    under "Soft 404". The numbers were available at build time the whole way; the
    old template simply did not print them.

    Keeping one template is the actual fix: a divergent second template is what
    let a whole page family silently drift into an empty-shell state. Anything
    genuinely absent (no graded picks -> no record blocks) stays absent; nothing
    is invented to pad the page.
    """
    d = dict(d or {})
    d.setdefault("username", un)
    return page_html(d, recent or [], avg_amer, sport_rows or [], m,
                     siblings=siblings, awards=awards, compact=True)


def write_edge_fallback_template():
    """Emit static/prerender/u-fallback.html — see EDGE_FALLBACK_20260810 above.

    Rendered through compact_html() with an empty ledger, which is exactly what
    a member who registered seconds ago has. Because it comes out of the same
    renderer, a change to the profile template propagates to the edge fallback
    on the very next bake; there is no second template to drift.
    """
    out = compact_html(
        EDGE_SENTINEL,
        awards=[],
        d={"username": EDGE_SENTINEL, "display_name": EDGE_SENTINEL,
           "verification_status": "verified"},
        recent=[], avg_amer=None, sport_rows=[], m=None, siblings=[],
    )
    if EDGE_SENTINEL not in out:
        raise SystemExit("edge fallback: renderer emitted no username — refusing to write")
    out = out.replace(EDGE_SENTINEL, EDGE_PLACEHOLDER)
    os.makedirs(os.path.dirname(EDGE_TEMPLATE), exist_ok=True)
    with open(EDGE_TEMPLATE, "w", encoding="utf-8", newline="\n") as f:
        f.write(out)
    print(f"wrote edge fallback template ({len(out)} bytes, "
          f"{out.count(EDGE_PLACEHOLDER)} placeholders) -> {EDGE_TEMPLATE}")


def forum_thread_authors():
    """Usernames the forum links to as /u/<name>/.

    NAV_20260721: the interactive forum renders every thread/post author as a
    link to /u/<author>/, but this builder only guaranteed a page for members the
    directory and leaderboards can surface — which are gated on
    verification_status. An official bot account slipped through that gap and
    /u/TMRTrivia/ was live and 404ing from the Strategy board. Link integrity is
    the whole point of linked_lowdata, so forum authors feed it too.

    Fails soft: if the forum API is unreachable the build carries on with the
    leaderboard-derived set, exactly as before.
    """
    out, page = set(), 1
    try:
        while True:
            d = get(f"{API}/forum/threads?limit=100&page={page}")
            for t in d.get("threads") or []:
                if t.get("username"):
                    out.add(t["username"])
            pg = d.get("pagination") or {}
            if page >= int(pg.get("pages", 1) or 1):
                break
            page += 1
    except Exception as ex:
        print(f"  ! forum author fetch failed ({ex}) - continuing without it")
    return out


def main():
    dry = "--dry-run" in sys.argv
    base = list_users()
    eligible_pages, excluded = [], []
    linked_lowdata = set()   # every VERIFIED user the directory/leaderboard/sport
                             # boards can render (incl. 0-pick members) but who
                             # falls below GRADED_MIN. Each needs a real (compact)
                             # /u/ page so a leaderboard link to /u/<user>/ never
                             # 404s once those boards point at /u/ instead of the
                             # /profile/?user= shell.
    prefetch(lambda un: get(f"{API}/users/{un}"), [u["username"] for u in base])
    for u in base:
        un = u["username"]
        try:
            d = get(f"{API}/users/{un}")
            d = d.get("user", d)
        except Exception as ex:
            excluded.append((un, f"detail fetch failed: {ex}")); continue
        ok, why = eligible(d)
        if not ok:
            # Any verified, non-denylist, non-admin(unless allowlisted) member can
            # surface on a board, so guarantee a /u/ page exists for all of them.
            admin_ok = (not d.get("is_admin")) or (un in ADMIN_ALLOWLIST)
            if (d.get("verification_status") == "verified"
                    and un.lower() not in INTERNAL_DENYLIST
                    and admin_ok):
                linked_lowdata.add(un)
            excluded.append((un, why)); continue
        eligible_pages.append(d)

    elig_names = {d["username"] for d in eligible_pages}
    # existing on-disk /u pages below GRADED_MIN -> compact template (still indexable)
    existing = set(os.listdir(UDIR)) if os.path.isdir(UDIR) else set()
    # compact set = existing low-data dirs UNION linked low-data users still
    # missing a page (so a directory/leaderboard link never 404s).
    # NAV_20260721: forum author links are the other place the site points at
    # /u/<name>/, so they get the same guarantee.
    forum_linked = {n for n in forum_thread_authors()
                    if n.lower() not in INTERNAL_DENYLIST}
    to_compact = sorted(({n for n in existing
                          if os.path.isdir(os.path.join(UDIR, n))}
                         | linked_lowdata | forum_linked)
                        - elig_names)

    # ZOMBIE_20260809 -- prune pages for accounts that no longer exist.
    #
    # `existing` above meant a /u/ dir, once created, was regenerated forever.
    # Nine of them belonged to accounts the API now 404s (deleted members plus
    # four QA accounts that were never meant to be public SEO surfaces), so the
    # site was serving 200 OK for members that do not exist -- a permanent soft
    # 404 that no amount of content could fix, because there is no member.
    #
    # Only a POSITIVE 404 from the user detail endpoint prunes. Any other
    # outcome -- timeout, 5xx, rate limit, connection reset -- keeps the page.
    # Fail-closed matters here: this is a Render 512MB instance, and treating a
    # transient failure as "member deleted" would delete real profiles and hand
    # Google a fresh batch of 404s, which is the exact failure mode this whole
    # audit was cleaning up.
    zombies = []
    for un in list(to_compact):
        if un in linked_lowdata or un in forum_linked:
            continue          # something live still links here: keep it
        if confirmed_gone(un):
            zombies.append(un)
    if zombies:
        to_compact = [n for n in to_compact if n not in zombies]

    # QA/test accounts never become a NEW public page. Existing dirs are left
    # alone (removing an indexed URL is a bigger deal than a thin one); in
    # practice the QA accounts on disk are already deleted upstream, so the
    # zombie sweep above is what actually retires them.
    skipped_test = sorted(n for n in to_compact
                          if test_account(n) and not os.path.isdir(os.path.join(UDIR, n)))
    if skipped_test:
        to_compact = [n for n in to_compact if n not in skipped_test]

    print(f"eligible (>= {GRADED_MIN} graded): {len(eligible_pages)}")
    for d in sorted(eligible_pages, key=lambda x: x["username"].lower()):
        print(f"  + {d['username']}  ({graded_count(d)} graded)")
    print(f"excluded: {len(excluded)}")
    for un, why in sorted(excluded):
        print(f"  - {un}: {why}")
    print(f"compact low-data pages (existing + linked-but-missing): {len(to_compact)} -> {to_compact}")
    print(f"zombie pages to prune (API 404s the account): {len(zombies)} -> {zombies}")
    print(f"QA/test accounts not published: {len(skipped_test)} -> {skipped_test}")
    if dry:
        print("DRY RUN — no files written")
        return

    os.makedirs(UDIR, exist_ok=True)
    # PRERENDER_ISOLATION_20260915: every profile renders on its own. The page is
    # built in memory and written only when complete, so a member whose fetch or
    # render fails keeps their previous page and every other member still bakes.
    # One member's failed picks request used to abort the whole run.
    full_ok = compact_ok = 0
    def _warm_user(un):
        fetch_picks(un); fetch_metrics(un); fetch_awards(un)
        if un in to_compact:
            get(f"{API}/users/{urllib.parse.quote(un)}")
    prefetch(_warm_user, [d["username"] for d in eligible_pages] + list(to_compact))
    for d in eligible_pages:
        un = d["username"]
        ddir = os.path.join(UDIR, un)
        try:
            recent, avg_amer, sport_rows, _ = derive(fetch_picks(un))
            m = fetch_metrics(un)
            awards = fetch_awards(un)
            sibs = [x for x in sorted(elig_names) if x != un]
            page = page_html(d, recent, avg_amer, sport_rows, m, siblings=sibs, awards=awards)
            if not page or not page.strip():
                raise ValueError("empty HTML generated")
            os.makedirs(ddir, exist_ok=True)
            with open(os.path.join(ddir, "index.html"), "w", encoding="utf-8", newline="\n") as f:
                f.write(page)
            full_ok += 1
            record("profiles", f"/u/{un}/", "ok")
        except Exception as ex:
            existed = os.path.isfile(os.path.join(ddir, "index.html"))
            record("profiles", f"/u/{un}/", "kept" if existed else "failed", f"{type(ex).__name__}: {ex}")
            if not existed:
                elig_names.discard(un)  # no page on disk: no sitemap <loc> for it
    for un in to_compact:
        # SOFT404_20260809: compact pages get the SAME baked record data as full
        # ones. These three calls are the whole fix -- the data was always
        # available, the old compact template just never printed it.
        try:
            recent, avg_amer, sport_rows, _ = derive(fetch_picks(un))
            m = fetch_metrics(un)
            try:
                det = get(f"{API}/users/{urllib.parse.quote(un)}")
                det = det.get("user", det)
            except Exception:
                det = None
            sibs = [x for x in sorted(elig_names) if x != un]
            page = compact_html(un, awards=fetch_awards(un), d=det, recent=recent,
                                avg_amer=avg_amer, sport_rows=sport_rows, m=m,
                                siblings=sibs)
            if not page or not page.strip():
                raise ValueError("empty HTML generated")
            os.makedirs(os.path.join(UDIR, un), exist_ok=True)
            with open(os.path.join(UDIR, un, "index.html"), "w", encoding="utf-8", newline="\n") as f:
                f.write(page)
            compact_ok += 1
            record("profiles", f"/u/{un}/ (compact)", "ok")
        except Exception as ex:
            existed = os.path.isfile(os.path.join(UDIR, un, "index.html"))
            record("profiles", f"/u/{un}/ (compact)", "kept" if existed else "failed", f"{type(ex).__name__}: {ex}")
    for un in zombies:
        shutil.rmtree(os.path.join(UDIR, un), ignore_errors=True)
    print(f"wrote {full_ok}/{len(eligible_pages)} full + {compact_ok}/{len(to_compact)} compact pages under {UDIR} (ALL index, follow)")
    if zombies:
        print(f"pruned {len(zombies)} page(s) for accounts the API 404s (now correctly 404): {zombies}")
    if skipped_test:
        print(f"skipped {len(skipped_test)} QA/test account(s), never published: {skipped_test}")

    try:
        write_edge_fallback_template()
        record("profiles", "static/prerender/u-fallback.html", "ok")
    except BaseException as ex:  # the template raises SystemExit when it refuses to write
        if isinstance(ex, KeyboardInterrupt):
            raise
        record("profiles", "static/prerender/u-fallback.html", "kept", f"{type(ex).__name__}: {ex}")

    regen_sitemap(sorted(elig_names))

def regen_sitemap(usernames):
    if not os.path.exists(SITEMAP):
        print("sitemap.xml not found, skipping"); return
    with open(SITEMAP, encoding="utf-8") as f:
        xml = f.read()
    xml = re.sub(r"\s*<!-- BEGIN_PROFILE_URLS -->.*?<!-- END_PROFILE_URLS -->",
                 "", xml, flags=re.S)
    # DUP_LOC_20260910: the managed block is not the only place a /u/ URL can
    # live -- a batch of compact profile URLs was written straight into the body
    # of sitemap.xml on 2026-09-06. The moment one of those members crossed
    # GRADED_MIN this function emitted a SECOND <loc> for the same page, and the
    # SEO indexability gate fails closed on a duplicate <loc>, so every
    # Prerender Directory Refresh run aborted before publishing anything
    # (scpridematt, every run from that day on -- 4+ failed runs an hour).
    # Emit a username here only if the rest of the file does not already carry
    # its URL. The existing entry is left exactly as it is, so no profile URL is
    # ever dropped from the sitemap.
    already = set(re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", xml))
    block = ["  <!-- BEGIN_PROFILE_URLS -->"]
    emitted = 0
    for un in sorted(usernames):
        loc = f"{SITE}/u/{un}/"
        if loc in already:
            continue
        emitted += 1
        block.append(f"  <url><loc>{loc}</loc><changefreq>daily</changefreq>"
                     f"<priority>0.6</priority></url>")
    block.append("  <!-- END_PROFILE_URLS -->")
    block = "\n".join(block)
    xml = xml.replace("</urlset>", block + "\n</urlset>")
    with open(SITEMAP, "w", encoding="utf-8", newline="\n") as f:
        f.write(xml)
    print(f"sitemap.xml updated with {emitted} eligible profile URL(s) in the managed block; "
          f"{len(usernames) - emitted} already present elsewhere in the file")

if __name__ == "__main__":
    main()
