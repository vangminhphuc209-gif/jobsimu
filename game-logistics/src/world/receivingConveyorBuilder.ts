import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { ReceivingLane } from '../domain/receivingConveyor';
import { industrialMaterial, type IndustrialSurfaces } from './industrialMaterials';
import type { InteractableMetadata } from './layoutData';
import { parcelMotion } from './parcelMotion';
import { solidProxy, staticParts } from './warehouseShell';
import { buildShippingCarton, contactPatch } from './workstations';

export const RECEIVING_CONVEYOR = { x: 16, z: 3.2, height: .84, length: 3.5, width: .78 };

export function buildReceivingConveyor(scene: Scene, surfaces: IndustrialSurfaces) {
  const belt = RECEIVING_CONVEYOR;
  const frame = industrialMaterial(scene, 'receiving-powder-coat', '#425661', .2, .57);
  const rubber = industrialMaterial(scene, 'receiving-belt', '#2b302f', 0, .9);
  const tape = industrialMaterial(scene, 'receiving-tape', '#b49a6a', 0, .76);
  const laneGreen = industrialMaterial(scene, 'sort-available', '#3d7867', 0, .79);
  const laneAmber = industrialMaterial(scene, 'sort-hold', '#a76a35', 0, .79);
  const scannerLight = industrialMaterial(scene, 'scan-status', '#4c9d86', 0, .62);
  scannerLight.emissiveColor.set(.12, .32, .23);
  const fixed = staticParts(scene, 'receiving-conveyor');
  const box = (name: string, w: number, h: number, d: number, x: number, y: number, z: number, material = frame) =>
    fixed.box(name, [w, h, d], [x, y, z], material);
  const metadata: InteractableMetadata = {
    interactId: 'IN-01', interactKind: 'station',
    interactLabel: 'Quét mã và phân luồng kiện trên băng chuyền', locationId: 'IN-01',
  };

  box('roller-bed', belt.length, .12, belt.width, belt.x, belt.height - .10, belt.z, rubber);
  for (const side of [-1, 1]) {
    const z = belt.z + side * belt.width / 2;
    box('bearing-rail', belt.length, .15, .048, belt.x, belt.height - .02, z, surfaces.steel);
    for (const offset of [-1.55, -.12, 1.42]) {
      box('height-adjustable-leg', .073, belt.height, .073, belt.x + offset, belt.height / 2, z);
      box('floor-anchor', .18, .032, .18, belt.x + offset, .016, z, surfaces.steel);
    }
    const material = side === 1 ? laneAmber : laneGreen;
    box('sort-chute', .64, .085, .72, 18.05, .79, belt.z + side * .6, material);
    box('chute-stop', .64, .12, .05, 18.05, .9, belt.z + side * .97, material);
  }
  box('scan-portal-head', .19, .13, 1.01, 15.64, 1.43, belt.z);
  for (const side of [-1, 1]) {
    box('scan-portal-upright', .085, .58, .085, 15.64, 1.11, belt.z + side * .46);
  }
  box('scanner-emitter', .07, .025, .54, 15.64, 1.357, belt.z, scannerLight);
  box('drive-guard', .43, .26, .22, 16.9, .66, belt.z + .41, frame);
  box('belt-control-station', .29, .21, .11, 15.32, 1.19, belt.z + .49, rubber);
  box('control-status-display', .15, .065, .015, 15.32, 1.25, belt.z + .552, scannerLight);
  const deck = solidProxy(scene, 'conveyor-deck', [4.22, 1.48, .85], [16.35, .74, belt.z]);
  deck.metadata = metadata;
  contactPatch(scene, surfaces.contact, 16.22, belt.z, 4.6, 1.65);
  const casters = fixed.finish();

  const roller = MeshBuilder.CreateCylinder('conveyor-roller-0', { height: belt.width - .10, diameter: .081, tessellation: 10 }, scene);
  roller.material = surfaces.steel;
  roller.rotation.x = Math.PI / 2;
  roller.position.set(belt.x - 1.59, belt.height, belt.z);
  roller.isPickable = false;
  const rollers = [roller, ...Array.from({length: 17}, (_, i) => roller.createInstance(`conveyor-roller-${i + 1}`))];
  rollers.slice(1).forEach((instance, i) => {
    instance.position.set(belt.x - 1.59 + (i + 1) * .188, belt.height, belt.z);
    instance.rotation.x = Math.PI / 2;
    instance.isPickable = false;
  });

  const gate = MeshBuilder.CreateBox('sorter-diverter-blade', { width: .48, height: .065, depth: .044 }, scene);
  gate.material = surfaces.steel;
  gate.position.set(17.52, .939, belt.z);
  gate.isPickable = false;
  const parcel = buildShippingCarton(scene, 'receiving-case', [.35, .32, .30], surfaces, tape);
  const route = (side: number) => [
    new Vector3(14.48, 1.041, belt.z),
    new Vector3(17.50, 1.041, belt.z),
    new Vector3(18.03, .991, belt.z + side * .64),
  ];
  let elapsed = 0;
  const visual = parcelMotion<ReceivingLane>(scene, parcel, { storage: route(-1), hold: route(1) }, 3.05);
  const observer = scene.onBeforeRenderObservable.add(() => {
    if (!visual.active()) { gate.rotation.y = 0; return; }
    elapsed += Math.min(.05, scene.getEngine().getDeltaTime() / 1000);
    for (const cylinder of rollers) cylinder.rotation.z = elapsed * 16 % (2 * Math.PI);
    const progress = Math.max(0, Math.min(1, (parcel.position.x - 17.1) / .8));
    gate.rotation.y = -(parcel.position.z - belt.z) * 1.4 * progress;
  });
  return {
    ...visual,
    casters,
    dispose() {
      scene.onBeforeRenderObservable.remove(observer);
      visual.dispose();
    },
  };
}
