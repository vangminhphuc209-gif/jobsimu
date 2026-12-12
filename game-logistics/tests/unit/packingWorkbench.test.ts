import { describe, expect, it } from 'vitest';
import { packingEstimate } from '../../src/domain/packingWorkbench';
import { createInitialGameState } from '../../src/domain/scenarioData';

describe('packing workbench', () => {
  it('shows the fictional load and box trade-off without changing orders or inventory', () => {
    const state = createInitialGameState();
    const order = state.orders['SO-101'];
    order.items.forEach(item => { item.picked = item.qty; });
    const snapshot = structuredClone(state);

    expect(packingEstimate(order, 'small-box').volumeFlag).toBe('short');
    expect(packingEstimate(order, 'medium-box').volumeFlag).toBe('check-fit');
    expect(packingEstimate(order, 'large-box').volumeFlag).toBe('spare');
    expect(packingEstimate(order, 'medium-box').grossKg).toBeCloseTo(3.86);
    expect(state).toEqual(snapshot);
  });
});
