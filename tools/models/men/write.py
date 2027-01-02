# write.py: all movements into one file, models/men.glb: the skeleton, and each movement as an animation of glTF 2.0.
#   blender -b --factory-startup -P tools/models/men/write.py -- OUT.glb        or any Python with numpy: python3 tools/models/men/write.py OUT.glb
# glTF has Y up and a man has Z up: `root` is turned for that, as in the files of the men, and below it all is as in the model.
# A turn is what the bone does against its parent, a place where it lies on it. What a movement does not name lies as at rest. Of each row only the points are kept that one cannot guess from their neighbours.
import json, os, struct, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.dirname(HERE)]
import numpy as np
import smaller
from rig import *
from moves import MOVES

TIMES = 120
KINDS = {np.dtype('<f4'): 5126, np.dtype('<i2'): 5122}
def thin(y, most, far):
    """The points of a row without which straight lines between the rest would be off by more than `most`."""
    keep = {0, len(y) - 1}; todo = [(0, len(y) - 1)]
    while todo:
        a, b = todo.pop()
        if b - a < 2: continue
        e = far(y, a, b); i = int(e.argmax())
        if e[i] > most: i += a + 1; keep.add(i); todo += [(a, i), (i, b)]
    k = sorted(keep); return [0] if len(k) == 2 and far(y[[0, 0, -1]], 0, 2).max() <= most and np.abs(y[0] - y[-1]).max() < 1e-3 else k
def off_places(y, a, b): t = (np.arange(a + 1, b) - a)[:, None] / (b - a); return np.linalg.norm(y[a] + (y[b] - y[a]) * t - y[a + 1:b], axis=1)
def off_turns(y, a, b): t = (np.arange(a + 1, b) - a)[:, None] / (b - a); q = unit(y[a] + (y[b] - y[a]) * t); return np.degrees(2 * np.arccos(np.clip(np.abs((q * y[a + 1:b]).sum(1)), 0, 1)))

