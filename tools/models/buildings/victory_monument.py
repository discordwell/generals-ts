# The monument of victory on the GLA's maps: a dark old column of stone on three round steps, and on it a golden arm that holds a rifle up, level, over everything around. `fallen` is the same brought down, as the game throws it: the column lies ahead of its steps, broken in two, and the golden arm and the rifle lie beyond it.
# Arm, rifle and column are our own drawing. The rifle is none that exists: a stock, a body, a bent magazine and a long barrel, thick enough to be read from where one plays.
from buildings.gla_parts import *

REPLACES = {'whole': ['pmglavictory'], 'fallen': ['pmglavictory_r']}
STONE_, STEP, GOLD, DEEP_GOLD = rgb(166, 152, 116), rgb(120, 96, 64), rgb(236, 184, 74), rgb(142, 92, 32)
ring = lambda r, n, a=0.: [(r * math.cos(t), r * math.sin(t)) for t in np.radians(np.arange(n) * 360 / n + a)]
TOP = 41.6                                                               # where the stone ends and the gold begins

def old_stone(base=STONE_, runs=.6):
    """Stone that has stood in sand and rain for long: a grain, pits, black runs from above, rust-brown fields, its foot dark"""
    def paint(c): h, grain = c.c, cloud(c.L, 1.3, 7, 3); c.lay(c.all, base, .92); c.col = c.col * (.78 + .44 * grain)[:, None]; blotch(c, 1.16, .76, .16, 4); run = cloud(np.c_[c.a * 1.1, c.b * 1.1, h * .05], 1., 9, 3); c.lay(runs * step(.52, .7, run) * (np.abs(c.LN[:, 2]) < .7), rgb(58, 52, 42)); c.lay(.5 * step(.58, .74, cloud(c.L, .2, 21, 3)), rgb(112, 78, 46)); c.lay(.4 * step(.66, .74, cloud(c.L, .9, 17, 2)), rgb(44, 40, 34)); c.lies -= .35
    return paint
def shaft(c):
    """The drum joints of the column, a band of carved leaves below its head, chipped here and there"""
    old_stone()(c); h, a = c.c, np.arctan2(c.b, c.a); side = np.abs(c.LN[:, 2]) < .7
    for z in (13.4, 20.8, 27.9): c.col = c.col * (1 - .5 * side * np.exp(-((h - z - .25 * np.sin(a * 2 + z)) / .2) ** 2))[:, None]
    u = (a / (2 * np.pi) * 12) % 1 - .5; leaf = np.abs(u) * 2 - np.sqrt(np.clip(1 - ((h - 31.4) / 2.4) ** 2, 0, 1)) * .82; c.lay(.55 * side * band(-.16, .06, leaf, .06) * band(28.9, 33.9, h, .1), rgb(50, 44, 36)); c.lay(.25 * side * step(-.16, -.3, leaf) * band(29, 33.8, h, .1), rgb(190, 176, 142)); [c.lay(.6 * side * band(z - .22, z + .22, h, .06), rgb(50, 44, 36)) for z in (28.5, 34.3)]
def gold(c):
    """Old gold: bright where hands and wind rub it, dark brown in its folds; it takes light from all sides, and neither sand nor snow stays on it for long"""
    n = cloud(c.L, .55, 5, 3); c.lay(c.all, GOLD, .34); c.col = c.col * (.86 + .3 * n)[:, None]; c.lay(.5 * step(.54, .72, cloud(c.L, .9, 8, 3)), DEEP_GOLD); c.lay(.34 * step(.6, .74, cloud(c.L * V(1, 1, .3), .5, 11, 2)), rgb(120, 104, 52)); c.lies -= .6

def steps(b):
    for r, z0, z1 in ((10.4, -2, 3.2), (8.5, 3, 5.3), (6.9, 5.1, 7.)): b.stack(ring(r, 20), [(z0, 0), (z1, .25)], lambda c: (old_stone(STEP, .4)(c), joints(c, (360 / 9, np.degrees(np.arctan2(c.b, c.a)), 0), dark=.3, wide=1.)), w=.35, fine=1.1)
def column(b, part=(6.8, 39.6), head=True, seed=None):
    g = np.random.default_rng(seed or 1); n = 18
    def torn_end(z, up): return [(*(V(*p)), z + up * g.uniform(0, 2.6)) for p in ring(5.15 if z < 20 else 4.95, n)]
    lo, hi = part; rows = [[(x, y, lo) for x, y in ring(5.9 if lo < 8 else 5.1, n)], *([[(x, y, lo + 1.2) for x, y in ring(5.9, n)], [(x, y, lo + 1.7) for x, y in ring(5.25, n)]] if lo < 8 else []), [(x, y, hi) for x, y in ring(4.95, n)]]
    if seed: rows = [torn_end(lo, -1) if lo > 8 else rows[0], *rows[1:-1], torn_end(hi, 1) if hi < 38 else rows[-1]]
    b.add(solid(rows, .15), shaft, fine=1.2)
    if head: b.stack(ring(6.1, n), [(38.1, 1.1), (39., 0), (40.3, 0), (40.5, .5)], old_stone(), w=.25); b.stack(ring(4.9, 4, 45), [(40.4, 0), (TOP, .5)], old_stone(), w=.3)

