# What the Overlord and the Emperor have in common: paint, four short tracks, the hull between them, the two long guns, and the mast with loudspeakers.
from vehicles import kit
from vehicles.kit import *
from vehicles.crusader_parts import Tank, rivets, singe, star, worn

GREEN, PALE, DEEP, FRESH = rgb(135, 147, 98), rgb(168, 177, 137), rgb(96, 107, 69), rgb(158, 177, 119)
TUBE, IRON, WARM, BLACK = rgb(143, 151, 106), rgb(150, 150, 142), rgb(126, 92, 56), rgb(11, 11, 10)
OCHRE, BURNT = rgb(178, 134, 62), rgb(134, 74, 26)                         # a barrel before its muzzle
def used(paint, pale, rub=.5, stain=.3, runs=(.5, 1, 1), seed=5):
    """A coat that has been driven: rubbed pale at its edges, and stained, softly."""
    return lambda c: (paint(c), worn(c, pale, rub, stain, runs, seed))
main, dark, tube = used(coat(GREEN, PALE, DEEP, .13), PALE * 1.08), used(coat(DEEP, GREEN * .86, DEEP * .84, .13), GREEN, .5, .2, seed=7), used(coat(TUBE, PALE, DEEP, .09), PALE, .2, .2, (.25, 1, 1), 11)
DISH = coat(PALE * 1.15, PALE * 1.3, GREEN, .2)
light = used(coat(PALE, PALE * 1.1, GREEN, .1), PALE * 1.2, .5, .28, seed=9)
fresh, RIM = used(coat(FRESH, FRESH * 1.12, GREEN, .1), PALE * 1.25, .5, .25, seed=9), rgb(214, 224, 178)          # a lighter green for plates beside each other, and the hard pale edge of a turret
RED, CREAM, BRASS, RUSTED = rgb(146, 18, 17), rgb(206, 206, 182), rgb(168, 140, 88), rgb(132, 96, 60)
RIDES = dict(deep=.22, side=.37, rim=.14, bright=1.08, dusty=0)                       # what stands on him is high above the dust
LOOKS = dict(pitch=1.85, links=3, strip=lambda h, v: beat(h, v), deep=.22, side=.37, rim=.14, bright=1.)
ROAD, ENDS, BACK = (8.5, 13.2, 17.9), (4.35, 22.2), -23.9              # wheels of a front track along the tank, and how far behind it the rear one lies


# ---------------------------------------------------------------- paint
def beat(h, v, pad_=rgb(206, 180, 122), edge=rgb(250, 236, 192), gap=rgb(17, 15, 12)):
    """The strip of a track: narrow bright pads that stand apart on a nearly black band, each with a hard pale edge, so that one counts them and sees them run."""
    y, turn = np.meshgrid((np.arange(h) + .5) / h, (np.arange(kit.SIZE) + .5) / kit.SIZE, indexing='ij'); out, side = y < kit.OUTSIDE[1], y < kit.BESIDE[1]; x = turn * v.look['links'] % 1; across = y / kit.OUTSIDE[1]; pad_, edge, gap = (q[None, None] for q in (pad_, edge, gap))
    wear = .84 + .32 * cloud(np.stack([3 * np.cos(turn * 2 * np.pi), 3 * np.sin(turn * 2 * np.pi), across * 4], -1).reshape(-1, 3), 1, 3, 2).reshape(x.shape)
    pad = band(.3, .7, x, .06) * band(.03, .97, across, .04); hole = np.maximum(*(step(.24, .12, np.hypot((x - .46) * 1.5, (across - q) * 3.5)) for q in (.3, .7)))
    col = mix(np.broadcast_to(gap, (*x.shape, 3)), pad_, pad * (1 - .8 * hole)) * wear[..., None]; col = mix(col, edge, np.maximum(.9 * band(.55, .68, x, .05), .6 * step(.34, .44, np.abs(across - .5))) * pad)
    return np.where(out[..., None], col, mix(np.broadcast_to(gap, col.shape), pad_, np.where(side, .6, .12) * band(.34, .66, x, .08))), np.where(out, .6 * (1 - pad), .4)
Links = kit.links
kit.links = lambda h, v: v.look['strip'](h, v) if 'strip' in v.look else Links(h, v)

