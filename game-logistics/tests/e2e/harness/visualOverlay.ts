import type { Page } from '@playwright/test';

export interface VisualOverlayOptions {
  enabled: boolean;
  debugTrail: boolean;
  testCaseName: string;
}

export interface TelemetrySnapshot {
  position: { x: number; y: number; z: number };
  rotation: { yaw: number; pitch: number };
  pointerLocked: boolean;
  fps: number;
  phase: string;
  activeModal: string;
  interactTarget: { id: string; label: string; kind: string } | null;
}

/**
 * Installs the Visual Mouse Cursor, Debug Trail, Pointer Lock Crosshair Indicator,
 * and Live Input Overlay HUD into the browser page via Playwright `addInitScript`.
 * Nothing here is ever bundled into production `dist/`.
 */
export async function installVisualTestHarness(
  page: Page,
  options: VisualOverlayOptions
): Promise<void> {
  if (!options.enabled) return;

  await page.addInitScript((opts: VisualOverlayOptions) => {
    const startTime = performance.now();
    let mounted = false;
    let cursorX = Math.round(window.innerWidth / 2);
    let cursorY = Math.round(window.innerHeight / 2);
    let lastYaw = 0;
    let lastPitch = 0;
    let currentAction = 'Đang khởi tạo...';
    let currentTestCase = opts.testCaseName;
    let currentStatus: 'RUNNING' | 'PASS' | 'FAIL' = 'RUNNING';
    let trailPoints: Array<{ x: number; y: number; t: number }> = [];
    let rafFps = 0;
    let frameCount = 0;
    let lastFpsSample = performance.now();

    const activeKeys = new Set<string>();
    const activeMouse = new Set<number>();

    const normalizeKeyLabel = (key: string, code?: string): string | null => {
      const k = key.toLowerCase();
      if (k === 'w' || code === 'KeyW') return 'W';
      if (k === 'a' || code === 'KeyA') return 'A';
      if (k === 's' || code === 'KeyS') return 'S';
      if (k === 'd' || code === 'KeyD') return 'D';
      if (k === 'shift' || code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
      if (k === ' ' || code === 'Space') return 'Space';
      if (k === 'e' || code === 'KeyE') return 'E';
      if (k === 'escape' || code === 'Escape') return 'Esc';
      return null;
    };

    const mount = () => {
      if (mounted || !document.body) return;
      mounted = true;

      const style = document.createElement('style');
      style.id = '__tester_overlay_styles__';
      style.textContent = `
        #__tester_trail__ {
          position: fixed; inset: 0; width: 100vw; height: 100vh;
          pointer-events: none; z-index: 2147483644;
        }
        #__tester_cursor__ {
          position: fixed; left: 0; top: 0; width: 24px; height: 24px;
          pointer-events: none; z-index: 2147483647;
          transform: translate3d(-100px, -100px, 0);
          filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.75));
          transition: opacity 0.12s ease;
        }
        #__tester_cursor__.hidden { opacity: 0; }
        #__tester_cursor__.clicking svg { transform: scale(0.84); }
        #__tester_cursor__ svg { transition: transform 0.08s ease; }
        .__tester_ripple__ {
          position: fixed; width: 14px; height: 14px; border-radius: 999px;
          border: 2.5px solid #38bdf8; background: rgba(56, 189, 248, 0.25);
          pointer-events: none; z-index: 2147483646;
          transform: translate(-50%, -50%) scale(0.5);
          animation: __tester_ripple_anim__ 0.45s ease-out forwards;
        }
        @keyframes __tester_ripple_anim__ {
          0% { opacity: 0.95; transform: translate(-50%, -50%) scale(0.4); }
          100% { opacity: 0; transform: translate(-50%, -50%) scale(2.8); }
        }
        #__tester_pl_indicator__ {
          position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%);
          pointer-events: none; z-index: 2147483645;
          display: none; flex-direction: column; align-items: center; gap: 6px;
        }
        #__tester_pl_indicator__.active { display: flex; }
        .__tester_pl_reticle__ {
          width: 34px; height: 34px; border-radius: 50%;
          border: 2px solid #22d3ee;
          box-shadow: 0 0 12px rgba(34, 211, 238, 0.7), inset 0 0 8px rgba(34, 211, 238, 0.25);
          position: relative;
        }
        .__tester_pl_reticle__::before, .__tester_pl_reticle__::after {
          content: ''; position: absolute; background: #22d3ee;
        }
        .__tester_pl_reticle__::before { left: 50%; top: -6px; width: 2px; height: 46px; transform: translateX(-50%); opacity: 0.7; }
        .__tester_pl_reticle__::after { top: 50%; left: -6px; height: 2px; width: 46px; transform: translateY(-50%); opacity: 0.7; }
        .__tester_pl_arrow__ {
          position: absolute; left: 50%; top: 50%; width: 2px; height: 18px;
          background: #facc15; transform-origin: 50% 100%;
          transform: translate(-50%, -100%) rotate(0deg);
          border-radius: 2px;
        }
        .__tester_pl_badge__ {
          background: rgba(15, 23, 42, 0.88); color: #67e8f9;
          border: 1px solid rgba(34, 211, 238, 0.55); border-radius: 999px;
          padding: 2px 8px; font: 600 10px/1.3 ui-monospace, SFMono-Regular, monospace;
          white-space: nowrap;
        }
        #__tester_hud__ {
          position: fixed; left: 12px; bottom: 12px; width: 320px; max-width: calc(100vw - 24px);
          background: rgba(10, 15, 28, 0.86); color: #e2e8f0;
          border: 1px solid rgba(56, 189, 248, 0.38); border-radius: 10px;
          padding: 10px 12px; font: 11px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
          backdrop-filter: blur(6px);
          pointer-events: none; user-select: none; z-index: 2147483646;
        }
        .__tester_hud_head__ {
          display: flex; justify-content: space-between; align-items: center; gap: 6px;
          margin-bottom: 6px; padding-bottom: 5px; border-bottom: 1px solid rgba(148, 163, 184, 0.22);
        }
        .__tester_hud_title__ { font-weight: 700; color: #38bdf8; font-size: 11px; }
        .__tester_badge__ {
          padding: 1px 7px; border-radius: 999px; font-weight: 700; font-size: 10px;
        }
        .__tester_badge__.RUNNING { background: rgba(14, 165, 233, 0.22); color: #38bdf8; border: 1px solid #0ea5e9; }
        .__tester_badge__.PASS { background: rgba(34, 197, 94, 0.22); color: #4ade80; border: 1px solid #22c55e; }
        .__tester_badge__.FAIL { background: rgba(239, 68, 68, 0.24); color: #f87171; border: 1px solid #ef4444; }
        .__tester_keys_row__ {
          display: flex; flex-wrap: wrap; gap: 4px; margin: 6px 0;
        }
        .__tester_key__ {
          padding: 2px 6px; border-radius: 4px;
          background: rgba(30, 41, 59, 0.9); border: 1px solid rgba(148, 163, 184, 0.3);
          color: #94a3b8; font-weight: 700; font-size: 10px;
          transition: background 0.06s, color 0.06s, border-color 0.06s;
        }
        .__tester_key__.active {
          background: #0ea5e9; color: #082f49; border-color: #7dd3fc;
          box-shadow: 0 0 8px rgba(56, 189, 248, 0.7);
        }
        .__tester_grid__ {
          display: grid; grid-template-columns: 1fr 1fr; gap: 3px 8px;
          font-size: 10.5px; color: #cbd5e1;
        }
        .__tester_line__ {
          margin-top: 4px; font-size: 10.5px; color: #f1f5f9;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .__tester_muted__ { color: #94a3b8; }
      `;
      document.head.appendChild(style);

      if (opts.debugTrail) {
        const trailCanvas = document.createElement('canvas');
        trailCanvas.id = '__tester_trail__';
        trailCanvas.width = window.innerWidth;
        trailCanvas.height = window.innerHeight;
        document.body.appendChild(trailCanvas);
        window.addEventListener('resize', () => {
          trailCanvas.width = window.innerWidth;
          trailCanvas.height = window.innerHeight;
        });
      }

      const cursorEl = document.createElement('div');
      cursorEl.id = '__tester_cursor__';
      cursorEl.innerHTML = `
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none">
          <path d="M4 3L19 11.5L12 13.5L9.5 20.5L4 3Z" fill="#38bdf8" stroke="#0f172a" stroke-width="1.6" stroke-linejoin="round"/>
        </svg>
      `;
      document.body.appendChild(cursorEl);

      const plEl = document.createElement('div');
      plEl.id = '__tester_pl_indicator__';
      plEl.innerHTML = `
        <div class="__tester_pl_reticle__">
          <div class="__tester_pl_arrow__" id="__tester_pl_arrow__"></div>
        </div>
        <div class="__tester_pl_badge__" id="__tester_pl_badge__">POINTER LOCK · 0.0°</div>
      `;
      document.body.appendChild(plEl);

      const hudEl = document.createElement('aside');
      hudEl.id = '__tester_hud__';
      hudEl.setAttribute('aria-hidden', 'true');
      hudEl.innerHTML = `
        <div class="__tester_hud_head__">
          <span class="__tester_hud_title__">HUMAN-LIKE GAME TESTER</span>
          <span id="__tester_timer__">00:00.0</span>
          <span class="__tester_badge__ RUNNING" id="__tester_status__">RUNNING</span>
        </div>
        <div class="__tester_line__"><span class="__tester_muted__">Case:</span> <span id="__tester_case__"></span></div>
        <div class="__tester_line__"><span class="__tester_muted__">Action:</span> <span id="__tester_action__"></span></div>
        <div class="__tester_line__"><span class="__tester_muted__">Mission:</span> <span id="__tester_mission__">-</span></div>
        <div class="__tester_keys_row__" id="__tester_keys__">
          ${['W', 'A', 'S', 'D', 'Shift', 'Space', 'E', 'Esc', 'LMB', 'RMB']
            .map((k) => `<span class="__tester_key__" data-k="${k}">${k}</span>`)
            .join('')}
        </div>
        <div class="__tester_grid__">
          <div><span class="__tester_muted__">Pos:</span> <span id="__tester_pos__">0.00, 0.00, 0.00</span></div>
          <div><span class="__tester_muted__">FPS:</span> <span id="__tester_fps__">--</span></div>
          <div><span class="__tester_muted__">Cam:</span> <span id="__tester_cam__">Y:0° P:0°</span></div>
          <div><span class="__tester_muted__">Lock:</span> <span id="__tester_lock__">OFF</span></div>
        </div>
      `;
      document.body.appendChild(hudEl);

      const updateCursorPos = (x: number, y: number) => {
        cursorX = x;
        cursorY = y;
        cursorEl.style.transform = `translate3d(${x - 4}px, ${y - 3}px, 0)`;
        if (opts.debugTrail) {
          trailPoints.push({ x, y, t: performance.now() });
          if (trailPoints.length > 90) trailPoints.shift();
        }
      };

      const spawnRipple = (x: number, y: number) => {
        const r = document.createElement('div');
        r.className = '__tester_ripple__';
        r.style.left = `${x}px`;
        r.style.top = `${y}px`;
        document.body.appendChild(r);
        setTimeout(() => r.remove(), 460);
      };

      window.addEventListener(
        'mousemove',
        (e) => {
          updateCursorPos(e.clientX, e.clientY);
        },
        true
      );
      window.addEventListener(
        'mousedown',
        (e) => {
          activeMouse.add(e.button);
          cursorEl.classList.add('clicking');
          spawnRipple(e.clientX || cursorX, e.clientY || cursorY);
        },
        true
      );
      window.addEventListener(
        'mouseup',
        (e) => {
          activeMouse.delete(e.button);
          cursorEl.classList.remove('clicking');
        },
        true
      );
      window.addEventListener(
        'keydown',
        (e) => {
          const label = normalizeKeyLabel(e.key, e.code);
          if (label) activeKeys.add(label);
        },
        true
      );
      window.addEventListener(
        'keyup',
        (e) => {
          const label = normalizeKeyLabel(e.key, e.code);
          if (label) activeKeys.delete(label);
        },
        true
      );

      (window as unknown as Record<string, unknown>).__TESTER_HUD__ = {
        setAction: (text: string) => {
          currentAction = text;
        },
        setTestCase: (name: string) => {
          currentTestCase = name;
        },
        setStatus: (status: 'RUNNING' | 'PASS' | 'FAIL') => {
          currentStatus = status;
        },
        setCursor: (x: number, y: number) => {
          updateCursorPos(x, y);
        },
      };

      const renderLoop = () => {
        frameCount += 1;
        const now = performance.now();
        if (now - lastFpsSample >= 400) {
          rafFps = Math.round((frameCount * 1000) / (now - lastFpsSample));
          frameCount = 0;
          lastFpsSample = now;
        }

        const elapsedSec = (now - startTime) / 1000;
        const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
        const secs = (elapsedSec % 60).toFixed(1).padStart(4, '0');

        const timerEl = document.getElementById('__tester_timer__');
        if (timerEl) timerEl.textContent = `${mins}:${secs}`;

        const caseEl = document.getElementById('__tester_case__');
        if (caseEl) caseEl.textContent = currentTestCase;

        const actionEl = document.getElementById('__tester_action__');
        if (actionEl) actionEl.textContent = currentAction;

        const statusEl = document.getElementById('__tester_status__');
        if (statusEl) {
          statusEl.textContent = currentStatus;
          statusEl.className = `__tester_badge__ ${currentStatus}`;
        }

        const stepText = document.getElementById('hud-step')?.textContent?.trim() || '-';
        const titleText = document.getElementById('hud-title')?.textContent?.trim() || '';
        const missionEl = document.getElementById('__tester_mission__');
        if (missionEl) missionEl.textContent = titleText ? `${stepText} · ${titleText}` : stepText;

        const keyEls = document.querySelectorAll('#__tester_keys__ .__tester_key__');
        keyEls.forEach((el) => {
          const k = el.getAttribute('data-k');
          if (!k) return;
          const isOn =
            k === 'LMB' ? activeMouse.has(0) : k === 'RMB' ? activeMouse.has(2) : activeKeys.has(k);
          el.classList.toggle('active', isOn);
        });

        const telemetryFn = (window as unknown as Record<string, unknown>).__GAME_READONLY_TELEMETRY__ as
          | (() => TelemetrySnapshot)
          | undefined;
        const t = telemetryFn ? telemetryFn() : null;
        const pointerLocked = t ? t.pointerLocked : Boolean(document.pointerLockElement);

        cursorEl.classList.toggle('hidden', pointerLocked);
        plEl.classList.toggle('active', pointerLocked);

        if (t) {
          const posEl = document.getElementById('__tester_pos__');
          if (posEl) posEl.textContent = `${t.position.x.toFixed(2)}, ${t.position.y.toFixed(2)}, ${t.position.z.toFixed(2)}`;

          const yawDeg = (t.rotation.yaw * 180) / Math.PI;
          const pitchDeg = (t.rotation.pitch * 180) / Math.PI;
          const camEl = document.getElementById('__tester_cam__');
          if (camEl) camEl.textContent = `Y:${yawDeg.toFixed(1)}° P:${pitchDeg.toFixed(1)}°`;

          const fpsEl = document.getElementById('__tester_fps__');
          if (fpsEl) fpsEl.textContent = String(t.fps || rafFps);

          const lockEl = document.getElementById('__tester_lock__');
          if (lockEl) lockEl.textContent = pointerLocked ? 'ON (LOCKED)' : 'OFF';

          if (pointerLocked) {
            const dyaw = t.rotation.yaw - lastYaw;
            const dpitch = t.rotation.pitch - lastPitch;
            const arrow = document.getElementById('__tester_pl_arrow__');
            if (arrow) {
              const angle = Math.abs(dyaw) + Math.abs(dpitch) > 0.001 ? (Math.atan2(dyaw, -dpitch) * 180) / Math.PI : yawDeg;
              arrow.style.transform = `translate(-50%, -100%) rotate(${angle.toFixed(1)}deg)`;
            }
            const badge = document.getElementById('__tester_pl_badge__');
            if (badge) {
              badge.textContent = `POINTER LOCK · Yaw ${yawDeg.toFixed(1)}° · Pitch ${pitchDeg.toFixed(1)}°`;
            }
          }
          lastYaw = t.rotation.yaw;
          lastPitch = t.rotation.pitch;
        } else {
          const fpsEl = document.getElementById('__tester_fps__');
          if (fpsEl) fpsEl.textContent = String(rafFps);
          const lockEl = document.getElementById('__tester_lock__');
          if (lockEl) lockEl.textContent = pointerLocked ? 'ON' : 'OFF';
        }

        if (opts.debugTrail) {
          const trailCanvas = document.getElementById('__tester_trail__') as HTMLCanvasElement | null;
          if (trailCanvas) {
            const ctx = trailCanvas.getContext('2d');
            if (ctx) {
              ctx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);
              trailPoints = trailPoints.filter((p) => now - p.t < 1100);
              if (trailPoints.length > 1) {
                for (let i = 1; i < trailPoints.length; i++) {
                  const p0 = trailPoints[i - 1];
                  const p1 = trailPoints[i];
                  const alpha = Math.max(0, 1 - (now - p1.t) / 1100) * 0.65;
                  ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
                  ctx.lineWidth = 2.2;
                  ctx.beginPath();
                  ctx.moveTo(p0.x, p0.y);
                  ctx.lineTo(p1.x, p1.y);
                  ctx.stroke();
                }
              }
            }
          }
        }

        requestAnimationFrame(renderLoop);
      };

      requestAnimationFrame(renderLoop);
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mount);
    } else {
      mount();
    }
    setInterval(mount, 150);
  }, options);
}
