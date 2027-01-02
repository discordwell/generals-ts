# What China's airfield has beside china_parts.py and warfactory_china_parts.py, for other buildings too: a roof whose sides are not equally wide, a roof of sheet over an arch, marks of a runway.
#
# planked, charred             paint: old boards on a roof, snow and sand along their lower and upper ends; and the same after a fire
# Hipped, roofed               the form of a curved roof over any outline, each side as wide as it is; its boards, its edge, its ridges
# burnt_through, boards_left   the same where it has burnt: boards break off along their own length, some far further than the others, black at their ends
# arched                       a shallow arch of sheet along Y
# melted                       neither snow nor sand where it has burnt
# laid                         for all that is level or nearly so: snow lies as soft as the paint says, and the wind of the drawing takes none of it
# toothed                      paint: a star on black in a thick wreath with teeth, the mark of China's places for helicopters
# slanted, dashed, wheels      paint: a field of slanting stripes, a broken line, the traces of a jet's wheels
# five                         the plan of a tower with five sides
import copy
from buildings.airfield_usa_parts import broken
from buildings.warfactory_china_parts import *
from buildings.command_china_parts import hanging, bars
from buildings.airfield_usa_plate import strewn

YELLOW, WHITE, TYRE, OLDWOOD, EDGE_ = rgb(206, 164, 62), rgb(212, 204, 182), rgb(52, 47, 42), rgb(84, 57, 37), rgb(90, 64, 44)


# ---------------------------------------------------------------- roofs
class Hipped(Eaves):
    """As `Eaves`, but its sides need not be equally wide. A side whose two outlines lie one above the other is a gable."""
    def __init__(o, *a, **k): super().__init__(*a, **k); o.wides = ((o.A - o.B) * o.out).sum(1)
    def side(o, i): q = copy.copy(o); q.wide = o.wides[i]; q.slope = math.hypot(1, (o.z1 - o.z0) / q.wide); return q
    def skin(o, i, paint):
        """c.top: how far it is to the upper end of the boards"""
        return super().skin(i, lambda c: (setattr(c, 'top', o.wide * o.slope - c.s), paint(c)))
PITCH = 3.1                                                               # how wide the boards of a roof are
# boards as `planked` needs them below its own snow: those of warfactory_china_parts.py have a veil of snow of their own
def boarded(base=BOARD, pitch=2.9, seed=3):
    """Wide boards that run down a slope, each of another tone, with dark gaps and a row of ends."""
    def paint(c): n = np.floor(c.t / pitch); k = men.noise(np.c_[n, n * 0, n * 0] * 1., 1.7, seed); c.lay(c.all, base, .85); c.col = c.col * (.86 + .3 * k)[:, None]; c.col = c.col * (1 + .24 * np.exp(-(((c.t / pitch) % 1 - .17) / .09) ** 2))[:, None]; joints(c, (pitch, c.t, 0), dark=.6, wide=.22); joints(c, (6.4, c.s + 3.7 * k, 0), dark=.1, wide=.22); blotch(c, 1.12, .84, .1, seed); c.lies -= .15 + .6 * step(.4, .62, cloud(np.c_[c.t * .6, c.s * .12, c.t * 0 + seed], .8, seed + 2, 2))      # snow slides off in streaks: one still sees what the roof is made of
    return paint
