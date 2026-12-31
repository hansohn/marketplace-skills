#!/usr/bin/env node
/**
 * sold-comps.js — save eBay sold prices for one item or a CSV of items.
 *
 *   node sold-comps.js "Strider 12 Sport"          one item
 *   node sold-comps.js inventory.csv               every row
 *   node sold-comps.js "Strider 12 Sport" --new    sales of new, unopened ones
 *   node sold-comps.js --show comps/strider-12-sport.json   print the saved rows
 *
 * It fetches the prices from the provider in scripts/providers, which needs an API key.
 * With --copy, it opens the search in your browser and reads the page you copy. eBay shows sold items
 * only when you are signed in. The script never requests an eBay page.
 *
 * Options: --out <dir>       default ./comps
 *          --country <code>  the eBay site to use, for example GB. Default: from the time zone
 *          --new             only sales of new, unopened items. A CSV row whose condition is new does this by itself
 *          --refresh         fetch again even if the saved prices are under 90 days old, or if
 *                            prices are saved under a similar name
 *          --near <point>    latitude,longitude of a town. Only for a country whose eBay site is not
 *                            covered: it uses the last asking prices of Facebook listings near there
 *                            that are marked as sold. The point is sent to the provider
 *          --radius <n>      how far around it, for example 100km (the default) or 60mi
 *          --copy            copy the page yourself
 *          --file <page.txt> read saved page text ("-" = stdin)
 *
 * Output: <out>/<slug>.json, or <slug>.gb.json and so on outside the US. Sales of new items are in <slug>.new.json. An eBay Product Research page is saved as <slug>.txt instead,
 * for the comps skill to read, because its table layout is not parsed here. So are the pages of all
 * eBay sites outside the US, which are in other languages.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');
const readline = require('readline');
const { spawn, spawnSync } = require('child_process');
const { parseCsv } = require('./csv');
const { connect, ebaySiteFor } = require('./providers');
const { regionOf, savedRegion, describe, money, fileSuffix, ebayItem } = require('./regions');

const DATE = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \\d{1,2}, \\d{4}';
const SOLD_LINE = new RegExp(`^Sold\\s+(${DATE})$`);
const CONDITION = /^(pre-owned|used|brand new|new|new \(other\)|new with(?:out)? (?:tags|box).*|open box|parts only|for parts.*|.*refurbished.*)(?:\s*·.*)?$/i;
const PRICE = /^\$([\d,]+(?:\.\d{2})?)/;
const RANGE = /^\$[\d,.]+\s+to\s+\$[\d,.]+/;
const HIDDEN = /\s*Opens in a new window or tab\s*/g;

