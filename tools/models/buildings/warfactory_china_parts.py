# What China's war factory has beside china_parts.py, for other buildings too: curved roofs over any outline, boards, corrugated sheet, a round sign in a wreath.
#
# oblong                       the plan of a hall with eight sides, longer than wide
# Eaves                        the form of a curved roof from one outline up to a smaller one, whose corners rise: `at` says where each of its places lies
# covering, moulding, hips     its boards or its sheet; an edge round it at any place; the ridges between its sides
# sticks                       straight bars as of `rods`, open at their ends, for a third of the triangles
# railing_round                the railing of crossed bars round an outline
# grimy                        all that follows is smoked and dusty, as a house after a fire
# struck, torn_away, rafters   the sides of a roof that these holes touch; the holes themselves, along the ends of its boards; what of its beams one sees in them
# lying                        a round piece of a chimney that lies on the ground
# boarded, waved, lines        paint: boards that run down a slope, corrugated sheet, painted lines round a field
# emblem, wreath               paint: a black star in a toothed ring; a red disc with a star in a golden wreath with a dark line round each leaf
# hatch                        paint: slanting stripes
# slabs, ticks, oil            paint: a worn yard of plates of unlike size and tone; rows of short strokes along a line; where something has leaked
# veil, leaning                snow as a soft veil drawn out in one direction, through which one still sees what is painted there
# burnt_wall, hole_in          paint: a wall black from the fire, with tongues of soot; what one sees in a window that has burnt out
# broken_wall                  a thick wall broken down in steps, dark inside, with no light edge
# palisade                     a fence of weathered boards between posts; broken, each board ends at a height of its own or is gone
# coursed                      paint: rough golden stone in courses, no two stones alike: the foot of China's works
# chipped                      paint: concrete that is pitted all over, with chips and a worn lower edge
# shuttered                    paint: a small window with dark slats before it, which shines by night
# fields                       a roof over a round house of which each side has come down for itself
from buildings.china_site import *
from buildings.kit import scorch as climb                                # soot that climbs a wall; `scorch` of china_parts.py is a burn on the ground

BOARD, RIDGE, SHEET_, WALL_ = rgb(144, 96, 60), rgb(178, 128, 84), rgb(122, 127, 128), rgb(222, 206, 168) * 1.3      # the wall brighter than white can be: it stands in the shade of its roof


# ---------------------------------------------------------------- outlines
def oblong(x, y, cut):
    """cut: how much of it is taken off each corner, along x and along y. Its sides, one after the other: right, ahead to the right, ahead, ahead to the left, left, behind to the left, behind, behind to the right."""
    (x0, x1), (y0, y1), (a, b) = x, y, cut; return [(x0 + a, y0), (x1 - a, y0), (x1, y0 + b), (x1, y1 - b), (x1 - a, y1), (x0 + a, y1), (x0, y1 - b), (x0, y0 + b)]
def round_(x, y, r): k = r * (2 - math.sqrt(2)); return oblong((x - r, x + r), (y - r, y + r), (k, k))


# ---------------------------------------------------------------- paint
def boarded(base=BOARD, pitch=2.9, seed=3):
    """Wide boards that run down a slope, each of another tone, with dark gaps and a row of ends."""
    def paint(c): n = np.floor(c.t / pitch); k = men.noise(np.c_[n, n * 0, n * 0] * 1., 1.7, seed); c.lay(c.all, base, .85); c.col = c.col * (.86 + .3 * k)[:, None]; c.col = c.col * (1 + .24 * np.exp(-(((c.t / pitch) % 1 - .17) / .09) ** 2))[:, None]; joints(c, (pitch, c.t, 0), dark=.6, wide=.22); joints(c, (6.4, c.s + 3.7 * k, 0), dark=.1, wide=.22); blotch(c, 1.12, .84, .1, seed); veil(c, .62, np.c_[c.t * .75 + 1.1 * k, c.s * .1], seed + 2, .95)      # it slides off in streaks: one still sees what the roof is made of
    return paint
def waved(base=SHEET_, pitch=1.5, seed=4, rust=.3):
    """Corrugated sheet; its waves run along c.s."""
    return lambda c: (steel(base, rust, seed)(c), np.multiply(c.col, (.82 + .3 * ridges(c.t, pitch))[:, None], out=c.col), joints(c, (9.5, c.s, 3), dark=.18, wide=.25))
