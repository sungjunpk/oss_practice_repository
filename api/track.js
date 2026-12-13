// POST /api/track {uid, experiment, event} → 실험 이벤트를 구조화 로그(JSON 한 줄)로 남긴다.
// variant 는 클라이언트 값을 믿지 않고 서버가 uid 로 다시 계산한다.
const { variant, validUid, EXPERIMENTS, EVENTS } = require("./_flags.js");

module.exports = (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const { uid, experiment, event } = req.body || {};
  if (!validUid(uid) || !EXPERIMENTS[experiment] || !EVENTS.includes(event)) {
    return res.status(400).json({ error: "uid, experiment, event 확인" });
  }
  const log = {
    type: "ab_event",
    ts: new Date().toISOString(),
    experiment,
    variant: variant(experiment, uid),
    event,
    uid,
    env: process.env.VERCEL_ENV || "local",
  };
  console.log(JSON.stringify(log)); // Vercel Runtime Logs 로 수집
  res.status(200).json(log);
};
