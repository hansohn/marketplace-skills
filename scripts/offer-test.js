'use strict';
process.env.TZ = 'America/Phoenix'; // a user in the US
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');
const { maximum, plan, respond, decide, parseArgs } = require('./offer');

test('a price near the value gets an offer that meets in the middle at the target', () => {
  const r = plan({ asking: 100, fair: 100 });
  assert.deepStrictEqual([r.verdict, r.opening, r.target, r.max], ['offer', 60, 80, 100]);
  assert.strictEqual((r.opening + 100) / 2, r.target);
});

test('the maximum limits the target', () => {
  const r = plan({ asking: 100, fair: 78 });
  assert.deepStrictEqual([r.verdict, r.opening, r.target], ['offer', 55, 78]); // 56, rounded down to a step of $5
});

test('a price far below the value is worth paying', () => {
  assert.strictEqual(plan({ asking: 70, fair: 100 }).verdict, 'pay asking');
  assert.strictEqual(plan({ asking: 71, fair: 100 }).verdict, 'offer');
});

test('without photos the verdict is to ask first, unless the item is not worth it', () => {
  const r = decide({ asking: 60, fair: 72, noPhotos: true });
  assert.deepStrictEqual([r.verdict, r.then, r.opening, r.target, r.max], ['ask first', 'offer', 36, 48, 72]);
  assert.strictEqual(decide({ asking: 40, fair: 72, noPhotos: true }).then, 'pay asking');
  assert.strictEqual(decide({ asking: 100, fair: 50, noPhotos: true }).verdict, 'skip');
  assert.strictEqual(decide({ asking: 60, fair: 72, offered: 36, counter: 50, noPhotos: true }).verdict, 'ask first');
  assert.strictEqual(decide({ asking: 60, fair: 72, offered: 80, counter: 85, noPhotos: true }).verdict, 'stop');
  assert.strictEqual(decide({ asking: 60, fair: 72, firm: true, noPhotos: true }).then, 'pay asking');
  assert.strictEqual(decide({ asking: 60, fair: 72 }).verdict, 'offer');
  const print = (...args) => spawnSync(process.execPath, [require.resolve('./offer'), ...args], { encoding: 'utf8' }).stdout;
  assert.match(print('--asking', '60', '--fair', '72', '--no-photos'), /Verdict: ASK FIRST[\s\S]*Opening offer: \$36/);
  assert.match(print('--asking', '40', '--fair', '72', '--no-photos'), /Verdict: ASK FIRST[\s\S]*Pay: \$40/);
  assert.strictEqual(parseArgs(['--asking', '60', '--fair', '72', '--no-photos']).noPhotos, true);
});

test('a price far above the value is skipped, with the price to wait for', () => {
  assert.strictEqual(plan({ asking: 100, fair: 75 }).verdict, 'offer');
  const r = plan({ asking: 100, fair: 74 });
  assert.strictEqual(r.verdict, 'skip');
  assert.strictEqual(plan({ asking: r.worthAnOfferAt, fair: 74 }).verdict, 'offer');
});

test('costs and the budget lower the maximum', () => {
  assert.strictEqual(maximum({ fair: 100, repairs: 10, travel: 5 }), 85);
  assert.strictEqual(maximum({ fair: 100, budget: 60 }), 60);
  assert.strictEqual(maximum({ fair: 100, budget: 60, shipping: 20, typicalShipping: 20 }), 40);
  assert.strictEqual(plan({ asking: 20, fair: 30, repairs: 40 }).verdict, 'skip');
});

test('only shipping above the typical charge counts, except for resale', () => {
  assert.strictEqual(maximum({ fair: 65, shipping: 22, typicalShipping: 22 }), 65);
  assert.strictEqual(maximum({ fair: 65, shipping: 180, typicalShipping: 22 }), -93);
  assert.strictEqual(maximum({ fair: 65, shipping: 0, typicalShipping: 22 }), 87, 'free shipping is inside the price');
  assert.strictEqual(maximum({ fair: 65, typicalShipping: 22 }), 65, 'a pickup gets no credit');
  assert.strictEqual(maximum({ fair: 100, shipping: 20, typicalShipping: 20, resale: true, fees: 13, profit: 25 }), 42);
});

test('a firm price is paid or skipped', () => {
  assert.strictEqual(plan({ asking: 90, fair: 100, firm: true }).verdict, 'pay asking');
  assert.strictEqual(plan({ asking: 101, fair: 100, firm: true }).verdict, 'skip');
});

