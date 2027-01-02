# The Great Wall: its straight pieces and gates are those of the fortress (walls.py), in whose row its corners stand on the maps, so they fit without a seam; here are the corner and the block that stands across it, each with the army's flags on poles at the corners that look outwards.
from things.walls import *

DECK, LOW_TOP = 32.9, 37.2                                               # on what soldiers walk, and the top of the low wall between the teeth
def planked(c, burnt=0.):
    """The platform at a corner: boards that lie across the way, warm brown, one much darker or lighter than the next, each run down by rain along its grain"""
    row = np.floor(c.x / 2.5); n = np.floor(c.y / 15. + chance(row, 0 * row, 4)); d = np.minimum(c.x / 2.5 - row, 1 - c.x / 2.5 + row) * 2.5; who = chance(n, row, 3); grain = cloud(np.c_[c.x * 1.5, c.y * .10, 0 * c.x], 1., 6, 3); c.lay(c.all, mix(rgb(50, 40, 24), rgb(126, 100, 58), np.clip(1.7 * (.45 * who + .8 * (grain - .12)) - .33, 0, 1))); c.lay(.8 * step(.24, .08, d), rgb(36, 28, 18)); c.lay(.2 * step(.58, .7, cloud(c.P, .06, 9, 3)), IVY[0]); c.rough[:] = .92
    if burnt: c.lay(burnt * step(.44, .62, cloud(c.P, .05, 8, 3)), rgb(40, 34, 28))
def ashlar(c, burnt=0.):
    """Its battlements: squared blocks in level courses, grey and ochre, with pale mortar between them: by that one knows the Great Wall"""
    u, w = face_of(c); row = np.floor(w / 2.15); q = u / 4.3 + .5 * (row % 2) + .22 * chance(row, 0 * row, 5); k = np.floor(q); who, hue = chance(k, row, 7), chance(k, row, 12); e = np.minimum(np.minimum(q - k, 1 - q + k) * 4.3, np.minimum(w / 2.15 - row, 1 - w / 2.15 + row) * 2.15); c.lay(c.all, mix(rgb(122, 113, 86), rgb(190, 174, 132), who)); c.col = c.col * (1 + (hue - .5)[:, None] * V(.10, 0, -.16)) * (.84 + .32 * cloud(c.P, .7, 3, 3))[:, None]; c.lay(.5 * (hue > .93), rgb(52, 48, 38)); c.lay(.9 * step(.40, .20, e), rgb(208, 198, 166)); c.col = c.col * (1 - .22 * np.exp(-((e - .52) / .14) ** 2))[:, None]; c.rough[:] = .9
    c.lay(burnt * step(.4, .6, cloud(c.P, .08, 8, 3)), rgb(56, 50, 44))
def crossing(sides, poles, ends, mid=(0., 0.), state='whole'):
    """A block as high as the wall. sides: (0 for x or 1 for y, 1 or -1) where it has battlements; on the other sides the wall goes on. poles: where flags of the game's hang. ends: half its length and width, mid: its middle"""
    def make():
        v = Thing(size=1024, side=.74, deep=.38, rim=.08, dusty=.05, snow=.35); v.on('body'); v.without, v.keep = ['solid'], [f'HOUSECOLOR{n}' for n in range(183, 198)]; (a, b), (mx, my), burnt, g = ends, mid, .5 * (state == 'damaged'), np.random.default_rng(6)
        def body(c):
            old_wall(c, 5, burnt * .7); kept = c.col, c.rough; flat = c.N[:, 2] > .7; planked(c, burnt); edge = np.min([9. + 0 * c.x] + [(a if k == 0 else b) - 2.3 - ((c.x - mx) if k == 0 else (c.y - my)) * s for k, s in sides], 0); c.col = c.col * (1 - .35 * step(3.4, .6, edge))[:, None]; c.col = np.where(flat[:, None], c.col, kept[0]); c.rough = np.where(flat, c.rough, kept[1])
        def pale(c): ashlar(c, burnt)
        v.add(block(2 * a, 2 * b, DECK, .5), body, put((mx, my, 0))); piers = [(x, y) for x in (1, -1) for y in (1, -1) if (0, x) in sides or (1, y) in sides]; v.add(solid([[(x * r, y * r, z) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for z, r in ((0, 3.7), (DECK - 4, 3.), (LOW_TOP + .6, 3.))], .35), pale, [put((mx + x * (a - 1.6), my + y * (b - 1.6), 0)) for x, y in piers], fine=.8)
        for m, (k, s) in enumerate(sides):
            half, off = (b, a) if k == 0 else (a, b); M = put((mx, my, 0), about('z', {(0, 1): 0, (1, 1): 90, (0, -1): 180, (1, -1): 270}[k, s])) @ put((off - 1.1, 0, 0)); v.add(block(2.3, 2 * half - 5, LOW_TOP - DECK + .3, .2), pale, M @ put((0, 0, DECK - .3)), fine=.7)
            for i, (y, w, h) in enumerate(((-17., 5.8, 8.4), (0., 6.3, 10.6), (17., 5.8, 8.4))):
                if burnt and i == 2 * (m % 2):
                    v.add(block(2.2, 9.5, 2.2, .5, .4), pale, M @ put((0, y, LOW_TOP), turned(('x', g.uniform(-5, 5))))); [v.add(stone(*g.uniform(1.4, 3., 2), g.uniform(1., 2.), i * 7 + j + m, 5), OLD_STONE[j % 4] * 1.05, M @ put((g.uniform(-9, -3), y + g.uniform(-6, 6), DECK), turned(('z', g.uniform(0, 360)))), fine=.7) for j in range(4)]; continue
                v.add(solid([[(x, q, z) for q, z in ((-w, 0), (w, 0), (w, h * .6), (w * .74, h), (-w * .74, h), (-w, h * .6))] for x in (-1.1, 1.1)], .3), pale, M @ put((0, y, LOW_TOP - .1)))
        v.rods([((x, y, DECK), (x, y, 47.4)) for x, y in poles], .32, rgb(112, 92, 62), 5)
        for i in range(2 if burnt else 0): x, y = mx + (-9, 11)[i], my + (8, -10)[i]; v.soot.append((x, y, DECK, g.uniform(10, 13))); [v.add(stone(*g.uniform(1.6, 3.2, 2), g.uniform(1., 2.2), i * 11 + j, 6), OLD_STONE[j % 4] * .85, put((x + g.uniform(-6, 6), y + g.uniform(-6, 6), DECK - .4), turned(('z', g.uniform(0, 360)))), fine=.7) for j in range(6)]
        return v
    return make

ALL = {f'cmwalchna{n}{end}': make(state) for end, state in (('', 'whole'), ('_d', 'damaged')) for n, make in {
    1: lambda s, e=end: rampart(f'CMWALCHNA1{e}'.upper(), 113.5, state=s), 2: lambda s, e=end: rampart(f'CMWALCHNA2{e}'.upper(), 64.4, 36.7, 30., s), 3: lambda s, e=end: rampart(f'CMWALCHNA3{e}'.upper(), 99., 3.9, 62., s, -32.8),
    4: lambda s: crossing(((0, 1), (0, -1)), ((-30.7, -22.6), (-30.9, 22.1), (31.6, -22.5), (31.6, 22.1)), (30.4, 25.6), state=s), 5: lambda s: crossing(((0, 1), (1, -1)), ((-25.8, -27.4), (30.2, -27.2), (31.6, 22.1)), (30.6, 27.), (.5, -.2), s)}.items()}
