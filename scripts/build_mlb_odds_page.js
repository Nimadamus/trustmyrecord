#!/usr/bin/env node
/**
 * MLB_PLAYOFF_ODDS_20260915 -- /mlb-playoff-odds/: live 2026 MLB playoff odds
 * from the real standings and every remaining game, through the 12 team
 * postseason (bye, Wild Card Series, Division Series, LCS, World Series).
 *
 * DATA, ALL READ LIVE FROM MLB (statsapi.mlb.com) AT BUILD TIME
 *   standings  wins, losses, runs scored and allowed, league and division
 *   schedule   every 2026 regular season game: finals keep their score, games
 *              not yet played are simulated; postponed placeholders are dropped
 *              because the rescheduled game is its own entry
 *
 * THE GAME MODEL, STATED IN FULL ON THE PAGE
 *   Team strength is the Pythagenpat expectation from runs scored and allowed,
 *   exponent ((RS + RA) / G) ^ 0.287, regressed toward .500 by 70 games of
 *   average play. A game between two clubs is log5 of their strengths with a
 *   home field edge that makes the average home team a .540 favourite, the rate
 *   the TrustMyRecord MLB simulator audit measured on a full season. It uses no
 *   betting line.
 *
 * Writes the page and /data/mlb-playoff-odds-inputs.json (what Run reads).
 * Usage: node scripts/build_mlb_odds_page.js [--runs N]
 */
'use strict';

const fs = require('fs');
const SIMUX = require('./sim-ux.js'); const DM = require('./sim-date-modified.js');   // SIM_DATE_MODIFIED_20261030   // SIM_UX_20261030: shared UX layer on every sim page
const path = require('path');
const E = require('../static/js/league-season-engine.js');
const UI = require('../static/js/league-season-sim.js');
const H = require('./build_league_sim_pages.js');
const SS = require('./mlb_season_state.js');

const crypto = require('crypto');
const { execFileSync } = require('child_process');
function assetV(rel) {
  let bytes;
  try { bytes = execFileSync('git', ['show', `HEAD:${rel}`], { cwd: ROOT, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }); }
  catch (e) { bytes = fs.readFileSync(path.join(ROOT, rel)); }
  return crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 12);
}

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://trustmyrecord.com';
const URL = '/mlb-playoff-odds/';
const DATA = '/data/mlb-playoff-odds-inputs.json';
const args = process.argv.slice(2);
const argVal = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const RUNS = Number(argVal('--runs')) || 10000;
const esc = H.esc;
const STATS = 'https://statsapi.mlb.com/api/v1';
const REGRESS_GAMES = 70;
const HOME_RATE = 0.54;

async function getJson(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (r.ok) return await r.json();
    } catch (e) { /* retry */ }
    await new Promise((res) => setTimeout(res, 5000));
  }
  throw new Error('MLB feed did not answer: ' + url);
}

function strength(t) {
  const g = t.w + t.l;
  if (!g) return 0.5;
  const x = Math.pow((t.rs + t.ra) / g, 0.287);
  const pyth = Math.pow(t.rs, x) / (Math.pow(t.rs, x) + Math.pow(t.ra, x));
  return (g * pyth + REGRESS_GAMES * 0.5) / (g + REGRESS_GAMES);
}

function homeWin(th, ta) {
  const p = (th * (1 - ta)) / (th * (1 - ta) + ta * (1 - th));
  const odds = (p / (1 - p)) * (HOME_RATE / (1 - HOME_RATE));
  return odds / (1 + odds);
}

/* MLB_POSTSEASON_STATE_CANDIDATE (lab, not deployed). Once every regular season
   game is final the page must stop replaying the postseason from scratch. The
   official seeds come from the final standings (division champions by league
   rank take 1 to 3, wild cards by wild card rank take 4 to 6) and every
   postseason series already under way carries its real wins and the home park
   of each game from the official series feed. Only games final at asOfMs count. */
function postseasonState(teams, standings, seriesFeed, asOfMs) {
  const abbrOf = Object.fromEntries(teams.map((t) => [t.mlb_id, t.espn_abbr]));
  const confOf = Object.fromEntries(teams.map((t) => [t.espn_abbr, t.conference]));
  const seeds = {};
  for (const rec of standings.records) {
    const conf = rec.league.id === 103 ? 'American League' : 'National League';
    const list = seeds[conf] = seeds[conf] || { champs: [], wild: [] };
    for (const r of rec.teamRecords) {
      /* divisionRank, not divisionChamp: on 2026-10-02 statsapi marks the Phillies
         (second in the NL East) divisionChamp true. */
      if (String(r.divisionRank) === '1') list.champs.push(r);
      else if (r.wildCardRank && Number(r.wildCardRank) <= 3) list.wild.push(r);
    }
  }
  const out = { seeds: {}, series: [] };
  for (const conf of Object.keys(seeds)) {
    const c = seeds[conf].champs.sort((a, b) => Number(a.leagueRank) - Number(b.leagueRank));
    const w = seeds[conf].wild.sort((a, b) => Number(a.wildCardRank) - Number(b.wildCardRank));
    if (c.length !== 3 || w.length !== 3) throw new Error(conf + ': seeds not final (' + c.length + ' division champions, ' + w.length + ' wild cards)');
    out.seeds[conf] = c.concat(w).map((r) => abbrOf[r.team.id]);
  }
  for (const x of seriesFeed.series || []) {
    const gs = (x.games || []).slice().sort((a, b) => (a.seriesGameNumber || 0) - (b.seriesGameNumber || 0));
    if (!gs.length || !/^[FDLW]$/.test(gs[0].gameType)) continue;
    const a = abbrOf[gs[0].teams.home.team.id], b = abbrOf[gs[0].teams.away.team.id];
    if (!a || !b) continue; // placeholders: the matchup is not known yet
    const done = gs.filter((g) => g.status && g.status.abstractGameState === 'Final' && Date.parse(g.gameDate) < asOfMs
      && (g.teams.home.isWinner || g.teams.away.isWinner));
    if (!done.length) continue; // not started: the bracket rule sets the home parks
    const wins = { [a]: 0, [b]: 0 };
    done.forEach((g) => { wins[abbrOf[(g.teams.home.isWinner ? g.teams.home : g.teams.away).team.id]] += 1; });
    const homes = [];
    gs.filter((g) => !/postponed|cancel/i.test((g.status && g.status.detailedState) || ''))
      .forEach((g) => { homes[(g.seriesGameNumber || 1) - 1] = abbrOf[g.teams.home.team.id]; });
    if (confOf[a] !== confOf[b] && gs[0].gameType !== 'W') throw new Error('series ' + x.series.id + ' crosses leagues');
    out.series.push({ round: gs[0].gameType, id: x.series.id, a, b, wins, homes });
  }
  return out;
}

