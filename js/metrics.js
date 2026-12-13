// 백테스트 성과 지표 — TDD(Red-Green-Refactor)로 구현.

// 부동소수 오차(0.1 → 0.10000000000000009) 제거
const round = (x) => Math.round(x * 1e12) / 1e12;

function assertPrices(prices, min = 2) {
  if (prices.length < min) throw new RangeError(`가격은 ${min}개 이상 필요하다`);
  if (prices.some((p) => !(p > 0))) throw new RangeError("가격은 0보다 커야 한다");
}

function returns(prices) {
  assertPrices(prices);
  return prices.slice(1).map((p, i) => round(p / prices[i] - 1));
}

function maxDrawdown(equity) {
  assertPrices(equity, 1);
  let peak = equity[0];
  let worst = 0;
  for (const e of equity) {
    peak = Math.max(peak, e);
    worst = Math.max(worst, (peak - e) / peak);
  }
  return round(worst);
}

module.exports = { returns, maxDrawdown };
