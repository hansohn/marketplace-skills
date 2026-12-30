'use strict';

/**
 * regions.js — currency, distance unit and eBay site of a country (docs/adr/0018).
 *
 * The country comes from --country, else from the computer's time zone. Nothing is looked up online.
 * A place, a link or a saved setting is read by the skill, which passes it as --country.
 */

/** Currencies of more than one country. */
const SHARED = {
  USD: 'US AS BQ EC FM GU IO MH MP PA PR PW SV TC TL UM VG VI ZW',
  EUR: 'AD AT AX BE BG BL CY DE EE ES FI FR GF GP GR HR IE IT LT LU LV MC ME MF MQ MT NL PM PT RE SI SK SM TF VA XK YT',
  GBP: 'GB GG GS IM JE', AUD: 'AU CC CX HM KI NF NR TV', NZD: 'NZ CK NU PN TK', DKK: 'DK FO GL', NOK: 'NO BV SJ', CHF: 'CH LI',
  XOF: 'BF BJ CI GW ML NE SN TG', XAF: 'CF CG CM GA GQ TD', XPF: 'NC PF WF', XCD: 'AG AI DM GD KN LC MS VC', XCG: 'CW SX',
  MAD: 'MA EH', ILS: 'IL PS',
};
/** Currencies of one country, whose code starts with the code of that country. */
const OWN = 'AED AFN ALL AMD AOA ARS AWG AZN BAM BBD BDT BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CLP CNY COP CRC CUP CVE CZK '
  + 'DJF DOP DZD EGP ERN ETB FJD FKP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT '
  + 'LAK LBP LKR LRD LSL LYD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NPR OMR PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF '
  + 'SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX UYU UZS VES VND VUV WST YER ZAR ZMW';
const CURRENCY = Object.fromEntries([
  ...OWN.split(' ').map((c) => [c.slice(0, 2), c]),
  ...Object.entries(SHARED).flatMap(([c, countries]) => countries.split(' ').map((k) => [k, c])),
]);

const MILES = 'US GB AS GG GU IM JE LR MP PR UM VI'.split(' ');

const EBAY = {
  US: 'ebay.com', GB: 'ebay.co.uk', CA: 'ebay.ca', AU: 'ebay.com.au', DE: 'ebay.de', FR: 'ebay.fr', IT: 'ebay.it', ES: 'ebay.es',
  AT: 'ebay.at', CH: 'ebay.ch', IE: 'ebay.ie', NL: 'ebay.nl', BE: 'ebay.be', PL: 'ebay.pl', HK: 'ebay.com.hk', SG: 'ebay.com.sg',
  MY: 'ebay.com.my', PH: 'ebay.ph',
};

/**
 * What to round prices to: a round amount of very roughly one US dollar, so that ¥6,483 becomes
 * ¥6,500. It only sets the steps, so it doesn't follow the exchange rate. The default is 1.
 */
const STEPS = {
  10: 'SEK NOK DKK CZK MXN CNY HKD MOP TWD THB ZAR NAD SZL LSL UAH EGP TRY MDL MAD BWP HNL NIO DOP UYU SRD MRU ERN SCR MVR MUR PHP GMD ZMW BTN MKD MZN',
  100: 'JPY HUF ISK RUB INR PKR LKR NPR BDT KES RSD ALL AMD ETB DZD JMD KGS XPF CVE HTG VUV YER GYD LRD AFN CUP KMF VES SDG KPW DJF',
  1000: 'KRW CLP COP ARS NGN KZT CRC XOF XAF TZS UGX KHR MMK IQD MWK MNT MGA RWF BIF CDF AOA SOS SSP',
  10000: 'IDR VND PYG UZS LAK GNF SYP',
  100000: 'IRR LBP',
};
const STEP = Object.fromEntries(Object.entries(STEPS).flatMap(([n, codes]) => codes.split(' ').map((c) => [c, Number(n)])));

const nameOf = (country) => new Intl.DisplayNames('en', { type: 'region' }).of(country);

function countryCode(text) {
  const code = String(text).trim().toUpperCase().replace(/^UK$/, 'GB');
  if (!Object.hasOwn(CURRENCY, code)) throw new Error(`--country "${text}" is not known. Use the two-letter code, for example US, GB or DE`);
  return code;
}

