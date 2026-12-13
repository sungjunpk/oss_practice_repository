// GET /api/flags?uid=... → 이 사용자의 플래그·실험 variant
const { evaluate, variant, validUid, EXPERIMENTS } = require("./_flags.js");

module.exports = (req, res) => {
  const { uid } = req.query;
  if (!validUid(uid)) return res.status(400).json({ error: "uid 는 영숫자·-·_ 1~64자" });
  res.setHeader("Cache-Control", "no-store");
  res.json({
    uid,
    flags: evaluate(uid),
    experiments: Object.fromEntries(Object.keys(EXPERIMENTS).map((e) => [e, variant(e, uid)])),
  });
};
