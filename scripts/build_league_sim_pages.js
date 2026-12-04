#!/usr/bin/env node
/**
 * NBA_NHL_SIM_CLUSTER_20260915 -- bakes the NBA and NHL season simulator and
 * playoff simulator pages, the same cluster that carries MLB's search traffic
 * (/mlb-season-simulator/, /mlb-playoff-simulator/) and that NFL followed with
 * /nfl-playoff-simulator/.
 *
 *   /nba-season-simulator/   /nba-playoff-simulator/
 *   /nhl-season-simulator/   /nhl-playoff-simulator/
 *
 * Every number on the page is computed at build time from the LIVE inputs
 * (/api/{nba,nhl}/public/season-inputs: the league's own 2026-27 schedule and
 * standings feed plus the calibrated game model) with the same engine and the
 * same renderers the browser uses when a visitor presses Run. Nothing is typed
 * by hand: the opener date, the game count, the conferences and divisions and
 * every probability are read or computed here, so a rebuild is always current.
 *
 * It also keeps the two sport hubs pointed at the cluster, between
 * <!--MK:leagueSimCluster--> markers, with the next slate of real games.
 *
 * Usage:  node scripts/build_league_sim_pages.js [--inputs-dir DIR] [--runs N]
 */
'use strict';
// TOOLS_HUB_1106: the one free run sentence shown on every metered simulator.
const FREE_RUN_LINE = '<p class="tmr-freerun" style="margin:8px 0 0;font-size:.92rem;font-weight:600">A free account gets one run a day on each simulator, or unlimited runs with TMR Pro.</p>';

const fs = require('fs');
const SIMUX = require('./sim-ux.js');   // SIM_UX_20261030: shared UX layer on every sim page
const path = require('path'); const RUN_POLICY = require('./sim-run-policy.js');   // SIM_RUN_POLICY_20261030: one source for free run copy
const E = require('../static/js/league-season-engine.js');
const UI = require('../static/js/league-season-sim.js');
const TD = require('./sim-team-detail.js');   // SIM_TEAM_DETAIL_20261105
let TEAM_DETAIL = '';

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://trustmyrecord.com';
const API = 'https://api.trustmyrecord.com/api/';
const args = process.argv.slice(2);
const argVal = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const RUNS = Number(argVal('--runs')) || 10000;
const esc = UI.esc;

const LEAGUE = {
  nba: {
    label: 'NBA', games: 82, cup: 'the Stanley Cup', trophy: 'NBA title', finals: 'NBA Finals',
    hub: '/nba-simulator/', archive: '/nba-simulator/results/', unit: 'wins', other: 'nhl',
  },
  nhl: {
    label: 'NHL', games: 84, cup: 'the Stanley Cup', trophy: 'Stanley Cup', finals: 'Stanley Cup Final',
    hub: '/nhl-simulator/', archive: '/nhl-simulator/results/', unit: 'points', other: 'nba',
  },
  mlb: { label: 'MLB', games: 162, finals: 'World Series', hub: '/mlb-simulator/', unit: 'wins' },
};

async function inputsFor(sport) {
  const dir = argVal('--inputs-dir');
  if (dir) return JSON.parse(fs.readFileSync(path.join(dir, sport + '.json'), 'utf8'));
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(API + sport + '/public/season-inputs', { signal: AbortSignal.timeout(180000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) { last = e; }
  }
  throw last;
}

/* The shell every simulator page shares: design system, nav, session. Read from
   the live NBA hub so a re-hashed stylesheet is picked up on the next build. */
function shellAssets() {
  const hub = fs.readFileSync(path.join(ROOT, 'nba-simulator', 'index.html'), 'utf8');
  const pick = (re) => (hub.match(re) || [''])[0];
  const head = [
    /<link rel="stylesheet" href="\/static\/css\/tmr-sim-arena\.css[^"]*">/,
    /<link rel="stylesheet" href="\/static\/css\/tmr-ds\.[0-9a-f]+\.css">/,
    /<link rel="stylesheet" href="\/static\/css\/tmr-ds-header\.[0-9a-f]+\.css">/,
    /<link rel="stylesheet" href="\/static\/css\/tmr-light-surface\.css[^"]*">/,
    /<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2[^"]*">/,
    /<link rel="stylesheet" href="\/static\/css\/tmr-navbar\.css[^"]*">/,
    /<script src="\/static\/js\/tmr-analytics\.js[^"]*"><\/script>/,
    /<script src="\/static\/js\/config\.js[^"]*"><\/script>/,
    /<script src="\/static\/js\/backend-api\.js[^"]*"><\/script>/,
    /<script defer src="\/static\/js\/sim-auth-gate\.js[^"]*"><\/script>/,
  ].map(pick).filter(Boolean);
  const tail = [
    /<script src="\/static\/js\/tmr-session\.[0-9a-f]+\.js"><\/script>/,
    /<script src="\/static\/js\/tmr-ds-nav\.[0-9a-f]+\.js"><\/script>/,
    /<script src="\/static\/js\/tmr-live-chat\.js[^"]*"><\/script>/,
  ].map(pick).filter(Boolean);
  if (head.length < 8 || tail.length < 2) throw new Error('could not read the simulator shell from nba-simulator/index.html');
  return { head: head.join('\n'), tail: tail.join('\n') };
}

function ptDate(iso, withTime) {
  const o = { timeZone: 'America/Los_Angeles', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' };
  if (withTime) { o.hour = 'numeric'; o.minute = '2-digit'; }
  return new Date(iso).toLocaleString('en-US', o) + (withTime ? ' PT' : '');
}
/* LEAGUE_SIM_CLS_20261030: the shared header (tmr-ds-nav.js) lands after first
   paint and pushed the whole page down (playoff page phone CLS 0.236). Reserve its
   height (navbar CSS --nav-h plus the 1px border) and drop the reservation in the
   frame it arrives, as the hubs and the MLB pages do. */
const NAV_RESERVE = `<div id="dsNavReserve" aria-hidden="true" style="height:calc(var(--nav-h, 70px) + 1px)"></div>
<script>
(function () {
  var drop = function () { var r = document.getElementById('dsNavReserve'); if (r && r.parentNode) r.parentNode.removeChild(r); };
  if (document.querySelector('nav.ds-nav')) return drop();
  var o = new MutationObserver(function () { if (document.querySelector('nav.ds-nav')) { o.disconnect(); drop(); } });
  o.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('load', function () { setTimeout(function () { o.disconnect(); drop(); }, 2000); });
}());
</script>`;
const pctText = (v) => (v >= 0.995 ? 'better than 99%' : v < 0.005 ? 'under 1%' : Math.round(v * 100) + '%');
const count = (n) => Number(n).toLocaleString('en-US');

/**
 * WHERE THE SEASON IS, from the schedule itself. Copy that names the season's
 * timing is derived from this on every bake, never typed in: the opener line
 * once read "opens September 29" for a week after the season had started.
 *
 * The schedule carries regular season games with a final flag, so it can tell
 * not published / preseason / in progress / regular season complete. It cannot
 * see the playoffs, so once every game is final the copy says only that the
 * regular season ended, and never claims a playoff or offseason state it has
 * not read.
 */
function seasonState(schedule, now) {
  const reg = (schedule || []).filter((g) => g && g.date).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const total = reg.length;
  const final = reg.filter((g) => g.final).length;
  if (!total) return { phase: 'unpublished', total, final };
  const first = reg[0];
  const last = reg[total - 1];
  if (!final && now < Date.parse(first.date)) return { phase: 'preseason', total, final, first, last };
  if (final < total) return { phase: 'regular', total, final, first, last };
  return { phase: 'complete', total, final, first, last };
}

function seasonStateLine(season, schedule, now) {
  const st = seasonState(schedule, now);
  if (st.phase === 'unpublished') return `The ${season} schedule is not published yet`;
  if (st.phase === 'preseason') return `The ${season} regular season opens ${ptDate(st.first.date)}`;
  if (st.phase === 'regular') return `The ${season} regular season is underway, with ${count(st.final)} of ${count(st.total)} games played and the last one scheduled for ${ptDate(st.last.date)}`;
  return `The ${season} regular season is complete, all ${count(st.total)} games played through ${ptDate(st.last.date)}`;
}

function facts(sport, inputs, result) {
  const L = LEAGUE[sport];
  const confs = [...new Set(inputs.teams.map((t) => t.conference))].sort();
  const divs = [...new Set(inputs.teams.map((t) => t.division))].sort();
  const reg = inputs.schedule.filter((g) => g.date);
  const opener = reg[0];
  const openerDay = opener ? opener.date.slice(0, 10) : null;
  const openerGames = opener ? reg.filter((g) => ptDate(g.date) === ptDate(opener.date)) : [];
  const byChamp = result.teams.slice().sort((a, b) => b.champion - a.champion);
  const byPlayoffs = result.teams.slice().sort((a, b) => b.playoffs - a.playoffs);
  const last = reg[reg.length - 1];
  return {
    L, confs, divs, opener, openerDay, openerGames, last,
    teamCount: inputs.teams.length,
    totalGames: sport === 'nba' ? inputs.teams.length * L.games / 2 : inputs.schedule.length,
    scheduled: inputs.schedule.length,
    final: inputs.games_final,
    fav: byChamp[0], fav2: byChamp[1], fav3: byChamp[2],
    bubble: byPlayoffs.filter((t) => t.playoffs > 0.35 && t.playoffs < 0.65),
    builtAt: inputs.model && inputs.model.built_at,
  };
}

const CSS = `
  .lsim-wrap{max-width:1180px}
  .lsim-hero h1{font-size:clamp(1.6rem,3.2vw,2.2rem);margin:0 0 8px;letter-spacing:-.02em}
  .lsim-hero p{max-width:78ch;margin:0 0 8px;color:var(--mut,#9fb0c6)}
  .lsim-run{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:12px 0 4px}
  .lsim-run select{font:inherit;padding:8px 10px;border-radius:9px;border:1px solid var(--line,#23324a);background:var(--card,#111a2b);color:inherit}
  .lsim-run .btn{font-weight:800}
  #lsimStatus{font-size:.86rem;color:var(--mut,#9fb0c6)}
  #lsimStamp{font-size:.82rem;color:var(--mut,#9fb0c6);margin:6px 0 0}
  .lsim-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,520px),1fr));gap:14px}
  .lsim-card{background:var(--card,#111a2b);border:1px solid var(--line,#23324a);border-radius:14px;padding:12px 14px;min-width:0}
  .lsim-card h3{margin:2px 0 10px;font-size:1rem}
  .lsim-card h3 small{font-weight:600;color:var(--mut,#9fb0c6);font-size:.78rem;margin-left:6px}
  .tscroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
  table.lsim{width:100%;border-collapse:collapse;font-size:.88rem;min-width:520px}
  table.lsim th,table.lsim td{padding:7px 8px;border-bottom:1px solid var(--line,#23324a);text-align:right;white-space:nowrap}
  table.lsim thead th{font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:var(--mut,#9fb0c6);font-weight:700}
  /* SIM_PHONE_TEXT_20261113: on a 390 px phone these pages drew 43 to 109 labels at 9.6 to 10.8 px (table heads, bracket round and matchup labels, seeds, badges). Phone only: they read at 11 px. */
  @media (max-width:640px){thead th,.pb-round h4,.pb-mh,.pb-note,.pb-sd,.pb-champ small,.pick .pk small,.pick .wkc,td.seed .badge,.game .tag{font-size:11px !important}}
  table.lsim th[scope=row],table.lsim thead th:first-child{text-align:left}
  table.lsim td.p{background:rgba(56,189,248,calc(var(--h,0)*.32));font-variant-numeric:tabular-nums}
  /* FINAL_TABLE_FINISH_20261111 */
  table.lsim td.fin{text-align:left;font-weight:700;color:#e6eef8;white-space:nowrap}
  table.lsim td.fin.champ{color:#f4c95d;font-size:inherit}
  table.lsim th.fin{text-align:left}
  table.lsim td.p.yes{font-weight:800;color:#fff}
  @media (max-width:640px){table.lsim td.fin{white-space:normal;min-width:150px}}
  table.lsim td.num,table.lsim td.rng{font-variant-numeric:tabular-nums}
  table.lsim td.rng{color:var(--mut,#9fb0c6)}
  .lz{color:#8b95a5}
  .lt{display:inline-flex;align-items:center;gap:7px}
  a.lt{color:inherit;text-decoration:none}
  a.lt:hover .ln,a.lt:hover .ls{text-decoration:underline}
  .lt img{width:22px;height:22px;object-fit:contain}
  .lt .ls{display:none}
  @media (max-width:640px){.lt .ln{display:none}.lt .ls{display:inline}table.lsim{min-width:0;font-size:.8rem}table.lsim th,table.lsim td{padding:6px 5px}}
  ul.series{list-style:none;margin:0;padding:0}
  ul.series li{padding:6px 0;border-bottom:1px solid var(--line,#23324a);display:flex;flex-wrap:wrap;gap:6px;align-items:center}
  ul.series .sc{margin-left:auto;color:var(--mut,#9fb0c6);font-size:.82rem}
  .champ{display:flex;align-items:center;gap:8px;font-size:1rem;margin:4px 0 12px}
  .champ img{width:30px;height:30px}
  .lsim-copy{max-width:80ch}
  .lsim-copy h2{margin:26px 0 8px}
  .lsim-copy p,.lsim-copy li{line-height:1.65}
  .picks{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:8px;margin:6px 0 12px}
  .pick{display:flex;align-items:center;gap:6px;border:1px solid var(--line,#23324a);border-radius:10px;padding:6px}
  .pick .at{color:var(--mut,#9fb0c6);font-size:.78rem}
  .pk{flex:1;display:flex;align-items:center;gap:6px;font:inherit;font-size:.86rem;background:transparent;color:inherit;border:1px solid transparent;border-radius:8px;padding:6px 8px;cursor:pointer;min-width:0}
  .pk img{width:22px;height:22px}
  .pk small{margin-left:auto;color:var(--mut,#9fb0c6)}
  .pk:hover{border-color:var(--line,#23324a)}
  .pk.on{border-color:#38bdf8;background:rgba(56,189,248,.16);font-weight:700}
  .pk:focus-visible{outline:3px solid #38bdf8;outline-offset:2px}
  .slate{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,230px),1fr));gap:8px;margin:8px 0}
  .slate a,.slate div{display:flex;gap:8px;align-items:center;padding:8px 10px;border:1px solid var(--line,#23324a);border-radius:10px;text-decoration:none;color:inherit;font-size:.88rem}
`;

function faqBlock(items) {
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const html = items.map(([q, a]) => `<h3>${esc(q)}</h3>\n<p>${esc(a)}</p>`).join('\n');
  return { ld: JSON.stringify(ld), html };
}

function teamLinks(sport) {
  const dir = path.join(ROOT, sport + '-simulator', 'teams');
  if (!fs.existsSync(dir)) return '';
  return fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'index.html'))).sort()
    .map((d) => `<a href="/${sport}-simulator/teams/${d}/">${esc(d.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' '))}<small>Team simulator</small></a>`)
    .join('\n    ');
}

