// Canary 롤아웃 검증: rollout/canary.json 의 단계(1→10→50→100%)를 차례로 적용하고
// 단계마다 헬스체크(① 라이브 /api/health ② canary 대상 사용자의 new_engine 오류율)를 통과해야 다음 단계로 간다.
// 실패하면 즉시 percent=0 으로 롤백한다.
//   node scripts/canary.js           → 정상 시나리오
//   node scripts/canary.js --fault   → new_engine 에 결함을 주입한 시나리오 (자동 롤백 확인)
const cfg = require("../rollout/canary.json");
const { isEnabled } = require("../api/_flags.js");
const { smaV2 } = require("../api/indicators.js");
const { sma } = require("../js/index.js");

const fault = process.argv.includes("--fault");
// 결함 주입: 가격이 6개 이상이면 마지막 값을 빠뜨리는 버그 (일부 입력에서만 터지는 현실적인 버그)
const engine = fault ? (v, n) => smaV2(v, n).slice(0, v.length >= 6 ? -1 : undefined) : smaV2;

const users = Array.from({ length: cfg.healthcheck.sampleUsers }, (_, i) => `user-${i}`);
const inputFor = (i) => Array.from({ length: 3 + (i % 5) }, (_, k) => 100 + ((i * 7 + k * 13) % 17));

async function liveHealth() {
  try {
    const r = await fetch(cfg.healthcheck.url, { signal: AbortSignal.timeout(10000) });
    return r.ok && (await r.json()).status === "ok";
  } catch {
    return false;
  }
}

function canaryErrorRate(percent) {
  const env = { [cfg.env]: String(percent) };
  let canary = 0;
  let errors = 0;
  users.forEach((u, i) => {
    if (!isEnabled(cfg.flag, u, env)) return;
    canary++;
    const v = inputFor(i);
    try {
      if (JSON.stringify(engine(v, 3)) !== JSON.stringify(sma(v, 3))) errors++;
    } catch {
      errors++;
    }
  });
  return { canary, errors, rate: canary ? errors / canary : 0 };
}

(async () => {
  const log = (s) => console.log(`${new Date().toISOString()} ${s}`);
  log(`시나리오: ${fault ? "결함 주입" : "정상"} / 단계 ${cfg.stages.join("→")}% / 허용 오류율 ${cfg.healthcheck.maxErrorRate * 100}%`);
  let current = 0;
  for (const p of cfg.stages) {
    current = p;
    const live = await liveHealth();
    const { canary, errors, rate } = canaryErrorRate(p);
    const ok = live && rate <= cfg.healthcheck.maxErrorRate;
    log(`[${String(p).padStart(3)}%] ${cfg.env}=${p} canary 사용자 ${canary}/${users.length}, 오류 ${errors} (${(rate * 100).toFixed(2)}%), /api/health ${live ? "ok" : "FAIL"} → ${ok ? "통과" : "실패"}`);
    if (!ok) {
      current = cfg.rollback.percent;
      log(`⛔ 자동 롤백: ${cfg.env}=${current} (모든 사용자 v1 엔진으로 복귀)`);
      const after = canaryErrorRate(current);
      log(`롤백 확인: canary 사용자 ${after.canary}명, /api/health ${(await liveHealth()) ? "ok" : "FAIL"}`);
      process.exitCode = fault ? 0 : 1; // 결함 시나리오에서 롤백되면 기대한 결과
      return;
    }
  }
  log(`✅ 롤아웃 완료: ${cfg.env}=${current}`);
  if (fault) process.exitCode = 1; // 결함이 있는데 100% 까지 갔다면 검증 실패
})();
