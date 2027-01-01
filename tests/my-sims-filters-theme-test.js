/**
 * MY_SIMS_FILTERS_THEME_20261130 -- /my-sims/ filters and dark theme.
 *
 *  1. Every row must be reachable from a filter other than All. A sim with no
 *     matched real game (data-status="none") or a game under review
 *     ("conflict") matched neither Final nor Pending, so it only ever showed
 *     under All. Those rows are never graded, so they get their own
 *     "Not graded" filter (they are not pending and must not be counted so).
 *  2. A filter with no matching rows rendered a blank list. It now says so.
 *  3. The page body is `tmr-dark`, but the page CSS was written for the old
 *     light layer: text colors sat under body.tmr-light (never matched) while
 *     cards were hard-coded #FFFFFF with #D6E1EC borders, so the dark page
 *     showed white cards with the dark theme's light text on them. Dark is now
 *     the default; the light look lives under html[data-tmr-theme="light"].
 *
 * jsdom, the real my-sims/index.html and my-sims.js, a fake API. No network.
 *
 *   node tests/my-sims-filters-theme-test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const HTML = read('my-sims/index.html');
const JS = read('static/js/my-sims.js');

const team = (abbr, name) => ({ abbr, name });
const wp = { away: 0.4, home: 0.6 };
const ITEMS = {
  final: { sport: 'nba', sim_day: '2026-11-28', away: team('BOS', 'Celtics'), home: team('NYK', 'Knicks'), call: 'home', win_probability: wp, hit: true,
    game: { status: 'final', start: '2026-11-29T00:30:00Z', final: { away: 99, home: 104 } } },
  pending: { sport: 'nba', sim_day: '2026-11-30', away: team('LAL', 'Lakers'), home: team('GSW', 'Warriors'), call: 'home', win_probability: wp, hit: null,
    game: { status: 'pending', start: '2026-12-01T03:00:00Z', final: null } },
  none: { sport: 'nhl', sim_day: '2026-11-30', away: team('MTL', 'Canadiens'), home: team('TOR', 'Maple Leafs'), call: 'home', win_probability: wp, hit: null, game: null },
  conflict: { sport: 'nhl', sim_day: '2026-11-27', away: team('BOS', 'Bruins'), home: team('NYR', 'Rangers'), call: 'home', win_probability: wp, hit: null,
    game: { status: 'conflict', start: '2026-11-28T00:00:00Z', final: null } },
};

async function boot(items, theme) {
  const dom = new JSDOM(HTML, { url: 'https://trustmyrecord.com/my-sims/', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  if (theme) w.document.documentElement.setAttribute('data-tmr-theme', theme);
  w.localStorage.setItem('trustmyrecord_token', 'tok');
  w.fetch = async () => ({ ok: true, status: 200, json: async () => ({ items, summary: { graded: 1, hits: 1, misses: 0, pending: 1 } }) });
  w.eval(JS);
  for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 5));
  const root = w.document.getElementById('msRoot');
  const buttons = () => [...root.querySelectorAll('.ms-filters button')];
  const click = (label) => { const b = buttons().find((x) => x.textContent.trim() === label); assert.ok(b, 'no "' + label + '" filter (have: ' + buttons().map((x) => x.textContent).join(', ') + ')'); b.click(); };
  const visibleRows = () => [...root.querySelectorAll('.ms-row')].filter((r) => r.style.display !== 'none');
  const emptyMsg = () => [...root.querySelectorAll('.ms-filter-empty')].find((e) => !e.hidden && e.style.display !== 'none');
  return { w, root, buttons, click, visibleRows, emptyMsg };
}

let failures = 0;
async function check(name, fn) {
  try { await fn(); console.log('  ok   ' + name); }
  catch (e) { failures++; console.error('  FAIL ' + name + '\n       ' + e.message); }
}

(async () => {
  console.log('\nmy sims filters and theme');

  await check('daily recap selects the nearest future start and latest eligible final across sports', async () => {
    const iso = hours => new Date(Date.now() + hours * 3600000).toISOString();
    const game = (base, hours, run) => ({ ...base, recorded_at: iso(run),
      simulated_score: { away: 90, home: 95 }, game: { ...base.game, start: iso(hours) } });
    const next = game(ITEMS.pending, 2, -5);
    const latest = game(ITEMS.final, -2, -4);
    const old = game(ITEMS.final, -22, -23);
    const waiting = game(ITEMS.pending, -1, -3);
    const p = await boot([game(ITEMS.pending, 9, -7), old, waiting, next, latest,
      game(ITEMS.final, -2, -1), game(ITEMS.conflict, -1, -2), { ...ITEMS.none, recorded_at: iso(-0.5) }]);
    const cards = p.root.querySelectorAll('.ms-daily button');
    assert.equal(cards.length, 2);
    assert.match(cards[0].textContent, /Latest final.*99.*104.*Your sim 90.*95/);
    assert.match(cards[1].textContent, /Up next/);
    assert.match(p.root.querySelector('.ms-sports a').href, /nhl-simulator/);
    p.w.HTMLElement.prototype.scrollIntoView = function () {};
    p.click('Not graded');
    cards[1].click();
    assert.equal(p.w.document.activeElement, p.root.querySelectorAll('.ms-row')[3]);
    cards[0].click();
    assert.equal(p.w.document.activeElement, p.root.querySelectorAll('.ms-row')[4]);
    p.w.close();
    const q = await boot([waiting, ITEMS.none]);
    assert.match(q.root.querySelector('.ms-daily').textContent, /Awaiting final/);
    assert.ok(!q.root.querySelector('.ms-daily').textContent.includes('Up next'));
    assert.match(q.root.querySelector('.ms-daily a').href, /sports-simulators.*today/);
    q.w.close();
  });

  await check('sport records use one pregame score per game and compose with status filters', async () => {
    const saved = { ...ITEMS.final, recorded_at: '2026-11-29T00:00:00Z', simulated_score: { away: 101, home: 103 },
      earlier_runs: [{ recorded_at: '2026-11-28T19:00:00Z', simulated_score: { away: 85, home: 104 } }] };
    const p = await boot([saved, ITEMS.pending, ITEMS.none, { ...saved, recorded_at: saved.game.start },
      { ...saved, simulated_score: { away: null, home: 105 } }]);
    const select = p.root.querySelector('select');
    const choose = sport => { select.value = sport; select.dispatchEvent(new p.w.Event('change')); };
    choose('nba');
    assert.equal(p.root.querySelectorAll('.ms-compare').length, 1);
    assert.equal(p.root.querySelectorAll('.ms-stat b')[1].textContent, '1-0');
    assert.match(p.root.querySelector('.ms-row .ms-history').textContent, /BOS 85/);
    assert.match(p.root.textContent, /Margin 3.0 .* Total 1.0/);
    assert.match(p.root.querySelector('.ms-sports a').href, /nba-simulator/);
    p.click('Pending');
    assert.equal(p.visibleRows().length, 1);
    choose('nhl');
    assert.ok(p.emptyMsg());
    p.click('Not graded');
    assert.equal(p.visibleRows().length, 1);
    choose('');
    p.click('All');
    assert.equal(p.visibleRows().length, 5);
    p.w.close();
  });

  await check('every row is reachable from a filter other than All (no-game and under-review rows included)', async () => {
    const p = await boot([ITEMS.final, ITEMS.pending, ITEMS.none, ITEMS.conflict]);
    const seen = new Set();
    p.buttons().map((b) => b.textContent.trim()).filter((l) => l !== 'All').forEach((label) => {
      p.click(label);
      p.visibleRows().forEach((r) => seen.add(r.querySelector('.ms-match').textContent));
    });
    const all = [...p.root.querySelectorAll('.ms-row')].map((r) => r.querySelector('.ms-match').textContent);
    const missing = all.filter((m) => !seen.has(m));
    assert.deepStrictEqual(missing, [], 'rows shown only under All: ' + missing.join(' | '));
    p.w.close();
  });

  await check('Pending lists only pending games; no-game rows sit under Not graded', async () => {
    const p = await boot([ITEMS.final, ITEMS.pending, ITEMS.none, ITEMS.conflict]);
    p.click('Pending');
    assert.deepStrictEqual(p.visibleRows().map((r) => r.getAttribute('data-status')), ['pending']);
    p.click('Not graded');
    assert.deepStrictEqual(p.visibleRows().map((r) => r.getAttribute('data-status')).sort(), ['conflict', 'none']);
    p.w.close();
  });

  await check('a filter with no matching rows says so instead of showing a blank list', async () => {
    const p = await boot([ITEMS.final]);
    p.click('Pending');
    assert.strictEqual(p.visibleRows().length, 0);
    assert.ok(p.emptyMsg(), 'blank list: no message when the Pending filter matches nothing');
    assert.ok(/pending/i.test(p.emptyMsg().textContent), 'message: ' + p.emptyMsg().textContent);
    p.click('All');
    assert.ok(!p.emptyMsg(), 'empty message still showing under All');
    p.w.close();
  });

  await check('dark page: no dead body.tmr-light rules, cards are not white, card text has its own light color', async () => {
    const css = (HTML.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '';
    const dead = (css.match(/body\.tmr-light[^{]*/g) || []).length;
    assert.ok(/<body[^>]*class="[^"]*tmr-dark/.test(HTML), 'page body is no longer tmr-dark; revisit this test');
    const p = await boot([ITEMS.final]);
    const cs = (sel) => p.w.getComputedStyle(p.root.querySelector(sel));
    const white = /^(rgb\(255, 255, 255\)|#fff(fff)?|white)$/i;
    const bad = [];
    if (dead) bad.push(dead + ' rule(s) scoped to body.tmr-light, which this tmr-dark page never matches');
    ['.ms-stat', '.ms-row'].forEach((s) => { const bg = cs(s).backgroundColor; if (white.test(bg)) bad.push(s + ' background ' + bg); });
    ['.ms-stat b', '.ms-match'].forEach((s) => { const c = cs(s).color; const m = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(c || ''); if (!m || Number(m[1]) < 128) bad.push(s + ' color "' + c + '" (not set by the page, or dark)'); });
    assert.deepStrictEqual(bad, []);
    p.w.close();
  });

  await check('light theme (html[data-tmr-theme="light"]): white cards with DARK, readable card text', async () => {
    const p = await boot([ITEMS.final], 'light');
    const cs = (sel) => p.w.getComputedStyle(p.root.querySelector(sel));
    const bg = cs('.ms-row').backgroundColor;
    assert.ok(/255, 255, 255|#fff/i.test(bg), '.ms-row background in light theme: ' + bg);
    // WCAG contrast of each card text color against the white card. Light-on-white
    // text (the dark theme's colors leaking into light mode) fails this.
    const lum = (c) => {
      const m = /^rgba?\((\d+), (\d+), (\d+)/.exec(c || ''); if (!m) return null;
      const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      return 0.2126 * f(+m[1]) + 0.7152 * f(+m[2]) + 0.0722 * f(+m[3]);
    };
    const bad = [];
    ['.ms-stat b', '.ms-match', '.ms-meta', '.ms-res'].forEach((sel) => {
      if (!p.root.querySelector(sel)) return bad.push(sel + ' missing');
      // jsdom does not inherit `color`: walk up to the first ancestor that sets one,
      // as a browser would (that is where the dark theme's light text came from).
      let n = p.root.querySelector(sel), c = '';
      for (; n && n.nodeType === 1; n = n.parentElement) { c = p.w.getComputedStyle(n).color; if (/^rgb/.test(c)) break; }
      const L = lum(c);
      const ratio = L === null ? 0 : 1.05 / (L + 0.05);
      if (L === null) bad.push(sel + ': no text color set by the page in light theme (inherits the dark theme light body text onto a white card)');
      else if (ratio < 4.5) bad.push(sel + ' color "' + c + '" contrast ' + ratio.toFixed(2) + ':1 on white');
    });
    assert.deepStrictEqual(bad, []);
    p.w.close();
  });

  console.log(failures ? '\n' + failures + ' failing check(s)\n' : '\nall checks passed\n');
  process.exit(failures ? 1 : 0);
})();
