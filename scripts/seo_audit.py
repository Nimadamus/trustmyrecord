#!/usr/bin/env python3
"""TrustMyRecord automated live SEO crawl check (SEO_INDEXING_PROTOCOL.md section 8).

Run after EVERY deploy that touches pages, sitemap.xml, sitemap-root-zoo.xml, or robots.txt:
    python scripts/seo_audit.py
    python scripts/seo_audit.py --include-root-zoo --rz-limit 100

Checks (live site, no auth):
  1. https://trustmyrecord.com/ , /robots.txt , and every Sitemap: URL advertised in robots.txt return 200
  2. robots.txt references both /sitemap.xml and /sitemap-root-zoo.xml and does not Disallow Googlebot from /
  3. Every checked sitemap URL returns 200 directly (no 3xx redirect, no 404, no 5xx)
  4. No sitemap URL carries meta robots noindex or X-Robots-Tag noindex
  5. Every sitemap URL has a self-referencing canonical (exact match)
  6. Every sitemap URL has a non-empty <title>, <h1>, and valid JSON-LD blocks (if present)

Exit 0 = ALL SEO CHECKS PASSED. Exit 2 = failures listed.
"""
import argparse
import concurrent.futures
import datetime as dt
import json
import os
import re
import sys
import urllib.error
import urllib.request

BASE = "https://trustmyrecord.com"
REQUIRED_SITEMAPS = (
    f"{BASE}/sitemap.xml",
    f"{BASE}/sitemap-root-zoo.xml",
)
UA = {"User-Agent": "Mozilla/5.0 (compatible; TMR-SEO-Audit/1.1)"}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


OPENER = urllib.request.build_opener(NoRedirect)


def fetch(url):
    """Return (status, headers, body_text_or_None, redirect_location)."""
    try:
        r = OPENER.open(urllib.request.Request(url, headers=UA), timeout=30)
        return r.status, r.headers, r.read(1200000).decode("utf-8", "ignore"), ""
    except urllib.error.HTTPError as e:
        return e.code, e.headers, None, e.headers.get("Location", "")
    except Exception as e:  # network error
        return 0, {}, None, str(e)


