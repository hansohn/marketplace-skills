#!/usr/bin/env node
/**
 * thumbs.js — make small JPEG copies of item photos for review.
 *
 *   node thumbs.js <photo dir> [filename prefix] [--limit 12]
 *
 * Reads JPG, PNG, HEIC and WebP in any letter case. Writes to a new temp folder and
 * leaves the originals alone. Prints one "<original name> <tab> <path to view>" line
 * for each photo. Without an image tool, the path is the original file.
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const IMAGE = /\.(jpe?g|png|heic|heif|webp)$/i;
const SIZE = 768; // enough to judge framing, light and wear

const TOOLS = [
  (src, out) => ['sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '70', '--resampleHeightWidthMax', String(SIZE), src, '--out', out]],
  (src, out) => ['magick', [src, '-auto-orient', '-resize', `${SIZE}x${SIZE}>`, '-quality', '70', out]],
  (src, out) => ['convert', [src, '-auto-orient', '-resize', `${SIZE}x${SIZE}>`, '-quality', '70', out]],
];

function findPhotos(dir, prefix = '') {
  return fs.readdirSync(dir)
    .filter((f) => IMAGE.test(f) && !f.startsWith('.') && f.toLowerCase().startsWith(prefix.toLowerCase()))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

function shrink(src, out) {
  for (const tool of TOOLS) {
    const [cmd, args] = tool(src, out);
    if (spawnSync(cmd, args, { stdio: 'ignore' }).status === 0 && fs.existsSync(out)) return out;
  }
  return src;
}

function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf('--limit');
  const limit = at === -1 ? 12 : Number(args.splice(at, 2)[1]);
  const [dir, prefix] = args;
  if (!dir || !(limit > 0)) throw new Error('usage: thumbs.js <photo dir> [filename prefix] [--limit 12]');
  if (!fs.existsSync(dir)) return console.log(`No photos: ${dir} does not exist`);

  const all = findPhotos(dir, prefix);
  if (!all.length) {
    const others = findPhotos(dir).length;
    return console.log(`No photos match${others ? `, but the folder has ${others} other photo(s)` : ''}`);
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'thumbs-'));
  const picked = all.slice(0, limit);
  picked.forEach((f, i) => console.log(`${f}\t${shrink(path.join(dir, f), path.join(tmp, `${String(i + 1).padStart(2, '0')}.jpg`))}`));
  console.log(`Showing ${picked.length} of ${all.length} photos`);
}

module.exports = { findPhotos };

if (require.main === module) {
  try { main(); } catch (err) { console.error(`ERROR: ${err.message}`); process.exit(1); }
}
