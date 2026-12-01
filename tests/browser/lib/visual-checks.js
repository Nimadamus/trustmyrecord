/**
 * Rendered-pixel checks shared by the member page suites (MEMBER_UI_ROUND2_20261130).
 *
 * pixelContrast: text sits on photos, gradients and translucent cards, so the
 * computed background says nothing. Screenshot the element with its text made
 * transparent (backgrounds, chips and borders stay; a background-clip:text
 * gradient that paints the glyphs is removed too), then compare the text colour
 * with every background pixel and report the 10th percentile ratio, i.e. the
 * contrast the worst tenth of the box gets. A dark text on a bright photo patch
 * or a light text on a pale glow both show up.
 *
 * textOverlap: the area in px^2 where an element's text glyph boxes intersect
 * another element's box.
 */
'use strict';

async function pixelContrast(page, selector, opts) {
  const o = opts || {};
  const loc = page.locator(selector).first();
  if (!(await loc.count())) return { ratio: 0, where: 'missing ' + selector };
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  const fill = await loc.evaluate((e) => { const cs = getComputedStyle(e); return cs.webkitTextFillColor && !/rgba\(0, 0, 0, 0\)/.test(cs.webkitTextFillColor) ? cs.webkitTextFillColor : cs.color; });
  // Measure behind the glyphs only: the union of the text's line boxes (padded 2 px), so rounded corners
  // and empty padding outside the text never count as background.
  const box = await loc.evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); const b = e.getBoundingClientRect();
    let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; [].forEach.call(r.getClientRects(), (q) => { if (q.width < 1 || q.height < 1) return; x1 = Math.min(x1, q.left); y1 = Math.min(y1, q.top); x2 = Math.max(x2, q.right); y2 = Math.max(y2, q.bottom); });
    if (x2 < x1) return null; x1 = Math.max(b.left, x1 - 2); y1 = Math.max(b.top, y1 - 2); x2 = Math.min(b.right, x2 + 2); y2 = Math.min(b.bottom, y2 + 2);
    return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 }; });
  if (!box || box.width < 1 || box.height < 1) return { ratio: 0, where: 'not rendered ' + selector };
  // Ancestors whose background-clip:text gradient paints this text count too.
  const hide = (e, on) => { const up = []; for (let a = e.parentElement; a; a = a.parentElement) if (/text/.test(getComputedStyle(a).backgroundClip || '') || a.dataset.vcClip) up.push(a);
    up.forEach((a) => { if (on) { a.dataset.vcClip = a.style.getPropertyValue('background-image') || '-'; a.style.setProperty('background-image', 'none', 'important'); }
      else { if (a.dataset.vcClip === '-') a.style.removeProperty('background-image'); else a.style.setProperty('background-image', a.dataset.vcClip); delete a.dataset.vcClip; if (!a.getAttribute('style')) a.removeAttribute('style'); } });
    [e].concat([].slice.call(e.querySelectorAll('*'))).forEach((n) => {
    if (on) { n.dataset.vcStyle = n.getAttribute('style') || ''; ['color', '-webkit-text-fill-color', 'text-decoration-color'].forEach((p) => n.style.setProperty(p, 'transparent', 'important')); n.style.setProperty('text-shadow', 'none', 'important'); if (/text/.test(getComputedStyle(n).backgroundClip || getComputedStyle(n).webkitBackgroundClip || '')) n.style.setProperty('background-image', 'none', 'important'); }
    else { if (n.dataset.vcStyle) n.setAttribute('style', n.dataset.vcStyle); else n.removeAttribute('style'); delete n.dataset.vcStyle; }
  }); };
  await loc.evaluate(hide, true);
  const png = (await page.screenshot({ clip: box })).toString('base64');
  await loc.evaluate(hide, false);
  return page.evaluate(async ({ png, fill, pct, sel }) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const L = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    const t = (fill.match(/[\d.]+/g) || []).map(Number), fg = L(t[0], t[1], t[2]);
    const rs = [];
    for (let i = 0; i < d.length; i += 4) { const bg = L(d[i], d[i + 1], d[i + 2]); rs.push((Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05)); }
    rs.sort((a, b) => a - b);
    const r = rs[Math.floor(rs.length * pct)];
    return { ratio: Math.round(r * 100) / 100, where: sel + ' text ' + fill + ', p' + Math.round(pct * 100) + ' of ' + rs.length + ' px' };
  }, { png, fill, pct: o.pct == null ? 0.1 : o.pct, sel: selector });
}

