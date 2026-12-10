import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

/**
 * Some environments ship a pre-provisioned Chromium whose build number does not
 * match the one this Playwright release downloads. When such a build is present
 * we point at it directly; otherwise Playwright resolves its own as usual, so
 * CI with a normal `playwright install` is unaffected.
 */
function preinstalledChromium(): string | undefined {
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH;
  if (!root || !existsSync(root)) return undefined;

  const candidate = readdirSync(root)
    .filter((entry) => /^chromium-\d+$/.test(entry))
    .map((entry) => join(root, entry, 'chrome-linux', 'chrome'))
    .find((path) => existsSync(path));

  return candidate;
}

const executablePath = preinstalledChromium();

const PORT = 3100;
const baseURL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],

  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Full Chromium in new headless mode. The default headless shell reads
        // Notification.permission as 'denied' even after grantPermissions.
        channel: 'chromium',
        launchOptions: executablePath ? { executablePath } : {},
      },
    },
  ],

  webServer: {
    // Built output rather than dev, so the E2E run exercises the same code
    // path production does — including the real CSP, which differs in dev.
    command: 'pnpm build && pnpm start',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      PORT: String(PORT),
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://nestedflow:nestedflow@localhost:5432/nestedflow_e2e',
      // Bill photos go to a folder here, so upload, view and delete run end to end.
      BILL_STORAGE: 'local',
      BILL_STORAGE_DIR: '.data/e2e-bills',
      AUTH_SECRET: 'e2e-secret-at-least-32-characters-long-for-playwright',
      APP_URL: baseURL,
      TRUST_PROXY_HEADERS: 'false',
      // Push turned on with a key pair made for these tests alone, and sends
      // written to the log: there is no push service to reach from here.
      VAPID_PUBLIC_KEY:
        'BOcgEqvuYzMMFWcNHSfeCDahR3Db67b23boJ5N-5qEl_2VEM4m8IAUZHNCkkrRkNS_IGKlKukZh3sFPM5-lXTk4',
      VAPID_PRIVATE_KEY: 'iTE699G6uRjC-o1cINr5m9masRiL6szDkTohEby-4-g',
      VAPID_SUBJECT: 'mailto:e2e@example.com',
      PUSH_TRANSPORT: 'log',
    },
  },
});