def along_(paint, t, s):
    """The same paint, its t and s given as functions of the canvas."""
    def skin(c): c.t, c.s = t(c), s(c); paint(c)
    return skin
def emblem(c, u, v, r, colour=rgb(25, 24, 23), on=1.):
    """A black star in a ring with teeth, as it is sprayed on sheet"""
    q, a = np.hypot(u, v), np.arctan2(v, u); tooth = .9 + .1 * step(-.3, .3, np.cos(a * 20)); k = on * np.maximum(step(tooth * r + .1, tooth * r - .1, q) * step(.74 * r - .1, .74 * r + .1, q), step(.1, -.1, star(u, v, r * .64))); c.lay(.96 * k, colour); c.lies -= .55 * k
def wreath(c, u, v, r, on=1., n=26, small=.52, pale=rgb(255, 248, 232) * 1.05, gold=rgb(252, 208, 44) * 1.05):
    """A pale star on a red disc, round it leaves of gold, each with a dark line. small: the star's radius, of the sign's"""
    q, a = np.hypot(u, v), np.arctan2(v, u); w = (q / r - .865) / .135; t = np.abs((a * n / 2 / np.pi + .22 * np.sign(u) * w) % 1 - .5) * 2; leaf = np.maximum(np.abs(w), t * .98); dark = rgb(50, 38, 30); far = star(u, v, r * small)
    c.lay(on * step(r * 1.05, r * 1.01, q), dark, .8); c.lay(on * step(.98, .72, (np.abs(w) ** 2.6 + t ** 2.6) ** (1 / 2.6)), gold); c.lay(on * step(r * .735, r * .71, q), rgb(222, 38, 28) * 1.05); c.lay(on * step(.42, .2, far), rgb(96, 24, 22)); c.lay(on * step(.1, -.14, far), pale)
def hatch(c, on, pitch=3.4, colour=rgb(118, 46, 34)): c.lay(.92 * on * step(.4, .54, np.abs(((c.x + c.y) / pitch) % 1 - .5) * 2) * (.7 + .3 * step(.36, .5, cloud(c.P, .5, 19, 2))), colour)
def slabs(c, base, size=(17, 15), seed=3, wear=V(.05, .9, 1)):
    """A yard as old as the works: plates of unlike size and tone, pale scratches and dirt drawn out in one direction (`wear`: so much stretched along x, y, z), chipped corners. Out: how near the next joint is."""
    row = np.floor(c.y / size[1] + .5); g = np.stack([c.x / size[0] + .8 * dice(row[:, None], seed), c.y / size[1] + .5], -1); q = np.floor(g); f = (g - q) * size; k, m = dice(q, seed + 1), .32 + .36 * dice(q, seed + 2); cut = np.where(k[:, None] < .42, m[:, None] * (size[0], 0), m[:, None] * (0, size[1])); there = k < .84; way = (k >= .42).astype(int); own = f[np.arange(len(f)), way]; at = cut[np.arange(len(f)), way]
    d = np.minimum(np.minimum(f, np.array(size) - f).min(1), np.where(there, np.abs(own - at), 9.)); tone = dice(np.c_[q, (there & (own > at)) * 1.], seed + 4); c.lay(c.all, base, .9); c.col = c.col * (.8 + .36 * tone)[:, None]; c.col = mix(c.col, c.col * V(1.04, 1., .9), (dice(np.c_[q, (own > at) * 1.], seed + 5) > .6) * .7)
    drawn = cloud(c.P * wear, .5, seed, 3); fine = cloud(c.P * wear * 2.2, .9, seed + 6, 2); c.lay(.5 * step(.56, .74, drawn), base * 1.24); c.lay(.42 * step(.44, .26, drawn), base * .6); c.lay(.3 * step(.62, .74, fine), base * 1.35); c.lay(.3 * step(.37, .25, fine), base * .5)
    chip = step(1.5, .2, d + 2.6 * (cloud(c.P, .7, seed + 8, 2) - .42)); c.lay(.4 * chip, base * .58); c.col = c.col * (1 - .3 * np.exp(-(d / .2) ** 2) * (.45 + .55 * step(.34, .52, cloud(c.P, .16, seed + 9, 2))))[:, None]; return d
