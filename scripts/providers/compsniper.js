'use strict';

/**
 * compsniper.js — sold prices and active listings from the CompSniper API (docs/adr/0012).
 * Each successful request costs one of the monthly quota. Only the search itself is sent.
 */

const { ebayItem } = require('../regions');

const API = 'https://api.compsniper.com/v1/';
const RETRYABLE = ['rate_limited', 'server_error', 'upstream_blocked', 'upstream_unavailable', 'server_busy', 'item_details_unavailable', 'item_details_rate_limited'];
const amount = (v) => (v !== null && v !== '' && Number(v) >= 0 ? Number(v) : undefined);

/**
 * Outside the US, eBay mixes in items from abroad, with their import shipping. They are not the local
 * market. The service can't filter for Canada and Spain, and its itemLocation=domestic changed nothing.
 */
const SELLER_COUNTRY = { 'ebay.co.uk': 'GB', 'ebay.com.au': 'AU', 'ebay.de': 'DE', 'ebay.fr': 'FR', 'ebay.it': 'IT' };
const sellersIn = (ebaySite) => (SELLER_COUNTRY[ebaySite] ? { sellerCountry: SELLER_COUNTRY[ebaySite] } : {});

/** "Gebraucht | Privat" → "Gebraucht": some sites add the kind of seller. */
const plainCondition = (text) => text?.split(' | ')[0];

/** One API item → a sale. See index.js for the format. */
function toSale(it, fresh) {
  const sale = {
    date: it.endedAt, title: it.title, condition: plainCondition(it.condition) || (fresh ? 'New' : 'Used'), // what the search asked for
    price: amount(it.soldPrice), currency: it.soldCurrency || 'USD', url: it.url,
  };
  if (it.shippingType === 'free') sale.shipping = 0;
  else if (it.shippingType !== 'pickup' && amount(it.shippingPrice)) sale.shipping = amount(it.shippingPrice);
  if (it.bestOfferAccepted) {
    // soldPrice is the asking price here. Use the accepted price when it is known.
    const accepted = it.acceptedOfferPriceStatus === 'found' && (it.acceptedOfferPriceCurrency || 'USD') === sale.currency
      ? amount(it.acceptedOfferPrice) : undefined;
    if (accepted) sale.price = accepted;
    else sale.priceUnknown = 'best offer accepted';
  }
  return sale;
}

/** GET one endpoint. @returns {Promise<{body: object, remaining: string|null}>} */
async function request(path, params, key, { fetchFn = fetch, wait = (s) => new Promise((r) => setTimeout(r, s * 1000)) } = {}) {
  // A malformed key makes fetch throw an error that contains the key.
  if (!/^[\x21-\x7e]+$/.test(key)) {
    throw Object.assign(new Error('CompSniper: COMPSNIPER_API_KEY has a space or line break in it. Set it again.'), { fatal: true });
  }
  const url = `${API}${path}?${new URLSearchParams(params)}`;
  for (let attempt = 1; ; attempt++) {
    // redirect: never send the key to another host.
    const res = await fetchFn(url, { headers: { Authorization: `Bearer ${key}` }, redirect: 'error', signal: AbortSignal.timeout(60_000) });
    const body = await res.json().catch(() => ({}));
    if (res.ok) return { body, remaining: res.headers.get('x-usage-remaining') };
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

async function requestItems(path, params, key, io) {
  const { body, remaining } = await request(path, params, key, io);
  if (!Array.isArray(body.items)) throw new Error('CompSniper sent a reply without items');
  return { items: body.items, remaining };
}

async function fetchSold(query, key, { ebaySite = 'ebay.com', fresh, ...io } = {}) {
  const { items, remaining } = await requestItems('scrape', { keyword: query, ebaySite, ...sellersIn(ebaySite), itemCondition: fresh ? 'new' : 'used', count: 240, bestOfferPrice: true }, key, io);
  return { sales: items.map((it) => toSale(it, fresh)), remaining };
}

/** Drop unknown values, so that a missing field always means "not known". */
const known = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));

// Both sites' replies name the seller. These functions choose fields one by one, so names,
// ids and profile links never reach a saved file.

function fromFacebook(it) {
  const methods = it.deliveryTypes || [];
  return known({
    site: 'facebook', id: it.itemId, url: `https://www.facebook.com/marketplace/item/${it.itemId}/`,
    title: it.title, price: amount(it.price), currency: it.currency || 'USD', previousPrice: amount(it.previousPrice),
    priceUnknown: amount(it.price) === 0 ? 'free, or the seller wants a message' : undefined,
    condition: it.condition, status: it.status, listedAt: it.listedAt,
    place: it.location?.text || [it.city, it.state].filter(Boolean).join(', ') || it.locationName,
    pickup: methods.length ? methods.some((m) => m !== 'shipping') : undefined,
    shipping: amount(it.shippingPrice),
    photos: it.photos || (it.imageUrl ? [it.imageUrl] : []),
  });
}

