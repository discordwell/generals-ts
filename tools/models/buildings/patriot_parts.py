# What America's turrets share: the block of concrete with the army's colour round its edge, the boxes and the cable beside it, the plate with a low wall on which the generals' own ones stand,
# the turntable and the launcher with four tubes. And a turret that is painted and shaded as it stands in the game, with its tubes raised.
from buildings.airfield_usa_parts import *
from buildings import kit as toolbox

PLAN = [(-7.15, -5.25), (-6.05, -5.25), (-6.05, -6.3), (6.05, -6.3), (6.05, -5.25), (7.15, -5.25), (7.15, 5.8), (6.05, 5.8), (6.05, 6.8), (-6.05, 6.8), (-6.05, 5.8), (-7.15, 5.8)]
TUBE, TUBE_TOP, CASE, LID, BLOCK, PLATE, DECK, HOSE = rgb(98, 118, 84), rgb(120, 138, 102), rgb(126, 138, 114), rgb(206, 198, 166), rgb(218, 208, 182), rgb(138, 135, 126), rgb(82, 86, 54), rgb(236, 238, 236)
green, steel, grey = metal(TUBE), metal(IRON), metal(PLATE)


# ---------------------------------------------------------------- a turret as it stands in the game
def raised(b, parts, pivot, degrees, above):
    """The parts that rise: what follows on them is built, painted and shaded as they stand in the game, `degrees` up round `pivot`, and laid down in the file, as the game's bones are at rest. above: what lies higher turns, so that its shade falls softly all round on what lies lower.
    Gives the matrix for `b.on(part, lean=..)`."""
    b.raised, b.above = (parts, put(pivot, about('y', -degrees)) @ put(-V(*pivot))), above; toolbox.Sky, tank.meshes = Turning, laid_down; return b.raised[1]
def laid_down(b, plain=tank.meshes):
    out = plain(b); parts, M = b.raised; back = np.linalg.inv(M)
    for name in parts:
        if name in out: out[name][0], out[name][1] = v_lean(back, out[name][0]), out[name][1] @ back[:3, :3].T
    return out
class Turning(toolbox.Sky):
    """The shade of a building of which the upper part turns (`b.on(part, turns=True)`)"""
    def __init__(s, b): tank.Sky.__init__(s, b); q = np.concatenate([s.hull, s.turret]).reshape(-1, 3); s.ROOM, s.above = 1000, b.above; s.mid = (q.min(0) + q.max(0)) / 2; s.hull, s.turret, s.ring = s.hull - s.mid, s.turret - s.mid, V(*b.ring, 0) - s.mid; s.SCALE = (s.ROOM - 8) / np.linalg.norm(np.ptp(q, axis=0))
    def of(s, at, normal, turns, n=90, low=-.25, near=.45, **k):
        up, out = at[:, 2] > s.above, np.zeros(len(at))
        for on, turret in ((up, True), (~up, False)):
            if on.any(): out[on] = tank.Sky.of(s, at[on] - s.mid, normal[on], turret, n, low, max(near, .2), **k)
        return out


