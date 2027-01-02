# What is level looks straight up. Some of our programs leaned the normals of level plates and roofs towards the sun, by some twenty degrees, so that snow lay there as it was painted. Since then the drawing takes the painter's word for it, and the
# lean had a price that nobody saw: as the game sets a house down by itself its plates were bright, and turned half round, as players and computers do, they were nearly black.
# This sets those normals upright in a finished file, and gives the paint of the same faces the light that they lose by it: python3 tools/models/buildings/upright.py FILE.glb .. ; make.py does it at the end of each building.
# A house of the maps may have pictures that it shares with others: those stay as they are, and its own get the light.
# TURN has how the game sets a house down. What stands on maps, at any angle, gets the mean of all round.
import io, math, os, struct, sys, json
import numpy as np
from PIL import Image, ImageDraw
sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]
import smaller

UP = np.array((0, 1., 0)); LEVEL, LEAST, MOST = .955, 11., 31.          # how far a face may slope and still count as level; between these degrees a normal leans and is no round edge
TURN = {'abbtcmdhq': -135, 'abwarfact': -135, 'nbconyard': -135, 'nbwarfact': -135, 'nbbarracks': -135, 'nbbunker': -135, 'nbnmissle': -135, 'zb': None, 'cb': None, 'cm': None, 'pm': None}; USUAL = -45
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def towards(round_, high): a, h = math.radians(round_), math.radians(high); return np.array((math.cos(a) * math.cos(h), math.sin(h), -math.sin(a) * math.cos(h)))
# A day as most maps have it: the sun low in the east, a weak light from behind and one from the side. East is X, north is -Z
AMBIENT, SUNS, EYE = .20, [(towards(-14, 26), 1.), (towards(217, 5), .25), (towards(149, 19), .12)], towards(-90, 52)

def light(n, bent=None):
    """How bright the drawing makes a surface that looks to n (rust/draw/src/enhance_light.rs, litAt, and enhance_own.rs). bent: where its own picture of normals lets it look"""
    bent = n if bent is None else bent; dot = lambda v, w: np.maximum(v @ w, 0); there = sum(k * dot(bent, w) for w, k in SUNS) * (.8 + .45 * dot(n, SUNS[0][0])) + AMBIENT
    there = there * (.965 + .265 * bent[..., 1]) * (.72 + .36 * dot(bent, EYE)); return np.where(there > .8, .8 + .28 * (1 - np.exp((.8 - np.maximum(there, .8)) / .28)), there)
def turned(v, degrees): a = math.radians(degrees); c, s = math.cos(a), math.sin(a); return np.stack([v[..., 0] * c + v[..., 2] * s, v[..., 1], v[..., 2] * c - v[..., 0] * s], -1)
def angles(name): return next(([w] if w is not None else list(range(0, 360, 30)) for k, w in sorted(TURN.items(), key=lambda q: -len(q[0])) if name.startswith(k)), [USUAL])

def rests(J):
    """For each mesh how its bone has turned it while it stands still"""
    nodes = J['nodes']; out = {}
    def go(i, M):
        o = nodes[i]
        if 'matrix' in o: m = np.array(o['matrix'], float).reshape(4, 4).T[:3, :3]
        else: x, y, z, w = o.get('rotation', (0, 0, 0, 1)); m = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(o.get('scale', (1, 1, 1)))
        if 'mesh' in o: out.setdefault(o['mesh'], M @ m)
        for k in o.get('children', []): go(k, M @ m)
    for s in J['scenes']: [go(i, np.eye(3)) for i in s['nodes']]
    return out

