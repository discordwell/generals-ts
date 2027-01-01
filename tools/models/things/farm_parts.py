# What the machines of farm, building site and harbour are made with: a tyre with lugs, old paint, window panes, rods and lattices. And `hang`, for a beast or a man whose skin the game moves by its own bones.
import json, struct
import numpy as np
from things.things import *
from vehicles.kit import FLIP, SOOT

RUBBER, LUG, INSIDE = rgb(66, 62, 56), rgb(134, 126, 108), rgb(32, 32, 32)
IRON, PALE_IRON, GREASE = rgb(74, 74, 72), rgb(158, 156, 148), rgb(46, 43, 39)
EARTH, BROWN, BARE = rgb(122, 96, 62), rgb(104, 66, 38), rgb(152, 134, 114)


def machine(size=512, **look): return Thing(size=size, **{**dict(bright=1.2, side=.8, deep=.42), **look})


# ---------------------------------------------------------------- shapes
def rod(a, b, r, cols=4, r2=None):
    """A straight bar from a to b with open ends, which stand in something: 2 triangles a side."""
    M = along(a, b)[:3]; x = np.array([0, float(np.linalg.norm(V(*b) - V(*a)))]); t = np.radians(np.arange(cols) * 360 / cols + 180 / cols); k = np.array([r, r if r2 is None else r2]); net = np.stack([np.stack([np.full(cols, x[i]), np.cos(t) * k[i], np.sin(t) * k[i]], 1) for i in (0, 1)])
    return [s for s in soft(net @ M[:, :3].T + M[:, 3], True)]

