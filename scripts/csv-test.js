'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { parseCsv, toCsv, parseRows } = require('./csv');

test('parseCsv handles quotes, commas, CRLF, BOM and blank rows', () => {
  const rows = parseCsv('\uFEFFMake,Notes\r\nStrider,"Seat, 12"" wheel\nsecond line"\r\n\r\nUPPAbaby,\r\n');
  assert.deepStrictEqual(rows, [
    { Make: 'Strider', Notes: 'Seat, 12" wheel\nsecond line' },
    { Make: 'UPPAbaby', Notes: '' },
  ]);
});

test('parseCsv returns nothing for empty text', () => assert.deepStrictEqual(parseCsv(''), []));

test('toCsv round-trips cells that need quoting', () => {
  const rows = [['a', 'b,c'], ['d"e', 'f\ng']];
  assert.deepStrictEqual(parseRows(toCsv(rows)), rows);
});

test('an inch mark inside a cell is text, and an unclosed quote is an error', () => {
  const { parseCsv: parse } = require('./csv');
  const rows = parse('Make,Model,Notes\nStrider,12" Balance Bike,ok\nThule,Chariot,"a, ""b"""\n');
  assert.strictEqual(rows.length, 2);
  assert.strictEqual(rows[0].Model, '12" Balance Bike');
  assert.strictEqual(rows[1].Notes, 'a, "b"');
  assert.throws(() => parse('A\n"open\n'), /no closing quote/);
});