def ticks(c, d, along_, wide=1.9, pitch=1.35, colour=rgb(96, 82, 66), k=.75, seed=5):
    """A row of short strokes like those of a ruler, every fourth one longer, half worn away. d: how far from the middle of the row; along_: the place along it."""
    n = np.floor(along_ / pitch); long = wide * np.where(n % 4 == 0, 1., .68); c.lay(k * step(long / 2 + .12, long / 2 - .12, np.abs(d)) * step(.26, .16, np.abs((along_ / pitch) % 1 - .5)) * step(.38, .56, cloud(c.P, .22, seed, 2)), colour)
def oil(c, x, y, r, seed=1, k=.8):
    """Something has leaked here: a dark patch with a ragged edge and some drops beside it. It is wet: less snow lies there."""
    d = np.hypot((c.x - x) * .62, c.y - y) / r + 1.7 * (cloud(c.P, .2, seed, 3) - .5); on = .55 * step(1.15, .5, d) + .45 * step(.75, .45, d); c.lay(k * on, rgb(70, 60, 50), .7); c.lies -= .3 * on
def veil(c, much=.55, way=None, seed=3, loose=.8):
    """Snow as the wind leaves it on what is level: a soft veil, drawn out in one direction, through which one sees lines and boards. much: how much lies there in the middle; way: two numbers for each point, the first across the streaks and stretched, the second along them; loose: how unlike its places are. Goes with `leaning`."""
    q = np.c_[c.x * .1 + .05 * c.y, c.y * .9] if way is None else way; n = .6 * cloud(np.c_[q, 0 * q[:, 0] + seed], .8, seed, 3) + .4 * cloud(np.c_[q * (1, .5), 0 * q[:, 0] + seed], .22, seed + 1, 2); c.lies += much * np.clip(1 + loose * 4.2 * (n - .5), .1, 1.5) - .9
def leaning(b, since, tilt=.41, way=(.66, .75)):
    """What is level keeps its snow only in hard patches, as the drawing has it: the wind takes it from there. So the normals of level faces lean a little, across the sun, whose light stays nearly the same; then `veil` alone says how much lies where."""
    for p in b.pieces[since:]:
        for sh in p.sheets:
            n = np.array(sh.normal, float); flat = (n @ (p.places[0][2, :3])) > .965
            if flat.any(): n[flat] = unit(n[flat] + p.places[0][:3, :3].T @ V(way[0] * tilt, way[1] * tilt, 0)); sh.normal = n
def coursed(base=rgb(198, 158, 102), long=2.7, rows=(1.5, 2.7), seed=3):
    """Rough stone in courses: rows of unlike height, stones of unlike length, golden, brown and a few grey, with worn corners and dark joints."""
    top = np.cumsum(rows[0] + (rows[1] - rows[0]) * dice(np.arange(48.)[:, None], seed)) - 30
    def paint(c):
        rough = lambda n, k: cloud(c.P, n, seed + k, 2) - .5; v, u = c.s + .9 * rough(.45, 11), c.t + 1.1 * rough(.5, 12); row = np.clip(np.searchsorted(top, v), 1, 47); lo, hi = top[row - 1], top[row]; n = u / long + 7.3 * dice(row[:, None] * 1., seed + 1); q = np.floor(n); edge = lambda q: q + .62 * (dice(np.c_[row * 1., q], seed + 2) - .5)
        q = np.where(n < edge(q), q - 1, np.where(n > edge(q + 1), q + 1, q)); a, e = edge(q) * long, edge(q + 1) * long; n = n * long; half = (dice(np.c_[row * 1., q], seed + 3) < .2) & (hi - lo > 2.1); mid = lo + (hi - lo) * (.4 + .2 * dice(np.c_[row * 1., q], seed + 4)); upper = half & (v > mid); lo, hi = np.where(upper, mid, lo), np.where(half & ~upper, mid, hi)      # here two thin stones lie one on the other
        p = np.c_[np.abs(n - (a + e) / 2) - (e - a) / 2, np.abs(v - (lo + hi) / 2) - (hi - lo) / 2] + .5; d = .5 - np.linalg.norm(np.maximum(p, 0), axis=1) - np.minimum(p.max(1), 0); tone = dice(np.c_[row * 1., q, upper * 1.], seed + 5); kind = tone * 9.7 % 1
        c.lay(c.all, mix(base * .66, base * 1.3, tone), .92); c.col = mix(c.col, rgb(160, 150, 128), .65 * (kind > .82)); c.col = mix(c.col, rgb(104, 74, 48), .6 * (kind < .2)); c.col = c.col * (1 + .16 * np.clip((v - (lo + hi) / 2) / (hi - lo) * 2, -1, 1) + .8 * rough(.9, 1) + .5 * rough(2.4, 2))[:, None] * (1 - .56 * step(.24, .06, d + .5 * rough(1.3, 5)))[:, None]; blotch(c, 1.06, .84, seed=seed)
    return paint