/* MLB_ELIMINATED_ZERO_20261005: what each club's postseason actually is, from
   the same postseason state the simulation is conditioned on. 'out' missed the
   postseason, 'eliminated' lost a series, 'champion' won the World Series,
   'alive' is still playing. The pages state these as facts; only an alive
   club gets a simulated chance. */
const ROUND_NAME = { F: 'Wild Card Series', D: 'Division Series', L: 'League Championship Series', W: 'World Series' };
const ROUND_NEED = { F: 2, D: 3, L: 4, W: 4 };
const ROUND_ORDER = { F: 1, D: 2, L: 3, W: 4 };
const LEAGUE_SHORT = { 'American League': 'AL', 'National League': 'NL' };

function postseasonStatus(inp) {
  const ps = inp.postseason;
  if (!ps) return null;
  const byAbbr = Object.fromEntries(inp.teams.map((t) => [t.espn_abbr, t]));
  const games = (n) => `${n} game${n === 1 ? '' : 's'}`;
  const out = {};
  for (const t of inp.teams) {
    const seed = (ps.seeds[t.conference] || []).indexOf(t.espn_abbr);
    out[t.espn_abbr] = seed < 0 ? { state: 'out' } : { state: 'alive', seed: seed + 1, league: LEAGUE_SHORT[t.conference] || t.conference };
  }
  const series = ps.series.slice().sort((a, b) => ROUND_ORDER[a.round] - ROUND_ORDER[b.round]);
  for (const s of series) {
    const need = ROUND_NEED[s.round];
    for (const [me, op] of [[s.a, s.b], [s.b, s.a]]) {
      const st = out[me];
      if (!st || st.state === 'out') continue;
      const w = s.wins[me] || 0, l = s.wins[op] || 0, opp = byAbbr[op];
      if (l >= need) Object.assign(st, { state: 'eliminated', round: s.round,
        text: `eliminated by the ${opp.name} in the ${ROUND_NAME[s.round]}, ${games(l)} to ${w}` });
      else if (w >= need && s.round === 'W') Object.assign(st, { state: 'champion', round: s.round,
        text: `won the World Series over the ${opp.name}, ${games(w)} to ${l}` });
      else if (w >= need) Object.assign(st, { round: s.round, text: `beat the ${opp.name} in the ${ROUND_NAME[s.round]}, ${games(w)} to ${l}` });
      else Object.assign(st, { round: s.round, text: w === l
        ? `are tied with the ${opp.name} at ${w} in the ${ROUND_NAME[s.round]}`
        : `${w > l ? 'lead' : 'trail'} the ${opp.name} ${games(Math.max(w, l))} to ${Math.min(w, l)} in the ${ROUND_NAME[s.round]}` });
    }
  }
  for (const st of Object.values(out)) {
    if (st.state === 'alive' && !st.text) st.text = st.seed <= 2 ? 'earned a first round bye and open in the Division Series' : 'open in the Wild Card Series';
  }
  return out;
}

/* Percent text for MLB pages. Once the regular season is over a 0 or a 1 is a
   fact, not a rounding: show 0% and 100%, never "under 1%" for an outcome a club
   can no longer reach. Playoff spots, division titles and byes are settled by
   the regular season. An outcome still open (open = true, the World Series for
   a club still alive) never shows 0%. */
function mlbPct(inp, status, abbr) {
  return (v, open) => {
    const st = status && status[abbr];
    if (st && v === 0 && !(open && st.state === 'alive')) return '0%';
    if (st && v === 1) return '100%';
    return H.pctText(v);
  };
}

async function buildInputs(opts = {}) {
  const season = opts.season || new Date().getUTCFullYear();
  const asOfMs = opts.asOfMs || Date.now();
  const [teamsFeed, divs, standings, sched] = await Promise.all([
    getJson(`${STATS}/teams?sportId=1&season=${season}`),
    getJson(`${STATS}/divisions?sportId=1`),
    getJson(`${STATS}/standings?leagueId=103,104&season=${season}&standingsTypes=regularSeason`),
    getJson(`${STATS}/schedule?sportId=1&season=${season}&gameType=R&startDate=${season}-03-01&endDate=${season}-11-15`),
  ]);
  const divName = Object.fromEntries(divs.divisions.map((d) => [d.id, d.nameShort]));
  const meta = Object.fromEntries(teamsFeed.teams.map((t) => [t.id, t]));
  const teams = [];
  for (const rec of standings.records) {
    for (const r of rec.teamRecords) {
      const m = meta[r.team.id] || {};
      teams.push({
        espn_abbr: m.abbreviation || String(r.team.id), mlb_id: r.team.id,
        name: m.name || r.team.name, short: m.teamName || r.team.name,
        logo: `https://www.mlbstatic.com/team-logos/${r.team.id}.svg`,
        conference: rec.league.id === 103 ? 'American League' : 'National League',
        division: divName[rec.division.id] || String(rec.division.id),
        w: r.wins, l: r.losses, rs: r.runsScored, ra: r.runsAllowed,
      });
    }
  }
  if (teams.length !== 30) throw new Error(`standings returned ${teams.length} teams`);
  const abbrOf = Object.fromEntries(teams.map((t) => [t.mlb_id, t.espn_abbr]));
  const schedule = [];
  const seenPk = new Set();
  for (const day of sched.dates || []) {
    for (const g of day.games) {
      if (g.status.detailedState === 'Postponed' || g.status.detailedState === 'Cancelled') continue;
      const home = abbrOf[g.teams.home.team.id], away = abbrOf[g.teams.away.team.id];
      if (!home || !away) continue;
      /* A suspended game is listed on its original date and again on the day it
         was resumed, same gamePk (2026: SF at ATL 824912; 2025: three CIN games).
         Count it once. */
      if (seenPk.has(g.gamePk)) continue;
      seenPk.add(g.gamePk);
      const final = g.status.abstractGameState === 'Final';
      schedule.push({ id: String(g.gamePk), date: g.gameDate, home, away, final,
        home_score: final ? g.teams.home.score : null, away_score: final ? g.teams.away.score : null });
    }
  }
  /* The results in the schedule have to reproduce the standings. If they do
     not, something in the feed changed and nothing is published. */
  const tally = {};
  schedule.filter((g) => g.final && g.home_score !== g.away_score).forEach((g) => {
    const wHome = g.home_score > g.away_score;
    (tally[g.home] = tally[g.home] || { w: 0, l: 0 })[wHome ? 'w' : 'l']++;
    (tally[g.away] = tally[g.away] || { w: 0, l: 0 })[wHome ? 'l' : 'w']++;
  });
  const off = teams.filter((t) => !tally[t.espn_abbr] || Math.abs(tally[t.espn_abbr].w - t.w) > 1 || Math.abs(tally[t.espn_abbr].l - t.l) > 1);
  if (off.length) throw new Error('schedule results do not match standings for ' + off.map((t) => `${t.espn_abbr} ${t.w}-${t.l} vs ${JSON.stringify(tally[t.espn_abbr])}`).join(', '));
  const str = Object.fromEntries(teams.map((t) => [t.espn_abbr, strength(t)]));
  const matchups = {};
  teams.forEach((h) => {
    matchups[h.espn_abbr] = {};
    teams.forEach((a) => {
      if (h !== a) matchups[h.espn_abbr][a.espn_abbr] = { p: Math.round(homeWin(str[h.espn_abbr], str[a.espn_abbr]) * 10000) / 10000 };
    });
  });
  teams.forEach((t) => { t.strength = Math.round(str[t.espn_abbr] * 1000) / 1000; });
  let postseason = null;
  if (schedule.length && opts.postseason !== false) {
    const feed = opts.seriesFeed || await getJson(`${STATS}/schedule/postseason/series?sportId=1&season=${season}`);
    if (schedule.every((g) => g.final)) postseason = postseasonState(teams, standings, feed, asOfMs);
    /* MLB_ELIMINATED_ZERO_20261005: never fall back to replaying the regular
       season once real postseason games are final. That fallback is how the
       eliminated Cubs kept a 6% World Series chance. Fail the bake instead, which
       leaves the last good build live. */
    const started = (feed.series || []).some((x) => (x.games || []).some((g) => /^[FDLW]$/.test(g.gameType)
      && g.status && g.status.abstractGameState === 'Final'));
    if (started && !(postseason && postseason.series.length)) {
      throw new Error('postseason games are final but no postseason state was built');
    }
  }
  return {
    postseason,
    sport: 'mlb', season, season_label: String(season), generated_at: new Date().toISOString(),
    teams, schedule, games_final: schedule.filter((g) => g.final).length, matchups,
    model: { method: 'Pythagenpat 0.287, regressed 70 games, log5, home .540' },
    source: 'statsapi.mlb.com',
  };
}