CHAR, BARE = rgb(10, 9, 8), rgb(196, 193, 174)
class Giant(Tank):
    """A Tank on which a few large black burns are seen from where one plays. hits: (x, y, z, radius, and how large the hole is that a shell has torn there, or 0). haze: how much smoke has drawn over all the rest. The army's colour and the star stay clean."""
    def __init__(v, coat, **k): super().__init__(coat, **k); v.hits, v.haze = [], 0.
    def add(v, sheets, paint=None, *a, **k):
        coat = v.painter(paint)
        def burnt(c): coat(c); singe(c, v.haze); charred(c, v.hits)
        super().add(sheets, burnt if v.hits else coat, *a, **k)
def charred(c, hits, seed=40):
    """What a fire leaves: black and soft at its heart, brown where the paint has only been scorched, then the green under smoke. Bare metal is seen only where a shell has torn the plate, in a few splinters beside the hole, and on some edges in the black."""
    on = (1 - c.team) * (1 - getattr(c, 'spared', 0)); near = np.max([1 - np.linalg.norm((c.P - V(*p)) * V(.8, 1, 1), axis=1) / r for *p, r, _ in hits], 0); rim = np.exp(-(c.edge / .3) ** 2)
    k = near + 1.5 * (cloud(c.P * V(.6, 1.1, 1), .4, seed, 4) - .5) + .12 * rim; black = on * step(-.1, .2, k)
    c.col = c.col * (1 - .5 * on * step(-.6, .05, k))[:, None]; c.lay(on * step(-.34, .06, k) * (.5 + .45 * step(.4, .6, cloud(c.P * V(.7, 1, 1), .6, seed + 2, 2))), rgb(72, 54, 34)); c.lay(on * band(-.22, .05, k, .1) * step(.5, .64, cloud(c.P, .5, seed + 6, 2)) * .55, RUSTED * .8)
    ash = .5 * step(.46, .66, cloud(c.P * V(.4, 1.3, 1), .7, seed + 4, 2)); c.col = mix(c.col, mix(np.broadcast_to(CHAR, c.col.shape), SOOT * 1.7, ash), .97 * black); c.lay(black * rim * step(.5, .62, cloud(c.P, .8, seed + 5, 2)) * .55, IRON * .7); c.bare = np.maximum(c.bare, black)
    for *p, r, hole in hits:
        if hole: d = np.linalg.norm(c.P - V(*p), axis=1) / hole * (1 + 1.3 * (cloud(c.P, 1.1, 9, 2) - .5)); c.lay(band(.95, 1.5, d, .16) * step(.5, .6, cloud(c.P, 1.3, 11, 2)) * on * .9, BARE); c.lay(step(1., .88, d) * on, CHAR * .3)
def joint(c, *ways, wide=.15, deep=.62):
    """Dark joints between plates where one of these ways is 0, wide enough to be seen from where one plays."""
    for d in ways: c.col = c.col * (1 - deep * np.exp(-(d / wide) ** 2))[:, None]
def tile(c, x, y, tint, on=None, much=.6, soft=.1):
    """One plate of several in a surface that looks up: its own green, and a dark joint all round it."""
    on = (c.N[:, 2] > .8) if on is None else on; d = np.maximum(np.abs(c.x - sum(x) / 2) - (x[1] - x[0]) / 2, np.abs(c.y - sum(y) / 2) - (y[1] - y[0]) / 2); c.lay(on * step(.04, -.04, d) * much, tint); c.col = c.col * (1 - .62 * on * np.exp(-(d / soft) ** 2))[:, None]
def sunk(c, x, y, tone=1.1, on=None):
    """A panel let down into a plate that looks up: a dark step round it, deepest at its upper end, and a pale lip outside."""
    on = (c.N[:, 2] > .8) if on is None else on; d = np.maximum(np.abs(c.x - sum(x) / 2) - (x[1] - x[0]) / 2, np.abs(c.y - sum(y) / 2) - (y[1] - y[0]) / 2); deep = np.maximum(.62 * np.exp(-(np.minimum(d, 0) / .24) ** 2), .5 * np.exp(-((c.x - x[0]) / .5) ** 2))
    c.col = c.col * np.where(on, np.where(d < 0, tone * (1 - deep), 1 + .16 * np.exp(-((d - .2) / .14) ** 2)), 1)[:, None]
