#!/usr/bin/env python3
"""
seo_health_report.py — Recurring Technical & Organic Growth SEO Health Report (Requirement #8)

Generates a reproducible Markdown + JSON health report combining:
  1. Google Search Console API performance (7-day, 28-day vs prior 28-day, 90-day):
     - Total organic clicks, impressions, CTR, average position
     - Sitemaps submitted vs indexed counts and error counts
     - Top revenue/acquisition template performance (Simulators, Matchup of the Day,
       Handicapping hubs, Profiles /u/, Root Zoo, ATW, Premium/Pro, Guides)
     - Striking-distance pages (average position 4-20, >= 50 impressions)
     - Declining pages (28d vs prior 28d clicks drop)
  2. Live technical SEO audit summary (optional --with-live-audit calling scripts/seo_audit.py)
  3. Organic subscription conversion tracking summary (reads optional JSON/Markdown
     conversion scoreboard when --conversions-file is passed; reports tracking status
     explicitly when organic attribution is not yet wired).

Usage:
    python scripts/seo_health_report.py --credentials C:/Users/BL/google_credentials.json --out-dir reports/seo
    python scripts/seo_health_report.py --offline-gsc-dir <dir_with_json> --out-dir reports/seo
"""

import argparse
import datetime as dt
import json
import os
import re
import subprocess
import sys

SITE_PROPERTY = "https://trustmyrecord.com/"
FALLBACK_PROPERTIES = (
    "https://trustmyrecord.com/",
    "sc-domain:trustmyrecord.com",
)
SITE_URL = "https://trustmyrecord.com"


def classify_template(url):
    path = url.replace(SITE_URL, "")
    if path in ("", "/"):
        return "Homepage"
    if re.match(r"^/(mlb|nba|nfl|nhl)-(season-|playoff-)?simulator/", path) or path.startswith("/sports-simulators/"):
        return "Simulators"
    if path.startswith("/matchup-of-the-day/") or path.startswith("/matchups/"):
        return "Matchup of the Day / Game Files"
    if path.startswith("/handicapping/"):
        return "Handicapping & Matchup Hubs"
    if path.startswith("/u/") or path in ("/handicappers/", "/leaderboards/"):
        return "Handicapper Profiles & Leaderboards"
    if path.startswith("/root-zoo/"):
        return "The Root Zoo"
    if path.startswith("/around-the-web/"):
        return "Around the Web"
    if path.startswith("/premium/") or path.startswith("/betlegend-pro/") or path.startswith("/pro/"):
        return "Premium & Pro Landing Pages"
    if path.startswith("/forum/"):
        return "Forum"
    if path.startswith("/tennis/"):
        return "Tennis"
    return "Guides & Other Core Pages"


def resolve_site_property(svc, preferred=None):
    """Pick the best authorized Search Console property for TrustMyRecord."""
    if preferred:
        return preferred
    try:
        entries = svc.sites().list().execute().get("siteEntry", [])
        avail = {
            e.get("siteUrl")
            for e in entries
            if e.get("permissionLevel") != "siteUnverifiedUser" and e.get("siteUrl")
        }
        for cand in FALLBACK_PROPERTIES:
            if cand in avail:
                return cand
    except Exception:
        pass
    return SITE_PROPERTY


def fetch_gsc_live(creds_path, end_date, site_property=None):
    from google.oauth2 import service_account
    from googleapiclient.discovery import build

    creds = service_account.Credentials.from_service_account_file(
        creds_path, scopes=["https://www.googleapis.com/auth/webmasters.readonly"]
    )
    svc = build("searchconsole", "v1", credentials=creds, cache_discovery=False)
    prop = resolve_site_property(svc, preferred=site_property)

    def query_pages(start_d, end_d):
        rows = []
        start_row = 0
        while True:
            body = {
                "startDate": start_d.isoformat(),
                "endDate": end_d.isoformat(),
                "dimensions": ["page"],
                "rowLimit": 25000,
                "startRow": start_row,
            }
            resp = svc.searchanalytics().query(siteUrl=prop, body=body).execute()
            batch = resp.get("rows", [])
            rows.extend(batch)
            if len(batch) < 25000:
                break
            start_row += len(batch)
        return rows

    cur28_end = end_date
    cur28_start = end_date - dt.timedelta(days=27)
    prev28_end = cur28_start - dt.timedelta(days=1)
    prev28_start = prev28_end - dt.timedelta(days=27)
    cur7_start = end_date - dt.timedelta(days=6)
    cur90_start = end_date - dt.timedelta(days=89)

    sitemaps = svc.sitemaps().list(siteUrl=prop).execute().get("sitemap", [])
    return {
        "property": prop,
        "window": {
            "end_date": cur28_end.isoformat(),
            "cur7": [cur7_start.isoformat(), cur28_end.isoformat()],
            "cur28": [cur28_start.isoformat(), cur28_end.isoformat()],
            "prev28": [prev28_start.isoformat(), prev28_end.isoformat()],
            "cur90": [cur90_start.isoformat(), cur28_end.isoformat()],
        },
        "sitemaps": sitemaps,
        "pages_cur7": query_pages(cur7_start, cur28_end),
        "pages_cur28": query_pages(cur28_start, cur28_end),
        "pages_prev28": query_pages(prev28_start, prev28_end),
        "pages_90d": query_pages(cur90_start, cur28_end),
    }


