# Snow as a closed sheet, and no sand, for houses of the maps. A page of parts takes it with one line: `toolbox.write = weathered(toolbox.write)`.
#
# The drawing takes snow off what looks straight up, in hard flakes (rust/draw/src/enhance_lain.rs), and a third of every flat roof was bare. So here
# all that is level says that it leans by LEAN: then the snow lies closed, and `c.lies` alone tells how thick, 1 all and 0 none. A small picture of
# normals turns it back, so its light stays that of a level roof, whichever way the house stands on its map.
# The same number also holds the desert's sand, which made dark roofs yellow. Sand lies on nothing whose picture has holes: so the material says that it
# has some, and has none. The army's colour has its place in the alpha of a picture, so those parts get a material and a picture of their own.
import io, json, math, struct
import numpy as np

LEAN = math.radians(22.5)                                                  # the drawing gives a house .76 of all snow: of that .97 lies here then and half a hundredth is bare; level .54 and 28 hundredths
POINTS = 256

def leaning(parts):
    """The same parts, all that is level in them leaning to the right side of its picture; and the picture of normals that takes it back"""
    out, turns = {}, np.zeros((POINTS, POINTS, 3)) + (.5, .5, 1)
    for name, (at, normal, uv, tri) in parts.items():
        P, q = at[tri], uv[tri]; a, b = P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]; n = np.cross(a, b); u, v = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]; area = u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]
        level = (n[:, 2] > .985 * np.linalg.norm(n, axis=1)) & (normal[tri][..., 2] > .985).all(1) & (np.abs(area) > 1e-12); normal = np.array(normal, float)
        right = (a * v[:, 1:] - b * u[:, 1:])[level] / area[level][:, None]; right /= np.maximum(np.linalg.norm(right, axis=1), 1e-9)[:, None]
        normal[tri[level].ravel()] = math.cos(LEAN) * np.array([0, 0, 1.]) + math.sin(LEAN) * right.repeat(3, 0)
        for (x0, y0), (x1, y1) in zip(np.floor(q[level].min(1) * POINTS - .4).astype(int).clip(0), np.ceil(q[level].max(1) * POINTS + .4).astype(int)): turns[y0:y1, x0:x1] = .5 - .5 * math.sin(LEAN), .5, .5 + .5 * math.cos(LEAN)
        out[name] = [at, normal, uv, tri]
    return out, turns

def picture(a, lossless):
    from PIL import Image
    f = io.BytesIO(); Image.fromarray(np.rint(np.clip(a, 0, 1) * 255).astype(np.uint8)[::-1]).save(f, 'WEBP', quality=84, method=6, lossless=lossless); return f.getvalue()

def weathered(write):
    """kit.write for houses on which snow lies closed and sand not at all"""
    def written(path, b, made, name, extras):
        lent = [leaning(parts) for parts, _ in made]; write(path, b, [(parts, pictures) for (parts, _), (_, pictures) in zip(lent, made)], name, extras)
        f = open(path, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; top, data = json.loads(f[20:20 + n]), bytearray(f[28 + n:])
        def view(a, lossless=False): q = picture(a, lossless); top['bufferViews'].append(dict(buffer=0, byteOffset=len(data), byteLength=len(q))); data.extend(q + bytes(-len(q) % 4)); return len(top['bufferViews']) - 1
        def give(a, lossless=False): top['images'].append(dict(mimeType='image/webp', bufferView=view(a, lossless))); top['textures'].append(dict(extensions=dict(EXT_texture_webp=dict(source=len(top['images']) - 1)))); return dict(index=len(top['textures']) - 1)
        first = []
        for i, ((parts, turns), (_, (colour, *_))) in enumerate(zip(lent, made)):
            m = top['materials'][i]; own = len(colour) > 2; theirs = [p for p in parts if p.lower() not in ('body', 'shadow') and own and p.upper().startswith('HOUSECOLOR')]; small = (turns != (.5, .5, 1)).any()
            if theirs:                                                   # the same picture half as fine, and only what they have of it
                N = len(colour); half = colour.reshape(N // 2, 2, N // 2, 2, 4).mean((1, 3)); only = np.zeros_like(half) + (.6, .6, .6, 1); m_ = json.loads(json.dumps(m)); m_.pop('emissiveTexture', 0); m_.pop('emissiveFactor', 0)
                for p in theirs:
                    _, _, uv, tri = parts[p]; q = uv[tri] * (N // 2)
                    for (x0, y0), (x1, y1) in zip(np.floor(q.min(1) - 1).astype(int).clip(0), np.ceil(q.max(1) + 1).astype(int)): only[y0:y1, x0:x1] = half[y0:y1, x0:x1]
                m_['pbrMetallicRoughness']['baseColorTexture'] = give(only); first.append((m_, i, theirs))
            if own: top['images'][top['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['extensions']['EXT_texture_webp']['source']] = dict(mimeType='image/webp', bufferView=view(colour[..., :3]))          # what has no colour of an army needs no alpha
            m |= dict(name=m['name'].removesuffix('_army'), alphaMode='MASK', alphaCutoff=.5)
            if small: m['normalTexture'] = give(turns, True); [m_.update(normalTexture=m['normalTexture']) for m_, j, _ in first if j == i]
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
