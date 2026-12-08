import { describe, it, expect } from 'vitest';
import { createInitialGameState } from '../../src/domain/scenarioData';
import { reduceSession } from '../../src/domain/sessionReducer';
import { DECISION_CHALLENGES } from '../../src/domain/decisionChallenges';
import { buildMissionScore } from '../../src/domain/missionScore';

describe('tradeoff decisions', () => {
  for (const [id, challenge] of Object.entries(DECISION_CHALLENGES)) {
    it(`${id}: records both alternatives without changing inventory or score`, () => {
      for (const choice of Object.keys(challenge.options)) {
        const state = createInitialGameState();
        const action = { type: 'SCENARIO_DECISION' as const, challengeId: id, choice };
        expect(reduceSession(state, action).accepted).toBe(false);
        state.phase = challenge.phase;
        const result = reduceSession(state, action);
        expect(result.accepted).toBe(true);
        expect(result.state.decisions?.[id]).toBe(choice);
        expect(result.state.inventory).toEqual(state.inventory);
        expect(buildMissionScore(result.state).total).toBe(buildMissionScore(state).total);
        expect(reduceSession(result.state, action).accepted).toBe(false);
        expect(reduceSession(state, { ...action, choice: 'invented' }).accepted).toBe(false);
      }
    });
  }
});
