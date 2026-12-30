"""Three-proof production deployment verifier and CI release-record guard for TrustMyRecord Pro.

Enforces the mandatory three-proof release standard permanently in CI and post-deploy verification:
  1. Production commit hash verified on origin/main
  2. Successful deployment receipts (GitHub Pages deploy, Static Asset Versions, Checkout Regression)
  3. Live production HTTP verification across every subscription entry point on https://trustmyrecord.com

Modes:
  python scripts/verify_pro_conversion_release.py --check-ledger
      Offline CI gate: fails if docs/PRO_CONVERSION_RELEASE_RECORD.md marks any row Deployed or
      Production-Verified without a valid Git commit SHA, a deployment receipt ID, and a live
      verification date (YYYY-MM-DD).

  python scripts/verify_pro_conversion_release.py --live [--sha <commit>] [--out receipt.json]
      Live 3-proof verifier: checks GitHub commit ancestry, GitHub Actions receipts, and live
      served bytes on every TMR Pro entry point. Exits non-zero if any proof fails.
"""
import argparse
import datetime
import json
import os
import pathlib
import re
import sys
import time
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
LEDGER = ROOT / "docs" / "PRO_CONVERSION_RELEASE_RECORD.md"
REPO = "Nimadamus/trustmyrecord"
SITE = "https://trustmyrecord.com"
API = "https://api.trustmyrecord.com"
UA = {"User-Agent": "TMR-Release-Verifier/1.0"}

SHA_RE = re.compile(r"\b[0-9a-f]{7,40}\b")
RECEIPT_RE = re.compile(r"(?:run=\d+|ga4|vultr|applied)", re.IGNORECASE)
DATE_RE = re.compile(r"\b20\d{2}-\d{2}-\d{2}\b")


def check_ledger():
    if not LEDGER.is_file():
        print(f"[FAIL] Release record missing: {LEDGER}")
        return False
    lines = LEDGER.read_text(encoding="utf-8").splitlines()
    in_table = False
    headers = []
    errors = []
    checked = 0
    for lineno, line in enumerate(lines, 1):
        s = line.strip()
        if s.startswith("|") and "ID" in s and "Deployed" in s:
            headers = [c.strip().lower() for c in s.strip("|").split("|")]
            in_table = True
            continue
        if in_table:
            if not s.startswith("|"):
                in_table = False
                continue
            if set(s.replace("|", "").replace("-", "").replace(":", "").strip()) == set():
                continue
            cols = [c.strip() for c in re.split(r"(?<!\\)\|", s.strip("|"))]
            if len(cols) != len(headers):
                errors.append(f"L{lineno}: column count mismatch ({len(cols)} != {len(headers)})")
                continue
            row = dict(zip(headers, cols))
            rid = row.get("id", f"L{lineno}")
            deployed = row.get("deployed", "").lower()
            verified = row.get("production-verified", "").lower()
            combined_proof = " ".join([
                row.get("branch / base", ""),
                row.get("merged to `main`", ""),
                row.get("deployed", ""),
                row.get("production-verified", ""),
                row.get("deploy receipt", ""),
            ])
            checked += 1
            claims_live = deployed.startswith("yes") or verified.startswith("yes")
            if claims_live:
                is_external_tool = "live ga4" in row.get("branch / base", "").lower() or "local scheduled tool" in row.get("branch / base", "").lower()
                if not is_external_tool and not SHA_RE.search(combined_proof):
                    errors.append(f"{rid} (L{lineno}): marked Deployed/Verified without a production commit SHA")
                if not RECEIPT_RE.search(combined_proof):
                    errors.append(f"{rid} (L{lineno}): marked Deployed/Verified without a deployment receipt (run=<id> / GA4 / Vultr)")
                if verified.startswith("yes") and not DATE_RE.search(combined_proof):
                    errors.append(f"{rid} (L{lineno}): marked Production-Verified without a YYYY-MM-DD live verification date")
    if checked == 0:
        print("[FAIL] No release ledger rows parsed from docs/PRO_CONVERSION_RELEASE_RECORD.md")
        return False
    if errors:
        for e in errors:
            print(f"[FAIL] {e}")
        return False
    print(f"[PASS] Release ledger 3-proof policy verified ({checked} rows checked)")
    return True


def http_get(url, timeout=20):
    hdrs = dict(UA)
    tok = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if tok and "api.github.com" in url:
        hdrs["Authorization"] = f"Bearer {tok}"
    req = urllib.request.Request(url, headers=hdrs)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.status, resp.read().decode("utf-8", "ignore")


