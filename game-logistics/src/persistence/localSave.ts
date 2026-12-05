import { SCENARIO_VERSION } from '../domain/scenarioData';
import { PALLETS } from '../domain/transport';
import { GameState } from '../domain/types';

export let SAVE_KEY = 'jobsimu_logistics_save_v2:guest';
export function setSaveAccount(userId: number | null): void { SAVE_KEY = `jobsimu_logistics_save_v2:${userId ?? 'guest'}`; }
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
    const current = localStorage.getItem(SAVE_KEY);
    if (current) {
      try { const previous = JSON.parse(current) as SaveEnvelope;
        if (previous.serverSessionId === serverSessionId && previous.state.startedAt === state.startedAt && previous.state.seq > state.seq) return false;
      } catch { /* Keep corrupt-save recovery separate. */ }
    }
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
    const s = parsed.state;
    if (!['briefing','receiving','putaway','picking','packing','exception','dispatch','reflection','completed'].includes(s.phase) || !Number.isInteger(s.seq) || s.seq < 0 || !s.inventory || !s.orders || !s.receivingManifest || !s.metrics || !s.tutorialFlags || !Array.isArray(s.evidence) || !Array.isArray(s.rejectedAttempts)) throw new Error('Incomplete state');
    if (parsed.scenarioVersion !== SCENARIO_VERSION) {
      return {
        status: 'version_mismatch',
        envelope: parsed as SaveEnvelope,
        message: `Bản lưu thuộc phiên bản ${parsed.scenarioVersion ?? 'cũ'}, khác với ${SCENARIO_VERSION}.`,
      };
    }
    const t = s.transport;
    if (!t || !t.vehicle || !t.pallets || (s.syncEvents !== undefined && !Array.isArray(s.syncEvents))) throw new Error('Missing transport state');
    const v = t.vehicle;
    if (![v.x,v.z,v.yaw,v.forkHeight].every(Number.isFinite) || typeof v.occupied !== 'boolean' || v.forkHeight < .18 || v.forkHeight > 1.3) throw new Error('Invalid vehicle');
    for (const p of PALLETS) {
      const pallet = t.pallets[p.id];
      if (!pallet || !['receiving','forklift','stored'].includes(pallet.location) || typeof pallet.scanned !== 'boolean') throw new Error('Invalid pallet');
    }
    const carried = PALLETS.filter(p => t.pallets[p.id].location === 'forklift');
    if (carried.length > 1 || (v.load === null ? carried.length !== 0 : carried.length !== 1 || carried[0].id !== v.load)) throw new Error('Invalid pallet ownership');
    return { status: 'ok', envelope: parsed as SaveEnvelope };
  } catch {
    try {
      localStorage.setItem(`${CORRUPT_BACKUP_KEY}:${SAVE_KEY}`, raw);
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