/** File name for an item. "S21+" and "S21" must differ, and so must names in other scripts. */
function slugify(s) {
  const name = s.trim().toLowerCase();
  const slug = name.replace(/\+/g, ' plus ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (slug && !/[^\x00-\x7f]/.test(name)) return slug;
  return [slug, createHash('sha256').update(name).digest('hex').slice(0, 6)].filter(Boolean).join('-');
}

const soldUrl = (query, site = 'ebay.com') =>
  `https://www.${site}/sch/i.html?${new URLSearchParams({ _nkw: query, LH_Complete: 1, LH_Sold: 1, _sop: 13 })}`;

/** eBay names the condition in the language of the site: English, German, French, Italian or Spanish. */
const PARTS = /parts|not working|ersatzteil|defekt|pièces|ricambio|non funzionante|piezas|no funciona|desguace/i;
const USED_ABROAD = /gebraucht|neuwertig|(?:wie|fast) neu|überholt|sehr gut|^gut|akzeptabel|occasion|(?:comme|quasi|presque) neuf|reconditionné|usato|(?:come|quasi) nuovo|ricondizionato|usado|segunda mano|(?:como|casi) nuevo|reacondicionado/i;

// The first match wins: "comme neuf" is a used item, and "Neuf : autre" is not a sealed one.
const GRADE_WORDS = [
  [PARTS, 'For parts'],
  [/fair|acceptable|akzeptabel|accettabile|aceptable/i, 'Used (Fair)'],
  [/\b(?:like|almost|nearly|practically|as)[- ]new|excellent|neuwertig|(?:wie|fast) neu|(?:comme|quasi|presque) neuf|(?:come|quasi) nuovo|(?:como|casi) nuevo/i, 'Used (Like New)'],
  [/^(?:brand )?new\b(?!.*\b(?:never|not)(?: been)? opened).*\bopened\b/i, 'Open Box'],
  [/open box|\b(?:new|neu|neuf|nuovo|nuevo)\b.*(?:other|without|defect|imperfect|sonstige|ohne|fehler|autre|sans|défaut|altro|senza|difett|otro|sin |defecto)/i, 'Open Box'],
  // Only about the whole item: not "Good, new battery", "New battery, good condition" or "New in 2020, lightly used".
  [/^\s*(?:brand[- ]?|fabrik|totalmente |(?:factory )?sealed,? )?(?:new|neu|neuf|nuovo|nuevo)\b(?!\s+(?:in \d|(?:batter|tire|tyre|wheel|screen|strap|cover|seat|engine|motor|part|paint|belt|blade|cable|charger|handle|filter|pad|brake|lens|cushion|zipper|sole)\w*))(?!.*(?<!never |not |jamais |mai )\b(?:used|good|fair|gebraucht|usato|usado)\b)/i, 'New'],
  [/good/i, 'Used (Good)'],
];

/** The grade in price.js for a stated condition. Most used items that state no grade are "good". */
function gradeOf(condition = '') {
  const [, grade] = GRADE_WORDS.find(([re]) => re.test(condition)) || [];
  return { grade: grade || 'Used (Good)', assumed: !grade };
}

function conditionGroup(condition) {
  const c = condition.toLowerCase();
  if (PARTS.test(c)) return 'parts';
  if (/pre-owned|(?<!never )\bused|refurbished|\b(?:like|almost|nearly|practically|as)[- ]new|very good|^good|acceptable/.test(c) || USED_ABROAD.test(c)) return 'used';
  if (/new|open box|\b(?:brand|fabrik)?neu\b|\bneuf\b|\bnuovo\b|\bnuevo\b/.test(c)) return 'new';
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
    else if (rest.some((l) => /^free (?:delivery|shipping)/i.test(l))) comp.shipping = 0;
    // eBay shows the asking price, not the sale price, on these two kinds of row.
    if (rest.some((l) => /best offer accepted/i.test(l))) comp.priceUnknown = 'best offer accepted';
    if (RANGE.test(row[at]) || rest.some((l) => /^to$/i.test(l))) comp.priceUnknown = 'price range';
    return [comp];
  }).map((c, i) => ({ ...c, id: i + 1 }));
}

const isBlocked = (text) => /pardon our interruption|checking your browser/i.test(text);
const isProductResearch = (text) =>
  /avg\.? sold price/i.test(text) && /(total sold|sell-through|date last sold)/i.test(text);

/** Whether the text has at least two prices, as every results page does. An error page has none. */
function hasPrices(text, { currency, locale }) {
  const sign = (currencyDisplay) => new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay }).formatToParts(1).find((p) => p.type === 'currency').value;
  const signs = ['symbol', 'narrowSymbol', 'code'].map((d) => sign(d).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  return (text.match(new RegExp(`(?:${signs})\\s?\\d|\\d\\s?(?:${signs})`, 'g')) || []).length >= 2;
}

/** Classify page text and build what gets saved. */
function readPage(text, region = savedRegion()) {
  if (isBlocked(text)) return { kind: 'blocked' };
  if (region.country !== 'US') return { kind: hasPrices(text, region) ? 'research' : 'empty' };
  if (isProductResearch(text)) return { kind: 'research' };
  const comps = parseSoldPage(text);
  return comps.length ? { kind: 'sold', comps } : { kind: 'empty' };
}

const ASKING = 'Facebook listings marked as sold: each price is the LAST ASKING PRICE, and each date is when it was listed. The sale price and date are not known.';
const shippingText = ({ shipping }, region) => (shipping === undefined ? '' : shipping === 0 ? ' free shipping' : ` + ${money(shipping, region)} shipping`);

/** The plain link of a sale, or "no link": rows from a copied page have none. */
const saleLink = (url) => ebayItem(url)?.url ?? (/^https:\/\/www\.facebook\.com\/marketplace\/item\/\d+\/$/.test(url ?? '') ? url : 'no link');

