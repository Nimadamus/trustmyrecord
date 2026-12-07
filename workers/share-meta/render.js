// SIM_SHARE_PNG_20261206: a real 1200x630 PNG preview of one simulated result.
// X, Facebook and WhatsApp reject SVG previews, so the card is rendered here.
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import wasm from './node_modules/@resvg/resvg-wasm/index_bg.wasm';
import condBold from './fonts/BarlowCondensed-Bold.ttf';
import barBold from './fonts/Barlow-Bold.ttf';
import { cardSvg, logoUrls } from './card.js';

let ready = null;
function init() {
  if (!ready) ready = initWasm(wasm).catch((e) => { ready = null; throw e; });
  return ready;
}

// Only the fixed team table reaches this, never a URL from a visitor.
async function logoData(url) {
  if (!url) return '';
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { cf: { cacheTtl: 604800, cacheEverything: true } });
      if (!r.ok || !/^image\/png/.test(r.headers.get('content-type') || '')) continue;
      const buf = new Uint8Array(await r.arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      return `data:image/png;base64,${btoa(bin)}`;
    } catch (e) { /* one retry, then the abbreviation badge */ }
  }
  return '';
}

/** { png, complete }: complete is false when a logo could not be loaded, so it is not cached for long. */
export async function renderCardPng(card) {
  await init();
  const urls = logoUrls(card), keys = Object.keys(urls);
  const data = await Promise.all(keys.map((k) => logoData(urls[k])));
  const logos = {};
  keys.forEach((k, i) => { logos[k] = data[i]; });
  const r = new Resvg(cardSvg(card, logos), {
    font: { fontBuffers: [new Uint8Array(condBold), new Uint8Array(barBold)], loadSystemFonts: false, defaultFontFamily: 'Barlow' },
  });
  return { png: r.render().asPng(), complete: keys.every((k, i) => !urls[k] || data[i]) };
}
