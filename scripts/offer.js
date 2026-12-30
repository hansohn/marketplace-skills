#!/usr/bin/env node
/**
 * offer.js — what to offer for a used item, by formula (docs/adr/0015).
 *
 *   node offer.js --asking 85 --fair 65 [--budget 80] [--repairs 10] [--travel 5]
 *   node offer.js --asking 85 --fair 65 --shipping 20 --typical-shipping 22   shipped item, 0 = free
 *   node offer.js --asking 85 --fair 65 --resale --profit 20 [--fees 9]       to sell again
 *   node offer.js --asking 85 --fair 65 --firm                                no offers accepted
 *   node offer.js --asking 85 --fair 65 --no-photos                           no photo shows the item
 *   node offer.js --asking 85 --fair 65 --offered 50 --counter 75             the seller answered
 *
 * Options: --country <code>, --currency <code>   the currency of the amounts. Default: from the time zone.
 *
 * --fair is the "drop" value of price.js: the median sale, adjusted for condition, without shipping.
 */

'use strict';

const { regionOf, describe, money, parseAmount, inSteps } = require('./regions');

const TARGET = 0.8; // of the asking price
const PAY_ASKING = 0.7; // of the maximum. Below this, haggling risks losing a good deal.
const TOO_LOW = 0.5; // of the asking price. A lower first offer rarely leads anywhere.

// The formulas are for dollars. For a currency such as yen, inSteps() scales the amounts.

/** Whole dollars, and steps of $5 for larger prices, never rounded up. */
const tidy = (x) => { const step = x >= 50 ? 5 : 1; return Math.floor(x / step + 1e-9) * step; };

/** The most to pay the seller, before shipping. */
function maximum({ fair, repairs = 0, travel = 0, shipping, typicalShipping = 0, budget = Infinity, resale = false, fees = 0, profit = 0 }) {
  // Buyers of the sold items normally paid shipping too, so only the excess counts against a shipped
  // item. A price with free shipping includes it. No shipping value means pickup. For resale, the
  // next buyer pays the next shipping, so all of it is a cost.
  const value = fair + (shipping !== undefined && !resale ? typicalShipping : 0);
  const worth = value - repairs - travel - (shipping ?? 0) - (resale ? fees + profit : 0);
  return Math.floor(Math.min(worth, budget - (shipping ?? 0)) + 1e-9);
}

function plan(opts) {
  const { asking, firm = false } = opts;
  const max = maximum(opts);
  if (max <= 0) return { verdict: 'skip', max, why: 'the costs are more than the item is worth, or more than the budget' };
  if (firm) {
    return asking <= max ? { verdict: 'pay asking', max, why: 'the price is fixed and within the maximum' }
      : { verdict: 'skip', max, why: 'the price is fixed and above the maximum' };
  }
  if (asking <= PAY_ASKING * max) return { verdict: 'pay asking', max, why: 'the asking price is far below the maximum' };
  const target = Math.min(max, TARGET * asking);
  const opening = 2 * target - asking; // so that meeting in the middle lands on the target
  if (opening < TOO_LOW * asking) {
    return { verdict: 'skip', max, why: 'the asking price is too far above the maximum', worthAnOfferAt: Math.floor(max / ((1 + TOO_LOW) / 2)) };
  }
  const rounded = tidy(opening) < TOO_LOW * asking ? Math.ceil(opening - 1e-9) : tidy(opening);
  if (rounded >= Math.floor(target + 1e-9)) return { verdict: 'pay asking', max, why: 'the price is too small to negotiate' };
  return { verdict: 'offer', max, target: Math.floor(target + 1e-9), opening: rounded, why: 'there is room to negotiate' };
}