function formatRows({ format, query, capturedAt, country, currency, asking, comps }) {
  const region = savedRegion({ country, currency });
  const rows = comps.map((c) =>
    `${c.id} | ${c.date} | ${c.condition} | ${money(c.price, { ...region, currency: c.currency || region.currency })}${shippingText(c, { ...region, currency: c.currency || region.currency })}${c.priceUnknown ? ` (${c.priceUnknown})` : ''} | ${c.title} | ${saleLink(c.url)}`);
  return [`${query} — saved ${new Date(capturedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} — ${comps.length} rows${format === FORMAT ? '' : ' — OLD FORMAT without free shipping, fetch it again'}`, describe(region), ...(asking ? [ASKING] : []), `id | ${asking ? 'listed' : 'sold'} | condition | price | title | link`, ...rows].join('\n');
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

const MAX_AGE_DAYS = 90;
const MIN_NEW_SALES = 3; // fewer sales than this do not show what a new item is worth
const FORMAT = 2; // 2 records free shipping. Older files cannot be corrected for it, so they count as old.

function displayDate(iso) {
  const [, y, m, d] = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '') || [];
  const month = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[m - 1];
  return month ? `${month} ${Number(d)}, ${y}` : 'Unknown';
}

function save(query, text, page, outDir, { country, currency } = savedRegion()) {
  fs.mkdirSync(outDir, { recursive: true });
  // A page with only new items never replaces the used sales.
  const fresh = page.fresh || (page.kind !== 'research' && !hasUsedPrice(page.comps) && hasNewPrice(page.comps));
  const base = path.join(outDir, slugify(query) + (fresh ? NEW_SUFFIX : '') + fileSuffix(country));
  if (page.kind === 'research') {
    fs.writeFileSync(`${base}.txt`, text);
    return `Saved the ${country === 'US' ? 'Product Research page' : 'page text'} to ${base}.txt`;
  }
  const data = { format: FORMAT, query, source: page.source || 'eBay sold listings', country, currency, ...(page.asking && { asking: true }), capturedAt: new Date().toISOString(), comps: fresh ? page.comps.filter((c) => c.group === 'new') : page.comps };
  fs.writeFileSync(`${base}.json`, JSON.stringify(data, null, 2) + '\n');
  return `Saved ${data.comps.length} ${page.asking ? 'Facebook listings marked as sold, with their last asking price,' : 'sold listings'} to ${base}.json`;
}

const NEW_SUFFIX = '.new';
const newPrices = (comps) => comps.filter((c) => c.group === 'new' && !c.priceUnknown && gradeOf(c.condition).grade === 'New').length;
const hasNewPrice = (comps) => newPrices(comps) > 0;
const hasUsedPrice = (comps) => comps.some((c) => c.group === 'used' && !c.priceUnknown);

/**
 * The newest saved file that can price this item in this country, or null. For a new item (`fresh`), that is
 * a search for new ones, or a copied page with enough of them. A copied .txt counts only if it was saved for a new item. @returns {{file: string, old: boolean}|null}
 */
function findSaved(query, dirs, country, fresh) {
  const found = [...new Set(dirs.map((d) => path.normalize(d)))].flatMap((d) => (fresh ? ['new', 'new.txt', 'json'] : ['json', 'txt']).flatMap((kind) => {
    const file = path.join(d, `${slugify(query)}${kind.startsWith('new') ? NEW_SUFFIX : ''}${fileSuffix(country)}.${kind.endsWith('txt') ? 'txt' : 'json'}`);
    try {
      if (kind.endsWith('txt')) return [{ file, at: fs.statSync(file).mtimeMs }];
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      return (kind === 'new' ? hasNewPrice(data.comps) : fresh ? newPrices(data.comps) >= MIN_NEW_SALES : hasUsedPrice(data.comps)) ? [{ file, at: data.format === FORMAT ? Date.parse(data.capturedAt) || 0 : 0 }] : [];
    } catch { return []; } // missing or damaged
  })).sort((a, b) => b.at - a.at)[0];
  return found ? { file: found.file, old: Date.now() - found.at > MAX_AGE_DAYS * 864e5 } : null;
}

/**
 * Fresh saved files whose name has all the words of this one, or the other way round, such as
 * "Strider 12 Sport" and "Strider 12 Sport balance bike". Only the caller can tell whether they
 * are the same model ("iPhone 13" and "iPhone 13 Pro" are not), so nothing reuses them silently.
 */
