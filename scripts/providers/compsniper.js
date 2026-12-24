'use strict';

/**
 * compsniper.js — fetch used sold prices from the CompSniper API (docs/adr/0012).
 * One search costs one request of the monthly quota. Only the item name is sent.
 */

const ENDPOINT = 'https://api.compsniper.com/v1/scrape';
const RETRYABLE = ['rate_limited', 'server_error', 'upstream_blocked', 'upstream_unavailable', 'server_busy'];
const amount = (v) => (v !== null && v !== '' && Number(v) >= 0 ? Number(v) : undefined);

/** One API item → a sale. See index.js for the format. */
function toSale(it) {
  const sale = {
    date: it.endedAt, title: it.title, condition: it.condition || 'Used', // the search asks for used items only
    price: amount(it.soldPrice), url: it.url,
  };
  if (it.shippingType === 'free') sale.shipping = 0;
  else if (it.shippingType !== 'pickup' && amount(it.shippingPrice)) sale.shipping = amount(it.shippingPrice);
  if (it.bestOfferAccepted) {
    // soldPrice is the asking price here. Use the accepted price when it is known.
    const accepted = it.acceptedOfferPriceStatus === 'found' && (it.acceptedOfferPriceCurrency || 'USD') === 'USD'
      ? amount(it.acceptedOfferPrice) : undefined;
    if (accepted) sale.price = accepted;
    else sale.priceUnknown = 'best offer accepted';
  }
  if ((it.soldCurrency || 'USD') !== 'USD') sale.priceUnknown = 'not in USD';
  return sale;
}

async function fetchSold(query, key, { fetchFn = fetch, wait = (s) => new Promise((r) => setTimeout(r, s * 1000)) } = {}) {
  // A malformed key makes fetch throw an error that contains the key.
  if (!/^[\x21-\x7e]+$/.test(key)) {
    throw Object.assign(new Error('CompSniper: COMPSNIPER_API_KEY has a space or line break in it. Set it again.'), { fatal: true });
  }
  const url = `${ENDPOINT}?${new URLSearchParams({ keyword: query, itemCondition: 'used', count: 240, bestOfferPrice: true })}`;
  for (let attempt = 1; ; attempt++) {
    // redirect: never send the key to another host.
    const res = await fetchFn(url, { headers: { Authorization: `Bearer ${key}` }, redirect: 'error', signal: AbortSignal.timeout(60_000) });
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      if (!Array.isArray(body.items)) throw new Error('CompSniper sent a reply without items');
      return { sales: body.items.map(toSale), remaining: res.headers.get('x-usage-remaining') };
    }
    if (RETRYABLE.includes(body.code) && attempt < 3) {
      await wait(Math.min(Number(res.headers.get('retry-after')) || 5 * attempt, 60));
      continue;
    }
    const why = {
      unauthorized: 'the key was refused. Check COMPSNIPER_API_KEY.',
      quota_exceeded: `the monthly quota is used up${body.reset_at ? ` until ${body.reset_at}` : ''}.`,
      payment_required: 'the subscription payment failed.',
    }[body.code];
    const detail = `${body.code || `HTTP ${res.status}`}${body.error ? ` (${body.error})` : ''}`;
    const err = new Error(`CompSniper: ${why || detail.replaceAll(key, '[key]')}`); // the service can echo the key
    err.fatal = Boolean(why);
    throw err;
  }
}

module.exports = { name: 'CompSniper', keyName: 'COMPSNIPER_API_KEY', signupUrl: 'https://compsniper.com', fetchSold };