def burnt_through(o, i, holes, seed):
    """For the side i of a roof: which boards have burnt through, {number: (from, to)}, measured up from the eaves. holes: (x, y, radius) from above. Each board is broken off along its own length, and here and there one is still there, or is gone to the eaves."""
    a = o.A[i]; long = np.linalg.norm(o.A[(i + 1) % o.n] - a); g = np.random.default_rng(seed + 7 * i); gone = {}
    for n in range(math.floor(-long / 2 / PITCH), math.ceil(long / 2 / PITCH)):
        for x, y, r in holes:
            t, up = (V(x, y) - a) @ o.d[i] - long / 2, -(V(x, y) - a) @ o.out[i]; half = r * r * 1.15 - (t - (n + .5) * PITCH) ** 2; k, kind = g.uniform(0, 1, 2), g.uniform()
            if half <= 0: continue
            half = math.sqrt(half); lo, hi = up - half * (.5 + 1.1 * k[0]), up + half * (.5 + 1.1 * k[1])
            if kind < .16: lo = up + half * .35                           # one that reaches far over the hole from below
            elif kind < .3: hi = up - half * .3                           # and one from above
            lo, hi = (-9 if lo < 2.4 else lo), (99 if hi > o.wides[i] - 1.2 else hi)
            if hi - lo > 1: q = gone.get(n, (99, -9)); gone[n] = (min(lo, q[0]), max(hi, q[1]))
    return gone
def boards_left(b, o, i, paint, gone, seed=3, rows=4):
    """The boards of one side, each a strip of its own where it is broken; their ends are black and hang a little."""
    q = o.side(i); j = (i + 1) % o.n; d, a, wide = o.d[i], o.A[i], q.wide; long = np.linalg.norm(o.A[j] - a); before, above = (o.B[i] - a) @ d, np.linalg.norm(o.B[j] - o.B[i]); after = long - before - above; g = np.random.default_rng(seed + i); at, flat, tri = [], [], []
    top = lambda t: min(1, t / before if before > 1e-6 else 1, (long - t) / after if after > 1e-6 else 1)                                                                                          # how far up a board goes until the ridge cuts it
    def strip(t0, t1, lo, hi, ends):
        v0, v1 = ([(1 - k) * max(lo + s * e[0], 0) + k * max(min(hi + s * e[1], top(t)), 0) for k in np.linspace(0, 1, rows)] for t, s in ((t0, -1), (t1, 1)) for e in (ends[:2],)); n = len(at); drop = np.linspace(ends[2], ends[3], rows)
        if max(v0[-1] - v0[0], v1[-1] - v1[0]) < .04: return
        for a0, a1, z in zip(v0, v1, drop):
            for t, v in ((t0, a0), (t1, a1)): share = (1 - v) * long + v * above; at.append(o.at(i, np.clip((t - v * before) / max(share, 1e-6), 0, 1), v, -z)); flat.append((t, v * wide * q.slope))
        for m in range(rows - 1): k = n + 2 * m; tri.extend([(k, k + 1, k + 3), (k, k + 3, k + 2)])
    for n in range(math.floor(-long / 2 / PITCH), math.ceil(long / 2 / PITCH)):
        t0, t1 = (float(np.clip(k * PITCH + long / 2, 0, long)) for k in (n, n + 1)); lo, hi = gone.get(n, (None, None))
        if t1 - t0 < .01: continue
        if lo is None: strip(t0, t1, 0, 1, (0, 0, 0, 0)); continue
        if lo > 0: strip(t0, t1, 0, lo / wide, (0, g.uniform(-.05, .05), 0, g.uniform(.1, .9)))
        if hi < wide: strip(t0, t1, hi / wide, 1, (g.uniform(-.05, .05), 0, g.uniform(.3, 1.5), 0))
    at, flat, tri = np.array(at, float).reshape(-1, 3), np.array(flat, float).reshape(-1, 2), np.array(tri, int).reshape(-1, 3); no = np.zeros_like(at); f = np.cross(at[tri[:, 1]] - at[tri[:, 0]], at[tri[:, 2]] - at[tri[:, 0]]); [np.add.at(no, tri[:, k], f * np.sign(f[:, 2:])) for k in range(3)]
    def ends(c):
        paint(c); n = np.floor(c.t / PITCH); far = np.full(len(c.t), 99.); side = c.t / PITCH - n
        for k in np.unique(n):
            on = n == k; s = c.s[on] / q.slope
            for m, beside in ((k, 0 * s), (k - 1, side[on] * PITCH), (k + 1, (1 - side[on]) * PITCH)):
                if m in gone: lo, hi = gone[m]; far[on] = np.minimum(far[on], np.hypot(np.where(beside == 0, np.minimum(np.abs(s - lo), np.abs(s - hi)), np.maximum(np.maximum(lo - s, s - hi), 0)), 1.5 * beside + (.8 if m != k else 0)))
        wild = far + 3.4 * (cloud(np.c_[c.t * 1.1, c.s * .3, 0 * c.t], .8, seed + 3, 3) - .5); c.lay(.6 * step(7, 2, wild), SOOT * 1.1); c.lay(.95 * step(2.4, .7, wild), DARK * .5); c.lies -= step(6, 2, wild); c.edge = np.where(far < 1.5, 9, c.edge)
    b.add([Sheet(at, unit(no), flat, tri)], q.skin(i, ends))
