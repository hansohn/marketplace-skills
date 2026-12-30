'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { parseRows } = require('./csv');
const { readListing, quoteToHtml, templateColumns, draftRow, parseArgs, COLUMNS } = require('./ebay-draft-csv');

const FIXTURE = path.join(__dirname, 'fixtures', 'ebay-listing-sample.md');
const md = fs.readFileSync(FIXTURE, 'utf8');

test('reads the draft fields, preferring the block price', () => {
  const l = readListing(md);
  assert.strictEqual(l.price, 60);
  assert.strictEqual(l.quantity, 2);
  assert.strictEqual(l.conditionId, 3000);
  assert.match(l.title, /^Strider 12 Sport/);
  assert.match(l.description, /^<p><b>Condition:<\/b> Small puncture/);
  assert.match(l.description, /<ul><li>Steel frame<\/li><li>Flat-free tires<\/li><\/ul><p><b>Returns:/);
});

test('falls back to the final listing price', () => {
  assert.strictEqual(readListing(md.replace('**Price:** $60\n', '')).price, 65);
});

test('refuses unfinished or invalid listings', () => {
  const bad = (from, to, re) => assert.throws(() => readListing(md.replace(from, to)), re);
  bad('## eBay Listing', '## Other', /no "## eBay Listing"/);
  bad('Toddler No Pedal', 'x'.repeat(60), /eBay allows 80/);
  bad('**Condition:** Used', '**Condition:** Pretty good', /not an eBay condition/);
  bad('Steel frame', '{FEATURE_ONE}', /unfinished value/);
  bad('Steel frame', '[NEEDS USER INPUT: frame]', /unfinished value/);
});

test('the built-in template is for the US only, and a template of another site gives a note', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'draft-'));
  const [file, template, out] = ['L.md', 't.csv', 'o.csv'].map((f) => path.join(dir, f));
  const go = (...more) => spawnSync(process.execPath, [path.join(__dirname, 'ebay-draft-csv.js'), `${file}=177`, '--out', out, ...more], { encoding: 'utf8' });
  try {
    fs.writeFileSync(file, `<!-- marketplace {"country":"EC","currency":"USD"} -->\n${md}`);
    assert.match(go().stderr, /is for EC, but the built-in template is for the US/);
    fs.writeFileSync(file, `<!-- marketplace {"currency":"USD"} -->\n${md}`);
    assert.strictEqual(spawnSync(process.execPath, [path.join(__dirname, 'ebay-draft-csv.js'), `${file}=177`, '--out', path.join(dir, 'utc.csv')], { env: { ...process.env, TZ: 'UTC' } }).status, 0, 'only the currency is known');
    fs.writeFileSync(file, `<!-- marketplace {"country":"EC","currency":"USD"} -->\n${md}`);
    fs.writeFileSync(template, 'Action(SiteID=US|Country=US|Currency=USD),Title,Price,Category ID,Condition ID,Description,Quantity,Format\n');
    assert.match(go('--template', template).stdout, /NOTE: L\.md is for EC, but the template is for US[\s\S]*Wrote 1/);
    assert.throws(() => templateColumns('Action(SiteID=Germany),Titel,Preis\n'), /only the English column names/);
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('escapes HTML in descriptions', () => {
  assert.strictEqual(quoteToHtml('> a < b & c'), '<p>a &lt; b &amp; c</p>');
});

test('uses the column order of a downloaded template', () => {
  const { info, columns } = templateColumns('#INFO,v9\nAction(SiteID=US),Title,Start price,New field,Category ID,Condition ID,Description,Quantity,Format\n');
  assert.strictEqual(info.length, 1);
  const row = draftRow(columns, { sku: 's', categoryId: '1', photos: [], listing: readListing(md) });
  assert.deepStrictEqual([row[0], row[2], row[3]], ['Draft', '60.00', '']);
  assert.throws(() => templateColumns('a,b\n1,2'), /no "Action"/);
});

test('parseArgs validates categories and photo URLs', () => {
  assert.throws(() => parseArgs(['a.md']), /category id/);
  assert.throws(() => parseArgs(['a.md=1', '--photos', '/tmp/x.jpg']), /https/);
  assert.throws(() => parseArgs(['a.md=1', 'b.md=2', '--photos', 'https://x/y.jpg']), /one listing/);
});

test('CLI writes Draft rows only and never overwrites a file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'draft-'));
  const out = path.join(dir, 'd.csv');
  const run = () => spawnSync(process.execPath, [path.join(__dirname, 'ebay-draft-csv.js'), `${FIXTURE}=177`, '--out', out], { encoding: 'utf8' });
  try {
    assert.strictEqual(run().status, 0);
    const rows = parseRows(fs.readFileSync(out, 'utf8'));
    assert.deepStrictEqual(rows[1], COLUMNS);
    assert.deepStrictEqual(rows[2].slice(0, 3), ['Draft', 'ebay-listing-sample', '177']);
    assert.ok(rows.every((r) => r.length === COLUMNS.length));
    assert.match(run().stderr, /already exists/);
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('reads a listing with CRLF line endings the same way', () => {
  assert.deepStrictEqual(readListing(md.replace(/\n/g, '\r\n')), readListing(md));
});

test('refuses a description with lines outside the quote', () => {
  const broken = md.replace(/(\*\*Description:\*\*\s*\n>.*\n)/, '$1\n> **Known issues:**\n> - Cracked frame\n');
  assert.notStrictEqual(broken, md);
  assert.throws(() => readListing(broken), /must start with ">"/);
});

test('refuses a title that a spreadsheet would run as a formula', () => {
  assert.throws(() => readListing(md.replace(/(\*\*Title[^\n]*:\*\*) .*/, '$1 =HYPERLINK("http://x")')), /formula/);
});

test('refuses a template whose columns were renamed', () => {
  assert.throws(() => templateColumns('Action(SiteID=US),Item title,Category,Start price,Item description\n'), /no column named Title, Category ID/);
});

test('prices in another currency need the template of that eBay site', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'draft-'));
  const [file, template, out] = ['a.md', 't.csv', 'd.csv'].map((f) => path.join(dir, f));
  fs.writeFileSync(file, `<!-- marketplace {"country":"DE","currency":"EUR"} -->\n${md.replace('$60', '59,50 €')}`);
  const write = (currency) => fs.writeFileSync(template, `"Action(SiteID=Germany|Country=DE|Currency=${currency}|Version=1193)",Category ID,Title,Price,Quantity,Condition ID,Description,Format\n`);
  const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, 'ebay-draft-csv.js'), `${file}=177`, '--out', out, ...args], { encoding: 'utf8' });
  try {
    assert.match(run().stderr, /price in EUR, but the built-in template is for USD/);
    write('GBP');
    assert.match(run('--template', template).stderr, /template is for GBP/);
    write('EUR');
    assert.strictEqual(run('--template', template).status, 0);
    assert.strictEqual(parseRows(fs.readFileSync(out, 'utf8'))[1][3], '59.50');
  } finally { fs.rmSync(dir, { recursive: true }); }
});