# ---------------------------------------------------------------- what is torn
def torn(b, first, holes, rough=1.1, deep=0., rim=None):
    """What has been built since b.pieces had `first` entries is torn open at these places, (x, y, z, radius), and a fifth number, 1, for a hole in the middle of a large flat face, which has no corners near it: cut along a ragged line, with a pale edge. Small things in the middle of a hole are gone.
    deep: so thick it is, and along the line one sees that, painted with `rim`. Out: the line, for each of its pieces the places and where the wall looks there."""
    line = []
    def field(p): return np.min([np.linalg.norm(p - V(*h[:3]), axis=1) / h[3] + .8 * (cloud(p, .9 / h[3] ** .5, 9 + i, 2) - .5) for i, h in enumerate(holes)], 0)
    def cut(sh, M):
        size = lambda P: np.where(np.abs(field(P) - 1) < .5, rough, np.maximum(rough, np.min([np.full(len(P), 99.)] + [2.2 * (np.linalg.norm(P - V(*h[:3]), axis=1) - 1.2 * h[3]) for h in holes if len(h) > 4], 0))); sh = finer(sh, M, size); f = field(world(M, sh.at)) - 1; ends, turn = [], M[:3, :3].T; at, no, flat, tri = [list(q) for q in (sh.at, np.asarray(sh.normal, float), sh.flat)] + [[]]
        def between(i, j): t = f[i] / (f[i] - f[j]); [q.append(q[i] + (q[j] - q[i]) * t) for q in (at, no, flat)]; return len(at) - 1
        for t in sh.tri:
            on = [k for k in range(3) if f[t[k]] > 0]
            if len(on) == 3: tri.append(tuple(t))
            elif len(on) == 1: a, u, v = np.roll(t, -on[0]); p, q = between(a, u), between(a, v); tri.append((a, p, q)); ends.append((p, q))
            elif len(on) == 2: k = ({0, 1, 2} - set(on)).pop(); a, u, v = np.roll(t, -k); p, q = between(u, a), between(v, a); tri += [(u, v, q), (u, q, p)]; ends.append((p, q))
        line.extend((world(M, np.array([at[p], at[q]])), unit(np.array([no[p], no[q]])) @ turn) for p, q in ends)
        if not tri: return None
        new = object.__new__(Sheet); new.__dict__ = dict(at=np.array(at), normal=unit(np.array(no)), flat=np.array(flat), tri=np.array(tri), edge=sh.edge); return new
    left = []
    for p in b.pieces[first:]:
        if len(p.places) > 1 or max(np.linalg.norm(np.ptp(sh.at, axis=0)) for sh in p.sheets) < 1.5: p.places = [M for M in p.places if field(world(M, p.sheets[0].at).mean(0)[None])[0] > 1]; left += [p] if p.places else []; continue
        p.sheets = [q for q in (cut(sh, p.places[0]) for sh in p.sheets) if q is not None]
        def pale(c, paint=p.paint): paint(c); k = step(1.13, 1.03, field(c.P)); c.lay(.7 * k, np.minimum(c.col * 1.7 + .1, 1)); c.edge = np.where(k > .3, 9, c.edge)
        p.paint = pale; left += [p] if p.sheets else []
    b.pieces[first:] = left; line = joined(line)
    if deep:
        held, b.lean, sheets, g = b.lean, np.eye(4), [], np.random.default_rng(len(line))
        for P, N in line: mid = np.array([min((V(*h[:3]) for h in holes), key=lambda h: math.dist(h, q)) for q in P]); into = mid - P; into = unit(into - N * (into * N).sum(1)[:, None]); d = deep * g.uniform(.75, 1.25, len(P))[:, None]; sheets.append(grid(np.stack([P, P - N * d + into * d * .4]), np.stack([unit(into + N * .6)] * 2)))
        if sheets: b.add(sheets, rim if rim is not None else broken_edge, fine=.9)
        b.lean = held
    return line
def joined(pairs):
    """Short pieces of a line, (two places, two directions), as long ones"""
    key = lambda p: tuple(np.round(p, 2)); near = {}; [near.setdefault(key(P[i]), []).append((n, i)) for n, (P, _) in enumerate(pairs) for i in (0, 1)]; left, out = set(range(len(pairs))), []
    def walk(n, i):                                                      # from the end i of the piece n on
        P, N = [pairs[n][0][i]], [pairs[n][1][i]]
        while True:
            left.discard(n); i = 1 - i; P.append(pairs[n][0][i]); N.append(pairs[n][1][i]); go = [q for q in near[key(P[-1])] if q[0] in left]
            if not go: return np.array(P), np.array(N)
            n, i = go[0]
    for alone in (True, False):                                          # first those that have an end, then the rings
        for (n, i) in [q[0] for q in near.values() if len(q) == 1] if alone else [(n, 0) for n in range(len(pairs))]:
            if n in left: out.append(walk(n, i))
    return [(P, N) for P, N in out if np.linalg.norm(np.diff(P, axis=0), axis=1).sum() > .4]