def check_url(url):
    errs = []
    status, headers, body, loc = fetch(url)
    if status != 200:
        errs.append(f"{url} -> HTTP {status} {loc}".strip())
        return errs
    xrt = (headers.get("X-Robots-Tag") or "").lower()
    if "noindex" in xrt:
        errs.append(f"{url} -> X-Robots-Tag noindex")
    robots = re.search(r'<meta[^>]+name=["\']robots["\'][^>]*>', body, re.I)
    if robots and "noindex" in robots.group(0).lower():
        errs.append(f"{url} -> meta robots noindex")
    canon = re.search(r'<link[^>]+rel=["\']canonical["\'][^>]*href=["\']([^"\']+)["\']', body, re.I)
    if not canon:
        canon = re.search(r'<link[^>]+href=["\']([^"\']+)["\'][^>]*rel=["\']canonical["\']', body, re.I)
    if not canon:
        errs.append(f"{url} -> MISSING canonical")
    elif canon.group(1) != url:
        errs.append(f"{url} -> canonical mismatch: {canon.group(1)}")
    if not re.search(r"<title[^>]*>\s*\S[\s\S]*?</title>", body, re.I):
        errs.append(f"{url} -> missing/empty <title>")
    if not re.search(r"<h1[\s>]", body, re.I):
        errs.append(f"{url} -> missing <h1>")
    for idx, blk in enumerate(re.findall(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>([\s\S]*?)</script>', body, re.I)):
        try:
            json.loads(blk)
        except Exception as exc:
            errs.append(f"{url} -> invalid JSON-LD block #{idx}: {str(exc)[:80]}")
    return errs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--include-root-zoo", action="store_true", help="Also crawl URLs from /sitemap-root-zoo.xml")
    ap.add_argument("--rz-limit", type=int, default=60, help="Max Root Zoo sitemap URLs to crawl (0 = all; rate-limited to 4 workers)")
    ap.add_argument("--json-out", help="Optional file path to write a structured JSON audit report")
    args = ap.parse_args()

    failures = []
    sitemap_bodies = {}

    # 1-2. homepage, robots, required sitemaps
    for path in ("/", "/robots.txt", "/sitemap.xml", "/sitemap-root-zoo.xml"):
        status, _, body, loc = fetch(BASE + path)
        print(f"{status} {BASE}{path}")
        if status != 200:
            failures.append(f"{BASE}{path} -> HTTP {status} {loc}".strip())
            body = None
        if path == "/robots.txt" and body:
            for req_sm in REQUIRED_SITEMAPS:
                if f"Sitemap: {req_sm}" not in body:
                    failures.append(f"robots.txt missing full sitemap URL: {req_sm}")
            for block in re.split(r"\n\s*\n", body):
                if re.search(r"User-agent:\s*(\*|Googlebot)\s*$", block, re.I | re.M) and re.search(r"^Disallow:\s*/\s*$", block, re.M):
                    failures.append(f"robots.txt blocks Googlebot/* from /: {block[:80]}")
        if path.startswith("/sitemap") and body:
            sitemap_bodies[path] = body

    urls = re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", sitemap_bodies.get("/sitemap.xml", ""))
    rz_urls = re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", sitemap_bodies.get("/sitemap-root-zoo.xml", ""))
    if not urls:
        failures.append("sitemap.xml has zero <loc> URLs")
    if not rz_urls:
        failures.append("sitemap-root-zoo.xml has zero <loc> URLs")
    print(f"sitemap.xml URLs: {len(urls)} | sitemap-root-zoo.xml URLs: {len(rz_urls)}")

    # 3-6. every sitemap.xml URL
    with concurrent.futures.ThreadPoolExecutor(8) as ex:
        for errs in ex.map(check_url, urls):
            failures.extend(errs)

    checked_rz = 0
    if args.include_root_zoo and rz_urls:
        if args.rz_limit and len(rz_urls) > args.rz_limit:
            non_games = [u for u in rz_urls if "/root-zoo/games/" not in u]
            games = [u for u in rz_urls if "/root-zoo/games/" in u]
            take_ng = min(len(non_games), max(10, args.rz_limit // 2))
            take_g = max(0, args.rz_limit - take_ng)
            rz_batch = non_games[:take_ng] + games[:take_g]
        else:
            rz_batch = rz_urls
        checked_rz = len(rz_batch)
        with concurrent.futures.ThreadPoolExecutor(4) as ex:
            for errs in ex.map(check_url, rz_batch):
                failures.extend(errs)

    if args.json_out:
        out_dir = os.path.dirname(os.path.abspath(args.json_out))
        if out_dir:
            os.makedirs(out_dir, exist_ok=True)
        payload = {
            "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
            "base": BASE,
            "passed": len(failures) == 0,
            "summary": {
                "sitemap_urls": len(urls),
                "root_zoo_urls_total": len(rz_urls),
                "root_zoo_urls_checked": checked_rz,
                "failures_count": len(failures),
            },
            "failures": failures,
        }
        with open(args.json_out, "w", encoding="utf-8", newline="\n") as fh:
            json.dump(payload, fh, indent=2)

    print()
    if failures:
        print("SEO AUDIT FAILED:")
        for f in failures[:50]:
            print("  -", f)
        if len(failures) > 50:
            print(f"  ... and {len(failures) - 50} more")
        sys.exit(2)
    extra = f" + {checked_rz} Root Zoo URLs" if checked_rz else ""
    print(f"ALL SEO CHECKS PASSED ({len(urls)} sitemap.xml URLs{extra}: 200, no redirect, no noindex, self-canonical, title+h1, valid JSON-LD)")
    sys.exit(0)


if __name__ == "__main__":
    main()
