import type { TransportState } from './transport';
export type Phase =
  | 'briefing'
  | 'receiving'
  | 'putaway'
  | 'picking'
  | 'packing'
  | 'exception'
  | 'dispatch'
  | 'reflection'
  | 'completed';

export type SkuId = 'NB-01' | 'BT-02' | 'PN-03';

export type LocationId =
  | 'WMS-PC-01'
  | 'IN-01'
  | 'A01'
  | 'B01'
  | 'C01'
  | 'HOLD-01'
  | 'PACK-01'
  | 'OUT-01';

export interface InventoryItem {
  sku: SkuId;
  name: string;
  unit: string;
  shelfLocation: LocationId;
  inReceivingGood: number;
  inReceivingDamaged: number;
  onHandGood: number;
  reserved: number;
  hold: number;
  fifoRule: string;
}

export interface OrderItem {
  sku: SkuId;
  qty: number;
  picked: number;
}

export type OrderStatus = 'pending' | 'picking' | 'packed' | 'exception' | 'dispatched';

export interface OrderRecord {
  id: string;
  customerLabel: string;
  priority: 'normal' | 'urgent';
  deadlineLabel: string;
  items: OrderItem[];
  status: OrderStatus;
  packageType?: 'small-box' | 'medium-box' | 'large-box';
  labelPrinted?: boolean;
  exceptionReason?: string;
  exceptionResolution?: 'hold_order' | 'partial_dispatch';
  proposedQty?: Record<string, number>;
  dispatchedQty?: Record<string, number>;
}

export interface ReceivingManifestLine {
  sku: SkuId;
  expectedQty: number;
  actualGood: number;
  actualDamaged: number;
  counted: boolean;
  putawayDone: boolean;
  holdMoved: boolean;
}

export interface EvidenceRecord {
  id: string;
  seq: number;
  phase: Phase;
  type: string;
  summary: string;
  timestamp: number;
}

export interface RejectedAttempt {
  seq: number;
  phase: Phase;
  actionType: string;
  reason: string;
}

export interface SurveyAnswers {
  understandingProcess: number; // 1-5
  understandingInventory: number; // 1-5
  understandingException: number; // 1-5
  understandingEnvironment: number; // 1-5
  understandingSkills: number; // 1-5
  interestLevel: number; // 1-5
}

export interface ReflectionAnswers {
  favoritePart: string;
  hardestPart: string;
  exceptionReasoning: string;
  careerInterestAfter: number; // 1-5
}

export interface BehaviorMetrics {
  scansPerformed: number;
  discrepanciesDetected: number;
  errorsCorrected: number;
  hintsUsed: number;
  assistedSkips: number;
  wmsOpens: number;
  npcTalks: number;
}

export interface GameState {
  decisions?: Record<string, string>;
  syncEvents?: {seq:number;type:string;payload:Record<string,unknown>}[];
  transport?: TransportState;
  version: string;
  seed: number;
  phase: Phase;
  seq: number;
  tutorialFlags: {
    talkedSupervisor: boolean;
    openedWms: boolean;
    testScanned: boolean;
  };
  inventory: Record<SkuId, InventoryItem>;
  receivingManifest: Record<SkuId, ReceivingManifestLine>;
  orders: Record<string, OrderRecord>;
  activeOrderId: string | null;
  lastScannedTarget: string | null;
  evidence: EvidenceRecord[];
  rejectedAttempts: RejectedAttempt[];
  metrics: BehaviorMetrics;
  preSurvey: SurveyAnswers | null;
  postSurvey: SurveyAnswers | null;
  knowledgeCheck?: {availableStock:number;damagedPolicy:string};
  reflection: ReflectionAnswers | null;
  startedAt: number;
  completedAt: number | null;
}

export type GameAction =
  | { type: 'SCENARIO_DECISION'; challengeId: string; choice: string }
  | { type: 'FORKLIFT_ENTER' }
  | { type: 'FORKLIFT_EXIT' }
  | { type: 'PALLET_LOAD'; palletId: string }
  | { type: 'PALLET_DROP'; palletId: string }
  | { type: 'PALLET_SCAN'; palletId: string }
  | { type: 'SUBMIT_PRE_SURVEY'; answers: SurveyAnswers }
  | { type: 'TALK_NPC'; npcId: string }
  | { type: 'EQUIPMENT_DECISION'; equipment: 'forklift' | 'tug'; step: 'inspect' | 'plan' | 'release'; choice: string }
  | { type: 'OPEN_WMS' }
  | { type: 'SCAN'; targetId: string; sku?: SkuId; locationId?: LocationId }
  | { type: 'RECEIVE_COUNT'; sku: SkuId; good: number; damaged: number }
  | { type: 'PUTAWAY'; sku: SkuId; qty: number; locationId: LocationId; isHold?: boolean }
  | { type: 'PICK_ITEM'; orderId: string; sku: SkuId; qty: number; locationId: LocationId }
  | { type: 'PACK_ORDER'; orderId: string; packageType: 'small-box' | 'medium-box' | 'large-box' }
  | { type: 'REPORT_EXCEPTION'; orderId: string; reason: string }
  | { type: 'RESOLVE_EXCEPTION'; orderId: string; resolution: 'hold_order' | 'partial_dispatch' }
  | { type: 'DISPATCH_ORDER'; orderId: string; locationId: LocationId }
  | { type: 'USE_HINT'; phase: Phase; level: number }
  | { type: 'ADVANCE_PHASE'; assisted?: boolean }
  | { type: 'SUBMIT_POST_AND_REFLECTION'; knowledgeCheck?: {availableStock:number;damagedPolicy:string}; postSurvey: SurveyAnswers; reflection: ReflectionAnswers };

export interface ReducerResult {
  state: GameState;
  accepted: boolean;
  message: string;
  event?: {
    type: string;
    payload: Record<string, unknown>;
  };
}
