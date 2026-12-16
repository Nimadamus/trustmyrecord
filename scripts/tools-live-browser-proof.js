#!/usr/bin/env node

const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const TREND_URL = process.env.TMR_TRENDSPOTTER_URL || 'https://trustmyrecord.com/trendspotter/';
const SIM_URL = process.env.TMR_MLB_SIMULATOR_URL || 'https://trustmyrecord.com/mlb-simulator/';
const HUB_URL = process.env.TMR_TOOLS_URL || 'https://trustmyrecord.com/tools/';
const MODEL_URL = process.env.TMR_MODEL_BUILDER_URL || 'https://trustmyrecord.com/model-builder/';
const PUBLIC_RECORDS_URL = process.env.TMR_PUBLIC_RECORDS_URL || 'https://trustmyrecord.com/handicappers/';
const PICK_TRACKING_URL = process.env.TMR_PICK_TRACKING_URL || 'https://trustmyrecord.com/sportsbook/';
const LEADERBOARDS_URL = process.env.TMR_LEADERBOARDS_URL || 'https://trustmyrecord.com/leaderboards/';
const OUT_DIR = path.join(process.cwd(), 'artifacts');

async function captureRoot(name) {
  const out = path.join(OUT_DIR, name);
  execFileSync('bash', ['-lc', `import -window root "${out.replace(/\\/g, '/')}"`], { stdio: 'inherit' });
  return out;
}

/**
 * Find sentences that actually MAKE a forbidden claim.
 *
 * A flat regex over the whole page cannot tell "this is an official pick"
 * from "outputs here are never counted as official picks" - and the
 * simulator is required to carry exactly that disclaimer, so the flat
 * version failed on the page that was doing the right thing. Split into
 * sentences and skip the ones that negate; a page that genuinely claims a
 * guaranteed winner still trips this.
 */
function forbiddenClaims(text, pattern) {
  const NEGATED = /\b(never|not|no|non|isn't|aren't|won't|cannot|can't|don't|doesn't|without|instead of|rather than)\b/i;
  return String(text)
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => pattern.test(s) && !NEGATED.test(s));
}

async function selectFirstOption(page, selector) {
  const value = await page.locator(selector).evaluate((select) => {
    const option = Array.from(select.options).find((item) => item.value);
    return option ? option.value : '';
  });
  if (!value) throw new Error(`${selector} had no selectable option`);
  await page.selectOption(selector, value);
}

async function selectByText(page, selector, text) {
  const value = await page.locator(selector).evaluate((select, expected) => {
    const option = Array.from(select.options).find((item) => item.textContent.includes(expected));
    return option ? option.value : '';
  }, text);
  if (!value) throw new Error(`${selector} missing ${text}`);
  await page.selectOption(selector, value);
}

// SIM_PROOF_FOLDS_20261105: the MLB team and depth selects sit in a closed fold since the
// broadcast shell (11/05), and the stage writes to them the same way this does. Clicking a
// hidden select timed out for 30 s, so three workflows stayed red with the page working.
async function setHiddenSelect(page, selector, text) {
  const value = await page.locator(selector).evaluate((select, expected) => {
    const option = Array.from(select.options).find((item) => item.value === expected || item.textContent.includes(expected));
    if (!option) return '';
    select.value = option.value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return option.value;
  }, text);
  if (!value) throw new Error(`${selector} missing ${text}`);
}

async function openAllFolds(page) {
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
}

