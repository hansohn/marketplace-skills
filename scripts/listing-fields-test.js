'use strict';
process.env.TZ = 'America/Phoenix'; // a user in the US
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { spawnSync } = require('child_process');
const { fields, hasExtras, ebayCondition, parseSpecifics, parseArgs } = require('./listing-fields');
const { regionOf } = require('./regions');

const CSV = path.join(__dirname, '..', 'examples', 'selling', 'inventory.csv');
const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, 'listing-fields.js'), ...args], { encoding: 'utf8' });

test('extras phrases match whole words only', () => {
  for (const yes of ['Comes with a pump', 'bike + helmet', 'Original box']) assert.ok(hasExtras(yes), yes);
  for (const no of ['Puncture within the seat', 'Baggy fit', 'Small puncture in seat']) assert.ok(!hasExtras(no), no);
});

test('maps conditions to eBay values', () => {
  const map = { 'Used (Good)': 'Used', 'Used (Like New)': 'Used', Acceptable: 'Used', New: 'New', 'Open Box': 'New other (see details)', 'For parts': 'For parts or not working', 'New (other)': 'New other (see details)', 'Used, all parts included': 'Used', 'Never used': 'New', Odd: '' };
  for (const [from, to] of Object.entries(map)) assert.strictEqual(ebayCondition(from), to, from);
});

test('the CSV MSRP and Asking win over researched values', () => {
  const f = fields({ Make: 'A', Model: 'B', MSRP: '$1,299', Asking: '65' }, { msrp: '100', list: '80' });
  assert.strictEqual(f.RETAIL_CALLOUT, 'Retails new for $1299. ');
  assert.strictEqual(f.FINAL_PRICE, '$65');
  assert.match(f.PRICE_SOURCE, /Asking/);
});

test('researched values fill the gaps, and missing ones stay empty', () => {
  assert.strictEqual(fields({}, { msrp: '129.99', list: '65' }).RETAIL_CALLOUT_BLOCK, '> Retails new for $129.99.\n>\n');
  const f = fields({});
  assert.deepStrictEqual([f.RETAIL_CALLOUT, f.FINAL_PRICE, f.AVAILABILITY_NOTE], ['', '', '']);
});

test('details table adds specifics, quantity and expiration only when set', () => {
  const t = fields({ Make: 'A', Specifics: 'Wheel Size: 12 in; Ratio: 4:3', Quantity: '3', Expiration: '2030-01' }).ITEM_DETAILS_TABLE;
  assert.match(t, /\| Wheel Size \| 12 in \|\n\| Ratio \| 4:3 \|\n\| Quantity \| 3 available \|\n\| Expiration \| 2030-01 \|$/);
  assert.doesNotMatch(t, /Color/);
});

test('bad values are refused, not guessed', () => {
  assert.throws(() => fields({ Quantity: 'two' }), /whole number/);
  assert.throws(() => fields({ MSRP: 'about 100' }), /not a price/);
  assert.throws(() => parseSpecifics('Wheel Size 12'), /key: value/);
  assert.throws(() => parseArgs(['--set', 'Brand=X']), /--set takes/);
});

test('CLI lists rows and prints one row', () => {
  assert.match(run(CSV).stdout, /^1 \| Strider Sport Balance Bike \| fb \|.*comps: none/m);
  const r = run(CSV, '--row', '2', '--msrp', '969.99');
  assert.match(r.stdout, /ITEM_PREFIX: UPPAbaby-Vista-V2\n/);
  assert.match(r.stdout, /EXTRAS_IN_NOTES: yes/);
  assert.strictEqual(run(CSV, '--row', '9').status, 1);
});

test('photo paths start at the CSV folder, and the newest comps copy wins', () => {
  const fs = require('fs');
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'fields-'));
  try {
    fs.mkdirSync(path.join(dir, 'comps'));
    fs.writeFileSync(path.join(dir, 'items.csv'), 'Make,Model,Photos\nZz,Test,./Photos/Z/\n');
    const json = path.join(dir, 'comps', 'zz-test.json');
    fs.writeFileSync(json, '{}');
    fs.utimesSync(json, 1, 1);
    fs.writeFileSync(path.join(dir, 'comps', 'zz-test.txt'), 'x');
    const out = run(path.join(dir, 'items.csv')).stdout;
    assert.ok(out.includes(`photos: ${path.join(dir, 'Photos', 'Z')}`), out);
    assert.match(out, /zz-test\.txt/);
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('another currency is written as in its country, and named for the other scripts', () => {
  const f = fields({ Asking: '1.299,50', MSRP: '2000' }, { region: regionOf({ country: 'DE' }), lang: 'en' });
  assert.deepStrictEqual([f.FINAL_PRICE, f.RETAIL_CALLOUT, f.LISTING_DATA], ['1299,50 €', 'Retails new for 2000 €. ', '<!-- marketplace {"country":"DE","currency":"EUR"} -->']);
});

test('conditions and names in other languages', () => {
  const names = {
    Used: ['Gebraucht', 'Gebraucht - gut', 'Gebraucht (sehr gut)', 'wie neu', 'Usato', 'Bon état', "D'occasion, bon état", 'Como nuevo'],
    New: ['Neu', 'Neuf', 'Nuovo'], 'New other (see details)': ['Neu: Sonstige', 'Neuf (autre)'], 'Seller refurbished': ['Generalüberholt', 'Reconditionné'],
    'For parts or not working': ['Als Ersatzteil / defekt', 'Pour pièces détachées', 'Defekt'],
    '': ['fast neu', 'quasi neuf', 'casi nuevo', 'Guter Zustand, aber defekt', 'Buen estado, no funciona', 'Bon état, vendu pour pièces', 'Gebraucht, keine Defekte', '中古'],
  };
  for (const [to, all] of Object.entries(names)) for (const from of all) assert.strictEqual(ebayCondition(from, true), to, from);
  for (const english of ['Works, needs new battery', 'Almost new', 'Nearly new', 'Renewed', 'Missing parts', 'All parts included', 'Neu']) assert.strictEqual(ebayCondition(english), '', english);
  assert.match(fields({ Condition: '中古' }, { region: regionOf({ country: 'JP' }) }).EBAY_CONDITION, /not known. Run this again/);
  const f = (Make, Notes) => fields({ Make, Notes }, { region: regionOf({ country: 'DE' }) });
  assert.match(f('A').EBAY_CONDITION, /not known. Run this again/, 'the labels need it');
  assert.strictEqual(f('Gemütlich Stühle').ITEM_PREFIX, 'Gemütlich-Stühle');
  assert.strictEqual(fields({ Make: 'Björn', Model: 'X' }).ITEM_PREFIX, 'Bj-rn-X', 'US file names stay');
  assert.deepStrictEqual([f('A', 'mit Helm').EXTRAS_IN_NOTES, f('A').EXTRAS_IN_NOTES], ['decide from the notes', 'no'], 'the word list is English');
});
