#!/usr/bin/env node
'use strict';

/**
 * nba-nhl-simulator-controls-test.cjs -- drive the controls a visitor actually
 * touches, against local servers so production is never involved.
 *
 * Everything checked here was, until this release, either absent from the page
 * or wired to nothing: the player-range tab told visitors to enable something no
 * control enabled, holding a player out could not be expressed at all because
 * the rotation was published without ids, and a hockey scratch had no server
 * support whatsoever. A feature that exists only in the API is not a feature, so
 * these check the click rather than the endpoint.
 */

const path = require('path');
const http = require('http');
const fs = require('fs');
const assert = require('assert');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
// TMR_BACKEND points the test at another checkout (a release worktree, for example).
const BACKEND = path.resolve(process.env.TMR_BACKEND || path.join(ROOT, '../trustmyrecord-backend'));

function startApi() {
  const express = require(path.join(BACKEND, 'node_modules', 'express'));
  const app = express();
  app.use((req, res, next) => { res.set('Access-Control-Allow-Origin', '*'); next(); });
  app.use('/', require(path.join(BACKEND, 'routes', 'nbaPublic')));
  app.use('/', require(path.join(BACKEND, 'routes', 'nhlPublic')));
  return new Promise((r) => {
    const s = app.listen(0, () => r({ server: s, port: s.address().port }));
  });
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml',
};

function startStatic() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((r) => {
    server.listen(0, () => r({ server, port: server.address().port }));
  });
}

async function openTab(page, label) {
  // A MISSING TAB MUST FAIL HERE, not three assertions later.
  //
  // This used to click nothing and carry on when the label did not exist, so
  // renaming "Box score" to "Full box score" turned every check that followed
  // into a check of whichever pane happened to still be open -- and the failure
  // it eventually produced named the wrong thing entirely.
  const found = await page.evaluate((l) => {
    const b = [...document.querySelectorAll('#result .tabs button')]
      .find((x) => x.textContent.trim() === l);
    if (!b) return false;
    b.click();
    return true;
  }, label);
  assert.ok(found, 'no section called "' + label + '" on this page');
  await page.waitForTimeout(500);
}

async function runOnce(page) {
  await page.click('#runBtn');
  await page.waitForFunction(
    () => {
      const r = document.querySelector('#result');
      return r && r.textContent.length > 800;
    },
    null, { timeout: 60000 },
  );
  await page.waitForTimeout(900);
}

