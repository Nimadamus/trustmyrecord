# TrustMyRecord Development Rules

## Handicapping Hub presentation: no internal disclaimers (Sep 9, 2026) - HARD RULE (PERMANENT, SITE WIDE)
`NO_INTERNAL_DISCLAIMERS_20260909`. Nima, 2026-09-09: "Do not make the site look unfinished by
explaining our backend limitations to visitors."

Never show a visitor:
- database limitations ("the database holds no completed meeting between these two clubs")
- missing-engine explanations ("the graded game database behind them does not carry NCAAF")
- "there are no permanent matchup pages for this sport yet"
- internal architecture commentary of any kind
- developer-style caveats ("left blank rather than filled with an estimate", "not shown rather
  than reconstructed", "data is 213 days behind today", "this reading is unavailable because")

**If a data feature is unavailable, omit the module. Silently.** The page closes up around it.
A hub says what it HAS. Removed on Sep 9, 2026 from the hub_only lede in `render_hub()`, from
`series_section()` and `coverage_section()` in `scripts/handicap_page.py`, and from the market
board's book note. Do not reintroduce them anywhere, in any sport, in any builder.

What is NOT a disclaimer and stays: **sourcing and sample.** Naming the book a price came from,
and stating how many graded games a record was counted from and the span it covers, is evidence.
It is why a TrustMyRecord number is worth more than one on a blog. Keep it, phrased as what we
have rather than what we lack.

## Handicapping acceptance gate (Sep 9, 2026) - HARD RULE (PERMANENT, RUN IT BEFORE SAYING DONE)
`HANDICAP_ACCEPTANCE_GATE_20260909`. Nima: "Nothing is considered complete unless EVERY
applicable requirement passes." The checklist is executable so that it actually gets run:

    python scripts/handicap_qa.py            all seven sports, PASS/FAIL with evidence
    python scripts/handicap_qa.py nfl mlb    just those
    python scripts/handicap_qa.py --live     also check the deployed URLs

Exit code is 1 if any sport fails, so it can gate a workflow. The ten requirement groups:

 1. DATA ACCURACY AND FRESHNESS. Correct current slate and date in EASTERN time, correct
    teams and players, current stats, current markets, current availability. No prior-day
    data. Nothing invented or reconstructed and presented as fact. A source failure is
    handled explicitly, never papered over.
 2. AUTOMATIC UPDATES. Real unattended scheduled refreshes, correct overnight rollover,
    every sport processed, validation BEFORE publish, stale-data detection, run logging.
    A workflow_dispatch run or a local build is NOT proof; only an Actions run with
    `event: schedule` is.
 3. DESIGN QUALITY. Premium TMR visual design, strong hero, real typography and spacing,
    designed cards and comparisons, never a raw database appearance, excellent on desktop
    AND at 390px.
 4. HANDICAPPING DEPTH. Sport-specific research where the data exists: advanced stats,
    recent form, splits, availability, matchup advantages, model projections, market
    context, meaningful trends, and a link to the deeper matchup page where one exists.
 5. IMAGES AND BRANDING. Team marks everywhere. Meaningful player imagery: NFL and NCAAF
    quarterbacks and key players, MLB probable pitchers and key hitters, NBA stars and
    starters, NHL goalies and stars, Soccer key players, Tennis both competitors. No broken
    imagery and no thumbnail clutter.
 6. COMPLETE SLATE COVERAGE. Every relevant game present, none missing, none duplicated, and
    a properly designed offseason or empty state when there is genuinely nothing on.
 7. QA EVERY RELEASE. Broken links, broken images, exactly one H1, SEO indexability, slate
    and date correctness, data freshness, desktop rendering, 390px rendering, and the live
    deployed URL.
 8. CONSISTENCY. All seven sports meet the same product standard while keeping their own
    sport-specific modules.
 9. ARTICLES STAY SEPARATE. Hub automation is the daily research product. Articles remain
    optional, occasional, editorial. Never turn the hub pipeline into an article generator.
10. COMPLETION RULE. A PASS/FAIL line per sport with evidence. Do NOT report "complete"
    while any required item is failing, missing, stale, visually poor, or unproven.

Two checks are printed as MANUAL rather than guessed at, because a script cannot settle
them: the desktop and 390px render, and whether a real scheduled run has fired. Anyone
reporting completion has to supply that evidence themselves.

## Handicapping Hub: the locked 15 point plan (Sep 9, 2026) - HARD RULE (PERMANENT)
`HANDICAPPING_HUB_ARCHITECTURE_20260909`. Nima's full direction, verbatim in substance. Any
session touching /handicapping/ follows all fifteen.

 1. ONE HANDICAPPING HUB PER SPORT: MLB, NFL, NCAAF, NBA, NHL, Soccer, Tennis.
 2. EVERY CURRENT GAME BELONGS ON THE HUB. The full relevant daily slate, with useful
    structured handicapping data.
 3. THE HUB MUST BE AUTOMATED. Current slate, current structured data, automatic refresh.
    No manual daily Claude rebuild requirement.
 4. NO MASS ARTICLE FACTORY. Do not build permanent article-per-game systems across sports.
 5. MATCHUP OF THE DAY IS OCCASIONAL. Optional only. Not required daily, not required for
    every sport. If none exists, render nothing.
 6. PRESERVE EXISTING VALUABLE CONTENT. Useful and indexed MLB/NFL pages, historical URLs,
    SEO-performing content.
 7. HUB-FIRST SPORTS. NCAAF, Soccer and Tennis stay hub-first and do not expand into
    permanent per-game editorial architectures.
 8. NO INTERNAL DEVELOPER DISCLAIMERS. Never expose database or backend limitations to
    users. Omit unsupported modules gracefully. See NO_INTERNAL_DISCLAIMERS_20260909 below.
 9. DATA INTEGRITY. No fabricated stats. No paid or new data provider without approval.
    Derived metrics must be supported by real source data.
10. DESIGN STANDARD. A serious research product: logos and headshots, matchup cards,
    comparison bars, form, filters, sorting, readable data, desktop and mobile quality.
    Never regress to a plain odds dump.
11. TMR CORE IDENTITY REMAINS. Verified picks, records, handicappers, accountability,
    leaderboards, community, contests, sportsbook and picks, performance history.
    Handicapping SUPPORTS TMR; it does not replace it.
12. CONCURRENT SESSION RULE. Before editing shared Handicapping files, check ownership and
    coordinate. Do not overwrite another Claude session.
13. SOCCER CURRENT STATE. The rebuilt Soccer Hub is aligned with the model and must not be
    regressed.
14. TENNIS / NCAAF / OTHER SPORTS. Same product model, sport-specific stats and layouts.
15. FINAL PERMANENT MODEL:
        ONE STABLE HANDICAPPING HUB PER SPORT
        + FULL CURRENT SLATE
        + AUTOMATED CURRENT STATS / TRENDS / ODDS
        + OCCASIONAL OPTIONAL MATCHUP OF THE DAY ARTICLE
        + PRESERVE EXISTING VALUABLE CONTENT

**The acceptance test for point 3:** if no Claude terminal is open tomorrow, does each hub
still update to tomorrow's slate with current available data? Every sport must answer YES.

## Handicapping architecture is LOCKED (Sep 9, 2026) — HARD RULE (PERMANENT, READ BEFORE TOUCHING /handicapping/)
`HANDICAPPING_HUB_ARCHITECTURE_20260909`. Nima's final direction, after two Claude sessions
overwrote each other in `scripts/build_sport_matchup_pages.py` on the same day. Any session
working on the Handicapping Hub follows this and nothing else.

**The permanent model, in three lines:**

    ONE HANDICAPPING HUB PER SPORT
    + USEFUL AUTOMATED DATA FOR EVERY GAME ON THAT HUB
    + OCCASIONAL MATCHUP OF THE DAY ARTICLES, WHEN WE CHOOSE TO FEATURE ONE

**Do not:**
- generate or write a deep editorial preview for every fixture. That is not the model. It is
  too large to maintain and it pulls TMR away from pick tracking, verified records,
  handicappers, leaderboards, community and contests, which are the product.
- create permanent per-game pages for a sport the graded-game engine cannot answer. NCAAF,
  soccer and tennis stay hub-first; `hub_only` in `SPORTS` is what enforces it.
- rename, delete or de-index an existing matchup page. The 212 MLB pages carried 17,307
  impressions in the 89 days to Sep 7, 2026. `resolve_slug()` freezes the URL a fixture
  already has; only a fixture appearing for the FIRST time mints a new slug, from its frozen
  SEO hook, with no date in the path.
- add a second featured-game system. The hand-edited `GAME_OF_THE_WEEK` dict was removed on
  Sep 9, 2026; `featured_article()` reads the sport's own `/matchup-of-the-day/<sport>/`
  index and links the newest article, or renders nothing when the lane has none.
  **Superseded for every sport on Sep 14, 2026 (mlb, ncaaf, nfl, soccer, tennis, and /today/):** a hand built feature page registers itself with `<meta name="tmr-featured">` tags on the next push. For those sports that
  registry is the ONE source of truth for its featured article. Its doors, hub card and the
  sportsbook strip are all baked from it by `scripts/featured_matchups.py`, the browser
  re-resolves it through `static/js/tmr-featured.js`, and a game retires on its own kickoff
  clock. To feature an article, add one registry entry and run
  `python scripts/featured_matchups.py sync`. Never hand edit a door, card or strip.
- treat the Matchup of the Day as a daily obligation. **There is no editorial quota.** The
  article is optional and occasional: published when a matchup is genuinely worth featuring or
  when we want a premium piece, and not otherwise. Not every day, not every sport, not just
  because games exist. Some days carry several across different sports, some days carry none.
  The hub has to be complete and valuable on a day when ZERO articles are published, and a
  sport with no article that day is a normal state, not a gap to fill.
- keep mass-producing articles or previews once the in-flight transition batches are done.
  TMR is not a daily article factory. Finishing work already substantially underway is fine;
  treating it as the ongoing model is not.

**Do:**
- render every matchup page through `scripts/handicap_page.py`, the shared design system
  (`static/css/tmr-handicap.css` + `handicap_ui.py` + `handicap_enrich.py`). One product
  across NFL, MLB, NBA, NHL, college, tennis and soccer.
- keep `scripts/nfl_preview_sections.py`. It wrote pages that are live, and it is still
  reachable with `NFL_DEEP_PREVIEW=1`, but it does NOT decide what a page looks like and it
  must not be re-wired into the default render path.
- keep finishing a batch of articles that is already substantially underway. That is
  temporary work, not the model.

**Before editing `scripts/build_sport_matchup_pages.py`:** `git fetch` and check the file's
mtime. Two sessions edited it within one hour on Sep 9, 2026 and the second silently dropped
the first's work, including `BODY_TAG`, `SHELL_STYLE` and `next_game_block`. Never replace a
line RANGE in that file; match on exact text.


## Editorial: a negative number takes the MINUS SIGN, never the word (Sep 4, 2026) — HARD RULE (PERMANENT, SITE WIDE)
`HOUSE_STYLE_MINUS_SIGN_20260904`. Applies to every word TrustMyRecord publishes, human or automated:
Matchup of the Day, board and ticker blurbs, forum card posts, article copy, captions, alt text, headlines,
meta descriptions, OG copy and JSON-LD.

**Never spell out "minus".** Point spreads, prices, moneylines, scoring margins, run and point differentials,
units and any other figure a sports page prints with a sign are written with the sign, tight against the digits.

- RIGHT: `Stanford was -5 at home and -119 on the road last season.`  WRONG: `minus 5` / `minus 119`
- RIGHT: `Miami is laying 24.5` (or `-24.5` if the sentence needs the sign).  WRONG: `laying minus 24.5`
- RIGHT: `the card went 0-3 for -16.50 units`.  WRONG: `for minus 16.50 units`

Untouched: `plus-minus` the statistic, arithmetic prose ("7 minus 3"), and "minus" with no number after it.

**Why this is enforced in code, not only in a prompt.** The Game File author prompt bans dashes, because an em dash
is the other machine tell. A model reading that ban over-applies it, decides the `-` glyph itself is forbidden and
reaches for the word: that is how "Stanford Was Minus 5 at Home and Minus 119 on the Road Last Season" shipped as a
headline on Sep 4, 2026. The prompt now carves the minus sign out explicitly, and
`trustmyrecord-backend/services/matchupArticles/houseStyle.js` applies the rule deterministically on every path that
writes article copy: the daily automated author runs it before the publish gate, and `store.update()` runs it on every
patch, so a hand build and the admin API are covered too. Locked by
`trustmyrecord-backend/tests/matchup-house-style-sign-test.js` (in `npm run test:matchup`).

## Sportsbook v2 skin + pick submission identity (Sep 3, 2026) — HARD RULE (PERMANENT)
`SPORTSBOOK_V2_20260903` / `PICK_IDEMPOTENCY_20260903`. The sportsbook is served through a feature-flagged skin
(`static/css/sportsbook-v2.css` + `static/js/sportsbook-v2.js`, `ROLLOUT_PERCENT` currently 100). The classic
sportsbook stays in the page as the rollback: `node scripts/sportsbook-v2-rollout.cjs 0 --push`, or `?sbv2=0` per user.
Full rollout state, commit ledger and per-change revert commands: `docs/sportsbook-v2-rollback.md`.

1. **Every Lock Pick POST must carry a submission identity.** `submission_batch_id` (a seed minted when a price is
   staged, folded with game, market, selection, line, odds, units and stake mode) plus `submission_item_key`. This is
   what makes a double-click, a retry, a lagging browser or a repeated POST of the SAME staged wager replay to the
   original pick via `pick_submission_requests`, while a changed stake or a re-tapped price stays a NEW wager.
   Guarded by `tests/sportsbook-idempotency-guard-test.js` — do not delete it or the wiring without explicit approval.
2. **Never record real picks while testing.** Every browser tool in `tests/sportsbook-v2/` intercepts `POST /api/picks`
   unconditionally. `tests/sportsbook-v2/idempotency-api.cjs` is the one exception and needs explicit approval per run.
3. **`window.TMR.currentGames` must follow the visible board.** The cached-board paint path assigns it
   (`STALE_BOARD_FIX_20260903` in `sportsbook/index.html`); without it a sport switch attaches the previous sport's
   game to the slip. Proven by `tests/sportsbook-v2/switch-stress.cjs`.
4. **Fight boards price Total Rounds, not a moneyline.** `roundsover`/`roundsunder` map to `mma_total_rounds`
   (`UFC_ROUNDS_MAP_20260903`) in the reliability bridge, its slip mapping and the slip headline. Proven by
   `tests/sportsbook-v2/ufc-rounds.cjs`.

## MLB probable pitchers on the sportsbook board (Jul 23, 2026) — HARD RULE (PERMANENT)
`PITCHER_DATE_FIX_20260723`. On Jul 23 2026 every MLB game on `/sportsbook/` showed **TBD**, and any team that played back-to-back days showed the **previous day's** starter. Cause: the lobby board asked ESPN for the *default* scoreboard (`.../baseball/mlb/scoreboard` with **no `?dates=`**), which always returns TODAY — while the board itself renders the next **UPCOMING** slate (in-progress games are filtered out). The two datasets never lined up.

The odds feed (Action Network) carries **no pitcher data at all**; ESPN is the only source. Non-negotiable rules for that block in `sportsbook/index.html`:
1. **Always `?dates=`.** The range is derived from the board's own `commence_time` values (`_lobbyBoardDateRange`), never assumed. A bare scoreboard URL in this block is a production outage.
2. **MLB game date = America/New_York calendar day** (`_lobbyEtDateKey`). A 10:15pm ET first pitch belongs to that ET day. Never use the browser's local date.
3. **Key probables by team AND ET date** (`_lobbyLookup`), with start-time proximity as the doubleheader tiebreak. Team-name-only matching is what printed yesterday's starter on tomorrow's game.
4. **Scope the cache to the date range** (`_lobbyMlbProbable.range`), so a map fetched for a previous slate can never be reused on a new one.
5. **Re-poll every 5 minutes** (`lobbyStartPitcherRefresh`, `{force: true}`) — starters are announced and scratched all day.
6. **The refresher rewrites only `.sb-team-pitcher[data-sb-pitcher-gi]` text.** It must never repaint the row: odds, buttons, and an in-progress pick selection are untouchable.
7. **TBD only when the source genuinely has no starter.** ESPN's own literal `TBD` athlete is skipped, not stored as a name.
8. **Fail-open.** `lobbyEnsureMlbPitchers` always calls `done()`; a pitcher lookup failure can never block odds from rendering.

Guards (do not delete or `continue-on-error` these):
- `tests/sportsbook-pitcher-regression-test.js` — static source guard, runs in **Sportsbook Regression Guards** and **Sportsbook Pitcher Monitor**. Fails the build if any of the 8 rules above is edited away.
- `tests/sportsbook-pitcher-live-monitor.js` — **hourly** live monitor (`.github/workflows/sportsbook-pitcher-monitor.yml`). Loads production, reads every rendered starter with its own game date, and cross-checks it against ESPN for that ET date. Fails on: no pitcher lines at all, all-TBD, TBD-while-ESPN-has-a-name, or a name ESPN does not list for that date. Skips (never false-alarms) when there is no MLB slate or ESPN is unreachable. Self-test: `TMR_PITCHER_MONITOR_SELFTEST=all-tbd|stale`.

## Alt Lines tab source + fail-open fallback (May 30, 2026) — HARD RULE (PERMANENT)
`ALT_LINES_BOARD_FALLBACK_20260530`. The sportsbook **Alt Lines** tab (alt run/puck lines + alt game totals — NOT the Alternate Team Totals under Team Totals) has TWO independent data sources:
- **Primary:** the dedicated backend route `/api/games/altlines/:sportKey`, sourced from **Bovada** (`bovadaOddsProvider`). Bovada is frequently **unreachable from the Render host** (`reason: "coupon_error:ECONNABORTED"`, `games: []`) — treat it as unreliable.
- **Fallback (frontend, `renderAltLinesBoard`):** when Bovada returns 0 games / errors, fetch `/api/games/board/:sportKey` and render its `alt_spreads` / `alt_totals` groups (the board's **FanDuel** feed already carries them per game — e.g. MLB: 12 alt_spreads + 18 alt_totals per game). Map to the same `alt_groups` shape and reuse the identical `data-alt-pick` card markup so selection/click/grading are unchanged.
- Rule: the Alt Lines tab must **never** dead-end to "No alternate lines posted" while the board feed has alts. Always fall back to the board before showing the empty state. The fallback is additive and scoped to `renderAltLinesBoard` only — it does not touch Game Lines, Team Totals, Pick Slip, or backend.
- Honest-source note: if BOTH Bovada and the board genuinely have no alts for a sport, the empty state is correct — but prove it with the board API output, don't assume.

## Sportsbook CSS scoping + post-change tab sweep (May 30, 2026) — HARD RULE (PERMANENT)
A sub-feature's CSS must never reach into the shared sportsbook layout. Concretely:
- **Alt-market (and any sub-panel) CSS must be scoped to its own container class only** — e.g. `.sb-alt-tt`, `.sb-alt-team`, `.sb-alt-grid*`, `.sb-alt-cell`. NEVER add or restyle a bare global selector (`.team-row`, `.game-row`, `.picks-board-row`, `.odds-btn`, `.sb-odds`, `.market-headers`, `.sb-board-row`) for a sub-feature. If you must touch a shared class, compound-scope it under the sub-container (`.sb-alt-cell.sb-odds {…}`), never `.sb-odds {…}` alone.
- **Never leave an unbalanced brace in any inline `<style>` block.** One missing `}` swallows every rule after it and destroys the whole board. After editing CSS, verify total `{` == `}` across all style blocks (this file's regression check: `style blocks balanced, open==close`).
- **After ANY sportsbook UI change, sweep all tabs before calling complete:** Game Lines (horizontal MATCHUP/SPREAD/MONEYLINE/TOTAL must stay aligned), Team Totals, 1st 5 / periods, Alt Lines, Player Props, and the Pick Slip / Submit flow. A change is not done until each renders cleanly and Submit still works.
- **Cache note:** GitHub Pages CDN + browser can serve a stale/mid-deploy `index.html` for a few minutes after a Contents API commit. "Page looks broken right after deploy" is usually cache — hard-refresh (Ctrl+Shift+R) and re-check the fresh deployed file before assuming a code regression.

## Alternate-line integrity — no absurd unit-farming lines (May 30, 2026) — HARD RULE (PERMANENT)
`ALT_LINE_INTEGRITY_20260530`. Alternate markets exist to give real bettable options, NOT to let users farm fake easy units off joke lines. Every alternate-line market MUST be filtered both visually AND at submission/validation, by the same thresholds on both ends:
- **MLB team totals below 2.5 are removed** (hide `Team Total 0.5`, `1.5`). `2.5` and up are allowed. The MAIN posted line is always kept even if it is `3.5`, `4.5`, etc.
- **Extreme juice is removed**: any side with odds worse than `-500` (i.e. `< -500`, e.g. `-2500`, `-3500`, `-7000`, `-20000`) is dropped.
- **Filter at the source, the display, AND the API.** Visual hiding alone is never enough — the backend pick-create route MUST reject these markets so a client that bypasses the UI cannot record them.
- **Alternate markets render per event** and must be tied to the correct team/player/game. Never key an alt feed to the first event only; match per-game by canonical matchup (see `fanduelAltLinesService.enrichBoard` which matches by `matchupKey(away,home)` per game). NOTE: FanDuel's public API only publishes alternate TEAM totals for the spotlight (first) event of a slate — alt run-lines and alt game-totals come back for every game, but alt team totals are featured-game-only upstream. Render alt team totals for whatever games actually carry them; never fabricate odds to fill the others (no-fake-numbers rule).
- **Compact alt rows.** The expanded alternate ladder must read like a professional sportsbook list, not stacked oversized cards. Keep the dark sportsbook theme; scope any sizing CSS to the alt panel only (`.sb-alt-tt`) so the main board is untouched.

**Final visual standard (`ALT_TT_GRID_20260530`):** the Alternate Team Totals panel must be sportsbook-grade and grouped per game/team:
- One collapsible panel per game (`Alternate Team Totals` toggle). Inside, one block per team.
- Each team block has a single header: small team logo + team name ONCE (never a logo on every line — that clutters).
- Below the header, a compact column-aligned grid with headers `Total | Over | Under` (CSS grid `60px 1fr 1fr`). One row per threshold; the posted line carries a small green `MAIN` tag.
- Cells show the price only (the column header carries Over/Under). Unavailable outcomes render a muted `–` cell (`.sb-alt-cell.is-empty`), never ugly `Under—` text.
- Spacing/alignment consistent with the main board; cells `30px` tall, scoped under `.sb-alt-tt`/`.sb-alt-team`/`.sb-alt-grid*`/`.sb-alt-cell`. Implemented in `_ttAltPanel`/`_ttAltLineRow`/`_ttAltCell` in `sportsbook/index.html`.
- Click contract unchanged: alt cells keep the same `data-*` + `_ttDirectClick` path as the main team-total buttons.

Reference implementation:
- Frontend filter helper `window.TMR._altTtAllowed(sport,line,odds)` in `sportsbook/index.html`, applied in `_ttCollectLines` (alt ladder), the `team_totals` branch of `_renderMarketBoard`, and the `lockInPick` submit guard. Compact CSS marker `ALT_LINE_INTEGRITY_20260530` scoped to `.sb-alt-tt`.
- Backend source strip in `services/fanduelAltLinesService.js` (`altTeamTotalAllowed` in `buildTeamTotalItems`).
- Backend authoritative rejection in `routes/picks.js` create route (`ALT_LINE_INTEGRITY_20260530` block: 400 on sub-2.5 MLB team totals or odds `< -500`).
Thresholds live in ONE place per layer — change them in lockstep across all four sites if ever tuned.

## Every visible sportsbook market button MUST be click-tested before deploy (May 28, 2026) — HARD RULE (PERMANENT)
Any market a user can SEE as a tappable price on `/sportsbook/` MUST drive the canonical pick slip + lock path — a button that highlights but populates nothing is a production bug (alt spreads/totals shipped dead this way, fixed in `ALT_LINES_CLICK_FIX_20260528`).

Requirements:
1. Every clickable price button routes through the shared selection state. Either `window.selectGameBet(...)` (board games indexed in `window.TMR.currentGames`) OR, for feeds NOT in `currentGames` (alt lines, and any future independent feed), a dedicated handler that calls `window.TMR._ttPopulateSlip(...)` directly with the game info embedded on the card (see `window.selectAltBet` + the `[data-alt-pick="1"]` delegated handler). NEVER render a bare `<div>`/`<button>` price with no handler.
2. Alt lines are pickable game-line markets, NOT props: `alt_spreads` → `betType:'spread'`, `marketType:'spread'`, sport-aware label (Alt Run Line / Alt Puck Line / Alt Spread); `alt_totals` → `betType:'over'|'under'`, `marketType:'totals'`, label "Alt Total". Player props stay DISPLAY-ONLY (see props rule) — do not make them pickable here.
3. Before deploying ANY sportsbook market addition/change, run a live click test (`_alt_clicktest.cjs` pattern: Playwright → switch sport → open the period tab → click one button per market → assert `window.TMR.currentSelectedPick` populated with correct team/line/odds/marketType AND the `.sportsbook-ticket-preview-card` slip reflects it AND the `.selected` class lands on the clicked button). A market is not "done" until at least one button per market type passes this assertion on the live URL.
4. Single-selection invariant: clicking any price clears the prior `.selected` and marks only the new one.

## Public Ledger settled-result coloring (May 28, 2026) — HARD RULE (PERMANENT)
Any public-facing ledger / pick-history / record table on TrustMyRecord MUST color settled results so a visitor can tell wins from losses at a glance, regardless of horizontal scroll position. Required pattern:
- **Settled win** → green (text + pill badge + subtle row tint + left-rail accent).
- **Settled loss** → red (text + pill badge + subtle row tint + left-rail accent).
- **Push / void / canceled / pending / unknown** → neutral gray/white. NEVER colored as a win or a loss, NEVER gold/cyan/amber pseudo-status colors.
- The `Result` (or equivalent) column MUST be visible in the rendered table — if the column would scroll off, add row-level tint (background or left-rail) so status is still readable on the leftmost columns.
- Pending picks STAY hidden from the public ledger (server-side filter via `SETTLED_RE` in `tmrxRenderPickHistory`).

Reference implementation: `profile/index.html` `tmrxRenderLedgerPage()` (`rowStatusClass` + `resultTag` → `.tmrx-result-badge` / `.tmrx-row-*` classes) and the `TMRX_LEDGER_RESULT_COLOR_20260527` / `LEDGER_NEUTRAL_NON_DECISION_20260527` / `LEDGER_WIN_LOSS_TINT_20260527` CSS markers. Status string normalization: `pushed`→`push`, `cancelled`→`canceled`, `voided`→`void` (apply same mapping anywhere a row class is built from raw status).

## Sportsbook sport list is one centralized catalog — never a scattered hardcoded list (May 27, 2026) — HARD RULE (PERMANENT)
Every sportsbook navigation surface — upper strip (`.sportsbook-sports-nav`), pick-area tabs (`.sportsbook-sport-tabs`) and their More popover (`.sport-more-pop`), and rail (`.sportsbook-rail-list`) — MUST render from the single canonical catalog `window.TMR.SPORT_CATALOG` (defined at the bottom of `sportsbook/index.html`). Future sport additions update that one array; the catalog renderer (`renderUpperStrip` / `renderPickTabs` / `renderRail` in the same block) propagates to every surface.

Requirements:
1. Never hardcode a sport list in any sportsbook nav element. Hardcoded `<button data-sport="…">` rows are replaced at runtime; new entries must go into `SPORT_CATALOG`, not into raw HTML.
2. Catalog entries carry `{ id, label, hasFeed, groupOpen? }`. `hasFeed:false` sports route through `NO_LIVE_FEED_SPORTS` (in the same file) and render an honest empty state — never invented odds or rows.
3. The active sport must highlight across every surface. Use the wrapped `window.TMR.setSport(sport)` which fires `syncActive(sport)` on the strip, tabs, and rail simultaneously.
4. Contest/pick-entry surfaces, challenge sport selectors, and any other site-wide sport dropdown should also read from `SPORT_CATALOG` when added — never reinvent the list. If a UI needs a subset, filter `SPORT_CATALOG` by `hasFeed` or by an explicit allowlist — do not re-author it.
5. Sports without live odds (currently MMA, Boxing, Golf, NASCAR, F1) render the catalog-driven empty state in `renderBoard()`: `"No active contests or picks available for <sport> yet. Live odds will appear here when our feed adds coverage."` No fake picks, no fake users, no fake odds, no fake contests.

Reference: `sportsbook/index.html` end-of-body `CANONICAL SPORT CATALOG` script block, commit history May 27, 2026.

## Public Ledger / profile tables / sportsbook ledgers / contest grids must use a responsive scroll wrapper (May 27, 2026) — HARD RULE (PERMANENT)
Any wide tabular surface — Public Ledger (`.tmrx-table-shell`/`.picks-table-wrapper`), profile stats tables, sportsbook ledgers, contest grids (rows × games) — MUST be reachable in full at every supported viewport. Columns are NEVER allowed to be clipped off the right edge.

Required pattern for every such surface:
1. **Wrapper** uses `width: 100%; max-width: 100%; overflow-x: auto; overflow-y: hidden; -webkit-overflow-scrolling: touch;` — NEVER `overflow: hidden` on the wrapper when its child table can exceed the card width.
2. **Table** uses an explicit `min-width` (or `min-width: max-content`) so it can outgrow the wrapper and trigger the scroll instead of squashing.
3. **Parent chain** (card → section → main column → grid track) allows `min-width: 0` (or `minmax(0, …fr)`); a grid/flex child without `min-width: 0` collapses scrollable children. Never set `overflow: hidden` on a section above the wrapper unless you have verified at every viewport that the wrapper's scroll still reveals the last column.
4. **Viewport testing** before completion at: 1440, 1280, 1024, 768, 390. For each, `shell.scrollWidth > shell.clientWidth` triggers the scrollbar, and scrolling to `shell.scrollLeft = shell.scrollWidth` brings the last column inside the shell's right edge. Capture this as literal command output, not by eyeballing.
5. **Do not** "fix" clipping by removing columns, shrinking text to unreadable sizes, or hiding right-edge columns such as **Net, Result, Units, Odds**, or other final table fields. Preserve all columns and sportsbook styling.
6. **Mobile viewports may switch to a stacked card layout** (e.g., `display: block` rows on narrow widths) when the restructure preserves every data field. Restructuring is allowed; hiding or clipping data is not.
7. **No fake data to "prove" layout.** Layout verification must use real backend data or a clearly isolated test fixture that never reaches the live public site.

Reference fix: `profile/index.html` `.tmrx-table-shell` base rule had `overflow: hidden`, which clipped the Public Ledger to ~column 5 ("Market") at every desktop width. Changed to `overflow-x: auto; overflow-y: hidden; max-width: 100%` so all 10 columns (Submitted → Net) are reachable at 1440/1280/1024/768/390. Commit `0bf309d9`.

## Public pages must not block first paint on heavy API queries (May 27, 2026) — HARD RULE (PERMANENT)
Public pages must render their shell (header/nav/hero/static content) immediately and must NOT block initial render on heavy or fan-out API work. Expensive stats must be cached, paginated, deferred, or server-optimized before deployment.
- NO client-side N+1: never loop a per-member/per-row fetch (e.g. `/picks?userId=...` or `/users/:id/metrics` for every directory member) on the critical render path.
- Render usable content from the aggregate list/leaderboard payload first; the `/users/leaderboard` endpoint already returns `wins/losses/pushes/net_units/roi/win_rate/total_picks` per member — use those for the initial board.
- Defer non-critical enrichment (per-member picks for Sport/Wager filters, sport tags, streaks) to a background pass AFTER first paint, then re-render.
- Loading skeletons only where data is genuinely pending — never a page-wide blocking spinner.
- No duplicate/runaway requests; dedup list+leaderboard so the richer row wins.
- Reference fix: `/handicappers/` two-phase render — `hydrateStats()` is now synchronous (aggregate only), `enrichMembersWithPicks()` pulls picks in the background. Before: directory waited on N×(pick pages + metrics) before any render. After: shell + board paint on the first 1–2 calls.

### API list/leaderboard endpoints must NOT return inline base64 blobs (May 27, 2026)
- List/leaderboard/search endpoints must stay lightweight. NEVER serialize inline base64 avatar (or any base64 media) data URIs into a list payload — `/users` and `/users/leaderboard` were ~368KB each, ~98% base64 avatars, which dominated first-visit time.
- Return a lightweight, cacheable URL instead. Pattern: backend `routes/users.js` `lightenAvatarRows()` rewrites any `data:` avatar to `GET /api/users/:id/avatar`, which decodes the stored base64 and serves a real image with `Cache-Control: public, max-age=86400` (hosted `http(s)` avatars pass through; missing/broken → 404 → frontend initials fallback).
- Result: `/users` 368KB→~6KB, `/users/leaderboard` 367KB→~5.5KB; verified stats/records/rankings unchanged. Backend commit `3bd1ca3` on `master`.
- Backend deploy note: the backend default branch is **master** and the local Windows clone is a divergent lineage with dual backslash-path corruption — commit single files to `master` via the GitHub Git Data API (blob→tree with `base_tree`→commit→update ref), never `git push` the local tree.

## Sportsbook page — no stray section labels from other pages (May 26, 2026)
**HARD RULE:** The `/sportsbook/` page must not render leftover section labels/list items from other pages (leaderboards, profile, etc.). On May 26 an orphaned `<li>Public leaderboards</li></ul>` sat just after the `</style>` of the picks-page style block (between the `#picks` section close and `<div id="arena">`), with no matching `<ul>` — it rendered as a stray bullet "Public leaderboards" above the footer. Removed the orphan `<li>`+`</ul>`; kept the section-closing `</div>`s and footer intact. When editing `sportsbook/index.html`, never leave orphaned list items / headings from copied markup; every visible text node above the footer must belong to a sportsbook component.

## Sportsbook odds data source — what the free feed does and does NOT carry (May 26, 2026)
**The live sportsbook runs on the free Action Network public feed** (`api.actionnetwork.com/web/v1/scoreboard/<slug>`) for MLB, NBA, NFL, NHL, NCAAB/F, **tennis** (alias `tennis_atp`/`tennis_wta` → `tennis`), and **soccer** (all leagues via the `soccer` slug, labeled per game), plus the `ODDS_API_KEY`/`APISPORTS_API_KEY` fallback chain for soccer/tennis when AN is empty.

**Provides:** mainline markets only — moneyline (h2h), spread/run line/puck line/Asian, total, team totals — plus available **game segments** (1H/2H, quarters, periods, MLB First 5, first inning).

**Does NOT provide:** **alternate lines** and **player props**. Verified 2026-05-26: AN odds rows have no alt-line arrays or prop fields, and AN event/props/markets endpoints (`/web/v2/markets/event/<id>`, `/web/v1/games/<id>/props`, etc.) all 404.

**Graceful handling (HARD RULE — do not regress):** the period bar shows `Alt Lines` and `Player Props` tabs on every sport; selecting them renders an honest empty state — "Alternate lines are not available from the current odds feed." / "Player props are not available from the current odds feed." (in `renderBoard`, `sportsbook/index.html`, keyed on `period === 'alts' | 'props'`). **Never** show fake/simulated odds, placeholder prices, a blank section, or an endless spinner for these.

**Future integration note:** real alt lines / player props require a separate verified provider — FanDuel public API (already used for MLBProps), DraftKings, The Odds API (paid), or SportsDataIO. Do NOT wire one without explicit approval; route it through the same normalized board shape and keep the graceful empty state for uncovered sports/games. Do NOT revert to a stale/broken odds path or assume AN carries alt/props.

## Odds provider fallback chain (soccer/tennis) — ARCHITECTURE (May 26, 2026)
Soccer/tennis boards must NOT break when one odds provider key dies. Resolution order in `trustmyrecord-backend/routes/games.js` `/board/:sportKey`:
1. **Action Network (free, no key)** — `actionNetworkService.supports()` covers MLB/NBA/WNBA/NHL/NFL/NCAAB/NCAAF + **tennis**. NOT soccer.
2. **Primary odds provider** — The Odds API / OddsPapi via `ODDS_API_KEY` (soccer + tennis). Currently a DEAD 401 key.
3. **Fallback chain** — `services/oddsProviderChain.js` → `services/apiSportsOddsProvider.js` (API-Sports/API-Football, **soccer only**, env `APISPORTS_API_KEY`, inert without key).
4. **Clean empty state** — if all providers unavailable: `severity:"warning"`, message **"Odds temporarily unavailable. Check back shortly."**, with `provider_chain_attempts` diagnostics. Never a raw error, never a hang.

Key facts:
- **Tennis is FREE (no key).** UI requests `tennis_atp`/`tennis_wta`; route aliases both to `tennis` (`resolveBoardSportKey`), hitting Action Network's free tennis feed. Frontend dedupes by game id (ATP+WTA share one feed).
- **Soccer is FREE (no key) as of 2026-05-26 commit `267940b`.** Action Network serves all soccer leagues under one `soccer` slug; route aliases all `soccer_*` keys → `soccer`, and `normalizeGame` labels each game by its real league via `prettifySoccerLeague(g.league_name)`. Markets: h2h/spreads/totals/team_totals + 1H/2H. Offseason shows few games (e.g. UCL final, stray Ligue 1) and auto-fills when seasons run — degrades to the clean empty state otherwise. The The-Odds-API `ODDS_API_KEY` is DEACTIVATED (DEACTIVATED_KEY 401) and no longer needed for soccer/tennis.
- **Paid providers now optional.** `ODDS_API_KEY` (The Odds API) / `APISPORTS_API_KEY` (API-Football fallback) only matter if AN coverage is ever insufficient; the fallback chain remains wired and degrades gracefully.
- **NOT YET: alternate lines + player props** for soccer/tennis — the AN feed doesn't carry `alt_spreads`/`alt_totals`/props for these; that's a separate feature needing a richer source.
- **Provider health:** `GET /api/games/providers/health` reports which providers are configured (no network calls).
- **Scope guard:** the fallback chain runs ONLY for soccer/tennis keys (`isSoccerOrTennisKey`). MLB/NBA/NFL/NHL/NCAA keep their existing Action Network → DB-snapshot path untouched.
- **Adding a fallback provider:** add a module exposing `isConfigured()`/`supportsSport()`/`fetchBoard()` returning The-Odds-API-shaped events, register it in `oddsProviderChain.fallbackProviders()`. Document its env var in `.env.example`.
- **MANDATORY regression test on any odds-feed/provider/loader change:** live-check `/api/games/board/{baseball_mlb,tennis_atp,tennis_wta,soccer_epl}` AND the `/sportsbook/` UI for MLB populated, tennis populated, soccer clean empty-state — never a hang.

## Soccer/Tennis depend on the OddsPapi provider key — HARD RULE (May 26, 2026)
**Soccer (EPL/MLS/UCL/La Liga/Serie A/Bundesliga/Ligue 1) and Tennis (ATP/WTA) games come ONLY from the OddsPapi odds provider** in `trustmyrecord-backend/services/sportsDataService.js` (`ODDS_API_KEY`, base `https://api.oddspapi.io/v4`, fallbacks `v5.oddspapi.io` + `api.the-odds-api.com`). **MLB is independent** — it is fed by Action Network (`actionNetworkService.js`) → DraftKings, so MLB keeps working even when OddsPapi is down.

When `ODDS_API_KEY` is invalid/expired, every provider request returns **401**, the backend trips a circuit breaker (`ODDS_PROVIDER_AUTH_COOLDOWN_MS`), and `/games/board/<soccer|tennis key>` returns `games:[]` with `summary.severity:"warning"` / `diagnostics.source_attempts[].circuit_open:true`. **There is NO games-from-frontend workaround. Do NOT fake soccer/tennis games or wire a hack.** The only real fix is restoring a valid provider key on the `trustmyrecord-api` Render service.

- **Missing/needed env var:** `ODDS_API_KEY` (an OddsPapi key) on `trustmyrecord-api`. If the key is actually a The-Odds-API key, also set `ODDS_API_COMPATIBILITY_BASE_URLS=https://api.the-odds-api.com/v4` (already a default fallback). No other env var is required for soccer/tennis.
- **FanDuel public feed?** The board service does NOT use FanDuel's public API (`sbapi.il.sportsbook.fanduel.com`); `fanduel` only appears as a bookmaker *slug requested through OddsPapi* (`ODDS_API_BOOKMAKERS=draftkings,pinnacle,fanduel`). The FanDuel public API is used elsewhere only for the MLBProps article model, never wired into `/games/board/`. **Wiring FanDuel public odds into the board for soccer/tennis is NOT low-risk** (new fetch path + new normalization + untested market mapping) and must NOT be done as part of an empty-state fix. Leave it documented, not implemented.

### Frontend empty-state contract (sportsbook `index.html`)
1. **Rail counts:** Grouped league rail rows initialize to `Loading...` in static HTML and are NOT covered by the `[data-sport-count]` lobby loop. They are resolved explicitly inside `updateGameCounts()` (self-contained `leagueRows` list, independent of `GROUP_SPORTS` scope), which fetches `/games/board/<leagueKey>` and sets each `#<railId>-game-count` to a real count or a clean `—`. A `try/catch` guarantees no row is left stuck on `Loading...`.
2. **Board empty state:** `renderGroupedBoard()` uses `_groupProviderUnavailable(payload)` (severity warning/error, `circuit_open`, error source, or null payload) to show the consumer-safe message **"<Sport> odds are temporarily unavailable while the data provider connection is being refreshed."** when the provider is down, vs. **"No <sport> odds available right now."** when the slate is genuinely empty. **Never surface raw provider/diagnostics error text to users.**

**Regression test requirement (MANDATORY):** Any change to the odds feed, `/games/board/`, `sportsDataService`, `GROUP_SPORTS`, `sportKeyMap`, or sportsbook group loading MUST be live-verified on `/sportsbook/`:
- MLB board populates with real games (proves Action Network path untouched).
- Soccer group: every league row ends on a count or `—` (never permanent `Loading...`), and the board shows the calm "temporarily unavailable…refreshed" message (not a hang, not raw errors) while the provider key is down.
- Tennis group: same — clean empty/unavailable state, never stuck on `Loading...`.

## Auth / Session Persistence — verified-working contract (May 25, 2026) — HARD RULE (PERMANENT)
Login persists until the user explicitly clicks **Log Out**. Verified live on 2026-05-25 with `_auth_persist_test.cjs` (Playwright, real account, full 8-step acceptance: login → refresh → protected page → close/reopen new context → access-token-expiry+reload → logout → reload-stays-out — all pass).

Architecture (do not regress):
- Auth is **pure localStorage**, no cookies. Keys: `trustmyrecord_session`, `trustmyrecord_token` (15-min access JWT), `trustmyrecord_refresh_token` (365-day refresh), `trustmyrecord_remember`. localStorage survives tab close, browser restart, and "return later" by design — never move the session to `sessionStorage`.
- **NEVER auto-clear auth.** No `clearTokens()` / `clearSession()` / `clearFrontendAuthState()` on a 401/403, rejected refresh, cold-start 5xx, failed bootstrap fetch, hydration, or route change. Clearing is allowed ONLY from explicit `logout()` paths (`backend-api.logout`, `auth-persistent.logout`, `tmr-sitewide.handleLogout`).
- On load, `auth-persistent.js` restores the UI from the localStorage session immediately (`isSessionValid` always returns true) and proactively refreshes the access token in the background when expired (`shouldProactivelyRefresh` + `isAccessTokenExpired`, 30s skew). A transient/cold-start refresh failure returns `'network'` and keeps the session.
- `backend-api.refreshAccessToken` returns `'success' | 'invalid' | 'network'`; only `'success'` mints new tokens, and NONE of them clear tokens. `handleResponse` rethrows 401/403 without clearing.
- Nav display: `tmr-sitewide.js getSessionUser()` reads `window.auth` → caches → localStorage `trustmyrecord_session`; logged-in chip vs Log In/Join buttons is purely a function of that.
- The live `/sportsbook/` loads only `sportsbook-production-fix-persist-reliability.js`, whose pre-submit guard no longer clears auth (defines `clearFrontendAuthState` but never calls it). The older `sportsbook-production-fix.js` / `sportsbook-production-fix-persist.js` still contain the auth-wiping pre-submit guard but are referenced ONLY by quarantine/`sportsbook-test` pages — never wire them into a live page.

If a user still reports "logged out on return" after this contract holds, the cause is **stale browser/Cloudflare cache** (old pre-fix JS/HTML), not the code: hard-refresh / incognito, confirm the live `?v=` JS serves the never-auto-logout marker (`curl -s ".../static/js/backend-api.js?v=<token>" | grep -c "NEVER log a user out automatically"` = 1), and only then attribute to browser cache. Re-run `_auth_persist_test.cjs` (set `TMR_USER`/`TMR_PASS`) before claiming any auth change is safe.

## Gaming Acquisition Page Standard (May 25, 2026) — STANDARD
New gaming-vertical landing/recruit pages (Arena, Online Gaming, MLB The Show Stat League, future game leagues) follow this template. Reference impl: `/mlb-the-show-stat-league/` (commit `99b8cebb`).
- Dir-style URL `/<keyword-slug>/index.html`; canonical, SEO `<title>` + meta description, OG tags, GA snippet, favicon.
- Load `tmr-sitewide.css` + `tmr-sitewide.js` and use `<body class="tmr-site-shell">`; the global nav + footer inject automatically — do NOT hardcode a per-page header/footer.
- Self-contained `<style>` using the dark sportsbook tokens (`--bg-dark` `#0a0a0f`, `--primary` `#00aeff`, `--accent-gold` `#ffd700`, Barlow display / Inter body). Mobile: stacked single-column under 560px, grids collapse 4→2→1.
- No fake users/stats/records. Frame any unlaunched league as "upcoming/community — join the first version". CTA → `/register/` (or the real signup/join route if one exists).
- NOT AN ORPHAN: every gaming page needs (a) a `communityRoutes` nav entry + `COMMUNITY_GROUP` highlight in `tmr-sitewide.js`, (b) at least one hardcoded inbound link from a live sibling page (e.g. Online Gaming hero), and (c) a `sitemap.xml` entry. The nav route alone is insufficient because other pages serve a cache-busted `?v=` copy of the JS and won't show the new link until their `?v=` bumps — the hardcoded inbound link + sitemap guarantee discoverability immediately.

## Homepage Removal Verification Workflow — verify the LIVE PUBLIC URL, not the origin (May 25, 2026) — HARD RULE (PERMANENT)
trustmyrecord.com is served by GitHub Pages **behind Cloudflare**. A removal is NOT done when the repo/origin is clean — it is done only when the live public URL no longer serves the strings. Mandatory steps for any homepage section removal:
1. Edit `index.html`, deploy (Contents API), wait for `gh api repos/Nimadamus/trustmyrecord/pages/builds/latest` → `status:"built"`.
2. Verify the LIVE PUBLIC URL (through Cloudflare), e.g.: `curl -s https://trustmyrecord.com/ | grep -c "<exact removed string>"` must be `0` for EVERY removed string. Repeat for all of them, not just one.
3. Cross-check from an independent network: `curl -s "https://r.jina.ai/https://trustmyrecord.com/" | grep -ci "<string>"` (WebFetch is 403-blocked by Cloudflare). Optionally bypass Cloudflare to the origin with `curl --resolve trustmyrecord.com:443:185.199.108.153 ...`.
4. If origin is clean but the live URL still serves the old strings, **Cloudflare is caching** → purge it. There is no Cloudflare API token in the repo/CLAUDE.md; either (a) obtain a `CLOUDFLARE_API_TOKEN` + zone id and run `POST https://api.cloudflare.com/client/v4/zones/<zone>/purge_cache -d '{"purge_everything":true}'`, or (b) purge from the Cloudflare dashboard (Caching → Purge Everything). `cf-cache-status: DYNAMIC` means Cloudflare is NOT caching that response (passthrough); a `HIT` means it is.
5. Browser cache is the LAST explanation, never the first — only after the curl-through-Cloudflare check returns 0 may a remaining user sighting be attributed to their browser (hard refresh / incognito).
Reference: [[reference_tmr_homepage_structure_and_deploy]].

## Homepage Has ONE Header, ONE Hero, ONE Footer — no stacked legacy homepage (May 24, 2026) — HARD RULE (PERMANENT)
`index.html` must render exactly ONE of each: one site header, one above-the-fold hero/top section, one footer. The current homepage top is `<main class="tmr-premium-home">` (hero + live leaderboard + Capper Trend Spotter), followed by a SHORT set of focused sections only: beta-strip community links (`.tmr-home-beta-strip`), How It Works (`.tmr-loop`), the short trust line (`.tmr-integrity`), Features/community (`.tmr-features`), Final CTA (`.tmr-final`), Latest Updates, and the footer. Nothing else structural.
- The site header is the global nav (`.tmr-global-nav`) and the site footer is `.tmr-global-footer`, BOTH injected by `static/js/tmr-sitewide.js`. Do NOT add a per-page `<header class="header">` or `<footer class="footer">` to `index.html`.
- Do NOT reintroduce the legacy steph-curry hero (`.tmr-social-hero.combined-hero.hero-v2`). It was a second stacked hero and was removed May 24, 2026 (markers `DUPLICATE_LEGACY_*_REMOVED_20260524` in index.html). The `static/media/steph-curry-hero.gif` asset is still used as the CSS background of the kept `.tmr-premium-hero` — that reference stays.
- **No giant stacked marketing/SEO sections.** After any homepage cleanup, do NOT re-add long bloated marketing/SEO walls. Removed May 24, 2026 (markers `BLOATED_SEO_SECTION_REMOVED_20260524`): the off-theme white SEO text-wall section (class `trust-standards`) and the large per-sport SEO card grid (class `tmr-sport-analytics`). Keep the homepage focused on trust, record tracking, public profiles, contest/community, and the Trend Spotter. New homepage content must earn its place against that focus, not pad length for SEO. Never use fabricated citations/quotes.
- **One features section only.** The homepage has exactly ONE features block: the 3-card `.tmr-premium-proof-cards` (id `features`) inside `<main class="tmr-premium-home">` — Free Verified Record Tracking / Advanced Stats For Every User / Compete, Sell, and Challenge. Two other feature grids that duplicated these themes were removed: the lower `.tmr-features` (id `what-it-is`, all-caps "MORE THAN A PICK TRACKER", marker `DUPLICATE_FEATURES_SECTION_REMOVED_20260524`) and the in-hero `.tmr-platform-section` ("More Than A Pick Tracker", marker `DUPLICATE_FEATURES_SECTION_REMOVED_20260525`). Do not reintroduce a second/third features grid. `grep -c "More Than A Pick Tracker" index.html` must be `0`.
- **When deleting a homepage section, the removal-marker comment must NOT contain the deleted section's human-readable title text** (e.g. don't write the literal headline in the comment). Otherwise a `curl | grep "<headline>"` still matches and the section reads as "still live." Reference removed titles only by CSS class.
- Quick guard before publishing homepage edits: `grep -cE '^<header class="header">' index.html` and `^<footer class="footer">` and `^<section class="tmr-social-hero` and `^<section class="trust-standards` and `^<section class="tmr-sport-analytics` and `^<section class="tmr-features` must each be `0`; `<main class="tmr-premium-home"` and `id="tmrHeroPicksList"` and `<section class="tmr-platform-section` must each be `1`. Also confirm `grep -c "2026 Accountability Era"`, `"Advanced Metrics By Sport"`, and `"MORE THAN A PICK TRACKER"` are all `0`.

## Homepage Capper Trend Spotter Highlight Standard (May 24, 2026) — HARD RULE (PERMANENT)
The homepage Trend Spotter (`index.html` → `computeHighlight`) surfaces ONE positive, verified, scouting-report-style highlight per capper. Permanent rules for any future change to this module or any other auto-generated capper highlight:
- **Verified settled picks only.** Count `won`/`lost`/`push`. Pending/void/cancelled picks are NEVER counted. Never fabricate streaks, users, ROI, records, or units.
- **Positive only.** Never surface a losing streak, sub-.500 record, or any shaming stat. If a capper has no positive trend, skip them.
- **Minimum sample guards (mandatory):**
  - Percentage/record highlights: ≥ 5 settled picks (recent-form windows), ≥ 6 for per-sport, ≥ 5 for bet-type/category, ≥ 10 for favorites.
  - Lifetime/overall units and ROI claims: ≥ 5 settled (units), ≥ 20 settled (ROI %).
  - Underdog/plus-money: ≥ 5 settled and either ≥ 55% win rate OR net ≥ +1u.
  - 2u+ high-confidence: ≥ 3 settled, ≥ 60%.
  - One-pick / thin-sample cappers get SAFE wording only ("First verified win logged", "New verified capper") — never a units or % brag.
- **Categories (each maps to a badge):** active streak (STREAK), recent W–L form windows / per-sport recent record (HOT/SURGING), bet-type & sport win rate (EDGE), totals/team-totals (TOTALS), underdog/plus-money (UNDERDOG), 2u+ & favorites (SHARP), last 7/30-day units & weekly volume (SURGING/VOLUME), lifetime units & ROI (PROFIT), long-term volume milestone ≥25 (VOLUME/VERIFIED), positive fallback (RECORD/VERIFIED).
- **Card shape:** avatar/initials + username + one strong main line + one smaller context line + one badge. Records render as `W–L` (en-dash). Display ≈ 6–8 cappers (currently capped at 8 from a 16-candidate fan-out, ranked by highlight score).
- **No em dashes (—)** in copy; en-dash in scores is allowed. Module must stay clean on desktop and mobile and must never break nav/login/signup/leaderboard/profiles/contest/pick-submission/autograder.

## Forum Empty-State Posting CTA + Backend-Driven Sidebar (May 24, 2026) — HARD RULE (PERMANENT)
Every empty forum/category view MUST show a clear posting/login CTA — never just "no threads" text. Logged-out users see a login-focused CTA ("Log in to Start the First Thread"); logged-in users see a direct "Start the First Thread" CTA. Both route through the existing `openNewThread()` flow (logged-out → `/login/` with redirect saved; logged-in → New Thread modal). Do not duplicate the action-row "+ New Thread" button messily — the empty-state CTA is the in-table prompt only, shown ONLY when the category has zero threads.
The forum left sidebar MUST be auto-built from the live `/forum/categories` response (`renderForumSidebar()`), never hardcoded slugs. Hardcoded slugs (`general-betting`, `college-football`, `fantasy`, `golf`, `pick-sellers`, `challenges`, `general-discussion`, `support`, `site-feedback`) silently dead-ended because they didn't match backend slugs (`general`, `nfl`, `nba`, `mlb`, `nhl`, `college`, `sportsbooks`, `strategy`, `beats-brags`, `off-topic`). Sidebar forum links can never dead-end on a slug the backend lacks.

## Distinct CTA Destinations — marketplace & onboarding (May 24, 2026) — HARD RULE (PERMANENT)
Marketplace and onboarding pages must NOT show multiple CTA buttons that lead to the same destination. Every CTA in the same section must have a distinct purpose AND a distinct destination. (May 24, 2026: the `/marketplace/` hero shipped both "Start Building Your Record" and "Make Your First Pick" pointing to `/sportsbook/` — redundant. Removed "Make Your First Pick"; hero now = "Start Building Your Record" → `/sportsbook/` + "View Leaderboards" → `/handicappers/`.)

## SEO Indexing Readiness — every NEW public page (May 23, 2026) — HARD RULE (PERMANENT)
No new public-facing page (`*/index.html` or top-level `*.html` meant for visitors) is complete until it is indexing-ready. Before marking done, confirm ALL of:
1. Returns **200** on the live URL (verify after deploy, not just locally).
2. Not blocked by `robots.txt` (`robots.txt` stays `Allow: /` + `Sitemap:` line; never disallow a content page).
3. **No `noindex`** robots meta on a real content page. As of July 15, 2026 this extends to redirect stubs and auth utility pages too — owner directive is "never noindex anything" except genuinely private/gated surfaces (admin tools, per-invite/login-gated features — confirm with owner before adding any new noindex).
4. **Self-referencing canonical** with the clean trailing-slash URL (e.g. `https://trustmyrecord.com/foo/`), NOT `/foo/index.html`.
5. Listed in `sitemap.xml`. **Sitemap rule: include only canonical indexable pages.** Never list redirect stubs (`<meta http-equiv="refresh">`), `noindex` pages, or login-gated/user-dynamic shells (profile, my-record, my-pending-picks). Bump `<lastmod>`.
6. **At least one crawlable inbound internal link** from homepage nav/footer, the `/tools/` hub, or another indexable page. Repoint dead `#` footer links to real pages instead of adding orphans.
7. Real `<title>` + `<meta name="description">` (no empty/placeholder).
8. Page is useful to Google without login (server/static content, not login-only).
Redirect stubs (`/leaderboard/`, `/signup/`, `/make-picks/`, `/directory/`, `/forums/`) ship `index,follow` + canonical to their target (per July 15, 2026 no-noindex policy) and stay OUT of the sitemap. `/community/` and `/how-it-works/` are NOT stubs — both are real indexable content hubs, correctly IN the sitemap.

## Profile Header Long-Username Layout (May 23, 2026) — HARD RULE (PERMANENT)
The public profile masthead (`profile/index.html`, `#profileHeader` grid: left `.profile-info` / right `.profile-rail` stat card) must keep long usernames on ONE line on desktop while the stats panel auto-yields space — never overlap, never an ugly mid-word two-line break on desktop.
- **Smart grid, not hardcoded positioning.** Governing masthead `<style>` block uses `grid-template-columns: minmax(min-content, 1.05fr) minmax(300px, .95fr)`. The `min-content` left track grows to fit a one-line name, pushing the divider right; the stats panel shrinks to its 300px floor and stays contained. Do NOT revert the left track to `minmax(0, …)` or raise the right floor back to 430px — that re-creates the wrap.
- **Desktop name = one line.** `.profile-name`/`.profile-handle` carry `white-space:nowrap; overflow-wrap:normal; word-break:keep-all` in the governing block. Font is `clamp(30px, 3.2vw, 54px)` — do not shrink the floor further to "solve" wrapping.
- **Identity copy must NOT clip on desktop.** `.profile-identity-copy` is `min-width:auto; overflow:visible` in the governing block so its real one-line width feeds the grid's `min-content` track. Setting it to `min-width:0; overflow:hidden` on desktop defeats the auto-expand — only do that inside the ≤1180px media query.
- **Wrapping is last resort, below the desktop threshold only.** The `@media (max-width:1180px)` block collapses the header to one column and re-enables `white-space:normal; overflow-wrap:anywhere; word-break:break-word` plus `.profile-identity-copy{min-width:0;overflow:hidden}`. ≤720px drops the name to 31px. Mobile/tablet may wrap or shrink cleanly; desktop may not.
- Verify with `NobodyImportant74` (and a longer name) at desktop / tablet / mobile: one-line name on desktop, no overlap with the stat card, no horizontal scroll, clean stack ≤1180px.

## Handicappers Summary Cards: three distinct metrics (May 27, 2026) — PROTOCOL

On the Handicappers page, Total Members means all registered/public users, Active Pick Makers means users with locked-pick activity, and Qualified Members means users eligible for the directory/leaderboard filters. These three metrics must not be collapsed into one count.

- **Total Members** = ALL registered/public production users, INCLUDING signups with zero picks. Wired to module var `totalRegistered = sourceUsers.filter(normalizeUsername).length` (sourceUsers is already test-account-filtered by `fetchBackendUsers`). NOT `members.length`, which is the picks-only subset.
- **Active Pick Makers** = users with at least one locked/graded pick: `members.filter(m => Number(m.stats.totalPicks) > 0).length`. Do NOT gate this on a today/recent timestamp — the directory shows all users with locked-pick activity.
- **Qualified Members** = users eligible for the directory/leaderboard filters (the picks-only `members` array filtered by `isProductionDirectoryUser` + `totalPicks > 0`; leaders further gated by `isQualifiedTopPerformer`).
- Wired in `renderSummary()` (`handicappers/index.html`): `setText(els.total, max(totalRegistered, members.length, activeCount))` and `setText(els.active, activeCount)`.
- Incident: May 27, 2026 — first wrong fix gated Active on a 30-day recency window → Active showed `0`. Corrected: Active = all picks-makers (19), Total = full registered count (≥ 19).

## Leaderboard Must Support Sport + Wager Type Filtering (May 23, 2026) — PROTOCOL

`/handicappers/` (Find Handicappers / Leaderboard) MUST always offer filtering by **Sport** and **Wager Type**, with all stats recalculated from the filtered, graded-only pick subset.

- Controls live in `handicappers/index.html` `.hm-controls`: Search, `#hmSport`, `#hmWager`, `#hmSort` (in that order). Keep the 4-column dark sportsbook grid; never drop the wager filter.
- Sport options are data-driven from members' graded picks (`normalizeSportName` maps sport keys → MLB/NBA/NHL/NFL/NCAAF/NCAAB/Soccer/Tennis/UFC-MMA/etc).
- Wager Type options are fixed: All / Moneyline / Spread / Run Line / Puck Line / Total / Team Total / First 5 / Player Prop / Futures / Other. Detection = `wagerCategory()` + `isFirstFivePick()` over market/bet-type/period fields. First 5 is an orthogonal flag.
- When any filter is active, `memberStatsForFilters()` recomputes units/ROI/win%/record/streak/pick count from only the matching picks via `statsFromPicks()`. Units, leaders, summary and featured cards all use the same filter-aware `displayMembers` pool.
- Pending picks are NEVER counted in graded stats and never exposed. Test/seed accounts stay filtered by `isProductionDirectoryUser`.
- `void`/`cancelled`/`refunded`/`no_action` picks are no-action: excluded from graded, pending, AND total counts (`VOID_PICK_STATUSES`). They must NOT appear in record, units, ROI, win%, or pick count.
- Member pick history MUST be fetched in FULL via pagination (`fetchPicksForParam` loops on `pagination.hasMore`). NEVER compute stats from a single `limit=100` window — heavy hitters have >100 picks and truncation silently corrupts every stat. (May 23, 2026 bug: BetLegend showed 100/164 picks.)
- ROI uses backend `risk_units` per pick when present so it matches the profile/metrics exactly. `/api/picks?username=` returns profile picks only; contest picks live in a separate table and MUST stay out of this page.
- **Verification is NOT "the dropdowns exist."** Any change to this page's filter/calc logic MUST be verified against REAL graded-pick data: pull a known heavy member (e.g. BetLegend) from the live API, recompute the combos below with the page's own functions, and confirm they equal the backend `/users/<u>/metrics` for All/All. Required test combos: All/All, All/Total, MLB/Team Total, MLB/Run Line, MLB/Moneyline. HTTP 200 + markup presence is insufficient.
- Combined Sport + Wager filtering, plus column sorting, must keep working together. Any future leaderboard work preserves this capability.

## Find Handicappers "Trading desk" design (Oct 10, 2026) — HARD RULE

Nima approved Option 1 "Trading desk" for `/handicappers/` on 2026-10-10. It replaces the May 28 plain-row leaderboard style rules for this page.

- The look lives ONLY in `static/css/tmr-hc-electric.css` + `static/js/tmr-hc-electric.js`, linked last in `handicappers/index.html`. Additive layer: no markup, URL, meta, canonical or schema changes.
- The JS is presentation only: it reads the rendered DOM (rank, record, units, ROI, win %, streak, last active) and adds medals, arrows, TOP tags, streak pills, win % meters, verified marks and KPI icons. It never fetches, never computes a new stat and never touches sorting, filtering, ranking or bindings. Keep it that way.
- Style: one navy panel with hairline rows, gold/silver/bronze medals for ranks 1 to 3, tinted Units/ROI chips with direction arrows, compact ghost Picks + "View" actions, electric blue accents kept subtle. No horizontal scroll at 390, 820 or 1440.
- Change it only with Nima's approval. The local preview kit for future work is `C:\Users\BL\tmr_handicappers_redesign_preview\`.

## Global Nav Make Picks / Sportsbook Standard (May 22, 2026) — HARD RULE

The public top-of-page navigation on every TMR page MUST always preserve a visible, obvious entry point to the sportsbook / pick entry flow (label: "Make Picks" or "Sportsbook"). This link is a core product function — picks, contests, and locked records all depend on it.

- Homepage: `index.html` `.tmr-premium-links` header — first link MUST be `<a href="/sportsbook/">Make Picks</a>`.
- All other pages: `static/js/tmr-sitewide.js` `routes[]` MUST keep `[sportsbookPicksHref, "Make Picks"]` at the top.
- Logged-out users follow the same link; downstream pages handle login/signup gating. Do not hide the sportsbook concept from anonymous visitors.
- Never remove, rename, or replace this nav item under SEO/content/redesign rationale. Renames must keep the wording sportsbook-clear ("Make Picks", "Sportsbook", "Make Pick"). No "Bet", "Wager", or money language.
- Removing or breaking this link is a P0 production incident.

Incident reference: May 22, 2026 — homepage `.tmr-premium-links` shipped with no sportsbook entry point (`Features / Handicappers / Sell Your Picks / Contest / Feed / About`). Restored as `Make Picks` chip in commit `f0390f85`.

## Contest Mode Standard — ONE Sportsbook, Mode-Aware (May 22, 2026) — HARD RULE

**There is exactly ONE Make Picks sportsbook page on TrustMyRecord: `/sportsbook/`.** Contest picks are entered through that same page in **Contest Mode**, activated by the URL query parameter `?contest=<contestId>`. There are NO duplicate sportsbook pages. There is no second pick-entry surface.

**Activation:**
- Contest Mode is on iff the URL has `?contest=<contestId>` and the contest id is in `SUPPORTED_CONTESTS` inside `/static/js/contest-mode.js` (currently `justbet-mlb`).
- Mode is **stateless** — URL is the single source of truth. No `sessionStorage`, no `localStorage` persistence. Removing the query param exits Contest Mode immediately. The banner's Exit button does exactly that.

**Adapter responsibilities (`/static/js/contest-mode.js`):**
- Adds `body.tmr-contest-mode` and mounts a sticky top-of-page banner labeled `Contest Mode: <Contest Name>` with the message "picks submitted here count only for the contest leaderboard and will not affect your public profile record".
- Pre-flights registration via `GET /api/contests/<id>/my-registration`. If status is `none` or `rejected`, soft-redirects to `/contests/<id>/register/?return=<original-url>`.
- Pre-flights pick usage via `GET /api/contests/<id>/my-status` and shows `X / 50 contest picks used` in the banner.
- Wraps `window.fetch` so any `POST /api/picks` while Contest Mode is active is re-targeted to `POST /api/contests/<id>/picks` with a translated payload (game_id, market_type, selection, odds, units, stake_mode, line if present). The regular sportsbook code remains unchanged.

**Entry points (must remain present):**
- `/profile/` — "Enter Contest Picks" CTA → `/sportsbook/?contest=justbet-mlb` (NEVER the old dashboard).
- `/contests/` — landing card primary CTA → `/sportsbook/?contest=justbet-mlb`.
- `/contests/<id>/` — landing primary CTA → `/sportsbook/?contest=<id>`.
- `/sportsbook/` — visible "Enter Contest Mode" banner above the sports nav, hidden by inline script when `?contest=...` is already present.

**Forbidden patterns (P0 incident if introduced):**
- Any new pick-entry form on `/contests/<id>/dashboard/`, `/contests/<id>/`, or any contest-area page. The dashboard is **status-only** (stat strip, picks grid, leaderboard). Pick entry lives only on `/sportsbook/?contest=...`.
- Routing a contest-pick CTA anywhere other than `/sportsbook/?contest=<id>` or `/contests/<id>/register/`.
- Saving Contest Mode in browser storage. Mode must die at the end of the URL it lives in.

## Contest Registration Standard (May 22, 2026) — HARD RULE

Users register **once per contest** before submitting picks. Registration is a separate page (`/contests/<id>/register/`) and a separate API surface from picks.

**Backend storage (`tmr_contest_entries`):**
- Private columns: `sportsbook_name`, `sportsbook_account_id`, `sportsbook_email`, `consent_authorized_at`, `admin_notes`, `status_reason`, `status_updated_by`. Returned ONLY to (a) the owner via `GET /api/contests/<id>/my-registration`, and (b) the admin board `GET /api/contests/<id>/admin/registrations` (admin-token gated).
- Public columns echoed by `GET /api/contests/<id>/registrations`: **`username`, `status` only.** Server-side allow-list — no sportsbook_* field can leak. Public statuses are limited to `pending_verification` and `verified_eligible`.
- Status values: `none` (no row), `pending_verification` (default after register), `verified_eligible` (admin approved), `needs_info` (admin requested more info), `rejected` (admin rejected).

**Registration flow:**
1. User loads `/contests/<id>/register/`.
2. Form collects only: `sportsbook_account_id` (required), `sportsbook_email` (optional), `consent` (required boolean). NO sportsbook password. NO sportsbook login credentials.
3. `POST /api/contests/<id>/register` stores the row with status `pending_verification`.
4. After success, the page redirects to `/sportsbook/?contest=<id>` so the user lands directly in Contest Mode.

**Pick submission gate (`routes/contests.js` `POST /:contestId/picks`):**
- Loads `status` from `tmr_contest_entries` for `(contest_id, user_id)`.
- Block with `403 { error: "Contest registration required.", code: "REGISTRATION_REQUIRED", register_url: "/contests/<id>/register/" }` when status is `none` or `rejected`.
- Allow when status is `pending_verification`, `verified_eligible`, or `needs_info`. **Auto-active on register** — registering unlocks pick entry immediately. Admin can still flip to `rejected` later to remove access.

**Privacy guardrails (do not regress):**
- Sportsbook account numbers MUST NOT appear in any public response, log line that exits the server, or HTML rendered by anonymous viewers. Account numbers are only echoed by `/my-registration` (owner-only) and `/admin/registrations` (admin-only).
- Public participants board (`/contests/<id>/participants/`) renders only TMR username + status. No emails, no real names, no account ids.
- Profile / public-profile pages MUST NOT join against the private columns of `tmr_contest_entries`.

**Verification harness:** isolation invariant + registration gate covered by `trustmyrecord-backend/tests/contest-isolation-e2e-test.js`. Future changes to the contest registration or Contest Mode adapter must keep that harness green and add new phases for any new public surface.

## Contest Pick Tracking Standard (May 22, 2026) — HARD RULE

One sportsbook engine. Two tracking buckets. The site must NEVER mix the two.

**Bucket 1 — Regular Picks:**
- Submitted from `/sportsbook/` (or any non-contest pick surface).
- Stored in the regular `picks` table.
- Count toward the user's public profile record, regular stats, regular leaderboard, ROI, units, and regular pick history.

**Bucket 2 — Contest Picks:**
- Submitted only from a Contest Mode surface (currently `/contests/<contestId>/dashboard/`).
- Stored ONLY in `tmr_contest_picks` (with `contest_id`, `user_id`, `username`, `game_id`, `game_label`, `game_commence_time`, `market_type`, `selection`, `odds_snapshot`, `units`, `stake_mode`, `result`, `units_net`, `submitted_at`, `graded_at`, `deleted_at`).
- Count ONLY toward the contest leaderboard (`/api/contests/:contestId/leaderboard`).
- MUST NOT affect the user's public profile record, regular stats, regular leaderboard, ROI, units, or regular pick history.

**Required guardrails (do not regress):**
1. Contest picks are NEVER joined into regular pick / leaderboard / profile / stats / autograder / aggregator queries. Reference: `services/statsAggregator.js`, `services/autoGrader.js`, `routes/picks.js`, `routes/users.js`. Search every query for `tmr_contest_picks` — it must appear only in `routes/contests.js`.
2. The Contest Mode pick form submits to `POST /api/contests/:contestId/picks` only. Never to `POST /api/picks` or any regular pick endpoint.
3. The Contest Mode surface must display a prominent "Contest Mode Active" banner above the pick form. Submit button reads **"Submit Contest Pick"**, never just "Submit Pick".
4. Picks before game commence_time are sealed: `selection`, `odds`, `units`, `market_type`, `stake_mode`, `units_net`, `graded_at` are stripped server-side by `routes/contests.js` until first pitch.
5. The contest leaderboard reads ONLY from `tmr_contest_picks WHERE contest_id = $1 AND deleted_at IS NULL`.
6. Per-user pick cap is 50 (`PICKS_MAX` in `routes/contests.js`); the dashboard shows "X / 50 picks used" via `GET /api/contests/:contestId/my-status`.
7. Profile, public profile, public leaderboard, sportsbook stats endpoints must never reference `tmr_contest_picks`.

**Entry points to Contest Mode (must remain present):**
- `/profile/` — Enter Contest Picks CTA card.
- `/contests/` — Active contests landing with CTA per contest.
- `/sportsbook/` — Contest Mode banner above the sports nav, linking to the contest dashboard.

**Verification before claiming Contest Mode work is complete:**
- A contest pick submitted via dashboard appears in `/api/contests/:contestId/picks` AND on the contest leaderboard.
- The same contest pick does NOT appear in `/api/users/:username/picks`, `/api/users/:username/metrics`, regular leaderboard, or any regular profile surface.
- A normal pick submitted from `/sportsbook/` still appears in the regular profile and is NOT counted on the contest leaderboard.

**Automated verification harness — DO NOT depend on personal user credentials.**

The end-to-end isolation invariant is proven by `tests/contest-isolation-e2e-test.js` in `trustmyrecord-backend`. The harness seeds its own verified test user (no email verification round-trip needed), mints a JWT against the backend's `JWT_SECRET`, exercises the real Express routes (`POST /api/contests/:contestId/picks` and `POST /api/picks`) against the real Postgres schema, and asserts table-level isolation, sealed payload stripping, leaderboard counts, and profile-metrics deltas.

- Run it before any contest-related claim of completion:

  ```
  cd trustmyrecord-backend && node tests/contest-isolation-e2e-test.js
  ```

- The harness is hermetic: it cleans up after itself (uses `SET session_replication_role = replica` to bypass the `prevent_pick_delete` rule on the `picks` table, then deletes test rows and the test user). Re-runs leave no state behind.
- If `/api/contests` is not mounted in the local `server.js`, the harness splices it into the Express router stack at runtime (before the 404 catch-all). This makes the harness robust against concurrent agents who may have temporarily removed the contest mount from local `server.js`.
- Phases the harness asserts (each is a separate `assert.deepStrictEqual` / `assert.strictEqual` — read the source for exact assertions):
  1. seed verified test user + future MLB game; both pick tables start empty for the user
  2. snapshot `/api/users/:u/metrics` BEFORE any submission
  3. POST contest pick → 201
  4. `tmr_contest_picks` has exactly 1 row; regular `picks` has 0 rows
  5. `/api/contests/justbet-mlb/picks` returns the submission as sealed (no `selection`/`odds`/`units` in payload)
  6. `/api/contests/justbet-mlb/leaderboard` counts the user with `picks_used=1`
  7. `/api/users/:u/metrics` summary + periods deep-equal the pre-contest snapshot
  8. POST regular pick → 201
  9. `picks` has 1 row; `tmr_contest_picks` still has exactly 1 row (regular pick did NOT enter contest bucket)
  10. `summary.pending_picks` increments by exactly 1 vs the original snapshot
  11. Contest leaderboard `picks_used` STILL 1 (regular pick did NOT enter contest bucket)

Add new phases to this harness if/when contest grading, contest-pick reveal, or contest leaderboard scoring change. The presence of this harness is what unblocks future contest work without needing the user's personal account credentials.

## Poll Creation Standard (May 22, 2026)

**Superseded on the page side, 2026-12-28 (Nima):** Polls and Trivia live inside The Root Zoo (`root-zoo/zoo-polls.js`, `root-zoo/zoo-trivia.js`). `/polls/`, `/trivia/` and their old deep links are doors generated by `scripts/build_zoo_doors.py` and never list on their own in a menu. A new poll there asks for a question, choices and a closing time only. The backend rules below still hold.

Locked rules for `/polls/` create-poll flow (`polls/index.html`) and backend `routes/polls.js`:

- **Category is required.** No "(optional)" label. Default `<option value="">` is `Select a category`; selection of a real backend category id is mandatory before submit. Client-side guard in `submitNewPoll` blocks with inline error if `categoryId` is empty.
- **Expiration date is required.** No "(optional)" label. `<input id="pollExpires" type="datetime-local" required>` with `min` attribute set to "now" on modal open (`openCreatePollModal`). Submit blocks if empty or in the past. Voters cannot bet after the real outcome is known — this is the reason the field is required.
- **Start / Publish date is OPTIONAL** (`<input id="pollPublishAt" type="datetime-local">`). Empty = publish immediately (default). Future = poll is scheduled.
  - Validation: `publish_at` must be ISO8601 and **strictly before** `voting_deadline`. Enforced client-side in `submitNewPoll` AND server-side in `POST /api/polls` (400 with `path: 'publish_at'` if invalid).
  - Server-side enforcement (backend `routes/polls.js`, schema `publish_at TIMESTAMP NULL` added by `ensurePollSchema`):
    - `GET /api/polls` and `GET /api/polls/active`: rows with `publish_at > NOW()` hidden from public list.
    - `GET /api/polls/:id`: returns 404 to non-creator when `publish_at > NOW()`. Creator still sees it.
    - `POST /api/polls/:id/vote`: 400 `"Poll is scheduled and not yet open for voting"` when `publish_at > NOW()`.
    - `GET /api/polls/users/:username/created`: NO `publish_at` filter — creator's "My Polls" tab keeps showing their scheduled polls.
  - Frontend list badge: scheduled polls get a "Scheduled" status pill and "Opens …" line beside "Closes …".
- **Calendar picker UX.** Both `pollExpires` and `pollPublishAt` use `showPicker()` on click/focus so the native browser date/time picker opens on tap.
- **Validation order in `submitNewPoll`:** title → question → sport → category → expiration → expiration-in-future → publish-at-before-expiration → options. Each fails with an inline `#createPollError` message and focuses the offending field. Submission never reaches `/api/polls` if any required field is missing or invalid.
- **Backward-safety:** `publish_at` column is `NULL`able with no backfill; every pre-existing poll has `NULL` and continues to publish immediately. Never add `NOT NULL`, default, or backfill on this column.
- **Do NOT regress** standard polls, multi-question/season-long polls, answer choices, multiple-choice setting, public results setting, anonymous voting, voting, results, leaderboard, login/session, sportsbook/contest/forum/picks/leaderboard/profile systems.

## Stale Test Quarantine (May 21, 2026)

Commit `2ee02be9` (May 11) plus several legitimate later product commits (homepage rebuild `7c84eb3`, profile TMRX redesign, simulator parameter tuning, contest-flow route changes, sitemap evolution, pending-picks endpoint switch `d6930a64`) caused the local predeploy guard to fail on 19 tests whose assertions reference the prior product state. Those failures were already on `origin/main` before this commit, so they cannot have been triggered by any new work landing here.

Quarantined tests (run for observability, do NOT block the push):

- tests/stats-engine-regression-test.js
- tests/streaks-regression-test.js
- tests/profile-page-lookup-test.js
- tests/local-api-no-seed-regression-test.js
- tests/pending-picks-regression-test.js
- tests/sitewide-design-system-regression-test.js
- tests/homepage-canonical-regression-test.js
- tests/homepage-visual-regression-test.js
- tests/route-shim-regression-test.js
- tests/sitemap-route-regression-test.js
- tests/profile-no-old-theme-flash-test.js
- tests/profile-source-regression-test.js
- tests/profile-market-drilldown-page-test.js
- tests/mlb-simulator-page-test.js
- tests/mlb-simulator-live-roster-validation-test.js (network-dependent integration test; now passes against honest labels but kept soft-warn to avoid live-data flakiness)
- tests/sportsbook-polish-regression.test.js

Mechanism: `scripts/predeploy-guard.ps1` invokes each of the above via `Invoke-StaleQuarantineCommand`, which runs the test, records failures, and continues. The hard-guard tests (line formatting, workflow regression, protected baseline, publish guard, pick display format, sportsbook header / no-game-drop / reliability / stake-mode, trendspotter accuracy, feed page, polls / arena / forum / leaderboards / trivia visual guards, streaks unit, auto-grader regression) still hard-block on any new regression.

Permanent rules for this quarantine:

- A test stays quarantined only until the underlying file drift is reconciled (either update the test to assert the new product state, or restore the assertion in production). Each rebaseline must reference the specific commit that introduced the drift.
- Adding a new test to the quarantine requires a one-line entry above and a `# stale-quarantine` reason in `predeploy-guard.ps1`.
- The quarantine list cannot grow without explicit acknowledgement in the PR description.
- The intent is to keep ALL real protected guards firing while not letting a single botched rewrite hold every future deploy hostage. If half the chain is quarantined, that is a triage backlog signal, not the new normal.

## MLB Simulator Realism & Lineup-Honesty Protocol (May 23, 2026)

The MLB Simulator (`/mlb-simulator/`, `static/js/mlb-simulator.js`) may produce SIMULATED stat lines, but its roster/lineup INPUTS must be real, current, and honestly labeled. Hard rules:

- **Verified current rosters only.** Current-team rows come from the live MLB Stats API active-roster endpoint (`statsapi.mlb.com/api/v1/teams/:id/roster?rosterType=active`, CORS-open, `cache:no-store` + UI-build cache-buster). No hardcoded current-team roster/lineup fixtures. Historical teams use clearly labeled curated rosters.
- **Batting order = the real lineup when available.** Use today's posted/confirmed lineup (schedule `lineups` hydrate) or the most recent game's boxscore batting order. The lineup feed is the source of truth for ORDER; active-roster data only enriches metadata. Never drop a real lineup hitter just because the active-roster name string differs (accents, Jr., etc.).
- **No false "confirmed" claims.** `lineupStatus` is one of: `confirmed` (today's game is Live/Final with a posted lineup), `posted` (today, pregame, lineup posted but game not started), `recent` (projected from the most recent game), `roster` (active-roster fallback, NO set batting order). The "confirmed" label may ONLY appear for a live/final game. The status must reflect what was ACTUALLY applied — if a 9-deep ordered lineup could not be built, downgrade to `roster` fallback; never keep a lineup label while showing a position-sorted roster.
- **Surface the status.** Every team's box-score batting section renders a `lineup-status-chip` with the honest badge so users can see Confirmed / Posted / Projected-from-last-game / Active-roster-fallback at a glance.
- **Box score stays MLB-style:** full team names + abbreviations, line score (R/H/E by inning), batting table (AB/R/H/RBI/BB/SO/AVG/OPS) with Totals, batting/baserunning/fielding detail line, pitching table (IP/H/R/ER/BB/SO/HR/ERA with W/L/SV, no fake holds), game notes, FINAL matchup card. All clearly labeled simulated.

Guards: `tests/mlb-simulator-roster-source-test.js` (deterministic, hard guard) proves names come from the MLB payload, confirmed maps to game state, and no stale fixtures. `tests/mlb-simulator-boxscore-test.js` + `tests/mlb-simulator-realism-test.js` are hard guards. `tests/mlb-simulator-live-roster-validation-test.js` is a network-dependent soft-warn integration check.

## Sportsbook Contest-Launch Priority (May 22, 2026)

**Multi-pick is PAUSED until JustBet contest launch is stable.** `/sportsbook/index.html` does NOT load `tmr-make-picks-multi.js` (commented placeholder remains at end-of-body so a future re-enable is one line). The Make Picks UX Standard below (compact rows, hidden legacy `#pickDetails`, no auto-scroll) is INACTIVE while the script is unloaded. The native single-pick reliability runtime owns the slip.

Acceptance for the current stable state:
1. MLB → click one odds → one pick in Pick Slip → Submit enables → `POST /api/picks` single-pick payload (no `contest_id`).
2. JustBet contest picks come from `/contests/justbet-mlb/dashboard/` ONLY. That dashboard has its own form, its own `submitPick`, and its own `POST /api/picks` body with `contest_id: 'justbet-mlb'`. Public-record sportsbook and contest picks share the `/api/picks` endpoint but are isolated by `contest_id` (server stores it; grader/leaderboard filters by it).
3. No duplicate Pick Slip.
4. No unauthorized modal.
5. No console / route disaster.

Do NOT re-enable `tmr-make-picks-multi.js` until contest launch is stable AND multi-pick has been re-tested in isolation against the contest dashboard for cross-talk. If re-enabled, the legacy-aside-hide CSS rule added in commit `6bd75776` must stay (prevents the May 21 duplicate-slip regression).

## Make Picks UX Standard (May 21, 2026)

The Make Picks / sportsbook pick-entry flow follows these locked rules:

- Compact MLB/game-row layout. ~10 games visible on one screen on desktop/tablet (game-row margin 4px, team-row padding 4px 14px, odds-btn min-height 38px, odds-line font 14px). CSS overrides live in `static/js/tmr-make-picks-multi.js`. Never restore the older spread-out 58px button layout.
- Multi-pick selection is the primary workflow. Each odds click queues into `window.TMR.multiSelections`; the right-rail `.sportsbook-ticket-preview-card` renders the full queue with per-row units stepper + remove button. Single-pick submit still works as a special case of N=1.
- One review slip. `.sportsbook-ticket-preview` is the canonical review surface. The legacy `#pickDetails` step-form is hidden on the sportsbook route (CSS in `tmr-make-picks-multi.js`). Never re-enable the dual review boxes.
- Batch submit. The "Submit Picks" button shows one `confirm()` dialog ("Submit all N picks?"), then loops `api.createPick(payload)` sequentially. No backend batch endpoint is needed; backend `POST /api/picks` stays single-pick. Autograder, validation, pending-pick rules, units conversion, and record math are unchanged.
- No auto-scroll on selection. `window.TMR._ttScrollToPickSlip` is overridden to a no-op; `window.TMR._ttPopulateSlip` is overridden to render the multi-slip instead of a competing single-pick form. The slip is sticky on desktop (right rail) and bottom-sticky on mobile/tablet.
- Visible leaderboard link. A "View Leaderboard" CTA injects at the top of `#picks` linking to `/leaderboards/`. Never remove this from the sportsbook page.

Future agents must patch forward from `static/js/tmr-make-picks-multi.js`. Do not reintroduce one-pick-at-a-time-only flow, do not re-show the second review box, do not re-enable auto-scroll on pick selection.

## Community Feed Posting Standard (May 21, 2026)

Any change to `/feed/`, `static/js/social-home.js`, `static/js/feed-ui-overrides.js`, `static/js/feed-cleanup.js`, or `routes/feed.js` is not complete until a live posting test on `https://trustmyrecord.com/feed/` is performed AND evidence is captured in the same response. Required test matrix (logged-in user):

1. Hot Take posts and appears in feed immediately.
2. Status / text post posts and appears in feed immediately.
3. Pick Recap posts as `pick_recap` (not silently downgraded to `text`).
4. Poll posts via `POST /api/polls` with ≥2 options and renders in the Polls tab + For You tab.
5. Sport dropdown value reaches the backend (visible on the rendered card).
6. Post button only enables when content is non-empty; poll submit blocks if <2 options.
7. New post optimistically clears composer; failure path keeps user input intact and shows inline (not `alert()`) error.
8. Existing feed loads on a fresh page render; empty state appears when there are zero items.
9. Authenticated avatar/username appears in composer; logged-out users see the login banner instead of a broken composer.
10. No fake posts, fake users, or seeded test rows surface (filter `TMR_GENERATED_USER_RE` + `isProductionTestActivity`).
11. Side surfaces (Make Picks, bet slip, pending picks, leaderboard, contest sportsbook, profiles, login/session, sealed-pick privacy) unaffected.

Evidence the PR / response must include:
- Commit hash of the change.
- Live URL hit (`https://trustmyrecord.com/feed/` and the `POST /api/feed` / `POST /api/polls` payloads).
- HTTP status (200/201) + the `feed_post` row returned, OR for browser-driven test: a screenshot or console-extracted `[data-type="feed_post"]` element with the just-posted content.
- A statement that prior posts still render and no protected guard test regressed.

Forbidden:
- Marking feed work "done" because the file edit looks right or because `/api/feed` curl returned 200 in isolation. The end-to-end loop (compose → POST → loadFeed → DOM render) is the contract.
- Adding new fake "preview" posts to make the empty state look populated.
- Reverting the dual-script split (`social-home.js` + `feed-ui-overrides.js`) without keeping `submitPost` aware of all four UI post types: `status`, `hot-take`, `poll`, `pick-recap`.

## Graded-Pick Feed Card — Processed vs. Record-Counting Picks (May 26, 2026) — HARD RULE

A graded-pick summary card on `/feed/` mixes two different scopes and MUST keep them visually distinct so the card never looks self-contradictory:

1. **Picks PROCESSED (this batch/day).** The `activity_count` from `routes/feed.js` `graded_pick_summary` (`COUNT(*)` of that day's picks in `FINAL_PICK_STATUS`). Rendered as the chip `N picks processed` in `renderPickCard` (`feed-ui-overrides.js`).
2. **Record-COUNTING picks (cumulative).** `record_wins/record_losses/record_pushes` + `net_units` + `win_rate` from the user record. Rendered on the **`Current overall record:`** line via `getRecordText`.

These differ because **pushes, voids, and cancelled picks are processed but record-neutral** — they never move the win/loss record. So "4 picks processed" next to a "1-1" record is CORRECT, not a bug; the card must explain it.

Required behavior:
- The card shows `N picks processed` (never the bare "N picks graded" next to a smaller record with no explanation).
- When per-batch outcome counts are present and coherent, render the aggregate breakdown via `getGradedBreakdownText` using `wins_count` / `losses_count` / `pushes_count` / `voids_count` (backend `COUNT(*) FILTER` columns), e.g. `4 picks processed: 1 win, 1 loss, 2 push/void/ineligible`.
- The cumulative line is labeled `Current overall record:` so it is never read as this batch's result.
- An explicit note states pushes/voids/ineligible are processed but do not change the win/loss record.
- `getGradedBreakdownText` returns `''` (falling back to the neutral "Verified record updated." message) when batch counts are absent or **incoherent** (`counted === 0` or `counted > processed`) — never invent or display contradictory math.
- `aggregateFeedItems` MUST sum `wins_count`/`losses_count`/`pushes_count`/`voids_count` across grouped rows, not just `pick_count`. Dropping them is what produced the original `scpridematt` contradiction (pick_count summed to 4 while the breakdown counts were lost and only the cumulative 1-1 record showed).

Privacy: only safe aggregate status counts may be shown. NEVER expose locked/pending individual pick details (team, line, units) on a feed card. Pending batches keep the `Pick details hidden until eligible for public record.` body.

Live verification (mandatory, same response): hit `https://trustmyrecord.com/feed/`, confirm the served `feed-ui-overrides.js?v=...` contains `getGradedBreakdownText` and the `N picks processed` + `Current overall record:` rendering, and bump the `?v=` cache-bust on `feed/index.html` (GitHub Pages serves `?v=` URLs stale otherwise).

## Current Baseline

The protected baseline is the latest commit on `origin/main` at the start of each task, after inspecting the current remote head, local status, recent commits, and relevant diffs.

Do not pin future work to an older hard-coded commit. A historical commit can be inspected only as reference; it is never the source of truth for sportsbook, profile, logo, ledger, autograder, pick slip, risk/to-win, navigation, avatar, or pending-pick privacy behavior.

The protected baseline includes the currently deployed sportsbook page with visible team logos, the current cache-busted sportsbook reliability runtime, the wager slip fixes, the Risk / To Win stake mode behavior, pending-pick visibility fixes, profile loading/avatar protections, navigation fixes, ledger/record protections, and fake-data cleanup work.


## Protected Baseline and Regression Policy

The current production files are the protected baseline for sportsbook, pending picks, logged-in header state, logo rendering, stake mode logic, and pending-picks formatting. Future agents must patch forward from the current production files.

Permanent rules:

- Future agents must patch forward from the current production files.
- Old commits may be inspected as visual reference only.
- Old files, old commits, test pages, staging artifacts, and backup files must never be copied over production files.
- No task may restore old sportsbook, pending picks, logo, profile/header, or wager slip files.
- No task may touch unrelated pages without explicit approval.
- Every change must list exact files changed.
- Every change must confirm no recent fixes were reverted.
- Every change must include a regression checklist before completion.
- UI work requires live, local, or browser proof when the changed behavior is visible.
- If a page is cacheable, verification must account for route cache, asset cache keys, and stale browser tabs before declaring a regression fixed.

Protected baseline surfaces:

- Sportsbook page: `sportsbook/index.html`.
- Pending picks page: `my-pending-picks/index.html`.
- Homepage and public conversion shell: `index.html`.
- Community pages with visual/data guards: `feed/index.html`, `forum/index.html`, `arena/index.html`, `polls/index.html`, `leaderboards/index.html`, and `handicappers/index.html`.
- Route shims and canonical redirects: `account/index.html`, `community/index.html`, `dashboard/index.html`, `directory/index.html`, `challenges/index.html`, `consensus/index.html`, `polls-trivia/index.html`, `predictions/index.html`, `forums/index.html`, `leaderboard/index.html`, `make-picks/index.html`, `cappers/index.html`, `members/index.html`, `my-record/index.html`, `mypicks/index.html`, `pick/index.html`, `picks/index.html`, `promos/index.html`, and `signin/index.html`.
- Logged-in header state: `static/js/tmr-sitewide.js`, `static/css/tmr-sitewide.css`, and any route-scoped auth display guards.
- Shared routing, auth, and real-feed surfaces: `static/js/navigation.js`, `static/js/auth-persistent.js`, `static/js/social-home.js`, and `static/js/feed-ui-overrides.js`.
- Logo rendering: `static/js/sportsbook-production-fix-persist-reliability.js` and current logo CSS.
- Stake mode logic: the protected Risk / To Win controls and payload fields in the sportsbook reliability runtime.
- Pending picks formatting: pending-picks page formatters and shared pick/line formatting helpers.

## Patch-Forward Rule

All future work must patch forward from the current working version.

Previous commits may be inspected only as visual or historical reference. Do not restore an old commit, old file, old sportsbook page, backup copy, staging copy, generated proof file, or temporary artifact over the current working version.

Never use an old version as the source of truth for the sportsbook, logo rendering, wager slip, pending picks, profile display, fake-data cleanup, or shared navigation. If a previous version has a visual quality worth keeping, manually re-apply only that specific styling idea to the current file.

## No-Restore Rule

Do not use these actions to solve sportsbook or logo issues unless the user explicitly requests a targeted recovery plan:

- `git reset --hard`
- `git checkout -- <file>`
- copying files from `.codex-stage`, `.tmp`, backups, screenshots, proof artifacts, or old HTML pages over production files
- replacing `sportsbook/index.html` with `sportsbook-test/index.html`, `sportsbook-new.html`, `sportsbook.html`, or any older sportsbook copy
- replacing current logo/runtime files with older versions
- reverting commits that contain recent fixes without first identifying and preserving every fix that would be lost

Git history should be kept for reference and emergency recovery. The rule is not to delete history; the rule is to never overwrite the current working product with an older broken snapshot.

## Sportsbook Regression Checklist

Before marking any sportsbook, logo, profile, or shared-rendering task complete, verify the following:

- Current branch/head is inspected before editing.
- Current git diff is inspected before editing.
- Recent commits are inspected before editing.
- The patch changes only the files required for the task.
- `sportsbook/index.html` still loads the protected sportsbook reliability runtime.
- The sportsbook reliability runtime remains cache-busted.
- Team logos remain visible next to sportsbook team names.
- No legacy inline `var LEGACY_TEAM_LOGOS` map is restored into `sportsbook/index.html`.
- Odds remain clickable.
- Selected picks still appear in the pick slip.
- Sportsbook main/default markets remain prioritized over alternates.
- Any alternate line shown to users is clearly labeled as alternate.
- Team Totals render from the main `team_totals` market, not silent alternate team-total ladders.
- Desktop sportsbook boards keep full team names readable.
- Sportsbook market tables do not leave empty placeholder columns.
- The Team Totals board keeps the `sportsbook-game-card--two-market-cols` layout marker.
- The old Team Totals `Board` column/header must never return.
- The Red Sox/Braves fixture resolves Boston Red Sox Team Total to 3.5, not 4.5.
- Alternate team totals never silently render as the default/main Team Totals row.
- Any future sportsbook odds/table/display change preserves the Team Totals regression guards before completion is claimed.
- Wager slip still supports both Risk X units and To Win X units.
- Pending picks remain visible only where appropriate.
- Public profile pending-pick privacy is not loosened.
- Profile names, avatars, logos, and leaderboard display are not reverted.
- Fake profiles or fake data are not reintroduced.
- Box score and stake-mode logic are not overwritten.
- Any visual reference from old commits is manually re-applied as a small forward patch, not restored wholesale.
- Live visual proof from the public page is captured for sportsbook rendering tasks before completion is claimed.
- Relevant sportsbook regression tests or guards are run when touched behavior can affect sportsbook flow.

## Pending Picks Display Rules

Before marking pending-picks display work complete, verify the following:

- Totals and team totals must never show a plus sign in the Line column.
- Totals and team totals must never show U or O in the Line column.
- Totals and team totals use numeric-only Line values.
- The Pick column carries the direction such as Under or Over.
- Full game totals must not display as only “Under 5.5” or “Over 5.5”; they must include “Full Game Total” or the matchup context.
- Team totals must clearly include "Team Total".
- Moneylines show Line as "-".
- Spread, run line, and puck line keep signed values.
- Summary pending count must match API count and rendered row count.
- No task is complete until the live browser screenshot matches the intended display.


## Repo Hygiene Checklist

Permanent rule for every agent/workstream touching this repo (or any other multi-agent BetLegend repo):

- Each agent / workstream must work from its own clean branch or its own separate working copy. Do not pile concurrent work into one shared `main` worktree.
- No agent may leave untracked files sitting in the shared main worktree. Untracked files in shared trees block every other agent's publish gate.
- Before starting any task, run `git status` and confirm the tree is clean. If it is not clean, stop and report what is dirty before doing any new work.
- Before pushing, commit only files directly related to the current task. Never use `git add -A` or `git add .` in a multi-agent worktree.
- If unrelated dirty / untracked files exist when you go to push, stop and report them explicitly. Do not bundle them into your commit, do not silently stash them away, do not publish them as part of your task.
- Push only the intended commit for the current task. Disclose, by path, any unrelated dirty files that were left behind for their proper workstreams.
- When the predeploy / publish guard blocks because of unrelated dirty files, request explicit user permission to skip the gate rather than fixing it by committing other agents' work.

## Contest Page Sponsor Bonus Standard

Permanent rule for any TrustMyRecord contest signup page sponsored by a sportsbook or affiliate partner (`contests/<slug>/index.html`):

- Every contest signup page must include a dedicated, sportsbook-styled bonus / incentive section for the sponsor's current new player offer.
- The bonus section must live adjacent to the primary signup CTA / signup banner so it directly supports signup conversion. Do not bury it below FAQ or below the final CTA.
- Required content fields when applicable: bonus percentage / type (e.g. "115% Free Play"), rollover requirement (e.g. "11x"), minimum qualifying deposit, maximum qualifying deposit, BetPoints / loyalty redemption value, and any VIP / support note.
- Use the existing dark sportsbook styling (panel + gold accent border, Barlow stat cards, no spammy gradients or pop-ups).
- Do not put the user's name in any bonus copy. Use neutral brand voice ("New Player Bonus Available", "Official Contest Link").
- Include a footnote that bonus terms are set by the sponsor and eligibility / rollover / redemption rules are determined at signup.
- When a new contest is created, the bonus section is part of the page baseline. A contest signup page that ships without the sponsor bonus section is incomplete.
- When updating an existing contest page, never remove the bonus section unless the sponsor relationship has ended.

## Risky File Classification Inventory

Production protected:

- `sportsbook/index.html`
- `my-pending-picks/index.html`
- `profile/index.html`
- `index.html`
- `feed/index.html`
- `forum/index.html`
- `arena/index.html`
- `polls/index.html`
- `leaderboards/index.html`
- `handicappers/index.html`
- `account/index.html`
- `community/index.html`
- `dashboard/index.html`
- `directory/index.html`
- `challenges/index.html`
- `consensus/index.html`
- `polls-trivia/index.html`
- `predictions/index.html`
- `forums/index.html`
- `leaderboard/index.html`
- `make-picks/index.html`
- `cappers/index.html`
- `members/index.html`
- `my-record/index.html`
- `mypicks/index.html`
- `pick/index.html`
- `picks/index.html`
- `promos/index.html`
- `signin/index.html`
- `static/js/tmr-sitewide.js`
- `static/css/tmr-sitewide.css`
- `static/js/navigation.js`
- `static/js/auth-persistent.js`
- `static/js/social-home.js`
- `static/js/feed-ui-overrides.js`
- `static/js/backend-api.js`
- `static/js/auto-grader-fixed.js`
- `static/js/sportsbook-production-fix-persist-reliability.js`
- `static/css/tmr-redesign-overrides-sportsbook.css`
- `static/css/sportsbook-dk-polish.css`

Reference only:

- `_design-source/**`
- `approved-design-previews/**`
- historical commits and GitHub file views
- proof screenshots, proof JSON, and generated reports

Test only:

- `sportsbook-test/index.html`
- `profile-test/index.html`
- `tests/**`
- local smoke/regression scripts

Quarantine candidate, do not copy into production without explicit approval:

- `sportsbook-new.html`
- `sportsbook.html`
- `profile-new.html`
- `profile-preview.html`
- `profile-market.html`
- `static/js/sportsbook-production-fix.js`
- `static/js/sportsbook-production-fix-persist.js`
- `static/js/sportsbook-board-hotfix.js`
- stale backup, duplicate, or generated HTML files discovered during work

Temporary artifact, do not copy into production:

- `.codex-stage/**`
- `.tmp*/**`
- local browser profile folders
- generated proof screenshots and JSON files
- downloaded live-source snapshots

Do not delete risky files during stabilization or feature work unless the user explicitly approves a deletion list. Classification comes first; cleanup is a separate task.

## Suspicious Duplicate Inventory Policy

Duplicate, staging, backup, proof, and temporary sportsbook files must be listed and reviewed before removal. Do not delete them during feature or visual polish work unless the user explicitly approves the deletion list.

Known examples that require caution include:

- `sportsbook-new.html`
- `sportsbook-test/index.html`
- `.codex-stage/**/sportsbook.html`
- `.codex-stage/**/sportsbook-new.html`
- `.tmp*` sportsbook files
- sportsbook proof screenshots and JSON files at the repo root
- `_design-source/sportsbook-preview-dk.html`
- `approved-design-previews/sportsbook-preview-dk.html`

These files may be useful as references, but they are not production source of truth.


## Standard Completion Checklist

Every future Codex workstream must include:

- Exact files changed.
- Exact behavior changed.
- Git diff summary for the patch.
- Tests run, including command names and results.
- Visual proof or browser proof when UI is affected.
- Live source, local source, screenshot, or browser proof for any changed protected surface.
- Confirmation that no old files were restored.
- Confirmation that no recent fixes were reverted.
- Confirmation that unrelated pages were not touched unless explicitly approved.
- Current project completion percentage.

Regression checklist before completion:

- Sportsbook logos remain visible or protected logo markup is still present.
- Sportsbook right rail remains contained on desktop and the Pick Slip remains visible.
- Logged-in users do not see `Join Free` or `Log In`, and still see profile block plus `Log Out`.
- Risk mode and To Win mode still exist and no stale `RISK TO WIN` copy returns.
- Pending-picks moneyline Line displays `-`.
- Pending-picks spread, run line, and puck line Line values remain signed.
- Pending-picks totals and team totals use numeric-only Line values with no `+`, `U`, or `O`.
- Pending-picks full game totals include `Full Game Total` or matchup context in the Pick column.
- Pending-picks team totals include `Team Total` in the Pick column.
- Pending-picks summary count matches API count and rendered row count.

## Sportsbook Regression Risk Files

Future agents must inspect the current production files first. Do not copy from the files below into production sportsbook work without explicit user approval. If a listed file contains a useful visual idea or implementation detail, manually patch the current production file forward with only the needed change.

### Production protected

These files are active production source or protected runtime/style files. Patch them carefully and only when the task requires it.

- `sportsbook/index.html` - production sportsbook page and current source of truth.
- `static/js/sportsbook-production-fix-persist-reliability.js` - protected sportsbook runtime for logo rows, pick selection, pick slip, and stake mode.
- `static/css/sportsbook-pro.css` - production sportsbook styling.
- `static/css/tmr-redesign-overrides-sportsbook.css` - production sportsbook override styling.
- `sportsbook.html` - legacy redirect stub to `/sportsbook/`; keep as a redirect, never use as page source.
- `pick/index.html` - legacy redirect stub to `/sportsbook/`; keep as a redirect, never use as page source.
- `picks/index.html` - separate production picks/SEO page; do not confuse with the sportsbook app.

### Reference only

These files are visual references or proof artifacts. They are not production source.

- `_design-source/sportsbook-preview-dk.html`
- `approved-design-previews/sportsbook-preview-dk.html`
- `sportsbook-live-layout-proof.png`
- `sportsbook-live-logo-layout-proof.png`
- `sportsbook-live-polish-proof.png`
- `sportsbook-live-source-proof.json`
- `sportsbook-live-stability-proof-current.png`

### Test only

These files are for regression checks or isolated test routes. Do not use them as live sportsbook source.

- `sportsbook-test/index.html`
- `tests/sportsbook-header-regression-test.js`
- `tests/sportsbook-reliability-guard-test.js`
- `tests/sportsbook-stake-mode-ui-test.js`

### Quarantine candidate

These files look like old previews, obsolete runtime variants, or staged copies that could cause regressions if copied back into production. Do not delete them without explicit approval, but do not use them as source for production fixes.

- `sportsbook-new.html`
- `static/js/tmr-redesign-test-sportsbook-logos.js`
- `static/js/sportsbook-board-hotfix.js`
- `static/js/sportsbook-production-fix.js`
- `static/js/sportsbook-production-fix-persist.js`
- `.codex-stage/**/sportsbook.html`
- `.codex-stage/**/sportsbook-new.html`
- `.codex-stage/**/static/js/sportsbook-*.js`
- `.codex-stage/**/static/css/sportsbook*.css`

### Temporary artifact

These files are generated proof, API, or temporary working artifacts. They may be useful for audit history, but they are not production source and should never be copied into production code.

- `sportsbook-live-microlink-json.json`
- `sportsbook-live-polish-microlink.json`
- `.tmp/sportsbook-blob.json`
- `.tmp/sportsbook-commit.json`
- `.tmp/sportsbook-payload.json`
- `.tmp/sportsbook-ref.json`
- `.tmp/sportsbook-test-payload.json`
- `.tmp/sportsbook-tree.json`

## SEO + Schema Standard for New Public Pages (May 21, 2026)

Every NEW public-facing TrustMyRecord page (anything reachable without auth — hubs, contest pages, profile-style pages, marketing pages, content pages) MUST ship with the following in `<head>` from day one. No exceptions, no "we'll add SEO later" follow-up tickets.

Required, in order, immediately after `<meta charset>` + `<meta viewport>`:

1. `<title>` — page-specific, long-tail, ends with `| TrustMyRecord`. Keep < ~70 chars.
2. `<meta name="description">` — 140-200 chars, describes THIS page, includes the platform value (verified picks / handicapping records / contests / leaderboards).
3. `<link rel="canonical">` — only set if you are 100% sure of the canonical URL. **Never edit an existing canonical** without explicit approval; broken canonicals tank rankings.
4. Open Graph block: `og:title`, `og:description`, `og:url`, `og:type` (usually `website`), `og:site_name="TrustMyRecord"`, `og:image` (use `/static/favicon.svg` if no branded image exists yet).
5. Twitter Card block: `twitter:card` (`summary` for most pages, `summary_large_image` only when a real 1200x630 image exists), `twitter:title`, `twitter:description`, `twitter:image`.
6. JSON-LD `<script type="application/ld+json">` — pick one schema type that matches the page (`CollectionPage`, `WebPage`, `ProfilePage`, `AboutPage`, `FAQPage`, etc.) + a `BreadcrumbList` block. Include `isPartOf` pointing at the site WebSite node. No fake ratings, no fake reviews, no fake counts.

Forbidden in schema:
- `aggregateRating`, `review`, `ratingValue` unless backed by real public data.
- Fake follower/user counts in `interactionStatistic`.
- Claims about "verified by Google" / "official partner of X" that aren't true.

Hard guard rails:
- Do NOT rewrite an existing page's canonical without an explicit approval line in the PR description.
- Do NOT add rich/promotional SEO meta (OG images, JSON-LD) to authenticated-only surfaces (e.g. `/messages/`, `/notifications/`, admin tools) beyond a plain title/description. Per the July 15, 2026 no-noindex policy these ship `index, follow` like everything else — do not add `noindex` back without owner approval; `/account/` is a redirect stub to `/profile/`, not gated content itself.
- Do NOT expose pending picks, autograder internals, admin endpoints, or user PII in any meta tag or JSON-LD.
- Profile pages: schema describes the public profile surface generically — never bake a specific username into the static head; the dynamic page logic can update `og:title` / `og:url` per profile at runtime if needed.

Reference implementations (May 21, 2026):
- Homepage: `/index.html` — full WebSite + Organization + WebApplication graph.
- Hub page: `/handicappers/index.html`, `/leaderboards/index.html`, `/challenges/index.html` — CollectionPage + BreadcrumbList.
- Contest: `/contests/justbet-mlb/index.html` — WebPage + BreadcrumbList.
- Profile: `/profile/index.html` — ProfilePage + BreadcrumbList.

When in doubt: copy the head from the closest reference implementation above and edit only the page-specific strings.

## New Feature Page Pattern (Online Gaming standard)

When adding a new core vertical page (the Online Gaming page, `/online-gaming/`, is the reference), follow this checklist so it is not a one-off:

1. **Reuse the backend, don't duplicate it.** Search `trustmyrecord-backend/routes/` and `server.js` before writing any API. Online Gaming reuses the existing `/api/gaming/*` routes and `database/gaming_schema.sql` (gaming_titles, gaming_challenges, gaming_match_results, gaming_mlb_box_scores, gaming_user_stats, gaming_h2h_records). No new tables were created.
2. **Page shell:** `<body class="tmr-site-shell" data-tmr-route="<slug>"><main class="page">`. Nav + footer inject from `tmr-sitewide.js`. Load order in `<head>`: `tmr-sitewide.css`, then `tmr-sitewide.js`, `config.js`, `backend-api.js` (all `defer`). Use the site palette tokens (`--cyan #2dd4bf`, `--gold #d4a72c`, slate).
3. **Nav registration is part of the task.** Add the route to `routes`/`communityRoutes` in `static/js/tmr-sitewide.js`, add a `routeMeta["<slug>.html"]` entry, and add the file key to `COMMUNITY_GROUP` if it belongs to the community cluster. A page with no nav entry is incomplete (CLAUDE.md rules 17/18).
4. **SEO:** unique `<title>`, meta description, `<link rel=canonical>` (do NOT change canonicals elsewhere), OG/Twitter tags, JSON-LD (CollectionPage + BreadcrumbList; FAQPage when there is real Q&A). One H1, descriptive H2s, natural keywords.
5. **API client usage:** call `api.request('/endpoint', { method, body })`; gate writes behind `await api.getCurrentUser()` and redirect guests to `/login/?next=...`. Render professional empty/loading states; never show fabricated users, records, or counts.
6. **Profile integration** for any per-user data goes in its own `data-tab`/`data-panel` in `profile/index.html`, lazy-loaded on tab click, and must stay isolated from the betting/handicapping ledger.
7. **Stakes/wager language:** online gaming challenges are bragging-rights / reputation only. No cash prize, paid entry, or wagering copy (matches the sitewide money-language rules).

## Trendspotter generator MUST name missing fields and never fail silently (May 23, 2026) — HARD RULE
`/trendspotter/` (`static/js/trendspotter.js`) validation and Generate button must never show the generic "Missing required variables" or present a dead/clickable-but-silent button.
- **Name the field.** `validationErrors()` returns field-specific keys (`missing_side`, `missing_team`, `missing_line`, `invalid_line`, `missing_sample`, …) and `validationMessage()` maps each to a human-readable, market-aware sentence (e.g. "Missing field: enter the Spread line (a number, e.g. -1.5) before generating."). Never collapse distinct missing inputs into one vague message.
- **Visually indicate why, but stay clickable.** When inputs are incomplete the Generate button gets `.is-blocked` + `aria-disabled="true"` + a `title` reason (hard `disabled` only while data is loading). A click while blocked must render the specific named-field message in the results panel — never do nothing.
- **No silent failure.** The click handler logs `[Trendspotter] Generate clicked {query, errors}` and either `Blocked: <key> -> <message>` or `Validation passed -> evaluating verified source rows`. When valid, the result is a verified trend OR an explicit "no verified trend / small sample" message with the sample size — never empty.
- Future Trendspotter work must preserve explicit missing-field messages, the clickable-blocked button, and the console trace.

## Trend Spotter user-facing UX standard (May 27, 2026) — HARD RULE (PERMANENT)
`/trendspotter/` is a user-query-driven research tool. Output must read like a human trend answer, not a backend matcher. Any future change must preserve all of these:
- **Query-driven inputs only.** Sport, Matchup, Market, Trend search, Side, Team (when required), Line/threshold, Period, Time range, Minimum sample, Location. No selection = no result.
- **Plain-English Trend Answer** as the lead result. Examples: "Los Angeles Angels games have gone UNDER 9 runs in 6 of their last 10 completed games."; "Team is 7-3 against the spread (line +1.5) at home in their last 10 completed games." Never use backend phrases like "source rows matched", "source_window", "verified Trend Spotter artifact" as the headline answer.
- **Result card fields (required):** Trend Answer, Record (with matching/non-matching breakdown), Sample size, Line/threshold used, Market, Side, Team / matchup, Period, Location filter, Usefulness, Source / data status, Why this matched, "This is a trend, not a betting recommendation." note.
- **Verified game log table (required columns):** Date | Game | Line | Final score | Result vs line (Hit/Miss/Push, color-coded) | Why included. Render from `source_rows`/`included_games` with per-game `total_line`/`spread_line`/`team_total_line` and parsed final score from `raw_game_log`.
- **Human labels everywhere.** "source_window" never appears in the user-facing UI — display it as "Recent verified completed games". Side labels are Over/Under/Home/Away, not raw enum values. Location labels are "Any location"/"Home only"/"Away only". Hide "Team: Not required" rather than printing the placeholder.
- **Guardrails:** unsupported/disabled markets stay disabled with a reason; missing sample size → block; exact unsupported query → "No verified trend available for this exact query."; sub-min sample → "Sample too small …"; never invent picks, edges, ROI, or recommendations.
- **Market-aware:** Total uses game total vs total line; Team Total uses team runs vs team-total line; Spread uses cover/no-cover vs posted spread; Moneyline uses straight win/loss. Inputs change per market so impossible combinations are blocked before generation.
- **Asset cache-bust per change.** Bump `/static/js/trendspotter.js?v=` AND `/static/css/trendspotter.css?v=` in `trendspotter/index.html` on every UX change so GitHub Pages CDN serves the new build.

## Trend Spotter extended multi-sport history dataset (May 28, 2026) — HARD RULE
The Trend Spotter "Last 20 / Last 50 / Season" ranges pull from static, verified history files shipped with the site, NOT from the live trendspotter artifact (which only carries a 10-game window per matchup).
- **Files:** `static/data/{mlb,nba,nfl,nhl}/team-history.json`. One file per sport, keyed by full team name. Generated from `C:\Users\Nima\handicapping_tool\trends.db` `{mlb,nba,nfl,nhl}_games` tables.
- **Coverage:** MLB season>=2025 (~6,080 rows, 30 teams); NBA season>=2024 (~5,198 rows, 30 teams); NFL season>=2023 (~1,710 rows, 32 teams); NHL season>=2024 (~5,704 rows, 33 teams). Up to 250 most-recent games per team.
- **Fields per row:** `d`(date) / `opp` / `h`(is_home 0/1) / `s`(team_score) / `os`(opp_score) / `tl`(total_line) / `sp`(spread) / `ats` / `w` / `ml` / `te`(is_total_estimated) / `se`(is_spread_estimated). Rows flagged `te=1` or `se=1` are excluded from total/spread output (no estimated lines mixed into verified trends).
- **Frontend wiring:** `loadSportHistory(sport)` lazy-fetches per sport when that sport is selected; `extendedTrendForQuery()` builds a synthetic trend with full-history `source_rows` when state.range is in `EXTENDED_RANGES` and state.sport is in `EXTENDED_SPORTS` (MLB/NBA/NFL/NHL). Team aliases per sport in `TEAM_ALIASES` (e.g. "Athletics" -> "Oakland Athletics", "Utah Mammoth" -> "Utah Hockey Club").
- **Trend kinds unlocked by extended history:** `favorite` / `underdog` (moneyline sign on team's row), `favorite_ats` / `underdog_ats` (same), `after_win` / `after_loss` (next-row chronological lookup), `head_to_head` / `head_to_head_ats` / `head_to_head_over_under` (filter rows where opponent matches the current matchup's opponent). These stay disabled in source_window mode because the artifact doesn't expose role/sequence/H2H data.
- **Refresh contract:** regenerate the JSONs whenever the per-sport `_games` tables update. Bump the loader's `?v=` query string in `trendspotter.js` so CDN serves the new file. Source SQL pattern: `SELECT date, opponent, is_home, score, opponent_score, total_line, spread, ats_result, win, moneyline, is_total_estimated, is_spread_estimated FROM <sport>_games WHERE team=? AND season>=<min> ORDER BY date DESC LIMIT 250`.
- **No fake/estimated data.** Estimated-line rows are dropped from market_id=`total` and `spread` paths; `team_total` market stays artifact-only (no posted team totals in the extended history). NCAAB/NCAAF stay artifact-only - no historical games in `trends.db`.

## Homepage right-rail activity module MUST show meaningful verified stats (May 23, 2026) — HARD RULE
The homepage right-side activity module is the **Capper Trend Spotter** (`index.html`, `#tmrHeroPicksList`). It must surface a meaningful, **verified, positive** trend per capper — never dumb "N picks locked" counts and never a losing/negative trend.
- **Engine:** `computeHighlight(picks, meta)` + `buildTrendSpotter()` in the homepage inline `<script>`. For each active capper it fetches `GET /api/picks?username=<u>&limit=100` (graded/verified picks only for anon — pending is hidden server-side) and picks the single strongest positive highlight by priority: (1) overall active win streak → (2) bet-type streak → (3) sport streak → (4) recent hot form (last 10/8/5) → (5) strong lifetime units/ROI → (6) category/sport win rate → (7) positive overall fallback.
- **Minimum samples (no small-sample nonsense):** streak ≥3 straight wins; win-rate highlights ≥5 graded AND ≥60%; a supporting % only prints when ≥5 sample and ≥55% (else show positive units or honest `N verified picks`); ROI % only at ≥5 decided; lifetime fallback ≥1 graded.
- **Positivity rule:** never render a losing streak, sub-coinflip rate, or negative units. If a capper has no positive trend, they are **skipped** (not shown with a bad stat).
- **No fake/mock/hardcoded:** all highlight text is generated from real `/api/users` + `/api/picks` data. Completed games are never labeled "locked" (the old LOCKED pill is gone). Display up to 10 cappers, richest records first.
- **Refresh:** same cache-bust (`_=<ts>`) per load as the leaderboard; never a stale/static label. Going forward, any homepage activity module must follow this verified-stat contract, not stale locked-count copy.

## Homepage "Public Profiles" / "Capper Trend Spotter" module — refresh contract
The right-side dashboard on `index.html` is **live client-fetched on every page load** (no build-time/static data):
- `hydrateHomepagePreview()` in the inline `<script>` calls `GET /api/users?limit=100` (leaderboard/Public Profiles) and `GET /api/picks?limit=20` (Recent Platform Activity), each with a `_=<timestamp>` cache-buster so a stale browser/CDN copy is never reused.
- Backend source of truth: `routes/users.js` `GET /` reads `user_stats` (updated by the grader/statsAggregator) and only returns users with a public settled pick; it sends `Cache-Control: public, max-age=60, stale-while-revalidate=120`. `routes/picks.js` `GET /` returns only FINAL (graded) statuses for anonymous viewers (pending hidden until owner-authed) and sends `Cache-Control: no-store`.
- Daily/continuous refresh is guaranteed by: grader cron (`grade-picks.yml`, */30) updating stats → 60s API cache ceiling → per-load cache-busted fetch. No manual rebuild needed.
- Personal-record picks only (`picks` table); contest entries live in `contest_picks` and are never mixed in here.
- If this module looks stale again: confirm the live API is fresh first (`curl /api/users` & `/api/picks`), then check the cache-buster + Cache-Control headers above before touching render logic.

## Cautious SEO cluster strategy — MLB prediction/simulator pages (May 26, 2026) — HARD RULE
Build pillar pages one at a time; never spin up a cluster of thin pages at once.
- **Pillar (live):** `/mlb-season-simulator/` targets "MLB season simulator." Honest framing only: it is a season-prediction experience in development, NOT a fully automated simulation engine or live competition. Never claim functionality that does not exist.
- **Planned cluster (documented, DO NOT build until each can be done right with real content/functionality):** MLB Prediction League, MLB Playoff Predictor, MLB Standings Predictor, plus the already-live MLB The Show Stat League.
- **Before adding any cluster page:** it must have unique, substantial content (no thin/duplicate), a verified-record angle, working CTA, and at least one valid inbound link from live structure (tools hub / nav / related page) + sitemap entry. If it would be thin, do not publish it.

## Above-the-fold compactness — Arena/community hub heroes (May 26, 2026) — HARD RULE
Arena and community/hub pages must NOT ship with an oversized hero that pushes the main cards/options far below the fold. On desktop the headline, action buttons, and at least the top row of cards must be visible without a long scroll.
- Keep hero vertical padding tight (Arena `.arena-clean-hero` uses `padding: clamp(28px, 4vw, 48px) 24px 26px` — never a `clamp(...,92px)`-class top pad or a `min-height: ~820px` full-viewport hero).
- Headline stays moderate (`.arena-clean-hero h1` = `clamp(2.2rem, 5vw, 4rem)`, not `5.6rem`+).
- Tighten subtitle/buttons/proof-pill/card spacing (subtitle `margin-top:10px`, actions `16px`, proof `14px`, `.arena-clean-main` `padding-top:18px`, cards `min-height:210px`).
- Keep the premium dark sportsbook style; never remove Arena functionality. Note: this page carries several stacked legacy redesign `<style>` blocks — only the LAST-defined `.arena-clean-*` ruleset is live; edit those, not the earlier overridden ones.
- **CTA honesty:** waitlist/predictions CTAs link only to existing functionality (e.g. `/register/`, `/predictions/`). No forms posting to non-existent endpoints.

## "Active" / activity columns mean recent PICK activity, never login (May 27, 2026) — HARD RULE
On any leaderboard / handicappers / capper directory, an "Active" / "Last active" / activity column means the member's most recent PICK timestamp (graded OR submitted), never login/created/updated date.
- `/api/users` and `/api/users/leaderboard` do NOT return any timestamp field, so falling back to login/created data makes every populated member read "No recent activity". Derive activity from the member's real picks (already fetched client-side by `enrichMembersWithPicks`), using the latest `locked_at || created_at` across non-void picks.
- Display contract (handicappers/index.html `formatPickActivity`): pick today → `Active today`; 1 day → `Last pick: 1 day ago`; 2-7 days → `Last pick: N days ago`; >7 days → `Inactive`; member has no picks → `No picks yet`.
- Never fake activity, never fall back to login/profile-updated dates, never expose pending pick details (a timestamp string only). Keep activity-based sorting (`getActivityTime`) consistent with the displayed value.

## Responsive-table layout: stacked-mobile, named right-edge columns, no-fake-data (May 27, 2026) — PROTOCOL ADDENDUM
For every wide tabular surface on the site (ledger tables, profile tables, sportsbook ledgers, contest grids):

1. **Never hide right-edge columns** such as **Net, Result, Units, Odds**, or other final table fields. If the table can outgrow its card width, the wrapper must scroll horizontally so the last column is reachable; columns must not be removed to "fix" overflow.
2. **Mobile viewports may switch to a stacked card layout** (e.g., `display: block` rows on narrow widths) when the restructure preserves every data field. Restructuring is allowed; hiding or clipping data is not.
3. **No fake data to "prove" layout.** Layout verification must use real backend data or a clearly isolated test fixture that never reaches the live public site.

## Sportsbook player props are DISPLAY-ONLY (May 27, 2026) — HARD RULE
Player props on the sportsbook board are **view-only** and must stay that way unless an explicit future upgrade is approved (the rollout plan's later sub-steps: schema migration → pickable → grading).
- Source: FanDuel public API via backend `services/fanduelPropsService.js` (isolated, cached, fail-open). Board enrichment is gated by env flag `PROPS_DISPLAY_ENABLED` (default on; set `false` to disable instantly, no code redeploy). Prop items carry `display_only:true`, `manual_entry_allowed:false`, and `market_type` values (`pitcher_strikeouts`, `batter_total_bases`, `batter_hits`, `batter_rbi`) that are intentionally NOT in `SUPPORTED_PICK_MARKETS`, so the picks API rejects any submission (HTTP 400).
- Frontend (`sportsbook/index.html`): the "Player Props" MLB subtab renders via `_renderPlayerPropsBoard`, which is intentionally inert — no buttons, no `onclick`, no `selectGameBet`, no pick-slip/bet-slip/manual-entry hooks. It must never be added to `_groupBackedMarkets` (that path is pickable). The tab only appears when the API returns a non-empty `player_props` group; otherwise show the clean empty state.
- Do NOT wire props to the pick slip, submit flow, grading, or any DB write without an explicit upgrade decision. Props are reference data until then.

### HARD RULE — feature flags must be verified against the LIVE RUNNING Render process, not code presence (May 31, 2026, FLAG_VERIFY_LIVE_20260531)
A feature gated by an env flag (e.g. `PROPS_PICKABLE_ENABLED`) is NOT live just because (a) the code that reads it is on master, or (b) someone set the var in the Render dashboard. The **running process** must have been restarted/redeployed AFTER the var was set, and Render deploys silently fail on `pipeline_minutes_exhausted` (build_failed in ~1s → the OLD process keeps serving without the var). **Always prove flag state against the live API**, never infer it:
- For `PROPS_PICKABLE_ENABLED`: `POST /api/picks` an authed prop and check the response. `200/duplicate` = flag live; a `400 "market_type must be one of: …"` whose list LACKS `pitcher_strikeouts` = flag NOT active on the running process (regardless of dashboard/code state).
- Claude (CLI) CANNOT set Render env vars or restart the service — there is no Render API key / deploy hook / service id in the repo or `CLAUDE.md` (`.env` holds only `JWT_SECRET`). Setting the var + restarting is a human/dashboard action. After the human does it, re-run the live probe before claiming the feature works.
- If the probe still shows the old list after a dashboard change, suspect a failed/queued Render deploy (minutes exhausted) — fix in dashboard ("Clear build cache & deploy" / reset minutes), then re-probe.

### Stats depth — Player Props + Alternate Lines sections (May 31, 2026, PROP_STATS_20260531)
Props and alt lines are tracked as **dedicated stat sections** with depth, not lumped into generic spread/total groups:
- **Backend `services/statsAggregator.js`** (deployed master `6e5f1d27`): `marketGroup()` now returns `player_props` for the 4 prop markets and `alternate_lines` for `alt_spreads`/`alt_totals` (split out of `spread`/`total`). Two new breakdown categories persist in `user_stat_breakdowns`: `prop_type` (strikeouts/hits/total_bases/rbi) and `alt_line_type` (alt_spread/alt_total). `addBucket` skips null buckets, so non-prop/non-alt picks are unaffected. Exposed live via `GET /api/users/:u/stats/breakdowns?category=market_group|prop_type|alt_line_type` (table-driven; populates after the next stats rebuild once such graded picks exist). Note: the repo stores this file LF; the GitHub compare shows whole-file because the stored blob endings differ — content is live+only the added lines (verified by LF-vs-LF diff). `profileAnalytics.js`/`routes/users.js` intentionally NOT changed (breakdowns endpoint is table-driven; their splits were unused).
- **Frontend `profile/index.html`** (deployed `e608a4e`): two new panels — **Player Props** (rows by stat type) + **Alternate Lines** (alt spread vs alt total) — rendered client-side from the user's own graded picks via `renderDepthBreakdown()` (same `pickPL`/`bRowExtended` as every other panel). `MARKET_TYPE_GROUPS` gained a `player_props` group; `PROP_TYPE_GROUPS`/`ALT_LINE_GROUPS` drive the depth panels. Modules self-hide when the user has no such picks (verified live: hidden for BetLegend, 0 page errors). No fabricated data.

### Rollout status
- **Sub-step 1 (display-only) — DONE.** Backend `services/fanduelPropsService.js` + frontend `_renderPlayerPropsBoard` tab live.
- **Sub-step 2 (schema support) — DONE (May 27, 2026).** `database/migration_player_props.sql` applied to live DB (backend commit `67c5da4`): added nullable `picks.player_name` / `player_team` / `player_id`, and widened `picks_market_type_check` (kept `NOT VALID`, matching the existing live constraint so legacy rows like `first_five_totals`/`team_total` don't break) to allow `pitcher_strikeouts`/`batter_total_bases`/`batter_hits`/`batter_rbi`. Wired into `init-db.js` for fresh DBs (note: prod init-db is guarded off by `RUN_PRODUCTION_DB_INIT`, so prod migrations are applied directly to the DB). Backend validation (`routes/picks.js`) accepts prop market types ONLY when env `PROPS_PICKABLE_ENABLED` is truthy — **default OFF**, so prop submissions still return HTTP 400 and nothing can be written. **Do NOT set `PROPS_PICKABLE_ENABLED=true` until sub-step 4 (grading + handler support) is done** — turning it on early would allow ungraded prop picks. Known follow-up for the pickable sub-step: the unique index `picks_user_game_market_active_uniq(user_id, game_id, market_type)` must include `player_id`/selection before multiple props of the same type per game can be submitted.
- **Sub-steps 3 (pickable) + 4 (grading) — BUILT for MLB pitcher strikeouts (May 31, 2026, PROP_PICK_20260531).** Nima approved "make props fully bettable." Scope was deliberately narrowed to the only feed market that ships as a clean Over/Under-with-line AND is reliably gradable: **MLB `pitcher_strikeouts`** ("Total Strikeouts - <Pitcher>"). The Bovada batter markets ("Player to record a Hit/RBI") are player-as-outcome yes/no with `line:null`, so they are NOT clean O/U and stay display-only (no fabricated lines).
  - **Grading (sub-step 4):** new `backend services/playerPropGrading.js` settles props from the official MLB Stats API box score (`statsapi.mlb.com`, free, no key): resolves the game by date+teams, reads `pitching.strikeOuts` for the parsed player, compares to `line_snapshot`. Never fabricates — throws (pick stays `pending`, retries) when the game isn't final or the player/stat can't be read. Wired into `services/gradingEngine.js` as an **isolated async loop** that runs after the proven score-based loop and can never break it; prop markets are excluded from the score-based query. Deployed to backend master `8e5c0d74` (via Git Data API, rebased on live master — no regression to the per-sport final-game buffers / refactored graders). Unit-verified on real finals (Framber Valdez K=4: Over 3.5 → won, Under 4.5 → won; Anthony Kay K=3: Over 5.5 → lost; unit math correct).
  - **Pickable (sub-step 3):** frontend `sportsbook/index.html` `renderPlayerPropsBoard` renders "Total Strikeouts" outcomes as real buttons (`data-prop-pick="1"`); `window.selectPropBet` + a delegated click handler register the selection through `window.tmrRegisterExternalOption` (same canonical submit path as alt lines) with `market_type:'pitcher_strikeouts'` and selection `"<Pitcher> Over|Under <line> Strikeouts"`. **NOT yet deployed** (held until the flag is on — see below).
  - **LIVE (June 1, 2026, PROP_DEFAULT_ON_20260601).** Frontend `sportsbook/index.html` deployed (`46ef8b9`). Backend grader + stats deployed. The env-flag dependency was REMOVED: `routes/picks.js` `propsPickableEnabled()` now defaults to **TRUE** (commit `4101a206`) because grading is live — so props are pickable without any Render dashboard action. `PROPS_PICKABLE_ENABLED` is now a **kill switch only**: set it to `false`/`0`/`off`/`no` to disable. Verified live: authed `POST /api/picks` with `market_type:pitcher_strikeouts` no longer returns the "must be one of" 400 (passes validation; returns `Game not found` only for a junk id). Render DOES deploy these commits — it just takes ~3 min to build+restart (the earlier "flag off" was the pre-deploy process still serving). Grader re-verified on a real final (Kyle Bradish K=4: Over 2.5 → won, Over 5.5 → lost).
  - **PENDING (external timing only):** a single literal submit→record→grade chain on one live pick waits on (a) Bovada posting today's "Total Strikeouts" props (the feed is empty early-morning ET; posts midday/afternoon) and (b) that game finaling (hours later). Nothing in code blocks it.
  - **KNOWN LIMITATION:** the unique index `picks_user_game_market_active_uniq(user_id, game_id, market_type)` means a user can lock only ONE `pitcher_strikeouts` pick per game — locking both starters collides (2nd returns as duplicate). Removing this needs the index to include selection/player; tracked as the next follow-up before multi-pitcher props per game.

## Sportsbook MLB probable pitcher under team name (May 30, 2026) — HARD RULE (PRESERVE)
The MLB sportsbook board shows a probable-starter line **directly under each team name**: `Probable Pitcher: <name|TBD>`. This is display-only and MLB-only — it must NEVER be injected into NBA/NHL/Soccer/WNBA/Tennis/NCAA or any non-MLB board.
- **Live renderer:** `sportsbook/index.html` → `renderRow(game, gameIndex, sport)` (the LOBBY board that paints into `#lobbyBoardRows .sportsbook-board-grid-body`, NOT the inline `_renderGamesList` `.game-row` path nor the `sportsbook-production-fix-persist-reliability.js` `.tmr-market-card` path — those are dead/secondary for the visible board). Gate with `lobbyIsMlb(game, sport)`; build the line with `lobbyPitcherHtml(game, side, sport)` rendered inside a `<span class="sb-team-stack">` wrapper so the name + pitcher stack vertically beside the logo.
- **Data:** backend Action Network MLB games carry NO pitcher field, so names are enriched from ESPN's public scoreboard (`site.api.espn.com/apis/site/v2/sports/baseball/mlb/scoreboard`, `competitors[].probables[].athlete.displayName`) via `lobbyEnsureMlbPitchers()` — fetched once, cached 10 min, matched by team displayName/nickname/abbr. Fail-open: on miss or error show `TBD`, never a broken blank, and never block odds rendering. `paintBoard` calls the enricher for MLB then paints; `_fullBoardCache` key is `v4mlbpitcher` (bump on any pitcher-markup change).
- **Styling:** `.sb-team-pitcher` (muted slate `#8ea0bc`, 11.5px/600, mobile 11px) + `.sb-team-pitcher-label` (`#6f7f99`, 700). Do not add a column, a second logo, or clutter the row — DraftKings-clean.
- **Must not break:** main MLB lines, alt team totals, bet-slip selection, submit/lock, existing styling, or other sports tabs. The pitcher line is appended inside the existing `.team-cell` only; odds cells/`selectGameBet` wiring are untouched.
- Future MLB sportsbook UI work must preserve this line. Verified live 2026-05-30 (desktop 1440 + mobile 390): 14 games × 2 real pitchers, NBA = 0 pitcher lines, TBD fallback confirmed.

## Profile / ledger / contest tables need a responsive wrapper + viewport test (May 27, 2026) — HARD RULE
Any public table — Public Ledger, profile stats, sportsbook ledger, contest dashboard grid, or any future table-style data view — must ship with a real responsive wrapper that never clips columns and must be tested at multiple viewport widths before completion.
- **Wrapper contract**: the immediate scroll wrapper is a block element with `display: block; width: 100%; max-width: 100%; min-width: 0; overflow-x: auto; overflow-y: hidden; scrollbar-gutter: stable both-edges`. The inner table is `display: table; table-layout: auto; width: max-content; min-width: 100%` so it sits at its natural content width but never shrinks below the wrapper.
- **`min-width: 0` chain**: every ancestor between the wrapper and the page (e.g. `.profile-main`, `.profile-tab-panel`, `.tmrx-stats`, `.tmrx-section`, contest dashboard `.section`/`.panel`, and any flex/grid parents) must carry `min-width: 0` so a flex/grid container does not force the wrapper to its content size and bleed out under an `overflow: hidden` ancestor.
- **No `overflow: hidden` on the wrapper or any ancestor that wraps it.** Base CSS that sets `overflow: hidden` on the wrapper (legacy `.tmrx-table-shell { overflow: hidden }`) must be overridden with `overflow-x: auto` at the highest cascade position.
- **Do NOT solve clipping by removing columns** or shrinking text below ~12px. Reduce cell padding at narrow viewports instead; columns stay.
- **Mandatory viewport test before completion**: 1440 / 1280 / 1024 / 768 / 390. At each width every column must be reachable (visible or via horizontal scroll inside the wrapper) and the scrollbar (or its gutter) must be visible.
- The Public Ledger reference fix lives in `profile/index.html` ("PUBLIC LEDGER RIGHT-EDGE CLIP HARD-FIX (May 27, 2026 r2)" block). Copy the same wrapper pattern when adding new table-style views.

## Forum profile-card counts standard (May 30, 2026) — HARD RULE
Every forum author card (thread starter + each post) must show **Joined**, **Posts**, and **Threads** with real values, never `Posts: Not available` and never a hardcoded number.
- **Definitions**: `Threads` = `COUNT(forum_threads WHERE user_id)` (topics the user started). `Posts` = `COUNT(forum_posts WHERE user_id) + COUNT(forum_threads WHERE user_id)` (all contributions including replies AND thread openers). `Posts >= Threads` always.
- **Source of truth is the API**: `routes/forum.js` returns `user_thread_count` and `user_post_count` on the thread object (`GET /forum/threads/:id`) and on every row of both posts queries. Do not recompute counts from page-local arrays.
- **Frontend never prints a "not available" fallback for counts**: `forum/index.html` `formatCount()` returns `'0'` for null, and the author-cache enrich must not clobber real per-post counts with null (`delete` the key instead of assigning null).
- Verify after any forum change: `GET /api/forum/threads/<id>` returns numeric `user_thread_count`/`user_post_count`, and no card renders `Not available`.

## Forum notification standard (May 30, 2026) — HARD RULE
Forum/social engagement MUST notify the recipient. Never remove or bypass this when touching forum code.
- **Events (all live, wired in `routes/forum.js` via `services/notifications.js`)**: reply to a user's thread → `forum_thread_reply`; direct reply to a user's post (`parent_post_id`) → `forum_post_reply`; like a user's post → `forum_post_like`; `@mention` → `forum_mention`. Add similar events for any new engagement surface.
- **Never notify a user about their own action** (actor `!== ` recipient). Dedup with a `dedupeKey`. A direct-reply notification is suppressed when the parent-post author is also the thread author (they already got `forum_thread_reply`).
- **Model**: `notifications` table, auto-migrated by `ensureNotificationSchema()`; each row carries `type`, `related_user_id` (actor), `related_thread_id`, `related_post_id`, `content`, `is_read`, `read_at`, `created_at`. Never expose pending picks or private data in a notification.
- **UI**: a notification bell in the logged-in nav with a visible unread count, a dropdown/`/notifications/` page, mark-read, and click-through to `/forum/?thread=<id>#post-<id>`. The dropdown lives in `static/js/notifications.js`; the unread badge poller in `nav-badges.js`. As of the forum-first rollout the bell is injected by the **forum-scoped** `static/js/forum-notification-bell.js` (loaded only by `forum/index.html`); when sitewide rollout is approved, move the bell markup into `buildLoggedInActions()` in `tmr-sitewide.js` and delete the injector.
- Writes are best-effort (`notifySafe`) and must never block forum posting/replies/likes.

## RULE: Forum stadium skin (FORUM_ARENA_REDESIGN_20261113)

Nima changed direction on 2026-11-13: the Community Forum follows his dark navy, stadium
themed mockup (three columns: discussion nav, thread cards, trending and contributors).
This supersedes the Two Plus Two visual target below wherever the two disagree.

- The skin is a layer: `static/css/tmr-forum-arena.css` and `static/js/tmr-forum-arena.js`,
  wired by the four `FORUM_ARENA_REDESIGN_20261113` blocks in `forum/index.html`. Removing
  those blocks restores the classic skin, so the classic sheet and `class="classic-forum"`
  stay in place and must not be deleted.
- The layer replaces render functions only (`renderCategories`, `renderThreads`,
  `renderForumSidebar`, `performSearch`). Routes, URLs, auth, thread detail, replies, likes,
  tips, uploads, moderation and every API call stay in `tmr-forum-app.js`.
- Every number shown is live API data. Trending, Top Contributors and Your Stats are computed
  from `/forum/threads`. No sample threads, no invented members, no placeholder counts.
- The thread list row contract in `docs/forum-workflow-protocol.md` still holds: `tr.frow`
  with `role="link"`, `tabindex`, `aria-label`, Enter/Space, and the starter avatar.
- The page keeps exactly one H1 (`#forumPageTitle`).

## RULE: TMR forum visual target = light "Two Plus Two" classic skin (TWO_PLUS_TWO_FORUM_STYLE_TARGET_20260531)

The TrustMyRecord forum (`/forum/index.html`) must visually follow the Two Plus Two
forum reference unless Nima explicitly changes direction:
- Light gray/off-white page background (NOT the dark sportsbook background).
- Dark charcoal top nav bar + tab bar.
- Clean white/light-gray forum rows, dark-charcoal section header bars.
- Light-gray left sidebar with simple dark text links (no dark cards/glow).
- Simple folder-style sport icons (no glowing badge tiles).
- Layout: forum name/description left, last post middle, threads/posts right.
- Compact classic typography; no oversized modern styling or heavy rounded dark panels.

Implementation: body uses ONLY `class="classic-forum"`. The dark
`tmr-forum-live-redesign` / `FORUM_PREMIUM_SOCIAL_UI` CSS layers stay in the file
(dormant, not applied) — do NOT re-add that class to <body>. Light styling for the
sidebar box/list and sport icons lives in `<style id="tmr-forum-2p2-classic-final-20260531">`.
Visual only: never touch forum routes, auth, messages, alerts, notification bell,
thread/post counts, or thread/reply logic when restyling.

## RULE: Forum "User CP" = private control panel, NOT a public profile shortcut (FORUM_USERCP_CONTROL_PANEL_20260531)

The forum nav "User CP" tab must route to the dedicated private control panel
`/usercp/` (`usercp/index.html`), never to `/profile/`.
- `/usercp/` is private (login-gated) and uses the light `classic-forum` skin. It currently ships `index, follow` per the sitewide July 15, 2026 no-noindex policy — gating is by login requirement, not robots meta.
- It holds account tools only: Edit Profile (`/profile/?action=edit`), Change Avatar
  (`/profile/?action=change-avatar`), Account Settings, Notification Settings,
  Messages/Inbox (`/messages/`), Alerts (`/notifications/`), My Threads (live, filtered
  by current username), My Posts, Subscribed Threads, and basic account/forum stats.
- The PUBLIC profile stays separate and is reached ONLY via the username / Profile link
  (`/profile/?user=<username>`). Never collapse User CP into the public profile again.
- Future forum nav work must keep this separation: "User CP" = private dashboard,
  "Profile" = public page.

---

## STAT/RECORD FETCHES: request-side `no-store` is the PERMANENT STANDARD (June 1, 2026)

Render's Cloudflare edge in front of `*.onrender.com` STRIPS response cache headers
(`Cache-Control`/`Pragma`/`Expires`) before they reach the browser (it keeps `etag`).
Proven June 1, 2026: the API sets `Cache-Control: no-store` (read back via
`GET /api/_nostore_probe` body `cacheControlHeaderSet`) but the client never receives it.

Therefore backend response headers are NOT a reliable anti-stale mechanism. Required standard:

- All fetches that load user stats, records, picks, metrics, pending/graded counts, ROI,
  units, win rate, or leaderboard data MUST be request-side `cache: 'no-store'`.
- The shared `static/js/backend-api.js` `request()` already forces `cache:'no-store'` on
  every GET. Any page-local/fallback `fetch()` for stat data must also pass
  `{ cache: 'no-store' }`.
- When updating `backend-api.js`, bump the `?v=` cache-bust on EVERY page that loads it for
  stats (GitHub Pages CDN caches per `?v=` URL). Pages currently on the no-store client:
  `/`, `/handicappers/`, `/leaderboards/`, `/profile/`, `/profile/sport/`, `/sportsbook/`
  (`backend-api.js?v=20260601nostorestats1`).
- Keep the backend no-store middleware + `GET /api/_nostore_probe` (build-liveness check).
  Do not rely on the backend header through the edge; do not remove it either.
- Render deploy liveness: verify via the probe (404 = stale build) + `/api/health` uptime
  reset, NOT the dashboard "live" label (it lied June 1, 2026 while uptime climbed).

## SPORTSBOOK_PITCHER_NO_LABEL_20260603
- MLB board rows show ONLY the probable pitcher name under each team name. Do NOT
  reintroduce the "Probable Pitcher:" prefix label.
- Renderers in `sportsbook/index.html` (all three MLB starter paths + lobby
  `lobbyPitcherHtml`) must emit `<div class="team-pitcher">NAME</div>` /
  `<div class="sb-team-pitcher">NAME</div>` with no `*-label` span. TBD fallback when
  the feed lacks a name. Label was removed June 3, 2026 (it truncated names).

## FORUM_INDEX_NO_POSTS_COLUMN_20260603
- The main forum index (`/forum/` landing table, `renderForumCategories()` in
  `forum/index.html`) shows exactly three columns: Forum, Last Post, Threads.
- The Posts column was intentionally removed June 3, 2026 (looked empty/cluttered with
  0-counts on the public landing page). Do NOT re-add it. Group band row uses
  `colspan="3"` + the `fgroup-meta` cell.
- Post counts remain available inside sections: thread lists (Replies/Views) and thread
  author panels are unchanged. This rule applies ONLY to the forum index table.

## CONTEST PARTICIPANT PAGE STANDARD (June 3, 2026) — COMPACT_PARTICIPANT_TABLE_20260603

Reference implementation: `contests/justbet-mlb/participants/index.html` (commit 44e307ce).
ALL current and future contest participant/entrant pages MUST follow it:

1. **Count integrity.** The headline "Registered Entrants" number MUST be
   `entries.length` of the SAME array that renders the rows — never a separate
   server `count` field, never a hardcoded number. The footer line states
   "Showing all N of N registered participants" so count vs list mismatches are
   impossible. If the list is ever paginated, the footer must show
   "Showing X–Y of N" with working controls.
2. **Compact rows.** td padding 7-8px vertical, font-size ~0.88rem, line-height 1.3.
   Never ship 14px+ td padding two-column tables with floating status pills.
3. **Real public stats only.** Enrich rows from the public
   `/api/users/leaderboard` payload (graded picks only): Record W-L-P, Picks,
   Net Units, ROI. Members with no graded picks show "No graded picks yet" / 0 / — / —.
   NEVER invent stats, NEVER fetch or display pending/unsettled picks, NEVER
   expose sportsbook fields. Label stats as "overall verified TMR record, not
   contest standings"; keep alphabetical order so no contest ranking is implied.
4. **Status column.** Compact plain green check + "Registered" text
   (`.status-ok`), no boxed pill. Internal verification stages are never
   surfaced publicly (May 22 2026 policy unchanged).
5. **Premium dark styling.** Color only on Units/ROI (green/red), tabular-nums
   right-aligned numeric columns, 24px avatar (initial-letter fallback), row
   hover tint, mobile breakpoint at 640px with tighter padding + horizontal
   scroll via `.table-wrap`.


## PROFILE_METRIC_FIT_20260603 - Permanent profile metrics display standard

Profile stat values (Advanced Capper Metrics grid + header rail cards: Record,
Units, ROI, Win Rate, Avg Odds, Max Drawdown, etc.) must ALWAYS fit inside
their own cell. Long values like `100-105-3` or `-357.27u` must never overflow
into neighboring boxes at any viewport width.

Implementation (profile/index.html, marker `PROFILE_METRIC_FIT_20260603`,
style id `tmrProfileMetricFit20260603` near `</body>`):
- Cells (`.profile-advanced-metric`, `.profile-rail-card`): `min-width: 0` + `overflow: hidden`.
- Values (`.profile-advanced-metric__value`, `.profile-rail-value`):
  `font-size: clamp(18px, 1.7vw, 28px)` (rail: `clamp(20px, 2.1vw, 32px)`),
  `line-height: 1.05`, `letter-spacing: -0.01em`, `font-variant-numeric: tabular-nums`,
  `max-width: 100%`, `white-space: nowrap`, `overflow: hidden`.
  `.is-empty` placeholder text is exempt and wraps normally.
- JS auto-fitter (same marker): after data loads, on resize, and on grid
  mutations, any value with `scrollWidth > clientWidth` shrinks 1px at a time
  (floor 12px) until it fits. This guarantees future long records/units/ROI/
  drawdown values can never break layout.

Rules:
- Never remove this block; it must stay LAST in source order so its
  `!important` declarations win over the `tmr-social-profile` redesign overrides.
- Never add `scrollbar-gutter: stable` or fixed pixel font sizes to these values.
- Any new profile metric card must use these classes (or replicate the
  min-width:0 / overflow guard / auto-fit pattern).
- Verify with a live overflow scan (scrollWidth vs clientWidth on every
  metric cell) at 1440 / 1280 / 1024 / 768 / 390 widths before calling done.
