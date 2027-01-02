# The GLA's Rocket buggy: a cage of tubes with one seat on four large wheels, a searchlight on its roof, and behind it three bundles of long rockets, or, with the upgrade, a wall of five crates.
from vehicles.buggy_parts import *

REPLACES, DAMAGED = 'uvrockbug', 'uvrockbug_d'
JACKET, SCARF, SKIN = rgb(150, 128, 86) * 1.6, rgb(196, 182, 152) * 1.7, rgb(168, 122, 88) * 1.5          # of the driver, who sits in the shade
KHAKI, STRAW, MOSS, BONE, RED = rgb(168, 153, 104), rgb(190, 176, 130), rgb(122, 112, 76), rgb(204, 198, 180), rgb(150, 62, 44)
SHEET = rgb(212, 208, 204)          # of the crates
ALU, CHALK, DULL, WHITE = rgb(168, 163, 153), rgb(196, 192, 182), rgb(118, 110, 102), V(1.3, 1.28, 1.2)          # white: more than the picture can hold, since what stands upright is shaded
BUNDLE = [(0, 0)] + [(.84 * math.sin(a), .84 * math.cos(a)) for a in np.radians(range(0, 360, 60))]; CRATE = [(y, z) for z in (-.61, .61) for y in (-1.22, 0, 1.22)]          # tubes side by side
ROUND, SQUARE = [(1.36 * math.cos(a), 1.36 * math.sin(a)) for a in np.radians(range(0, 360, 30))], [(1.95, -1), (1.95, 1), (1.7, 1.25), (-1.7, 1.25), (-1.95, 1), (-1.95, -1), (-1.7, -1.25), (1.7, -1.25)]

def faces(v, at, tubes, r, long, plate, white, places, cols=6):
    """White plates at these places along the axis, (x, how thick), the one in front with the red noses of its rockets looking out of dark holes."""
    def ends(c):
        q = np.min([np.hypot(c.b - y, c.c - z) for y, z in tubes], 0); c.lay(c.all, DULL); end = step(.7, .9, np.abs(c.LN[:, 0])); c.lay(end, mix(DULL, white, step(.9, 1, c.LN[:, 0]) * (c.a > long - .2))); c.lay(end * step(r * .8, r * .72, q), DARK * .8); c.lies -= end; c.bare = np.maximum(c.bare, end * (c.a > long - .2))
    for x, w in places: v.add(solid([np.c_[np.full(len(plate), x + k * w), plate] for k in (0, 1)], .07 if x else 0), ends, at)
    def nose(c): c.lay(c.all, RED); c.lay(step(.2, .1, c.a), BONE); c.bare = c.all
    v.add(lathe([(-.05, r * .64), (.36, r * .47), (.78, 0)], cols, 0), nose, [m @ put((long, y, z)) for m in at for y, z in tubes], fine=.8)

def crates(v, at, tubes, r, long, plate, white=WHITE):
    """Closed boxes of sheet metal, full of rockets: a broad pale lid that reaches a little over its sides, with a strap in the army's colour round it, and a plain back. at: matrices whose X is the axis, from its end behind."""
    grey, x = worn(SHEET, SHEET * 1.1, SHEET * .86, .12, 15, .2), long * .5
    strap_ = bright(1.25)          # a band round it of its own, so that the sheet below may have any paint
    def lid(c):          # one pressed field in its middle, calm, so that one reads it as a lid from afar
        grey(c); up = step(.7, .9, c.LN[:, 2]); d = rounded(c.a, c.b, (.55, long - .95, -1.45, 1.45), .3); c.col = c.col * (1.1 - .07 * up * step(.12, -.12, d) - .3 * up * np.exp(-(d / .1) ** 2))[:, None]
    def side(c): grey(c); c.col = c.col * (.9 * (1 - .4 * np.exp(-((c.c - .62) / .16) ** 2)))[:, None]
    def back(c): side(c); on = step(-.7, -.9, c.LN[:, 0]); d = rounded(c.b, c.c, (-1.4, 1.4, -.85, .4), .2); c.col = c.col * (1 + .45 * on - .35 * on * np.exp(-(d / .09) ** 2))[:, None]; c.lay(on * step(.06, -.02, rounded(np.abs(c.b), c.c, (.82, 1.14, .05, .8), .08)), STEEL * .55)          # two hinges
    box = lambda y, lo, hi, a, b: [[(a, y, lo), (a, y, hi), (a, -y, hi), (a, -y, lo)], [(b, y, lo), (b, y, hi), (b, -y, hi), (b, -y, lo)]]
    v.add(solid(box(1.84, -1.2, .7, .1, long - .35), .1), back, at); v.add(solid(box(1.95, .66, 1.25, 0, long - .42), .13), lid, at); v.add(solid(box(1.88, -1.24, .74, x - .36, x + .36), .03), strap_, at, fine=.6); v.add(solid(box(1.99, .64, 1.29, x - .36, x + .36), .03), strap_, at, fine=.8); faces(v, at, tubes, r, long, plate, white, [(long - .45, .45)], 5)