/* SIM_DATE_MODIFIED_20261030: dateModified moves only when finals or the printed projections move. */
function leagueDateModified(sport, mode, inputs, result) {
  const DM = require('./sim-date-modified.js');
  const finals = (inputs.schedule || []).filter((g) => g.final).map((g) => [g.id || g.date, g.home, g.away, g.home_score, g.away_score]);
  const proj = result.teams.map((t) => [t.abbr, t.wins_mean, t.points_mean, t.playoffs * 100, t.champion * 100, t.final * 100]);
  return DM.resolve(path.join(ROOT, `${sport}-${mode}-simulator`, 'index.html'), { finals, proj: DM.rounded(proj, 1) }, inputs.generated_at);
}

/* SIM_NEXT_STEP_20261105: the one quiet way on from a season or playoff page: lock a
   pick on that sport's board, or Pro. Same Pro link and wording as the game page meter. */
function nextStepPanel(label) {
  return `<section class="panel" id="simNextStep">
    <div class="linkgrid">
    <a href="/sportsbook/?sport=${label}">Lock a pick<small>Put your ${label} read on your record</small></a>
    <a href="/premium/?from=sim_meter&amp;src=sim_meter#pricing">TMR Pro<small>Unlimited runs on every simulator</small></a>
    </div>
  </section>`;
}