def broken_edge(c): c.lay(c.all, BLOCK * .74, .95); blotch(c, 1.16, .7, .9, 5); c.col = c.col * (.82 + .36 * cloud(c.P, 1.7, 8, 2))[:, None]; c.lies -= .7
def irons(b, line, n=5, long=(.9, 2.4), seed=3, r=.13, low=.25):
    """Reinforcement that sticks out of the line of a hole (`torn`): each bar comes out of the thickness of the wall, unequal in length, and is bent outwards."""
    g = np.random.default_rng(seed); P, N = (np.concatenate(q) for q in zip(*line)); keep = np.nonzero(P[:, 2] > low + .5)[0]; held, b.lean = b.lean, np.eye(4); steel_ = lambda c: (c.lay(c.all, RUST * .62, .9), blotch(c, 1.5, .7, .8), setattr(c, 'lies', c.lies - 1))
    for i in keep[np.linspace(0, len(keep) - 1, n, dtype=int)] if len(keep) else []:
        p, o = P[i] - N[i] * .4, N[i]; side = unit(np.cross(o, V(0, 0, 1))) * g.uniform(-.6, .6) + V(0, 0, g.uniform(-.7, .25)); l = g.uniform(*long); q = [p, p + o * (.45 + .2 * l) + side * l * .1, p + o * (.45 + .55 * l) + side * l * .45, p + o * (.5 + .62 * l) + side * l * 1.05]; b.tube([V(*x[:2], max(x[2], low)) for x in q], r, steel_, 4, fine=.5)
    b.lean = held
def burnt(b, pieces, fields, more=None, film=.16, seed=11, team=.55):
    """Burnt black where a fire was: few large fields with soft edges, each (x, y, z, radius) and a fifth number, how many times as far it goes up as to its sides (1.7). What lies between them stays clean but for a thin grey film. more: f(c), 0 to 1, where else it has burnt."""
    fields = [(*q, 1.7)[:5] for q in fields]
    def skin(paint):
        def f(c):
            paint(c); wide, fine = cloud(c.P, .24, seed, 3) - .5, cloud(c.P, 1.3, seed + 4, 2) - .5; far = np.full(len(c.P), 9.)
            for x, y, z, r, up in fields: q = c.P - V(x, y, z); q[:, 2] *= np.where(q[:, 2] > 0, 1 / up, 1.2); far = np.minimum(far, np.linalg.norm(q, axis=1) / r)
            far = far + 1.5 * wide + .22 * fine; k, veil = step(1.08, .62, far), step(1.7, .8, far)
            if more is not None: m = more(c) + .9 * wide + .3 * fine; k, veil = np.maximum(k, step(.42, .68, m)), np.maximum(veil, step(.15, .55, m))
            keep = 1 - .85 * c.team; k, veil = k * keep, np.maximum(veil, film) * keep; c.col = c.col * (1 - veil[:, None] * V(.42, .46, .5)); c.lay(.94 * k, SOOT * (.75 + .9 * (fine + .5))[:, None]); c.team = c.team * (1 - team * k); c.bare = np.maximum(c.bare, .8 * k); c.lies -= 2.5 * k + .4 * veil; c.glow = c.glow * (1 - k)[:, None]
        return f
    for p in pieces: p.paint = skin(p.paint)
def lining(sheets): return [Sheet(sh.at, -np.asarray(sh.normal, float), sh.flat, sh.tri, sh.edge) for sh in sheets]          # the same body seen from inside


