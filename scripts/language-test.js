'use strict';
process.env.TZ = 'America/Phoenix'; // a user in the US
const test = require('node:test');
const assert = require('node:assert');
const { languageOf, inEnglish, labelProblems } = require('./language');
const { checkListing } = require('./check-listing-file');
const { readListing } = require('./ebay-draft-csv');
const { readPrices } = require('./answer-offer');
const { fields } = require('./listing-fields');
const { regionOf, LISTING_DATA } = require('./regions');

/** A finished listing in another language, with the data line that listing-fields.js prints. */
function listing({ country, lang, location, labels: t, retail, includes, colon = ':', available, final }) {
  const data = fields({ Condition: 'Used (Good)', Quantity: '2' }, { region: regionOf({ country }), lang, location, msrp: '130', list: '70' });
  const line = data.LISTING_DATA.replace(/"labels":\{.*\}/, () => `"labels":${JSON.stringify(t)}}`);
  const price = data.FINAL_PRICE;
  const f = (k) => `**${t[k]}${colon}**`;
  return `# Strider\n\n${line}\n
| X | Y | Z |\n|---|---|---|\n| ${t['List price']} | **${price}** | x |\n| ${t['No bites in 7–10 days']} | **${price.replace('70', '60')}** | x |\n
**${t['Final listing price']}${colon} ${price}** · x\n\n---\n
## ${t['Facebook Marketplace Listing']}\n\n${f('Title')} Strider 12 Sport\n\n${f('Price')} ${price}\n
> ${available}\n> ${f('Includes')}\n> - ${includes}\n>\n> ${retail} ${location}\n\n---\n
## ${t['eBay Listing']}\n\n**${t.Title} (max. 80)${colon}** Strider 12 Sport\n\n${f('Price')} ${price}\n\n${f('Condition')} ${t.Used}\n
${f('Condition Description')}\n> OK\n\n${f('Description')}\n> ${available}\n> ${f('Includes')}\n> - ${includes}\n>\n> ${retail}\n\n---\n
## ${t['Recommended Photos']}\n\n1. x\n${final ?? ''}`;
}
const NAMES = ['Facebook Marketplace Listing', 'eBay Listing', 'Recommended Photos', 'Title', 'Price', 'Condition', 'Condition Description', 'Description', 'Includes', 'Final listing price', 'List price', 'No bites in 7–10 days', 'Used'];
const label = (...texts) => Object.fromEntries(NAMES.map((k, i) => [k, texts[i]]));

const GERMAN = {
  country: 'DE', location: '10115 Beispielstadt', retail: 'Neupreis: 130 €.', includes: 'Helm', available: '**2 Stück verfügbar**, Preis pro Stück.',
  labels: label('Facebook-Marketplace-Anzeige', 'eBay-Angebot', 'Empfohlene Fotos', 'Titel', 'Preis', 'Zustand', 'Zustandsbeschreibung', 'Beschreibung', 'Lieferumfang', 'Endgültiger Preis', 'Angebotspreis', 'Keine Anfragen nach 7–10 Tagen', 'Gebraucht'),
};
const FRENCH = {
  country: 'FR', location: '99999 Exempleville', retail: 'Prix neuf : 130 €.', includes: 'Casque', available: '**2 disponibles**', colon: '\u00a0:',
  labels: label('Annonce Facebook Marketplace', 'Annonce eBay', 'Photos recommandées', 'Titre', 'Prix', 'État', 'Description de l’état', 'Description', 'Inclus', 'Prix final', 'Prix demandé', 'Sans offre après 7 à 10 jours', 'Occasion'),
};
const JAPANESE = {
  country: 'JP', location: '例市', retail: '新品価格は¥130です。', includes: 'ヘルメット', available: '**在庫2点**', colon: '：',
  labels: label('Facebook Marketplace出品', 'eBay出品', 'おすすめ写真', 'タイトル', '価格', '状態', '状態の説明', '説明', '付属品', '最終価格', '出品価格', '7〜10日間反応なし', '中古'),
};
const errors = (l, from, to) => checkListing(from ? listing(l).replaceAll(from, to) : listing(l)).join('\n');

test('listings in other languages pass the check, and the other scripts read them', () => {
  for (const l of [GERMAN, FRENCH, JAPANESE, { ...GERMAN, country: 'US', lang: 'es', retail: '$130', location: 'Phoenix, AZ 85016' }]) {
    const md = listing(l);
    assert.deepStrictEqual(checkListing(md), [], l.country);
    const draft = readListing(md);
    assert.deepStrictEqual([draft.title, draft.price, draft.conditionId, draft.quantity], ['Strider 12 Sport', 70, 3000, 2]);
    assert.ok(draft.description.startsWith(`<p><b>${l.labels.Condition}:</b> OK`), 'eBay gets no English label');
    assert.match(draft.description, new RegExp(l.labels.Includes));
    assert.doesNotMatch(draft.description, /Includes|Condition:/);
    assert.deepStrictEqual(readPrices(md), { price: 70, floor: 60 });
  }
});

test('labels that do not fit the file are named', () => {
  assert.match(errors(GERMAN, '**Preis:**', '**Kosten:**'), /"Preis", the label for "Price" in the data line, is not in the file/);
  assert.match(errors(GERMAN, '"Lieferumfang"', '"…"'), /label "Includes" in the data line is not filled in/);
  assert.match(errors(GERMAN, '"Price"', '"Cost"'), /label "Cost", which is not known/);
  assert.match(errors(GERMAN, 'Zustandsbeschreibung', 'Beschreibung'), /two labels in the data line have the same text "Beschreibung"/);
  assert.match(errors(GERMAN, /,"labels":\{.*?\}/g, ''), /no labels/);
  assert.match(errors({ ...GERMAN, final: '*Research conducted 1.1.2027*' }), /"Research conducted" is still in English/);
});

