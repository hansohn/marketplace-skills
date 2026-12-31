'use strict';
process.env.TZ = 'America/Phoenix'; // a user in the US

const { test } = require('node:test');
const assert = require('node:assert');

const {
  quantile,
  tukeyFilter,
  percentileRank,
  conditionFactor,
  confidenceTier,
  analyze,
} = require('./price.js');

// Strider 12 Sport Pre-Owned sold comps (the example fixture's real cluster).
const STRIDER = [74.99, 50, 39, 79.99, 76, 69.95, 49.99, 59, 55, 44.99, 49.99];

test('quantile uses linear interpolation (type 7)', () => {
  const s = [1, 2, 3, 4, 5];
  assert.equal(quantile(s, 0), 1);
  assert.equal(quantile(s, 0.5), 3);
  assert.equal(quantile(s, 1), 5);
  assert.equal(quantile(s, 0.25), 2);
});

test('tukeyFilter removes a high outlier, keeps the cluster', () => {
  const sorted = [...STRIDER, 500].sort((a, b) => a - b);
  const { cleaned, removed } = tukeyFilter(sorted);
  assert.deepEqual(removed, [500]);
  assert.equal(cleaned.length, STRIDER.length);
  assert.ok(!cleaned.includes(500));
});

test('tukeyFilter keeps a tight cluster intact (no false positives)', () => {
  const { removed } = tukeyFilter([...STRIDER].sort((a, b) => a - b));
  assert.deepEqual(removed, []);
});

test('percentileRank is mid-rank in [0,1]', () => {
  assert.equal(percentileRank(5, [1, 2, 3, 4]), 1);
  assert.equal(percentileRank(0, [1, 2, 3, 4]), 0);
  assert.equal(percentileRank(2, [1, 2, 3, 4]), 0.375); // (1 below + 0.5 equal)/4
});

test('conditionFactor maps grades (and is case-insensitive)', () => {
  assert.equal(conditionFactor('Used (Good)'), 1.0);
  assert.equal(conditionFactor('used (fair)'), 0.88);
  assert.equal(conditionFactor('For parts or not working'), 0.7);
  assert.equal(conditionFactor('Like New'), 1.05);
  assert.equal(conditionFactor(undefined), 1.0);
  assert.equal(conditionFactor('unrecognized'), 1.0);
});

test('confidenceTier: count + dispersion, heterogeneity caps at medium', () => {
  assert.equal(confidenceTier({ n: 12, dispersion: 0.2, heterogeneous: false }), 'high');
  assert.equal(confidenceTier({ n: 12, dispersion: 0.2, heterogeneous: true }), 'medium');
  assert.equal(confidenceTier({ n: 5, dispersion: 0.5, heterogeneous: false }), 'medium');
  assert.equal(confidenceTier({ n: 2, dispersion: 0.9, heterogeneous: false }), 'low');
});

test('analyze on the Strider cluster produces the expected deterministic numbers', () => {
  const r = analyze(STRIDER, { condition: 'Used (Good)' });
  assert.equal(r.n, 11);
  assert.equal(r.cleanedN, 11);
  assert.deepEqual(r.removed, []);
  assert.equal(r.median, 55);
  assert.equal(r.list, 72); // P75 ≈ 72.47 → 72, condition factor 1.0
  assert.equal(r.drop, 55); // median
  assert.equal(r.confidence, 'medium'); // n=11 but dispersion ~0.41 > 0.35
  assert.ok(r.listPercentile >= 70 && r.listPercentile <= 80);
});

test('a worse condition grade lowers the list price', () => {
  const good = analyze(STRIDER, { condition: 'Used (Good)' });
  const fair = analyze(STRIDER, { condition: 'Used (Fair)' });
  assert.ok(fair.list < good.list, 'Fair should price below Good');
  assert.equal(fair.list, Math.round(72.47 * 0.88)); // 64
});

test('a lone high sale does not drag the recommendation (outlier removed)', () => {
  const withOutlier = analyze([...STRIDER, 500], { condition: 'Used (Good)' });
  assert.deepEqual(withOutlier.removed, [500]);
  assert.ok(withOutlier.list < 100, 'list stays in-cluster despite the $500 sale');
});

test('empty / unusable input returns an error, never a fabricated price', () => {
  assert.equal(analyze([]).error, 'no usable prices');
  assert.equal(analyze(['abc', '-5', '0']).error, 'no usable prices');
});

