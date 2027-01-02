# No sand on houses of the maps, and snow where their paint says. A page of parts takes it with one line: `toolbox.write = weathered(toolbox.write)`.
#
# The red of the second picture says where snow lies (`lying` of the toolbox, c.lies): closed above .5, none at .1, grey between (`thin` in industry_parts.py).
# The same number also holds the desert's sand, which made dark roofs yellow. Sand lies on nothing whose picture has holes: so the material says that it
# has some, and has none. The army's colour has its place in the alpha of a picture, so those parts get a material and a picture of their own.
import io, json, struct
import numpy as np

def picture(a):
    from PIL import Image
    f = io.BytesIO(); Image.fromarray(np.rint(np.clip(a, 0, 1) * 255).astype(np.uint8)[::-1]).save(f, 'WEBP', quality=84, method=6); return f.getvalue()

def weathered(write):
    """kit.write for houses on which no sand lies"""
    def written(path, b, made, name, extras):
        write(path, b, made, name, extras)
        f = open(path, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; top, data = json.loads(f[20:20 + n]), bytearray(f[28 + n:])
        def view(a): q = picture(a); top['bufferViews'].append(dict(buffer=0, byteOffset=len(data), byteLength=len(q))); data.extend(q + bytes(-len(q) % 4)); return len(top['bufferViews']) - 1
        def give(a): top['images'].append(dict(mimeType='image/webp', bufferView=view(a))); top['textures'].append(dict(extensions=dict(EXT_texture_webp=dict(source=len(top['images']) - 1)))); return dict(index=len(top['textures']) - 1)
        first = []
        for i, (parts, (colour, *_)) in enumerate(made):
            m = top['materials'][i]; own = len(colour) > 2; theirs = [p for p in parts if p.lower() not in ('body', 'shadow') and own and p.upper().startswith('HOUSECOLOR')]
            if theirs:                                                   # the same picture half as fine, and only what they have of it
                N = len(colour); half = colour.reshape(N // 2, 2, N // 2, 2, 4).mean((1, 3)); only = np.zeros_like(half) + (.6, .6, .6, 1); m_ = json.loads(json.dumps(m)); m_.pop('emissiveTexture', 0); m_.pop('emissiveFactor', 0)
                for p in theirs:
                    _, _, uv, tri = parts[p]; q = uv[tri] * (N // 2)
                    for (x0, y0), (x1, y1) in zip(np.floor(q.min(1) - 1).astype(int).clip(0), np.ceil(q.max(1) + 1).astype(int)): only[y0:y1, x0:x1] = half[y0:y1, x0:x1]
                m_['pbrMetallicRoughness']['baseColorTexture'] = give(only); first.append((m_, i, theirs))
            if own: top['images'][top['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['extensions']['EXT_texture_webp']['source']] = dict(mimeType='image/webp', bufferView=view(colour[..., :3]))          # what has no colour of an army needs no alpha
            m |= dict(name=m['name'].removesuffix('_army'), alphaMode='MASK', alphaCutoff=.5)
        for k, (m_, i, theirs) in enumerate(first):
            top['materials'].insert(k, m_)
            for mesh in top['meshes']:
                p = mesh['primitives'][0]; p['material'] = k if p['material'] == i + k and mesh['name'] in theirs else p['material'] + (p['material'] >= k)
        views, new, number = [], bytearray(), {}                         # without what nothing needs any more
        for k in sorted({q['bufferView'] for q in (*top['accessors'], *top['images'])}): v = top['bufferViews'][k]; q = data[v['byteOffset']:v['byteOffset'] + v['byteLength']]; number[k] = len(views); views.append(v | dict(byteOffset=len(new))); new += q + bytes(-len(q) % 4)
        for q in (*top['accessors'], *top['images']): q['bufferView'] = number[q['bufferView']]
        top['bufferViews'], top['buffers'] = views, [dict(byteLength=len(new))]; text = json.dumps(top, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
        open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(new)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(new), b'BIN\0') + new)
    return written
