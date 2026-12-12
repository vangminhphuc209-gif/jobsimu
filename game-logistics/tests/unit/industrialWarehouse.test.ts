import { readFileSync } from 'node:fs';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { describe, expect, it, vi } from 'vitest';
import { createInitialGameState } from '../../src/domain/scenarioData';
import { raycastInteractable } from '../../src/engine/interaction';
import { buildEquipment } from '../../src/world/equipmentBuilder';
import { industrialSurfaces } from '../../src/world/industrialMaterials';
import { pointOnRoute } from '../../src/world/parcelMotion';
import { buildReceivingConveyor } from '../../src/world/receivingConveyorBuilder';
import { resolveWarehouseQuality } from '../../src/world/warehouseQuality';
import { buildDockTruck, buildWarehouseShell, DOCKS, solidProxy } from '../../src/world/warehouseShell';
import { buildWarehouseWorld } from '../../src/world/warehouseBuilder';
import { buildPalletRack, buildWorkstations } from '../../src/world/workstations';

describe('industrial warehouse', () => {
  it('keeps the old quality URL and defaults to Low on touch', () => {
    expect(resolveWarehouseQuality('standard', false)).toBe('medium');
    expect(resolveWarehouseQuality('high', true)).toBe('high');
    expect(resolveWarehouseQuality(null, true)).toBe('low');
  });

  it('moves at constant distance across turns and stops at the end of the route', () => {
    const path = [new Vector3(0, .8, 0), new Vector3(3, .8, 0), new Vector3(3, .8, 4)];
    expect(pointOnRoute(path, 4.5).asArray()).toEqual([3, .8, 1.5]);
    expect(pointOnRoute(path, 50).asArray()).toEqual([3, .8, 4]);
    expect(pointOnRoute(path, -.3).asArray()).toEqual(path[0].asArray());
  });

  it('keeps dock openings, blockers, interaction range, and staging state distinct', () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    try {
      const camera = new FreeCamera('warehouse-test', new Vector3(16, 1.5, 4.5), scene);
      scene.activeCamera = camera;
      buildWarehouseShell(scene, true);
      const surfaces = industrialSurfaces(scene, false);
      const conveyor = buildReceivingConveyor(scene, surfaces);
      const stations = buildWorkstations(scene, surfaces);
      for (const dock of DOCKS) {
        const edge = scene.getMeshByName(`${dock.id}-dock-edge`)!;
        const upper = scene.getMeshByName(`collision-${dock.id}-lintel`)!;
        expect(edge.getBoundingInfo().boundingBox.maximumWorld.y).toBeCloseTo(1.3);
        expect(upper.getBoundingInfo().boundingBox.minimumWorld.y).toBeCloseTo(3.6);
        expect(edge.checkCollisions).toBe(true);
      }
      const target = new Vector3(16, 1.04, 3.2);
      camera.setTarget(target);
      camera.computeWorldMatrix();
      expect(raycastInteractable(scene)?.interactId).toBe('IN-01');
      expect(raycastInteractable(scene, .6)).toBeNull();
      const barrier = solidProxy(scene, 'temporary-wall', [3, 2.5, .08], [16, 1.25, 4.05]);
      expect(raycastInteractable(scene)).toBeNull();
      barrier.dispose();

      const carton = scene.getTransformNodeByName('staged-SO-101')!;
      const state = createInitialGameState();
      stations.sync(state);
      expect(carton.isEnabled()).toBe(false);
      state.orders['SO-101'].status = 'packed';
      state.orders['SO-101'].packageType = 'large-box';
      stations.sync(state);
      expect(carton.isEnabled()).toBe(true);
      expect(carton.scaling.y).toBeCloseTo(1.16);
      state.orders['SO-101'].status = 'dispatched';
      stations.sync(state);
      expect(carton.isEnabled()).toBe(false);
      conveyor.dispose();
      stations.dispose();
    } finally {
      engine.dispose();
    }
  });

  it('constructs the Medium scene through the production imports and reads the actual GLBs locally', async () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const context = {
      fillRect() {}, strokeRect() {}, fillText() {},
      measureText: (label: string) => ({ width: label.length * 9 }),
    };
    const canvas = vi.spyOn(engine, 'createCanvas').mockImplementation((width, height) =>
      ({ width, height, getContext: () => context }) as unknown as ReturnType<typeof engine.createCanvas>);
    const importMesh = SceneLoader.ImportMeshAsync.bind(SceneLoader);
    const files = vi.spyOn(SceneLoader, 'ImportMeshAsync').mockImplementation((names, root, file, target) => {
      const asset = readFileSync(new URL(`../../public/assets/models/${file}`, import.meta.url));
      return importMesh(names, root, `data:application/octet-stream;base64,${asset.toString('base64')}`, target, undefined, '.glb');
    });
    try {
      scene.activeCamera = new FreeCamera('warehouse-start', new Vector3(3.2, 1.65, 3.2), scene);
      const world = await buildWarehouseWorld(scene, 'medium');
      expect(scene.meshes.some(mesh => mesh.metadata?.interactId === 'worker' && mesh.isVisible)).toBe(true);
      expect(scene.meshes.some(mesh => mesh.metadata?.interactId === 'WMS-PC-01' && mesh.isVisible)).toBe(true);
      expect(scene.lights.find(light => light.name === 'dock-daylight')?.getShadowGenerator()).toBeTruthy();
      expect(() => scene.render()).not.toThrow();
      world.dispose();
    } finally {
      files.mockRestore();
      canvas.mockRestore();
      engine.dispose();
    }
  });

  it('fits the procedural shell, racks and equipment within scene geometry budgets', () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    try {
      const surfaces = industrialSurfaces(scene, false);
      buildWarehouseShell(scene, true);
      DOCKS.forEach(dock => buildDockTruck(scene, dock));
      for (const [index, x] of [4.5, 11, 17.5].entries()) {
        const id = `rack-${index}`;
        buildPalletRack(scene, x, 9.5, id, surfaces, {interactId: id, interactKind: 'shelf', interactLabel: id});
      }
      buildWorkstations(scene, surfaces);
      buildReceivingConveyor(scene, surfaces);
      buildEquipment(scene, 'forklift', 15, 13, surfaces);
      buildEquipment(scene, 'tug', 19.5, 13, surfaces);

      const visible = scene.meshes.filter(mesh => mesh.isVisible);
      const triangles = visible.reduce((sum, mesh) => sum + mesh.getTotalIndices() / 3, 0);
      console.info(`Procedural geometry (High): ${visible.length} meshes, ${triangles} triangles including instances and hidden-state parcels`);
      expect(visible.length).toBeLessThanOrEqual(175);
      expect(triangles).toBeLessThanOrEqual(25_000);
    } finally {
      engine.dispose();
    }
  });
});