async function verifyTrendspotter(page) {
  // Rewritten 2026-08-01 for the Trend Spotter workspace redesign. The guided
  // sport -> matchup -> trend-kind dropdown flow is gone; the page is now
  // capability-driven and every calculation happens server-side.
  await page.goto(TREND_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});

  // LOCKED_TAB_CONTRACT_20260904. b0a3c4aba moved locked tabs off the native
  // `disabled` attribute onto aria-disabled="true" + tabindex="-1" on purpose:
  // a disabled <button> swallows the click, so a visitor who tapped a locked
  // market got no response at all and read the tablist as broken. This proof
  // still asked the live page for `.ts-tab[disabled]`, found none, and reported
  // "no locked market tabs rendered" against a Trend Spotter that was locking
  // them correctly. Assert the contract that shipped, and assert it harder: a
  // locked tab must not be natively disabled, must stay out of the tab order,
  // and must still carry its real reason.
  const LOCKED = '.ts-tab[aria-disabled="true"]';
  await page.locator(`.ts-tab:not([aria-disabled="true"])`).first().waitFor({ state: 'visible', timeout: 30000 });

  // Markets with no data behind them must be locked, and must say why.
  const locked = page.locator(LOCKED);
  if ((await locked.count()) === 0) throw new Error('no locked market tabs rendered');
  const lockedState = await locked.evaluateAll((nodes) => nodes.map((node) => ({
    label: (node.textContent || '').trim(),
    nativelyDisabled: node.disabled,
    tabindex: node.getAttribute('tabindex'),
    reason: node.getAttribute('title') || '',
  })));
  for (const tab of lockedState) {
    if (tab.nativelyDisabled) {
      throw new Error(`locked market "${tab.label}" is natively disabled, so a tap on it reports nothing`);
    }
    if (tab.tabindex !== '-1') {
      throw new Error(`locked market "${tab.label}" is still in the tab order`);
    }
  }
  const reason = lockedState[0].reason;
  if (!reason || reason.length < 40) throw new Error('a locked market did not explain itself');

  // Run a real trend end to end through the deployed page.
  await page.goto(
    `${TREND_URL}?sport=MLB&team=LAD&market=moneyline&venue=away&situation=favorite&seasonFrom=2024&minGames=10`,
    { waitUntil: 'domcontentloaded' },
  );
  await page.locator('.ts-result').waitFor({ state: 'visible', timeout: 45000 });

  const statement = await page.locator('.ts-statement').innerText();
  if (!/Los Angeles Dodgers are \d+-\d+ on the moneyline/.test(statement)) {
    throw new Error(`Trend Spotter did not render a plain-English record: ${statement}`);
  }
  if ((await page.locator('.ts-table tbody tr').count()) === 0) {
    throw new Error('Trend Spotter rendered a record with no supporting games.');
  }
  if ((await page.locator('.ts-plot-svg').count()) === 0) {
    throw new Error('Trend Spotter rendered a result with no chart.');
  }

  const text = await page.locator('body').innerText();
  if (/source rows are connected|impossible combinations are blocked|Verified trend data source not connected yet/i.test(text)) {
    throw new Error('Trend Spotter showed internal engineering copy.');
  }
  const trendClaims = forbiddenClaims(text, /fake ROI|fake win rate|fake records|fake predictions|verified betting edge|guaranteed/i);
  if (trendClaims.length) {
    throw new Error(`Trend Spotter showed a forbidden verified/fake claim: ${trendClaims[0]}`);
  }
  if (!/not a prediction/i.test(text)) {
    throw new Error('Trend Spotter did not state that the result is descriptive, not predictive.');
  }
  return captureRoot('trendspotter-live-browser-addressbar-proof.png');
}

