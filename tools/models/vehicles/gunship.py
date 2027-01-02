# The Spectre, America's gunship, which circles over a place and fires down out of its left side: a fat body, a broad shoulder from which the wings swing out, two engines beside a tall fin. It has the outline of the game's, which has no propellers.
from vehicles.bombers_parts import *
from vehicles.crusader_parts import STEELBLUE, badge

REPLACES, DAMAGED = 'avsgunship', 'avsgunship_d'
PALE, GREEN, SPINE, DUSK, MOSS = rgb(168, 176, 171), rgb(68, 84, 68), rgb(136, 143, 138), rgb(49, 61, 50), rgb(92, 106, 92); ORANGE, BONE, GUN = rgb(190, 104, 48), rgb(214, 212, 196), rgb(128, 132, 134)
HULL = [(-47.5, .5, 2.3, .6, .8, 2, 2), (-44.5, 1.7, 2.9, 2, 1.8, 2, 2), (-41, 2.7, 3.4, 3.6, 2.9, 2.3, 2), (-36, 3.8, 3.4, 4, 4.6, 2.5, 2), (-26, 5.3, 2.4, 5, 6.2, 2.6, 2.1), (-13, 6.5, .6, 6.7, 7.5, 2.8, 2.3), (14, 6.6, .4, 6.9, 7.3, 2.8, 2.5), (25, 6.3, .2, 7, 7, 2.5, 2.4), (30.4, 4.95, -.2, 6.7, 6.2, 2.2, 2.3), (34.2, 3.9, -.9, 4.8, 4.9, 2, 2.6), (36.8, 3, -1.3, 3.3, 3.8, 2, 3), (38.6, 2.05, -1.6, 2, 2.5, 2, 3), (39.4, 1.2, -1.7, 1.1, 1.6, 2, 2.8)]          # its tip is blunt, its chin flat
SHOULDER = [(3, 22.6, -8, 5.1, 2.6), (5.6, 21, -5.4, 5.1, 2.6), (13.2, 15.4, 9.6, 4.9, 2), (13.9, 14.7, 13, 4.9, 1.2)]
SWUNG = [(3.4, 12.4, -1.8, 4.45, 1.9), (13.8, 14.2, -6.9, 4.5, 1.7), (22, 5.7, -10.8, 4.45, 1.3), (31, -3.7, -15, 4.35, .8), (38.2, -11.2, -18.4, 4.2, .4), (40.3, -13.5, -16, 4.15, .2)]          # the wing as it stands out while it circles
PIVOT, SWEPT = V(14.2, 13.5, 0), 23.9                                    # about which it swings back, and by how many degrees
TAIL = [(2.4, -28.4, -39.9, 2.3, 1), (5, -30, -41, 2.3, .9), (13.4, -35.7, -43.9, 2.25, .45), (16.2, -43.6, -45, 2.2, .2)]
FIN = [(0, -26.6, -40.6, 0, .9), (3, -29.6, -41.5, 0, .85), (12.8, -34.8, -44.7, 0, .45), (16.2, -44.6, -45.8, 0, .2)]
PODS = [(-43.6, 2.5, 9.5, 1.55, 1.55, 2), (-41.4, 2.6, 9.6, 1.68, 1.68, 2), (-34, 2.9, 9.75, 2.05, 1.8, 2.5), (-27, 3.05, 9.75, 2.2, 1.8, 4), (-23, 3.1, 9.75, 2.15, 1.75, 5)]          # an engine: x, y and z of its middle, half width, half height, roundness

