// E2E 시나리오: 대상 사용자(alice)가 페이지에 들어와 지표를 계산한다.
// 서버 상태 표시 → A/B variant 와 플래그 표시 → 계산 클릭 → SMA·RSI·EMA(alice 전용 플래그) 결과 확인
const { test, expect } = require("@playwright/test");

test("대상 사용자가 지표를 계산한다", async ({ page }) => {
  const tracked = [];
  page.on("request", (r) => r.url().endsWith("/api/track") && tracked.push(r.postDataJSON().event));

  await page.goto("/?uid=alice");
  await expect(page.locator("#health")).toHaveText(/^정상/);
  await expect(page.locator("#variant")).toHaveText(/^[AB]$/);
  await expect(page.locator("#flags")).toContainText("ema:on");

  await page.fill("#prices", "100,102,101,105,107,106,110");
  await page.fill("#n", "3");
  await page.locator("#cta").click();

  const out = page.locator("#out");
  await expect(out).toContainText("SMA: 101.00, 102.67, 104.33, 106.00, 107.67");
  await expect(out).toContainText("RSI:");
  await expect(out).toContainText("EMA:");
  expect(tracked).toEqual(["exposure", "click"]);

  // 실패 시 스크린샷 아티팩트 동작 확인용 (workflow_dispatch 의 force_fail 입력)
  if (process.env.E2E_FORCE_FAIL === "true") await expect(out).toContainText("의도된 실패");
});
