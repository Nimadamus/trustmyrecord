# BetLegend Pro discovery

Branch growth/blp-dec15. No release, external posting, checkout or entitlement changes. Integrate using a three-way merge.

## Integration

* Keep the membership project's simulator HTML, premium page, referral and registration changes. Preserve the small validated return URL block in register/index.html. Merge the login redirect in login/index.html. Check that the combined flow keeps encoded delimiters and appends #matchup only after signup parameters.
* The discovery script uses tmr-linkhub on home, login, registration, profile, sport hubs and simulator roots. It uses tmr-gamefile for structured matchup articles, tmr-sitewide for the catalog and app, and a path-restricted tmr-analytics hook on legacy NFL research pages. Leave the sportsbook and Model Builder outside these scopes. Re-pin changed asset references once on the integrated branch.
* If #lab is present the redesigned catalog owns the examples. With #advanced in the console the redesign owns attempts and outcomes. Keep the app's existing exact-team URL listener and validate against live team lists before release. The new calls never submit a report. Login does not imply a free report remains.
* TMR Pro links set the agreed betlegend_pro entry key. The membership branch owns purchase confirmation. Compare acquisition by blp_src, never by presence of a membership link alone. Refer to the existing daily allowance and avoid quoting prices.
* The homepage panel rotates the 24 findings in findings.py. Any one opens at /#blp-ID, such as /#blp-nfl-wind. Published articles use /#blp-nfl (nfl-bounce) and /#blp-nba (nba-b2b), so keep both. A league log and a user-edited, two-team report have different scopes.

## Measurement

When window.BLPResearchVersion is 2, the interface owns all report telemetry including the free flag. The discovery code exits before touching the API. Check the free flag and placement alongside blp_success on integration. The blp_free event applies only to earlier builds.

Use the read-only analytics.py with arguments credentials-path property-number start-date end-date. The script requires google-auth and requests. Count unique users at each step. Use separate intervals before and after release. In GA4 use the existing page URL for the source or register event-scoped placement and sport dimensions before release. Deduplicate repeated sessions at user level.

blp_placement_view and blp_placement_click describe discovery. blp_example_open records the public sample. blp_login_view, blp_registration_view and blp_registration_return describe the handoff. A return marker alone is not a verified registration. Confirm with sign_up. blp_visit excludes embedded app loads. On the redesign use blp_growth_arrival for referrals and the interface team's blp_attempt, blp_success and blp_failure. The earlier interface uses blp_attempt, blp_report and blp_failed. blp_free is based on was_free_inquiry. Do not sum overlapping free events. blp_membership_click records interest. Use tmr_pro_purchase for confirmed GA4 events. The SQL query separately counts persisted reports and free ledger matches. Storage failures and analytics blockers can produce differences.

## Verification

Run node scripts/blp-growth/check.cjs after npm ci. Run npm run verify:regression before release and investigate any failed gates. Never regenerate approved visual baselines as a workaround. Rebuild the showcase with findings.py from a trusted internal SQLite export only. It rewrites static/blp-findings and the marked block in blp-discovery.js, and check.cjs regrades every row. After a rebuild reread each take against its new numbers, because the sentences do not update themselves. Keep results that contradict a belief, and keep the verdict chip tied to the interval. The export contains serialized Python records. Do not load arbitrary third-party files. Check new counts, copy, market availability and representative team names before publishing. Regenerate reviewed numbers together with fixtures and articles. Recheck the dataset-stats endpoint and catalog when the advertised numbers change.