function page(sport, mode, inputs, result, shell) {
  if (mode === 'playoff') return playoffPage(sport, inputs, result, shell);
  const F = facts(sport, inputs, result);
  const L = F.L;
  const nba = sport === 'nba';
  const url = `/${sport}-${mode}-simulator/`;
  const sib = `/${sport}-${mode === 'season' ? 'playoff' : 'season'}-simulator/`;
  const season = inputs.season_label;
  const title = mode === 'season'
    ? `${L.label} Season Simulator ${season} | Standings and Season Predictor`
    : `${L.label} Playoff Simulator ${season} | ${nba ? 'Postseason Predictor and Bracket' : 'Stanley Cup Predictor'}`;
  const h1 = `${L.label} ${mode === 'season' ? 'Season' : 'Playoff'} Simulator`;
  const fav = F.fav, fav2 = F.fav2;
  const openerLine = seasonStateLine(season, inputs.schedule, Date.now());
  const desc = mode === 'season'
    ? `Simulate the ${season} ${L.label} season ${count(result.runs)} times for projected ${L.unit}, an 80% range and standings for all ${F.teamCount} teams. A season predictor from the games already played.`
    : `Free ${L.label} playoff simulator for ${season}. ${nba ? 'Simulate the play-in, the seeds and the bracket through the NBA title.' : 'Simulate wild cards, seeds and the bracket through the Stanley Cup.'}`;

  const formatNba = `<p>Each conference sends six teams straight to the playoffs. The teams that finish seventh through tenth play the play-in tournament: seven hosts eight and the winner takes the 7 seed, nine hosts ten and the loser goes home, and the loser of seven against eight hosts the winner of nine against ten for the 8 seed. The first round is 1 against 8, 4 against 5, 2 against 7 and 3 against 6, the bracket stays fixed, and every series is best of seven with home court to the team with the better regular season record, played at the higher seed in games one, two, five and seven.</p>`;
  const formatNhl = `<p>Teams earn two points for a win and one for a loss in overtime or a shootout. The top three teams in each of the ${F.divs.length} divisions make the playoffs, and the next two teams in each conference by points take the wild cards. The division winner with more points plays the second wild card, the other division winner plays the first, and the second and third place teams in each division meet. The bracket stays inside the division through the second round, and every series is best of seven with home ice to the team with more points.</p>`;

  const fc = inputs.model && inputs.model.forecast && !inputs.model.forecast.error ? inputs.model.forecast : null;
  const howNba = fc ? `<p>Every game on the ${season} schedule is played out ${count(result.runs)} times. A game that is already final keeps its real result. Every other game is decided by NBA Forecasting V1, the frozen model behind these pages: an Elo rating replayed game by game, the opponent adjusted scoring margin, rest and back to backs. A scheduled game carries the forecast for its own date, so a club on the second night of a back to back is rated that way.</p>
<p>That model is not the game simulator. The simulator plays possessions and produces a box score, and on an untouched 2025-26 season it scored a Brier of 0.24021 at picking winners. The forecast layer scored 0.20603 over the same 1,231 games, walk forward, having been frozen before that season started. Lower is better, and 0.25 is a coin flip. So the odds here come from the forecast and the <a href="${L.hub}">NBA Simulator</a> keeps the job it is better at.</p>` : `<p>Every game on the ${season} schedule is played out ${count(result.runs)} times. A game that is already final keeps its real result. Every other game is decided by the calibrated win probability the <a href="${L.hub}">NBA Simulator</a> reports for that matchup: team strength solved from three seasons of results against the schedule each club actually played, a home court edge, and a calibration fitted on seasons the model never trained on.</p>
<p>The league publishes ${count(Math.round(F.scheduled * 2 / F.teamCount))} games per team in advance. The last two for each team are set in December once the NBA Cup group stage is decided, so the simulator plays those two against conference opponents until the league names them.</p>`;
  const howNhl = `<p>Every game on the ${season} schedule is played out ${count(result.runs)} times. A game that is already final keeps its real result, including whether it went past regulation. Every other game is decided by the same calibrated win probability the <a href="${L.hub}">NHL Simulator</a> reports for that matchup, and by how often that matchup reaches overtime, because the team that loses in overtime or a shootout still takes a point.</p>
<p>The ${season} season is ${L.games} games per team, ${count(F.scheduled)} games in all, and every one of them is on the schedule the simulator reads.</p>`;

  const tiebreak = nba
    ? `<p>Ties in the standings go through the NBA's full published order. Two teams: head to head record, division winner, division record (same division only), conference record, record against playoff eligible teams in their own conference, then in the other conference, then point differential. Three or more teams: division winner, record in games among the tied teams, division record (all in one division only), conference record, record against playoff eligible teams in their own conference, then point differential; when some teams separate, the rest start the order again. Playoff eligible means tied for one of the ten best records in the conference. A tie still level after every step is settled by a random draw, as the league does. Finished games count with their real scores; for a game that is still to be played the point margin is drawn to fit that game's win probability.</p>`
    : `<p>Ties in the standings go through the NHL's full published order: points percentage, regulation wins, regulation plus overtime wins, total wins, points in the games between the tied teams (the first game in the city that hosted an extra meeting left out; percentage of available points when three or more teams are tied), goal differential, then goals for. A shootout win counts as one goal, as in the NHL standings. Finished games count with their real scores; for a game still to be played the goal margin is drawn from the league's typical margins. A tie still level after every step is settled by a random draw.</p>`;

  const { nhlLive, nhlGaps, nhlUncertainty } = nba ? { nhlLive: '', nhlGaps: '', nhlUncertainty: '' } : nhlEvidence(inputs);
  const limits = `<p>The model rates teams on results already played. A trade, a signing or an injury changes a team's rating only once games are played with it, so early in the season a team that rebuilt over the summer is rated on the roster it had. The win probability for a game in March does not know rest, back to backs or ${nba ? 'who sits' : 'the starting goalie'} that night. The model data was last built ${F.builtAt ? ptDate(F.builtAt, true) : 'recently'}.</p>`;
  const limitsAll = limits + (nba ? '' : nhlGaps + nhlUncertainty);

  const split = mode === 'season'
    ? `<p>Those playoff percentages come from simulating the standings. To run the bracket, use the <a href="${sib}">${L.label} Playoff Simulator</a>.</p>`
    : `<p>This page is the postseason predictor. Full-season standings are on the <a href="${sib}">${L.label} Season Simulator</a>.</p>`;
  const lead = mode === 'season'
    ? `<p>${esc(openerLine)}. Across ${count(result.runs)} simulated seasons the ${esc(fav.name)} ${nba ? `average ${UI_one(fav.wins_mean)} wins` : `average ${UI_one(fav.points_mean)} points`} and finish as champions ${pctText(fav.champion)} of the time, ahead of the ${esc(fav2.name)} at ${pctText(fav2.champion)}. Press Run to play a fresh set of seasons from today's schedule and results.</p>`
    : `<p>${esc(openerLine)}. Across ${count(result.runs)} simulated postseasons the ${esc(fav.name)} ${nba ? 'win the NBA title' : 'win the Stanley Cup'} ${pctText(fav.champion)} of the time and reach the ${esc(L.finals)} ${pctText(fav.final)} of the time. Below the odds is one complete simulated bracket, series by series. Press Run for a new set.</p>`;

  const faqs = mode === 'season' ? [
    [`How does the ${L.label} season simulator work?`, `It plays every game on the ${season} ${L.label} schedule ${count(result.runs)} times. Final games keep their real results and every other game is decided by the calibrated win probability from the TrustMyRecord ${L.label} game model, then the standings, seeds and playoffs are played out for each simulated season.`],
    [`How many games are in the ${season} ${L.label} season?`, nba ? `Each NBA team plays 82 games. The league publishes 80 per team in advance and adds two per team in December after the NBA Cup group stage.` : `Each NHL team plays 84 games in ${season}, ${count(F.scheduled)} games in all.`],
    [`What does the 80% range mean?`, `Eight of every ten simulated seasons land inside it. The other two fall above or below. It covers both the luck of the schedule and the chance that a team's rating is off: each simulated season moves every team's strength by a random amount sized from past seasons, so the range is widest early in the season and narrows as games are played.`],
    [`Does the simulator update during the season?`, `Yes. Each time the page is rebuilt it reads the schedule and every final result again, so completed games stop being simulated and the projection narrows as the season goes on.`],
    [`Is it free?`, RUN_POLICY.faqAnswer(RUN_POLICY.READ_FREE_SEASON)],
  ] : [
    [`How does the ${L.label} playoff simulator work?`, `It plays out the rest of the ${season} regular season, seeds each conference with the real ${L.label} format, ${nba ? 'plays the play-in tournament, ' : ''}and then plays every series game by game, best of seven, with home ${nba ? 'court' : 'ice'} to the better regular season team. It repeats that ${count(result.runs)} times and counts how often each team reaches each round.`],
    [nba ? 'How is the NBA play-in tournament simulated?' : 'How are the NHL wild cards decided?', nba ? `Seven hosts eight for the 7 seed, nine hosts ten to stay alive, and the loser of seven against eight hosts the winner of nine against ten for the 8 seed. Each game uses the same win probability as any other game between those teams at that arena.` : `After the top three teams in each division, the next two teams in each conference by points are the wild cards. The division winner with more points plays the second wild card.`],
    [`Who is favored to win ${nba ? 'the NBA title' : 'the Stanley Cup'}?`, `In the current projection the ${fav.name} win it ${pctText(fav.champion)} of the time, ahead of the ${fav2.name} at ${pctText(fav2.champion)}. Those numbers move as results come in.`],
    [`Why does the simulated bracket change each time?`, `A single bracket is one season out of thousands. The odds table is the summary of all of them; the bracket shows what one of those seasons looked like.`],
    [`Is it free?`, RUN_POLICY.faqAnswer(RUN_POLICY.READ_FREE_ODDS)],
  ];
  const faq = faqBlock(faqs);

  const sportName = nba ? 'NBA' : 'NHL';
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebApplication', name: `TrustMyRecord ${h1}`, applicationCategory: 'SportsApplication',
      operatingSystem: 'Web', url: SITE + url, description: desc, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      dateModified: leagueDateModified(sport, mode, inputs, result).date },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Sports Simulators', item: SITE + '/sports-simulators/' },
      { '@type': 'ListItem', position: 3, name: `${sportName} Simulator`, item: SITE + L.hub },
      { '@type': 'ListItem', position: 4, name: h1, item: SITE + url }] },
  ];

  const body = mode === 'season'
    ? `<section class="panel"><h2>Projected ${season} ${sportName} standings</h2>
  <div id="lsimTables" class="lsim-grid">${UI.seasonTables(result)}</div>${TEAM_DETAIL}</section>`
    : `<section class="panel"><h2>${season} ${sportName} playoff odds</h2>
  <div id="lsimOdds">${UI.oddsTable(result)}</div></section>
  <section class="panel"><h2>One simulated ${season} postseason</h2>
  <div id="lsimBracket">${UI.bracket(result)}</div></section>`;

  const picks = pickPanel(sport, inputs);

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<!-- NBA_NHL_SIM_CLUSTER_20260915. Baked by scripts/build_league_sim_pages.js. Do not edit by hand. -->
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}" />
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${esc(h1)} ${esc(season)}" />
<meta property="og:description" content="${esc(desc)}" />
<meta property="og:url" content="${SITE}${url}" />
<meta property="og:site_name" content="TrustMyRecord" />
<meta property="og:image" content="${SITE}/static/og/og-home.png" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(h1)} ${esc(season)}" />
<meta name="twitter:description" content="${esc(desc)}" />
<meta name="twitter:image" content="${SITE}/static/og/og-home.png" />
<link rel="icon" type="image/png" href="/static/favicon.png">
${ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x)}</script>`).join('\n')}
<script type="application/ld+json">${faq.ld}</script>
${leagueDateModified(sport, mode, inputs, result).marker}
<script>window.SIM_GATE_FLAGS = { gate: true, resume: true, autoSave: false, meter: true };</script>
${shell.head}
<style>${CSS}</style>
</head>
<body class="tmr-ds-shell tmr-ds--dark">
${NAV_RESERVE}
<main class="wrap lsim-wrap" id="lsim" data-sport="${sport}" data-mode="${mode}">
  <nav class="simcrumb" aria-label="Breadcrumb" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:.8rem;margin:0 0 14px;opacity:.85;">
    <a href="/" style="color:inherit;text-decoration:none;">Home</a><span aria-hidden="true" style="opacity:.45;">&rsaquo;</span>
    <a href="/sports-simulators/" style="color:inherit;text-decoration:none;">Sports Simulators</a><span aria-hidden="true" style="opacity:.45;">&rsaquo;</span>
    <a href="${L.hub}" style="color:inherit;text-decoration:none;">${sportName} Simulator</a><span aria-hidden="true" style="opacity:.45;">&rsaquo;</span>
    <span aria-current="page" style="font-weight:600;">${esc(h1)}</span>
  </nav>
  <section class="hero lsim-hero">
    <h1>${esc(h1)}</h1>
    ${lead}
    ${split}
    <div class="lsim-run">
      <label>Seasons <select id="lsimRuns"><option value="1000">1,000</option><option value="2000" selected>2,000</option><option value="5000">5,000</option><option value="10000">10,000</option></select></label>
      <span class="small dim">The published figures come from ${count(result.runs)} seasons; a run of 2,000 moves each percentage by about a point.</span>
      <button class="btn primary" type="button" id="runSim">Run ${mode === 'season' ? 'the season' : 'the playoffs'}</button>
      <span id="lsimStatus" role="status" aria-live="polite"></span>
    </div>
    <p id="lsimStamp">${UI.stamp(result, inputs)}</p>
  </section>

  ${body}

  ${picks}

  <section class="lsim-copy">
    <h2>How the ${sportName} ${mode} simulator works</h2>
    ${nba ? howNba : howNhl}
    <h2>The ${season} ${sportName} playoff format</h2>
    ${nba ? formatNba : formatNhl}
    <h2>How accurate is it</h2>
    ${nba && fc
      ? `<p>The model that sets these probabilities was frozen before the 2025-26 season and then scored once on it: Brier 0.20603, log loss 0.59947, and the winner called correctly in 68.97% of 1,231 games. The game simulator scored 0.24021 on the same season and a coin flip scores 0.25000. No number here was tuned on that season, which is what makes it a test rather than a fit.</p>`
      : nba
      ? `<p>The game simulator's calibrated probability scored a Brier of 0.24021 on an untouched 2025-26 season, against 0.25000 for a coin flip.</p>`
      : `<p>Hockey is the hardest of the four to forecast, and this page says so with numbers rather than adjectives. The engine's calibrated probability scored a Brier of 0.24727 on an untouched 2025-26 season, against 0.25000 for a coin flip. Two replacements were measured on that same season on 2026-09-15, a recalibrated Elo with rest and back to backs (0.24940) and the frozen V2 anchor (0.24856), and both were worse, so nothing was changed. The engine keeps the job until something beats it.</p>${nhlLive}`}
    <h2>Tiebreakers</h2>
    ${tiebreak}
    <h2>What the projection does not know</h2>
    ${limitsAll}

    <h2 id="faq">${esc(h1)} FAQ</h2>
    ${faq.html}
  </section>

  ${nextStepPanel(sportName)}
  <section class="panel">
    <h2>More ${sportName} simulators</h2>
    <div class="linkgrid">
    <a href="${L.hub}">${sportName} Simulator<small>Simulate any game with a full box score</small></a>
    <a href="${sib}">${sportName} ${mode === 'season' ? 'Playoff' : 'Season'} Simulator<small>${mode === 'season' ? 'Seeds, bracket and title odds' : 'Projected standings and wins'}</small></a>
    <a href="${L.archive}">${sportName} Simulation Results<small>Archived simulations</small></a>
    <a href="/${L.other}-${mode}-simulator/">${LEAGUE[L.other].label} ${mode === 'season' ? 'Season' : 'Playoff'} Simulator<small>The same tool for the ${LEAGUE[L.other].label}</small></a>
    <a href="/mlb-${mode}-simulator/">MLB ${mode === 'season' ? 'Season' : 'Playoff'} Simulator<small>Baseball</small></a>
    <a href="/nfl-playoff-simulator/">NFL Playoff Simulator<small>Football</small></a>
    <a href="/sports-simulators/">All Sports Simulators<small>MLB, NFL, NBA and NHL</small></a>
    </div>
  </section>
  <section class="panel">
    <h2>Simulate a single ${sportName} team</h2>
    <div class="linkgrid">
    ${teamLinks(sport)}
    </div>
  </section>
</main>
<div class="foot wrap">TrustMyRecord ${esc(h1)} &middot; a model projection, not betting advice &middot; <a href="${url}#faq">FAQ</a></div>
<link rel="stylesheet" href="/static/css/tmr-sim-share.css?v=${assetV('static/css/tmr-sim-share.css')}">
<script defer src="/static/js/tmr-sim-share.js?v=${assetV('static/js/tmr-sim-share.js')}"></script>
<script defer src="/static/js/league-season-engine.js?v=${LS_ENGINE_V}"></script>
<script defer src="/static/js/league-season-sim.js?v=${LS_SIM_V}"></script>
<script defer src="/static/js/sim-run-gate.js" data-sport="${sport}_${mode}"></script>
${shell.tail}
</body>
</html>
`;
}

function UI_one(v) { return (Math.round(v * 10) / 10).toFixed(1); }

/* PLAYOFF_BRACKET_20260929: the NBA and NHL playoff simulator pages, rebuilt on
   the /mlb-playoff-simulator/ model: one authoritative bracket tool with the real
   format, the projected field, the odds, what the simulations say, and copy that
   is its own rather than the season page's. The season pages are unchanged. */
const PB = require('../static/js/playoff-bracket.js');

function bracketCfg(sport, inputs, result) {
  const nba = sport === 'nba';
  const proj = {};
  result.teams.forEach((t) => { proj[t.abbr] = t; });
  const confs = [...new Set(inputs.teams.map((t) => t.conference))].sort();
  const teams = {};
  inputs.teams.forEach((t) => {
    const p = proj[t.espn_abbr];
    teams[t.espn_abbr] = { n: t.name, s: t.short, l: t.logo, c: t.conference, d: t.division,
      r: Math.round((nba ? p.wins_mean : p.points_mean) * 10) / 10 };
  });
  const byR = (a, b) => teams[b].r - teams[a].r || proj[b].playoffs - proj[a].playoffs;
  const seeds = {};
  confs.forEach((conf) => {
    const pool = Object.keys(teams).filter((k) => teams[k].c === conf).sort(byR);
    if (nba) { seeds[conf] = pool.slice(0, 10); return; }
    const divs = {}, rest = [];
    [...new Set(pool.map((k) => teams[k].d))].sort().forEach((d) => {
      const inDiv = pool.filter((k) => teams[k].d === d);
      divs[d] = inDiv.slice(0, 3);
      rest.push(...inDiv.slice(3));
    });
    seeds[conf] = { divs, order: Object.keys(divs), wc: rest.sort(byR).slice(0, 2) };
  });
  if (!nba) PB.reorderNhl({ teams }, seeds);
  const k = Object.keys(teams).sort();
  const p = k.map((h) => k.map((a) => (h === a ? 0.5 : Math.round(inputs.matchups[h][a].p * 10000) / 10000)));
  return { league: sport, season: inputs.season_label, confs, teams, seeds, prob: { k, p },
    trophy: nba ? 'NBA title' : 'Stanley Cup' };
}

function pictureTable(sport, cfg, result) {
  const nba = sport === 'nba';
  const proj = {};
  result.teams.forEach((t) => { proj[t.abbr] = t; });
  const T = cfg.teams;
  const row = (slot, a) => `<tr><th scope="row">${esc(slot)}</th><td style="text-align:left"><span class="lt">${T[a].l ? `<img src="${esc(T[a].l)}" alt="" width="22" height="22" loading="lazy">` : ''}<span class="ln">${esc(T[a].n)}</span><span class="ls">${esc(T[a].s)}</span></span></td><td class="num">${UI_one(T[a].r)}</td><td class="num">${UI.pct(proj[a].playoffs)}</td><td class="num">${UI.pct(proj[a].champion)}</td></tr>`;
  return cfg.confs.map((conf) => {
    const s = cfg.seeds[conf];
    const rows = nba
      ? s.map((a, i) => row(i < 6 ? String(i + 1) : `${i + 1} (play-in)`, a)).join('')
      : s.order.map((d) => s.divs[d].map((a, i) => row(`${d} ${i + 1}`, a)).join('')).join('') + s.wc.map((a, i) => row(`Wild card ${i + 1}`, a)).join('');
    return `<div class="lsim-card"><h3>${esc(conf)} Conference</h3><div class="tscroll"><table class="lsim"><thead><tr><th scope="col">${nba ? 'Seed' : 'Spot'}</th><th scope="col" style="text-align:left">Team</th><th scope="col">Proj. ${nba ? 'wins' : 'points'}</th><th scope="col">Playoffs</th><th scope="col">${nba ? 'Title' : 'Cup'}</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  }).join('');
}

