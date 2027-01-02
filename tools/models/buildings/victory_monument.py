# The monument of victory on the GLA's maps: a dark old column of stone on three round steps, and on it a golden arm that holds a rifle up over everything around, upside down, so that its bent magazine stands against the sky. `fallen` is the same brought down, as the game throws it: the column lies ahead of its steps, broken in two, and the golden arm, its hand open, and the rifle lie beyond it, dirty and apart.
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
    n = cloud(c.L, .55, 5, 3); c.lay(c.all, GOLD * .88, .34); c.col = c.col * (.86 + .3 * n)[:, None]; c.lay(.5 * step(.54, .72, cloud(c.L, .9, 8, 3)), DEEP_GOLD); c.lay(.34 * step(.6, .74, cloud(c.L * V(1, 1, .3), .5, 11, 2)), rgb(120, 104, 52)); c.lies -= .6
def fouled(c):
    """The same after the fall: dull and brown, earth in all that is hollow, soot, pale scratches"""
    gold(c); c.col = c.col * V(.60, .58, .56); c.rough[:] = .7; c.lay(.75 * step(.44, .62, cloud(c.L, .42, 15, 3)), rgb(92, 72, 46)); c.lay(.7 * step(.56, .68, cloud(c.L, .3, 27, 3)), SOOT * 1.3); c.lay(.5 * step(.1, .04, np.abs((c.a * .8 + c.b * .5 + c.c + .8 * cloud(c.L, .5, 3, 2)) % 3.1 - 1.5)) * step(.5, .6, cloud(c.L, .6, 33, 2)), GOLD)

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
crease = lambda h, a: 2.1 * h + 1.9 * np.sin(a + .7) + 1.2 * np.sin(.8 * h)                # where its folds run: aslant round it, no two alike
def arm(b, M, paint=gold, open_=False):
    """A forearm in a sleeve with folds, its cuff slipped back, a bare wrist, and a fist round the rifle: four fingers over it, the thumb behind. open_: it has lost the rifle, its fingers are spread, and it ends where it has broken"""
    low = TOP - 58.6; cuff = -5.3; z = np.r_[low, np.linspace(low + .8, cuff, 11), cuff + .05, cuff + .5, -4.1, -3.2, -2.2, -1.5]; t = np.clip((z - low) / (cuff - low), 0, 1); wide = np.interp(z, (low, low + 2, low + 5.5, cuff, cuff + .06, -4.1, -3.2, -2.2, -1.5), (2.75, 2.5, 2.05, 1.72, 1.16, 1.08, 1.3, 1.75, 1.8)); thick = np.interp(z, (low, low + 2, low + 5.5, cuff, cuff + .06, -4.1, -3.2, -2.2, -1.5), (2.5, 2.4, 1.9, 1.5, 1., .92, .98, 1.1, 1.1)); cloth_ = (z > low + .4) & (z <= cuff); rows = []
    for i, (h, w, d, q) in enumerate(zip(z, wide, thick, t)):
        a = np.radians(np.arange(14) * 360 / 14); fold = 1 + cloth_[i] * (.085 * np.sin(crease(h, a)) + .04 * np.sin(3 * a + 1.3 * h)); rows.append(np.c_[np.cos(a) * d * fold - .3 * (1 - q) ** 2, np.sin(a) * w * fold - .5 * (1 - q) ** 1.5 + .55 * np.sin(np.pi * q), np.full(14, h)])
    if open_: g = np.random.default_rng(4); rows[0][:, 2] += g.uniform(-.9, 1.6, 14)
    def sleeve(c): paint(c); h = c.c; f = np.sin(crease(h, np.arctan2(c.b / 2.2, c.a / 2))); c.col = c.col * (1 - .3 * step(-.3, -1, f) * (h < cuff) * step(.3, .6, cloud(c.L, .5, 19, 2)))[:, None]; c.lay(.55 * np.exp(-((h - cuff - .3) / .28) ** 2), DEEP_GOLD * .6)
    b.add(soft(np.array(rows), True), sleeve, M, fine=1.5); open_ and b.add([face(rows[0][::-1], V(0, 0, -1.))], rgb(58, 44, 30), M)
    b.add(solid([[(x, y, h) for x, y in ((-1.3, -1.8 * k), (1.15, -1.8 * k), (1.15, 1.8 * k), (-1.3, 1.8 * k))] for h, k in ((-2.3, .8), (-1.2, 1.), (.5 - open_, 1.), (1. - open_, .92))], .45), paint, M, fine=1.3)
    for i, y in enumerate((-1.5, -.5, .5, 1.45)):
        path = [(-.9, y, -1.2 + .1 * i), (1., y, -1.4), (1.72, y, -.6), (1.72, y, .55), (1.1, y, 1.35), (.1, y, 1.6)] if not open_ else [(.2, y, -.6), (.3, y * 1.15, .9), (.5, y * 1.45, 2.3), (.9, y * 1.7, 3.5 - .3 * abs(i - 1.4)), (1.5, y * 1.85, 4.3 - .5 * abs(i - 1.4))]; b.tube(path, [.46, .55, .56, .55, .5, .4][:len(path)], paint, 7, at=M, fine=1.1)
    b.tube([(-1.1, 1.3, -1.5), (-1.7, 1., -.3), (-1.6, .2, .8), (-.9, -.5, 1.35)] if not open_ else [(-.2, -1.5, -1.6), (.1, -2.5, -.6), (.5, -3.2, .5), (.9, -3.5, 1.5)], [.55, .58, .54, .42], paint, 7, at=M, fine=1.)