def leaning(glb):
    """(mesh, its part, corners of its faces, which of them lean, where they look, where they should, how its bone is turned) of all that is level and leans"""
    J = glb.J; rest = rests(J); found = []
    for m, mesh in enumerate(J['meshes']):
        for p in mesh['primitives']:
            at = p['attributes']
            if 'shadow' in mesh.get('name', '').lower() or 'NORMAL' not in at or 'TEXCOORD_0' not in at or 'JOINTS_0' in at or 'indices' not in p: continue
            M = rest.get(m, np.eye(3)); P, N, tri = glb.numbers(at['POSITION']) @ M.T, unit(glb.numbers(at['NORMAL']) @ M.T), glb.raw(p['indices'])[:, 0].astype(int).reshape(-1, 3)
            own = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]); area = np.linalg.norm(own, axis=1); own = own / np.maximum(area, 1e-12)[:, None]; n = N[tri]
            off = np.degrees(np.arccos(np.clip((n * own[:, None]).sum(-1), -1, 1))); on = (own[:, 1] > LEVEL) & (area > 1e-9) & (off > LEAST).all(1) & (off < MOST).all(1); lean = n.mean(1) * (1, 0, 1)
            if 'normalTexture' not in J['materials'][p.get('material', 0)] and on.any():          # one lean for all of them: a round edge has another at each corner
                all_ = (lean * area[:, None])[on].sum(0); on &= (np.linalg.norm(n - n.mean(1, keepdims=True), axis=-1).max(1) < .12) & ((unit(lean) @ unit(all_)) > .9)
            if on.any(): found.append((m, p, tri, on, n, np.where(own[:, 1:2] > .9995, UP, own), M, area))
    return found
def level(glb):
    """Twice as much as all that is level"""
    a = 0.
    for m, M in rests(glb.J).items():
        for p in glb.J['meshes'][m]['primitives']:
            if 'indices' in p: P, tri = glb.numbers(p['attributes']['POSITION']) @ M.T, glb.raw(p['indices'])[:, 0].astype(int).reshape(-1, 3); n = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]); a += np.linalg.norm(n, axis=1)[n[:, 1] > LEVEL * np.linalg.norm(n, axis=1)].sum()
    return a
