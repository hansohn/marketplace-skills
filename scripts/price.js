#!/usr/bin/env node
/**
 * price.js — deterministic resale pricing from a set of sold-comp prices.
 *
 * The comps skill used to eyeball "range = min/max, average = mean, list = top or
 * midpoint." An LLM doing IQR by hand is error-prone, and the mean is dragged around
 * by one stray high sale. This computes the recommendation with plain, reproducible
 * math — no model in the number — mirroring the plugin's determinism stance (see
 * docs/adr/0002 and 0007) and its zero-dependency tooling stance (ADR 0004).
 *
 * Method (details in references/pricing-method.md):
 *   1. Remove outliers with Tukey fences (Q1 - 1.5·IQR, Q3 + 1.5·IQR).
 *   2. From the cleaned set report Q1 / median / Q3 / IQR (robust to skew).
 *   3. list = condition-adjusted 75th percentile (robust "upper cluster").
 *      drop = condition-adjusted median (quick-sell midpoint).
 *   4. confidence = tier from comp count + dispersion (IQR/median), capped when the
 *      comp set is heterogeneous (mixed variants).
 *
 * A new, unopened item is priced only from sales of new ones. With fewer than three, it gets no value.
 *
 * Prices are the eBay *sold item* prices (Pre-Owned only, apart from that), without shipping: a price that
 * included free shipping is lowered by the typical shipping charge (docs/adr/0014).
 *
 * Zero dependencies. Pure functions are exported for unit testing; run directly to
 * price a comp set from CLI args or stdin.
 */

'use strict';

const { regionOf, savedRegion, describe, money, parseAmount } = require('./regions');
const { PARTS } = require('./sold-comps');

// Multiplicative condition adjustment applied to the list/drop percentiles. Baseline
// is "good used," which is what most sold comps are. Keys are lowercased; CSV and eBay
// condition strings both map here, and so do Facebook's ("Used - Good").
const CONDITION_FACTORS = {
  'new': 1.00, 'brand new': 1.00, // priced from sales of new items, so there is nothing to adjust
  'like new': 1.05, 'used (like new)': 1.05, 'used - like new': 1.05, 'open box': 1.05, 'new other': 1.05, 'new other (see details)': 1.05,
  'excellent': 1.05,
  'good': 1.00, 'used (good)': 1.00, 'used - good': 1.00, 'used': 1.00, 'pre-owned': 1.00,
  'fair': 0.88, 'acceptable': 0.88, 'used (fair)': 0.88, 'used - fair': 0.88,
  'for parts': 0.70, 'for parts or not working': 0.70, 'needs repair': 0.70, 'not working': 0.70,
};

const GRADES = ['New', 'Open Box', 'Used (Like New)', 'Used (Good)', 'Used (Fair)', 'For parts'];

const DEFAULT_LIST_PCT = 0.75; // robust "upper cluster" — the old skill's "top of range"
const DEFAULT_DROP_PCT = 0.50; // median — the quick-sell midpoint

// ─── Pure helpers (unit-testable) ──────────────────────────────────────────────

/** Parse to positive finite numbers, sorted ascending. */
function toSortedNums(arr) {
  return arr
    .map(Number)
    .filter((x) => Number.isFinite(x) && x > 0)
    .sort((a, b) => a - b);
}

/** Linear-interpolation quantile (type 7, same as most stats tools). `sorted` ascending. */
function quantile(sorted, p) {
  if (sorted.length === 0) return NaN;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (idx - lo) * (sorted[hi] - sorted[lo]);
}

/** Tukey-fence outlier removal at 1.5·IQR. `sorted` ascending. */
function tukeyFilter(sorted) {
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const cleaned = sorted.filter((x) => x >= lowerFence && x <= upperFence);
  const removed = sorted.filter((x) => x < lowerFence || x > upperFence);
  return { cleaned, removed, lowerFence, upperFence };
}

/** Mid-rank percentile (0–1) of `value` within `sorted`. */
function percentileRank(value, sorted) {
  if (sorted.length === 0) return NaN;
  let below = 0;
  let equal = 0;
  for (const x of sorted) {
    if (x < value) below++;
    else if (x === value) equal++;
  }
  return (below + equal / 2) / sorted.length;
}

const conditionKey = (condition) => String(condition ?? '').trim().toLowerCase();