def camo_(c, green=0., seed=2, much=1., at=None):
    """Pale grey and two dark greens in patches whose edges run in and out in bays and tongues, as a spray gun leaves them, and soft stains in both. green: where the patches are wanted (above 0) or not; they come by themselves where it is 0. at: other places than those on the aircraft, for what swings."""
    P = (c.P if at is None else at) * V(.75, 1, 1); curl = np.c_[cloud(P, .17, seed + 60, 2), cloud(P, .17, seed + 61, 2), cloud(P, .17, seed + 62, 2)] - .5; q = P + 7 * curl; k = green + much * (1.7 * (noise(q, .075, seed) - .5) + .34 * (noise(q, .3, seed + 7) - .5) + .16 * (noise(q, .75, seed + 8) - .5)); stain = cloud(q * V(.4, 1, 1), .3, 41, 3)
    c.lay(c.all, mix(mix(np.broadcast_to(PALE, c.col.shape), PALE * .84, step(.5, .66, stain)), PALE * 1.02, .8 * step(.44, .32, stain))); k = step(-.03, .03, k); c.lay(k, mix(mix(np.broadcast_to(GREEN, c.col.shape), GREEN * 1.22, step(.5, .64, stain)), DUSK * .92, step(.0, .07, cloud(q, .14, seed + 43, 2) - .52))); return k

# Where it is hit beside its fires: the cheek behind the cockpit, the back, both shoulders, both tailplanes, the fin, both flanks, which one sees when it banks. (The wings have theirs in `swinging`.)
HITS = [((25.2, 5.3, 4), 2.7, dict(turn=14, long=1.5, keep=.9)), ((-11, -2.4, 7), 2.3, dict(turn=6, long=2, keep=.9)), ((4.6, 1.5, 7.2), 2.6, dict(turn=-12, long=2, keep=.9)), ((5.5, -12.5, 5.6), 2.2, dict(turn=-50, keep=.9)), ((-1, 14, 5.6), 2.1, dict(turn=35, keep=.9)), ((-36.4, 8.4, 2.6), 2.2, dict(turn=62)), ((-38.5, -10.4, 2.6), 1.9, dict(turn=-48)), ((15.5, -3.4, 7), 1.5, dict(turn=-8, long=2, keep=.9)),
        ((9, 6.6, 2), 2.4, dict(flank=1, turn=12, long=1.9)), ((-25, 5.2, 2.6), 2.1, dict(flank=1, turn=-10, long=1.8)), ((8, -6.6, 1.4), 2.2, dict(flank=-1, turn=-14, long=1.7)), ((-23, -5.3, 3), 2, dict(flank=-1, turn=8, long=2)),
        ((23.5, -6.6, 1.2), 3.3, dict(flank=-1, turn=-16, long=1.5)), ((-36.5, 0, 17.5), 2, dict(flank=1, turn=60, long=1.7)), ((-37, 0, 14.5), 2.2, dict(flank=-1, turn=70, long=1.6))]

