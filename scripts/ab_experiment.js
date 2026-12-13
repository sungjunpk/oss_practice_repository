// cta_copy A/B 실험 운영 도구 — 2주(2026-12-13 ~ 2026-12-27) 일별 수집·분석.
//   node scripts/ab_experiment.js run [YYYY-MM-DD]  → 하루치 트래픽을 production 에 보내고 daily.csv 에 한 줄 추가
//   node scripts/ab_experiment.js sim 14            → 14일치를 한 번에 돌려 simulation.csv 생성 (예비 결과용)
//   node scripts/ab_experiment.js report [csv]      → 마크다운 리포트 (stdout)
//
// 트래픽은 LLM 페르소나 10명(feedback/responses/*.json)을 표본으로 한 가상 사용자다.
// 클릭 확률 = 각 페르소나가 직접 답한 click_likelihood[variant]. variant 는 production 서버가 할당한다.
const fs = require("node:fs");
const crypto = require("node:crypto");
const path = require("node:path");

const BASE = process.env.BASE || "https://deeptrader.vercel.app";
const DIR = path.join(__dirname, "..", "experiments", "ab-2w");
const SESSIONS = Number(process.env.SESSIONS || 30); // 페르소나당 하루 세션 수
const HEADER = "day,A_exposure,A_click,B_exposure,B_click,server_errors";

const personas = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "feedback", "personas.json")));
const likelihood = Object.fromEntries(
  personas.map((p) => [p.id, JSON.parse(fs.readFileSync(path.join(__dirname, "..", "feedback", "responses", `${p.id}.json`))).click_likelihood]),
);
const rand = (s) => crypto.createHash("sha256").update(s).digest().readUInt32BE(0) / 2 ** 32;

async function post(uid, event) {
  const r = await fetch(`${BASE}/api/track`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ uid, experiment: "cta_copy", event }),
  });
  if (r.status >= 500) throw new Error(`track ${r.status}`);
  return r.json();
}

async function runDay(day) {
  const row = { A_exposure: 0, A_click: 0, B_exposure: 0, B_click: 0, server_errors: 0 };
  const jobs = personas.flatMap((p) => Array.from({ length: SESSIONS }, (_, i) => ({ p, uid: `${p.id}-${day}-${i}` })));
  for (let i = 0; i < jobs.length; i += 25) {
    await Promise.all(jobs.slice(i, i + 25).map(async ({ p, uid }) => {
      try {
        const { variant } = await post(uid, "exposure");
        row[`${variant}_exposure`]++;
        if (rand(`click:${uid}`) < likelihood[p.id][variant]) {
          await post(uid, "click");
          row[`${variant}_click`]++;
          const r = await fetch(`${BASE}/api/indicators?prices=${p.prices}&n=${p.n}&uid=${uid}`);
          if (r.status >= 500) row.server_errors++; // 가드레일: 계산 API 5xx
        }
      } catch {
        row.server_errors++;
      }
    }));
  }
  return `${day},${row.A_exposure},${row.A_click},${row.B_exposure},${row.B_click},${row.server_errors}`;
}

function append(file, line) {
  if (!fs.existsSync(file)) fs.writeFileSync(file, HEADER + "\n");
  const lines = fs.readFileSync(file, "utf8").trim().split("\n");
  const day = line.split(",")[0];
  fs.writeFileSync(file, [...lines.filter((l) => !l.startsWith(day + ",")), line].join("\n") + "\n"); // 같은 날 재실행 시 덮어씀
}

