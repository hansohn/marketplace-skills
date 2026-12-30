#!/usr/bin/env node
/**
 * recalls.js — search US product recalls (CPSC) for an item.
 *
 *   node recalls.js "<brand>" "<product words>"     for example: "UPPAbaby" "Vista stroller"
 *
 * Uses the public API at saferproducts.gov, which needs no key. It covers consumer products, but not
 * vehicles, most child car seats, food, medicine or medical devices. An empty result is not proof of safety.
 */

'use strict';

const API = 'https://www.saferproducts.gov/RestWebServices/Recall';
const MAX_SHOWN = 8;

const words = (s) => (s.toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => w.length > 1).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w));

const squash = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const textOf = (r) => [r.Title, r.Description, ...(r.Products || []).map((p) => `${p.Name} ${p.Model || ''}`)].join(' ');

/** Whether the text names the brand as whole words, in any spelling: "Strider" is not "Stride Rite". */
function names(text, brand) {
  const letters = [...squash(brand)].join('[^a-z0-9]{0,2}');
  return new RegExp(`(?<![a-z0-9])${letters}(?![a-z0-9])`).test(text.toLowerCase());
}

/** The API matches exact text, so "Fisher Price" does not find "Fisher-Price". */
function spellings(brand) {
  const parts = brand.replace(/([a-z])([A-Z])/g, '$1 $2').split(/[\s-]+/).filter(Boolean);
  return [...new Set([brand, parts.join(' '), parts.join('-'), parts.join('')])];
}

/**
 * Split recalls into those of the brand that share a word with the product (best first), other
 * recalls of the brand, and recalls that match the product words under another name.
 */
function rank(recalls, brand, product) {
  const wanted = [...new Set(words(product))].filter((w) => !words(brand).includes(w));
  const unique = [...new Map(recalls.map((r) => [r.RecallID, r])).values()];
  const scored = unique.map((r) => {
    const text = new Set(words(textOf(r)));
    return { r, score: wanted.filter((w) => text.has(w)).length, ours: names(textOf(r), brand) };
  }).sort((a, b) => b.score - a.score || String(b.r.RecallDate).localeCompare(String(a.r.RecallDate)));
  const pick = (test) => scored.filter(test).map((s) => s.r);
  return { likely: pick((s) => s.ours && s.score), others: pick((s) => s.ours && !s.score), elsewhere: pick((s) => !s.ours && s.score === wanted.length) };
}

async function search(brand, product, { fetchFn = fetch } = {}) {
  const ask = async ([field, value]) => {
    const res = await fetchFn(`${API}?${new URLSearchParams({ format: 'json', [field]: value })}`, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`the recall service answered HTTP ${res.status}`);
    const body = await res.json();
    if (!Array.isArray(body)) throw new Error('the recall service sent an unexpected reply');
    return body;
  };
  const queries = spellings(brand).flatMap((b) => [['RecallTitle', b], ['RecallDescription', b]]);
  return (await Promise.all([...queries, ['RecallTitle', product], ['RecallDescription', product]].map(ask))).flat();
}

function format({ likely, others, elsewhere = [] }, brand, product) {
  const line = (r) => `- ${String(r.RecallDate).slice(0, 10)} | ${r.Title}\n  ${r.URL}`;
  const detail = (r) => [line(r), `  Covers: ${String(r.Description).replace(/\s+/g, ' ').slice(0, 500)}`,
    `  Remedy: ${(r.Remedies || []).map((x) => x.Name).join(' ').replace(/\s+/g, ' ').slice(0, 300) || 'not stated'}`].join('\n');
  const out = [];
  if (likely.length) out.push(`${likely.length} US recall(s) for ${brand} mention "${product}". Compare the model, serial number and dates:`, ...likely.slice(0, MAX_SHOWN).map(detail));
  else out.push(`None found in the US data for ${brand} "${product}". This is not proof that the item is safe.`);
  if (likely.length > MAX_SHOWN) out.push(`${likely.length - MAX_SHOWN} more not shown. Use more exact product words.`);
  if (others.length) out.push(`Other ${brand} recalls (${others.length}):`, ...others.slice(0, MAX_SHOWN).map(line));
  if (elsewhere.length) out.push(`Same product words under another name (${elsewhere.length}). The brand can be spelled differently:`, ...elsewhere.slice(0, 5).map(line));
  if (/\b(car|booster|infant) ?seat/i.test(product)) out.push('Most child car seat recalls are NOT in this data. Check https://www.nhtsa.gov/recalls');
  return out.join('\n');
}

async function main() {
  const [brand, product, ...rest] = process.argv.slice(2);
  if (!brand?.trim() || !product?.trim() || rest.length) throw new Error('usage: recalls.js "<brand>" "<product words>"');
  console.log(format(rank(await search(brand.trim(), product.trim()), brand, product), brand, product));
}

module.exports = { spellings, rank, search, format };

if (require.main === module) {
  main().catch((err) => {
    console.error(`ERROR: recalls were NOT checked: ${err.message}. Search by hand at https://www.cpsc.gov/Recalls`);
    process.exit(1);
  });
}