test('selectComps keeps used rows with a known price and honors exclusions', () => {
  const { selectComps } = require('./price.js');
  const { kept, skipped } = selectComps([
    { id: 1, group: 'used', price: 50 },
    { id: 2, group: 'used', price: 15 },
    { id: 3, group: 'new', price: 120 },
    { id: 4, group: 'used', price: 75, priceUnknown: 'best offer accepted' },
  ], [2]);
  assert.deepEqual(kept.map((c) => c.id), [1]);
  assert.deepEqual(skipped, { excluded: 1, 'not used': 1, 'sale price hidden': 1 });
});

test('CLI prices a saved comps file, and --web caps confidence at low', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { spawnSync } = require('child_process');
  const { readPage } = require('./sold-comps.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'price-'));
  const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, 'price.js'), ...args], { encoding: 'utf8' });
  try {
    const file = path.join(dir, 'c.json');
    fs.writeFileSync(file, JSON.stringify(readPage(fs.readFileSync(path.join(__dirname, 'fixtures/sold-page.txt'), 'utf8'))));
    const r = run('--comps', file, '--exclude', '1,4');
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Using 4 of 9 rows/);
    assert.equal(run('--comps', file, '--exclude', 'x').status, 1);
    const web = run('--web', '100', '200', '300', '400', '500').stdout;
    assert.match(web, /Confidence: LOW/);
    assert.match(web, /List price:  \$300 /);
    assert.match(web, /Drop price:  \$200 /);
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('removeShipping puts free-shipping and paid-shipping sales on one basis', () => {
  const { removeShipping } = require('./price.js');
  const sales = (...rows) => rows.map(([price, shipping]) => ({ price, ...(shipping === undefined ? {} : { shipping }) }));
  const paid = [[70, 17], [80, 24], [50, 40]];
  assert.deepEqual(removeShipping(sales(...paid, [99.99, 0], [90, 0], [15, 0], [60])),
    { prices: [70, 80, 50, 75.99, 66, 60], typical: 24, corrected: 2, tooLow: 1, uncorrected: 1, mixed: false });
  // Too few charges to know what is typical.
  const few = removeShipping(sales([70, 17], [99, 0]));
  assert.deepEqual([few.prices, few.mixed], [[70, 99], true]);
  // Cheap items: a $12 charge must not turn a $12.50 sale into $0.50.
  const cheap = removeShipping(sales([10, 9], [12, 12], [15, 15], [12.5, 0], [14, 0], [16, 0]));
  assert.deepEqual([cheap.prices, cheap.mixed], [[10, 12, 15, 12.5, 14, 16], true]);
});

test('CLI reports what it did about shipping, and lowers confidence when prices can include it', () => {
  const { spawnSync } = require('child_process');
  const run = (...args) => {
    const { stdout } = spawnSync(process.execPath, [require.resolve('./price.js'), ...args], { encoding: 'utf8' });
    return { stdout, json: JSON.parse(stdout.match(/^JSON: (.*)$/m)[1]) };
  };
  const good = run('70+20', '72+24', '74+30', '71+25', '73+22', '70+24', '98+0', '$97.00+0');
  assert.match(good.stdout, /2 free-shipping price\(s\) lowered by \$24/);
  assert.match(good.stdout, /add about \$24 to the final price/);
  assert.deepEqual([good.json.typicalShipping, good.json.mayIncludeShipping, good.json.confidence], [24, false, 'high']);
  for (const suffix of ['+0', '']) {
    const r = run(...[95, 97, 99, 100, 101, 102, 103, 105, 107].map((p) => p + suffix));
    assert.match(r.stdout, /TOO HIGH/);
    assert.doesNotMatch(r.stdout, /add about/);
    assert.deepEqual([r.json.mayIncludeShipping, r.json.confidence], [true, 'medium']);
  }
});

test('selectComps and the CLI refuse input that would price the wrong rows', () => {
  const { selectComps } = require('./price.js');
  assert.throws(() => selectComps([{ id: 1, group: 'used', price: 5 }], [99]), /no row 99/);
  const { spawnSync } = require('child_process');
  const r = spawnSync(process.execPath, [require.resolve('./price.js'), '--exlude', '1,4', '50', '60'], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /unknown option --exlude/);
  const { parseSale } = require('./price.js');
  assert.deepEqual(['$1,074.99+0', '50+23.5', '59'].map((s) => parseSale(s)), [{ price: 1074.99, shipping: 0 }, { price: 50, shipping: 23.5 }, { price: 59 }]);
  for (const bad of ['98+free', '98+?', '70+-5', '70+', '+', '+20', 'USD', '1+2+3']) assert.throws(() => parseSale(bad), /is not a price/, bad);
});

