# The oil tank: two round tanks that touch, on one plate, a walk with a rail from lid to lid, a stair in the notch between them. It blows up: a red ring and plain signs of danger say so from afar.
from houses.works_parts import *

CREAMY, RED = rgb(228, 218, 204), rgb(158, 52, 36)
TWO = [(-17.4, 0), (17.4, 0)]
BURNS = {'whole': [], 'damaged': [(-20, -12, 30, 12), (22, 4, 35, 12), (30, -12, 14, 10), (-34, 6, 20, 9), (2, -16, 0, 9)], 'ruin': [(-18, -8, 32, 19), (18, 2, 34, 18), (26, -14, 16, 14), (-34, 0, 16, 13), (0, -16, 4, 13), (-10, 16, 10, 13)], 'rubble': [(-18, 0, 4, 20), (18, 0, 4, 20), (0, -18, 0, 13), (30, 14, 0, 12), (-32, -14, 0, 12)]}

def skin(high, seed=3):
    """Pale plates with two dark seams, and the red ring"""
    base = plates(CREAMY, 11.5, high, .7, seed, rgb(150, 92, 58), long=6)
    def paint(c): base(c); c.lay(.9 * band(high - 9.2, high - 6.4, c.s, .12), RED); [c.lay(.55 * band(z - .35, z + .35, c.s, .1), rgb(96, 84, 76)) for z in (11.5, 23)]; c.lay(.35 * step(7, 1, c.s + 3 * (cloud(c.P, .3, 5, 2) - .5)), rgb(104, 86, 70)); shines(c); c.glow = c.glow + (band(high - 9.2, high - 6.4, c.s, .12) * .42)[:, None] * RED
    return paint
NIGHT_ = V(.06, .093, .20)                                                # by night it is the palest thing on its slope, as the original's: so what blows up is found. Above 24 and on the lids only, or the ground before it would be lit
def shines(c, much=1.):
    c.glow = c.glow + (much * step(.0, .5, c.col.mean(1)) * (1 - step(.6, .9, c.col.max(1) - c.col.min(1))) * np.where(c.N[:, 2] > .6, 1., .62 * step(21, 25, c.z) * (.45 + .75 * step(-.6, .9, c.N @ unit(V(.4, -.7, .3))))))[:, None] * NIGHT_ * (.55 + .6 * c.col)
def danger(b, at, turn, size=3.4):
    """A yellow lozenge with a black edge and a red flame in it, nobody's real one"""
    def face_(c):
        u, v = c.b, c.c; d = np.abs(u) + np.abs(v); c.lay(c.all, DARK); c.lay(step(size - .45, size - .65, d), rgb(236, 190, 52)); y, w = v + size * .22, size * .27; drop = np.where(y < 0, np.hypot(u, y) - w, np.abs(u) - w * np.maximum(1 - (np.maximum(y, 0) / (size * .8)) ** .8, 0)); c.lay(step(.1, -.1, drop) * (y < size * .8), RED * 1.15); c.glow = c.glow + .42 * c.col
    b.add(solid([[(x, *p) for p in ((0, -size), (size, 0), (0, size), (-size, 0))] for x in (-.2, .25)], .1), face_, put(at, turned(('z', turn))), fine=1.6)
def torn_lid(r):
    return lid_paint(CREAMY * .62, r, .9, 5, 8, rgb(128, 82, 54))