function saying(sport, inputs, result, F) {
  const nba = sport === 'nba';
  const L = F.L;
  const confs = F.confs;
  const out = [];
  const fav = F.fav;
  out.push(`<li><strong>The favorite is still an underdog to the field.</strong> The ${esc(fav.name)} win the ${nba ? 'NBA title' : 'Stanley Cup'} in ${pctText(fav.champion)} of ${count(result.runs)} simulated postseasons, the best of any club, which means someone else wins it in ${pctText(1 - fav.champion)} of them. ${nba ? 'Four rounds of best of seven' : 'Sixteen wins across four best of seven rounds'} is a long way to go, even for the best team.</li>`);
  const confFav = confs.map((c) => result.teams.filter((t) => t.conference === c).sort((a, b) => b.final - a.final)[0]);
  out.push(`<li><strong>The conference favorites.</strong> ${confFav.map((t, i) => `In the ${esc(confs[i])} the ${esc(t.name)} reach the ${esc(L.finals)} ${pctText(t.final)} of the time`).join('; ')}.</li>`);
  if (nba) {
    const pi = result.teams.slice().sort((a, b) => b.play_in - a.play_in)[0];
    out.push(`<li><strong>The play-in is a real risk for good teams.</strong> The club most likely to end up there is the ${esc(pi.name)}, in the play-in ${pctText(pi.play_in)} of the time. Finishing seventh or eighth means one extra game, finishing ninth or tenth means two wins in a row on the road just to reach the first round.</li>`);
  } else {
    const wc = result.teams.slice().sort((a, b) => b.play_in - a.play_in)[0];
    out.push(`<li><strong>The wild card race.</strong> The club most likely to get in as a wild card is the ${esc(wc.name)}, ${pctText(wc.play_in)} of the time. A wild card crosses to face a division winner in round one, so finishing third in a division is often the easier road.</li>`);
  }
  if (F.bubble.length) {
    out.push(`<li><strong>Too close to call.</strong> ${(x => x.charAt(0).toUpperCase() + x.slice(1))(F.bubble.slice(0, 6).map((t) => `the ${esc(t.name)} (${pctText(t.playoffs)})`).join(', '))} make the playoffs in between 35% and 65% of simulated seasons. Those are the clubs whose next few weeks move the bracket most.</li>`);
  }
  if (!F.final) {
    out.push(`<li><strong>Nothing has been played yet.</strong> No ${esc(inputs.season_label)} regular season game is final, so every number here comes from the model's ratings before ${nba ? 'the ball has been tipped' : 'the puck has been dropped'}. The page is rebuilt twice a day and tightens as results come in.</li>`);
  }
  return `<ul class="lsim-say">${out.join('\n')}</ul>`;
}

function playoffPage(sport, inputs, result, shell) {
  const F = facts(sport, inputs, result);
  const L = F.L;
  const nba = sport === 'nba';
  const sportName = L.label;
  const url = `/${sport}-playoff-simulator/`;
  const sib = `/${sport}-season-simulator/`;
  const season = inputs.season_label;
  const title = `${sportName} Playoff Simulator ${season} | ${nba ? 'Bracket Picker and Predictor' : 'Stanley Cup Bracket Predictor'}`;
  const h1 = `${sportName} Playoff Simulator`;
  const desc = nba
    ? `Free NBA playoff simulator and bracket picker for ${season}. Pick every play-in game and series through the NBA Finals, or simulate the postseason ${count(result.runs)} times for title odds.`
    : `Free NHL playoff simulator and bracket picker for ${season}. Set the wild cards, pick every series through the Stanley Cup Final, or simulate the playoffs ${count(result.runs)} times for Cup odds.`;
  const fav = F.fav, fav2 = F.fav2;

  const cfg = bracketCfg(sport, inputs, result);
  const favState = PB.fill(cfg, { seeds: cfg.seeds, picks: {} }, 'fav');
  const favChamp = PB.build(cfg, favState).champion;

  const formatNba = `<p>Each conference sends six teams straight to the playoffs. The teams that finish seventh through tenth play the play-in tournament: seven hosts eight and the winner takes the 7 seed, nine hosts ten and the loser goes home, and the loser of seven against eight hosts the winner of nine against ten for the 8 seed. That is why the bracket above has a play-in column: a 9 or 10 seed has to win twice on the road to reach the first round.</p>
<p>The first round is 1 against 8, 4 against 5, 2 against 7 and 3 against 6. The bracket is fixed, there is no reseeding, so the 1 seed's second round opponent is always the winner of 4 against 5. Every series is best of seven, played 2-2-1-1-1: the team with the better regular season record hosts games one, two, five and seven. Home court in the NBA Finals goes to the team with the better record, whichever conference it comes from.</p>`;
  const formatNhl = `<p>Teams earn two points for a win and one for a loss in overtime or a shootout. The top three teams in each of the ${F.divs.length} divisions make the playoffs, and the next two teams in each conference by points take the wild cards, 16 teams in all. The division winner with more points plays the second wild card, the other division winner plays the first, and the second and third place teams in each division meet.</p>
<p>The bracket stays inside the division through the second round, so the first two rounds decide a division champion on each side before the conference final. There is no reseeding. Every series is best of seven, played 2-2-1-1-1 with home ice to the team with more points, and that includes the Stanley Cup Final.</p>`;

  const oddsHow = `<p>The percentage beside each team in the bracket is that team's chance to win that matchup. ${nba ? 'Play-in games are single games; every other round is' : 'Every round is'} a best of seven, and the chance is worked out exactly, game by game, from the model's single game win probability at each arena in the 2-2-1-1-1 order, so home ${nba ? 'court' : 'ice'} counts for what it is worth and no more. Your champion card multiplies every pick you made into the model's odds of that exact bracket, which is why a bracket full of favorites is still a long shot.</p>
<p>The seeds start from the projected standings: every team's average ${L.unit} across ${count(result.runs)} simulated ${esc(season)} seasons, from the same game model the <a href="${sib}">${sportName} Season Simulator</a> uses. Edit seeds lets you set any field you like. The odds table is a different question answered the same way: it plays the regular season and the whole postseason ${count(result.runs)} times and counts how often each club reaches each round. How the model has scored on a season it never saw is on the season simulator and on the <a href="/methodology/#simulators">methodology page</a>.</p>`;

  const faqs = [
    [`What is an ${sportName} playoff simulator?`, `A tool that plays out the ${sportName} postseason. Here it does two jobs: a bracket picker where you choose the winner of every ${nba ? 'play-in game and series' : 'series'} through the ${L.finals}, and a predictor that simulates the ${season} season and playoffs ${count(result.runs)} times to give every team's odds of reaching each round.`],
    [`How do I fill out an ${sportName} playoff bracket?`, `Click a team in any matchup to advance it. Later rounds fill in as you go, and changing an early pick clears only the picks that depended on it. Fill with favorites takes the model's favorite in every open matchup, Simulate the rest draws them from the model's odds, and Edit seeds lets you change the field before you start.`],
    nba ? ['How does the NBA play-in tournament work?', 'Seven hosts eight and the winner is the 7 seed. Nine hosts ten and the loser is out. The loser of seven against eight then hosts the winner of nine against ten, and that winner is the 8 seed. The bracket above plays all three games.']
      : ['How are the NHL wild cards decided?', 'After the top three teams in each division, the next two teams in each conference by points are the wild cards. The division winner with more points plays the second wild card and the other division winner plays the first.'],
    [`Who is favored to win the ${season} ${nba ? 'NBA title' : 'Stanley Cup'}?`, `In the current projection the ${fav.name} win it ${pctText(fav.champion)} of the time, ahead of the ${fav2.name} at ${pctText(fav2.champion)}. Those numbers move as results come in, and the page is rebuilt twice a day.`],
    [`Can I share my ${sportName} bracket?`, `Yes. Share bracket copies a link that carries your seeds and picks, and anyone who opens it sees the same bracket. Your bracket is also kept on your own device, so it is still there when you come back.`],
    [`Is the ${sportName} playoff simulator free?`, RUN_POLICY.faqAnswer('Yes. The bracket picker, the projected field and the published odds are always free.')],
  ];
  const faq = faqBlock(faqs);

  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebApplication', name: `TrustMyRecord ${h1}`, applicationCategory: 'SportsApplication',
      operatingSystem: 'Web', url: SITE + url, description: desc, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      dateModified: leagueDateModified(sport, 'playoff', inputs, result).date },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Sports Simulators', item: SITE + '/sports-simulators/' },
      { '@type': 'ListItem', position: 3, name: `${sportName} Simulator`, item: SITE + L.hub },
      { '@type': 'ListItem', position: 4, name: h1, item: SITE + url }] },
  ];
  const openerLine = seasonStateLine(season, inputs.schedule, Date.now());
  const favC = cfg.teams[favChamp];

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<!-- NBA_NHL_SIM_CLUSTER_20260915 + PLAYOFF_BRACKET_20260929. Baked by scripts/build_league_sim_pages.js. Do not edit by hand. -->
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}" />
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${esc(h1)} ${esc(season)}" />
<meta property="og:description" content="${esc(desc)}" />
<meta property="og:url" content="${SITE}${url}" />
<meta property="og:site_name" content="TrustMyRecord" />
<meta property="og:image" content="${SITE}/static/og/og-home.png" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(h1)} ${esc(season)}" />
<meta name="twitter:description" content="${esc(desc)}" />
<meta name="twitter:image" content="${SITE}/static/og/og-home.png" />
<link rel="icon" type="image/png" href="/static/favicon.png">
${ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x)}</script>`).join('\n')}
<script type="application/ld+json">${faq.ld}</script>
${leagueDateModified(sport, 'playoff', inputs, result).marker}
<script>window.SIM_GATE_FLAGS = { gate: true, resume: true, autoSave: false, meter: true };</script>
${shell.head}
<link rel="stylesheet" href="/static/css/tmr-playoff-bracket.css?v=${PB_CSS_V}">
<style>${CSS}
  .lsim-links{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px}
  .lsim-links a{font-weight:700;font-size:.88rem;padding:8px 12px;border-radius:9px;border:1px solid var(--line,#23324a);text-decoration:none;color:inherit}
  .lsim-links a:first-child{background:#38bdf8;border-color:#38bdf8;color:#06121f}
  ul.lsim-say{padding-left:1.1em}
  ul.lsim-say li{margin:0 0 10px}
</style>
</head>
<body class="tmr-ds-shell tmr-ds--dark">
${NAV_RESERVE}
<main class="wrap lsim-wrap" id="lsim" data-sport="${sport}" data-mode="playoff">
  <nav class="simcrumb" aria-label="Breadcrumb" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:.8rem;margin:0 0 14px;opacity:.85;">
    <a href="/" style="color:inherit;text-decoration:none;">Home</a><span aria-hidden="true" style="opacity:.45;">&rsaquo;</span>
    <a href="/sports-simulators/" style="color:inherit;text-decoration:none;">Sports Simulators</a><span aria-hidden="true" style="opacity:.45;">&rsaquo;</span>
    <a href="${L.hub}" style="color:inherit;text-decoration:none;">${sportName} Simulator</a><span aria-hidden="true" style="opacity:.45;">&rsaquo;</span>
    <span aria-current="page" style="font-weight:600;">${esc(h1)}</span>
  </nav>
  <section class="hero lsim-hero">
    <h1>${esc(h1)}</h1>
    <p>Build the ${esc(season)} ${nba ? 'NBA playoff bracket from the play-in to the NBA Finals' : 'Stanley Cup playoff bracket from the wild cards to the Stanley Cup Final'}, pick every ${nba ? 'game and series' : 'series'} yourself or let the model fill it in, then check your call against ${count(result.runs)} simulated postseasons. ${esc(openerLine)}.</p>
    <div class="lsim-links">
      <a href="#bracket">Build your bracket</a>
      <a href="#odds">${esc(season)} playoff odds</a>
      <a href="${sib}">${sportName} Season Simulator</a>
      <a href="${L.hub}">${sportName} Game Simulator</a>
    </div>
  </section>

  <section class="panel" id="bracket">
    <h2>Build your ${esc(season)} ${sportName} playoff bracket</h2>
    <p>The bracket opens with the projected field and the model's favorite advanced in every ${nba ? 'game and series' : 'series'}, which ends with the ${esc(favC ? favC.n : fav.name)} winning the ${nba ? 'NBA title' : 'Stanley Cup'}. Click any team to change it. The percentage is that team's chance to win the matchup.</p>
    ${PB.widget(cfg, favState)}
  </section>

  <section class="panel">
    <h2>The projected ${esc(season)} ${sportName} playoff picture</h2>
    <p>${nba ? 'Seeds one through ten in each conference' : 'The top three in every division and the two wild cards in each conference'}, ordered by projected ${L.unit} across ${count(result.runs)} simulated seasons. This is the field the bracket starts from.</p>
    <div class="lsim-grid">${pictureTable(sport, cfg, result)}</div>
  </section>

  <section class="panel" id="odds"><h2>${esc(season)} ${sportName} playoff odds</h2>
    <p>How often each club reaches each round across ${count(result.runs)} simulated ${esc(season)} seasons and postseasons. Press Run to play a fresh set from today's schedule and results.</p>
    <div class="lsim-run">
      <label>Seasons <select id="lsimRuns"><option value="1000">1,000</option><option value="2000" selected>2,000</option><option value="5000">5,000</option><option value="10000">10,000</option></select></label>
      <span class="small dim">The published figures come from ${count(result.runs)} seasons; a run of 2,000 moves each percentage by about a point.</span>
      <button class="btn primary" type="button" id="runSim">Run the playoffs</button>
      <span id="lsimStatus" role="status" aria-live="polite"></span>
    </div>
    <p id="lsimStamp">${UI.stamp(result, inputs)}</p>
    <div id="lsimOdds">${UI.oddsTable(result)}</div>${TEAM_DETAIL}
  </section>

  <section class="lsim-copy">
    <h2>What the simulations are saying</h2>
    ${saying(sport, inputs, result, F)}
  </section>

  ${pickPanel(sport, inputs)}

  <section class="lsim-copy">
    <h2>How the ${esc(season)} ${sportName} playoffs work</h2>
    ${nba ? formatNba : formatNhl}
    <h2>How the bracket odds are produced</h2>
    ${oddsHow}
${nba ? '' : (() => { const e = nhlEvidence(inputs); return `    <h2>How far to trust the Stanley Cup odds</h2>
    ${e.nhlUncertainty}
    ${e.nhlLive}
    ${e.nhlGaps}
