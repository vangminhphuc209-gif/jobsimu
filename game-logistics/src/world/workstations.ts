import { Material } from '@babylonjs/core/Materials/material';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { GameState, OrderRecord } from '../domain/types';
import { industrialMaterial, IndustrialSurfaces } from './industrialMaterials';
import type { InteractableMetadata } from './layoutData';
import { parcelMotion } from './parcelMotion';
import { solidProxy, staticParts } from './warehouseShell';

type Position = [number, number, number];

export function contactPatch(scene: Scene, material: Material, x: number, z: number, w: number, d: number) {
  const mesh = MeshBuilder.CreateGround('baked-contact-patch', { width: w, height: d }, scene);
  mesh.position.set(x, .004, z);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.freezeWorldMatrix();
  return mesh;
}

export function buildShippingCarton(scene: Scene, name: string, size: Position, surfaces: IndustrialSurfaces, tape: Material) {
  const [w, h, d] = size;
  const root = new TransformNode(name, scene);
  const box = MeshBuilder.CreateBox(`${name}-box`, { width: w, height: h, depth: d }, scene);
  box.material = surfaces.kraft;
  box.parent = root;
  box.isPickable = false;
  const seal = MeshBuilder.CreateBox(`${name}-seal`, { width: w * .15, height: .004, depth: d * 1.002 }, scene);
  seal.position.y = h / 2;
  seal.material = tape;
  seal.parent = root;
  seal.isPickable = false;
  const label = MeshBuilder.CreatePlane(`${name}-label`, { width: w * .52, height: h * .44, sideOrientation: Mesh.DOUBLESIDE }, scene);
  label.position.set(w * .13, h * .1, d / 2 + .003);
  label.material = surfaces.barcode;
  label.parent = root;
  label.isPickable = false;
  return root;
}

export function buildPalletRack(
  scene: Scene, x: number, z: number, id: string,
  surfaces: IndustrialSurfaces, metadata: InteractableMetadata,
) {
  const batch = staticParts(scene, `rack-${id}`);
  const frame = scene.getMaterialByName('rack-steel') ?? industrialMaterial(scene, 'rack-steel', '#375a60', .22, .55);
  const beam = scene.getMaterialByName('rack-beam') ?? industrialMaterial(scene, 'rack-beam', '#b36e34', .12, .66);
  const tape = scene.getMaterialByName('parcel-tape') ?? industrialMaterial(scene, 'parcel-tape', '#bb945f', .01, .66);
  const at = (name: string, size: Position, dx: number, y: number, dz: number, material: Material, tilt = 0) =>
    batch.box(name, size, [x + dx, y, z + dz], material, tilt);
  for (const dx of [-1.56, 1.56]) {
    for (const dz of [-.58, .58]) {
      at('upright', [.095, 3.25, .10], dx, 1.625, dz, frame);
      at('footplate', [.19, .025, .20], dx, .02, dz, surfaces.steel);
      at('upright-guard', [.15, .36, .14], dx, .18, dz, beam);
    }
    for (const y of [.77, 1.95]) {
      const brace = at('end-frame-brace', [.037, 1.51, .055], dx, y, 0, frame);
      brace.rotation.x = .83;
    }
  }
  for (const y of [.32, 1.34, 2.37]) {
    for (const dz of [-.54, .54]) at('load-beam', [3.14, .125, .085], 0, y, dz, beam);
    for (let i = 0; i < 8; i++) at('deck-crossbar', [.075, .043, 1.17], -1.35 + i * .38, y + .064, 0, surfaces.steel);
    for (const dx of [-.98, 0, .98]) {
      for (const dz of [-.34, 0, .34]) at('pallet-sleeper', [.86, .09, .09], dx, y + .125, dz, surfaces.wood);
      for (const slat of [-.32, -.16, 0, .16, .32]) at('pallet-deck', [.86, .055, .12], dx, y + .19, slat, surfaces.wood);
      const h = dx === 0 ? .55 : .43;
      at('kraft-carton', [.69, h, .72], dx, y + .22 + h / 2, 0, surfaces.kraft);
      at('carton-seam', [.075, .004, .72], dx, y + .222 + h, 0, tape);
      at('carton-barcode', [.26, .14, .004], dx + .13, y + .29 + h / 2, .362, surfaces.barcode);
    }
  }
  contactPatch(scene, surfaces.contact, x, z, 3.8, 1.95);
  const proxy = solidProxy(scene, `rack-col-${id}`, [3.23, 3.25, 1.24], [x, 1.625, z]);
  proxy.metadata = metadata;
  return { proxy, casters: batch.finish() };
}