/* MLB_SEASON_COMPLETE_20261030: once a club has won the World Series every
   number on this page is a fact. The table shows exactly 100% and 0% (never
   "better than 99%" / "under 1%"), the lead states the champion, and nothing is
   offered as a simulation of the rest of a season that is over. A projection
   that is not exactly 0 or 1 here means the inputs and the season state
   disagree, so the bake fails and the last good build stays live. */
const SETTLED_KEYS = ['playoffs', 'round2', 'conf_final', 'final', 'champion', 'division_title', 'direct'];
function settledHtml(html) {
  return html.replace(/&gt;99%/g, '100%').replace(/&lt;1%/g, '0%');
}
/* FINAL_TABLE_LABELS_20261105: "World Series" meant reached it in the odds table and won it
   in the standings, so one page gave the Rays 100% and 0% under the same word. A range around
   a finished record ("85 to 85") says nothing, so that column goes too. */
/* FINAL_TABLE_FINISH_20261111: a finished season is not odds. A grid of 100% and 0% made
   readers decode each club's result from five cells, so the settled table now states the
   finish in words (one column) and answers each round with Yes or No. The five round cells
   are still read from the same settled projection, so a cell that is not exactly 100% or 0%
   fails the bake rather than being relabelled. */
const FINISH_LABELS = ['Missed the playoffs', 'Lost in the Wild Card Series', 'Lost in the Division Series',
  'Lost in the League Championship Series', 'Lost the World Series', 'Won the World Series'];
const SETTLED_HEADS = { Playoffs: 'Made playoffs', 'Division Series': 'Reached Division Series', LCS: 'Reached LCS',
  'World Series': 'Reached World Series', 'Win it all': 'Won World Series' };
function settledOddsHtml(html) {
  let out = settledHtml(html).replace(/(<th[^>]*>)([^<]+)(<\/th>)/g, (m, a, label, z) => (SETTLED_HEADS[label] ? a + SETTLED_HEADS[label] + z : m));
  out = out.replace(/(<thead><tr><th[^>]*>Team<\/th>)/, '$1<th scope="col" class="fin">Finish</th>');
  return out.replace(/<tbody>[\s\S]*?<\/tbody>/, (body) => body.replace(/<tr>([\s\S]*?)<\/tr>/g, (row, inner) => {
    const flags = [];
    const cells = inner.replace(/<td class="p"[^>]*>([\s\S]*?)<\/td>/g, (cell, text) => {
      const v = text.replace(/<[^>]+>/g, '').trim();
      if (v !== '100%' && v !== '0%') throw new Error('season complete but an odds cell reads ' + v);
      flags.push(v === '100%');
      return v === '100%' ? '<td class="p yes" style="--h:1">Yes</td>' : '<td class="p no" style="--h:0"><span class="lz">No</span></td>';
    });
    if (flags.length !== 5) throw new Error('settled odds row has ' + flags.length + ' round cells, expected 5');
    for (let i = 1; i < 5; i += 1) if (flags[i] && !flags[i - 1]) throw new Error('settled odds row skips a round');
    const finish = FINISH_LABELS[flags.filter(Boolean).length];
    return '<tr>' + cells.replace(/<\/th>/, '</th><td class="fin' + (flags[4] ? ' champ' : '') + '">' + finish + '</td>') + '</tr>';
  }));
}
function settledStandingsHtml(html) {
  return settledHtml(html).replace(/<tr[^>]*>[\s\S]*?<\/tr>/g, (row) => {
    let i = 0;
    return row.replace(/<t[hd][^>]*>[\s\S]*?<\/t[hd]>/g, (cell) => {
      i += 1;
      if (i === 3) return '';
      if (i === 2) return cell.replace(/(\d+)\.0(?=<)/, '$1');
      return cell.replace(/>World Series</, '>Won World Series<');
    });
  });
}
function assertSettled(result, state) {
  for (const t of result.teams) {
    for (const k of SETTLED_KEYS) {
      if (t[k] != null && t[k] !== 0 && t[k] !== 1) throw new Error(`season complete but ${t.abbr} ${k} = ${t[k]}, not settled`);
    }
  }
  const champs = result.teams.filter((t) => t.champion === 1).map((t) => t.abbr);
  if (champs.length !== 1 || champs[0] !== state.champion.abbr) {
    throw new Error(`season state says ${state.champion.abbr} won the World Series, the inputs say ${champs.join(',') || 'nobody'}`);
  }
}
const ROUND_ORDER_DESC = ['W', 'L', 'D', 'F'];
function realPostseason(inp) {
  const nameOf = Object.fromEntries(inp.teams.map((t) => [t.espn_abbr, t.name]));
  const rows = [];
  for (const r of ROUND_ORDER_DESC) {
    for (const s of inp.postseason.series.filter((x) => x.round === r)) {
      const wa = s.wins[s.a] || 0, wb = s.wins[s.b] || 0;
      const [w, l] = wa > wb ? [s.a, s.b] : [s.b, s.a];
      rows.push(`<li><b>${esc(ROUND_NAME[r])}:</b> ${esc(nameOf[w])} beat the ${esc(nameOf[l])}, ${Math.max(wa, wb)} games to ${Math.min(wa, wb)}</li>`);
    }
  }
  return `<ul class="series">${rows.join('')}</ul>`;
}

