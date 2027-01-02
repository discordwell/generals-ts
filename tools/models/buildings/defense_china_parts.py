# What China's two defenses share, the gattling cannon and the bunker: everything stands on five sides, a flat one ahead and a corner behind, with buttresses at the corners and a band of the army's colour round the top.
#
# five, ring                 the plan; the same as an outline of walls
# corner_at, side_at         where a thing stands that looks out over a corner or over the middle of a side
# tier                       one step of a building with five sides, of whose upper side only the rim is there: what stands on it hides the rest, and the picture has the room for what one sees
# spin                       barrels side by side round one axis, and the plates that hold them
# plates, dots               steel plate that has stood in the rain; rivets in a row
# old, frost, skyward        pale grey concrete with runs of rain; what creeps up it from the ground, lime on it and snow in winter; faces that look a little higher than they stand, so that this snow stays on them
# char, scorched             burnt black in ragged patches, on paint of any kind and on parts that move; the same on all that stands near a fire
# bag_wall                   a wall of sandbags in one piece that goes round corners: full rows that sag into each other
# bed, core, spill           what one sees where it is torn open: black rubble close under the roof, the rough stone inside a wall, what has fallen out of it
# spare, tear, edge_iron     a hole that leaves the strip of colour whole; bare iron that begins in the edge of a hole
# give_way                   `b.sink` with a quarter of the triangles: what was built comes down along given folds
# girder, torn_plate, flap   wreckage: a beam of rolled steel, a bent sheet, skin that is folded back from a hole
# burst                      a pipe that is torn open at its ends
# peppered                   holes of splinters in sheet steel
# worn_star                  China's sign as an old casting: a star on a dark disc of iron
# rimed                      walls that hold snow as the slopes do
from buildings.china_parts import *
from buildings.kit import folded, parted
import copy
from vehicles.gattling_parts import GREEN as TANK_GREEN, PALE as TANK_PALE, DEEP as TANK_DEEP, BLUE, FLASH, GUN, clasp, chute

PALE_STONE, SILVER, LEAD, ROOF_STEEL, ARMOUR = rgb(216, 207, 181), rgb(206, 208, 204), rgb(84, 88, 88), rgb(116, 121, 125), rgb(150, 154, 154)
BUFF = PALE_STONE * V(1.06, 1., .86)                                      # where rain has washed rust over it: round the door and under the eaves
STAIN, OCHRE_, LIME = rgb(116, 106, 88), rgb(192, 158, 104), rgb(228, 225, 214)
def old(base=PALE_STONE, gap=None, top=None, seed=5, stain=.45):
    """China's pale grey concrete as it stands where there is fighting: grey and pale runs down its walls, here and there ochre."""
    def paint(c):
        heavy(base, gap, top, seed, stain)(c); up = c.N[:, 2] < .8; run = cloud(np.c_[c.t * .8, c.s * .09, c.t * 0], 1., seed + 11, 3)
        c.lay(.5 * step(.5, .62, run) * up, STAIN); c.lay(.5 * step(.47, .36, run) * up, LIME); c.col = c.col * (1 + .5 * (cloud(c.P * V(1, 1, .5), .75, seed + 41, 3) - .5))[:, None]; c.lay(.36 * step(.52, .74, cloud(c.P, .16, seed + 31, 3)), OCHRE_); c.lay(.3 * step(.55, .75, cloud(c.P * V(1, 1, .6), .26, seed + 23, 3)), STAIN)
    return paint
def frost(c, low, high):
    """What creeps up a wall from the ground at the height low, in ragged tongues up to some `high` units: lime that the damp leaves and, in winter, snow."""
    tongue = cloud(np.c_[c.t * .6, c.s * .12, c.t * 0], 1., 31, 3); k = step(1.1, .6, (c.z - low) / (high * np.clip(2.6 * tongue - .55, .12, 2))) * (c.N[:, 2] < .8); c.lay(.4 * k, LIME); c.lies += k
def skyward(sheets, up=.52):
    """Walls that lean back look so high to the sky at least: the snow of the drawing stays only on what does, and sand hardly yet."""
    for sh in sheets: n = np.array(sh.normal, float); flat = np.linalg.norm(n[:, :2], axis=1); on = (n[:, 2] > .05) & (n[:, 2] < up); n[on] = np.c_[n[on, :2] / flat[on, None] * math.sqrt(1 - up * up), np.full(on.sum(), up)]; sh.normal = n
