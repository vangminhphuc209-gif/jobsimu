import { SCENARIO_VERSION } from '../domain/scenarioData';
import { GameState } from '../domain/types';

export const SAVE_KEY = 'jobsimu_logistics_save_v1';
export const CORRUPT_BACKUP_KEY = 'jobsimu_logistics_save_corrupt_v1';

export interface SaveEnvelope {
  saveVersion: number;
  scenarioVersion: string;
  savedAt: string;
  syncStatus: 'local-only' | 'synced';
  serverSessionId?: string | null;
  state: GameState;
}

export interface LoadResult {
  status: 'empty' | 'ok' | 'corrupt' | 'version_mismatch';
  envelope?: SaveEnvelope;
  message?: string;
}

export function saveLocalState(
  state: GameState,
  syncStatus: 'local-only' | 'synced' = 'local-only',
  serverSessionId: string | null = null
): boolean {
  try {
    const envelope: SaveEnvelope = {
      saveVersion: 1,
      scenarioVersion: SCENARIO_VERSION,
      savedAt: new Date().toISOString(),
      syncStatus,
      serverSessionId,
      state,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

export function loadLocalState(): LoadResult {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(SAVE_KEY);
  } catch {
    return { status: 'empty' };
  }
  if (!raw) return { status: 'empty' };

  try {
    const parsed = JSON.parse(raw) as Partial<SaveEnvelope>;
    if (!parsed || typeof parsed !== 'object' || !parsed.state || typeof parsed.state.phase !== 'string') {
      throw new Error('Invalid save envelope');
    }
    if (parsed.scenarioVersion !== SCENARIO_VERSION) {
      return {
        status: 'version_mismatch',
        envelope: parsed as SaveEnvelope,
        message: `Bản lưu thuộc phiên bản ${parsed.scenarioVersion ?? 'cũ'}, khác với ${SCENARIO_VERSION}.`,
      };
    }
    return { status: 'ok', envelope: parsed as SaveEnvelope };
  } catch {
    try {
      localStorage.setItem(CORRUPT_BACKUP_KEY, raw);
    } catch {
      // ignore storage quota errors
    }
    return {
      status: 'corrupt',
      message: 'Dữ liệu lưu trên thiết bị bị lỗi định dạng. Bản gốc đã được giữ dự phòng để tránh mất dữ liệu.',
    };
  }
}

export function clearLocalState(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}