`; })()}    <h2>Simulations are useful. Verified records matter more.</h2>
    <p>A simulator can tell you what might happen. It cannot tell you who has actually been right. That is what TrustMyRecord is built for: every pick is locked before the game, graded automatically and counted on a public record, with no deleted losers and no edited history. Use the bracket to do your homework, then put your read on the record with the <a href="/${sport}-pick-tracker/">${sportName} pick tracker</a>, and see who has earned it on the <a href="/leaderboards/">leaderboard</a> and among the <a href="/handicappers/">verified handicappers</a>.</p>

    <h2 id="faq">${esc(h1)} FAQ</h2>
    ${faq.html}
  </section>

  ${nextStepPanel(sportName)}
  <section class="panel">
    <h2>More ${sportName} simulators</h2>
    <div class="linkgrid">
    <a href="${L.hub}">${sportName} Simulator<small>Simulate any game with a full box score</small></a>
    <a href="${sib}">${sportName} Season Simulator<small>Projected standings and ${L.unit}</small></a>
    <a href="${L.archive}">${sportName} Simulation Results<small>Archived simulations</small></a>
    <a href="/${L.other}-playoff-simulator/">${LEAGUE[L.other].label} Playoff Simulator<small>The same bracket tool for the ${LEAGUE[L.other].label}</small></a>
    <a href="/nfl-playoff-simulator/">NFL Playoff Simulator<small>Football</small></a>
    <a href="/mlb-playoff-simulator/">MLB Playoff Simulator<small>Baseball</small></a>
    <a href="/sports-simulators/">All Sports Simulators<small>MLB, NFL, NBA and NHL</small></a>
    </div>
  </section>
  <section class="panel">
    <h2>Simulate a single ${sportName} team</h2>
    <div class="linkgrid">
    ${teamLinks(sport)}
    </div>
  </section>
</main>
<div class="foot wrap">TrustMyRecord ${esc(h1)} &middot; a model projection, not betting advice &middot; <a href="${url}#faq">FAQ</a></div>
<link rel="stylesheet" href="/static/css/tmr-sim-share.css?v=${assetV('static/css/tmr-sim-share.css')}">
<script defer src="/static/js/tmr-sim-share.js?v=${assetV('static/js/tmr-sim-share.js')}"></script>
<script defer src="/static/js/league-season-engine.js?v=${LS_ENGINE_V}"></script>
<script defer src="/static/js/league-season-sim.js?v=${LS_SIM_V}"></script>
<script defer src="/static/js/playoff-bracket.js?v=${PB_JS_V}"></script>
<script defer src="/static/js/sim-run-gate.js" data-sport="${sport}_playoff"></script>
${shell.tail}
</body>
</html>
`;
}

/* Content hashes for the two bracket assets, the same 12 characters CI pins. */
function assetV(rel) {
  try {
    const bytes = require('child_process').execFileSync('git', ['show', `HEAD:${rel}`], { cwd: ROOT, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
    return require('crypto').createHash('sha256').update(bytes).digest('hex').slice(0, 12);
  } catch (e) {
    return require('crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex').slice(0, 12);
  }
}
const PB_JS_V = assetV('static/js/playoff-bracket.js');
/* SEASON_ENGINE_VERSIONING_20261007: the season and playoff pages loaded the
   engine and its UI with no version, so a browser kept a 4-hour cached copy after
   a deploy and Run could use an older engine than the published tables. Bake
   commits skip CI, so the bake pins them itself, the same 12 characters CI uses. */
const LS_ENGINE_V = assetV('static/js/league-season-engine.js');
const LS_SIM_V = assetV('static/js/league-season-sim.js');
const PB_CSS_V = assetV('static/css/tmr-playoff-bracket.css');

/* PICK THE NEXT GAMES, the NFL Playoff Simulator's interaction for NBA and NHL.
   The next three game days that are not final, each game with the model's win
   probability for both sides. A visitor taps a winner; Run then plays every
   season with that result fixed (engine opts.forced) and the picks are kept on
   the device. Server rendered, so the matchups and probabilities are crawlable. */
function pickPanel(sport, inputs) {
  const L = LEAGUE[sport];
  const now = Date.now();
  const open = inputs.schedule.filter((g) => !g.final && Date.parse(g.date) >= now - 6 * 3600e3);
  const days = [];
  for (const g of open) {
    const day = ptDate(g.date);
    if (days.indexOf(day) < 0) { if (days.length === 3) break; days.push(day); }
  }
  const team = (a) => inputs.teams.find((t) => t.espn_abbr === a);
  const img = (t) => (t && t.logo ? `<img src="${esc(t.logo)}" alt="" width="22" height="22" loading="lazy">` : '');
  const rows = days.map((day) => {
    const games = open.filter((g) => ptDate(g.date) === day).slice(0, 16).map((g) => {
      const h = team(g.home), a = team(g.away);
      const cell = inputs.matchups[g.home] && inputs.matchups[g.home][g.away] && E.gameProb(inputs, g);
      if (!h || !a || !cell) return '';
      const ph = Math.round(cell.p * 100);
      return `<div class="pick" data-game="${esc(g.id)}">
        <button type="button" class="pk" data-side="away" aria-pressed="false">${img(a)}<span>${esc(a.short)}</span><small>${100 - ph}%</small></button>
        <span class="at">at</span>
        <button type="button" class="pk" data-side="home" aria-pressed="false">${img(h)}<span>${esc(h.short)}</span><small>${ph}%</small></button>
      </div>`;
    }).join('');
    return games ? `<h3>${esc(day)}</h3><div class="picks">${games}</div>` : '';
  }).join('');
  if (!rows) return '';
  return `<section class="panel" id="lsimPicks">
    <h2>Pick the next ${L.label} games</h2>
    <p class="small">Tap the team you think wins. The percentage is the model's win probability for that side. Your picks stay on this device, and the next Run plays every season with those results locked in. <span id="lsimPickCount"></span> <button type="button" class="btn" id="lsimClearPicks" hidden>Clear picks</button></p>
    ${rows}
  </section>`;
}

/* The hub block: links to the cluster plus the next real slate. */
/* SIM_WEEK_20261023: the next seven days of games with the model's win
   probability, the closest and most lopsided of them, the questions people ask
   about them, and the projected leaders. Every number comes from the same inputs
   and season projection the simulator runs; rebaked with the cluster block. */
function weekBlock(sport, inputs, result) {
  const L = LEAGUE[sport];
  const now = Date.now();
  const games = inputs.schedule.filter((g) => !g.final && Date.parse(g.date) >= now - 6 * 3600e3
    && Date.parse(g.date) < now + 7 * 86400e3 && inputs.matchups[g.home] && inputs.matchups[g.home][g.away]);
  if (games.length < 3) return '';
  const team = (a) => inputs.teams.find((t) => t.espn_abbr === a) || { name: a, short: a };
  const teamUrl = (t) => (fs.existsSync(path.join(ROOT, sport + '-simulator', 'teams', slugOf(t.name), 'index.html'))
    ? `/${sport}-simulator/teams/${slugOf(t.name)}/` : null);
  const link = (t) => { const u = teamUrl(t); return u ? `<a href="${u}">${esc(t.name)}</a>` : esc(t.name); };
  const pairUrl = (a, h) => {
    const slug = rivalrySlug(sport, a, h);
    return fs.existsSync(path.join(ROOT, sport + '-simulator', slug, 'index.html')) ? `/${sport}-simulator/${slug}/` : null;
  };
  const dayOf = (iso) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'long', month: 'long', day: 'numeric' });
  const shortDay = (iso) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', day: 'numeric' });
  const time = (iso) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit' }) + ' PT';
  const rows = games.map((g) => {
    const h = team(g.home), a = team(g.away), ph = E.gameProb(inputs, g).p;
    const fav = ph >= 0.5 ? h : a, pf = ph >= 0.5 ? ph : 1 - ph;
    return { g, h, a, ph, fav, dog: fav === h ? a : h, pf, favHome: fav === h };
  });
  const days = [...new Set(rows.map((r) => dayOf(r.g.date)))];
  const tables = days.map((d) => `<h3>${esc(d)}</h3>
    <div class="lsimw-wrap"><table class="lsimw-table">
      <thead><tr><th>Game</th><th>Time</th><th>Simulator favorite</th></tr></thead>
      <tbody>${rows.filter((r) => dayOf(r.g.date) === d).map((r) => {
        const u = pairUrl(r.a, r.h);
        return `<tr><td>${link(r.a)} at ${link(r.h)}${u ? ` <a class="lsimw-more" href="${u}">matchup</a>` : ''}</td><td>${esc(time(r.g.date))}</td><td>${esc(r.fav.short || r.fav.name)} ${Math.round(r.pf * 100)}%</td></tr>`;
      }).join('')}</tbody>
    </table></div>`).join('');
  const line = (r) => `<li>${link(r.a)} at ${link(r.h)}, ${esc(shortDay(r.g.date))}: the ${esc(r.fav.name)} win ${Math.round(r.pf * 100)}% of simulations${r.favHome ? ' at home' : ' on the road'}.</li>`;
  const closest = [...rows].sort((x, y) => x.pf - y.pf).slice(0, 5);
  const biggest = [...rows].sort((x, y) => y.pf - x.pf).slice(0, 5);
  const asks = rows.slice(0, 8).map((r) => {
    const pct = Math.round(r.pf * 100);
    const read = pct >= 65 ? 'a clear favorite' : pct >= 55 ? 'the favorite' : 'a slight favorite, close to a coin flip';
    return `<div class="lsimw-q"><h3>Who will win ${esc(r.a.short || r.a.name)} vs ${esc(r.h.short || r.h.name)} on ${esc(shortDay(r.g.date))}?</h3>
      <p>The simulator makes the ${esc(r.fav.name)} ${read}: they win ${pct}% of simulated games against the ${esc(r.dog.name)}${r.favHome ? ' at home' : ' on the road'} (${esc(time(r.g.date))}).</p></div>`;
  }).join('');
  const key = sport === 'nhl' ? 'points_mean' : 'wins_mean';
  const leaders = [...(result.teams || [])].sort((x, y) => y[key] - x[key]).slice(0, 5);
  const favs = [...(result.teams || [])].sort((x, y) => y.champion - x.champion).slice(0, 5);
  const span = `${shortDay(rows[0].g.date)} to ${shortDay(rows[rows.length - 1].g.date)}`;
  return `
  <style>
    .lsimw-wrap{overflow-x:auto;margin:6px 0 14px}
    .lsimw-table{width:100%;border-collapse:collapse;font-size:.9rem}
    .lsimw-table th,.lsimw-table td{padding:7px 8px;border-bottom:1px solid var(--line,#23324a);text-align:left;vertical-align:top}
    .lsimw-table th{font-size:.75rem;text-transform:uppercase;letter-spacing:.04em;opacity:.7}
    .lsimw-table td:nth-child(2),.lsimw-table td:nth-child(3){white-space:nowrap}
    .lsimw-more{font-size:.75rem;opacity:.8;margin-left:4px}
    .lsimw-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px}
    .lsimw-cols ul{margin:6px 0 0;padding-left:18px;line-height:1.55}
    .lsimw-q h3{font-size:1rem;margin:14px 0 4px}
    .lsimw-q p{margin:0}
  </style>
  <section class="panel" id="weekSims">
    <h2>This week's ${L.label} simulations: ${esc(span)}</h2>
    <p>Every ${L.label} game in the next seven days with the simulator's favorite and how often that team wins, from the same model the simulator above runs. The board is rebuilt several times a day, so new games and changed odds show up on their own.</p>
    ${tables}
  </section>
  <section class="panel" id="weekStandouts">
    <h2>Closest games and biggest favorites this week</h2>
    <div class="lsimw-cols">
      <div><h3>Closest to a coin flip</h3><ul>${closest.map(line).join('')}</ul></div>
      <div><h3>Biggest favorites</h3><ul>${biggest.map(line).join('')}</ul></div>
    </div>
  </section>
  <section class="panel" id="weekQuestions">
    <h2>Who will win this week's ${L.label} games?</h2>
    <p>Straight from the simulator's numbers. Pick any of these games in the simulator at the top of this page to play it out with a full box score.</p>
    ${asks}
  </section>
  ${leaders.length ? `<section class="panel" id="projectedLeaders">
    <h2>Projected ${esc(inputs.season_label)} ${L.label} leaders</h2>
    <p>From ${count(result.runs)} simulated ${esc(inputs.season_label)} seasons, with every game already played counted at its real final score.</p>
    <p id="seasonHandoff">The simulator at the top of this page plays one game at a time. For the whole season, the <a href="/${sport}-season-simulator/">${L.label} season simulator</a> projects ${L.unit} with an 80% range and the full standings for all ${inputs.teams.length} teams, and the <a href="/${sport}-playoff-simulator/">${L.label} playoff simulator</a> plays the bracket round by round.</p>
    <div class="lsimw-cols">
      <div><h3>Most projected ${L.unit}</h3><ul>${leaders.map((t) => `<li>${link(t)}: ${UI_one(t[key])} ${L.unit} on average, playoffs ${pctText(t.playoffs)} of the time.</li>`).join('')}</ul></div>
      <div><h3>${esc(L.trophy)} favorites</h3><ul>${favs.map((t) => `<li>${link(t)}: win the ${esc(L.trophy)} in ${pctText(t.champion)} of simulated seasons.</li>`).join('')}</ul></div>
    </div>
    <div class="linkgrid"><a href="/${sport}-season-simulator/">${L.label} Season Simulator<small>All ${inputs.teams.length} teams</small></a><a href="/${sport}-playoff-simulator/">${L.label} Playoff Simulator<small>Round by round odds</small></a></div>
  </section>` : ''}`;
}

