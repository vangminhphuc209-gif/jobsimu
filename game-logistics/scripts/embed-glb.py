import json
import struct
import sys
import zipfile

zip_path, glb_entry, out_path = sys.argv[1], sys.argv[2], sys.argv[3]

with zipfile.ZipFile(zip_path) as z:
    glb = z.read(glb_entry)
    magic, version, total_len = struct.unpack_from('<III', glb, 0)
    assert magic == 0x46546C67, 'Not a valid GLB'

    pos = 12
    json_len, json_type = struct.unpack_from('<II', glb, pos)
    assert json_type == 0x4E4F534A
    gltf = json.loads(glb[pos + 8 : pos + 8 + json_len].decode('utf-8'))
    pos += 8 + json_len

    bin_data = bytearray()
    if pos < len(glb):
        bin_len, bin_type = struct.unpack_from('<II', glb, pos)
        assert bin_type == 0x004E4942
        bin_data.extend(glb[pos + 8 : pos + 8 + bin_len])

    base_dir = glb_entry.rsplit('/', 1)[0]
    images = gltf.get('images', [])
    if images:
        buffer_views = gltf.setdefault('bufferViews', [])
        buffers = gltf.setdefault('buffers', [{'byteLength': len(bin_data)}])
        for img in images:
            uri = img.get('uri')
            if uri and not uri.startswith('data:'):
                tex_entry = f'{base_dir}/{uri}'
                tex_bytes = z.read(tex_entry)
                while len(bin_data) % 4 != 0:
                    bin_data.append(0)
                offset = len(bin_data)
                bin_data.extend(tex_bytes)
                bv_idx = len(buffer_views)
                buffer_views.append({
                    'buffer': 0,
                    'byteOffset': offset,
                    'byteLength': len(tex_bytes),
                })
                del img['uri']
                img['bufferView'] = bv_idx
                img['mimeType'] = 'image/png' if uri.lower().endswith('.png') else 'image/jpeg'
        while len(bin_data) % 4 != 0:
            bin_data.append(0)
        buffers[0]['byteLength'] = len(bin_data)

    new_json = json.dumps(gltf, separators=(',', ':')).encode('utf-8')
    while len(new_json) % 4 != 0:
        new_json += b' '

    new_total = 12 + 8 + len(new_json) + (8 + len(bin_data) if bin_data else 0)
    with open(out_path, 'wb') as out:
        out.write(struct.pack('<III', 0x46546C67, 2, new_total))
        out.write(struct.pack('<II', len(new_json), 0x4E4F534A))
        out.write(new_json)
        if bin_data:
            out.write(struct.pack('<II', len(bin_data), 0x004E4942))
            out.write(bin_data)
