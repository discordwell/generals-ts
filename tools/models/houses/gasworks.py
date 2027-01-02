# The gas works: two wide white holders like drums, a shed with a roof of sheet behind, between them a low block with a pale worn roof, a thick tangle of pale pipes before it and along both its sides, two slender towers whose lower half is full of steel vessels, two grey stacks with a few faded red rings, and walks from the holders' middles back to the works.
from houses.works_parts import *

GREY, SHEET, STEEL_, HOLDER = rgb(150, 148, 142), rgb(96, 100, 104), rgb(122, 114, 98), rgb(214, 206, 196)
SHED, BLOCK, DRUMS, TOWERS = (-60, 60, 37, 53.5), (-51, 26, 2, 37), [(-43, -62.5), (43, -62.5)], [(-51.5, -6.5), (-12.5, 32)]
BURNS = {'whole': [], 'damaged': [(-54, -52, 22, 24), (30, -74, 23, 25), (-36, -78, 24, 17), (56, -56, 23, 15), (-12, 20, 17, 14), (30, 40, 30, 14), (-50, -6, 44, 12), (44, -20, 14, 12), (0, -12, 0, 12)],
         'ruin': [(-44, -58, 20, 30), (40, -64, 20, 30), (-10, 18, 14, 22), (24, 42, 24, 20), (-46, 42, 24, 18), (-50, -6, 20, 16), (44, -10, 8, 16), (0, -24, 0, 18), (-22, 4, 8, 16), (8, -60, 0, 16)],
         'rubble': [(-44, -60, 6, 32), (42, -62, 6, 32), (-20, 18, 5, 22), (14, 16, 5, 20), (30, 44, 5, 18), (-40, 44, 5, 18), (-50, -6, 6, 16), (44, 0, 3, 16), (0, -30, 0, 18)]}

def drum_lid(r, seed=5):
    """Seen from above: slices of plates, eight dark ribs, two rings"""
    def paint(c):
        q = np.hypot(c.b, c.c); lid_paint(HOLDER * 1.04, r, .45, seed, 16, rgb(122, 92, 70))(c); a = np.arctan2(c.c, c.b) / np.pi * 4; d = np.abs(a - np.round(a)) * np.pi / 4 * q; c.lay(.55 * step(.8, .4, d) * (q > 6), rgb(74, 74, 76)); c.lay(.35 * band(r * .5 - .6, r * .5 + .6, q, .2), rgb(84, 84, 84))
    return paint
def vessel(c, z, high):
    """The skin of a steel vessel: bluish grey, hoops, rust from them"""
    c.lay(c.all, rgb(126, 138, 142), .5); blotch(c, 1.12, .84, .2, 7); c.col = c.col * (1 - .4 * step(.35, .1, np.abs((z / 5.2) % 1 - .5) * 5.2) + .22 * band(.14, .24, (z / 5.2) % 1 - .3, .05))[:, None]; c.lay(.5 * step(.54, .70, cloud(np.c_[c.x * .5, c.y * .5, c.z * .07], 1., 9, 3)), IRONRED * .85)
def vessels(c):
    """A block of such vessels side by side, painted: each round in its light, black between them, here and there a pale pipe instead. From above their lids"""
    up = c.N[:, 2] > .5; p = 3.4; q = c.t / p; i = np.floor(q); u = (q - i - .5) * 2; row = np.floor(c.z / 17.2 + .35 * (i % 2)); who = chances(6, i, row); head = ((c.z / 17.2 + .35 * (i % 2)) % 1) * 17.2; vessel(c, c.z + 3 * i, 17); round_ = np.sqrt(np.clip(1 - u ** 2, 0, 1)); c.col = c.col * (.42 + .78 * round_ + .16 * u)[:, None]
    thin_ = who > .66; c.lay(thin_ * step(.34, .26, np.abs(np.abs(u) - .5)), rgb(172, 162, 138)); c.lay(thin_ * step(.26, .36, np.abs(np.abs(u) - .5)) + (1 - thin_) * step(.84, .96, np.abs(u)), DARK); c.lay(step(1.6, .9, head) + step(16.6, 17.1, head), DARK)
    if up.any(): c.lay(up, rgb(112, 114, 110)); c.lay(up * (1 - np.maximum(ridges(c.x, 2.2), ridges(c.y, 2.2)) ** 2) * .7, DARK)
    c.lies -= .4