def chipped(c, low=None, much=1., seed=7):
    """Old concrete: black pits all over, no two alike, chips with a light lower edge, and, `low` given, a ragged dark edge above the foot that ends there."""
    wild = 1.7 * (cloud(c.P, 1.5, seed, 2) - .5); crowd = .7 + .75 * step(.38, .62, cloud(c.P, .09, seed + 3, 2)); below = V(0, 0, .22)
    for cell, share, size, dark, edge in ((1.15, .34, (.13, .25), .6, .1), (1.9, .5, (.11, .22), .78, .2), (3.6, .6, (.09, .2), .74, .24), (8., .6, (.12, .24), .24, .12)): d, e = (specks(c.P + o, cell, share, seed + int(cell * 3), size) / crowd + wild for o in (0, below)); c.col = c.col * (1 - much * dark * step(1.05, .7, d) + much * edge * step(1.15, .8, e) * step(.8, 1.1, d))[:, None]
    if low is not None: k = step(1., .2, (c.z - low) / (1.2 + 5 * np.clip(cloud(c.P * V(1, 1, .2), .32, seed + 5, 3) - .3, 0, 1))); c.lay(.5 * much * k, rgb(120, 98, 70)); c.lay(.55 * much * step(.9, .3, (c.z - low) / (.5 + 1.6 * np.clip(cloud(c.P, .7, seed + 6, 2) - .35, 0, 1))), rgb(84, 68, 52))
def shuttered(c, u, v, wide, high, lit=True, shine=V(1., .95, .1)):
    """Dark slats behind dark bars, grey with dust and rusty below; by night the light behind them is seen and the bars stay dark."""
    bar = np.minimum(np.abs(u - wide / 2), np.abs(v - high / 2)); k = step(.34, .2, bar); slat = ridges(v, .95); c.lay(c.all, mix(rgb(40, 38, 40), rgb(104, 104, 104), .75 * slat ** 2 * (.5 + .8 * cloud(c.P, .8, 4, 2)))); c.lay(.5 * step(.5, .7, cloud(c.P, .6, 8, 2)) * step(high * .8, 0, v), rgb(112, 62, 46)); c.lay(k, rgb(58, 42, 37)); c.lies -= 1
    if lit: c.glow = c.glow + shine * (1 - .72 * k)[:, None]
def lines(c, x, y, colour=rgb(150, 92, 72), wide=.55, k=.7):
    d = np.minimum(np.minimum(c.x - x[0], x[1] - c.x), np.minimum(c.y - y[0], y[1] - c.y)); c.lay(k * band(-wide / 2, wide / 2, d, .12) * (.55 + .45 * step(.35, .55, cloud(c.P, .3, 9, 2))), colour)


def burnt_wall(paint, low=6., holes=(), much=1., top=27., seed=5):
    """The same wall after the fire: black tongues from the ground and out of `holes` (as of `scorch` of the toolbox), plaster fallen off in patches, no clean edge left."""
    def skin(c):
        paint(c); off = step(.6, .68, cloud(c.P, .19, seed + 9, 3)); c.lay(.8 * off, rgb(134, 112, 88)); c.col = c.col * (1 - .5 * np.exp(-((cloud(c.P, .19, seed + 9, 3) - .6) / .012) ** 2))[:, None]; climb(c, low, holes, much, seed, top); c.edge = c.edge * 0 + 9
    return skin
def hole_in(c, u, v, wide, high, lit=False, seed=2):
    """What is left in a window after the fire: black, round it the charred frame, half of its bars, and some splinters of glass. lit: by night light falls out of it all the same"""
    c.lay(c.all, DARK * .45); bar = np.minimum(np.abs(u - wide / 2) + 9 * (v > high * (.45 + .2 * (seed % 3))), np.abs(v - high / 2) + 9 * (u < wide * .5)); c.lay(step(.24, .12, bar), rgb(66, 52, 44)); d = np.minimum(u, wide - u); c.lay(.8 * step(.05, -.05, v - .9 + 1.6 * d) + .8 * step(.05, -.05, high - v - .5 + 1.9 * d), rgb(112, 124, 126)); c.lies -= 1
    if lit: c.glow = c.glow + V(1., .8, .1) * (.9 * step(.1, .3, bar) * (.6 + .4 * step(high, 0, v)))[:, None]
