#!/usr/bin/env node
'use strict';
/* SIM_ONE_PREDICTION_20261207. The play by play recap described one sampled game, whose
   score could contradict the projection, so it is no longer shown (Nima 2026-12-07). This
   replaces the recap wording lock: the recap must not come back beside the projection. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'static/js/mlb-simulator.js'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/.*/gm, '$1 ');
assert(!/scoringDetailSections|homerLine\(|homerPhrase/.test(src), 'no scoring recap of a sampled game');
assert(!/-run HR|one run home run/i.test(src), 'no retired recap wording');
console.log('mlb-simulator-recap-language-test: ok');
