const test = require("node:test");
const assert = require("node:assert");
const m = require("./metrics.js");

test("returns: 기간 수익률", () => {
  assert.deepStrictEqual(m.returns([100, 110, 99]), [0.1, -0.1]);
  assert.throws(() => m.returns([100]), RangeError);
  assert.throws(() => m.returns([100, 0]), RangeError);
});

test("maxDrawdown: 최고점 대비 최대 낙폭", () => {
  assert.equal(m.maxDrawdown([100, 120, 90, 130, 65]), 0.5);
  assert.equal(m.maxDrawdown([100, 110, 120]), 0);
  assert.throws(() => m.maxDrawdown([]), RangeError);
});