// SIM_AUTH_GATE_20260808: running a simulation now requires a free account, so
// this proof does two passes.
//
// Pass 1 (gate on, logged out) is the new product contract: the page, the team
// selectors and every setting must still be fully usable and crawlable, and
// pressing Run must open the signup gate WITHOUT producing a projection. That
// is the half a regression would silently undo.
//
// Pass 2 re-runs the original output coverage - pitcher dropdowns, projection
// render, disclaimer wording, forbidden-claim scan - with the gate turned off
// through its own documented kill switch (window.SIM_GATE_FLAGS.gate). Using
// the real kill switch rather than a fake session means this proof also
// confirms the rollback path still works on production every time it runs.
// MLB_PROOF_ANON_FREE_RUN_20261030: since ANON_FREE_RUN_20260928 a signed-out
// visitor's FIRST run in a browser is free, so a fresh proof browser got a
// projection instead of the gate and this proof failed on every run from
// 2026-10-09 on. The gate contract is now "the free run is used, the next run
// opens the gate": mark the anonymous free run as already used (the same
// localStorage key sim-auth-gate.js sets) before any page script runs.
async function verifyMlbSimulatorGate(page) {
  await page.addInitScript(() => { try { localStorage.setItem('tmr_sim_anon_free_used', String(Date.now())); } catch (e) {} });
  await page.goto(SIM_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await page.waitForFunction(() => {
    const select = document.querySelector('#awayTeamSelect');
    return select && select.options.length > 2;
  }, null, { timeout: 30000 });

  // The page itself must never be gated - that is what Google sees.
  if (await page.$('.tsg-overlay')) throw new Error('MLB Simulator gated the PAGE, not just the run.');
  await setHiddenSelect(page, '#awayTeamSelect', 'Chicago White Sox');
  await setHiddenSelect(page, '#homeTeamSelect', 'Colorado Rockies');

  await page.click('#runSimulationButton');
  const gated = await page.waitForSelector('.tsg-overlay', { timeout: 15000 }).catch(() => null);
  if (!gated) throw new Error('Run Simulation did not open the signup gate for a logged-out visitor.');
  const projected = await page.evaluate(() =>
    document.querySelector('#projectionShell')?.getAttribute('data-projection-state'));
  if (projected === 'projected') throw new Error('A logged-out visitor received a projection despite the gate.');
  const gateText = await page.locator('.tsg-overlay').innerText();
  // GATE_COPY_BOTH_HEADLINES_20261105: this branch marks the free run used, so the gate
  // shows "You used your free simulation. Run this one with a free account." Requiring
  // the other headline failed every run from 11/02 and stopped the proof before the
  // simulator itself was checked. tests/mlb-live-proof-gate-copy-test.js holds both.
  if (!GATE_FREE_ACCOUNT_COPY.test(gateText)) {
    throw new Error(`Signup gate copy is missing the free-account message: ${gateText.slice(0, 120)}`);
  }
}

const GATE_FREE_ACCOUNT_COPY = /free (TrustMyRecord )?account/i;

async function verifyMlbSimulator(page) {
  // Turn the gate off through its own kill switch, before any page script runs,
  // so the rest of this proof exercises the simulator exactly as a member sees it.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'SIM_GATE_FLAGS', {
      configurable: true,
      get() { return window.__tmrSimFlags; },
      set(value) { const next = value || {}; next.gate = false; window.__tmrSimFlags = next; }
    });
  });
  await page.goto(SIM_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await page.waitForFunction(() => document.querySelector('#awayTeamSelect')?.options.length > 2, null, { timeout: 30000 });
  await page.waitForTimeout(500);
  await setHiddenSelect(page, '#awayTeamSelect', 'Chicago White Sox');
  await setHiddenSelect(page, '#homeTeamSelect', 'Colorado Rockies');
  const pitcherState = await page.evaluate(() => {
    function state(selector) {
      const select = document.querySelector(selector);
      return {
        disabled: Boolean(select?.disabled),
        selected: select?.selectedOptions?.[0]?.textContent?.trim() || '',
        optionCount: Array.from(select?.options || []).filter((option) => option.value).length,
        unavailable: /Starting pitcher list unavailable/i.test(select?.textContent || ''),
      };
    }
    return { away: state('#awayPitcherSelect'), home: state('#homePitcherSelect') };
  });
  if (pitcherState.away.disabled || pitcherState.away.optionCount < 1 || pitcherState.away.unavailable) {
    throw new Error(`Away pitcher dropdown is not populated: ${JSON.stringify(pitcherState.away)}`);
  }
  if (pitcherState.home.disabled || pitcherState.home.optionCount < 1 || pitcherState.home.unavailable) {
    throw new Error(`Home pitcher dropdown is not populated: ${JSON.stringify(pitcherState.home)}`);
  }
  await page.click('#runSimulationButton');
  await page.waitForFunction(() => document.querySelector('#projectionShell')?.getAttribute('data-projection-state') === 'projected', null, { timeout: 30000 });

  await openAllFolds(page);
  const text = await page.locator('body').innerText();
  if (!/Simulation-based estimate|simulation output/i.test(text)) throw new Error('MLB Simulator output was not labeled as simulation based.');
  if (!/Chicago White Sox|Colorado Rockies/i.test(text)) throw new Error('MLB Simulator proof matchup did not render selected teams.');
  if (!/Starting Pitchers/i.test(text)) throw new Error('MLB Simulator output did not render selected starting pitchers.');
  // The claim to catch is the simulator presenting its own output AS an
  // official or guaranteed pick. A bare /official pick/ also matched the
  // required disclaimer and the line pointing users at the graded record
  // system, which is where official picks legitimately live.
  const simClaims = forbiddenClaims(text,
    /verified betting edge|guaranteed result|guaranteed winner|(?:is|are|as)\s+(?:the|an?|our|your)?\s*official\s+picks?\b/i);
  if (simClaims.length) throw new Error(`MLB Simulator showed a forbidden verified/fake claim: ${simClaims[0]}`);
  if (/First Five output|F5 lean|Team Total lean|props/i.test(text)) throw new Error('MLB Simulator exposed unsupported output.');
  return captureRoot('mlb-simulator-live-browser-addressbar-proof.png');
}

