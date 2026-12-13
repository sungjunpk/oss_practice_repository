// 헬스체크: 지표 모듈이 실제로 계산되는지까지 확인한다 (프로세스만 살아 있는 상태는 unhealthy).
const { sma } = require("../js/index.js");
const { version } = require("../js/package.json");

module.exports = (req, res) => {
  let ok = false;
  try {
    ok = JSON.stringify(sma([1, 2, 3], 2)) === "[1.5,2.5]";
  } catch {}
  res.setHeader("Cache-Control", "no-store");
  res.status(ok ? 200 : 503).json({
    status: ok ? "ok" : "fail",
    version,
    env: process.env.VERCEL_ENV || "local",
    commit: (process.env.VERCEL_GIT_COMMIT_SHA || "").slice(0, 7) || null,
    time: new Date().toISOString(),
  });
};
