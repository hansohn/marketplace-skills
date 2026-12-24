'use strict';

/**
 * Sold-price providers (docs/adr/0013). To add one, write a file beside this one that
 * exports the fields below, and register it here. No other file changes.
 *
 *   name       shown to the user and saved as the source
 *   keyName    the setting that holds the API key
 *   signupUrl  where to get a key
 *   fetchSold(query, key, { fetchFn, wait }) → { sales, remaining }
 *     sales      [{ date: 'YYYY-MM-DD', title, condition, price, shipping?, priceUnknown?, url? }]
 *                Prices are in USD. priceUnknown says why `price` is not the real sale price.
 *                shipping is what the buyer paid on top: 0 when free, left out when unknown.
 *     remaining  searches left, or null
 *     Throw an Error without the key in it. Set err.fatal when later searches would fail too.
 */
const PROVIDERS = {
  compsniper: require('./compsniper'),
};

function getProvider(id) {
  const key = (id || 'compsniper').toLowerCase();
  if (!Object.hasOwn(PROVIDERS, key)) throw new Error(`SOLD_PRICE_PROVIDER "${id}" is unknown. Use one of: ${Object.keys(PROVIDERS).join(', ')}`);
  return PROVIDERS[key];
}

module.exports = { getProvider, PROVIDERS };
