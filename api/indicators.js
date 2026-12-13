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
    if (flags.show_rsi) out.rsi = rsi(prices, n);
    if (flags.ema) out.ema = ema(prices, n);
    res.json(out);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
};
module.exports.smaV2 = smaV2;