def make(state):
    b = Works(masonry(STONE), state, 512, BURNS[state]); b.look |= dict(dusty=.35); hurt, ruin = b.hurt, b.ruin; slab = concrete(rgb(118, 112, 102), (10, 10)); coat = sheet_metal(rgb(92, 86, 78), .5)
    b.stack([(-40, -15), (-35, -20), (35, -20), (40, -15), (40, 15), (35, 20), (-35, 20), (-40, 15)], [(-3, 0), (.6, 0)], slab, w=.25)
    if b.down:                                                           # the blast has thrown the lids off; what stands is torn low and bent outwards
        for (x, y), s, left in zip(TWO, (4, 9), (.26, .2)): torn(b, x, y, .4, 17, 17.4, left, CREAMY, .9, s, 30, lid=False); rubble(b, (x + 3, y + 2, .8), (11, 10), 5, rgb(70, 62, 56), 8, s, rgb(66, 54, 46), .7)
        b.add(lathe([(0, 13), (1, 7), (.6, 0)], 16, 0), torn_lid(13), put((-6, 9, 9.5), turned(('x', -38), ('y', 26))) @ put((0, 0, 0), UP)); b.add(lathe([(0, 13), (1, 7), (.6, 0)], 16, 0), torn_lid(13), put((26, -9, 7.5), turned(('x', 30), ('y', 14))) @ put((0, 0, 0), UP))
        grate(b, (-14, -16), (17, -9), 5, 9, 3, high=2.6); bars(b, [((-38, -8, 1), (-26, -19, 2)), ((6, 16, 1), (20, 19, 3)), ((34, 8, 1), (39, 18, 2))], .9, coat); heaps(b, rgb(92, 82, 74), ((0, 15, .6), (6, 4), 2.6, 7), ((-36, 12, .5), (4, 5), 2, 6), ((38, -12, .5), (4, 5), 2.2, 6), earth=rgb(72, 58, 48)); return b
    z = .5; top = 34.5; dent = (0, 0) if not hurt else (1.6, 1.2) if not ruin else (2.6, 3.2); prof = lambda: None; lid_ = lid_paint(CREAMY * 1.12, 17.4, .5, 5, 8, rgb(140, 92, 62)); lids = lambda c: (lid_(c), shines(c))
    for (x, y), t, d in zip(TWO, (180, 0), dent): _tank(b, x, y, z, top - z, t, d, lids)
    if ruin: torn_hole(b)
    b.share(lathe([(-.4, 6), (1, 6), (1, 5.3), (.5, 5.1), (.5, 0)], 14, .15), lambda c: (coat(c), c.lay(step(5.2, 5, np.hypot(c.b, c.c)) * (c.LN[:, 0] > .5), rgb(74, 68, 62)), c.lay(step(1.4, 1.2, np.hypot(c.b, c.c)) * (c.LN[:, 0] > .5), rgb(120, 110, 98))), [put((x, y, top + 1 - .9 * d), UP) for (x, y), d in zip(TWO, dent)])
    # The walk from lid to lid, the stair in the notch, pipes and a valve behind
    if not ruin: grate(b, (-17, 0), (17.5, 0), 5, top + 1.3 - .5 * hurt, top + 1.3 - 1. * hurt, high=3)
    else: grate(b, (-16, -1), (3, -2), 5, top, top - 6, high=2.6)
    climb(b, (-5.4, -14.8, .6), (-5.4, -12.4, top + .6), 3); bars(b, [((-5.4, -13.4, h), (-5.4, -10, h)) for h in (10, 22)], 2.4, coat, .5)
    climb(b, (30.6, 12.9, .6), (30.6, 12.9, top + .4), 2.4)
    gla.plain_box(b, (-2, 11), (-16.6, -8), (0, 4.4), slab); pipe_ = around_tube(rgb(128, 112, 94)); b.tube([(4.5, -12, 4), (4.5, -12, 9.5), (4.5, -6, 9.5)], 1.3, pipe_, 8); b.round([(0, 1.9), (.5, 1.9)], put((4.5, -12, 7.6), turned(('y', -90))), RED, 10, w=.1)
    for x in (-6.5, -2): b.tube([(x, 20, 2.2), (x, 12, 2.2), (x, 12, 8), (x, 6, 8)], 1.1, pipe_, 7)
    if not ruin: danger(b, (-17.4 - 17.7 * .5, -17.7 * .866, 17), -120); danger(b, (17.4 + 17.7 * .5, -17.7 * .866, 17), -60)
    danger(b, (17.4 + 17.7 * .5, 17.7 * .866, 17), 60) if not hurt else None; not ruin and danger(b, (-17.4 - 17.7 * .5, 17.7 * .866, 17), 120)
    if hurt: heaps(b, rgb(116, 104, 92), ((-20, -19, .4), (6, 3), 1.6, 7), ((34, -14, .4), (4, 5), 1.6, 6), *([((2, -18, .4), (8, 4), 2.4, 8), ((-36, 12, .4), (4, 6), 2.2, 7)] if ruin else []))
    return b
def _tank(b, x, y, z, high, turn, dent, lid):
    """One of the two, with the same picture as the other while no fire has reached them"""
    r = 17.4; prof = [(-.5, r)] + [(high * t, r) for t in (.25, .5, .75)] * (dent > 0) + [(high - 1.3, r), (high, r - 1.3)]; side, top = lathe(prof, 22, .1), lathe([(high, r - 1.3), (high + .7, r * .5), (high + 1, 0)], 22, 0)
    for sh in (side + top) * (dent > 0): a = np.arctan2(sh.at[:, 2], sh.at[:, 1]); h = np.clip(sh.at[:, 0] / high, 0, 1); w = (.5 + .5 * np.sin(a * 3 + x + 2 * h)) ** 2 * np.sin(np.pi * np.clip(h * .8 + .1, 0, 1)) + .3 * np.sin(a * 5) * h; sh.at = np.c_[sh.at[:, 0] - dent * .6 * h ** 3 * (.5 + .5 * np.sin(a + x)) * (1 + (np.hypot(sh.at[:, 1], sh.at[:, 2]) < r * .7) * .8), sh.at[:, 1:] * (1 - dent / r * np.clip(w, -.3, 1))[:, None]]
    M = put((x, y, z), turned(('z', turn))) @ put((0, 0, 0), UP); b.add(side, around(skin(high)), M); b.add(top, lid, M); casts_round(b, x, y, [(0, r - .3), (z + high - .6, r - .5)])
def torn_hole(b):
    """A lid that has burst open, its edges bent up"""
    a = np.linspace(0, 2 * np.pi, 15)[:-1]; g = np.random.default_rng(5); r = 6.5 * g.uniform(.7, 1.15, 14); ring = lambda k, z: np.c_[20 + np.cos(a) * r * k, 3 + np.sin(a) * r * k, np.full(14, z) + g.uniform(-.8, .8, 14) * (k > 1)]; b.add(soft(np.array([ring(1.25, 34.6), ring(1, 36.8)]), True), IRONRED * .5); b.floor(ring(1.02, 0)[:, :2], 35.4, rgb(22, 19, 17))

KINDS = kinds(cbtoiltnk1=make)
