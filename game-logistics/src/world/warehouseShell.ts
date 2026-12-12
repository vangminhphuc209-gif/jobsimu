import { Material } from '@babylonjs/core/Materials/material';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { industrialMaterial } from './industrialMaterials';
import { WAREHOUSE_DEPTH as depth, WAREHOUSE_HEIGHT as height, WAREHOUSE_WIDTH as width } from './layoutData';

type Position = [x: number, y: number, z: number];

export const DOCKS = [
  { id: 'IN-01', x: 16, z: 0, outward: -1 },
  { id: 'OUT-01', x: 24, z: depth, outward: 1 },
] as const;

export function staticParts(scene: Scene, section: string) {
  const groups = new Map<Material, Mesh[]>();
  return {
    box(name: string, size: Position, position: Position, material: Material, tilt = 0) {
      const mesh = MeshBuilder.CreateBox(name, { width: size[0], height: size[1], depth: size[2] }, scene);
      mesh.position.set(...position);
      mesh.rotation.z = tilt;
      mesh.isPickable = false;
      mesh.material = material;
      const group = groups.get(material) ?? [];
      group.push(mesh);
      groups.set(material, group);
      return mesh;
    },
    finish() {
      return [...groups].map(([material, parts]) => {
        const mesh = parts.length === 1 ? parts[0] : Mesh.MergeMeshes(parts, true, true)!;
        mesh.name = `${section}-${material.name}`;
        mesh.isPickable = false;
        mesh.freezeWorldMatrix();
        return mesh;
      });
    },
  };
}

export function solidProxy(scene: Scene, name: string, size: Position, position: Position) {
  const proxy = MeshBuilder.CreateBox(name, { width: size[0], height: size[1], depth: size[2] }, scene);
  proxy.position.set(...position);
  proxy.isVisible = false;
  proxy.isPickable = false;
  proxy.checkCollisions = true;
  proxy.freezeWorldMatrix();
  return proxy;
}

