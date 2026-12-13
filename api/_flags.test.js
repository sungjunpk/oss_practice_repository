const test = require("node:test");
const assert = require("node:assert");
const { isEnabled, variant, bucket } = require("./_flags.js");
const { smaV2 } = require("./indicators.js");
const { sma } = require("../js/index.js");

const uids = Array.from({ length: 10000 }, (_, i) => `user-${i}`);

test("환경 변수 강제 > 대상 사용자 > 환경 > 퍼센트", () => {
  assert.equal(isEnabled("show_rsi", "u", {}), true);
  assert.equal(isEnabled("show_rsi", "u", { FLAG_SHOW_RSI: "off" }), false);
  assert.equal(isEnabled("ema", "alice", { VERCEL_ENV: "production", FLAG_EMA_USERS: "alice,bob" }), true);
  assert.equal(isEnabled("ema", "carol", { VERCEL_ENV: "production", FLAG_EMA_USERS: "alice,bob" }), false);
  assert.equal(isEnabled("ema", "carol", { VERCEL_ENV: "preview" }), true);
  assert.equal(isEnabled("ema", "alice", { VERCEL_ENV: "preview", FLAG_EMA: "off", FLAG_EMA_USERS: "alice" }), false);
  assert.equal(isEnabled("new_engine", "u", { FLAG_NEW_ENGINE_PERCENT: "100" }), true);
  assert.equal(isEnabled("new_engine", "u", { FLAG_NEW_ENGINE_PERCENT: "0" }), false);
});

test("A/B 할당: 같은 사용자는 항상 같은 variant, 비율은 약 50:50", () => {
  for (const u of uids.slice(0, 500)) assert.equal(variant("cta_copy", u), variant("cta_copy", u));
  const b = uids.filter((u) => variant("cta_copy", u) === "B").length / uids.length;
  assert.ok(b > 0.48 && b < 0.52, `B 비율 ${b}`);
});

test("퍼센트 롤아웃: 단계가 올라가도 기존 대상은 빠지지 않는다", () => {
  const on = (p) => new Set(uids.filter((u) => isEnabled("new_engine", u, { FLAG_NEW_ENGINE_PERCENT: String(p) })));
  const [s1, s10, s50] = [on(1), on(10), on(50)];
  for (const u of s1) assert.ok(s10.has(u));
  for (const u of s10) assert.ok(s50.has(u));
  assert.ok(Math.abs(s10.size / uids.length - 0.1) < 0.01);
});

test("실험·플래그 버킷은 서로 독립", () => {
  const same = uids.filter((u) => bucket("cta_copy", u) === bucket("new_engine", u)).length;
  assert.ok(same < 200);
});

test("smaV2 는 sma 와 같은 결과", () => {
  assert.deepStrictEqual(smaV2([1, 2, 3, 4, 5], 2), sma([1, 2, 3, 4, 5], 2));
});

test("실험 킬스위치: EXP_CTA_COPY=off → 전원 A, =B → 전원 B", () => {
  assert.ok(uids.slice(0, 200).every((u) => variant("cta_copy", u, { EXP_CTA_COPY: "off" }) === "A"));
  assert.ok(uids.slice(0, 200).every((u) => variant("cta_copy", u, { EXP_CTA_COPY: "B" }) === "B"));
});