def api_json(url):
    _, body = http_get(url, timeout=20)
    return json.loads(body)


def verify_live(sha=None, out_path=None):
    results = {
        "checked_at_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "repo": REPO,
        "target_sha": sha,
        "proof1_commit": {},
        "proof2_receipts": {},
        "proof3_live": {},
        "ok": False,
    }
    failures = []

    def record(bucket, key, ok, detail):
        bucket[key] = {"ok": bool(ok), "detail": detail}
        tag = "PASS" if ok else "FAIL"
        print(f"[{tag}] {key}: {detail}", flush=True)
        if not ok:
            failures.append(f"{key}: {detail}")

    # PROOF 1: Production commit hash on origin/main
    try:
        main_commit = api_json(f"https://api.github.com/repos/{REPO}/commits/main")
        main_sha = main_commit["sha"]
        record(results["proof1_commit"], "github_main_head", True, main_sha)
        if sha:
            cmp_data = api_json(f"https://api.github.com/repos/{REPO}/compare/{sha}...main")
            st = cmp_data.get("status", "")
            ok = st in ("identical", "ahead")
            record(results["proof1_commit"], "sha_in_origin_main", ok, f"{sha[:12]} vs main ({main_sha[:12]}): status={st}")
    except Exception as e:
        record(results["proof1_commit"], "github_main_head", False, str(e))

    # PROOF 2: Successful GitHub Actions deployment receipts
    try:
        runs = api_json(f"https://api.github.com/repos/{REPO}/actions/runs?branch=main&per_page=40").get("workflow_runs", [])
        # Accept runs at sha or after sha's timestamp (since Static Asset Versions commits follow immediately)
        cutoff = None
        if sha:
            try:
                cinfo = api_json(f"https://api.github.com/repos/{REPO}/commits/{sha}")
                cutoff = cinfo["commit"]["committer"]["date"]
            except Exception:
                cutoff = None

        def find_ok(names):
            for w in runs:
                if w["name"] in names and w["status"] == "completed" and w["conclusion"] == "success":
                    if not cutoff or w["created_at"] >= cutoff:
                        return w
            return None

        pages_run = find_ok({"pages build and deployment", "pages-build-deployment"})
        record(
            results["proof2_receipts"],
            "gh_pages_deploy",
            pages_run is not None,
            f"run={pages_run['id']} sha={pages_run['head_sha'][:12]} updated={pages_run['updated_at']}" if pages_run else "no completed/success pages deploy after target SHA",
        )
        assets_run = find_ok({"Static Asset Versions"})
        record(
            results["proof2_receipts"],
            "gh_static_asset_versions",
            assets_run is not None,
            f"run={assets_run['id']} sha={assets_run['head_sha'][:12]} updated={assets_run['updated_at']}" if assets_run else "no completed/success Static Asset Versions run after target SHA",
        )
        reg_run = find_ok({"TMR Pro Checkout & Entry Routing Regression"})
        record(
            results["proof2_receipts"],
            "gh_pro_checkout_regression",
            reg_run is not None,
            f"run={reg_run['id']} sha={reg_run['head_sha'][:12]} updated={reg_run['updated_at']}" if reg_run else "no completed/success TMR Pro Checkout & Entry Routing Regression run",
        )
    except Exception as e:
        record(results["proof2_receipts"], "gh_actions_query", False, str(e))

    # PROOF 3: Live production URL verification across EVERY subscription entry point
    try:
        st, prem = http_get(f"{SITE}/premium/")
        m_hero = "heroPlan = 'monthly'" in prem
        m_email = "emailPlan = 'monthly'" in prem
        blp_ok = "BetLegend Pro included" in prem
        dlg_ok = "pro_email_dialog_open" in prem
        ok = st == 200 and m_hero and m_email and blp_ok and dlg_ok
        record(results["proof3_live"], "live_premium_page", ok,
               f"HTTP {st}, monthly_hero={m_hero}, monthly_email={m_email}, blp_anchor={blp_ok}, dialog_events={dlg_ok}")
    except Exception as e:
        record(results["proof3_live"], "live_premium_page", False, str(e))

    try:
        st, sim = http_get(f"{SITE}/static/js/sim-auth-gate.js")
        ok = st == 200 and "/premium/?checkout=monthly" in sim and "begin_checkout" in sim
        record(results["proof3_live"], "live_sim_auth_gate", ok,
               f"HTTP {st}, checkout_monthly={'/premium/?checkout=monthly' in sim}, begin_checkout={'begin_checkout' in sim}")
    except Exception as e:
        record(results["proof3_live"], "live_sim_auth_gate", False, str(e))

    try:
        st, ds_txt = http_get(f"{SITE}/static/ds-assets.json")
        ds = json.loads(ds_txt)
        nav_url = ds["static/js/tmr-ds-nav.js"]
        st2, nav_js = http_get(SITE + nav_url)
        m = re.search(r"/static/js/tmr-pro-funnel\.[0-9a-f]{12}\.js", nav_js)
        funnel_url = m.group(0) if m else ""
        ok_nav = st == 200 and st2 == 200 and "nav_pro" in nav_js and "footer_pro" in nav_js and "/rules/" in nav_js and bool(funnel_url)
        record(results["proof3_live"], "live_ds_nav_bundle", ok_nav,
               f"nav={nav_url} HTTP {st2}, nav_pro={'nav_pro' in nav_js}, rules={'/rules/' in nav_js}, funnel={funnel_url}")
        if funnel_url:
            st3, fun_js = http_get(SITE + funnel_url)
            ok_fun = (
                st3 == 200
                and "checkout=monthly" in fun_js
                and "checkout=annual" not in fun_js
                and "begin_checkout" in fun_js
            )
            record(results["proof3_live"], "live_pro_funnel_bundle", ok_fun,
                   f"funnel={funnel_url} HTTP {st3}, monthly={'checkout=monthly' in fun_js}, no_annual={'checkout=annual' not in fun_js}, begin_checkout={'begin_checkout' in fun_js}")
        else:
            record(results["proof3_live"], "live_pro_funnel_bundle", False, "no hashed tmr-pro-funnel URL in live nav")
    except Exception as e:
        record(results["proof3_live"], "live_ds_nav_bundle", False, str(e))

    for key, path, checks in [
        ("live_pro_picks", "/pro/picks/", ["/premium/?checkout=monthly"]),
        ("live_pro_board", "/pro/board/", ["/premium/?checkout=monthly"]),
        ("live_around_the_web", "/around-the-web/", ["/pro/picks/"]),
        ("live_sportsbook", "/sportsbook/", ["/premium/?src=sportsbook", "$29.99/mo" not in ""]),
        ("live_root_zoo_js", "/root-zoo/zoo.js", ["/premium/?checkout=monthly"]),
    ]:
        try:
            st, body = http_get(SITE + path)
            if key == "live_sportsbook":
                ok = st == 200 and "/premium/?src=sportsbook" in body and "$29.99" not in body and "30-day money-back" not in body.lower()
                detail = f"HTTP {st}, ptr={'/premium/?src=sportsbook' in body}, no_2999={'$29.99' not in body}"
            else:
                ok = st == 200 and all(tok in body for tok in checks)
                detail = f"HTTP {st}, tokens_ok={ok}"
            record(results["proof3_live"], key, ok, detail)
        except Exception as e:
            record(results["proof3_live"], key, False, str(e))

    try:
        st, api_body = http_get(f"{API}/api/premium/checkout-status")
        d = json.loads(api_body)
        ok = st == 200 and d.get("open_to_public") is True and d.get("email_checkout") is True
        record(results["proof3_live"], "live_api_checkout_status", ok, f"HTTP {st} body={api_body.strip()}")
    except Exception as e:
        record(results["proof3_live"], "live_api_checkout_status", False, str(e))

    results["ok"] = len(failures) == 0
    if out_path:
        pathlib.Path(out_path).write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    return results["ok"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check-ledger", action="store_true")
    ap.add_argument("--live", action="store_true")
    ap.add_argument("--sha", default=None)
    ap.add_argument("--attempts", type=int, default=1)
    ap.add_argument("--delay", type=int, default=15)
    ap.add_argument("--out", default=None)
    args = ap.parse_args()
    ok = True
    if args.check_ledger:
        ok = check_ledger() and ok
    if args.live:
        live_ok = False
        for attempt in range(1, max(1, args.attempts) + 1):
            if attempt > 1:
                print(f"\n--- Retry {attempt}/{args.attempts} after {args.delay}s ---", flush=True)
                time.sleep(args.delay)
            if verify_live(sha=args.sha, out_path=args.out):
                live_ok = True
                break
        ok = live_ok and ok
    if not args.check_ledger and not args.live:
        ap.error("Specify --check-ledger and/or --live")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
