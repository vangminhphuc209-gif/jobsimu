import { SCENARIO_VERSION } from '../domain/scenarioData';
import { GameState } from '../domain/types';

export interface ApiSessionInfo {
  sessionId: string;
  csrfToken: string;
  lastSeq: number;
}

export class LogisticsApiClient {
  private baseUrl: string;
  private csrfToken = '';
  private sessionId: string | null = null;
  private available = false;

  constructor(baseUrl = '/api/logistics') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  isSynced(): boolean {
    return this.available && this.sessionId !== null;
  }

  getSessionId(): string | null {
    return this.sessionId;
  }

  async initSession(seed: number): Promise<boolean> {
    try {
      const res = await fetch(`${this.baseUrl}/session.php`, { credentials: 'same-origin' });
      if (!res.ok) return false;
      const data = await res.json();
      if (!data?.success) return false;
      this.csrfToken = data.csrf_token || '';
      if (data.active_session?.id) {
        this.sessionId = String(data.active_session.id);
        this.available = true;
        return true;
      }
      const startRes = await fetch(`${this.baseUrl}/start.php`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': this.csrfToken,
        },
        body: JSON.stringify({ scenario_version: SCENARIO_VERSION, seed }),
      });
      if (!startRes.ok) return false;
      const startData = await startRes.json();
      if (startData?.success && startData.session_id) {
        this.sessionId = String(startData.session_id);
        this.available = true;
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  async sendEvent(seq: number, eventType: string, payload: Record<string, unknown>): Promise<boolean> {
    if (!this.available || !this.sessionId) return false;
    try {
      const eventId = `${this.sessionId}-${seq}-${eventType}`;
      const res = await fetch(`${this.baseUrl}/events.php`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': this.csrfToken,
        },
        body: JSON.stringify({
          session_id: this.sessionId,
          events: [{ seq, event_id: eventId, event_type: eventType, payload }],
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async finishSession(state: GameState, reportSummary: unknown): Promise<boolean> {
    if (!this.available || !this.sessionId) return false;
    try {
      const res = await fetch(`${this.baseUrl}/finish.php`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': this.csrfToken,
        },
        body: JSON.stringify({
          session_id: this.sessionId,
          last_seq: state.seq,
          reflection: state.reflection,
          pre_survey: state.preSurvey,
          post_survey: state.postSurvey,
          client_summary: reportSummary,
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}
