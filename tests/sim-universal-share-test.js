'use strict';
/**
 * Universal simulator share sheet. No network.
 *   node tests/sim-universal-share-test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
let n = 0;
const ok = (label, cond, detail) => { assert.ok(cond, label + (detail ? ' :: ' + detail : '')); n += 1; };

const shareCtx = { console, btoa, atob, unescape, escape, encodeURIComponent, decodeURIComponent, URL };
vm.runInNewContext(read('static/js/tmr-sim-share.js'), shareCtx);
const S = shareCtx.TMRSimShare;

const game = {
  kind: 'game', sport: 'nhl', title: 'Boston Bruins at Toronto Maple Leafs',
  away: { name: 'Boston Bruins', abbr: 'BOS', score: 3, winProb: 0.42, logo: 'https://example.com/bos.png' },
  home: { name: 'Toronto Maple Leafs', abbr: 'TOR', score: 4, winProb: 0.58, logo: 'https://example.com/tor.png' },
  projected: { away: '2.8', home: '3.4' }, sims: 10000, seed: '884422', model: 'nhl-2026.4',
  spread: 'TOR -1.5', total: '6.5',
  username: 'secret-user', email: 'a@b.c', token: 'sekret',
  params: { seed: '884422', email: 'a@b.c', token: 'sekret', venue: 'home' },
};

const d = S.encode(game);
const back = S.decode(d);
ok('payload roundtrip keeps the score', back.away.score === 3 && back.home.score === 4 && back.home.abbr === 'TOR');
ok('payload roundtrip keeps seed, count and model', back.seed === '884422' && back.sims === 10000 && back.model === 'nhl-2026.4');
ok('payload drops account fields', !/secret-user|a@b\.c|sekret/.test(JSON.stringify(S.decode(d))) && back.params.email == null && back.params.token == null && back.params.venue === 'home');
ok('primary link is the snapshot, not a fresh simulator', /\/sim\/r\/\?d=/.test(S.primaryUrl(game)));
ok('archive link wins when the run page exists', S.primaryUrl(Object.assign({}, game, { archiveUrl: 'https://trustmyrecord.com/nhl-simulator/results/run/?id=42' })) === 'https://trustmyrecord.com/nhl-simulator/results/run/?id=42');
ok('x text stays within the line budget', S.xText(game).length <= 250 && /Not a real result/.test(S.xText(game)));
ok('full text carries the score, the disclaimer and the link', /BOS 3, TOR 4/.test(S.fullText(game)) && /not a real game/i.test(S.fullText(game)) && /\/sim\/r\/\?d=/.test(S.fullText(game)));
const intents = S.intents(game);
ok('x, facebook, reddit and whatsapp intents', /twitter\.com\/intent\/tweet/.test(intents.x) && /facebook\.com\/sharer/.test(intents.facebook) && /reddit\.com\/submit/.test(intents.reddit) && /api\.whatsapp\.com\/send/.test(intents.whatsapp));
ok('x intent puts the link in url, not only in the text', /[?&]url=/.test(intents.x) && /[?&]text=/.test(intents.x));
ok('outbound links are tagged and carry no account', /utm_campaign=tmr_sim_share/.test(decodeURIComponent(intents.x)) && !/sekret|secret-user/.test(intents.x + intents.whatsapp));

const nfl = S.fromNfl({ matchup: 'GB @ CHI', away: 'GB', home: 'CHI', awayName: 'Packers', homeName: 'Bears', score: { away: 17, home: 24 }, awayWP: 0.31, homeWP: 0.69, sims: 10000, seed: '7', awayLogo: 'https://a.espncdn.com/i/teamlogos/nfl/500/gb.png', homeLogo: 'https://a.espncdn.com/i/teamlogos/nfl/500/chi.png', projected: { away: 19.2, home: 22.4 } }, 'https://trustmyrecord.com/nfl-simulator/results/run/?id=9');
ok('nfl adapter keeps both logos and the archived link', /gb\.png/.test(nfl.away.logo) && /chi\.png/.test(nfl.home.logo) && nfl.archiveUrl.indexOf('id=9') > 0 && nfl.home.score === 24);

const season = S.fromSeasonResult('nba', { runs: 10000, seed: 3, teams: [{ name: 'Celtics', abbr: 'BOS', wins_mean: 58.2, playoffs: 0.99, champion: 0.22, logo: 'https://example.com/bos.png' }, { name: 'Knicks', abbr: 'NYK', wins_mean: 51, playoffs: 0.8, champion: 0.09 }] }, { seed: 3, kind: 'season' });
ok('season adapter leads with the champion rate', season.champion.name === 'Celtics' && season.sims === 10000 && season.rows[0].stat === '58.2 wins');

const pages = ['nhl-simulator/index.html', 'nba-simulator/index.html', 'nfl-simulator/index.html', 'mlb-simulator/index.html', 'nhl-season-simulator/index.html', 'nba-season-simulator/index.html', 'nfl-season-simulator/index.html', 'mlb-season-simulator/index.html', 'nhl-playoff-simulator/index.html', 'nba-playoff-simulator/index.html', 'nfl-playoff-simulator/index.html', 'mlb-playoff-simulator/index.html', 'mlb-playoff-odds/index.html'];
pages.forEach((p) => ok(p + ' loads the shared sheet', read(p).indexOf('/static/js/tmr-sim-share.js') > 0 && read(p).indexOf('tmr-sim-share.css') > 0));
['mlb-game-simulator/index.html', 'mlb-predictions-simulator/index.html', 'mlb-simulation-predictions/index.html'].forEach((p) => {
  if (fs.existsSync(path.join(ROOT, p))) ok(p + ' is not treated as a simulator', read(p).indexOf('tmr-sim-share.js') < 0);
});
ok('sitemap does not list the snapshot page', read('sitemap.xml').indexOf('/sim/r/') < 0);
ok('snapshot page adds no robots directive', !/name="robots"|noindex/i.test(read('sim/r/index.html')));
const robotsBefore = read('robots.txt');
ok('robots.txt has no snapshot rule added', robotsBefore.indexOf('sim/r') < 0);

/* Worker: crawlers get this game's tags, and the page title/canonical stay. */
const origin = read('sim/r/index.html');
const workerSrc = read('workers/share-meta/worker.js').replace('export default', 'globalThis.__worker =');
function loadWorker(fetchImpl) {
  const ctx = { HTMLRewriter: Rewriter, Response: Response2, URL, AbortController, setTimeout, clearTimeout, fetch: fetchImpl, console, atob, btoa, escape, unescape, encodeURIComponent, decodeURIComponent };
  ctx.globalThis = ctx;
  vm.runInNewContext(workerSrc, ctx);
  return ctx.__worker;
}
class Rewriter {
  constructor() { this.rules = []; }
  on(selector, handler) { this.rules.push({ selector, handler }); return this; }
  transform(response) {
    const rules = this.rules;
    return { status: response.status, headers: response.headers, body: (async () => {
      let html = await response.text();
      for (const { selector, handler } of rules) {
        if (selector === 'head') {
          let add = '';
          handler.element({ append: (s) => { add += s; } });
          html = html.replace('</head>', add + '</head>');
          continue;
        }
        let re = null;
        if (selector === 'title') re = /<title>[\s\S]*?<\/title>\s*/gi;
        else if (selector === 'meta[name="description"]') re = /<meta\s+name="description"[^>]*>\s*/gi;
        else if (selector === 'meta[property^="og:"]') re = /<meta\s+property="og:[^"]*"[^>]*>\s*/gi;
        else if (selector === 'meta[name^="twitter:"]') re = /<meta\s+name="twitter:[^"]*"[^>]*>\s*/gi;
        else if (selector === 'link[rel="canonical"]') re = /<link\s+rel="canonical"[^>]*>\s*/gi;
        else throw new Error('selector not modelled: ' + selector);
        html = html.replace(re, (m) => { let removed = false; handler.element({ remove: () => { removed = true; } }); return removed ? '' : m; });
      }
      return html;
    })() };
  }
}
class Headers2 {
  constructor(o) { this.m = new Map(Object.entries(o || {})); }
  get(k) { return this.m.get(String(k).toLowerCase()) || null; }
  set(k, v) { this.m.set(String(k).toLowerCase(), v); }
}
class Response2 {
  constructor(body, init) {
    this.bodyValue = body;
    this.status = (init && init.status) || 200;
    const h = init && init.headers;
    this.headers = h && typeof h.get === 'function' ? h : new Headers2(h || {});
    this.ok = this.status >= 200 && this.status < 300;
  }
  async text() { return typeof this.bodyValue === 'string' ? this.bodyValue : await this.bodyValue; }
}
(async () => {
  const worker = loadWorker(async () => new Response2(origin, { headers: new Headers2({ 'content-type': 'text/html; charset=utf-8' }) }));
  ok('worker decodes the same payload', worker.decodePayload(d).home.score === 4 && worker.decodePayload(d).seed === '884422');
  const shared = await worker.fetch({ method: 'GET', url: 'https://trustmyrecord.com/sim/r/?d=' + d });
  const html = await shared.text();
  ok('snapshot og title is this game', /og:title" content="Simulated NHL: BOS 3, TOR 4"/.test(html));
  ok('snapshot og image is a PNG (not SVG)', html.indexOf('og:image" content="https://trustmyrecord.com/static/og/og-home.png') > 0 && html.indexOf('card.svg') < 0);
  ok('snapshot canonical is untouched', (html.match(/rel="canonical"/g) || []).length === 1 && html.indexOf('href="https://trustmyrecord.com/sim/r/"') > 0);
  ok('snapshot title tag is untouched', (html.match(/<title>/g) || []).length === 1 && html.indexOf('<title>Shared simulation | TrustMyRecord</title>') > 0);
  ok('snapshot adds no robots tag', (html.match(/name="robots"/g) || []).length === (origin.match(/name="robots"/g) || []).length);
  const bare = await worker.fetch({ method: 'GET', url: 'https://trustmyrecord.com/sim/r/' });
  ok('a snapshot page with no payload is served untouched', (await bare.text()) === origin);
  const card = await worker.fetch({ method: 'GET', url: 'https://trustmyrecord.com/sim/r/card.svg?d=' + d });
  const svg = await card.text();
  ok('card svg is the simulated score', card.headers.get('content-type').indexOf('image/svg+xml') === 0 && /BOS 3|3   4/.test(svg) && /not a real game/i.test(svg));
  const bad = await worker.fetch({ method: 'GET', url: 'https://trustmyrecord.com/sim/r/card.svg?d=@@@' });
  ok('a bad card is a 404', bad.status === 404);
  const toml = read('workers/share-meta/wrangler.toml');
  ok('worker routes include the snapshot', toml.indexOf('trustmyrecord.com/sim/r') > 0 && toml.indexOf('www.trustmyrecord.com/sim/r/*') > 0);
  console.log('sim-universal-share-test: ' + n + ' checks passed');
})().catch((e) => { console.error('FAIL:', e.stack || e.message); process.exit(1); });