def char(c, k, seed=1, size=.5, along=1.):
    """Burnt where k says so, 0 not at all and 1 wholly: ragged black patches with a grey veil round them. They lie in the piece's own space and go with what moves. along: below 1 they are drawn out along its X. Neither snow nor sand stays there, and the army's colour is gone. Out: how black it is."""
    q = np.where(np.asarray(k) > .01, k + 2. * (cloud(c.L * V(along, 1, 1), size, seed, 3) - .5), 0); core, veil = step(.5, .68, q), step(.1, .6, q); c.col = c.col * (1 - .45 * veil)[:, None]; c.lay(.94 * core, SOOT * (.7 + .7 * cloud(c.L, 1.6, seed + 3, 2))[:, None]); c.team = c.team * (1 - core); c.lies -= core; c.rough = np.where(core > .5, .95, c.rough); return core
def five(r, back=0.): return [(back + r * math.cos(a), r * math.sin(a)) for a in np.radians(-36 + 72 * np.arange(5))]
def corner_at(i, r=0., z=0.): return turnabout(72 * i - 36) @ put((r, 0, z))
def side_at(i, r=0., z=0.): return turnabout(72 * i) @ put((r, 0, z))
def turnabout(degrees): return put(turn=about('z', degrees))
def tier(b, r, levels, inner, paint=None, w=EDGE, **k):
    """As `stack` over five(r). inner: so far from the middle the rim on its upper side ends."""
    sides, *ends = solid([np.c_[inset(np.c_[np.array(five(r)), np.zeros(5)], V(0, 0, 1), g, False)[:, :2], np.full(5, float(z))] for z, g in levels], w); top = max(ends, key=lambda sh: sh.at[:, 2].mean()).at
    b.add([sides, panel(put((0, 0, top[0, 2])), top[:, :2], [five(inner)])], paint, **k)
def green(c, base=TANK_GREEN, light=TANK_PALE): metal(base)(c); c.lay(.35 * step(.5, .95, c.LN[:, 2]), light)
silver, lead = metal(SILVER), metal(LEAD)
def dots(c, on, way, off, pitch=2., r=.27, colour=SILVER):
    """Heads of rivets in a row: way runs along it, one every `pitch`, and off is how far a place is from the row."""
    d = np.hypot((way / pitch % 1 - .5) * pitch, off); c.lay(.8 * on * step(r + .2, r, np.hypot((way / pitch % 1 - .5) * pitch + .1, off + .12)), DARK); c.lay(on * step(r + .05, r - .05, d), colour)
def plates(base=ARMOUR, rust=.45, seed=6):
    """Steel plate that has stood in the rain: brown runs down it, softly."""
    def paint(c): metal(base, seed)(c); run = cloud(np.c_[c.t * .55, c.s * .09, c.t * 0], 1., seed, 2); c.lay(rust * step(.5, .78, run), rgb(122, 92, 66)); c.lay(.3 * step(.5, .25, run), base * 1.12)
    return paint

def scorched(b, first=0, much=1.):
    """All that was built since `first` and lies near one of the fires in `b.soot` is burnt in ragged patches too, and not only veiled."""
    def burnt(paint): return lambda c: (paint(c), char(c, much * np.max([np.clip(1.15 - np.linalg.norm(c.P - V(*q[:3]), axis=1) / q[3], 0, 1) for q in b.soot], 0) * (1 - np.clip(c.bare, 0, 1)), 7, .42))
    for p in b.pieces[first:]: p.paint = p.paint if getattr(p, 'spare', False) else burnt(p.paint)
