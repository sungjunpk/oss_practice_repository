// Feature Flag · A/B 실험 평가. `_` 로 시작해 Vercel 함수로 노출되지 않는다.
const crypto = require("node:crypto");

// (key, uid) → 0~99 버킷. 같은 사용자는 항상 같은 버킷이고, 키마다 독립이다.
// 퍼센트 롤아웃에서 1% 에 든 사용자는 10%·50% 에도 항상 포함된다 (bucket < p).
const bucket = (key, uid) =>
  crypto.createHash("sha256").update(`${key}:${uid}`).digest().readUInt32BE(0) % 100;
const list = (v) => (v || "").split(",").map((s) => s.trim()).filter(Boolean);

// 평가 순서: 환경 변수 강제(on/off) → 대상 사용자 → 대상 환경 → 퍼센트 롤아웃 → 기본값
const FLAGS = {
  show_rsi: { force: "FLAG_SHOW_RSI", default: true }, // 킬스위치: 환경 변수로만 제어
  ema: { force: "FLAG_EMA", users: "FLAG_EMA_USERS", envs: ["preview", "local"], default: false }, // 베타: 대상 사용자·프리뷰 환경
  new_engine: { force: "FLAG_NEW_ENGINE", percent: "FLAG_NEW_ENGINE_PERCENT", default: false }, // Canary: 퍼센트 롤아웃
  insight: { force: "FLAG_INSIGHT", default: true }, // 결과 해석 문구 (페르소나 피드백 1순위)
};

const EXPERIMENTS = { cta_copy: ["A", "B"] };
const EVENTS = ["exposure", "click"];

function isEnabled(name, uid, env = process.env) {
  const f = FLAGS[name];
  if (env[f.force] === "on") return true;
  if (env[f.force] === "off") return false;
  if (f.users && uid && list(env[f.users]).includes(uid)) return true;
  if (f.envs && f.envs.includes(env.VERCEL_ENV || "local")) return true;
  if (f.percent && uid && bucket(name, uid) < Number(env[f.percent] || 0)) return true;
  return f.default;
}

const evaluate = (uid, env) =>
  Object.fromEntries(Object.keys(FLAGS).map((n) => [n, isEnabled(n, uid, env)]));

// 실험도 플래그로 제어: EXP_<실험명>=off 면 모두 대조군(첫 variant), =<variant> 면 그 variant 로 고정
function variant(exp, uid, env = process.env) {
  const vs = EXPERIMENTS[exp];
  const force = env[`EXP_${exp.toUpperCase()}`];
  if (force === "off") return vs[0];
  if (vs.includes(force)) return force;
  return vs[bucket(exp, uid) % vs.length];
}

const validUid = (uid) => typeof uid === "string" && /^[\w-]{1,64}$/.test(uid);

module.exports = { FLAGS, EXPERIMENTS, EVENTS, bucket, isEnabled, evaluate, variant, validUid };