# ---------------------------------------------------------------- what stands still
def block(b, z=0., bites=(), sunk=0., tilt=()):
    """The foot of concrete. z: how high its plate lies; bites: (x, y, z, radius) where a corner is broken off: one sees the dark inside with its bent steel, and the pieces lie before it. sunk: so far its front right corner has come down, and the strip of colour with it; then one sees the drum on which the table turns. tilt: how the ring leans there."""
    def wall(c): concrete(BLOCK, None)(c); joints(c, (3.05, c.z - z, .2), (40, c.t, 0), dark=.25, wide=.14); streaks(c, z + 5.4, .3, long=3.)
    far = ways([PLAN])
    def rim_(c): up = far(np.c_[c.x, c.y]) > 1.16; grey(c); c.lies -= .5; joints(c, (40, c.x, 0), (40, c.y, .25), dark=.2); c.lay(1. - up, ARMY, team=True)
    since = b.now(); first = since[0]; b.stack(PLAN, [(z - 1.2 * (z == 0), .0), (z + 5.35, .1)], wall, w=.22); b.stack(PLAN, [(z + 5.3, .1), (z + 5.5, 0), (z + 6.0, 0), (z + 6.85, 1.15)], rim_, w=.12)
    if bites: corner_off(b, first, PLAN, ((.94, 5.6), (.8, 6.75)), z, bites)
    ring = lambda at: b.round([(0, 5.15), (.3, 5.15), (.3, 0)], at, steel, 28, w=.12)
    if not sunk: ring(put((0, 0, z + 6.8), UP)); return
    b.sink(since, folded([(-7.4, -6.6, 0), (7.4, -6.6, sunk), (7.4, .7, 0), (7.4, 7, 0), (-7.4, 7, 0)], [(0, 1, 2), (0, 2, 3), (0, 3, 4)]), z + .4, z + 5.3)
    b.round([(0, 4.5), (5, 4.5), (5, 0)], put((0, 0, z + 1.9), UP), lambda c: (steel(c), c.lay(.6 * ridges(np.arctan2(c.c, c.b), np.pi / 10) * (np.abs(c.LN[:, 0]) < .5), DARK)), 24, w=.1); ring(put((0, 0, z + 6.75), turned(*tilt)) @ put(turn=UP))
def corner_off(b, first, plan, steps, z, bites):
    """What was built since `first`, a block on this plan, has lost a corner at each of `bites`: inside it is dark and rough, steel sticks out, and the pieces lie before it. steps: (share of the plan, height) of the body that one sees then."""
    line = torn(b, first, [(u, v, z + h, *r) for u, v, h, *r in bites], deep=.85); bites = [q[:4] for q in bites]; P = np.array(plan); low = min(h - r * .75 for *_, h, r in bites)
    for k, top in steps: b.stack(bitten(P * k, [(u * (1 + k) / 2, v * (1 + k) / 2, r * .8) for u, v, h, r in bites]), [(z + .1, 0), (z + top, 0)], rubble, w=.1)
    b.stack(P * steps[0][0], [(z - .3, 0), (z + max(low, .6), 0)], rubble, w=.1)
    for i, (u, v, h, r) in enumerate(bites):
        mine = [(P_, N_) for P_, N_ in line if np.linalg.norm(P_ - V(u, v, z + h), axis=1).min() < r * 1.35]; mine and irons(b, mine, int(3 + r * 1.2), (.7, .5 + r * .6), seed=i + 2); b.heap((u * .98, v * .98, z - .1), r * .58, .9, rgb(138, 128, 108), seed=i, n=10); b.chunks((u * .98, v * .98, z + .1), r * .62, int(5 + r * 2.4), (.5, 1.5), concrete(BLOCK * .98, None), high=.7, seed=i + 3)
def rubble(c): c.lay(c.all, rgb(70, 63, 54), .9); blotch(c, 1.35, .6, .6, 3)

