'use strict';

const path = require('path');
const { loadSettings, settingsFile } = require('../settings');

/**
 * Sold-price providers (docs/adr/0013). To add one, write a file beside this one that
 * exports the fields below, and register it here. No other file changes.
 *
 *   name       shown to the user and saved as the source
 *   keyName    the setting that holds the API key
 *   signupUrl  where to get a key
 *   ebaySites  the eBay sites that it covers, for example ['ebay.com']
 *   fetchSold(query, key, { ebaySite, fresh, fetchFn, wait }) → { sales, remaining }
 *     fresh      true for sales of new items, else only used ones.
 *     sales      [{ date: 'YYYY-MM-DD', title, condition, price, currency, shipping?, priceUnknown?, url? }]
 *                Never convert a price. priceUnknown says why `price` is not the real sale price.
 *                shipping is what the buyer paid on top: 0 when free, left out when unknown.
 *     remaining  searches left, or null
 *     Throw an Error without the key in it. Set err.fatal when later searches would fail too.
 *
 * Optional, for finding items to buy. The errors work the same way.
 *   searchListings({ site, ebaySite, query, near, radiusMiles?, radiusKm?, maxPrice, sold? }, key, { fetchFn, wait }) → { listings, remaining }
 *     site       'facebook' or 'ebay'. near is 'latitude,longitude' or a city name.
 *     sold       true for used Facebook items that the seller marked as sold. Their price is the last asking price.
 *   fetchListing(link, key, { fetchFn, wait }) → { listing, remaining }
 *     listing    { site, id, url, title, price, currency, photos: [url], previousPrice?, priceUnknown?, condition?,
 *                  status?, listedAt?, place?, pickup?, shipping?, acceptsOffers?,
 *                  description?, sellerNotes?, details?, seller?: { joined?, rating?, ratings? } }
 *                A missing field means "not known". The last four come only from fetchListing.
 *                Never return the seller's name, id or profile link.
 */
const PROVIDERS = {
  compsniper: require('./compsniper'),
};

/** 'latitude,longitude' → [latitude, longitude], or null for anything else. */
function coordinates(text) {
  const [, lat, lon] = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text ?? '') || [];
  return lat !== undefined && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [Number(lat), Number(lon)] : null;
}

function getProvider(id) {
  const key = (id || 'compsniper').toLowerCase();
  if (!Object.hasOwn(PROVIDERS, key)) throw new Error(`SOLD_PRICE_PROVIDER "${id}" is unknown. Use one of: ${Object.keys(PROVIDERS).join(', ')}`);
  return PROVIDERS[key];
}

/** The chosen provider and its key. Without a key, the error tells the user how to set one. */
function connect(outcome, settings = loadSettings()) {
  const provider = getProvider(settings.SOLD_PRICE_PROVIDER);
  const key = settings[provider.keyName];
  if (key) return { provider, key };
  const file = settingsFile();
  throw new Error(`${provider.keyName} is not set, so ${outcome}.\n`
    + `  1. Create a free account and an API key at ${provider.signupUrl}\n`
    + `  2. Create the private settings file:\n`
    + `       mkdir -p "${path.dirname(file)}" && touch "${file}" && chmod 600 "${file}"\n`
    + `  3. Open the file and add this line: ${provider.keyName}=your-key`);
}

/** The eBay site to search for a region. Throws, before a request is used, if there is none. */
function ebaySiteFor(provider, { name, ebay }) {
  const why = !ebay ? `eBay has no site for ${name ?? 'this country'}` : !provider.ebaySites?.includes(ebay) ? `${provider.name} does not cover ${ebay}` : null;
  if (why) throw Object.assign(new Error(`${why}. ${provider.name} covers: ${(provider.ebaySites || []).join(', ')}`), { fatal: true, notCovered: true });
  return ebay;
}

module.exports = { ebaySiteFor, connect, coordinates, getProvider, PROVIDERS };