def broken_wall(b, a, e, tops, z0, thick, paint, seed=3):
    """A thick wall from a to e, (x, y), its outer side to the right, that is broken down in steps as large as its blocks. tops: (how far along it, 0 to 1, height) from step to step. Its broken faces are dark and rough."""
    a, e = V(*a), V(*e); long = np.linalg.norm(e - a); d = (e - a) / long; g = np.random.default_rng(seed); M = np.eye(4); M[:3, :3] = np.stack([V(*d, 0), V(0, 0, 1), np.cross(V(*d, 0), V(0, 0, 1))], 1); M[:3, 3] = (*a, z0); up = []
    for (t, h), (w, _) in zip(tops, [*tops[1:], (1, 0)]): up += [(t * long + g.uniform(-.25, .25) * (t > 0), h - z0 + g.uniform(-.5, .5)), (w * long + g.uniform(-.25, .25) * (w < 1), h - z0 + g.uniform(-.5, .5))]
    o = np.array([(0, 0), (long, 0), *up[::-1]]); keep = [i for i in range(len(o)) if np.linalg.norm(o[i] - o[i - 1]) > .05]; o = o[keep]
    def inner(c): c.lay(c.all, rgb(104, 86, 68), .95); c.col = c.col * (.45 + .9 * cloud(c.P, .8, seed, 3))[:, None]; c.lay(.6 * step(.5, .7, cloud(c.P, .3, seed + 3, 2)), SOOT); c.edge = c.edge * 0 + 9; c.lies -= .5
    b.add([panel(M, o)], paint); b.add([panel(M @ put((0, 0, -thick)), o, back=True)], inner, fine=.6); b.add([rim(M, o, thick)], inner, fine=.8)


# ---------------------------------------------------------------- roofs
class Eaves:
    """From the outline low at the height z0 up to the outline high at z1, which has as many corners. bend: how hollow it is; lift: how much its corners rise; sag: f(x, y) -> how far it has given way there."""
    def __init__(o, low, z0, high, z1, bend=1.3, lift=1., sag=None):
        o.A, o.B, o.z0, o.z1, o.bend, o.lift, o.sag = flatly(low), flatly(high), z0, z1, bend, lift, sag; o.n = len(o.A); d = np.roll(o.A, -1, 0) - o.A; o.d = unit(d); o.out = np.c_[o.d[:, 1], -o.d[:, 0]]; o.wide = np.mean(((o.A - o.B) * o.out).sum(1)); o.slope = math.hypot(1, (z1 - z0) / o.wide)
    def at(o, i, s, v, up=0.):
        """On the side i, s from 0 to 1 along it, v from 0 at the eaves to 1, `up` above it."""
        s, v, up = np.broadcast_arrays(np.asarray(s, float), v, up); j = (i + 1) % o.n; a, b = (q[i] + (q[j] - q[i]) * s[..., None] for q in (o.A, o.B)); p = a + (b - a) * v[..., None]; w = np.clip(v, 0, 1)
        z = o.z0 + (o.z1 - o.z0) * w ** o.bend + o.lift * np.abs(2 * s - 1) ** 5 * (1 - w) ** 2 + up; return np.concatenate([p, (z if o.sag is None else z - o.sag(p[..., 0], p[..., 1]))[..., None]], -1)
    def skin(o, i, paint):
        """c.t runs along the side, c.s up the slope from the eaves."""
        def coat(c): q = c.P[:, :2] - o.A[i]; c.t, c.s, c.side = q @ o.d[i] - np.linalg.norm(o.A[(i + 1) % o.n] - o.A[i]) / 2, -(q @ o.out[i]) * o.slope, i; paint(c)
        return coat
    def steps(o, i, torn, each=4.5):
        """Places along the side i, close to each other where a hole is to be torn."""
        long = np.linalg.norm(o.A[(i + 1) % o.n] - o.A[i]); return np.linspace(0, 1, max(7, int(long / 1.75)) if i in torn else max(5, 2 * int(long / each / 2) + 1))