CROWD = 'folk', 'skirt', 'handbag', 'yoke', 'hoe', 'sower', 'basket', 'burning', 'gas'          # who lives on the maps, and who dies there: nobody commands them, and of a hand that is a thirtieth of its breadth beside its place nobody sees anything. So with everybody who falls
def write(path, moves):
    K = SKELETON; out = bytearray(); acc, anims = [], []; times, had, same = {}, {}, {}
    def put(a, kind, **more):
        a = np.ascontiguousarray(a); d = a.tobytes()
        if (d, kind) in had: return had[d, kind]                                         # what several movements have in common is there once
        had[d, kind] = len(acc); acc.append(dict(bufferView=0, byteOffset=len(out), componentType=KINDS[a.dtype], count=len(a), type=kind, **more)); out.extend(d); out.extend(bytes(-len(out) % 4)); return len(acc) - 1
    def at(k):
        k = tuple(k)
        if k not in times: t = np.array(k, '<f4') / RATE; times[k] = put(t, 'SCALAR', min=[0.], max=[round(float(t.max()), 4)])
        return times[k]
    rest = {b: (K.place[b] - K.place[K.parent[b]] if K.parent[b] else K.place[b], back(K.turn[K.parent[b]]) @ K.turn[b] if K.parent[b] else K.turn[b]) for b in K.names}
    rest = {b: (back(K.turn[K.parent[b]]) @ p if K.parent[b] else p, R) for b, (p, R) in rest.items()}; nodes = [dict(name='men', children=[1])]
    for b in K.names: nodes.append(dict(name=b, translation=[round(float(x), 5) for x in rest[b][0]], rotation=[round(float(x), 6) for x in ((-.5 ** .5, 0, 0, .5 ** .5) if b == 'root' else quat(rest[b][1]))]))
    for b in K.names:
        if K.parent[b]: nodes[1 + K.names.index(K.parent[b])].setdefault('children', []).append(1 + K.names.index(b))
    for name, make in moves.items():
        m = make(); rough = name.split('/')[0] in CROWD; falls = name.split('/')[1].startswith(('die_', 'crash'))
        if not hasattr(m, 'W'): m.solve()
        ch, sa, todo = [], [], []
        def channel(*row): todo.append(row)          # (bone, what, the pictures that it needs, its whole row, kind)
        sizes = {b: m.of(b + '.size') for b in ('weapon', 'load', 'other')} | {b: m.ch[b + '.size'] for b in K.names if b + '.size' in m.ch}; drawn = sizes['other'].max() > 0
        for b in K.names:
            if b in ('root', 'muzzle') or b == 'other' and not drawn: continue
            p, R = m.local[b]; q = quat(R); p0, R0 = rest[b]; soft_ = b.startswith('sway')          # of a hose or a coat tail nobody sees a hundredth of a hand
            if b in ('hips', 'bag', 'pack', 'weapon', 'load', 'other', 'strap', 'strap2', 'strap3', 'sway', 'sway2', 'sway3', 'hat', 'pet', 'nv') and np.abs(p - p0).max() > .004 and not (b == 'load' and 'load' not in m.holds): k = thin(p, .03 if rough or falls else .02 if soft_ else .012, off_places); channel(b, 'translation', k, p.astype('<f4'), 'VEC3')
            if np.degrees(2 * np.arccos(np.clip(np.abs(q @ quat(R0)), 0, 1))).max() > (3 if rough and b in K.near else .2) and not (b == 'load' and 'load' not in m.holds): k = thin(q, 1.2 if soft_ or rough and b in ('bag', 'pack', 'load', 'other') else (.8 if rough or falls else .3) * (1 if b not in K.near else 4), off_turns); channel(b, 'rotation', k, np.round(q * 32767).astype('<i2'), 'VEC4')
            if b in sizes and (np.ptp(sizes[b]) > 0 or sizes[b][0] != (b != 'other')): k = sorted({0, m.n - 1} | {i for i in range(1, m.n) if sizes[b][i] != sizes[b][i - 1]} | {i - 1 for i in range(1, m.n) if sizes[b][i] != sizes[b][i - 1]}); channel(b, 'scale', k, np.repeat(sizes[b][:, None], 3, 1).astype('<f4'), 'VEC3')
        shared = [tuple(range(m.n))]          # a row of times costs so much (TIMES) that a bone rather takes one that is there already, with some pictures more than it needs
        for b, its, k, y, kind in sorted(todo, key=lambda r: -len(r[2])):
            wide = y.itemsize * y.shape[1]; costs = lambda t: wide * len(t) + (t not in times) * (TIMES + 4 * len(t)) / (4 if t == shared[0] != tuple(k) else 1); k = min((tuple(k), *(t for t in shared if set(k) <= set(t))), key=costs); shared += [k] * (k not in shared)
            sa.append(dict(input=at(k), output=put(y[list(k)], kind, **({'normalized': True} if kind == 'VEC4' else {})))); ch.append(dict(sampler=len(sa) - 1, target=dict(node=1 + K.names.index(b), path=its)))
        more = dict(seconds=round(m.seconds, 4), round=m.loop)
        if 'way' in m.about: more |= dict(way=m.about['way'], steps=[round(x, 3) for x in m.about['steps']])
        what = json.dumps((ch, sa, more))          # what two ways to carry have in common stands there once: `also` says who else does it (src/formats/movements.ts)
        if what in same: same[what]['extras'].setdefault('also', []).append(name)
        else: same[what] = dict(name=name, channels=ch, samplers=sa, extras=more); anims.append(same[what])
    J = dict(asset=dict(version='2.0', generator='tools/models/men/write.py'), scene=0, scenes=[dict(name='men', nodes=[0])], nodes=nodes, skins=[dict(joints=list(range(1, 1 + len(K.names))), skeleton=1)], animations=anims, accessors=acc, bufferViews=[dict(buffer=0, byteOffset=0, byteLength=len(out))], buffers=[dict(byteLength=len(out))])
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, len(j) + len(out) + 28) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out)); return len(j) + len(out) + 28
if __name__ == '__main__': write(sys.argv[-1], MOVES); print(len(MOVES), 'movements, %d bytes, now %d' % smaller.file(sys.argv[-1]))