def cabinet(b, at, turn, wide, deep, high, drop, z=0., crushed=False):
    """A green box of electronics that leans on the block: its slanting lid with a fan and a field of slats. at: the middle of its back, at the wall; drop: how much lower its front is."""
    if crushed: high, drop = high * .78, drop + .9
    M = put((*at, z), turned(('x', 9 * crushed), ('y', 7 * crushed), ('z', turn))) @ put((-.65 * crushed, 0, 0)); w = wide / 2; lid = math.atan2(drop, deep - .35)
    b.add(solid([[(0, y, -1.2 * (z == 0)), (deep, y, -1.2 * (z == 0)), (deep - .3, y, high - drop), (0, y, high)] for y in (-w, w)], .2), lambda c: (metal(CASE)(c), joints(c, (2.6, c.c, 1.3), dark=.3, wide=.12)), M)
    L = M @ put(((deep - .3) / 2, 0, high - drop / 2), about('y', math.degrees(lid))); long = math.hypot(deep, drop) * .5 - .35
    def slats(c): grey(c); c.lay((.35 + .5 * ridges(c.b, .62)) * (c.edge > .16), DARK)
    if crushed: L = L @ put((.5, .3, .35), turned(('x', 12), ('y', -14), ('z', 16)))
    b.box((-long, long), (-w + .35, w * .25), (-.1, .16), slats, at=[L], w=.08); crushed or b.round([(-.1, .95), (.22, .95), (.22, .68), (.06, .64), (.06, 0)], L @ put((0, w * .62, 0), UP), lambda c: (grey(c), c.lay(step(.7, .6, np.hypot(c.b, c.c)) * (1 - .55 * step(.2, .1, np.abs(np.sin(2 * np.arctan2(c.c, c.b))))), DARK)), 14, w=.07)

def hose(c): c.lay(c.all, HOSE, .8); joints(c, (1.15, c.a + c.b, 0), dark=.3, wide=.13); c.bare = c.all * 1.; c.lies -= 1          # the brightest line at its foot: no dust lies on it
def boxes(b, z=0., crushed=()):
    for i, q in enumerate((((.65, 6.6), 90, 5.2, 2.85, 5.1, 1.2), ((-2.62, -6.1), -90, 5.25, 2.95, 5.1, 1.2), ((7., -1.55), 0, 3.1, 2.8, 3.3, .35))): cabinet(b, *q, z, i in crushed)
    b.tube([(-.3, -7.7, z + .42), (3, -7.75, z + .42), (6.2, -7.8, z + .42), (7.7, -7.3, z + .42), (8.3, -6.2, z + .42), (8.35, -4.5, z + .42), (8.3, -2.8, z + .42)], .46, hose, 8)


