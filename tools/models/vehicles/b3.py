# The B-3, the air force general's bomber: one broad flying wing without a tail, its rear edge a saw, a high hump with the cockpit between two engines.
from vehicles.bombers_parts import *

REPLACES, DAMAGED = 'avb3bmbr', 'avb3bmbr_d'
SLATE, COOL, DEEP = rgb(33, 44, 54), rgb(39, 52, 63), rgb(28, 38, 46); STEEL_BLUE, TAN, BROWN, MARK, RED, SCOOP = rgb(120, 139, 160), rgb(130, 122, 118), rgb(58, 52, 49), rgb(196, 200, 196), rgb(188, 74, 92), rgb(134, 144, 152)
NOSE, TIP = (32.2, 0), (-22.6, 54.8)                                     # the leading edge, one straight line
REAR = [(0, -30.4), (7.6, -22.4), (13.9, -28.4), (27.2, -15.3), (45, -33), (54.8, -23.2)]          # (y, x): the saw
lead = lambda y: NOSE[0] + (TIP[0] - NOSE[0]) * np.asarray(y) / TIP[1]
trail = lambda y: np.interp(y, *zip(*REAR))
ROWS = (0, .8, 1.6, 2.4, 3.2, 4, 4.9, 5.9, 7.6, 10.6, 13.9, 18, 22.5, 27.2, 33, 39, 45, 50, 54.8); ALONG = (0, .05, .11, .18, .26, .34, .43, .52, .61, .69, .76, .82, .87, .91, .945, .97, .987, .997, 1)
HUMP = [(-31, 0, 2), (-24, 2.1, 3.6), (-13, 5.4, 5.4), (-3, 6.2, 6), (8, 6.45, 6.2), (18, 6.4, 5.9), (22, 5.4, 5), (27, 2.7, 3.4), (30, .6, 2.2), (33, 0, 1)]          # (x, height, half its width)
KEEL = [(-31, 0), (-24, .5), (-11, 3), (4, 4), (19, 3.9), (25, 2.2), (30, .5), (33, 0)]

def over(x, y, u):
    wing = naca(u) * np.minimum(1.35, .07 * (lead(y) - trail(y))) * (1 - .4 * y / 55); q = between(HUMP, x.ravel()).reshape(*x.shape, 2); hump = np.maximum(q[..., 0], 0) * np.exp(-(np.abs(y) / (q[..., 1] * .84)) ** 2.9); return (wing ** 3 + hump ** 3) ** (1 / 3)
def under(x, y, u):
    return -(naca(u) * np.minimum(.9, .05 * (lead(y) - trail(y))) + np.maximum(between(KEEL, x.ravel())[:, 0].reshape(x.shape), 0) / (1 + (np.abs(y) / 8.4) ** 7))

# Where it is hit: on both wings, the back, the nose and the engines, large and drawn out unlike ways
HITS = [((3.5, -22, 1), 3.3, dict(turn=70, long=1.7)), ((-8, 24.5, .6), 3.2, dict(turn=-62, long=1.9)), ((-10.5, 42.5, 0), 2.5, dict(turn=-35, long=1.8, keep=1)), ((-16, -40, 0), 2.4, dict(turn=35)), ((13.5, 14.5, 2), 2.4, dict(turn=-20, long=1.9)), ((1.5, 8.8, 3.7), 3, dict(turn=14, long=1.9)), ((-3, -1.5, 6), 2.5, dict(turn=8, long=2.3)), ((-15, 3.5, 4), 2.2, dict(turn=-25, long=2)), ((23.5, -4.6, 3), 2., dict(turn=50, long=1.6)), ((-7, -9.5, 3), 2.3, dict(turn=12, long=2.2)), ((9, -31.5, .5), 1.9, dict(turn=40, long=1.7, keep=1))]