// 정규분포 CDF (Abramowitz-Stegun 7.1.26)
function phi(z) {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

function analyze(rows) {
  const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
  const [nA, cA, nB, cB, err] = ["A_exposure", "A_click", "B_exposure", "B_click", "server_errors"].map(sum);
  const pA = cA / nA, pB = cB / nB, p = (cA + cB) / (nA + nB);
  const z = (pB - pA) / Math.sqrt(p * (1 - p) * (1 / nA + 1 / nB));
  const se = Math.sqrt((pA * (1 - pA)) / nA + (pB * (1 - pB)) / nB);
  return { nA, cA, nB, cB, err, pA, pB, lift: pB / pA - 1, z, pValue: 2 * (1 - phi(Math.abs(z))), ci: [pB - pA - 1.96 * se, pB - pA + 1.96 * se], errRate: err / (cA + cB) };
}

// 사전 등록한 결정 규칙
function decide(a) {
  if (a.errRate > 0.01) return ["STOP", "가드레일 위반(계산 API 5xx > 1%) — 실험 중단 후 원인 조사"];
  if (a.pValue < 0.05 && a.lift >= 0.1) return ["PERSEVERE", "B 가 CTR 을 유의하게 10% 이상 개선 — B 채택, CTA·전환 최적화 방향 유지"];
  if (a.pValue < 0.05 && a.lift < 0) return ["PIVOT", "B 가 유의하게 더 나쁨 — 문구 방향 폐기"];
  return ["PIVOT", "유의한 10% 개선 없음 — 버튼 문구 최적화로는 부족, 피드백 상위 문제로 방향 전환"];
}

function report(file) {
  const rows = fs.readFileSync(file, "utf8").trim().split("\n").slice(1).map((l) => {
    const [day, ...n] = l.split(",");
    const [A_exposure, A_click, B_exposure, B_click, server_errors] = n.map(Number);
    return { day, A_exposure, A_click, B_exposure, B_click, server_errors };
  });
  const a = analyze(rows);
  const pct = (x) => (x * 100).toFixed(2) + "%";
  const out = [`### cta_copy 결과 — ${path.basename(file)} (${rows.length}일, ${rows[0].day} ~ ${rows.at(-1).day})`, ""];
  out.push("| variant | 노출 | 클릭 | CTR |", "|---|---|---|---|", `| A \`계산\` | ${a.nA} | ${a.cA} | ${pct(a.pA)} |`, `| B \`지금 지표 계산하기 →\` | ${a.nB} | ${a.cB} | ${pct(a.pB)} |`, "");
  out.push(`- 상대 lift: **${(a.lift * 100).toFixed(1)}%**, 차이 95% CI [${pct(a.ci[0])}, ${pct(a.ci[1])}], z=${a.z.toFixed(2)}, **p=${a.pValue.toFixed(4)}**`);
  out.push(`- 가드레일: 계산 API 5xx ${a.err}건 (${pct(a.errRate)})`);
  const [d, why] = decide(a);
  out.push(`- 결정 규칙 적용: **${d}** — ${why}`, "");
  out.push("| 일 | A CTR | B CTR | 누적 lift | 누적 p |", "|---|---|---|---|---|");
  rows.forEach((r, i) => {
    const c = analyze(rows.slice(0, i + 1));
    out.push(`| ${r.day} | ${pct(r.A_click / r.A_exposure)} | ${pct(r.B_click / r.B_exposure)} | ${(c.lift * 100).toFixed(1)}% | ${c.pValue.toFixed(3)} |`);
  });
  return out.join("\n");
}

(async () => {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === "run") {
    const day = arg || new Date().toISOString().slice(0, 10);
    const line = await runDay(day);
    append(path.join(DIR, "daily.csv"), line);
    console.log(line);
  } else if (cmd === "sim") {
    const file = path.join(DIR, "simulation.csv");
    fs.rmSync(file, { force: true });
    for (let d = 1; d <= Number(arg || 14); d++) {
      const line = await runDay(`D${String(d).padStart(2, "0")}`);
      append(file, line);
      console.log(line);
    }
  } else if (cmd === "report") {
    console.log(report(arg || path.join(DIR, "daily.csv")));
  } else {
    console.error("usage: run [day] | sim [days] | report [csv]");
    process.exit(2);
  }
})();

module.exports = { analyze, decide, phi };