/** Condition string → multiplicative factor (1.0 if unknown). */
const conditionFactor = (condition) => (Object.hasOwn(CONDITION_FACTORS, conditionKey(condition)) ? CONDITION_FACTORS[conditionKey(condition)] : 1.0);

const MIN_NEW_SALES = 3; // fewer sales than this do not show what a new item is worth

const isNew = (condition) => gradeOf(condition ?? '').grade === 'New';

/** Sales of unopened items. An open box item is not one. */
const newSales = (comps, excluded = []) => comps.filter((c) => c.group === 'new' && !c.priceUnknown && !excluded.includes(c.id) && gradeOf(c.condition).grade === 'New');

/** What to do for a new item without a value. The skills follow this text, so it is complete. */
const newItemNote = (n) => `NO VALUE FOR A NEW ITEM: ${n === undefined ? '' : `${n} sale(s) of a new one, and `}${MIN_NEW_SALES} ${n === undefined ? 'sales of new ones ' : ''}are needed. Used prices do not show it. `
  + 'Show these sales and the lowest current retail price, with links. Give no fair value, no offer amount and no list price. '
  + 'Buying: the retail price is the ceiling, and an asking price far under it needs no counteroffer. Selling: the seller sets the price. '
  + 'Exception: a collectible, limited or discontinued item can sell above its retail price, so name no ceiling for it.';

// The first match wins: "comme neuf" is a used item, and "Neuf : autre" is not a sealed one.
const GRADE_WORDS = [
  [PARTS, 'For parts'],
  [/fair|acceptable|akzeptabel|accettabile|aceptable/i, 'Used (Fair)'],
  [/\b(?:like|almost|nearly|practically|as)[- ]new|excellent|neuwertig|(?:wie|fast) neu|(?:comme|quasi|presque) neuf|(?:come|quasi) nuovo|(?:como|casi) nuevo/i, 'Used (Like New)'],
  [/^(?:brand )?new\b(?!.*\b(?:never|not)(?: been)? opened).*\bopened\b/i, 'Open Box'],
  [/open box|\b(?:new|neu|neuf|nuovo|nuevo)\b.*(?:other|without|defect|imperfect|sonstige|ohne|fehler|autre|sans|défaut|altro|senza|difett|otro|sin |defecto)/i, 'Open Box'],
  [/^\s*(?:brand[- ]|(?:factory )?sealed,? )?(?:new|neu|neuf|nuovo|nuevo)\b/i, 'New'], // only at the start: "Good, new battery" is not new
  [/good/i, 'Used (Good)'],
];

/** The grade in price.js for a stated condition. Most used items that state no grade are "good". */
function gradeOf(condition = '') {
  const [, grade] = GRADE_WORDS.find(([re]) => re.test(condition)) || [];
  return { grade: grade || 'Used (Good)', assumed: !grade };
}

/** A warning when a stated condition has no factor, else null. */
function conditionWarning(condition) {
  const key = conditionKey(condition);
  if (!key || Object.hasOwn(CONDITION_FACTORS, key) || isNew(condition)) return null;
  return `WARNING: the condition "${condition}" is not known, so it is priced as Used (Good). Use one of: ${GRADES.join(', ')}.`;
}

/** Confidence tier from cleaned-comp count + dispersion; heterogeneity caps at medium. */
function confidenceTier({ n, dispersion, heterogeneous }) {
  let tier;
  if (n >= 8 && dispersion <= 0.35) tier = 'high';
  else if (n >= 4 && dispersion <= 0.6) tier = 'medium';
  else tier = 'low';
  if (heterogeneous && tier === 'high') tier = 'medium';
  return tier;
}

const round2 = (x) => Math.round(x * 100) / 100;

/**
 * Full deterministic pricing from raw sold-comp prices.
 * @returns analysis object, or { error } if no usable prices.
 */
