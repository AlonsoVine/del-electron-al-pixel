// Capturas de referencia de la página entera. El 3D (lienzo, póster y etiquetas) se enmascara:
// sin GPU se dibuja por software y cambia de una pasada a otra.
const { test, expect } = require('@playwright/test');

const ocultar3d = (page) => [page.locator('.escena'), page.locator('.etiqueta3d')];

test('portada y relato completo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForFunction(() => document.querySelector('.escena.con-3d'), null, { timeout: 90000 });
  await page.waitForTimeout(500);
  await expect(page).toHaveScreenshot('portada.png', { mask: ocultar3d(page) });
  await expect(page).toHaveScreenshot('relato.png', { fullPage: true, mask: ocultar3d(page) });
});

test('explorar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForFunction(() => document.querySelector('.escena.con-3d'), null, { timeout: 90000 });
  await page.click('#explorarBtn');
  await page.click('[data-pieza="cpu"]');
  await page.waitForTimeout(800);
  await expect(page).toHaveScreenshot('explorar-cpu.png', { mask: [page.locator('.escena canvas'), page.locator('.etiqueta3d')] });
});
