# clash.py: what goes through what when a man of ours moves, in words, the worst first (docs/men.md).
#   python3 tools/models/men/clash.py NAME... [--moves movements.glb] [--look FOLDER]        NAME: a file beside this one (defender), or the path of one in another worktree,
# whose kit and movements are taken then
# It makes the man as make.py does, with every choice of head and gear, and goes through each picture of each movement of his way to carry. Lengths are the game's units: a man is 13.9 high.
#
# How: everything closed is a SOLID, a grid of little cubes at rest that know how deep they lie below the surface and with which bones they go. Points strewn over every other part are carried back through those
# bones to where they would be at rest, and looked up there.
import sys, os
sys.dont_write_bytecode = True; sys.path.insert(0, next((os.path.dirname(os.path.abspath(w)) for w in sys.argv[1:] if w.endswith('.py')), os.path.dirname(os.path.abspath(__file__))))
import importlib, time, ctypes
from kit import *
import stage

RATE, CELL = 30, .08
LIMB = {**dict.fromkeys(('hips', 'spine', 'chest', 'shoulder'), 'trunk'), 'neck': 'head', 'head': 'head', **dict.fromkeys(('arm', 'forearm', 'twist'), 'arm'), **dict.fromkeys(('hand', 'thumb', 'index', 'index2', 'fist', 'fist2'), 'hand'), **dict.fromkeys(('leg', 'shin', 'foot', 'toes'), 'leg')}
JOINT = {('head', 'trunk'): 'neck', ('arm', 'trunk'): 'arm', ('arm', 'hand'): 'hand', ('leg', 'trunk'): 'leg'}          # where two limbs grow out of each other
HELD = ('weapon', 'load', 'other'); TALL = REST['hips'][2, 3]
FIRST = ('hips', 'spine', 'chest', 'neck', 'head', 'arm', 'forearm', 'leg', 'shin', 'foot', 'pack', 'bag') + HELD          # bones from which a point is carried back; the small ones between them follow
def limb_of(bone): b, _, side = bone.partition('_'); return LIMB.get(b, b) + ('_' + side if side else '')

def joint_of(a, b):
    """The bone at which one of two limbs grows out of the other."""
    a, b = sorted((a, b)); j = JOINT.get((a.partition('_')[0], b.partition('_')[0])); side = a[-2:] if a[-2:] in ('_l', '_r') else b[-2:]; return None if not j or a[:3] == 'arm' and b[:4] == 'hand' and a[-2:] != b[-2:] else j if j == 'neck' else j + side

# ---------------------------------------------------------------- the man as solids and points
def whole(net, loop):
    """The triangles of a net, its open ends closed with a lid."""
    r, c = net.shape[:2]; P = net.reshape(-1, 3); i, j = np.meshgrid(np.arange(r - 1), np.arange(c if loop else c - 1), indexing='ij'); k = (j + 1) % c; a, b, d, e = i * c + j, i * c + k, (i + 1) * c + j, (i + 1) * c + k
    T = [P[np.stack(t, -1).reshape(-1, 3)] for t in ((a, b, e), (a, e, d))]
    rims = [net[0][::-1], net[-1]] if loop else [np.concatenate([net[0][::-1], net[:, 0][1:], net[-1][1:], net[:, -1][::-1][1:-1]])]
    for q in rims: T.append(np.stack([q, np.roll(q, -1, 0), np.broadcast_to(q.mean(0), q.shape)], 1))
    return np.concatenate(T)
def strewn(net, loop, far=.3):
    """Points over a net, one for about each `far` of its length and breadth."""
    def lines(G):
        n = np.ceil(np.linalg.norm(np.diff(G, axis=0), axis=-1).max(1) / far).astype(int).clip(1, 40); return np.concatenate([np.linspace(0, 1, k, endpoint=False) + i for i, k in enumerate(n)] + [[len(n)]])
    def at(G, x): i = np.minimum(x.astype(int), len(G) - 2); return G[i] + (G[i + 1] - G[i]) * (x - i)[:, None, None]
    G = np.concatenate([net, net[:, :1]], 1) if loop else net; G = at(G, lines(G)); T = G.swapaxes(0, 1); T = at(T, lines(T)); P = (T[:-1] if loop else T).reshape(-1, 3)
    c = np.floor(P / far + .5).astype(int); k = np.lexsort((-np.linalg.norm(P - P.mean(0), axis=1), *c.T)); return P[k[np.r_[True, (np.diff(c[k], axis=0) != 0).any(1)]]]          # of those close together the outermost one
def inside(T, low, shape):
    """Which cubes lie in a closed skin: rays upwards, each crossing counts by its side."""
    nx, ny, nz = shape; x, y = low[0] + (np.arange(nx) + .5017) * CELL, low[1] + (np.arange(ny) + .4983) * CELL; out = np.zeros((nx, ny, nz + 1), np.int32)
    a, b, c = T[:, 0], T[:, 1], T[:, 2]; area = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]); ok = np.abs(area) > 1e-9; a, b, c, area = a[ok], b[ok], c[ok], area[ok]
    for s in range(0, len(a), 400):
        A, B, C, K = (q[s:s + 400, ..., None, None] for q in (a, b, c, area)); X, Y_ = x[None, :, None], y[None, None, :]
        u = ((B[:, 0] - X) * (C[:, 1] - Y_) - (B[:, 1] - Y_) * (C[:, 0] - X)) / K; v = ((C[:, 0] - X) * (A[:, 1] - Y_) - (C[:, 1] - Y_) * (A[:, 0] - X)) / K; w = 1 - u - v
        t, i, j = np.nonzero((u >= 0) & (v >= 0) & (w >= 0)); z = u[t, i, j] * a[s + t, 2] + v[t, i, j] * b[s + t, 2] + w[t, i, j] * c[s + t, 2]; np.add.at(out, (i, j, np.clip(np.ceil((z - low[2]) / CELL - .5), 0, nz).astype(int)), np.sign(area[s + t]).astype(int))
    return np.cumsum(out, 2)[..., :nz] != 0
