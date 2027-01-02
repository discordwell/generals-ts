# What the small things of the maps are made with (docs/own-models.md): crates, drums, fences, sandbags, rocks, wrecks. They stand on the toolbox of the vehicles and add what those do not need: small pictures, parts that the game takes away
# one by one, fences with holes, stones.
import json, struct
from itertools import combinations
import numpy as np
from vehicles import kit
import smaller
from vehicles.kit import (LEFT, RUST, UP, V, Sheet, Vehicle, about, along, band, cloud, face, gaps, grid, lathe, mix, put, rgb, soft, solid, step, turned, unit)

WOOD, PALE_WOOD, DARK_WOOD, TAN = rgb(138, 108, 66), rgb(182, 156, 108), rgb(110, 84, 54), rgb(196, 164, 104)


class Thing(Vehicle):
    """A Vehicle that stands still. size: points of its picture. holes: where `c.team` is painted one sees through it. loose: the game takes its parts away one by one, so no face is left out because another part hides it, and no part is darker because of its neighbours. snow: how much of what looks up is covered by the snow or sand of the map (`lying`): all of it, or a part where people look for its colour; `drift` chooses where. `v.replaces`: the game's models in whose place it stands, if there are several; `v.without`: their parts that go; `v.keep`: those that stay all the same. army: `c.team` is the army's colour, as on a vehicle. moving: parts that the game turns, so no face of them goes because nobody sees it just now, and no snow stays on them. `v.whole`: parts that turn over when it moves or dies, so that nothing of them is left out because one cannot see it from above."""
    def __init__(v, coat=None, size=256, holes=False, loose=False, snow=1., drift=0, army=False, moving=(), **look):
        super().__init__(coat if callable(coat) else kit.men.plain(rgb(150, 145, 130) if coat is None else coat)); v.size, v.holes, v.loose, v.snow, v.drift, v.army, v.moving, v.replaces, v.keep, v.whole = size, holes, loose, snow, drift, army, moving, None, [], (); v.on('ROOTTRANSFORM')
        v.look.update(dict(side=.74, deep=.36, rim=.14, dusty=.14, bright=1.)); v.look.update(look)
    def rods(v, ways, r, paint=None, cols=4, fine=.5):
        """Struts, rails and cables, each from one place to another: [(a, b), ..]. All share one piece of the picture."""
        if ways: v.add(lathe([(0, r), (1, r)], cols, 0.), paint, [along(a, b) @ np.diag([float(np.linalg.norm(V(*b) - V(*a))), 1, 1, 1]) for a, b in ways], fine=fine)
    def each(v, names, call, *a, **k):
        """The same call, whose places in `at` belong each to a part of its own."""
        n = len(v.pieces); call(*a, **k)
        for p in v.pieces[n:]: p.part = list(names)
    def settle(v): """What happens to its shape once it is painted: nothing, but to a car that a tank has driven over."""

class Alone(kit.Sky):
    """The sky of a `loose` thing: each part is as dark as if it stood on the ground by itself, darker towards its foot."""
    def of(s, at, normal, turns, *a, **k): return .45 + .55 * step(-.5, 3., at[:, 2] - s.hull[..., 2].min()) * (.75 + .25 * step(-.2, .9, normal[:, 2]))

def undersides(v, sky):
    """In place of `drop_hidden` for what is loose: only what looks down goes."""
    for p in v.pieces:
        for sh in p.sheets: g = unit(np.cross(sh.at[sh.tri[:, 1]] - sh.at[sh.tri[:, 0]], sh.at[sh.tri[:, 2]] - sh.at[sh.tri[:, 0]])) @ p.places[0][2, :3]; sh.tri = sh.tri[g > -.6]
        p.sheets = [sh for sh in p.sheets if len(sh.tri)]

def hidden(v, sky):
    """`drop_hidden` for all but what turns."""
    mine = [p for p in v.pieces if p.part in v.moving]; v.pieces = [p for p in v.pieces if p.part not in v.moving]; TOOLBOX[2](v, sky); v.pieces += mine

def lying(c, a, share=1., drift=0):
    """How much of the snow or sand of the map stays on a place, for the red of the second picture: 1 on what looks up, 0 on walls, below something and where `c.lies` was taken away. share: how much of what looks up is covered, in ragged patches between which its colour is still to be seen. drift: another number, other patches."""
    up = step(.3, .75, c.N[:, 2]) * step(.12, .35, a); on = up > .5
    if share < 1 and on.any(): k = cloud(c.P, .17, 77 + drift, 5) + .1 * (cloud(c.P, 1.3, 90 + drift, 2) - .5); t = np.quantile(k[on], 1 - share); up = up * step(t - .05, t + .05, k)
    return np.clip(up * (1 - .25 * np.exp(-(c.edge / .2) ** 2)) + np.minimum(c.lies, 0), 0, 1)

