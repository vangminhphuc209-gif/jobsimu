"""Generate original, tileable warehouse media. Requires Pillow and ffmpeg."""
import hashlib
import json
import math
import random
import subprocess
import wave
from array import array
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw

ASSETS = Path(__file__).resolve().parents[1] / 'public/assets'
TEXTURES = ASSETS / 'textures'
TEXTURES.mkdir(exist_ok=True)

n = 256
for name, rgb, seed in [
    ('concrete', (155, 153, 145), 17),
    ('wood', (162, 125, 80), 31),
    ('kraft', (184, 145, 101), 53),
    ('steel', (182, 189, 189), 71),
]:
    rng = random.Random(seed)
    height = []
    color = []
    for y in range(n):
        for x in range(n):
            u, v = math.tau * x / n, math.tau * y / n
            grain = rng.gauss(0, 1)
            if name == 'wood':
                relief = 7 * math.sin(18 * v + .8 * math.sin(u)) + 3 * math.sin(39 * v + math.sin(2 * u)) + grain
            elif name == 'concrete':
                relief = 2 * math.sin(3 * u + v) + 3 * math.cos(3 * v - 2 * u) + 3 * grain - (7 if grain < -1.8 else 0)
            elif name == 'steel':
                relief = 1.2 * math.sin(83 * v) + .65 * grain
            else:
                relief = 1.6 * grain + .85 * math.sin(48 * v)
            height.append(relief)
            color.append(tuple(max(0, min(255, round(channel + relief))) for channel in rgb))
    diffuse = Image.new('RGB', (n, n))
    diffuse.putdata(color)
    diffuse.save(TEXTURES / f'{name}-base.webp', quality=85)
    normal = Image.new('RGB', (n, n))
    normals = []
    for y in range(n):
        for x in range(n):
            dx = (height[y * n + (x - 1) % n] - height[y * n + (x + 1) % n]) * .022
            dy = (height[((y + 1) % n) * n + x] - height[((y - 1) % n) * n + x]) * .022
            scale = math.sqrt(dx * dx + dy * dy + 1)
            normals.append(tuple(round(127.5 + 127.5 * component / scale) for component in (dx, dy, 1)))
    normal.putdata(normals)
    normal.save(TEXTURES / f'{name}-normal.webp', quality=88, method=6)

contact = Image.new('RGBA', (64, 64))
contact.putdata([(26, 28, 24, round(108 * max(0, 1 - math.hypot((x - 31.5) / 31.5, (y - 31.5) / 31.5)) ** 1.45))
                 for y in range(64) for x in range(64)])
contact.save(TEXTURES / 'contact.png', optimize=True)

label = Image.new('RGB', (128, 64), '#e5e0cb')
draw = ImageDraw.Draw(label)
draw.text((9, 5), 'JOBSIMU  LOGISTICS', fill='#182225')
rng = random.Random(96)
x = 10
while x < 117:
    width = rng.choice([1, 1, 2, 3])
    draw.rectangle((x, 20, x + width - 1, 47), fill='#182225')
    x += width + rng.choice([1, 2, 3])
draw.text((10, 49), 'DC-01 / SIM', fill='#182225')
label.save(TEXTURES / 'carton-label.png', optimize=True)

# RGBE environment with cool clerestories, warm ceiling strips and a dark lower hemisphere.
w, h = 128, 64
with (TEXTURES / 'warehouse-light.hdr').open('wb') as out:
    out.write(f'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y {h} +X {w}\n'.encode())
    for y in range(h):
        theta = math.pi * (y + .5) / h
        row = []
        for x in range(w):
            phi = math.tau * x / w
            sky = max(0, math.cos(theta))
            strip = 3.0 if y in range(13, 16) and x % 32 in range(4, 26) else 0
            window = 1.5 * max(0, math.cos(phi - 1.2)) ** 18 * math.exp(-((y - 25) / 3) ** 2)
            base = .10 + .24 * sky
            channels = (base + strip + window * .76, base + strip * .91 + window * .87, base + strip * .74 + window)
            mantissa, exponent = math.frexp(max(channels))
            row.append([int(val * mantissa * 256 / max(channels)) for val in channels] + [exponent + 128])
        out.write(bytes([2, 2, 0, w]))
        for channel in zip(*row):
            out.write(bytes([127, *channel[:127], 1, channel[127]]))

