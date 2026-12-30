# TrustMyRecord Pro Deployment & Completion Standard

This rule is permanently enforced by CI (`scripts/verify_pro_conversion_release.py --check-ledger`, `.github/workflows/pro-checkout-regression.yml`, and `.github/workflows/pro-checkout-live-verification.yml`).

## Definition of Done (No Local-Only Completion Claims)

A task, fix, or improvement **MAY NOT** be reported as complete, shipped, or deployed merely because code was written or committed in a local branch or worktree. Every change passes through five explicit states recorded in the single authoritative ledger (`docs/PRO_CONVERSION_RELEASE_RECORD.md`):

1. **Developed / Tested** — Implemented locally with automated regression tests passing.
2. **Merged** — Fast-forwarded or merged onto `origin/main` (frontend), `origin/master` (backend), or `origin/watchdog-service` (Watchdog) with commit SHA recorded.
3. **Deployed** — Every affected runtime component is deployed with a recorded receipt:
   - Frontend: GitHub Pages `pages build and deployment` (`run=<id>`) + `Static Asset Versions` (`run=<id>`).
   - Backend API: Vultr `bl-prod-2` (`tmr-api-vultr-deploy.ps1`, ledger row in `tmr-api-vultr-deploy-ledger.jsonl`).
   - Watchdog publisher: Vultr `bl-prod-2` (`/srv/src/tmr-backend-wd` on `watchdog-service`, `srv-watchdog-1` rebuild + `/healthz` + `production_gate.open == true`).
4. **Production-Verified** — `python scripts/verify_pro_conversion_release.py --live --sha <commit>` passes against live `https://trustmyrecord.com`, `https://api.trustmyrecord.com`, and `https://wd.trustmyrecord.com` after deployment (YYYY-MM-DD date recorded). For Watchdog-generated pages (`/around-the-web/`), live verification must also hold after a scheduled hourly publish cycle.
5. **Blocked / Disabled** — Explicitly marked `No (OFF / NOT SENT)` or `Blocked` with the concrete owner/external blocker.

## Automated Regression Guardrails

- Watchdog's own publish gate (`app/verify_static.py`) fails closed (exit 1) if any generated `/around-the-web/` hub or profile page regresses the approved TMR Pro checkout CTA or `/pro/picks/` routing.
- Any commit touching protected checkout/entry-routing files on `trustmyrecord` (even with `[skip ci]`) fails CI live verification unless covered by a passing `TMR Pro Checkout & Entry Routing Regression` run (except line-diff-verified mechanical asset-pin or FMENU bot commits).
- Post-deploy live verification automatically opens/updates a `[P0] TMR Pro Live Checkout Verification Regression` GitHub Issue on any failure and auto-closes it on recovery.
- Worktrees must be pruned or reconciled once merged; never leave unmerged worktrees undocumented.