/* ONE_NUMBER_20261105: says what the slate number is, by what the API actually served. "Same
   calibrated model" was false for both sports: a run could name the other favourite. */
function slateNote(sport, inputs, games) {
  const at = new Date(inputs.generated_at).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit' }) + ' PT';
  const served = games.length && games.every((g) => typeof g.p_forecast === 'number' || typeof g.p_home === 'number' && sport === 'nhl');
  if (served && sport === 'nba') return `The percentage is each team's win probability for this game, with its real rest and the players listed out at ${esc(at)}. It is the number a run of the game returns.`;
  if (served) return `The percentage is each team's win probability for this game, with its rest and the goaltender in line to start at ${esc(at)}. It is the number a run of the game returns.`;
  if (sport === 'nba') return "The percentage is each team's win probability from the season forecast, with rest but before injuries. A run of the game also counts who is out, so it can differ.";
  return "The percentage is each team's win probability from the season ratings with its usual starting goaltender. A run of the game uses the goaltender in line to start, so it can differ.";
}

function hubBlock(sport, inputs, rivalries, result) {
  const L = LEAGUE[sport];
  const now = Date.now();
  const upcoming = inputs.schedule.filter((g) => !g.final && Date.parse(g.date) >= now - 6 * 3600e3);
  const first = upcoming[0];
  const day = first ? ptDate(first.date) : null;
  const games = first ? upcoming.filter((g) => ptDate(g.date) === day).slice(0, 16) : [];
  const team = (a) => inputs.teams.find((t) => t.espn_abbr === a) || { name: a, short: a };
  const img = (t) => (t.logo ? `<img src="${esc(t.logo)}" alt="" width="24" height="24" loading="lazy" style="width:24px;height:24px">` : '');
  const time = (iso) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit' }) + ' PT';
  const cards = games.map((g) => {
    const h = team(g.home), a = team(g.away);
    const c = inputs.matchups[g.home] && inputs.matchups[g.home][g.away] && E.gameProb(inputs, g);
    const ph = c ? Math.round(c.p * 100) : null;
    return `<div class="lsimh-game">
        <div class="lsimh-row">${img(a)}<span>${esc(a.name)}</span><b>${ph == null ? '' : 100 - ph + '%'}</b></div>
        <div class="lsimh-row">${img(h)}<span>${esc(h.name)}</span><b>${ph == null ? '' : ph + '%'}</b></div>
        <div class="lsimh-meta">${esc(time(g.date))}${ph == null ? '' : ` &middot; <span class="lsimh-bar"><i style="width:${100 - ph}%"></i></span>`}</div>
      </div>`;
  }).join('');
  const divs = [...new Set((rivalries || []).map((r) => r.div))].sort();
  const rivalGrid = divs.map((d) => `<h3>${esc(d)} Division</h3><div class="linkgrid">${rivalries.filter((r) => r.div === d).map((r) => `<a href="${r.url}">${esc(r.label)}<small>Meetings and win probability</small></a>`).join('')}</div>`).join('');
  return `<!--MK:leagueSimCluster-->
  <style>
    .lsimh-games{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:10px;margin:10px 0}
    .lsimh-game{border:1px solid var(--line,#23324a);border-radius:12px;padding:10px 12px}
    .lsimh-row{display:flex;align-items:center;gap:8px;padding:3px 0}
    .lsimh-row span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .lsimh-meta{font-size:.78rem;opacity:.75;margin-top:4px;display:flex;align-items:center;gap:6px}
    .lsimh-bar{display:inline-block;width:80px;height:6px;border-radius:3px;background:rgba(56,189,248,.35);overflow:hidden}
    .lsimh-bar i{display:block;height:100%;background:#f59e0b}
  </style>
  ${cards ? `<section class="panel" id="todaysGames">
    <h2>Next ${L.label} games: ${esc(day)}</h2>
    <p>${slateNote(sport, inputs, games)} Choose the game in the simulator above to play it out with a full box score.</p>
    <div class="lsimh-games">${cards}</div>
  </section>` : ''}
  ${result ? weekBlock(sport, inputs, result) : ''}
  <section class="panel" id="seasonPlayoffSims">
    <h2>${L.label} season and playoff simulators</h2>
    <div class="linkgrid">
      <a href="/${sport}-season-simulator/">${L.label} Season Simulator<small>Projected ${inputs.season_label} standings and ${L.unit}</small></a>
      <a href="/${sport}-playoff-simulator/">${L.label} Playoff Simulator<small>${sport === 'nba' ? 'Play-in, seeds and title odds' : 'Wild cards, bracket and Stanley Cup odds'}</small></a>
    </div>
  </section>
  ${rivalGrid ? `<section class="panel" id="divisionRivalries">
    <h2>${L.label} division rivalries</h2>
    ${rivalGrid}
  </section>` : ''}
  <section class="panel" id="buildRecord">
    <h2>Don't just simulate. Build a record.</h2>
    <p>A simulation is a read on a game. It only becomes worth something when you put it on the line and let it be graded. On TrustMyRecord every pick is timestamped before the game, graded automatically from the final score and added to a public record that cannot be edited or deleted, so your ${L.label} reads build a win rate, units and ROI anyone can check.</p>
    <div class="linkgrid">
      <a href="/sportsbook/">Sportsbook<small>Lock a pick from today's board</small></a>
      <a href="/${sport}-pick-tracker/">${L.label} Pick Tracker<small>Track your ${L.label} record</small></a>
      ${fs.existsSync(path.join(ROOT, sport + '-handicappers', 'index.html')) ? `<a href="/${sport}-handicappers/">${L.label} Handicappers<small>Verified ${L.label} records</small></a>` : `<a href="/handicappers/">Handicappers<small>Verified records in every sport</small></a>`}
      <a href="/leaderboards/">Leaderboards<small>The top verified records</small></a>
    </div>
  </section>
  <!--/MK:leagueSimCluster-->`;
}

function patchHub(sport, inputs, rivalries, result) {
  const file = path.join(ROOT, sport + '-simulator', 'index.html');
  let html = fs.readFileSync(file, 'utf8');
  const block = hubBlock(sport, inputs, rivalries, result);
  const re = /<!--MK:leagueSimCluster-->[\s\S]*?<!--\/MK:leagueSimCluster-->/;
  if (re.test(html)) html = html.replace(re, block);
  else html = html.replace(/(<div id="result"><\/div>)/, `$1\n  ${block}`);
  if (!re.test(html)) throw new Error(`${sport} hub: no place for the cluster block`);
  fs.writeFileSync(file, SIMUX.inject(html));
}

/* Each existing team simulator page gets that club's own season projection,
   between <!--MK:leagueSimTeam--> markers, linking into the cluster. Real,
   per club numbers, so no two blocks read alike. A page missing from disk is
   skipped, never created here. */