def swept(paint):
    """The same paint, but nothing stays on it: for what moves."""
    def skin(c): paint(c); c.lies -= 1
    return skin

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
    sizes = np.array([size(sh) * p.fine for p in v.pieces for sh in p.sheets]); less = 1.                # the packing wants four points a unit at least: what is as large as a house gets fewer
    while np.prod(sizes * less * 4.3 + 7, axis=1).sum() > .8 * v.size ** 2: less *= .93
    for p in v.pieces: p.fine *= less

TOOLBOX = kit.SIZE, kit.Sky, kit.drop_hidden, kit.lying
def finish(v, path, name, replaces, grey=False):
    """Paints it and writes the file. Out: how many triangles it has, and its size."""
    at = np.concatenate([sh.at @ M[:3, :3].T + M[:3, 3] for p in v.pieces for sh in p.sheets for M in p.places]); kit.SIZE = v.size; kit.Sky = Alone if v.loose else TOOLBOX[1]
    def dropped(v, sky): kept = [p for p in v.pieces if p.part in v.whole]; v.pieces = [p for p in v.pieces if p.part not in v.whole]; (undersides if v.loose else hidden)(v, sky); v.pieces += kept; halved(v)
    kit.drop_hidden = dropped
    kit.lying = lambda c, a: lying(c, a, v.snow, v.drift); TOOLBOX[1].SCALE = min(20., .94 * TOOLBOX[1].ROOM / np.linalg.norm(np.ptp(at, axis=0)))
    for p in v.pieces:
        if p.part in v.moving: p.paint = swept(p.paint)
    picture, facts = kit.finish(v, grey); v.settle()
    v.pieces = [q for p in v.pieces for q in ([p] if isinstance(p.part, str) else [kit.Piece(part, p.turns, p.sheets, [M], p.paint, p.fine) for part, M in zip(p.part, p.places, strict=True)])]
    parts = kit.meshes(v)
    if v.holes: picture = np.dstack([picture[..., :3], 1 - picture[..., 3]])
    kit.write(path, parts, picture, facts, name, kit.extras(v, v.replaces or replaces) | ({'keep': v.keep} if v.keep else {})); recast(path, v.holes, v.army); getattr(v, 'after', lambda path: None)(path); smaller.file(path); kit.SIZE, kit.Sky, kit.drop_hidden, kit.lying = TOOLBOX
    return sum(len(q[3]) for q in parts.values()), np.ptp(at, axis=0).round(1)

def recast(path, holes, army=False):
    """Few small things wear the army's colour: the alpha of the others says where a hole is, or nothing."""
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); m = J['materials'][0]; m['name'] = m['name'] if army else m['name'].removesuffix('_army'); J['asset']['generator'] = 'tools/models/things'
    if holes: m.update(alphaMode='MASK', alphaCutoff=.3)
    for q in J['meshes']:                                                # what belongs to `lamp` is as it is painted by day, and shines at night
        if q['name'] == 'lamp': q['primitives'][0]['material'] = len(J['materials']); J['materials'].append(m | dict(name='lamp', emissiveFactor=[1., .62, .2]))
    body = [i for i, q in enumerate(J['nodes']) if q['name'] in ('body', 'lamp')]      # what is no part of the game's model hangs on the bone at its foot, which all have
    if body: J['nodes'].append(dict(name='ROOTTRANSFORM', children=body)); J['scenes'][0]['nodes'] = [i for i in range(len(J['nodes'])) if i not in body]; J['skins'] = [dict(joints=[len(J['nodes']) - 1])]
    text = json.dumps(J, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(b) - n) + struct.pack('<I4s', len(text), b'JSON') + text + b[20 + n:])


# ---------------------------------------------------------------- shapes
def block(a, b, c, w=.22, top=0.):
    """A box a by b by c that stands on 0, its edges cut off by w."""
    r = lambda g, z: [(a / 2 - g, b / 2 - g, z), (-a / 2 + g, b / 2 - g, z), (-a / 2 + g, -b / 2 + g, z), (a / 2 - g, -b / 2 + g, z)]; return solid([r(0, 0), r(top, c)], w)

def warped(sheets, f):
    """The same shape pushed about: f(places) -> places. For dents and bends."""
    for sh in sheets: d = 1e-2; at = f(sh.at); J = np.stack([(f(sh.at + d * e) - at) / d for e in np.eye(3)], 2); sh.normal = unit(np.einsum('nij,nj->ni', np.linalg.inv(J).transpose(0, 2, 1), sh.normal)); sh.at = at
    return sheets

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

