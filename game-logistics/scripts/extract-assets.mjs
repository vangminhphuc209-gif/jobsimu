import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const CACHE_DIR = '/tmp/jobsimu-asset-cache';
const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC_ASSETS = path.join(ROOT, 'public', 'assets');
const MODELS_DIR = path.join(PUBLIC_ASSETS, 'models');
const AUDIO_DIR = path.join(PUBLIC_ASSETS, 'audio');
const LICENSES_DIR = path.join(PUBLIC_ASSETS, 'licenses');
const MANIFEST_DIR = path.join(PUBLIC_ASSETS, 'manifests');

for (const dir of [MODELS_DIR, AUDIO_DIR, LICENSES_DIR, MANIFEST_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const PACKS = {
  'kenney-factory-kit': {
    zip: 'kenney-factory-kit.zip',
    sourcePage: 'https://kenney.nl/assets/factory-kit',
    author: 'Kenney',
    license: 'CC0-1.0',
  },
  'kenney-city-kit-industrial': {
    zip: 'kenney-city-kit-industrial.zip',
    sourcePage: 'https://kenney.nl/assets/city-kit-industrial',
    author: 'Kenney',
    license: 'CC0-1.0',
  },
  'kenney-furniture-kit': {
    zip: 'kenney-furniture-kit.zip',
    sourcePage: 'https://kenney.nl/assets/furniture-kit',
    author: 'Kenney',
    license: 'CC0-1.0',
  },
  'kenney-car-kit': {
    zip: 'kenney-car-kit.zip',
    sourcePage: 'https://kenney.nl/assets/car-kit',
    author: 'Kenney',
    license: 'CC0-1.0',
  },
  'kenney-mini-characters': {
    zip: 'kenney-mini-characters.zip',
    sourcePage: 'https://kenney.nl/assets/mini-characters',
    author: 'Kenney',
    license: 'CC0-1.0',
  },
  'kenney-interface-sounds': {
    zip: 'kenney-interface-sounds.zip',
    sourcePage: 'https://kenney.nl/assets/interface-sounds',
    author: 'Kenney',
    license: 'CC0-1.0',
  },
};

const CURATED_ASSETS = [
  // Warehouse & Factory
  { id: 'conveyor.long', pack: 'kenney-factory-kit', zipPath: 'Models/GLB format/conveyor-long.glb', target: 'models/conveyor-long.glb', category: 'warehouse', usage: 'Vùng E - Băng chuyền đóng gói', collision: 'box' },
  { id: 'conveyor.stripe', pack: 'kenney-factory-kit', zipPath: 'Models/GLB format/conveyor-stripe.glb', target: 'models/conveyor-stripe.glb', category: 'warehouse', usage: 'Vùng B - Băng chuyền kiểm hàng', collision: 'box' },
  { id: 'scanner.high', pack: 'kenney-factory-kit', zipPath: 'Models/GLB format/scanner-high.glb', target: 'models/scanner-high.glb', category: 'warehouse', usage: 'Vùng B/E - Trạm quét mã', collision: 'box' },
  { id: 'screen.wide', pack: 'kenney-factory-kit', zipPath: 'Models/GLB format/screen-wide.glb', target: 'models/screen-wide.glb', category: 'warehouse', usage: 'Vùng A/E - Màn hình hiển thị trạng thái', collision: 'none' },
  { id: 'door.wide.open', pack: 'kenney-factory-kit', zipPath: 'Models/GLB format/door-wide-open.glb', target: 'models/door-wide-open.glb', category: 'environment', usage: 'Vùng B/F - Cửa nhập/xuất hàng', collision: 'none' },
  { id: 'warning.traffic', pack: 'kenney-factory-kit', zipPath: 'Models/GLB format/warning-traffic.glb', target: 'models/warning-traffic.glb', category: 'environment', usage: 'Vùng D - Cọc cảnh báo khu cách ly', collision: 'box' },
  { id: 'box.large', pack: 'kenney-factory-kit', zipPath: 'Models/GLB format/box-large.glb', target: 'models/box-large.glb', category: 'warehouse', usage: 'Thùng hàng lớn', collision: 'box' },
  { id: 'box.small', pack: 'kenney-factory-kit', zipPath: 'Models/GLB format/box-small.glb', target: 'models/box-small.glb', category: 'warehouse', usage: 'Thùng hàng nhỏ', collision: 'box' },

  // Furniture & Office
  { id: 'office.desk', pack: 'kenney-furniture-kit', zipPath: 'Models/GLTF format/desk.glb', target: 'models/desk.glb', category: 'office', usage: 'Vùng A/B/E - Bàn làm việc & bàn kiểm', collision: 'box' },
  { id: 'office.chair', pack: 'kenney-furniture-kit', zipPath: 'Models/GLTF format/chairDesk.glb', target: 'models/chair-desk.glb', category: 'office', usage: 'Vùng A - Ghế văn phòng', collision: 'box' },
  { id: 'office.screen', pack: 'kenney-furniture-kit', zipPath: 'Models/GLTF format/computerScreen.glb', target: 'models/computer-screen.glb', category: 'office', usage: 'Vùng A - Máy tính WMS', collision: 'none' },
  { id: 'office.keyboard', pack: 'kenney-furniture-kit', zipPath: 'Models/GLTF format/computerKeyboard.glb', target: 'models/computer-keyboard.glb', category: 'office', usage: 'Vùng A - Bàn phím WMS', collision: 'none' },
  { id: 'cardboard.closed', pack: 'kenney-furniture-kit', zipPath: 'Models/GLTF format/cardboardBoxClosed.glb', target: 'models/cardboard-closed.glb', category: 'warehouse', usage: 'Thùng carton đóng kín', collision: 'box' },
  { id: 'cardboard.open', pack: 'kenney-furniture-kit', zipPath: 'Models/GLTF format/cardboardBoxOpen.glb', target: 'models/cardboard-open.glb', category: 'warehouse', usage: 'Thùng carton đang kiểm/đóng gói', collision: 'box' },

  // Industrial Exterior & Transport
  { id: 'shipping.container', pack: 'kenney-city-kit-industrial', zipPath: 'Models/GLB format/shipping-container-a.glb', target: 'models/shipping-container.glb', category: 'environment', usage: 'Vùng F - Container ngoài sân xuất', collision: 'box' },
  { id: 'vehicle.delivery', pack: 'kenney-car-kit', zipPath: 'Models/GLB format/delivery.glb', target: 'models/delivery-truck.glb', category: 'transportation', usage: 'Vùng F - Xe tải giao hàng OUT-01', collision: 'box' },
  { id: 'vehicle.van', pack: 'kenney-car-kit', zipPath: 'Models/GLB format/van.glb', target: 'models/delivery-van.glb', category: 'transportation', usage: 'Vùng B - Xe giao hàng nhập IN-01', collision: 'box' },

  // Characters
  { id: 'npc.supervisor', pack: 'kenney-mini-characters', zipPath: 'Models/GLB format/character-male-c.glb', target: 'models/npc-supervisor.glb', category: 'characters', usage: 'Vùng A - Quản lý kho (Chú Hùng)', collision: 'capsule' },
  { id: 'npc.worker', pack: 'kenney-mini-characters', zipPath: 'Models/GLB format/character-worker.glb', target: 'models/npc-worker.glb', category: 'characters', usage: 'Vùng B/C - Nhân viên vận hành', collision: 'capsule' },
  { id: 'npc.driver', pack: 'kenney-mini-characters', zipPath: 'Models/GLB format/character-female-b.glb', target: 'models/npc-driver.glb', category: 'characters', usage: 'Vùng F - Nhân viên giao nhận', collision: 'capsule' },

  // Audio
  { id: 'audio.scan', pack: 'kenney-interface-sounds', zipPath: 'Audio/confirmation_001.ogg', target: 'audio/scan-ok.ogg', category: 'audio', usage: 'Âm thanh quét mã thành công', collision: 'none' },
  { id: 'audio.error', pack: 'kenney-interface-sounds', zipPath: 'Audio/error_001.ogg', target: 'audio/scan-error.ogg', category: 'audio', usage: 'Âm thanh cảnh báo sai mã / lỗi', collision: 'none' },
  { id: 'audio.click', pack: 'kenney-interface-sounds', zipPath: 'Audio/click_001.ogg', target: 'audio/ui-click.ogg', category: 'audio', usage: 'Âm thanh tương tác UI/WMS', collision: 'none' },
  { id: 'audio.complete', pack: 'kenney-interface-sounds', zipPath: 'Audio/confirmation_004.ogg', target: 'audio/task-complete.ogg', category: 'audio', usage: 'Âm thanh hoàn thành nhiệm vụ', collision: 'none' },
];

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function extractZipEntry(zipFile, entryPath, outPath) {
  if (entryPath.includes('..') || path.isAbsolute(entryPath)) {
    throw new Error(`Unsafe zip entry path: ${entryPath}`);
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  if (entryPath.toLowerCase().endsWith('.glb')) {
    execFileSync('python3', [path.join(import.meta.dirname, 'embed-glb.py'), zipFile, entryPath, outPath], {
      stdio: 'inherit',
    });
    return;
  }
  execFileSync('python3', [
    '-c',
    'import zipfile, sys; z=zipfile.ZipFile(sys.argv[1]); data=z.read(sys.argv[2]); open(sys.argv[3], "wb").write(data)',
    zipFile,
    entryPath,
    outPath,
  ], { stdio: 'inherit' });
}

const packSha = {};
for (const [packId, info] of Object.entries(PACKS)) {
  const zipFile = path.join(CACHE_DIR, info.zip);
  if (!fs.existsSync(zipFile)) {
    throw new Error(`Missing cached zip: ${zipFile}`);
  }
  packSha[packId] = sha256File(zipFile);
  const entriesList = execFileSync('unzip', ['-Z1', zipFile], { encoding: 'utf8' }).split('\n');
  const licenseEntry = entriesList.find((e) => e.toLowerCase().endsWith('license.txt'));
  const licenseOut = path.join(LICENSES_DIR, `${packId}-License.txt`);
  if (licenseEntry) {
    extractZipEntry(zipFile, licenseEntry, licenseOut);
  } else {
    fs.writeFileSync(licenseOut, `${packId} — Author: ${info.author}\nSource: ${info.sourcePage}\nLicense: ${info.license} (https://creativecommons.org/publicdomain/zero/1.0/)\n`);
  }
}

const entries = [];
for (const item of CURATED_ASSETS) {
  const pack = PACKS[item.pack];
  const zipFile = path.join(CACHE_DIR, pack.zip);
  const outPath = path.join(PUBLIC_ASSETS, item.target);
  extractZipEntry(zipFile, item.zipPath, outPath);
  const stat = fs.statSync(outPath);
  const runtimeSha256 = sha256File(outPath);
  entries.push({
    id: item.id,
    name: path.basename(item.target),
    category: item.category,
    author: pack.author,
    sourcePage: pack.sourcePage,
    license: pack.license,
    attributionRequired: false,
    originalFormat: path.extname(item.zipPath).slice(1).toLowerCase(),
    runtimeFormat: path.extname(item.target).slice(1).toLowerCase(),
    sourceZip: pack.zip,
    sourceSha256: packSha[item.pack],
    runtimePath: `assets/${item.target}`,
    runtimeSha256,
    fileSizeBytes: stat.size,
    collisionStrategy: item.collision,
    usage: item.usage,
    status: 'extracted',
  });
}

const manifest = {
  version: '1.0.0',
  generatedAt: new Date().toISOString(),
  totalFiles: entries.length,
  totalBytes: entries.reduce((sum, e) => sum + e.fileSizeBytes, 0),
  entries,
};

fs.writeFileSync(path.join(MANIFEST_DIR, 'asset-manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`Extracted ${entries.length} assets (${(manifest.totalBytes / 1024).toFixed(1)} KB total).`);