def roofed(b, o, edge, trim, top=None, r=.5, seed=3, sides=None, rows=4, tip=.7, paint=None, holes=(), left=.6, breaks=()):
    """Boards, an edge in the paint `trim` along the eaves, and one of wood (`top`) where the roof ends above. Sections as of `moulding`. holes: (x, y, radius) where it has burnt through; one sees its beams there, `left` of them whole. breaks: (x, y, radius) where the edge along the eaves is broken out too."""
    sides = range(o.n) if sides is None else sides; coat = paint or planked(seed); hit = [i for i in struck(o, holes) if i in sides] if len(holes) else []; missing = {i: burnt_through(o, i, holes, seed) for i in hit}
    for i in sides:
        q = o.side(i); covering(b, q, coat, [i], rows) if not missing.get(i) else boards_left(b, o, i, coat, missing[i], seed, rows); first = len(b.pieces); moulding(b, q, 0, edge, trim, [i], torn=hit if breaks else ()); breaks and pierce(b, first, [(x, y, *deepest(o, x, y), h) for x, y, h in breaks], seed)
        top and moulding(b, q, 1, top, EDGE_, [i])
    first = len(b.pieces); hips(b, o, r, EDGE_ if not len(holes) else DARK * 1.5, tip=tip, n=5 if not len(holes) else 9); len(holes) and pierce(b, first, [(x, y, *deepest(o, x, y), h * .62) for x, y, h in holes], seed)
    if len(holes):                                                        # below the beams it is dark, also where a hole lies out over the wall
        burnt = lambda c: (c.lay(c.all, rgb(54, 42, 34)), blotch(c, 1.3, .6, .3, seed), np.subtract(c.lies, 1, out=c.lies)); rafters(b, o, holes, seed=seed, left=left, paint=burnt)
        for i in hit: b.add(sheet_up(o.at(i, np.linspace(.01, .99, 9)[None], np.array([.06, .5, .97])[:, None], -1.9)), lambda c: (c.lay(c.all, DARK * .45), np.subtract(c.lies, 2, out=c.lies)), fine=.3)
        for i in hit:                                                     # and beams that run along, below the boards
            t = [(n + .5) * PITCH for n in missing[i]]; long = np.linalg.norm(o.A[(i + 1) % o.n] - o.A[i])
            if t: s = np.clip((np.linspace(min(t) - 2.6, max(t) + 2.6, 5) + long / 2) / long, .02, .98); [b.tube(o.at(i, s, v, -.75), .34, burnt, 4, fine=.5) for v in (.3, .68)]
def deepest(o, x, y):
    """How high the roof lies at x, y"""
    s, v = np.meshgrid(np.linspace(0, 1, 60), np.linspace(0, 1, 20)); q = np.concatenate([o.at(i, s, v).reshape(-1, 3) for i in range(o.n)]); return (q[np.linalg.norm(q[:, :2] - (x, y), axis=1).argmin(), 2],)