def ladder(c, y, z, half, high, on, step_=.8):
    """Painted on a wall: pale rungs over a black field, `step_` apart. y, z: along the wall and up it."""
    field = on * step(.06, -.02, np.maximum(np.abs(y) - half, np.maximum(high[0] - z, z - high[1]))); c.lay(field, BLACK); c.lay(field * band(.3, .68, (z - high[0]) / step_ % 1, .07) * step(half - .14, half - .22, np.abs(y)), CREAM * 2.1); c.lies -= field
def red_star(c, x, y, r, on=1., lift=1.):
    """China's dark red star with a soft pale rim. x, y: to its right and up from its middle, r: to each point. lift: how much brighter, on a wall that stands in the shade. Where all round it has burnt it is sooty in streaks, and still a star."""
    d = star(x, y, r); c.lay(on * step(.2, .06, d) * .6, CREAM * .9 * lift); c.lay(on * step(.03, -.05, d), RED * lift); soot = step(.5, .62, cloud(c.P * V(.45, 1.5, 1.5), .9, 71, 3)); c.spared = np.maximum(getattr(c, 'spared', 0), on * step(.03, -.05, d) * (.93 - .5 * soot))
def slots(c, x, y, n, along_='x', on=None, frame=.3, colour=CREAM, share=(.2, .8)):
    """Painted on what looks up: a row of n black slots in a pale frame. x, y: from, to; along_: the axis along which they follow each other."""
    on = (c.N[:, 2] > .9) if on is None else on; d = np.maximum(np.abs(c.x - sum(x) / 2) - (x[1] - x[0]) / 2, np.abs(c.y - sum(y) / 2) - (y[1] - y[0]) / 2); q, (a, b) = (c.x, x) if along_ == 'x' else (c.y, y)
    c.lay(on * step(frame, frame - .08, d), colour); hole = on * step(.02, -.06, d) * band(*share, (q - a) / (b - a) * n % 1, .07); c.lay(hole, BLACK); c.lies -= hole
def teeth(n, frame, rim=.24):
    """Paint for a grille that is somebody's face: black slots between bright bars, in a bright frame."""
    def skin(c): t = (c.b - c.b.min()) / max(np.ptp(c.b), 1e-6) * n % 1; c.lay(c.all, frame); c.lay(band(.16, .78, t, .09) * step(rim, rim + .1, c.edge), BLACK); c.bare = c.all; c.lies -= 1
    return skin
def cross(c, x, y, r, on=None):
    """A round lid in a plate, painted: pale, in a dark ring, with four dark notches."""
    on = (c.N[:, 2] > .8) if on is None else on; q = np.hypot(x, y); c.lay(on * band(r, r + .24, q, .06), DARK); c.lay(on * step(r, r - .1, q) * .7, PALE * 1.16); c.lay(on * step(.3, .2, np.minimum(np.abs(x), np.abs(y))) * band(r * .66, r + .3, q, .08), DARK)


# ---------------------------------------------------------------- shapes
def plate(v, at, half, paint, to=(1, 0, 0), deep=.2, **k):
    """A thin plate in a wall: its middle, half its width and height, and where it looks."""
    (w, h) = half; v.box((-deep, deep), (-w, w), (-h, h), paint, at=[along(at, V(*at) + V(*to))], **k)
def lid(v, M, r, high=.28, paint=None, **k):
    """A round lid, its middle thicker, that lies as M does."""
    v.round([(0, r), (high, r), (high + .16, r * .62), (high + .16, 0)], M @ put(turn=UP), paint, 10, w=.06, **k)
def framed(inner, rim=.26, colour=GREEN * .75):
    """Paint: glass or a dark slit in a frame."""
    def skin(c): c.lay(c.all, inner); c.lay(step(rim, rim - .12, c.edge), colour); c.lies -= 1
    return skin
def about_(at, *turns):
    """All is turned about this place."""
    return put(at, turned(*turns)) @ put(-V(*at))
