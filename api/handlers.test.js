const test = require("node:test");
const assert = require("node:assert");

// Vercel req/res 최소 대역
const call = (handler, { method = "GET", query = {}, body } = {}) => {
  const res = { code: 200, headers: {}, body: undefined };
  res.status = (c) => ((res.code = c), res);
  res.json = (b) => ((res.body = b), res);
  res.setHeader = (k, v) => (res.headers[k] = v);
  handler({ method, query, body }, res);
  return res;
};

const health = require("./health.js");
const flags = require("./flags.js");
const track = require("./track.js");
const indicators = require("./indicators.js");

test("health: 지표 계산까지 정상이면 200", () => {
  const r = call(health);
  assert.equal(r.code, 200);
  assert.equal(r.body.status, "ok");
  assert.equal(r.headers["Cache-Control"], "no-store");
});

test("flags: uid 검증·플래그·variant 반환", () => {
  assert.equal(call(flags, { query: {} }).code, 400);
  assert.equal(call(flags, { query: { uid: "a b" } }).code, 400);
  const r = call(flags, { query: { uid: "alice" } });
  assert.equal(r.code, 200);
  assert.deepStrictEqual(Object.keys(r.body.flags), ["show_rsi", "ema", "new_engine", "insight"]);
  assert.ok(["A", "B"].includes(r.body.experiments.cta_copy));
});

test("track: POST 만, 입력 검증, variant 는 서버가 계산", (t) => {
  t.mock.method(console, "log", () => {});
  assert.equal(call(track, { method: "GET" }).code, 405);
  assert.equal(call(track, { method: "POST", body: { uid: "u", experiment: "x", event: "click" } }).code, 400);
  assert.equal(call(track, { method: "POST" }).code, 400);
  const r = call(track, { method: "POST", body: { uid: "alice", experiment: "cta_copy", event: "click", variant: "Z" } });
  assert.equal(r.code, 200);
  assert.notEqual(r.body.variant, "Z");
  assert.equal(console.log.mock.callCount(), 1);
});

test("indicators: 입력 검증·플래그별 응답", () => {
  assert.equal(call(indicators, { query: { prices: "a", n: "2" } }).code, 400);
  assert.equal(call(indicators, { query: {} }).code, 400);
  assert.equal(call(indicators, { query: { prices: "1,2", n: "5" } }).code, 400); // 계산 단계 RangeError
  const r = call(indicators, { query: { prices: "1,2,3,4", n: "2", uid: "carol" } });
  assert.equal(r.body.engine, "v1");
  assert.deepStrictEqual(r.body.sma, [1.5, 2.5, 3.5]);
  assert.ok(r.body.rsi && r.body.ema); // local 환경이라 ema on
});

test("indicators: new_engine·show_rsi 플래그 토글", () => {
  process.env.FLAG_NEW_ENGINE = "on";
  process.env.FLAG_SHOW_RSI = "off";
  try {
    const r = call(indicators, { query: { prices: "1,2,3,4", n: "2", uid: "carol" } });
    assert.equal(r.body.engine, "v2");
    assert.deepStrictEqual(r.body.sma, [1.5, 2.5, 3.5]);
    assert.equal(r.body.rsi, undefined);
    assert.throws(() => indicators.smaV2([1], 2), RangeError);
  } finally {
    delete process.env.FLAG_NEW_ENGINE;
    delete process.env.FLAG_SHOW_RSI;
  }
});

test("indicators: 가격이 n 개뿐이면 SMA 는 주고 RSI 는 안내로 대체 (p02 시나리오)", () => {
  const r = call(indicators, { query: { prices: "1,2,3", n: "3", uid: "carol" } });
  assert.equal(r.code, 200);
  assert.deepStrictEqual(r.body.sma, [2]);
  assert.equal(r.body.rsi, undefined);
  assert.match(r.body.notes[0], /4개 이상/);
});

test("indicators: insight 해석 문구 (p01·p04·p06·p10 시나리오)", () => {
  const up = call(indicators, { query: { prices: "1,2,3,4,5", n: "2", uid: "carol" } }).body.insight;
  assert.match(up[0], /위 \(상승 추세\)/);
  assert.match(up[1], /과매수/);
  const down = call(indicators, { query: { prices: "5,4,3,2,1", n: "2", uid: "carol" } }).body.insight;
  assert.match(down[0], /아래/);
  assert.match(down[1], /과매도/);
  const flat = call(indicators, { query: { prices: "1,2,1,2,1", n: "2", uid: "carol" } }).body.insight;
  assert.match(flat[1], /중립/);
  process.env.FLAG_INSIGHT = "off";
  try {
    assert.equal(call(indicators, { query: { prices: "1,2,3", n: "2" } }).body.insight, undefined);
  } finally {
    delete process.env.FLAG_INSIGHT;
  }
});