def load_offline_gsc(gsc_dir):
    def _load(name):
        p = os.path.join(gsc_dir, name)
        if not os.path.isfile(p):
            return []
        data = json.load(open(p, encoding="utf-8"))
        return data.get("rows", data) if isinstance(data, dict) else data

    sm_path = os.path.join(gsc_dir, "gsc_sitemaps.json")
    sitemaps = []
    if os.path.isfile(sm_path):
        sm_raw = json.load(open(sm_path, encoding="utf-8"))
        sitemaps = sm_raw.get("sitemap", sm_raw) if isinstance(sm_raw, dict) else sm_raw

    return {
        "window": {"source": gsc_dir},
        "sitemaps": sitemaps,
        "pages_cur7": _load("gsc_pages_cur7.json"),
        "pages_cur28": _load("gsc_pages_cur28.json"),
        "pages_prev28": _load("gsc_pages_prev28.json"),
        "pages_90d": _load("gsc_pages_90d.json"),
    }


def summarize_rows(rows):
    clicks = sum(r.get("clicks", 0) for r in rows)
    impr = sum(r.get("impressions", 0) for r in rows)
    ctr = (clicks / impr * 100.0) if impr else 0.0
    pos = (sum(r.get("position", 0) * r.get("impressions", 0) for r in rows) / impr) if impr else 0.0
    return {
        "pages_with_impressions": len(rows),
        "clicks": round(clicks, 1),
        "impressions": int(impr),
        "ctr_pct": round(ctr, 2),
        "weighted_avg_position": round(pos, 2),
    }


