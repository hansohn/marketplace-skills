'use strict';

const { test } = require('node:test');
const assert   = require('node:assert');

const { findLocationLeaks, isScanned, ALLOWED } = require('./check-location-leaks.js');

test('flags a real City, ST ZIP', () => {
  const hits = findLocationLeaks('Local pickup only — Springfield, IL 62704. Cash or Venmo.');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].match, 'Springfield, IL 62704');
  assert.equal(hits[0].line, 1);
});

test('allows the documented placeholder', () => {
  assert.deepEqual(findLocationLeaks('Local pickup only — Phoenix, AZ 85016.'), []);
});

test('flags a multi-word city', () => {
  const hits = findLocationLeaks('shipping from San Francisco, CA 94103 today');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].match, 'San Francisco, CA 94103');
});

test('flags a ZIP+4', () => {
  const hits = findLocationLeaks('Austin, TX 78701-1234');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].match, 'Austin, TX 78701-1234');
});

test('reports correct line numbers across multiple lines', () => {
  const hits = findLocationLeaks('line one\nline two\nBoston, MA 02108\n');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].line, 3);
});

test('ignores bare numbers that are not locations', () => {
  // a 5-digit number, a model year, and a price — none are "City, ST ZIP"
  const text = 'Item 25000 is a 2020 model that retails for $129.99';
  assert.deepEqual(findLocationLeaks(text), []);
});

test('ignores ordinary comma text without a state+zip', () => {
  assert.deepEqual(findLocationLeaks('Newborn to Toddler, all carry positions'), []);
});

test('flags UK and Canadian postcodes, but no computers or sizes', () => {
  assert.deepEqual(findLocationLeaks('Abholung Leeds LS1 4DY, London, UK SW1A 1AA, Toronto, ON M5V 3L9').map((h) => h.match), ['LS1 4DY', 'SW1A 1AA', 'M5V 3L9']);
  assert.deepEqual(findLocationLeaks('MacBook M2 8GB, S21 5GB, A4 2 x 12, B2 3-in-1, T8 4FT, M18 5AH, X5 4WD, A1 2XL, GT3 2ND, 80331 München, USB3 4TB'), []);
});

test('respects a custom allow set', () => {
  const allowed = new Set(['Denver, CO 80202']);
  assert.deepEqual(findLocationLeaks('warehouse in Denver, CO 80202', allowed), []);
  assert.equal(findLocationLeaks('warehouse in Miami, FL 33101', allowed).length, 1);
});

test('the default ALLOWED contains exactly the documented placeholder', () => {
  assert.deepEqual([...ALLOWED], ['Phoenix, AZ 85016']);
});

test('scans the setup scripts of the evals, which hold sample listings', () => {
  assert.equal(isScanned('evals/answer-low-offer/setup.sh'), true);
  assert.equal(isScanned('scripts/check-location-leaks-test.js'), false);
  assert.equal(isScanned('photo.jpg'), false);
});
