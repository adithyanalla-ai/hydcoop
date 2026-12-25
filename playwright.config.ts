import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e", workers: 1, timeout: 60_000, reporter: [["list"]],
  use: { baseURL: "http://localhost:3200", reducedMotion: "reduce" },
  webServer: [
    { command: "npx next start -p 3200", url: "http://localhost:3200", env: { APP_MODE: "demo", AUTH_IP_LIMIT: "1000", NEXT_PUBLIC_SITE_URL: "http://localhost:3200", ...(process.env.E2E_OCR ? { OCR_PROVIDER: "tesseract" } : {}) }, reuseExistingServer: false },
    { command: "npx next start -p 3201", url: "http://localhost:3201", env: { APP_MODE: "production", SESSION_SECRET: "e2e-only-secret-e2e-only-secret-e2e-only" }, reuseExistingServer: false },
  ],
});
