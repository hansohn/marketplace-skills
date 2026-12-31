'use strict';
process.env.TZ = 'America/Phoenix'; // a user in the US
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { answer, readPrices, parseArgs, check } = require('./answer-offer');

const LISTING = path.join(__dirname, '..', 'examples', 'selling', 'Strider-12-Sport-generated.md');

test('a fair first offer gets a counteroffer that does not show the lowest price', () => {
  const r = answer({ price: 70, floor: 55, offer: 40 });
  assert.deepStrictEqual([r.verdict, r.price, r.canTake], ['counter', 65, false]);
});

test('the seller goes to the lowest price in the last step only', () => {
  assert.strictEqual(answer({ price: 70, floor: 55, offer: 50, countered: 65 }).price, 60);
  const r = answer({ price: 70, floor: 55, offer: 50, countered: 60 });
  assert.deepStrictEqual([r.verdict, r.price, r.last], ['counter', 55, true]);
  assert.strictEqual(answer({ price: 70, floor: 55, offer: 50, countered: 55 }).verdict, 'hold');
});

test('an offer that meets the price, or nearly does, is accepted', () => {
  assert.deepStrictEqual([answer({ price: 70, floor: 55, offer: 70 }).price, answer({ price: 70, floor: 55, offer: 67 }).price], [70, 67]);
  assert.strictEqual(answer({ price: 70, floor: 55, offer: 65, countered: 65 }).verdict, 'accept');
});

test('after a counteroffer, a gap of a tenth of the price ends the talk', () => {
  assert.strictEqual(answer({ price: 96, floor: 39, offer: 60 }).verdict, 'counter');
  assert.strictEqual(answer({ price: 96, floor: 39, offer: 46, countered: 51 }).verdict, 'accept');
});

test('an offer above the lowest price can still be taken after a counteroffer', () => {
  const r = answer({ price: 70, floor: 55, offer: 58 });
  assert.deepStrictEqual([r.verdict, r.price, r.canTake], ['counter', 65, true]);
});

test('an offer under half of the price gets no lower price, unless the seller would take it', () => {
  assert.deepStrictEqual([answer({ price: 70, floor: 55, offer: 30 }).verdict, answer({ price: 70, floor: 55, offer: 30 }).price], ['hold', 70]);
  assert.strictEqual(answer({ price: 100, floor: 40, offer: 45 }).verdict, 'counter');
});

test('a last offer is accepted or declined', () => {
  assert.deepStrictEqual([answer({ price: 70, floor: 55, offer: 55, final: true }).verdict, answer({ price: 70, floor: 55, offer: 40, final: true }).verdict], ['accept', 'decline']);
});

test('an offer a little above the price is accepted at the price, and far above is suspicious', () => {
  assert.deepStrictEqual([answer({ price: 70, floor: 55, offer: 75 }).verdict, answer({ price: 70, floor: 55, offer: 75 }).price], ['accept', 70]);
  assert.strictEqual(answer({ price: 70, floor: 55, offer: 90 }).verdict, 'check');
});

test('the first answer does not give the lowest price away, even when it is close', () => {
  for (const offer of [35, 50, 63]) assert.deepStrictEqual([answer({ price: 70, floor: 64, offer }).price, answer({ price: 70, floor: 64, offer }).last], [67, undefined]);
  for (let price = 20; price <= 400; price += 3) {
    for (let floor = Math.ceil(price / 2); floor <= price - 2; floor += 3) {
      for (let offer = 1; offer < floor; offer += 4) assert.ok(answer({ price, floor, offer }).price > floor, JSON.stringify({ price, floor, offer }));
    }
  }
});

test('a last offer just under the lowest price gets one last counteroffer', () => {
  assert.deepStrictEqual([answer({ price: 70, floor: 64, offer: 63, final: true }).price, answer({ price: 70, floor: 64, offer: 63, final: true }).last], [64, true]);
  assert.strictEqual(answer({ price: 70, floor: 64, offer: 63, countered: 64, final: true }).verdict, 'decline');
});

test('a fixed price is held, and cheap items or cents still reach the lowest price', () => {
  assert.deepStrictEqual([answer({ price: 70, floor: 70, offer: 60 }).verdict, answer({ price: 70, floor: 70, offer: 60 }).price], ['hold', 70]);
  assert.deepStrictEqual([answer({ price: 9, floor: 8, offer: 7 }).price, answer({ price: 10, floor: 8.5, offer: 7 }).price], [8, 8.5]);
});

