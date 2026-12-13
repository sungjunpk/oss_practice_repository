// GET /api/indicators?prices=1,2,3,4,5&n=2&uid=... → { sma, rsi?, ema?, engine }
const { sma, rsi, ema } = require("../js/index.js");
const { evaluate, validUid } = require("./_flags.js");

// new_engine 플래그(Canary) 대상에게만 쓰는 새 SMA 구현 — 누적합 방식
const smaV2 = (v, n) => {
  if (n <= 0 || n > v.length) throw new RangeError("n 은 1 이상, 데이터 길이 이하여야 한다");
  const c = [0];
  for (const x of v) c.push(c[c.length - 1] + x);
  return c.slice(n).map((s, i) => (s - c[i]) / n);
};

// 결과 해석 한 줄 — 초보 사용자용 (투자 권유 아님)
function insight(prices, smaOut, rsiOut) {
  const last = prices[prices.length - 1];
  const avg = smaOut[smaOut.length - 1];
  const lines = [`현재가 ${last} 는 이동평균 ${avg.toFixed(2)} 보다 ${last >= avg ? "위 (상승 추세)" : "아래 (하락 추세)"}`];
  if (rsiOut) {
    const r = rsiOut[rsiOut.length - 1];
    lines.push(`RSI ${r.toFixed(1)}: ${r >= 70 ? "과매수 구간 (70 이상)" : r <= 30 ? "과매도 구간 (30 이하)" : "중립 구간 (30~70)"}`);
  }
  return lines;
}

module.exports = (req, res) => {
  const prices = String(req.query.prices || "").split(",").filter(Boolean).map(Number);
  const n = Number(req.query.n || 14);
  const uid = validUid(req.query.uid) ? req.query.uid : undefined;
  if (prices.length === 0 || prices.some(Number.isNaN) || !Number.isInteger(n) || prices.length > 10000) {
    return res.status(400).json({ error: "prices=쉼표로 구분한 숫자, n=정수 가 필요하다" });
  }
  const flags = evaluate(uid);
  try {
    const out = { n, engine: flags.new_engine ? "v2" : "v1" };
    out.sma = (flags.new_engine ? smaV2 : sma)(prices, n);
    if (flags.show_rsi) {
      // RSI 는 가격이 n+1 개 필요하다. 모자라면 SMA 까지 실패시키지 않고 안내만 붙인다.
      if (prices.length > n) out.rsi = rsi(prices, n);
      else out.notes = [`RSI 는 가격이 ${n + 1}개 이상 필요해 생략 (현재 ${prices.length}개)`];
    }
    if (flags.ema) out.ema = ema(prices, n);
    if (flags.insight) out.insight = insight(prices, out.sma, out.rsi);
    res.json(out);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
};
module.exports.smaV2 = smaV2;