def make(hurt=False, wreck=False):
    """wreck: it falls, its wings are gone."""
    base.Sky = Apart; v = Flown(camo_, under=.5); v.look.update(side=.78, bright=1.); v.without = ['LIGHT02', 'LIGHT03', 'RECTANGLE01', 'RECTANGLE02'] + ([] if wreck else ['LIGHT01', 'LIGHT04'])
    if hurt: v.look['bright'] = .84; v.lips = rgb(214, 210, 198); v.grime = .35; v.smoked = .55 if wreck else .3; v.hits = HITS; v.blazes = [((-24, -3.2, 11.4), 2.6, (-1, 0, 0), 22), ((6, 1.6, 7.3), 2.2, (-1, -.02, 0), 24), ((-4, 16.5, 5), 2.4, (-1, .1, 0), 14), ((27, -4.5, 3.4), 2, (-1, 0, 0), 15)]
    if wreck: v.blazes = [((12, 10, 6), 4, (-1, -.15, .05), 34), ((11, -10, 6), 4, (-1, .2, .05), 32), ((-24, -3.2, 11.4), 2.6, (-1, 0, 0), 22), ((-20, 0, 7.4), 3, (-1, 0, 0), 20)]; v.hits = HITS + [((8, 10.4, 6.1), 2.6, dict(turn=30)), ((8, -10, 6.1), 2.6, dict(turn=-40)), ((-17, .5, 7.2), 2.9, dict(turn=5, long=2))]
    if not wreck: v.cast = {'WING01': (14.21, 13.61, 3.39), 'WING02': (14.12, -13.11, 3.39), 'HOUSECOLOR01': None}
    v.on('CHASIS02'); hull(v, hurt); shoulder(v); tail(v, hurt); pods(v, () if wreck else (1., .55) if hurt else (1., 1.))

    # In the army's colour: a long low fairing along each shoulder, and the jacket of the gun
    v.on('HOUSECOLOR02')
    def stripe(c): army(c); joint(c, c.a - 9.2, .5, .16); joint(c, c.a + 6.8, .5, .16); joint(c, c.b, .25, .1)
    v.stack([(20.4, 4.7), (17.6, 7.5), (-.5, 7.3), (-5.2, 5.6), (-5.2, 4.2), (20.4, 4)], [(5.3, 0), (6.55, 0), (6.9, .34)], stripe, w=.12, both=True)
    if not wreck: swinging(v, hurt); guns(v)
    if wreck:
        v.on('CHASIS02')
        for a, b, r, M in (((9, 9, 4.6), (4.5, 15.6, 4), .4, None), ((3, 7, 4.6), (-4, 11.4, 4.3), .3, None), ((9, 9, 4.6), (7.4, 15, 5.1), .36, FLIP), ((2, 7, 4.6), (-5, 9.6, 3.6), .4, FLIP)): spar(v, a, b, r, M)
    return v

def hull(v, hurt=False):
    def skin(c):
        y = np.abs(c.y); up = c.N[:, 2]; turn = np.arctan2(c.y, c.z - .5); k = camo_(c, .3 * np.exp(-((c.x - 27) / 4) ** 2) + step(28, 32, c.x) * (4.6 * (noise(c.P * V(1, 1, .8) + V(0, 2.2, 0), .17, 33) - .5) - .05) - .9 * step(.3, .8, up) * step(27, 23, c.x) * step(-34, -28, c.x) + .06); back = step(.45, .8, up) * step(31, 26, c.x)
        # Its back is worn: pale blotches and brown grey ones, strewn without order, and rain has drawn over them
        worn_, blot = (1 - k) * back, cloud(np.c_[c.x * .7, turn * 7, 0 * turn], .33, 21, 3); c.lay(.65 * worn_ * step(.5, .62, blot), SPINE * .84); c.lay(.6 * worn_ * step(.46, .36, blot), PALE)
        sheeted(c, c.x - 1.5, turn * 6.6, (15.2, 10.4), 3, .03, .22, step(28, 26, c.x), .5, .1); streaks(c, -c.x, turn * 6, .12, .07, on=step(33, 28, c.x))
        # A round hatch on its back, a door with a step before the shoulder, and the long bulge of the wheels low down
        d = np.hypot(c.x - 20.5, c.y); joint(c, np.where(up > .5, d - 1.3, 9), .6, .12)
        d = np.maximum(np.abs(c.x - 27.4) - 1.4, np.abs(c.z + 1.4) - 2.6); joint(c, np.where(y > 3, d, 9), .55, .12); c.lay(step(.12, .02, np.hypot(c.x - 27.4, c.z + .1) - .5) * (y > 3), rgb(30, 34, 38))
    rows = [np.r_[-47.5, -46.4, -44.5, -41, -36, -30, -24, -13, -4], np.r_[-4, 14, 22, 26, 28.6, 30.4, 32.3, 34.2, 36, 37.5, 38.7, 39.4]]
    for r, ends in zip(rows, ((True, False), (False, True))): v.add(body(HULL, r, 24, ends=ends), skin)
    def bulge(c): camo_(c, .2, 6); joint(c, c.x - 2, .4, .12); joint(c, c.x + 9, .4, .12)
    v.add(body([(-19, .4, -4.8, .5, .5, 2, 2), (-15, 1.5, -4.9, 1.6, 1.5, 2, 2), (4, 1.9, -4.9, 1.9, 1.7, 2, 2), (9, .5, -4.8, .6, .5, 2, 2)], 7, 10), bulge, FLIP @ put((0, 5.2, 0)))          # on the right only: on the left are the guns
    hood(v, hurt)
    for s in (1, -1): badge(v, put((-17.2, s * 6.4, .7), np.stack([V(-s, 0, 0), V(0, 0, 1.), V(0, s, 0)], 1)) @ put((0, 0, 0), turned(('y', -4))), 4, 4, .5)

