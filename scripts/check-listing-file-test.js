'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { checkListing } = require('./check-listing-file');

const good = `# Bike — Listing & Pricing Analysis

## Pricing Recommendation
| Scenario | Recommended Price | Rationale |
|---|---|---|
| List price | **$65** | x |
| No bites in 7–10 days | **$55** | x |

---

## Facebook Marketplace Listing

**Title:** Strider 12 Sport – Red

**Price:** $65

**Body:**
> **Includes:**
> - Helmet
>
> Retails new for $129.99. Local pickup only — Phoenix, AZ 85016.

---

## eBay Listing

**Title (≤80 chars):** Strider 12 Sport Red

**Price:** $65

**Condition:** Used

**Condition Description:**
> Good.

**Description:**
> **Includes:**
> - Helmet
>
> Retails new for $129.99.

---

## Recommended Photos

| Order | File | Description |
|---|---|---|
| 1 | a.HEIC | hero |
`;
const expect = (from, to, re, photos) => assert.ok(checkListing(good.replace(from, to), photos).some((e) => re.test(e)), String(re));

test('a finished listing passes', () => assert.deepStrictEqual(checkListing(good, ['a.HEIC']), []));

test('finds unfinished values', () => {
  expect('Red\n', '{COLOR}\n', /unfinished value \{COLOR\}/);
  expect('Good.', '[NEEDS USER INPUT: wear]', /unfinished value/);
  expect('$129.99. Local', '. Local', /retail line/);
});

test('finds platform problems', () => {
  expect('Strider 12 Sport Red\n', `${'x'.repeat(81)}\n`, /eBay allows 80/);
  expect('**Condition:** Used', '**Condition:** Nice', /not an eBay condition/);
  expect('Phoenix, AZ 85016', 'nearby', /no pickup location/);
});

test('a listed price under the drop price is a problem, because the drop price is the next step down', () => {
  const at = (price) => checkListing(good.replaceAll('**Price:** $65', `**Price:** $${price}`), ['a.HEIC']);
  assert.match(at(50).join(), /drop price \$55 is above the listed price \$50/);
  assert.deepStrictEqual(at(55), []);
  const ebayOnly = good.replace(/## Facebook[\s\S]*?---\n/, '').replace('**Price:** $65', '**Price:** $50');
  assert.match(checkListing(ebayOnly, ['a.HEIC']).join(), /above the listed price \$50/);
  const typo = checkListing(good.replace('**$55**', '**$75**'), ['a.HEIC']);
  assert.deepStrictEqual(typo, ['drop price is higher than the list price'], 'a wrong table is not a question for the seller');
});

test('the final listing price matches the price that buyers see', () => {
  const withFinal = (price) => checkListing(good.replace('\n---\n', `\n**Final listing price: $${price}** · *8 comps*\n\n---\n`), ['a.HEIC']);
  assert.deepStrictEqual([withFinal('65'), withFinal('65.00')], [[], []]);
  for (const line of ['**Final listing price:** $80', '| **Final listing price** | **$80** |']) {
    assert.match(checkListing(good.replace('\n---\n', `\n${line}\n\n---\n`), ['a.HEIC']).join(), /is \$80/);
  }
  assert.match(withFinal('80').join(), /"Final listing price" is \$80, but the listed price is \$65/);
});

test('finds differences between platforms', () => {
  expect('$129.99. Local', '$99.99. Local', /retail price differs/);
  expect('> - Helmet\n', '> - Pump\n', /included items differs/);
});

test('finds price and photo mistakes', () => {
  expect('**$55**', '**$75**', /drop price/);
  expect('', '', /not in the photo folder/, ['b.jpg']);
});

test('checks the Facebook price', () => {
  const fb = '– Red\n\n**Price:** $65';
  expect(fb, '– Red\n\n**Price:** $650', /^price differs/);
  expect(fb, '– Red\n\n**Price:** $(empty)', /no price/);
  expect(fb, '– Red', /no price/);
});

test('finds template text with punctuation and doubled quote marks', () => {
  expect('Good.', '{Month D, YYYY}', /unfinished value/);
  expect('> Good.', '>> Good.', />>/);
});

test('accepts accented cities, code-formatted file names and links', () => {
  const ok = good.replace('Phoenix, AZ', 'Peñasco, AZ').replace('a.HEIC', '`a.HEIC`').replace('hero', '[Confirmed MSRP](https://example.com)');
  assert.deepStrictEqual(checkListing(ok, ['a.HEIC']), []);
});

test('a listing in another currency is checked the same way', () => {
  const german = good.replace('\n\n', '\n\n<!-- marketplace {"country":"DE","currency":"EUR"} -->\n\n').replace(/\$([\d.]+\d)/g, (_, n) => `${n.replace('.', ',')} €`).replace('Phoenix, AZ 85016', 'Beispielstadt');
  assert.deepStrictEqual(checkListing(german, ['a.HEIC']), []);
  assert.match(checkListing(german.replace('**55 €**', '**75 €**')).join(), /drop price is higher/);
  assert.match(checkListing(german.replace('**Price:** 65 €', '**Price:** 66 €')).join(), /price differs/);
  assert.match(checkListing(german.replace('new for 129,99 €', 'new for 99,99 €')).join(), /retail price differs/);
  assert.match(checkListing(german.replace(/Beispielstadt/, '')).join(), /no pickup location/);
  assert.match(checkListing(german.replace(/<!--.*-->/, '')).join(), /no price in USD/, 'without its data line, a file is from the US');
  assert.match(checkListing(german.replace('"DE"', 'DE')).join(), /damaged/);
});

test('a note after an amount does not switch off a check', () => {
  const final = (text) => checkListing(good.replace('\n---\n', `\n**Final listing price: ${text}**\n\n---\n`), ['a.HEIC']).join();
  assert.match(final('$999 (seller chose it)'), /is \$999, but the listed price is \$65/);
  assert.strictEqual(final('$65 (seller chose it)'), '');
  const sentence = checkListing(good.replace('\n---\n', '\nFinal listing price follows this, not the $64 below.\n\n**Final listing price: $999**\n\n---\n'), ['a.HEIC']).join();
  assert.match(sentence, /is \$999, but/, 'a sentence with these words is not the price line');
  assert.doesNotMatch(sentence, /cannot read/);
  assert.match(final('65 €'), /cannot read the amount "65 €"/);
  assert.match(checkListing(good.replace('**$55**', '**$500 (from the seller)**'), ['a.HEIC']).join(), /drop price is higher/);
});