def covering(b, o, paint=None, sides=None, rows=4, torn=(), **k):
    """torn: the sides that get a net so fine that `pierce` can tear holes into it."""
    for i in range(o.n) if sides is None else sides: b.add(sheet_up(o.at(i, o.steps(i, torn)[None], np.linspace(0, 1, rows if i not in torn else max(6, int(o.wide / 1.5)))[:, None])), o.skin(i, paint or boarded()), **k)
def moulding(b, o, v, section, paint=None, sides=None, torn=(), **k):
    """An edge that runs round the roof, v of the way up. section: (further out, above the roof), from outside below over its top to the inside."""
    for i in range(o.n) if sides is None else sides:
        s = o.steps(i, torn); q = np.array(section, float); t = V(*o.d[i], 0); sheets = []
        for a, e in zip(q, q[1:]): net = np.stack([o.at(i, s, v - w[0] / o.wide, w[1]) for w in (a, e)]); g = np.cross(np.broadcast_to(t, net[0].shape), net[1] - net[0]); sheets.append(grid(net, np.broadcast_to(unit(g), net.shape)))
        b.add(sheets, o.skin(i, b.painter(paint)), **{'fine': .8, **k})
def hips(b, o, r=.5, paint=None, corners=None, tip=.8, n=5, **k):
    """A beam along each ridge between two sides. tip: how much its end turns up."""
    v = np.r_[-.02, np.linspace(.25, 1, n - 1)]; [b.tube(o.at(i, 0, v, .18 + tip * np.r_[1, .2, np.zeros(n - 2)]), np.r_[r * .75, np.full(n - 1, r)], paint if paint is not None else RIDGE, 6, **{'fine': .6, **k}) for i in (range(o.n) if corners is None else corners)]
def fields(b, o, falls, paint, edge, trim, lean=np.eye(4)):
    """The roof `o` over a round house after the walls below it gave way: each side hangs by itself from its upper edge. falls: {side: (degrees that its eaves have sunk, degrees turned in its own plane, how far it has slid outwards)}; a side that is not named has fallen off. lean: how all of it has moved."""
    for i, (sink, turn, slide) in falls.items():
        j = (i + 1) % o.n; top = V(*(o.B[i] + o.B[j]) / 2, o.z1); x, y = V(*o.d[i], 0), V(*o.out[i], 0); F = np.eye(4); F[:3, :3] = np.stack([x, y, V(0, 0, 1)], 1); F[:3, 3] = top; M = F @ put((0, slide, -.14 * slide), turned(('x', -sink), ('z', turn))) @ np.linalg.inv(F); b.on('body', lean=lean @ M)
        covering(b, o, paint, sides=[i], rows=3); moulding(b, o, 0, edge, trim, sides=[i]); v = np.linspace(-.01, 1, 4); [b.tube(o.at(i, s, v, .12), .36, trim, 4, fine=.6) for s in (.015, .985)]
    b.on('body')
def struck(o, holes):
    """holes: (x, y, radius)."""
    s, v = np.meshgrid(np.linspace(0, 1, 30), np.linspace(-.05, 1, 9)); return [i for i in range(o.n) if any(np.linalg.norm(o.at(i, s, v)[..., :2] - (x, y), axis=-1).min() < r * 1.15 for x, y, r in holes)]
def torn_away(b, since, holes, seed=1, least=5):
    """As `pierce` of china_parts.py, but whole fields of the net go, so that boards and sheets end in steps and not in the points of triangles, and no scrap is left hanging in the air. holes: (x, y, z, radius)."""
    for p in b.pieces[since:]:
        for sh in p.sheets:
            n = len(sh.tri) // 2; paired = n and len(sh.tri) == 2 * n and (sh.tri[:n, 0] == sh.tri[n:, 0]).all(); M = p.places[0]; mid = (sh.at[sh.tri] @ M[:3, :3].T + M[:3, 3]).mean(1)
            if paired: mid = (mid[:n] + mid[n:]) / 2
            gone = np.zeros(len(mid), bool)
            for *q, r in holes: gone |= np.linalg.norm(mid - V(*q), axis=1) < r * (.78 + .44 * men.noise(mid * 1., 1.3, seed))
            if not gone.any(): continue
            left = np.nonzero(~gone)[0]; who = {}; parent = {k: k for k in left}                          # what hangs together
            def head(k):
                while parent[k] != k: k = parent[k]
                return k
            for k in left:
                for v in {*sh.tri[k], *(sh.tri[k + n] if paired else ())}: who[v] = head(k) if v not in who else who[v]; parent[head(k)] = head(who[v])
            size = {}; [size.__setitem__(head(k), size.get(head(k), 0) + 1) for k in left]; stay = np.array([k for k in left if size[head(k)] >= least], int); sh.tri = sh.tri[np.r_[stay, stay + n] if paired else stay]
        p.sheets = [sh for sh in p.sheets if len(sh.tri)]
    b.pieces[since:] = [p for p in b.pieces[since:] if p.sheets]
