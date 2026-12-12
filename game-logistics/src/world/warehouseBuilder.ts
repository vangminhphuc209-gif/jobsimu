import { buildEquipment } from './equipmentBuilder';
import { buildReceivingConveyor } from './receivingConveyorBuilder';
import type { ReceivingLane } from '../domain/receivingConveyor';
import {
  Color3,
  DynamicTexture,
  HemisphericLight,
  DirectionalLight,
  Mesh,
  MeshBuilder,
  Scene,
  SceneLoader,
  StandardMaterial,
  PBRMetallicRoughnessMaterial,
  ShadowGenerator,
  RenderTargetTexture,
  Vector3,
  AbstractMesh,
  TransformNode,
} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import {
  InteractableMetadata,
  WAREHOUSE_DEPTH,
  WAREHOUSE_HEIGHT,
  WAREHOUSE_WIDTH,
  ZONES,
} from './layoutData';

export interface BuiltWorld {
  interactables: AbstractMesh[];
  npcRoots: Map<string, TransformNode>;
  moveParcel: (lane: ReceivingLane) => void;
  dispose: () => void;
}

function makeMat(scene: Scene, name: string, color: Color3, emissive?: Color3): StandardMaterial {
  const mat = new StandardMaterial(name, scene);
  mat.diffuseColor = color;
  mat.specularColor = new Color3(0.08, 0.08, 0.08);
  if (emissive) mat.emissiveColor = emissive;
  return mat;
}

function industrialMat(scene: Scene, name: string, color: Color3, metallic: number, roughness: number) {
  const mat = new PBRMetallicRoughnessMaterial(name, scene);
  mat.baseColor = color;
  mat.metallic = metallic;
  mat.roughness = roughness;
  return mat;
}

