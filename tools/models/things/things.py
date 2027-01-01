# What the small things of the maps are made with (docs/own-models.md): crates, drums, fences, sandbags, rocks, wrecks. They stand on the toolbox of the vehicles and add what those do not need: small pictures, parts that the game takes away
# one by one, fences with holes, stones.
import json, struct
import numpy as np
from vehicles import kit
from vehicles.kit import (LEFT, RUST, UP, V, Sheet, Vehicle, about, along, band, cloud, face, gaps, grid, lathe, mix, put, rgb, soft, solid, step, turned, unit)

WOOD, PALE_WOOD, DARK_WOOD, TAN = rgb(138, 108, 66), rgb(182, 156, 108), rgb(110, 84, 54), rgb(196, 164, 104)


class Thing(Vehicle):
    """A Vehicle that stands still. size: points of its picture. holes: where `c.team` is painted one sees through it. loose: the game takes its parts away one by one, so no face is left out because another part hides it, and no part is darker because of its neighbours. snow: how much of the snow and sand that the map has stays on it; little where people look for its colour."""
    def __init__(v, coat=None, size=256, holes=False, loose=False, snow=1., **look):
        super().__init__(coat if callable(coat) else kit.men.plain(rgb(150, 145, 130) if coat is None else coat)); v.size, v.holes, v.loose, v.snow = size, holes, loose, snow; v.on('ROOTTRANSFORM')
        v.look.update(dict(side=.74, deep=.36, rim=.14, dusty=.14, bright=1.)); v.look.update(look)
    def each(v, names, call, *a, **k):
        """The same call, whose places in `at` belong each to a part of its own."""
        n = len(v.pieces); call(*a, **k)
        for p in v.pieces[n:]: p.part = list(names)

class Alone(kit.Sky):
    """The sky of a `loose` thing: each part is as dark as if it stood on the ground by itself, darker towards its foot."""
    def of(s, at, normal, turns, *a, **k): return .45 + .55 * step(-.5, 3., at[:, 2] - s.hull[..., 2].min()) * (.75 + .25 * step(-.2, .9, normal[:, 2]))

def undersides(v, sky):
    """In place of `drop_hidden` for what is loose: only what looks down goes."""
    for p in v.pieces:
        for sh in p.sheets: g = unit(np.cross(sh.at[sh.tri[:, 1]] - sh.at[sh.tri[:, 0]], sh.at[sh.tri[:, 2]] - sh.at[sh.tri[:, 0]])) @ p.places[0][2, :3]; sh.tri = sh.tri[g > -.6]
        p.sheets = [sh for sh in p.sheets if len(sh.tri)]

def halved(v):
    """What is much longer than the picture could take is cut in two, so that one long band does not make all the rest small."""
    size = lambda sh: np.ptp(sh.flat[sh.tri].reshape(-1, 2), axis=0); room = .45 * np.sqrt(sum(np.prod(size(sh)) * p.fine ** 2 for p in v.pieces for sh in p.sheets))
    for p in v.pieces:
        todo, done = list(p.sheets), []
        while todo:
            sh = todo.pop(); long = size(sh); k = long.argmax(); mid = sh.flat[sh.tri][:, :, k].mean(1); low = mid < (sh.flat[sh.tri][:, :, k].min() + sh.flat[sh.tri][:, :, k].max()) / 2
            if long[k] * p.fine < room or low.all() or not low.any(): done.append(sh); continue
            for on in (low, ~low): q = Sheet.__new__(Sheet); q.at, q.normal, q.flat, q.edge, q.tri = sh.at, sh.normal, sh.flat, sh.edge, sh.tri[on]; todo.append(q) if np.ptp(size(q)) < np.ptp(long) + 1 and size(q)[k] < long[k] * .9 else done.append(q)
        p.sheets = done

TOOLBOX = kit.SIZE, kit.Sky, kit.drop_hidden, kit.lying
def finish(v, path, name, replaces, grey=False):
    """Paints it and writes the file. Out: how many triangles it has, and its size."""
    at = np.concatenate([sh.at @ M[:3, :3].T + M[:3, 3] for p in v.pieces for sh in p.sheets for M in p.places]); kit.SIZE = v.size; kit.Sky = Alone if v.loose else TOOLBOX[1]; kit.drop_hidden = lambda v, sky: ((undersides if v.loose else TOOLBOX[2])(v, sky), halved(v))
    kit.lying = lambda c, a: TOOLBOX[3](c, a) * v.snow; TOOLBOX[1].SCALE = min(20., .94 * TOOLBOX[1].ROOM / np.linalg.norm(np.ptp(at, axis=0)))
    picture, facts = kit.finish(v, grey)
    v.pieces = [q for p in v.pieces for q in ([p] if isinstance(p.part, str) else [kit.Piece(part, p.turns, p.sheets, [M], p.paint, p.fine) for part, M in zip(p.part, p.places, strict=True)])]
    parts = kit.meshes(v)
    if v.holes: picture = np.dstack([picture[..., :3], 1 - picture[..., 3]])
    kit.write(path, parts, picture, facts, name, kit.extras(v, replaces)); recast(path, v.holes); kit.SIZE, kit.Sky, kit.drop_hidden, kit.lying = TOOLBOX
    return sum(len(q[3]) for q in parts.values()), np.ptp(at, axis=0).round(1)