def crater(v, M, r, n=4, seed=1):
    """Where a shell has gone in: a black hole, and round it the plate, torn into tongues that stand up."""
    g = np.random.default_rng(seed); v.round([(-.05, r), (.06, r), (.06, 0)], M @ put(turn=UP), rgb(20, 18, 17), 8, w=0)
    for a, high, lie in zip(np.linspace(0, 360, n, endpoint=False) + g.uniform(-14, 14, n), g.uniform(.5, .95, n), g.uniform(25, 60, n)):
        wide = r * .5; v.stack([(0, wide), (0, -wide), (high * 1.5, -wide * .2), (high * 1.5, wide * .25)], [(0, 0), (.16, 0)], lambda c: (dark(c), c.lay(step(.2, .9, c.a), IRON * .95)), w=0, at=M @ put(turn=about('z', a)) @ put((r * .9, 0, 0), about('y', -lie)))
def bars(n, ground=DARK, lie='b', colour=GREEN * .8):
    """Paint: so many upright bars before a dark hole."""
    def skin(c): q = getattr(c, lie); t = (q - q.min()) / max(np.ptp(q), 1e-6) * n % 1; c.lay(c.all, colour); c.lay(band(.24, .9, t, .1) * step(.1, .3, c.edge), ground); c.lies -= 1
    return skin


def wheels(v, at, r, paint, tyre, h=1.5):
    """Wheels on both sides, as `Vehicle.wheel` makes them but with fewer corners, since he has twenty: a dark tyre round a dish with a hub and bolts. They look sideways and stand in the shade, so a broad pale ring is painted on each: one counts them by it."""
    rim = r * (1 - tyre)
    def skin(c):
        q, turn = np.hypot(c.b, c.c), np.arctan2(c.b, c.c) * 3 / np.pi; paint(c); c.col = c.col * (1.5 + 2.1 * band(rim * .74, rim * .97, q, .07))[:, None]; c.lay(step(rim - .03, rim + .03, q), RUBBER); holes = np.hypot(q - r * .54, ((turn + .5) % 1 - .5) * np.pi / 3 * q)
        c.col = c.col * (1 - .5 * np.exp(-((q - rim * .68) / .1) ** 2) - .35 * np.exp(-((q - r * .3) / .1) ** 2) - .5 * step(r * .13, r * .08, holes))[:, None]
    v.round([(h - .8, r), (h - .04, r), (h - .2, rim * .94), (h - .08, 0)], [put(p, LEFT) for p in at], skin, 10, w=0, both=True)
def running(v, parts, base='CHASSIS', burst=False):
    """Two tracks on each side. parts: the game's names, (left, right) in front and behind. burst: they have given way, and lie splayed on the ground beside the hull with their wheels up, burnt."""
    v.look.update(LOOKS); v.on(base)
    if burst: v.look['strip'] = lambda h, v: beat(h, v, rgb(70, 66, 58), rgb(118, 112, 98), rgb(12, 11, 10))
    for names, back, way in zip(parts, (0, BACK), ((64, 5, 11.2), (57, -4, 11.)) if burst else (None, None)):
        road, ends = [x + back for x in ROAD], [x + back for x in ENDS]; pieces, tracks = len(v.pieces), len(v.tracks)
        dish = coat(IRON * .5, PALE * .55, RUSTED * .5, .5) if burst else DISH; wheels(v, [(x, 10.05, 2.15) for x in road], 1.62, dish, .15)
        wheels(v, [(x, 10.05, 4.05) for x in ends], 1.72, dish, .11)
        v.track(names, [(x, 2.15, 1.62) for x in road] + [(x, 4.05, 1.72) for x in ends], (8.25, 11.8))
        v.pieces.pop(); wall = [(x + back, z) for x, z in ((8.2, .6), (18.2, .6), (23.6, 3.2), (23.9, 4.3), (22.6, 5.7), (3.9, 5.7), (2.65, 4.3), (2.9, 3.2))]; v.add(solid([[(x, y, z) for x, z in wall] for y in (8.35, 8.75)], 0), DARK, both=True, fine=.2)          # the dark wall behind the wheels, of fewer corners than the toolbox's
        if burst:
            M = put((13.2 + back, way[2], 3.), turned(('x', way[0]), ('z', way[1]))) @ put((-13.2 - back, -10.05, -3.05)); flat = lambda q: np.linalg.det(q[:3, :3]) < 0
            for p in v.pieces[pieces:]: p.places, p.lies = [FLIP @ M @ FLIP @ q if flat(q) else M @ q for q in p.places], True
            for _, sheet, _ in v.tracks[tracks:]: sheet.at, sheet.normal = sheet.at @ M[:3, :3].T + M[:3, 3], sheet.normal @ M[:3, :3].T
    v.treads = v.treads[:1]                                              # both roll in one rut