def dent(x, y, a, e, rx, ry, deep): return deep * np.exp(-((x - a) / rx) ** 2 - ((y - e) / ry) ** 2)
def laid(b, z=.945, way=(.66, .75), parts=('body',)):
    """The wind of the drawing takes snow in hard patches from what looks up more than `z` (enhance_lain.rs), and leaves it on what leans by 20 to 45 degrees. So the normals of flat roofs lean a little further down their slope, and those of level ground across the sun, whose light stays nearly the same; then `c.lies` alone says how much lies where."""
    for p in b.pieces:
        if p.part not in parts: continue
        R = p.places[0][:3, :3] / np.cbrt(abs(np.linalg.det(p.places[0][:3, :3])))
        for sh in p.sheets: n = np.asarray(sh.normal, float) @ R.T; long = np.linalg.norm(n[:, :2], axis=1); on = n[:, 2] > z; d = np.where(long[:, None] > .09, n[:, :2] / np.maximum(long, 1e-6)[:, None], unit(V(*way))); n[on] = np.c_[d[on] * math.sqrt(1 - z * z), np.full(on.sum(), z)]; sh.normal = n @ R
def melted(b, k=.95, reach=1.):
    """Where it has burnt lies no snow and no sand, or nobody would see it. reach: how far, in parts of the radius of each fire"""
    def over(paint):
        def skin(c): paint(c); near = np.min([np.linalg.norm(c.P - V(x, y, z), axis=1) / (r * reach) for x, y, z, r in b.soot], 0) + .5 * (cloud(c.P, .2, 40, 2) - .5); c.lies -= k * step(1, .5, near)
        return skin
    for p in b.pieces: p.paint = over(p.paint)
def arched(b, y, arc, paint, rows=2, edge=None, deep=.5):
    """Sheet over an arc of (x, z), from left to right, along Y from y[0] to y[1]; edge: paint of what one sees of its thickness."""
    arc = np.array(arc, float); net = np.array([[(p, v, q) for p, q in arc] for v in np.linspace(*y, rows)]); b.add(sheet_up(net), along_(paint, lambda c: c.P[:, 1], lambda c: c.P[:, 0]))
    for v, s in ((y[0], -1), (y[1], 1)): line = net[0] * (1, 0, 1) + (0, v, 0); b.add([grid(np.stack([line, line - (0, 0, deep)]), np.broadcast_to(V(0, s, 0), (2, *line.shape)))], edge, fine=.6)
    for k, s in ((0, -1), (-1, 1)): line = net[:, k]; b.add([grid(np.stack([line, line - (0, 0, deep)]), np.broadcast_to(V(s, 0, 0), (2, *line.shape)))], edge, fine=.6)
def planked(seed=3, base=OLDWOOD * 1.15):
    """Boards as on all of China's roofs, old: darker, one or the other bleached, wide gaps between them. Snow and sand lie along the eaves and above, drawn out between the boards, each as far as it likes"""
    under = boarded(base, PITCH, seed)
    def paint(c):
        under(c); n = np.floor(c.t / PITCH); k = men.noise(np.c_[n, n * 0 + 5, n * 0] * 1., 2.3, seed + 4); c.lay(.5 * step(.62, .8, k), rgb(150, 120, 92)); c.col = c.col * (1 - .3 * step(.3, .12, k))[:, None]; joints(c, (PITCH, c.t, 0), dark=.55, wide=.3); c.lay(.35 * step(2.2, .2, c.s + 1.6 * (cloud(c.P, .5, seed, 2) - .5)), rgb(64, 46, 34))
        wide = c.s + c.top; long, high = np.minimum(4 + 8 * chance(n, seed=seed + 5), .33 * wide + .44 * wide * chance(n, seed=seed + 5)), np.minimum(1.5 + 4 * chance(n, seed=seed + 6), .24 * wide); hair = cloud(np.c_[c.t * 1.5, c.s * .16, 0 * c.t], .8, seed + 9, 3); way = np.abs(c.t / PITCH % 1 - .5) * 2; c.col = c.col * .94; c.lay(.16 * step(long, 0, c.s + 4 * (hair - .5)), rgb(158, 140, 120)); c.lies = 0 * c.lies; strewn(c, np.clip(.22 + .36 * step(.48, .68, hair) + .95 * step(long, long * .25, c.s + 5 * (hair - .5)) + .7 * step(high, .3, c.top + 4 * (hair - .5)) - .25 * step(.8, .95, way), 0, 1))
    return paint
