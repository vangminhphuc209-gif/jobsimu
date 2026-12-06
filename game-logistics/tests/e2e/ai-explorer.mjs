import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const ROOT_DIR = path.resolve(import.meta.dirname, '..', '..');
const PORT = 5174;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const MAX_STEPS = Number(process.env.AI_EXPLORE_STEPS || 10);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const HEADLESS = process.env.CI === '1' || process.env.HEADLESS === '1';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForServer(url, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await sleep(300);
  }
  throw new Error(`Dev server did not respond at ${url} within ${timeoutMs}ms`);
}

async function askGeminiVision(screenshotBase64, stateSnapshot, stepNum) {
  const prompt = `You are an AI Exploratory Game Tester observing a 3D Logistics Warehouse Simulator in Chromium.
Current step: ${stepNum}/${MAX_STEPS}
Telemetry & UI state:
${JSON.stringify(stateSnapshot, null, 2)}

Choose ONE next human-like action to explore the map, find NPCs, read dialogues, test UI/WMS choices, or detect bugs.
Respond ONLY with valid JSON matching one of:
{"action":"click","selector":"#start-new","reason":"..."}
{"action":"walk","key":"KeyW","durationMs":1100,"reason":"..."}
{"action":"rotate","dx":140,"dy":0,"reason":"..."}
{"action":"press","key":"e","reason":"..."}
{"action":"observe","ms":800,"reason":"..."}
{"action":"report_bug","bug":"...","reason":"..."}
{"action":"done","reason":"..."}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inline_data: { mime_type: 'image/png', data: screenshotBase64 } },
            ],
          },
        ],
        generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Gemini API HTTP ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Empty response from Gemini Vision API');
  return JSON.parse(text);
}

async function run() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const runDir = path.join(ROOT_DIR, 'test-results', 'runs', `ai-${stamp}`);
  fs.mkdirSync(runDir, { recursive: true });

  console.log(`[AI-EXPLORER] Starting Vite dev server on ${BASE_URL}...`);
  const viteProc = spawn('npx', ['vite', '--port', String(PORT), '--host', '127.0.0.1'], {
    cwd: ROOT_DIR,
    stdio: 'ignore',
    detached: false,
  });

  const consoleErrors = [];
  const networkErrors = [];
  const findings = [];
  const stepsLog = [];
  let browser;

  try {
    await waitForServer(BASE_URL);

    browser = await chromium.launch({
      headless: HEADLESS,
      args: [
        '--start-maximized',
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
      ],
    });

    const context = await browser.newContext({
      viewport: HEADLESS ? { width: 1440, height: 900 } : null,
      recordVideo: { dir: runDir, size: { width: 1280, height: 720 } },
    });
    await context.tracing.start({ screenshots: true, snapshots: true });

    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 400) networkErrors.push({ url: res.url(), status: res.status() });
    });

    await page.route('**/api/logistics/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: false }),
      });
    });

    await page.goto(BASE_URL);
    await page.locator('#start-new').waitFor({ state: 'visible', timeout: 45000 });

    if (!GEMINI_API_KEY) {
      const shotPath = path.join(runDir, 'step-01-initial.png');
      await page.screenshot({ path: shotPath });
      const state = await page.evaluate(() => ({
        telemetry: window.__GAME_READONLY_TELEMETRY__ ? window.__GAME_READONLY_TELEMETRY__() : null,
        hudStep: document.getElementById('hud-step')?.textContent?.trim() || '',
        visibleModals: document.getElementById('modal-backdrop')?.classList.contains('open') || false,
        bodyTextSample: document.body.innerText.slice(0, 400),
      }));

      const report = {
        mode: 'ai',
        status: 'LIMITATION_REPORTED',
        limitation:
          'AI_VISION_UNAVAILABLE: Không tìm thấy GEMINI_API_KEY trong biến môi trường. Tester không giả lập kết quả AI PASS. Hãy dùng Playwright MCP với AI Coding Agent hoặc đặt GEMINI_API_KEY để chạy vòng lặp AI Vision tự động.',
        mcpReady: true,
        screenshots: [shotPath],
        initialState: state,
        consoleErrors,
        networkErrors,
      };
      fs.writeFileSync(path.join(runDir, 'summary.json'), JSON.stringify(report, null, 2));
      console.warn(`\n[AI-EXPLORER] ${report.limitation}`);
      console.log(`[AI-EXPLORER] Evidence & MCP snapshot saved to: ${runDir}`);
      await context.tracing.stop({ path: path.join(runDir, 'trace.zip') });
      await context.close();
      return;
    }

    // Full AI Vision Exploratory Loop when GEMINI_API_KEY is available
    for (let step = 1; step <= MAX_STEPS; step++) {
      const shotPath = path.join(runDir, `step-${String(step).padStart(2, '0')}.png`);
      const buf = await page.screenshot({ path: shotPath });
      const stateSnapshot = await page.evaluate(() => ({
        telemetry: window.__GAME_READONLY_TELEMETRY__ ? window.__GAME_READONLY_TELEMETRY__() : null,
        hudStep: document.getElementById('hud-step')?.textContent?.trim() || '',
        hudTitle: document.getElementById('hud-title')?.textContent?.trim() || '',
        modalOpen: document.getElementById('modal-backdrop')?.classList.contains('open') || false,
        interactVisible: document.getElementById('interact-prompt')?.classList.contains('visible') || false,
        hasUndefinedText: /\b(undefined|NaN|null)\b/.test(document.body.innerText),
      }));

      if (stateSnapshot.hasUndefinedText) {
        findings.push({ step, type: 'UI_TEXT_ANOMALY', detail: 'Detected raw undefined/NaN/null in UI' });
      }

      const decision = await askGeminiVision(buf.toString('base64'), stateSnapshot, step);
      stepsLog.push({ step, stateSnapshot, decision, screenshot: shotPath });
      console.log(`[AI-EXPLORER] Step ${step}: ${decision.action} (${decision.reason || ''})`);

      if (decision.action === 'done') break;
      if (decision.action === 'report_bug') {
        findings.push({ step, type: 'AI_BUG_REPORT', detail: decision.bug || decision.reason });
      } else if (decision.action === 'click' && decision.selector) {
        await page.locator(decision.selector).first().click({ timeout: 5000 }).catch(() => {});
      } else if (decision.action === 'walk' && decision.key) {
        await page.keyboard.down(decision.key);
        await sleep(Math.min(2500, Number(decision.durationMs) || 800));
        await page.keyboard.up(decision.key);
      } else if (decision.action === 'rotate') {
        await page.mouse.down();
        await page.mouse.move(720 + (Number(decision.dx) || 120), 450 + (Number(decision.dy) || 0), { steps: 12 });
        await page.mouse.up();
      } else if (decision.action === 'press' && decision.key) {
        await page.keyboard.press(decision.key);
      } else {
        await sleep(Number(decision.ms) || 600);
      }
      await sleep(350);
    }

    await context.tracing.stop({ path: path.join(runDir, 'trace.zip') });
    await context.close();

    const summary = {
      mode: 'ai',
      status: consoleErrors.length === 0 && findings.length === 0 ? 'PASS' : 'FINDINGS_REPORTED',
      stepsExecuted: stepsLog.length,
      findings,
      consoleErrors,
      networkErrors,
      stepsLog,
    };
    fs.writeFileSync(path.join(runDir, 'summary.json'), JSON.stringify(summary, null, 2));
    console.log(`[AI-EXPLORER] Completed. Summary saved to: ${runDir}/summary.json`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    viteProc.kill('SIGTERM');
  }
}

run().catch((err) => {
  console.error('[AI-EXPLORER] Fatal error:', err);
  process.exit(1);
});