def depth_of(solid):
    """How far each cube lies below the surface; outside it is less than 0."""
    def far(free):
        D = np.where(free, 0, 1e4).astype(np.float32)
        for ax in range(3):
            n = min(D.shape[ax], 30); E = D.copy(); D_ = np.moveaxis(D, ax, 0); E_ = np.moveaxis(E, ax, 0)
            for k in range(1, n): np.minimum(E_[k:], D_[:-k] + k * k, out=E_[k:]); np.minimum(E_[:-k], D_[k:] + k * k, out=E_[:-k])
            D = E
        return np.sqrt(D)
    return (far(~solid) - far(solid) - np.where(solid, .5, -.5)) * CELL

class Piece:
    """One part of the man on one side: its net at rest, weights, which limb it belongs to, and what it is: stiff, body or cloth."""
    def __init__(s, p, rest, side):
        s.part, s.only, s.loop, s.rest = p, p.only, p.loop, rest; s.side = side if len(p.places) > 1 or side == '_r' else ''; s.net = move(rest, p.net.reshape(-1, 3)).reshape(p.net.shape); q = strewn(p.net, p.loop); s.points = move(rest, q); s.weight = s.weights(q)
        s.limb = limb_of(NAMES[s.weight.sum(0).argmax()]); s.stiff = np.ptp(s.weight, axis=0).max() < .02; s.cloth = False
    def weights(s, q):
        """Of points in the net's own space."""
        W = np.zeros((len(q), len(NAMES)), np.float32)
        for k, w in s.part.bones(q).items(): W[:, NAMES.index(k.replace('_l', s.side) if s.side else k)] += w
        return W
    def name(s): return s.part.name + {'_l': ' left', '_r': ' right'}.get(s.side, '')

class Solid:
    """Parts that are one piece for whoever comes from outside: a limb, the pack, the weapon."""
    def __init__(s, pieces, limb):
        s.pieces = pieces; s.limb = limb; s.only = pieces[0].only; P = np.concatenate([p.net.reshape(-1, 3) for p in pieces]); s.low = P.min(0) - 5 * CELL; s.shape = tuple(np.ceil((P.max(0) - s.low) / CELL).astype(int) + 5)
        full = np.zeros(s.shape, bool); s.which = np.full(s.shape, -1, np.int16); W = np.zeros(s.shape + (len(NAMES),), np.float32); centre = np.stack(np.meshgrid(*[s.low[k] + (np.arange(n) + .5) * CELL for k, n in enumerate(s.shape)], indexing='ij'), -1)
        for i, p in enumerate(pieces):                                       # the body's own skin last: where both are, it says the name and the bones
            T = whole(p.net, p.loop); on = inside(T, s.low, s.shape); s.which[on] = i; full |= on; W[on] = p.weights(move(inv(p.rest), centre[on]))
        s.depth = depth_of(full); s.bones = np.nonzero(W[full].max(0) > .02)[0] if full.any() else np.array([], int); W = W[..., s.bones]; known = full.copy()
        for _ in range(5):                                                   # around it go the bones of the next cube inside
            new = known.copy()
            for ax in range(3):
                for d in (1, -1):
                    k = np.roll(known, d, ax) & ~new; W[k] = np.roll(W, d, ax)[k]; s.which[k] = np.roll(s.which, d, ax)[k]; new |= k
            known = new
        s.W = W; s.nearest = np.where(known, W.argmax(-1) if len(s.bones) else 0, -1).astype(np.int8)
        while known.any() and (s.nearest < 0).any():
            for ax in range(3):
                for d in (1, -1): q = np.roll(s.nearest, d, ax); s.nearest = np.where(s.nearest < 0, q, s.nearest)
    def near(s, q, wide, k):
        """(picture, cluster) of those that may reach into it, q being their middles where the bone k has them: from each cube one knows how far the skin is."""
        top = np.array(s.shape) - 1; low = s.low.astype(np.float32); g = (q - low) / CELL; i = g.clip(0, top).astype(int); off = np.linalg.norm(q - low - (i + .5) * CELL, axis=-1) - CELL; slack = wide + (.05 if len(s.bones) == 1 else .35); f, c = np.nonzero(off < slack); i = tuple(i[f, c].T); w = s.W[i]; ok = (-s.depth[i] < slack[c]) & ((w[:, k] > .2) | (s.nearest[i] == k)); return f[ok], c[ok]
    def away(s, q):
        """How far points outside are from its skin, those inside less than 0. q where they would be at rest."""
        i = ((q - s.low) / CELL).clip(0, np.array(s.shape) - 1).astype(int); off = np.linalg.norm(q - s.low - (i + .5) * CELL, axis=1); return np.where(off > CELL, off, 0) - s.depth[tuple(i.T)]
    def look_up(s, x, R, T, f, k):
        """How deep points x lie in it, each in its picture f: R, T are the turns and places of all bones, k the one of its own to begin with. Which points are worth a word, their depth and piece."""
        B = s.bones[k]; q = np.einsum('nji,nj->ni', R[f, B], x - T[f, B]); top = np.array(s.shape) - 1; flat = lambda c: (c[:, 0] * s.shape[1] + c[:, 1]) * s.shape[2] + c[:, 2]; low = s.low.astype(np.float32)
        g = (q - low) / CELL; ok = ((g > 0) & (g < top)).all(1); keep = np.nonzero(ok)[0]; keep = keep[s.depth.ravel()[flat(g[keep].astype(int))] > (-.06 if len(s.bones) == 1 else -.35)]; q = q[keep]
        if len(s.bones) > 1 and len(keep):
            x, f = x[keep], f[keep]; back = R[f, B]; R, T = R[f][:, s.bones], T[f][:, s.bones]; W = s.W.reshape(-1, len(s.bones)); own = np.eye(len(s.bones), dtype=np.float32)[k]
            for _ in range(2):
                w = W[flat(((q - low) / CELL).astype(int).clip(0, top))]; w = np.where((w.sum(1) > 0)[:, None], w, own); there = np.einsum('nb,nbi->ni', w, np.einsum('nbij,nj->nbi', R, q) + T); q = q + np.einsum('nji,nj->ni', back, x - there)
            ok = np.linalg.norm(x - there, axis=1) < .3; keep, q = keep[ok], q[ok]
        g = ((q - low) / CELL - .5).clip(0, top - 1.001); c = g.astype(int); D = s.depth.ravel(); ok = D[flat(c)] > -.05; keep, g, c = keep[ok], g[ok], c[ok]; u = g - c; d = 0
        for i in range(8): e = np.array([i & 1, i >> 1 & 1, i >> 2]); d = d + D[flat(c + e)] * np.prod(np.where(e, u, 1 - u), 1)
        ok = d > .05; return keep[ok], d[ok], s.which.ravel()[flat(np.rint(g[ok]).astype(int))]

