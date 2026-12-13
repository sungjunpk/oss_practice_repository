// 백테스트 성과 지표 — TDD(Red-Green-Refactor)로 구현.

// 부동소수 오차(0.1 → 0.10000000000000009) 제거
const round = (x) => Math.round(x * 1e12) / 1e12;

const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
// ddof=1 표본, ddof=0 모집단 표준편차
const std = (v, ddof = 1) => {
  const mu = mean(v);
  return Math.sqrt(v.reduce((a, x) => a + (x - mu) ** 2, 0) / (v.length - ddof));
};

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

function sharpe(rets, periods = 252) {
  if (rets.length < 2) throw new RangeError("수익률은 2개 이상 필요하다");
  const sd = std(rets);
  return sd === 0 ? 0 : (mean(rets) / sd) * Math.sqrt(periods);
}

function bollinger(values, n = 20, k = 2) {
  if (n <= 0 || n > values.length) throw new RangeError("n 은 1 이상, 데이터 길이 이하여야 한다");
  const mid = [], upper = [], lower = [];
  for (let i = n; i <= values.length; i++) {
    const w = values.slice(i - n, i);
    const mu = w.reduce((a, b) => a + b, 0) / n;
    const sd = Math.sqrt(w.reduce((a, x) => a + (x - mu) ** 2, 0) / n);
    mid.push(mu); upper.push(mu + k * sd); lower.push(mu - k * sd);
  }
  return { mid, upper, lower };
}

module.exports = { returns, maxDrawdown, sharpe, bollinger };
