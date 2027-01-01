import { defineConfig } from '@playwright/test';

// Tests run against the static build in out/ (run `npm run build` first).
export default defineConfig({
  testDir: './e2e',
  outputDir: 'reports/test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['json', { outputFile: 'reports/playwright.json' }], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: { baseURL: 'http://localhost:4173' },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: 'serve out -l 4173 --no-clipboard',
    // Not `url`: Playwright probes it before starting the server, and under WSL's mirrored networking a closed loopback
    // port never refuses, so every local run lost over two minutes. If the port is taken, `serve` moves to another one; waiting
    // for this exact port makes that fail instead of testing whatever else is running there.
    wait: { stdout: /localhost:4173/ },
    timeout: 15_000,
  },
});
