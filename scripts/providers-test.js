'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { getProvider, PROVIDERS } = require('./providers');
const { loadSettings, settingsFile } = require('./settings');
const { conditionGroup, fetchAll, findSaved, parseArgs, slugify, toComps } = require('./sold-comps');
const { selectComps } = require('./price');
const fs = require('fs');
const os = require('os');
const path = require('path');

const item = (o) => ({ title: 'Strider 12 Sport', condition: 'Pre-Owned', soldPrice: '99.99', soldCurrency: 'USD', shippingPrice: '0.00', shippingType: 'free', endedAt: '2026-12-17', bestOfferAccepted: false, ...o });
const reply = (status, body, headers = {}) => ({ ok: status === 200, status, json: async () => body, headers: new Headers(headers) });
const wait = async () => {};
const provider = getProvider();
const { fetchSold } = provider;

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
  assert.match(call.url, /^https:\/\/api\.compsniper\.com\/v1\/scrape\?keyword=Strider\+12%22&itemCondition=used/);
  assert.ok(!call.url.includes('cs_live_x'));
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

test('an error from the service never shows the key', async () => {
  await assert.rejects(fetchSold('a', 'cs_live_secret', { fetchFn: async () => reply(400, { code: 'bad_request', error: 'bad cs_live_secret' }) }),
    (e) => /bad_request/.test(e.message) && !e.message.includes('cs_live_secret'));
});
