'use strict';
/* Evaluates histogram gradient boosting trees exported by export.py. Split: x <= thr goes left, a missing value goes by mgl. */
function leafSum(m, x) {
  let s = m.base;
  for (const t of m.trees) {
    let i = 0;
    while (!t.leaf[i]) {
      const v = x[t.f[i]];
      i = (v === null || v === undefined || Number.isNaN(v) ? t.mgl[i] : v <= t.thr[i]) ? t.l[i] : t.r[i];
    }
    s += t.val[i];
  }
  return s;
}
const prob = (m, o) => 1 / (1 + Math.exp(-leafSum(m, m.features.map((k) => o[k]))));
const place = (m, o) => leafSum(m, m.features.map((k) => o[k]));
module.exports = { leafSum, prob, place };
