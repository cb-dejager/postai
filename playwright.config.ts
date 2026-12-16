import { defineConfig } from "@playwright/test";
import { testDatabaseUrl } from "./tests/global-setup";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const testDbUrl = testDatabaseUrl();
const runLocalStripeWebhookE2E = process.env.RUN_LOCAL_STRIPE_WEBHOOK_E2E === "1";
const testAdminPassword = "playwright-validation-only";
const testEncryptionKey = "42".repeat(32);
const localStripeTestKey = "sk_test_postai_local_only";
const localStripeWebhookSecret = "whsec_postai_local_only";
// Optional local override for environments where the Playwright browser CDN is
// unreachable: point at any compatible Chromium. Unused (and no-op) in CI.
const localChromiumExecutable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
// Keep every E2E process pinned to local fixtures and synthetic credentials. No .env
// secret can enable live billing, AI calls, or real email delivery in browser tests.
process.env.DATABASE_URL = testDbUrl;
process.env.ADMIN_PASSWORD = testAdminPassword;
process.env.POSTAI_SETTINGS_ENCRYPTION_KEY = testEncryptionKey;
process.env.RUN_LOCAL_STRIPE_WEBHOOK_E2E = runLocalStripeWebhookE2E ? "1" : "0";
process.env.STRIPE_SECRET_KEY = "";
process.env.STRIPE_WEBHOOK_SECRET = runLocalStripeWebhookE2E ? localStripeWebhookSecret : "";
process.env.OPENAI_API_KEY = "";
process.env.SMTP_HOST = "";
process.env.SMTP_USER = "";
process.env.SMTP_PASS = "";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  globalSetup: "./tests/global-setup.ts",
  globalTeardown: "./tests/global-teardown.ts",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  // In CI also emit GitHub annotations so a failed run names the failing test
  // in the check-run annotations, not only in the (large) raw log.
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    // Pre-acknowledge the shared cookie notice for every test context so the
    // fixed bottom banner can never intercept clicks (the dedicated cookie
    // test clears it explicitly). Applies in CI and locally alike.
    storageState: "tests/fixtures/storage-state.json",
    ...(localChromiumExecutable
      ? {
          launchOptions: {
            executablePath: localChromiumExecutable,
            args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
          },
        }
      : {}),
  },
  webServer: {
    command: "npm run dev -- --hostname 0.0.0.0 --port 3000",
    url: `${baseURL}/api/health`,
    // Never silently run E2E against a stale production/standalone server on port 3000.
    // Opt in to reuse only when the caller has verified the server environment.
    reuseExistingServer: !process.env.CI && process.env.PLAYWRIGHT_REUSE_SERVER === "1",
    timeout: 120_000,
    env: {
      NODE_ENV: "development",
      DATABASE_URL: testDbUrl,
      STRIPE_SECRET_KEY: runLocalStripeWebhookE2E ? localStripeTestKey : "",
      STRIPE_WEBHOOK_SECRET: runLocalStripeWebhookE2E ? localStripeWebhookSecret : "",
      RUN_LOCAL_STRIPE_WEBHOOK_E2E: runLocalStripeWebhookE2E ? "1" : "0",
      OPENAI_API_KEY: "",
      SMTP_HOST: "",
      SMTP_USER: "",
      SMTP_PASS: "",
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      HOSTNAME: "0.0.0.0",
      ADMIN_PASSWORD: testAdminPassword,
      POSTAI_SETTINGS_ENCRYPTION_KEY: testEncryptionKey,
    },
  },
});
