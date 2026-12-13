const test = require("node:test");
const assert = require("node:assert");
const m = require("./metrics.js");

test("returns: 기간 수익률", () => {
  assert.deepStrictEqual(m.returns([100, 110, 99]), [0.1, -0.1]);
  assert.throws(() => m.returns([100]), RangeError);
  assert.throws(() => m.returns([100, 0]), RangeError);
});