def make(hurt=False, wreck=False):
    """wreck: it is done and falls: the right wing is broken off, the left one folds up."""
    main = coat(SLATE, COOL, DEEP, size=.05); v = Flown(main, under=.4); left = right = dict(trail=trail, warp=None, rows=ROWS)
    if hurt:
        v.look['bright'] = .8; v.lips = rgb(176, 156, 130); v.grime = .2; v.smoked = .12; v.hits = HITS; v.blazes = [((3.4, 8.9, 3.4), 2.7, (-1, .06, -.05), 24), ((-10, -36.5, .6), 2.2, (-1, .1, 0), 13), ((5.6, -21.5, 1), 1.7, (-1, 0, 0), 15)]
        fold = lambda at, way, droop, twist=0.: lambda P: bend(P, V(*at), unit(V(*way)), unit(V(-way[1], way[0])), droop, twist)
        torn = [(0, -30.4), (7.6, -22.4), (13.9, -28.4), (27.2, -15.3), (29.4, -17.5), (31, -12.6), (33, -8.8), (34.6, -13.4), (37.4, -15.2), (38.6, -21.6), (41.6, -24.4), (43.2, -31.2), (45, -33), (54.8, -23.2)]; rows = sorted({*ROWS, *(y for y, _ in torn)})
        left = dict(trail=trail, warp=fold((-8, 41.5), (1, .25), -13, 4), rows=ROWS); right = dict(trail=lambda y: np.interp(y, *zip(*torn)), warp=None, rows=rows)
    if wreck:
        v.blazes = [((-4, -15, 2), 5, (-1, .5, 0), 26), ((6, 7, 4), 3.6, (-1, .2, 0), 30), ((-9, -33, .5), 4, (-1, .3, 0), 15), ((-4, 33, .5), 2.4, (-1, 0, 0), 15)]; v.hits = HITS + [((-4, -14, 1.6), 3.4, dict(turn=-30, long=1.9)), ((-10, -31, .5), 2.6, dict(turn=60))]
        snap = lambda P: np.c_[P[:, 0], np.minimum(P[:, 1], 35.2 + 1.9 * np.sin(P[:, 0] * 1.7) + .8 * np.sin(P[:, 0] * 4.1 + 1)), P[:, 2] - .12 * np.maximum(P[:, 1] - 20, 0)]
        ragged = lambda P: np.c_[P[:, 0], np.minimum(P[:, 1], 46 + 1.6 * np.sin(P[:, 0] * 1.5 + 2) + .7 * np.sin(P[:, 0] * 4.4)), P[:, 2]]; left = dict(trail=trail, warp=lambda P: fold((0, 31), (1, .3), -24, 5)(ragged(P)), rows=[y for y in ROWS if y < 46] + [47, 48.6]); right = dict(trail=right['trail'], warp=snap, rows=[y for y in rows if y < 36] + [36.2, 38])

    def plan(c):                                                         # what is painted on the upper side
        main(c); c.y = y = np.abs(c.y); ahead, long = way(c, NOSE, TIP); hump = between(HUMP, c.x)[:, 1]; on = step(.2, .5, y / hump - .55); wing = step(11.5, 13.5, y)
        # Plates: on the wing they follow the leading edge, on the hump they go round it; rain has drawn over both
        sheeted(c, ahead - 1.95, long, (9.2, 11.4), 1, .06, .22, on); streaks(c, -c.x, y, .13, on=on); streaks(c, -c.x, y * 1.6, .1, .05, seed=9, on=1 - on); ridge(c, y, hump * .62, (1 - on) * step(29, 26, c.x))
        for x in (14.4, 3.2, -13): joint(c, c.x - x, .5, .16, step(6.6, 6.3, y) * (c.x < 20))
        joint(c, y - 3.7, .4, .13, band(-13, 3.2, c.x, .05))
        # Before each engine a pale ramp leads up into its mouth; behind it hot gas goes over the rear edge: brown grey, lighter to the edge
        q = np.hypot((c.x - 8.8) / 4.6, (y - 8.7) / 3.5); c.lay(.6 * step(1.05, .5, q) * (c.x > 7), SCOOP * .62); joint(c, np.where(c.x > 8, (q - 1) * 3.6, 9), .35, .16)
        hot = step(-16.5, -18.5, c.x) * step(.3, -.3, np.abs(y - 8.2) - 3.5); c.lay(.94 * hot, mix(rgb(26, 24, 24), rgb(112, 102, 94), step(-18.6, -25, c.x + 2.4 * (cloud(c.P * V(.4, 2, 1), 1, 7, 2) - .5)))); joint(c, np.where(c.x < -16.5, np.abs(y - 8.2) - 3.7, 9), .6, .17)
        # The leading edge, a pale strip of plates, and behind it a dark joint
        pale = mix(STEEL_BLUE * 1.1, STEEL_BLUE * .55, step(.5, 1.95, ahead)); c.lay(step(1.95, 1.8, ahead), pale); c.lay(step(1.95, 1.8, ahead) * step(54.1, 54.2, long), ARMY, team=True)
        c.col = c.col * (1 - .5 * np.exp(-((ahead - 2) / .16) ** 2))[:, None]
        for s in (8.5, 19.9, 31.3, 42.7, 54.1, 65.5, 75.5): c.col = c.col * (1 - .55 * step(2, 1.85, ahead) * np.exp(-((long - s) / .17) ** 2))[:, None]
        # The flaps: brown where they go under the wing, tan behind
        for (ya, xa), (yb, xb), m, n in ((REAR[3], REAR[4], 1.6, 1.8), (REAR[2], REAR[3], 1.3, 1.6)):
            a, b = V(xa, ya), V(xb, yb); d = unit(b - a); a, b = a + d * m, b - d * n
            if V(-d[1], d[0])[0] < 0: a, b = b, a
            strip(c, a, b, .25, 5.1, BROWN, deep=.6); strip(c, a, b, .5, 2.2, mix(np.broadcast_to(TAN, c.col.shape), TAN * .8, cloud(c.P, .3, 3, 2)), deep=.5); side, al = way(c, a, b)
            joint(c, np.where((side > .3) & (side < 2.3), al - np.linalg.norm(b - a) * .5, 9), .5)
        # Marks: where fuel goes in, where nobody may step, slits for air
        dashed(c, c.x, y, (6.4, -3.2), (12.2, 3.2), MARK); dashed(c, *(way(c, (-15.6, 18.9), (-11, 23.5))[k] for k in (1, 0)), (0, -5), (6.5, 0), MARK)
        d = np.maximum(np.abs(c.x - 1 - .4 * (y - 19.5)) - 1.9, np.abs(y - 19.5) - .9); c.lay(step(.25, .1, d), MARK * .5); c.lay(step(-.1, -.25, d), rgb(12, 13, 14)); c.lay(step(-.1, -.25, d) * band(.3, .7, (c.x - .4 * y) / .95 % 1, .14), MARK * .3)
        window(c)
    def belly(c): main(c); c.col *= 1.25; streaks(c, -c.x, c.y, .12); plates(c, [np.abs(c.y) - 3.4, c.x + 12, c.x - 14, np.where(np.abs(c.x - 1) < 13, c.y, 9)], .35, .14)
    v.on('CHASSIS'); halves = ((left, None), (right, FLIP)) if hurt else ((left, [np.eye(4), FLIP]),)
    for q, at in halves: v.add([skin_over(q['rows'], lead, q['trail'], over, ALONG, 1, q['warp'])], plan, at); v.add([skin_over(q['rows'], lead, q['trail'], under, ALONG if wreck else ALONG[::3], -1, q['warp'])], belly, at)
    if wreck:                                                            # where the wing is gone: its dark inside with the ends of its beams
        ends = [skin_over(right['rows'], lead, right['trail'], f, ALONG, s, right['warp']).at.reshape(len(right['rows']), -1, 3)[-1] for f, s in ((over, 1), (under, -1))]
        v.add([grid(np.array(ends), np.broadcast_to(V(0, 1., 0), (2, len(ALONG), 3)))], lambda c: c.lay(c.all, CHAR * 1.6), FLIP); spars(v, [((x, 32.5, -1.5), (x - .8, 33 + q, -2), .3) for x, q in ((-13, 4.2), (-10, 5.2), (-6.4, 3.8), (-3.4, 4.9))])

    # The engines: two long humps that begin with a round pale scoop, and a slot behind
    def pod(c):
        main(c); y = np.abs(c.y); streaks(c, -c.x, y * 1.6, .1, .05, seed=9); ridge(c, y - 8.7, 2.6, much=.45); joint(c, c.x + 3.4, .5, .16); joint(c, c.x - 6.4, .3, .12)
        for x, yy, r, f in ((-13.6, 8.7, 1, -1), (4, 8.7, 1, 1)): c.y = y; triangle(c, x, yy, r, RED, f)
        d = np.maximum(np.abs(c.x - .2) - 1.6, np.abs(y - 11.2) - .45); c.lay(step(.2, .08, d), MARK * .6); c.lay(step(-.05, -.15, d), rgb(14, 15, 16)); q = c.x + .5 * (c.z - 1.1); c.lay(.8 * step(5.8, 8.6, q), SCOOP * .9); joint(c, q - 6, .5, .14)
    keys = [(-18.6, 3.3, .55), (-15, 3.9, 1.3), (-9, 4.4, 2.1), (-2, 4.6, 2.75), (3.5, 4.35, 2.85), (7, 3.75, 2.6), (9, 3.2, 2.2)]; x = np.r_[np.linspace(-18.6, 5, 9), 7, 8.3, 9]; q = between(keys, x); cols = 22; rings = []
    for X, (w, u) in zip(x, q): o = oval(w, u, 1.1, 2, 2, cols) + V(8.7, 1.1); rings.append(np.c_[X - (X > 6) * .5 * (o[:, 1] - 1.1), o])          # its mouth leans back
    rim, hole = mouth(rings[-1], .42, 4); v.add(loft(rings, ends=(True, False)), pod, both=True); v.add(rim, lambda c: (c.lay(c.all, SCOOP * 1.25), setattr(c, 'bare', c.all)), both=True); v.add(hole, hollow((9.4, 8.7, 2), deep=1.5, colour=SCOOP * .3), both=True)
    v.add([face(np.array([(-18.64, 8.7 + a, z) for a, z in ((-2.9, .9), (2.9, .9), (2.6, 1.5), (-2.6, 1.5))]), V(-1., 0, 0))], rgb(12, 11, 11), both=True)
    if hurt and not wreck: spars(v, [((-9.4, 33.2, 0), (-16.6, 32.4, -.2), .24), ((-10.4, 37.4, 0), (-20, 37, -.5), .24)])
    return v

