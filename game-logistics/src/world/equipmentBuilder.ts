import { Color3, MeshBuilder, Scene, StandardMaterial, TransformNode, Vector3 } from '@babylonjs/core';
import { EquipmentId } from '../domain/equipment';

/** Original procedural equipment, in metres; no third-party asset dependency. */
export function buildEquipment(scene: Scene, id: EquipmentId, x: number, z: number): TransformNode {
  const root = new TransformNode(id, scene);
  root.position.set(x, 0, z);
  const paint = new StandardMaterial(`${id}-paint`, scene);
  paint.diffuseColor = Color3.FromHexString(id === 'forklift' ? '#e9ac27' : '#25a7b8');
  const steel = new StandardMaterial(`${id}-steel`, scene);
  steel.diffuseColor = Color3.FromHexString('#303943');
  const rubber = new StandardMaterial(`${id}-rubber`, scene);
  rubber.diffuseColor = Color3.FromHexString('#161b20');
  const meta = { interactKind: 'equipment', interactId: id, interactLabel: id === 'forklift' ? 'Xe nâng · nhiệm vụ chuẩn bị chuyển pallet (Lưu kho)' : 'Xe kéo điện · nhiệm vụ điều phối (Xuất hàng)' };
  const box = (name: string, size: number[], pos: number[], material = paint) => {
    const m = MeshBuilder.CreateBox(`${id}-${name}`, { width: size[0], height: size[1], depth: size[2] }, scene);
    m.parent = root; m.position = new Vector3(...pos); m.material = material;
    m.metadata = meta; m.checkCollisions = true; return m;
  };
  const interactionHull = box('interaction-hull', [1.2, 2.1, 2.3], [0, 1.05, -.2], steel);
  interactionHull.isVisible = false;
  box('chassis', [1.05, .55, 1.7], [0, .6, 0]);
  box('seat', [.55, .18, .55], [0, 1.05, .2], steel);
  box('backrest', [.55, .55, .12], [0, 1.3, .48], steel);
  box('dashboard', [.7, .25, .25], [0, 1.1, -.55], steel);
  for (const wx of [-.57, .57]) for (const wz of [-.55, .55]) {
    const wheel = MeshBuilder.CreateCylinder(`${id}-wheel`, { diameter: .5, height: .18, tessellation: 16 }, scene);
    wheel.parent = root; wheel.rotation.z = Math.PI / 2; wheel.position.set(wx, .28, wz); wheel.material = rubber; wheel.metadata = meta;
  }
  if (id === 'forklift') {
    for (const side of [-.43, .43]) {
      box('mast', [.1, 2.3, .14], [side, 1.2, -1], steel);
      box('fork', [.14, .08, 1.1], [side, .18, -1.6], steel);
      for (const end of [-.6, .6]) box('guard-post', [.06, 1.15, .06], [side, 1.5, end], steel);
    }
    box('guard-roof', [1.15, .09, 1.5], [0, 2.1, 0], steel);
    box('carriage', [1, .35, .13], [0, .4, -1.05], steel);
  } else {
    box('coupling', [.12, .12, 1], [0, .3, 1.25], steel);
    box('trailer', [1.4, .18, 1.6], [0, .4, 2.35], steel);
    for (const side of [-.6, .6]) box('trailer-wheel', [.18, .32, .35], [side, .2, 2.35], rubber);
    const wood = new StandardMaterial('pallet-wood', scene); wood.diffuseColor = Color3.FromHexString('#a78153');
    for (let i = 0; i < 5; i++) box('pallet-slat', [.18, .08, 1.2], [-.44 + i * .22, .55, 2.35], wood);
    box('load', [.9, .65, .9], [0, .92, 2.35], wood);
  }
  return root;
}
