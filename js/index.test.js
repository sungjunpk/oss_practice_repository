const test = require("node:test");
const assert = require("node:assert");
const { sma, rsi, ema } = require("./index.js");

test("sma", () => {
  assert.deepStrictEqual(sma([1, 2, 3, 4, 5], 2), [1.5, 2.5, 3.5, 4.5]);
  assert.throws(() => sma([1, 2], 3), RangeError);
});

test("rsi", () => {
  assert.deepStrictEqual(rsi([1, 2, 3, 4], 2), [100, 100]);
  assert.deepStrictEqual(rsi([5, 5, 5], 2), [50]);
  assert.throws(() => rsi([1, 2], 2), RangeError);
});

test("ema", () => {
  assert.deepStrictEqual(ema([1, 2, 3, 4], 3), [2, 3]);
});
