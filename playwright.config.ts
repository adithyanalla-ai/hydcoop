import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e", workers: 1, timeout: 60_000, reporter: [["list"]],
  use: { baseURL: "http://localhost:3200", reducedMotion: "reduce" },
  webServer: [
    { command: "npx next start -p 3200", url: "http://localhost:3200", env: { APP_MODE: "demo", AUTH_IP_LIMIT: "1000", DEMO_OUTBOX: "/tmp/hydcoop-outbox.txt", NEXT_PUBLIC_SITE_URL: "http://localhost:3200", ...(process.env.E2E_OCR ? { OCR_PROVIDER: "tesseract" } : {}) }, reuseExistingServer: false },
    // A second demonstration with its own untouched data, for the V1.3 journeys.
    { command: "npx next start -p 3203", url: "http://localhost:3203", env: { APP_MODE: "demo", AUTH_IP_LIMIT: "1000", DEMO_OUTBOX: "/tmp/hydcoop-outbox.txt", NEXT_PUBLIC_SITE_URL: "http://localhost:3203", ...(process.env.E2E_OCR ? { OCR_PROVIDER: "tesseract" } : {}) }, reuseExistingServer: false },
    { command: "npx next start -p 3201", url: "http://localhost:3201", env: { APP_MODE: "production", SESSION_SECRET: "e2e-only-secret-e2e-only-secret-e2e-only" }, reuseExistingServer: false },
    { command: "node tests/e2e/media-stub.mjs", url: "http://localhost:3299/", reuseExistingServer: false },
    // A public deployment: even with demonstration mode asked for, it must publish no fictional data.
    { command: "npx next start -p 3202", url: "http://localhost:3202", env: { APP_MODE: "demo", VERCEL_ENV: "production", PUBLIC_MEDIA_SUPABASE_URL: "http://localhost:3299", PUBLIC_MEDIA_SUPABASE_KEY: "test-publishable-key" }, reuseExistingServer: false },
  ],
});