function analyze(rawPrices, opts = {}) {
  const {
    condition,
    heterogeneous = false,
    listPct = DEFAULT_LIST_PCT,
    dropPct = DEFAULT_DROP_PCT,
    step = 1,
  } = opts;
  const round = (x) => Math.round(x / step) * step;

  const sorted = toSortedNums(rawPrices);
  if (sorted.length === 0) return { error: 'no usable prices' };

  const { cleaned, removed, lowerFence, upperFence } = tukeyFilter(sorted);
  const set = cleaned.length ? cleaned : sorted; // never end up empty

  const q1 = quantile(set, 0.25);
  const median = quantile(set, 0.5);
  const q3 = quantile(set, 0.75);
  const iqr = q3 - q1;
  const cf = conditionFactor(condition);

  const list = round(quantile(set, listPct) * cf);
  const drop = round(quantile(set, dropPct) * cf);
  const dispersion = median > 0 ? iqr / median : Infinity;
  const confidence = confidenceTier({ n: set.length, dispersion, heterogeneous });

  return {
    n: sorted.length,
    cleanedN: set.length,
    removed,
    min: set[0],
    max: set[set.length - 1],
    q1: round2(q1),
    median: round2(median),
    q3: round2(q3),
    iqr: round2(iqr),
    conditionFactor: cf,
    listPct,
    dropPct,
    list,
    drop,
    dropByGrade: Object.fromEntries(GRADES.filter((g) => g !== 'New').map((g) => [g, round(quantile(set, dropPct) * conditionFactor(g))])),
    listPercentile: Math.round(percentileRank(list, set) * 100),
    confidence,
    dispersion: round2(dispersion),
    lowerFence: round2(lowerFence),
    upperFence: round2(upperFence),
  };
}

// ─── CLI ─────────────────────────────────────────────────────────────────────────

/**
 * Choose usable prices from a sold-comps.js file.
 * Only used items count. Rows whose real sale price eBay hides are left out, because
 * the price shown there is the asking price.
 */
function selectComps(comps, excluded = []) {
  const missing = excluded.filter((id) => !comps.some((c) => c.id === id));
  if (missing.length) throw new Error(`--exclude: no row ${missing.join(', ')}`);
  const skipped = { excluded: 0, 'not used': 0, 'sale price hidden': 0 };
  const kept = comps.filter((c) => {
    const why = excluded.includes(c.id) ? 'excluded'
      : c.group !== 'used' ? 'not used'
        : c.priceUnknown ? 'sale price hidden' : null;
    if (why) skipped[why]++;
    return !why;
  });
  return { kept, skipped };
}

const MIN_PAID_SHIPPING = 3; // fewer charges than this do not show what is typical

/**
 * Put every sale on one basis: the item without shipping. A "free shipping" price includes
 * the seller's shipping cost, so the typical charge from the other sales is taken off it.
 * When shipping is a large part of the price, that estimate is too rough, so nothing changes.
 * `mixed` means that too many prices can still include shipping.
 */
function removeShipping(comps) {
  const paid = toSortedNums(comps.map((c) => c.shipping));
  const free = comps.filter((c) => c.shipping === 0);
  const unknown = comps.filter((c) => c.shipping === undefined).length;
  const typical = paid.length >= MIN_PAID_SHIPPING ? round2(quantile(paid, 0.5)) : null;
  const correct = typical !== null && (!free.length || typical <= quantile(toSortedNums(free.map((c) => c.price)), 0.5) / 2);
  const tooLow = correct ? free.filter((c) => c.price <= typical) : [];
  const prices = comps.filter((c) => !tooLow.includes(c))
    .map((c) => (correct && c.shipping === 0 ? round2(c.price - typical) : c.price));
  const uncorrected = unknown + (correct ? 0 : free.length);
  return { prices, typical, corrected: correct ? free.length - tooLow.length : 0, tooLow: tooLow.length, uncorrected, mixed: uncorrected > comps.length / 4 };
}

function shippingNotes({ typical, corrected, tooLow, uncorrected, mixed }, region) {
  const notes = [];
  if (corrected) notes.push(`${corrected} free-shipping price(s) lowered by ${money(typical, region)}, the typical charge.`);
  if (tooLow) notes.push(`${tooLow} free-shipping sale(s) left out: the price is not above the typical charge of ${money(typical, region)}.`);
  if (uncorrected) notes.push(`${uncorrected} price(s) not corrected, because the shipping is free or not known.${mixed ? ' THE RESULT CAN INCLUDE SHIPPING AND BE TOO HIGH.' : ''}`);
  return notes.map((n) => `Shipping: ${n}`);
}

