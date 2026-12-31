'use strict';
process.env.TZ = 'America/Phoenix'; // a user in the US
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');
const { connect, getProvider, PROVIDERS } = require('./providers');
const { loadSettings, settingsFile } = require('./settings');
const { conditionGroup, fetchAll, findSaved, findSimilar, formatRows, parseArgs, slugify, toComps } = require('./sold-comps');
const { selectComps } = require('./price');
const { regionOf } = require('./regions');
const fs = require('fs');
const os = require('os');
const path = require('path');

const item = (o) => ({ title: 'Strider 12 Sport', condition: 'Pre-Owned', soldPrice: '99.99', soldCurrency: 'USD', shippingPrice: '0.00', shippingType: 'free', endedAt: '2026-12-17', bestOfferAccepted: false, ...o });
const reply = (status, body, headers = {}) => ({ ok: status === 200, status, json: async () => body, headers: new Headers(headers) });
const wait = async () => {};
const provider = getProvider();
const { fetchSold, searchListings, fetchListing } = provider;

test('converts sales, and uses the accepted price of a best offer only when it is known', async () => {
  const items = [
    item({ shippingPrice: '4.99', shippingType: 'paid' }),
    item({ bestOfferAccepted: true, acceptedOfferPriceStatus: 'found', acceptedOfferPrice: '60.00', acceptedOfferPriceCurrency: 'USD' }),
    item({ bestOfferAccepted: true, acceptedOfferPriceStatus: 'pending' }),
    item({ soldCurrency: 'CAD' }),
    item({ soldPrice: null }),
    item({ shippingType: 'pickup' }),
    item({ shippingType: undefined, shippingPrice: '7.00' }),
  ];
  const comps = toComps((await fetchSold('a', 'k', { fetchFn: async () => reply(200, { items }) })).sales);
  assert.deepStrictEqual([comps[0].date, comps[0].price, comps[0].group], ['Dec 17, 2026', 99.99, 'used']);
  assert.strictEqual(comps.length, 6);
  assert.deepStrictEqual([comps[0].shipping, comps[1].shipping, comps[4].shipping, comps[5].shipping], [4.99, 0, undefined, 7]);
  assert.deepStrictEqual(selectComps(comps).kept.map((c) => c.price), [99.99, 60, 99.99, 99.99]);
});

test('sends the key only as a header, and refuses redirects', async () => {
  let call;
  await fetchSold('Strider 12"', 'cs_live_x', { fetchFn: async (url, opts) => { call = { url, opts }; return reply(200, { items: [] }); } });
  assert.match(call.url, /^https:\/\/api\.compsniper\.com\/v1\/scrape\?keyword=Strider\+12%22&ebaySite=ebay\.com&itemCondition=used/);
  assert.ok(!call.url.includes('cs_live_x'));
  assert.ok(!call.url.includes('sellerCountry'), 'a US search stays as it was');
  assert.strictEqual(call.opts.headers.Authorization, 'Bearer cs_live_x');
  assert.strictEqual(call.opts.redirect, 'error');
});

test('retries a busy server, but not a bad key or a used-up quota', async () => {
  let n = 0;
  const busy = async () => (++n < 3 ? reply(503, { code: 'server_busy' }) : reply(200, { items: [] }));
  await fetchSold('a', 'k', { fetchFn: busy, wait });
  assert.strictEqual(n, 3);
  for (const [status, code] of [[401, 'unauthorized'], [429, 'quota_exceeded']]) {
    n = 0;
    await assert.rejects(fetchSold('a', 'k', { fetchFn: async () => { n++; return reply(status, { code }); }, wait }), (e) => e.fatal);
    assert.strictEqual(n, 1);
  }
});