function findSimilar(query, dirs, country, fresh) {
  const suffix = (fresh ? NEW_SUFFIX : '') + fileSuffix(country);
  const words = (s) => new Set(slugify(s).split('-'));
  const mine = words(query);
  return [...new Map(dirs.map((d) => [path.resolve(d), path.normalize(d)])).values()].flatMap((d) => {
    let files = [];
    try { files = fs.readdirSync(d).filter((f) => /^[^.]+((?:\.new)?(?:\.[a-z]{2})?)\.(json|txt)$/.exec(f)?.[1] === suffix); } catch { /* no folder */ }
    return files.flatMap((f) => {
      const file = path.join(d, f);
      try {
        // A Product Research page is saved as plain text, so only its file name says what it is.
        const name = f.endsWith('.txt') ? path.basename(f, `${suffix}.txt`) : JSON.parse(fs.readFileSync(file, 'utf8')).query;
        const [few, many] = [mine, words(name)].sort((a, b) => a.size - b.size);
        const saved = few.size > 1 && [...few].every((w) => many.has(w)) && findSaved(name, [d], country, fresh);
        return saved && !saved.old && saved.file === file ? [{ file, name }] : [];
      } catch { return []; } // damaged, or saved without a name
    });
  });
}

/** A provider's sales → the saved rows. Rows without a title or price are dropped. Another currency is kept, but not used. */
function toComps(sales, currency = 'USD') {
  return sales.filter((s) => s.title && s.price > 0).map(({ date, currency: own = currency, ...sale }, i) => ({
    id: i + 1, date: displayDate(date), ...sale, ...(own !== currency && { currency: own, priceUnknown: `not in ${currency}` }),
    // The search asks for one condition, used or new. Outside the US, the name can be in a language that is not known here.
    group: currency === 'USD' ? conditionGroup(sale.condition) : conditionGroup(sale.condition).replace('unknown', 'used'),
  }));
}

/** " (3 sales found: 2 not in EUR, 1 not used)" */
function whyNone(comps, asking) {
  const what = asking ? 'listings' : 'sales';
  const why = {};
  for (const c of comps) { const k = c.priceUnknown || 'not used'; why[k] = (why[k] || 0) + 1; }
  return comps.length ? ` (${comps.length} ${what} found: ${Object.entries(why).map(([k, n]) => `${n} ${k}`).join(', ')})` : ` (no ${what} at all)`;
}

/** "100km" or "60mi" → the radius option of the provider. */
function radiusOption(text = '100km') {
  const [, n, unit] = /^(\d+(?:\.\d+)?)\s*(km|mi)$/i.exec(text.trim()) || [];
  if (!(n > 0)) throw new Error(`--radius "${text}" is not a distance. Write 100km or 60mi`);
  return { [unit.toLowerCase() === 'km' ? 'radiusKm' : 'radiusMiles']: Number(n) };
}

/** Sales on the eBay site of the country, or where that is not covered, Facebook listings marked as sold. */
async function fetchPrices(provider, query, key, { region, near, radius, fresh, ...io }) {
  try {
    const ebaySite = ebaySiteFor(provider, region);
    return { ...await provider.fetchSold(query, key, { ebaySite, fresh, ...io }), source: `${region.country === 'US' ? 'eBay' : region.ebay} sold listings` };
  } catch (err) {
    if (!err.notCovered || !provider.searchListings) throw err;
    if (fresh) throw new Error(`${err.message}. Facebook listings do not show what a new item sold for. Use the current retail price`);
    if (!near) throw Object.assign(new Error(`${err.message}.\nFor the last asking prices of Facebook listings that are marked as sold, add --near <latitude,longitude of a town>. The point is sent to ${provider.name}`), { fatal: true, noPlace: true });
  }
  const { listings, remaining } = await provider.searchListings({ site: 'facebook', query, near, ...radiusOption(radius), sold: true }, key, io);
  return {
    // The service says which are sold. Never take an open listing for a sold one.
    sales: listings.filter((l) => l.status === 'sold').map(({ title, price, currency, priceUnknown, listedAt, url }) => ({ date: listedAt, title, condition: 'Used', price, currency, ...(priceUnknown && { priceUnknown }), url })),
    remaining, asking: true, source: 'Facebook listings marked as sold, last asking price',
  };
}