function page(inp, result, shell, state) {
  const nl = (s) => s;
  const done = SS.isComplete(state);
  if (done) assertSettled(result, state);
  const remaining = inp.schedule.length - inp.games_final;
  const byTitle = result.teams.slice().sort((a, b) => b.champion - a.champion);
  const bubble = result.teams.filter((t) => t.playoffs > 0.1 && t.playoffs < 0.9).sort((a, b) => b.playoffs - a.playoffs);
  const last = inp.schedule[inp.schedule.length - 1];
  const ptDay = (iso) => H.ptDate(iso);
  /* FINAL_TITLE_20261113: a finished postseason is not "Live". The leading phrase stays the same. */
  const title = done
    ? `MLB Playoff Odds ${inp.season} | Final Postseason Results and World Series Champion`
    : `MLB Playoff Odds ${inp.season} | Live Postseason Chances, Byes and World Series Odds`;
  const desc = done
    ? `${inp.season} MLB playoff odds, final: the ${state.champion.name} won the World Series over the ${state.runner_up.name}, ${state.world_series.games[0]} games to ${state.world_series.games[1]}. Every club's playoff, division, pennant and title result for the ${inp.season} season.`
    : `Live ${inp.season} MLB playoff odds for all 30 teams from our simulations of the ${remaining} games left: division titles, first round byes, the Wild Card Series and World Series chances.`;
  const status = postseasonStatus(inp);
  const nameOf = Object.fromEntries(inp.teams.map((t) => [t.espn_abbr, t.name]));
  const gone = status ? Object.keys(status).filter((k) => status[k].state === 'eliminated').map((k) => nameOf[k]).sort() : [];
  const live = status ? Object.keys(status).filter((k) => status[k].state === 'alive').length : 0;
  /* MLB_ELIMINATED_ZERO_20261005: after the regular season the page describes
     the real postseason, not a replay of a season that is over. */
  const psLead = status ? `<p>The ${inp.season} regular season is over and ${live} clubs are still alive in the postseason. Every completed series keeps its real result and each series in progress starts from its real score. Across our simulations of the rest of the postseason the ${esc(byTitle[0].name)} win the World Series ${H.pctText(byTitle[0].champion)} of the time, ahead of the ${esc(byTitle[1].name)} at ${H.pctText(byTitle[1].champion)}.${gone.length ? ` Eliminated, at 0%: ${gone.map(esc).join(', ')}.` : ''}</p>` : '';
  const clinched = done && state.world_series.clinched_at ? H.ptDate(state.world_series.clinched_at) : '';
  const doneLead = done ? `<p class="mlb-season-final"><strong>${inp.season} season complete: the ${esc(state.champion.name)} won the World Series.</strong> They beat the ${esc(state.runner_up.name)} ${state.world_series.games[0]} games to ${state.world_series.games[1]}${clinched ? `, clinching on ${esc(clinched)}` : ''}. The postseason outcomes table records each club’s final result.${state.next_opening_day ? ` The ${state.next_season} season opens on ${esc(SS.ptLongDate(state.next_opening_day))}.` : ''}</p>` : '';
  const lead = doneLead || psLead || `<p>${remaining} regular season games are left, the last on ${esc(ptDay(last.date))}. Across our simulated finishes the ${esc(byTitle[0].name)} win the World Series ${H.pctText(byTitle[0].champion)} of the time, ahead of the ${esc(byTitle[1].name)} at ${H.pctText(byTitle[1].champion)}. ${bubble.length ? `The races still open: ${bubble.slice(0, 6).map((t) => `${esc(t.name)} ${Math.round(t.playoffs * 100)}%`).join(', ')}.` : ''}</p>`;
  const faqs = [
    [`What are the ${inp.season} MLB playoff odds?`, done ? `The ${inp.season} season is over. The ${state.champion.name} won the World Series, beating the ${state.runner_up.name} ${state.world_series.games[0]} games to ${state.world_series.games[1]}, so they are at 100% and every other club is at 0%. The table records what each club actually reached.` : status ? `Each team's chance comes from our simulations of the rest of the ${inp.season} postseason, starting from the real result of every game already played. Eliminated clubs and clubs that missed the postseason are at 0%. The current favourite to win the World Series is the ${byTitle[0].name} at ${H.pctText(byTitle[0].champion)}.` : `Each team's chance comes from our simulations of the rest of the ${inp.season} regular season and the postseason. The current favourite to win the World Series is the ${byTitle[0].name} at ${H.pctText(byTitle[0].champion)}.`],
    ['How does the MLB playoff format work?', 'Twelve teams make it, six per league. The three division winners take seeds 1 to 3 by record and the three best remaining records are seeds 4 to 6. Seeds 1 and 2 get a bye. The Wild Card Series is best of three with every game at the higher seed, the Division Series best of five, and the League Championship Series and World Series best of seven.'],
    ['How is each game decided?', `A team's strength is its Pythagorean record from runs scored and allowed (the Pythagenpat method, exponent 0.287), pulled toward .500 by ${REGRESS_GAMES} games of average play so a hot or cold stretch does not overstate it. A game is log5 of the two strengths with a home field edge worth a .540 home winning rate. No betting line is used.`],
    ['Which tiebreakers are applied?', 'Head to head record between the tied teams, then a random draw. MLB’s later steps, such as intradivision record, are not applied and are listed here rather than approximated. There is no tiebreaker game.'.replace('’', "'")],
    done ? ['When do the odds start again?', `${state.next_opening_day ? `The ${state.next_season} season opens on ${SS.ptLongDate(state.next_opening_day)}. ` : ''}Odds for the ${state.next_season} season are published once it is under way; until then this page keeps the final ${inp.season} results.`] : ['How often is it updated?', 'The standings, results and schedule are read from MLB twice a day, so finished games stop being simulated and the odds tighten every day to the end of the season.'],
  ];
  const faq = H.faqBlock(faqs);
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebPage', name: `MLB Playoff Odds ${inp.season}`, url: SITE + URL, description: desc, dateModified: DM.PLACEHOLDER },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Sports Simulators', item: SITE + '/sports-simulators/' },
      { '@type': 'ListItem', position: 3, name: 'MLB Simulator', item: SITE + '/mlb-simulator/' },
      { '@type': 'ListItem', position: 4, name: 'MLB Playoff Odds', item: SITE + URL }] },
  ];
  const picks = H.pickPanel ? H.pickPanel('mlb', inp) : '';
  return nl(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<!-- MLB_PLAYOFF_ODDS_20260915. Baked by scripts/build_mlb_odds_page.js. Do not edit by hand. -->
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${URL}" />
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
<meta property="og:type" content="website" />
<meta property="og:title" content="MLB Playoff Odds ${inp.season}" />
<meta property="og:description" content="${esc(desc)}" />
<meta property="og:url" content="${SITE}${URL}" />
<meta property="og:site_name" content="TrustMyRecord" />
<meta property="og:image" content="${SITE}/static/og/og-home.png" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="icon" type="image/png" href="/static/favicon.png">
${ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x)}</script>`).join('\n')}
<script type="application/ld+json">${faq.ld}</script>
<script>window.SIM_GATE_FLAGS = { gate: true, resume: true, autoSave: false, meter: true };</script>
${shell.head}
<style>${H.CSS}</style>
</head>
<body class="tmr-ds-shell tmr-ds--dark">
${H.NAV_RESERVE}
<main class="wrap lsim-wrap" id="lsim" data-sport="mlb" data-mode="odds" data-inputs="${DATA}">
  <nav class="simcrumb" aria-label="Breadcrumb" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:.8rem;margin:0 0 14px;opacity:.85;">
    <a href="/" style="color:inherit;text-decoration:none;">Home</a><span aria-hidden="true" style="opacity:.45;">&rsaquo;</span>
    <a href="/sports-simulators/" style="color:inherit;text-decoration:none;">Sports Simulators</a><span aria-hidden="true" style="opacity:.45;">&rsaquo;</span>
    <a href="/mlb-simulator/" style="color:inherit;text-decoration:none;">MLB Simulator</a><span aria-hidden="true" style="opacity:.45;">&rsaquo;</span>
    <span aria-current="page" style="font-weight:600;">MLB Playoff Odds</span>
  </nav>
  <section class="hero lsim-hero">
    <h1>${done ? 'MLB Playoffs · Final ' + inp.season + ' Results' : 'MLB Playoff Odds ' + inp.season}</h1>
    ${lead}
    ${done ? '' : `<div class="lsim-run">
      <label>Simulation depth <select id="lsimRuns"><option value="2000">Quick</option><option value="5000" selected>Standard</option><option value="10000">Deep</option></select></label>
      <button class="btn primary" type="button" id="runSim">Run the rest of the season</button>
      <span id="lsimStatus" role="status" aria-live="polite"></span>
    </div>`}
    <p id="lsimStamp">${done ? `Final ${inp.season} results from MLB, read ${esc(H.ptDate(inp.generated_at, true))}: all ${inp.schedule.length.toLocaleString('en-US')} regular season games and every postseason series.` : UI.stamp(result, inp)}</p>
  </section>

  ${done && Number(inp.season) === 2026 ? '<section id="mlbHistory26" data-mode="results" aria-label="2026 MLB research"></section><script defer src="/static/js/mlb-history26.js?v=178dbafbfcdc"></script>' : ''}
  <section class="panel"><h2>${inp.season}${done ? ' postseason outcomes' : ' World Series and playoff odds'}</h2>
  <div id="lsimOdds">${done ? settledOddsHtml(UI.oddsTable(result)) : UI.oddsTable(result)}</div></section>

  <section class="panel"><h2>${done ? `Final ${inp.season} standings` : 'Projected final standings'}</h2>
  <div id="lsimTables" class="lsim-grid">${done ? settledStandingsHtml(UI.seasonTables(result)) : UI.seasonTables(result)}</div></section>

  ${done ? '' : picks}

  ${done ? `<section class="panel"><h2>How the ${inp.season} postseason went</h2>
  <div id="lsimBracket">${realPostseason(inp)}</div></section>` : `<section class="panel"><h2>One simulated ${inp.season} postseason</h2>
  <div id="lsimBracket">${UI.bracket(result)}</div></section>`}

  <section class="lsim-copy">
    <h2>How the MLB playoff odds are calculated</h2>
    ${done ? `<p>During the ${inp.season} season these odds came from simulating every game left. Now that the ${esc(state.champion.name)} have won the World Series nothing is left to simulate, so the page shows the final results. The model below is the one that produced the odds during the season.</p>` : ''}
    ${status && !done ? `<p>The regular season is complete, so the official seeds are used as MLB set them. Every postseason game that is final keeps its real result: a decided series is decided, a series in progress starts from its real score and its remaining home parks, and an eliminated club cannot advance. Only the games left are played out, many times, with the same game model described here.</p>` : ''}
    <p>${status ? '' : `Every game that is final keeps its real score. The ${remaining} games left are each played out many times. `}A team's strength is its Pythagorean record from the runs it has scored and allowed this season, using the Pythagenpat exponent of 0.287, pulled toward .500 by ${REGRESS_GAMES} games of average play so a hot or cold month does not overstate it. A single game is log5 of the two strengths, with a home field edge worth a .540 home winning rate. No betting line is used.</p>
    ${status ? '' : `<p>After each simulated regular season the ${inp.season} postseason is seeded and played: division winners take seeds 1 to 3 by record, the three best remaining records take 4 to 6, seeds 1 and 2 get a bye, and the Wild Card Series, Division Series, League Championship Series and World Series are played game by game at the correct home parks.</p>`}
    <h2>Tiebreakers</h2>
    <p>Ties in the standings are settled by head to head record between the tied teams, then by a random draw. MLB's later steps, such as intradivision record, are not applied, and they are listed here rather than approximated.</p>
    <h2>What the odds do not know</h2>
    <p>Run differential says nothing about who is starting tonight, an injured star or a September callup. The odds are as current as the last read of MLB's standings, stamped above in Pacific time.</p>
    <h2 id="faq">MLB Playoff Odds FAQ</h2>
    ${faq.html}
  </section>

  <section class="panel">
    <h2>More MLB simulators</h2>
    <div class="linkgrid">
    <a href="/mlb-simulator/">MLB Simulator<small>Simulate any game, plate appearance by plate appearance</small></a>
    <a href="/mlb-playoff-simulator/">MLB Playoff Simulator<small>Build and lock your bracket</small></a>
    <a href="/mlb-season-simulator/">MLB Season Simulator<small>Predict the season, track your record</small></a>
    <a href="/handicapping/mlb/">MLB Matchups Today<small>Today's board, game by game</small></a>
    <a href="/nfl-season-simulator/">NFL Season Simulator<small>Football</small></a>
    <a href="/sports-simulators/">All Sports Simulators<small>MLB, NFL, NBA and NHL</small></a>
    </div>
  </section>
</main>
<div class="foot wrap">TrustMyRecord MLB Playoff Odds &middot; a model projection, not betting advice &middot; <a href="${URL}#faq">FAQ</a></div>
<link rel="stylesheet" href="/static/css/tmr-sim-share.css?v=${assetV('static/css/tmr-sim-share.css')}">
<script defer src="/static/js/tmr-sim-share.js?v=${assetV('static/js/tmr-sim-share.js')}"></script>
${done ? '' : `<script defer src="/static/js/league-season-engine.js"></script>
<script defer src="/static/js/league-season-sim.js"></script>
<script defer src="/static/js/sim-run-gate.js" data-sport="mlb_odds"></script>`}
${shell.tail}
</body>
</html>
`);
}