def rockets(v, at, tubes, r, long, plate, skin, white=WHITE):
    """Open tubes that lie side by side between two white plates. at: matrices whose X is the axis, from its end behind. plate: its corners, (y, z)."""
    def reach(t): d = V(math.cos(t), math.sin(t)); return max([q @ d + math.sqrt(max(r * r - q @ q + (q @ d) ** 2, 0)) for q in np.array(tubes) if r * r - q @ q + (q @ d) ** 2 >= 0], default=0)
    t = np.radians(np.arange(360)); k = np.array([reach(a) for a in t]); dents = [i for i in range(360) if k[i] < k[i - 1] and k[i] <= k[(i + 1) % 360]]; o = []          # the outline of all of them: a dent between two, and enough corners from one to the next
    for a, b in zip(dents, dents[1:] + [dents[0] + 360]):
        i = np.arange(a, b + 1) % 360; P = np.c_[np.cos(t[i]), np.sin(t[i])] * k[i][:, None]; way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = max(round(way[-1] / r / .75), 3); o += [P[np.searchsorted(way, way[-1] * j / n)] for j in range(n)]
    o = np.array(o); d = np.roll(o, -1, 0) - np.roll(o, 1, 0); n = unit(np.c_[np.zeros(len(o)), d[:, 1], -d[:, 0]]); ring = lambda x: np.c_[np.full(len(o), x), o]; loop = lambda q: np.r_[q, q[:1]]
    v.add([grid(np.array([loop(ring(.2)), loop(ring(long - .2))]), np.array([loop(n)] * 2))], skin, at); wider = lambda x: ring(x) * (1, 1.03, 1.03); v.add([grid(np.array([loop(wider(long * .46 - .3)), loop(wider(long * .46 + .3))]), np.array([loop(n)] * 2))], bright(1.25), at, fine=.8)          # the strap has the army's colour
    faces(v, at, tubes, r, long, plate, white, [(0, .35), (long - .45, .45)])

def line(x, y, path):
    """How far points are from a crooked line."""
    p = np.c_[x, y]; out = np.full(len(p), 9.)
    for a, b in zip(np.array(path, float), np.array(path, float)[1:]): t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1); out = np.minimum(out, np.linalg.norm(p - a - t[:, None] * (b - a), axis=1))
    return out

def driver(v, hip):
    """A man on the seat, his hands on the wheel, head and neck in a scarf. His roof is low: so he is a small one."""
    at = lambda x, y, z: V(*hip) + V(x, y, z); oval = lambda x, z, deep, wide: [at(x + deep * math.cos(a), wide * math.sin(a), z) for a in np.radians(range(0, 360, 45))]
    v.add(soft([oval(0, -.1, .5, .7), oval(-.05, .5, .48, .68), oval(-.1, 1.05, .46, .8), oval(-.1, 1.35, .34, .66), oval(-.05, 1.52, .15, .2)], True), lambda c: cloth(c, JACKET))
    for s in (1, -1):
        v.tube([at(-.1, s * .72, 1.18), at(.95, s * 1, .6), at(2.45, s * .62, 1.12)], [.27, .23, .15], lambda c: (cloth(c, JACKET), c.lay(step(2.1, 2.15, c.x - hip[0]), SKIN))); v.tube([at(.1, s * .38, .08), at(1.7, s * .5, .45), at(2.5, s * .45, -.3)], [.36, .3, .24], JACKET * .7, 4)
    v.round([(-.1, .2), (-.02, .46), (.2, .5), (.3, .36)], put(at(-.05, 0, 1.42), turned(('y', 6)) @ UP), lambda c: cloth(c, SCARF * .85), 8)
    def head(c): cloth(c, SCARF); way = step(.35, .6, c.LN[:, 2] * -1); c.lay(way * band(.4, .66, c.a, .03), SKIN); c.lay(way * band(.5, .58, c.a, .02) * (np.abs(np.abs(c.b) - .16) < .09), DARK)
    v.round([(0, .3), (.18, .4), (.5, .44), (.78, .38), (.94, .2), (.98, 0)], put(at(0, 0, 1.52), UP), head, 10)

