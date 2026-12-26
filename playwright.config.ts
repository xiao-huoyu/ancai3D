import { defineConfig } from '@playwright/test'

declare const process: { env: { PREVIEW?: string } }
const preview = process.env.PREVIEW
export default defineConfig({
  testDir: './tests',
  timeout: 40000,
  workers: 1,
  use: {
    baseURL: preview || 'http://127.0.0.1:5173',
    channel: 'chrome',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  webServer: preview
    ? undefined
    : {
        command: 'node node_modules/vite/bin/vite.js --port 5173 --strictPort',
        url: 'http://127.0.0.1:5173',
        timeout: 20000,
        reuseExistingServer: false,
      },
})