def build_report(gsc_data, live_audit=None, conversions_summary=None):
    cur28 = gsc_data.get("pages_cur28", [])
    prev28 = gsc_data.get("pages_prev28", [])
    cur90 = gsc_data.get("pages_90d", [])
    cur7 = gsc_data.get("pages_cur7", [])

    # Template breakdown (28d)
    by_tpl = {}
    for r in cur28:
        url = r["keys"][0]
        tpl = classify_template(url)
        b = by_tpl.setdefault(tpl, {"pages": 0, "clicks": 0.0, "impressions": 0, "pos_impr": 0.0})
        b["pages"] += 1
        b["clicks"] += r.get("clicks", 0)
        b["impressions"] += r.get("impressions", 0)
        b["pos_impr"] += r.get("position", 0) * r.get("impressions", 0)
    tpl_rows = []
    for tpl, b in sorted(by_tpl.items(), key=lambda kv: -kv[1]["impressions"]):
        impr = b["impressions"]
        tpl_rows.append({
            "template": tpl,
            "pages": b["pages"],
            "clicks": round(b["clicks"], 1),
            "impressions": int(impr),
            "ctr_pct": round((b["clicks"] / impr * 100.0) if impr else 0.0, 2),
            "avg_pos": round((b["pos_impr"] / impr) if impr else 0.0, 1),
        })

    # Striking distance (pos 4..20, >= 50 impr in 28d)
    striking = []
    for r in cur28:
        pos = r.get("position", 99)
        impr = r.get("impressions", 0)
        if 4.0 <= pos <= 20.0 and impr >= 50:
            striking.append({
                "url": r["keys"][0],
                "template": classify_template(r["keys"][0]),
                "clicks": int(r.get("clicks", 0)),
                "impressions": int(impr),
                "ctr_pct": round(r.get("ctr", 0) * 100.0, 2),
                "position": round(pos, 1),
            })
    striking.sort(key=lambda x: (-x["impressions"], x["ctr_pct"]))

    # Declining pages (28d vs prior 28d)
    prev_map = {r["keys"][0]: r for r in prev28}
    cur_map = {r["keys"][0]: r for r in cur28}
    declining = []
    for url, pr in prev_map.items():
        pc = pr.get("clicks", 0)
        cc = cur_map.get(url, {}).get("clicks", 0)
        delta = cc - pc
        if delta <= -5:
            declining.append({
                "url": url,
                "template": classify_template(url),
                "prev28_clicks": int(pc),
                "cur28_clicks": int(cc),
                "delta_clicks": int(delta),
                "cur28_impr": int(cur_map.get(url, {}).get("impressions", 0)),
                "cur28_pos": round(cur_map.get(url, {}).get("position", 0), 1),
            })
    declining.sort(key=lambda x: x["delta_clicks"])

    sitemaps_summary = []
    for sm in gsc_data.get("sitemaps", []):
        contents = sm.get("contents") or []
        submitted = sum(int(c.get("submitted", 0)) for c in contents)
        indexed = sum(int(c.get("indexed", 0)) for c in contents)
        sitemaps_summary.append({
            "path": sm.get("path"),
            "submitted": submitted,
            "indexed": indexed,
            "errors": int(sm.get("errors", 0)),
            "warnings": int(sm.get("warnings", 0)),
            "lastDownloaded": sm.get("lastDownloaded"),
        })

    return {
        "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "property": gsc_data.get("property") or SITE_PROPERTY,
        "window": gsc_data.get("window", {}),
        "totals": {
            "cur7": summarize_rows(cur7) if cur7 else None,
            "cur28": summarize_rows(cur28),
            "prev28": summarize_rows(prev28),
            "cur90": summarize_rows(cur90),
        },
        "sitemaps": sitemaps_summary,
        "templates_28d": tpl_rows,
        "striking_distance_top25": striking[:25],
        "declining_pages_top20": declining[:20],
        "live_technical_audit": live_audit,
        "organic_conversions": conversions_summary or {
            "status": "not_connected",
            "note": "Pass --conversions-file <json> with GA4/Stripe organic-attributed checkout/subscription counts once UTM/landing-page attribution is connected.",
        },
    }


