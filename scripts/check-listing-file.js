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
const { inEnglish, labelProblems, isEnglish, tidy } = require('./language');
const { listingRegion, listingValues, LISTING_DATA, money, parseAmount, leadingAmount } = require('./regions');

const FB_TITLE_MAX = 100;
const PRICE = /^\*\*Price:\*\* (.*\S)[ \t]*$/m;

const section = (md, heading) => md.match(new RegExp(`^## ${heading}\\s*\\n([\\s\\S]*?)(?=\\n## |$(?![\\s\\S]))`, 'm'))?.[1];

/** @returns {string[]} problems, empty when the listing is ready to post */
function checkListing(file, photoFiles) {
  const errors = [];
  const add = (cond, msg) => { if (cond) errors.push(msg); };
  let region;
  try { region = listingRegion(file); } catch (err) { return [err.message]; }
  const { lang, location: place, retail, quantity } = listingValues(file);
  const translated = !isEnglish(lang);
  errors.push(...labelProblems(file));
  const md = inEnglish(file, { quotes: true }).replace(LISTING_DATA, '');
  /** The amount in a text, or NaN. */
  const amountOf = (text) => { try { return parseAmount(text, region); } catch { return NaN; } };

  for (const [token] of md.matchAll(/\{[^{}\n]*\}|\(empty\)|\[(?:NEEDS USER INPUT|YOUR_|Confirm)[^\]]*\](?!\()/g)) errors.push(`unfinished value ${token}`);
  add(/Retails new for\s*\./.test(md), 'retail line has no price');

  add(/^>[ \t]*>/m.test(md), 'a line starts with ">>"; start the text after a bare ">" on a new line');

  const fb = section(md, 'Facebook Marketplace Listing');
  const ebay = section(md, 'eBay Listing');
  add(!fb && !ebay, 'no platform listing block');
  add(!section(md, 'Recommended Photos'), 'no "Recommended Photos" section');

  if (fb) {
    const title = fb.match(/^\*\*Title:\*\* (.+)$/m)?.[1];
    add(!title, 'Facebook block has no title');
    add(!(amountOf(fb.match(PRICE)?.[1]) > 0), `Facebook block has no price in ${region.currency}`);
    add(title && title.length > FB_TITLE_MAX, `Facebook title is ${title?.length} characters; keep it under ${FB_TITLE_MAX}`);
    // Each country writes an address in its own way.
    if (translated) {
      add(!place, 'the data line has no location. Run listing-fields.js with --location, and copy LISTING_DATA again');
      add(place && !fb.includes(tidy(place)), `Facebook block does not have the pickup location as it is in the data line: "${place}"`);
    }
    const location = translated ? /(?:)/ : region.country === 'US' ? /\p{Lu}[\p{L}.' -]*, [A-Z]{2} \d{5}/u : /Local pickup only — [\p{L}\d]/u;
    add(!location.test(fb), 'Facebook block has no pickup location');
  }
  if (ebay) {
    try { readListing(file, 'eBay block'); } catch (err) { errors.push(err.message); }
  }
  if (fb && ebay) {
    const same = (re, what) => add((fb.match(re)?.[1] || '') !== (ebay.match(re)?.[1] || ''), `${what} differs between Facebook and eBay`);
    same(PRICE, 'price');
    same(/Retails new for (.+?)\.(?=\s|$)/m, 'retail price');
    same(/> \*\*Includes:\*\*\n((?:> - .*\n)+)/, 'included items');
  }

  if (translated) {
    // The sentence is free, but the facts in it are not.
    for (const [name, block] of [['Facebook', fb], ['eBay', ebay]]) {
      if (!block) continue;
      // Not a part of another amount, such as 1130 €
      const amount = retail && money(retail, region).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      add(retail && !new RegExp(`(?<!\\d|\\d[.,'’]${/^\d{3}(?!\d)/.test(amount) ? '|(?<!\\d)\\d{1,3} ' : ''})${amount}(?!\\d|[.,]\\d)`).test(block), `${name} block does not have the retail price as ${retail && money(retail, region)}`);
      add(quantity > 1 && ![...block.matchAll(/\*\*([^*\n]+)\*\*/g)].some(([, bold]) => new RegExp(`(?<!\\d)${quantity}(?!\\d)`).test(bold)), `${name} block does not say in bold that ${quantity} are available`);
    }
  }

  /** An amount can have a note after it. One that can't be read is an error, not a skipped check. */
  const noted = (label, text) => {
    const n = text === undefined ? NaN : leadingAmount(text, region);
    add(/\d/.test(text ?? '') && Number.isNaN(n), `cannot read the amount "${text}" for "${label}" in ${region.currency}`);
    return n;
  };
  const amount = (label) => noted(label, md.match(new RegExp(`\\| ${label} \\| \\*\\*([^*\\n]+)`))?.[1]);
  const drop = amount('No bites in 7–10 days');
  const listed = amountOf((fb || ebay)?.match(PRICE)?.[1]);
  const final = noted('Final listing price', md.match(/Final listing price\s*[:*|][:*|\s]*([^*|·\n]+)/)?.[1]);
  if (final && listed && final !== listed) errors.push(`"Final listing price" is ${money(final, region)}, but the listed price is ${money(listed, region)}; both must be FINAL_PRICE from listing-fields.js`);
  if (drop > amount('List price')) errors.push('drop price is higher than the list price');
  else if (drop > listed) errors.push(`drop price ${money(drop, region)} is above the listed price ${money(listed, region)}; ask the seller for a lower drop price`);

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
    if (!LISTING_DATA.test(fs.readFileSync(file, 'utf8'))) console.log(`${path.basename(file)}: it doesn't name its currency, so it was read as a US listing in USD. For another country, add LISTING_DATA from listing-fields.js`);
    console.log(errors.length ? `${path.basename(file)}: FAILED\n${errors.map((e) => `  - ${e}`).join('\n')}` : `${path.basename(file)}: OK`);
  }
  if (failed) process.exit(1);
}

module.exports = { checkListing };

if (require.main === module) {
  try { main(); } catch (err) { console.error(`ERROR: ${err.message}`); process.exit(1); }
}