# ---------------------------------------------------------------- the gold: its own frame, 0 is the middle of the hand, Y runs along the rifle to its muzzle, Z up
def arm(b, M):
    """A forearm in a rolled sleeve, a fist round the rifle: four fingers over its front, the thumb behind"""
    low = TOP - 58.6; rows = [(low, 2.7, 2.7), (low + 1.2, 2.9, 2.8), (low + 1.6, 2.35, 2.2), (low + 5, 2.1, 1.95), (low + 9.5, 1.75, 1.6), (low + 9.9, 2.15, 1.95), (low + 11.2, 2.05, 1.85), (low + 11.5, 1.5, 1.3), (-2.9, 1.35, 1.1), (-1.9, 1.75, 1.3)]
    b.add(soft(np.array([[(x * f, y * w, z) for x, y in ring(1., 12)] for z, w, f in rows]), True), gold, M, fine=1.3)
    b.add(solid([[(x, y, z) for x, y in ((-1.75, -1.9 * k), (1.55, -1.9 * k), (1.55, 1.9 * k), (-1.75, 1.9 * k))] for z, k in ((-2.4, .8), (-1.2, 1.), (.7, 1.), (1.3, .9))], .5), gold, M, fine=1.3)
    for i, y in enumerate((-1.62, -.55, .52, 1.55)): b.tube([(-1.2, y, -1.4 + .1 * i), (1.3, y, -1.5), (2.1, y, -.6), (2.1, y, .6), (1.3, y, 1.5), (.1, y, 1.75)], [.5, .6, .62, .62, .58, .48], gold, 7, at=M, fine=1.)
    b.tube([(-1.5, 1.5, -1.5), (-2.05, 1.1, -.3), (-1.9, .2, .8), (-1.1, -.6, 1.5)], [.62, .66, .6, .5], gold, 7, at=M, fine=1.)
def rifle(b, M):
    """From the butt, at -Y, to the muzzle: 35 long"""
    side = lambda outline, half: b.add(solid([[(x, y, z) for y, z in outline] for x in (-half, half)], .22), gold, M, fine=1.3)
    side([(-15.8, -2.9), (-15.9, 1.1), (-9.6, 1.25), (-5.9, 1.2), (-5.9, -.7), (-9.4, -1.0)], .85); side([(-6.2, -1.05), (-6.2, 1.35), (4.6, 1.35), (4.6, -1.05)], 1.05); side([(4.3, -.85), (4.3, 1.1), (9.9, .95), (9.9, -.65)], .9)
    side([(-5.1, -1), (-3.1, -1), (-3.9, -4.3), (-5.5, -4.1)], .62); side([(2.5, -1.), (4.8, -1.), (5.5, -3.4), (7.1, -5.6), (5.3, -6.9), (3.5, -4.3)], .68)
    b.round([(0, .52), (7.2, .47), (7.2, .72), (8.9, .72), (8.9, .4)], M @ put((0, 9.7, .45), about('z', 90)), gold, 9, w=.1, fine=1.3); side([(13.6, .8), (13.9, 2.1), (14.5, 2.1), (14.8, .8)], .26); side([(-4.8, 1.3), (-4.2, 2.1), (-3.2, 2.1), (-2.9, 1.3)], .34); side([(3.1, 1.3), (3.4, 1.85), (7.8, 1.7), (8.2, 1.)], .5)

def make(state='whole'):
    down = state == 'fallen'; b = Building(old_stone(), 'ruin' if down else 'whole', pages=1); b.look |= dict(rim=.1, side=.9)
    if down: b.look |= dict(bright=.84); b.soot = [(20, 2, 8, 9), (37, -3, 6, 7), (4, -6, 4, 6)]
    if not down:
        steps(b); column(b); M = put((0, 0, 58.6)); arm(b, M); rifle(b, M @ put(turn=about('x', 9)) @ put((0, .8, 0)))
        b.casts(ring(9.7, 10), (-1, 3)); b.casts(ring(7.8, 10), (3, 5)); b.casts(ring(4.5, 10), (5, TOP - .6)); b.casts(ring(1.1, 6), (TOP - .6, 57)); b.cast.append(solid([[(x, y, 58.7 + y * .158 + z) for y, z in ((-14.6, .7), (-14.6, -1.6), (-9, -.8), (17, .2), (17, .7))] for x in (-.45, .45)], 0)); return b
    lie = lambda x, z, tip=90., roll=0., side=0., y=0.: put((x, y, z), about('z', side) @ about('y', tip) @ about('z', roll))
    STEPS, FIRST, SECOND = put((8, 0, 1.6), turned(('y', 7))), lie(5.5, 6.9, 95, 20), lie(7.2, 4.9, 92, 75, -7, 1.); b.on('body', lean=STEPS); steps(b)
    b.on('body', lean=FIRST); column(b, (6.8, 24.6), False, 5); b.on('body', lean=SECOND); column(b, (27., 39.6), True, 8); b.on('body')
    M = put((66, 1.5, 2.1), turned(('x', 90), ('z', -96), ('y', 6))); arm(b, M); rifle(b, put((66.5, 4.6, 1.2), turned(('y', 90), ('z', 58), ('x', 3))))
    b.heap((33, 1, -.3), (7, 7), 2., old_stone(STEP * .9), 4)
    b.chunks((33, 0, .2), (8, 9), 22, (1.2, 3.4), old_stone(), high=1.6, seed=3); b.chunks((52, 0, 0), (9, 8), 14, (.8, 2.4), old_stone(), high=.3, seed=6); b.litter((40, 0, .05), (30, 12), 34, (.7, 1.8), (STONE_ * .9, STEP, STONE_ * 1.2), seed=4, flat=14)
    for M, r, lo, hi in ((FIRST, 4., 8., 23.5), (SECOND, 4., 28., 38.5), (STEPS, 9., -1, 2.6)): b.cast.append(solid([np.c_[np.array(ring(r, 8, 22.5)), np.full(8, z)] @ M[:3, :3].T + M[:3, 3] for z in (lo, hi)], 0))
    return b