HOOD = ((24.4, 2.6, 6.3, 2., 7.2), (31, 3.5, 4.2, 1.95, 7.28), (34.9, 2.5, 2.3, 1.75, 3.5))          # the cockpit, a low raised block on the nose: x, and half its width and its height at its foot and at its top

def hood(v, hurt=False):
    """The cockpit: flat panes of dull grey-green glass in a raised frame, one each side of a broad post ahead, a long one and a small one on each flank, hardly brighter than the paint. Hit, those ahead on the left are out."""
    x, low, foot, top, high = np.array(HOOD).T
    def skin(c):
        camo_(c, .12); y = np.abs(c.y); glass = np.zeros(len(c.x)); ahead = np.abs(c.N[:, 1]) < .3; rise = np.interp(c.x, x, high) - c.z; c.lay(.55 * step(26.5, 29, c.x), DUSK * 1.15)
        d = np.where(ahead & (c.N[:, 0] > .3), np.maximum(np.abs(c.x - 32.55) - 1.25, np.abs(y - .92) - .66), 9.); deep = np.interp(c.x, x, high - foot); side = ~ahead & (c.N[:, 2] > -.1); q = rise / np.maximum(deep, .1)
        for a, b in ((28.9, 33.1), (26.9, 28.4)): d = np.minimum(d, np.where(side, np.max([a - c.x, c.x - b, (.2 - q) * deep, (q - .72) * deep], 0), 9.))
        glass = step(.05, -.05, d); c.col = c.col * (1 - .45 * np.exp(-((d - .14) / .12) ** 2))[:, None]; c.lay(.5 * np.exp(-((d - .42) / .14) ** 2), PALE * .8)
        c.lay(glass, mix(rgb(96, 109, 102), rgb(148, 161, 152), step(.35, .65, cloud(c.P * V(1, 1, .5), .7, 4, 2) + .12 * (c.x - 32) * ahead))); c.bare = np.maximum(c.bare, glass); c.rough = np.where(glass > .5, .5, c.rough)
        if hurt: out = glass * (c.y > .1) * (c.x > 28.6); n = cloud(c.P, 1.1, 15, 2) - .5; c.lay(out, rgb(9, 9, 10)); c.lay(.9 * out * step(-.1, -.3, d) * step(.08, .14, n) + .9 * out * step(-.3, -.2, d) * step(-.02, .06, n), rgb(150, 162, 156)); c.rough = np.where(out > .5, .9, c.rough)
    v.add(solid([[(X, a, f), (X, t, h), (X, -t, h), (X, -a, f)] for X, a, f, t, h in HOOD], .16), skin, fine=1.5)

def shoulder(v):
    w = Wing(SHOULDER)
    def top(c): camo_(c, .25 * np.exp(-((c.x - 13) / 5) ** 2) - .22, 7); joint(c, w.lead(c) - 1.6, .4, .12); joint(c, np.where(w.lead(c) > 1.6, c.b - 9.6, 9), .35, .11); joint(c, w.trail(c) - .5, .5, .14); streaks(c, -c.a, c.b, .1)
    v.add(w.sheets, top, both=True)

