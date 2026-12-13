// 백테스트 성과 지표 — TDD(Red-Green-Refactor)로 구현.
const { sma, ema } = require("./index.js");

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
  const mid = sma(values, n); // 길이 검증도 sma 가 한다
  const sd = mid.map((_, i) => std(values.slice(i, i + n), 0));
  return { mid, upper: mid.map((m, i) => m + k * sd[i]), lower: mid.map((m, i) => m - k * sd[i]) };
}

// 길이가 다른 두 시계열을 끝(최신)을 기준으로 맞춘다
const tail = (v, len) => v.slice(v.length - len);

function macd(values, fast = 12, slow = 26, signal = 9) {
  if (fast >= slow) throw new RangeError("fast 는 slow 보다 작아야 한다");
  const f = ema(values, fast);
  const s = ema(values, slow);
  const line = tail(f, s.length).map((x, i) => x - s[i]);
  const sig = ema(line, signal);
  const hist = tail(line, sig.length).map((x, i) => x - sig[i]);
  return { macd: line, signal: sig, hist };
}

module.exports = { returns, maxDrawdown, sharpe, bollinger, macd };
