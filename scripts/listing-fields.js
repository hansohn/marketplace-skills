#!/usr/bin/env node
/**
 * listing-fields.js — compute the listing fields that must not be left to a model.
 *
 *   node listing-fields.js items.csv                       list the rows
 *   node listing-fields.js items.csv --row 2 [options]     fields for one row
 *   node listing-fields.js --set "Make=Strider" --set "Model=12 Sport" [options]
 *
 * Options: --msrp <n>  MSRP found by comps (the CSV MSRP column wins)
 *          --list <n>  list price from comps (the CSV Asking column wins)
 *          --country <code>, --currency <code>   the currency of all prices. Default: from the time zone
 *          --lang <code>  language of the listing. Default: from the country
 *          --location <place>  needed for a listing that is not in English, to check the text
 *
 * Prints labeled fields to copy into the listing as they are.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { parseCsv } = require('./csv');
const { findSaved, gradeOf } = require('./sold-comps');
const { languageOf, isEnglish, emptyLabels } = require('./language');
const { regionOf, savedRegion, needCountry, describe, money, parseAmount, listingData } = require('./regions');

const COLUMNS = ['Make', 'Model', 'Model Number', 'Color', 'Year', 'Condition', 'Notes', 'Specifics',
  'Photos', 'Quantity', 'MSRP', 'Asking', 'Platforms', 'Expiration'];

// Whole-word phrases that signal extras in the seller's notes.
const EXTRAS = ['includes', 'included', 'with', 'plus', 'bundle', 'bundled', 'set of', 'original box',
  'original packaging', 'accessories', 'adapter', 'tray', 'cover', 'manual', 'helmet', 'bag'];

const EBAY_CONDITION = [
  [/for parts|parts only|parts or not|not working|needs repair/, 'For parts or not working'],
  [/open box|new \(?other/, 'New other (see details)'],
  [/^(brand )?new\b|\bunused\b|never used/, 'New'],
  [/manufacturer refurbished/, 'Manufacturer refurbished'],
  [/refurbished/, 'Seller refurbished'],
  [/used|pre-owned|like new|excellent|good|fair|acceptable/, 'Used'],
];

const hasExtras = (notes) =>
  /\s\+\s|\+\w/.test(notes) || EXTRAS.some((p) => new RegExp(`\\b${p}\\b`, 'i').test(notes));

/**
 * Whole names only, in German, French, Italian and Spanish. "Fast neu" is not new, and
 * "guter Zustand, aber defekt" does not work, so anything else is for Claude or the user to decide.
 */