function slugOf(name) {
  return String(name).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
/* One URL per division pair: an existing hand built matchup page in either
   order wins, otherwise the pair is written alphabetically. */
function rivalrySlug(sport, a, b) {
  const x = slugOf(a.short || a.name), y = slugOf(b.short || b.name);
  const dir = path.join(ROOT, sport + '-simulator');
  if (fs.existsSync(path.join(dir, `${x}-vs-${y}`, 'index.html'))) return `${x}-vs-${y}`;
  if (fs.existsSync(path.join(dir, `${y}-vs-${x}`, 'index.html'))) return `${y}-vs-${x}`;
  return [x, y].sort().join('-vs-');
}

/* DIVISION RIVALRY PAGES, what NFL has: every division pair that has no page
   yet gets one, built from both clubs' own projections and every meeting on the
   schedule with the model's win probability. Marked MK:leagueSimRivalry so a
   rebuild owns them and never touches the hand built matchup pages. */
function writeRivalries() {
  /* DISABLED 2026-09-15 by Nima: this created 137 NBA and NHL pages that were
     never asked for. It writes nothing and returns nothing, so no page, no hub
     grid row and no sitemap entry can come back from it. */
  return [];
}

function writeRivalriesDisabled(sport, inputs, result, shell) {
  const L = LEAGUE[sport];
  const nhl = sport === 'nhl';
  const made = [];
  const divs = {};
  result.teams.forEach((t) => { (divs[t.division] || (divs[t.division] = [])).push(t); });
  for (const d of Object.keys(divs).sort()) {
    const list = divs[d].slice().sort((a, b) => a.short.localeCompare(b.short));
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        const slug = rivalrySlug(sport, a, b);
        const file = path.join(ROOT, sport + '-simulator', slug, 'index.html');
        if (fs.existsSync(file) && !/NBA_NHL_RIVALRY_20260915/.test(fs.readFileSync(file, 'utf8'))) {
          made.push({ url: `/${sport}-simulator/${slug}/`, label: `${a.short} vs ${b.short}`, div: d, existing: true });
          continue;
        }
        const meets = inputs.schedule.filter((g) => (g.home === a.abbr && g.away === b.abbr) || (g.home === b.abbr && g.away === a.abbr));
        const byAbbr = { [a.abbr]: a, [b.abbr]: b };
        const day = (iso) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
        const rows = meets.map((g) => {
          const h = byAbbr[g.home], w = byAbbr[g.away];
          const c = inputs.matchups[g.home] && inputs.matchups[g.home][g.away] && E.gameProb(inputs, g);
          const res = g.final && g.home_score != null ? `Final: ${esc(w.short)} ${g.away_score}, ${esc(h.short)} ${g.home_score}`
            : c ? `${esc(h.short)} ${Math.round(c.p * 100)}%, ${esc(w.short)} ${100 - Math.round(c.p * 100)}%` : '';
          return `<tr><td>${esc(day(g.date))}</td><td>${esc(w.name)} at ${esc(h.name)}</td><td class="r">${res}</td></tr>`;
        }).join('');
        const stat = (t) => nhl ? `${UI_one(t.points_mean)} points` : `${UI_one(t.wins_mean)} wins`;
        const url = `/${sport}-simulator/${slug}/`;
        const h1 = `${a.short} vs ${b.short} Simulator`;
        const title = `${a.short} vs ${b.short} ${inputs.season_label} | Win Probability, Schedule and ${d} Odds`;
        const desc = `${a.name} vs ${b.name} in ${inputs.season_label}: all ${meets.length} meetings with the model's win probability, and each team's projected ${L.unit}, ${d} Division title and playoff odds.`;
        const faqs = [
          [`Who wins ${a.short} vs ${b.short}?`, meets.filter((g) => !g.final).slice(0, 4).map((g) => {
            const c = E.gameProb(inputs, g);
            return `${day(g.date)}: the ${byAbbr[g.home].short} win at home ${Math.round(c.p * 100)}% of the time.`;
          }).join(' ') || 'Every meeting this season is final.'],
          [`Who is favored in the ${d} Division?`, `Across ${count(result.runs)} simulated seasons the ${a.short} win the division ${pctText(a.division_title)} of the time and the ${b.short} ${pctText(b.division_title)}.`],
        ];
        const faq = faqBlock(faqs);
        const kp = (t) => `<div class="kpi"><b>${t.logo ? `<img src="${esc(t.logo)}" alt="" width="22" height="22"> ` : ''}${stat(t)}</b><span>${esc(t.short)}: ${pctText(t.division_title)} division, ${pctText(t.playoffs)} playoffs, ${pctText(t.champion)} ${nhl ? 'Stanley Cup' : 'title'}</span></div>`;
        const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<!-- NBA_NHL_RIVALRY_20260915. Baked by scripts/build_league_sim_pages.js. Do not edit by hand. -->
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}" />
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${esc(h1)}" />
<meta property="og:description" content="${esc(desc)}" />
<meta property="og:url" content="${SITE}${url}" />
<meta property="og:site_name" content="TrustMyRecord" />
<meta property="og:image" content="${SITE}/static/og/og-home.png" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="icon" type="image/png" href="/static/favicon.png">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
  { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
  { '@type': 'ListItem', position: 2, name: `${L.label} Simulator`, item: SITE + L.hub },
  { '@type': 'ListItem', position: 3, name: h1, item: SITE + url }] })}</script>
<script type="application/ld+json">${faq.ld}</script>
${shell.head}
<style>${CSS}
  table.sched{width:100%;border-collapse:collapse;font-size:.88rem}
  table.sched th,table.sched td{padding:7px 8px;border-bottom:1px solid var(--line,#23324a);text-align:left;white-space:nowrap}
  table.sched td.r{text-align:right}
  .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px;margin:10px 0}
  .kpi{background:var(--card,#111a2b);border:1px solid var(--line,#23324a);border-radius:12px;padding:10px 12px}
  .kpi b{display:flex;align-items:center;gap:6px;font-size:1.2rem}.kpi span{font-size:.8rem;color:var(--mut,#9fb0c6)}
</style>
</head>
<body class="tmr-ds-shell tmr-ds--dark">
${NAV_RESERVE}
<main class="wrap lsim-wrap">
  <nav class="simcrumb" aria-label="Breadcrumb" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:.8rem;margin:0 0 14px;opacity:.85;">
    <a href="/" style="color:inherit;text-decoration:none;">Home</a><span aria-hidden="true" style="opacity:.45;">&rsaquo;</span>
    <a href="${L.hub}" style="color:inherit;text-decoration:none;">${L.label} Simulator</a><span aria-hidden="true" style="opacity:.45;">&rsaquo;</span>
    <span aria-current="page" style="font-weight:600;">${esc(h1)}</span>
  </nav>
  <section class="hero lsim-hero">
    <h1>${esc(h1)}</h1>
    <p>The ${esc(a.name)} and the ${esc(b.name)} share the ${esc(d)} Division and meet ${meets.length} times in ${esc(inputs.season_label)}. Across ${count(result.runs)} simulated seasons the ${esc(a.short)} average ${stat(a)} and the ${esc(b.short)} ${stat(b)}.</p>
    <div class="kpis">${kp(a)}${kp(b)}</div>
  </section>
  <section class="panel">
    <h2>${esc(a.short)} and ${esc(b.short)} meetings in ${esc(inputs.season_label)}</h2>
    <div class="tscroll"><table class="sched"><thead><tr><th>Date</th><th>Game</th><th class="r">Result or model odds</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p>Simulate any of these games with a full box score in the <a href="${L.hub}">${L.label} Simulator</a>, or lock in a result and rerun the season in the <a href="/${sport}-season-simulator/">${L.label} Season Simulator</a>.</p>
  </section>
  <section class="panel">
    <h2>More</h2>
    <div class="linkgrid">
      <a href="/${sport}-simulator/teams/${slugOf(a.name)}/">${esc(a.name)}<small>Season projection and full schedule</small></a>
      <a href="/${sport}-simulator/teams/${slugOf(b.name)}/">${esc(b.name)}<small>Season projection and full schedule</small></a>
      <a href="/${sport}-playoff-simulator/">${L.label} Playoff Simulator<small>Every team's odds</small></a>
    </div>
  </section>
  <section class="lsim-copy"><h2 id="faq">Common questions</h2>${faq.html}</section>
</main>
<div class="foot wrap">TrustMyRecord ${L.label} Simulator &middot; a model projection, not betting advice</div>
${shell.tail}
</body>
</html>
`;
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, SIMUX.inject(html));
        made.push({ url, label: `${a.short} vs ${b.short}`, div: d, existing: false });
      }
    }
  }
  return made;
}

function patchSitemapUrls(urls) {
  const file = path.join(ROOT, 'sitemap.xml');
  let xml = fs.readFileSync(file, 'utf8');
  const nl = xml.includes('\r\n') ? '\r\n' : '\n';
  const today = new Date().toISOString().slice(0, 10);
  const add = urls.filter((u) => !xml.includes(`<loc>${SITE}${u}</loc>`)).map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`);
  if (!add.length) return 0;
  const anchor = `  <url><loc>${SITE}/nba-season-simulator/</loc>`;
  const at = xml.indexOf(anchor);
  if (at < 0) throw new Error('sitemap anchor missing');
  xml = xml.slice(0, at) + add.join(nl) + nl + xml.slice(at);
  fs.writeFileSync(file, xml);
  return add.length;
}

function patchTeams(sport, inputs, result) {
  const L = LEAGUE[sport];
  const re = /<!--MK:leagueSimTeam-->[\s\S]*?<!--\/MK:leagueSimTeam-->\s*/;
  let n = 0;
  for (const t of result.teams) {
    const file = path.join(ROOT, sport + '-simulator', 'teams', slugOf(t.name), 'index.html');
    if (!fs.existsSync(file)) continue;
    let html = fs.readFileSync(file, 'utf8');
    const nick = t.short || t.name;
    const line = sport === 'nba'
      ? `Across ${count(result.runs)} simulated ${esc(inputs.season_label)} seasons the ${esc(t.name)} average ${UI_one(t.wins_mean)} wins, and eight of every ten seasons land between ${t.wins_p10} and ${t.wins_p90}. They finish in the top six of the ${esc(t.conference)} Conference ${pctText(t.direct)} of the time, make the playoffs ${pctText(t.playoffs)} of the time, reach the NBA Finals ${pctText(t.final)} and win the title ${pctText(t.champion)}.`
      : `Across ${count(result.runs)} simulated ${esc(inputs.season_label)} seasons the ${esc(t.name)} average ${UI_one(t.points_mean)} points, and eight of every ten seasons land between ${t.points_p10} and ${t.points_p90}. They win the ${esc(t.division)} Division ${pctText(t.division_title)} of the time, make the playoffs ${pctText(t.playoffs)}, reach the Stanley Cup Final ${pctText(t.final)} and win the Cup ${pctText(t.champion)}.`;
    /* The full season, game by game: final scores once played, the model's
       win probability for this club before. Plus the division race. */
    const mine = inputs.schedule.filter((g) => g.home === t.abbr || g.away === t.abbr);
    const byAbbr = Object.fromEntries(result.teams.map((x) => [x.abbr, x]));
    const day = (iso) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', day: 'numeric' });
    const rows = mine.map((g) => {
      const home = g.home === t.abbr, opp = byAbbr[home ? g.away : g.home];
      if (!opp) return '';
      let cell;
      if (g.final && g.home_score != null) {
        const us = home ? g.home_score : g.away_score, them = home ? g.away_score : g.home_score;
        // An NHL loss in overtime or a shootout is not a regulation loss: it earns a
        // point and the league records it as OTL.
        // A shootout loss is SOL once the inputs carry the flag; until then every
        // extra-time loss reads OTL (both earn the point).
        const tag = us > them ? 'W' : (sport === 'nhl' && g.extra_time ? (g.shootout ? 'SOL' : 'OTL') : 'L');
        cell = `<b style="color:${us > them ? '#34d399' : (tag === 'L' ? '#f87171' : '#fbbf24')}">${tag} ${us} to ${them}</b>`;
      } else {
        const c = inputs.matchups[g.home] && inputs.matchups[g.home][g.away] && E.gameProb(inputs, g);
        cell = c ? `${Math.round((home ? c.p : 1 - c.p) * 100)}% to win` : '';
      }
      return `<tr><td>${esc(day(g.date))}</td><td>${home ? 'vs' : 'at'} <a href="/${sport}-simulator/teams/${slugOf(opp.name)}/">${esc(opp.name)}</a></td><td style="text-align:right">${cell}</td></tr>`;
    }).join('');
    const rivals = result.teams.filter((x) => x.division === t.division && x.abbr !== t.abbr)
      .sort((a, b) => (sport === 'nhl' ? b.points_mean - a.points_mean : b.wins_mean - a.wins_mean));
    /* Link a division rival only if that pairing already has a page; the
       generator that made 137 new ones was disabled 2026-09-15. */
    const pairUrl = (x) => { const slug = rivalrySlug(sport, t, x); return fs.existsSync(path.join(ROOT, sport + '-simulator', slug, 'index.html')) ? `/${sport}-simulator/${slug}/` : `/${sport}-simulator/teams/${slugOf(x.name)}/`; };
    const kpi = (v, label) => `<div class="lsimt-kpi"><b>${v}</b><span>${label}</span></div>`;
    const block = `<!--MK:leagueSimTeam-->
  <style>
    .lsimt-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:10px;margin:12px 0}
    .lsimt-kpi{border:1px solid var(--line,#23324a);border-radius:12px;padding:10px 12px}
    .lsimt-kpi b{display:block;font-size:1.3rem}.lsimt-kpi span{font-size:.78rem;opacity:.75}
    .lsimt-scroll{overflow-x:auto;max-height:560px;overflow-y:auto}
    .lsimt-table{width:100%;border-collapse:collapse;font-size:.88rem}
    .lsimt-table th,.lsimt-table td{padding:7px 8px;border-bottom:1px solid var(--line,#23324a);text-align:left;white-space:nowrap}
    .lsimt-table thead th{position:sticky;top:0;background:var(--card,#111a2b);font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;opacity:.8}
  </style>
  <section class="panel">
    <h2>${esc(nick)} ${esc(inputs.season_label)} season projection</h2>
    <p>${line}</p>
    <div class="lsimt-kpis">
      ${sport === 'nhl' ? kpi(UI_one(t.points_mean), 'projected points') : kpi(UI_one(t.wins_mean), 'projected wins')}
      ${kpi(pctText(t.division_title), `win the ${esc(t.division)}`)}
      ${kpi(pctText(t.playoffs), 'make the playoffs')}
      ${kpi(pctText(t.champion), sport === 'nhl' ? 'win the Stanley Cup' : 'win the NBA title')}
    </div>
    <div class="linkgrid">
      <a href="/${sport}-season-simulator/">${L.label} Season Simulator<small>All ${inputs.teams.length} teams, projected</small></a>
      <a href="/${sport}-playoff-simulator/">${L.label} Playoff Simulator<small>Every team's odds, round by round</small></a>
    </div>
  </section>
  <section class="panel">
    <h2>${esc(nick)} ${esc(inputs.season_label)} schedule, simulated</h2>
    <p>All ${mine.length} games. Final games show the score; every other game shows the model's probability that the ${esc(nick)} win it.</p>
    <div class="lsimt-scroll"><table class="lsimt-table"><thead><tr><th>Date</th><th>Opponent</th><th style="text-align:right">Result or odds</th></tr></thead><tbody>${rows}</tbody></table></div>
  </section>
  <section class="panel">
    <h2>The ${esc(t.division)} race</h2>
    <div class="linkgrid">
      ${rivals.map((x) => `<a href="${pairUrl(x)}">${esc(x.name)}<small>${esc(x.short)}: ${sport === 'nhl' ? UI_one(x.points_mean) + ' points' : UI_one(x.wins_mean) + ' wins'}, ${pctText(x.division_title)} division</small></a>`).join('\n      ')}
    </div>
  </section>
  <!--/MK:leagueSimTeam-->
  `;
    if (re.test(html)) html = html.replace(re, block);
    else {
      const first = html.indexOf('<section class="panel">');
      const second = first >= 0 ? html.indexOf('<section class="panel">', first + 10) : -1;
      if (second < 0) continue;
      html = html.slice(0, second) + block + html.slice(second);
    }
    fs.writeFileSync(file, html);
    n++;
  }
  return n;
}

/* Each existing matchup page (/nba-simulator/76ers-vs-celtics/) gets the two
   clubs' season projections and their real meetings on the 2026-27 schedule,
   between <!--MK:leagueSimMatchup--> markers. Placed before the "More matchups"
   list. A slug that does not resolve to two clubs is skipped. */
function patchMatchups(sport, inputs, result) {
  const L = LEAGUE[sport];
  const byShort = new Map(result.teams.map((t) => [slugOf(t.short || t.name), t]));
  const dir = path.join(ROOT, sport + '-simulator');
  const re = /<!--MK:leagueSimMatchup-->[\s\S]*?<!--\/MK:leagueSimMatchup-->\s*/;
  let n = 0;
  for (const d of fs.readdirSync(dir)) {
    const m = d.match(/^(.+)-vs-(.+)$/);
    const file = path.join(dir, d, 'index.html');
    if (!m || !fs.existsSync(file)) continue;
    const a = byShort.get(m[1]), h = byShort.get(m[2]);
    if (!a || !h) continue;
    const meets = inputs.schedule.filter((g) => (g.home === a.abbr && g.away === h.abbr) || (g.home === h.abbr && g.away === a.abbr));
    const proj = (t) => sport === 'nba'
      ? `the ${esc(t.name)} average ${UI_one(t.wins_mean)} wins, make the playoffs ${pctText(t.playoffs)} of the time and win the title ${pctText(t.champion)}`
      : `the ${esc(t.name)} average ${UI_one(t.points_mean)} points, make the playoffs ${pctText(t.playoffs)} of the time and win the Stanley Cup ${pctText(t.champion)}`;
    const list = meets.map((g) => {
      const home = g.home === a.abbr ? a : h, away = home === a ? h : a;
      const res = g.final && g.home_score != null ? ` <small>final ${g.away_score} to ${g.home_score}</small>` : '';
      return `<li>${esc(ptDate(g.date))}: ${esc(away.short)} at ${esc(home.short)}${res}</li>`;
    }).join('');
    let html = fs.readFileSync(file, 'utf8');
    const block = `<!--MK:leagueSimMatchup-->
  <h2>${esc(a.short)} and ${esc(h.short)} in the ${esc(inputs.season_label)} season</h2>
  <p>Across ${count(result.runs)} simulated ${esc(inputs.season_label)} seasons ${proj(a)}. Over the same seasons ${proj(h)}.</p>
  ${meets.length ? `<p>They meet ${meets.length === 1 ? 'once' : meets.length + ' times'} on the ${esc(inputs.season_label)} regular season schedule:</p>
  <ul>${list}</ul>` : ''}
  <div class="linkgrid">
    <a href="/${sport}-season-simulator/">${L.label} Season Simulator<small>Every team's projected ${L.unit}</small></a>
    <a href="/${sport}-playoff-simulator/">${L.label} Playoff Simulator<small>Every team's odds, round by round</small></a>
  </div>
  <!--/MK:leagueSimMatchup-->
  `;
    if (re.test(html)) html = html.replace(re, block);
    else {
      const hit = new RegExp('<hr class="divider" />' + String.fromCharCode(92) + 's*<h2>More ' + L.label + ' matchups').exec(html);
      if (!hit) continue;
      html = html.slice(0, hit.index) + block + html.slice(hit.index);
    }
    fs.writeFileSync(file, html);
    n++;
  }
  return n;
}

function nhlEvidence(inputs) {
  // NHL_EVALUATION_20261030: NHL live numbers and the market gaps come from
  // data/nhl-evaluation.json (scripts/stamp-nhl-evaluation.js), never typed here.
  const ev = nhlEvaluation();
  const nhlLive = ev ? `<p>Live, 2026-27: every NHL game since ${ptDate(ev.live.from + 'T12:00:00Z')} has been frozen before puck drop and graded after the final. Through ${ptDate(ev.live.to + 'T12:00:00Z')}, ${count(ev.live.games)} games, the model's Brier score was ${Number(ev.live.model_brier).toFixed(4)} against ${Number(ev.live.market_brier).toFixed(4)} for the no-vig betting market on the same games. The market has been the better forecaster so far, and these season and Cup odds come from the same ratings.</p>` : '';
  const gaps = ev ? (ev.live.team_vs_market || []).filter((t) => t.games >= 5 && Math.abs(t.model_minus_market) >= 0.05).sort((a, b) => Math.abs(b.model_minus_market) - Math.abs(a.model_minus_market)) : [];
  const teamName = (abbr) => { const t = inputs.teams.find((x) => x.espn_abbr === abbr || x.espn_abbr === ({ TBL: 'TB', NJD: 'NJ', SJS: 'SJ', LAK: 'LA', UTA: 'UTAH' })[abbr]); return t ? t.name : abbr; };
  const gapLine = (t) => `${esc(teamName(t.abbr))} ${Math.abs(t.model_minus_market * 100).toFixed(0)} points ${t.model_minus_market < 0 ? 'lower' : 'higher'} over ${t.games} games`;
  const nhlGaps = gaps.length ? `<p>Where the ratings and the market disagree most so far, as the model's win probability minus the market's for that club, game by game: ${gaps.slice(0, 5).map(gapLine).join('; ')}. A club rated from a 2025-26 season played without injured regulars, or one that changed its roster over the summer, can sit well away from the market until enough 2026-27 games are played, and its season, playoff and Cup percentages carry that error.</p>` : '';
  const nhlUncertainty = `<p>Treat a Stanley Cup percentage as the least certain number on the page. It multiplies four playoff rounds of close to even games, so a few points of rating error in one club moves its Cup chance far more than its playoff chance, and the 80% ranges above cover both the luck of the schedule and the chance that a team's rating is off: each simulated season moves every club's strength by a random amount sized from past seasons, the same treatment as the NBA and NFL season simulators.</p>`;
  return { nhlLive, nhlGaps, nhlUncertainty };
}

function nhlEvaluation() {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'nhl-evaluation.json'), 'utf8')); } catch (e) { return null; }
}