def recast(path, holes):
    """No small thing wears the army's colour: its alpha says where a hole is, or nothing."""
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); m = J['materials'][0]; m['name'] = m['name'].removesuffix('_army'); J['asset']['generator'] = 'tools/models/things'
    if holes: m.update(alphaMode='MASK', alphaCutoff=.3)
    text = json.dumps(J, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(b) - n) + struct.pack('<I4s', len(text), b'JSON') + text + b[20 + n:])


# ---------------------------------------------------------------- shapes
def block(a, b, c, w=.22, top=0.):
    """A box a by b by c that stands on 0, its edges cut off by w."""
    r = lambda g, z: [(a / 2 - g, b / 2 - g, z), (-a / 2 + g, b / 2 - g, z), (-a / 2 + g, -b / 2 + g, z), (a / 2 - g, -b / 2 + g, z)]; return solid([r(0, 0), r(top, c)], w)

def stone(rx, ry, rz, seed, cuts=13, soft_=.16, blunt=.42):
    """A rock that stands on 0 and goes a little below it: a lump from which flat pieces have been knocked off. blunt: little makes a peak, much a boulder."""
    g = np.random.default_rng(seed); R = V(rx, ry, rz); faces = [[V(*q) for q in f] for f in ([(1, -1, -1), (1, 1, -1), (1, 1, 1), (1, -1, 1)], [(-1, 1, -1), (-1, -1, -1), (-1, -1, 1), (-1, 1, 1)], [(1, 1, -1), (-1, 1, -1), (-1, 1, 1), (1, 1, 1)], [(-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1)], [(-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)], [(-1, 1, -1), (1, 1, -1), (1, -1, -1), (-1, -1, -1)])]
    for i in range(cuts):
        a, z = i * 2.39996 + g.uniform(-.6, .6), g.uniform(.05, .55) if i < cuts * (.9 - .6 * blunt) else g.uniform(.6, .97); n = unit(V(np.cos(a) * np.sqrt(1 - z * z), np.sin(a) * np.sqrt(1 - z * z), z)); d = g.uniform(.58, .8) + blunt * z * g.uniform(.2, .6); made, rim = [], []
        for f in faces:
            k = [q @ n - d for q in f]; out = []
            for (p, s), (q, t) in zip(zip(f, k), zip(f[1:] + f[:1], k[1:] + k[:1])):
                if s <= 0: out.append(p)
                if (s < 0) != (t < 0) and s != t: x = p + (q - p) * s / (s - t); out.append(x); rim.append(x)
            if len(out) > 2: made.append(out)
        if len(rim) > 2:
            m = np.mean(rim, 0); x = unit(np.cross(n, (0, 0, 1) if abs(n[2]) < .9 else (1, 0, 0))); y = np.cross(n, x); rim = sorted(rim, key=lambda q: np.arctan2((q - m) @ y, (q - m) @ x)); lid = [q for j, q in enumerate(rim) if np.linalg.norm(q - rim[j - 1]) > 1e-6]
            if len(lid) > 2: made.append(lid)
        faces = made
    out, mid = [], V(0, 0, 0)
    for f in faces:
        P = np.array([q for j, q in enumerate(f) if np.linalg.norm((q - f[j - 1]) * R) > 1e-3])
        if len(P) < 3: continue
        P = P * R + V(0, 0, rz * .72); P[:, 2] = np.maximum(P[:, 2], -.16 * rz); n = unit(kit.area(P))
        if n @ (P.mean(0) - V(0, 0, rz * .6)) < 0: P, n = P[::-1], -n
        if n[2] < -.55 or not np.isfinite(n).all(): continue
        sh = face(P, n); sh.normal = unit(sh.normal * (1 - soft_) + unit((P - V(0, 0, rz * .5)) / R ** 1.2) * soft_); out.append(sh)
    return out