def bag_wall(b, path, rows=3, z=0., high=1.3, long=2.35, thick=2.6, lean=.18, paint=rgb(190, 180, 150), sag=(), seed=3, **k):
    """Sandbags in full rows along a path of (x, y), the middle of its foot, its outer side to the right, in one closed piece that bends at the corners: each bag bulges and hangs a little, so no top is level. sag: (x, y, radius, how far down) where it has been blown away."""
    P = flatly(path); d = unit(np.diff(P, axis=0)); legs = np.linalg.norm(np.diff(P, axis=0), axis=1); far = np.r_[0, np.cumsum(legs)]; out = np.c_[d[:, 1], -d[:, 0]]; both = np.concatenate([out[:1], out[:-1] + out[1:], out[-1:]]); both /= np.maximum((both * np.r_[out[:1], out]).sum(1), .3)[:, None]
    s = np.unique(np.round(np.concatenate([np.linspace(a, e, max(2, round((e - a) / long * 3)) + 1) for a, e in zip(far, far[1:])]), 4)); i = np.clip(np.searchsorted(far, s, 'right') - 1, 0, len(d) - 1); mid = P[i] + d[i] * (s - far[i])[:, None]; side = out[i].copy()
    for j in range(len(P)): side[np.abs(s - far[j]) < 1e-3] = both[j]
    phase = lambda way, r: way / long + r / 2 + .17 * np.sin(way * .8 + 2.3 * r + seed)          # which bag it is, and how far along it: no two are equally long
    wave = lambda n: cloud(np.c_[s * .33 + 7 * n, s * 0 + seed, s * 0], 1., seed + n, 2) - .5; full = lambda r: .34 * np.abs(np.sin(phase(s, r) * np.pi)) ** .6; rings = []
    for r in range(rows): rings += [(r, r * high - (r == 0), thick / 2 - lean * r - .22, 0), (r, (r + .5) * high, thick / 2 - lean * r, 1)]
    rings.append((rows - 1, rows * high - .22, thick / 2 - lean * (rows - 1) - .25, 1)); put_ = lambda r, h, w, on, m: np.c_[mid + side * (m * (w + on * full(r)))[:, None], z + h + (h > high * .6) * .8 * wave(r) * h / high / rows]
    net = [put_(*q, 1) for q in rings] + [np.c_[mid + side * m * thick * .18, z + rows * high + .3 * full(rows - 1) + .8 * wave(rows - 1)] for m in (1, -1)] + [put_(*q, -1) for q in rings[::-1]]; net = np.array(net)
    for x, y, q, down in sag: w = step(q, q * .4, np.hypot(net[..., 0] - x, net[..., 1] - y) + .7 * np.sin(net[..., 0] * 1.9 + net[..., 1])); net[..., 2] = np.minimum(net[..., 2], net[..., 2] * (1 - w) + np.minimum(net[..., 2], z + rows * high - down) * w)
    def skin(c):
        way, off = np.zeros(len(c.P)), np.full(len(c.P), 99.)
        for a, u, l, t in zip(P, d, legs, far): q = np.clip((c.P[:, :2] - a) @ u, 0, l); e = np.linalg.norm(c.P[:, :2] - a - q[:, None] * u, axis=1); near = e < off; way, off = np.where(near, t + q, way), np.minimum(off, e)
        top = c.N[:, 2] > .74; r = np.where(top, rows - 1, np.clip(np.floor((c.z - z) / high + .04), 0, rows - 1)); q = phase(way, r); who = np.floor(q); u = (q - who - .5) * 2; v = np.where(top, off / (thick / 2), np.clip(((c.z - z) / high - r - .5) * 2, -1, 1)); tone = chance(who, r, seed=seed)
        joint = step(.78, 1.06, (np.abs(u) ** 2.7 + np.abs(np.where(top, v * .8, v + .2 * u * u)) ** 2.7) ** (1 / 2.7)); c.lay(c.all, paint, .95); c.col = c.col * ((.84 + .26 * tone) * (1 + .1 * top + .1 * np.where(top, 0, v)) * (1 - .72 * joint))[:, None]; c.lay(.25 * step(.55, .75, cloud(c.P, .5, seed, 2)), paint * .7); c.bare = c.all * .6; c.lies += top * (1.3 * step(.48, .56, cloud(c.P, .24, seed + 7, 3)) - 1) - .3 * joint
    b.add([*soft(net), *(face(q if area(q) @ w > 0 else q[::-1], w) for q, w in ((net[:, 0], V(*-d[0], 0)), (net[:, -1], V(*d[-1], 0))))], skin, **{'fine': 1.1, **k})
    for a, e, w in zip(P, P[1:], out): b.casts([a - w * (thick / 2 - .3), a + w * (thick / 2 - .3), e + w * (thick / 2 - .3), e - w * (thick / 2 - .3)], (z - .5, z + rows * high - .3))

