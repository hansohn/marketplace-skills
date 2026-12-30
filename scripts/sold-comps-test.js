'use strict';
process.env.TZ = 'America/Phoenix'; // a user in the US
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { parseSoldPage, readPage, conditionGroup, slugify, soldUrl, parseArgs } = require('./sold-comps');

const FIXTURE = path.join(__dirname, 'fixtures', 'sold-page.txt');
const SCRIPT = path.join(__dirname, 'sold-comps.js');
const page = fs.readFileSync(FIXTURE, 'utf8');
const comps = parseSoldPage(page);
// Without a key: the tests must never call the real API.
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/API_KEY$|^SOLD_PRICE_PROVIDER$/.test(k)));
const run = (args, input, extra) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', input, env: { ...env, XDG_CONFIG_HOME: path.join(os.tmpdir(), 'no-such-config'), ...extra } });

test('reads every sold row and stops at "Results matching fewer words"', () => {
  assert.strictEqual(comps.length, 9);
  assert.ok(!comps.some((c) => /Unrelated/.test(c.title)));
});

test('reads date, title, condition, price and shipping', () => {
  assert.deepStrictEqual(comps[5], {
    id: 6, date: 'Jul 17, 2026', title: 'Strider 12 Sport Balance Bike - Pink - Excellent Condition',
    condition: 'Pre-Owned', group: 'used', price: 50, shipping: 23.22,
  });
});

test('uses the sale price when a struck-through price follows it', () => {
  assert.strictEqual(comps[7].price, 73.94);
});

test('flags prices eBay does not reveal', () => {
  assert.strictEqual(comps[4].priceUnknown, 'best offer accepted');
  assert.strictEqual(comps[8].priceUnknown, 'price range');
});

test('strips hidden and "New Listing" text from titles', () => {
  assert.strictEqual(comps[8].title, 'Strider bike bundle, choose color');
});

test('recognizes security checks, Product Research and unrelated text', () => {
  assert.strictEqual(readPage('Pardon Our Interruption...').kind, 'blocked');
  assert.strictEqual(readPage('Product research\nAvg sold price\n$50.00\nTotal sold\n12').kind, 'research');
  assert.strictEqual(readPage('hello').kind, 'empty');
});

test('groups conditions', () => {
  assert.deepStrictEqual(['Pre-Owned', 'Brand New', 'New (Other)', 'Parts Only', ''].map(conditionGroup),
    ['used', 'new', 'new', 'parts', 'unknown']);
});

test('builds a sold-listings URL and a stable slug', () => {
  assert.strictEqual(slugify('Strider 12 Sport!'), 'strider-12-sport');
  assert.match(soldUrl('a & b'), /_nkw=a\+%26\+b&LH_Complete=1&LH_Sold=1/);
});

test('parseArgs rejects unknown options and missing values', () => {
  assert.throws(() => parseArgs(['x', '--nope']), /unknown option/);
  assert.throws(() => parseArgs(['x', '--file']), /needs a value/);
});

test('CLI saves JSON from a file or stdin, and research pages as text', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'comps-'));
  try {
    assert.strictEqual(run(['Strider 12 Sport', '--file', FIXTURE, '--out', out]).status, 0);
    const saved = JSON.parse(fs.readFileSync(path.join(out, 'strider-12-sport.json'), 'utf8'));
    assert.strictEqual(saved.comps.length, 9);
    assert.strictEqual(run(['Bike', '--file', '-', '--out', out], 'Avg sold price Total sold').status, 0);
    assert.ok(fs.existsSync(path.join(out, 'bike.txt')));
    const bad = run(['Bike2', '--file', '-', '--out', out], 'nothing here');
    assert.strictEqual(bad.status, 1);
    assert.match(bad.stderr, /No sold listings/);
  } finally { fs.rmSync(out, { recursive: true }); }
});

test('CLI never opens a browser unless asked with --copy in a terminal', () => {
  const r = run(['Strider'], '');
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /COMPSNIPER_API_KEY is not set[\s\S]*compsniper\.com[\s\S]*--copy/);
  assert.match(run(['Strider', '--copy'], '', { COMPSNIPER_API_KEY: 'k' }).stderr, /--copy needs a terminal/);
});

test('the script never requests a page itself', () => {
  assert.doesNotMatch(fs.readFileSync(SCRIPT, 'utf8'), /fetch\(|require\('(?:node:)?https?'\)|curl|wget/);
});

test('a dollar amount in the title is not the price, and a brand is not the condition', () => {
  const rows = parseSoldPage('Sold Jul 20, 2026\n$20 1950 Federal Reserve Note\nPre-Owned · Parts Unlimited\n$45.00\n');
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0].price, 45);
  assert.strictEqual(rows[0].group, 'used');
});

test('a CSV without Make and Model columns is an error', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sold-'));
  try {
    const file = path.join(dir, 'items.csv');
    fs.writeFileSync(file, 'make,model\na,b\n');
    const r = run([file]);
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /Make and Model/);
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('records free shipping, and --show prints it', () => {
  const { formatRows } = require('./sold-comps');
  assert.strictEqual(comps.filter((c) => c.shipping === 0).length, 4);
  assert.match(formatRows({ query: 'Bike', capturedAt: new Date().toISOString(), comps: [] }), /OLD FORMAT/);
  const text = formatRows({ format: 2, query: 'Bike', capturedAt: new Date(2026, 11, 23, 20).toISOString(), comps: [
    { id: 1, date: 'Dec 1, 2026', title: 'A', condition: 'Used', price: 50, shipping: 0, url: 'https://www.ebay.com/itm/123?nordt=true' },
    { id: 2, date: 'Dec 2, 2026', title: 'B', condition: 'Used', price: 40, shipping: 9.5 },
    { id: 3, date: 'Dec 3, 2026', title: 'C', condition: 'Used', price: 30, url: 'https://evil.example/itm/1' }] });
  assert.match(text, /saved Dec 23, 2026/);
  assert.doesNotMatch(text, /OLD FORMAT/);
  assert.match(text, /\$50 free shipping \| A \| https:\/\/www\.ebay\.com\/itm\/123\n/);
  assert.match(text, /\$40 \+ \$9\.50 shipping \| B \| no link/);
  assert.match(text, /C \| no link/);
});
