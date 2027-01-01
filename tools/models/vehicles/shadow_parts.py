# A body that nobody sees and that throws the shadow in place of all that is seen (`shadow` in docs/own-models.md): the vehicle's own faces, a little inside of them, and no two of them nearly in one plane.
#
# The drawing gives a shadow a wall wherever a face in the sun meets one that is not, and leaves the wall out between faces less than a quarter of a degree apart (is_flat in rust/draw/src/shadow.rs). Now and then the sun stands just
# between two such faces. Then that wall is missing, and a dark bar runs over the ground from the aircraft to its shadow. A round body has hundreds of such pairs, and what flies and turns meets the sun with all of them.
#
#   v.cast = {}                                   all of it stands on the bone at the vehicle's foot
#   v.cast = {'WING01': (14.2, 13.5, 3.4)}        but what belongs to this part goes with the bone of that name, which lies there
#   v.cast = {'HOUSECOLOR01': None}               and this part throws none
import json, struct
import numpy as np
from vehicles import kit as base
from vehicles.kit import V, unit

LEAST = np.radians(.4)          # so far apart two faces are, unless they lie in one plane to the last digit


def pairs(tri):
    """Two triangles that meet, one row each: an edge (a, b), the third corner and the number of the one, then those of the other."""
    waiting, out = {}, []
    for a, b, c, t in np.concatenate([np.c_[tri[:, k], tri[:, (k + 1) % 3], tri[:, (k + 2) % 3], np.arange(len(tri))] for k in range(3)]).tolist():
        other = waiting.pop((b, a), None)
        if other is None: waiting[a, b] = c, t
        else: out.append((b, a, *other, c, t))
    return np.array(out, int).reshape(-1, 6)

def slopes(at, tri): q = at.astype(np.float32).astype(float)[tri]; return unit(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]))

def folded_apart(at, tri, rounds=400):
    """These places, some of them moved inwards by a hair, so that no two faces that meet are nearly in one plane."""
    at, rows, chance = at.copy(), pairs(tri), np.random.default_rng(1)
    if np.unique(np.sort(np.concatenate([np.roll(tri, k, 1)[:, :2] for k in range(3)]), axis=1), axis=0, return_counts=True)[1].max() > 2: raise RuntimeError('Its shadow would leak: more than two faces meet at an edge, and the drawing knows three neighbours of a face and no more.')
    for _ in range(rounds):
        n = slopes(at, tri); far = np.linalg.norm(n[rows[:, 3]] - n[rows[:, 5]], axis=1); near, used = np.nonzero((far > 1e-5) & (far < LEAST * .95))[0], set()
        if not len(near): return at
        for a, b, c, t, e, u in rows[chance.permutation(near)]:
            i, other = (c, u) if chance.random() < .5 else (e, t)
            if i in used: continue
            used.add(i); along, to = unit(at[b] - at[a]), at[i] - at[a]; at[i] -= n[other] * (np.linalg.norm(to - along * (to @ along)) * LEAST * chance.uniform(1.05, 1.6) + to @ n[other])
    raise RuntimeError('Its shadow would leak: faces that are nearly in one plane are left.')

def body_of(parts, inside=.1, small=4.):
    """(places, normals, triangles) of the shadow that these parts throw: all but pieces smaller than `small`, `inside` of what is seen."""
    places, normals, faces = [], [], []
    for at, _, _, tri in parts:
        at, same = np.unique(at.astype(np.float32).astype(float), axis=0, return_inverse=True); tri = same.ravel()[tri]; tri = tri[(tri != np.roll(tri, 1, 1)).all(1)]; piece = np.arange(len(at))
        while True:                                                     # what hangs together gets one number
            least = piece[tri].min(1); new = piece.copy()
            for k in range(3): np.minimum.at(new, tri[:, k], least)
            if (new == piece).all(): break
            piece = new
        low, high = np.full((len(at), 3), np.inf), np.full((len(at), 3), -np.inf); np.minimum.at(low, piece, at); np.maximum.at(high, piece, at); tri = tri[np.linalg.norm(high - low, axis=1)[piece[tri[:, 0]]] > small]
        used, tri = np.unique(tri, return_inverse=True); tri, at = tri.reshape(-1, 3), at[used]; area = np.cross(at[tri[:, 1]] - at[tri[:, 0]], at[tri[:, 2]] - at[tri[:, 0]]); n = np.zeros_like(at)
        for k in range(3): np.add.at(n, tri[:, k], area)
        faces.append(tri + sum(map(len, places))); places.append(folded_apart(at - unit(n) * inside, tri)); normals.append(unit(n))
    return np.concatenate(places), np.concatenate(normals), np.concatenate(faces)

def add_to(path, parts, bones):
    """Writes it into the file behind what is there: one mesh for each bone."""
    data = open(path, 'rb').read(); long = struct.unpack('<I', data[12:16])[0]; J, out = json.loads(data[20:20 + long]), bytearray(data[28 + long:]); nodes, scene = J['nodes'], J['scenes'][0]['nodes']; lay = lambda P: np.c_[P[:, 0], P[:, 2], -P[:, 1]]; J['materials'].append(dict(name='shadow'))
    def store(a, kind, dtype, **k): a = np.ascontiguousarray(a, dtype); J['bufferViews'].append(dict(buffer=0, byteOffset=len(out), byteLength=a.nbytes)); out.extend(a.tobytes()); out.extend(bytes(-len(out) % 4)); J['accessors'].append(dict(bufferView=len(J['bufferViews']) - 1, componentType={'<f4': 5126, '<u2': 5123}[dtype], count=len(a), type=kind, **k)); return len(J['accessors']) - 1
    count = 0
    for i, (bone, where) in enumerate([(None, (0, 0, 0)), *((k, p) for k, p in bones.items() if p)]):
        mine = [q for part, q in parts.items() if (part == bone if bone else part not in bones)]
        if not mine: continue
        at, normal, tri = body_of(mine); P = (lay(at) - (o := lay(V(*where)[None]))).astype('<f4'); place = store(P, 'VEC3', '<f4', min=P.min(0).tolist(), max=P.max(0).tolist()); name = f'shadow.{i:03}'; count += len(tri)
        J['meshes'].append(dict(name=name, primitives=[dict(attributes=dict(POSITION=place, NORMAL=store(lay(normal), 'VEC3', '<f4')), indices=store(tri.ravel(), 'SCALAR', '<u2'), material=len(J['materials']) - 1)])); nodes.append(dict(name=name, mesh=len(J['meshes']) - 1))
        if bone: nodes.append(dict(name=bone, translation=o[0].tolist(), children=[len(nodes) - 1])); J.setdefault('skins', []).append(dict(joints=[len(nodes) - 1]))
        scene.append(len(nodes) - 1)
    J['buffers'][0]['byteLength'] = len(out); text = json.dumps(J, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(out) + 28) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))
    print('shadow', count, 'triangles')


class Parts(dict):
    cast = None
meshes_, write_ = base.meshes, base.write
def meshes(v): out = Parts(meshes_(v)); out.cast = getattr(v, 'cast', None); return out
def write(path, parts, *more):
    write_(path, parts, *more)
    if parts.cast is not None: add_to(path, parts, parts.cast)
base.meshes, base.write = meshes, write          # make.py looks them up there