def tail(v, hurt):
    flat = calm(Wing(TAIL)); fins = Ripped(FIN, [(0, 12.6), (.2, 13.4), (.36, 10.8), (.48, 7.4), (.58, 8.8), (.72, 12), (.86, 13.6), (1, 12.6)], .25) if hurt else calm(Wing(FIN))
    def plane(c): camo_(c, .8 * step(12, 6, c.b) - .4, 9, .8); joint(c, flat.trail(c) - 2.6, .5, .13); joint(c, np.where(flat.trail(c) > 2.6, c.b - 8.6, 9), .35, .11); streaks(c, -c.a, c.b, .1)
    def upright(c):
        camo_(c, .1, 12); joint(c, np.where(c.b < 12.6, fins.trail(c) - 2.4, 9), .5, .12); joint(c, c.b - 12.7, .4, .11); joint(c, np.where(fins.trail(c) > 2.4, c.b - 5.4, 9), .35, .11)
        for k in (0, 1.5): d = np.abs(c.b - 9.6 + k - .55 * np.abs(c.a + 39.4)) - .42; c.lay(.8 * step(.08, -.08, np.maximum(d, np.abs(c.a + 39.4) - 2.7 + .5 * k)), BONE)          # two pale wings over each other, nobody's real mark
    v.add(flat.sheets, plane, both=True); v.add(fins.sheets[:2], scorched(fins, upright, 1.8) if hurt else upright, fin((0, 0, 8)))
    if hurt: v.add(fins.sheets[2:], end_of(fins), fin((0, 0, 8)))
    v.hull([(-24.5, 7.1), (-28, 8.6), (-41.4, 8.6), (-42.6, 6)], .75, lambda c: camo_(c, .2), w=.25)

def pods(v, hot):
    """Two engines on the back beside the fin: square mouths that lean back, round nozzles. hot: how strongly the left one burns, and the right one; none when it falls."""
    keys = np.array(PODS); x = np.r_[-43.6, -41.4, -38, -34, -30, -26, -23]; q = between(keys, x); cols = 20; rings = [np.c_[np.full(cols, X), oval(w, h, h, n, n, cols) + V(y, z)] for X, (y, z, w, h, n) in zip(x, q)]; a = rings[-1]; a[:, 0] += -.55 * (a[:, 2] - 9.75) - .2
    def skin(c): camo_(c, .12, 14); joint(c, c.x + 37.6, .5, .13); joint(c, c.x + 29.6, .4, .12); c.lay(step(-41, -41.5, c.x), rgb(74, 72, 68)); joint(c, c.x + 41.2, .6, .15); petals(Turned(c, 2.55, 9.55), 12, 1.5, (41.4, 44)); c.lay(.5 * step(-36, -41, c.x) * step(.45, .6, cloud(c.P * V(.3, 1, 1), .5, 8, 2)), rgb(60, 56, 50))
    rim, hole = mouth(a, .42, 3.2); v.add(loft(rings, ends=(False, False)), skin, both=True); v.add(rim, lambda c: (c.lay(c.all, PALE * .8), setattr(c, 'bare', c.all)), both=True); v.add(hole, hollow((-23, 3, 9.7), deep=2.6, colour=GREY * .3), both=True); back = rings[0]
    rim, hole = mouth(back, .16, 2.4, (1, 0, 0)); v.add(rim, rgb(214, 128, 58) if hot else STEEL * .7, both=True); v.add(hole, lambda c: (c.lay(c.all, rgb(120, 54, 24) if hot else rgb(26, 22, 20)), setattr(c, 'bare', c.all)), both=True)
    for h, s in zip(hot, (1, -1)): burner(v, put((-43.6, s * 2.5, 9.5), AFT), 1.4, h)

class Turned:
    """A canvas whose b and c go round the axis of an engine, for `petals`; a counts backwards."""
    def __init__(t, c, y, z): object.__setattr__(t, 'real', c); object.__setattr__(t, 'a', -c.x); object.__setattr__(t, 'b', np.abs(c.y) - y); object.__setattr__(t, 'c', c.z - z)
    def __getattr__(t, k): return getattr(t.real, k)
    def __setattr__(t, k, value): setattr(t.real, k, value)

