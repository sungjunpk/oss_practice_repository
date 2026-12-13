// 페르소나 10명의 시나리오 목표를 코드로 판정한다 (LLM 피드백 → 검증 가능한 기준).
//   node scripts/persona_scenarios.js [BASE]  → 마크다운 표
const personas = require("../feedback/personas.json");
const BASE = process.argv[2] || "https://deeptrader.vercel.app";

const get = async (q) => {
  const t = Date.now();
  const r = await fetch(`${BASE}/api/indicators?${q}`);
  return { status: r.status, body: await r.json().catch(() => ({})), ms: Date.now() - t };
};
const q = (p, extra = "") => `prices=${p.prices}&n=${p.n}&uid=${p.id}${extra}`;
const P = Object.fromEntries(personas.map((p) => [p.id, p]));

// 각 시나리오의 '목표 달성' 판정 — 근거가 된 피드백 요약과 함께
const CHECKS = {
  p01: ["매수 판단에 쓸 해석이 있다", async () => !!(await get(q(P.p01))).body.insight],
  p02: ["가격 20개·n=20 으로 SMA 를 받는다", async () => { const r = await get(q(P.p02)); return r.status === 200 && r.body.sma?.length === 1; }],
  p03: ["SMA 가 직접 계산값과 일치", async () => JSON.stringify((await get(q(P.p03))).body.sma) === "[2,3,4,5,6,7,8,9]"],
  p04: ["과매수 여부가 문장으로 보인다", async () => ((await get(q(P.p04))).body.insight || []).some((l) => l.includes("과매수"))],
  p05: ["응답 1초 미만 (3회 중 최대)", async () => Math.max(...(await Promise.all([1, 2, 3].map(() => get(q(P.p05))))).map((r) => r.ms)) < 1000],
  p06: ["수업용 해석 텍스트가 있다", async () => !!(await get(q(P.p06))).body.insight],
  p07: ["이상 입력에 4xx, 5xx 없음", async () => {
    const rs = await Promise.all([q(P.p07), "prices=1,2,3&n=-1", "prices=&n=2", `prices=${Array(20001).fill(1).join(",")}&n=2`].map(get));
    return rs.every((r) => r.status >= 400 && r.status < 500);
  }],
  p08: ["영어 UI 가 있다", async () => /lang="en"|English/i.test(await (await fetch(BASE)).text())],
  p09: ["그래프로 볼 수 있다", async () => /<canvas|<svg/i.test(await (await fetch(BASE)).text())],
  p10: ["첫 화면에 CTA·해석이 이어진다", async () => (await (await fetch(BASE)).text()).includes('id="cta"') && !!(await get(q(P.p10))).body.insight],
};

(async () => {
  const rows = [];
  for (const p of personas) {
    const [goal, check] = CHECKS[p.id];
    let ok = false;
    try { ok = await check(); } catch {}
    rows.push(`| ${p.id} | ${p.name} | ${goal} | ${ok ? "✅" : "❌"} |`);
  }
  const pass = rows.filter((r) => r.includes("✅")).length;
  console.log(`시나리오 평가 — ${BASE} — ${new Date().toISOString()} — **${pass}/10 달성**\n`);
  console.log("| id | 페르소나 | 판정 기준 | 결과 |\n|---|---|---|---|\n" + rows.join("\n"));
})();
