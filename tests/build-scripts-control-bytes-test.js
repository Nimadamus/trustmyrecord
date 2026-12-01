#!/usr/bin/env node
/* KEEP_DARK_BACKSPACE_20261130: no build script may carry a raw control byte.
   scripts/build_theme_light.py's dark-keep list held a literal backspace (0x08) where a
   regex word boundary was meant, so its "(hero|hx|hh)" alternative silently never matched
   (Round 4 of the member UI fixes). Round 3 had already found a raw 0x01 standing in for
   a group reference. A control byte inside a regex or string in a generator is always an
   escape that got lost; this test fails on any of them.

   Tab, LF and CR are the only control bytes allowed.
   KNOWN, BLOCKED: scripts/sim-date-modified.js carries one 0x08 at line 64. It feeds the
   simulator dateModified (structured data), which is under the TMR SEO freeze, so it is
   listed here until an SEO approval lets it be fixed. Any other byte fails.

   node tests/build-scripts-control-bytes-test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const EXT = new Set(['.py', '.js', '.mjs', '.cjs', '.sh', '.ps1']);
const KNOWN = { 'scripts/sim-date-modified.js': { byte: 0x08, line: 64 } };

const files = execFileSync('git', ['-C', ROOT, 'ls-files', '-z', '--', 'scripts'], { maxBuffer: 1 << 26 })
  .toString('utf8').split('\0').filter((f) => f && EXT.has(path.extname(f)));

const bad = [];
let checked = 0;
for (const rel of files) {
  const f = path.resolve(ROOT, rel);
  if (!fs.existsSync(f)) continue;
  checked++;
  const buf = fs.readFileSync(f);
  let line = 1;
  for (let i = 0; i < buf.length; i++) {
    const c = buf[i];
    if (c === 10) { line++; continue; }
    if ((c < 32 && c !== 9 && c !== 13) || c === 127) {
      const k = KNOWN[rel];
      if (k && k.byte === c && k.line === line) continue;
      bad.push(`${rel}:${line}: control byte 0x${c.toString(16).padStart(2, '0')}`);
    }
  }
}

if (bad.length) {
  console.error(`FAIL build-scripts-control-bytes: ${bad.length} control byte(s) in build scripts`);
  for (const b of bad) console.error('  ' + b);
  process.exit(1);
}
console.log(`PASS build-scripts-control-bytes: ${checked} build scripts, no stray control bytes` +
  ` (1 known BLOCKED: scripts/sim-date-modified.js:64, SEO freeze)`);