test('a batch saves each item, reuses fresh files, and stops when the quota runs out', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'comps-'));
  const log = [];
  let n = 0;
  const run = (queries, fetchFn, refresh) => fetchAll(queries, { out: dir, refresh, provider, key: 'k', fetchFn: async (...a) => { n++; return fetchFn(...a); }, wait, log: (s) => log.push(s) });
  try {
    const ok = async () => reply(200, { items: [item()] }, { 'x-usage-remaining': '97' });
    assert.deepStrictEqual(await run(['A B', 'C D'], ok), []);
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, 'a-b.json'), 'utf8')).comps.length, 1);
    assert.strictEqual(n, 2);
    await run(['A B'], ok);
    assert.strictEqual(n, 2, 'a fresh file costs no request');
    await run(['A B'], ok, true);
    assert.strictEqual(n, 3, '--refresh fetches again');
    n = 0;
    assert.deepStrictEqual(await run(['E', 'F'], async () => reply(429, { code: 'quota_exceeded' })), ['E', 'F']);
    assert.strictEqual(n, 1);
    assert.deepStrictEqual(await run(['G'], async () => reply(200, { items: [] })), ['G']);
    assert.ok(!fs.existsSync(path.join(dir, 'g.json')));
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('prices saved under a similar name are pointed out, not reused or fetched again', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'similar-'));
  const comps = path.join(dir, 'comps');
  fs.mkdirSync(comps);
  const put = (query, days = 1) => fs.writeFileSync(path.join(comps, `${slugify(query)}.json`),
    JSON.stringify({ format: 2, query, capturedAt: new Date(Date.now() - days * 864e5).toISOString(), comps: [{ group: 'used', price: 5 }] }));
  const names = (q) => findSimilar(q, [comps]).map((s) => s.name);
  try {
    put('Strider 12 Sport');
    put('Old Mixer 5', 200);
    put('Bike');
    fs.writeFileSync(path.join(comps, 'damaged.json'), '{');
    assert.deepStrictEqual(names('Strider 12 Sport balance bike'), ['Strider 12 Sport']);
    assert.deepStrictEqual(names('Strider Sport'), ['Strider 12 Sport']);
    assert.deepStrictEqual([names('Strider 14 Sport'), names('Old Mixer 5 red'), names('Red Bike')], [[], [], []]);
    fs.writeFileSync(path.join(comps, 'kitchenaid-artisan.txt'), 'x');
    assert.deepStrictEqual(names('KitchenAid Artisan mixer'), ['kitchenaid-artisan'], 'a Product Research page counts too');
    assert.strictEqual(findSimilar('Strider 12 Sport red', [comps, path.relative('.', comps)]).length, 1, 'one folder is listed once');
    assert.deepStrictEqual(findSimilar('a b', [path.join(dir, 'missing')]), []);
    const env = { PATH: process.env.PATH, TZ: process.env.TZ, XDG_CONFIG_HOME: dir };
    const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, 'sold-comps.js'), ...args], { cwd: dir, env, encoding: 'utf8' });
    const similar = run('Strider 12 Sport balance bike');
    assert.strictEqual(similar.status, 0, similar.stderr);
    assert.match(similar.stdout, /Nothing was fetched[\s\S]*strider-12-sport\.json/);
    assert.match(run('Strider 12 Sport').stdout, /using .*strider-12-sport\.json/);
    fs.writeFileSync(path.join(dir, 'items.csv'), 'Make,Model\nStrider,12 Sport balance bike\n');
    assert.match(run('items.csv').stderr, /API_KEY/, 'a CSV fetches each item by its own name');
    assert.match(run('Strider 12 Sport balance bike', '--refresh').stderr, /API_KEY/, '--refresh goes to the provider');
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('parseArgs reads the flags', () => {
  assert.deepStrictEqual(parseArgs(['x', '--copy', '--refresh']), { out: 'comps', target: 'x', copy: true, refresh: true });
});

test('different items do not share a file', () => {
  const names = ['Samsung Galaxy S21', 'Samsung Galaxy S21+', 'ソニー', '任天堂'];
  assert.strictEqual(new Set(names.map(slugify)).size, 4);
  assert.strictEqual(slugify('Strider 12 Sport'), 'strider-12-sport');
});

test('a malformed key is refused without printing it', async () => {
  await assert.rejects(fetchSold('a', 'cs_live_se\ncret', { fetchFn: async () => assert.fail('no request') }),
    (e) => e.fatal && !/cs_live|cret/.test(e.message));
});

test('used grades count as used', () => {
  assert.deepStrictEqual(['Like New', 'Very Good', 'Good', 'Acceptable', 'Brand New', 'New (Other)', 'For parts or not working'].map(conditionGroup),
    ['used', 'used', 'used', 'used', 'new', 'new', 'parts']);
});