def render_markdown(rep):
    c28 = rep["totals"]["cur28"]
    p28 = rep["totals"]["prev28"]
    c90 = rep["totals"]["cur90"]
    click_delta = c28["clicks"] - p28["clicks"]
    impr_delta = c28["impressions"] - p28["impressions"]

    lines = [
        f"# TrustMyRecord SEO Health Report ({rep['generated_at_utc'][:10]})",
        "",
        f"- **Property:** `{rep['property']}`",
        f"- **Generated (UTC):** `{rep['generated_at_utc']}`",
        "",
        "## 1. Organic Search KPIs",
        "",
        "| Window | Pages w/ Impr | Clicks | Impressions | CTR | Weighted Avg Pos |",
        "|---|---:|---:|---:|---:|---:|",
        f"| Current 28d | {c28['pages_with_impressions']:,} | {c28['clicks']:,} ({click_delta:+.1f}) | {c28['impressions']:,} ({impr_delta:+,}) | {c28['ctr_pct']:.2f}% | {c28['weighted_avg_position']:.2f} |",
        f"| Prior 28d | {p28['pages_with_impressions']:,} | {p28['clicks']:,} | {p28['impressions']:,} | {p28['ctr_pct']:.2f}% | {p28['weighted_avg_position']:.2f} |",
        f"| Last 90d | {c90['pages_with_impressions']:,} | {c90['clicks']:,} | {c90['impressions']:,} | {c90['ctr_pct']:.2f}% | {c90['weighted_avg_position']:.2f} |",
        "",
        "## 2. Sitemaps",
        "",
        "| Sitemap | Submitted | Indexed (API) | Errors | Warnings | Last Downloaded |",
        "|---|---:|---:|---:|---:|---|",
    ]
    for sm in rep["sitemaps"]:
        lines.append(
            f"| `{sm['path']}` | {sm['submitted']:,} | {sm['indexed']:,} | {sm['errors']} | {sm['warnings']} | `{sm['lastDownloaded']}` |"
        )
    lines += [
        "",
        "## 3. Performance by Template (Current 28d)",
        "",
        "| Template | Pages | Clicks | Impressions | CTR | Avg Pos |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for t in rep["templates_28d"]:
        lines.append(
            f"| {t['template']} | {t['pages']:,} | {t['clicks']:,} | {t['impressions']:,} | {t['ctr_pct']:.2f}% | {t['avg_pos']:.1f} |"
        )
    lines += [
        "",
        "## 4. Top Striking-Distance Pages (Positions 4–20, >=50 Impr in 28d)",
        "",
        "| URL | Template | Clicks | Impressions | CTR | Avg Pos |",
        "|---|---|---:|---:|---:|---:|",
    ]
    for s in rep["striking_distance_top25"][:15]:
        lines.append(
            f"| `{s['url'].replace(SITE_URL, '')}` | {s['template']} | {s['clicks']:,} | {s['impressions']:,} | {s['ctr_pct']:.2f}% | {s['position']:.1f} |"
        )
    lines += [
        "",
        "## 5. Top Declining Pages (28d vs Prior 28d)",
        "",
        "| URL | Template | Prior 28d Clicks | Cur 28d Clicks | Delta | Cur Impr | Cur Pos |",
        "|---|---|---:|---:|---:|---:|---:|",
    ]
    for d in rep["declining_pages_top20"][:15]:
        lines.append(
            f"| `{d['url'].replace(SITE_URL, '')}` | {d['template']} | {d['prev28_clicks']:,} | {d['cur28_clicks']:,} | {d['delta_clicks']:+,} | {d['cur28_impr']:,} | {d['cur28_pos']:.1f} |"
        )
    lines += [
        "",
        "## 6. Technical Audit & Organic Conversion Tracking",
        "",
        f"- **Live Technical Audit:** `{json.dumps(rep['live_technical_audit']) if rep['live_technical_audit'] else 'not run in this invocation (pass --with-live-audit)'}`",
        f"- **Organic Subscription Conversions:** `{json.dumps(rep['organic_conversions'])}`",
        "",
    ]
    return "\n".join(lines)


def main():
    ap = argparse.ArgumentParser(description="Generate TrustMyRecord recurring SEO health report")
    ap.add_argument("--credentials", help="Path to Google Search Console service-account JSON")
    ap.add_argument("--property", help="Optional explicit Search Console siteUrl override (defaults to auto-detect)")
    ap.add_argument("--offline-gsc-dir", help="Directory containing cached gsc_*.json files")
    ap.add_argument("--out-dir", required=True, help="Output directory for Markdown and JSON report")
    ap.add_argument("--with-live-audit", action="store_true", help="Also run scripts/seo_audit.py --include-root-zoo --rz-limit 30")
    ap.add_argument("--conversions-file", help="Optional JSON file with organic subscription conversion metrics")
    args = ap.parse_args()

    if args.offline_gsc_dir:
        gsc = load_offline_gsc(args.offline_gsc_dir)
    elif args.credentials:
        end_d = dt.date.today() - dt.timedelta(days=1)
        gsc = fetch_gsc_live(args.credentials, end_d, site_property=args.property)
    else:
        raise SystemExit("Provide either --credentials or --offline-gsc-dir")

    live_audit = None
    if args.with_live_audit:
        here = os.path.dirname(os.path.abspath(__file__))
        tmp_json = os.path.join(args.out_dir, "live_audit_latest.json")
        os.makedirs(args.out_dir, exist_ok=True)
        r = subprocess.run(
            [sys.executable, os.path.join(here, "seo_audit.py"), "--include-root-zoo", "--rz-limit", "30", "--json-out", tmp_json],
            capture_output=True, text=True
        )
        live_audit = {"exit_code": r.returncode}
        if os.path.isfile(tmp_json):
            live_audit["summary"] = json.load(open(tmp_json, encoding="utf-8")).get("summary")

    conv = None
    if args.conversions_file and os.path.isfile(args.conversions_file):
        conv = json.load(open(args.conversions_file, encoding="utf-8"))

    rep = build_report(gsc, live_audit=live_audit, conversions_summary=conv)
    os.makedirs(args.out_dir, exist_ok=True)
    stamp = rep["generated_at_utc"][:10]
    json_path = os.path.join(args.out_dir, f"seo-health-{stamp}.json")
    md_path = os.path.join(args.out_dir, f"seo-health-{stamp}.md")
    with open(json_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(rep, fh, indent=2)
    with open(md_path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(render_markdown(rep))
    print(f"Wrote {md_path} and {json_path}")


if __name__ == "__main__":
    main()