def tower(b, x, y, high, wide=8.6, levels=(40, 63, 75, 86), core=51.5, M=None, sides=(1,), cut=None):
    """A slim tower: four legs and braces round pipes and pale pipes, a ladder, platforms that stand out. Below, `core` high, it stands in a block of steel vessels, standing side by side between girders, some of them round and before the others"""
    held = b.lean; b.on('body', lean=M); w = wide / 2; coat = sheet_metal(STEEL_, .5); leg = [(a * w, e * w) for a, e in ((1, 1), (-1, 1), (-1, -1), (1, -1))]; cut = cut or high; at = lambda i, z: (x + leg[i % 4][0], y + leg[i % 4][1], z); n = max(2, round(cut / 13)); zs = np.linspace(0, cut, n + 1)
    bars(b, [(at(i, -1), at(i, cut - (i == 1) * (cut < high) * 5)) for i in range(4)], 1.25, coat); bars(b, [(at(i, z), at(i + 1, z)) for i in range(4) for z in zs[1:]] + [(at(i + k % 2, zs[k]), at(i + 1 - k % 2, zs[k + 1])) for i in range(4) for k in range(n)], .7, coat)
    gla.plain_box(b, (x - w + .5, x + w - .5), (y - w + .5, y + w - .5), (max(core, 0) * .96, cut - 1), lambda c: tangle(c, np.where(np.abs(c.LN[:, 0]) > .5, c.b, c.a) + w + 9 * (c.LN[:, 0] + c.LN[:, 1] > .5), c.c + 32, 18, 64, 51, 1.9, .35, .6, PALER), at=[np.eye(4)], fine=1.1)
    climb(b, (x + w + .4, y, 0), (x + w + .4, y, cut), 2.2)
    for k, z in enumerate(levels):
        if z < cut: s = (1, -1, 1, -1, 1)[k] * sides[k % len(sides)]; cage(b, x + s * 4.4, y + (2.5 if k % 2 else -2), z, (13.5, 12, 11, 15, 10)[k % 5], 3.2, M=M)
    b.on('body', lean=M); v = 8.2
    if core:
        k = min(core, cut); c_ = [(x + a * v, y + e * v) for a, e in ((1, 1), (-1, 1), (-1, -1), (1, -1))]; bars(b, [((*p, -1), (*p, k)) for p in c_], 1.3, coat); bars(b, [((*c_[i], z), (*c_[(i + 1) % 4], z)) for i in range(4) for z in (k * .36, k * .70, k)], .9, coat)
        gla.plain_box(b, (x - v + 1.2, x + v - 1.2), (y - v + 1.2, y + v - 1.2), (0, k - .4), vessels, at=[np.eye(4)], fine=1.)
        b.share(lathe([(0, 2.5), (k * .62, 2.5), (k * .66, 1.6), (k * .66, 0)], 9, .1), around(lambda c: (vessel(c, c.s, k * .62), c.__dict__.update(col=c.col * 1.05))), [put((x + a, y + e, q), UP) for a, e, q in ((v - .6, -3.4, 0), (v - .6, 3., k * .08), (-3., -v + .6, 0), (3.2, -v + .6, k * .05), (-v + .6, 2.6, k * .04))], fine=.8)
    b.on('body'); b.lean = held; M is None and b.casts(rect(x - w, x + w, y - w, y + w), (0, cut - 2))