const GRADE = "wie neu|neuwertig|comme neuf|come nuovo|como nuevo|(?:sehr )?guter zustand|(?:sehr )?gut|akzeptabel|(?:très )?bon état|état correct|ottimo stato|buon[eo] (?:stato|condizioni)|accettabile|(?:muy )?buen estado|aceptable";
const FOREIGN_CONDITION = [
  [/^(als ersatzteil ?\/ ?defekt|defekt|pour pièces détachées(?: ou ne fonctionne pas)?|per parti di ricambio(?: o non funzionante)?|para (?:piezas|desguace)(?: o no funciona)?)$/, 'For parts or not working'],
  [/^(neu|neuf|nuovo|nuevo)[ :(]+(sonstige|autre|altro|otro)[^,;]*$/, 'New other (see details)'],
  [/^(neu|neuf|nuovo|nuevo)$/, 'New'],
  [/^(generalüberholt|reconditionné|ricondizionato|reacondicionado)$/, 'Seller refurbished'],
  [new RegExp(`^(?:(?:gebraucht|(?:d['’])?occasion|usato|usado|de segunda mano)(?:[ ,:(–-]+(?:${GRADE})\\)?)?|${GRADE})$`), 'Used'],
];

function ebayCondition(condition, translated = false) {
  const text = condition.normalize('NFC').trim().toLowerCase();
  return [...EBAY_CONDITION, ...(translated ? FOREIGN_CONDITION : [])].find(([re]) => re.test(text))?.[1] || '';
}

/** "129.99", "$1,299" → a number. Empty → null. Anything else throws. */
function price(value, label, region) {
  if (value === undefined || String(value).trim() === '') return null;
  let n;
  try { n = parseAmount(value, region); } catch (err) { throw new Error(`${label} ${err.message}`); }
  if (!(n > 0)) throw new Error(`${label} "${value}" is not a price`);
  return n;
}

function parseSpecifics(text) {
  return (text || '').split(';').map((p) => p.trim()).filter(Boolean).map((p) => {
    const at = p.indexOf(':');
    if (at < 1) throw new Error(`Specifics "${p}" is not "key: value"`);
    return [p.slice(0, at).trim(), p.slice(at + 1).trim()];
  });
}

function itemPrefix({ Make = '', Model = '' }, translated = false) {
  return `${Make} ${Model}`.trim().normalize('NFC').replace(translated ? /[^\p{L}\p{M}\p{N}]+/gu : /[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function fields(item, { msrp, list, region = savedRegion(), lang, location } = {}) {
  const notes = item.Notes || '';
  const quantity = item.Quantity ? Number(item.Quantity) : 1;
  if (!Number.isInteger(quantity) || quantity < 1) throw new Error(`Quantity "${item.Quantity}" is not a whole number`);
  const retail = price(item.MSRP, 'MSRP', region) ?? price(msrp, '--msrp', region);
  const asking = price(item.Asking, 'Asking', region);
  const final = asking ?? price(list, '--list', region);

  const language = languageOf(region, lang);
  const translated = !isEnglish(language.lang);
  const condition = ebayCondition(item.Condition || '', translated);

  const table = [
    ...['Year', 'Make', 'Model', 'Model Number', 'Color', 'Condition'].map((k) => [k, item[k]]),
    ...parseSpecifics(item.Specifics),
    ['Quantity', quantity > 1 ? `${quantity} available` : ''],
    ['Expiration', item.Expiration],
  ].filter(([, v]) => v);

  return {
    ...(language.unsure && { LANGUAGE: `not set, and people in ${region.name} sell in several. Take the one that the user writes in if it is one of them, else ask. Then run this again with --lang` }),
    ...(translated && { LANGUAGE: `${language.name}. Write the whole file in it, as in references/translation.md. Your report to the user is not part of the file: write it in the language of their request` }),
    ITEM_TITLE: `${item.Make || ''} ${item.Model || ''}`.trim(),
    ITEM_PREFIX: itemPrefix(item, translated),
    LISTING_DATA: listingData(region, translated ? {
      lang: language.lang, ...(location && { location }), ...(retail !== null && { retail }), ...(quantity > 1 && { quantity }), labels: emptyLabels(condition),
    } : {}),
    FINAL_PRICE: final === null ? '' : money(final, region),
    PRICE_SOURCE: final === null ? '' : asking !== null ? 'Asking column (overrides comps)' : 'comps',
    EXTRAS_IN_NOTES: hasExtras(notes) ? 'yes' : translated && notes ? 'decide from the notes' : 'no',
    EBAY_CONDITION: condition || (translated ? 'not known. Run this again with --set \'Condition=...\' and the one that fits: New, Open Box, Seller refurbished, Used (Good) or For parts. The labels then include it' : ''),
    RETAIL_CALLOUT: retail === null ? '' : `Retails new for ${money(retail, region)}. `,
    RETAIL_CALLOUT_BLOCK: retail === null ? '' : `> Retails new for ${money(retail, region)}.\n>\n`,
    AVAILABILITY_NOTE: quantity > 1 ? `> **${quantity} available** — price is per unit.\n>\n` : '',
    ITEM_DETAILS_TABLE: ['| Field | Value |', '|---|---|', ...table.map(([k, v]) => `| ${k} | ${v} |`)].join('\n'),
  };
}

function formatFields(f) {
  return Object.entries(f).map(([k, v]) => (v === '' ? `${k}: (empty)` : v.includes('\n') ? `${k}:\n${v.trimEnd()}` : `${k}: ${v}`)).join('\n');
}

function listRows(items, dir, country) {
  return items.map((item, i) => {
    const saved = findSaved(`${item.Make || ''} ${item.Model || ''}`, ['comps', path.join(dir, 'comps')], country, gradeOf(item.Condition).grade === 'New');
    const photos = item.Photos ? path.resolve(dir, item.Photos) : 'default';
    return `${i + 1} | ${`${item.Make || ''} ${item.Model || ''}`.trim()} | ${item.Platforms || 'default'} | photos: ${photos} | comps: ${saved ? `${saved.file}${saved.old ? ' (old)' : ''}` : 'none'}`;
  }).join('\n');
}

function parseArgs(argv) {
  const opts = { set: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { opts.csv = a; continue; }
    const value = argv[++i];
    if (value === undefined) throw new Error(`${a} needs a value`);
    if (a === '--set') {
      const at = value.indexOf('=');
      const key = value.slice(0, at).trim();
      if (!COLUMNS.includes(key)) throw new Error(`--set takes one of: ${COLUMNS.join(', ')}`);
      opts.set[key] = value.slice(at + 1).trim();
    } else if (['--row', '--msrp', '--list', '--country', '--currency', '--lang', '--location'].includes(a)) opts[a.slice(2)] = value;
    else throw new Error(`unknown option ${a}`);
  }
  if (!opts.csv && !Object.keys(opts.set).length) throw new Error('give a CSV file or --set "Make=..." values');
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  opts.region = regionOf(opts);
  console.log(describe(opts.region));
  let item = {};
  if (opts.csv) {
    const items = parseCsv(fs.readFileSync(opts.csv, 'utf8'));
    if (!opts.row) return console.log(listRows(items, path.dirname(opts.csv), needCountry(opts.region).country));
    item = items[Number(opts.row) - 1];
    if (!item) throw new Error(`row ${opts.row} does not exist; the file has ${items.length} item(s)`);
  }
  item = { ...item, ...opts.set };
  console.log(formatFields(fields(item, opts)));
  if (item.Notes) console.log(`NOTES: ${item.Notes}`);
}

module.exports = { fields, hasExtras, ebayCondition, itemPrefix, parseSpecifics, listRows, parseArgs };

if (require.main === module) {
  try { main(); } catch (err) { console.error(`ERROR: ${err.message}`); process.exit(1); }
}