def body(v, cables=True):
    """The hull between the tracks: tub, nose with two horns, deck, and the long low house on it."""
    v.hull([(-21.4, 4.2), (-19.4, 1.5), (18.2, 1.5), (21.8, 4.2)], 6.2, dark, fine=.5)
    def nose(c):
        main(c); top = (c.N[:, 2] > .8) * (c.x > 12.6); [tile(c, x, y, tint, top, much) for x, y, tint, much in (((12, 23), (-3.4, 1), FRESH * 1.06, .85), ((12, 17.6), (-9, -3.4), DEEP * .82, .85), ((17.6, 23), (-9, -3.4), GREEN, .5), ((12, 19.7), (1, 9), GREEN * .84, .8), ((19.7, 23), (1, 9), DEEP * .78, .85), ((14.2, 15.6), (-2.6, .2), GREEN, .7))]
        cross(c, c.x - 16.8, c.y - 3.3, 1.6, top); rivets(c, [(x, y, 7) for x in (14.3, 21) for y in (-5.9, 5.9)], .24)
        back = c.N[:, 0] < -.7; c.col = c.col * (1 + 1.1 * back + .5 * (c.N[:, 0] > .7))[:, None]; joint(c, np.where(back, np.abs(c.y) - 3.4, 9), np.where(back * (np.abs(c.y) < 3.4), c.z - 5.6, 9), wide=.12); rivets(c, [(-22, y, z) for y in (-6.4, -4.3, 4.3, 6.4) for z in (4.7, 6.7)], .26)          # stern and bow stand in the shade
        rack = np.maximum(np.abs(c.y - 1.6) - 1.3, np.abs(c.z - 6.5) - .55); c.lay(back * step(.16, .08, rack), BLACK); c.lay(back * step(.02, -.05, rack) * band(.1, .9, (c.y - .3) / .867 % 1, .1), RUSTED * 2.1)          # three rusty boxes
    v.hull([(-22, 7.5), (-22, 3.9), (21.6, 3.9), (22.2, 4.6), (22.2, 6.7), (12.6, 7.5)], 7.3, nose, w=.28, fine=.7)
    for s in (1, -1): v.stack([(20.6, 4.7), (22, 4.7), (24.5, 7.9), (24.5, 8.4), (20.6, 8.4)], [(4.9, .2), (6.7, 0)], at=FLIP if s < 0 else None)
    def house(c): main(c); rivets(c, [(x, y, 9.7) for x in (-4.4, 4.2, 8.2) for y in (-5.6, 5.6)], .22); wall = np.abs(c.N[:, 1]) > .5; c.lay(.6 * wall * band(-5, 6, c.x, .03), DEEP * .95); joint(c, np.where(c.N[:, 2] > .9, c.x - 7.2, 9), *(np.where(wall, c.x - x, 9) for x in (-11, -5, 6)), wide=.1); gap = np.maximum(np.abs(c.x - 3.4) - 1.3, np.abs(c.z - 8.75) - .36); c.lay(wall * step(.22, .14, gap), GREEN * 1.25); c.lay(wall * step(.02, -.06, gap), BLACK)          # a dark slit in its side, between the boxes
    v.hull([(-22, 7.18), (-17.4, 9.7), (10.4, 9.7), (12.8, 7.4)], [7.25, 6.4, 6.4, 7.25], house, w=.2, fine=.7); v.box((-22, -21.1), (-7.2, 7.2), (7.2, 7.56), DEEP * .22, w=.03, fine=.4)          # the joint between deck and stern: without it one sees through
    for y in (-3.3, 3.3): plate(v, (11.6, y, 8.55), (2.75, 1.05), framed(BLACK, .2, GREEN * .62), (.69, 0, .72), .14)
    plate(v, (-19.5, 0, 8.55), (5.4, 1.5), teeth(11, PALE), (-.48, 0, .88))
    # On the nose: the driver's lid, a hatch, a grille between the horns, lamps in cages
    lid(v, put((16.8, 3.3, 7.12), turned(('y', 4.8))), 1.45, .2, light)
    v.box((14.8, 19), (-6.2, -4.1), (6.7, 7.35), light, top=.2); v.box((-.14, .14), (-6.4, 6.4), (-.1, .45), at=[put((13.6, 0, 7.4), turned(('y', 20)))])
    for y in (-6.1, 6.1): v.box((21.9, 22.3), (y - .5, y + .5), (6.6, 7.1), dark)
    if cables: v.tube([(-14, 7, 9), (-15, 7.1, 8.9), (-4, 6.95, 8.75), (2, 6.9, 8.9), (7.5, 6.9, 8.6), (9, 6.9, 8.2)], .17, rgb(86, 80, 66), 4, both=True)
    plate(v, (22.25, 0, 5.3), (2.3, 1.1), teeth(4, PALE * 1.3), deep=.14)
    v.round([(-.7, .55), (.3, .6), (.3, .46), (.2, 0)], put((22.6, 6.1, 7.25)), lambda c: (main(c), c.lay(step(.5, .42, np.hypot(c.b, c.c)) * (c.a > .1), V(2, 2, 1.8))), both=True, cols=10)