def boulder(a, b, h, seed, top=.55, slope=(0., 0.), lean=(0., 0.), belt=.5, sides=6, deep=1.6):
    """A rock as it broke: flat faces of all sizes between a foot, a belt and a top, half as long and wide as a and b, h high. top: how large its upper end is against its foot, near 0 a spire. slope: how much that falls along x and y. lean: how far it stands aside. belt: how high it is widest, in parts of h."""
    g = np.random.default_rng(seed); P = []; w0 = g.uniform(0, 6.3)
    for z, r, n, shift in ((-deep, .9, sides, 0), (belt * h, 1., sides, .5), (h, top, max(3, sides - 2), .2)):
        w = w0 + (np.arange(n) + shift + g.uniform(-.3, .3, n)) * 2 * np.pi / n; k = r * g.uniform(.72, 1.1, n); q = np.c_[np.cos(w) * k * a, np.sin(w) * k * b]; Z = z + (q @ V(*slope) - (q @ V(*slope)).max() + g.uniform(-.06, 0, n) * h if z == h else g.uniform(-.24, .2, n) * h * (z > 0)); P.append(np.c_[q + V(*lean) * max(z, 0) / h, Z])
    P = np.concatenate(P); P[:, :2] = (P[:, :2] - (P.max(0) + P.min(0))[:2] / 2) / np.ptp(P, axis=0)[:2] * 2 * V(a, b); return hull(P, .34)

def lump(a, b, h, seed, n=18, top=.6, soft_=.4):
    """A worn rock: half as long and wide as a and b, h high, out of some n places all round. top: how far it stays wide towards its upper end; little makes a spire, with a blunt end."""
    g = np.random.default_rng(seed); i = np.arange(n); z = (i + .5) / n; w = i * 2.39996 + g.uniform(-.3, .3, n); r = (1 - z ** (2. if top < .4 else 2.6)) ** (.7 if top < .4 else .5) * (1 - .25 * g.uniform(0, 1, n)); low = np.linspace(0, 2 * np.pi, 8, endpoint=False) + g.uniform(-.3, .3, 8); k = g.uniform(.8, 1., 8)
    P = np.r_[np.c_[np.cos(w) * r, np.sin(w) * r, z * h], np.c_[np.cos(low) * k, np.sin(low) * k, np.full(8, -.06 * h - .6)], [(g.uniform(-.2, .2) * top, g.uniform(-.2, .2) * top, h)], np.array([(np.cos(q) * .42, np.sin(q) * .42, h * g.uniform(.86, .98)) for q in g.uniform(0, 1, 4) + np.arange(4) * 1.57]) if top < .4 else np.zeros((0, 3))]; P[:, :2] = (P[:, :2] - (P.max(0) + P.min(0))[:2] / 2) / np.ptp(P, axis=0)[:2] * 2 * V(a, b); return hull(P, soft_)

def hull(P, soft_=0.):
    """The smallest body with flat faces round these points. soft_: how far its faces round off."""
    t = np.array(list(combinations(range(len(P)), 3))); n = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]); mid = P.mean(0); big = np.linalg.norm(n, axis=1) > 1e-6; t, n = t[big], unit(n[big]); n = n * np.sign(((P[t[:, 0]] - mid) * n).sum(1))[:, None]
    way = P @ n.T - (P[t[:, 0]] * n).sum(1); seen, out = set(), []
    for k in np.nonzero(way.max(0) < 1e-6)[0]:                           # a plane through three places that has all others on one side
        n_, d = n[k], way[:, k]
        on = tuple(np.nonzero(d > -1e-6)[0])
        if on in seen: continue
        seen.add(on); q = P[list(on)]; m = q.mean(0); x = unit(q[0] - m); y = np.cross(n_, x); q = q[np.argsort(np.arctan2((q - m) @ y, (q - m) @ x))]
        if n_[2] > -.7: sh = face(q, n_); sh.normal = unit(sh.normal * (1 - soft_) + unit(q - mid * V(1, 1, .6)) * soft_); out.append(sh)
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