def rods(v, ways, r, paint, cols=4, groups=1, at=None, **k):
    """Many bars that share one piece of the picture, or as many as `groups`, each of which then has the paint and the shade of its own first bar."""
    ways = [(V(*a), V(*b)) for a, b in ways]; each = max(1, -(-len(ways) // groups))
    for some in (ways[i:i + each] for i in range(0, len(ways), each)):
        size = [np.linalg.norm(b - a) for a, b in some]; top = max(size); v.add(rod((0, 0, 0), (top, 0, 0), r, cols), paint, [(np.eye(4) if at is None else at) @ along(a, b) @ np.diag([q / top, 1, 1, 1]) for (a, b), q in zip(some, size)], **k)

def rope(v, a, b, r, colour, rust=0.):
    """A steel rope that stands tight between two places, as thick and as pale as it must be to be seen from where one plays."""
    a, b = V(*a), V(*b); v.add(rod((0, 0, 0), (float(np.linalg.norm(b - a)), 0, 0), r, 6), lambda c: (c.lay(c.all, colour * (1 + .2 * (cloud(c.P, .3, 41, 2)[:, None] - .5))), c.lay(rust * step(.45, .65, cloud(c.P, .22, 42, 2)), BROWN * 1.2), np.subtract(c.lies, 1, out=c.lies)), along(a, b), fine=.6)

def truss(a, b, half, bays, up=(0, 0, 1)):
    """The bars of a lattice from a to b, square, `half` wide to each side (one number, or one for each end): its four long ones, and those that go to and fro between them."""
    a, b = V(*a), V(*b); x = unit(b - a); y = unit(np.cross(up, x)); z = np.cross(x, y); h = np.broadcast_to(half, 2); at = lambda t, s, u: a + (b - a) * t + (y * s + z * u) * (h[0] + (h[1] - h[0]) * t); long, cross = [], []
    for s, u in ((1, 1), (-1, 1), (-1, -1), (1, -1)): long.append((at(0, s, u), at(1, s, u)))
    for i in range(bays):
        t, n = i / bays, (i + 1) / bays; k = 1 if i % 2 else -1
        for s in (1, -1): cross.append((at(t, s, -k), at(n, s, k)))
        cross += [(at(t, k, 1), at(n, -k, 1)), (at(t, -k, -1), at(n, k, -1))]
    return long, cross

def tyre(v, places, r, wide, paint, lugs=14, hub=.62, names=None, deep=.3, bolts_=6, pale=1.):
    """Wheels of a tractor at `places` on the left and the right, outer side outwards: bars of rubber that stand out and meet in the middle, a flat wall, and a painted dish with its bolts. names: the game's part for each of them, in the same order. pale: how dusty the rubber is."""
    h, n = wide / 2, lugs * 2; a = np.arange(n) * 2 * np.pi / n; step_ = 2 * np.pi / lugs; rows = []
    for y, q, lug, turn in ((-h * .78, hub * r, 0, 0), (-h, .84 * r, 0, 0), (-h * .84, r, 1, 1), (-h * .1, r * .985, 1, 0), (h * .1, r * .985, 1, 0), (h * .84, r, 1, 1), (h, .84 * r, 0, 0), (h * .78, hub * r, 0, 0)):
        t = a + turn * step_ * .5; k = np.where(np.arange(n) % 2 == 0, 1, 1 - .085 * lug); rows.append(np.stack([np.full(n, y), np.cos(t) * q * k, np.sin(t) * q * k], 1))
    def rubber(c):
        q, w = np.hypot(c.b, c.c), np.arctan2(c.c, c.b); s = np.clip(np.abs(c.a) / h, 0, 1); t = (w / step_ - .5 * np.clip((s - .1) / .74, 0, 1)) % 1; on = step(.34, .2, np.abs((t + .5) % 1 - .5)); tread = step(.86, .9, q / r)
        c.lay(c.all, RUBBER * 1.25); c.lay(tread, RUBBER * 1.05); c.lay(tread * on, LUG); c.lay((1 - tread) * band(hub + .03, hub + .09, q / r, .02), RUBBER * .6); c.lay((1 - tread) * .5 * step(.45, .65, cloud(c.P, .6, 4, 2)), LUG); c.col = c.col * pale; c.rough[:] = .95
    def dish(c):
        q = np.hypot(c.b, c.c) / (r * hub); paint(c) if callable(paint) else c.lay(c.all, paint); w = np.arctan2(c.c, c.b) * bolts_ / 2 / np.pi; d = np.hypot((q - .48) * r * hub, ((w + .5) % 1 - .5) * 2 * np.pi / bolts_ * q * r * hub)
        c.col = c.col * (1 - .5 * np.exp(-((q - .97) / .05) ** 2) - .4 * np.exp(-((q - .34) / .04) ** 2) + .2 * band(.84, .93, q, .03))[:, None]; c.lay(step(.16, .1, d / (r * hub) * 1.3), INSIDE)
    M = [put(p, LEFT) if p[1] > 0 else FLIP @ put((p[0], -p[1], p[2]), LEFT) for p in places]; go = (lambda *q, **k: v.each(names, v.add, *q, at=M, **k)) if names else (lambda *q, **k: v.add(*q, at=M, **k)); m = r * hub
    go(soft(np.array(rows), True), rubber, fine=.62); go(lathe([(h * .8, m), (h * .8 - deep * r, m * .8), (h * .8 - deep * r, m * .36), (h * .8 - deep * r * .4, m * .3), (h * .8 - deep * r * .4, 0)], 12, 0.), dish, fine=.8); go(lathe([(-h * .78, m), (-h * .7, 0)], 8, 0.), INSIDE, fine=.3)
    v.tyres += [(p[0], p[1], wide, r) for p in places if p[1] > 0]

def wheels_free(v):
    """Stops the work when something stands in the rubber of a wheel that the game turns: its lugs would come through there and flicker (a torn mudguard did that). Looks at 91 spots on each face."""
    turn = lambda p: (p.part if isinstance(p.part, str) else p.part[0]).startswith('TIRE'); spots = []
    for p in v.pieces:
        if turn(p): continue
        for sh in p.sheets:
            for M in p.places: T = (sh.at @ M[:3, :3].T + M[:3, 3])[sh.tri]; spots += [np.einsum('sk,tkj->tsj', np.array([(i, j, 12 - i - j) for i in range(13) for j in range(13 - i)]) / 12, T).reshape(-1, 3)]
    P = np.concatenate(spots); hubs = []
    for p in v.pieces:
        for M in p.places if turn(p) else []: q = np.abs(np.concatenate([sh.at for sh in p.sheets]) @ M[:3, :3].T); hubs.append((M[:3, 3], np.hypot(q[:, 0], q[:, 2]).max(), q[:, 1].max()))
    for at, r, h in hubs:
        q = np.hypot(P[:, 0] - at[0], P[:, 2] - at[2]); bad = (np.abs(P[:, 1] - at[1]) < h) & (q < r + .05) & (q > .75 * r) & (r > .5)
        if bad.any(): raise ValueError(f'{bad.sum()} spots stand in the wheel at {at.round(1)}, the first at {P[bad][0].round(1)}')
    return v

def smooth_tyre(v, at, r, wide, paint, cols=14):
    """Wheels of a lift on both sides, which stand still: solid rubber with slits across, and a dished face."""
    h, m = wide / 2, r * .62
    def skin(c):
        q = np.hypot(c.b, c.c); w = np.arctan2(c.c, c.b) * cols / np.pi; paint(c); c.lay(step(m - .02, m + .05, q), RUBBER * .95); c.lay((q > r * .93) * band(.3, .62, w % 1, .1) * step(.1, .2, np.abs(c.a) / h), RUBBER * .55); c.lay(band(m * 1.02, r * .86, q, .05) * .5 * step(.45, .6, cloud(c.P, .7, 3, 2)), LUG * .8)
        c.col = c.col * (1 - .5 * np.exp(-((q - m) / .1) ** 2) - .35 * np.exp(-((q - m * .36) / .09) ** 2))[:, None]; k = np.arctan2(c.c, c.b) * 3 / np.pi; c.lay(step(.13 * r, .09 * r, np.hypot(q - m * .66, ((k + .5) % 1 - .5) * np.pi / 3 * q)) * .8, INSIDE)
    v.add(lathe([(-h, m), (-h, r * .9), (-h * .8, r), (h * .8, r), (h, r * .9), (h, m), (h - .12 * r, m * .9), (h - .12 * r, m * .4), (h - .02 * r, m * .3), (h - .02 * r, 0)], cols, 0.), skin, [put(p, LEFT) for p in at], both=True); v.tyres += [(x, y, wide, r) for x, y, _ in at]

def ring4(x, y, z): return [(x[1], y, z), (x[0], y, z), (x[0], -y, z), (x[1], -y, z)]


# ---------------------------------------------------------------- paint
def old(base, pale=None, rust=.4, rub=.55, fade=.12, dirt=.35, seed=0, wide=.16, rough=.65):
    """Paint of a machine that has stood outside for twenty years: bleached where it looks up, large soft fields, runs of dirt down its walls, rubbed pale along its edges, and rust that eats in from below. Nothing in it is narrower than what one sees from where one plays, or so soft that it does no harm."""
    pale = base * 1.28 + .04 if pale is None else pale
    def skin(c):
        up = step(.3, .95, c.N[:, 2]); c.lay(c.all, base * (1 + .16 * (cloud(c.P, .16, seed, 2)[:, None] - .5))); c.lay(up * fade * 2 * step(.35, .7, cloud(c.P, .22, seed + 2, 2)), pale)
        wall = step(.75, .45, np.abs(c.N[:, 2])); c.lay(dirt * wall * step(.5, .72, cloud(c.P * V(1, 1, .16), .75, seed + 3, 2)), mix(c.col, BROWN * .7, .55))
        k = cloud(c.P, .42, seed + 7, 3) + .10 * np.exp(-(c.edge / .45) ** 2) + .05 * wall; c.lay(rust * step(.58, .70, k), BROWN); c.lay(rub * np.exp(-(c.edge / wide) ** 2) * step(.4, .56, cloud(c.P, .5, seed + 9, 2)) * (.35 + .65 * up), pale); c.rough[:] = rough
    return skin

def steel(base=IRON, rust=.35, seed=0): return old(base, base * 1.5, rust, .5, .1, .3, seed, rough=.6)

def seam(c, *ways, w=.09, k=.55):
    for d in ways: c.col = c.col * (1 - k * np.exp(-(d / w) ** 2))[:, None]

def pane(c, u, v, box, r=.25, deep=rgb(38, 50, 58), sky=rgb(146, 164, 172), who=None, broken=False):
    """A window in a wall: u to the side, v up. Its rubber is dark, the sky lies in it above, and a broad pale gleam goes across. Snow stays off. who: a mask of what one sees behind it. broken: it is black inside, and only splinters stand in the frame."""
    a, b, lo, hi = box; d = np.maximum(np.maximum(a - u, u - b), np.maximum(lo - v, v - hi)); cu, cv = np.clip(u, a + r, b - r), np.clip(v, lo + r, hi - r); d = np.where((u > a + r) & (u < b - r) | (v > lo + r) & (v < hi - r), d, np.hypot(u - cu, v - cv) - r); t = np.clip((v - lo) / (hi - lo), 0, 1)
    c.lay(step(.16, .06, d), INSIDE); on = step(.02, -.06, d); c.lay(on, mix(np.broadcast_to(deep, c.col.shape), sky, .12 + .5 * t ** 1.6)); 
    if broken: w = np.arctan2(v - (lo + hi) / 2, u - (a + b) / 2); tooth = .55 + .45 * np.abs((w * 1.9 + .3 * np.sin(w * 3)) % 1 - .5) * 2; c.lay(on * step(-.34 * tooth, -.34 * tooth - .07, d), rgb(20, 21, 22)); c.rough = np.where(on > .5, .6, c.rough); return on
    if who is not None: c.lay(on * who, mix(np.broadcast_to(deep, c.col.shape), sky, .1))
    g = (u - a) / (b - a) * .9 - t * .55; c.lay(on * .3 * band(.02, .2, g, .05), sky * 1.12); c.lay(on * .2 * band(.28, .34, g, .03), sky * 1.12); c.rough = np.where(on > .5, .25, c.rough); c.lies -= on
    return on

def sitter(u, v, low, top, wide=1.):
    """What one makes out of a seat through a dull pane, for `who` of `pane`: a soft shade with round shoulders and a rest for the head, u from its middle."""
    k = .55; d = np.hypot(np.maximum(np.abs(u) - wide + k, 0), np.maximum(v - top + k, 0)) - k; head = (np.hypot(u / .62, (v - top - .35) / .5) - 1) * .5; return .55 * step(.16, -.3, np.minimum(d, head)) * step(low - .3, low + .3, v)

def burning(places, seed=0, soot=.96, ragged=.6):
    """What fires have left round places (x, y, z, radius): black at the heart, thin smoke further out, brown and bare metal at the rim. Goes over any paint: burning(..)(skin). ragged: how far its edge runs in and out."""
    def over(paint):
        def skin(c):
            paint(c) if callable(paint) else c.lay(c.all, paint); near = np.max([1 - np.linalg.norm((c.P - V(x, y, z)) * np.where(c.P[:, 2:] > z, (1, 1, .6), (1, 1, 1)), axis=1) / r for x, y, z, r in places], 0); k = 1.3 * near + ragged * (cloud(c.P * V(.7, 1.2, 1), .8, seed + 60, 3) - .5)
            c.lay(.5 * step(-.5, .15, k), SOOT * 1.4); c.lay(.45 * band(-.1, .12, k, .12), rgb(122, 78, 46)); c.lay(soot * step(-.05, .6, k), SOOT * .85); c.rough = np.maximum(c.rough, .9 * step(0, .3, k))
        return skin
    return over


def rag(x, seed=0.):
    """A line from 0 to 1 that goes up and down without order, straight from one whole number to the next: the edge of torn metal."""
    n = np.floor(x); a, b = chance(n, seed), chance(n + 1, seed); return a + (b - a) * (x - n)

def torn(c, u, v, on, holes, soot=.6):
    """Long slits that shells have torn into a wall: each side of them jagged in its own way, black inside, and beside them, here and there, metal from which the fire has taken the paint. holes: (u, v, half width, half height)."""
    for i, (a, b, w, h) in enumerate(holes):
        s, q = 7.3 * i + a, (v - b) / h; open_ = np.clip(1 - np.abs(q) ** 1.7, 0, 1); mid = (rag(v / 2.3, s) - .5) * w * .9; d = np.maximum(mid - w * open_ * (.25 + .9 * rag(v * 1.15, s + 1)) - (u - a), (u - a) - mid - w * open_ * (.25 + .9 * rag(v * .95 + .4, s + 2))) + np.maximum(np.abs(q) - 1, 0) * h
        c.lay(on * soot * step(1.3 * w, .1, d + w * (rag(v * .6, s + 3) - .5)), SOOT); c.lay(on * .85 * band(-.1, .6 * rag(v * .8, s + 4), d, .12) * step(.42, .6, rag(v * .55, s + 5)), BARE); c.lay(on * step(.06, -.08, d), rgb(14, 14, 15)); c.lies -= on * step(.5, 0, d)


# ---------------------------------------------------------------- the shadow
def casts(path, sheets):
    """Lays an object `shadow` into the file (docs/own-models.md): closed simple bodies in place of a lattice, whose own shadow would be a row of dashes. sheets: of `simple`."""
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); B = bytearray(b[28 + n:]); P, N, T, k = [], [], [], 0
    for s in sheets: P.append(s.at); N.append(s.normal); T.append(s.tri + k); k += len(s.at)
    P, N, T = np.concatenate(P), np.concatenate(N), np.concatenate(T); lay = lambda q: np.c_[q[:, 0], q[:, 2], -q[:, 1]].astype('<f4')
    def store(a, kind, code, **more): a = np.ascontiguousarray(a); B.extend(bytes(-len(B) % 4)); J['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=a.nbytes)); B.extend(a.tobytes()); J['accessors'].append(dict(bufferView=len(J['bufferViews']) - 1, componentType=code, count=len(a), type=kind, **more)); return len(J['accessors']) - 1
    at = lay(P); J['meshes'].append(dict(name='shadow', primitives=[dict(attributes=dict(POSITION=store(at, 'VEC3', 5126, min=at.min(0).tolist(), max=at.max(0).tolist()), NORMAL=store(lay(N), 'VEC3', 5126), TEXCOORD_0=store(np.zeros((len(P), 2), '<f4'), 'VEC2', 5126)), indices=store(T.ravel().astype('<u2'), 'SCALAR', 5123), material=0)]))
    J['nodes'].append(dict(name='shadow', mesh=len(J['meshes']) - 1)); J['scenes'][0]['nodes'].append(len(J['nodes']) - 1); J['buffers'][0]['byteLength'] = len(B); B.extend(bytes(-len(B) % 4)); text = json.dumps(J, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(B) + 28) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B))

