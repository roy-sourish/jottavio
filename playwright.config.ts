import { defineConfig, devices } from "@playwright/test";

const URL = "http://localhost:4173";

export default defineConfig({
  testDir: "e2e",
  // Not .test.ts: Vitest would pick those up too.
  testMatch: "**/*.e2e.ts",
  reporter: "list",
  // Every test has its own browser profile, so tests in one file can't clash.
  fullyParallel: true,

  // A stray test.only would skip every other test and still pass.
  forbidOnly: Boolean(process.env.CI),
  // A test that passes on the second try is hiding a timing bug.
  retries: 0,

  use: {
    baseURL: URL,
    // Open with: npx playwright show-trace <trace.zip>
    trace: "retain-on-failure",
  },

  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],

  // The built app, because that is what ships.
  webServer: {
    command:
      "npx vite build && npx vite preview --port 4173 --strictPort",
    url: URL,
    // A server left running would serve an old build.
    reuseExistingServer: false,
  },
});
