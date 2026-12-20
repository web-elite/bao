import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 15000 },
  use: {
    baseURL: "http://127.0.0.1:5178",
    channel: process.env.CI ? undefined : "chrome",
    reducedMotion: "reduce",
  },
  webServer: {
    command: "node tests/server.mjs",
    url: "http://127.0.0.1:5178",
    timeout: 90000,
  },
});
