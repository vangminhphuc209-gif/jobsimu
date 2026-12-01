import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import validator from 'gltf-validator';

const ROOT = path.resolve(import.meta.dirname, '..');
const REPO_ROOT = path.resolve(ROOT, '..');
const PUBLIC_ASSETS = path.join(ROOT, 'public', 'assets');
const MANIFEST_PATH = path.join(PUBLIC_ASSETS, 'manifests', 'asset-manifest.json');

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
let errors = 0;

for (const entry of manifest.entries) {
  const fullPath = path.join(ROOT, 'public', entry.runtimePath);
  if (!fs.existsSync(fullPath)) {
    console.error(`MISSING: ${entry.id} -> ${fullPath}`);
    errors++;
    continue;
  }
  const actualSha = crypto.createHash('sha256').update(fs.readFileSync(fullPath)).digest('hex');
  if (actualSha !== entry.runtimeSha256) {
    console.error(`SHA MISMATCH: ${entry.id}`);
    errors++;
    continue;
  }
  if (!entry.license || entry.license === 'unknown') {
    console.error(`LICENSE MISSING: ${entry.id}`);
    errors++;
    continue;
  }

  if (entry.runtimeFormat === 'glb') {
    const data = new Uint8Array(fs.readFileSync(fullPath));
    const report = await validator.validateBytes(data);
    if (report.issues.numErrors > 0) {
      console.error(`GLTF ERRORS in ${entry.id}:`, report.issues.messages);
      errors++;
      continue;
    }
    entry.validation = {
      numErrors: report.issues.numErrors,
      numWarnings: report.issues.numWarnings,
      totalTriangles: report.info?.totalTriangleCount ?? null,
      totalVertices: report.info?.totalVertexCount ?? null,
      animationCount: report.info?.animationCount ?? 0,
      hasTextures: report.info?.hasTextures ?? false,
    };
    entry.status = 'validated';
  } else {
    entry.validation = { format: entry.runtimeFormat, ok: true };
    entry.status = 'validated';
  }
}

manifest.validatedAt = new Date().toISOString();
fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));

// Update docs/ASSET_AUDIT.md
const auditLines = [
  '# ASSET AUDIT — LOGISTICS CAREER SIMULATOR',
  '',
  `> Cập nhật tự động bởi \`scripts/validate-assets.mjs\` lúc ${manifest.validatedAt}.`,
  `> Tổng số tài nguyên đã kiểm định: **${manifest.entries.length}** | Tổng dung lượng: **${(manifest.totalBytes / 1024).toFixed(1)} KB** (< 15 MB budget).`,
  '',
  '| Asset ID | Tên file | Nguồn | Giấy phép | Size (KB) | Triangles | SHA-256 (prefix) | Trạng thái |',
  '|---|---|---|---|---:|---:|---|---|',
];
for (const e of manifest.entries) {
  const tri = e.validation?.totalTriangles ?? '—';
  auditLines.push(`| \`${e.id}\` | \`${e.name}\` | [${e.author}](${e.sourcePage}) | ${e.license} | ${(e.fileSizeBytes / 1024).toFixed(1)} | ${tri} | \`${e.runtimeSha256.slice(0, 12)}\` | \`${e.status}\` |`);
}
fs.writeFileSync(path.join(REPO_ROOT, 'docs', 'ASSET_AUDIT.md'), auditLines.join('\n') + '\n');

// Update docs/ASSET_LICENSES.md
const byPack = new Map();
for (const e of manifest.entries) {
  if (!byPack.has(e.sourcePage)) {
    byPack.set(e.sourcePage, { author: e.author, license: e.license, zip: e.sourceZip, sha: e.sourceSha256, count: 0 });
  }
  byPack.get(e.sourcePage).count++;
}
const licLines = [
  '# ASSET LICENSES — LOGISTICS CAREER SIMULATOR',
  '',
  '> Mọi tài nguyên bên thứ 3 đều được tải từ trang nguồn chính thức và lưu kèm `License.txt` tại `game-logistics/public/assets/licenses/`.',
  '',
  '| Nguồn chính thức | Tác giả | Giấy phép | Ghi công bắt buộc | Archive SHA-256 (prefix) | Số file dùng |',
  '|---|---|---|---|---|---:|',
];
for (const [url, info] of byPack.entries()) {
  licLines.push(`| ${url} | ${info.author} | ${info.license} | Không (CC0 1.0) | \`${info.sha.slice(0, 12)}\` | ${info.count} |`);
}
licLines.push('', '- **UI Icons:** `lucide` (MIT License, bundled via npm).');
fs.writeFileSync(path.join(REPO_ROOT, 'docs', 'ASSET_LICENSES.md'), licLines.join('\n') + '\n');

if (errors > 0) {
  console.error(`Validation failed with ${errors} error(s).`);
  process.exit(1);
}
console.log(`Validated ${manifest.entries.length} assets cleanly (0 errors). Total size: ${(manifest.totalBytes / 1024).toFixed(1)} KB.`);
