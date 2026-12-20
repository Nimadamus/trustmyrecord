#!/usr/bin/env node

/**
 * MLB SIMULATOR - RESULT LEGIBILITY GUARD   LIGHT_SURFACE_20260831
 * =============================================================================
 * The bug this locks: tmr-theme-a.css paints the whole site's ink a pale blue
 * for the dark shell, using blanket element rules (`table td`, `th`, `p`, `li`,
 * `small`). Inside the simulator's WHITE cards - the line score, the batting and
 * pitching tables, the lineup/roster source bars - that same ink landed at
 * 1.25:1 to 1.49:1. Every number was in the DOM and none of it was readable.
 *
 * Screenshots proved the fix once. This proves it on every run, and it is the
 * same check against localhost or against production:
 *
 *   node tests/mlb-simulator-legibility-test.cjs
 *   node tests/mlb-simulator-legibility-test.cjs --site https://trustmyrecord.com
 *
 * Method. For each text node inside the result components it walks the ancestor
 * chain compositing background-color over background-color until it reaches an
 * opaque one, then computes the WCAG contrast ratio. Where a gradient or a
 * background image intervenes the true painted colour is not derivable from the
 * CSSOM, so that element is reported as indeterminate and skipped rather than
 * guessed - a guessed pass is worse than no check. The white cards this test
 * targets are solid-filled, so the coverage assertion below still bites.
 *
 * Threshold is WCAG AA for body text (4.5:1). Large/bold display text would be
 * allowed 3:1, but everything here is small tabular data, so one bar applies.
 */

const assert = require('assert');
const { chromium } = require('playwright');

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i !== -1 ? process.argv[i + 1] : fallback;
}

const SITE = arg('--site', 'http://127.0.0.1:8899').replace(/\/$/, '');
const MIN = Number(arg('--min', '4.5'));

// Sample painted backgrounds on the current broadcast scoreboard. Hide only
// glyph paint for the screenshot so gradients and team colors remain intact.
async function scoreboardBackground(page) {
  const board = page.locator('#topScoreboard .bcr-score');
  if (!await board.count()) return null;
  await board.scrollIntoViewIfNeeded();
  const style = await page.addStyleTag({content:
    '#topScoreboard .bcr-score *{-webkit-text-fill-color:transparent!important;text-shadow:none!important}'});
  try {
    return (await board.screenshot({animations:'disabled', scale:'css'})).toString('base64');
  } finally { await style.evaluate(s => s.remove()); }
}