test('no answer goes below the lowest price or above the current one, and talks end', () => {
  for (let price = 5; price <= 400; price += 7) {
    for (let floor = Math.ceil(price * 0.4); floor <= price; floor += 6) {
      for (let offer = 1; offer <= price; offer += 5) {
        let countered;
        let rounds = 0;
        for (;;) {
          const r = answer({ price, floor, offer, countered });
          const info = JSON.stringify({ price, floor, offer, countered, r });
          assert.ok(r.price >= floor && r.price <= (countered ?? price), info);
          if (r.verdict !== 'counter') break;
          assert.ok(r.price < (countered ?? price) && r.price > offer, info);
          if (r.price === floor) assert.ok(r.last || r.canTake, info);
          countered = r.price;
          assert.ok(++rounds < 6, `too many rounds: ${info}`);
        }
      }
    }
  }
});

test('the prices come from a listing file, and options win', () => {
  assert.deepStrictEqual(readPrices(fs.readFileSync(LISTING, 'utf8')), { price: 65, floor: 62 });
  assert.deepStrictEqual(readPrices('no prices'), { price: undefined, floor: undefined });
  const run = (...args) => spawnSync(process.execPath, [require.resolve('./answer-offer'), ...args], { encoding: 'utf8' });
  assert.match(run('--listing', LISTING, '--offer', '50').stdout, /private: \$62 \(the drop price/);
  assert.match(run('--listing', LISTING, '--floor', '55', '--offer', '50').stdout, /private: \$55\n/);
  assert.match(run('--price', '70', '--offer', '50').stderr, /Ask the seller/);
  assert.match(run('--listing', LISTING, '--offer', '40', '--countered', '60').stdout, /private: \$60 \(the price that you already gave/);
  assert.match(run('--price', '70', '--floor', '55', '--offer', '50', '--countered', '60').stdout, /Counteroffer: \$55 \(last\)/);
  assert.match(run('--price', '70', '--floor', '55', '--offer', '58').stdout, /can still take \$58/);
  const two = '**Price:** $70 (or best offer)\n**Price:** $';
  assert.strictEqual(readPrices(`${two}70\n`).price, 70);
  assert.throws(() => readPrices(`${two}85\n`), /different prices: \$70, \$85/);
});

test('a lowest price above the listed price tells the seller what to do', () => {
  assert.throws(() => check({ price: 55, floor: 64, offer: 40 }), /\$64 is above the listed price \$55\. Ask the seller/);
});

const args = (argv) => { const { region, ...opts } = parseArgs(argv); return opts; };
test('bad input is refused', () => {
  for (const bad of [['--offer', 'x'], ['--offer'], ['--offer', '0'], ['--nope', '1'], ['--listing'], ['--listing', '--offer']]) assert.throws(() => parseArgs(bad), undefined, bad.join(' '));
  for (const bad of [{ floor: 5, offer: 5 }, { price: 5, floor: 6, offer: 5 }, { price: 9, floor: 5, offer: 5, countered: 10 }, { price: 9, floor: 5 }]) assert.throws(() => check(bad));
  assert.deepStrictEqual(args(['--price', '$1,200', '--final']), { price: 1200, final: true });
});

test('the listing file says which currency its prices have', () => {
  const run = (...args) => require('node:child_process').spawnSync(process.execPath, [require.resolve('./answer-offer'), ...args], { encoding: 'utf8' });
  const file = path.join(fs.mkdtempSync(path.join(require('os').tmpdir(), 'answer-')), 'x.md');
  fs.writeFileSync(file, '# X\n<!-- marketplace {"country":"DE","currency":"EUR"} -->\n| No bites in 7–10 days | **55 €** | x |\n**Price:** 70 €\n');
  try {
    assert.match(run('--listing', file, '--offer', '50').stdout, /Germany, EUR[\s\S]*Counteroffer: 65 €[\s\S]*private: 55 € \(the drop price/);
  } finally { fs.rmSync(path.dirname(file), { recursive: true }); }
  assert.match(run('--price', '700000', '--floor', '550000', '--offer', '500000', '--country', 'ID').stdout, /Counteroffer: Rp 650000/);
});

test('text after a price in the listing file is ignored', () => {
  assert.deepStrictEqual(readPrices('| No bites in 7–10 days | **$64 firm** | x |\n**Price:** $70 OBO\n'), { price: 70, floor: 64 });
  assert.deepStrictEqual(readPrices('| No bites in 7–10 days | **ask me in 2 weeks** | x |\n**Price:** $70 (or best offer)\n'), { price: 70, floor: undefined });
});

test('a second price that differs or is unreadable is an error', () => {
  assert.throws(() => readPrices('**Price:** $70\n**Price:** $75, free shipping\n'), /different prices: \$70, \$75/);
  assert.throws(() => readPrices('**Price:** $70\n**Price:** 75 €\n'), /cannot read the price "75 €".*Add --price/);
});
