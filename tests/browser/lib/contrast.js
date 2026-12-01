/* CONTRAST_20261130 (Review 4 D8 + contrast follow ups): the WCAG contrast of what a
   reader actually sees. In the page: the text colour against the composited background
   (translucent layers blended over the first opaque ancestor; a gradient or image layer
   counts as its darkest and lightest colour stop, and the worse of the two is reported). */
'use strict';

/* Runs inside the page. sel: CSS selector; returns one row per matching element that has
   its own visible text. */
function measureInPage(sel) {
  function parse(c) {
    const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/.exec(c || '');
    return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null;
  }
  function lum(c) {
    const v = c.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  function over(top, bottom) { const a = top[3]; return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a)).concat(1); }
  function stops(img) { return (img.match(/rgba?\([^)]+\)/g) || []).map(parse).filter(Boolean); }
  function ratio(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  const out = [];
  for (const el of document.querySelectorAll(sel)) {
    const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.nodeValue.trim());
    const r = el.getBoundingClientRect();
    if (!own || !r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
    let fg = parse(getComputedStyle(el).color);
    const layers = [];
    for (let n = el; n; n = n.parentElement) {
      const cs = getComputedStyle(n);
      const g = cs.backgroundImage && cs.backgroundImage !== 'none' ? stops(cs.backgroundImage) : [];
      const b = parse(cs.backgroundColor);
      layers.push({ g, b });
      if ((b && b[3] === 1) || g.some((s) => s[3] === 1)) break;
    }
    // candidate bases: every colour stop of the deepest painted layer, else white
    const deepest = layers[layers.length - 1];
    let bases = [];
    if (deepest.g.length) bases = deepest.g.map((s) => deepest.b && deepest.b[3] === 1 ? over(s, deepest.b) : over(s, [255, 255, 255, 1]));
    else if (deepest.b && deepest.b[3] === 1) bases = [deepest.b];
    else bases = [[255, 255, 255, 1]];
    let worst = Infinity, bgWorst = null;
    for (let base of bases) {
      for (let i = layers.length - 2; i >= 0; i--) {
        const L = layers[i];
        if (L.b && L.b[3] > 0) base = over(L.b, base);
        if (L.g.length) base = over(L.g[0], base);
      }
      const f = fg[3] < 1 ? over(fg, base) : fg;
      const c = ratio(f, base);
      if (c < worst) { worst = c; bgWorst = base; }
    }
    const fs = parseFloat(getComputedStyle(el).fontSize), fw = parseInt(getComputedStyle(el).fontWeight, 10);
    const large = fs >= 24 || (fs >= 18.66 && fw >= 700);
    out.push({ text: el.textContent.trim().slice(0, 50), ratio: Math.round(worst * 100) / 100, need: large ? 3 : 4.5,
      where: [el, el.parentElement].map((n) => n.tagName.toLowerCase() + (typeof n.className === 'string' && n.className ? '.' + n.className.trim().split(/\s+/).join('.') : '')).reverse().join(' > '),
      fg: getComputedStyle(el).color, bg: 'rgb(' + bgWorst.slice(0, 3).map(Math.round).join(',') + ')' });
  }
  return out;
}

async function measure(page, sel) { return page.evaluate(measureInPage, sel); }

module.exports = { measure };