from buildings.defense_china_turret import lining, raised, torn
def spin(b, a, e, r, far, count, paint, bore=.6, cols=9, left=None):
    """Barrels side by side round the axis from a to e, one of them on top, each open in front. left: the numbers of those that are still there."""
    M, long = along(a, e), math.dist(a, e); coat = b.painter(paint)
    def skin(c): coat(c); hole = step(r * bore + .06, r * bore - .03, np.hypot(c.b, c.c)) * (c.a > long - 1); c.lay(hole, DARK); c.lies -= 1
    b.round([(0, r), (long, r), (long, r * bore), (long - .5, 0)], [M @ round_x(360 / count * i) @ put((0, 0, far)) for i in (range(count) if left is None else left)], skin, cols, w=.09)
def apothem(c):
    """How far a place is from the middle, measured to the sides of the plan: the same all along a side."""
    return np.max([c.x * math.cos(t) + c.y * math.sin(t) for t in np.radians(72 * np.arange(5))], 0)
def beside(c):
    """On which side of the plan a place lies, 0 ahead and on round against the clock, and how far to the left of that side's middle."""
    i = np.argmax([c.x * math.cos(t) + c.y * math.sin(t) for t in np.radians(72 * np.arange(5))], 0); t = np.radians(72 * i); return i, c.y * np.cos(t) - c.x * np.sin(t)
def round_x(degrees): return put(turn=about('x', degrees))

# ---------------------------------------------------------------- what is broken
def rough(c): c.lay(c.all, rgb(122, 112, 94), .95); blotch(c, 1.35, .55, .6, 3); c.lies -= .6
def earth(c): old(PALE_STONE * .74)(c); blotch(c, 1.3, .6, .5, 5)
def signal(c): army(c); c.bare = c.all * .8                             # by this one finds it and knows whose it is, so it keeps its colour whatever burns beside it, as the original's does
def rim_of(r, paint=signal):
    """The paint of a slab of which one sees only the rim, r from the middle: where it is torn, what lies further in is rough stone."""
    def skin(c): paint(c); c.lay(step(r + .1, r - .1, apothem(c)) * (np.abs(c.N[:, 2]) > .9), rgb(50, 43, 36))
    return skin
def gloom(c):
    """What lies inside: burnt and in the dark, so that one sees from afar that it is open. Neither sand nor snow gets there."""
    c.lay(c.all, rgb(48, 41, 35), .95); blotch(c, 1.5, .5, .6, 3); c.lies -= 1
def spare(b): b.pieces[-1].spare = True                                  # what was built last stays whole when `tear` goes over it
def tear(b, first, holes, rough=1.1):
    """`torn`, but what is `spare`, the strip of the army's colour, goes on unbroken over the hole."""
    held = [p for p in b.pieces[first:] if getattr(p, 'spare', False)]; b.pieces[first:] = [p for p in b.pieces[first:] if not getattr(p, 'spare', False)]; torn(b, first, holes, rough); b.pieces += held
def edge_iron(b, first, holes, count=3, long=1.3, seed=3, r=.13):
    """Bare iron in the edge of the holes that `tear` has just made in what was built since `first`: each bar begins below the skin, runs out over the hole and is bent. So none hangs in the air, as those of `b.bent` do."""
    g = np.random.default_rng(seed); skins = [(sh, p.places[0]) for p in b.pieces[first:] if len(p.places) == 1 and not getattr(p, 'spare', False) for sh in p.sheets]; P, N = (np.concatenate(q) for q in zip(*[(v_lean(M, sh.at[np.unique(sh.tri)]), np.asarray(sh.normal, float)[np.unique(sh.tri)] @ M[:3, :3].T) for sh, M in skins]))
    far = np.stack([np.linalg.norm(P - V(*h[:3]), axis=1) / h[3] + .8 * (cloud(P, .9 / h[3] ** .5, 9 + i, 2) - .5) for i, h in enumerate(holes)]); rim_ = np.abs(far.min(0) - 1) < .07          # the same measure as that of `torn`
    for i, h in enumerate(holes):
        on = np.nonzero(rim_ & (far.argmin(0) == i) & (N[:, 2] > -.3))[0]; taken = []
        for k in g.permutation(on):
            if len(taken) == count: break
            if any(np.linalg.norm(P[k] - q) < h[3] * .7 for q in taken): continue
            p, n = P[k], unit(N[k]); taken.append(p); d = V(*h[:3]) - p; d = unit(d - n * (d @ n)); side = np.cross(n, d) * g.uniform(-.6, .6); l = long * g.uniform(.6, 1.1); b.tube([p - n * .2 - d * .6, p - n * .16 + d * .3 * l, p + d * .62 * l + (side + n * g.uniform(-.2, .5)) * .3 * l, p + d * .8 * l + (side + n * g.uniform(-.3, .9)) * .7 * l], r, RUST * .75, 3, fine=.4)
