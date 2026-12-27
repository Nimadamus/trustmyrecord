'use strict';
/**
 * Universal simulator share sheet and the permanent short result links
 * (SIM_SHARE_SHORTLINK_20261206). No network.
 *   node tests/sim-universal-share-test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const { loadShareWorker, fakeD1 } = require('./lib/share-worker-harness.js');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
let n = 0;
const ok = (label, cond, detail) => { assert.ok(cond, label + (detail ? ' :: ' + detail : '')); n += 1; };

/** The share sheet as a page would have it. `post` answers POST /s/create. */
function page(at, post, extra) {
  const ctx = Object.assign({ console, atob, escape, unescape, encodeURIComponent, decodeURIComponent, URL, URLSearchParams,
    location: new URL(at), setTimeout: (fn) => { fn(); return 1; }, fetch: post }, extra);
  vm.runInNewContext(read('static/js/tmr-sim-share.js'), ctx);
  return ctx.TMRSimShare;
}
const COUNT = /10,?000|\bsims?\b|iterations|\bruns\b|simulations/i;
const ACCOUNT = /secret-user|a@b\.c|sekret/;

/* The sampled score of each card deliberately contradicts its projection. */
const PROJ = {
  nfl: { p: { away: 22, home: 29 }, margin: 6.6, total: 51, said: ['22', '29'], line: '6.6', wp: [30, 70] },
  nba: { p: { away: 109.2, home: 113.9 }, margin: 4.7, total: 223.1, said: ['109', '114'], line: '4.7', wp: [36, 64] },
  nhl: { p: { away: 2.8, home: 3.4 }, margin: 0.6, total: 6.2, said: ['3', '4'], line: '0.6', wp: [42, 58] },
  mlb: { p: { away: 4.1, home: 4.9 }, margin: 0.8, total: 9, said: ['4', '5'], line: '0.8', wp: [43, 57] },
};
const NICK = { nfl: ['Cowboys', 'Seahawks'], nba: ['Celtics', 'Knicks'], nhl: ['Bruins', 'Maple Leafs'], mlb: ['Yankees', 'Red Sox'] };
const TEAMS = {
  nfl: [['Dallas Cowboys', 'DAL', 31], ['Seattle Seahawks', 'SEA', 26]],
  nba: [['Boston Celtics', 'BOS', 123], ['New York Knicks', 'NY', 105]],
  nhl: [['Boston Bruins', 'BOS', 7], ['Toronto Maple Leafs', 'TOR', 1]],
  mlb: [['New York Yankees', 'NYY', 12], ['Boston Red Sox', 'BOS', 0]],
};
const gameCard = (sport) => ({
  kind: 'game', sport,
  away: { name: TEAMS[sport][0][0], abbr: TEAMS[sport][0][1], score: TEAMS[sport][0][2], winProb: PROJ[sport].wp[0] / 100, logo: 'https://example.com/a.png' },
  home: { name: TEAMS[sport][1][0], abbr: TEAMS[sport][1][1], score: TEAMS[sport][1][2], winProb: PROJ[sport].wp[1] / 100, logo: 'https://example.com/h.png' },
  projected: PROJ[sport].p, margin: PROJ[sport].margin, projTotal: PROJ[sport].total, sims: 10000, seed: '884422', model: 'x-2026.4',
  username: 'secret-user', email: 'a@b.c', token: 'sekret',
  state: { d: { meta: { sims: 10000, seed: 884422 }, box: [1, 2.5, null, true], note: '</script><img src=x onerror=1>' }, username: 'secret-user', deep: { email: 'a@b.c', token: 'sekret' } },
});