/** The country of a time zone, or undefined: UTC, for example, belongs to none. */
function countryOfZone(timeZone) {
  // Both sides are canonical names, so old and new spellings of a zone agree.
  return Object.keys(CURRENCY).find((c) => new Intl.Locale(`und-${c}`).getTimeZones()?.includes(timeZone));
}

/**
 * @returns {{country?: string, name?: string, currency: string, locale: string, km: boolean, step: number,
 *            ebay?: string, guessed: boolean}}  country is left out if only the currency is known
 */
function regionOf({ country, currency } = {}) {
  let code = country === undefined ? undefined : countryCode(country);
  const guessed = !code;
  code ??= countryOfZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  if (currency !== undefined && !Intl.supportedValuesOf('currency').includes(currency = String(currency).trim().toUpperCase())) {
    throw new Error(`--currency "${currency}" is not known. Use the three-letter code, for example USD, GBP or EUR`);
  }
  if (!code && !currency) throw new Error('the country is not known, and the time zone does not tell it. Add --country with the two-letter code, for example --country US');
  const money = currency || CURRENCY[code];
  const language = code === 'CV' ? 'en' : code && new Intl.Locale(`und-${code}`).maximize().language; // Cape Verde writes 12$50
  return {
    ...(code && { country: code, name: nameOf(code) }), currency: money,
    locale: `${code ? `${language}-${code}` : 'en'}-u-nu-latn`,
    km: !MILES.includes(code), step: STEP[money] ?? 1, ...(EBAY[code] && { ebay: EBAY[code] }), guessed,
  };
}

/** The region of saved data. Files from before other countries were supported are from the US. */
const savedRegion = ({ country, currency } = {}) => regionOf({ country: country ?? 'US', currency });

/** What was used, so that the user can see a wrong guess. */
const describe = (r) => `Country: ${r.name ?? 'not known'}, ${r.currency}, ${r.km ? 'km' : 'miles'}${r.guessed && r.name ? ' (from the time zone, --country changes it)' : ''}`;

const format = (n, r, options) => new Intl.NumberFormat(r.locale, { style: 'currency', currency: r.currency, useGrouping: false, ...options });
const plain = (s) => s.replace(/[\u00a0\u202f]/g, ' ').replace(/[\u200e\u200f\u061c]/g, '').replace(/￥/g, '¥').trim();

/** 65 → "$65", 12.5 → "$12.50" or "12,50 €". */
const money = (n, r) => plain(format(n, r, Number.isInteger(n) ? { minimumFractionDigits: 0 } : {}).format(n));