def guns(v, barrels, colours, a=(-7.9, 12.6), b=(32.3, 12.6), sides=(7.3, -7.3), root=1.7, hang=(0, 0), band_=1.4):
    """Two long guns, each of two of the game's parts: (names of the barrels), (names of what has the army's colour). a, b: root and end, (x, z). root: how thick they are where they come out of their wall. hang: how far each sags at its end. band_: where the army's band round each begins.
    A barrel is a row of segments, light and dark in turn with a dark joint between, so that one counts them from above; before the muzzle it has burnt ochre. The muzzle is rings and a brake with slots through its upper half."""
    seams = (-2.6, 7.9, 12.4, 16.6, 20.4, 23.8)
    for name, colour, y, low in zip(barrels, colours, sides, hang):
        v.on(name, turns=True); p, q = (a[0], y, a[1]), (b[0], y, b[1] - low); t = lambda x: (x - a[0]) / (b[0] - a[0]); way = lambda *rows: [(t(x), r) for x, r in rows]
        def skin(c):
            tube(c); x = c.a + a[0]; c.col = c.col * np.where(np.searchsorted(seams, x) % 2, .88, 1.13)[:, None]; burnt = step(23.4, 25.6, x + 2.4 * (cloud(c.P * V(.5, 1, 1), .7, 23, 2) - .5)); c.lay(.85 * burnt, mix(np.broadcast_to(OCHRE, c.col.shape), BURNT, step(24.9, 26.1, x)))
            for s in seams: c.col = c.col * (1 + .14 * np.exp(-((x - s - .36) / .16) ** 2) - .76 * np.exp(-((x - s) / .15) ** 4))[:, None]
        v.gun(p, q, way((a[0], root), (2.3, root)), skin, bore=0, cols=14); v.gun(p, q, way((3.8, 1.56), (10.9, 1.48), (11.1, 1.64), (12.2, 1.62), (12.4, 1.42), (27, 1.12)), skin, bore=0, cols=14)
        v.on(colour, turns=True)
        v.gun(p, q, way((band_, root), (band_ + .1, root + .17), (2.9, root + .17), (4.2, 1.62), (4.2, 1.4)), army, bore=0, cols=14)
        def brake(c):
            army(c); x = c.a + a[0]; c.col = c.col * (1 + .25 * np.exp(-(c.edge / .16) ** 2) * (x > 26.3))[:, None]; over = step(-.45, -.3, c.c) * step(.34, .44, np.abs(c.b)); [c.lay(k, BLACK) for k in [band(27.7, 27.98, x, .05)] + [band(s, s + .7, x, .06) * over for s in (29.1, 30.5)]]
        v.gun(p, q, way((26.1, 1.1), (26.25, 1.43), (27.5, 1.43), (27.85, 1.1), (28.15, 1.58), (31.85, 1.52), (32.3, 1.25)), brake, cols=11)