test('the JSON line has what the buying skills need', () => {
  const run = require('node:child_process').spawnSync(process.execPath, [require.resolve('./price'), '--condition', 'Used (Fair)', '40', '50', '60'], { encoding: 'utf8' });
  const json = JSON.parse(run.stdout.match(/^JSON: (.+)$/m)[1]);
  assert.deepStrictEqual([json.median, json.q1, json.q3, json.conditionFactor, json.drop], [50, 45, 55, 0.88, 44]);
  assert.deepStrictEqual(json.dropByGrade, { New: null, 'Open Box': 53, 'Used (Like New)': 53, 'Used (Good)': 50, 'Used (Fair)': 44, 'For parts': 35 });
});

test('a new item is priced only from sales of new, unopened items', () => {
  const { gradeOf, newSales } = require('./price.js');
  assert.deepStrictEqual(['New', 'Open box', 'Like New'].map((c) => gradeOf(c).grade), ['New', 'Open Box', 'Used (Like New)']);
  const fs = require('fs');
  const file = require('path').join(fs.mkdtempSync(require('path').join(require('os').tmpdir(), 'price-')), 'a.json');
  const used = [40, 50, 60].map((price, i) => ({ id: i + 1, group: 'used', condition: 'Pre-Owned', price, shipping: 5 }));
  const fresh = [150, 160, 170, 90, 30].map((price, i) => ({ id: i + 11, group: 'new', condition: i === 3 ? 'Open Box' : 'Brand New', price, shipping: 5 }));
  assert.deepStrictEqual(newSales(fresh, [15]).map((c) => c.id), [11, 12, 13]);
  const run = (comps, ...args) => {
    fs.writeFileSync(file, JSON.stringify({ comps }));
    const r = require('node:child_process').spawnSync(process.execPath, [require.resolve('./price'), '--comps', file, ...args], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return { text: r.stdout, json: JSON.parse(r.stdout.match(/^JSON: (.+)$/m)[1]) };
  };
  const enough = run([...used, ...fresh], '--condition', 'New', '--exclude', '15');
  assert.deepStrictEqual([enough.json.list, enough.json.drop, enough.json.dropByGrade.New, enough.json.dropByGrade['Used (Good)']], [165, 160, 160, 50]);
  assert.strictEqual(run([...used, ...fresh], '--exclude', '15').json.dropByGrade.New, 160, 'a used item is priced as before, with the new value beside it');
  const few = run([...used, fresh[0]], '--condition', 'Brand New');
  assert.match(few.text, /row 11, \$150[\s\S]*NO VALUE FOR A NEW ITEM: 1 sale/);
  assert.match(few.json.noteIfNew, /collectible, limited or discontinued/);
  assert.deepStrictEqual([few.json.list, few.json.dropByGrade.New, few.json.dropByGrade['Used (Good)']], [null, null, 50]);
  assert.strictEqual(run([fresh[0]], '--condition', 'New').json.dropByGrade.New, null, 'without used sales too');
  const cli = (...args) => require('node:child_process').spawnSync(process.execPath, [require.resolve('./price'), '--condition', 'New', ...args], { encoding: 'utf8' }).stdout;
  assert.match(cli('150', '160', '170'), /List price:  \$165 /);
  assert.match(cli('--web', '150', '160', '170'), /NO VALUE FOR A NEW ITEM/, 'web prices are no sales');
});

test('a condition without a factor is priced as good, with a warning', () => {
  const { conditionWarning } = require('./price.js');
  const run = (condition) => require('node:child_process').spawnSync(process.execPath, [require.resolve('./price'), '--condition', condition, '40', '50', '60'], { encoding: 'utf8' }).stdout;
  assert.match(run('Used (Excellent)'), /Condition factor: ×1\nWARNING: the condition "Used \(Excellent\)" is not known, so it is priced as Used \(Good\)/);
  assert.doesNotMatch(run('Used (Fair)'), /WARNING/);
  assert.deepStrictEqual([undefined, '', 'pre-owned', 'New', 'Open Box', 'Used (Like New)', 'For parts'].map(conditionWarning), Array(7).fill(null));
  assert.match(run('constructor'), /Condition factor: ×1\nWARNING/);
});

test('Facebook condition names count the same as the CSV names', () => {
  for (const grade of ['Like New', 'Good', 'Fair']) assert.strictEqual(conditionFactor(`Used - ${grade}`), conditionFactor(`Used (${grade})`));
});

test('prices are printed in the currency of the sales, and rounded to its steps', () => {
  const run = (...args) => require('node:child_process').spawnSync(process.execPath, [require.resolve('./price'), ...args], { encoding: 'utf8' });
  const jpy = run('--country', 'JP', '6480', '7120', '6990', '7530').stdout;
  assert.match(jpy, /Japan, JPY[\s\S]*List price:  ¥7200 [\s\S]*Drop price:  ¥7100 [\s\S]*"country":"JP","currency":"JPY","list":7200/);
  assert.match(run('--country', 'DE', '12,50', '1.299').stdout, /12,50 € – 1299 €/);
  const file = require('path').join(require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'price-')), 'a.gb.json');
  const comps = (extra) => require('fs').writeFileSync(file, JSON.stringify({ ...extra, comps: [60, 70, 80].map((price, i) => ({ id: i + 1, group: 'used', price, shipping: 5 })) }));
  comps({ country: 'GB', currency: 'GBP' });
  assert.match(run('--comps', file).stdout, /Median £70/);
  comps({});
  assert.match(run('--comps', file, '--country', 'DE').stdout, /Median \$70/, 'a file from before this change is from the US');
  require('fs').rmSync(require('path').dirname(file), { recursive: true });
});