/** "$1,299", "1.299,00 €" or "12.50" → a number. Throws if it is no amount, or if it could be two. */
function parseAmount(text, r) {
  const fail = (why) => { throw new Error(`"${text}" is not a price${why}`); };
  const part = (type, options, locale = r.locale) => format(0, { ...r, locale }, options).formatToParts(1.5).find((p) => p.type === type)?.value;
  const symbols = ['symbol', 'narrowSymbol', 'code'].flatMap((currencyDisplay) => [r.locale, 'en'].map((l) => part('currency', { currencyDisplay }, l)))
    .map((s) => plain(s).toLowerCase()).sort((a, b) => b.length - a.length);
  let s = plain(String(text)).toLowerCase();
  const symbol = symbols.find((c) => s.startsWith(c) || s.endsWith(c));
  if (symbol) s = (s.startsWith(symbol) ? s.slice(symbol.length) : s.slice(0, -symbol.length)).trim();
  if (/^\d{1,3}(?:[ '’]\d{3})+(?:[.,]\d+)?$/.test(s)) s = s.replace(/[ '’]/g, '');
  if (/^\d{1,2}(?:,\d{2})+,\d{3}(?:\.\d+)?$/.test(s)) s = s.replace(/,/g, ''); // 1,29,999 in India
  if (/^\d+(?:\.\d{1,2})?$/.test(s)) return Number(s);
  // Thousands marks, then another mark for the decimals: 1,299.50 or 1.299,50
  const [, , , last] = /^\d{1,3}(?:([.,])\d{3})(\1\d{3})*([.,])\d{1,3}$/.exec(s) || [];
  if (last && s.indexOf(last) === s.lastIndexOf(last)) return Number(s.replace(last === '.' ? /,/g : /\./g, '').replace(',', '.'));
  if (/^\d{1,3}([.,])\d{3}(?:\1\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, ''));
  const [, whole, mark, rest] = /^(\d*)([.,])(\d+)$/.exec(s) || [];
  if (!mark) return fail('');
  const decimal = part('decimal', { minimumFractionDigits: 1 });
  if (rest.length === 3 && whole) {
    if (mark !== decimal && whole.length <= 3) return Number(whole + rest);
    if (format(0, r).resolvedOptions().maximumFractionDigits < 3) fail(`: write ${whole}${rest} or ${whole}.${rest.slice(0, 2)}`);
  }
  if (mark === ',' && decimal !== ',') fail(''); // 12,50 is no amount in the US
  return Number(`${whole}.${rest}`);
}

/** The amount at the start of a text such as "$70 OBO" or "70 € (VB)", or NaN. */
function leadingAmount(text, r) {
  const words = String(text ?? '').trim().split(/\s+/);
  for (let n = words.length; n > 0; n--) {
    let amount;
    try { amount = parseAmount(words.slice(0, n).join(' ').replace(/[,.;]$/, ''), r); } catch { continue; } // try a shorter part
    // "65 €" is not 65 dollars, but "$65 USD" is.
    const code = (words[n] ?? '').replace(/[^\p{L}\p{Sc}]/gu, '');
    const foreign = /^\p{Sc}/u.test(words[n] ?? '') || (code !== r.currency && Intl.supportedValuesOf('currency').includes(code));
    return foreign ? NaN : amount;
  }
  return NaN;
}

/** Saved files belong to a country. A currency alone doesn't tell which one. */
function needCountry(r) {
  if (!r.country) throw new Error('the country is not known. Add --country with the two-letter code');
  return r;
}

/**
 * Run a calculation that is written for amounts in dollars in another currency: divide the
 * amounts by the step, and multiply every number in the result.
 */
function inSteps(calculate, opts, keys, { step }) {
  const back = (n) => Math.round(n * step * 100) / 100;
  if (step === 1) return calculate(opts);
  const small = Object.fromEntries(Object.entries(opts).map(([k, v]) => [k, keys.includes(k) && typeof v === 'number' ? v / step : v]));
  return Object.fromEntries(Object.entries(calculate(small)).map(([k, v]) => [k, typeof v === 'number' ? back(v) : v]));
}

/** Part of a file name, so that prices from two countries never mix. US files keep their names. */
const fileSuffix = (country = 'US') => (country === 'US' ? '' : `.${country.toLowerCase()}`);

/** The hidden line in a listing file that says where its prices are from, and how to read it back. */
const LISTING_DATA = /^<!-- marketplace (\{.*\}) -->[ \t]*$/m;
const listingData = ({ country, currency }, more) => `<!-- marketplace ${JSON.stringify({ country, currency, ...more }).replace(/>/g, '\\u003e')} -->`;
function listingValues(markdown) {
  const [, json] = LISTING_DATA.exec(markdown) || [];
  if (!json) return {};
  try { return JSON.parse(json); } catch { throw new Error('the "<!-- marketplace" line in the listing file is damaged. Copy LISTING_DATA from listing-fields.js again'); }
}
const listingRegion = (markdown) => (LISTING_DATA.test(markdown) ? regionOf(listingValues(markdown)) : savedRegion());

/** The eBay item number and site in a link, or null. Only real eBay sites count. */
function ebayItem(link) {
  const [, site, id] = /^https:\/\/(?:www\.|m\.)?(ebay\.[a-z.]+)\/itm\/(?:[^/?#]+\/)?(\d+)(?:[/?#]|$)/i.exec(String(link ?? '').trim()) || [];
  return id && Object.values(EBAY).includes(site.toLowerCase()) ? { id, site: site.toLowerCase(), url: `https://www.${site.toLowerCase()}/itm/${id}` } : null;
}

module.exports = { leadingAmount, needCountry, regionOf, savedRegion, countryOfZone, describe, money, parseAmount, inSteps, fileSuffix, listingData, listingValues, listingRegion, LISTING_DATA, ebayItem, CURRENCY, EBAY, STEP };