/** "74.99+0" is a sale with free shipping, "50+23" one with $23 shipping. */
function parseSale(text, region = savedRegion()) {
  let numbers;
  try {
    numbers = String(text).split('+').map((part) => parseAmount(part, region));
    if (numbers.length > 2) throw new Error();
  } catch (err) {
    throw new Error(`"${text}" is not a price${/: write/.test(err.message) ? ` (${err.message})` : ''}. Write 50, 50+23 (price+shipping) or 74.99+0 (free shipping), without spaces.`);
  }
  return numbers.length === 1 ? { price: numbers[0] } : { price: numbers[0], shipping: numbers[1] };
}

function parseIds(list) {
  const ids = String(list).split(',').map((s) => s.trim()).filter(Boolean).map(Number);
  if (ids.some((n) => !Number.isInteger(n))) throw new Error('--exclude takes row ids, for example 3,7,12');
  return ids;
}

function parseArgs(argv) {
  const opts = { prices: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--condition') opts.condition = argv[++i];
    else if (a === '--heterogeneous') opts.heterogeneous = true;
    else if (a === '--web') opts.web = true;
    else if (a === '--comps') opts.comps = argv[++i];
    else if (a === '--country') opts.country = argv[++i];
    else if (a === '--currency') opts.currency = argv[++i];
    else if (a === '--exclude') opts.exclude = parseIds(argv[++i]);
    else if (a === '--list-pct') opts.listPct = Number(argv[++i]);
    else if (a === '--drop-pct') opts.dropPct = Number(argv[++i]);
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else opts.prices.push(a);
  }
  if (opts.comps && opts.prices.length) throw new Error('give --comps or prices, not both');
  return opts;
}