function makeSignMesh(
  scene: Scene,
  name: string,
  text: string,
  w: number,
  h: number,
  bg = '#0f172a',
  fg = '#38bdf8'
): Mesh {
  const plane = MeshBuilder.CreatePlane(name, { width: w, height: h }, scene);
  const tex = new DynamicTexture(`${name}-tex`, { width: 512, height: 128 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 120);
  ctx.fillStyle = '#f8fafc';
  let fontSize = 34;
  ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
  while (ctx.measureText(text).width > 464 && fontSize > 12) {
    fontSize -= 1;
    ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 64);
  tex.update();

  const mat = new StandardMaterial(`${name}-mat`, scene);
  mat.diffuseTexture = tex;
  mat.emissiveTexture = tex;
  mat.backFaceCulling = true;
  plane.material = mat;
  plane.isPickable = false;
  // A second front face rotated outward avoids mirrored text on the reverse side.
  const reverse = MeshBuilder.CreatePlane(`${name}-reverse`, { width: w, height: h }, scene);
  reverse.parent = plane;
  reverse.rotation.y = Math.PI;
  reverse.position.z = 0.01;
  reverse.material = mat;
  reverse.isPickable = false;
  return plane;
}

function tagInteractable(mesh: AbstractMesh, meta: InteractableMetadata): void {
  mesh.isPickable = true;
  mesh.metadata = meta;
}

async function placeGlb(
  scene: Scene,
  file: string,
  pos: Vector3,
  rotY = 0,
  scale = 1,
  meta?: InteractableMetadata,
  withCollider = false
): Promise<TransformNode> {
  const root = new TransformNode(`glb-${file}-${pos.x}-${pos.z}`, scene);
  root.position = pos;
  root.rotation.y = rotY;
  root.scaling = new Vector3(scale, scale, scale);

  try {
    const res = await SceneLoader.ImportMeshAsync('', './assets/models/', file, scene);
    let min = new Vector3(Infinity, Infinity, Infinity);
    let max = new Vector3(-Infinity, -Infinity, -Infinity);
    for (const m of res.meshes) {
      if (m === res.meshes[0]) {
        m.parent = root;
      }
      m.isPickable = !!meta;
      if (meta) m.metadata = meta;
      m.computeWorldMatrix(true);
      const bi = m.getBoundingInfo();
      if (bi && m.getTotalVertices() > 0) {
        min = Vector3.Minimize(min, bi.boundingBox.minimumWorld);
        max = Vector3.Maximize(max, bi.boundingBox.maximumWorld);
      }
    }
    if (meta?.interactKind === 'npc' && Number.isFinite(min.y) && max.y > min.y) {
      // Normalize using measured world bounds, not a guessed import scale.
      root.scaling.scaleInPlace(1.72 / (max.y - min.y));
      root.computeWorldMatrix(true);
      const bounds = root.getHierarchyBoundingVectors(true);
      root.position.y += pos.y - bounds.min.y;
      root.computeWorldMatrix(true);
      const grounded = root.getHierarchyBoundingVectors(true);
      min = grounded.min; max = grounded.max;
    }
    if (res.animationGroups.length > 0) {
      res.animationGroups[0].start(true);
    }
    if (withCollider && Number.isFinite(min.x)) {
      const size = max.subtract(min);
      const col = MeshBuilder.CreateBox(`col-${file}-${pos.x}`, {
        width: Math.max(0.5, size.x),
        height: Math.max(0.5, size.y),
        depth: Math.max(0.5, size.z),
      }, scene);
      col.position = min.add(max).scale(0.5);
      col.isVisible = false;
      col.checkCollisions = true;
      if (meta) tagInteractable(col, meta);
    }
  } catch (err) {
    console.warn(`Failed to load GLB ${file}:`, err);
  }
  return root;
}

function createRack(
  scene: Scene,
  id: string,
  x: number,
  z: number,
  boxColor: Color3,
  sku: string,
  interactables: AbstractMesh[]
): void {
  const frameMat = industrialMat(scene, `rackFrame-${id}`, Color3.FromHexString('#405761'), .28, .56);
  const plankMat = industrialMat(scene, `rackPlank-${id}`, Color3.FromHexString('#b17b39'), .18, .71);
  const boxMat = industrialMat(scene, `rackBox-${id}`, boxColor, .01, .92);

  const w = 3.2;
  const d = 1.2;
  const h = 2.6;

  // Invisible collider for the whole rack
  const collider = MeshBuilder.CreateBox(`rack-col-${id}`, { width: w + 0.1, height: h, depth: d + 0.1 }, scene);
  collider.position = new Vector3(x, h / 2, z);
  collider.isVisible = false;
  collider.checkCollisions = true;
  const meta: InteractableMetadata = {
    interactId: id,
    interactLabel: `Kệ ${id} (${sku})`,
    interactKind: 'shelf',
    locationId: id,
    sku,
  };
  tagInteractable(collider, meta);
  interactables.push(collider);

  // 4 uprights
  for (const dx of [-w / 2 + 0.08, w / 2 - 0.08]) {
    for (const dz of [-d / 2 + 0.08, d / 2 - 0.08]) {
      const post = MeshBuilder.CreateBox(`${id}-post-${dx}-${dz}`, { width: 0.1, height: h, depth: 0.1 }, scene);
      post.position = new Vector3(x + dx, h / 2, z + dz);
      post.material = frameMat;
      post.isPickable = false;
    }
  }
  // 3 shelves + sample boxes
  for (const sy of [0.35, 1.3, 2.2]) {
    const plank = MeshBuilder.CreateBox(`${id}-plank-${sy}`, { width: w, height: 0.08, depth: d }, scene);
    plank.position = new Vector3(x, sy, z);
    plank.material = plankMat;
    plank.isPickable = false;

    if (sy < 2.0) {
      for (const bx of [-0.9, 0, 0.9]) {
        const b = MeshBuilder.CreateBox(`${id}-box-${sy}-${bx}`, { width: 0.65, height: 0.5, depth: 0.65 }, scene);
        b.position = new Vector3(x + bx, sy + 0.29, z);
        b.material = boxMat;
        tagInteractable(b, meta);
        interactables.push(b);
      }
    }
  }

  const sign = makeSignMesh(scene, `sign-${id}`, `KỆ ${id} · ${sku}`, 1.8, 0.45, '#0f172a', '#facc15');
  sign.position = new Vector3(x, 2.75, z - d / 2 - 0.02);
}

export async function buildWarehouseWorld(scene: Scene, lowQuality = false): Promise<BuiltWorld> {
  const modelLoads: Promise<TransformNode>[] = [];
  const interactables: AbstractMesh[] = [];
  const npcRoots = new Map<string, TransformNode>();

  const hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
  hemi.intensity = .68;
  hemi.diffuse = Color3.FromHexString('#e5edf0');
  hemi.groundColor = new Color3(.36, .34, .29);

  const dir = new DirectionalLight('sun', new Vector3(-0.5, -1, -0.4), scene);
  dir.position = new Vector3(20, 15, 15);
  dir.intensity = lowQuality ? .72 : 1.05;
  dir.diffuse = Color3.FromHexString('#fff3da');
  dir.shadowMinZ = 1;
  dir.shadowMaxZ = 50;
  const shadows = lowQuality ? null : new ShadowGenerator(512, dir);
  if (shadows) {
    shadows.usePercentageCloserFiltering = true;
    shadows.bias = .0015;
    shadows.darkness = .45;
  }

  const floorGrain = lowQuality ? null : new DynamicTexture('warehouse-concrete', { width: 128, height: 128 }, scene, true);
  if (floorGrain) {
    const ctx = floorGrain.getContext();
    ctx.fillStyle = '#e3e1da';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 270; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#ceccc3' : '#edede7';
      ctx.fillRect((i * 73) % 128, (i * 91 + Math.floor(i / 8)) % 128, 1, 1);
    }
    floorGrain.uScale = 5;
    floorGrain.vScale = 5;
    floorGrain.update();
  }

  // Main floor with zone colors
  for (const z of ZONES) {
    const tile = MeshBuilder.CreateBox(`floor-${z.id}`, { width: z.w, height: 0.1, depth: z.d }, scene);
    tile.position = new Vector3(z.x + z.w / 2, -0.05, z.z + z.d / 2);
    const concrete = Color3.FromHexString('#666c6b').scale(.78).add(new Color3(...z.floorColor).scale(.22));
    const floor = industrialMat(scene, `floorMat-${z.id}`, concrete, .01, .96);
    floor.baseTexture = floorGrain;
    tile.material = floor;
    tile.receiveShadows = !!shadows;
    tile.checkCollisions = true;
    tile.isPickable = false;

    const sign = makeSignMesh(scene, `zone-sign-${z.id}`, z.label, 4.2, 0.85);
    sign.position = new Vector3(z.x + z.w / 2, 3.8, z.z + 0.25);
  }

  // Yellow safety aisle lines
  const yellowMat = makeMat(scene, 'yellowLine', new Color3(0.95, 0.78, 0.12), new Color3(0.12, 0.1, 0));
  const lineH = MeshBuilder.CreateBox('aisle-h', { width: 28, height: 0.02, depth: 0.14 }, scene);
  lineH.position = new Vector3(15, 0.01, 6);
  lineH.material = yellowMat;
  lineH.isPickable = false;

  const lineH2 = MeshBuilder.CreateBox('aisle-h2', { width: 28, height: 0.02, depth: 0.14 }, scene);
  lineH2.position = new Vector3(15, 0.01, 16);
  lineH2.material = yellowMat;
  lineH2.isPickable = false;

  // Perimeter walls
  const wallMat = industrialMat(scene, 'wallMat', Color3.FromHexString('#9ca39e'), .05, .86);
  const walls: [string, number, number, number, number, number][] = [
    ['wall-n', WAREHOUSE_WIDTH / 2, WAREHOUSE_HEIGHT / 2, 0, WAREHOUSE_WIDTH, 0.3],
    ['wall-s', WAREHOUSE_WIDTH / 2, WAREHOUSE_HEIGHT / 2, WAREHOUSE_DEPTH, WAREHOUSE_WIDTH, 0.3],
    ['wall-w', 0, WAREHOUSE_HEIGHT / 2, WAREHOUSE_DEPTH / 2, 0.3, WAREHOUSE_DEPTH],
    ['wall-e', WAREHOUSE_WIDTH, WAREHOUSE_HEIGHT / 2, WAREHOUSE_DEPTH / 2, 0.3, WAREHOUSE_DEPTH],
    // Partial partition between Office A and Receiving B (leaves wide 3m doorway)
    ['part-ab', 9, WAREHOUSE_HEIGHT / 2, 1.5, 0.2, 3],
  ];
  for (const [name, x, y, z, w, d] of walls) {
    const wall = MeshBuilder.CreateBox(name, { width: w, height: WAREHOUSE_HEIGHT, depth: d }, scene);
    wall.position = new Vector3(x, y, z);
    wall.material = wallMat;
    wall.checkCollisions = true;
    wall.isPickable = false;
  }

  // Painted paths inside the marked warehouse footprint, clear of storage and the forklift's route.
  const walkway = industrialMat(scene, 'walkway-paint', Color3.FromHexString('#537d74'), .01, .89);
  for (const [x, z, width, depth] of [[4.5, 5.35, 8.6, .75], [1, 11, .85, 10.5], [9.8, 18, 6.3, .75]]) {
    const path = MeshBuilder.CreateBox(`walkway-${x}-${z}`, { width, depth, height: .008 }, scene);
    path.position.set(x, .006, z);
    path.material = walkway;
    path.isPickable = false;
  }

  // Ceiling roof
  const roof = MeshBuilder.CreateBox('roof', { width: WAREHOUSE_WIDTH, height: 0.2, depth: WAREHOUSE_DEPTH }, scene);
  roof.position = new Vector3(WAREHOUSE_WIDTH / 2, WAREHOUSE_HEIGHT + 0.1, WAREHOUSE_DEPTH / 2);
  roof.material = makeMat(scene, 'roofMat', new Color3(0.15, 0.18, 0.24));
  roof.isPickable = false;

  // Zone A: Office WMS Desk + Computer + Sample Barcode Box + Supervisor NPC
  modelLoads.push(placeGlb(scene, 'desk.glb', new Vector3(4.8, 0, 2.2), 0, 1.4, {
    interactId: 'WMS-PC-01',
    interactLabel: 'Máy tính Hệ thống WMS',
    interactKind: 'wms',
    locationId: 'WMS-PC-01',
  }, true));
  modelLoads.push(placeGlb(scene, 'computer-screen.glb', new Vector3(4.8, 0.9, 2.2), 0, 1.3, {
    interactId: 'WMS-PC-01',
    interactLabel: 'Mở Hệ thống Quản lý kho (WMS)',
    interactKind: 'wms',
    locationId: 'WMS-PC-01',
  }));
  modelLoads.push(placeGlb(scene, 'chair-desk.glb', new Vector3(4.8, 0, 3.1), Math.PI, 1.3));
  modelLoads.push(placeGlb(scene, 'cardboard-open.glb', new Vector3(2.2, 0, 1.8), 0.2, 1.3, {
    interactId: 'TEST-SKU-01',
    interactLabel: 'Kiện hàng mẫu (Quét thử mã)',
    interactKind: 'scan-sample',
    sku: 'NB-01',
  }, true));

  modelLoads.push(placeGlb(scene, 'npc-supervisor.glb', new Vector3(6.5, 0, 2.6), -Math.PI / 2, 1.5, {
    interactId: 'supervisor',
    interactLabel: 'Quản lý kho — Chú Hùng',
    interactKind: 'npc',
  }, true).then(root => { npcRoots.set('supervisor', root); return root; }));

  // Zone B: Receiving (IN-01) + Conveyor + Scanner + Delivery Van
  modelLoads.push(placeGlb(scene, 'door-wide-open.glb', new Vector3(16, 0, 0.3), 0, 1.5));
  const conveyor = buildReceivingConveyor(scene);
  modelLoads.push(placeGlb(scene, 'scanner-high.glb', new Vector3(18.2, 0, 3.2), 0, 1.5, {
    interactId: 'IN-01',
    interactLabel: 'Máy quét mã khu nhập hàng (IN-01)',
    interactKind: 'station',
    locationId: 'IN-01',
  }, true));
  modelLoads.push(placeGlb(scene, 'box-large.glb', new Vector3(14.3, 0, 3.0), 0, 1.4, {
    interactId: 'IN-01',
    interactLabel: 'Lô hàng chờ kiểm đếm (IN-01)',
    interactKind: 'station',
    locationId: 'IN-01',
  }, true));
  modelLoads.push(placeGlb(scene, 'delivery-van.glb', new Vector3(24, 0, 2.5), Math.PI / 2, 1.25, undefined, true));

  modelLoads.push(placeGlb(scene, 'npc-worker.glb', new Vector3(19.6, 0, 3.8), -Math.PI / 3, 1.5, {
    interactId: 'worker',
    interactLabel: 'Nhân viên kiểm hàng — Anh Tuấn',
    interactKind: 'npc',
  }, true).then(root => { npcRoots.set('worker', root); return root; }));

  // Zone C: Storage Racks A01, B01, C01
  createRack(scene, 'A01', 4.5, 9.5, new Color3(0.68, 0.5, 0.32), 'NB-01', interactables);
  createRack(scene, 'B01', 11.0, 9.5, new Color3(0.22, 0.56, 0.72), 'BT-02', interactables);
  createRack(scene, 'C01', 17.5, 9.5, new Color3(0.45, 0.62, 0.38), 'PN-03', interactables);

  // Zone D: Quarantine HOLD-01
  modelLoads.push(placeGlb(scene, 'warning-traffic.glb', new Vector3(23.5, 0, 8.5), 0, 1.4));
  modelLoads.push(placeGlb(scene, 'warning-traffic.glb', new Vector3(27.5, 0, 8.5), 0, 1.4));
  modelLoads.push(placeGlb(scene, 'cardboard-closed.glb', new Vector3(25.5, 0, 11), 0.3, 1.6, {
    interactId: 'HOLD-01',
    interactLabel: 'Khu cách ly hàng lỗi (HOLD-01)',
    interactKind: 'station',
    locationId: 'HOLD-01',
  }, true));

  // Zone E: Packing PACK-01
  modelLoads.push(placeGlb(scene, 'conveyor-long.glb', new Vector3(7, 0, 18.8), Math.PI / 2, 1.6, {
    interactId: 'PACK-01',
    interactLabel: 'Bàn Đóng gói & In nhãn (PACK-01)',
    interactKind: 'station',
    locationId: 'PACK-01',
  }, true));
  modelLoads.push(placeGlb(scene, 'screen-wide.glb', new Vector3(10.5, 0, 18.8), Math.PI, 1.4, {
    interactId: 'PACK-01',
    interactLabel: 'Trạm kiểm tra đóng gói (PACK-01)',
    interactKind: 'station',
    locationId: 'PACK-01',
  }, true));
  modelLoads.push(placeGlb(scene, 'box-small.glb', new Vector3(5.2, 0, 18.8), 0, 1.4));

  // Zone F: Dispatch OUT-01
  modelLoads.push(placeGlb(scene, 'door-wide-open.glb', new Vector3(24, 0, 21.6), Math.PI, 1.5));
  modelLoads.push(placeGlb(scene, 'delivery-truck.glb', new Vector3(27, 0, 18.8), -Math.PI / 2, 1.2, {
    interactId: 'OUT-01',
    interactLabel: 'Cửa Xuất hàng & Bàn giao (OUT-01)',
    interactKind: 'station',
    locationId: 'OUT-01',
  }, true));
  modelLoads.push(placeGlb(scene, 'shipping-container.glb', new Vector3(21, 0, 19.5), 0, 1.15, {
    interactId: 'OUT-01',
    interactLabel: 'Khu tập kết xuất hàng (OUT-01)',
    interactKind: 'station',
    locationId: 'OUT-01',
  }, true));

  modelLoads.push(placeGlb(scene, 'npc-driver.glb', new Vector3(23.5, 0, 18.5), Math.PI, 1.5, {
    interactId: 'driver',
    interactLabel: 'Nhân viên giao nhận — Chị Lan',
    interactKind: 'npc',
  }, true).then(root => { npcRoots.set('driver', root); return root; }));

  buildEquipment(scene, 'forklift', 15, 13);
  buildEquipment(scene, 'tug', 19.5, 13);

  // Shared materials and original geometry keep the safety zone visually consistent.
  const safetyPaint = makeMat(scene, 'safety-paint', Color3.FromHexString('#facc15'));
  const safetyRubber = makeMat(scene, 'safety-rubber', Color3.FromHexString('#172033'));
  for (const x of [23.5, 27.5]) {
    for (const z of [8.5, 12.5]) {
      const post = MeshBuilder.CreateCylinder(`hold-bollard-${x}-${z}`, { diameter: .18, height: .85, tessellation: 8 }, scene);
      post.position.set(x,.425,z); post.material=safetyPaint; post.checkCollisions=true; post.isPickable=false;
      const base = MeshBuilder.CreateCylinder(`hold-base-${x}-${z}`, { diameter: .35, height: .1, tessellation: 8 }, scene);
      base.position.set(x,.05,z); base.material=safetyRubber; base.isPickable=false;
    }
  }
  const safetySign = makeSignMesh(scene,'hold-safety-sign','HÀNG CÁCH LY · KHÔNG XUẤT',3,.6,'#422006','#facc15');
  safetySign.position.set(25.5,1.8,12.5);

  await Promise.all(modelLoads);

  if (shadows) {
    for (const mesh of scene.meshes) {
      if (/^(?:[ABC]01-(?:post|plank|box)|conveyor-(?:deck|rail|leg))/.test(mesh.name)) {
        shadows.addShadowCaster(mesh, false);
      }
    }
    const map = shadows.getShadowMap();
    if (map) map.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
  }

  // Collect all pickable meshes from loaded GLBs too
  for (const m of scene.meshes) {
    if (m.metadata && (m.metadata as InteractableMetadata).interactId) {
      if (!interactables.includes(m)) interactables.push(m);
    }
  }

  return {
    interactables,
    npcRoots,
    moveParcel: conveyor.move,
    dispose: () => {
      conveyor.dispose();
      interactables.length = 0;
      npcRoots.clear();
    },
  };
}
