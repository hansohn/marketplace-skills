#!/usr/bin/env node
/**
 * sold-comps.js — save eBay sold prices from a page YOU copied.
 *
 * eBay's User Agreement prohibits automated access, including LLM-driven bots, without
 * permission. This script therefore never requests an eBay page. It opens the search in
 * your normal browser, you copy the page, and it reads your clipboard.
 *
 *   node sold-comps.js "Strider 12 Sport"          one item
 *   node sold-comps.js inventory.csv               every row, one at a time
 *   node sold-comps.js "Strider 12 Sport" --file page.txt   read saved page text ("-" = stdin)
 *   node sold-comps.js --show comps/strider-12-sport.json   print the saved rows
 *
 * Options: --out <dir> (default ./comps)
 *
 * Output: <out>/<slug>.json. An eBay Product Research page is saved as <slug>.txt instead,
 * for the comps skill to read, because its table layout is not parsed here.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { spawn, spawnSync } = require('child_process');
const { parseCsv } = require('./csv');

const DATE = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \\d{1,2}, \\d{4}';
const SOLD_LINE = new RegExp(`^Sold\\s+(${DATE})$`);
const CONDITION = /^(pre-owned|used|brand new|new|new \(other\)|new with(?:out)? (?:tags|box).*|open box|parts only|for parts.*|.*refurbished.*)(?:\s*·.*)?$/i;
const PRICE = /^\$([\d,]+(?:\.\d{2})?)/;
const RANGE = /^\$[\d,.]+\s+to\s+\$[\d,.]+/;
const HIDDEN = /\s*Opens in a new window or tab\s*/g;

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const soldUrl = (query) =>
  `https://www.ebay.com/sch/i.html?${new URLSearchParams({ _nkw: query, LH_Complete: 1, LH_Sold: 1, _sop: 13 })}`;

function conditionGroup(condition) {
  const c = condition.toLowerCase();
  if (/parts/.test(c)) return 'parts';
  if (/pre-owned|used|refurbished/.test(c)) return 'used';
  if (/new|open box/.test(c)) return 'new';
  return 'unknown';
}

/**
 * Read sold rows out of copied sold-listings page text.
 * Each row starts at a "Sold Jul 20, 2026" line. Rows below "Results matching fewer
 * words" are a different search, so reading stops there.
 */
function parseSoldPage(text) {
  const lines = text.replace(/\u00a0/g, ' ').split(/\r?\n/).map((l) => l.replace(HIDDEN, '').trim()).filter(Boolean);
  const stop = lines.findIndex((l) => /^results matching fewer words/i.test(l));
  const body = stop === -1 ? lines : lines.slice(0, stop);
  const starts = body.flatMap((l, i) => (SOLD_LINE.test(l) ? [i] : []));

  return starts.flatMap((start, n) => {
    const row = body.slice(start + 1, starts[n + 1] ?? start + 25);
    const at = row.findIndex((l, i) => i > 0 && PRICE.test(l)); // row 0 is the title
    if (at < 1) return [];
    const before = row.slice(0, at);
    const condition = before.slice(1).find((l) => CONDITION.test(l)) || '';
    const comp = {
      id: 0,
      date: body[start].match(SOLD_LINE)[1],
      title: before[0].replace(/^new listing\s*/i, ''),
      condition: condition.split('·')[0].trim() || 'Unknown',
      group: conditionGroup(condition.split('·')[0]), // the rest is the brand
      price: Number(row[at].match(PRICE)[1].replace(/,/g, '')),
    };
    const rest = row.slice(at + 1, at + 6);
    const ship = rest.map((l) => l.match(/^\+?\s*\$([\d,.]+) (?:delivery|shipping)/)).find(Boolean);
    if (ship) comp.shipping = Number(ship[1].replace(/,/g, ''));
    // eBay shows the asking price, not the sale price, on these two kinds of row.
    if (rest.some((l) => /best offer accepted/i.test(l))) comp.priceUnknown = 'best offer accepted';
    if (RANGE.test(row[at]) || rest.some((l) => /^to$/i.test(l))) comp.priceUnknown = 'price range';
    return [comp];
  }).map((c, i) => ({ ...c, id: i + 1 }));
}

const isBlocked = (text) => /pardon our interruption|checking your browser/i.test(text);
const isProductResearch = (text) =>
  /avg\.? sold price/i.test(text) && /(total sold|sell-through|date last sold)/i.test(text);

/** Classify page text and build what gets saved. */
function readPage(text) {
  if (isBlocked(text)) return { kind: 'blocked' };
  if (isProductResearch(text)) return { kind: 'research' };
  const comps = parseSoldPage(text);
  return comps.length ? { kind: 'sold', comps } : { kind: 'empty' };
}

