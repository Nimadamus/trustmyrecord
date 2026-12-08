// SIM_ONE_PREDICTION_20261207: the one prediction a finished simulation makes. The card, the
// link preview, the post text and the simulator pages all print what this returns.
// static/js/tmr-sim-share.js holds the same rules for the browser; tests/sim-one-prediction-test.js
// checks that both give the same answer.

const num = (v) => { if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };

/** Both averages as a whole final score the winner leads: [away, home]. lead 1 is home, -1 away. */
export function wholeScore(a, h, lead) {
  const away = Math.round(a), home = Math.round(h);
  if (Math.sign(home - away) === lead) return [away, home];
  // Rounding tied the game or put the underdog ahead: the closest one point game to the total.
  const low = Math.max(0, Math.round((a + h - 1) / 2 + 1e-9));
  return lead > 0 ? [low, low + 1] : [low + 1, low];
}

export function percents(card) {
  const f = (v) => { const n = num(v); return n == null ? null : (n <= 1 ? n * 100 : n); };
  const a = f(card.away && card.away.winProb), h = f(card.home && card.home.winProb);
  if (a == null || h == null || a + h <= 0) return null;
  const away = Math.round(a / (a + h) * 100);
  return { away, home: 100 - away };
}

/**
 * { winner, away, home, win, margin, total }. winner is the side more likely to win.
 * margin is the winner's lead in text, or '' for a game too close to call a spread.
 * Every number comes from the model's averages, never from one simulated game.
 */
export function prediction(card) {
  if (card.one) return card.one; // saved with the share, so a shared prediction never changes
  const points = /^n[fb][la]$/i.test(card.sport || '');
  const pj = card.projected || {}, a = num(pj.away), h = num(pj.home), scored = a != null && h != null;
  const wa = num(card.away && card.away.winProb), wh = num(card.home && card.home.winProb);
  const gap = num(card.margin) != null ? num(card.margin) : scored ? Number((h - a).toFixed(1)) : null;
  const lead = wa != null && wh != null && wa !== wh ? Math.sign(wh - wa) : Math.sign(gap || 0) || (scored ? 1 : 0);
  const score = scored ? wholeScore(a, h, lead) : null;
  const even = gap == null || Math.sign(gap) !== lead || Math.abs(gap) < (points ? 0.5 : 0.1);
  const total = num(card.projTotal) != null ? num(card.projTotal) : scored ? a + h : null;
  return {
    winner: lead > 0 ? 'home' : lead < 0 ? 'away' : '',
    away: score ? String(score[0]) : null, home: score ? String(score[1]) : null,
    win: percents(card),
    margin: gap == null ? null : even ? '' : Math.abs(gap).toFixed(1),
    total: total == null ? null : total.toFixed(1),
  };
}
