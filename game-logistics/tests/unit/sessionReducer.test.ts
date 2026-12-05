import { EQUIPMENT_TASKS } from '../../src/domain/equipment';
import { buildMissionScore } from '../../src/domain/missionScore';
import { describe, expect, it } from 'vitest';
import { createInitialGameState, getAvailableQty } from '../../src/domain/scenarioData';
import { reduceSession } from '../../src/domain/sessionReducer';
import { buildCareerReport } from '../../src/domain/assessment';
import { GameAction, GameState } from '../../src/domain/types';

function applyActions(initial: GameState, actions: GameAction[]): GameState {
  let state = initial;
  for (const act of actions) {
    const res = reduceSession(state, act);
    if (!res.accepted) {
      throw new Error(`Unexpected rejection for ${act.type}: ${res.message}`);
    }
    state = res.state;
  }
  return state;
}

describe('Logistics Domain Reducer (Deterministic)', () => {
  it('blocks advancing from briefing before tutorial tasks are done', () => {
    const s0 = legacyState();
    const res = reduceSession(s0, { type: 'ADVANCE_PHASE' });
    expect(res.accepted).toBe(false);
    expect(res.state.phase).toBe('briefing');
    expect(res.state.rejectedAttempts.length).toBe(1);
  });

  it('rejects negative or mismatched receiving counts and never mutates inventory on error', () => {
    let s = applyActions(legacyState(), [
      { type: 'TALK_NPC', npcId: 'supervisor' },
      { type: 'OPEN_WMS' },
      { type: 'SCAN', targetId: 'TEST-SKU-01' },
      { type: 'ADVANCE_PHASE' },
    ]);
    expect(s.phase).toBe('receiving');

    const badNeg = reduceSession(s, { type: 'RECEIVE_COUNT', sku: 'NB-01', good: -1, damaged: 0 });
    expect(badNeg.accepted).toBe(false);

    const badMismatch = reduceSession(s, { type: 'RECEIVE_COUNT', sku: 'NB-01', good: 10, damaged: 0 });
    expect(badMismatch.accepted).toBe(false);
    expect(s.inventory['NB-01'].onHandGood).toBe(11);
  });

  it('prevents putting damaged goods onto good shelves and keeps hold separate from available', () => {
    let s = applyActions(legacyState(), [
      { type: 'TALK_NPC', npcId: 'supervisor' },
      { type: 'OPEN_WMS' },
      { type: 'SCAN', targetId: 'TEST-SKU-01' },
      { type: 'ADVANCE_PHASE' },
      { type: 'RECEIVE_COUNT', sku: 'NB-01', good: 9, damaged: 1 },
      { type: 'RECEIVE_COUNT', sku: 'BT-02', good: 6, damaged: 0 },
      { type: 'ADVANCE_PHASE' },
    ]);
    expect(s.phase).toBe('putaway');

    const badHold = reduceSession(s, { type: 'PUTAWAY', sku: 'NB-01', qty: 1, locationId: 'A01', isHold: true });
    expect(badHold.accepted).toBe(false);

    const wrongShelf = reduceSession(s, { type: 'PUTAWAY', sku: 'NB-01', qty: 9, locationId: 'B01' });
    expect(wrongShelf.accepted).toBe(false);

    s = applyActions(s, [
      { type: 'PUTAWAY', sku: 'NB-01', qty: 9, locationId: 'A01' },
      { type: 'PUTAWAY', sku: 'NB-01', qty: 1, locationId: 'HOLD-01', isHold: true },
      { type: 'PUTAWAY', sku: 'BT-02', qty: 6, locationId: 'B01' },
    ]);

    expect(s.inventory['NB-01'].onHandGood).toBe(20);
    expect(s.inventory['NB-01'].hold).toBe(1);
    expect(getAvailableQty(s, 'NB-01')).toBe(20);
    expect(getAvailableQty(s, 'BT-02')).toBe(14);
  });

  it('completes full T0-T7 shift cleanly, prevents double dispatch, and generates evidence-based report', () => {
    let s = applyActions(legacyState(42), [
      { type: 'TALK_NPC', npcId: 'supervisor' },
      { type: 'OPEN_WMS' },
      { type: 'SCAN', targetId: 'TEST-SKU-01' },
      { type: 'ADVANCE_PHASE' },
      { type: 'RECEIVE_COUNT', sku: 'NB-01', good: 9, damaged: 1 },
      { type: 'RECEIVE_COUNT', sku: 'BT-02', good: 6, damaged: 0 },
      { type: 'ADVANCE_PHASE' },
      { type: 'PUTAWAY', sku: 'NB-01', qty: 9, locationId: 'A01' },
      { type: 'PUTAWAY', sku: 'NB-01', qty: 1, locationId: 'HOLD-01', isHold: true },
      { type: 'PUTAWAY', sku: 'BT-02', qty: 6, locationId: 'B01' },
      { type: 'ADVANCE_PHASE' },
      { type: 'PICK_ITEM', orderId: 'SO-101', sku: 'NB-01', qty: 6, locationId: 'A01' },
      { type: 'PICK_ITEM', orderId: 'SO-101', sku: 'BT-02', qty: 4, locationId: 'B01' },
      { type: 'ADVANCE_PHASE' },
      { type: 'PACK_ORDER', orderId: 'SO-101', packageType: 'medium-box' },
      { type: 'ADVANCE_PHASE' },
      { type: 'REPORT_EXCEPTION', orderId: 'SO-103', reason: 'Thiếu 1 NB-01 (khả dụng 14/15)' },
      { type: 'RESOLVE_EXCEPTION', orderId: 'SO-103', resolution: 'partial_dispatch' },
      { type: 'ADVANCE_PHASE' },
      { type: 'PICK_ITEM', orderId: 'SO-102', sku: 'PN-03', qty: 5, locationId: 'C01' },
      { type: 'PACK_ORDER', orderId: 'SO-102', packageType: 'small-box' },
      { type: 'DISPATCH_ORDER', orderId: 'SO-101', locationId: 'OUT-01' },
      { type: 'DISPATCH_ORDER', orderId: 'SO-102', locationId: 'OUT-01' },
      { type: 'ADVANCE_PHASE' },
    ]);

    expect(s.phase).toBe('reflection');
    expect(getAvailableQty(s, 'NB-01')).toBe(14);
    expect(s.inventory['NB-01'].reserved).toBe(0);
    expect(getAvailableQty(s, 'BT-02')).toBe(10);
    expect(getAvailableQty(s, 'PN-03')).toBe(15);

    const doubleDispatch = reduceSession(s, { type: 'DISPATCH_ORDER', orderId: 'SO-101', locationId: 'OUT-01' });
    expect(doubleDispatch.accepted).toBe(false);

    s = applyActions(s, [
      {
        type: 'SUBMIT_POST_AND_REFLECTION',
        postSurvey: {
          understandingProcess: 4,
          understandingInventory: 5,
          understandingException: 4,
          understandingEnvironment: 4,
          understandingSkills: 4,
          interestLevel: 4,
        },
        reflection: {
          favoritePart: 'Kiểm tra sai lệch và dùng WMS',
          hardestPart: 'Xử lý đơn thiếu hàng SO-103',
          exceptionReasoning: 'Giao trước 14 cuốn để kịp sự kiện, hẹn bù 1 cuốn',
          careerInterestAfter: 4,
        },
      },
    ]);

    expect(s.phase).toBe('completed');
    const report = buildCareerReport(s);
    expect(report.indicators.every((i) => i.status === 'observed')).toBe(true);
    expect(buildMissionScore(s).total).toBe(80);
    for (const id of ['forklift', 'tug'] as const) {
      s.phase = EQUIPMENT_TASKS[id].phase;
      for (const step of EQUIPMENT_TASKS[id].steps) {
        const result = reduceSession(s, { type: 'EQUIPMENT_DECISION', equipment: id, step: step.id, choice: step.correct });
        expect(result.accepted).toBe(true);
        s = result.state;
      }
    }
    s.phase = 'completed';
    expect(buildMissionScore(s).total).toBe(100);
    expect(buildMissionScore(s).exploration).toContain('tiếp tục khám phá');
    expect(report.disclaimer).toContain('KHÔNG phải kết luận đánh giá năng lực');
  });
});

function legacyState(seed?: number) { const s = createInitialGameState(seed); delete s.transport; return s; }