function formatRows({ query, capturedAt, comps }) {
  const rows = comps.map((c) =>
    `${c.id} | ${c.date} | ${c.condition} | $${c.price.toFixed(2)}${c.priceUnknown ? ` (${c.priceUnknown})` : ''} | ${c.title}`);
  return [`${query} — copied ${capturedAt.slice(0, 10)} — ${comps.length} rows`, 'id | sold | condition | price | title', ...rows].join('\n');
}

// ─── CLI ─────────────────────────────────────────────────────────────────────────

function readClipboard() {
  const commands = {
    darwin: [['pbpaste', []]],
    win32: [['powershell', ['-NoProfile', '-Command', 'Get-Clipboard -Raw']]],
  }[process.platform] || [['wl-paste', []], ['xclip', ['-selection', 'clipboard', '-o']]];
  for (const [cmd, args] of commands) {
    const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, env: { LC_CTYPE: 'en_US.UTF-8', ...process.env } });
    if (r.status === 0) return r.stdout;
  }
  throw new Error('could not read the clipboard. Save the page text to a file and use --file.');
}

function openBrowser(url) {
  const [cmd, args] = {
    darwin: ['open', [url]],
    win32: ['rundll32', ['url.dll,FileProtocolHandler', url]],
  }[process.platform] || ['xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

function save(query, text, page, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const base = path.join(outDir, slugify(query));
  if (page.kind === 'research') {
    fs.writeFileSync(`${base}.txt`, text);
    return `Saved the Product Research page to ${base}.txt`;
  }
  const data = { query, source: 'eBay sold listings, copied by the seller', capturedAt: new Date().toISOString(), comps: page.comps };
  fs.writeFileSync(`${base}.json`, JSON.stringify(data, null, 2) + '\n');
  return `Saved ${page.comps.length} sold listings to ${base}.json`;
}

const PROBLEM = {
  blocked: 'That is an eBay security check, not results. Finish it in the browser, then copy the results page.',
  empty: 'No sold listings found in that text. Select the whole page before you copy it.',
};

async function capture(query, outDir, ask) {
  const url = soldUrl(query);
  let previous = readClipboard();
  console.log(`\n${query}\n  ${url}`);
  openBrowser(url);
  for (;;) {
    const answer = await ask('  Select all and copy the page, then press Enter (s = skip): ');
    if (answer === null || /^s/i.test(answer.trim())) return console.log('  Skipped.');
    const text = readClipboard();
    if (text === previous) { console.log('  The clipboard has not changed.'); continue; }
    previous = text;
    const page = readPage(text);
    if (PROBLEM[page.kind]) { console.log(`  ${PROBLEM[page.kind]}`); continue; }
    return console.log(`  ${save(query, text, page, outDir)}`);
  }
}

function parseArgs(argv) {
  const opts = { out: 'comps' };
  const flags = { '--file': 'file', '--out': 'out', '--show': 'show' };
  for (let i = 0; i < argv.length; i++) {
    const key = flags[argv[i]];
    if (key) {
      if (argv[i + 1] === undefined) throw new Error(`${argv[i]} needs a value`);
      opts[key] = argv[++i];
    } else if (argv[i].startsWith('--')) throw new Error(`unknown option ${argv[i]}`);
    else if (opts.target) throw new Error('give one item name (in quotes) or one CSV file');
    else opts.target = argv[i];
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.show) return console.log(formatRows(JSON.parse(fs.readFileSync(opts.show, 'utf8'))));
  if (!opts.target) throw new Error('usage: sold-comps.js "<item name>" | <items.csv> [--file <page.txt>] [--out <dir>]');

  if (opts.file) {
    const text = fs.readFileSync(opts.file === '-' ? 0 : opts.file, 'utf8');
    const page = readPage(text);
    if (PROBLEM[page.kind]) throw new Error(PROBLEM[page.kind]);
    return console.log(save(opts.target, text, page, opts.out));
  }

  const isCsv = /\.csv$/i.test(opts.target);
  const queries = isCsv
    ? parseCsv(fs.readFileSync(opts.target, 'utf8')).map((r) => `${r.Make || ''} ${r.Model || ''}`.trim()).filter(Boolean)
    : [opts.target];
  if (!queries.length) throw new Error('no items found. The CSV needs Make and Model columns.');
  if (!process.stdin.isTTY) throw new Error('run this in your own terminal, or pass copied page text with --file');

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  let closed = false;
  rl.on('close', () => { closed = true; });
  const ask = (q) => new Promise((resolve) => {
    if (closed) return resolve(null);
    const onClose = () => resolve(null);
    rl.once('close', onClose);
    rl.question(q, (a) => { rl.off('close', onClose); resolve(a); });
  });
  for (const q of [...new Set(queries)]) await capture(q, opts.out, ask);
  rl.close();
}

module.exports = { parseSoldPage, readPage, conditionGroup, slugify, soldUrl, formatRows, parseArgs };

if (require.main === module) {
  main().catch((err) => {
    console.error(`ERROR: ${err.message}`);
    process.exit(1);
  });
}
