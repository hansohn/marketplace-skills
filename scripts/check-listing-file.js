#!/usr/bin/env node
/**
 * check-listing-file.js — catch unfinished or inconsistent generated listings.
 *
 *   node check-listing-file.js <Item-Listing.md> [more.md] [--photos <dir>]
 *
 * --photos also checks that every recommended photo exists in that folder.
 * Exit code 1 when any file has an error.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { readListing } = require('./ebay-draft-csv');

const FB_TITLE_MAX = 100;
const PRICE = /^\*\*Price:\*\* \$(\d[\d,]*(?:\.\d+)?)\s*$/m;

const section = (md, heading) => md.match(new RegExp(`^## ${heading}\\s*\\n([\\s\\S]*?)(?=\\n## |$(?![\\s\\S]))`, 'm'))?.[1];

/** @returns {string[]} problems, empty when the listing is ready to post */
function checkListing(md, photoFiles) {
  const errors = [];
  const add = (cond, msg) => { if (cond) errors.push(msg); };

  for (const [token] of md.matchAll(/\{[^{}\n]*\}|\$?\(empty\)|\[(?:NEEDS USER INPUT|YOUR_|Confirm)[^\]]*\](?!\()/g)) errors.push(`unfinished value ${token}`);
  add(/Retails new for \$?\s*\./.test(md), 'retail line has no price');

  add(/^>[ \t]*>/m.test(md), 'a line starts with ">>"; start the text after a bare ">" on a new line');

  const fb = section(md, 'Facebook Marketplace Listing');
  const ebay = section(md, 'eBay Listing');
  add(!fb && !ebay, 'no platform listing block');
  add(!section(md, 'Recommended Photos'), 'no "Recommended Photos" section');

  if (fb) {
    const title = fb.match(/^\*\*Title:\*\* (.+)$/m)?.[1];
    add(!title, 'Facebook block has no title');
    add(!PRICE.test(fb), 'Facebook block has no price');
    add(title && title.length > FB_TITLE_MAX, `Facebook title is ${title?.length} characters; keep it under ${FB_TITLE_MAX}`);
    add(!/\p{Lu}[\p{L}.' -]*, [A-Z]{2} \d{5}/u.test(fb), 'Facebook block has no pickup location');
  }
  if (ebay) {
    try { readListing(md, 'eBay block'); } catch (err) { errors.push(err.message); }
  }
  if (fb && ebay) {
    const same = (re, what) => add((fb.match(re)?.[1] || '') !== (ebay.match(re)?.[1] || ''), `${what} differs between Facebook and eBay`);
    same(PRICE, 'price');
    same(/Retails new for (\$[\d,.]*\d)/, 'retail price');
    same(/> \*\*Includes:\*\*\n((?:> - .*\n)+)/, 'included items');
  }

  const amount = (label) => Number(md.match(new RegExp(`\\| ${label} \\| \\*\\*\\$([\\d,.]+)`))?.[1].replace(/,/g, ''));
  const drop = amount('No bites in 7–10 days');
  const listed = Number((fb || ebay)?.match(PRICE)?.[1].replace(/,/g, ''));
  const final = Number(md.match(/Final listing price[:*|\s]*\$(\d[\d,]*(?:\.\d+)?)/)?.[1].replace(/,/g, ''));
  add(final && listed && final !== listed, `"Final listing price" is $${final}, but the listed price is $${listed}; both must be FINAL_PRICE from listing-fields.js`);
  if (drop > amount('List price')) errors.push('drop price is higher than the list price');
  else add(drop > listed, `drop price $${drop} is above the listed price $${listed}; ask the seller for a lower drop price`);

  if (photoFiles) {
    for (const [, file] of (section(md, 'Recommended Photos') || '').matchAll(/^\| \d+ \| `?([^|`]+?)`? \|/gm)) {
      add(!photoFiles.includes(file), `photo "${file}" is not in the photo folder`);
    }
  }
  return [...new Set(errors)];
}

function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf('--photos');
  const photos = at === -1 ? null : fs.readdirSync(args.splice(at, 2)[1]);
  if (!args.length) throw new Error('usage: check-listing-file.js <Item-Listing.md> [more.md] [--photos <dir>]');
  let failed = false;
  for (const file of args) {
    const errors = checkListing(fs.readFileSync(file, 'utf8'), photos);
    failed ||= errors.length > 0;
    console.log(errors.length ? `${path.basename(file)}: FAILED\n${errors.map((e) => `  - ${e}`).join('\n')}` : `${path.basename(file)}: OK`);
  }
  if (failed) process.exit(1);
}

module.exports = { checkListing };

if (require.main === module) {
  try { main(); } catch (err) { console.error(`ERROR: ${err.message}`); process.exit(1); }
}