/* MLB_TEAM_SIM_PAGES_20260915 -- /mlb-simulator/teams/<team>/ for all 30 clubs,
   the page family NBA, NHL and NFL already have. Built from the same live
   inputs and the same projection as /mlb-playoff-odds/: the club's real record,
   run differential, model strength, projected wins and every postseason
   chance, its last ten results and every game left with the model's win
   probability. The MLB simulator hub carries the grid between
   <!--MK:mlbTeamSims--> markers. */
const TEAM_CSS = `
  table.sched{width:100%;border-collapse:collapse;font-size:.88rem}
  table.sched th,table.sched td{padding:7px 8px;border-bottom:1px solid var(--line,#23324a);text-align:left;white-space:nowrap}
  table.sched thead th{font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:var(--mut,#9fb0c6)}
  /* SIM_PHONE_TEXT_20261113: on a 390 px phone these pages drew 43 to 109 labels at 9.6 to 10.8 px (table heads, bracket round and matchup labels, seeds, badges). Phone only: they read at 11 px. */
  @media (max-width:640px){thead th,.pb-round h4,.pb-mh,.pb-note,.pb-sd,.pb-champ small,.pick .pk small,.pick .wkc,td.seed .badge,.game .tag{font-size:11px !important}}
  table.sched td.r{text-align:right;font-variant-numeric:tabular-nums}
  .w{color:#34d399;font-weight:700}.l{color:#f87171;font-weight:700}
  .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:10px;margin:10px 0}
  .kpi{background:var(--card,#111a2b);border:1px solid var(--line,#23324a);border-radius:12px;padding:10px 12px}
  .kpi b{display:block;font-size:1.35rem}
  .kpi span{font-size:.78rem;color:var(--mut,#9fb0c6)}
  .tlogo{width:52px;height:52px;vertical-align:middle;margin-right:10px}
`;