async function check(browser, sport, url, apiPort) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1440, height: 900 } });
  const errors = [];
  if (apiPort) {
    await ctx.addInitScript((p) => { window.TMR_SIM_API_HOST = 'http://127.0.0.1:' + p; }, apiPort);
  }
  /* A guest gets one run a day and this test needs three, so it signs in as a Pro
     member against canned answers. Nothing else may reach the live API: reads that
     are not the simulators come back empty and nothing is ever written. */
  if (apiPort) {
    await ctx.addInitScript(() => {
      ['trustmyrecord_token', 'accessToken'].forEach((k) => localStorage.setItem(k, 'test-pro'));
    });
    await ctx.route('**/api.trustmyrecord.com/**', (route) => {
      const p = new URL(route.request().url()).pathname;
      const member = { id: 1, username: 'test_pro', is_premium: true };
      let body = {};
      if (/\/simulator-runs\/status/.test(p)) body = { metered: false, unlimited: true, freeAvailable: true };
      else if (/\/simulator-runs\//.test(p)) body = { metered: false, unlimited: true, runId: null };
      else if (/\/(auth|users)\/me$/.test(p)) body = { user: member };
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
        body: JSON.stringify(body),
      });
    });
  }
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e.message)));
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(
    () => document.querySelector('#homeTeam') && document.querySelector('#homeTeam').options.length > 5,
    null, { timeout: 60000 },
  );

  await page.evaluate(() => {
    const a = document.querySelector('#awayTeam');
    const h = document.querySelector('#homeTeam');
    const real = (s) => [...s.options].filter((o) => o.value);
    a.value = real(a)[0].value;
    h.value = real(h)[1].value;
    a.dispatchEvent(new Event('change', { bubbles: true }));
    h.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.waitForTimeout(1200);
  await runOnce(page);

  /* 1. PLAYER RANGES ARE REAL, and carry a line the visitor can type into. */
  await openTab(page, 'Player ranges');
  const props = await page.evaluate(() => {
    const host = document.querySelector('#result .tabs').nextElementSibling;
    return {
      text: host.textContent.slice(0, 200),
      rows: host.querySelectorAll('tbody tr').length,
      inputs: host.querySelectorAll('input.lineinput').length,
      markets: [...host.querySelectorAll('.propbar select option')].map((o) => o.textContent),
      anyPercent: /%/.test(host.textContent),
    };
  });
  assert.ok(!/Run a simulation with them enabled/i.test(props.text),
    sport + ' player ranges still tells the visitor to enable something');
  assert.ok(props.rows >= 5, sport + ' player ranges has only ' + props.rows + ' rows');
  assert.ok(props.inputs >= 5, sport + ' player ranges has no line inputs');
  assert.ok(props.markets.length >= 4, sport + ' offers only ' + props.markets.length + ' markets');
  assert.ok(props.anyPercent, sport + ' player ranges shows no probabilities');

  /* 2. TYPING A LOWER LINE MUST RAISE THE OVER CHANCE. */
  const moved = await page.evaluate(() => {
    const read = () => {
      const host = document.querySelector('#result .tabs').nextElementSibling;
      const row = host.querySelector('tbody tr');
      const cells = [...row.children].map((c) => c.textContent.trim());
      const pcts = cells.filter((c) => /%$/.test(c));
      return pcts.length ? parseFloat(pcts[0]) : null;
    };
    const before = read();
    const host = document.querySelector('#result .tabs').nextElementSibling;
    const input = host.querySelector('tbody tr input.lineinput');
    input.value = String(parseFloat(input.value) - 5);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return new Promise((r) => setTimeout(() => r({ before, after: read() }), 300));
  });
  assert.ok(moved.before !== null && moved.after !== null,
    sport + ' could not read an over percentage');
  assert.ok(moved.after > moved.before,
    sport + ' lowering the line did not raise the over chance ('
    + moved.before + ' -> ' + moved.after + ')');

  /* 3. HOLDING A PLAYER OUT re-runs and reports what it changed. */
  const availTab = sport === 'NBA' ? 'Availability' : 'Lineups';
  await openTab(page, availTab);
  const lenBefore = await page.evaluate(() => document.querySelector('#result').textContent.length);
  const held = await page.evaluate(() => {
    const host = document.querySelector('#result .tabs').nextElementSibling;
    const btn = host.querySelector('button.outbtn');
    if (!btn) return null;
    const name = btn.closest('tr').children[0].textContent.trim();
    btn.click();
    return name;
  });
  assert.ok(held, sport + ' has no hold-out control in ' + availTab);
  await page.waitForFunction(
    (n) => {
      const r = document.querySelector('#result');
      return r && r.textContent.length > 800 && r.textContent.length !== n;
    },
    lenBefore, { timeout: 60000 },
  );
  await page.waitForTimeout(1200);
  await openTab(page, availTab);
  const after = await page.evaluate(() => {
    const host = document.querySelector('#result .tabs').nextElementSibling;
    const all = document.querySelector('#result').textContent;
    return {
      pressed: host.querySelectorAll('button.outbtn.on').length,
      reported: /moved the projected margin by/.test(all),
      reset: !![...document.querySelectorAll('#result button')]
        .find((x) => /Put everybody back|Dress everybody/.test(x.textContent)),
    };
  });
  assert.strictEqual(after.pressed, 1, sport + ' hold-out did not stay pressed');
  assert.ok(after.reported, sport + ' never reported what holding ' + held + ' out did');
  assert.ok(after.reset, sport + ' offers no way to undo a hold-out');

  /* 3b. A MINUTES RESTRICTION is a different question from sitting a man, and
         basketball offers it. Cap somebody and the rotation must re-deal the
         minutes he loses. */
  if (sport === 'NBA') {
    const capped = await page.evaluate(() => {
      const host = document.querySelector('#result .tabs').nextElementSibling;
      const rows = [...host.querySelectorAll('tbody tr')];
      const row = rows.find((r) => !r.querySelector('button.outbtn.on')
        && r.querySelector('input.lineinput'));
      if (!row) return null;
      const input = row.querySelector('input.lineinput');
      const name = row.children[0].textContent.trim();
      input.value = '12';
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return { name };
    });
    assert.ok(capped, 'NBA has no minutes control in ' + availTab);
    await page.waitForTimeout(4000);
    await page.waitForFunction(
      () => {
        const r = document.querySelector('#result');
        return r && r.textContent.length > 800;
      },
      null, { timeout: 60000 },
    );
    // THE BOX SCORE IS THE EVIDENCE, not the availability table. That table
    // lists each man's season minutes from the team feed, which a scenario does
    // not touch and never should -- his average is not what changed. What
    // changed is the game, so the game is what gets checked.
    await openTab(page, 'Projected Box Score');
    const nowMin = await page.evaluate((name) => {
      const host = document.querySelector('#result .tabs').nextElementSibling;
      const row = [...host.querySelectorAll('tbody tr')]
        .find((r) => r.children[0].textContent.trim().indexOf(name) === 0);
      if (!row) return null;
      const cells = [...row.children].map((c) => parseFloat(c.textContent));
      return cells.find((v) => Number.isFinite(v));
    }, capped.name);
    assert.ok(nowMin !== null,
      'NBA capped ' + capped.name + ' and he vanished from the box score');
    assert.ok(nowMin <= 12.2,
      'NBA capped ' + capped.name + ' at 12 and he played ' + nowMin);
  }

  /* 4. THE HELD-OUT PLAYER IS ACTUALLY ABSENT from the game that was played. */
  await openTab(page, 'Projected Box Score');
  // The projected box lists the men expected to play. A held-out man gets no line;
  // step 3 already checked that the page says what holding him out changed.
  const boxState = await page.evaluate((name) => {
    const host = document.querySelector('#result .tabs').nextElementSibling;
    const played = [...host.querySelectorAll('tbody tr')]
      .some((tr) => tr.children[0].textContent.trim().indexOf(name) === 0);
    return { played: played };
  }, held);
  assert.ok(!boxState.played, sport + ' held ' + held + ' out and then played him anyway');

  /* 5. ONE PREDICTION. No single played-out game is offered or shown. */
  const one = await page.evaluate(() => {
    const r = document.querySelector('#result');
    return {
      single: !!document.querySelector('#simSeg button[data-sims="1"]'),
      tabs: [...r.querySelectorAll('.tabs button')].map((b) => b.textContent.trim()),
      text: r.textContent,
    };
  });
  assert.ok(!one.single, sport + ' still offers a single-game run');
  for (const gone of ['Full box score', 'Game summary']) {
    assert.ok(one.tabs.indexOf(gone) < 0, sport + ' still offers "' + gone + '"');
  }
  assert.ok(/Projected\s*(score|final)/i.test(one.text), sport + ' does not label the projected score');
  assert.ok(!/One game, played out|Simulated final/i.test(one.text),
    sport + ' shows a played-out game beside the projection');

  assert.deepStrictEqual(errors, [], sport + ' threw in the browser: ' + errors.join(' | '));
  console.log('  ok  ' + sport + ': ranges answer a typed line, ' + held
    + ' held out and absent from the box score, one prediction shown');
  await page.close();
  await ctx.close();
}

/**
 * --production runs the identical checks against the deployed site instead of
 * local servers. The local run proves the code is right; only this proves the
 * thing visitors touch is right, and the two have disagreed before -- the local
 * harness passed for the whole period both pages were returning 404.
 */
const PRODUCTION = process.argv.includes('--production');

(async function main() {
  const api = PRODUCTION ? null : await startApi();
  const stat = PRODUCTION ? null : await startStatic();
  const origin = PRODUCTION
    ? 'https://trustmyrecord.com'
    : 'http://127.0.0.1:' + stat.port;
  const apiPort = PRODUCTION ? null : api.port;
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    await check(browser, 'NBA', origin + '/nba-simulator/', apiPort);
    await check(browser, 'NHL', origin + '/nhl-simulator/', apiPort);
  } finally {
    await browser.close();
    if (api) api.server.close();
    if (stat) stat.server.close();
  }
  console.log('PASS  every control on both simulators does what it says'
    + (PRODUCTION ? ', in production' : ''));
}());
