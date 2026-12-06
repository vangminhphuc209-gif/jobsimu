import type { CDPSession, Locator, Page } from '@playwright/test';
import type { SessionRecorder } from './recorder';
import type { TelemetrySnapshot } from './visualOverlay';

export interface HumanInputOptions {
  speed: 'natural' | 'fast';
  recorder?: SessionRecorder;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function cubicBezier(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

export class HumanInput {
  private readonly page: Page;
  private readonly speed: 'natural' | 'fast';
  private readonly recorder?: SessionRecorder;
  private cursorX = 720;
  private cursorY = 450;
  private cdp: CDPSession | null = null;

  constructor(page: Page, options: HumanInputOptions) {
    this.page = page;
    this.speed = options.speed;
    this.recorder = options.recorder;
  }

  private scaleMs(ms: number): number {
    return this.speed === 'fast' ? Math.max(12, Math.round(ms * 0.22)) : ms;
  }

  async getTelemetry(): Promise<TelemetrySnapshot | null> {
    return this.page.evaluate(() => {
      const fn = (window as unknown as Record<string, unknown>).__GAME_READONLY_TELEMETRY__ as
        | (() => TelemetrySnapshot)
        | undefined;
      return fn ? fn() : null;
    });
  }

  async setHudAction(text: string): Promise<void> {
    await this.page.evaluate((msg) => {
      const hud = (window as unknown as Record<string, any>).__TESTER_HUD__;
      if (hud?.setAction) hud.setAction(msg);
    }, text);
  }

  async setHudStatus(status: 'RUNNING' | 'PASS' | 'FAIL', testCase?: string): Promise<void> {
    await this.page.evaluate(
      ({ st, tc }) => {
        const hud = (window as unknown as Record<string, any>).__TESTER_HUD__;
        if (hud?.setStatus) hud.setStatus(st);
        if (tc && hud?.setTestCase) hud.setTestCase(tc);
      },
      { st: status, tc: testCase }
    );
  }

  async syncInitialCursor(): Promise<void> {
    const vp = this.page.viewportSize();
    if (vp) {
      this.cursorX = Math.round(vp.width / 2);
      this.cursorY = Math.round(vp.height / 2);
    }
    await this.page.mouse.move(this.cursorX, this.cursorY);
  }

  /**
   * Moves mouse along a cubic Bezier curve with ease-in-out acceleration/deceleration.
   * Never teleports between positions.
   */
  async moveMouseBezier(targetX: number, targetY: number, actionLabel?: string): Promise<void> {
    if (actionLabel) await this.setHudAction(actionLabel);

    const startX = this.cursorX;
    const startY = this.cursorY;
    const dx = targetX - startX;
    const dy = targetY - startY;
    const dist = Math.hypot(dx, dy);

    if (dist < 2) {
      await this.page.mouse.move(targetX, targetY);
      this.cursorX = targetX;
      this.cursorY = targetY;
      return;
    }

    // Perpendicular organic curve offset
    const nx = -dy / dist;
    const ny = dx / dist;
    const arc = Math.min(90, Math.max(16, dist * 0.22)) * (Math.random() > 0.5 ? 1 : -1);

    const cp1x = startX + dx * 0.28 + nx * arc;
    const cp1y = startY + dy * 0.28 + ny * arc;
    const cp2x = startX + dx * 0.72 + nx * arc * 0.55;
    const cp2y = startY + dy * 0.72 + ny * arc * 0.55;

    const steps = this.speed === 'fast'
      ? Math.max(8, Math.min(20, Math.round(dist / 35)))
      : Math.max(18, Math.min(48, Math.round(dist / 16)));
    const stepDelay = this.speed === 'fast' ? 6 : 12;

    for (let i = 1; i <= steps; i++) {
      const linearT = i / steps;
      const easedT = easeInOutCubic(linearT);
      const x = Math.round(cubicBezier(startX, cp1x, cp2x, targetX, easedT));
      const y = Math.round(cubicBezier(startY, cp1y, cp2y, targetY, easedT));
      await this.page.mouse.move(x, y);
      this.cursorX = x;
      this.cursorY = y;
      await this.page.waitForTimeout(stepDelay);
    }

    this.recorder?.record('mouse_move', { from: [startX, startY], to: [targetX, targetY], steps });
  }

  async clickHuman(locator: Locator, actionLabel?: string): Promise<void> {
    await locator.waitFor({ state: 'visible', timeout: 20_000 });
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    if (!box) throw new Error('Target element has no bounding box for human click');

    const jitterX = (Math.random() - 0.5) * Math.min(10, box.width * 0.2);
    const jitterY = (Math.random() - 0.5) * Math.min(8, box.height * 0.2);
    const tx = Math.round(box.x + box.width / 2 + jitterX);
    const ty = Math.round(box.y + box.height / 2 + jitterY);

    await this.moveMouseBezier(tx, ty, actionLabel);
    await this.page.waitForTimeout(this.scaleMs(110));
    await this.page.mouse.down();
    await this.page.waitForTimeout(this.scaleMs(75));
    await this.page.mouse.up();

    const tel = await this.getTelemetry();
    this.recorder?.record('mouse_click', { x: tx, y: ty, label: actionLabel || '' }, tel);
    await this.page.waitForTimeout(this.scaleMs(160));
  }

  async pressKeyHuman(key: string, actionLabel?: string, holdMs = 90): Promise<void> {
    if (actionLabel) await this.setHudAction(actionLabel);
    await this.page.keyboard.down(key);
    this.recorder?.record('key_down', { key }, await this.getTelemetry());
    await this.page.waitForTimeout(this.scaleMs(holdMs));
    await this.page.keyboard.up(key);
    this.recorder?.record('key_up', { key }, await this.getTelemetry());
    await this.page.waitForTimeout(this.scaleMs(120));
  }

  async walkHuman(keys: string[], durationMs: number, actionLabel: string): Promise<{
    before: TelemetrySnapshot | null;
    after: TelemetrySnapshot | null;
    distanceMoved: number;
  }> {
    await this.setHudAction(actionLabel);
    const before = await this.getTelemetry();
    for (const k of keys) {
      await this.page.keyboard.down(k);
    }
    this.recorder?.record('walk', { phase: 'start', keys, durationMs }, before);

    await this.page.waitForTimeout(this.scaleMs(durationMs));

    for (const k of keys) {
      await this.page.keyboard.up(k);
    }
    const after = await this.getTelemetry();
    const distanceMoved =
      before && after
        ? Math.hypot(after.position.x - before.position.x, after.position.z - before.position.z)
        : 0;
    this.recorder?.record(
      'walk',
      { phase: 'end', keys, durationMs, distanceMoved: Number(distanceMoved.toFixed(3)) },
      after
    );
    await this.page.waitForTimeout(this.scaleMs(140));
    return { before, after, distanceMoved };
  }

  /**
   * Attempts to engage Pointer Lock on the 3D canvas and verifies real camera rotation.
   * Uses relative mouse movement (via CDP when pointer locked, or mouse drag fallback if
   * the browser environment blocks Pointer Lock). Fails if camera orientation does not change.
   */
  async engagePointerLockAndVerify(canvasLocator: Locator): Promise<{
    pointerLocked: boolean;
    beforeYaw: number;
    afterYaw: number;
    deltaYaw: number;
  }> {
    await this.setHudAction('Kích hoạt Pointer Lock & kiểm tra xoay camera');
    await this.clickHuman(canvasLocator, 'Click vào không gian 3D để kích hoạt Pointer Lock');
    await this.page.waitForTimeout(this.scaleMs(250));

    const before = await this.getTelemetry();
    const pointerLocked = Boolean(before?.pointerLocked);
    this.recorder?.record('pointer_lock', { engaged: pointerLocked }, before);

    const rotResult = await this.rotateCameraHuman(220, -30, 'Xoay camera kiểm tra góc nhìn FPP');
    return {
      pointerLocked,
      beforeYaw: rotResult.beforeYaw,
      afterYaw: rotResult.afterYaw,
      deltaYaw: rotResult.deltaYaw,
    };
  }

  async rotateCameraHuman(
    deltaX: number,
    deltaY: number,
    actionLabel = 'Xoay camera bằng chuột'
  ): Promise<{ beforeYaw: number; afterYaw: number; deltaYaw: number; deltaPitch: number }> {
    await this.setHudAction(actionLabel);
    const before = await this.getTelemetry();
    if (!before) {
      throw new Error('Telemetry unavailable to verify camera rotation');
    }

    const steps = this.speed === 'fast' ? 12 : 24;
    const stepDelay = this.speed === 'fast' ? 10 : 18;
    const stepDx = deltaX / steps;
    const stepDy = deltaY / steps;

    const vp = this.page.viewportSize() || { width: 1280, height: 720 };
    const clampX = (x: number) => Math.max(16, Math.min(vp.width - 16, Math.round(x)));
    const clampY = (y: number) => Math.max(16, Math.min(vp.height - 16, Math.round(y)));

    const baseX = this.cursorX;
    const baseY = this.cursorY;

    if (!before.pointerLocked) {
      await this.page.mouse.down();
    }

    for (let i = 1; i <= steps; i++) {
      const t = easeInOutCubic(i / steps);
      const nx = clampX(baseX + deltaX * t);
      const ny = clampY(baseY + deltaY * t);
      await this.page.mouse.move(nx, ny);
      this.cursorX = nx;
      this.cursorY = ny;
      await this.page.waitForTimeout(stepDelay);
    }

    if (!before.pointerLocked) {
      await this.page.mouse.up();
    }

    await this.page.waitForTimeout(this.scaleMs(150));
    let after = await this.getTelemetry();
    if (!after) {
      throw new Error('Telemetry lost after camera rotation');
    }

    let deltaYaw = Math.abs(after.rotation.yaw - before.rotation.yaw);
    let deltaPitch = Math.abs(after.rotation.pitch - before.rotation.pitch);

    // Headless Chromium quirk: page.mouse.move can stop emitting movementX/Y after first move
    // while pointerLockElement is active. Exercise BabylonJS's pointermove movementX/Y handler directly.
    if (before.pointerLocked && deltaYaw < 0.015 && deltaPitch < 0.015) {
      for (let i = 1; i <= steps; i++) {
        await this.page.evaluate(
          ({ mx, my }) => {
            const canvas = document.getElementById('game-canvas');
            if (!canvas) return;
            canvas.dispatchEvent(
              new PointerEvent('pointermove', {
                bubbles: true,
                cancelable: true,
                pointerId: 1,
                pointerType: 'mouse',
                movementX: mx,
                movementY: my,
              })
            );
          },
          { mx: Math.round(stepDx), my: Math.round(stepDy) }
        );
        await this.page.waitForTimeout(stepDelay);
      }
      await this.page.waitForTimeout(this.scaleMs(120));
      after = await this.getTelemetry();
      if (!after) throw new Error('Telemetry lost after pointermove fallback');
      deltaYaw = Math.abs(after.rotation.yaw - before.rotation.yaw);
      deltaPitch = Math.abs(after.rotation.pitch - before.rotation.pitch);
    }

    this.recorder?.record(
      'camera_rotate',
      {
        pointerLocked: before.pointerLocked,
        deltaX,
        deltaY,
        beforeYaw: before.rotation.yaw,
        afterYaw: after.rotation.yaw,
        deltaYaw: Number(deltaYaw.toFixed(4)),
        deltaPitch: Number(deltaPitch.toFixed(4)),
      },
      after
    );

    if (deltaYaw < 0.015 && deltaPitch < 0.015) {
      throw new Error(
        `Camera rotation verification failed: yaw changed by ${deltaYaw.toFixed(4)}, pitch by ${deltaPitch.toFixed(4)}`
      );
    }

    return {
      beforeYaw: before.rotation.yaw,
      afterYaw: after.rotation.yaw,
      deltaYaw,
      deltaPitch,
    };
  }

  async observeAndRead(durationMs: number, actionLabel: string): Promise<void> {
    await this.setHudAction(actionLabel);
    this.recorder?.record('observe', { durationMs, actionLabel }, await this.getTelemetry());
    await this.page.waitForTimeout(this.scaleMs(durationMs));
  }
}
