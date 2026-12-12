import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { buildEquipment } from './equipmentBuilder';
import { buildReceivingConveyor } from './receivingConveyorBuilder';
import { type WarehouseQuality, WAREHOUSE_QUALITY } from './warehouseQuality';
import { industrialSurfaces, industrialMaterial } from './industrialMaterials';
import { buildDockTruck, buildWarehouseShell, DOCKS } from './warehouseShell';
import { buildPalletRack, buildWorkstations, contactPatch } from './workstations';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { HDRCubeTexture } from '@babylonjs/core/Materials/Textures/hdrCubeTexture';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/loaders/glTF';
import {
  InteractableMetadata,
  WAREHOUSE_DEPTH,
  WAREHOUSE_WIDTH,
  ZONES,
} from './layoutData';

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
    if (res.animationGroups.length > 0) res.animationGroups[0].start(true);
    else for (const mesh of res.meshes) mesh.freezeWorldMatrix();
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

export async function buildWarehouseWorld(scene: Scene, quality: WarehouseQuality = 'medium') {
  const preset = WAREHOUSE_QUALITY[quality];
  const modelLoads: Promise<TransformNode>[] = [];
  const surfaces = industrialSurfaces(scene, preset.surfaceNormals);
  scene.imageProcessingConfiguration.toneMappingEnabled = true;
  scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  scene.imageProcessingConfiguration.exposure = quality === 'high' ? 1.1 : 1.27;

  const ambient = new HemisphericLight('reflected-warehouse-light', new Vector3(0, 1, 0), scene);
  ambient.intensity = quality === 'high' ? .46 : .84;
  ambient.diffuse = Color3.FromHexString('#e4eded');
  ambient.groundColor = Color3.FromHexString('#60645d');

  if (preset.environmentSize) {
    scene.environmentTexture = new HDRCubeTexture('./assets/textures/warehouse-light.hdr', scene,
      preset.environmentSize, false, true, false, true, undefined, (message) => {
        console.warn('Không tải được ánh sáng môi trường', message);
        scene.environmentTexture = null;
        ambient.intensity = .84;
      });
    scene.environmentIntensity = .62;
  }
  const key = new DirectionalLight('dock-daylight', new Vector3(-.43, -.84, .33), scene);
  key.position.set(25, 23, -3);
  key.intensity = quality === 'high' ? 1.55 : 1.45;
  key.diffuse = Color3.FromHexString('#f3f2dc');
  key.shadowMinZ = 1;
  key.shadowMaxZ = 65;
  const shadows = preset.shadowSize ? new ShadowGenerator(preset.shadowSize, key) : null;
  if (shadows) {
    shadows.usePercentageCloserFiltering = true;
    shadows.bias = .0017;
    shadows.normalBias = .045;
    shadows.darkness = .67;
  }
  // A warm practical light separates the packing bench from cool daylight at the receiving dock.
  const practical = new PointLight('packing-high-bay', new Vector3(10.5, 4.16, 18.7), scene);
  practical.diffuse = Color3.FromHexString('#ffe9bd');
  practical.intensity = 1.18;
  practical.range = 10.5;

  const floor = MeshBuilder.CreateBox('warehouse-concrete-slab', {
    width: WAREHOUSE_WIDTH, depth: WAREHOUSE_DEPTH, height: .16,
  }, scene);
  floor.position.set(WAREHOUSE_WIDTH / 2, -.08, WAREHOUSE_DEPTH / 2);
  floor.material = surfaces.concrete;
  floor.checkCollisions = true;
  floor.isPickable = false;
  floor.receiveShadows = !!shadows;
  floor.freezeWorldMatrix();

  buildWarehouseShell(scene, preset.detailedRoof).forEach(mesh => { mesh.receiveShadows = !!shadows; });
  for (const dock of DOCKS) buildDockTruck(scene, dock);
  const signAt = (id: string, label: string, x: number, y: number, z: number, width = 3.5, accent = '#85b9ae') => {
    const sign = makeSignMesh(scene, id, label, width, .58, '#192d31', accent);
    sign.position.set(x, y, z);
  };
  for (const zone of ZONES) signAt(`zone-${zone.id}`, zone.label, zone.x + zone.w / 2, 3.65, zone.z + .25, 4.6);
  signAt('sign-picking', 'LẤY HÀNG  ·  A01 / B01 / C01', 10.9, 3.62, 10.18, 4.4);
  signAt('sign-staging', 'TẬP KẾT ĐƠN  ·  SO-101 / SO-102', 20.8, 2.45, 20.65, 4.4);
  signAt('sign-staging-101', 'SO-101', 20, 1.14, 19.75, .85);
  signAt('sign-staging-102', 'SO-102', 23.35, 1.14, 20.92, .85);
  signAt('sign-maintenance', 'BẢO TRÌ  ·  KIỂM TRA THIẾT BỊ', 28.1, 2.14, 14.898);
  signAt('sign-pedestrian', 'LỐI ĐI BỘ  ·  QUA VẠCH KẺ', 3, 2.8, 16.33);
  signAt('sign-vehicle', 'LỐI XE NÂNG  ·  NHƯỜNG NGƯỜI ĐI BỘ', 15.2, 3.3, 14.3, 4.3, '#e4b65e');
  signAt('sign-inbound', 'IN-01  ·  CỬA NHẬP', 16, 3.95, .25);
  signAt('sign-outbound', 'OUT-01  ·  CỬA XUẤT', 24, 3.95, 21.75);
  signAt('sign-sort-ok', 'ĐẠT  →  LƯU KHO', 18.35, 1.21, 2.56, 1.12);
  signAt('sign-sort-hold', 'LỖI  →  CÁCH LY', 18.35, 1.21, 3.86, 1.12, '#e4b65e');

  const racks = [
    ['A01', 'NB-01', 4.5], ['B01', 'BT-02', 11], ['C01', 'PN-03', 17.5],
  ] as const;
  const casters = racks.flatMap(([id, sku, x]) => {
    signAt(`sign-${id}`, `KỆ ${id}  ·  ${sku}`, x, 3.04, 8.86, 1.6, '#e4b65e');
    signAt(`sign-rear-${id}`, `KỆ ${id}  ·  ${sku}`, x, 3.04, 10.14, 1.6, '#e4b65e');
    return buildPalletRack(scene, x, 9.5, id, surfaces, {
      interactId: id, interactLabel: `Quét kệ ${id} (${sku})`, interactKind: 'shelf', locationId: id, sku,
    }).casters;
  });
  const stations = buildWorkstations(scene, surfaces);
  const conveyor = buildReceivingConveyor(scene, surfaces);
  casters.push(...stations.casters, ...conveyor.casters);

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
  }, true));

  // Zone B: keep the inspected consignment beside the metred sorting cell.
  modelLoads.push(placeGlb(scene, 'box-large.glb', new Vector3(13.2, 0, 2.45), 0, 1.2, {
    interactId: 'IN-01',
    interactLabel: 'Lô hàng chờ kiểm đếm (IN-01)',
    interactKind: 'station',
    locationId: 'IN-01',
  }, true));

  modelLoads.push(placeGlb(scene, 'npc-worker.glb', new Vector3(19.6, 0, 3.8), -Math.PI / 3, 1.5, {
    interactId: 'worker',
    interactLabel: 'Nhân viên kiểm hàng — Anh Tuấn',
    interactKind: 'npc',
  }, true));

  // Zone D: Quarantine HOLD-01
  modelLoads.push(placeGlb(scene, 'warning-traffic.glb', new Vector3(23.5, 0, 8.5), 0, 1.4));
  modelLoads.push(placeGlb(scene, 'warning-traffic.glb', new Vector3(27.5, 0, 8.5), 0, 1.4));
  modelLoads.push(placeGlb(scene, 'cardboard-closed.glb', new Vector3(25.5, 0, 11), 0.3, 1.6, {
    interactId: 'HOLD-01',
    interactLabel: 'Khu cách ly hàng lỗi (HOLD-01)',
    interactKind: 'station',
    locationId: 'HOLD-01',
  }, true));

  // The packing and dispatch stations are procedural. Keep the licensed container on the apron.
  modelLoads.push(placeGlb(scene, 'shipping-container.glb', new Vector3(27.7, -.72, 26.6), 0, 1.2));

  modelLoads.push(placeGlb(scene, 'npc-driver.glb', new Vector3(23.5, 0, 18.5), Math.PI, 1.5, {
    interactId: 'driver',
    interactLabel: 'Nhân viên giao nhận — Chị Lan',
    interactKind: 'npc',
  }, true));

  buildEquipment(scene, 'forklift', 15, 13, surfaces);
  buildEquipment(scene, 'tug', 19.5, 13, surfaces);

  // Shared materials and original geometry keep the safety zone visually consistent.
  const safetyPaint = industrialMaterial(scene, 'safety-paint', '#dca741', .05, .71);
  const safetyRubber = industrialMaterial(scene, 'safety-rubber', '#26302d', 0, .92);
  for (const x of [23.5, 27.5]) {
    for (const z of [8.5, 12.5]) {
      const post = MeshBuilder.CreateCylinder(`hold-bollard-${x}-${z}`, { diameter: .18, height: .85, tessellation: 8 }, scene);
      post.position.set(x,.425,z); post.material=safetyPaint; post.checkCollisions=true; post.isPickable=false;
      const base = MeshBuilder.CreateCylinder(`hold-base-${x}-${z}`, { diameter: .35, height: .1, tessellation: 8 }, scene);
      base.position.set(x,.05,z); base.material=safetyRubber; base.isPickable=false;
    }
  }
  for (const height of [.48, .80]) {
    const rail = MeshBuilder.CreateBox('hold-guardrail', { width: 4, height: .07, depth: .08 }, scene);
    rail.position.set(25.5, height, 12.5);
    rail.material = safetyPaint;
    rail.isPickable = false;
  }
  const holdRail = MeshBuilder.CreateBox('hold-guardrail-collision', { width: 4.15, height: .84, depth: .16 }, scene);
  holdRail.position.set(25.5, .42, 12.5);
  holdRail.isVisible = false;
  holdRail.checkCollisions = true;
  const safetySign = makeSignMesh(scene,'hold-safety-sign','HÀNG CÁCH LY · KHÔNG XUẤT',3,.6,'#422006','#facc15');
  safetySign.position.set(25.5,1.8,12.5);

  await Promise.all(modelLoads);

  for (const [x, z, w, d] of [[4.8, 2.2, 2.4, 1.5], [6.5, 2.6, .85, .85], [19.6, 3.8, .85, .85],
    [25.5, 11, 1.7, 1.7], [23.5, 18.5, .85, .85], [19.5, 13.9, 1.8, 4.6]]) {
    contactPatch(scene, surfaces.contact, x, z, w, d);
  }
  if (shadows) {
    for (const caster of casters) shadows.addShadowCaster(caster, false);
    const map = shadows.getShadowMap();
    if (map) map.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
  }

  return {
    surfaces,
    conveyor,
    stations,
    dispose() {
      conveyor.dispose();
      stations.dispose();
    },
  };
}