def swept(paint, much=.6): return lambda c: (paint(c), setattr(c, 'lies', c.lies - much))          # a floor on which little sand and snow stays, so that it keeps its own grey in the desert
def plate(b, bites=()):
    """What the generals' own ones stand on: a plate with a low wall at its four corners, striped dark and pale, and slanting edges between them. bites: (x, y, radius, height) where the wall is broken down"""
    x0, x1, y0, y1, w, z = -11.4, 12.9, -12.15, 12.15, 1.45, 1.72
    b.box((x0 + w - .2, x1 - w + .2), (y0 + w - .2, y1 - w + .2), (-1.2, z), swept(concrete(rgb(190, 184, 172), (6.1, 6.1))), w=.05)
    def zebra(c):                                                         # long black slots across the whole top of the wall, as a grating, with a closed edge round them; its faces dark with rain and dirt
        concrete(BLOCK * .92, None)(c); up = c.N[:, 2] > .9; ax, ay = np.minimum(c.x - x0, x1 - c.x), np.minimum(c.y - y0, y1 - c.y); v, u = np.where(ax < w, ax, ay), np.where(ax < w, ay, ax); row = (u - w - .1) / .86; slot = up * step(.15, .21, v) * step(w - .17, w - .23, v) * step(0, .02, row) * step(7, 6.98, row) * step(.60, .52, np.abs(row % 1 - .5) * 2)
        outer = ~up * (np.minimum(ax, ay) < .4); c.col = c.col * (1 - .3 * outer * step(3.3, 2.6, c.z) - .12 * (~up))[:, None]; streaks(c, 3.3, .6, colour=rgb(66, 58, 46), long=4., seed=6); blotch(c, 1.05, .78, .16, 8); c.lay(slot, DARK * .45); c.lies -= slot
    for (cx, sx), (cy, sy) in ((p, q) for p in ((x0, 1), (x1, -1)) for q in ((y0, 1), (y1, -1))):
        near = [q for q in bites if math.hypot(q[0] - cx, q[1] - cy) < q[2] + 7]
        if near: path = [(cx, cy + sy * 7.65), (cx, cy), (cx + sx * 7.68, cy)]; b.walls(path if sx * sy > 0 else path[::-1], (-1.2, 3.35), w, closed=False, bites=near, paint=zebra, inside=zebra, w=.18); [b.chunks((u * .86, v * .86, z - .2), r * .32, 9, (.5, 1.5), concrete(BLOCK * .95, None), seed=5, high=.5) for u, v, r, h in near]; continue
        L = [(cx, cy), (cx + sx * 7.68, cy), (cx + sx * 7.68, cy + sy * w), (cx + sx * w, cy + sy * w), (cx + sx * w, cy + sy * 7.65), (cx, cy + sy * 7.65)]; b.stack(L if sx * sy > 0 else L[::-1], [(-1.2, 0), (3.35, .08)], zebra, w=.18)
    def ramp(c): steel(c); concrete(BLOCK * .84, None)(c); long = np.abs(c.LN[:, 2]) > .3; c.lay(long * step(.38, .5, c.edge) * .85, DARK * 1.2)
    for at, turn, half in (((.72, y0), 90, 4.5), ((.72, y1), -90, 4.5), ((x0, 0), 0, 4.52), ((x1, 0), 180, 4.52)): b.add(solid([[(0, y, -1.2), (0, y, .8), (w + .05, y, z + .02), (w + .05, y, -1.2)] for y in (-half, half)], .1), ramp, put((*at, 0), turned(('z', turn))))


def charred_rim(c):
    """How much the wall at the edge of this plate has burnt (`burnt`, more): long black stretches with clean ones between them"""
    near = np.min([c.x + 11.4, 12.9 - c.x, c.y + 12.15, 12.15 - c.y], 0); return step(2.9, .9, near) * (.5 + 1.7 * (cloud(c.P * V(1, 1, .3), .13, 47, 2) - .42))


# ---------------------------------------------------------------- what turns
HINGE = V(-5.9, 0, 10.2)
def turntable(b, z=0., white=None):
    """`b.on` comes before it. A thick dark plate with six corners and three bold ribs, darker than the block below it, and the two brackets in which the launcher hangs. No sand lies on it, or it would have the colour of the desert. white: this paint is over it, worn off in its middle, and snow lies there."""
    plan, h = [(-5.15, -3.05), (0, -4.7), (5.15, -3.05), (5.15, 3.05), (0, 4.7), (-5.15, 3.05)], z + 6.95; far = ways([plan])
    def deck(c): metal(DECK)(c); up = c.LN[:, 2] > .8; c.col = c.col * (1 - .3 * (np.abs(c.LN[:, 2]) < .5) + .16 * up * step(.95, .8, far(np.c_[c.a, c.b])))[:, None]; c.lay(.6 * up * band(.8, 1.02, far(np.c_[c.a, c.b]), .06), DARK); blotch(c, 1.12, .8, .3, 6); c.lies -= .9 if white is None else .3; white is not None and c.lay(up * .8 * step(1.6, 1.1, far(np.c_[c.a, c.b]) + 1.6 * (cloud(c.P, .5, 9, 2) - .5)), white)
    def rib(c): metal(DECK * 1.3)(c); c.lies -= .9
    b.stack(plan, [(h, .15), (h + .2, 0), (h + 1.0, 0), (h + 1.2, .2)], deck, w=.16)
    for x, w in ((-3.1, 3.05), (0, 3.7), (3.1, 3.05)): b.box((x - .48, x + .48), (-w, w), (h + 1., h + 1.62), rib, w=.18)
    for s in (1, -1): y = sorted((s * 2.15, s * 2.95)); b.hull([(-.8, 7.9), (-4.5, 7.5), (-6.75, 9.7), (-6.6, 10.5), (-5.6, 10.85), (-4.9, 10.3)], tuple(y), metal(IRON * 1.15), w=.16, at=put((0, 0, z)))

