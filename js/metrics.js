// 백테스트 성과 지표 — TDD(Red-Green-Refactor)로 구현.

function returns(prices) {
  if (prices.length < 2) throw new RangeError("가격은 2개 이상 필요하다");
  if (prices.some((p) => !(p > 0))) throw new RangeError("가격은 0보다 커야 한다");
  const out = [];
  for (let i = 1; i < prices.length; i++) out.push(Math.round((prices[i] / prices[i - 1] - 1) * 1e12) / 1e12);
  return out;
}

module.exports = { returns };