def make(state):
    b = Works(masonry(GREY), state, 1024, BURNS[state], keep=FORTS); b.grime = 1.4; b.look |= dict(dusty=.3, bright=b.look['bright'] * (1.07 if state == 'whole' else .91 if state == 'damaged' else .96)); breaks(2.8, 6.4, GREY); hurt, ruin = b.hurt, b.ruin or b.down; wall, inside, deck = masonry(GREY * .96, 3.4, 8, 24, 4), masonry(GREY * .5, 3, 7), felt(rgb(136, 136, 132), 9, 9, worn=.5, sooty=.8); coat = sheet_metal(STEEL_, .5); tin = lambda c: (sheet_metal(SHEET, .4)(c), np.multiply(c.col, (.82 + .28 * ridges(c.x, 2.6))[:, None], out=c.col))
    def stack(c):
        """Weathered grey steel, three red rings of unlike height that the sun has bleached"""
        sheet_metal(rgb(150, 148, 142), .45)(c); n = cloud(c.P, .5, 6, 3); [c.lay(k * band(z, z + h, c.s, .25) * step(.28, .55, n + .2), rgb(150, 62, 54)) for z, h, k in ((30, 5, .55), (41.5, 3, .7), (62, 6.5, .75))]; c.lay(.6 * step(66, 82, c.s + 5 * (n - .5)), SOOT)
    # The two holders
    if not ruin:
        cisterns(b, [(*p, t, *([2.2] if hurt else [])) for p, t in zip(DRUMS, (90, 90))], 0, 21.4, 34, 4, HOLDER, .8, 4, 28, 0, 180, .5, 7, drum_lid(34))
        for x, y in DRUMS: z = 24.6 - 1.4 * hurt; b.add(lathe([(z - 1, 6), (z + 1.2, 6), (z + 1.4, 5.2), (z + 1.4, 3.6), (z + .7, 3.4), (z + .7, 0)], 16, .2), lambda c: (coat(c), c.lay(step(3.2, 3, np.hypot(c.b, c.c)) * (c.LN[:, 0] > .5), rgb(226, 224, 206)), c.__dict__.update(glow=c.glow + (step(3.2, 2.6, np.hypot(c.b, c.c)) * (c.LN[:, 0] > .5) * (not hurt))[:, None] * NIGHTLIGHT)), put((x, y, 0), UP))
    else:
        for (x, y), s, left in zip(DRUMS, (4, 8), (.3, .18) if not b.down else (.12, .1)):
            torn(b, x, y, 0, 21, 34, left, HOLDER, .8, s, 40, lid=False); held = b.lean; g = np.random.default_rng(s)
            for k in range(7): a = k * .9 + g.uniform(0, .5); r = g.uniform(8, 22); l = ragged(0, 0, (g.uniform(8, 13), g.uniform(6, 9)), s * 9 + k, 8, .3); M = put((x + r * math.cos(a), y + r * math.sin(a), g.uniform(3, 7)), turned(('x', g.uniform(-26, 26)), ('y', g.uniform(-26, 26)), ('z', g.uniform(0, 360)))); b.add([panel(np.eye(4), l), panel(put((0, 0, -.3)), l, (), True)], lambda c: (c.lay(c.all, HOLDER * .66), blotch(c, 1.1, .8, .12, 4), c.lay(.8 * step(.48, .62, cloud(c.P, .09, 6, 3)), SOOT * 1.1), joints(c, (7, c.a, 0), dark=.3, wide=.3)), M)
            for k in range(3): a = g.uniform(0, 6); b.add([panel(np.eye(4), ragged(0, 0, (9, 6), s + k, 7, .3)), panel(put((0, 0, -.3)), ragged(0, 0, (9, 6), s + k, 7, .3), (), True)], HOLDER * .72, put((x + 37 * math.cos(a), max(y + 37 * math.sin(a), -92), 4), turned(('x', 60 if k % 2 else -50), ('z', math.degrees(a) + 90))))
            rubble(b, (x + 4, y + 6, .5), (20, 17), 7, HOLDER * .6, 14, s)
    # Pipe bridges from their middles back to the works
    for x in (-43, 43):
        if ruin: rack(b, (x, -34), (x + 3, 30), 5, 9, 4, 1.1, bend=4, seed=x + 50); continue
        tray(b, (x - 4.6, x + 4.6), (-31, 36), (3.4, 15.4), 42, .22, [(x + e * 3.8, y) for e in (-1, 1) for y in (-29, -7, 15, 34)], tones=PALER); coat_ = lambda c: (sheet_metal(rgb(92, 84, 80), .35)(c), np.multiply(c.col, (.82 + .2 * ridges(c.y, 5.5))[:, None], out=c.col), np.subtract(c.lies, .25, out=c.lies)); b.bar((x, -57, 27), (x, -26, 23.5), [(-3.6, -1), (3.6, -1), (3.6, .6), (-3.6, .6)], coat_); b.bar((x, -26, 23.5), (x, 38, 19.6), [(-3.6, -1), (3.6, -1), (3.6, .6), (-3.6, .6)], coat_); guard(b, [(x + 3.3, -57, 27.6), (x + 3.3, -26, 24.1), (x + 3.3, 36, 20.2)], 2.8, 16, coat); guard(b, [(x - 3.3, -57, 27.6), (x - 3.3, -26, 24.1), (x - 3.3, 36, 20.2)], 2.8, 16, coat); bars(b, [((x + s * 3.4, y, 15), (x + s * 3.4, y, z)) for s in (-1, 1) for y, z in ((-24, 22.5), (-4, 21.5), (16, 20))], .9, coat)
    if not ruin:                                                         # the field of pipes before the block, as high as a house, three fat ones and a vessel over it
        tray(b, (-38.6, 38.6), (-22, -5.5), (3, 13.4), 41, .8, [(x, y) for x in (-36, -13, 13, 36) for y in (-20, -7)], tones=PALER); tray(b, (-27, -3), (-17, -8), (13.2, 18), 44, .8, tones=PALER)
        for y, z, r_, col in ((-19.4, 15, 1.3, rgb(158, 148, 122)), (-15.6, 14.6, .9, rgb(116, 108, 96)), (-8, 14.8, 1.1, rgb(170, 160, 134))): b.tube([(-38, y, z), (20, y, z), (20, y + 2.6, z), (38, y + 2.6, z)], r_, around_tube(col, int(y)), 7)
        b.round([(0, 0), (.4, 2.4), (1.4, 3), (13, 3), (14, 2.4), (14.4, 0)], along((6, -12, 16.4), (21, -12, 16.4)), around(plates(rgb(150, 156, 156), 5, None, .7)), 11)
    else: [tray(b, (-l, l), (-7, 7), (0, 3.4), 45 + i, .8, M=put(at, turned(('z', t), ('x', u), ('y', w))), tones=PALER) for i, (l, at, t, u, w) in enumerate(((15, (-21, -14, 3), 8, 10, -5), (12, (8, -13, 2.4), -14, -12, 8), (9, (30, -12, 2.2), 20, 9, 9)))]
    # The low block, its pipes; the shed behind it
    bites = [] if not hurt else [(-20, 2, 8, 9)] if not ruin else [(-12, 2, 15, 5), (26, 20, 12, 6), (-51, 24, 9, 7)]; top = 17.2 if not b.down else 12; p = rect(*BLOCK); house(b, p, (-1, top - 1.4), 1.3, storeys(b, p, 0, 6, [(4, 10)], .5, lit=0, cols=3, rows=2, post=.5, stone=SHEET, hollow=ruin), bites, wall, inside); b.roof(EDGE_(BLOCK, .3), top - 1, 1.3, 1, 1, bites, [] if not hurt else [ragged(-16, 20, (8, 7) if not ruin else (17, 10), 4, 15)] + [ragged(12, 16, (8, 7), 5, 13)] * ruin, deck, masonry(rgb(120, 118, 112), 9, 9)); hurt and inside_of(b, p, (), bites); b.casts(EDGE_(BLOCK, -.2), (-1, top - .6 - 3 * ruin))
    if not ruin:
        for x in (8.6, 17): b.tube([(x, 46, 18), (x, 46, 33), (x, 44, 35.4), (x, 34, 35.4), (x, 31.4, 33), (x, 31.4, 15.4)], 2.6, around_tube(rgb(190, 186, 174), int(x)), 9)
        for x in (24, 20.4): b.tube([(x, 44, 24), (x, 37, 27), (x, 33, 24), (x, 33, 16)], 1.5, around_tube(rgb(160, 156, 148), int(x)), 7)
        box_vent(b, (-34, 12, 16.2), (9, 7, 5)); b.round([(0, 0), (.4, 2.8), (1.4, 3.4), (11, 3.4), (12, 2.8), (12.4, 0)], along((-2, 9, 20.4), (12, 9, 20.4)), around(plates(rgb(168, 162, 150), 5, None, .6)), 12); gla.plain_box(b, (0, 1.2), (6, 12), (16, 18.6), coat); gla.plain_box(b, (8, 9.2), (6, 12), (16, 18.6), coat)
    q = rect(*SHED); low_, high_ = (19, 30) if not b.down else (4, 14); sb = [] if not hurt else [(30, 37, 9, 12)] if not b.ruin else [(24, 37, 16, 5), (-44, 37, 12, 7), (36, 53.5, 18, 8), (-58, 53.5, 12, 8)]
    if b.down: stumps(b, q, (4, 15), paint=wall, inside=inside, gone=[(10, 37, 9), (-30, 53.5, 9)], seed=5, gap=14); inside_of(b, q)
    else:
        house(b, q, (-1, low_), 1.2, [o for s, n in ((0, 10), (2, 10)) for o in storeys(b, q, s, n, [(6, 14)], .6, lit=6 if s == 2 else 9, cols=3, rows=2, post=.5, stone=SHEET, hollow=ruin)] + storeys(b, q, 1, 2, [(6, 14)], .6, lit=2, rows=2), sb, wall, inside); hurt and inside_of(b, q, (), sb); parts = [(-61, 61)] if not hurt else [(-61, 20), (38, 61)] if not ruin else [(-34, 12), (40, 60)]
        for i, (a, e) in enumerate(parts):
            tilt = 0 if not ruin else 3.5 * (-1) ** i; z = lambda x: tilt * (x - a) / (e - a); b.bar((a, 45.2, 0 - max(tilt, 0)), (e, 45.2, min(tilt, 0)), [(9.6, 19), (9.6, 20.4), (-7.6, 34.2), (-9.4, 33), (-9.4, 19)], tin)
        if not ruin: b.box((-61, 20 if hurt else 61), (34.8, 36.4), (19.5, 20.6), coat, w=.15)
    b.casts(EDGE_(SHED, -.5), (-1, 30 if not ruin else 15 if not b.down else 6))
    # Towers and stacks
    if not hurt: tower(b, *TOWERS[0], 103, sides=(-1,), levels=(26, 40, 63, 75, 86)); tower(b, *TOWERS[1], 103, sides=(1,), levels=(40, 86))
    elif not ruin: tower(b, *TOWERS[0], 103, sides=(-1,), levels=(26, 40, 63), cut=74); tower(b, *TOWERS[1], 103, levels=(40,), M=put((*TOWERS[1], 0), turned(('x', -5), ('y', 6))) @ put((-TOWERS[1][0], -TOWERS[1][1], 0)), cut=84)
    else:
        cut = (52, 34) if not b.down else (18, 22); tower(b, *TOWERS[0], 103, sides=(-1,), levels=(26, 40)[:1 + (not b.down)], cut=cut[0], core=40); tower(b, *TOWERS[1], 103, levels=(), cut=cut[1], core=30)
        b.on('body', lean=put((-28, -2, 4.5), turned(('y', 84), ('z', -38))) @ put((-TOWERS[0][0], -TOWERS[0][1], 0))); tower(b, *TOWERS[0], 103, levels=(14, 36), cut=46, core=0, M=put((-26, 2, 20 if not b.down else 12), turned(('y', 82 if not b.down else 88), ('z', -42))) @ put((-TOWERS[0][0], -TOWERS[0][1], 0))); b.on('body')
    for i, x in enumerate((39, 51.5)):
        if hurt and i == (0 if b.ruin else 1): stack_(b, x, 41, 18, 85, 2.8, 2.2, stack, 12, .4, 20 if not b.down else 10, seed=4 + i); continue
        if b.down: felled(b, (40, 44, 12), (68, 18, 4), 2.9, 2.3, stack); continue
        b.on('body', lean=put((x, 41, 18), turned(('x', 9), ('y', 7))) @ put((-x, -41, -18)) if ruin else None); stack_(b, x, 41, 18, 85, 2.8, 2.2, stack, 12, .4); b.on('body')
    if b.ruin: felled(b, (30, 30, 8), (-4, 52, 24), 2.8, 2.3, stack)
    if hurt and not ruin: felled(b, (56, 26, 3.4), (70, -14, 3.2), 2.8, 2.3, stack)
    if hurt: heaps(b, GREY, ((-20, -4, 0), (8, 5), 2.4, 10), ((31, 31, 0), (8, 5), 2.6, 9), *([((-14, -6, 0), (16, 9), 6, 18), ((30, 24, 0), (10, 12), 7, 18), ((4, -44, 0), (9, 14), 4, 12), ((22, 44, .5), (16, 8), 9, 16), ((-44, 42, .5), (14, 9), 8, 14), ((62, 2, 0), (7, 12), 3, 8)] if ruin else []))
    return b

KINDS = kinds(cbgasfacl=make)