def launcher(b, M, z=0., holes=(), bent=(), tone=(TUBE, TUBE_TOP)):
    """Four tubes in two frames of the army's colour, on rails, with two rams below. M: how it is raised; holes: (x, y, z, radius) where tubes are torn open, as they lie at rest: below the steel one sees the rocket; bent: what has happened to its frames, `torn` or nothing; tone: of its tubes, and of their upper sides, and a third one that shows in streaks between the ribs and at the ends where the launcher is painted white over it."""
    b.on('TURRETEL', True, M @ put((0, 0, z))); x0, x1 = -8.25, 7.45; plain, ribs = len(tone) < 3, [x + (x1 - x0) / 2 * s for s, x in ((-1, .4), (0, -2.3), (0, 2.3), (1, -.45))]
    def skin(c):
        metal(tone[0])(c); c.lay(.45 * (c.LN[:, 2] > .8), tone[1]); joints(c, (40, c.b, 0), dark=.15 * 1., wide=.1); c.lay(.8 * band(5.5, 6.3, c.a), LID if plain else tone[1])
        if plain: return
        line = cloud(c.L * V(.10, 2.4, 2.4), 1., 31, 2); near = np.min([np.abs(c.a - x) for x in ribs], 0); across = np.where(np.abs(c.LN[:, 2]) > .6, c.b, c.c); c.lay(np.max([.95 * step(.62, .28, near + .9 * (line - .5)), .85 * np.exp(-((np.abs(across) - .52) / .13) ** 2), .7 * step(.38, .32, line), .9 * step((x1 - x0) / 2 - 1.5, (x1 - x0) / 2 - .9, np.abs(c.a) + 1.2 * (line - .5))], 0), tone[2]); c.lies -= .5
    def front(c): metal(LID if plain else tone[0])(c); q = np.hypot(c.b, c.c); c.lay(.55 * band(.62, .74, q, .05), DARK); c.lay(.8 * (np.abs(c.LN[:, 0]) < .5), DARK)
    def back(c): steel(c); q = np.hypot(c.b, c.c); c.lay(step(1.02, .9, q) * (1 - .75 * step(.2, .12, np.minimum(np.abs(c.b), np.abs(c.c)))), DARK * .8)
    for h in (14.5, 11.45):
      for mid in ([[put(((x0 + x1) / 2, s * 1.64, h))] for s in (1, -1)] if holes else [[put(((x0 + x1) / 2, s * 1.64, h)) for s in (1, -1)]]):
        first = len(b.pieces); half = (x1 - x0) / 2; r = lambda x, g: [(x, a * (1.41 - g), e * (1.3 - g)) for a, e in ((1, 1), (-1, 1), (-1, -1), (1, -1))]; b.add(solid([r(-half + .25, 0), r(half - .25, 0)], .26), skin, mid)
        for x in ribs: b.add(solid([[(x + d, a * 1.5, e * 1.38) for a, e in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for d in (-.22, .22)], .14), metal(tone[0] * 1.12 if plain else tone[2] * 1.1), mid, fine=.6)
        if any(math.dist(mid[0][1:3, 3], q[1:3]) < 2 + q[3] for q in holes):
            b.add(lining(solid([r(-half + .5, .12), r(half - .3, .12)], .1)), DARK * 1.1, mid, fine=.5); torn(b, first, [(*(b.lean @ V(*q[:3], 1))[:3], q[3]) for q in holes], .9)
            b.round([(-half + 1, .8), (half - 3.4, .8), (half - 2.6, .72), (half - 1.5, .36), (half - 1.1, 0)], mid, metal(LID * 1.05), 12, fine=.6)
            if any(q[0] > 5.5 and math.dist(mid[0][1:3, 3], q[1:3]) < 1.2 for q in holes): continue
        b.round([(half - .3, 1.2), (half, 1.2), (half, 1.02), (half - .08, .98), (half + .02, 0)], mid, front, 18, w=.07); b.round([(half - .3, 1.12), (half - .02, 1.12), (half - .02, .9), (half - .5, .85), (half - .5, 0)], [m @ put((0, 0, 0), about('z', 180)) for m in mid], back, 16, w=.07)
    for y in (1.5, -1.5): b.box((-6.9, 4.9), (y - .4, y + .4), (9.55, 10.25), steel, w=.12)
    b.round([(-3.25, .55), (3.25, .55)], put((HINGE[0], 0, 9.95), LEFT), grey, 12, w=.1)
    back = np.linalg.inv(b.lean); at = lambda x, y, h: tuple((back @ V(x, y, h + z, 1))[:3])          # two rams: as it stands they end in the table; they reach on into the block, so that no gap opens when it rises further
    for y in (1.5, -1.5): b.round([(0, .58), (6.4, .58), (6.7, .5), (6.7, 0)], along(at(2.1, y, 4.9), at(.3, y, 15.9)), steel, 12, w=.08, fine=.7); b.rod(at(2.1 - 1.8 * .55, y, 4.9 + 11 * .55), at(.3, y, 15.9), .34, LID, 8); b.box((.3, 1.8), (y - .5, y + .5), (9.2, 9.9), steel, w=.12)
    b.on('HOUSECOLOR02', True, M @ put((0, 0, z))); frames(b, bent)

def frames(b, bent=()):
    """Two bands of the army's colour round the tubes. bent `torn`: the near post of the front one is gone with the tube that it held; its upper bar still lies on the far tube and hangs down from it, and nothing of it is left on the near ones."""
    bars = (((-3.36, 3.36), (15.72, 16.12)), ((-3.36, 3.36), (9.85, 10.25)), ((2.98, 3.38), (9.9, 16.05)), ((-3.38, -2.98), (9.9, 16.05)), ((-.2, .2), (10, 16)), ((-3.1, 3.1), (12.8, 13.15))); d = .46
    for k, x in enumerate((-4.62, 4.22)):
        if k and bent: b.box((x - d, x + d), (.3, 3.36), (9.85, 10.25), army, w=.13); b.box((x - d, x + d), *bars[2], army, w=.13); hanging(b, x, d); continue
        [b.box((x - d, x + d), *q, army, w=.13) for q in bars]
def hanging(b, x, d):
    path = np.array([(x, 3.36, 15.92), (x, 1.2, 15.95), (x + .05, .5, 15.75), (x + .2, .02, 15.05), (x + .45, -.16, 13.9), (x + .95, -.5, 12.7), (x + 1.35, -1.15, 12.05)]); way = unit(np.gradient(path, axis=0)); side = np.array([(1, 0, .0)] * len(path)) + np.linspace(0, 1, len(path))[:, None] ** 2 * V(-.15, .35, .25); up = unit(np.cross(way, side)); up *= np.sign(up[0, 2]); side = unit(np.cross(up, way)) * d
    ring = [path + a * side + h * up * .2 for a, h in ((1, 1), (-1, 1), (-1, -1), (1, -1))]; b.add([grid(np.stack([p, q]), np.stack([n, n])) for p, q, n in ((ring[0], ring[1], up), (ring[2], ring[3], -up), (ring[1], ring[2], -side / d), (ring[3], ring[0], side / d))] + [face(np.array([r[-1] for r in ring]), way[-1])], army)