test('no offer is ever above the maximum or the asking price', () => {
  for (let asking = 5; asking <= 400; asking += 7) {
    for (let fair = 5; fair <= 400; fair += 11) {
      const r = plan({ asking, fair });
      if (r.verdict !== 'offer') continue;
      assert.ok(r.opening > 0 && r.opening <= r.target && r.target <= r.max && r.target <= asking, JSON.stringify({ asking, fair, r }));
      for (let counter = r.opening + 1; counter <= asking; counter += 5) {
        const next = respond({ asking, fair, offered: r.opening, counter });
        if (next.verdict === 'accept') assert.ok(counter <= next.max);
        if (next.verdict === 'offer') assert.ok(next.next > r.opening && next.next < counter + 1 && next.next <= next.max);
      }
    }
  }
});

test('answers a counteroffer', () => {
  const base = { asking: 100, fair: 90 };
  assert.strictEqual(respond({ ...base, offered: 60, counter: 80 }).verdict, 'accept');
  assert.deepStrictEqual([respond({ ...base, offered: 60, counter: 95 }).next, respond({ ...base, offered: 60, counter: 95 }).final], [78, false]);
  assert.deepStrictEqual([respond({ ...base, offered: 84, counter: 98 }).next, respond({ ...base, offered: 84, counter: 98 }).final], [90, true]);
  assert.strictEqual(respond({ ...base, offered: 82, counter: 86 }).verdict, 'accept');
  assert.strictEqual(respond({ ...base, offered: 90, counter: 98 }).verdict, 'stop');
  assert.strictEqual(respond({ ...base, offered: 95, counter: 97 }).verdict, 'stop');
});

const args = (argv) => { const { region, ...opts } = parseArgs(argv); return opts; };
test('parseArgs reads amounts and refuses incomplete input', () => {
  assert.deepStrictEqual(args(['--asking', '$1,200', '--fair', '900.50', '--firm']), { asking: 1200, fair: 900.5, firm: true });
  for (const [args, why] of [[['--asking', '5'], /--fair/], [['--asking', 'x', '--fair', '5'], /amount/], [['--asking', '5', '--fair', '5', '--resale'], /--profit/], [['--asking', '5', '--fair', '5', '--profit', '5'], /--resale/], [['--asking', '5', '--fair', '5', '--counter', '4'], /together/], [['--ask', '5'], /unknown/], [['--asking', '-5', '--fair', '5'], /amount/]]) {
    assert.throws(() => parseArgs(args), why);
  }
});

test('two shipped items with the same delivered price get the same verdict', () => {
  const free = plan({ asking: 90, fair: 65, shipping: 0, typicalShipping: 22 });
  const paid = plan({ asking: 68, fair: 65, shipping: 22, typicalShipping: 22 });
  assert.deepStrictEqual([free.verdict, paid.verdict, free.max - 22], ['offer', 'offer', paid.max]);
});

test('rounding never takes the opening offer below half of the asking price', () => {
  for (let asking = 1; asking <= 500; asking++) {
    for (const share of [0.75, 0.76, 0.8, 1]) {
      const r = plan({ asking, fair: Math.ceil(asking * share) });
      if (r.verdict === 'offer') assert.ok(r.opening >= asking / 2 && r.opening < r.target, JSON.stringify({ asking, share, r }));
    }
  }
  assert.strictEqual(plan({ asking: 1, fair: 1 }).verdict, 'pay asking');
});

test('a counteroffer far below the maximum is accepted', () => {
  assert.strictEqual(respond({ asking: 100, fair: 150, offered: 60, counter: 90 }).verdict, 'accept');
});

test('other currencies keep the same proportions, in round steps', () => {
  const print = (...args) => require('node:child_process').spawnSync(process.execPath, [require.resolve('./offer'), ...args], { encoding: 'utf8' }).stdout;
  assert.match(print('--asking', '85', '--fair', '65'), /Opening offer: \$45\n/);
  const yen = print('--asking', '8500', '--fair', '6500', '--country', 'JP');
  assert.match(yen, /Japan, JPY, km\n[\s\S]*Opening offer: ¥4500\nTarget: ¥6500\nMaximum: ¥6500\n/);
  assert.match(print('--asking', '1.250,50 €', '--fair', '1.100', '--country', 'DE'), /Germany[\s\S]*Maximum: 1100 €/);
  assert.throws(() => parseArgs(['--asking', '1,299', '--fair', '5', '--country', 'DE']), /write 1299 or 1\.29/);
});