def find_cloth(pieces):
    """What bends and is no skin of his own is cloth: every open piece, and a tube inside which, along most of its length, another one runs. The loosest is taken off first, as one undresses."""
    def over(p):
        O = [q.points for q in pieces if q is not p and q.loop and not q.cloth and q.limb not in HELD + ('pack', 'bag') and not clashing(p, q)]; O = np.concatenate(O) if O else np.zeros((0, 3)); c = p.net.mean(1); along = unit(np.gradient(c, axis=0)); long = np.linalg.norm(np.gradient(c, axis=0), axis=1); below = 0
        for m, a, ring_, l in zip(c, along, p.net, long):
            if np.ptp(ring_, axis=0).max() < .1: continue
            x = unit(np.cross(a, V(.3, .5, .8))); y = np.cross(a, x); polar = lambda P: (np.arctan2((P - m) @ y, (P - m) @ x), np.linalg.norm(P - m - np.outer((P - m) @ a, a), axis=1)); t, r = polar(ring_); k = np.argsort(t); u, d = polar(O[np.abs((O - m) @ a) < .15])
            below += l * (len(np.unique(u[d < np.interp(u, t[k], r[k], period=2 * np.pi) - .02] // (np.pi / 6))) >= 7)
        return below / long.sum()
    for p in pieces: p.cloth = not p.stiff and not p.loop
    while True:
        k, p = max(((over(p), p) for p in pieces if not p.stiff and not p.cloth), key=lambda x: x[0], default=(0, None))
        if k < .5: break
        p.cloth = True
def lined(p, q): return p.part.name.removesuffix('-lining') == q.part.name.removesuffix('-lining')          # a cloth and its own lining, which hangs on the legs
def clashing(p, q): return bool(p.only and q.only and p.only != q.only and p.only[:2] == q.only[:2])          # two choices of one thing

def brings_of(who):
    """All that brings him movements of its own, by day or by night."""
    return {**getattr(who, 'BRINGS', {}), **getattr(who, 'BY_NIGHT', {})}
def dressed(parts, brings, wears):
    """A man who wears something that brings movements of its own (`brings` of his page) is a man by himself: who wears it, or all the others without any of it. Who is brought to them by a state of the game (`armed`) wears what the others do."""
    if not (wears and ':' in wears): return [p for p in parts if not p.only or p.only.split('/')[0] not in brings]
    for p in parts:
        if p.only and p.only.split('/')[0] == wears: p.only = None
    return [p for p in parts if not p.only or p.only[:2] != wears[:2] and p.only.split('/')[0] not in brings]
class Figure:
    """Everything of one man that does not change from movement to movement."""
    def __init__(s, name, wears=None):
        s.who = importlib.import_module(name); man = s.who.make(); man.parts = dressed(man.parts, brings_of(s.who), wears); s.pieces = [Piece(p, rest, side) for p in man.parts for _, rest, side in p.places]; find_cloth(s.pieces); heaps = {}
        for p in s.pieces:          # a hand is too thin for anything to be deep in it
            if p.cloth: heaps['cloth', p.only, p.name()] = [p]                # closed with a lid, for what he holds: a muzzle that is under his coat
            elif p.limb[:4] != 'hand': heaps.setdefault((p.limb, p.only), []).append(p)
        s.solids = [Solid(sorted(v, key=lambda p: not p.stiff), k[0]) for k, v in heaps.items()]; s.solids = [x for x in s.solids if len(x.bones) and x.depth.max() > SEEN]
        s.points = np.concatenate([p.points for p in s.pieces]); s.weight = np.concatenate([p.weight for p in s.pieces]); s.piece = np.repeat(np.arange(len(s.pieces)), [len(p.points) for p in s.pieces]); s.main = s.weight.argmax(1)
        # small clusters of points that go with one bone
        key = np.c_[s.piece, s.main, np.floor(s.points / 1.1).astype(int)]; _, s.cluster = np.unique(key, axis=0, return_inverse=True); s.cluster = s.cluster.ravel(); order = np.argsort(s.cluster, kind='stable')
        s.points, s.weight, s.piece, s.main, s.cluster = s.points[order], s.weight[order], s.piece[order], s.main[order], s.cluster[order]; s.first = np.r_[0, np.nonzero(np.diff(s.cluster))[0] + 1]; s.many = np.diff(np.r_[s.first, len(s.points)])
        m = np.add.reduceat(s.points, s.first) / s.many[:, None]; s.wide = np.maximum.reduceat(np.linalg.norm(s.points - m[s.cluster], axis=1), s.first) * 1.1 + .05
        s.pairs(); side = np.where(s.points[:, 1] > 0, 1, -1); s.thick = np.where(np.array([p.limb[:3] == 'arm' for p in s.pieces])[s.piece], np.hypot(s.points[:, 0] + .05, s.points[:, 2] - 11.45), np.hypot(s.points[:, 0], s.points[:, 1] - .8 * side)).astype(np.float32)          # how far a point of an arm or a leg is from its middle
        # its faces, for the eye
        faces = [whole(p.net, p.loop)[:len(p.net) * p.net.shape[1] * 2 if p.loop else 2 * (len(p.net) - 1) * (p.net.shape[1] - 1)].reshape(-1, 3) for p in s.pieces]; s.corner = np.concatenate(faces).astype(np.float32); s.corner_weight = np.concatenate([p.weights(move(inv(p.rest), q)) for p, q in zip(s.pieces, faces)]); s.face = np.repeat(np.arange(len(faces)), [len(q) // 3 for q in faces])
    def posed(s, R, T, points=None, weight=None):
        """All points in all pictures."""
        points, weight = (s.points, s.weight) if points is None else (points, weight); X = np.zeros((len(R), len(points), 3), np.float32)
        for b in np.nonzero(weight.max(0) > .01)[0]: on = np.nonzero(weight[:, b] > .01)[0]; X[:, on] += (points[on].astype(np.float32) @ R[:, b].swapaxes(1, 2) + T[:, b, None]) * weight[on, b][None, :, None]
        return X
    def pairs(s):
        """Which points are looked up in which solid, and how deep each may lie in it because it does so at rest."""
        n = len(NAMES); R, T = np.repeat(np.eye(3)[None], n, 0)[None].astype(np.float32), np.zeros((1, n, 3), np.float32); s.ask = {}
        for S in s.solids:
            ok = np.array([p.limb != S.limb and not clashing(p, S) and not (p.limb in HELD and S.limb in HELD) and (S.limb != 'cloth' or p.limb in HELD) for p in s.pieces])[s.piece]
            for i, p in enumerate(s.pieces):
                j = joint_of(p.limb, S.limb)
                if j and not p.cloth: on = s.piece == i; ok[on] &= np.linalg.norm(s.points[on] - REST[j][:3, 3], axis=1) > 1.4
            s.ask[S] = ok
        s.rest = {S: np.zeros(len(s.points), np.float32) for S in s.solids}; held = np.array([p.limb in HELD for p in s.pieces])[s.piece]
        for S, (F, N, d, w) in list(s.depths(R, T, s.points[None].astype(np.float32))):
            if S.limb not in HELD: d = np.where(held[N], 0, d); s.rest[S][N] = d; s.ask[S][N[d > .3]] = False
    def gives(s, p, S, at):
        """How deep points of the piece p may press into the solid S before it is a fault: a word for each kind of pair, and none for any single man."""
        pair = {p.limb[:4], S.limb[:4]}; arms = pair & {'arm_', 'leg_'}; body = pair <= {'trun', 'head', 'arm_', 'leg_', 'hand'}
        if 'hand' in pair: k = PRESSED if body else SOFT
        elif not body: k = .45 if 'clot' in pair else SOFT if 'head' in pair and {p.limb, S.limb} & set(HELD) else SEEN          # a coat gives way, and a cheek at the stock
        elif p.cloth and 'leg_' in pair: k = SOFT                            # a leg that comes out of a skirt
        elif p.limb[:4] in arms: return s.thick[at] + SEEN                   # arms and legs press against the body and each other: a fault only when their middle is in it
        else: k = 9 if arms else SOFT                                        # the same seen from the other one
        return np.full(len(at), k, np.float32)
    def depths(s, R, T, X):
        """For each solid: (pictures, points, depth, piece of the solid) of all points that are in it."""
        M = np.add.reduceat(X, s.first, axis=1) / s.many[None, :, None].astype(np.float32)
        for S in s.solids:
            asked = s.ask[S]; C = np.nonzero(np.logical_or.reduceat(asked, s.first))[0]; found = []; Mc, wide = M[:, C], s.wide[C]
            for k, B in enumerate(S.bones):
                if NAMES[B].partition('_')[0] not in FIRST: continue
                f, c = S.near((Mc - T[:, B, None]) @ R[:, B], wide, k); c = C[c]
                if not len(f): continue
                n = s.many[c]; F = np.repeat(f, n); N = np.repeat(s.first[c], n) + np.arange(n.sum()) - np.repeat(np.cumsum(n) - n, n); ok = asked[N]; F, N = F[ok], N[ok]
                for q in range(0, len(F), 100000):
                    f, n = F[q:q + 100000], N[q:q + 100000]; at, d, w = S.look_up(X[f, n], R, T, f, k); found.append((f[at], n[at], d, w))
            if found: F, N, d, w = map(np.concatenate, zip(*found)); yield S, (F, N, d, w)

# ---------------------------------------------------------------- the movements
def frames(moves, name):
    """Turns and places of all bones against rest, (pictures, bones), and the sizes of what can be away."""
    m = moves.all[name]; n = int(round(m['seconds'] * RATE)) + 1; t = np.arange(n) / RATE; local = {b: np.repeat((stage.at_rest(PARENT[b], b) if PARENT[b] else place((0, 0, 0), about('x', -90)))[None], n, 0) for b in NAMES}; size = {b: np.ones(n) for b in HELD}; size['other'][:] = 0; tall = REST['hips'][2, 3] / TALL          # a smaller man goes by smaller ways (usa_crew_parts.smaller)
    for bone, what, k, y in m['rows']:
        i = np.clip(np.searchsorted(k, t + 1e-6, 'right') - 1, 0, max(len(k) - 2, 0)); j = np.minimum(i + 1, len(k) - 1); u = np.clip((t - k[i]) / np.maximum(k[j] - k[i], 1e-9), 0, 1)[:, None]; v = y[i] + (y[j] - y[i]) * u
        if what == 'rotation': x, y_, z, w = unit(v).T; local[bone][:, :3, :3] = np.stack([1 - 2 * (y_ * y_ + z * z), 2 * (x * y_ - z * w), 2 * (x * z + y_ * w), 2 * (x * y_ + z * w), 1 - 2 * (x * x + z * z), 2 * (y_ * z - x * w), 2 * (x * z - y_ * w), 2 * (y_ * z + x * w), 1 - 2 * (x * x + y_ * y_)], -1).reshape(-1, 3, 3)
        elif what == 'translation': local[bone][:, :3, 3] = v * tall
        else: size[bone] = v[:, 0]
    pose = {}
    for b in NAMES: pose[b] = pose[PARENT[b]] @ local[b] if PARENT[b] else place((0, 0, 0), about('x', 90)) @ local[b]
    D = np.stack([pose[b] @ inv(REST[b]) for b in NAMES], 1).astype(np.float32); return D[..., :3, :3], D[..., :3, 3], pose, size

# ---------------------------------------------------------------- the eye
VIEWS = [(turn, pitch, k) for pitch, k in ((37.5, 1), (12, .7)) for turn in range(0, 360, 45)]          # from the usual camera; and lower, for who looks near by, which counts less
def seen(man, X, at, a, b, hidden, floor, joint=None):
    """How long the line is on which the parts `a` and `b` meet near `at`, for who looks from the best side: an eye sees a fault by that line alone. b None: the ground. Length, turn, pitch."""
    N, half = 48, 2.1; at = at.astype(np.float32); show = ~hidden[man.face]; P = X.reshape(-1, 3, 3)[show] - at; kind = np.where(a[man.face], 1, np.where(b[man.face], 2, 0) if b is not None else 0)[show]; best = (0., 0, 37.5); P_ = np.ascontiguousarray(P.reshape(-1, 3)); g = 30.; w = (np.arange(N) + .5) * 2 * half / N - half
    if floor: P_ = np.concatenate([P_, np.array([(-g, -g, 0), (g, -g, 0), (g, g, 0), (-g, -g, 0), (g, g, 0), (-g, g, 0)], np.float32) - at * np.array([0, 0, 1], np.float32)]); kind = np.r_[kind, [2 if b is None else 0] * 2]
    for turn, pitch, k_ in VIEWS:
        t, p = math.radians(turn), math.radians(pitch); d = V(math.cos(t) * math.cos(p), math.sin(t) * math.cos(p), math.sin(p)); r = V(-math.sin(t), math.cos(t), 0); up = np.cross(d, r); S = P_ @ np.stack([r, up, d], 1).astype(np.float32); S[:, :2] = (S[:, :2] / half + 1) * N / 2; S[:, 2] += 100; S = S.reshape(-1, 3, 3)
        x, y = S[..., 0], S[..., 1]; on = np.nonzero((np.maximum(np.maximum(x[:, 0], x[:, 1]), x[:, 2]) > 0) & (np.minimum(np.minimum(x[:, 0], x[:, 1]), x[:, 2]) < N) & (np.maximum(np.maximum(y[:, 0], y[:, 1]), y[:, 2]) > 0) & (np.minimum(np.minimum(y[:, 0], y[:, 1]), y[:, 2]) < N))[0]
        S, k = np.ascontiguousarray(S[on]), np.r_[kind[on], 0]; which = np.empty(N * N, np.int32); share, z = np.empty((N * N, 2), np.float32), np.empty(N * N, np.float32); p_ = lambda q: q.ctypes.data_as(ctypes.c_void_p); stage.drawer().draw(len(S), p_(S), N, N, p_(which), p_(share), p_(z)); k, z = k[which].reshape(N, N), z.reshape(N, N) - 100
        line = []
        for (u, v, zu, zv), (i, j) in (((k[1:], k[:-1], z[1:], z[:-1]), (1, 0)), ((k[:, 1:], k[:, :-1], z[:, 1:], z[:, :-1]), (0, 1))): y, x = np.nonzero((u * v == 2) & (np.abs(zu - zv) < .25)); line.append(w[x, None] * r + w[y, None] * up + zu[y, x, None] * d)
        line = np.concatenate(line); ok = np.linalg.norm(line, axis=1) < half
        if joint is not None: ok &= np.linalg.norm(line + at - joint, axis=1) > 1.4
        line = ok.sum() * 2 * half / N / 1.3 * k_
        if line > best[0]: best = (float(line), turn, pitch)
        if line > .9: break
    return best

# ---------------------------------------------------------------- what is a fault
SEEN, LONG, DEEP, LINE = .25, .2, .5, .6    # from this depth on, and this length of the line where two things meet, an eye sees it; longer than this, or deeper, is among the worst
SOFT, PRESSED = .35, .75                    # cloth gives way, and a hand to what it holds; more so the shoulder on which a weapon rests, in a ball round its joint, and a hand that lies on the body
from rig import PRESSED_IN
GROUND, FLOATS, OFF = .7, .25, .3           # a hand's breadth in the ground (who lies dead is pressed `PRESSED_IN` deeper into it: `lies_low` in moves_falls.py); a dead man above it (his trunk may lie on his arms, but not higher than 1.2); a hand away from what it holds
IN_THE_AIR = ('free_fall', 'chute_opens', 'hang', 'hang_dead', 'flail', 'blown_up', 'climb', 'slide_down')
WORDS = {'trunk': 'trunk', 'head': 'head', 'arm_l': 'left arm', 'arm_r': 'right arm', 'hand_l': 'left hand', 'hand_r': 'right hand', 'leg_l': 'left leg', 'leg_r': 'right leg', 'weapon': 'weapon', 'load': 'load', 'other': 'other hand\'s', 'pack': 'pack', 'bag': 'bag'}
def called(p): w = WORDS.get(p.limb, p.limb); n = p.part.name; return w if n == w else f'{w} ({n})'
class Fault:
    def __init__(s, move, n, seconds, deep, words, at, pieces, view, again=False, pair=None): s.move, s.n, s.seconds, s.deep, s.words, s.at, s.pieces, s.view, s.pair = move, n, seconds, deep, words, at, pieces, view, pair or words; s.again = again
    worst = property(lambda s: s.seconds > LONG or s.deep > DEEP)
    weight = property(lambda s: s.deep * (1 if s.again else s.seconds / (s.seconds + LONG)))          # what is over in a blink counts less, what comes again with each round does not
    def __str__(s): return f"{s.move.split('/')[1]} {s.n / RATE:.2f} s, {s.deep:.2f} " + ('high' if 'above' in s.words else f'deep for {s.seconds:.1f} s')
def times(row, most):
    """Each time in which a row is above `most`, as its pictures; short gaps do not count."""
    on = np.nonzero(row > most)[0]; return np.split(on, np.nonzero(np.diff(on) > 4)[0] + 1) if len(on) else []

def clashes(man, moves, name):
    """The faults of one movement, and how many more there are that one sees from no side."""
    R, T, pose, size = frames(moves, name); X = man.posed(R, T); n = len(R); rows = {}; limbs = np.array([p.limb for p in man.pieces]); gone = {l: q < .5 for l, q in size.items()}; out, unseen = [], 0; what = name.split('/')[1]; floor = what not in IN_THE_AIR; joint = {k: pose['arm_' + k][:, :3, 3] for k in 'lr'}
    def tell(row, who, a, b, words, pair, near=None):
        nonlocal unseen
        for q in times(row, SEEN):
            tries = sorted({int(q[np.argmax(row[q])])} | {int(q[i]) for i in np.linspace(0, len(q) - 1, 4).astype(int)}, key=lambda i: -row[i]); best = None          # the deepest picture, or the next in which one sees it
            for i in tries:
                if best and row[i] <= best[0]: break
                p, s_, k, d = who(i); first = a if b is None else np.arange(len(limbs)) == p; second = b if b is None else limbs == man.pieces[s_].limb
                hide = np.array([any(clashing(o, man.pieces[j]) for j in (p, s_) if j is not None) or o.limb in gone and gone[o.limb][i] for o in man.pieces]); skin = man.posed(R[i:i + 1], T[i:i + 1], man.corner, man.corner_weight)[0]
                v = seen(man, skin, X[i, k], first, second, hide, floor, near and pose[near][i, :3, 3])
                if v[0] > LINE: best = (row[i], i, v, (p, s_, k, d))
            if best is None: unseen += 1; continue
            _, i, v, (p, s_, k, d) = best; out.append(Fault(name, i, (q[-1] - q[0] + 1) / RATE, d, words(p, s_), X[i, k], [man.pieces[j] for j in (p, s_) if j is not None], v, moves.all[name]['round'], pair))
    for S, (F, N, d, w) in man.depths(R, T, X):
        e = d - man.rest[S][N]; a = man.piece[N]; index = [man.pieces.index(p) for p in S.pieces]
        own = np.array([[lined(man.pieces[i], p) for p in S.pieces] for i in range(len(man.pieces))]); own = own[a, w]; e, N, F, w, a = e[~own], N[~own], F[~own], w[~own], a[~own]
        for i in np.unique(a):
            p = man.pieces[i]; on = np.nonzero(a == i)[0]
            for b in {p.limb, S.limb} & set(gone): on = on[~gone[b][F[on]]]
            if not len(on): continue
            most = man.gives(p, S, N[on])
            if {p.limb, S.limb} & set(HELD) and {p.limb[:4], S.limb[:4]} & {'trun', 'arm_'}:
                for k in joint: most[np.linalg.norm(X[F[on], N[on]] - joint[k][F[on]], axis=1) < 1.3] = PRESSED
            row = rows.setdefault(tuple(sorted((p.limb, S.limb))), (np.zeros(n), np.full(n, None, object))); f, v = F[on], (e[on] - most + SEEN); o = np.argsort(v); f, v, on = f[o], v[o], on[o]; more = v > row[0][f]; f, v, on = f[more], v[more], on[more]; row[0][f] = v
            for j, k in zip(f, on): row[1][j] = (i, index[w[k]], N[k], float(e[k]))
    for (a, b), (row, who) in rows.items(): tell(row, lambda i: who[i], limbs == a, limbs == b, lambda p, q: f'{called(man.pieces[p])} in {called(man.pieces[q])}', (a, b), joint_of(a, b))
    if floor:
        most = GROUND + PRESSED_IN * (what.startswith(('die', 'crash')) or name.startswith('gas/')); firm = ~np.array([p.cloth for p in man.pieces])                         # a coat may lie in it: to the eye it ends where the ground begins
        for l in sorted(set(limbs[firm])):
            on = np.nonzero(((limbs == l) & firm)[man.piece])[0]; low = -X[:, on, 2].min(1); low = np.where(gone[l], 0, low) if l in gone else low; who = lambda i: (lambda k: (man.piece[k], None, k, float(-X[i, k, 2])))(on[X[i, on, 2].argmin()]); tell(np.where(low > most, low, 0), who, limbs == l, None, lambda p, q: f'{called(man.pieces[p])} in the ground', (l, 'ground'))
    if what.startswith(('die', 'crash')):
        z = X[-1, :, 2]; on = np.nonzero(~np.isin(limbs, HELD)[man.piece])[0]; k = on[z[on].argmin()]; on = np.nonzero(np.isin(limbs, ('trunk', 'pack', 'bag'))[man.piece])[0]; k = on[z[on].argmin()] if z[on].min() > 1.2 else k
        if z[k] > FLOATS: out.append(Fault(name, n - 1, 9., float(z[k]), 'lies above the ground', X[-1, k], [man.pieces[man.piece[k]]], (1, 0, 12)))
    return out, unseen

def skeleton(man, moves, name):
    """What check.py measures on the bare bones, and whether a hand that holds on to the weapon has anything of this man's own weapon in it. Limbs in each other are measured better above."""
    import check; from moves import MOVES
    if name not in MOVES: return ['not in moves.py, so nothing measured of its bones']
    m = MOVES[name](); hasattr(m, 'W') or m.solve(); bad = [b for b in check.check(m)[1] if not any(f' in {limb}' in b for limb, *_ in check.LIMBS)]; R, T, pose, size = frames(moves, name)
    if len(R) != m.n or max(np.abs(pose[b][:, :3, 3] / (REST['hips'][2, 3] / TALL) - m.W[b][0]).max() for b in ('hips', 'head', 'hand_l', 'hand_r', 'foot_l', 'foot_r', 'weapon')) > .1: bad.append('movements.glb has it otherwise than moves.py makes it now; check.py measures moves.py')
    for k, side in (('l', 'left'), ('r', 'right')):
        if f'hand_{k}' not in m.holds or name.endswith('/pack'): continue          # `pack` is `unpack` backwards, and its holds are not
        first, then = m.holds[f'hand_{k}']; brought = size['weapon'].max() < .5 < size['other'].min(); there = np.full(m.n, True) if brought else (size['weapon'] > .5) & (size['other'] < .5); on = np.full(m.n, first.space == 'weapon') & there          # brought: what he is armed with lies on `other`
        for a, b, h, *_ in then: on &= m.t <= a; on |= (m.t >= b) & (h.space == 'weapon') & there
        b = NAMES.index(f'hand_{k}'); x = R[:, b] @ REST['other' if k == 'l' else 'weapon'][:3, 3] + T[:, b]; away = np.full(m.n, 9.)
        for S in man.solids:
            if S.limb in (('other',) if brought else ('weapon', 'load')) and not S.only: B = S.bones[0]; away = np.minimum(away, np.where(size[S.limb] > .5, S.away(np.einsum('fji,fj->fi', R[:, B], x - T[:, B])), 9))
        row = np.where(on[:len(away)], away, 0); i = int(row.argmax())
        if row[i] > OFF and any(S.limb == ('other' if brought else 'weapon') for S in man.solids): bad.append(f'{side} hand {row[i]:.2f} away from the weapon it holds at {i / RATE:.2f} s')
    return bad

# ---------------------------------------------------------------- pictures
SKIN, CLOTH, STIFF, WORN, RED, BLUE = (.42, .36, .27), (.34, .36, .24), (.16, .17, .15), (.30, .25, .17), (.85, .10, .06), (.08, .28, .85)
def look(man, moves, f, size=(480, 480), far=(11, 25)):
    """Two pictures of a fault, near by and the whole man, from the side on which one sees it best: red what the words name first, blue the second."""
    R, T, pose, sizes = frames(moves, f.move); i = f.n; floor = f.move.split('/')[1] not in IN_THE_AIR; X = man.posed(R[i:i + 1], T[i:i + 1], man.corner, man.corner_weight)[0].reshape(-1, 3, 3); things = []
    for j, p in enumerate(man.pieces):
        if any(clashing(p, q) for q in f.pieces) or p.only and p not in f.pieces and not p.only.endswith(':1') and p.only != 'other' and not any(p.only == q.only for q in f.pieces) or p.limb in HELD and sizes[p.limb][i] < .5: continue
        b = p.limb[:4]; colour = RED if p is f.pieces[0] else BLUE if p in f.pieces else STIFF if p.limb in HELD else SKIN if b in ('hand', 'head') else WORN if p.stiff or p.cloth else CLOTH; q = X[man.face == j].reshape(-1, 3).astype(float); things.append((q, np.arange(len(q)).reshape(-1, 3), np.zeros((len(q), 2)), None, V(*colour)))
    if floor: g, e = np.meshgrid(np.arange(-30, 31, 2.), np.arange(-30, 31, 2.)); q = np.stack([np.stack([g + a, e + b, 0 * g], -1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, -1), (1, 1), (-1, 1))], -2).reshape(-1, 3); things.append((q, np.arange(len(q)).reshape(-1, 3), np.zeros((len(q), 2)), np.tile(V(0, 0, 1.), (len(q), 1)), V(.25, .17, .09)))
    at = np.asarray(f.at, float); mid = pose['chest'][i, :3, 3] * .6 + at * .4; return [stage.quick(things, mid if d > 20 else at, f.view[1], d, f.view[2], size, floor=0 if floor else -9) for d in far]

def report(name, movements, folder=None, most=99, wears=None):
    """All of one man, in words; the faults of one pair of things together, the worst first. wears: who has this, with the movements that it brings and the usual ones that it does not."""
    start = time.time(); man = Figure(name, wears); moves = stage.Moves(movements); way = brings_of(man.who)[wears] if wears else man.who.CARRIES; mine = [m for m in moves.all if m.startswith(way + '/')]; mine += [m for m in moves.all if wears and ':' in wears and m.startswith(man.who.CARRIES + '/') and f"{way}/{m.split('/')[1]}" not in moves.all]; pairs, unseen, bones = {}, 0, []
    for m in mine:
        faults, u = clashes(man, moves, m); unseen += u; bones += [f"  {m.split('/')[1]}: {b}" for b in skeleton(man, moves, m)]
        for f in faults: pairs.setdefault(f.pair, []).append(f)
    pairs = sorted((sorted(v, key=lambda f: -f.weight) for v in pairs.values()), key=lambda v: -v[0].weight)
    print(f"{name} ({way}): {len(mine)} movements, {sum(round(moves.all[m]['seconds'] * RATE) + 1 for m in mine)} pictures, {time.time() - start:.0f} s. {len(pairs)} things go through each other, {sum(v[0].worst for v in pairs)} of them among the worst; {unseen} more times that no side shows")
    for i, v in enumerate(pairs): print(f"{i + 1:3} {'WORST' if v[0].worst else '     '} {v[0].words}: {v[0]}" + ''.join(f'; {f}' + (f' ({f.words})' if f.words != v[0].words else '') for f in v[1:]))
    clean = [m.split('/')[1] for m in mine if not any(f.move == m for v in pairs for f in v) and not any(b.startswith(f"  {m.split('/')[1]}:") for b in bones)]; print(' nothing found in:', ', '.join(clean) or '-')
    if bones: print(' of his bones (check.py):'); print('\n'.join(bones))
    if folder:
        os.makedirs(folder, exist_ok=True)
        for i, v in enumerate(pairs[:most]): stage.sheet(f"{folder}/{name}{'-' + way if wears else ''}-{i + 1:02}.png", [look(man, moves, v[0])])
    return pairs

if __name__ == '__main__':
    words = sys.argv[1:]; value = lambda w, other=None: words[words.index(w) + 1] if w in words else other; kept = {k: v.copy() for k, v in REST.items()}
    for name in [w for i, w in enumerate(words) if not w.startswith('--') and (not i or words[i - 1] not in ('--moves', '--look'))]:
        name = os.path.basename(name).removesuffix('.py')
        for wears in [None, *brings_of(importlib.import_module(name))]: REST.update({k: v.copy() for k, v in kept.items()}); report(name, value('--moves', os.path.join(HERE, '../../../models/men/movements.glb')), value('--look'), wears=wears)