test('reuses only saved files that can price the item', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'comps-'));
  const other = path.join(dir, 'other');
  fs.mkdirSync(other);
  const put = (d, slug, days, comp) => fs.writeFileSync(path.join(d, `${slug}.json`),
    JSON.stringify({ format: 2, capturedAt: new Date(Date.now() - days * 864e5).toISOString(), comps: [{ group: 'used', price: 5, ...comp }] }));
  try {
    put(dir, 'old', 200);
    put(dir, 'new-only', 1, { group: 'new' });
    put(dir, 'pending', 1, { priceUnknown: 'best offer accepted' });
    put(other, 'elsewhere', 1);
    fs.writeFileSync(path.join(dir, 'research.txt'), 'x');
    // Saved before free shipping was recorded: usable, but fetched again.
    fs.writeFileSync(path.join(dir, 'format-1.json'), JSON.stringify({ capturedAt: new Date().toISOString(), comps: [{ group: 'used', price: 5 }] }));
    assert.deepStrictEqual(findSaved('format 1', [dir]), { file: path.join(dir, 'format-1.json'), old: true });
    const state = (q) => { const s = findSaved(q, [dir, other]); return s && s.old; };
    assert.deepStrictEqual(['old', 'new only', 'pending', 'elsewhere', 'research'].map(state), [true, null, null, false, false]);

    // The quota runs out on the first item. Items with fresh prices still succeed.
    let n = 0;
    const failed = await fetchAll(['old', 'elsewhere', 'new only', 'research'], { out: dir, dirs: [dir, other], provider, key: 'k', log: () => {}, fetchFn: async () => { n++; return reply(429, { code: 'quota_exceeded' }); } });
    assert.deepStrictEqual([failed, n], [['old', 'new only'], 1]);
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('every provider has the fields that sold-comps.js uses', () => {
  for (const p of Object.values(PROVIDERS)) {
    assert.deepStrictEqual([typeof p.name, typeof p.keyName, typeof p.fetchSold], ['string', 'string', 'function']);
    assert.match(p.signupUrl, /^https:/);
  }
  assert.throws(() => getProvider('nope'), /unknown.*compsniper/);
  assert.throws(() => getProvider('constructor'), /unknown/);
});

test('settings come from the private file, and an environment variable wins', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'config-'));
  const warnings = [];
  const load = (env) => loadSettings({ XDG_CONFIG_HOME: dir, ...env }, (m) => warnings.push(m)).SOME_KEY;
  try {
    assert.strictEqual(load(), undefined);
    const file = settingsFile({ XDG_CONFIG_HOME: dir });
    fs.mkdirSync(path.dirname(file));
    fs.writeFileSync(file, '# note\nSOME_KEY="from file"\n', { mode: 0o600 });
    assert.deepStrictEqual([load(), load({ SOME_KEY: '' }), load({ SOME_KEY: 'env' })], ['from file', 'from file', 'env']);
    fs.writeFileSync(file, '\uFEFFSOME_KEY=bom\n');
    assert.strictEqual(load(), 'bom');
    assert.strictEqual(warnings.length, 0);
    if (process.platform !== 'win32') {
      fs.chmodSync(file, 0o644);
      load();
      assert.match(warnings[0], /chmod 600/);
      assert.ok(!warnings[0].includes('from file'));
    }
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('each country uses its own eBay site, currency and file', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'comps-'));
  const urls = [];
  const items = [item({ condition: 'Gebraucht | Privat', soldCurrency: 'GBP', shippingType: 'paid', shippingPrice: '4.99' }), item({ soldCurrency: 'USD' }), item({ soldCurrency: 'GBP', bestOfferAccepted: true, acceptedOfferPriceStatus: 'found', acceptedOfferPrice: '60.00', acceptedOfferPriceCurrency: 'USD' })];
  const get = (country, extra) => fetchAll(['Strider'], { out: dir, region: regionOf({ country }), provider, key: 'k', fetchFn: async (url) => { urls.push(new URL(url)); return reply(200, { items }); }, log: () => {}, ...extra });
  try {
    await get('GB');
    assert.deepStrictEqual(['ebaySite', 'sellerCountry'].map((k) => urls[0].searchParams.get(k)), ['ebay.co.uk', 'GB']);
    assert.deepStrictEqual(fs.readdirSync(dir), ['strider.gb.json']);
    const saved = JSON.parse(fs.readFileSync(path.join(dir, 'strider.gb.json'), 'utf8'));
    assert.deepStrictEqual([saved.country, saved.currency, saved.source], ['GB', 'GBP', 'ebay.co.uk sold listings, by CompSniper']);
    assert.strictEqual(saved.comps[0].condition, 'Gebraucht');
    assert.deepStrictEqual(saved.comps.map((c) => c.priceUnknown), [undefined, 'not in GBP', 'best offer accepted']);
    assert.match(formatRows(saved), /£99\.99 \+ £4\.99 shipping[\s\S]*\$99\.99 free shipping \(not in GBP\)/);
    assert.ok(findSaved('Strider', [dir], 'GB'));
    assert.strictEqual(findSaved('Strider', [dir]), null, 'British prices never price an item in the US');
    assert.strictEqual(findSimilar('Strider Sport 12', [dir], 'US').length, 0);
    const lines = [];
    for (const [country, why] of [['AT', /does not cover ebay\.at/], ['BR', /no site for Brazil/]]) {
      assert.deepStrictEqual(await get(country, { log: (l) => lines.push(l) }), ['Strider']);
      assert.match(lines.at(-1), why);
    }
    assert.strictEqual(urls.length, 1, 'a country that is not covered uses no request');
    await get('DE', { log: (l) => lines.push(l) });
    assert.match(lines.at(-1), /3 sales found: 3 not in EUR/);
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('conditions are read in the languages of the eBay sites', () => {
  const groups = {
    parts: ['For parts or not working', 'Als Ersatzteil / defekt', 'Pour pièces détachées', 'Per parti di ricambio', 'Para piezas o no funciona'],
    used: ['Pre-Owned', 'Gebraucht', 'Neuwertig', 'Occasion', 'Comme neuf', 'Usato', 'Come nuovo', 'Usado', 'De segunda mano', 'Generalüberholt'],
    new: ['Brand New', 'Neu', 'Neu: Sonstige (siehe Artikelbeschreibung)', 'Neuf', 'Nuovo', 'Nuevo'],
  };
  for (const [group, names] of Object.entries(groups)) for (const name of names) assert.strictEqual(conditionGroup(name), group, name);
  const group = (condition, currency) => toComps([{ title: 'T', price: 5, condition }], currency)[0].group;
  assert.strictEqual(group('Jak nowy', 'EUR'), 'used', 'the provider returns used items only');
  assert.strictEqual(group('Graded', 'USD'), 'unknown', 'as before in the US');
});

test('an error from the service never shows the key', async () => {
  await assert.rejects(fetchSold('a', 'cs_live_secret', { fetchFn: async () => reply(400, { code: 'bad_request', error: 'bad cs_live_secret' }) }),
    (e) => /bad_request/.test(e.message) && !e.message.includes('cs_live_secret'));
});

const SELLER = { id: '100001', name: 'Pat Q. Seller', profileUrl: 'https://www.facebook.com/marketplace/profile/100001/', pictureUrl: 'https://example.com/pat.jpg', joinedAt: '2015-08-06T04:35:42.000Z', ratingAverage: 5, ratingCount: 12 };
const fbItem = (o) => ({ itemId: '123', title: 'Strider bike', price: 40, currency: 'USD', previousPrice: 55, status: 'available', city: 'Phoenix', state: 'AZ', imageUrl: 'https://example.com/1.jpg', listedAt: '2026-12-12T18:32:36.000Z', sellerName: SELLER.name, sellerId: SELLER.id, deliveryTypes: ['in_person'], ...o });
const ebayItem = (o) => ({ itemId: '456', title: 'Strider 12 Sport', condition: 'Pre-Owned', listingType: 'active', currentPrice: '85.00', currentPriceMax: null, currentCurrency: 'USD', shippingType: 'paid', shippingPrice: '20.03', sellerUsername: 'pat-seller', acceptsOffers: true, buyingFormat: null, thumbnailUrl: 'https://example.com/2.jpg', ...o });
const answer = (body) => { const calls = []; return { calls, fetchFn: async (url) => { calls.push(new URL(url)); return reply(200, body, { 'x-usage-remaining': '90' }); } }; };

test('a Facebook search sends the place and filters, and drops the seller', async () => {
  const io = answer({ items: [fbItem(), fbItem({ price: 0 }), fbItem({ currency: 'CAD' }), fbItem({ deliveryTypes: ['shipping'], previousPrice: null })] });
  const { listings, remaining } = await searchListings({ site: 'facebook', query: 'strider', near: 'San Francisco', radiusMiles: 25, maxPrice: 150 }, 'k', io);
  assert.strictEqual(io.calls[0].pathname, '/v1/facebook/listings');
  assert.deepStrictEqual(Object.fromEntries(io.calls[0].searchParams), { keyword: 'strider', location: 'sanfrancisco', radiusMiles: '25', maxPrice: '150' });
  assert.strictEqual(remaining, '90');
  assert.deepStrictEqual(listings[0], { site: 'facebook', id: '123', url: 'https://www.facebook.com/marketplace/item/123/', title: 'Strider bike', price: 40, currency: 'USD', previousPrice: 55, status: 'available', listedAt: '2026-12-12T18:32:36.000Z', place: 'Phoenix, AZ', pickup: true, photos: ['https://example.com/1.jpg'] });
  assert.deepStrictEqual(listings.slice(1, 3).map((l) => [l.priceUnknown, l.currency]), [['free, or the seller wants a message', 'USD'], [undefined, 'CAD']]);
  assert.strictEqual(listings[3].pickup, false);
  assert.ok(!('previousPrice' in listings[3]));
});

test('a Facebook search takes coordinates, and needs a place', async () => {
  const io = answer({ items: [] });
  await searchListings({ site: 'facebook', query: 'a', near: '33.45, -112.07' }, 'k', io);
  assert.deepStrictEqual(Object.fromEntries(io.calls[0].searchParams), { keyword: 'a', latitude: '33.45', longitude: '-112.07' });
  const km = answer({ items: [] });
  await searchListings({ site: 'facebook', query: 'a', near: '53.8,-1.55', place: 'Leeds, UK', radiusKm: 40 }, 'k', km);
  assert.deepStrictEqual(Object.fromEntries(km.calls[0].searchParams), { keyword: 'a', latitude: '53.8', longitude: '-1.55', radiusKm: '40' }, 'the name of the place is not sent');
  for (const near of [undefined, '  ']) await assert.rejects(searchListings({ site: 'facebook', query: 'a', near }, 'k', io), /needs a place/);
  await assert.rejects(searchListings({ site: 'facebook', query: 'a', near: 'Phoenix, AZ' }, 'k', io), /only the city name/);
  await assert.rejects(searchListings({ site: 'craigslist', query: 'a', near: 'x' }, 'k', io), /does not cover/);
  assert.strictEqual(io.calls.length, 1);
});

test('an eBay search asks for active listings, never sends the place, and keeps shipping apart', async () => {
  const io = answer({ items: [ebayItem(), ebayItem({ shippingType: 'free', shippingPrice: '0' }), ebayItem({ shippingType: 'unknown', shippingPrice: null }), ebayItem({ buyingFormat: 'auction' }), ebayItem({ currentPriceMax: '99.00' }), ebayItem({ shippingType: 'pickup' }), ebayItem({ buyingFormat: 'auctionWithBIN' })] });
  const { listings } = await searchListings({ site: 'ebay', query: 'strider', near: 'phoenix', maxPrice: 150 }, 'k', io);
  const sent = Object.fromEntries(io.calls[0].searchParams);
  assert.deepStrictEqual([sent.sold, sent.itemCondition, sent.maxPrice], ['false', 'used', '150']);
  assert.ok(!io.calls[0].search.includes('phoenix'));
  assert.deepStrictEqual([listings[0].price, listings[0].status, listings[0].url], [85, 'available', 'https://www.ebay.com/itm/456']);
  assert.deepStrictEqual(listings.map((l) => l.shipping), [20.03, 0, undefined, 20.03, 20.03, undefined, 20.03]);
  assert.deepStrictEqual(listings.map((l) => l.priceUnknown), [undefined, undefined, undefined, 'auction, current bid', 'price range', undefined, 'auction, current bid']);
  assert.strictEqual(listings[5].pickup, true);
});

test('fetchListing reads both sites from a link', async () => {
  let io = answer({ ...fbItem(), condition: 'Used - Good', description: 'Lights are broken', location: { text: 'Phoenix, AZ', latitude: 33.4, longitude: -112 }, photos: ['https://example.com/1.jpg', 'https://example.com/2.jpg'], attributes: [{ name: 'Condition', value: 'Used - Good' }], seller: SELLER });
  let { listing } = await fetchListing('https://www.facebook.com/marketplace/item/123/?ref=share', 'k', io);
  assert.strictEqual(`${io.calls[0].pathname}${io.calls[0].search}`, '/v1/facebook/item?itemId=123');
  assert.deepStrictEqual(listing.seller, { joined: '2015', rating: 5, ratings: 12 });
  assert.deepStrictEqual([listing.description, listing.photos.length, listing.condition], ['Lights are broken', 2, 'Used - Good']);

  io = answer({ itemId: '456', title: 'Strider', status: 'active', price: '50.00', currency: 'USD', condition: 'Used', itemSpecifics: { Brand: 'Strider' }, images: ['https://example.com/3.jpg'], startDate: '2026-12-07T03:37:22.000Z', buyingFormat: 'buyItNow', seller: 'pat-seller' });
  ({ listing } = await fetchListing('https://www.ebay.com/itm/some-title/456?hash=x', 'k', io));
  assert.strictEqual(`${io.calls[0].pathname}${io.calls[0].search}`, '/v1/items/details?itemId=456');
  assert.deepStrictEqual([listing.price, listing.status, listing.details, listing.seller], [50, 'available', { Brand: 'Strider' }, undefined]);
  io = answer({ itemId: '456', title: 'Strider', price: '50.00', currency: 'EUR' });
  ({ listing } = await fetchListing('https://www.ebay.de/itm/456', 'k', io));
  assert.deepStrictEqual([listing.currency, listing.url], ['EUR', 'https://www.ebay.de/itm/456']);
});

test('no seller name, id or link is ever returned', async () => {
  const io = answer({ ...fbItem(), ...ebayItem(), items: [fbItem(), ebayItem()], seller: SELLER });
  const results = [
    await searchListings({ site: 'facebook', query: 'a', near: 'x' }, 'k', io),
    await searchListings({ site: 'ebay', query: 'a' }, 'k', io),
    await fetchListing('https://www.facebook.com/marketplace/item/123', 'k', io),
    await fetchListing('https://www.ebay.com/itm/456', 'k', io),
  ];
  assert.doesNotMatch(JSON.stringify(results), /Pat Q|pat-seller|100001|pat\.jpg/);
});

test('fetchListing refuses other links without a request', async () => {
  const io = { fetchFn: async () => assert.fail('no request') };
  for (const link of ['https://www.facebook.com/share/abc/', 'https://evil.example/?u=facebook.com/marketplace/item/1', 'https://www.ebay.com.evil.example/itm/456', 'http://www.ebay.com/itm/456', '123']) {
    await assert.rejects(fetchListing(link, 'k', io), /not a listing link/);
  }
});

test('connect returns the provider and key, or the steps to set one', () => {
  assert.strictEqual(connect('x', { COMPSNIPER_API_KEY: 'k' }).key, 'k');
  assert.throws(() => connect('no listings were fetched', {}), /COMPSNIPER_API_KEY is not set, so no listings were fetched\.[\s\S]*compsniper\.com[\s\S]*COMPSNIPER_API_KEY=your-key$/);
});

test('a listing without a price is not called free', async () => {
  const { listings } = await searchListings({ site: 'facebook', query: 'a', near: 'x' }, 'k', answer({ items: [fbItem({ price: null })] }));
  assert.ok(!('price' in listings[0]) && !('priceUnknown' in listings[0]));
});

test('listing requests retry a busy service and refuse an incomplete reply', async () => {
  let n = 0;
  const busy = async () => (++n < 2 ? reply(503, { code: 'item_details_unavailable' }) : reply(200, { itemId: '456', title: 'a' }));
  assert.strictEqual((await fetchListing(' https://www.ebay.com/itm/456\n', 'k', { fetchFn: busy, wait })).listing.title, 'a');
  assert.strictEqual(n, 2);
  await assert.rejects(fetchListing('https://www.ebay.com/itm/456', 'k', answer({})), /without a listing/);
  await assert.rejects(searchListings({ site: 'ebay', query: 'a' }, 'k', answer({})), /without items/);
});

test('a new item has its own search and file, which never replace the used sales', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'comps-'));
  const asked = [];
  const go = (condition, more) => fetchAll(['A B'], { out: dir, provider, key: 'k', region: regionOf({ country: 'US' }), wait, log: () => {}, ...more,
    fetchFn: async (url) => { asked.push(new URL(url).searchParams.get('itemCondition')); return reply(200, { items: [item({ condition })] }); } });
  try {
    await go('Pre-Owned');
    assert.strictEqual(findSaved('A B', [dir], 'US', true), null, 'used sales do not price a new item');
    assert.deepStrictEqual(await go(undefined, { fresh: true }), []);
    assert.deepStrictEqual(asked, ['used', 'new']);
    assert.deepStrictEqual(fs.readdirSync(dir).sort(), ['a-b.json', 'a-b.new.json']);
    await go('Pre-Owned'); await go('New', { fresh: true });
    assert.strictEqual(asked.length, 2, 'both are reused');
    for (const fresh of [false, true]) assert.match(findSimilar('A B C', [dir], 'US', fresh)[0].file, fresh ? /b\.new\.json$/ : /b\.json$/);
    fs.writeFileSync(path.join(dir, 'a-b.txt'), 'x');
    assert.match(findSaved('A B', [dir], 'US', true).file, /new\.json$/, 'a copied page does not hide the new sales');
    assert.deepStrictEqual(await go('Open box', { fresh: true, refresh: true }), ['A B'], 'open box is not new');
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('a page copied as text for a new item is reused, and another copied page is named', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'comps-'));
  const run = (...args) => { const r = require('node:child_process').spawnSync(process.execPath, [require.resolve('./sold-comps'), 'A B', '--new', '--out', '.', '--country', 'GB', ...args], { cwd: dir, encoding: 'utf8', env: { ...process.env, COMPSNIPER_API_KEY: '', XDG_CONFIG_HOME: dir } }); return r.stdout + r.stderr; };
  try {
    fs.writeFileSync(path.join(dir, 'a-b.gb.txt'), 'x');
    assert.match(run(), /not set[\s\S]*A copied page is saved in a-b\.gb\.txt/);
    fs.writeFileSync(path.join(dir, 'p.txt'), 'Sold  1 Dec 2026\nA B toy\nBrand new\n£150.00\n'.repeat(8));
    assert.match(run('--file', 'p.txt'), /a-b\.new\.gb\.txt/);
    assert.match(run(), /using a-b\.new\.gb\.txt/);
    assert.strictEqual(conditionGroup('Brandneu'), 'new');
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('a CSV row with a new condition searches for new sales', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'comps-'));
  try {
    fs.mkdirSync(path.join(dir, 'comps'));
    const put = (name, group, condition) => fs.writeFileSync(path.join(dir, 'comps', name), JSON.stringify({ format: 2, capturedAt: new Date().toISOString(), comps: [{ group, condition, price: 5 }] }));
    put('a-b.json', 'used', 'Used'); put('a-b.new.json', 'new', 'New');
    fs.writeFileSync(path.join(dir, 'items.csv'), 'Make,Model,Condition\nA,B,Used (Good)\nA,B,New\n');
    const run = (script, ...args) => require('node:child_process').spawnSync(process.execPath, [require.resolve(script), 'items.csv', '--country', 'US', ...args], { cwd: dir, encoding: 'utf8' }).stdout;
    assert.match(run('./sold-comps'), /using comps\/a-b\.json[\s\S]*using comps\/a-b\.new\.json/);
    assert.match(run('./listing-fields'), /a-b\.json[\s\S]*a-b\.new\.json/);
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('rows for a new item are never saved as used ones', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'comps-'));
  const items = [item({ condition: 'Brand new', soldCurrency: 'GBP' }), item({ condition: 'Opened – never used', soldCurrency: 'GBP' })];
  try {
    await fetchAll(['A B'], { out: dir, provider, key: 'k', fresh: true, region: regionOf({ country: 'GB' }), wait, log: () => {}, fetchFn: async () => reply(200, { items }) });
    assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(dir, 'a-b.new.gb.json'), 'utf8')).comps.map((c) => c.condition), ['Brand new']);
    // A copied page that is saved for a new item keeps the file with the used sales.
    fs.writeFileSync(path.join(dir, 'a-b.json'), 'used sales');
    const row = (condition, price) => `Sold Dec 1, 2026\nA B toy\n${condition}\n$${price}\nFree delivery\n`;
    fs.writeFileSync(path.join(dir, 'p.txt'), [row('Brand New', 150), row('Pre-Owned', 20)].join('\n'));
    const run = (...args) => require('node:child_process').spawnSync(process.execPath, [require.resolve('./sold-comps'), 'A B', '--file', 'p.txt', '--out', '.', '--country', 'US', ...args], { cwd: dir, encoding: 'utf8' });
    assert.match(run('--new').stdout, /Saved 1 .*a-b\.new\.json/);
    assert.strictEqual(fs.readFileSync(path.join(dir, 'a-b.json'), 'utf8'), 'used sales');
  } finally { fs.rmSync(dir, { recursive: true }); }
});
