import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import type { TelemetrySnapshot } from './visualOverlay';

export interface RecordedAction {
  seq: number;
  ts: string;
  elapsedMs: number;
  type:
    | 'mouse_move'
    | 'mouse_click'
    | 'key_down'
    | 'key_up'
    | 'key_press'
    | 'camera_rotate'
    | 'walk'
    | 'observe'
    | 'assert'
    | 'pointer_lock';
  detail: Record<string, unknown>;
  telemetry?: TelemetrySnapshot | null;
}

export interface ConsoleEntry {
  ts: string;
  type: string;
  text: string;
}

export interface NetworkEntry {
  ts: string;
  method: string;
  url: string;
  status: number | null;
  failedReason?: string;
}

export class SessionRecorder {
  public readonly runDir: string;
  public readonly mode: string;
  public readonly testCaseName: string;
  private readonly startMs = Date.now();
  private actions: RecordedAction[] = [];
  private consoleLogs: ConsoleEntry[] = [];
  private networkLogs: NetworkEntry[] = [];
  private failureScreenshots: string[] = [];
  private seq = 0;

  constructor(mode: string, testCaseName: string, baseResultsDir?: string) {
    this.mode = mode;
    this.testCaseName = testCaseName;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const root = baseResultsDir || path.resolve(process.cwd(), 'test-results', 'runs');
    this.runDir = path.join(root, `${mode}-${stamp}`);
    fs.mkdirSync(this.runDir, { recursive: true });
  }

  attachPageListeners(page: Page): void {
    page.on('console', (msg) => {
      this.consoleLogs.push({
        ts: new Date().toISOString(),
        type: msg.type(),
        text: msg.text(),
      });
    });

    page.on('pageerror', (err) => {
      this.consoleLogs.push({
        ts: new Date().toISOString(),
        type: 'pageerror',
        text: err.message,
      });
    });

    page.on('response', (res) => {
      const status = res.status();
      if (status >= 400 || res.url().includes('/api/')) {
        this.networkLogs.push({
          ts: new Date().toISOString(),
          method: res.request().method(),
          url: res.url(),
          status,
        });
      }
    });

    page.on('requestfailed', (req) => {
      this.networkLogs.push({
        ts: new Date().toISOString(),
        method: req.method(),
        url: req.url(),
        status: null,
        failedReason: req.failure()?.errorText || 'requestfailed',
      });
    });
  }

  record(
    type: RecordedAction['type'],
    detail: Record<string, unknown>,
    telemetry?: TelemetrySnapshot | null
  ): void {
    this.seq += 1;
    this.actions.push({
      seq: this.seq,
      ts: new Date().toISOString(),
      elapsedMs: Date.now() - this.startMs,
      type,
      detail,
      telemetry: telemetry ?? undefined,
    });
  }

  async captureScreenshot(page: Page, label: string): Promise<string> {
    const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, '_');
    const filePath = path.join(this.runDir, `${safeLabel}.png`);
    await page.screenshot({ path: filePath, fullPage: false });
    this.failureScreenshots.push(filePath);
    return filePath;
  }

  flush(summaryExtra: Record<string, unknown> = {}): string {
    fs.writeFileSync(
      path.join(this.runDir, 'actions.json'),
      JSON.stringify(this.actions, null, 2),
      'utf8'
    );
    fs.writeFileSync(
      path.join(this.runDir, 'console.json'),
      JSON.stringify(this.consoleLogs, null, 2),
      'utf8'
    );
    fs.writeFileSync(
      path.join(this.runDir, 'network.json'),
      JSON.stringify(this.networkLogs, null, 2),
      'utf8'
    );

    const summaryPath = path.join(this.runDir, 'summary.json');
    const summary = {
      mode: this.mode,
      testCaseName: this.testCaseName,
      startedAt: new Date(this.startMs).toISOString(),
      finishedAt: new Date().toISOString(),
      durationMs: Date.now() - this.startMs,
      actionCount: this.actions.length,
      consoleErrorCount: this.consoleLogs.filter(
        (c) => c.type === 'error' || c.type === 'pageerror'
      ).length,
      networkErrorCount: this.networkLogs.filter(
        (n) => n.failedReason || (n.status !== null && n.status >= 400)
      ).length,
      screenshots: this.failureScreenshots,
      replaySteps: this.actions
        .filter((a) => a.type !== 'mouse_move')
        .map((a) => ({ seq: a.seq, elapsedMs: a.elapsedMs, type: a.type, detail: a.detail })),
      ...summaryExtra,
    };

    fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf8');
    return summaryPath;
  }
}
