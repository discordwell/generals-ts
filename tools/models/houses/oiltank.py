# The oil tank: two round tanks that touch, on one plate, a walk with a rail from lid to lid, a stair in the notch between them. It blows up: a red ring and plain signs of danger say so from afar.
from houses.works_parts import *

CREAMY, RED = rgb(228, 218, 204), rgb(158, 52, 36)
TWO = [(-17.4, 0), (17.4, 0)]
BURNS = {'whole': [], 'damaged': [(-20, -12, 30, 12), (22, 4, 35, 12), (30, -12, 14, 10), (-34, 6, 20, 9), (2, -16, 0, 9)], 'ruin': [(-20, 2, 34, 11), (20, 3, 34, 12), (28, -13, 20, 9), (-30, -12, 12, 8), (-4, 13, 8, 10)], 'rubble': [(-18, 0, 4, 20), (18, 0, 4, 20), (0, -18, 0, 13), (30, 14, 0, 12), (-32, -14, 0, 12)]}

def skin(high, seed=3, spent=0.):
    """Pale plates with two dark seams, and the red ring. spent: how far the heat has gone on it, 0 to 1: grey and blistered, grimed from top to foot, the ring burnt away in parts"""
    base = plates(mix(CREAMY, rgb(164, 164, 164), .94 * spent), 11.5, high, .7 - .30 * spent, seed, mix(rgb(150, 92, 58), rgb(104, 84, 72), .6 * spent), long=6 + 8 * spent)
    def paint(c):
        base(c); there = 1 - spent * step(.40, .56, .6 * cloud(c.P, .07, 11, 2) + .4 * cloud(c.P, .5, 12, 3) + .06); c.lay(.9 * there * band(high - 9.2, high - 6.4, c.s, .12), mix(RED, SOOT, .35 * spent))
        if spent: n = .5 * cloud(c.P * V(1, 1, .5), .16, 14, 4) + .5 * cloud(c.P, .8, 15, 3); c.col = c.col * (1 - spent * .46 * step(.38, .62, n))[:, None]; c.lay(spent * .42 * step(.58, .72, n), SOOT * 2.4); c.lay(spent * .35 * step(.62, .74, cloud(c.P * V(1, 1, .3), .3, 17, 3)), IRONRED * .7)
        [c.lay(.55 * band(z - .35, z + .35, c.s, .1), rgb(96, 84, 76)) for z in (11.5, 23)]; c.lay(.35 * step(7, 1, c.s + 3 * (cloud(c.P, .3, 5, 2) - .5)), rgb(104, 86, 70)); shines(c); c.glow = c.glow + (band(high - 9.2, high - 6.4, c.s, .12) * .42)[:, None] * RED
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
    b = Works(masonry(STONE), state, 512, BURNS[state]); b.grime = 1. if not b.ruin else .75; b.look |= dict(dusty=.35, bright=b.look['bright'] * (1.28 if b.ruin else 1.19 if b.hurt and not b.down else 1.)); hurt, ruin = b.hurt, b.ruin; slab_ = concrete(rgb(118, 112, 102), (10, 10)); slab = slab_ if not ruin else lambda c: (slab_(c), ash(c, np.minimum(*(np.hypot(c.x - x, c.y) for x, _ in TWO)) / 17.4 - .3, much=.34), np.minimum(c.lies, thin(.5) - .75, out=c.lies)); coat = sheet_metal(rgb(92, 86, 78), .5)
    b.stack([(-40, -15), (-35, -20), (35, -20), (40, -15), (40, 15), (35, 20), (-35, 20), (-40, 15)], [(-3, 0), (.6, 0)], slab, w=.25)
    if b.down:                                                           # the blast has thrown the lids off; what stands is torn low and bent outwards
        for (x, y), s, left in zip(TWO, (4, 9), (.26, .2)): torn(b, x, y, .4, 17, 17.4, left, CREAMY, .9, s, 30, lid=False); rubble(b, (x + 3, y + 2, .8), (11, 10), 5, rgb(70, 62, 56), 8, s, rgb(66, 54, 46), .7)
        b.add(lathe([(0, 13), (1, 7), (.6, 0)], 16, 0), torn_lid(13), put((-6, 9, 9.5), turned(('x', -38), ('y', 26))) @ put((0, 0, 0), UP)); b.add(lathe([(0, 13), (1, 7), (.6, 0)], 16, 0), torn_lid(13), put((26, -9, 7.5), turned(('x', 30), ('y', 14))) @ put((0, 0, 0), UP))
        grate(b, (-14, -16), (17, -9), 5, 9, 3, high=2.6); bars(b, [((-38, -8, 1), (-26, -19, 2)), ((6, 16, 1), (20, 19, 3)), ((34, 8, 1), (39, 18, 2))], .9, coat); heaps(b, rgb(92, 82, 74), ((0, 15, .6), (6, 4), 2.6, 7), ((-36, 12, .5), (4, 5), 2, 6), ((38, -12, .5), (4, 5), 2.2, 6), earth=rgb(72, 58, 48)); return b
    z = .5; top = 34.5; dent = (0, 0) if not hurt else (1.6, 1.2) if not ruin else (3.6, 4.4); spent = 0. if not hurt else .35 if not ruin else 1.; lid_ = lid_paint(mix(CREAMY * 1.12, rgb(150, 146, 142), .7 * spent), 17.4, .5 - .2 * spent, 5, 8, rgb(140, 92, 62))
    def lids(c):
        lid_(c)
        if spent: n = .45 * cloud(c.P, .22, 21, 3) + .55 * cloud(c.P, 1.1, 22, 3) + .24 * (.55 - np.hypot(c.b, c.c) / 17.4); c.col = c.col * (1 - spent * .58 * step(.36, .66, n))[:, None]; ruin and np.minimum(c.lies, thin(.70 - .55 * step(.38, .64, n)) - .75, out=c.lies)          # soot in the snow
        shines(c, 1 - .8 * spent)
    for (x, y), t, d in zip(TWO, (180, 0), dent): _tank(b, x, y, z, top - z, t, d, lids, spent)
    if ruin: torn_hole(b)
    b.share(lathe([(-.4, 6), (1, 6), (1, 5.3), (.5, 5.1), (.5, 0)], 14, .15), lambda c: (coat(c), c.lay(step(5.2, 5, np.hypot(c.b, c.c)) * (c.LN[:, 0] > .5), rgb(74, 68, 62)), c.lay(step(1.4, 1.2, np.hypot(c.b, c.c)) * (c.LN[:, 0] > .5), rgb(120, 110, 98))), [put(_sagged(x, y, z, top - z, t, d, (x, y, top + 1)), UP) for (x, y), t, d in list(zip(TWO, (180, 0), dent))[:1 if ruin else 2]])
    # The walk from lid to lid, the stair in the notch, pipes and a valve behind
    if not ruin: grate(b, (-17, 0), (17.5, 0), 5, top + 1.3 - .5 * hurt, top + 1.3 - 1. * hurt, high=3)
    else: grate(b, (-19, -1), (3, -2), 5, top - 1.6, top - 9, high=2.6)
    climb(b, (-5.4, -14.8, .6), (-5.4, -12.4, top + .6), 3); bars(b, [((-5.4, -13.4, h), (-5.4, -10, h)) for h in (10, 22)], 2.4, coat, .5)
    climb(b, (30.6, 12.9, .6), (30.6, 12.9, top + .4), 2.4)
    gla.plain_box(b, (-2, 11), (-16.6, -8), (0, 4.4), slab); pipe_ = around_tube(rgb(128, 112, 94)); b.tube([(4.5, -12, 4), (4.5, -12, 9.5), (4.5, -6, 9.5)], 1.3, pipe_, 8); b.round([(0, 1.9), (.5, 1.9)], put((4.5, -12, 7.6), turned(('y', -90))), RED, 10, w=.1)
    for x in (-6.5, -2): b.tube([(x, 20, 2.2), (x, 12, 2.2), (x, 12, 8), (x, 6, 8)], 1.1, pipe_, 7)
    if not ruin: danger(b, (-17.4 - 17.7 * .5, -17.7 * .866, 17), -120); danger(b, (17.4 + 17.7 * .5, -17.7 * .866, 17), -60)
    danger(b, (17.4 + 17.7 * .5, 17.7 * .866, 17), 60) if not hurt else None; not ruin and danger(b, (-17.4 - 17.7 * .5, 17.7 * .866, 17), 120)
    if ruin: strewn(b, rect(-34, 34, -15, 15), 66, 12, (rgb(58, 58, 60), rgb(168, 156, 140), rgb(70, 66, 62), rgb(104, 72, 52), rgb(92, 98, 110)), 8, (1.6, 4.4), flat=True, ground=lambda x, y: .6 * (abs(x) < 40 and abs(y) < 20))
    if hurt: heaps(b, rgb(116, 104, 92), ((-20, -19, .4), (6, 3), 1.6, 7), ((34, -14, .4), (4, 5), 1.6, 6), *([((2, -18, .4), (8, 4), 2.4, 8)] if ruin else []))
    return b