/* NHL_STALE_FALLBACK_20261030: a server that has just restarted serves its committed
   snapshot (Aug 26 2026 for the NHL) until the first live build lands, and labels it
   model.fallback. A bake in that window used to print August ratings as today's.
   Never bake from the fallback or from a ratings build over 36 hours old. */
const MAX_INPUT_AGE_H = 36;
function inputsProblem(inputs, now) {
  const m = (inputs && inputs.model) || {};
  if (m.fallback) return 'season inputs come from the committed fallback snapshot (built ' + (m.built_at || 'unknown') + ')';
  const age = m.built_at ? (now - Date.parse(m.built_at)) / 3600e3 : Infinity;
  if (!(age <= MAX_INPUT_AGE_H)) return 'season inputs come from a ratings build ' + (Number.isFinite(age) ? age.toFixed(0) + ' h' : 'of unknown age') + ' old';
  return null;
}

module.exports = { nextStepPanel, NAV_RESERVE, inputsProblem, MAX_INPUT_AGE_H, shellAssets, CSS, faqBlock, ptDate, pctText, count, slugOf, esc, UI_one, pickPanel, seasonState, seasonStateLine };

if (require.main === module) (async () => {
  const shell = shellAssets();
  for (const sport of ['nba', 'nhl']) {
    let inputs = await inputsFor(sport);
    if (!argVal('--inputs-dir')) {
      // A restart fallback clears within minutes: wait for the live build, then give up
      // on this league only (its pages stay as last baked, with their own date).
      for (let i = 0; inputsProblem(inputs, Date.now()) && i < 4; i++) {
        console.log(`${sport}: ${inputsProblem(inputs, Date.now())}; waiting 90 s for the live build`);
        await new Promise((r) => setTimeout(r, 90e3));
        inputs = await inputsFor(sport);
      }
      const problem = inputsProblem(inputs, Date.now());
      if (problem) { console.error(`${sport}: ${problem}; season and playoff pages NOT rebaked`); continue; }
    }
    inputs.teams.forEach((t) => { t.logo = UI.smallLogo(t.logo); });   // LOGO_SIZE_20261030
    if (!inputs.teams || inputs.teams.length < 30 || !inputs.schedule || inputs.schedule.length < 1000) {
      throw new Error(`${sport}: inputs look incomplete (${(inputs.teams || []).length} teams, ${(inputs.schedule || []).length} games); nothing written`);
    }
    // A stable seed per day: a rebuild the same day bakes the same numbers.
    const seed = Number(String(inputs.generated_at || '').slice(0, 10).replace(/-/g, '')) || 1;
    const result = E.project(inputs, RUNS, seed);
    // LEAGUE_SIM_CONSISTENCY_20261030: printed odds and projections must agree, or nothing ships.
    const problems = require('./league-sim-consistency.js').checkProjection(inputs, result);
    if (problems.length) throw new Error(`${sport}: consistency gate failed (${problems.length}): ${problems.slice(0, 6).join('; ')}`);
    TEAM_DETAIL = TD.detail({
      sport, games: inputs.schedule, when: inputs.generated_at, teams: result.teams,
      rows: result.teams.map((t) => ({ id: t.abbr, name: t.name, playoffs: t.playoffs, title: t.champion, conference: t.conference })),
    });
    for (const mode of ['season', 'playoff']) {
      const out = path.join(ROOT, `${sport}-${mode}-simulator`, 'index.html');
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, SIMUX.inject(page(sport, mode, inputs, result, shell)).replace('<div class="lsim-run">', FREE_RUN_LINE + '\n    <div class="lsim-run">'));
      console.log(`wrote ${path.relative(ROOT, out)}`);
    }
    const rivalries = writeRivalries();
    patchHub(sport, inputs, rivalries, result);
    console.log(`${sport}: ${patchTeams(sport, inputs, result)} team pages carry the projection`);
    console.log(`${sport}: ${patchMatchups(sport, inputs, result)} matchup pages carry both projections`);
    console.log(`patched ${sport}-simulator/index.html`);
  }
})().catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
