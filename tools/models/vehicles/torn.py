# Holes that one sees through, with edges as ragged as fire leaves them: burnt through a wing, torn out of a sail, a wing that ends where its tip was. Only for what wears no army's colour: there the alpha of the picture is free, and says what is gone (MASK, see docs/own-models.md).
# A class of its own: `class Plane(Torn, Craft)`. What is gone: `v.cuts`, a list of `hole`, `off` and `rags`, said before one builds. Each is a function of the points and says how far a point is from the edge, above 0 where something is left.
import json, struct
from vehicles import kit as base
from vehicles.kit import *
from vehicles.crusader_parts import CHAR, NAKED, sooty

PLANE = dict(xy=lambda c: (c.x, c.y, c.z), xz=lambda c: (c.x, c.z, c.y), own=lambda c: (c.a, c.c, c.b))          # across which two ways it lies: a wing, a fin on the vehicle, a sail in its own plane; the third is how far off that plane


class Torn:
    """sooted: how far from an edge it is black. bared: how many of its edges are bare, 0 to 1, in short bits."""
    cuts, sooted, bared, pierced = (), 1.6, 0., False
    def add(v, *a, **k):
        n = len(v.pieces); super().add(*a, **k); v.pierced |= bool(v.cuts)
        for p in v.pieces[n:] if v.cuts else (): p.paint = lambda c, own=p.paint, cuts=list(v.cuts), far=v.sooted, bright=v.bared: (own(c), opened(c, cuts, far, bright))

def opened(c, cuts, far, bright):
    way = np.min([f(c) for f in cuts], 0)
    if way.min() > far * 2.5: return
    soot = way + far * 1.1 * (cloud(c.P, 1.1 / far, 71, 3) - .5); sooty(c, CHAR * 1.2, .55 * step(far * 2., far * .6, soot) + .42 * step(far, far * .3, soot)); c.bare = np.maximum(c.bare, step(far, 0, way))
    c.lay(step(.13 * far, .09 * far, way) * step(.27 + bright, .2 + bright, cloud(c.P, 1.1 / far, 72, 1)), NAKED * .72); c.team = step(.02, -.02, way)

def hole(x, y, r, long=1.5, turn=0., seed=1, plane='xy', off=(-99, 99), rough=1.):
    """A burn that has gone through, `long` times as long as wide, turned by so many degrees. off: only what lies so far off the plane has it."""
    q = np.radians(turn); s, k = np.sin(q), np.cos(q)
    def way(c):
        a, b, d = PLANE[plane](c); a, b = a - x, b - y; u, w = (a * k + b * s) / long, b * k - a * s; far = np.hypot(u, w) / r
        if far.min() > 4: return np.full(len(far), 99.)
        P = np.c_[u, w, 0 * u] / r; n = far * (1 + rough * (1.15 * (cloud(P, .8, 30 + seed, 2) - .5) + .7 * (cloud(P, 2.6, 50 + seed, 2) - .5))); return np.where((d > off[0]) & (d < off[1]), (n - 1) * r, 99.)
    return way

def off(x, y, turn, seed=1, plane='xy', rough=1., near=(-99, 99)):
    """All beyond a line through (x, y) is gone, in the direction `turn` (0 ahead, 90 to the left or up). near: only between so and so far along that line."""
    q = np.radians(turn); s, k = np.sin(q), np.cos(q)
    def way(c): a, b, d = PLANE[plane](c); a, b = a - x, b - y; t = b * k - a * s; P = np.c_[t, 0 * t, 0 * t + seed]; w = -(a * k + b * s) + rough * (3.2 * (cloud(P, .35 / rough, 30 + seed, 2) - .5) + 1.6 * (cloud(P, 1.5 / rough, 50 + seed, 2) - .5)) + .5 * rough * (cloud(c.P, 1.3, 60 + seed, 2) - .5); return np.where((t > near[0]) & (t < near[1]), w, 99.)
    return way

def rags(x, top, foot, wide, seed=1, long=3., plane='own'):
    """A hole in cloth below a rod: its strips still hang from the rod, each as long as it likes, and its lower edge is frayed. top, foot: how high the rod and that edge are, functions of the way along them."""
    seed = float(seed) * 3.7
    def way(c):
        a, b, d = PLANE[plane](c); u = a - x; row = lambda q, k, f, octaves=2: cloud(np.c_[q * f, 0 * q + k, 0 * q + seed], 1, 30 + k, octaves) - .5
        strip = np.floor((u + .3 * np.sin(b * .8 + seed)) / .85); n = np.random.default_rng(int(seed * 10)).uniform(size=400)[np.clip(strip + 200, 0, 399).astype(int)]; hang = top(a) - .2 - long * n ** 1.7 - 1.2 * row(a, 1, 1.6) - .25 * np.abs(((u + .3 * np.sin(b * .8 + seed)) / .85) % 1 - .5)
        side = wide * (1 + 1.1 * row(b, 2, .35) + .5 * row(b, 3, 1.3)) - np.abs(u + 2.2 * row(b, 4, .25)); low = foot(a) + 2.6 * row(a, 5, .5) + 1.4 * row(a, 6, 1.7); return -np.minimum(side, np.minimum(hang - b, b - low))
    return way


# ---------------------------------------------------------------- the file: 1 is what is left, as for a fence of tools/models/things
class Pierced(np.ndarray): """A picture whose alpha says what is gone."""
finish_, write_ = base.finish, base.write
def finish(v, grey=False):
    picture, facts = finish_(v, grey)
    if not getattr(v, 'pierced', False): return picture, facts
    for colour in ([picture] if isinstance(picture, np.ndarray) else [p[0] for _, p in v.made]): colour[..., 3] = 1 - colour[..., 3]
    return (picture.view(Pierced) if isinstance(picture, np.ndarray) else picture), facts
def write(path, parts, picture, facts, name, extras):
    write_(path, parts, picture, facts, name, extras)
    if not isinstance(picture, Pierced) and not getattr(picture, 'pierced', False): return
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n])
    for m in J['materials']: m.update(name=m['name'].removesuffix('_army'), alphaMode='MASK', alphaCutoff=.4)
    text = json.dumps(J, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(b) - n) + struct.pack('<I4s', len(text), b'JSON') + text + b[20 + n:])
base.finish, base.write = finish, write
