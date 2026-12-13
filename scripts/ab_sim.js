// 라이브 A/B 실험 로그 생성: 가상 사용자 N명이 production API 를 실제로 호출한다.
//   node scripts/ab_sim.js [N=200] > experiments/summary.txt  (이벤트는 experiments/log.jsonl)
// ① /api/flags 를 두 번 호출해 같은 variant 가 오는지(할당 일관성) ② exposure·click 이벤트를 /api/track 으로 전송.
// 클릭 확률은 가상 값(A 10%, B 15%)이다 — 실제 사용자 행동이 아니다.
const fs = require("node:fs");
const BASE = process.env.BASE || "https://deeptrader.vercel.app";
const N = Number(process.argv[2] || 200);
const CLICK = { A: 0.1, B: 0.15 };

// 재현 가능한 의사난수 (uid 별 고정)
const rand = (s) => require("node:crypto").createHash("sha256").update(`click:${s}`).digest().readUInt32BE(0) / 2 ** 32;
const track = (uid, event) =>
  fetch(`${BASE}/api/track`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ uid, experiment: "cta_copy", event }) }).then((r) => r.json());

(async () => {
  const lines = [];
  const stat = { A: { users: 0, clicks: 0 }, B: { users: 0, clicks: 0 } };
  let inconsistent = 0;
  for (let i = 0; i < N; i += 20) {
    await Promise.all(Array.from({ length: Math.min(20, N - i) }, async (_, k) => {
      const uid = `sim-${i + k}`;
      const [a, b] = await Promise.all([1, 2].map(() => fetch(`${BASE}/api/flags?uid=${uid}`).then((r) => r.json())));
      const v = a.experiments.cta_copy;
      if (v !== b.experiments.cta_copy) inconsistent++;
      const exp = await track(uid, "exposure");
      if (exp.variant !== v) inconsistent++; // 서버 이벤트의 variant 도 같아야 한다
      lines.push(exp);
      stat[v].users++;
      if (rand(uid) < CLICK[v]) { lines.push(await track(uid, "click")); stat[v].clicks++; }
    }));
  }
  lines.sort((x, y) => x.ts.localeCompare(y.ts));
  fs.writeFileSync("experiments/log.jsonl", lines.map((l) => JSON.stringify(l)).join("\n") + "\n");
  console.log(`실험 cta_copy — ${BASE}, 가상 사용자 ${N}명, ${new Date().toISOString()}`);
  console.log(`할당 일관성: 불일치 ${inconsistent}건 (flags 2회 호출 + track 이벤트 variant 비교)`);
  console.log("variant | 사용자 | 클릭 | 전환율");
  for (const [v, s] of Object.entries(stat)) console.log(`${v}       | ${s.users}    | ${s.clicks}   | ${((s.clicks / s.users) * 100).toFixed(1)}%`);
  console.log(`이벤트 ${lines.length}건 → experiments/log.jsonl`);
})();
