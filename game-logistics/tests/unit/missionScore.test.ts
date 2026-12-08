import { describe, expect, it } from 'vitest';
import { createInitialGameState } from '../../src/domain/scenarioData';
import { reduceSession } from '../../src/domain/sessionReducer';
import { buildMissionScore } from '../../src/domain/missionScore';
import { EQUIPMENT_TASKS } from '../../src/domain/equipment';
import { buildCareerReport } from '../../src/domain/assessment';

describe('bounded task scores and exploratory career feedback', () => {
  it('does not score an empty or assisted-only shift', () => {
    let state = legacyState();
    for (let i = 0; i < 7; i++) state = reduceSession(state, { type: 'ADVANCE_PHASE', assisted: true }).state;
    expect(buildMissionScore(state).total).toBe(0);
    expect(buildMissionScore(state).exploration).toContain('Chưa đủ dữ liệu');
  });
  it('requires equipment phase, order and correct safety decisions; duplicate submissions earn nothing', () => {
    let state = legacyState();
    expect(reduceSession(state, { type: 'EQUIPMENT_DECISION', equipment: 'forklift', step: 'inspect', choice: 'isolate' }).accepted).toBe(false);
    state.phase = 'putaway';
    expect(reduceSession(state, { type: 'EQUIPMENT_DECISION', equipment: 'forklift', step: 'release', choice: 'stop' }).accepted).toBe(false);
    const wrong = reduceSession(state, { type: 'EQUIPMENT_DECISION', equipment: 'forklift', step: 'inspect', choice: 'continue' });
    expect(wrong.accepted).toBe(false);
    expect(buildMissionScore(wrong.state).total).toBe(0);
    state = wrong.state;
    for (const step of EQUIPMENT_TASKS.forklift.steps) {
      const result = reduceSession(state, { type: 'EQUIPMENT_DECISION', equipment: 'forklift', step: step.id, choice: step.correct });
      expect(result.accepted).toBe(true); state = result.state;
    }
    expect(buildMissionScore(state).total).toBe(10);
    const repeated = reduceSession(state, { type: 'EQUIPMENT_DECISION', equipment: 'forklift', step: 'release', choice: 'stop' });
    expect(repeated.accepted).toBe(false);
    expect(buildMissionScore(repeated.state).total).toBe(10);
    expect(buildMissionScore(state).retries).toBe(1);
  });
  it('blocks repacking a dispatched order and bypassing reflection phase', () => {
    const state = legacyState();
    state.phase = 'dispatch';
    state.orders['SO-101'].status = 'dispatched';
    expect(reduceSession(state, { type: 'PACK_ORDER', orderId: 'SO-101', packageType: 'small-box' }).accepted).toBe(false);
    expect(reduceSession(state, { type: 'SUBMIT_POST_AND_REFLECTION', postSurvey: {} as never, reflection: {} as never }).accepted).toBe(false);
  });
  it('does not infer career fit from interest alone', () => {
    const state = legacyState();
    state.phase = 'completed';
    state.postSurvey = { interestLevel: 5 } as never;
    expect(buildMissionScore(state).exploration).toContain('Chưa đủ dữ liệu');
  });
  it('does not mark exception handling observed before a resolution', () => {
    const state = legacyState();
    state.evidence.push({ id: 'EV-1', type: 'REPORT_EXCEPTION', phase: 'exception', detail: 'Thiếu hàng', timestamp: 1 } as never);
    const indicator = buildCareerReport(state).indicators.find(i => i.id === 'exception-handling');
    expect(indicator?.status).toBe('not_observed');
  });
});

function legacyState(seed?: number) { const s = createInitialGameState(seed); delete s.transport; return s; }