def spars(v, sticks):
    """Beams that stand out of its torn right wing."""
    for a, b, r in sticks: spar(v, a, b, r, FLIP, STEEL_BLUE * .7)

PANES = ([(27.1, .22), (23.5, .22), (22.9, 2.35), (25, 2.75)], [(24.5, 3.05), (22.5, 2.65), (20.1, 3.75), (21.3, 4.6)])          # two on each side, by their corners from above

def window(c):
    """Four small panes round the front of the hump, in dark frames."""
    y = np.abs(c.y); glass = np.zeros(len(c.x))
    for pane_ in PANES:
        o = np.array(pane_); m = o.mean(0); o = m + (o - m) * .68; d = np.full(len(y), -9.)
        for a, b in zip(o, np.roll(o, -1, 0)): n = V(b[1] - a[1], a[0] - b[0]); n = unit(n * np.sign(n @ (a - m))); d = np.maximum(d, np.c_[c.x, y] @ n - a @ n)
        glass = np.maximum(glass, step(.06, -.06, d)); c.col = c.col * (1 - .62 * np.exp(-((d - .15) / .17) ** 2))[:, None]
    c.lay(glass, mix(rgb(76, 82, 102), rgb(172, 176, 194), step(21, 27, c.x - .5 * y + 1.5 * (cloud(c.P, .5, 12, 2) - .5)))); c.rough = np.where(glass > .5, .35, c.rough); c.bare = np.maximum(c.bare, glass)
