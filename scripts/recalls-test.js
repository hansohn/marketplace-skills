'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { spellings, rank, search, format } = require('./recalls');

const recall = (id, title, o) => ({ RecallID: id, Title: title, RecallDate: '2022-09-01T00:00:00', Description: '', URL: `https://www.cpsc.gov/${id}`, Products: [], Remedies: [{ Name: 'Contact the maker.' }], ...o });

test('puts recalls of the same product first, and ignores the brand as a match', () => {
  const list = [recall(1, 'Acme Recalls High Chairs'), recall(2, 'Acme Recalls Strollers'), recall(3, 'Acme Recalls Ridge Strollers'), recall(2, 'Acme Recalls Strollers')];
  const { likely, others } = rank(list, 'Acme', 'Acme Ridge stroller');
  assert.deepStrictEqual([likely.map((r) => r.RecallID), others.map((r) => r.RecallID)], [[3, 2], [1]]);
});

test('finds the product in the description and product names', () => {
  const list = [recall(1, 'Acme Recall', { Description: 'folding stroller' }), recall(2, 'Acme Recall', { Products: [{ Name: 'Jogging Strollers' }] })];
  assert.strictEqual(rank(list, 'Acme', 'stroller').likely.length, 2);
});

test('an empty result never says that the item is safe', () => {
  const text = format(rank([], 'Acme', 'bike'), 'Acme', 'bike');
  assert.match(text, /None found in the US data.*not proof/);
});

test('searches titles and descriptions, and fails on a bad reply', async () => {
  const fields = [];
  const ok = async (url) => { fields.push([...new URL(url).searchParams.entries()][1].join('=')); return { ok: true, json: async () => [recall(1, 'a')] }; };
  assert.strictEqual((await search('Acme', 'bike', { fetchFn: ok })).length, 4);
  assert.deepStrictEqual(fields, ['RecallTitle=Acme', 'RecallDescription=Acme', 'RecallTitle=bike', 'RecallDescription=bike']);
  await assert.rejects(search('Acme', 'x', { fetchFn: async () => ({ ok: false, status: 500 }) }), /500/);
  await assert.rejects(search('Acme', 'x', { fetchFn: async () => ({ ok: true, json: async () => ({}) }) }), /unexpected/);
});

test('a different spelling of the brand still finds the recall', () => {
  for (const brand of ['Fisher Price', 'Fisher-Price', 'FisherPrice']) {
    assert.ok(spellings(brand).includes('Fisher-Price'), brand);
    assert.strictEqual(rank([recall(1, 'Fisher-Price Recalls Rock n Play Sleepers')], brand, 'Rock n Play').likely.length, 1, brand);
  }
  const { likely, elsewhere } = rank([recall(1, 'Kids II Recalls Rocking Sleepers'), recall(2, 'Kids II Recalls Toys')], 'Kids2', 'rocking sleeper');
  assert.deepStrictEqual([likely.length, elsewhere.map((r) => r.RecallID)], [0, [1]]);
  assert.match(format({ likely, others: [], elsewhere }, 'Kids2', 'rocking sleeper'), /another name \(1\)/);
});

test('a car seat search points to NHTSA', () => {
  assert.match(format(rank([], 'Chicco', 'infant car seat'), 'Chicco', 'infant car seat'), /nhtsa\.gov/);
});

test('a brand matches whole words only', () => {
  const list = [recall(1, 'Stride Rite Recalls Toddler Bike Shoes'), recall(2, 'Striders Recalls Bike'), recall(3, 'STRIDER Recalls Balance Bike')];
  const { likely, others } = rank(list, 'Strider', 'balance bike');
  assert.deepStrictEqual([likely.map((r) => r.RecallID), others], [[3], []]);
});