def swinging(v, hurt):
    """The wings, each on its bone: the game swings them out when it has come to where it circles. They reach deep into the body, so no gap opens."""
    whole = calm(Wing(SWUNG)); broken = Ripped(SWUNG, [(0, 34.6), (.16, 36.4), (.3, 33.6), (.4, 27.6), (.47, 26.4), (.55, 31), (.68, 33.2), (.8, 30.4), (1, 31.6)], .5, 2) if hurt else whole; back = put(PIVOT, turned(('z', SWEPT))) @ put(-PIVOT)
    def top(c, hits=(), lit=(-.66, .75)):
        w = whole; out = c.b; k = camo_(c, 1.1 * step(31, 18, out + .3 * c.a) - .5, 17, .9, at=np.c_[c.a, c.b, 0 * c.a]); c.col = c.col * (1.05 + .25 * k)[:, None]          # paler than the body: he leans while he circles, and what lies flat gets less of the sun than his round back
        c.lay(.5 * step(37, 40, out + .3 * w.trail(c)), SPINE * .7); flaps(c, w, (15, 26, 37), .24, .5); joint(c, w.lead(c) - 1.7, .4, .12); streaks(c, -c.a, out, .1); sheeted(c, w.lead(c) - 1.7, out, (30, 12.2), 5, .03, .2, step(1.6, 1.8, w.lead(c)) * step(.77, .75, w.chord(c)), 0, .1)
        # Our own badge, as all of America's aircraft have it: a pale star over a short bar on a steel blue shield, here with an orange rim. At the tip a red lamp, and its light on the paint
        d = shield(out - 19.4, c.a - 1.2, 6.5, 7.); c.lay(step(.1, -.1, d), STEELBLUE); c.lay(.9 * step(.1, -.1, np.abs(d + .6) - .3), ORANGE); c.lay(.9 * step(.06, -.06, np.minimum(star(out - 19.4, c.a - 2.05, 1.65), np.maximum(np.abs(out - 19.4) - 1.05, np.abs(c.a + .15) - .28))), BONE)
        d = np.hypot(c.a + 12.9, out - 36.6); c.lay(.7 * step(2, .7, d), rgb(190, 24, 20)) if not hurt else None; c.lay(step(.9, .7, d), rgb(52, 16, 14) if hurt else rgb(250, 70, 48)); c.lay(step(.5, .2, d), rgb(84, 40, 36) if hurt else rgb(255, 190, 160)); c.bare = np.maximum(c.bare, step(1.4, 1, d))          # hit, it is out
        for i, (x, y, size, turn, long) in enumerate(hits): crater(c, c.a - x, c.b - y, size, 21 + i, turn=turn, long=long, lit=lit)
    def below(c, hits=(), lit=(-.66, .75)):
        camo_(c, -.25, 18, at=np.c_[c.a, c.b, 0 * c.a])
        for i, (x, y, size, turn, long) in enumerate(hits): crater(c, c.a - x, c.b - y, size * .9, 21 + i, turn=turn, long=long, lit=lit)          # torn right through
    HIT = dict(WING01=((.4, 20, 3.4, 78, 2.1), (-8.3, 32, 2.5, 62, 1.9), (7.4, 14.6, 1.5, 20, 1.6)), WING02=((1.6, 18.4, 3.3, 70, 2.1), (-7, 25.4, 2, 85, 1.7))) if hurt else {}
    for part, w, M in (('WING01', whole, np.eye(4)), ('WING02', broken, FLIP)):
        v.on(part, turns=True); own = dict(hits=HIT.get(part, ()), lit=(-.66, .75 * M[1, 1])); torn = scorched if w is not whole else lambda w, skin: skin          # what the sun does to a hole is the same on both sides
        v.add([w.sheets[0]], torn(w, lambda c, own=own: top(c, **own)), M @ back); v.add([w.sheets[1]], torn(w, lambda c, own=own: below(c, **own)), M @ back)
        if w is not whole:                                               # its end is gone: the dark inside, and two beams that stand out of it
            v.add(w.sheets[2:], end_of(w), M @ back)
            for a, b, r in (((-7.2, 26, 4.25), (-10.4, 34.6, 4.5), .3), ((-10.6, 29, 4.2), (-13.4, 36.4, 4.3), .22)): spar(v, a, b, r, M @ back)

