import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Engine } from '@babylonjs/core/Engines/engine';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/loaders/glTF';

interface ManifestEntry {
  id: string;
  name: string;
  category: string;
  author: string;
  license: string;
  runtimeFormat: string;
  runtimePath: string;
  fileSizeBytes: number;
  collisionStrategy: string;
  usage: string;
  status: string;
  validation?: {
    totalTriangles?: number | null;
    totalVertices?: number | null;
    animationCount?: number;
  };
}

interface AssetManifest {
  totalFiles: number;
  totalBytes: number;
  entries: ManifestEntry[];
}

async function main() {
  const canvas = document.getElementById('gallery-canvas') as HTMLCanvasElement;
  const listEl = document.getElementById('asset-list')!;
  const summaryEl = document.getElementById('summary')!;
  const inspectorEl = document.getElementById('inspector')!;

  const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.08, 0.11, 0.18, 1);

  const camera = new ArcRotateCamera('cam', Math.PI / 4, Math.PI / 3, 4, Vector3.Zero(), scene);
  camera.attachControl(canvas, true);
  camera.wheelPrecision = 30;
  camera.minZ = 0.05;

  const hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
  hemi.intensity = 0.9;
  const dir = new DirectionalLight('dir', new Vector3(-1, -2, -1), scene);
  dir.intensity = 0.7;

  const ground = MeshBuilder.CreateGround('grid', { width: 8, height: 8, subdivisions: 8 }, scene);
  const gridMat = new StandardMaterial('gridMat', scene);
  gridMat.diffuseColor = new Color3(0.16, 0.2, 0.28);
  gridMat.wireframe = true;
  ground.material = gridMat;

  let currentMeshes: any[] = [];
  let bboxBox: any = null;

  const resp = await fetch('./assets/manifests/asset-manifest.json');
  const manifest = (await resp.json()) as AssetManifest;
  const models = manifest.entries.filter((e) => e.runtimeFormat === 'glb');

  summaryEl.textContent = `${models.length} models · ${(manifest.totalBytes / 1024).toFixed(0)} KB · CC0`;

  async function showModel(entry: ManifestEntry, btn: HTMLButtonElement) {
    document.querySelectorAll('.asset-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');

    for (const m of currentMeshes) m.dispose();
    currentMeshes = [];
    if (bboxBox) {
      bboxBox.dispose();
      bboxBox = null;
    }

    const result = await SceneLoader.ImportMeshAsync('', './', entry.runtimePath, scene);
    currentMeshes = result.meshes;

    let min = new Vector3(Infinity, Infinity, Infinity);
    let max = new Vector3(-Infinity, -Infinity, -Infinity);
    for (const m of result.meshes) {
      m.computeWorldMatrix(true);
      const bi = m.getBoundingInfo();
      if (bi) {
        min = Vector3.Minimize(min, bi.boundingBox.minimumWorld);
        max = Vector3.Maximize(max, bi.boundingBox.maximumWorld);
      }
    }
    const size = max.subtract(min);
    const center = min.add(max).scale(0.5);
    camera.target = center;
    camera.radius = Math.max(2.2, size.length() * 1.45);

    bboxBox = MeshBuilder.CreateBox('bbox', { width: size.x, height: size.y, depth: size.z }, scene);
    bboxBox.position = center;
    const bMat = new StandardMaterial('bMat', scene);
    bMat.wireframe = true;
    bMat.emissiveColor = new Color3(0.22, 0.74, 0.97);
    bMat.disableLighting = true;
    bboxBox.material = bMat;

    if (result.animationGroups.length > 0) {
      result.animationGroups[0].start(true);
    }

    inspectorEl.innerHTML = `
      <div><strong>${entry.id}</strong> (${entry.name})</div>
      <div>Tác giả: ${entry.author} · ${entry.license}</div>
      <div>Kích thước file: ${(entry.fileSizeBytes / 1024).toFixed(1)} KB</div>
      <div>Triangles: ${entry.validation?.totalTriangles ?? '—'} · Anim: ${result.animationGroups.length}</div>
      <div>BoundingBox (m): ${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)}</div>
      <div>Collision: ${entry.collisionStrategy}</div>
      <div>Vị trí: ${entry.usage}</div>
    `;
  }

  models.forEach((entry, idx) => {
    const btn = document.createElement('button');
    btn.className = 'asset-btn';
    btn.innerHTML = `<div>${entry.id}</div><div class="asset-meta">${entry.category} · ${(entry.fileSizeBytes / 1024).toFixed(1)} KB · ${entry.validation?.totalTriangles ?? '?'} tris</div>`;
    btn.addEventListener('click', () => showModel(entry, btn));
    listEl.appendChild(btn);
    if (idx === 0) void showModel(entry, btn);
  });

  engine.runRenderLoop(() => {
    scene.render();
  });
  window.addEventListener('resize', () => engine.resize());
}

void main();