async function verifyHubAndRoutes(page) {
  await page.goto(HUB_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  const expected = [
    '/mlb-simulator/',
    '/trendspotter/',
    '/model-builder/',
    '/handicappers/',
    '/sportsbook/',
    '/leaderboards/',
  ];
  // The hub was rebuilt as .ts-card tiles with .ts-btn CTAs (Model Builder is a
  // button, not a card); the old .tool-card selector matched nothing.
  const hrefs = await page.locator('.tool-card a, a.ts-card, a.ts-btn').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
  for (const href of expected) {
    if (!hrefs.includes(href)) throw new Error(`Tools Hub missing CTA ${href}`);
  }
  const body = await page.locator('body').innerText();
  if (/coming soon|lorem ipsum|placeholder|under construction/i.test(body)) throw new Error('Tools Hub contains placeholder copy.');
  return captureRoot('tools-hub-live-browser-addressbar-proof.png');
}

async function verifyModelBuilder(page) {
  // Rewritten 2026-08-02. The old flow drove a name/weights/save form
  // (#modelName, #saveModelBtn, #modelCompare) that no longer exists on the
  // page - every selector matched nothing, so this step could not pass. The
  // shipped tool is a filter-and-backtest workspace.
  await page.goto(MODEL_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});

  // During Pages propagation the previous version may still be served.
  const guided = await page.locator('#modes').count();
  if (guided) {
    await page.locator('.resources > summary').click();
    await page.getByRole('button', { name: 'Advanced Builder', exact: true }).click();
  }
  const badges = await page.locator('#sourceBadges').innerText();
  if (!/coverage|verified|graded/i.test(badges)) {
    throw new Error(`Model Builder did not label its data source: ${badges}`);
  }

  /* PICK A LEAGUE THAT HAS A RECORD (2026-09-09). This took the FIRST option
     with a value, which is soccer_argentina_liga_profesional - a league with no
     graded wager history on TMR. The tool answered honestly ("There is no
     graded wager history for Argentine Primera yet"), the proof sat waiting for
     a win-loss record that was never coming, and this job failed on every run
     for a day. The tool was right and the test was wrong.

     Prefer a league the site actually grades; fall back to whatever is there. */
  const sport = await page.locator('#modelSport option').evaluateAll((options) => {
    const values = options.map((option) => option.value).filter(Boolean);
    const preferred = ['mlb', 'nfl', 'nba', 'nhl', 'ncaaf', 'ncaab'];
    for (const want of preferred) {
      const hit = values.find((v) => v.toLowerCase() === want)
        || values.find((v) => v.toLowerCase().includes(want));
      if (hit) return hit;
    }
    return values[0] || '';
  });
  if (!sport) throw new Error('Model Builder has no selectable sport.');
  await page.selectOption('#modelSport', sport);
  const chip = page.locator('#marketChips label, #marketChips button').first();
  await chip.waitFor({ state: 'visible', timeout: 15000 });
  // Quick Builder can preselect the first market. Keep it selected.
  if (!guided || !(await chip.locator('input').isChecked())) await chip.click();
  if (guided && !(await chip.locator('input').isChecked())) throw new Error('Market selection failed.');
  await page.click('#runBtn');

  /* A backtest must RESOLVE - into a record, or into the honest statement that
     this league has nothing graded to test against. Both are the tool working;
     a spinner that never resolves is the failure this guards. */
  const RESOLVED = /\d+-\d+|no graded wager history|nothing honest to backtest/i;
  await page.waitForFunction(
    () => /\d+-\d+|no graded wager history|nothing honest to backtest/i
      .test(document.getElementById('resultsBody').textContent),
    null, { timeout: 45000 });
  const comparison = page.locator('#resultsBody .compare-fold > summary');
  // Large samples open automatically. Closing the fold makes innerText empty.
  if (await comparison.count() && !await comparison.evaluate(summary => summary.parentElement.open)) {
    await comparison.click();
  }
  const results = await page.locator('#resultsBody').innerText();
  if (!RESOLVED.test(results)) throw new Error('Model Builder never resolved its backtest.');

  if (/\d+-\d+/.test(results)) {
    for (const [label, pattern] of [
      ['a units figure', /-?\d+(\.\d+)?u/],
      ['an ROI percentage', /ROI/i],
      ['a sample size', /Sample|graded|matching picks/i],
    ]) {
      if (!pattern.test(results)) throw new Error(`Model Builder backtest is missing ${label}.`);
    }
    // The comparison rows are what stop a bare record from reading as an edge.
    const rows = page.locator('#resultsBody .compare tbody tr');
    if (await rows.count() < 3 || !/Baseline/i.test(await rows.nth(1).innerText())
        || !/Random control|Chance range.*random samples/i.test(await rows.nth(2).innerText())) {
      throw new Error('Model Builder returned a record with no baseline or control to judge it against.');
    }
  } else if (!/optional|tracking period/i.test(results)) {
    /* An empty league still has to tell the member what to do next, or the
       panel is just a dead end wearing an explanation. */
    throw new Error('Model Builder said it had no history but offered no way forward.');
  }

  const text = await page.locator('body').innerText();
  if (/Login required|Checking access/i.test(text)) {
    throw new Error('Model Builder showed an access wall to a logged-out visitor.');
  }
  if (/lorem ipsum|under construction|coming soon/i.test(text)) {
    throw new Error('Model Builder contains placeholder copy.');
  }
  const claims = forbiddenClaims(text, /guaranteed winner|verified betting edge|guaranteed result/i);
  if (claims.length) throw new Error(`Model Builder showed a forbidden claim: ${claims[0]}`);
  // Saving and forward-tracking still belong behind an account.
  if ((await page.locator('a[href*="/login/"]').count()) === 0) {
    throw new Error('Model Builder did not route saving through login.');
  }
  return captureRoot('model-builder-live-browser-addressbar-proof.png');
}