function readStdin() {
  try {
    return require('fs').readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

/** The median sale of a new item, or null with too few sales. */
function valueOfNew(sales, step) {
  const { prices } = removeShipping(sales);
  return prices.length < MIN_NEW_SALES ? null : analyze(prices, { step }).drop;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  let sales, region, unopened = [];
  const wantsNew = isNew(opts.condition);
  if (opts.comps) {
    const { comps, country, currency, asking } = JSON.parse(require('fs').readFileSync(opts.comps, 'utf8'));
    region = savedRegion({ country, currency }); // the file knows it best
    if (asking) opts.asking = opts.web = true;
    const { kept, skipped } = selectComps(comps, opts.exclude);
    sales = kept;
    unopened = newSales(comps, opts.exclude);
    const why = Object.entries(skipped).filter(([, n]) => n).map(([k, n]) => `${n} ${asking ? k.replace('sale price hidden', 'price not usable') : k}`).join(', ');
    console.log(wantsNew ? `Using ${unopened.length} of ${comps.length} rows, only new items` : `Using ${kept.length} of ${comps.length} rows${why ? ` (left out: ${why})` : ''}`);
    if (kept.length === 0 && !wantsNew) throw new Error(`no used ${asking ? 'listings with a usable price' : 'comps with a known sale price'} are left`);
  } else if (opts.prices.length === 0) {
    // accept prices piped on stdin, with whitespace or a comma and a space between them
    opts.prices = readStdin().split(/,?\s+/).filter(Boolean);
    // 100,200 is a list for one person and an amount for another. Only a decimal comma is clear.
    const unclear = opts.prices.find((p) => p.includes(',') && !/^[^,]*,\d{1,2}\D*$/.test(p));
    if (unclear) throw new Error(`"${unclear}" can be a list or one amount. Put a space between piped prices, and leave out thousands marks`);
  }
  region ??= regionOf(opts);
  opts.step = region.step;
  sales ??= opts.prices.map((p) => parseSale(p, region)).filter((s) => s.price > 0);
  if (sales.length === 0 && !opts.comps) {
    console.error('usage: price.js [--condition "Used (Good)"] [--heterogeneous] [--web] [--list-pct 0.75] [--drop-pct 0.50] [--country GB] [--currency EUR] (--comps <file.json> [--exclude 3,7] | <price>[+<shipping>] ...)');
    process.exit(2);
  }

  const newValue = valueOfNew(unopened, region.step);
  let usedByGrade = {};
  if (wantsNew) {
    // Prices without a file are those of new items. Web prices are no sales.
    if (opts.comps) usedByGrade = sales.length ? analyze(removeShipping(opts.asking ? sales.map((s) => ({ ...s, shipping: undefined })) : sales).prices, { step: region.step, dropPct: opts.asking ? 0.25 : undefined }).dropByGrade : {};
    else unopened = opts.web ? [] : sales;
    if (valueOfNew(unopened, region.step) === null) {
      console.log(describe(region));
      unopened.forEach((c) => console.log(`New item sold: ${c.id ? `row ${c.id}, ` : ''}${money(c.price, region)}${c.date ? `, ${c.date}` : ''}${c.url ? `, ${c.url}` : ''}`));
      const note = newItemNote(unopened.length);
      console.log(note);
      console.log(`JSON: ${JSON.stringify({ country: region.country, currency: region.currency, list: null, drop: null, dropByGrade: { New: null, ...usedByGrade }, noteIfNew: note })}`);
      return;
    }
    sales = unopened;
    console.log(`Priced from ${sales.length} sales of new items`);
  }

  // Web results, and Facebook listings marked as sold, are mostly asking prices, which run above sale prices, so aim lower.
  if (opts.web) { opts.listPct ??= 0.5; opts.dropPct ??= 0.25; }
  // Facebook prices are for pickup, so they have no shipping in them.
  const shipping = removeShipping(opts.asking ? sales.map((s) => ({ ...s, shipping: undefined })) : sales);
  if (opts.asking) Object.assign(shipping, { uncorrected: 0, mixed: false });
  console.log(describe(region));
  shippingNotes(shipping, region).forEach((n) => console.log(n));
  const r = analyze(shipping.prices, opts);
  if (shipping.mixed && r.confidence === 'high') r.confidence = 'medium';
  // Search-result prices have no reliable date, condition or sold status.
  if (opts.web && !r.error) r.confidence = 'low';
  if (r.error) {
    console.error(`ERROR: ${r.error}`);
    process.exit(1);
  }

  const outliers = r.removed.length ? `, ${r.removed.length} outlier(s) removed [${r.removed.join(', ')}]` : '';
  console.log(`${opts.asking ? 'Last asking prices of sold Facebook listings' : opts.web ? 'Web prices' : 'Sold comps'}: ${r.n} in${outliers ? '' : ' set'} → ${r.cleanedN} after Tukey filter${outliers}`);
  const m = (n) => money(n, region);
  console.log(`Cleaned range: ${m(r.min)} – ${m(r.max)}   Q1 ${m(r.q1)} · Median ${m(r.median)} · Q3 ${m(r.q3)}  (IQR ${m(r.iqr)})`);
  console.log(`Condition factor: ×${r.conditionFactor}`);
  const warning = conditionWarning(opts.condition);
  if (warning) console.log(warning);
  console.log('');
  console.log(`  List price:  ${m(r.list)}   (condition-adjusted P${Math.round(r.listPct * 100)}; sits at ~P${r.listPercentile} of comps)`);
  console.log(`  Drop price:  ${m(r.drop)}   (condition-adjusted P${Math.round(r.dropPct * 100)} — no bites in 7–10 days)`);
  if (shipping.typical !== null && !shipping.mixed) console.log(`  The buyer pays shipping or picks up. For free shipping on eBay, add about ${m(Math.round(shipping.typical / region.step) * region.step)} to the final price.`);
  console.log('');
  console.log(`Confidence: ${r.confidence.toUpperCase()}  (${r.cleanedN} comps, dispersion ${r.dispersion})`);
  console.log(`JSON: ${JSON.stringify({ country: region.country, currency: region.currency, list: r.list, drop: r.drop, median: r.median, q1: r.q1, q3: r.q3, conditionFactor: r.conditionFactor, dropByGrade: wantsNew ? { New: r.drop, ...usedByGrade } : { New: newValue, ...r.dropByGrade }, confidence: r.confidence, cleanedN: r.cleanedN, removed: r.removed, typicalShipping: shipping.typical, mayIncludeShipping: shipping.mixed, ...(!wantsNew && newValue === null && { noteIfNew: newItemNote(opts.comps ? unopened.length : undefined) }) })}`);
}

module.exports = { gradeOf, newSales, toSortedNums, quantile, tukeyFilter, percentileRank, conditionFactor, conditionWarning, confidenceTier, analyze, selectComps, removeShipping, parseSale, CONDITION_FACTORS };

if (require.main === module) {
  try {
    main();
  } catch (err) {
    console.error(`\nERROR: price.js failed unexpectedly: ${err.message}`);
    process.exit(1);
  }
}