test('piped prices need a space between them', () => {
  const pipe = (input) => require('node:child_process').spawnSync(process.execPath, [require.resolve('./price')], { encoding: 'utf8', input });
  assert.match(pipe('100, 200 300\n').stdout, /Sold comps: 3 in/);
  for (const bad of ['100,200,300', '50,60,70', '100,200']) assert.match(pipe(bad).stderr, /Put a space between/, bad);
});

test('every wording of an unopened item is priced as new, and no wording of a used one is', () => {
  const { gradeOf } = require('./price');
  for (const c of ['New', 'New in box', 'New with tags', 'Neu', 'New, never used']) assert.strictEqual(gradeOf(c).grade, 'New', c);
  for (const c of ['Wie neu', 'Gebraucht – wie neu', 'Fast neu', 'Quasi neuf', 'Casi nuevo', 'Almost new', 'Nearly new']) assert.strictEqual(gradeOf(c).grade, 'Used (Like New)', c);
  for (const c of ['Practically new', 'Nearly-new', 'Hardly used, as new']) assert.strictEqual(gradeOf(c).grade, 'Used (Like New)', c);
  for (const c of ['New, box opened', 'New (opened)', 'New, opened but never used']) assert.strictEqual(gradeOf(c).grade, 'Open Box', c);
  for (const c of ['New, never opened', 'New, unopened', 'Factory sealed, new', 'Brand-new', 'New sealed', 'Brandneu', 'Totalmente nuevo', 'Neu mit Etikett', 'Neuf avec étiquettes', 'New still in box', 'New & sealed', 'New w/ tags', 'New!', 'New item', 'Neu & OVP', 'Neuf jamais utilisé', 'Nuovo mai usato']) assert.strictEqual(gradeOf(c).grade, 'New', c);
  for (const c of ['Used, new tires', 'Good, new battery', 'Lightly used, new tires', 'Refurbished, new battery', 'Not new', 'New battery, good condition', 'New in 2020, lightly used', 'New tires, used frame']) assert.strictEqual(gradeOf(c).grade, 'Used (Good)', c);
  const { conditionGroup } = require('./sold-comps');
  assert.deepStrictEqual(['New, never used', 'Lightly used', 'Pre-Owned', 'Wie neu', 'As new'].map(conditionGroup), ['new', 'used', 'used', 'used', 'used']);
  const json = (c, ...prices) => JSON.parse(require('node:child_process').spawnSync(process.execPath, [require.resolve('./price'), '--condition', c, ...prices], { encoding: 'utf8' }).stdout.split('JSON: ')[1]);
  assert.deepStrictEqual([json('New in box', '150', '160', '170').drop, json('New with tags', '150').drop], [160, null]);
  assert.match(json('Used (Good)', '50', '60', '70').noteIfNew, /NO VALUE FOR A NEW ITEM: 3 sales of new ones are needed/);
});
