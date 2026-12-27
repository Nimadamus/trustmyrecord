/**
 * POST_RECORDS_20261225 -- the verified career record pill on ordinary Root Zoo posts.
 * No network: the shipped page's own card code runs in jsdom.
 *
 *   node tests/root-zoo-post-record-test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const zoo = read('root-zoo/zoo.js'), css = read('root-zoo/zoo.css');
const line = (name) => { const m = zoo.match(new RegExp('^const ' + name + '=.*$', 'm')); assert.ok(m, name); return m[0]; };
const span = (a, b) => { const x = zoo.indexOf(a), y = zoo.indexOf(b, x); assert.ok(x >= 0 && y > x, a); return zoo.slice(x, y); };
const dom = new JSDOM('<div id="out"></div>', { runScripts: 'outside-only', url: 'https://trustmyrecord.com/root-zoo/' });
const w = dom.window;
w.eval(`(()=>{const safe=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),icon=n=>'<svg data-i="'+n+'"></svg>',mark=()=>'';
 ${line('profile')}\n${span('function speaker(p){', 'const disclosure=')}\n${line('score')}
 window.head=p=>flair(p,recordPill(p));})()`);
const draw = (p) => { const o = w.document.querySelector('#out'); o.innerHTML = w.head({ username: 'BetLegend', display_name: 'Bet <Legend>', ...p }); return o; };
const nfl = { league: 'NFL', won: 12, lost: 7, push: 1, net_units: 4.5 };

let n = 0;
const check = (name, fn) => { fn(); n++; console.log('ok - ' + name); };
check('a matched sport shows that record and opens that sport on the profile', () => {
  const a = draw({ record: nfl }).querySelector('a.rec');
  assert.strictEqual(a.textContent, 'Career NFL: +4.50u · 12–7–1');
  assert.strictEqual(a.getAttribute('href'), '/profile/?user=BetLegend&sport=NFL');
  assert.ok(a.querySelector('.net.up') && a.querySelector('[data-i=badge-check]'));
});
check('no matched sport shows the career record and opens the full stats page', () => {
  const a = draw({ record: { league: null, won: 3, lost: 9, push: 0, net_units: -6.25 } }).querySelector('a.rec');
  assert.strictEqual(a.textContent, 'Career: −6.25u · 3–9'); assert.strictEqual(a.getAttribute('href'), '/profile/?user=BetLegend');
  assert.ok(a.querySelector('.net.down'));
});
check('units are left out when the server leaves them out', () => {
  const a = draw({ record: { league: 'NBA', won: 1, lost: 0, push: 0 } }).querySelector('a.rec');
  assert.strictEqual(a.textContent, 'Career NBA: 1–0');
});
check('no pill without graded picks, for a persona, for an official account, or from an older server', () => {
  for (const p of [{}, { record: null }, { record: { won: 0, lost: 0, push: 0 } }, { record: nfl, author_persona: { badge: 'TMR Persona' } }, { record: nfl, author_is_official_bot: true }]) assert.strictEqual(draw(p).innerHTML, '');
});
check('the pill sits beside the favorite team, which keeps its own button', () => {
  const o = draw({ record: nfl, favorite_team: 'San Francisco 49ers', favorite_team_known: true });
  assert.strictEqual(o.querySelectorAll('.fan').length, 1); assert.strictEqual(o.querySelectorAll('.fan > .flair').length, 2);
  assert.strictEqual(o.querySelector('button.flair').dataset.v, 'San Francisco 49ers');
  assert.strictEqual(draw({ favorite_team: 'My <b>', favorite_team_known: false }).querySelector('.flair.static').textContent, 'My <b>');
});
check('names are escaped, odd user names stay inside the link', () => {
  const a = draw({ username: 'a&b "c', record: nfl }).querySelector('a.rec');
  assert.strictEqual(a.getAttribute('href'), '/profile/?user=a%26b%20%22c&sport=NFL'); assert.match(a.title, /^Bet <Legend>: verified career NFL record/);
});
check('every post card draws it, and the row wraps instead of overflowing', () => {
  assert.ok(span('function card(p){', '// Remember public feed tabs only.').includes('${flair(p,(x=>x&&x+helpBtn)(recordPill(p))+streakPill(p))}'));
  assert.match(css, /\.fan\{flex-wrap:wrap;gap:6px 8px\}/);
});
console.log(n + ' passed');
