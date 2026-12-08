// SIM_SHARE_SHORTLINK_20261206: the permanent short links.
//   POST /s/create     save one finished result, get { url, image }
//   GET  /s/<id>       the simulator page, showing that saved result
//   GET  /s/<id>.png   its 1200x630 preview card
// Rows are written once and never changed or expired.
import { cleanCard, cleanState, idFor, metaText, scriptJson, SITE, ID_RE, MAX_BODY } from './snap.js';
import { prediction } from './predict.js';

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
const publicBase = (env) => (env && env.PUBLIC_BASE) || SITE;

export function matchShort(url) {
  if (url.pathname === '/s/create') return { type: 'create' };
  const m = /^\/s\/([0-9A-Za-z]{8,24})(\.png|\/)?$/.exec(url.pathname);
  return m && ID_RE.test(m[1]) ? { type: m[2] === '.png' ? 'png' : 'page', id: m[1] } : null;
}

export async function createShort(request, env) {
  const allowed = [SITE, 'https://www.trustmyrecord.com'].concat(env.PUBLIC_BASE ? [env.PUBLIC_BASE] : []);
  if (request.method !== 'POST') return json(405, { ok: false });
  if (!allowed.includes(request.headers.get('origin') || '')) return json(403, { ok: false });
  if (!/^application\/json/.test(request.headers.get('content-type') || '')) return json(415, { ok: false });
  if (env.SHARE_LIMIT) {
    const { success } = await env.SHARE_LIMIT.limit({ key: request.headers.get('cf-connecting-ip') || 'none' });
    if (!success) return json(429, { ok: false });
  }
  if (Number(request.headers.get('content-length') || 0) > MAX_BODY) return json(413, { ok: false });
  const text = await request.text();
  if (text.length > MAX_BODY) return json(413, { ok: false });
  let card = null, body = '';
  try {
    const sent = JSON.parse(text);
    card = cleanCard(sent.card);
    if (!card) return json(422, { ok: false });
    const state = card.kind === 'game' && sent.state && typeof sent.state === 'object' ? cleanState(sent.state) : null;
    if (card.kind === 'game' && !state) return json(422, { ok: false });
    // v 2: the page that sent it shows one prediction, which is saved with it. An older open page sends no v.
    const v = card.kind === 'game' && sent.v === 2 ? 2 : 1;
    if (v === 2) card.one = prediction(card); else delete card.margin;
    body = JSON.stringify({ v, card, state });
  } catch (e) { return json(400, { ok: false }); }
  const packed = await pipe(new TextEncoder().encode(body), new CompressionStream('gzip'));
  if (packed.length > 900000) return json(413, { ok: false });
  for (const size of [9, 12, 16]) {
    const id = await idFor(body, size);
    await env.SHARES.prepare('INSERT OR IGNORE INTO shares (id, sport, kind, body, created_at) VALUES (?1, ?2, ?3, ?4, ?5)')
      .bind(id, card.sport, card.kind, packed, new Date().toISOString()).run();
    const kept = await load(env, id);
    if (kept && kept.body === body) return json(200, { ok: true, id, url: `${publicBase(env)}/s/${id}`, image: `${publicBase(env)}/s/${id}.png` });
  }
  return json(500, { ok: false });
}

/** { body, card } or null when no such link exists. A database error throws. */
export async function load(env, id) {
  const row = await env.SHARES.prepare('SELECT body FROM shares WHERE id = ?1').bind(id).first();
  if (!row) return null;
  const body = new TextDecoder().decode(await pipe(new Uint8Array(row.body), new DecompressionStream('gzip')));
  return { body, card: JSON.parse(body).card };
}

export function shortMeta(card, id, env) {
  const t = metaText(card), url = `${publicBase(env)}/s/${id}`;
  return { ok: true, type: 'short', socialOnly: true, title: t.title, description: t.description, url, image: `${url}.png`, imageAlt: t.title, ogType: 'article', twitterCard: 'summary_large_image' };
}

/** The page the saved result is shown on. An older game opens on a kept copy of the page it was shared from.
 *  KEEP_ONE = "1" is for undoing one prediction per simulation: the results shared with it then open on
 *  their own kept copy in static/share-v2, so they never change. Keep this Worker when undoing the pages. */
export const isKept = (card, env) => card.kind === 'game' && (!card.one || !!(env && env.KEEP_ONE === '1'));
export const pageFor = (card, env) => ((env && env.ORIGIN_BASE) || SITE)
  + (card.kind !== 'game' ? '/sim/r/' : isKept(card, env) ? `/static/share-v${card.one ? 2 : 1}/${card.sport}.txt` : `/${card.sport}-simulator/`);

export const snapshotTag = (body) => `<script>window.__TMR_SNAPSHOT__=${scriptJson(body)};</script>`;
