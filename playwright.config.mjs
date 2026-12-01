import { defineConfig, devices } from "@playwright/test";

if (
  !process.env.TEST_APP_URL ||
  !["127.0.0.1", "localhost"].includes(
    new URL(process.env.TEST_APP_URL).hostname,
  )
)
  throw new Error("Run npm test so the tests use isolated services.");
export default defineConfig({
  testDir: "./tests",
  timeout: 45000,
  expect: { timeout: 10000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "test-results/results.json" }]],
  use: {
    baseURL: process.env.TEST_APP_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "api", testMatch: "api.spec.mjs" },
    {
      name: "chromium-desktop",
      testMatch: "ui.spec.mjs",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "webkit-mobile",
      testMatch: "ui.spec.mjs",
      use: {
        ...devices["iPhone 13"],
        launchOptions: process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
          ? { executablePath: process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE }
          : {},
      },
    },
  ],
});
