'use strict';
/**
 * MEMBER_FIX2_20261201: current asset URLs for the sim page generators.
 *
 * The generators used to carry hand typed ?v= stamps and hashed DS file names, so every
 * rebuild wrote pins that were already stale. These helpers compute them at build time,
 * the same way scripts/version_static_refs.py (sha256, first 12 hex) and
 * scripts/repoint_ds_assets.py (static/ds-assets.json) do.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');

/** `/static/...?v=<sha256[:12]>` for a repo relative path such as static/css/tmr-linkhub.css. */
function pinned(rel) {
  const tag = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex').slice(0, 12);
  return '/' + rel + '?v=' + tag;
}

/** The current hashed URL of a DS asset, from static/ds-assets.json. */
function dsAsset(rel) {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'static', 'ds-assets.json'), 'utf8'));
  if (!manifest[rel]) throw new Error('sim-pins: ' + rel + ' is not in static/ds-assets.json');
  return manifest[rel];
}

module.exports = { pinned, dsAsset, ROOT };
