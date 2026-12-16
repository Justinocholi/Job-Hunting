import { defineConfig, devices } from "@playwright/test";

const baseURL=process.env.JOBPILOT_TEST_URL ?? "http://127.0.0.1:3000";
const executablePath=process.env.JOBPILOT_CHROMIUM_PATH;

export default defineConfig({
  testDir:"./tests",
  testMatch:"**/*.spec.ts",
  use:{...devices["Desktop Chrome"],baseURL,launchOptions:{executablePath}},
  webServer:process.env.JOBPILOT_TEST_URL ? undefined : {
    command:"npm run dev -- --hostname 127.0.0.1 --port 3000",
    url:baseURL,
    reuseExistingServer:!process.env.CI,
    timeout:60000,
  },
});
