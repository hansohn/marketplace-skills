'use strict';

/**
 * language.js — listing files in the language of the buyers (docs/adr/0019).
 *
 * Claude writes the text. The hidden data line of a translated file says which label stands for
 * which English one, and inEnglish() puts the English ones back, so the scripts read one format.
 * English files have no labels and stay as they are.
 */

const { listingValues, LISTING_DATA } = require('./regions');

/** Countries where one language can't be assumed, or where people often sell in another one than the default of Intl. */
const SEVERAL = 'BE BM BW CA CH CM CY FJ GH GM HK IN KE LK LR LS LU MO MT MU MW MY NA NG PG PH PK PR PY RW SC SG SL SZ TZ UG VU WS ZA ZM ZW'.split(' ');

const nameOf = (code) => new Intl.DisplayNames('en', { type: 'language', fallback: 'none' }).of(code);

/** @returns {{lang: string, name: string, unsure: boolean}} */
function languageOf({ country }, given) {
  if (given !== undefined) {
    let lang, name;
    try { [lang] = Intl.getCanonicalLocales(String(given).trim()); name = nameOf(lang); } catch { /* reported below */ }
    if (!name) throw new Error(`--lang "${given}" is not known. Use a language code, for example en, de or pt-BR`);
    return { lang, name, unsure: false };
  }
  const unsure = SEVERAL.includes(country);
  let lang = 'en';
  if (!unsure && country) {
    const { language, script } = new Intl.Locale(`und-${country}`).maximize();
    // Taiwan writes Chinese in another script than China.
    lang = new Intl.Locale(language).maximize().script === script ? language : `${language}-${script}`;
  }
  return { lang, name: nameOf(lang), unsure };
}

const isEnglish = (lang = 'en') => /^en\b/.test(lang);

/** The labels that the scripts look for, and where they are. */
const HEADINGS = ['Facebook Marketplace Listing', 'eBay Listing', 'Recommended Photos'];
const FIELDS = ['Title', 'Price', 'Condition', 'Condition Description', 'Description', 'Includes', 'Final listing price'];
const ROWS = ['List price', 'No bites in 7–10 days'];
const CONDITIONS = ['New', 'New other (see details)', 'Manufacturer refurbished', 'Seller refurbished', 'Used', 'For parts or not working'];
const KNOWN = [...HEADINGS, ...FIELDS, ...ROWS, ...CONDITIONS];

/** To fill in: every "…" becomes the text in the listing. */
const emptyLabels = (condition) => Object.fromEntries([...HEADINGS, ...FIELDS, ...ROWS, ...(condition ? [condition] : [])].map((k) => [k, '…']));

const tidy = (s) => s.normalize('NFC').replace(/[\u00a0\u202f]/g, ' ').trim();

/** @param {boolean} quotes  also change labels in the quoted text that buyers read */
function translate(markdown, quotes) {
  const { labels = {} } = listingValues(markdown);
  const found = new Set();
  const lookup = (keys) => {
    const names = new Map(keys.filter((k) => typeof labels[k] === 'string').map((k) => [tidy(labels[k]), k]));
    return (text) => {
      // "Titel (max. 80 Zeichen)" is the label "Titel"
      const key = names.get(tidy(text)) ?? names.get(tidy(text.replace(/[(（][^()（）]*[)）]\s*$/, '')));
      if (key) found.add(key);
      return key;
    };
  };
  const [heading, field, row, condition] = [HEADINGS, FIELDS, ROWS, CONDITIONS].map(lookup);
  const text = tidy(markdown)
    .replace(/^## (.+)$/gm, (all, name) => (heading(name) ? `## ${heading(name)}` : all))
    // French puts a space before the colon, and Japanese has its own colon.
    .replace(quotes ? /^((?:> ?)?\*\*)([^*\n:：]+)[:：] *(\*\*)? */gm : /^(\*\*)([^*\n:：]+)[:：] *(\*\*)? */gm, (all, start, name, end) => (field(name) ? `${start}${field(name)}:${end ? '** ' : ' '}` : all))
    .replace(/^(.*\*\*) +$/gm, '$1')
    .replace(/^\| *([^|\n]+?) *(?=\|)/gm, (all, name) => (row(name) ? `| ${row(name)} ` : all))
    .replace(/^(\*\*Condition:\*\* )(.+)$/gm, (all, start, name) => (condition(name) ? start + condition(name) : all));
  return { text, found, labels };
}

/** The file with the English labels that the scripts look for. Without quotes, the text for buyers stays as it is. */
const inEnglish = (markdown, { quotes = false } = {}) => (listingValues(markdown).labels ? translate(markdown, quotes).text : markdown);

/** Text of the template that must not stay in a translated file. */
const LEFTOVER = /Listing & Pricing Analysis|Item Details|Condition Notes|Pricing (?:Analysis|Recommendation)|Recommended Price|Date Sold|Used range|Retails new for|Local pickup (?:only|available)|Item Specifics|Year Manufactured|Known issues|price is per unit|Research conducted|No returns|calculated at checkout|\*\*(?:Skip|Features|Includes|Returns|Shipping & Pickup)\b/;

/** What is wrong with the labels of a translated file. */
function labelProblems(markdown) {
  const { lang, labels } = listingValues(markdown);
  if (isEnglish(lang) && !labels) return [];
  if (!labels) return ['the data line has no labels. Copy LISTING_DATA from listing-fields.js again'];
  const { found, text } = translate(markdown, true);
  // Only the eBay block has the condition as a value of its own.
  if (!labels[HEADINGS[1]]) CONDITIONS.forEach((c) => found.add(c));
  const errors = [];
  // Without its label, a value is not checked, or is missing in the eBay draft.
  const has = (re) => re.test(text);
  const needed = [
    'Title', 'Price', 'Recommended Photos', 'Final listing price',
    ...(has(/^## .*Facebook/im) ? [HEADINGS[0]] : []),
    ...(has(/^## .*eBay/im) || labels[HEADINGS[1]] ? [HEADINGS[1], 'Condition', 'Condition Description', 'Description'] : []),
    ...(has(/^\|[^|\n]+\| *\*\*[^|\n]*\d.*\n\|[^|\n]+\| *\*\*[^|\n]*\d/m) ? ROWS : []),
  ];
  for (const key of needed) if (!(key in labels)) errors.push(`the data line has no label for "${key}". Add the label, and the line if the file has none`);
  for (const [key, text] of Object.entries(labels)) {
    if (!KNOWN.includes(key)) errors.push(`the data line has the label "${key}", which is not known. Keep the English names of LISTING_DATA`);
    else if (typeof text !== 'string' || /^[…. ]*$/.test(text)) errors.push(`the label "${key}" in the data line is not filled in. Write its translation, or remove it if the listing has no such part`);
    else if (!found.has(key)) errors.push(`"${text}", the label for "${key}" in the data line, is not in the file as a label. Make both the same`);
  }
  for (const group of [HEADINGS, FIELDS, ROWS]) {
    const texts = group.filter((k) => typeof labels[k] === 'string').map((k) => tidy(labels[k])).filter((t) => t !== '…');
    const twice = texts.find((t, i) => texts.indexOf(t) !== i);
    if (twice) errors.push(`two labels in the data line have the same text "${twice}"`);
  }
  const left = !isEnglish(lang) && LEFTOVER.exec(markdown.replace(LISTING_DATA, ''));
  if (left) errors.push(`"${left[0]}" is still in English`);
  return errors;
}

module.exports = { tidy, languageOf, isEnglish, emptyLabels, inEnglish, labelProblems };