def upright(raw, name, more=None):
    """(the file's bytes, what was done) ; the bytes as they were if nothing leans. more: a further factor for the paint"""
    glb = smaller.Glb(raw); J = glb.J; found = leaning(glb); share = sum(a[on].sum() for *_, on, n, up, M, a in found)
    if not found or share < 200. or share < .05 * level(glb): return raw, None          # some bolts on a tank are no plate
    normal_of = lambda p: J['materials'][p.get('material', 0)].get('normalTexture'); gains, used = {}, []
    for m, p, tri, on, n, up, M, area in found:
        bent = bool(normal_of(p)); was = np.zeros(len(tri)); now = np.zeros(len(tri)); lean = unit(n.mean(1))
        for a in angles(name): was += light(turned(lean, a), turned(up, a) if bent else None); now += light(turned(up, a))
        gain = was / now * (more or 1.); used.append((gain[on], area[on])); material = J['materials'][p.get('material', 0)]; image = J['textures'][material['pbrMetallicRoughness']['baseColorTexture']['index']]; image = image.get('extensions', {}).get('EXT_texture_webp', {}).get('source', image.get('source'))
        if 'uri' not in J['images'][image]: gains.setdefault(image, []).append((glb.numbers(p['attributes']['TEXCOORD_0'])[tri[on]], gain[on]))          # a picture that houses share stays as it is
    # The normals: each corner belongs to the faces that touch there, and those of a level face look up now
    new = {}
    for m, p, tri, on, n, up, M, area in found:
        i = p['attributes']['NORMAL']; q = new.setdefault(i, glb.raw(i).copy()); w = unit(np.repeat(up[on], 3, 0) @ np.linalg.inv(M).T)
        q[tri[on].ravel(), :3] = smaller.normals(w) if q.dtype == 'i1' else w
    # The pictures: what these faces show gets their light, and a few points beside them where nothing else lies
    shown, lost = {}, 0.
    for image, all_ in gains.items():
        with Image.open(io.BytesIO(glb.piece(J['images'][image]['bufferView']))) as f: picture = f.convert('RGBA' if f.mode in ('RGBA', 'LA', 'PA') else 'RGB')
        W, H = picture.size; mask, full = Image.new('F', (W, H), 0.), Image.new('L', (W, H), 0); draw, every = ImageDraw.Draw(mask), ImageDraw.Draw(full); places = lambda uv: [tuple(q) for q in (uv * (W, H) - .5)]
        for mesh in J['meshes']:
            for p in mesh['primitives']:
                t = J['materials'][p['material']].get('pbrMetallicRoughness', {}).get('baseColorTexture') if 'material' in p else None
                if not t or 'TEXCOORD_0' not in p['attributes']: continue
                s = J['textures'][t['index']]; s = s.get('extensions', {}).get('EXT_texture_webp', {}).get('source', s.get('source'))
                if s != image: continue
                uv, tri = glb.numbers(p['attributes']['TEXCOORD_0']), glb.raw(p['indices'])[:, 0].astype(int).reshape(-1, 3); [every.polygon(places(uv[c]), fill=1, outline=1) for c in tri]
        for uv, gain in all_: [draw.polygon(places(c), fill=float(g), outline=float(g)) for c, g in zip(uv, gain)]
        g, full = np.array(mask), np.array(full) > 0; full |= g > 0
        for _ in range(4):
            near, count = np.zeros_like(g), np.zeros_like(g)
            for axis in (0, 1):
                for s in (1, -1): q = np.roll(g, s, axis); near += q; count += q > 0
            edge = ~full & (count > 0); g[edge] = near[edge] / count[edge]; full |= edge
        colour = np.asarray(picture).astype(float); rgb = colour[..., :3] * np.where(g > 0, g, 1)[..., None]; lost += ((rgb.max(-1) > 255) & (g > 0)).sum() / max((g > 0).sum(), 1); over = np.maximum(rgb.max(-1, keepdims=True) / 255, 1); rgb = rgb / over; colour[..., :3] = rgb; out = Image.fromarray(np.rint(colour).astype(np.uint8), picture.mode)
        for quality in range(smaller.QUALITY, 60, -2):          # packed a second time it may come out larger, and no file gets larger by this
            f = io.BytesIO(); out.save(f, 'WEBP', method=6, exact=True, quality=quality, alpha_quality=100)
            if f.tell() <= J['bufferViews'][J['images'][image]['bufferView']]['byteLength']: break
        shown[image] = f.getvalue()
    # What leaned them back for the light is needed no more
    for m in J['materials']: m.pop('normalTexture', None) if any(normal_of(p) is not None and J['materials'][p.get('material', 0)] is m for _, p, *_ in found) else None
    wanted = sorted({q['index'] for m in J['materials'] for q in [m.get('pbrMetallicRoughness', {}).get(k) for k in ('baseColorTexture', 'metallicRoughnessTexture')] + [m.get(k) for k in ('normalTexture', 'occlusionTexture', 'emissiveTexture')] if q})
    for m in J['materials']:
        for q in [m.get('pbrMetallicRoughness', {}).get(k) for k in ('baseColorTexture', 'metallicRoughnessTexture')] + [m.get(k) for k in ('normalTexture', 'occlusionTexture', 'emissiveTexture')]:
            if q: q['index'] = wanted.index(q['index'])
    J['textures'] = [J['textures'][i] for i in wanted]; source = lambda t: t.get('extensions', {}).get('EXT_texture_webp', {}).get('source', t.get('source')); stay = sorted({source(t) for t in J['textures']})
    views = [[glb.piece(i), {k: v[k] for k in ('byteStride', 'target') if k in v}] for i, v in enumerate(J['bufferViews'])]
    for i, q in new.items():
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; d = bytearray(views[a['bufferView']][0]); step = v.get('byteStride') or q.dtype.itemsize * 3; o = a.get('byteOffset', 0)
        np.ndarray(q.shape, q.dtype, d, o, (step, q.dtype.itemsize))[:] = q; views[a['bufferView']][0] = bytes(d)
    for i, b in shown.items(): views[J['images'][i]['bufferView']][0] = b
    for t in J['textures']: s = stay.index(source(t)); t.pop('source', None); t['extensions'] = dict(EXT_texture_webp=dict(source=s))
    J['images'] = [J['images'][i] for i in stay]; done = smaller.smaller(smaller.pack(J, [tuple(v) for v in views])); g, a = np.concatenate([q[0] for q in used]), np.concatenate([q[1] for q in used])
    return done, f'{share / 2:.0f} of level ground set upright, its paint times {(g * a).sum() / a.sum():.2f} ({g.min():.2f} to {g.max():.2f}), {100 * lost / max(len(shown), 1):.1f} % of it as bright as it gets'

def file(path, name=None, more=None):
    raw = open(path, 'rb').read(); new, said = upright(raw, (name or os.path.basename(path)).lower(), more)
    if said:
        with open(path + '.new', 'wb') as f: f.write(new)
        os.replace(path + '.new', path)
    return said and f'{said}; {len(raw)} bytes, now {len(new)}'

if __name__ == '__main__':
    for path in sys.argv[1:]:
        said = file(path)
        if said: print(f'{os.path.basename(path)}: {said}')
