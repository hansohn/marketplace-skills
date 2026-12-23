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
 *
 * Prints labeled fields to copy into the listing as they are.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { parseCsv } = require('./csv');
const { slugify } = require('./sold-comps');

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
  [/used|pre-owned|like new|excellent|good|fair/, 'Used'],
];

const hasExtras = (notes) =>
  /\s\+\s|\+\w/.test(notes) || EXTRAS.some((p) => new RegExp(`\\b${p}\\b`, 'i').test(notes));

function ebayCondition(condition) {
  return EBAY_CONDITION.find(([re]) => re.test(condition.trim().toLowerCase()))?.[1] || '';
}

/** "129.99", "$1,299" → a number. Empty → null. Anything else throws. */
function money(value, label) {
  if (value === undefined || String(value).trim() === '') return null;
  const n = Number(String(value).replace(/[$,\s]/g, ''));
  if (!(n > 0)) throw new Error(`${label} "${value}" is not a price`);
  return n;
}
const usd = (n) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

function parseSpecifics(text) {
  return (text || '').split(';').map((p) => p.trim()).filter(Boolean).map((p) => {
    const at = p.indexOf(':');
    if (at < 1) throw new Error(`Specifics "${p}" is not "key: value"`);
    return [p.slice(0, at).trim(), p.slice(at + 1).trim()];
  });
}

function itemPrefix({ Make = '', Model = '' }) {
  return `${Make} ${Model}`.trim().replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function fields(item, { msrp, list } = {}) {
  const notes = item.Notes || '';
  const quantity = item.Quantity ? Number(item.Quantity) : 1;
  if (!Number.isInteger(quantity) || quantity < 1) throw new Error(`Quantity "${item.Quantity}" is not a whole number`);
  const retail = money(item.MSRP, 'MSRP') ?? money(msrp, '--msrp');
  const asking = money(item.Asking, 'Asking');
  const price = asking ?? money(list, '--list');

  const table = [
    ...['Year', 'Make', 'Model', 'Model Number', 'Color', 'Condition'].map((k) => [k, item[k]]),
    ...parseSpecifics(item.Specifics),
    ['Quantity', quantity > 1 ? `${quantity} available` : ''],
    ['Expiration', item.Expiration],
  ].filter(([, v]) => v);

  return {
    ITEM_TITLE: `${item.Make || ''} ${item.Model || ''}`.trim(),
    ITEM_PREFIX: itemPrefix(item),
    FINAL_PRICE: price === null ? '' : usd(price).slice(1),
    PRICE_SOURCE: price === null ? '' : asking !== null ? 'Asking column (overrides comps)' : 'comps',
    EXTRAS_IN_NOTES: hasExtras(notes) ? 'yes' : 'no',
    EBAY_CONDITION: ebayCondition(item.Condition || ''),
    RETAIL_CALLOUT: retail === null ? '' : `Retails new for ${usd(retail)}. `,
    RETAIL_CALLOUT_BLOCK: retail === null ? '' : `> Retails new for ${usd(retail)}.\n>\n`,
    AVAILABILITY_NOTE: quantity > 1 ? `> **${quantity} available** — price is per unit.\n>\n` : '',
    ITEM_DETAILS_TABLE: ['| Field | Value |', '|---|---|', ...table.map(([k, v]) => `| ${k} | ${v} |`)].join('\n'),
  };
}

function formatFields(f) {
  return Object.entries(f).map(([k, v]) => (v === '' ? `${k}: (empty)` : v.includes('\n') ? `${k}:\n${v.trimEnd()}` : `${k}: ${v}`)).join('\n');
}

function listRows(items, dir) {
  return items.map((item, i) => {
    const slug = slugify(`${item.Make || ''} ${item.Model || ''}`);
    const saved = ['json', 'txt'].map((e) => path.join('comps', `${slug}.${e}`))
      .flatMap((f) => [f, path.join(dir, f)]).filter((f) => fs.existsSync(f))
      .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]; // newest copy
    const photos = item.Photos ? path.resolve(dir, item.Photos) : 'default';
    return `${i + 1} | ${`${item.Make || ''} ${item.Model || ''}`.trim()} | ${item.Platforms || 'default'} | photos: ${photos} | comps: ${saved || 'none'}`;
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
    } else if (['--row', '--msrp', '--list'].includes(a)) opts[a.slice(2)] = value;
    else throw new Error(`unknown option ${a}`);
  }
  if (!opts.csv && !Object.keys(opts.set).length) throw new Error('give a CSV file or --set "Make=..." values');
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  let item = {};
  if (opts.csv) {
    const items = parseCsv(fs.readFileSync(opts.csv, 'utf8'));
    if (!opts.row) return console.log(listRows(items, path.dirname(opts.csv)));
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