def charred(seed=3, base=OLDWOOD * 1.15):
    """The same roof after a fire: grey ash drawn along the boards, a few of them burnt black from one end, each as far as it likes. What has not burnt is half white in winter: thick along the eaves and above, drawn out between the boards"""
    under = planked(seed, base)
    def paint(c):
        under(c); n = np.floor(c.t / PITCH); who, far = chance(n, seed=seed + 8), chance(n, seed=seed + 9); hair = cloud(np.c_[c.t * .8, c.s * .2, 0 * c.t], .8, seed + 2, 4); field = cloud(c.P, .09, seed + 6, 3)
        c.lay(.5 * step(.52, .66, hair) * step(.42, .58, field), rgb(122, 112, 100)); c.lay(.62 * step(.5, .32, hair) * step(.56, .4, field), SOOT * 1.3); way = np.where(far > .5, c.s, c.top) + 3 * (hair - .5); c.lay(.88 * (who > .8) * step(3 + 9 * far, 1 + 7 * far, way), DARK * .9); c.bare = np.maximum(c.bare, .3)          # one still sees of what the roof is made
        wide = c.s + c.top; gap = np.abs(c.t / PITCH - np.round(c.t / PITCH)) * PITCH; low, high = wide * (.3 + .4 * chance(n, seed=seed + 5)), wide * (.12 + .2 * chance(n, seed=seed + 6)); blown = 5 * (hair - .5); c.lies = 0 * c.lies; strewn(c, np.clip(np.maximum.reduce([.2 + .5 * step(.4, .66, hair), .95 * step(low, low * .3, c.s + blown), .8 * step(high, high * .2, c.top + blown)]) + .4 * np.exp(-(gap / .5) ** 2), 0, 1) * (1 - .6 * (who > .8) * step(3 + 9 * far, 1 + 7 * far, way)))
    return paint
def five(x, y, r): return [(x + r * math.cos(a), y + r * math.sin(a)) for a in np.radians(90 + 72 * np.arange(5))]


# ---------------------------------------------------------------- paint
def toothed(c, u, v, r, on=1., n=22, gold=rgb(240, 196, 48), sign=rgb(250, 212, 70)):
    """A golden star on a black disc, in a thick wreath with teeth."""
    q, a = np.hypot(u, v), np.arctan2(v, u); tooth = step(.3, .55, .5 + .5 * np.cos(n * (a + .1 * np.sign(u) * (q / r - .8)))); c.lay(on * step(r * 1.02, r * .985, q), rgb(20, 19, 18), .97); c.lay(on * np.maximum(band(.72 * r, .83 * r, q, .03 * r), tooth * band(.66 * r, .95 * r, q, .03 * r)), gold); c.lay(on * step(.1, -.1, star(u, v, r * .5)), sign)
def slanted(c, x, y, pitch=4.6, colour=YELLOW, k=1., line=.8, way=1):
    """A field on the ground with a border and slanting stripes."""
    d = np.minimum(np.minimum(c.x - x[0], x[1] - c.x), np.minimum(c.y - y[0], y[1] - c.y)); on = step(-.1, .1, d); c.lay(k * on * np.maximum(step(line + .1, line - .1, d), step(.3, .38, np.abs(((c.x + way * c.y) / pitch) % 1 - .5) * 2) * step(.98, .9, np.abs(((c.x + way * c.y) / pitch) % 1 - .5) * 2) * (d > line)), colour)
def dashed(way, at, long, gap): return band(-long / 2, long / 2, (way - at + gap / 2) % gap - gap / 2, .12)
def wheels(mid, apart=2.9, wide=1.): return np.maximum.reduce([np.exp(-((mid - s * apart) / wide) ** 2) for s in (1, -1)] + [.8 * np.exp(-(mid / (wide * .8)) ** 2)])