/** A copied page that was not saved for a new item can still show new sales. */
function copiedPage(query, dirs, country) {
  const file = dirs.map((d) => path.join(d, `${slugify(query)}${fileSuffix(country)}.txt`)).find((f) => fs.existsSync(f));
  return file ? `\nA copied page is saved in ${file}: read the new sales in it.` : '';
}

/** Fetch and save every item. @returns {Promise<string[]>} the items that have no prices */
async function fetchAll(queries, { out, dirs = [out], refresh, fresh, state = {}, near, radius, region = savedRegion(), provider, key, fetchFn, wait, log = console.log }) {
  const failed = [];
  for (const query of queries) {
    const saved = refresh ? null : findSaved(query, dirs, region.country, fresh);
    if (saved && !saved.old) { log(`${query}: using ${saved.file}`); continue; }
    if (state.stopped === true || (state.stopped && !fresh)) { failed.push(query); continue; }
    try {
      const { sales, remaining, asking, source } = await fetchPrices(provider, query, key, { region, near, radius, fresh, fetchFn, wait });
      const comps = toComps(sales, region.currency);
      if (fresh && !hasNewPrice(comps)) { failed.push(query); log(`${query}: no sales of new ones with a known price found. Do not price it from used ones. Use the current retail price.`); continue; }
      if (!fresh && !hasUsedPrice(comps)) { failed.push(query); log(`${query}: no used ${asking ? 'listings marked as sold' : 'sales'} with a known price found${whyNone(comps, asking)}. Try a shorter name.`); continue; }
      const left = remaining === null || remaining === undefined ? '' : ` (${remaining} searches left this month)`;
      log(`${query}: ${save(query, '', { kind: 'sold', fresh: Boolean(fresh), comps, asking, source: `${source}, by ${provider.name}` }, out, region)}${left}`);
    } catch (err) {
      log(`${query}: ${err.message}${fresh ? copiedPage(query, dirs, region.country) : ''}`);
      failed.push(query);
      state.stopped = err.noPlace ? 'used' : Boolean(err.fatal); // no place: used items only. Fatal: later searches would fail too
    }
  }
  return failed;
}

const PROBLEM = {
  blocked: 'That is an eBay security check, not results. Finish it in the browser, then copy the results page.',
  empty: 'No sold listings found in that text. Select the whole page before you copy it.',
};

const NO_NEW = 'No sales of new items with a known price are in that text.';
const lacksNew = (page, fresh) => fresh && page.kind === 'sold' && !hasNewPrice(page.comps);

async function capture(query, outDir, ask, region, fresh) {
  const url = soldUrl(query, region.ebay);
  let previous = readClipboard();
  console.log(`\n${query}\n  ${url}`);
  openBrowser(url);
  for (;;) {
    const answer = await ask('  Select all and copy the page, then press Enter (s = skip): ');
    if (answer === null || /^s/i.test(answer.trim())) return console.log('  Skipped.');
    const text = readClipboard();
    if (text === previous) { console.log('  The clipboard has not changed.'); continue; }
    previous = text;
    const page = readPage(text, region);
    if (PROBLEM[page.kind]) { console.log(`  ${PROBLEM[page.kind]}`); continue; }
    if (lacksNew(page, fresh)) { console.log(`  ${NO_NEW}`); continue; }
    return console.log(`  ${save(query, text, { ...page, fresh }, outDir, region)}`);
  }
}