/* MLB_ELIMINATED_ZERO_20261005: team page copy once the regular season is over. */
function postseasonLead(inp, t, st, rd) {
  const fin = `The ${t.name} finished ${t.w} and ${t.l} with a run differential of ${rd > 0 ? '+' : ''}${rd}`;
  if (st.state === 'out') return `${fin} and did not reach the ${inp.season} postseason.`;
  const seed = `${fin} and entered the ${inp.season} postseason as the ${st.league} ${st.seed} seed`;
  if (st.state === 'eliminated') return `${seed}. Their season ended when they were ${st.text}.`;
  if (st.state === 'champion') return `${seed} and ${st.text}.`;
  return `${seed}. They ${st.text}.`;
}

function postseasonAnswer(inp, t, st, p, pct, result) {
  if (st.state === 'out') return `None. The ${t.name} finished ${t.w} and ${t.l} and did not reach the ${inp.season} postseason, so their chance of winning the World Series is 0%.`;
  if (st.state === 'eliminated') return `None. They reached the ${inp.season} postseason as the ${st.league} ${st.seed} seed and were ${st.text}, so their chance of winning the World Series is 0%.`;
  if (st.state === 'champion') return `They ${st.text}.`;
  return `They are the ${st.league} ${st.seed} seed and ${st.text}. Every completed series keeps its real result and the series in progress starts from its real score. Across our simulations of the rest of the postseason they win the World Series ${pct(p.champion, true)} of the time.`;
}