const pages = ['nhl-simulator/index.html', 'nba-simulator/index.html', 'nfl-simulator/index.html', 'mlb-simulator/index.html', 'nhl-season-simulator/index.html', 'nba-season-simulator/index.html', 'nfl-season-simulator/index.html', 'mlb-season-simulator/index.html', 'nhl-playoff-simulator/index.html', 'nba-playoff-simulator/index.html', 'nfl-playoff-simulator/index.html', 'mlb-playoff-simulator/index.html', 'mlb-playoff-odds/index.html'];
pages.forEach((p) => ok(p + ' loads the shared sheet', read(p).indexOf('/static/js/tmr-sim-share.js') > 0 && read(p).indexOf('tmr-sim-share.css') > 0));
['mlb-game-simulator/index.html', 'mlb-predictions-simulator/index.html', 'mlb-simulation-predictions/index.html'].forEach((p) => {
  if (fs.existsSync(path.join(ROOT, p))) ok(p + ' is not treated as a simulator', read(p).indexOf('tmr-sim-share.js') < 0);
});
ok('sitemap does not list the snapshot page', read('sitemap.xml').indexOf('/sim/r/') < 0);
ok('snapshot page adds no robots directive', !/name="robots"|noindex/i.test(read('sim/r/index.html')));
const robotsBefore = read('robots.txt');
ok('robots.txt has no snapshot rule added', robotsBefore.indexOf('sim/r') < 0);

/** A link made before the short links, as that version of the page wrote it. */
const oldLink = Buffer.from(JSON.stringify({
  v: 1, k: 'game', s: 'nhl', n: 10000, seed: '884422', model: 'nhl-2026.4', title: 'Boston Bruins at Toronto Maple Leafs',
  away: { a: 'BOS', n: 'Boston Bruins', c: 3, w: 0.42 }, home: { a: 'TOR', n: 'Toronto Maple Leafs', c: 4, w: 0.58 }, projected: { away: '2.8', home: '3.4' },
})).toString('base64url');

const SITE = 'https://trustmyrecord.com';
const metas = (html) => (html.match(/<meta\s+(?:property="og:|name="twitter:)[^>]*>/gi) || []);
const metaOf = (html, name) => metas(html).filter((m) => m.indexOf('"' + name + '"') > 0).map((m) => /content="([^"]*)"/.exec(m)[1]);
const titleOf = (html) => (html.match(/<title>[\s\S]*?<\/title>/g) || []).join('|');
const canonicalOf = (html) => (html.match(/<link rel="canonical"[^>]*>/g) || []).join('|');