/** The next move after the seller answers an offer with a price. */
function respond(opts) {
  const { offered, counter } = opts;
  const max = maximum(opts);
  const target = Math.min(max, Math.floor(TARGET * opts.asking));
  if (offered > max) return { verdict: 'stop', max, why: 'your last offer is already above the maximum' };
  if (counter <= Math.max(target, offered, PAY_ASKING * max)) return { verdict: 'accept', max, why: 'the counteroffer is a good price' };
  const next = Math.min(max, Math.round((offered + counter) / 2));
  if (counter <= max && counter - next <= Math.max(2, 0.05 * counter)) return { verdict: 'accept', max, why: 'the remaining gap is small, and it is within the maximum' };
  if (next <= offered) return { verdict: 'stop', max, why: 'your last offer was already the maximum' };
  return { verdict: 'offer', max, next, final: next === max, why: next === max ? 'this is the maximum, so make it the last offer' : 'this is halfway between you' };
}

/** Without a photo of the item, a good price is a reason to ask, not to commit. */
function decide(opts) {
  const r = opts.counter === undefined ? plan(opts) : respond(opts);
  if (!opts.noPhotos || ['skip', 'stop'].includes(r.verdict)) return r;
  return { ...r, verdict: 'ask first', then: r.verdict, why: `no photo shows the item. Ask for photos and give no price yet. If they match the listing: ${r.verdict}, because ${r.why}` };
}

// ─── CLI ─────────────────────────────────────────────────────────────────────────

const VALUES = { '--asking': 'asking', '--fair': 'fair', '--budget': 'budget', '--repairs': 'repairs', '--travel': 'travel', '--shipping': 'shipping', '--typical-shipping': 'typicalShipping', '--fees': 'fees', '--profit': 'profit', '--offered': 'offered', '--counter': 'counter' };
const AMOUNTS = Object.values(VALUES);
const REGION = { '--country': 'country', '--currency': 'currency' };
const SWITCHES = { '--resale': 'resale', '--firm': 'firm', '--no-photos': 'noPhotos' };

function parseArgs(argv) {
  const opts = {};
  const given = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (SWITCHES[a]) { opts[SWITCHES[a]] = true; continue; }
    if (!VALUES[a] && !REGION[a]) throw new Error(`unknown option ${a}`);
    if (argv[i + 1] === undefined || argv[i + 1].startsWith('-')) throw new Error(`${a} needs ${REGION[a] ? 'a code, for example GB or GBP' : `an amount, for example ${a} 40`}`);
    given[a] = argv[++i];
  }
  const region = regionOf({ country: given['--country'], currency: given['--currency'] });
  for (const [a, text] of Object.entries(given)) {
    if (VALUES[a]) try { opts[VALUES[a]] = parseAmount(text, region); } catch (err) { throw new Error(`${a} needs an amount, for example ${a} 40. ${err.message}`); }
  }
  if (!(opts.asking > 0) || !(opts.fair > 0)) throw new Error('--asking and --fair are needed, and must be above 0');
  if (opts.resale && opts.profit === undefined) throw new Error('--resale needs --profit, the least you want to make');
  if (!opts.resale && (opts.profit !== undefined || opts.fees !== undefined)) throw new Error('--profit and --fees need --resale');
  if ((opts.counter === undefined) !== (opts.offered === undefined)) throw new Error('--offered and --counter go together');
  return { ...opts, region };
}

function main() {
  const { region, ...opts } = parseArgs(process.argv.slice(2));
  const r = inSteps(decide, opts, AMOUNTS, region);
  const m = (n) => money(n, region);
  console.log(describe(region));
  console.log(`Verdict: ${r.verdict.toUpperCase()} — ${r.why}`);
  if (r.opening) console.log(`Opening offer: ${m(r.opening)}\nTarget: ${m(r.target)}`);
  if ([r.verdict, r.then].includes('pay asking')) console.log(`Pay: ${m(opts.asking)}`);
  if (r.next) console.log(`Next offer: ${m(r.next)}${r.final ? ' (final)' : ''}`);
  if (r.max > 0) console.log(`Maximum: ${m(r.max)}${opts.shipping ? `, plus ${m(opts.shipping)} shipping` : ''}`);
  if (r.worthAnOfferAt) console.log(`Worth an offer if the price drops to about ${m(r.worthAnOfferAt)}`);
  console.log(`JSON: ${JSON.stringify(r)}`);
}

module.exports = { maximum, plan, respond, decide, parseArgs };

if (require.main === module) {
  try { main(); } catch (err) { console.error(`ERROR: ${err.message}`); process.exit(1); }
}