def _bent(at, x, r, high, dent):
    """How the heat has buckled a tank, for places (height, across, across) of its own: its wall pressed in between its seams, its lid sunk in the middle and to one side"""
    a = np.arctan2(at[:, 2], at[:, 1]); q = np.hypot(at[:, 1], at[:, 2]); h = np.clip(at[:, 0] / high, 0, 1); w = (.5 + .5 * np.sin(a * 3 + x + 2 * h)) ** 2 * np.sin(np.pi * np.clip(h * .8 + .1, 0, 1)) + .3 * np.sin(a * 5) * h; side = .5 + .5 * np.sin(a + x)
    return np.c_[at[:, 0] - dent * h ** 3 * (.6 * side * np.minimum(q / r * 1.5, 1) + .75 * np.clip(1.15 - q / r, 0, 1)), at[:, 1:] * (1 - dent / r * np.clip(w, -.3, 1))[:, None]]
def _place(x, y, z, turn): return put((x, y, z), turned(('z', turn))) @ put((0, 0, 0), UP)
def _sagged(x, y, z, high, turn, dent, p): M = _place(x, y, z, turn); own = (np.linalg.inv(M) @ (*p, 1))[:3]; return (M @ (*_bent(own[None], x, 17.4, high, dent)[0], 1))[:3]
def _tank(b, x, y, z, high, turn, dent, lid, spent=0.):
    """One of the two, with the same picture as the other while no fire has reached them"""
    r = 17.4; prof = [(-.5, r)] + [(high * t, r) for t in (.25, .5, .75)] * (dent > 0) + [(high - 1.3, r), (high, r - 1.3)]; side, top = lathe(prof, 22, .1), lathe([(high, r - 1.3), (high + .7, r * .5), (high + 1, 0)], 22, 0)
    for sh in (side + top) * (dent > 0): sh.at = _bent(sh.at, x, r, high, dent)
    M = _place(x, y, z, turn); b.add(side, around(skin(high, spent=spent)), M); b.add(top, lid, M); casts_round(b, x, y, [(0, r - .3), (z + high - .6, r - .5)])
def torn_hole(b):
    """A lid that has burst open, its edges bent up"""
    a = np.linspace(0, 2 * np.pi, 15)[:-1]; g = np.random.default_rng(5); r = 6.5 * g.uniform(.7, 1.15, 14); ring = lambda k, z: np.c_[20 + np.cos(a) * r * k, 3 + np.sin(a) * r * k, np.full(14, z) + g.uniform(-.8, .8, 14) * (k > 1)]; sunk_ = lambda q: np.array([_sagged(*TWO[1], .5, 34, 0, 4.4, p) for p in q]); b.add(soft(np.array([sunk_(ring(1.25, 34.6)), sunk_(ring(1, 36.8))]), True), IRONRED * .5); low = sunk_(ring(1.02, 35.5)); b.floor(low[:, :2], float(low[:, 2].max()), rgb(22, 19, 17))

KINDS = kinds(cbtoiltnk1=make)
