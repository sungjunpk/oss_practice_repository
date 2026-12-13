// GET /api/indicators?prices=1,2,3,4,5&n=2 → { sma, rsi }
const { sma, rsi } = require("../js/index.js");

module.exports = (req, res) => {
  const prices = String(req.query.prices || "").split(",").filter(Boolean).map(Number);
  const n = Number(req.query.n || 14);
  if (prices.length === 0 || prices.some(Number.isNaN) || !Number.isInteger(n) || prices.length > 10000) {
    return res.status(400).json({ error: "prices=쉼표로 구분한 숫자, n=정수 가 필요하다" });
  }
  try {
    res.json({ n, sma: sma(prices, n), rsi: rsi(prices, n) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
};
