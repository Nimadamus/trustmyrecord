/**
 * Member API replies for the browser tests, built from the backend route code
 * (trustmyrecord-backend origin/master):
 *   /api/auth/me                 routes/auth.js           { user }
 *   /api/sim-archive/mine        services/simArchive/mine.js { items, items_total, summary, markets, units, audit }
 *                                 (route order: requireEnabled 503, readLimiter 429, then authenticateToken)
 *   /api/premium/me              { subscription, trial }
 *   /api/picks/activation-status { userId, pickCount, hasPicks, firstPickAt }
 *   /api/simulator-runs/status   services/tmrCoin.js peekSimulatorRunStatus
 *   /api/<nba|nhl>/public/schedule, /api/games  live public captures (fixtures)
 *   /api/auth/refresh            { accessToken } | 401 | 403 | 500
 */
'use strict';
const H = require('./browser-harness');

const NOW_S = Math.floor(Date.now() / 1000);
const FRESH = H.jwt(NOW_S + 3600);
const EXPIRED = H.jwt(NOW_S - 600);
const REFRESH = 'refresh-token-valid';

function mk(result, extra) { return Object.assign({ pick: null, line: null, result, explanation: '' }, extra || {}); }
function emptySummary() { return { wins: 0, losses: 0, pushes: 0, graded: 0, pending: 0, no_call: 0, line_unavailable: 0, no_projection: 0, hit_rate: null }; }

function simItem(kind, i) {
  const iso = (ms) => new Date(Date.now() + ms).toISOString();
  const base = { id: 100 + i, sport: kind === 'pending' ? 'nhl' : 'nba', sim_day: iso(-86400e3).slice(0, 10), recorded_at: iso(-86400e3 - i * 1000),
    runs_that_day: 1, earlier_runs: [], engine_version: 'v3', win_probability: { away: 0.41, home: 0.59 }, call: 'home',
    projection: { margin_home: 3.5, total: 221.5, basis: 'sim' }, simulated_score: { away: 108, home: 112 } };
  if (kind === 'final') return Object.assign(base, { away: { abbr: 'BOS', name: 'Boston Celtics' }, home: { abbr: 'NYK', name: 'New York Knicks' },
    game: { start: iso(-20 * 3600e3), status: 'final', final: { away: 101, home: 109 }, winner: 'home', ids: { espn: '401910001' }, line_source: 'espn_close' },
    hit: true, markets: { moneyline: mk('win', { pick: 'home', line: { away: 120, home: -140 }, price: -140, units: 0.71 }),
      spread: mk('win', { projection: 3.5, line: { home: -2.5, away: 2.5 }, pick: 'home' }), total: mk('loss', { projection: 221.5, line: { points: 214.5 }, pick: 'over' }) } });
  if (kind === 'pending') return Object.assign(base, { away: { abbr: 'OTT', name: 'Ottawa Senators' }, home: { abbr: 'NSH', name: 'Nashville Predators' },
    game: { start: iso(4 * 3600e3), status: 'pending', final: null, winner: null, ids: { espn: '401892825' }, line_source: null },
    hit: null, markets: { moneyline: mk('pending', { pick: 'home' }), spread: mk('pending'), total: mk('pending') } });
  return Object.assign(base, { away: { abbr: 'LAL', name: 'Los Angeles Lakers' }, home: { abbr: 'SAC', name: 'Sacramento Kings' },
    game: null, hit: null, markets: { moneyline: mk('no_call'), spread: mk('no_projection'), total: mk('no_projection') } });
}

function simArchive(kinds) {
  const items = kinds.map(simItem);
  const s = { all: { moneyline: emptySummary(), spread: emptySummary(), total: emptySummary() } };
  items.forEach((it) => ['moneyline', 'spread', 'total'].forEach((m) => {
    const r = it.markets[m].result, t = s.all[m];
    if (r === 'win') { t.wins++; t.graded++; } else if (r === 'loss') { t.losses++; t.graded++; } else if (r === 'pending') t.pending++;
  }));
  const ml = s.all.moneyline;
  return { items, items_total: items.length, summary: { graded: ml.graded, hits: ml.wins, misses: ml.losses, pushes: 0, pending: ml.pending },
    markets: s, units: { priced: 1, units: 0.71, roi: 71, note: 'Hypothetical only.' },
    audit: { runs_read: items.length, unusable_runs: 0, games_graded_or_pending: 2, no_game_matchups: 1, earlier_runs_not_counted: 0, conflicting_finals: 0 } };
}

const simStatus = (sim) => ({ simulator: sim, metered: true, unlimited: false, balance: 40, isFrozen: false, freeAvailable: true, freeRunsPerDay: 1,
  timezone: 'America/Los_Angeles', freeResetsAt: null, runCost: 10, cost: 0, tmrRunsEnabled: true, proRequired: false, canAfford: true });

/**
 * o.kinds: sim archive rows ('final' | 'pending' | 'none')
 * o.allStatus: every member call answers this status (outage)
 * o.refreshStatus: /auth/refresh fails with this status
 */
function memberApi(o) {
  o = o || {};
  const state = { allStatus: o.allStatus || 0 };
  const fn = async (method, p, search, headers, body) => {
    const auth = headers.authorization || '';
    const valid = auth === 'Bearer ' + FRESH;
    if (p === '/api/auth/refresh') {
      if (o.refreshStatus) return { status: o.refreshStatus, body: { error: 'refresh failed' } };
      if (!body || body.refreshToken !== REFRESH) return { status: 401, body: { error: 'Refresh token required' } };
      return { status: 200, body: { accessToken: FRESH } };
    }
    if (/^\/api\/(nba|nhl)\/public\/schedule$/.test(p)) return { status: 200, body: H.fixture(p.split('/')[2] + '_public_schedule.json') };
    if (p === '/api/games') return { status: 200, body: H.fixture('games_nfl_limit_40.json') };
    const member = ['/api/auth/me', '/api/sim-archive/mine', '/api/premium/me', '/api/picks/activation-status', '/api/simulator-runs/status', '/api/users/member1'];
    if (member.indexOf(p) === -1) return null;
    if (state.allStatus) return { status: state.allStatus, body: { error: 'Service unavailable' } };
    if (!valid && p !== '/api/users/member1') return { status: 401, body: { error: auth ? 'Invalid or expired token' : 'Access token required' } };
    switch (p) {
      case '/api/auth/me': return { status: 200, body: { user: { id: 7, username: 'member1', display_name: 'Member One', favorite_sports: ['nba'], favorite_teams: ['Boston Celtics'] } } };
      case '/api/sim-archive/mine': return { status: 200, body: simArchive(o.kinds || ['final', 'pending', 'none']) };
      case '/api/premium/me': return { status: 200, body: { subscription: null, trial: null } };
      case '/api/picks/activation-status': return { status: 200, body: { userId: 7, pickCount: 3, hasPicks: true, firstPickAt: '2026-11-02T18:00:00Z' } };
      case '/api/simulator-runs/status': return { status: 200, body: simStatus(new URLSearchParams(search).get('sim')) };
      case '/api/users/member1': return { status: 200, body: { user: { username: 'member1', favorite_teams: ['Boston Celtics'], favorite_sports: ['nba'] } } };
    }
    return null;
  };
  fn.state = state;
  return fn;
}

module.exports = { FRESH, EXPIRED, REFRESH, memberApi, simArchive };
