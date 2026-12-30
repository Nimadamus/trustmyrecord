# TrustMyRecord Pro Conversion & Checkout Release Record

> **Purpose:** Durable source-of-truth ledger distinguishing **Implemented**, **Tested**, **Merged**, **Deployed**, and **Production-Verified** states for all TMR Pro checkout, routing, mobile UX, tracking, and conversion-email work. Never mark a row **Deployed** or **Production-Verified** until live production URLs and CI workflows have been confirmed after merge to `main`.

## Release Ledger

| ID | Change Summary | Branch / Base | Implemented | Tested | Merged to `main` | Deployed | Production-Verified |
|---|---|---|---|---|---|---|---|
| **TMR-DEC29-QW** | Dec 29 quick wins (`edf28771edd19` / `d4c6f7d314291`): default `/premium/` to Monthly ($49.99), elevate BetLegend Pro hero bullet #1, wire `sim-auth-gate.js` `#tsgPro` & 401 fallback to email checkout. *(Previously stayed on unpushed local branch `conv-deploy-tmr`; now consolidated cleanly onto `origin/main` in `p0-conversion-fixes-1230`.)* | `p0-conversion-fixes-1230` (rebased onto `origin/main` `16ce391a70e18`) | Yes | Yes (unit + Playwright E2E) | **No** (awaiting approval) | **No** | **No** |
| **TMR-P0-1** | Fix all overlooked checkout entry routes: `tmr-pro-funnel.js` (`plansHref` `checkout=monthly`, `wireUnlock` logged-out → `/premium/?checkout=monthly`), `/pro/picks/` & `/pro/board/` logged-out `#wdvBuy`/`startCheckout` → `/premium/?checkout=`, `/around-the-web/` `#wddProCta` + Pro link → `/pro/picks/`, `/root-zoo/` Pro teaser → `/premium/?checkout=monthly&src=root_zoo`, `/premium/` `#tbbPreview` `"See the picks →"` direct checkout, `ACCOUNT_EXISTS` sign-in preserves plan & `return_to`. | `p0-conversion-fixes-1230` | Yes | Yes (desktop 1440px + mobile 390px, Monthly/Yearly/Lifetime) | **No** (awaiting approval) | **No** | **No** |
| **TMR-P0-4** | Mobile `/premium/` layout & legacy pricing cleanup: move `.pmo-points` value bullets above `#proHeroPrice` & `#proHeroCta` on `<740px`, fix `#proEmailDialog` 390px plan button text clipping, replace legacy `$29.99/$99.99` & 30-day guarantee HTML in `/sportsbook/#premium` with clean pointer to `/premium/?src=sportsbook`. | `p0-conversion-fixes-1230` | Yes | Yes (desktop + mobile geometry & clipping assertions) | **No** (awaiting approval) | **No** | **No** |
| **TMR-P0-5** | Funnel tracking & attribution fixes: stop firing `pro_page_view` / `tmr_pro_impression` for existing Pro members, emit `pro_email_dialog_open/close/submit`, emit `tmr_pro_checkout_click` + `begin_checkout` in `tmr-pro-funnel.js` & `sim-auth-gate.js`, track nav (`nav_pro`, `nav_tools_pro`), footer (`footer_pro`), and `/web-watchdog/` clicks into `tmr_funnel_src`, expand `PRO_ENTRY`, publish CI-safe hashed `tmr-pro-funnel.f5d4b1e26a6c.js` & `tmr-ds-nav.bfd997f3941a.js` (preserving `b2f1e5a5daddc` `Rules` link & PR #105 header CSS). | `p0-conversion-fixes-1230` | Yes | Yes (GA4 + `sessionStorage` + asset pin checks) | **No** (awaiting approval) | **No** | **No** |
| **TMR-CI-REG** | Permanent CI-enforced checkout regression workflow (`.github/workflows/pro-checkout-regression.yml`) + offline desktop/mobile all-entry-points Playwright suite (`tests/pro-entry-routing-regression.py`) + justified update to obsolete `/register/` expectation in `tests/pro-packet27-client.py` `unlock_signed_out`. | `p0-conversion-fixes-1230` | Yes | Yes (all 12 Node safeguard suites + 38 Playwright E2E checks) | **No** (awaiting approval) | **No** | **No** |
| **TMR-GA4-DIMS** | Register missing GA4 event-scoped custom dimensions (`component`, `funnel_source`, `funnel_page`, etc.) on property `531348496` via `python C:\Users\BL\tools\ga4_custom_dims.py --apply`. | Live GA4 Admin API | Staged command | Verified read-only script | N/A | **No** (awaiting approval) | **No** |
| **TMR-SCOREBOARD** | Update `C:\Users\BL\tools\tmr_pro_scoreboard.py` (`watchdog_preview_click` → `watchdog_preview_open`, include Lifetime `mode == 'payment'` sessions). | Local scheduled tool | Staged diff | Verified against codebase | N/A | **No** (awaiting approval) | **No** |
| **TMR-EMAIL-STRAT** | Automated conversion & abandoned-checkout email strategy (Flows A–C, suppression & compliance guardrails). | Strategy blueprint only | Blueprint only | N/A | N/A | **No (OFF / NOT SENT)** | **No** |

## Preserved Concurrent `origin/main` Work Verified on `p0-conversion-fixes-1230`
- `16ce391a70e18` / `36ab3efeb9106`: Latest `origin/main` NHL featured rotation & static asset pins
- `bc1d7eca058ab` (PR #105): Desktop navigation CSS polish (`static/css/tmr-ds-header.f8bb8c07cb36.css`)
- `a2b79dcec5dd7` (PR #104): Root Zoo sidebar scrolling & QA checks (`clock(p.locked_at, true)`)
- `b2f1e5a5daddc`: Top-level `Rules` link in `static/js/tmr-ds-nav.js`
- `673720d423dc4` & `4c27179a83492`: Required `heard_about` on `/register/` and `/admin/growth/` reporting
- `1621d0eed4a13`: All 112 existing checkout-recovery safeguards (`tests/checkout-recovery-dom-test.js`) preserved intact

## Production Verification Gate (To Complete After Approved Deploy)
- [ ] Merge `p0-conversion-fixes-1230` into `main` and push.
- [ ] Confirm GitHub Actions `Static Asset Versions` completes **Phase 1** (publish hashed nav/funnel) → live HTTP 200 verification → **Phase 2** (repo-wide repoint).
- [ ] Confirm GitHub Actions `TMR Pro Checkout & Entry Routing Regression` (`pro-checkout-regression.yml`) and `DS Asset Availability` pass green on `main`.
- [ ] Smoke-verify live production URLs on desktop & mobile: `/premium/`, `/pro/picks/`, `/sportsbook/`, `/leaderboards/`, `/around-the-web/`.
- [ ] Run `ga4_custom_dims.py --apply` and update `tmr_pro_scoreboard.py`; verify events populate cleanly in GA4 Realtime / DebugView.
