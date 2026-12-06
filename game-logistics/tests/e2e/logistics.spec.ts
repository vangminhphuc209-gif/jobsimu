import { expect, test } from '@playwright/test';

test.describe('Logistics 3D Simulator E2E', () => {
  test('loads 3D warehouse, completes pre-survey, opens WMS & pause menu without errors or overflow', async ({ page }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    // In standalone Vite preview (without PHP backend), simulate unauthenticated/offline API cleanly
    await page.route('**/api/logistics/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: false }),
      });
    });

    await page.goto('/');

    const canvas = page.locator('#game-canvas');
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(200);
    expect(box!.height).toBeGreaterThan(200);

    // Wait for GLB assets to finish loading and start modal to appear
    const startBtn = page.locator('#start-new');
    await expect(startBtn).toBeVisible({ timeout: 45_000 });

    // Start new shift -> Pre-survey modal
    await startBtn.click();
    const preSubmitBtn = page.locator('#pre-submit');
    await expect(preSubmitBtn).toBeVisible();

    // Submit pre-survey -> Enter 3D warehouse
    await preSubmitBtn.click();
    const modalBackdrop = page.locator('#modal-backdrop');
    await expect(modalBackdrop).not.toHaveClass(/open/);

    // Verify HUD is populated
    await expect(page.locator('#hud-step')).not.toHaveText('Đang tải...');
    await expect(page.locator('#hud-title')).toBeVisible();

    // Open WMS modal and switch tabs
    await page.locator('#btn-wms').click();
    await expect(modalBackdrop).toHaveClass(/open/);
    const wmsTabs = modalBackdrop.locator('.wms-tab');
    expect(await wmsTabs.count()).toBeGreaterThan(1);
    await wmsTabs.nth(1).click();

    // Close WMS modal
    await modalBackdrop.locator('button:has-text("Đóng")').first().click();
    await expect(modalBackdrop).not.toHaveClass(/open/);

    // Open Pause modal and resume
    await page.locator('#btn-pause').click();
    await expect(modalBackdrop).toHaveClass(/open/);
    await page.locator('#p-resume').click();
    await expect(modalBackdrop).not.toHaveClass(/open/);

    // Check no horizontal overflow
    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(hasOverflow).toBe(false);

    expect(pageErrors, `Page errors: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
  });

  test('gallery.html loads cleanly without runtime errors', async ({ page }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('/gallery.html');
    await page.waitForLoadState('networkidle');

    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(hasOverflow).toBe(false);

    expect(pageErrors, `Page errors: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
  });
});
