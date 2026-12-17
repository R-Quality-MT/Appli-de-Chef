import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
const emulator = !!process.env.FIRESTORE_EMULATOR_HOST
const port = emulator ? 4175 : 4173
const baseURL = 'http://127.0.0.1:' + port
export default defineConfig({
  testDir: 'tests',
  outputDir: emulator ? 'test-results-sync' : 'test-results',
  testMatch: emulator ? '**/sync.spec.ts' : '**/app.spec.ts',
  workers: 2,
  timeout: 60000,
  use: {
    baseURL,
    trace: 'retain-on-failure',
    launchOptions: { executablePath: existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined },
  },
  webServer: {
    command:
      (emulator ? 'npx vite preview --mode emulator' : 'npm run preview --') +
      ' --host 127.0.0.1 --strictPort --port ' +
      port,
    url: baseURL,
    reuseExistingServer: false,
  },
})