def give_way(b, since, corners, tri, low, high):
    """`b.sink(since, folded(corners, tri), low, high)`, but each piece is cut only where a fold runs through it, and not along the whole of its line."""
    f, P = folded(corners, tri)[0], np.array(corners, float); slope = {t: f(P[list(t)].mean(0)[None])[1][0] for t in tri}; sides, part, pieces = {}, lambda z: np.clip((z - low) / (high - low), 0, 1), []
    for t in tri: [sides.setdefault((min(i, j), max(i, j)), []).append(t) for i, j in zip(t, (*t[1:], t[0]))]
    folds = [(P[i, :2], P[j, :2]) for (i, j), q in sides.items() if len(q) > 1 and np.linalg.norm(slope[q[0]] - slope[q[1]]) > .04]
    def give(sh, M):
        q, t = (v_lean(M, sh.at), np.asarray(sh.normal, float) @ M[:3, :3].T, sh.flat), sh.tri; q, t = parted(q, t, q[0][:, 2] - low); q, t = parted(q, t, q[0][:, 2] - high)
        for a, e in folds: d = e - a; n = unit(V(d[1], -d[0])); way = ((q[0][t][..., :2] - a) @ d) / (d @ d); on = (way.min(1) < 1.02) & (way.max(1) > -.02) & (q[0][t][..., 2].max(1) > low); q, new = parted(q, t[on], (q[0][:, :2] - a) @ n); t = np.r_[t[~on], new]
        P_, N, flat = q; mid = P_[t].mean(1); _, g, which = f(mid); key = np.repeat(which * 3 + ((mid[:, 2] > low) & (mid[:, 2] < high)) + 2 * (mid[:, 2] >= high), 3); use, first, new = np.unique(np.stack([t.ravel(), key], 1), axis=0, return_index=True, return_inverse=True); own_ = use[:, 0]; P_, N, flat = P_[own_], N[own_], flat[own_]; face_ = first // 3
        w, down = part(P_[:, 2]), f(P_)[0]; within = (mid[face_, 2] > low) & (mid[face_, 2] < high); up = N[:, 2] / np.maximum(1 - down * within / (high - low), .15); on = mid[face_, 2] > low; N = unit(np.c_[N[:, :2] + g[face_] * (w * up * on)[:, None], np.where(on, up, N[:, 2])]); back = np.linalg.inv(M); return Sheet(v_lean(back, P_ - np.c_[0 * P_[:, :2], down * w]), N @ M[:3, :3], flat, new.reshape(-1, 3), sh.edge)
    for p in b.pieces[since:]:
        stay = []
        for M in p.places:
            at = np.concatenate([v_lean(M, sh.at) for sh in p.sheets])
            if at[:, 2].max() <= low or f(at)[0].max() < .02: stay.append(M); continue
            new = copy.copy(p); new.places, new.sheets = [M], [give(sh, M) for sh in p.sheets]; pieces.append(new)
        if stay: p.places = stay; pieces.append(p)
    b.pieces[since:] = pieces
def girder(b, a, e, high=.95, wide=.75, paint=None):
    """A beam of rolled steel from a to e, its section an I"""
    h, w, t = high / 2, wide / 2, .15; b.bar(a, e, [(-w, -h), (w, -h), (w, 2 * t - h), (.1, 2 * t - h), (.1, h - 2 * t), (w, h - 2 * t), (w, h), (-w, h), (-w, h - 2 * t), (-.1, h - 2 * t), (-.1, 2 * t - h), (-w, 2 * t - h)], paint if paint is not None else torn_steel(), w=.05)
