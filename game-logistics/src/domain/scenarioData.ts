import { createTransport } from './transport';
import { GameState, SkuId } from './types';

export const SCENARIO_VERSION = 'logistics-v1.1';

export function createInitialGameState(seed = 20261201): GameState {
  return {
    version: SCENARIO_VERSION,
    transport: createTransport(),
    seed,
    phase: 'briefing',
    seq: 0,
    tutorialFlags: {
      talkedSupervisor: false,
      openedWms: false,
      testScanned: false,
    },
    inventory: {
      'NB-01': {
        sku: 'NB-01',
        name: 'Sổ tay ghi chép',
        unit: 'cuốn',
        shelfLocation: 'A01',
        inReceivingGood: 9,
        inReceivingDamaged: 1,
        onHandGood: 11,
        reserved: 0,
        hold: 0,
        fifoRule: 'Nhập trước xuất trước (FIFO) theo lô giấy',
      },
      'BT-02': {
        sku: 'BT-02',
        name: 'Bình nước giữ nhiệt',
        unit: 'bình',
        shelfLocation: 'B01',
        inReceivingGood: 6,
        inReceivingDamaged: 0,
        onHandGood: 8,
        reserved: 0,
        hold: 0,
        fifoRule: 'Kiểm tra nắp & vỏ trước khi lên kệ B01',
      },
      'PN-03': {
        sku: 'PN-03',
        name: 'Bộ bút văn phòng',
        unit: 'hộp',
        shelfLocation: 'C01',
        inReceivingGood: 0,
        inReceivingDamaged: 0,
        onHandGood: 20,
        reserved: 0,
        hold: 0,
        fifoRule: 'Ưu tiên xuất lô nhập trước tại kệ C01',
      },
    },
    receivingManifest: {
      'NB-01': {
        sku: 'NB-01',
        expectedQty: 10,
        actualGood: 0,
        actualDamaged: 0,
        counted: false,
        putawayDone: false,
        holdMoved: false,
      },
      'BT-02': {
        sku: 'BT-02',
        expectedQty: 6,
        actualGood: 0,
        actualDamaged: 0,
        counted: false,
        putawayDone: false,
        holdMoved: true, // no damaged units expected/present
      },
      'PN-03': {
        sku: 'PN-03',
        expectedQty: 0,
        actualGood: 0,
        actualDamaged: 0,
        counted: true,
        putawayDone: true,
        holdMoved: true,
      },
    },
    orders: {
      'SO-101': {
        id: 'SO-101',
        customerLabel: 'Nhà sách Minh Khai',
        priority: 'normal',
        deadlineLabel: '16:30 hôm nay',
        items: [
          { sku: 'NB-01', qty: 6, picked: 0 },
          { sku: 'BT-02', qty: 4, picked: 0 },
        ],
        status: 'pending',
      },
      'SO-102': {
        id: 'SO-102',
        customerLabel: 'Trường THPT Lê Quý Đôn',
        priority: 'normal',
        deadlineLabel: '17:00 hôm nay',
        items: [{ sku: 'PN-03', qty: 5, picked: 0 }],
        status: 'pending',
      },
      'SO-103': {
        id: 'SO-103',
        customerLabel: 'Đơn vị sự kiện Bình An',
        priority: 'urgent',
        deadlineLabel: '16:00 hôm nay (Khẩn)',
        items: [{ sku: 'NB-01', qty: 15, picked: 0 }],
        status: 'pending',
      },
    },
    activeOrderId: 'SO-101',
    lastScannedTarget: null,
    evidence: [],
    rejectedAttempts: [],
    metrics: {
      scansPerformed: 0,
      discrepanciesDetected: 0,
      errorsCorrected: 0,
      hintsUsed: 0,
      assistedSkips: 0,
      wmsOpens: 0,
      npcTalks: 0,
    },
    preSurvey: null,
    postSurvey: null,
    reflection: null,
    startedAt: Date.now(),
    completedAt: null,
  };
}

export function getAvailableQty(state: GameState, sku: SkuId): number {
  const item = state.inventory[sku];
  return Math.max(0, item.onHandGood - item.reserved);
}
