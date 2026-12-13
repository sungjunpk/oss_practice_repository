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

test("sharpe: 연율화 샤프지수 (표본 표준편차)", () => {
  assert.ok(Math.abs(m.sharpe([0.01, 0.03], 1) - Math.SQRT2) < 1e-9);
  assert.ok(Math.abs(m.sharpe([0.01, 0.03]) - Math.SQRT2 * Math.sqrt(252)) < 1e-9);
  assert.equal(m.sharpe([0.01, 0.01]), 0);
  assert.throws(() => m.sharpe([0.01]), RangeError);
});

const near = (a, b) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-9);

test("bollinger: 이동평균 ± k·모집단 표준편차", () => {
  const b = m.bollinger([1, 2, 3, 4, 5], 3, 2);
  const w = 2 * Math.sqrt(2 / 3);
  assert.deepStrictEqual(b.mid, [2, 3, 4]);
  assert.ok(near(b.upper, [2 + w, 3 + w, 4 + w]));
  assert.ok(near(b.lower, [2 - w, 3 - w, 4 - w]));
  assert.throws(() => m.bollinger([1, 2], 3), RangeError);
});

test("macd: 빠른 EMA − 느린 EMA, signal, histogram", () => {
  const r = m.macd([1, 2, 3, 4, 5, 6], 2, 3, 2);
  assert.ok(near(r.macd, [0.5, 0.5, 0.5, 0.5]));
  assert.ok(near(r.signal, [0.5, 0.5, 0.5]));
  assert.ok(near(r.hist, [0, 0, 0]));
  assert.throws(() => m.macd([1, 2, 3], 3, 2, 2), RangeError);
});
