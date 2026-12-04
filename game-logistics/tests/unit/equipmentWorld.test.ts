import { describe, expect, it } from 'vitest';
import { NullEngine, Scene } from '@babylonjs/core';
import { buildEquipment } from '../../src/world/equipmentBuilder';

describe('equipment geometry in metre-scale warehouse', () => {
  it('builds recognizable parts with grounded wheels and interactable collision bodies', () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    for (const id of ['forklift', 'tug'] as const) {
      const root = buildEquipment(scene, id, 15, 13);
      const meshes = root.getChildMeshes();
      meshes.forEach(m => m.computeWorldMatrix(true));
      const bounds = root.getHierarchyBoundingVectors(true);
      expect(bounds.min.y).toBeGreaterThanOrEqual(-0.001);
      expect(bounds.max.y).toBeLessThan(2.5);
      expect(meshes.some(m => m.checkCollisions)).toBe(true);
      expect(meshes.every(m => m.metadata.interactId === id)).toBe(true);
      expect(meshes.filter(m => m.name.includes('wheel')).length).toBeGreaterThanOrEqual(4);
    }
    expect(scene.meshes.some(m => m.name === 'forklift-fork')).toBe(true);
    expect(scene.meshes.some(m => m.name === 'tug-coupling')).toBe(true);
    scene.dispose(); engine.dispose();
  });
});