/* Glyph boxes of `textSel` against the box of `otherSel`, both inside `scopeSel`. */
function textOverlap(page, scopeSel, textSel, otherSel) {
  return page.evaluate(({ scopeSel, textSel, otherSel }) => document.querySelectorAll(scopeSel).length ? [].map.call(document.querySelectorAll(scopeSel), (s) => {
    const a = s.querySelector(textSel), b = s.querySelector(otherSel);
    if (!a || !b || !a.offsetParent || !b.offsetParent) return { area: 0, what: 'n/a' };
    const rg = document.createRange(); rg.selectNodeContents(a);
    const bb = b.getBoundingClientRect();
    let area = 0;
    [].forEach.call(rg.getClientRects(), (r) => {
      const w = Math.min(r.right, bb.right) - Math.max(r.left, bb.left), h = Math.min(r.bottom, bb.bottom) - Math.max(r.top, bb.top);
      if (w > 0 && h > 0) area += w * h;
    });
    return { area: Math.round(area), what: '"' + a.textContent.trim().slice(0, 24) + '" vs "' + b.textContent.trim().slice(0, 24) + '"' };
  }) : [], { scopeSel, textSel, otherSel });
}

/* iconContrast (MEMBER_UI_ROUND3_20261130): an icon is a graphic, so WCAG 1.4.11 asks 3:1
   against what is behind it. Shoot each matching icon's box as rendered, then again with the
   icon hidden, and report the strongest pixel contrast between the two shots (p98, so one
   anti-aliased pixel cannot pass a blank slot). A white icon on a white tile reads 1.0.
   Returns the worst icon across all matches. */
async function iconContrast(page, selector) {
  const n = await page.locator(selector).count();
  if (!n) return { ratio: 0, where: 'missing ' + selector };
  let worst = null;
  for (let k = 0; k < n; k++) {
    const loc = page.locator(selector).nth(k);
    await loc.scrollIntoViewIfNeeded().catch(() => {});
    const box = await loc.boundingBox();
    if (!box || box.width < 2 || box.height < 2) continue;
    const a = (await page.screenshot({ clip: box })).toString('base64');
    await loc.evaluate((e) => { e.dataset.vcVis = e.style.visibility; e.style.visibility = 'hidden'; });
    const b = (await page.screenshot({ clip: box })).toString('base64');
    await loc.evaluate((e) => { e.style.visibility = e.dataset.vcVis; delete e.dataset.vcVis; if (!e.getAttribute('style')) e.removeAttribute('style'); });
    const ratio = await page.evaluate(async ({ a, b }) => {
      const px = async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode();
        const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
      const A = await px(a), B = await px(b);
      const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      const L = (d, i) => 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
      const rs = [];
      for (let i = 0; i < A.length; i += 4) { const p = L(A, i), q = L(B, i); rs.push((Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05)); }
      rs.sort((x, y) => x - y);
      return Math.round(rs[Math.floor(rs.length * 0.98)] * 100) / 100;
    }, { a, b });
    if (!worst || ratio < worst.ratio) worst = { ratio, where: selector + ' #' + k + ' of ' + n };
  }
  return worst || { ratio: 0, where: 'not rendered ' + selector };
}

module.exports = { pixelContrast, textOverlap, iconContrast };
