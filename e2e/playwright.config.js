const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: ".",
  timeout: 30000,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.BASE_URL || "https://deeptrader.vercel.app",
    screenshot: "only-on-failure", // 실패 시 test-results/ 에 스크린샷 저장 → CI 아티팩트
    trace: "retain-on-failure",
  },
});