def rafters(b, o, holes, gap=3.1, r=.3, deep=.8, paint=None, seed=3, left=.6):
    """left: how many of them still reach across."""
    g = np.random.default_rng(seed); paint = paint if paint is not None else lacquer(rgb(104, 70, 50)); bars = []
    for i in struck(o, holes):
        long = np.linalg.norm(o.A[(i + 1) % o.n] - o.A[i]); v = np.linspace(0, 1, 25)
        for s in (np.arange(int(long / gap)) + .5) * gap / long:
            p = o.at(i, s, v, -deep); on = [np.any([np.linalg.norm(q[:2] - h[:2]) < h[2] * 1.05 for h in holes]) for q in p]
            if not any(on): continue
            k = np.nonzero(on)[0]; a, e = p[max(k[0] - 2, 0)], p[min(k[-1] + 2, 24)]
            if g.uniform() > left: a, e = (a, e) if g.uniform() < .5 else (e, a); e = a + (e - a) * g.uniform(.25, .6) - V(0, 0, g.uniform(.3, 1.6))      # broken off, its end hangs
            bars.append((a, e))
    bars and sticks(b, bars, r, paint, 3)
def lying(b, a, e, r, paint, wall=.35):
    """From a to e; open, black inside."""
    long = math.dist(a, e)
    def skin(c): paint(c); q = np.hypot(c.b, c.c); k = step(r - wall * .6, r - wall, q); c.lay(k, DARK * .8); c.lies -= k
    b.round([(2, 0), (2, r - wall), (0, r - wall), (0, r), (long, r), (long, r - wall), (long - 2, r - wall), (long - 2, 0)], along(a, e), skin, 14, w=.1)
def sticks(b, ends, r=.3, paint=None, cols=4, **k):
    long = {}; [long.setdefault(round(math.dist(a, e), 1), []).append(along(a, e)) for a, e in ends]
    for l, places in long.items(): b.share(soft(men.pipe([(0, 0, 0), (l, 0, 0)], [r, r], cols, up=(.01, .02, 1), close=(False, False)), True), paint if paint is not None else IRON, places, **{'fine': .5, **k})
def crossed(b, a, e, z, bays=2, r=.32, sign=0., gone=()):
    """As `lattice` of china_parts.py: pale rails, dark red posts and bars."""
    a, e = V(*a), V(*e); at = lambda t, h: (*(a + (e - a) * t), h); lo, hi = z; worn = lambda base, k: lambda c: (c.lay(c.all, base, .7), c.lay(k * step(.46, .66, cloud(c.P, .45, 6, 2)), rgb(112, 78, 62))); rail, cross, bar = worn(rgb(232, 222, 204), .55), worn(rgb(118, 74, 60), .3), worn(rgb(150, 114, 96), .5); q = np.linspace(0, 1, bays + 1); left = [(s, t) for i, (s, t) in enumerate(zip(q, q[1:])) if i not in gone]
    sticks(b, [(at(s, h), at(t, h)) for s, t in ([(0, 1)] if not gone else left) for h in (lo + .4, hi - r)], r * .85, rail); sticks(b, [(at(t, lo), at(t, hi - r)) for t in sorted({t for p in left for t in p})], r * 1.05, cross); sticks(b, [c for s, t in left for c in ((at(s, lo + .5), at(t, hi - r)), (at(s, hi - r), at(t, lo + .5)))], r * .6, bar, 3)
    if sign: d = unit(e - a); m = V(*at(.5, (lo + hi) / 2)); star_disc(b, along(m, m + V(d[1], -d[0], 0)), sign, .42); b.pieces[-1].fine = 1.9
