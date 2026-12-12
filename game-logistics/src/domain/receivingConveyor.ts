import type { GameAction, GameState, SkuId } from './types';

export type ReceivingLane = 'storage' | 'hold';

export function receivingUnit(state: GameState, sku: SkuId, inspected: number) {
  const line = state.receivingManifest[sku];
  const item = state.inventory[sku];
  if (state.phase !== 'receiving' || !line || line.counted || !item || !Number.isInteger(inspected) || inspected < 0) {
    return null;
  }
  const total = item.inReceivingGood + item.inReceivingDamaged;
  if (total <= 0 || inspected > total) return null;
  return { total, done: inspected === total, damaged: inspected >= item.inReceivingGood };
}

export function routeReceivingUnit(state: GameState, sku: SkuId, inspected: number, lane: ReceivingLane) {
  const unit = receivingUnit(state, sku, inspected);
  if (!unit || unit.done) return { accepted: false, inspected };
  const accepted = lane === (unit.damaged ? 'hold' : 'storage');
  return { accepted, inspected: inspected + (accepted ? 1 : 0) };
}

export function confirmReceivingConveyor(state: GameState, sku: SkuId, inspected: number): GameAction | null {
  const unit = receivingUnit(state, sku, inspected);
  if (!unit?.done) return null;
  const item = state.inventory[sku];
  // Reuse the validated WMS event and audit trail. Routing is a local rehearsal until this point.
  return { type: 'RECEIVE_COUNT', sku, good: item.inReceivingGood, damaged: inspected - item.inReceivingGood };
}
