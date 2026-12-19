'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { calculatePinaSeedance26Credits: price } = require('../api/_lib/seedance26-pina-price');

test('five-second no-video list quotes (720p, 1080p, 4K)', () => {
  assert.deepEqual([1.90, 4.75, 7.60].map(price), [180, 440, 695]);
});
test('video-ref and longer renders are not truncated or capped below cost', () => {
  assert.ok(price(2.07) > price(1.90));
  assert.equal(price(45.60), 4115);
  assert.ok(price(55.20) > price(45.60));
  assert.equal(price(2.30), 220);
});
test('output is whole five credits and never rounds down the budget', () => {
  for (const usd of [0.000019, 1, 1.19, 1.195, 3, 7.45375, 34.50, 120]) {
    const c = price(usd);
    const costBudgetYen = usd * 180 * 1.2 + 20;
    assert.equal(c % 5, 0);
    assert.ok(c * 2.4 + 1e-8 >= costBudgetYen);
    assert.ok((c - 5) * 2.4 <= costBudgetYen + 1e-4);
  }
});
test('no quote, zero, wrong type and non-finite inputs fail closed', () => {
  for (const usd of [undefined, null, 0, -1, '1.90', false, NaN, Infinity, 1e20]) {
    assert.throws(() => price(usd), {code: 'seedance26_quote_invalid'});
  }
});
