#!/usr/bin/env node
'use strict';

/**
 * score-trial.js — apply the decision rule in docs/trials/native-tools.md to a results CSV.
 *
 *   node scripts/score-trial.js <results.csv>
 */

const fs = require('fs');
const { parseCsv } = require('./csv.js');

const MIN_ITEMS = 5;
const MIN_RATE = 0.8;
const PRICE_TOLERANCE = 0.1;

const money = (s) => {
  const n = Number(s.replace(/[$,\s]/g, ''));
  return n > 0 ? n : null;
};

function flag(row, key, line) {
  const v = row[key].toLowerCase();
  if (v !== 'y' && v !== 'n') throw new Error(`row ${line}: ${key} must be y or n`);
  return v === 'y';
}

/** @returns {{tool,field,items,right,errors,pass,reason}[]} one entry per tool and field */
function score(rows) {
  const groups = new Map();
  const seen = new Set();
  rows.forEach((r, i) => {
    const line = i + 2; // the header is row 1
    for (const k of ['item', 'tool', 'field', 'value', 'reference', 'right', 'factual_error']) {
      if (r[k] === undefined) throw new Error(`missing column: ${k}`);
    }
    const id = JSON.stringify([r.item, r.tool, r.field]);
    if (seen.has(id)) throw new Error(`row ${line}: duplicate item, tool and field`);
    seen.add(id);
    let right;
    if (!r.value) right = false; // the tool drafted nothing for this field
    else if (r.field === 'price') {
      const got = money(r.value);
      const ref = money(r.reference);
      if (!got || !ref) throw new Error(`row ${line}: price needs a value and a reference above 0`);
      right = Math.abs(got - ref) <= ref * PRICE_TOLERANCE + 1e-9;
    } else right = flag(r, 'right', line);
    const key = JSON.stringify([r.tool, r.field]);
    const g = groups.get(key) ?? { tool: r.tool, field: r.field, items: 0, right: 0, errors: 0 };
    g.items++;
    if (right) g.right++;
    if (r.value && flag(r, 'factual_error', line)) g.errors++;
    groups.set(key, g);
  });
  return [...groups.values()].map((g) => {
    let reason = '';
    if (g.items < MIN_ITEMS) reason = `needs ${MIN_ITEMS} items`;
    else if (g.errors) reason = 'factual errors';
    else if (g.right / g.items < MIN_RATE) reason = 'right too rarely';
    return { ...g, pass: !reason, reason };
  });
}

if (require.main === module) {
  const file = process.argv[2];
  if (!file || file.startsWith('-')) {
    console.error('usage: node scripts/score-trial.js <results.csv>');
    process.exit(2);
  }
  try {
    const out = score(parseCsv(fs.readFileSync(file, 'utf8')));
    if (!out.length) console.log('No results yet.');
    for (const g of out) {
      const verdict = g.pass ? 'PASS' : `KEEP PLUGIN (${g.reason})`;
      console.log(`${g.tool} / ${g.field}: right ${g.right}/${g.items}, factual errors ${g.errors}: ${verdict}`);
    }
  } catch (e) {
    console.error(`score-trial: ${e.message}`);
    process.exit(1);
  }
}

module.exports = { score };
