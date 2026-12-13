// deeptrader/indicators.py 와 같은 규칙의 JS 포트. 외부 의존성 없음.

/** 단순 이동평균. 길이는 values.length - n + 1. */
function sma(values, n) {
  if (n <= 0 || n > values.length) throw new RangeError("n 은 1 이상, 데이터 길이 이하여야 한다");
  let window = values.slice(0, n).reduce((a, b) => a + b, 0);
  const out = [window / n];
  for (let i = n; i < values.length; i++) {
    window += values[i] - values[i - n];
    out.push(window / n);
  }
  return out;
}

/** Wilder RSI (0~100). 길이는 prices.length - n. */
function rsi(prices, n = 14) {
  if (n <= 0 || prices.length <= n) throw new RangeError("가격은 n+1 개 이상 필요하다");
  const deltas = prices.slice(1).map((p, i) => p - prices[i]);
  let gain = deltas.slice(0, n).reduce((a, d) => a + Math.max(d, 0), 0) / n;
  let loss = deltas.slice(0, n).reduce((a, d) => a + Math.max(-d, 0), 0) / n;
  const value = () => (gain === 0 && loss === 0 ? 50 : loss === 0 ? 100 : 100 - 100 / (1 + gain / loss));
  const out = [value()];
  for (const d of deltas.slice(n)) {
    gain = (gain * (n - 1) + Math.max(d, 0)) / n;
    loss = (loss * (n - 1) + Math.max(-d, 0)) / n;
    out.push(value());
  }
  return out;
}

/** 지수 이동평균 (첫 값은 SMA 로 시작). 길이는 values.length - n + 1. */
function ema(values, n) {
  const k = 2 / (n + 1);
  const out = [sma(values.slice(0, n), n)[0]];
  for (let i = n; i < values.length; i++) out.push(values[i] * k + out[out.length - 1] * (1 - k));
  return out;
}

module.exports = { sma, rsi, ema };