function parseArgs(argv) {
  const opts = { out: 'comps' };
  const switches = { '--copy': 'copy', '--refresh': 'refresh', '--new': 'fresh' };
  const flags = { '--file': 'file', '--out': 'out', '--show': 'show', '--country': 'country', '--near': 'near', '--radius': 'radius' };
  for (let i = 0; i < argv.length; i++) {
    const key = flags[argv[i]];
    if (key) {
      if (argv[i + 1] === undefined) throw new Error(`${argv[i]} needs a value`);
      opts[key] = argv[++i];
    } else if (switches[argv[i]]) opts[switches[argv[i]]] = true;
    else if (argv[i].startsWith('--')) throw new Error(`unknown option ${argv[i]}`);
    else if (opts.target) throw new Error('give one item name (in quotes) or one CSV file');
    else opts.target = argv[i];
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.show) return console.log(formatRows(JSON.parse(fs.readFileSync(opts.show, 'utf8'))));
  if (!opts.target) throw new Error('usage: sold-comps.js "<item name>" | <items.csv> [--new] [--copy | --file <page.txt>] [--refresh] [--out <dir>] [--country <code>] [--near <lat,lon>] [--radius <distance>]');

  const region = regionOf({ country: opts.country });
  if (opts.copy && !region.ebay) throw new Error(`eBay has no site for ${region.name ?? 'this country'}, so --copy has no page to open`);
  radiusOption(opts.radius); // before a request is used
  if (opts.file) {
    const text = fs.readFileSync(opts.file === '-' ? 0 : opts.file, 'utf8');
    const page = readPage(text, region);
    if (PROBLEM[page.kind]) throw new Error(PROBLEM[page.kind]);
    if (lacksNew(page, opts.fresh)) throw new Error(NO_NEW);
    return console.log(save(opts.target, text, { ...page, fresh: opts.fresh }, opts.out, region));
  }

  const isCsv = /\.csv$/i.test(opts.target);
  const items = isCsv
    ? parseCsv(fs.readFileSync(opts.target, 'utf8')).map((r) => ({ name: `${r.Make || ''} ${r.Model || ''}`.trim(), fresh: Boolean(opts.fresh) || gradeOf(r.Condition).grade === 'New' })).filter((i) => i.name)
    : [{ name: opts.target, fresh: Boolean(opts.fresh) }];
  const namesOf = (fresh) => [...new Map(items.filter((i) => i.fresh === fresh).map((i) => [slugify(i.name), i.name])).values()];
  const batches = [false, true].map((fresh) => ({ fresh, queries: namesOf(fresh) }));
  const queries = batches.flatMap((b) => b.queries);
  if (!queries.length) throw new Error('no items found. The CSV needs Make and Model columns.');
  if (!opts.copy) {
    console.log(describe(region));
    const dirs = [opts.out, 'comps', path.join(isCsv ? path.dirname(opts.target) : '.', 'comps')];
    // Saved prices need no key.
    const similar = isCsv || opts.refresh || findSaved(opts.target, dirs, region.country, opts.fresh) ? [] : findSimilar(opts.target, dirs, region.country, opts.fresh);
    if (similar.length) {
      console.log(`Nothing was fetched. Saved prices with a similar name:\n${similar.map((s) => `  ${s.file} (${s.name})`).join('\n')}`);
      console.log('If one is the same model and size, use that file. If not, run this command again with --refresh.');
      return;
    }
    const allSaved = !opts.refresh && batches.every((b) => b.queries.every((q) => { const s = findSaved(q, dirs, region.country, b.fresh); return s && !s.old; }));
    let provider, key;
    try {
      if (!allSaved) ({ provider, key } = connect('no prices were fetched'));
    } catch (err) {
      throw new Error(`${err.message}${region.ebay ? '\nOr add --copy to copy the eBay page yourself.' : ''}${namesOf(true).map((q) => copiedPage(q, dirs, region.country)).join('')}`);
    }
    const failed = [];
    const state = {}; // a used-up quota stops both searches
    for (const b of batches) failed.push(...await fetchAll(b.queries, { ...opts, fresh: b.fresh, state, region, provider, key, dirs }));
    if (failed.length) throw new Error(`no sold prices for: ${failed.join(', ')}`);
    return;
  }
  if (!process.stdin.isTTY) throw new Error('--copy needs a terminal. Run this in your own terminal.');

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  let closed = false;
  rl.on('close', () => { closed = true; });
  const ask = (q) => new Promise((resolve) => {
    if (closed) return resolve(null);
    const onClose = () => resolve(null);
    rl.once('close', onClose);
    rl.question(q, (a) => { rl.off('close', onClose); resolve(a); });
  });
  // One page shows new and used sales, so an item is copied once.
  for (const q of new Map(queries.map((n) => [slugify(n), n])).values()) await capture(q, opts.out, ask, region, opts.fresh);
  rl.close();
}

module.exports = { gradeOf, MIN_NEW_SALES, fetchAll, findSaved, findSimilar, toComps, parseSoldPage, readPage, conditionGroup, PARTS, slugify, soldUrl, formatRows, parseArgs };

if (require.main === module) {
  main().catch((err) => {
    console.error(`ERROR: ${err.message}`);
    process.exit(1);
  });
}
