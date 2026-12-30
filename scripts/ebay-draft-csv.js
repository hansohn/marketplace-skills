#!/usr/bin/env node
/**
 * ebay-draft-csv.js — turn listing files into a Seller Hub draft upload.
 *
 *   node ebay-draft-csv.js Strider-Listing.md=177 [Other-Listing.md=2984 ...]
 *
 * Each argument is <listing file>=<eBay category id>. Options:
 *   --out <file>       default ebay-drafts.csv
 *   --photos <url,..>  public https photo URLs (one listing only)
 *   --template <file>  the draft template downloaded from Seller Hub; its columns are used. Needed
 *                      outside the US, because its header names the eBay site and the currency
 *
 * Upload the file in Seller Hub > Reports > Uploads. Every row uses the "Draft" action,
 * so nothing goes live until the seller completes the draft.
 *
 * The default columns match eBay-draft-listings-template_US, version 0.0.2.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { parseRows, toCsv } = require('./csv');
const { listingRegion, listingValues, leadingAmount } = require('./regions');
const { inEnglish } = require('./language');

const ACTION = 'Action(SiteID=US|Country=US|Currency=USD|Version=1193|CC=UTF-8)';
const COLUMNS = [ACTION, 'Custom label (SKU)', 'Category ID', 'Title', 'UPC', 'Price', 'Quantity',
  'Item photo URL', 'Condition ID', 'Description', 'Format'];
const INFO = [['#INFO', 'Version=0.0.2', 'Template= eBay-draft-listings-template_US']];

const CONDITION_IDS = {
  'new': 1000,
  'new other (see details)': 1500,
  'manufacturer refurbished': 2000,
  'seller refurbished': 2500,
  'used': 3000,
  'for parts or not working': 7000,
};
const MAX_TITLE = 80;

const inline = (s) => s
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

/** Blockquoted Markdown from a listing block → the simple HTML eBay descriptions use. */
function quoteToHtml(quote) {
  const out = [];
  let list = false;
  for (const raw of quote.split('\n')) {
    const line = raw.replace(/^>\s?/, '').trim();
    const item = line.match(/^- (.*)/);
    if (item && !list) out.push('<ul>');
    if (!item && list) out.push('</ul>');
    list = Boolean(item);
    if (item) out.push(`<li>${inline(item[1])}</li>`);
    else if (line) out.push(`<p>${inline(line)}</p>`);
  }
  if (list) out.push('</ul>');
  return out.join('');
}

/** Read the fields a draft needs from a generated listing file. Throws on anything unfinished. */
function readListing(markdown, name = 'listing') {
  const fail = (why) => { throw new Error(`${name}: ${why}`); };
  markdown = markdown.replace(/\r\n?/g, '\n');
  const region = listingRegion(markdown);
  const { quantity, labels } = listingValues(markdown);
  // Only the labels: the description goes to eBay in the language of the listing.
  markdown = inEnglish(markdown);
  const section = markdown.match(/^## eBay Listing\s*\n([\s\S]*?)(?=\n## |\n---\s*\n|$(?![\s\S]))/m)?.[1];
  if (!section) fail('no "## eBay Listing" section. Generate the listing with --platforms=ebay.');
  const unfinished = section.match(/\{[A-Z_]+\}|\[(?:NEEDS USER INPUT|YOUR_)[^\]]*\]/);
  if (unfinished) fail(`unfinished value ${unfinished[0]}`);

  const field = (label) => section.match(new RegExp(`^\\*\\*${label}[^*\\n]*:\\*\\*[ \\t]*(.+)$`, 'm'))?.[1].trim();
  const quote = (label) => {
    const m = section.match(new RegExp(`^\\*\\*${label}:\\*\\*\\s*\\n((?:>.*(?:\\n|$))+)`, 'm'));
    if (!m) return undefined;
    // Text outside the quote would be lost, and it could be a known defect.
    const rest = section.slice(m.index + m[0].length).split(/^\*\*[^*\n]+:\*\*/m)[0].trim();
    if (rest) fail(`every line of "${label}" must start with ">". Check from "${rest.split('\n')[0]}"`);
    return m[1];
  };

  const title = field('Title') || fail('no title');
  if (title.length > MAX_TITLE) fail(`title is ${title.length} characters; eBay allows ${MAX_TITLE}`);
  if (/^[=+\-@]/.test(title)) fail(`title starts with "${title[0]}", which a spreadsheet reads as a formula`);
  const condition = field('Condition') || fail('no condition');
  const conditionId = CONDITION_IDS[condition.toLowerCase()] || fail(`"${condition}" is not an eBay condition`);
  const priceText = field('Price') || markdown.match(/\*\*Final listing price: ([^*\n]+)\*\*/)?.[1] || fail('no price');
  const price = leadingAmount(priceText, region);
  if (!(price > 0)) fail(`cannot read the price "${priceText}" in ${region.currency}`);
  const description = quote('Description') || fail('no description');
  const conditionNote = quote('Condition Description');

  return {
    title, conditionId, price, currency: region.currency, country: region.country,
    quantity: quantity ?? Number(description.match(/\*\*(\d+) available\*\*/)?.[1] || 1),
    // The draft template has no condition description column, so it leads the description.
    description: (conditionNote ? quoteToHtml(conditionNote.replace(/^>\s?/, `> **${labels?.Condition ?? 'Condition'}:** `)) : '') + quoteToHtml(description),
  };
}