export function buildWarehouseShell(scene: Scene, detailedRoof: boolean) {
  const mat = (name: string, color: string, metal = .05, roughness = .78) =>
    industrialMaterial(scene, name, color, metal, roughness);
  const cladding = mat('galvanized-cladding', '#aab4b1', .22);
  const dado = mat('concrete-dado', '#8b9087');
  const roof = mat('roof-sheet', '#757f82', .18);
  const frame = mat('painted-structure', '#354952', .2);
  const zinc = mat('duct-zinc', '#68787e', .38, .55);
  const rubber = mat('dock-buffer-rubber', '#232825', 0, .95);
  const yellow = mat('traffic-yellow', '#e5ae40');
  const green = mat('pedestrian-green', '#547873');
  const chalk = mat('traffic-white', '#e4e0cc');
  const joint = mat('floor-joint', '#666963');
  const asphalt = mat('yard-asphalt', '#5b615e');
  const skylight = mat('clerestory-frosted-glazing', '#a5bcc2', .05, .47);
  skylight.emissiveColor.set(.22, .30, .32);
  const lamp = mat('luminaire-diffuser', '#e9eddf');
  lamp.emissiveColor.set(.85, .82, .69);

  const shell = staticParts(scene, 'shell');
  const wall = (name: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
    shell.box(name, [w, h, d], [x, y, z], cladding);
    solidProxy(scene, `collision-${name}`, [w, h, d], [x, y, z]);
  };
  for (const dock of DOCKS) {
    const doorWidth = 3.4;
    const doorHeight = 3.6;
    const left = dock.x - doorWidth / 2;
    const right = dock.x + doorWidth / 2;
    wall(`${dock.id}-left`, left / 2, height / 2, dock.z, left, height, .24);
    wall(`${dock.id}-right`, (right + width) / 2, height / 2, dock.z, width - right, height, .24);
    wall(`${dock.id}-lintel`, dock.x, (height + doorHeight) / 2, dock.z, doorWidth, height - doorHeight, .24);
    solidProxy(scene, `${dock.id}-dock-edge`, [doorWidth, 1.3, .16], [dock.x, .65, dock.z]);
    const dockFace = dock.z - dock.outward * .17;
    for (const side of [-1, 1]) {
      const x = dock.x + side * 1.76;
      shell.box('door-guide', [.14, 3.7, .17], [x, 1.85, dockFace], frame);
      shell.box('shelter-gasket', [.22, 3.22, .24], [x, 1.75, dock.z + dock.outward * .22], rubber);
      shell.box('dock-bumper', [.27, .28, .25], [x, .13, dockFace], rubber);
      for (let y = .12; y < .95; y += .24) {
        shell.box('dock-edge-color', [.15, .1, .025], [x, y, dockFace - dock.outward * .1], yellow);
      }
    }
    for (let y = 3.4; y < 3.83; y += .115) {
      shell.box('raised-roller-shutter', [3.4, .105, .1], [dock.x, y, dockFace], zinc);
    }
    shell.box('yard-apron', [width + 4, .1, 14], [width / 2, -.77, dock.z + dock.outward * 7], asphalt);
    shell.box('dock-leveler', [2.95, .035, .9], [dock.x, .006, dock.z - dock.outward * .46], zinc);
    shell.box('pedestrian-barrier', [3.35, .09, .10], [dock.x, 1.07, dockFace], yellow);
    for (const side of [-1, 1]) {
      shell.box('barrier-post', [.13, 1.18, .13], [dock.x + 1.57 * side, .59, dockFace], yellow);
      shell.box('yard-bay-edge', [.11, .01, 11], [dock.x + 1.9 * side, -.711, dock.z + dock.outward * 6], chalk);
    }
  }

  wall('west-wall', 0, height / 2, depth / 2, .24, height, depth);
  wall('east-wall', width, height / 2, depth / 2, .24, height, depth);
  wall('office-partition', 9, height / 2, 1.5, .2, height, 3);
  for (const x of [.17, width - .17]) {
    shell.box('impact-dado', [.15, 1.1, depth - .24], [x, .55, depth / 2], dado);
    for (let z = .4; z < depth; z += .5) {
      shell.box('sidewall-standing-seam', [.04, 3.85, .035], [x, 3.03, z], zinc);
    }
  }
  for (const z of [0, depth]) {
    const dock = DOCKS.find(d => d.z === z)!;
    for (let x = .4; x < width; x += .5) {
      if (Math.abs(x - dock.x) < 1.84) continue;
      shell.box('endwall-standing-seam', [.035, 2.79, .04], [x, 2.495, z === 0 ? .14 : depth - .14], zinc);
    }
  }
  for (const z of [0, depth]) {
    const inset = z === 0 ? .13 : depth - .13;
    for (const x of [3, 8.5, 21, 27.7]) {
      shell.box('clerestory-frame', [3.15, .64, .065], [x, 4.29, inset], frame);
      shell.box('clerestory-diffuser', [3.0, .51, .047], [x, 4.29, inset + (z === 0 ? .04 : -.04)], skylight);
      for (const side of [-1, 0, 1]) {
        shell.box('clerestory-mullion', [.045, .54, .055], [x + side * .74, 4.29, inset + (z === 0 ? .072 : -.072)], frame);
      }
    }
  }
  shell.box('roof-deck', [width, .16, depth], [width / 2, height + .08, depth / 2], roof);
  for (const z of [1.1, 6.05, 11.05, 16.05, 20.9]) {
    shell.box('roof-girder-web', [width, .26, .115], [width / 2, 4.66, z], frame);
    for (const y of [4.52, 4.8]) shell.box('roof-girder-flange', [width, .05, .26], [width / 2, y, z], frame);
    for (const x of [.35, width - .35]) {
      shell.box('structural-column', [.36, 4.55, .36], [x, 2.275, z], frame);
      shell.box('column-kick-plate', [.44, .55, .44], [x, .275, z], yellow);
      solidProxy(scene, 'collision-structural-column', [.44, 2.5, .44], [x, 1.25, z]);
    }
    if (detailedRoof) {
      for (const x of [3, 9, 15, 21, 27]) {
        shell.box('truss-hanger', [1.05, .075, .09], [x, 4.62, z + .5], zinc, .53);
      }
    }
  }
  for (const x of [4.8, 11.5, 18.5, 25.2]) {
    shell.box('overhead-cable-tray', [.12, .1, depth - .7], [x, 4.38, depth / 2], zinc);
    for (const z of [3.2, 8, 13, 18.2]) {
      shell.box('high-bay-fixture', [.33, .14, 1.68], [x, 4.22, z], frame);
      shell.box('high-bay-diffuser', [.24, .028, 1.54], [x, 4.14, z], lamp);
    }
  }
  for (const x of [1.5, 28.5]) {
    const duct = MeshBuilder.CreateCylinder('longitudinal-ventilation', { diameter: .46, height: depth - 1.2, tessellation: 12 }, scene);
    duct.position.set(x, 4.06, depth / 2);
    duct.rotation.x = Math.PI / 2;
    duct.material = zinc;
    duct.isPickable = false;
    duct.freezeWorldMatrix();
    for (const z of [3, 7, 11, 15, 19]) {
      shell.box('duct-flange', [.52, .51, .055], [x, 4.06, z], zinc);
      shell.box('duct-register', [.39, .055, .48], [x, 3.81, z], frame);
    }
  }
  return shell.finish().concat(buildFloorMarkings(scene, green, yellow, chalk, joint));
}

