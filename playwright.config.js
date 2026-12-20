// Pruebas de regresión visual (solo en desarrollo; no se publican en la web)
const { defineConfig } = require('@playwright/test');
const os = require('os');
module.exports = defineConfig({
  testDir: 'e2e',
  timeout: 120000,
  expect: { timeout: 45000, toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
  use: {
    baseURL: 'http://127.0.0.1:4363',
    launchOptions: { executablePath: `${os.homedir()}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome` },
  },
  webServer: { command: 'python3 herramientas/servir.py 4363', url: 'http://127.0.0.1:4363', reuseExistingServer: true },
  projects: [
    { name: 'movil', use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 } },
    { name: 'escritorio', use: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } },
  ],
});