def masonry(c, u, w, size, colours, joint, seed=0, flat=.7, gap=.09, much=.22, line=.62):
    """Stones of all shapes set in mortar: how large one is, its colours (one is taken by chance), the colour between them. flat: how high a stone is against its length. gap: how wide a joint is, in parts of a stone. line: how dark it is. Each is a little round: paler in its middle."""
    p = np.c_[u / size, w / size / flat]; cell = np.floor(p); least = np.full((2, len(p)), 9.); who = np.zeros((len(p), 2))
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            q = cell + (i, j); at = q + .5 + .76 * (np.c_[chance(q[:, 0], q[:, 1], seed), chance(q[:, 0], q[:, 1], seed + 7.7)] - .5); d = np.linalg.norm(p - at, axis=1); first = d < least[0]; least[1] = np.where(first, least[0], np.minimum(least[1], d)); who[first] = q[first]; least[0] = np.minimum(least[0], d)
    edge = least[1] - least[0]; tone = np.array(colours)[(chance(who[:, 0], who[:, 1], seed + 3) * len(colours)).astype(int) % len(colours)]
    c.lay(c.all, tone * (1 + much * (chance(who[:, 0], who[:, 1], seed + 5)[:, None] - .5) + .24 * (cloud(c.P, .8, seed, 2)[:, None] - .5) + .16 * (step(0, .5, edge)[:, None] - .5))); c.lay(line * step(gap * 1.9, gap * .4, edge), joint); c.rough[:] = .9; return edge, who

def boards(c, u, v, wide, wood, seed=0, seam=.12, tone=.34):
    """Boards along v, each a little lighter or darker than the next one, with the grain of wood along them."""
    n = np.floor(u / wide); t = u / wide - n; c.lay(c.all, wood); k = 1 + tone * (chance(n, seed) - .5) + .16 * (cloud(np.c_[u * 1.6, v * .22 + n * 7, u * 0 + seed], 1, seed, 2) - .5)
    c.col = c.col * (k * (1 - .5 * np.exp(-(np.minimum(t, 1 - t) * wide / seam) ** 2)))[:, None]

def timber(half, wood=WOOD, frame=PALE_WOOD, wide=1.1, board=1.5, cross=1, seed=0, line=.32):
    """The paint of a wooden crate: boards, a frame of laths round each face, and as many laths across it as `cross` says, none to two. Each lath has a line beside it, as if it lay on the boards, `line` dark."""
    def skin(c):
        u, v, U, W, k = walls(c, half); boards(c, u, v, board, wood, seed + 3); near = np.minimum(U - np.abs(u), W - np.abs(v)); a, b = (U - wide), (W - wide); long = np.hypot(a, b)
        slant = [np.abs(u * b - v * a) / long, np.abs(u * b + v * a) / long]; lath = np.where(near < wide, wide - near, wide * .48 - np.min(slant[:int(cross)], 0) if cross else wide - near); c.col = c.col * (1 - line * np.exp(-((lath + .12) / .2) ** 2) * (lath < .05))[:, None]; on = step(-.04, .06, lath)
        c.lay(on, frame * (1 + .1 * (cloud(c.L, .5, seed + 9, 2)[:, None] - .5))); corner = np.hypot(U - np.abs(u) - wide * .5, W - np.abs(v) - wide * .5); c.col = c.col * (1 - 1.4 * line * step(.3, .16, corner))[:, None]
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

def swept(paint, drift=None, much=.8):
    """What men use and carry away: no snow stays on it, and of sand only a film. drift: f(c) -> how far a place lies within a drift, from 0 at its rim to 1, where the wind has left some: it runs out softly, or it would be a patch of paint."""
    def skin(c):
        paint(c); lies = .12 * c.all if drift is None else np.maximum(.12, much * step(0, 1, drift(c) + .5 * (cloud(c.P, .35, 83, 3) - .5))); c.lies = np.minimum(c.lies, 0) + lies - 1
    return skin

def red_lamp(v, at, M=None, r=.62, foot=.5):
    """A dome of dark red glass in an iron ring, its middle where the game lets one of its red lights blink. It does not shine itself, or nobody would see the light go out."""
    def glass(c): c.lay(c.all, rgb(74, 74, 72)); c.lay(step(r * .3, r * .5, c.a + foot) * step(r * 1.25, r * 1.1, np.hypot(c.b, c.c)), rgb(142, 26, 20)); c.lay(step(r * 1.1, r * 1.5, c.a + foot) * .4, rgb(214, 96, 80)); c.rough[:] = .3; c.lies -= 1
    v.round([(-foot, r * 1.5), (-foot + .3, r * 1.5), (-foot + .34, r), (-foot + .34 + r * .9, r * .8), (-foot + .34 + r * 1.3, r * .4), (-foot + .34 + r * 1.4, 0)], put(at, UP) if M is None else put(at, M @ UP), glass, 7, 0., fine=1.2)

def worn(c, where, colour=RUST, seed=0, size=.45, much=.6, edge=.5):
    """Rust or dirt in soft spots, and along edges. where: a mask."""
    k = cloud(c.L, size, seed + 40, 3) + .12 * np.exp(-(c.edge / edge) ** 2); c.lay(much * step(.5, .68, k) * where, colour)
