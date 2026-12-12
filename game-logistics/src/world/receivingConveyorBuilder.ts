import { Color3, MeshBuilder, PBRMetallicRoughnessMaterial, Scene } from '@babylonjs/core';
import type { ReceivingLane } from '../domain/receivingConveyor';
import type { InteractableMetadata } from './layoutData';

export const RECEIVING_CONVEYOR = { x: 16, z: 3.2, height: .82, length: 3.2, width: .7 };

export function buildReceivingConveyor(scene: Scene) {
  const belt = RECEIVING_CONVEYOR;
  const makeMaterial = (name: string, color: string, metallic: number, roughness: number) => {
    const material = new PBRMetallicRoughnessMaterial(name, scene);
    material.baseColor = Color3.FromHexString(color);
    material.metallic = metallic;
    material.roughness = roughness;
    return material;
  };
  const steel = makeMaterial('conveyor-steel', '#718084', .38, .58);
  const rubber = makeMaterial('conveyor-rubber', '#292d2d', .02, .9);
  const cardboard = makeMaterial('conveyor-kraft', '#b98651', .01, .91);
  const metadata: InteractableMetadata = {
    interactId: 'IN-01',
    interactKind: 'station',
    interactLabel: 'Phân luồng kiện trên băng chuyền',
    locationId: 'IN-01',
  };
  const box = (name: string, w: number, h: number, d: number, x: number, y: number, z: number, material: typeof steel) => {
    const mesh = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    mesh.material = material;
    mesh.position.set(x, y, z);
    mesh.isPickable = false;
    return mesh;
  };

  const deck = box('conveyor-deck', belt.length, .13, belt.width, belt.x, belt.height - .09, belt.z, rubber);
  deck.isPickable = true;
  deck.checkCollisions = true;
  deck.metadata = metadata;
  for (const side of [-1, 1]) {
    const z = belt.z + side * belt.width / 2;
    box(`conveyor-rail-${side}`, belt.length, .12, .055, belt.x, belt.height, z, steel);
    for (const offset of [-1.25, 1.25]) {
      box(`conveyor-leg-${side}-${offset}`, .09, belt.height, .09, belt.x + offset, belt.height / 2, z, steel);
    }
  }

  const roller = MeshBuilder.CreateCylinder('conveyor-roller-0', { height: belt.width - .1, diameter: .085, tessellation: 8 }, scene);
  roller.material = steel;
  roller.rotation.x = Math.PI / 2;
  roller.position.set(belt.x - 1.45, belt.height, belt.z);
  roller.isPickable = false;
  for (let i = 1; i < 14; i++) {
    const instance = roller.createInstance(`conveyor-roller-${i}`);
    instance.position.set(belt.x - 1.45 + i * .22, belt.height, belt.z);
    instance.rotation.x = Math.PI / 2;
    instance.isPickable = false;
  }

  const parcel = box('conveyor-parcel', .36, .34, .32, belt.x, belt.height + .22, belt.z, cardboard);
  parcel.setEnabled(false);
  const queue: ReceivingLane[] = [];
  let lane: ReceivingLane | undefined;
  let elapsed = 0;
  const observer = scene.onBeforeRenderObservable.add(() => {
    if (!lane) {
      lane = queue.shift();
      if (!lane) return;
      elapsed = 0;
      parcel.setEnabled(true);
    }
    elapsed = Math.min(.8, elapsed + Math.min(.05, scene.getEngine().getDeltaTime() / 1000));
    const t = elapsed / .8;
    const endOffset = lane === 'hold' ? .19 : -.19;
    parcel.position.set(belt.x - 1.25 + 2.5 * t, belt.height + .22, belt.z + endOffset * Math.max(0, (t - .65) / .35));
    if (t === 1) {
      lane = undefined;
      parcel.setEnabled(false);
    }
  });

  return {
    move(destination: ReceivingLane) {
      if (queue.length < 4) queue.push(destination);
    },
    dispose() {
      scene.onBeforeRenderObservable.remove(observer);
      queue.length = 0;
    },
  };
}
