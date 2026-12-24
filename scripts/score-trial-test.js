'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { score } = require('./score-trial.js');

const rows = (field, list) => list.map((o, i) => ({
  item: `item${i}`, tool: 'meta-ai', field, value: 'x', reference: '', right: 'y', factual_error: 'n', ...o,
}));

test('passes a field that is right on 4 of 5 items', () => {
  const [g] = score(rows('title', [{}, {}, {}, {}, { right: 'n' }]));
  assert.equal(g.pass, true);
  assert.equal(g.right, 4);
});

test('fails on 3 of 5, on any factual error, and on too few items', () => {
  assert.equal(score(rows('title', [{}, {}, {}, { right: 'n' }, { right: 'n' }]))[0].reason, 'right too rarely');
  assert.equal(score(rows('title', [{}, {}, {}, {}, { factual_error: 'y' }]))[0].reason, 'factual errors');
  assert.equal(score(rows('title', [{}, {}, {}, {}]))[0].reason, 'needs 5 items');
});

test('scores price by its distance from the sold median, not by the right column', () => {
  const p = (value, reference) => ({ value, reference, right: '' });
  const [g] = score(rows('price', [p('$110', '100'), p('90', '$100'), p('1,000', '1000'), p('111', '100'), p('50', '50')]));
  assert.equal(g.right, 4);
  assert.equal(g.pass, true);
});

test('counts an empty draft as wrong and rejects bad or duplicate rows', () => {
  assert.equal(score(rows('title', [{}, {}, {}, { value: '' }, { value: '' }]))[0].reason, 'right too rarely');
  assert.throws(() => score(rows('title', [{ right: 'maybe' }])), /row 2: right/);
  assert.throws(() => score(rows('price', [{ value: 'free' }])), /row 2: price/);
  assert.throws(() => score(rows('title', [{ item: 'a' }, { item: 'a' }])), /row 3: duplicate/);
});