def sack(a, b, c, seed=0, rows=(0, .1, .36, .64, .9, 1), cols=8):
    """A filled sack a by b by c, its middle at 0, flat where it lies, with ends that are drawn together."""
    g = np.random.default_rng(seed); t = np.radians(np.arange(cols) * 360 / cols + 22.5); sq = lambda q: np.sign(q) * np.abs(q) ** .62; net = []
    for u in rows: k = (1 - abs(2 * u - 1) ** 3.2) ** .5 * .92 + .08; d = g.uniform(-.05, .05, 2); net.append(np.stack([np.full(cols, (u - .5) * a), (sq(np.cos(t)) * k * .54 + d[0]) * b, (sq(np.sin(t)) * (.35 + .65 * k) * .54 + d[1]) * c], 1))
    return soft(np.array(net), True)


# ---------------------------------------------------------------- paint
def walls(c, half):
    """On a `block`: the place on the face that one looks at, across and up from its middle, half its width and height, and which face it is (0 and 1 the walls, 2 the top)."""
    k = np.abs(c.LN).argmax(1); a, b, h = half; z = c.c - h; return np.where(k == 0, c.b, c.a), np.where(k == 2, c.b, z), np.where(k == 0, b, a), np.where(k == 2, b, h), k

def chance(*n):
    """A number from 0 to 1 that is always the same for the same whole numbers."""
    q = np.sin(sum(a * k for a, k in zip(n, (12.9898, 78.233, 37.719)))) * 43758.5453; return q - np.floor(q)

def boards(c, u, v, wide, wood, seed=0, seam=.12, tone=.34):
    """Boards along v, each a little lighter or darker than the next one, with the grain of wood along them."""
    n = np.floor(u / wide); t = u / wide - n; c.lay(c.all, wood); k = 1 + tone * (chance(n, seed) - .5) + .16 * (cloud(np.c_[u * 1.6, v * .22 + n * 7, u * 0 + seed], 1, seed, 2) - .5)
    c.col = c.col * (k * (1 - .5 * np.exp(-(np.minimum(t, 1 - t) * wide / seam) ** 2)))[:, None]

def timber(half, wood=WOOD, frame=PALE_WOOD, wide=1.1, board=1.5, cross=1, seed=0):
    """The paint of a wooden crate: boards, a frame of laths round each face, and as many laths across it as `cross` says, none to two. Each lath has a dark line beside it, as if it lay on the boards."""
    def skin(c):
        u, v, U, W, k = walls(c, half); boards(c, u, v, board, wood, seed + 3); near = np.minimum(U - np.abs(u), W - np.abs(v)); a, b = (U - wide), (W - wide); long = np.hypot(a, b)
        slant = [np.abs(u * b - v * a) / long, np.abs(u * b + v * a) / long]; lath = np.where(near < wide, wide - near, wide * .48 - np.min(slant[:int(cross)], 0) if cross else wide - near); c.col = c.col * (1 - .32 * np.exp(-((lath + .12) / .2) ** 2) * (lath < .05))[:, None]; on = step(-.04, .06, lath)
        c.lay(on, frame * (1 + .1 * (cloud(c.L, .5, seed + 9, 2)[:, None] - .5))); corner = np.hypot(U - np.abs(u) - wide * .5, W - np.abs(v) - wide * .5); c.col = c.col * (1 - .45 * step(.3, .16, corner))[:, None]
    return skin

def sheet_metal(half, base, frame=None, wide=.8, ribs=0., seed=0, stripe=None):
    """The paint of a metal case: a raised frame round each face, ribs in it if wanted, and a band of another colour."""
    frame = base * 1.16 if frame is None else frame
    def skin(c):
        u, v, U, W, k = walls(c, half); near = np.minimum(U - np.abs(u), W - np.abs(v)); c.lay(c.all, base * (1 + .1 * (cloud(c.L, .3, seed, 2)[:, None] - .5)))
        if ribs: c.col = c.col * (1 + .15 * np.sin(u / ribs * 2 * np.pi) * (k < 2))[:, None]
        if stripe is not None: c.lay(band(-.12, .2, v / W, .05) * (np.abs(u) < U * .55) * (k < 2), stripe)
        c.lay(step(wide + .05, wide - .05, near), frame); c.col = c.col * (1 - .4 * np.exp(-((near - wide - .1) / .16) ** 2))[:, None]; c.rough[:] = .6
    return skin

def worn(c, where, colour=RUST, seed=0, size=.45, much=.6, edge=.5):
    """Rust or dirt in soft spots, and along edges. where: a mask."""
    k = cloud(c.L, size, seed + 40, 3) + .12 * np.exp(-(c.edge / edge) ** 2); c.lay(much * step(.5, .68, k) * where, colour)