def grimy(b, k=.5, seed=17):
    plain = b.painter
    def painter(paint):
        if getattr(paint, 'done', False): return paint
        coat = plain(paint)
        def skin(c): coat(c); n = cloud(c.P * V(1, 1, .5), .14, seed, 3); c.lay(k * step(.44, .66, n) * (1 - .9 * c.team), SOOT * 1.3); c.lay(.5 * k * step(.55, .7, cloud(c.P, .3, seed + 4, 2)), rgb(120, 108, 86)); c.lies -= sum((.9 * step(1.1, .3, np.linalg.norm(c.P - V(*q[:3]), axis=1) / q[3] + 1.3 * (cloud(c.P, .2, 40, 3) - .5)) for q in b.soot), 0 * c.lies)      # no sand and no snow where it has burnt
        skin.done = True; return skin
    b.painter = painter
def railing_round(b, plan, z, bays, sign=0., signs=(), gone={}, thick=.34, **k):
    """bays: for each side; gone: {side: numbers of its bays that are torn away}."""
    for i, n in enumerate(bays):
        lost = gone.get(i, ())
        if len(lost) < n: crossed(b, plan[i], plan[(i + 1) % len(plan)], z, n, thick, sign if i in signs and not lost else 0., lost)


# ---------------------------------------------------------------- the fence
def palisade(b, path, z=(1.2, 12.6), gap=9., bites=(), seed=5):
    """Weathered boards side by side along a path (x, y). bites: (x, y, radius, height): there each board has broken off at a height of its own, some are gone, and the farther from the middle the more of them stand."""
    def planks_(c): n = np.floor(c.t / 1.3); k = men.noise(np.c_[n, n * 0, n * 0] * 1., 1.3, seed); c.lay(c.all, mix(rgb(250, 220, 156), rgb(150, 118, 78), step(.15, .9, k)) * 1.3, .9); joints(c, (1.3, c.t, 0), dark=.45, wide=.18); blotch(c, 1.1, .8, .12, seed); c.lay(.3 * step(5, 1, c.z), rgb(92, 82, 62))
    p = np.array(path, float); near = lambda q: max((1 - np.linalg.norm(q - w[:2]) / w[2] for w in bites), default=-1.); low = lambda q: min((w[3] for w in bites if np.linalg.norm(q - w[:2]) < w[2]), default=z[1])
    if not bites: b.walls(path, z, .6, closed=False, paint=planks_, seed=seed, fine=.75)
    for s_, (a, e) in enumerate(zip(p, p[1:])):
        if bites:
            long = math.dist(a, e); d = unit(e - a); m = max(1, round(long / 1.3)); wide = long / m; g = np.random.default_rng(seed + s_); M = np.eye(4); M[:3, :3] = np.stack([V(*d, 0), V(0, 0, 1), np.cross(V(*d, 0), V(0, 0, 1))], 1); M[:3, 3] = (*a, 0); runs_, now = [], None
            for i in range(m):
                k = near(a + d * (i + .5) * wide); gone = k > 0 and g.uniform() < .12 + .5 * k; top = z[1] if k <= 0 else low(a + d * (i + .5) * wide) + (z[1] - low(a + d * (i + .5) * wide)) * np.clip(g.uniform(-.1, 1.1) * (1.25 - k), 0, .96)
                if gone: now = None; continue
                if now is None: now = []; runs_.append(now)
                if k <= 0 and len(now) > 1 and now[-1][1] == now[-2][1] == z[1]: now[-1] = ((i + 1) * wide, z[1])
                else: now += [(i * wide + .06 * (k > 0), top + (k > 0) * g.uniform(-.7, .7)), ((i + 1) * wide - .06 * (k > 0), top + (k > 0) * g.uniform(-.7, .7))]
            for r in runs_: o = np.array([(r[0][0], z[0]), (r[-1][0], z[0]), *r[::-1]]); b.add([panel(M, o), panel(M @ put((0, 0, -.5)), o, back=True)], planks_, fine=.75); b.add([rim(M, o, .5)], WOOD * .8, fine=.5)
        n = max(1, round(math.dist(a, e) / gap)); d = unit(e - a); m = V(-d[1], d[0]) * .9; free = lambda q: all(np.linalg.norm(q - w[:2]) > w[2] * .9 for w in bites); at = [a + (e - a) * t for t in np.linspace(0, 1, n + 1)]; b.rods([((*(q + m), z[0] - 1), (*(q + m), z[1] + .5)) for q in at if free(q)], .5, WOOD * .62, 4)
        sticks(b, [((*(q + m * 1.3), h), (*(w + m * 1.3), h)) for q, w in zip(at, at[1:]) if free(q) and free(w) and free((q + w) / 2) for h in (z[0] + 2.4, z[1] - 2)], .3, WOOD * .75)