(async () => {
  const { worker, card: cards, drawn, setFetch } = await loadShareWorker();
  const env = { SHARES: fakeD1() };
  const ctx = { waitUntil: () => {} };
  setFetch(async (req) => {
    const p = new URL(typeof req === 'string' ? req : req.url).pathname;
    if (/\.txt$/.test(p)) return new Response(read(p.slice(1)), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const file = path.join(ROOT, p, 'index.html');
    return fs.existsSync(file) ? new Response(fs.readFileSync(file, 'utf8'), { headers: { 'content-type': 'text/html; charset=utf-8' } }) : new Response('missing', { status: 404 });
  });
  const get = (p) => worker.fetch(new Request(SITE + p), env, ctx);
  const create = (body, headers) => worker.fetch(new Request(SITE + '/s/create', { method: 'POST', headers: Object.assign({ origin: SITE, 'content-type': 'application/json' }, headers), body: typeof body === 'string' ? body : JSON.stringify(body) }), env, ctx);

  /* ---------------- game results, all four sports ---------------- */
  for (const sport of Object.keys(TEAMS)) {
    let posts = 0;
    const post = (u, o) => { posts += 1; return create(o.body); };
    const S = page(SITE + '/' + sport + '-simulator/?seed=884422', post);
    const game = gameCard(sport);
    const link = await S.shortLink(game);
    ok(sport + ': the link is short', /^https:\/\/trustmyrecord\.com\/s\/[0-9A-Za-z]{10,16}$/.test(link.url), link.url);
    ok(sport + ': the same result is saved once', (await S.shortLink(gameCard(sport))).url === link.url && posts === 1);
    const other = gameCard(sport); other.state.d.box[0] = 9;
    ok(sport + ': another result gets another link', (await S.shortLink(other)).url !== link.url);

    const intents = S.intents(game, link.url);
    const x = new URL(intents.x);
    ok(sport + ': the X post carries exactly the short link', x.searchParams.get('url') === link.url);
    const want = PROJ[sport], aw = NICK[sport][0], hm = NICK[sport][1], favored = game.home.abbr;
    const winner = game.home.score > game.away.score ? [game.home, game.away] : [game.away, game.home];
    const played = 'Simulated game: ' + winner.map((t) => t.name + ' ' + t.score).join(', ');
    ok(sport + ': the X text names the played game as one simulated game, then the projection', x.searchParams.get('text') === played + `
${sport.toUpperCase()} projected score: ${aw} ${want.said[0]}, ${hm} ${want.said[1]}
Predicted winner: ${hm} (${want.wp[1]}% win probability)
Spread: ${favored} -${want.line} | Total: ${want.total.toFixed(1)}`, x.searchParams.get('text'));
    ok(sport + ': facebook, reddit and whatsapp carry it too', ['facebook', 'reddit', 'whatsapp'].every((k) => decodeURIComponent(intents[k]).indexOf(link.url) > 0));
    const words = Object.values(intents).map(decodeURIComponent).join('\n') + S.fullText(game, link.url);
    ok(sport + ': no run count, seed, model or account in any post', !COUNT.test(words) && !/884422|2026\.4/.test(words) && !ACCOUNT.test(words), words);

    const id = link.url.split('/').pop();
    const origin = read(sport + '-simulator/index.html');
    const res = await get('/s/' + id);
    const html = await res.text();
    ok(sport + ': the link opens its simulator page', res.status === 200 && res.headers.get('x-tmr-share-meta') === 'short:' + id);
    ok(sport + ': og:title is this matchup', metaOf(html, 'og:title').length === 1 && metaOf(html, 'og:title')[0] === `Projected score: ${aw} ${want.said[0]}, ${hm} ${want.said[1]} | ${sport.toUpperCase()} Matchup Prediction`, metaOf(html, 'og:title')[0]);
    ok(sport + ': twitter title and description match', metaOf(html, 'twitter:title')[0] === metaOf(html, 'og:title')[0] && metaOf(html, 'twitter:description')[0] === metaOf(html, 'og:description')[0]);
    ok(sport + ': one large image, the card', metaOf(html, 'twitter:card').join() === 'summary_large_image' && metaOf(html, 'og:image').join() === link.url + '.png' && metaOf(html, 'twitter:image').join() === link.url + '.png');
    ok(sport + ': og:url is the short link', metaOf(html, 'og:url').join() === link.url);
    ok(sport + ': no run count in the preview tags', !COUNT.test(metas(html).join('\n')), metas(html).join('\n'));
    ok(sport + ': title, canonical and robots are the page\'s own', titleOf(html) === titleOf(origin) && canonicalOf(html) === canonicalOf(origin) && (html.match(/name="robots"/g) || []).length === (origin.match(/name="robots"/g) || []).length);
    ok(sport + ': the page body is untouched', html.split('</head>').slice(1).join() === origin.split('</head>').slice(1).join());

    const tag = /<head[^>]*><script>([\s\S]*?)<\/script>/.exec(html);
    const win = {}; vm.runInNewContext(tag[1], { window: win });
    const snap = JSON.parse(JSON.stringify(win.__TMR_SNAPSHOT__));
    ok(sport + ': the saved result is on the page as it ran', JSON.stringify(snap.state.d.box) === '[1,2.5,null,true]' && snap.state.d.meta.seed === 884422 && snap.card.home.score === game.home.score);
    ok(sport + ': nothing of an account is kept', !ACCOUNT.test(JSON.stringify(snap)));
    ok(sport + ': markup in a result cannot leave its script', !/[<>]/.test(JSON.stringify(snap)));
    const again = page(link.url, () => { throw new Error('saved again'); }, { __TMR_SNAPSHOT__: snap });
    ok(sport + ': sharing an opened link hands out the same link', (await again.shortLink(snap.card)).url === link.url);

    const png = await get('/s/' + id + '.png');
    ok(sport + ': the card is a PNG', png.status === 200 && png.headers.get('content-type') === 'image/png');
    const svg = cards.cardSvg(drawn[drawn.length - 1], {});
    const said = (svg.match(/<text[\s\S]*?<\/text>/g) || []).join(' ').replace(/<[^>]+>/g, ' ');
    ok(sport + ': the card has the projected score, win odds, spread and total', [...want.said, want.wp[0] + '%', want.wp[1] + '%', want.line, want.total.toFixed(1)].every((v) => said.indexOf(v) >= 0) && /PROJECTED SCORE/.test(said) && /PREDICTED WINNER/.test(said), said);
    const desc = metaOf(html, 'og:description')[0];
    ok(sport + ': the preview says the same', [`Predicted winner: ${hm}, ${want.wp[1]}% win probability.`, `Model spread: ${favored} -${want.line}.`, `Projected total: ${want.total.toFixed(1)}.`].every((v) => desc.indexOf(v) >= 0), desc);
    const preview = [said, metas(html).map((m) => m.replace(/https?:[^"]*/, '')).join(' ')].join(' ');
    ok(sport + ': the preview card is the projection, never the sampled game', !/simulated final|simulated game|average|avg/i.test(preview) && !new RegExp(`${aw} ${game.away.score}\\b(?!\\.)`).test(preview), preview);
    ok(sport + ': both clubs come with a real logo', Object.values(cards.logoUrls(drawn[drawn.length - 1])).filter((u) => /^https:\/\//.test(u) && u.indexOf('example.com') < 0).length === 2);
    ok(sport + ': the card prints no run count', !COUNT.test(said), said);
  }

  /* ---------------- season and playoff results ---------------- */
  const T = page(SITE + '/nba-season-simulator/', (u, o) => create(o.body));
  const season = T.fromSeasonResult('nba', { runs: 10000, seed: 3, teams: [{ name: 'Boston Celtics', abbr: 'BOS', wins_mean: 58.2, playoffs: 0.999, champion: 0.22 }, { name: 'Detroit Pistons', abbr: 'DET', wins_mean: 51, playoffs: 0.8, champion: 0.09 }] }, { seed: 3, kind: 'season' });
  ok('season adapter leads with the title favorite', season.champion.name === 'Boston Celtics' && season.rows[0].stat === '58.2 wins' && /Title favorite: Boston Celtics/.test(T.xText(season)));
  const sl = await T.shortLink(season);
  const sh = await (await get(sl.url.slice(SITE.length))).text();
  ok('a season result has its own preview', /^Title favorite: Boston Celtics \| NBA Season Projection$/.test(metaOf(sh, 'og:title')[0]) && metaOf(sh, 'og:image')[0] === sl.url + '.png', metaOf(sh, 'og:title')[0]);
  ok('a season post and preview print no run count', !COUNT.test(T.fullText(season, sl.url) + metas(sh).join()));
  const bracket = T.fromBracket({ league: 'nfl', teams: { GB: { n: 'Green Bay Packers' }, CHI: { n: 'Chicago Bears' } } }, { picks: { F: 'GB', 'nfc-cc': 'GB', 'nfc-wc-1': 'CHI' } }, '/nfl-playoff-simulator/#b=1');
  const bh = await (await get((await T.shortLink(bracket)).url.slice(SITE.length))).text();
  ok('a bracket names its predicted champion', metaOf(bh, 'og:title')[0] === 'Predicted champion: Green Bay Packers | NFL Playoff Bracket', metaOf(bh, 'og:title')[0]);

  /* ---------------- adapters and fallbacks ---------------- */
  const nfl = T.fromNfl({ matchup: 'GB @ CHI', away: 'GB', home: 'CHI', awayName: 'Packers', homeName: 'Bears', score: { away: 17, home: 24 }, awayWP: 0.31, homeWP: 0.69, sims: 10000, seed: '7', projected: { away: 19.2, home: 22.4 } }, SITE + '/nfl-simulator/results/run/?id=9');
  const nflPj = (a, h, t) => T.fromNfl({ away: 'ARI', home: 'ATL', score: { away: 14, home: 20 }, projected: { away: a, home: h }, total: t });
  ok('nfl: an averaged projection keeps one decimal everywhere', JSON.stringify([nflPj(22, 21.6, 43.6).projected, nflPj(22, 21.6, 43.6).projTotal]) === '[{"away":"22.0","home":"21.6"},"43.6"]');
  ok('nfl: whole points stay whole, and team scores show only when they add up to the total', nflPj(23, 20, 43).projected.away === '23' && nflPj(23, 20, 43).projTotal === '43' && nflPj(23, 22, 43).projected === null && nflPj(23, 22, 43).projTotal === '43');
  ok('nfl adapter keeps the score, the total and the archived link', nfl.archiveUrl.indexOf('id=9') > 0 && nfl.home.score === 24 && nfl.projTotal === '41.6' && nfl.sims === undefined);
  const down = page(SITE + '/nfl-simulator/', () => Promise.resolve({ ok: false, status: 503 }));
  ok('when saving fails the run page is shared, with no image', JSON.stringify(await down.shortLink(nfl)) === JSON.stringify({ url: nfl.archiveUrl, image: '' }));

  /* ---------------- what the store refuses ---------------- */
  const before = env.SHARES.rows.size;
  ok('another site cannot save', (await create({ card: gameCard('nhl'), state: {} }, { origin: 'https://evil.example' })).status === 403);
  ok('an unknown team is refused', (await create({ card: Object.assign(gameCard('nhl'), { home: { name: 'Nobody', abbr: 'ZZZ', score: 1, winProb: 0.5 } }), state: {} })).status === 422);
  ok('a game with no saved result is refused', (await create({ card: gameCard('nhl') })).status === 422);
  ok('broken JSON is refused', (await create('{')).status === 400);
  ok('an oversized result is refused', (await create('"' + 'x'.repeat(1500001) + '"')).status === 413);
  ok('nothing refused was stored', env.SHARES.rows.size === before);
  ok('an unknown link is the site\'s own 404', (await get('/s/abcdefgh12')).status === 404);
  ok('an unknown card is a 404', (await get('/s/abcdefgh12.png')).status === 404);

  /* ---------------- links made before the short links ---------------- */
  const origin = read('sim/r/index.html');
  ok('the page still reads an old link', T.decode(oldLink).home.score === 4 && T.decode('@@@') === null);
  const html = await (await get('/sim/r/?d=' + oldLink)).text();
  ok('old link: og title is this game', metaOf(html, 'og:title').join() === 'Simulated final: Bruins 3, Maple Leafs 4 | NHL Matchup Prediction', metaOf(html, 'og:title').join());
  ok('old link: og image is its PNG card', metaOf(html, 'og:image').length === 1 && /\/sim\/r\/card\.png\?d=/.test(metaOf(html, 'og:image')[0]));
  ok('old link: no run count in the preview', !COUNT.test(metas(html).map((m) => m.replace(/https?:[^"]*/, '')).join('\n')));
  ok('old link: canonical, title and robots are untouched', canonicalOf(html) === canonicalOf(origin) && titleOf(html) === titleOf(origin) && (html.match(/name="robots"/g) || []).length === (origin.match(/name="robots"/g) || []).length);
  ok('old link: the PNG card draws', (await get('/sim/r/card.png?d=' + oldLink)).headers.get('content-type') === 'image/png');
  const svgRes = await get('/sim/r/card.svg?d=' + oldLink);
  const svg = await svgRes.text();
  ok('old link: the SVG card still answers, with no run count', svgRes.headers.get('content-type').indexOf('image/svg+xml') === 0 && !COUNT.test(svg.replace(/<[^>]+>/g, ' ')), svg.replace(/<[^>]+>/g, ' '));
  for (const sport of Object.keys(PROJ)) { // a short link saved before one prediction per simulation
    const game = gameCard(sport), id = JSON.parse(await (await create({ card: game, state: game.state })).text()).id;
    const page0 = await (await get('/s/' + id)).text();
    ok(sport + ': an older short link keeps the result it was shared with', metaOf(page0, 'og:title')[0].startsWith(`Simulated final: ${NICK[sport][0]} ${game.away.score}, ${NICK[sport][1]} ${game.home.score}`), metaOf(page0, 'og:title')[0]);
  }
  ok('a bad card is a 404', (await get('/sim/r/card.svg?d=@@@')).status === 404);
  ok('a snapshot page with no payload is served untouched', (await (await get('/sim/r/')).text()) === origin);

  const toml = read('workers/share-meta/wrangler.toml');
  ok('worker routes include the snapshot and the short links', ['trustmyrecord.com/sim/r', 'www.trustmyrecord.com/sim/r/*', '"trustmyrecord.com/s/*"', '"www.trustmyrecord.com/s/*"'].every((r) => toml.indexOf(r) > 0));
  console.log('sim-universal-share-test: ' + n + ' checks passed');
})().catch((e) => { console.error('FAIL:', e.stack || e.message); process.exit(1); });
