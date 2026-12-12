import { Material } from '@babylonjs/core/Materials/material';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { EquipmentId } from '../domain/equipment';
import { industrialMaterial, type IndustrialSurfaces } from './industrialMaterials';
import { staticParts } from './warehouseShell';

type Position = [number, number, number];

export const FORKLIFT_TIRE_RADIUS = .266;

/** Original metre-scale models. The negative Z end is the forward end of the lift. */
export function buildEquipment(scene: Scene, id: EquipmentId, x: number, z: number, surfaces?: IndustrialSurfaces): TransformNode {
  const forklift = id === 'forklift';
  const root = new TransformNode(id, scene);
  root.position.set(x, 0, z);
  const paint = industrialMaterial(scene, `${id}-enamel`, forklift ? '#c48c26' : '#438b88', .17, .5);
  const steel = industrialMaterial(scene, `${id}-powder-coat`, '#344149', .20, .64);
  const bright = surfaces?.steel ?? industrialMaterial(scene, `${id}-bare-steel`, '#737d7a', .3, .59);
  const rubber = industrialMaterial(scene, `${id}-rubber`, '#252926', 0, .92);
  const red = industrialMaterial(scene, `${id}-brake-light`, '#9c4133', .06, .54);
  const glass = industrialMaterial(scene, `${id}-lamp-glass`, '#b8d6d4', .17, .29);
  const wood = surfaces?.wood ?? industrialMaterial(scene, 'pallet-wood', '#a78153', 0, .85);
  const meta = {
    interactKind: 'equipment', interactId: id,
    interactLabel: forklift ? 'Xe nâng · Kiểm tra trước khi chuyển pallet' : 'Xe kéo điện · Kiểm tra trước khi xuất hàng',
  };
  const fixed = staticParts(scene, `${id}-fixed`);
  const part = (name: string, dimensions: Position, at: Position, material: Material, tilt = 0) =>
    fixed.box(name, dimensions, at, material, tilt);
  const moving = (name: string, [width, height, depth]: Position, at: Position, material: Material) => {
    const mesh = MeshBuilder.CreateBox(`${id}-${name}`, { width, height, depth }, scene);
    mesh.position.set(...at);
    mesh.parent = root;
    mesh.material = material;
    mesh.metadata = meta;
    return mesh;
  };
  const hull = moving('interaction-hull', [1.23, 2.05, 2.05], [0, 1.025, .02], steel);
  hull.isVisible = false;
  hull.checkCollisions = true;

  part('load-bearing-chassis', [1.02, .33, 1.74], [0, .435, 0], steel);
  part('battery-panel', [1.022, .21, .71], [0, .65, .34], paint);
  part('counterweight', [1.06, .45, .46], [0, .54, .71], paint);
  part('platform', [.95, .065, .82], [0, .81, -.18], bright);
  part('seat-cushion', [.46, .10, .43], [0, .98, .24], rubber);
  part('seat-back', [.46, .44, .10], [0, 1.2, .44], rubber);
  part('instrument-cluster', [.63, .16, .26], [0, 1.12, -.51], steel);
  part('instrument-glass', [.20, .024, .10], [0, 1.21, -.48], glass);
  part('steering-column', [.08, .34, .09], [0, 1.14, -.42], steel);
  for (const side of [-1, 1]) {
    part('traction-step', [.17, .08, .31], [side * .51, .53, -.12], bright);
    part('rear-marker', [.15, .075, .035], [side * .38, .62, .96], red);
    part('rear-slope', [.022, .25, .25], [side * .53, .63, .69], paint);
    for (let i = 0; i < 4; i++) part('motor-vent', [.026, .022, .31], [side * .519, .65 - i * .042, .38], steel);
    for (const wz of [-.58, .57]) {
      const diameter = forklift ? 2 * FORKLIFT_TIRE_RADIUS : .43;
      const wheel = MeshBuilder.CreateCylinder(`${id}-wheel`, {
        diameter, height: .205, tessellation: 18,
      }, scene);
      wheel.parent = root;
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * .536, diameter / 2, wz);
      wheel.material = rubber;
      wheel.metadata = meta;
      const hub = MeshBuilder.CreateCylinder(`${id}-wheel-hub`, { diameter: diameter * .57, height: .034, tessellation: 10 }, scene);
      hub.parent = wheel;
      hub.position.y = -side * .112;
      hub.material = bright;
      hub.metadata = meta;
      const bolts = Array.from({ length: 4 }, (_, index) => {
        const angle = index * Math.PI / 2 + Math.PI / 4;
        const bolt = MeshBuilder.CreateCylinder(`${id}-hub-bolt`, { diameter: .028, height: .025, tessellation: 6 }, scene);
        bolt.position.set(Math.sin(angle) * .085, -side * .027, Math.cos(angle) * .085);
        bolt.material = steel;
        return bolt;
      });
      const fasteners = Mesh.MergeMeshes(bolts, true)!;
      fasteners.parent = hub;
      fasteners.metadata = meta;
    }
  }
  const steering = MeshBuilder.CreateTorus(`${id}-steering-wheel`, { diameter: .31, thickness: .035, tessellation: 14 }, scene);
  steering.parent = root;
  steering.position.set(0, 1.32, -.37);
  steering.rotation.x = -.36;
  steering.material = rubber;
  steering.metadata = meta;

  if (forklift) {
    for (const side of [-1, 1]) {
      part('outer-mast-channel', [.115, 2.22, .14], [side * .427, 1.24, -.99], steel);
      part('inner-mast-rail', [.056, 2.04, .075], [side * .345, 1.21, -.985], bright);
      part('hydraulic-ram', [.075, 1.7, .079], [side * .26, 1.15, -.935], bright);
      part('work-light-housing', [.15, .13, .115], [side * .48, 1.97, -.61], steel);
      part('work-light-lens', [.13, .095, .015], [side * .48, 1.97, -.675], glass);
      const fork = moving('fork', [.112, .062, 1.08], [side * .37, .18, -1.59], bright);
      const heel = MeshBuilder.CreateBox('forklift-fork-heel', { width: .112, height: .26, depth: .073 }, scene);
      heel.parent = fork;
      heel.position.set(0, .13, .51);
      heel.metadata = meta;
      heel.material = bright;
      part('rear-guard-post', [.07, 1.35, .08], [side * .49, 1.45, .62], steel);
      part('front-guard-post', [.07, 1.35, .08], [side * .49, 1.45, -.62], steel);
      part('roof-side-rail', [.07, .08, 1.34], [side * .49, 2.13, 0], steel);
    }
    for (let z = -.62; z <= .63; z += .207) part('roof-protection-crossbar', [1.04, .055, .085], [0, 2.13, z], steel);
    part('warning-strobe', [.13, .11, .13], [.32, 2.235, .53], paint);
    moving('carriage', [.94, .27, .12], [0, .4, -1.08], steel);
  } else {
    moving('coupling', [.105, .095, .89], [0, .30, 1.24], bright);
    part('trailer-platform', [1.18, .11, 1.49], [0, .38, 2.31], steel);
    const trailer = moving('trailer-hull', [1.22, 1.15, 1.53], [0, .575, 2.31], steel);
    trailer.isVisible = false;
    trailer.checkCollisions = true;
    for (const side of [-1, 1]) {
      const wheel = MeshBuilder.CreateCylinder('tug-trailer-wheel', { diameter: .39, height: .135, tessellation: 12 }, scene);
      wheel.parent = root;
      wheel.position.set(side * .55, .195, 2.31);
      wheel.rotation.z = Math.PI / 2;
      wheel.material = rubber;
      wheel.metadata = meta;
    }
    for (const dx of [-.38, -.19, 0, .19, .38]) part('pallet-deck-board', [.15, .056, 1.15], [dx, .47, 2.31], wood);
    part('trailer-pallet-load', [.87, .54, .92], [0, .79, 2.31], surfaces?.kraft ?? wood);
  }

  for (const mesh of fixed.finish()) {
    mesh.unfreezeWorldMatrix();
    mesh.parent = root;
    mesh.metadata = meta;
  }
  if (forklift && surfaces) {
    const shadow = MeshBuilder.CreateGround('forklift-contact-patch', { width: 2.1, height: 3.07 }, scene);
    shadow.parent = root;
    shadow.position.set(0, .005, -.09);
    shadow.material = surfaces.contact;
    shadow.isPickable = false;
  }
  return root;
}