def make(hurt=False):
    main, dark, tin = worn(KHAKI, STRAW, MOSS), worn(MOSS, KHAKI * .9, MOSS * .8, .8), worn(ALU, CHALK, DULL, .3, 5, .22)
    def pipe(c): c.lay(c.all, BONE * .95); c.lay(step(.58, .78, cloud(c.P, .5, 4, 2)) * .45, RUST)
    def door(c): main(c); c.col = c.col * 1.45; gaps(c, c.x - .8); bolts(c, [(x, k * (3.1 + .26 * x), 5.75) for x in (-2.4, .2, 1.4, 3.8) for k in (1, -1)])
    def vent(c): dark(c); on = step(.1, .2, c.edge) * step(.7, .9, c.N[:, 2]); c.lay(on, DARK * 1.1); c.lay(on * step(.3, .42, np.abs((c.y * 1.6) % 1 - .5) * 1) * .6, STEEL); c.lies -= on
    def seat(c): c.lay(c.all, rgb(104, 72, 50)); gaps(c, (c.b * 1.6 + .5) % 1 - .5)
    v = Vehicle(main, ring=(-6.5, 0), states=('three', 'five')); v.look['side'] = .58; side = lambda f: [f(s) for s in (1, -1)]          # its plates stand upright more than those of a tank
    white = WHITE * .8 if hurt else WHITE
    if hurt:
        v.look['bright'] = .95; v.burns = [(.3, .3, 8.7, 1.35), (-1.9, -.7, 8.7, .9), (3.5, .9, 8.7, .8), (1.6, 3.9, 5.8, 2.1), (4.6, 3.6, 6, 1.5), (-2.4, 2.6, 5.8, 1.5), (4.3, -3.6, 5.6, 2.2), (9, -1.5, 5, 2), (-1, 0, 7, 1.4), (-6.3, .8, 7.6, 1.5), (-8.5, -1, 6, 2), (-5, 0, 10.5, 2.4), (-7, 4.5, 13, 3), (-6, -4.5, 11.5, 3), (-6, -2.5, 14.5, 2.2), (-6, 3, 10.8, 2)]

    # Below: a pan, the engine behind it, arms and springs to the wheels
    v.on('CHASSIS')
    low = [(-3.3, 2.5), (-3.3, -2.5), (3.7, -4.5), (5.2, -3.1), (10, -1.7), (10, 1.7), (5.2, 3.1), (3.7, 4.5)]
    def pan(c): main(c); c.col = c.col * 1.4; flat = np.abs(c.N[:, 2]) < .5; gaps(c, *[np.where(flat, c.x - x, 9) for x in (-1.8, -.2, 1.4, 3)]); c.lay(step(.6, .9, c.N[:, 2]), DARK * 1.1)
    v.stack(low, [(2.7, .7), (3.5, .1), (5.3, .1)], pan)
    v.hull([(-9.7, 4.9), (-9.2, 4.1), (-2.8, 3.6), (-2.8, 5.9), (-9.2, 6), (-9.7, 5.7)], 2.2, pan); v.box((-9.1, -7.7), (-1.7, 1.7), (5.7, 6.08), vent, w=.06)
    v.box((-5.3, -3.2), (-1.9, 1.9), (5.8, 6.6), STEEL * .8, top=.3); v.tube([(-4.6, 1.5, 6.6), (-5.4, 2.6, 6.3), (-8.5, 2.7, 6.1), (-9.8, 2.7, 6.6)], .22, RUST * 1.1, both=True)
    for x, k in ((6.7, 1.5), (-6.5, 2)):
        v.tube([(x, -4, 2.4), (x, 4, 2.4)], .3, STEEL * .75, 4)
        v.tube([(x + .9, k, 3.6), (x, 3.9, 2.5)], .17, STEEL, both=True); v.tube([(x - .9, k, 3.6), (x, 3.9, 2.5)], .17, STEEL, both=True)
    v.round([(0, 0), (0, .3), (2.75, .3), (2.75, 0)], along((6.7, 2.8, 5.25), (6.7, 3.6, 2.6)), lambda c: (c.lay(c.all, DARK), c.lay(.5 + .5 * np.sin(c.a * 13), BONE)), 6, w=0, both=True); v.round([(-.45, 0), (-.45, .34), (.45, .34), (.45, 0)], along((6.7, 2.7, 5.36), (7.7, 2.4, 5.3)), STEEL, 6, w=0, both=True)          # springs, which hang on a clasp round the lowest tube of the cage

    v.can((-3.6, 2.75, 5.5), turned(('z', 8)), dark, (.7, 1.1, 1.5)); v.roll((-4, -3.3, 6.2), (-4, -2, 6.5), .5)

    # The cage: one looks through it, at the seat and the wheel
    for s in (1, -1):
        for path, r in (([(-3.2, s * 2.5, 5.4), (4.2, s * 4.4, 5.45)], .2), ([(4.2, s * 4.4, 5.45), (5.3, s * 3.1, 5.5)], .19), ([(5.3, s * 3.1, 5.5), (9.9, s * 1.75, 5.2)], .19), ([(-3.1, s * 1.7, 6.6), (-2.4, s * 1.6, 8.5)], .19),
                        ([(4.45, s * 2.1, 8.5), (6.3, -1.9, 7), (7.6, -1.2, 6.1), (9.9, -1.6, 5.5)] if hurt and s < 0 else [(4.45, s * 2.1, 8.5), (9.9, s * 1.6, 5.5)], .22), ([(4.45, s * 2.1, 8.5), (4.35, s * 3.2, 8), (4.2, s * 4.4, 5.45)], .2), ([(4.45, s * 2.1, 8.5), (5.3, s * 3.1, 5.5)], .19), ([(.9, s * 2.8, 7.95), (.7, s * 3.5, 5.4)], .2), ([(-2.7, s * 2.3, 7.9), (-3.2, s * 2.5, 5.4)], .2),
                        ([(7.1, s * 1.85, 7.05), (5.3, s * 3.1, 5.5)], .15)): v.tube(path, r, pipe)
        # the lower half of the doors, and a plate at the corner
        v.add(solid([[(-3.1, s * 2.55, 5.4), (4.15, s * 4.45, 5.4), (4.2, s * 4, 6.35), (-2.95, s * 2.4, 6.2)], [(-3.1, s * 2.4, 5.4), (4.1, s * 4.25, 5.4), (4.15, s * 3.8, 6.35), (-2.95, s * 2.25, 6.2)]], .1), door)
        v.add(solid([[(4.25, s * 4.45, 5.4), (5.35, s * 3.15, 5.4), (4.95, s * 2.75, 6.8), (4.35, s * 3.6, 6.8)], [(4.15, s * 4.3, 5.4), (5.2, s * 3.1, 5.4), (4.8, s * 2.7, 6.8), (4.25, s * 3.5, 6.8)]], .1), main)
    for x, y, z in ((4.45, 2.1, 8.5), (9.9, 1.7, 5.4)) if hurt else ((7.1, 1.85, 7.05), (4.45, 2.1, 8.5), (9.9, 1.7, 5.4)): v.tube([(x, -y, z), (x, y, z)], .2, pipe)
    v.box((1.2, 3.1), (-1.1, 1.1), (5.3, 5.9), seat); v.box((.7, 1.3), (-1.1, 1.1), (5.6, 7.7), seat, top=.1)
    v.tube([(5.2, 0, 6.1), (4.55, 0, 6.75)], .12, DARK, 4); v.round([(0, .7), (.16, .74), (.3, .7), (.15, .6), (0, .7)], along((4.6, 0, 6.65), (4.3, 0, 6.95)), DARK * 1.3, 7, w=0); driver(v, (1.85, 0, 5.75))
    v.box((5, 5.6), (-2.2, 2.2), (5.3, 6.3), dark); v.box((6, 8.8), (-1, 1), (5, 5.7), STEEL * .7, top=.25)
    # Roof, with its field of holes, and the searchlight
    def holes(c): main(c); a, b = (c.x + 1.5) / .82, (c.y + 1.23) / .82; on = (np.abs(c.x + .27) < 1.64) * (np.abs(c.y) < 1.64) * (c.N[:, 2] > .8); c.col = c.col * (1 + .1 * on)[:, None]; c.lay(on * step(.28, .18, np.hypot(a - np.round(a), b - np.round(b))), DARK)
    def torn(c):          # a hole with a ragged edge, burnt round about
        holes(c); d = np.hypot((c.x - .3) / 1.5, (c.y - .3) / 1.05) + 1.1 * (cloud(c.P, 1.1, 31, 2) - .5); c.lay(step(.9, .84, d) * (c.N[:, 2] > .8), DARK * .4)
    v.hull([(-2.3, 8.2), (4.3, 8.4), (4.35, 8.75), (-1.7, 8.7), (-2.2, 8.45)], [1.35, 1.6, 1.6, 1.38, 1.35], torn if hurt else holes)
    if hurt:          # the torn sheet stands up ahead of the hole, where no crate passes when the rack turns
        tongue = [[(x, .2 + w, z), (x, .2 - w, z), (x + .06, .2 - w, z + .05), (x + .06, .2 + w, z + .05)] for x, z, w in ((1.45, 8.72, .95), (1.9, 9, .75), (2.05, 9.35, .5), (1.95, 9.65, .12))]
        v.add(solid(tongue, .02), lambda c: (main(c), c.lay(step(8.8, 9.6, c.z) * .7, SCORCHED)))
    v.box((3, 3.6), (-.9, .9), (8.6, 9.1), STEEL); lamp = put((3.6, -.7, 10.1), turned(('x', 14), ('y', -5), ('z', 8))) if hurt else put((3.5, 0, 10.55), turned(('y', -6))); [v.tube([(3.3, y * .8, 9), (3.3, y * 1.35, 9.6), (3.5, y * 1.5, 10.5)], .13, STEEL, 4) for y in (1, -1)]
    def light(c):
        tin(c); q = np.hypot(c.b, c.c); on = step(.5, .8, c.LN[:, 0]); c.lay(on * step(1.38, 1.3, q), WHITE * .85 if hurt else V(1.75, 1.7, 1.5), .2); c.col = c.col * (1 - .1 * on * np.exp(-((q - .75) / .12) ** 2))[:, None]; c.lies -= 1
        if hurt:          # a ragged hole beside its middle, two long crooked cracks and a short one, and a piece gone at its rim: all else stays white, since one knows it by that
            far, way = np.hypot(c.b + .42, c.c - .3), np.arctan2(c.c - .3, c.b + .42); hole = np.interp(way, np.radians([-180, -128, -100, -52, -18, 22, 64, 88, 140, 180]), [.3, .52, .24, .34, .2, .42, .25, .5, .22, .3])
            crack = np.min([line(c.b, c.c, p) for p in ([(-.2, .2), (.22, -.12), (.3, -.5), (.78, -.86), (.84, -1.3)], [(-.42, .6), (-.1, .86), (-.2, 1.1), (.12, 1.4)], [(-.1, .45), (.35, .52), (.52, .38)])], 0)
            gone = -.86 * c.b - .5 * c.c - np.interp(.5 * c.b - .86 * c.c, [-.62, -.44, -.2, .02, .2, .46, .62], [1.5, 1.06, .9, 1.06, .84, 1.08, 1.5])
            c.lay(on * step(1.4, 1.34, q) * np.maximum(np.maximum(step(.04, -.04, far - hole), step(-.04, .04, gone)), .6 * step(.075, .02, crack)), DARK * .8, .95); c.bare = np.maximum(c.bare, on)
    v.round([(-1.25, 0), (-1.2, .35), (-.7, .95), (.1, 1.45), (.65, 1.55), (.65, 1.38), (.58, 0)], lamp, light, 14)

    v.on('HOUSECOLOR01')
    for s in (1, -1):                                                    # the upper half of each side, from the roof outwards
        plate = [[(-2.3, s * 1.3, 8.72), (4.4, s * 1.5, 8.82), (4.4, s * 3.3, 8.15), (-2.8, s * 2.5, 8.1)], [(-2.2, s * 1.2, 8.48), (4.3, s * 1.4, 8.6), (4.3, s * 3.15, 7.93), (-2.7, s * 2.3, 7.88)]]
        v.add(raised(solid(plate, .1), .6), bright(1.3), hinged((-2.5, -1.3, 8.7), ('y', -2.5), ('x', -9)) if hurt and s < 0 else None)
        v.box((-8.7, -3.8), (2.3, 4.15) if s > 0 else (-4.15, -2.3), (4.7, 6), bright(1.25), top=.12)
    v.hull([(9.9, 4.6), (10.5, 4.5), (10.8, 5.1), (10.6, 5.75), (9.9, 5.8)], 2.05, army)

    # Three bundles on a post: the usual one
    v.on('TURRET', turns=True, set='three')
    v.round([(0, 1.3), (.5, 1.3), (.9, .8), (3, .7), (3, 0)], put((-6.5, 0, 6), UP), main, 12); v.tube([(-6.5, -3.4, 9.2), (-6.5, 3.4, 9.2)], .3, STEEL, 4)
    rockets(v, [put((-8.4, 0, 9.65), turned(('y', -20)))] + side(lambda s: put((-8.2, s * 3, 9.95), turned(('y', -3), ('z', s * 17))) if hurt and s > 0 else put((-8.2, s * 3, 9.42), turned(('y', -20), ('z', s * 9)))), BUNDLE, .43, 5.4, ROUND, tin, white)

    # Five crates on a frame: with the upgrade
    v.on('TURRETUP01', turns=True, set='five')
    v.round([(0, 1.9), (.75, 1.9), (.75, 0)], put((-6.5, 0, 6), UP), DARK, 12, fine=.4); v.stack([(-4.1, 1.9), (-8.9, 1.9), (-8.9, -1.9), (-4.1, -1.9)], [(6.85, 0), (8, .25)], main)
    for s in (1, -1): v.tube([(-4.5, s * 1.6, 7.7), (-4, s * 2.3, 10.8), (-4.6, s * 2.3, 13)], .22, STEEL); v.tube([(-8.5, s * 1.6, 7.7), (-9.2, s * 2.3, 11.2)], .22, STEEL); v.tube([(-6.5, s * 1.7, 7.6), (-6, s * 4.6, 9.8)], .18, STEEL)
    five = [put(p, turned(('y', -20))) for p in ((-9.4, 4.5, 9.95), (-9.4, 0, 9.95), (-9.4, -4.5, 9.95), (-10.5, 2.35, 12.7), (-10.5, -2.35, 12.7))]
    if hurt: five[3] = five[1] @ put((3.3, 2.95, 2.53), turned(('z', 19))) @ put((-3.5, 0, 0))          # it has slipped, and lies askew on the two below it
    crates(v, five, CRATE, .61, 7, SQUARE, white * (.72 if hurt else 1))

    # Four large wheels
    v.on('TIRE01')
    def dish(c, q, way): c.lay(c.all, WHITE * 1.2); c.lay(step(.2, .12, np.hypot(q - .62, ((way * 3 / np.pi + .5) % 1 - .5) * np.pi / 3 * q)), DARK); c.col = c.col * (1 - .3 * np.exp(-((q - .36) / .05) ** 2) + .12 * step(.8, .95, q))[:, None]
    tyres(v, {'TIRE01': (6.7, 5.25, 2.4), 'TIRE02': ((6.7, -5.2, 2.46), turned(('x', 4))) if hurt else (6.7, -5.25, 2.4), 'TIRE03': (-6.5, 5.25, 2.4), 'TIRE04': (-6.5, -5.25, 2.4)}, 2.6, 2.8, dish, lugs=13, across=True, dust=LUG * (.75 if hurt else 1))
    return v

def various(hurt=False): from vehicles import finds, gla_mended, ideas_gla2, rank_finds; v = rank_finds.rocketbuggy(make(hurt), hurt); gla_mended.rocketbuggy(v); ideas_gla2.rocketbuggy(v, hurt); return finds.dealt(v)