function buildFloorMarkings(scene: Scene, green: Material, yellow: Material, chalk: Material, joint: Material) {
  const paint = staticParts(scene, 'markings');
  const mark = (x: number, z: number, w: number, d: number, material: Material, y = .008) =>
    paint.box('floor-marking', [w, .006, d], [x, y, z], material);
  for (const x of [5, 10, 15, 20, 25]) mark(x, depth / 2, .018, depth - .25, joint, .003);
  for (const z of [5.5, 11, 16.5]) mark(width / 2, z, width - .25, .018, joint, .003);
  // A continuous pedestrian strip on the west edge joins office, picking and packing.
  mark(1.12, 11.15, 1.02, 12.2, green);
  mark(4.65, 5.32, 8.05, .85, green);
  mark(4.65, 17.05, 8.05, .85, green);
  for (const x of [.59, 1.65]) mark(x, 11.15, .075, 12.2, chalk, .013);
  for (const z of [4.88, 5.76, 16.61, 17.49]) mark(5.1, z, 7.2, .07, chalk, .013);
  // Vehicle lanes and the crossing toward packing. No geometry blocks these painted routes.
  for (const z of [11.66, 15.82]) {
    for (let x = 2.8; x < 27; x += 1.65) mark(x, z, 1.02, .08, yellow);
  }
  for (let z = 14; z <= 15.8; z += .32) mark(6.1, z, 1.05, .16, chalk);
  for (const [x, z, w, d] of [[25.5, 11, 4.1, 3.2], [20, 19.1, 2.5, 2.1], [23.35, 20.35, 2.5, 1.9], [19.6, 13.3, 2.4, 4.2]]) {
    for (const side of [-1, 1]) {
      mark(x + side * w / 2, z, .07, d, yellow);
      mark(x, z + side * d / 2, w, .07, yellow);
    }
  }
  return paint.finish();
}

export function buildDockTruck(scene: Scene, dock: typeof DOCKS[number]) {
  const batch = staticParts(scene, `${dock.id}-truck`);
  const paint = industrialMaterial(scene, 'truck-cab-paint', '#41616a', .21, .49);
  const body = industrialMaterial(scene, 'truck-refrigerated-body', '#c0c6bb', .26, .57);
  const trim = industrialMaterial(scene, 'truck-trim', '#35424a', .47, .56);
  const glass = industrialMaterial(scene, 'truck-glass', '#446777', .29, .27);
  const tire = industrialMaterial(scene, 'truck-tire', '#242924', 0, .94);
  const light = industrialMaterial(scene, 'truck-rear-lights', '#a62e25', .1, .5);
  const z = (distance: number) => dock.z + dock.outward * distance;
  const part = (name: string, size: Position, x: number, y: number, distance: number, material: Material) =>
    batch.box(name, size, [dock.x + x, y, z(distance)], material);
  part('truck-frame', [2.1, .22, 7.8], 0, .05, 4.4, trim);
  part('truck-cargo-box', [2.5, 2.4, 5.55], 0, 1.49, 3.28, body);
  part('truck-cab', [2.49, 1.85, 2.04], 0, 1, 7.05, paint);
  part('truck-windscreen', [2.03, .59, .08], 0, 1.55, 8.08, glass);
  part('truck-bumper', [2.53, .23, .25], 0, .20, 8.08, trim);
  part('truck-rear-step', [2.42, .11, .38], 0, .18, .5, trim);
  const wheels: Mesh[] = [];
  for (const side of [-1, 1]) {
    part('truck-rear-frame', [.09, 2.44, .1], side * 1.21, 1.47, .49, trim);
    part('truck-rear-light', [.28, .16, .09], side * .95, .26, .44, light);
    part('truck-door-latch', [.055, 1.95, .065], side * .38, 1.5, .46, trim);
    part('truck-side-window', [.04, .62, .88], side * 1.25, 1.55, 7.25, glass);
    part('truck-mirror', [.16, .27, .16], side * 1.42, 1.44, 7.95, trim);
    for (const end of [1.55, 2.59, 6.95]) {
      const wheel = MeshBuilder.CreateCylinder('dock-truck-wheel', { height: .32, diameter: 1.02, tessellation: 16 }, scene);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(dock.x + side * 1.02, -.21, z(end));
      wheel.material = tire;
      wheel.isPickable = false;
      wheels.push(wheel);
    }
    for (let row = .4; row < 2.65; row += .25) {
      part('cargo-side-hem', [.025, .021, 5.49], side * 1.255, row, 3.28, trim);
    }
  }
  const axles = Mesh.MergeMeshes(wheels, true)!;
  axles.isPickable = false;
  axles.freezeWorldMatrix();
  batch.finish();
}