export function buildWorkstations(scene: Scene, surfaces: IndustrialSurfaces) {
  const frame = industrialMaterial(scene, 'bench-powder-coat', '#43575f', .18, .61);
  const rubber = industrialMaterial(scene, 'bench-rubber', '#2b3432', 0, .85);
  const tape = scene.getMaterialByName('parcel-tape') ?? industrialMaterial(scene, 'parcel-tape', '#bb945f', 0, .66);
  const screen = industrialMaterial(scene, 'scale-lcd', '#688d83', .1, .36);
  screen.emissiveColor.set(.12, .25, .19);
  const safety = industrialMaterial(scene, 'guard-amber', '#d89c34', .12, .68);
  const red = industrialMaterial(scene, 'extinguisher-red', '#aa3f30', .1, .7);
  const makeStation = (id: string, label: string, size: Position, at: Position) => {
    const proxy = solidProxy(scene, `station-${id}`, size, at);
    proxy.metadata = { interactId: id, interactKind: 'station', locationId: id, interactLabel: label } satisfies InteractableMetadata;
    return proxy;
  };
  const pack = staticParts(scene, 'pack-station');
  const z = 19.35;
  pack.box('packing-bench', [3.3, .105, .92], [6.25, .9, z], surfaces.wood);
  for (const x of [4.8, 7.7, 9.2, 12.3]) {
    for (const dz of [-.35, .35]) pack.box('bench-leg', [.075, .85, .075], [x, .425, z + dz], frame);
  }
  pack.box('scale-pan', [.62, .04, .48], [5.05, .99, z], surfaces.steel);
  pack.box('scale-body', [.60, .06, .47], [5.05, .95, z], frame);
  pack.box('scale-display', [.25, .035, .08], [5.05, .97, z - .24], screen);
  pack.box('thermal-label-printer', [.38, .27, .46], [7.17, 1.07, z + .16], frame);
  pack.box('printed-label', [.21, .13, .009], [7.17, 1.06, z - .078], surfaces.barcode);
  pack.box('printer-feed-slot', [.27, .025, .023], [7.17, 1.14, z - .087], rubber);
  pack.box('belt-return-bed', [3.75, .17, .83], [10.72, .795, z], frame);
  pack.box('rubber-belt', [3.75, .06, .76], [10.72, .9, z], rubber);
  for (const side of [-1, 1]) {
    pack.box('guard-channel', [3.78, .07, .045], [10.72, .94, z + .405 * side], surfaces.steel);
    pack.box('tape-head-post', [.085, 1.54, .085], [9.45, .77, z + .45 * side], safety);
  }
  pack.box('tape-head', [.36, .15, 1.02], [9.45, 1.54, z], safety);
  pack.box('sealer-power-enclosure', [.35, .28, .17], [9.45, 1.25, z - .53], frame);
  pack.box('sealer-run-light', [.06, .06, .023], [9.36, 1.29, z - .62], screen);
  makeStation('PACK-01', 'Bàn cân, đóng gói và in nhãn', [3.37, 1.35, .99], [6.25, .675, z]);
  makeStation('PACK-01', 'Băng chuyền đóng thùng', [3.9, 1.6, .9], [10.73, .8, z]);
  contactPatch(scene, surfaces.contact, 8.75, z, 8.7, 2.1);

  const staging = staticParts(scene, 'outbound-staging');
  for (const [x, atZ] of [[20, 19.1], [23.35, 20.35]]) {
    for (const offset of [-.4, 0, .4]) staging.box('staging-pallet-runner', [1.08, .08, .11], [x, .04, atZ + offset], surfaces.wood);
    for (const offset of [-.4, -.2, 0, .2, .4]) staging.box('staging-pallet-slat', [.13, .045, 1.03], [x + offset, .1, atZ], surfaces.wood);
    makeStation('OUT-01', 'Đối chiếu nhãn tại ô tập kết', [1.2, .78, 1.16], [x, .39, atZ]);
    contactPatch(scene, surfaces.contact, x, atZ, 1.7, 1.6);
  }
  for (const x of [23.54, 24.46]) {
    staging.box('dispatch-gravity-table-rail', [.055, .14, 1.36], [x, .64, 21.2], frame);
    staging.box('dispatch-gravity-table-stand', [.075, .61, .075], [x, .305, 20.65], frame);
  }
  const dockRollers = Array.from({ length: 9 }, (_, row) => {
    const roller = MeshBuilder.CreateCylinder('dispatch-gravity-roller', { height: .87, diameter: .073, tessellation: 8 }, scene);
    roller.rotation.x = Math.PI / 2;
    roller.position.set(24, .61, 20.59 + row * .15);
    roller.material = surfaces.steel;
    return roller;
  });
  const dockRollerBed = Mesh.MergeMeshes(dockRollers, true)!;
  dockRollerBed.isPickable = false;
  dockRollerBed.freezeWorldMatrix();
  makeStation('OUT-01', 'Bàn con lăn bàn giao tại cửa xuất', [1.02, .84, 1.4], [24, .42, 21.23]);

  const maintenance = staticParts(scene, 'maintenance');
  maintenance.box('tool-locker', [1.9, 1.82, .47], [28.28, .91, 15.22], frame);
  for (const x of [27.66, 28.53, 29.14]) {
    maintenance.box('locker-folded-door', [.54, 1.69, .045], [x, .92, 14.96], surfaces.steel);
    maintenance.box('locker-recessed-handle', [.047, .21, .048], [x + .16, .91, 14.91], rubber);
    for (let i = 0; i < 5; i++) maintenance.box('locker-vent', [.25, .013, .015], [x, 1.43 - i * .047, 14.93], rubber);
  }
  solidProxy(scene, 'maintenance-locker-body', [1.95, 1.82, .52], [28.28, .91, 15.22]);
  for (const [x, atZ] of [[8.65, 2.35], [29.5, 13.8], [13.8, 21.65]]) {
    const bottle = MeshBuilder.CreateCylinder('extinguisher-cylinder', { diameter: .18, height: .42, tessellation: 12 }, scene);
    bottle.position.set(x, .66, atZ);
    bottle.material = red;
    bottle.isPickable = false;
    maintenance.box('extinguisher-valve', [.105, .075, .095], [x, .9, atZ], rubber);
    maintenance.box('extinguisher-bracket', [.08, .22, .08], [x, .67, atZ + .07], frame);
    maintenance.box('extinguisher-hose', [.035, .28, .035], [x + .1, .73, atZ], rubber, -.18);
  }

  const packageScale: Record<NonNullable<OrderRecord['packageType']>, number> = {
    'small-box': .8, 'medium-box': 1, 'large-box': 1.16,
  };
  const finished = [
    buildShippingCarton(scene, 'staged-SO-101', [.65, .54, .62], surfaces, tape),
    buildShippingCarton(scene, 'staged-SO-102', [.47, .43, .43], surfaces, tape),
  ];
  finished[0].position.set(20, .393, 19.1);
  finished[1].position.set(23.35, .338, 20.35);
  finished.forEach(carton => carton.setEnabled(false));
  const v = (x: number, y: number, atZ: number) => new Vector3(x, y, atZ);
  const boxed = buildShippingCarton(scene, 'packing-parcel', [.58, .48, .53], surfaces, tape);
  const handover = buildShippingCarton(scene, 'handover-parcel', [.56, .46, .5], surfaces, tape);
  const packMotion = parcelMotion(scene, boxed, {
    packed: [v(8.92, 1.17, z), v(12.35, 1.17, z)],
  }, 1.25);
  const dockMotion = parcelMotion(scene, handover, {
    'SO-101': [v(24, .877, 20.57), v(24, .877, 21.78)],
    'SO-102': [v(24, .877, 20.57), v(24, .877, 21.78)],
  }, .9);
  return {
    casters: [...pack.finish(), ...staging.finish(), ...maintenance.finish()],
    pack: () => packMotion.move('packed'),
    ship(orderId: string) {
      if (orderId === 'SO-101' || orderId === 'SO-102') dockMotion.move(orderId);
    },
    sync(state: GameState) {
      finished.forEach((carton, index) => {
        const order = state.orders[index === 0 ? 'SO-101' : 'SO-102'];
        if (order?.status !== 'packed') { carton.setEnabled(false); return; }
        const scale = order.packageType ? packageScale[order.packageType] ?? 1 : 1;
        carton.scaling.setAll(scale);
        carton.position.y = .1225 + (index === 0 ? .27 : .215) * scale;
        carton.setEnabled(true);
      });
    },
    suspend(paused: boolean) { packMotion.suspend(paused); dockMotion.suspend(paused); },
    active: () => packMotion.active(),
    reset() { packMotion.clear(); dockMotion.clear(); },
    dispose() { packMotion.dispose(); dockMotion.dispose(); },
  };
}
