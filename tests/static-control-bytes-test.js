#!/usr/bin/env node
/* CONTROL_BYTE_FIX_20261130: no shipped CSS or JS file may contain a control byte.
   A raw 0x01 in scripts/build_theme_light.py (it was meant to be the regex group "\1")
   was copied into 73 light-theme rules, which made the browser drop the declaration it
   sat in and the one before it. Tab, LF and CR are the only control bytes allowed.

   node tests/static-control-bytes-test.js            check every tracked .css/.js/.mjs/.cjs
   node tests/static-control-bytes-test.js <files...> check just these files */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
// Build tooling and tests are not served to visitors. The light sheet generator guards its
// own output (build_theme_light.py write() refuses a control byte).
const SKIP = /^(node_modules|tests|scripts|\.git|\.github)\//;
// Third-party bytes that are correct: ethers' EIP-191 prefix is "byte 0x19 + Ethereum Signed Message".
const ALLOW = { 'static/js/vendor/ethers.umd.min.js': [0x19] };

let files = process.argv.slice(2);
if (!files.length) {
  files = execFileSync('git', ['-C', ROOT, 'ls-files', '-z', '--', '*.css', '*.js', '*.mjs', '*.cjs'], { maxBuffer: 1 << 28 })
    .toString('utf8').split('\0').filter((f) => f && !SKIP.test(f));
}

const bad = [];
for (const rel of files) {
  const f = path.resolve(ROOT, rel);
  if (!fs.existsSync(f)) continue;
  const buf = fs.readFileSync(f);
  let n = 0, first = -1;
  for (let i = 0; i < buf.length; i++) {
    const c = buf[i];
    if (((c < 32 && c !== 9 && c !== 10 && c !== 13) || c === 127) && !(ALLOW[rel] || []).includes(c)) { n++; if (first < 0) first = i; }
  }
  if (n) {
    const line = buf.slice(0, first).toString('latin1').split('\n').length;
    bad.push(`${rel}: ${n} control byte(s), first 0x${buf[first].toString(16).padStart(2, '0')} at line ${line}`);
  }
}

if (bad.length) {
  console.error(`FAIL: control bytes in ${bad.length} shipped file(s)`);
  bad.forEach((b) => console.error('  ' + b));
  process.exit(1);
}
console.log(`PASS: ${files.length} shipped CSS/JS files, no control bytes`);
