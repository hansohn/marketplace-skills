'use strict';
process.env.TZ = 'America/Phoenix'; // a user in the US
const test = require('node:test');
const assert = require('node:assert');
const { regionOf, savedRegion, describe, money, parseAmount, leadingAmount, ebayItem, CURRENCY, EBAY, STEP } = require('./regions');

const inZone = (TZ, fn) => { const old = process.env.TZ; process.env.TZ = TZ; try { return fn(); } finally { process.env.TZ = old; } };
const amounts = (country, texts) => texts.map((t) => { try { return parseAmount(t, regionOf({ country })); } catch { return 'error'; } });

test('the time zone gives the country, also with its other names', () => {
  const zones = { 'America/Phoenix': 'US', 'US/Pacific': 'US', 'Europe/London': 'GB', 'Europe/Berlin': 'DE', 'Europe/Busingen': 'DE', 'Europe/Vienna': 'AT', 'Europe/Zurich': 'CH', 'Europe/Oslo': 'NO',
    'America/Toronto': 'CA', 'Australia/Sydney': 'AU', 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Europe/Kyiv': 'UA', 'Asia/Ho_Chi_Minh': 'VN', 'America/Sao_Paulo': 'BR' };
  for (const [zone, country] of Object.entries(zones)) assert.strictEqual(inZone(zone, () => regionOf().country), country, zone);
  for (const zone of ['UTC', 'Etc/GMT+5']) assert.throws(() => inZone(zone, () => regionOf()), /Add --country/, zone);
});

test('each value can be overridden, and the output says when it was a guess', () => {
  assert.match(describe(regionOf()), /^Country: United States, USD, miles \(from the time zone/);
  assert.strictEqual(describe(regionOf({ country: 'de' })), 'Country: Germany, EUR, km');
  assert.strictEqual(regionOf({ country: 'uk' }).country, 'GB');
  assert.deepStrictEqual([regionOf({ country: 'CH', currency: 'eur' }).currency, regionOf({ country: 'CH' }).currency], ['EUR', 'CHF']);
  assert.strictEqual(inZone('UTC', () => money(5, regionOf({ currency: 'GBP' }))), '£5', 'a currency alone is enough to write an amount');
  assert.strictEqual(savedRegion().currency, 'USD');
  for (const bad of [{ country: 'Germany' }, { country: 'DD' }, { country: '' }, { country: 'US', currency: 'EURO' }, { currency: 'XXQ' }]) assert.throws(() => regionOf(bad), /is not known/);
});

test('amounts are written as in the country, and read back the same in every country', () => {
  const written = { US: '$12.50', GB: '£12.50', DE: '12,50 €', IE: '€12.50', CH: 'CHF 12.50', PL: '12,50 zł', JP: '¥13', ID: 'Rp 12,50', BR: 'R$ 12,50' };
  for (const [country, text] of Object.entries(written)) assert.strictEqual(money(12.5, regionOf({ country })), text);
  for (const country of Object.keys(CURRENCY)) {
    const r = regionOf({ country });
    for (const n of [5, 1299, 12345678]) assert.strictEqual(parseAmount(money(n, r), r), n, `${country} ${money(n, r)}`);
    assert.ok([12, 12.5, 13].includes(parseAmount(money(12.5, r), r)), `${country} ${money(12.5, r)}`);
  }
});

test('an amount that can be read in two ways is an error', () => {
  const texts = ['1299', '1,299', '1.299', '1.299,50', '1,299.50', '12.50', '12,50', '1 299', '$5', '5 €', 'GBP 5', 'cheap', '', '-5', '1+2'];
  assert.deepStrictEqual(amounts('US', texts), [1299, 1299, 'error', 1299.5, 1299.5, 12.5, 'error', 1299, 5, 'error', 'error', 'error', 'error', 'error', 'error']);
  assert.deepStrictEqual(amounts('DE', texts), [1299, 'error', 1299, 1299.5, 1299.5, 12.5, 12.5, 1299, 'error', 5, 'error', 'error', 'error', 'error', 'error']);
  assert.deepStrictEqual(amounts('IN', ['₹1,29,999', '1,299']), [129999, 1299]);
  assert.deepStrictEqual(amounts('KW', ['1.299']), [1.299], 'a dinar has three decimals');
});

test('a note after an amount is ignored, but not another currency', () => {
  const read = (text, country = 'US') => leadingAmount(text, regionOf({ country }));
  assert.deepStrictEqual(['$70 OBO', '$70 (or best offer)', '70', '65 €', '65 EUR', '€65', 'none', undefined].map((t) => read(t)), [70, 70, 70, NaN, NaN, NaN, NaN, NaN]);
  assert.deepStrictEqual(['$70 (was $90)', '$55 – $60', '$70 USD', '$64, firm', '$70 CAD', '65 €, VB'].map((t) => read(t)), [70, 55, 70, 64, NaN, NaN]);
  assert.deepStrictEqual(['70 € VB', '1 299,50 € (fest)', '$70'].map((t) => read(t, 'DE')), [70, 1299.5, NaN]);
});

test('the tables are complete', () => {
  const currencies = Intl.supportedValuesOf('currency');
  assert.ok(Object.keys(CURRENCY).length > 240);
  for (const c of [...Object.values(CURRENCY), ...Object.keys(STEP)]) assert.ok(currencies.includes(c), c);
  for (const c of Object.keys(EBAY)) assert.ok(CURRENCY[c], c);
});

test('only links to real eBay sites are read', () => {
  assert.deepStrictEqual(ebayItem('https://www.ebay.co.uk/itm/some-title/123?x=1'), { id: '123', site: 'ebay.co.uk', url: 'https://www.ebay.co.uk/itm/123' });
  for (const bad of ['https://ebay.evil/itm/1', 'https://www.ebay.com.evil.example/itm/1', 'http://www.ebay.com/itm/1', 'https://www.ebay.com/str/1', undefined]) assert.strictEqual(ebayItem(bad), null, bad);
});