function teamPages(inp, result, shell, state) {
  const done = SS.isComplete(state);
  const status = postseasonStatus(inp);
  const byAbbr = Object.fromEntries(inp.teams.map((t) => [t.espn_abbr, t]));
  const dayOf = (iso) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', day: 'numeric' });
  const slug = (t) => H.slugOf(t.name);
  const out = [];
  for (const t of inp.teams) {
    const p = result.teams.find((x) => x.abbr === t.espn_abbr);
    const pct = mlbPct(inp, status, t.espn_abbr);
    const st = status && status[t.espn_abbr];
    const mine = inp.schedule.filter((g) => g.home === t.espn_abbr || g.away === t.espn_abbr);
    const done = mine.filter((g) => g.final && g.home_score != null);
    const left = mine.filter((g) => !g.final);
    const last10 = done.slice(-10);
    const res = (g) => {
      const home = g.home === t.espn_abbr, us = home ? g.home_score : g.away_score, them = home ? g.away_score : g.home_score;
      return { won: us > them, us, them, opp: byAbbr[home ? g.away : g.home], home };
    };
    const l10 = last10.map(res), l10w = l10.filter((r) => r.won).length;
    const probFor = (g) => { const c = inp.matchups[g.home][g.away]; return g.home === t.espn_abbr ? c.p : 1 - c.p; };
    const expLeft = left.reduce((s, g) => s + probFor(g), 0);
    const rd = t.rs - t.ra;
    const divMates = inp.teams.filter((x) => x.division === t.division && x !== t)
      .map((x) => ({ t: x, p: result.teams.find((y) => y.abbr === x.espn_abbr) }))
      .sort((a, b) => b.p.wins_mean - a.p.wins_mean);
    const url = `/mlb-simulator/teams/${slug(t)}/`;
    const h1 = `${t.name} Simulator`;
    const title = `${t.name} Simulator ${inp.season} | Playoff Odds, Projected Wins and Schedule`;
    const desc = done ? `${t.name} ${inp.season} final: ${t.w} and ${t.l}, ${pct(p.playoffs) === '100%' ? 'made the postseason' : 'missed the postseason'}${st && st.text ? ', ' + st.text : ''}.${st && st.state === 'champion' ? '' : ` The ${state.champion.name} won the World Series.`}`
      :  `${t.name} ${inp.season}: ${t.w} and ${t.l}, ${H.UI_one(p.wins_mean)} projected wins, ${pct(p.playoffs)} playoff odds, ${pct(p.division_title)} to win the ${t.division} and ${pct(p.champion, true)} to win the World Series, with every game left simulated.`;
    const sched = [...last10.map((g) => {
      const r = res(g);
      return `<tr><td>${esc(dayOf(g.date))}</td><td>${r.home ? 'vs' : 'at'} <a href="/mlb-simulator/teams/${slug(r.opp)}/">${esc(r.opp.name)}</a></td><td class="r"><span class="${r.won ? 'w' : 'l'}">${r.won ? 'W' : 'L'} ${r.us} to ${r.them}</span></td></tr>`;
    }), ...left.map((g) => {
      const home = g.home === t.espn_abbr, opp = byAbbr[home ? g.away : g.home];
      return `<tr><td>${esc(dayOf(g.date))}</td><td>${home ? 'vs' : 'at'} <a href="/mlb-simulator/teams/${slug(opp)}/">${esc(opp.name)}</a></td><td class="r">${Math.round(probFor(g) * 100)}% to win</td></tr>`;
    })].join('');
    const faqs = [
      [`What are the ${t.name}' playoff odds?`, st ? postseasonAnswer(inp, t, st, p, pct, result) : `They reach the ${inp.season} postseason in ${pct(p.playoffs)} of our simulated finishes, win the ${t.division} in ${pct(p.division_title)}, earn a first round bye in ${pct(p.direct)} and win the World Series in ${pct(p.champion, true)}.`],
      [`How many games will the ${t.name} win?`, left.length ? `They are ${t.w} and ${t.l} with ${left.length} games left. The model expects about ${H.UI_one(expLeft)} more wins, and eight of every ten simulated finishes end between ${p.wins_p10} and ${p.wins_p90} wins.` : `They finished the ${inp.season} regular season ${t.w} and ${t.l}.`],
      [`How are the ${t.short} rated?`, `From runs scored and allowed: ${t.rs} scored and ${t.ra} allowed, a run differential of ${rd > 0 ? '+' : ''}${rd}, turned into a Pythagorean record and pulled toward .500 by ${REGRESS_GAMES} games of average play. That rates them as a .${String(Math.round(t.strength * 1000)).padStart(3, '0')} team, and each game uses log5 with a home field edge.`],
    ];
    const faq = H.faqBlock(faqs);
    const ld = [
      { '@context': 'https://schema.org', '@type': 'WebPage', name: h1, url: SITE + url, description: desc, dateModified: DM.PLACEHOLDER },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: 'MLB Simulator', item: SITE + '/mlb-simulator/' },
        { '@type': 'ListItem', position: 3, name: 'MLB Playoff Odds', item: SITE + URL },
        { '@type': 'ListItem', position: 4, name: h1, item: SITE + url }] },
    ];
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<!-- MLB_TEAM_SIM_PAGES_20260915. Baked by scripts/build_mlb_odds_page.js. Do not edit by hand. -->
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
${ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x)}</script>`).join('\n')}
<script type="application/ld+json">${faq.ld}</script>
${shell.head}
<style>${H.CSS}${TEAM_CSS}</style>
</head>
<body class="tmr-ds-shell tmr-ds--dark">
${H.NAV_RESERVE}
<main class="wrap lsim-wrap">
  <nav class="simcrumb" aria-label="Breadcrumb" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:.8rem;margin:0 0 14px;opacity:.85;">
    <a href="/" style="color:inherit;text-decoration:none;">Home</a><span aria-hidden="true" style="opacity:.45;">&rsaquo;</span>
    <a href="/mlb-simulator/" style="color:inherit;text-decoration:none;">MLB Simulator</a><span aria-hidden="true" style="opacity:.45;">&rsaquo;</span>
    <a href="${URL}" style="color:inherit;text-decoration:none;">MLB Playoff Odds</a><span aria-hidden="true" style="opacity:.45;">&rsaquo;</span>
    <span aria-current="page" style="font-weight:600;">${esc(h1)}</span>
  </nav>
  <section class="hero lsim-hero">
    <h1><img class="tlogo" src="${esc(t.logo)}" alt="" width="52" height="52">${esc(h1)}</h1>
    <p>${st ? esc(postseasonLead(inp, t, st, rd)) : `The ${esc(t.name)} are ${t.w} and ${t.l} with a run differential of ${rd > 0 ? '+' : ''}${rd}${last10.length ? `, ${l10w} and ${last10.length - l10w} over their last ${last10.length}` : ''}. With ${left.length} games left, our simulated finishes put them at ${H.UI_one(p.wins_mean)} wins.`}</p>
    <div class="kpis">
      <div class="kpi"><b>${pct(p.playoffs)}</b><span>make the playoffs</span></div>
      <div class="kpi"><b>${pct(p.division_title)}</b><span>win the ${esc(t.division)}</span></div>
      <div class="kpi"><b>${pct(p.direct)}</b><span>first round bye</span></div>
      <div class="kpi"><b>${pct(p.champion, true)}</b><span>win the World Series</span></div>
    </div>
  </section>
  <section class="panel">
    <h2>${esc(t.short)} last ${last10.length}${done ? '' : ' and every game left'}</h2>
    <p class="small">${done ? 'Final scores for the last ten games.' : `Final scores for the last ten games, then each remaining game with the model's probability that the ${esc(t.short)} win it.`}</p>
    <div class="tscroll"><table class="sched"><thead><tr><th>Date</th><th>Opponent</th><th class="r">Result or odds</th></tr></thead><tbody>${sched}</tbody></table></div>
  </section>
  <section class="panel">
    <h2>The ${esc(t.division)} race</h2>
    <div class="linkgrid">
      ${divMates.map((m) => `<a href="/mlb-simulator/teams/${slug(m.t)}/">${esc(m.t.name)}<small>${m.t.w} and ${m.t.l}, ${mlbPct(inp, status, m.t.espn_abbr)(m.p.division_title)} division, ${mlbPct(inp, status, m.t.espn_abbr)(m.p.playoffs)} playoffs</small></a>`).join('\n      ')}
    </div>
  </section>
  <section class="panel">
    <h2>Simulate the ${esc(t.short)}</h2>
    <div class="linkgrid">
      <a href="/mlb-simulator/">MLB Simulator<small>Any ${esc(t.short)} game, one plate appearance at a time</small></a>
      <a href="${URL}">MLB Playoff Odds<small>${done ? `All 30 teams, final ${inp.season}` : 'All 30 teams, live'}</small></a>
      <a href="/mlb-playoff-simulator/">MLB Playoff Simulator<small>${done ? `The ${inp.season} postseason bracket` : 'Build and lock your bracket'}</small></a>
      <a href="/handicapping/mlb/">MLB Matchups Today<small>Today's board</small></a>
      <a href="/root-zoo/teams/mlb/${slug(t)}/">${esc(t.short)} Fan Hub<small>Posts, picks and results in The Root Zoo</small></a>
    </div>
  </section>
  <section class="lsim-copy">
    <h2 id="faq">Common questions</h2>
    ${faq.html}
  </section>