def torn_steel(base=ROOF_STEEL * 1.3, burnt=.3, seed=2):
    """Bare broken steel: sooty fields, and where it is cut a bright edge that one sees from afar"""
    def paint(c): plates(base, .5, seed)(c); char(c, burnt, seed, .45); c.lay(.8 * step(.3, .1, c.edge), SILVER * .92); c.lies -= .7
    return paint
def torn_plate(b, M, long, wide, curl=50, paint=None, seed=1, thick=.2, n=5):
    """A sheet of steel torn off its frame, long along the X of M and bent up at both ends by half of `curl` (degrees; below 0: down), its border ragged."""
    g = np.random.default_rng(seed); t = np.linspace(-.5, .5, n); turn = math.radians(curl); R = long / turn; way = V(-.5, 0, .5) * wide; x = np.stack([R * np.sin(turn * t)] * 3, 1); y = np.stack([way] * n); z = np.stack([R * (1 - np.cos(turn * t))] * 3, 1); y[:, [0, 2]] *= g.uniform(.72, 1.08, (n, 2)); x[[0, -1]] += g.uniform(-.1, .1, (2, 3)) * long; net = np.stack([x, y, z], -1); no = men.normals(net, False); no = no * np.sign(no[..., 2:].mean()); u, v = (np.linalg.norm(np.diff(net, axis=k), axis=-1).mean(1 - k).sum() for k in (0, 1))
    faces = [grid(net + no * s * thick / 2, no * s) for s in (1, -1)]
    for sh in faces: sh.edge = lambda q: np.min([q[:, 0], u - q[:, 0], q[:, 1], v - q[:, 1]], 0)
    ring = [(i, 0) for i in range(n)] + [(n - 1, 1)] + [(i, 2) for i in range(n - 1, -1, -1)] + [(0, 1), (0, 0)]; i, j = np.array(ring).T; e, k = net[i, j], no[i, j]; out = unit(e - net.mean((0, 1)) + 1e-9); b.add(faces + [grid(np.stack([e + k * thick / 2, e - k * thick / 2]), np.stack([out, out]))], paint if paint is not None else torn_steel(seed=seed), M, fine=.9)
def burst(b, path, r, paint, ends=(-1,), at=None, cols=10):
    """A pipe of sheet steel, torn open where it ends (0: where it begins, -1: behind): one looks into it past a ragged edge."""
    M = np.eye(4) if at is None else at; first = len(b.pieces); b.pipe(path, r, paint, cols, flanges=False, at=M); q = b.pieces[-1]; b.add([Sheet(sh.at - sh.normal * .2, -sh.normal, sh.flat, sh.tri) for sh in q.sheets], rgb(44, 38, 33), M, fine=.4); torn(b, first, [(*(b.lean @ M @ (*path[i], 1))[:3], r * 1.5) for i in ends], .45)
def flap(b, at, out, way, long=2., wide=1.5, curl=70, lift=32, paint=None, seed=1):
    """A piece of skin that a blast has folded back from the edge of a hole: it begins at `at`, goes on towards `way` and stands up to where the skin looks, `out`."""
    z = unit(V(*out)); x = V(*way); x = unit(x - z * (x @ z)); M = put(V(*at), np.stack([x, np.cross(z, x), z], 1)) @ put(turn=about('y', -lift)) @ put((long * .42, 0, -.1)); torn_plate(b, M, long, wide, curl, paint, seed)
def bed(b, r, height, deep, low=2.9, seed=4, sides=6, rows=9):
    """What has come down inside: a closed body of black rubble, `deep` below the roof, whose height over a place is height(points), and with the walls of five(r) down to `low`. Closed it has to be: the game lets smoke rise from the middle of a hit building's floor, and through a hole above an open room one sees that smoke, a pale field in the outline of the hole."""
    o = np.array(five(r)); ring = np.concatenate([o[i] + (o[(i + 1) % 5] - o[i]) * np.linspace(0, 1, sides, endpoint=False)[:, None] for i in range(5)]); ring = np.r_[ring, ring[:1]]; net = ring[None] * np.linspace(1, .04, rows)[:, None, None]; q = net.reshape(-1, 2)
    z = height(q) - deep + 1.3 * (cloud(np.c_[q, 0 * q[:, 0]], .55, seed, 2) - .5); net = np.c_[q, np.maximum(z, low + .1)].reshape(*net.shape[:2], 3); foot = np.c_[net[0, :, :2], np.full(len(ring), float(low))]; top = net.mean((0, 1)); b.add(soft(np.concatenate([foot[None], net])), gloom, fine=.5)