const PAGE_JS = async (background) => {
  let canvas, rect;
  if (background) {
    const image = new Image();
    image.src = 'data:image/png;base64,' + background;
    await image.decode();
    const c = document.createElement('canvas');
    c.width = image.width; c.height = image.height;
    canvas = c.getContext('2d', {willReadFrequently:true});
    canvas.drawImage(image, 0, 0);
    rect = document.querySelector('#topScoreboard .bcr-score').getBoundingClientRect();
  }
  const parse = (s) => {
    const m = String(s || '').match(/[\d.]+/g);
    if (!m) return null;
    return [Number(m[0]), Number(m[1]), Number(m[2]), m.length > 3 ? Number(m[3]) : 1];
  };
  const over = (fg, bg) => [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3])).concat(1);
  const lum = (c) => {
    const a = [0, 1, 2].map((i) => {
      const v = c[i] / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  };

  function ground(el) {
    let e = el;
    let acc = null;
    while (e) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return { indeterminate: true };
      const c = parse(cs.backgroundColor);
      if (c && c[3] > 0) {
        acc = acc ? over(acc, c) : c;
        if (acc[3] >= 0.999 || c[3] >= 0.999) return { rgb: acc.slice(0, 3) };
      }
      e = e.parentElement;
    }
    return { rgb: [255, 255, 255] };
  }

  const SCOPES = [
    ['projected runs', '#topScoreboard .bcr-score .bcr-tile'],
    ['team labels', '#topScoreboard .bcr-score .bcr-city, #topScoreboard .bcr-score .bcr-nick'],
    ['line score', '.sb-table td, .sb-table th, .box-score-table td, .box-score-table th'],
    ['final score card', '#boxScoreMatchupCard *'],
    ['batting / pitching tables', '.player-box-table td, .player-box-table th'],
    ['source + notice bars', '.player-source-note, .box-score-honesty, .box-score-disclaimer, .lineup-freshness-note'],
    ['section headers', '.player-box-score-content > h4'],
    ['export buttons', '#copyBoxScoreButton, #saveBoxScoreButton'],
    ['play by play', '.pbp-text, .pbp-meta, .pbp-score, .pbp-half-label'],
  ];

  const out = [];
  SCOPES.forEach(([scope, sel]) => {
    document.querySelectorAll(sel).forEach((el) => {
      const txt = (el.textContent || '').trim();
      if (!txt) return;
      if (el.children.length && !el.matches('button')) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const fg = parse(cs.color);
      if (!fg) return;
      const g = ground(el);
      if (canvas && (scope === 'projected runs' || scope === 'team labels')) {
        const range = document.createRange();
        range.selectNodeContents(el);
        const bounds = range.getBoundingClientRect();
        let worst = Infinity;
        for (const x of [.1,.3,.5,.7,.9]) for (const y of [.25,.5,.75]) {
          const rgb = Array.from(canvas.getImageData(Math.floor(bounds.x-rect.x+x*bounds.width),
            Math.floor(bounds.y-rect.y+y*bounds.height),1,1).data).slice(0,3);
          const a = lum(over(fg,rgb)), b = lum(rgb);
          const ratio = (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
          if (ratio < worst) { worst = ratio; g.rgb = rgb; }
        }
        g.indeterminate = false;
      }
      if (g.indeterminate) { out.push({ scope, txt: txt.slice(0, 24), indeterminate: true }); return; }
      const f = fg[3] < 1 ? over(fg, g.rgb.concat(1)) : fg;
      const l1 = lum(f);
      const l2 = lum(g.rgb);
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      out.push({
        scope,
        txt: txt.slice(0, 24),
        fg: cs.color,
        bg: 'rgb(' + g.rgb.map(Math.round).join(',') + ')',
        size: cs.fontSize,
        ratio: Math.round(ratio * 100) / 100,
      });
    });
  });
  return out;
};

(async () => {
  const browser = await chromium.launch({ headless:true });
  const page = await browser.newPage({ serviceWorkers:'block', viewport: { width: 1440, height: 1000 } });
  await require('./analytics-guard.cjs').isolateAnalytics(page.context());
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 160)); });

  await page.goto(SITE + '/mlb-simulator/', { waitUntil: 'load', timeout: 120000 });
  await page.waitForTimeout(6000);

  // The run gate intercepts the button for logged-out visitors; its documented
  // kill switch is used here so the test never needs a session.
  await page.evaluate(() => {
    window.SIM_GATE_FLAGS = window.SIM_GATE_FLAGS || {};
    window.SIM_GATE_FLAGS.gate = false;
    window.SIM_GATE_FLAGS.autoSave = false;
  });

  const opts = await page.$eval('#awayTeamSelect', (e) => e.options.length);
  assert.ok(opts > 2, 'team selectors populated (' + opts + ' options)');
  await page.evaluate(() => document.querySelectorAll('details.bc-set').forEach((d) => { d.open = true; }));
  await page.evaluate(() => {
    ['#awayTeamSelect', '#homeTeamSelect'].forEach((id, i) => {
      const s = document.querySelector(id); s.selectedIndex = i + 1; s.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });
  await page.waitForTimeout(2500);
  await page.click('#runSimulationButton');

  await page.waitForFunction(
    () => document.querySelector('#boxScorePanel')
      && document.querySelector('#boxScorePanel').dataset.boxScoreState === 'projected',
    null, { timeout: 120000 },
  );
  await page.waitForTimeout(1500);

  const background = await scoreboardBackground(page);
  const rows = await page.evaluate(PAGE_JS, background);
  const measured = rows.filter((r) => !r.indeterminate);
  const skipped = rows.filter((r) => r.indeterminate);
  const failures = measured.filter((r) => r.ratio < MIN);

  const byScope = {};
  measured.forEach((r) => {
    if (!byScope[r.scope] || r.ratio < byScope[r.scope].ratio) byScope[r.scope] = r;
  });

  console.log('site: ' + SITE);
  Object.keys(byScope).sort().forEach((s) => {
    const w = byScope[s];
    console.log('  ' + s.padEnd(26) + ' worst ' + String(w.ratio).padStart(6)
      + ':1  ' + w.fg + ' on ' + w.bg + '  "' + w.txt + '"');
  });
  console.log('  measured ' + measured.length + ' text nodes, ' + skipped.length + ' indeterminate (gradient ground)');

  if (failures.length) {
    failures.slice(0, 15).forEach((f) => {
      console.error('  FAIL ' + f.ratio + ':1  ' + f.fg + ' on ' + f.bg
        + '  [' + f.scope + '] "' + f.txt + '"');
    });
  }
  assert.strictEqual(failures.length, 0,
    failures.length + ' text node(s) below ' + MIN + ':1 inside the simulator result components');

  // Coverage: an empty or barely-populated sample would pass vacuously.
  if (background) {
    const scores = measured.filter(r => r.scope === 'projected runs');
    assert.ok(scores.length === 2 && scores.every(s => /^\d+$/.test(s.txt)), 'both projected team scores must be readable');
    assert.ok(measured.filter(r => r.scope === 'team labels').length >= 2, 'both teams need labels');
  }
  const need = background ? ['projected runs','team labels'] : ['line score'];
  need.forEach((s) => {
    const n = measured.filter((r) => r.scope === s).length;
    assert.ok(n > 0, 'measured at least one node in "' + s + '" (got ' + n + ')');
  });
  assert.ok(rows.length >= 150,
    'sampled the full result surface (' + rows.length + ' nodes)');

  const ours = errors.filter((e) => !/espn|favicon|fonts\.|analytics|onrender|net::ERR|403|Failed to load resource/i.test(e));
  assert.strictEqual(ours.length, 0, 'no page errors: ' + ours.slice(0, 3).join(' | '));

  await browser.close();
  console.log('mlb-simulator-legibility-test: ok');
})().catch((e) => { console.error(e && e.message ? e.message : e); process.exit(1); });