</main>
<div class="foot wrap">TrustMyRecord MLB Simulator &middot; a model projection, not betting advice</div>
${shell.tail}
</body>
</html>
`;
    out.push({ url, html, name: t.name, division: t.division });
  }
  return out;
}

function patchMlbHub(pages, hubDone) {
  const file = path.join(ROOT, 'mlb-simulator', 'index.html');
  let html = fs.readFileSync(file, 'utf8');
  const divs = [...new Set(pages.map((p) => p.division))].sort();
  const block = `<!--MK:mlbTeamSims-->
<section aria-label="MLB team simulators" style="max-width:1140px;margin:46px auto 0;padding:26px 22px;background:#12121a;border:1px solid #2a2a4a;border-radius:18px;font-family:'Inter',system-ui,sans-serif;">
  <h2 style="font-family:'Barlow','Inter',sans-serif;font-weight:800;font-size:1.15rem;color:#e8e8f0;margin:0 0 6px;">Simulate a single MLB team</h2>
  <p style="color:#9aa4b5;margin:0 0 14px;font-size:.92rem;">${hubDone ? 'Every club\'s final record, postseason result and last ten games.' : 'Every club\'s live playoff odds, projected wins and every game left.'} <a href="/mlb-playoff-odds/" style="color:#00aeff;">All 30 teams on one page</a>.</p>
  ${divs.map((d) => `<div style="margin:0 0 12px;"><div style="color:#ffd700;font-weight:700;font-size:.82rem;letter-spacing:.06em;text-transform:uppercase;margin:0 0 6px;">${esc(d)}</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:6px 18px;">${pages.filter((p) => p.division === d).map((p) => `<a href="${p.url}" style="color:#00aeff;text-decoration:none;font-weight:600;font-size:0.95rem;padding:3px 0;">${esc(p.name)}</a>`).join('')}</div></div>`).join('\n  ')}
</section>
<!--/MK:mlbTeamSims-->`;
  const re = /<!--MK:mlbTeamSims-->[\s\S]*?<!--\/MK:mlbTeamSims-->/;
  if (re.test(html)) html = html.replace(re, block);
  else {
    const at = html.indexOf('<!-- tmr-internal-cluster : SEO internal linking (insert-only) -->');
    if (at < 0) throw new Error('mlb hub: internal cluster anchor missing');
    html = html.slice(0, at) + block + '\n' + html.slice(at);
  }
  fs.writeFileSync(file, html);
}

function patchSitemap(urls) {
  const file = path.join(ROOT, 'sitemap.xml');
  let xml = fs.readFileSync(file, 'utf8');
  const nl = xml.includes('\r\n') ? '\r\n' : '\n';
  const today = new Date().toISOString().slice(0, 10);
  const add = urls.filter((u) => !xml.includes(`<loc>${SITE}${u}</loc>`)).map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`);
  if (!add.length) return 0;
  const anchor = `  <url><loc>${SITE}${URL}</loc>`;
  const at = xml.indexOf(anchor);
  if (at < 0) throw new Error('sitemap: /mlb-playoff-odds/ anchor missing');
  xml = xml.slice(0, at) + add.join(nl) + nl + xml.slice(at);
  fs.writeFileSync(file, xml);
  return add.length;
}

module.exports = { page, assertSettled, settledHtml, settledOddsHtml, buildInputs, postseasonState, postseasonStatus, mlbPct, strength, homeWin };

if (require.main === module) (async () => {
  const inp = await buildInputs();
  const seed = Number(inp.generated_at.slice(0, 10).replace(/-/g, '')) || 1;
  const result = E.project(inp, RUNS, seed);
  fs.mkdirSync(path.join(ROOT, 'data'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, DATA.replace(/^\//, '')), JSON.stringify(inp));
  const out = path.join(ROOT, 'mlb-playoff-odds', 'index.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const state = SS.readState(ROOT);
  if (!state || state.season !== inp.season) throw new Error('data/mlb-season-state.json missing or for another season: run scripts/mlb_season_state.js first');
  fs.writeFileSync(out, DM.finalize(out, SIMUX.inject(page(inp, result, H.shellAssets(), state)), inp.generated_at));
  const pages = teamPages(inp, result, H.shellAssets(), state);
  for (const pg of pages) {
    const f = path.join(ROOT, pg.url.replace(/^\//, ''), 'index.html');
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, DM.finalize(f, SIMUX.inject(pg.html), inp.generated_at));
  }
  patchMlbHub(pages, SS.isComplete(state));
  console.log(`mlb: ${pages.length} team pages, ${patchSitemap(pages.map((p) => p.url))} new sitemap entries`);
  const sum = (k) => result.teams.reduce((s, t) => s + t[k], 0);
  console.log(`mlb odds: ${inp.games_final} final, ${inp.schedule.length - inp.games_final} left, playoffs sum ${sum('playoffs').toFixed(2)}, champion sum ${sum('champion').toFixed(3)}`);
})().catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
