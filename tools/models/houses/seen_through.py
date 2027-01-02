# Finds where one looks into a finished house from behind: under an eave, through a gable that ends below its roof, past the edge of a wall that is a single face. The drawing leaves out what is seen from behind, so there the grass behind the house shines through it.
#
#   python3 tools/models/houses/seen_through.py FILE.glb .. [--most 3]
#
# From eight sides, from where one plays and lower, each point of the picture is asked what lies nearest there, and whether that looks away; what lies below the ground does not count. Out: how many square units of it there are from the worst side, and where. Ends with 1 when a file has more than `--most`.
import json, math, sys
import numpy as np

KIND = {5120: ('i1', 127), 5121: ('u1', 255), 5122: ('<i2', 32767), 5123: ('<u2', 65535), 5125: ('<u4', 1), 5126: ('<f4', 1)}
PITCHES, TURNS, POINT = (55, 37, 22), range(0, 360, 45), .4                # degrees, and how many units a point of the picture is wide

def triangles(path):
    """All that is drawn of it, X ahead, Y to the left, Z up: (number, 3 corners, 3)"""
    f = open(path, 'rb').read(); n = int.from_bytes(f[12:16], 'little'); top, body, out = json.loads(f[20:20 + n]), f[28 + n:], []
    def read(i):
        a = top['accessors'][i]; v = top['bufferViews'][a['bufferView']]; kind, most = KIND[a['componentType']]; wide = {'SCALAR': 1, 'VEC3': 3}[a['type']]; size = np.dtype(kind).itemsize * wide; step = v.get('byteStride', size); start = v['byteOffset'] + a.get('byteOffset', 0)
        q = np.frombuffer(body[start:start + step * (a['count'] - 1) + size], 'u1'); q = q[np.arange(a['count'])[:, None] * step + np.arange(size)].copy().view(kind).reshape(a['count'], wide); return q / most if a.get('normalized') else q
    for node in top['nodes']:
        if 'mesh' not in node or node['name'] in ('shadow', 'wire'): continue
        q = top['meshes'][node['mesh']]['primitives'][0]; P = read(q['attributes']['POSITION']) * node.get('scale', 1) + node.get('translation', (0, 0, 0)); out.append(np.c_[P[:, 0], -P[:, 2], P[:, 1]][read(q['indices']).ravel()].reshape(-1, 3, 3))
    return np.concatenate(out)

def view(T, turn, pitch):
    """Out: for each point of the picture whether what lies nearest there is seen from behind, and its place"""
    a, e = math.radians(turn), math.radians(pitch); to = np.array([math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)]); right = np.array([-math.sin(a), math.cos(a), 0]); up = np.cross(to, right); Q = T @ np.stack([right, up, to], 1); lo = Q[..., :2].reshape(-1, 2).min(0) - 1
    Q[..., :2] = (Q[..., :2] - lo) / POINT; w, h = (np.ceil(Q[..., :2].reshape(-1, 2).max(0)).astype(int) + 2).tolist(); near, behind = np.full((h, w), -1e9), np.zeros((h, w), bool); x, y, z = Q[..., 0], Q[..., 1], Q[..., 2]; size = (x[:, 1] - x[:, 0]) * (y[:, 2] - y[:, 0]) - (y[:, 1] - y[:, 0]) * (x[:, 2] - x[:, 0])
    for i in np.nonzero(np.abs(size) > 1e-3)[0]:
        x0, x1, y0, y1 = int(x[i].min()), int(x[i].max()) + 1, int(y[i].min()), int(y[i].max()) + 1; u, v = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); a_ = ((x[i, 1] - u) * (y[i, 2] - v) - (y[i, 1] - v) * (x[i, 2] - u)) / size[i]; b_ = ((x[i, 2] - u) * (y[i, 0] - v) - (y[i, 2] - v) * (x[i, 0] - u)) / size[i]; c_ = 1 - a_ - b_
        deep = a_ * z[i, 0] + b_ * z[i, 1] + c_ * z[i, 2]; box = slice(y0, y1), slice(x0, x1); on = (a_ >= 0) & (b_ >= 0) & (c_ >= 0) & (deep > near[box] + (.02 if size[i] < 0 else -.02)); near[box][on] = deep[on]; behind[box][on] = size[i] < 0
    j, i = np.nonzero(behind); at = ((np.c_[i, j] + .5) * POINT + lo) @ np.stack([right, up]) + near[j, i][:, None] * to; above = at[:, 2] > 0; behind[j[~above], i[~above]] = False; return behind, at[above]

def worst(path):
    """(square units of it, from where, its middle there, how far it reaches)"""
    T = triangles(path); rows = []
    for pitch in PITCHES:
        for turn in TURNS:
            behind, at = view(T, turn, pitch); wide = behind[1:-1, 1:-1] & behind[:-2, 1:-1] & behind[2:, 1:-1] & behind[1:-1, :-2] & behind[1:-1, 2:]; area = wide.sum() * POINT ** 2          # a seam one point wide is a line of the raster
            if area: mid = np.median(at, 0); rows.append((area, turn, pitch, mid.round(1).tolist(), (np.percentile(at, 5, 0)).round(0).tolist(), (np.percentile(at, 95, 0)).round(0).tolist()))
    return max(rows, default=(0., 0, 0, [], [], [])), sum(r[0] for r in rows)

if __name__ == '__main__':
    words = sys.argv[1:]; most = float(words[words.index('--most') + 1]) if '--most' in words else 3.; bad = False
    for path in (w for w in words if w.endswith('.glb')):
        (area, turn, pitch, mid, lo, hi), all_ = worst(path); bad |= area > most; print(f'{path.rsplit("/", 1)[-1]}: {area:.1f} square units are seen from behind' + (f' from {turn} degrees, {pitch} high, about {mid}, from {lo} to {hi}; all sides {all_:.0f}' if area else ''), flush=True)
    sys.exit(bad)
