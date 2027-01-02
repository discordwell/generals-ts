# Snow lies evenly on what is level. The drawing takes some of it off whatever looks straight up, as the wind does, and what is left there are flakes with hard edges: on a house the largest roof of a base looked like paint that peels (rust/draw/src/enhance_lain.rs, `coverAt`).
# So the normals of level fields lean a little, by which the drawing leaves the snow there whole, and a small picture of normals leans them back for the light: nothing looks different, but how much lies where is what the building's own paint says (c.lies), soft as it is painted.
# A building's program says `EVENLY = True` for it (make.py).
import io, json, math, struct
import numpy as np
from PIL import Image
from vehicles.kit import SIZE, draw, unit

LEAN = math.radians(22.)                                                 # from here on the wind takes nothing
LEVEL = .985                                                             # so much does a field look up that counts as level

def lean(made):
    """Leans the normals of all level fields of the building itself towards where its picture goes on to the right. Out, for each page: the picture that leans them back"""
    out = []
    for parts, _ in made:
        at, normal, uv, tri = parts['body']; a, b = at[tri[:, 1]] - at[tri[:, 0]], at[tri[:, 2]] - at[tri[:, 0]]; n = np.cross(a, b); flat = np.abs(n[:, 2]) > LEVEL * np.maximum(np.linalg.norm(n, axis=1), 1e-9); flat &= (normal[tri][..., 2] > LEVEL).all(1)
        q = uv[tri]; u, v, d = q[:, 1, 0] - q[:, 0, 0], q[:, 2, 0] - q[:, 0, 0], a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]; flat &= np.abs(d) > 1e-6; way = np.c_[u * b[:, 1] - v * a[:, 1], v * a[:, 0] - u * b[:, 0], 0 * u] / np.where(flat, d, 1)[:, None]
        use, new = np.unique(tri[flat], return_inverse=True); right = np.zeros((len(use), 3)); np.add.at(right, new.ravel(), np.repeat(way[flat], 3, 0)); leant = unit(unit(right + 1e-12) * math.sin(LEAN) + V_UP * math.cos(LEAN)); tri = tri.copy(); tri[flat] = new.reshape(-1, 3) + len(at)
        at, normal, uv = np.concatenate([at, at[use]]), np.concatenate([normal, leant]), np.concatenate([uv, uv[use]]); use, tri = np.unique(tri, return_inverse=True); parts['body'] = at[use], normal[use], uv[use], tri.reshape(-1, 3)
        # Which points of the picture are on a level field: what lies beside a field counts as it does
        every = [(uv[use][t], f) for t, f in ((parts['body'][3], flat),)] + [(p[2][p[3]], np.zeros(len(p[3]), bool)) for k, p in parts.items() if k != 'body']; which = draw(np.concatenate([np.dstack([q * SIZE, np.ones(q.shape[:2])]) for q, _ in every]), SIZE, SIZE)[0].reshape(SIZE, SIZE); is_flat = np.concatenate([f for _, f in every]); full, mask = which >= 0, np.where(which >= 0, is_flat[which], 0.) * 1.
        for _ in range(4):
            near, count = np.zeros_like(mask), np.zeros_like(mask)
            for axis in (0, 1):
                for s in (1, -1): f = np.roll(full, s, axis); near += np.roll(mask, s, axis) * f; count += f
            on = ~full & (count > 0); mask[on] = near[on] / count[on]; full |= on
        mask = mask.reshape(SIZE // 2, 2, SIZE // 2, 2).mean((1, 3)).round(1)[..., None]; out.append(.5 + .5 * unit(mask * (-math.sin(LEAN), 0, math.cos(LEAN)) + (1 - mask) * (0, 0, 1.)))
    return out
V_UP = np.array((0, 0, 1.))

def add(path, pictures):
    """Puts them into the finished file, one for each page"""
    raw = open(path, 'rb').read(); long = struct.unpack('<I', raw[12:16])[0]; words, data = json.loads(raw[20:20 + long]), bytearray(raw[28 + long:])
    for number, a in enumerate(pictures):
        f = io.BytesIO(); Image.fromarray(np.rint(a * 255).astype(np.uint8)[::-1]).save(f, 'WEBP', lossless=True, quality=100, method=6); q = f.getvalue(); words['bufferViews'].append(dict(buffer=0, byteOffset=len(data), byteLength=len(q))); data += q; data += bytes(-len(data) % 4)
        words['images'].append(dict(mimeType='image/webp', bufferView=len(words['bufferViews']) - 1)); words['textures'].append(dict(extensions=dict(EXT_texture_webp=dict(source=len(words['images']) - 1)))); words['materials'][number]['normalTexture'] = dict(index=len(words['textures']) - 1)
    words['buffers'][0]['byteLength'] = len(data); text = json.dumps(words, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(data) + 28) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(data), b'BIN\0') + bytes(data))