def normalize_ogg_serial(audio_path):
    # FFmpeg picks a fresh stream serial for each mux. Canonicalize it and the page CRC.
    ogg = bytearray(audio_path.read_bytes())
    start = 0
    while start < len(ogg):
        assert ogg[start:start + 4] == b'OggS'
        table_end = start + 27 + ogg[start + 26]
        end = table_end + sum(ogg[start + 27:table_end])
        ogg[start + 14:start + 18] = (1).to_bytes(4, 'little')
        ogg[start + 22:start + 26] = bytes(4)
        crc = 0
        for value in ogg[start:end]:
            crc ^= value << 24
            for _ in range(8):
                top_bit = crc >> 31
                crc = ((crc << 1) & 0xffffffff) ^ (0x04c11db7 if top_bit else 0)
        ogg[start + 22:start + 26] = crc.to_bytes(4, 'little')
        start = end
    audio_path.write_bytes(ogg)


# Periodic tones and filtered noise, synthesized locally and encoded as short mono loops.
for name, duration, harmonics, air in [
    ('warehouse-ambience', 4, [(30, .10), (60, .06), (121, .018)], .14),
    ('forklift-motor', 2, [(64, .20), (128, .10), (192, .05), (364, .035)], .08),
    ('roller-motor', 2, [(88, .12), (176, .07), (264, .055), (33, .07)], .16),
]:
    rate = 22050
    rng = random.Random(73)
    filtered = 0
    samples = array('h')
    for i in range(rate * duration):
        seconds = i / rate
        filtered = .94 * filtered + .06 * rng.uniform(-1, 1)
        edge = min(1, i / 300, (rate * duration - 1 - i) / 300)
        tone = sum(level * math.sin(math.tau * frequency * seconds) for frequency, level in harmonics)
        samples.append(round(32760 * edge * (tone + air * filtered)))
    buffer = BytesIO()
    with wave.open(buffer, 'wb') as wav:
        wav.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
        wav.writeframes(samples.tobytes())
    audio_path = ASSETS / 'audio' / f'{name}.ogg'
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-fflags', '+bitexact', '-f', 'wav', '-i', 'pipe:0',
                    '-map_metadata', '-1', '-flags:a', '+bitexact', '-codec:a', 'libvorbis', '-q:a', '3',
                    str(audio_path)], input=buffer.getvalue(), check=True)
    normalize_ogg_serial(audio_path)


media = [*(TEXTURES / f'{surface}-{layer}.webp' for surface in ('concrete', 'wood', 'kraft', 'steel')
           for layer in ('base', 'normal')), *(TEXTURES / name for name in ('contact.png', 'carton-label.png', 'warehouse-light.hdr')), *(ASSETS / 'audio' / f'{name}.ogg' for name in
                           ['warehouse-ambience', 'forklift-motor', 'roller-motor'])]
manifest = {
    'author': 'JobSimu',
    'license': 'LicenseRef-JobSimu-Original',
    'licenseNote': 'Original project media. Distribution follows the JobSimu project terms.',
    'source': 'game-logistics/scripts/generate-industrial-media.py',
    'entries': [],
}
for path in sorted(media):
    data = path.read_bytes()
    suffix = path.suffix[1:]
    asset = {
        'runtimePath': path.relative_to(ASSETS.parent).as_posix(),
        'fileSizeBytes': len(data),
        'runtimeSha256': hashlib.sha256(data).hexdigest(),
        'format': suffix,
        'optimization': {
            'webp': '256px tileable WebP with mipmaps at runtime',
            'png': 'Optimized PNG shared across station meshes',
            'hdr': '128×64 RGBE environment, loaded only on High',
            'ogg': '22.05 kHz mono Vorbis, loaded on interaction',
        }[suffix],
    }
    manifest['entries'].append(asset)
manifest['totalBytes'] = sum(asset['fileSizeBytes'] for asset in manifest['entries'])
(ASSETS / 'manifests/industrial-media.json').write_text(
    json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