function fromEbay(it, ebaySite) {
  const range = amount(it.currentPriceMax) > amount(it.currentPrice);
  return known({
    site: 'ebay', id: it.itemId, url: `https://www.${ebaySite}/itm/${it.itemId}`,
    title: it.title, price: amount(it.currentPrice ?? it.price), currency: it.currentCurrency || it.currency || 'USD',
    priceUnknown: /^auction/.test(it.buyingFormat) ? 'auction, current bid' : range ? 'price range' : undefined,
    condition: plainCondition(it.condition), status: it.status === 'active' || it.listingType === 'active' ? 'available' : it.status,
    listedAt: it.startDate,
    pickup: it.shippingType === 'pickup' || undefined, // other listings do not say whether pickup is possible
    shipping: it.shippingType === 'free' ? 0 : it.shippingType === 'paid' ? amount(it.shippingPrice) : undefined,
    acceptsOffers: it.acceptsOffers,
    photos: it.images || [it.fullResThumbnailUrl || it.thumbnailUrl].filter(Boolean),
  });
}

/** eBay replies give only the seller's country, so only Facebook can search near a place. */
async function searchListings({ site, ebaySite = 'ebay.com', query, near, radiusMiles, radiusKm, maxPrice, sold }, key, io) {
  if (site === 'ebay') {
    const params = known({ keyword: query, ebaySite, ...sellersIn(ebaySite), sold: false, itemCondition: 'used', count: 60, maxPrice });
    const { items, remaining } = await requestItems('scrape', params, key, io);
    return { listings: items.map((it) => fromEbay(it, ebaySite)), remaining };
  }
  if (site !== 'facebook') throw new Error(`CompSniper search does not cover "${site}". Use facebook or ebay.`);
  if (!near?.trim()) throw new Error('a Facebook search needs a place: a city name, or latitude,longitude');
  const [, latitude, longitude] = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(near) || [];
  // Many cities share a name, so do not guess by dropping the state.
  if (!latitude && near.includes(',')) throw new Error(`"${near.trim()}" is not a place that Facebook search takes. Use only the city name from its Marketplace address, or latitude,longitude.`);
  const place = latitude ? { latitude, longitude } : { location: near.trim().toLowerCase().replace(/\s+/g, '') };
  const { items, remaining } = await requestItems('facebook/listings', known({ keyword: query, ...place, radiusMiles, radiusKm, maxPrice, ...(sold && { status: 'sold', condition: 'used_like_new,used_good,used_fair' }) }), key, io);
  return { listings: items.map(fromFacebook), remaining };
}

/** One listing in full, from its link. */
async function fetchListing(link, key, io) {
  const facebook = /^https:\/\/(?:www\.|m\.|web\.)?facebook\.com\/marketplace\/item\/(\d+)(?:[/?#]|$)/i.exec(link.trim());
  const ebay = ebayItem(link);
  if (!facebook && !ebay) {
    throw new Error('that is not a listing link. Use facebook.com/marketplace/item/<number> or ebay.com/itm/<number>. Open a short share link in a browser to get the full one.');
  }
  const itemId = facebook ? facebook[1] : ebay.id;
  const { body, remaining } = await request(facebook ? 'facebook/item' : 'items/details', { itemId }, key, io);
  if (!body.title) throw new Error('CompSniper sent a reply without a listing');
  const listing = known({
    ...(facebook ? fromFacebook({ ...body, itemId }) : fromEbay({ ...body, itemId }, ebay.site)),
    description: body.description, sellerNotes: body.sellerNotes,
    details: body.itemSpecifics || (body.attributes && Object.fromEntries(body.attributes.map((a) => [a.name, a.value]))),
  });
  if (facebook && body.seller) {
    listing.seller = known({ joined: body.seller.joinedAt?.slice(0, 4), rating: amount(body.seller.ratingAverage), ratings: amount(body.seller.ratingCount) });
  }
  return { listing, remaining };
}

module.exports = {
  name: 'CompSniper', ebaySites: ['ebay.com', 'ebay.co.uk', 'ebay.ca', 'ebay.com.au', 'ebay.de', 'ebay.fr', 'ebay.it', 'ebay.es'],
  keyName: 'COMPSNIPER_API_KEY', signupUrl: 'https://compsniper.com', fetchSold, searchListings, fetchListing,
};
