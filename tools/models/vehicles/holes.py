# Where one sees through a vehicle of ours: python3 tools/models/vehicles/holes.py FILE.glb [..]. The drawing leaves out a face that looks away, so a wheel, lid or housing without its inner side shows the ground behind it.
# It looks from 16 sides and two heights, and names each part of which an opening wider than a tenth of an unit, and larger than about 8 hundredths of a square one, shows the ground, or something more than one unit further behind. Parts that are never seen together are looked at together.
import json, math, os, struct, sys
sys.dont_write_bytecode = True; here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(here, '..', 'men'), os.path.join(here, '..')]
import numpy as np
from vehicles.kit import draw, unit
SCALE, ROOM, FEW = 10, 420, 6

def load(path):
    """Corners of all triangles, and the part of each."""
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J, B = json.loads(b[20:20 + n]), b[28 + n:]; T, parts = [], []
    def read(i, kind, width): a = J['accessors'][i]; return np.frombuffer(B, kind, a['count'] * width, J['bufferViews'][a['bufferView']]['byteOffset']).reshape(-1, width)
    for mesh in J['meshes']: p = mesh['primitives'][0]; at = read(p['attributes']['POSITION'], '<f4', 3).astype(float); t = at[read(p['indices'], '<u2', 1).astype(int).reshape(-1, 3)]; T.append(np.stack([t[..., 0], -t[..., 2], t[..., 1]], -1)); parts += [mesh['name']] * len(t)
    return np.concatenate(T), np.array(parts)

def holes(T, parts):
    """{part: (points, from which side in degrees, 0 is ahead, and how high)}, the worst view of each."""
    n, worst = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), {}; mid = (T.reshape(-1, 3).min(0) + T.reshape(-1, 3).max(0)) / 2
    for high in (25, 50):
        for side in np.arange(7, 360, 22.5):
            a, h = math.radians(side), math.radians(high); d = np.array((math.cos(h) * math.cos(a), math.cos(h) * math.sin(a), math.sin(h))); x = unit(np.cross((0, 0, 1), d)); q = T - mid
            S = np.stack([(q @ x) * SCALE + ROOM / 2, (q @ np.cross(d, x)) * SCALE + ROOM / 2, 1 + (q @ d) / 1000], -1); front = n @ d > -1e-3 * np.linalg.norm(n, axis=1); which, _, near = draw(S, ROOM, ROOM); _, _, drawn = draw(S[front], ROOM, ROOM)
            on = ((which >= 0) & ~front[which] & (near - drawn > .001)).reshape(ROOM, ROOM); block = on[1:, 1:] & on[:-1, 1:] & on[1:, :-1] & on[:-1, :-1]; through = np.nonzero(np.pad(block, ((0, 1), (0, 1))).ravel())[0]
            for part, many in zip(*np.unique(parts[which[through]], return_counts=True)):
                if many >= FEW and many > worst.get(part, (0,))[0]: worst[str(part)] = int(many), float(side), high
    return worst

if __name__ == '__main__':
    bad = 0
    for path in sys.argv[1:]:
        found = holes(*load(path)); bad += bool(found); print(f'{path}: ' + ('; '.join(f'one sees through {part}, {many} points, from {side:.0f} degrees and {high} high' for part, (many, side, high) in found.items()) or 'nowhere does one see through it.'))
    sys.exit(bad > 0)