def core(b, r, levels, bites):
    """The rough stone inside a foot with five sides, where `torn` has taken its skin: from below to above (radius, up to this height). bites: (x, y, z, radius) as there."""
    for k, top, low in levels: near = [(x * k / r, y * k / r, q * .72) for x, y, z, q in bites]; b.stack(bitten(five(k), near), [(low, 0), (top, .1)], rough, w=.1)
def spill(b, bites, size=(.5, 1.6), much=1.):
    """Under each hole in a wall: pieces of it, the large ones close to the wall and lying on each other, small ones further out. No mound below them: that is a smooth cake from afar."""
    for i, (x, y, z, r) in enumerate(bites):
        k = 1 + r * .1 / math.hypot(x, y); debris(b, (x * k, y * k, .15), r * .8, int(much * (5 + 2 * r)), (size[1] * .8, size[1] * 1.5), old(PALE_STONE * .96), high=r * .45, seed=i + 3); k += .1; debris(b, (x * k, y * k, .05), r * 1.25, int(much * (8 + 3 * r)), size, old(PALE_STONE * 1.02), high=r * .2, seed=i + 13); b.litter((x * k, y * k, 0), r * 1.9, int(much * (8 + 3 * r)), (.5, 1.3), (STAIN * .9, PALE_STONE * .9, SOOT * 1.6), seed=i + 23, flat=20)

# ---------------------------------------------------------------- what is worn
def peppered(c, u, v, much=.6, pitch=.95, seed=3, size=(.13, .36)):
    """Holes that splinters have torn into sheet steel, each black with a bare edge, no two alike; u, v: the place along the sheet."""
    d = np.full(len(u), 9.); i0, j0 = np.floor(u / pitch), np.floor(v / pitch)
    for i in (-1, 0, 1):
        for j in (-1, 0, 1): a, e = i0 + i, j0 + j; r = size[0] + (size[1] - size[0]) * chance(a, e, seed=seed + 1) ** 2; x, y = (a + .15 + .7 * chance(a, e, seed=seed + 2)) * pitch, (e + .15 + .7 * chance(a, e, seed=seed + 3)) * pitch; d = np.minimum(d, np.hypot(u - x, v - y) - r + 9 * (chance(a, e, seed=seed) > much))
    c.lay(.55 * step(.2, .1, d), SILVER * .85); c.lay(step(.05, -.04, d), DARK * .45); c.lies -= d < .1
def worn_star(b, M, r, gap=.25, burnt=0.):
    """The sign of China's buildings as an old casting, dull and without colour, so that it is neither a target nor the colour of an army: a pale worn star that fills a dark disc of iron, a thin rim round it."""
    def skin(c):
        q, flat = np.hypot(c.b, c.c), np.abs(c.LN[:, 0]) > .5; c.lay(c.all, rgb(74, 72, 64), .7); blotch(c, 1.15, .85, .5, 3); c.lay((.25 if burnt else .6) * flat * step(r * .9, r * .95, q), rgb(158, 150, 128)); s = star(c.b, c.c, r * .9); c.lay(.7 * flat * band(-.02, .16, s, .05), DARK); c.lay(flat * step(.05, -.05, s), rgb(238, 226, 194) * (.62 if burnt else 1)); c.lay(.45 * flat * step(.5, .68, cloud(c.L, 1.3, 8, 2)), rgb(128, 96, 66)); c.lies -= .8
        if burnt: char(c, burnt, 5, .8)
    b.round([(-gap, 0), (-gap, r), (gap, r), (gap, 0)], M, skin, 18, w=.08, fine=1.6)
def rimed(b, first=0, up=.62):
    """Upright walls that have been built since `first` look half way to the sky, so that the drawing lays snow on them where their paint says so (`c.lies`)."""
    for p in b.pieces[first:]:
        M = p.places[0][:3, :3]
        for sh in p.sheets: n = np.asarray(sh.normal, float) @ M.T; flat = np.linalg.norm(n[:, :2], axis=1); on = (np.abs(n[:, 2]) < .3) & (flat > .5); n[on] = np.c_[n[on, :2] / flat[on, None] * math.sqrt(1 - up * up), np.full(on.sum(), up)]; sh.normal = n @ M
