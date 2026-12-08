import { describe, expect, it } from 'vitest';
import { createInitialGameState } from '../../src/domain/scenarioData';
import { getMissionDisplay } from '../../src/ui/missionGuidance';

describe('putaway guidance follows the saved session', () => {
  it('shows the available workflow for both transport and legacy saves', () => {
    const state = createInitialGameState();
    state.phase = 'putaway';
    const forkliftHint = getMissionDisplay(state).hints[2];
    expect(forkliftHint).toContain('Quét nhãn khi đi bộ');
    expect(forkliftHint).toContain('G để đặt');
    expect(forkliftHint).not.toContain('WMS');
    const touchHint = getMissionDisplay(state, true).hints[2];
    expect(touchHint).toContain('Nhận / đặt');
    expect(touchHint).not.toContain('WASD');

    delete state.transport;
    expect(getMissionDisplay(state).hints[2]).toContain('WMS');
  });
});