def simple(rings, M=np.eye(4)):
    """A body out of rings of equally many corners, closed at both ends, as few triangles as can be: for a shadow."""
    P = np.array(rings, float); r, n = P.shape[:2]; at = P.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; j = np.arange(n); k = (j + 1) % n; side = [np.c_[i * n + j, i * n + k, (i + 1) * n + k] for i in range(r - 1)] + [np.c_[i * n + j, (i + 1) * n + k, (i + 1) * n + j] for i in range(r - 1)]
    lids = [np.c_[0 * j[2:] + o, o + j[1:-1], o + j[2:]] for o in (0, (r - 1) * n)]; tri = np.concatenate(side + lids); return [Plain(at, unit(at - at.mean(0)), tri)]

class Plain:
    def __init__(s, at, normal, tri):
        inside = at.mean(0); g = np.cross(at[tri[:, 1]] - at[tri[:, 0]], at[tri[:, 2]] - at[tri[:, 0]]); s.at, s.normal = at, normal; s.tri = np.where(((g * (at[tri].mean(1) - inside)).sum(1) < 0)[:, None], tri[:, ::-1], tri)


# ---------------------------------------------------------------- what the game moves by its bones
def hang(path, joints, held):
    """Hangs the meshes of a file on bones. joints: {name: (place, the bone above)}; the places are those of our own beast in the pose in which it is made, and the game's bones lie within half a unit of them. held: {mesh: f(places) -> {bone: share of each corner}}; shares may be of any size, the four largest count."""
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); B = bytearray(b[28 + n:]); names = list(joints); lay = lambda p: [float(p[0]), float(p[2]), -float(p[1])]
    def store(a, kind, code): a = np.ascontiguousarray(a); B.extend(bytes(-len(B) % 4)); J['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=a.nbytes)); B.extend(a.tobytes()); J['accessors'].append(dict(bufferView=len(J['bufferViews']) - 1, componentType=code, count=len(a), type=kind)); return len(J['accessors']) - 1
    first = len(J['nodes']); J['nodes'] += [dict(name=k, translation=[q - p for q, p in zip(lay(joints[k][0]), lay(joints[joints[k][1]][0]) if joints[k][1] else (0, 0, 0))]) for k in names]
    for i, k in enumerate(names):
        if joints[k][1]: J['nodes'][first + names.index(joints[k][1])].setdefault('children', []).append(first + i)
    J['scenes'][0]['nodes'] += [first + i for i, k in enumerate(names) if not joints[k][1]]; back = np.array([np.r_[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -V(*lay(joints[k][0])), 1] for k in names], '<f4'); J['skins'] = J.get('skins', []) + [dict(joints=[first + i for i in range(len(names))], inverseBindMatrices=store(back, 'MAT4', 5126))]
    for node in J['nodes'][:first]:
        if node['name'] not in held: continue
        at = J['meshes'][node['mesh']]['primitives'][0]['attributes']; a = J['accessors'][at['POSITION']]; P = np.frombuffer(bytes(B), '<f4', a['count'] * 3, J['bufferViews'][a['bufferView']]['byteOffset']).reshape(-1, 3).astype(float); P = np.c_[P[:, 0], -P[:, 2], P[:, 1]]
        W = np.zeros((len(P), len(names)))
        for k, share in held[node['name']](P).items(): W[:, names.index(k)] += share
        top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); at['JOINTS_0'] = store(np.where(w > 0, top, 0).astype('<u2'), 'VEC4', 5123); at['WEIGHTS_0'] = store((w / w.sum(1, keepdims=True)).astype('<f4'), 'VEC4', 5126); node['skin'] = len(J['skins']) - 1
    J['buffers'][0]['byteLength'] = len(B); B.extend(bytes(-len(B) % 4)); text = json.dumps(J, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(B) + 28) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B))