async function verifyLinkedWorkflow(page, url, requiredText) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  const text = await page.locator('body').innerText();
  if (!new RegExp(requiredText, 'i').test(text)) throw new Error(`${url} did not render expected ${requiredText} workflow text.`);
  // Sentence-scoped for the same reason as the claim checks: /placeholder/ over
  // the whole body flagged the leaderboard explaining that it shows "a
  // placeholder cell instead of fabricating a number", which is the honest
  // behaviour this check exists to protect.
  const junk = forbiddenClaims(text, /fake user|fake stats|lorem ipsum|placeholder|under construction/i);
  if (junk.length) throw new Error(`${url} contains forbidden placeholder/fake text: ${junk[0]}`);
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: false, args: ['--window-size=1440,1100', '--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1320, height: 940 } });
  // MLB_PROOF_NO_WRITES_20261030: this proof runs against production on a
  // schedule. It reads pages and runs the simulator in the browser; it must not
  // write anything (archived runs, meter charges, analytics rows) as a visitor.
  if (process.env.TMR_ONLY_MLB_SIMULATOR === '1') await page.route('**/*', (route) => (route.request().method() === 'GET' || route.request().method() === 'HEAD'
    ? route.continue() : route.abort()));
  const consoleErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));
  // TRANSIENT_5XX_20260904. Chromium's console line for a failed request is
  // "Failed to load resource: the server responded with a status of 503 ()" and
  // carries NO url, so it can be neither attributed to a host nor rechecked.
  // Record the responses themselves, which do carry one.
  const serverErrors = new Map();
  page.on('response', (response) => {
    const status = response.status();
    if (status >= 500) serverErrors.set(response.url(), status);
  });
  try {
    if (process.env.TMR_ONLY_TRENDSPOTTER === '1') {
      const trendspotter = await verifyTrendspotter(page);
      const report = {
        checked_at: new Date().toISOString(),
        trendspotter_url: TREND_URL,
        screenshots: { trendspotter },
      };
      fs.writeFileSync(path.join(OUT_DIR, 'trendspotter-live-browser-proof.json'), JSON.stringify(report, null, 2));
      console.log(JSON.stringify(report, null, 2));
      return;
    }
    if (process.env.TMR_ONLY_MLB_SIMULATOR === '1') {
      await verifyMlbSimulatorGate(page);
      const mlbSimulator = await verifyMlbSimulator(page);
      const report = {
        checked_at: new Date().toISOString(),
        mlb_simulator_url: SIM_URL,
        screenshots: { mlbSimulator },
      };
      fs.writeFileSync(path.join(OUT_DIR, 'mlb-simulator-live-browser-proof.json'), JSON.stringify(report, null, 2));
      console.log(JSON.stringify(report, null, 2));
      return;
    }
    const hub = await verifyHubAndRoutes(page);
    const trendspotter = await verifyTrendspotter(page);
    await verifyMlbSimulatorGate(page);
    const mlbSimulator = await verifyMlbSimulator(page);
    const modelBuilder = await verifyModelBuilder(page);
    await verifyLinkedWorkflow(page, PUBLIC_RECORDS_URL, 'Handicappers|verified records|Discover');
    await verifyLinkedWorkflow(page, PICK_TRACKING_URL, 'sportsbook|Make Picks|Pick');
    await verifyLinkedWorkflow(page, LEADERBOARDS_URL, 'Leaderboards|rankings|Public results');
    // THIRD_PARTY vs PRODUCT, separated on purpose.
    //
    // The sportsbook calls site.api.espn.com directly from the browser, and
    // ESPN periodically CORS-blocks or drops that request. That turned this
    // proof red while every TMR-owned path was healthy: the board still
    // rendered its games from TMR's own API. A check that cries regression
    // when a third party sneezes gets ignored, and an ignored check hides the
    // real regression when it finally comes.
    //
    // Errors from hosts we do not own are reported as THIRD_PARTY_DEGRADED and
    // do NOT fail the run. Errors from TMR code or the TMR API still fail it.
    // The dependency problem is surfaced rather than swallowed: printed here,
    // and written into the artifact as third_party_degraded.
    const THIRD_PARTY_HOSTS = /site\.api\.espn\.com|espncdn\.com|googletagmanager\.com|google-analytics\.com|fonts\.googleapis\.com|fonts\.gstatic\.com/i;
    const NOISE = /favicon|Failed to load resource.*(404|net::ERR_BLOCKED_BY_CLIENT)/i;

    const meaningful = consoleErrors.filter((entry) => !NOISE.test(entry));
    const thirdParty = meaningful.filter((entry) => THIRD_PARTY_HOSTS.test(entry));
    // A bare "TypeError: Failed to fetch" carries no URL, so it cannot be
    // attributed by host. Excused ONLY when a third-party host also failed in
    // the same run, i.e. there is a known external cause for it. Otherwise it
    // is treated as a product error, which is what it usually is.
    const unattributable = meaningful.filter((entry) =>
      !THIRD_PARTY_HOSTS.test(entry) && /TypeError: Failed to fetch|net::ERR_FAILED/i.test(entry));
    const hardErrors = meaningful.filter((entry) =>
      !THIRD_PARTY_HOSTS.test(entry) &&
      !(thirdParty.length > 0 && unattributable.indexOf(entry) !== -1));

    if (thirdParty.length) {
      console.warn("THIRD_PARTY_DEGRADED (" + thirdParty.length + ") - not a TMR regression; the product path is verified above:");
      thirdParty.slice(0, 5).forEach((e) => console.warn("  " + e.slice(0, 160)));
    }
    // A 5xx is worth failing the build for when the endpoint is actually
    // broken, and worth nothing when Render cold-starts one request. The
    // Playwright suites already draw that line by retrying (CI_RETRIES_20260902
    // in playwright.config.cjs); this proof is a plain script with no retry, so
    // a single cold-start 503 on /api/users/<id>/avatar failed the whole
    // workflow while every endpoint answered 200 seconds later. Re-request each
    // URL that 5xx'd: still failing is a regression and still fails the run;
    // recovered is reported and does not.
    const recovered = [];
    const stillFailing = [];
    for (const [url, status] of serverErrors) {
      if (THIRD_PARTY_HOSTS.test(url)) { thirdParty.push(status + ' ' + url); continue; }
      let ok = false;
      for (let attempt = 0; attempt < 3 && !ok; attempt += 1) {
        // eslint-disable-next-line no-await-in-loop
        await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
        // Playwright's request context, not page.evaluate(fetch): the recheck
        // must not be able to fail for a CORS reason the browser tab would
        // impose, which would read as an outage that is not there.
        // eslint-disable-next-line no-await-in-loop
        const res = await page.request.get(url, { timeout: 20000 }).catch(() => null);
        ok = !!res && res.status() < 500;
      }
      (ok ? recovered : stillFailing).push(status + ' ' + url);
    }
    if (recovered.length) {
      console.warn('TRANSIENT_5XX (' + recovered.length + ') - answered normally on recheck, not a regression:');
      recovered.forEach((entry) => console.warn('  ' + entry));
    }
    if (stillFailing.length) {
      throw new Error('Server errors that did not recover on recheck:' + String.fromCharCode(10) + stillFailing.join(String.fromCharCode(10)));
    }

    // With every 5xx accounted for above, a bare status-only console line is no
    // longer evidence of anything this run has not already judged.
    const STATUS_ONLY = /^Failed to load resource: the server responded with a status of 5\d\d/i;
    const remaining = hardErrors.filter((entry) => !STATUS_ONLY.test(entry));
    if (remaining.length) throw new Error("Console errors detected (TMR-owned):" + String.fromCharCode(10) + remaining.join(String.fromCharCode(10)));

    const report = {
      checked_at: new Date().toISOString(),
      product_health: 'OK',
      third_party_degraded: thirdParty.length ? thirdParty.slice(0, 5) : null,
      transient_5xx_recovered: recovered.length ? recovered : null,
      tools_url: HUB_URL,
      trendspotter_url: TREND_URL,
      mlb_simulator_url: SIM_URL,
      model_builder_url: MODEL_URL,
      public_records_url: PUBLIC_RECORDS_URL,
      pick_tracking_url: PICK_TRACKING_URL,
      leaderboards_url: LEADERBOARDS_URL,
      screenshots: { hub, trendspotter, mlbSimulator, modelBuilder },
    };
    fs.writeFileSync(path.join(OUT_DIR, 'tools-live-browser-proof.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
