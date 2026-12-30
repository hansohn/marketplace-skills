#!/usr/bin/env node
/**
 * answer-offer.js — how a seller answers a buyer's offer, by formula (docs/adr/0017).
 *
 *   node answer-offer.js --price 70 --floor 55 --offer 40              the first offer
 *   node answer-offer.js --price 70 --floor 55 --offer 50 --countered 65   after your counteroffer
 *   node answer-offer.js --price 70 --floor 55 --offer 58 --final      the buyer won't go higher
 *   node answer-offer.js --listing Item-Listing.md --offer 40          price and floor from the file
 *
 * The currency comes from the listing file, else from --country <code> or --currency <code>, else from
 * the time zone.
 *
 * --floor is the lowest price that the seller accepts. With --listing it is the drop price, unless
 * --floor is given. offer.js is the same for a buyer.
 */

'use strict';

const fs = require('fs');
const { regionOf, listingRegion, describe, money, parseAmount, leadingAmount, inSteps } = require('./regions');
const { inEnglish } = require('./language');

const TOO_LOW = 0.5; // of the asking price, as in offer.js
const SMALL_GAP = 0.05; // of the listed price: not worth another message
const LAST_STEP = 0.1; // of the listed price: end the talk, instead of ever smaller steps

// The formulas are for dollars. For a currency such as yen, inSteps() scales the amounts.

/** Whole dollars, and steps of $5 for larger prices, never rounded down. */
const tidy = (x) => { const step = x >= 50 ? 5 : 1; return Math.ceil(x / step - 1e-9) * step; };

function answer({ price, floor, offer, countered, final = false }) {
  const ask = countered ?? price; // what the buyer can have now
  const near = LAST_STEP * price;
  const last = { verdict: 'counter', price: floor, last: true, why: 'this is your lowest price, so make it the last one' };
  if (offer > price + near) return { verdict: 'check', price, why: 'the offer is far above the listed price, which is a common scam sign' };
  if (offer >= ask) return { verdict: 'accept', price: ask, why: 'the buyer meets your price. Don\'t take more than it' };
  if (offer >= floor) {
    if (final) return { verdict: 'accept', price: offer, why: 'it is the last offer of the buyer, and not below your lowest price' };
    const small = countered === undefined ? SMALL_GAP * price : near; // don't haggle on after a counteroffer
    if (ask - offer <= Math.max(2, small)) return { verdict: 'accept', price: offer, why: 'the remaining gap is small' };
  } else {
    if (final) return ask > floor && floor - offer <= near ? last : { verdict: 'decline', price: ask, why: 'the last offer of the buyer is too far below your lowest price' };
    if (ask <= floor) return { verdict: 'hold', price: ask, why: 'you are already at your lowest price' };
    if (offer < TOO_LOW * price) return { verdict: 'hold', price: ask, why: 'the offer is under half of the listed price, so repeat your price and don\'t lower it' };
    if (countered !== undefined && ask - floor <= near) return last;
  }
  const canTake = offer >= floor;
  // Halfway to the buyer, but never more than halfway to the floor, so that one reply can't reveal it.
  const middle = Math.max((ask + offer) / 2, (ask + floor) / 2);
  const next = tidy(middle) < ask ? tidy(middle) : Math.ceil(middle - 1e-9);
  if (next >= ask) return canTake ? { verdict: 'accept', price: offer, why: 'the remaining gap is small' } : last; // cheap items: no whole dollar in between
  return { verdict: 'counter', price: next, canTake, why: 'there is room to meet the buyer' };
}