def rifle(b, M, paint=gold):
    """From the butt, at -Y, to the muzzle: 35 long, slender. Its sights look along Z, its magazine hangs to -Z"""
    side = lambda outline, half: b.add(solid([[(x, y, z) for y, z in outline] for x in (-half, half)], .16), paint, M, fine=1.4)
    side([(-16.4, -2.7), (-16.5, .75), (-10.2, .95), (-6., .95), (-6., -.35), (-9.8, -.75)], .62); side([(-6.2, -.8), (-6.2, 1.), (4.9, 1.), (4.9, -.8)], .78); side([(4.7, -.66), (4.7, .86), (10.6, .72), (10.6, -.42)], .66)
    side([(-4.4, -.7), (-2.6, -.7), (-3.5, -3.9), (-5.1, -3.6)], .46); side([(1.9, -.7), (4.1, -.7), (4.7, -3.2), (6.1, -5.6), (4.4, -6.5), (2.7, -3.7)], .5)
    b.round([(0, .42), (6.6, .38), (6.6, .58), (8.2, .58), (8.2, .3)], M @ put((0, 10.4, .32), about('z', 90)), paint, 9, w=.08, fine=1.3); side([(14.6, .6), (14.9, 1.9), (15.4, 1.9), (15.7, .6)], .2); side([(-4.8, .9), (-4.2, 1.6), (-3.2, 1.6), (-2.9, .9)], .26); side([(3.3, .9), (3.6, 1.35), (8.2, 1.2), (8.6, .7)], .38); b.tube([(0, 10.2, .05), (0, 14., .08)], .2, paint, 5, at=M)
ALOFT = about('x', 15.5) @ about('y', 180)                               # how it is held: the muzzle higher, all of it upside down

def make(state='whole'):
    down = state == 'fallen'; b = Building(old_stone(), 'ruin' if down else 'whole', pages=1); b.look |= dict(rim=.1, side=.9)
    if down: b.look |= dict(bright=.84); b.soot = [(20, 2, 8, 9), (37, -3, 6, 7), (4, -6, 4, 6)]
    if not down:
        steps(b); column(b); M = put((0, 0, 58.6)); arm(b, M); rifle(b, M @ put(turn=ALOFT) @ put((0, 0, -.1)))
        b.casts(ring(9.7, 10), (-1, 3)); b.casts(ring(7.8, 10), (3, 5)); b.casts(ring(4.5, 10), (5, TOP - .6)); b.casts(ring(1.1, 6), (TOP - .6, 57)); b.cast += [solid([[tuple(V(0, 0, 58.6) + ALOFT @ V(x, y, z)) for y, z in q] for x in (-.35, .35)], 0) for q in (((-16, -2.3), (-16, .4), (-6, .6), (18, .6), (18, 0), (-6, -.3)), ((2.2, .2), (3.9, .2), (5.6, -5.5), (4.5, -6.1)))]; return b
    lie = lambda x, z, tip=90., roll=0., side=0., y=0.: put((x, y, z), about('z', side) @ about('y', tip) @ about('z', roll))
    STEPS, FIRST, SECOND = put((8, 0, 1.6), turned(('y', 7))), lie(5.5, 6.9, 95, 20), lie(7.2, 4.9, 92, 75, -7, 1.); b.on('body', lean=STEPS); steps(b)
    b.on('body', lean=FIRST); column(b, (6.8, 24.6), False, 5); b.on('body', lean=SECOND); column(b, (27., 39.6), True, 8); b.on('body')
    arm(b, put((67.6, -1.4, 1.5), np.stack([V(0, 0, 1.), unit(V(-.22, 1., 0)), unit(V(1., .22, 0))], 1) @ about('y', -4)), fouled, True); rifle(b, put((69.4, 5.8, .95), turned(('y', 82), ('z', 62), ('x', 1))), fouled)          # the arm lies on the back of its hand, the rifle across beyond its fingers
    b.heap((33, 1, -.3), (7, 7), 2., old_stone(STEP * .9), 4)
    b.chunks((33, 0, .2), (8, 9), 22, (1.2, 3.4), old_stone(), high=1.6, seed=3); b.chunks((52, 0, 0), (9, 8), 14, (.8, 2.4), old_stone(), high=.3, seed=6); b.litter((40, 0, .05), (30, 12), 34, (.7, 1.8), (STONE_ * .9, STEP, STONE_ * 1.2), seed=4, flat=14)
    for M, r, lo, hi in ((FIRST, 4., 8., 23.5), (SECOND, 4., 28., 38.5), (STEPS, 9., -1, 2.6)): b.cast.append(solid([np.c_[np.array(ring(r, 8, 22.5)), np.full(8, z)] @ M[:3, :3].T + M[:3, 3] for z in (lo, hi)], 0))
    return b
