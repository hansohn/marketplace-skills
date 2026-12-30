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

test('pages outside the US are saved as text, for that country', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'comps-'));
  try {
    assert.strictEqual(run(['Strider', '--file', '-', '--out', out, '--country', 'AT'], 'Verkauft 3. Dez 2026\nStrider\nEUR 60,00\n+EUR 5,90 Versand').status, 0);
    assert.ok(fs.existsSync(path.join(out, 'strider.at.txt')));
    assert.match(run(['Strider', '--file', '-', '--out', out, '--country', 'DE'], 'Fehler 404 - Seite nicht gefunden').stderr, /No sold listings/);
    assert.match(run(['Strider', '--copy', '--country', 'BR'], '').stderr, /no site for Brazil/);
    assert.match(soldUrl('a', 'ebay.at'), /^https:\/\/www\.ebay\.at\/sch/);
    assert.match(run(['Strider', '--radius', '50']).stderr, /not a distance/);
  } finally { fs.rmSync(out, { recursive: true }); }
});

test('asking prices are never described as sales', async () => {
  const { fetchAll } = require('./sold-comps');
  const { regionOf } = require('./regions');
  const { PROVIDERS } = require('./providers');
  const log = [];
  const item = { itemId: '1', title: 'A', price: 9, currency: 'USD', status: 'sold' };
  await fetchAll(['A'], { out: '/nonexistent', near: '1,1', region: regionOf({ country: 'BR' }), provider: PROVIDERS.compsniper, key: 'k', log: (l) => log.push(l), fetchFn: async () => new Response(JSON.stringify({ items: [item] })) });
  assert.match(log[0], /1 listings found: 1 not in BRL/);
  assert.doesNotMatch(log[0], /sales/);
  assert.doesNotMatch(run(['A', '--country', 'BR']).stderr, /--copy/, 'there is no page to copy');
});

test('without a covered eBay site, Facebook listings marked as sold give last asking prices', async () => {
  const { fetchAll, findSaved } = require('./sold-comps');
  const { regionOf } = require('./regions');
  const { PROVIDERS } = require('./providers');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'comps-'));
  const calls = [];
  const items = [300, 350, 400, 380, 0, 999].map((price, i) => ({ itemId: String(900 + i), title: `Strider ${i}`, price, currency: 'BRL', status: price === 999 ? 'available' : 'sold', listedAt: '2026-12-01T00:00:00Z', sellerName: 'Pat Q.' }));
  const io = { fetchFn: async (url) => { calls.push(new URL(url)); return new Response(JSON.stringify({ items }), { headers: { 'x-usage-remaining': '70' } }); } };
  const log = [];
  const go = (country, more) => fetchAll(['Strider'], { out, region: regionOf({ country }), provider: PROVIDERS.compsniper, key: 'k', log: (l) => log.push(l), ...io, ...more });
  try {
    assert.deepStrictEqual(await go('BR'), ['Strider']);
    assert.match(log.join(), /no site for Brazil[\s\S]*--near/);
    assert.strictEqual(calls.length, 0, 'no request is used, and no place is sent');
    assert.deepStrictEqual(await go('BR', { near: '-23.55,-46.63' }), []);
    const sent = Object.fromEntries(calls[0].searchParams);
    assert.deepStrictEqual(sent, { keyword: 'Strider', latitude: '-23.55', longitude: '-46.63', radiusKm: '100', status: 'sold', condition: 'used_like_new,used_good,used_fair' });
    const file = path.join(out, 'strider.br.json');
    const text = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(text, /999/, 'an open listing is not a sold one');
    assert.doesNotMatch(text, /Pat Q|-46\.63/, 'no seller and no place is saved');
    assert.strictEqual(findSaved('Strider', [out], 'BR').old, false);
    assert.match(run(['--show', file]).stdout, /LAST ASKING PRICE[\s\S]*id \| listed[\s\S]*R\$ ?300 \| Strider 0 \| https:\/\/www\.facebook\.com\/marketplace\/item\/900\//);
    const priced = spawnSync(process.execPath, [path.join(__dirname, 'price.js'), '--comps', file], { encoding: 'utf8' }).stdout;
    assert.match(priced, /Last asking prices[\s\S]*List price: +R\$ ?365[\s\S]*Confidence: LOW/);
    assert.doesNotMatch(priced, /Shipping:|TOO HIGH/);
    await go('US', { near: '33.45,-112.07' });
    assert.strictEqual(calls[1].pathname, '/v1/scrape', 'a covered country uses eBay');
    assert.strictEqual(calls[1].searchParams.get('latitude'), null, 'and the place is not sent');
  } finally { fs.rmSync(out, { recursive: true }); }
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