function templateColumns(text) {
  const rows = parseRows(text);
  const at = rows.findIndex((r) => /^Action\b/.test(r[0].trim()));
  if (at === -1) throw new Error('the template has no "Action" header row');
  const columns = rows[at].map((c) => c.trim());
  const missing = ['Title', 'Category ID', 'Condition ID', 'Description', 'Quantity', 'Format'].filter((c) => !columns.includes(c));
  if (!columns.some((c) => c === 'Price' || c === 'Start price')) missing.push('Price');
  if (missing.length) throw new Error(`the template has no column named ${missing.join(', ')}. This script knows only the English column names. If Seller Hub can show English, download the template again in English`);
  return { info: rows.slice(0, at), columns, currency: /\bCurrency=([A-Z]{3})/.exec(columns[0])?.[1], country: /\bCountry=([A-Z]{2})/.exec(columns[0])?.[1] };
}

function draftRow(columns, { sku, categoryId, listing, photos }) {
  const values = {
    'Custom label (SKU)': sku, 'Category ID': categoryId, 'Title': listing.title,
    'Price': listing.price.toFixed(2), 'Start price': listing.price.toFixed(2),
    'Quantity': listing.quantity, 'Item photo URL': photos.join('|'),
    'Condition ID': listing.conditionId, 'Description': listing.description, 'Format': 'FixedPrice',
  };
  return columns.map((c) => (/^Action\b/.test(c) ? 'Draft' : values[c] ?? ''));
}

function parseArgs(argv) {
  const opts = { items: [], out: 'ebay-drafts.csv', photos: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (['--out', '--photos', '--template'].includes(a)) {
      const value = argv[++i];
      if (value === undefined) throw new Error(`${a} needs a value`);
      opts[a.slice(2)] = a === '--photos' ? value.split(',').map((s) => s.trim()) : value;
    } else {
      const m = a.match(/^(.+)=(\d+)$/);
      if (!m) throw new Error(`expected <listing.md>=<category id>, got "${a}"`);
      opts.items.push({ file: m[1], categoryId: m[2] });
    }
  }
  if (!opts.items.length) throw new Error('usage: ebay-draft-csv.js <listing.md>=<category id> ... [--out f.csv] [--photos url,url] [--template t.csv]');
  if (opts.photos.length && opts.items.length > 1) throw new Error('--photos works with one listing at a time');
  if (opts.photos.some((u) => !/^https:\/\//.test(u))) throw new Error('photos must be public https URLs');
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const { info, columns, currency, country } = opts.template ? templateColumns(fs.readFileSync(opts.template, 'utf8')) : { info: INFO, columns: COLUMNS, currency: 'USD', country: 'US' };
  const rows = opts.items.map(({ file, categoryId }) => {
    const listing = readListing(fs.readFileSync(file, 'utf8'), path.basename(file));
    if (listing.currency !== currency) throw new Error(`${path.basename(file)} has its price in ${listing.currency}, but the ${opts.template ? 'template' : 'built-in template'} is for ${currency ?? 'an unknown currency'}. Download the draft template from your own Seller Hub and add --template <file>`);
    // A few other countries use US dollars too.
    if (!opts.template && listing.country && listing.country !== 'US') throw new Error(`${path.basename(file)} is for ${listing.country}, but the built-in template is for the US. Download the draft template from your own Seller Hub and add --template <file>`);
    // The seller's own template can be for another site on purpose.
    if (country && listing.country && country !== listing.country) console.log(`NOTE: ${path.basename(file)} is for ${listing.country}, but the template is for ${country}. Check that this is right.`);
    return draftRow(columns, { categoryId, sku: path.basename(file).replace(/(-Listing)?\.md$/i, ''), listing, photos: opts.photos });
  });
  const pad = (r) => [...r, ...Array(Math.max(0, columns.length - r.length)).fill('')];
  // wx: never replace a file the seller may have edited.
  fs.writeFileSync(opts.out, toCsv([...info.map(pad), columns, ...rows]), { flag: 'wx' });
  console.log(`Wrote ${rows.length} draft(s) in ${currency} to ${opts.out}`);
}

module.exports = { readListing, quoteToHtml, templateColumns, draftRow, parseArgs, COLUMNS };

if (require.main === module) {
  try { main(); } catch (err) {
    console.error(`ERROR: ${err.code === 'EEXIST' ? `${err.path} already exists. Choose another --out name.` : err.message}`);
    process.exit(1);
  }
}