test('facts in translated sentences are checked by value', () => {
  assert.match(errors(GERMAN, 'Neupreis: 130 €', 'Neupreis: 139 €'), /Facebook block does not have the retail price as 130 €\neBay block does not/);
  assert.match(errors(GERMAN, '2 Stück', '12 Stück'), /does not say in bold that 2 are available/);
  assert.match(errors(GERMAN, '130 €. 10115 Beispielstadt', '130 €. Beispielstadt'), /pickup location as it is in the data line: "10115 Beispielstadt"/);
  assert.match(errors({ ...GERMAN, location: undefined }), /no location. Run listing-fields.js with --location/);
  assert.match(errors(GERMAN, '**Endgültiger Preis: 70 €**', '**Endgültiger Preis: 90 €**'), /is 90 €, but the listed price is 70 €/);
  assert.match(errors(GERMAN, 'Gebraucht\n', 'Fast neu\n'), /"Fast neu" is not an eBay condition/);
});

test('a missing label can not switch off a check', () => {
  for (const key of ['Price', 'Final listing price', 'List price', 'No bites in 7–10 days', 'Condition Description', 'Description', 'eBay Listing', 'Facebook Marketplace Listing', 'Recommended Photos']) {
    const { [key]: gone, ...labels } = GERMAN.labels;
    const md = listing(GERMAN).replace(/"labels":\{.*?\}/, () => `"labels":${JSON.stringify(labels)}`);
    assert.match(checkListing(md).join(), new RegExp(`no label for "${key}"`), key);
  }
  const [head, , , fb, ebay, photos] = listing(GERMAN).split('\n---\n').flatMap((p, i) => (i === 0 ? [p, '', ''] : [p]));
  assert.ok(ebay.includes('eBay-Angebot'));
  const { 'eBay Listing': a, Condition: b, 'Condition Description': c, Description: d, ...fbOnly } = GERMAN.labels;
  assert.deepStrictEqual(checkListing([head, fb, photos].join('\n---\n').replace(/"labels":\{.*?\}/, () => `"labels":${JSON.stringify(fbOnly)}`)), [], 'Facebook only');
});

test('parts of other amounts, other extras and hidden spaces', () => {
  for (const wrong of ['1130 €', '1.130 €', '1 130 €']) assert.match(errors(GERMAN, 'Neupreis: 130 €', `Neupreis: ${wrong}`), /retail price as 130 €/, wrong);
  assert.match(errors(GERMAN, '**2 Stück verfügbar**', '**5 Stück verfügbar**, 2 Räder'), /in bold that 2/);
  const md = listing(GERMAN);
  assert.match(checkListing(md.slice(0, md.lastIndexOf('- Helm')) + md.slice(md.lastIndexOf('- Helm')).replace('Helm', 'Pumpe')).join(), /included items differs/);
  assert.deepStrictEqual(checkListing(listing({ ...GERMAN, location: '80331 M\u0075\u0308nchen\u00a0Ost' })), []);
  assert.match(errors({ ...GERMAN, includes: 'Helm\n>\n> **Returns:** x' }), /still in English/);
});

test('correct facts next to other numbers pass, and only bold text counts', () => {
  assert.strictEqual(errors(GERMAN, 'Neupreis: 130 €', 'Neupreis 2024 130 €'), '');
  assert.strictEqual(errors({ ...GERMAN, country: 'US', lang: 'es', retail: 'Strider 12 $130 nuevo.' }), '');
  assert.match(errors(GERMAN, '**2 Stück verfügbar**', '**5 Stück verfügbar**, 2 Räder, **sofort**'), /in bold that 2/);
});

test('the language comes from --lang or the country', () => {
  const lang = (country, given) => { const l = languageOf({ country }, given); return `${l.lang}${l.unsure ? '?' : ''}`; };
  assert.deepStrictEqual(['US', 'GB', 'DE', 'BR', 'JP', 'TW', 'CA', 'CH', undefined].map((c) => lang(c)), ['en', 'en', 'de', 'pt', 'ja', 'zh-Hant', 'en?', 'en?', 'en']);
  assert.deepStrictEqual([lang('CH', 'FR'), lang('US', 'es'), lang('BR', 'pt-br')], ['fr', 'es', 'pt-BR']);
  for (const bad of ['german', 'xx', '', 'd e']) assert.throws(() => languageOf({ country: 'DE' }, bad), /is not known/, bad);
});

test('English files stay as they are', () => {
  const us = fields({ Make: 'A', Quantity: '2' }, { msrp: '9' });
  assert.strictEqual(us.LISTING_DATA, '<!-- marketplace {"country":"US","currency":"USD"} -->');
  assert.ok(!('LANGUAGE' in us));
  const md = `${us.LISTING_DATA}\n\n**Price:** $5\u00a0\n`;
  assert.strictEqual(inEnglish(md), md);
  assert.deepStrictEqual(labelProblems(md), []);
});

test('a place can not end the hidden line early', () => {
  const { LISTING_DATA: line } = fields({}, { region: regionOf({ country: 'DE' }), location: 'A --> B' });
  assert.strictEqual(JSON.parse(LISTING_DATA.exec(line)[1]).location, 'A --> B');
  assert.strictEqual(line.match(/-->/g).length, 1);
});
