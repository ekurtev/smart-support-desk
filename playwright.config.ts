import { defineConfig, devices } from "@playwright/test";

// Accessibility smoke tests (axe, WCAG 2.2 AA). Runs against production by default;
// set E2E_BASE_URL to test another deployment. The form success test mocks /api/tickets,
// so no request ever reaches n8n.
export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "https://smart-support-desk-nu.vercel.app",
    ...devices["Desktop Chrome"],
  },
});
