import { expect, test } from '@playwright/test';
import { HumanInput } from './harness/humanInput';
import { SessionRecorder } from './harness/recorder';
import { installVisualTestHarness } from './harness/visualOverlay';

const TEST_MODE = process.env.GAME_TEST_MODE || 'ci';
const IS_LIVE = TEST_MODE === 'live';
const KEEP_OPEN =
  process.env.KEEP_OPEN !== undefined ? process.env.KEEP_OPEN === '1' : IS_LIVE;

test.describe('Human-like Visual Game Tester — Logistics 3D', () => {
  test('plays 3D warehouse with human-like Bezier cursor, WASD movement, Pointer Lock, NPC interaction & recording', async ({
    page,
  }) => {
    const testCaseName = 'Logistics 3D — Human-like Visual Playthrough';
    const recorder = new SessionRecorder(TEST_MODE, testCaseName);
    recorder.attachPageListeners(page);

    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await installVisualTestHarness(page, {
      enabled: IS_LIVE || process.env.GAME_TEST_VISUAL === '1',
      debugTrail: IS_LIVE || process.env.GAME_TEST_TRAIL === '1',
      testCaseName,
    });

    const human = new HumanInput(page, {
      speed: IS_LIVE ? 'natural' : 'fast',
      recorder,
    });

    // Mock backend API cleanly when running standalone without PHP server
    await page.route('**/api/logistics/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: false }),
      });
    });

    let passed = false;
    try {
      await page.goto('/');
      await human.syncInitialCursor();
      await human.setHudStatus('RUNNING', testCaseName);
      await human.setHudAction('Chờ tải mô hình kho hàng 3D (GLB)...');

      const canvas = page.locator('#game-canvas');
      await expect(canvas).toBeVisible();

      const startBtn = page.locator('#start-new');
      await expect(startBtn).toBeVisible({ timeout: 45_000 });
      await human.observeAndRead(500, 'Quan sát màn hình chào mừng');

      // 1. Start shift -> Pre-survey
      await human.clickHuman(startBtn, 'Click "Bắt đầu ca làm"');
      const preSubmitBtn = page.locator('#pre-submit');
      await expect(preSubmitBtn).toBeVisible();
      await human.observeAndRead(700, 'Đọc khảo sát đầu ca');

      await human.clickHuman(preSubmitBtn, 'Gửi khảo sát đầu ca');
      const modalBackdrop = page.locator('#modal-backdrop');
      await expect(modalBackdrop).not.toHaveClass(/open/);
      await expect(page.locator('#hud-step')).not.toHaveText('Đang tải...');

      // 2. Pointer Lock & Camera Rotation verification
      const plResult = await human.engagePointerLockAndVerify(canvas);
      expect(plResult.deltaYaw).toBeGreaterThan(0.015);

      // Rotate camera back toward Supervisor NPC (spawn=(3.2, 3.2), supervisor=(6.5, 2.6))
      await human.rotateCameraHuman(-200, 25, 'Xoay camera quan sát khu văn phòng & Supervisor');

      // 3. Human-like WASD + Shift + Space movement
      const walkRes = await human.walkHuman(['KeyW'], 1100, 'Giữ phím W đi bộ tiến về phía trước');
      expect(walkRes.distanceMoved).toBeGreaterThan(0.25);

      await human.walkHuman(['KeyW', 'ShiftLeft'], 650, 'Giữ W + Shift di chuyển nhanh hơn');
      await human.pressKeyHuman('Space', 'Nhấn Space kiểm tra thao tác phím');

      // Aim around slightly to locate Supervisor / interactable prompt naturally
      let foundInteractable = false;
      const aimOffsets: Array<[number, number]> = [
        [0, 0],
        [90, 0],
        [-180, 0],
        [90, 15],
      ];
      for (const [dx, dy] of aimOffsets) {
        if (dx !== 0 || dy !== 0) {
          await human.rotateCameraHuman(dx, dy, 'Quan sát tìm NPC / điểm tương tác');
        }
        const tel = await human.getTelemetry();
        if (tel?.interactTarget) {
          foundInteractable = true;
          break;
        }
      }

      if (foundInteractable) {
        await human.pressKeyHuman('e', 'Nhấn phím E tương tác với đối tượng trước mặt');
        await human.observeAndRead(900, 'Đọc hội thoại / thông tin tương tác');
        if (await modalBackdrop.evaluate((el) => el.classList.contains('open'))) {
          await human.pressKeyHuman('Escape', 'Nhấn Esc đóng hộp thoại');
        }
      } else {
        // Walk a bit more toward Supervisor (x=6.5, z=2.6) using real WASD
        await human.walkHuman(['KeyD'], 700, 'Giữ D điều chỉnh vị trí sang phải');
      }

      // 4. Open WMS via real Tab key, switch tabs with Bezier cursor, close with Esc
      await human.pressKeyHuman('Tab', 'Nhấn Tab mở hệ thống quản lý kho (WMS)');
      await expect(modalBackdrop).toHaveClass(/open/);
      await human.observeAndRead(600, 'Quan sát giao diện WMS');

      const wmsTabs = modalBackdrop.locator('.wms-tab');
      expect(await wmsTabs.count()).toBeGreaterThan(1);
      await human.clickHuman(wmsTabs.nth(1), 'Chuyển sang tab WMS thứ 2');
      await human.observeAndRead(500, 'Đọc nội dung tab WMS');

      await human.pressKeyHuman('Escape', 'Nhấn Esc đóng WMS');
      await expect(modalBackdrop).not.toHaveClass(/open/);

      // 5. Pause menu via Esc & resume
      await human.pressKeyHuman('Escape', 'Nhấn Esc mở Menu tạm dừng');
      await expect(modalBackdrop).toHaveClass(/open/);
      await human.observeAndRead(450, 'Kiểm tra Menu tạm dừng');
      await human.clickHuman(page.locator('#p-resume'), 'Click Tiếp tục ca làm');
      await expect(modalBackdrop).not.toHaveClass(/open/);

      // 6. Responsive overflow & error assertions
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(hasOverflow).toBe(false);
      expect(pageErrors, `Page errors: ${pageErrors.join(' | ')}`).toEqual([]);
      expect(consoleErrors, `Console errors: ${consoleErrors.join(' | ')}`).toEqual([]);

      passed = true;
      await human.setHudStatus('PASS', testCaseName);
      await human.setHudAction('Hoàn tất kiểm thử — Tất cả kiểm tra đạt!');
    } catch (err) {
      await human.setHudStatus('FAIL', testCaseName);
      await human.setHudAction(`LỖI: ${(err as Error).message}`);
      await recorder.captureScreenshot(page, 'failure');
      throw err;
    } finally {
      const summaryPath = recorder.flush({
        status: passed ? 'PASS' : 'FAIL',
        pageErrors,
        consoleErrors,
      });
      console.log(`[SessionRecorder] Report saved: ${summaryPath}`);

      if (KEEP_OPEN && !process.env.CI) {
        console.log(
          '\n[LIVE OBSERVATION MODE] Trình duyệt đang giữ mở để bạn quan sát. Đóng cửa sổ trình duyệt hoặc nhấn Ctrl+C để kết thúc.\n'
        );
        await new Promise<void>((resolve) => {
          page.once('close', () => resolve());
        });
      }
    }
  });
});
