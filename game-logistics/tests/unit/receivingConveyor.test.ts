import { describe, expect, it } from 'vitest';
import { NullEngine, Scene } from '@babylonjs/core';
import { confirmReceivingConveyor, receivingUnit, routeReceivingUnit } from '../../src/domain/receivingConveyor';
import { createInitialGameState } from '../../src/domain/scenarioData';
import { reduceSession } from '../../src/domain/sessionReducer';
import { industrialSurfaces } from '../../src/world/industrialMaterials';
import { buildReceivingConveyor } from '../../src/world/receivingConveyorBuilder';

describe('receiving conveyor', () => {
  it('routes one carton at a time and rejects wrong diversion without advancing', () => {
    const state = createInitialGameState();
    state.phase = 'receiving';
    const sku = 'NB-01';
    const good = state.inventory[sku].inReceivingGood;
    const damaged = state.inventory[sku].inReceivingDamaged;
    expect(damaged).toBeGreaterThan(0);
    expect(receivingUnit(state, sku, 0)).toMatchObject({ damaged: false, done: false });
    expect(routeReceivingUnit(state, sku, 0, 'hold')).toEqual({ accepted: false, inspected: 0 });
    expect(routeReceivingUnit(state, sku, good, 'storage')).toEqual({ accepted: false, inspected: good });
    const last = routeReceivingUnit(state, sku, good + damaged - 1, 'hold');
    expect(last).toEqual({ accepted: true, inspected: good + damaged });
    expect(receivingUnit(state, sku, last.inspected)).toMatchObject({ done: true });
    expect(routeReceivingUnit(state, sku, last.inspected, 'hold').accepted).toBe(false);
    expect(state.receivingManifest[sku].counted).toBe(false);
  });

  it('confirms via the existing receive action, preserving inventory and blocking double submission', () => {
    const state = createInitialGameState();
    const sku = 'NB-01';
    expect(receivingUnit(state, sku, 0)).toBeNull();
    state.phase = 'receiving';
    const total = receivingUnit(state, sku, 0)!.total;
    expect(confirmReceivingConveyor(state, sku, total - 1)).toBeNull();
    expect(confirmReceivingConveyor(state, sku, total + 1)).toBeNull();
    expect(confirmReceivingConveyor(state, 'PN-03', 0)).toBeNull();
    const confirmed = reduceSession(state, confirmReceivingConveyor(state, sku, total)!);
    expect(confirmed.accepted).toBe(true);
    expect(confirmed.event?.type).toBe('RECEIVE_COUNT');
    expect(confirmed.state.inventory).toEqual(state.inventory);
    expect(confirmReceivingConveyor(confirmed.state, sku, total)).toBeNull();
  });

  it('instantiates a shared roller family and an interactive collider in Babylon', () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    try {
      const conveyor = buildReceivingConveyor(scene, industrialSurfaces(scene, false));
      const deck = scene.getMeshByName('conveyor-deck')!;
      expect(deck.metadata.locationId).toBe('IN-01');
      expect(deck.checkCollisions && !deck.isVisible).toBe(true);
      expect(scene.meshes.filter(m => m.name.startsWith('conveyor-roller-'))).toHaveLength(18);
      expect(scene.getMeshByName('receiving-case-box')?.isEnabled()).toBe(false);
      expect(scene.getMeshByName('sorter-diverter-blade')).toBeTruthy();
      conveyor.move('hold');
      conveyor.dispose();
    } finally {
      engine.dispose();
    }
  });
});