/** The listed price and the drop price of a generated listing file. */
function readPrices(md) {
  const region = listingRegion(md);
  md = inEnglish(md);
  const texts = [...md.matchAll(/^\*\*Price:\*\* (.*\d.*)$/gm)].map((m) => m[1]);
  const prices = [...new Set(texts.map((t) => leadingAmount(t, region)))];
  // Skipping it could hide that the file has two different prices.
  const unread = texts.find((t) => !(leadingAmount(t, region) > 0));
  if (unread) throw new Error(`cannot read the price "${unread}" in the listing file. Add --price with the one that the buyer saw`);
  if (prices.length > 1) throw new Error(`the listing file has different prices: ${prices.map((p) => money(p, region)).join(', ')}. Add --price with the one that the buyer saw`);
  const drop = leadingAmount(md.match(/^\| No bites in 7–10 days \| \*\*([^*\n]*\d[^*\n]*)\*\*/m)?.[1], region);
  return { price: prices[0], floor: drop > 0 ? drop : undefined };
}

// ─── CLI ─────────────────────────────────────────────────────────────────────────

const REGION = { '--country': 'country', '--currency': 'currency' };
const VALUES = { '--price': 'price', '--floor': 'floor', '--offer': 'offer', '--countered': 'countered' };

function parseArgs(argv) {
  const opts = {};
  const given = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--final') { opts.final = true; continue; }
    if (a === '--listing') {
      if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error('--listing needs a file');
      opts.listing = argv[++i];
      continue;
    }
    if (!VALUES[a] && !REGION[a]) throw new Error(`unknown option ${a}`);
    if (argv[i + 1] === undefined || argv[i + 1].startsWith('-')) throw new Error(`${a} needs ${REGION[a] ? 'a code, for example GB or GBP' : `an amount above 0, for example ${a} 40`}`);
    given[a] = argv[++i];
  }
  const region = opts.listing ? listingRegion(fs.readFileSync(opts.listing, 'utf8')) : regionOf({ country: given['--country'], currency: given['--currency'] });
  for (const [a, text] of Object.entries(given)) {
    if (!VALUES[a]) continue;
    let n = 0;
    try { n = parseAmount(text, region); } catch { /* reported below */ }
    if (!(n > 0)) throw new Error(`${a} needs an amount above 0, for example ${a} 40. "${text}" is none, or can be read in two ways`);
    opts[VALUES[a]] = n;
  }
  return { ...opts, region };
}

function check(opts, region = listingRegion('')) {
  const { price, floor, offer, countered } = opts;
  if (!price) throw new Error('no listed price. Add --price');
  if (!floor) throw new Error('no lowest price. Ask the seller, then add --floor');
  if (!offer) throw new Error('no offer. Add --offer');
  if (floor > price) throw new Error(`the lowest price ${money(floor, region)} is above the listed price ${money(price, region)}. Ask the seller for the lowest price, then add --floor`);
  if (countered > price) throw new Error('--countered is above the listed price');
  // The seller already offered this price, so it is the lowest one now.
  return countered < floor ? { ...opts, floor: countered, lowered: true } : opts;
}

function main() {
  const { listing, region, ...given } = parseArgs(process.argv.slice(2));
  const md = listing ? fs.readFileSync(listing, 'utf8') : '';
  const saved = readPrices(given.price ? inEnglish(md).replace(/^\*\*Price:.*$/gm, '') : md);
  const opts = check({ ...saved, ...given }, region);
  const r = inSteps(answer, opts, Object.values(VALUES), region);
  console.log(describe(region));
  console.log(`Verdict: ${r.verdict.toUpperCase()} — ${r.why}`);
  console.log(`${{ check: 'Listed price', accept: 'Sell for', counter: 'Counteroffer', hold: 'Your price stays', decline: 'Your price stays' }[r.verdict]}: ${money(r.price, region)}${r.last ? ' (last)' : ''}`);
  if (r.canTake) console.log(`If the buyer says no, you can still take ${money(opts.offer, region)}. It is not below your lowest price.`);
  console.log(`Lowest price, private: ${money(opts.floor, region)}${opts.lowered ? ' (the price that you already gave)' : listing && given.floor === undefined ? ' (the drop price in the listing file)' : ''}`);
  console.log(`JSON: ${JSON.stringify(r)}`);
}

module.exports = { answer, readPrices, parseArgs, check };

if (require.main === module) {
  try { main(); } catch (err) { console.error(`ERROR: ${err.message}`); process.exit(1); }
}