def guns(v):
    """Out of its left side: a howitzer with a long jacket, a slimmer gun beside it, and ahead of them a gun of many barrels in its port."""
    v.on('CHASIS02')
    def frame(c): c.lay(c.all, MOSS * 1.1); joint(c, c.edge - .3, .5, .1)
    def port(c): c.lay(c.all, rgb(16, 17, 18)); c.bare = c.all
    lie = turned(('x', -38))
    for x, long in ((-5.1, 8.4), (19, 7.4)): v.box((-long / 2, long / 2), (-1, .5), (-1.9, 1.9), frame, at=[put((x, 5.35, -4.55), lie)], w=.2, top=0); v.box((-long / 2 + .5, long / 2 - .5), (.3, .56), (-1.45, 1.45), port, at=[put((x, 5.35, -4.55), lie)], w=.03)
    for k in range(6): a = k * np.pi / 3; v.round([(0, .17), (3.6, .17), (3.6, 0)], along((19 + .42 * np.cos(a), 5, -4.6 + .42 * np.sin(a)), (19 + .42 * np.cos(a), 8.6, -4.9 + .42 * np.sin(a))), GUN * .8, 6, w=0, fine=.6)
    v.round([(0, .75), (.9, .75), (.9, .5), (2.4, .62), (2.6, .62), (2.6, 0)], along((19, 5, -4.6), (19, 8.6, -4.9)), DUSK * 1.2, 12, w=.04)
    v.on('BARREL01')
    def steel(c): c.lay(c.all, GUN); streaks(c, c.a, c.b * 3, .12); joint(c, c.a - 4.4, .5, .1); joint(c, c.a - 7.6, .4, .1)
    v.gun((-6.9, 4.3, -4.9), (-6.9, 20.28, -4.9), [(0, 1.15), (.2, 1.15), (.215, .8), (.56, .76), (.58, .62), (1, .6)], steel, bore=.55)
    v.round([(0, .5), (6.4, .46), (6.4, 0)], along((-6.9, 5, -3.7), (-6.9, 12, -3.7)), GUN * .8, 8, w=.05)          # the cylinder that takes up its kick
    v.gun((-3.48, 4.3, -4.9), (-3.48, 15.47, -4.9), [(0, .8), (.25, .8), (.27, .46), (.86, .36), (.87, .52), (1, .5)], lambda c: (c.lay(c.all, GUN * .72), joint(c, c.a - 3.4, .4, .1)), bore=.6)
    v.on('HOUSECOLOR01')
    def jacket(c): army(c); joint(c, c.a - 2.6, .5, .12); up = c.c / np.hypot(c.b, c.c).clip(.1); c.lay(band(3.2, 5.6, c.a) * band(.3, .74, (c.a - 3.2) / 1.2 % 1, .08) * band(-.45, .9, up, .06), CHAR); c.lay(step(6.95, 7.1, c.a), CHAR)
    v.round([(0, 0), (0, 1.15), (2.5, 1.2), (2.7, 1.05), (5.9, 1.05), (6.1, 1.25), (7.15, 1.15), (7.2, .62), (6.6, .6)], along((-6.9, 13.05, -4.9), (-6.9, 20.28, -4.9)), jacket, 16, w=.08)