def casemate(v, plan, levels, slits, paint=None, **k):
    """A low body of slanted walls with dark slits. slits: (x, y, half its width, the way it looks in degrees from ahead)."""
    v.stack(plan, levels, paint, w=.24, **k); (low, _), (high, g) = levels[:2]; lean = math.degrees(math.atan2(g, high - low))
    for x, y, w, way in slits: a, b = math.radians(way), math.radians(lean); plate(v, (x, y, (low + high) / 2 + .1), (w, min(.85, (high - low) * .31)), framed(BLACK, .2), (math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b)), .14)

def loudspeakers(v, x, z, high, hurt=False, bent=None):
    """The mast of the speaker tower, its middle at x, its head from z on: a six-sided box, three large square horns with a bright rim round a black mouth, and a white aerial up to `high`, where the game has its red light. hurt: one horn hangs. bent: (how far its end lies ahead and to the left, how high it is), a broken aerial."""
    six = lambda r: [(x + r * math.cos(a), r * math.sin(a)) for a in np.radians(np.arange(0, 360, 60) + 30)]; white = rgb(222, 222, 227); pale = used(coat(CREAM, CREAM * 1.1, PALE * 1.05, .3), CREAM * 1.15, .4, .25)
    def head(c): pale(c); wall = np.abs(c.N[:, 2]) < .5; c.col = c.col * (1 + .45 * wall)[:, None]; turn = np.degrees(np.arctan2(c.y, c.x - x)) % 60 - 30; c.lay(wall * band(z + .9, z + 1.9, c.z, .1) * band(-11, 11, turn, 1) * band(.3, .7, turn / 7.4 % 1, .1), BLACK)
    v.stack(six(2.5), [(z, .5), (z + .5, 0), (z + 2.3, 0), (z + 2.8, .6)], head, fine=1.3); v.box((x - 1.1, x + 1.1), (-1.1, 1.1), (z + 2.7, z + 5), used(coat(BRASS * 1.45, BRASS * 1.6, BRASS * 1.15, .4), CREAM), top=.42)
    ring = lambda a, w, h: [(a, w, h), (a, -w, h), (a, -w, -h), (a, w, -h)]
    def horn(c): out = 1 + .75 * step(.6, -.1, c.N[:, 2]); c.lay(c.all, white); c.col = c.col * (out * (.72 + .28 * step(.6, 3, c.a)))[:, None]; c.lies -= 1; c.bare = c.all
    def lip(c): c.lay(c.all, white * 1.9); c.lay(step(.24, .34, c.edge) * (c.LN[:, 0] > .9), BLACK * .6); c.lay(step(1.15, .5, np.hypot(c.b * .8, c.c)) * (c.LN[:, 0] > .9) * .5, IRON * .6); c.lay(step(-.1, -1.5, c.c) * step(1.5, .9, np.abs(c.b) + .35 * (c.c + 1.6)) * step(.3, .4, c.edge) * (c.LN[:, 0] > .9) * .5, white * .9); c.lies -= 1; c.bare = c.all
    for a in (0, 125, 235):
        M = put((x, 0, z + 1.5), turned(('z', a))) @ put((1.9, 0, 0))
        if hurt and a == 125:                                            # it has broken off and hangs from two bent arms, turned outwards, so that it stays clear of the wall below
            v.tube([(-.3, .3, .5), (.9, .5, 1.), (1.5, .4, .3)], .17, IRON * .7, 4, at=M); v.tube([(-.3, -.5, .1), (.8, -.7, .3), (1.5, -.4, -.3)], .15, IRON * .6, 4, at=M); M = M @ put((1.5, 0, .1), turned(('y', 36), ('x', 14)))
        v.add(solid([ring(-.3, .62, .55), ring(1., .72, .66), ring(2.1, 1.15, 1.02), ring(3.2, 2.1, 1.78)], .05), horn, M); v.add(solid([ring(3.15, 2.2, 1.88), ring(3.55, 2.27, 1.95)], .06), lip, M, fine=1.6)
    top = [(x, 0, z + 4.9), (x, 0, (z + high) / 2 + 2), (x, 0, high)] if bent is None else [(x, 0, z + 4.9), (x + bent[0] * .46, bent[1] * .46, z + 4.9 + (bent[2] - z - 4.9) * .5), (x + bent[0], bent[1], bent[2])]
    def aerial(c): c.lay(c.all, white * 2.5); c.lies -= 1; c.spared = c.all
    v.tube(top, [.36, .27, .13], aerial, 6, fine=1)
