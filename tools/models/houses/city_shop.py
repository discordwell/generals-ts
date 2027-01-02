# The old corner shop of an American town (cbcnvstr01): three storeys of brown plaster with two pale cornices, striped awnings over the shop windows, a plain board on the edge of the roof, where a ventilator turns.
from houses.city_parts import *

def awning(b, a, e, out, high, low, colour, hang=1., torn=0.):
    """A striped awning over a shop window, along the wall from a to e; out: how far it stands out; torn: 0 to 1, so far its one end has come down."""
    a, e = V(*a), V(*e); long = np.linalg.norm(e - a); n = V((e - a)[1], -(e - a)[0]) / long; cols = np.linspace(0, 1, 9)[:, None]; pale = rgb(182, 172, 156)
    def cloth_(c): s = ((c.P[:, :2] - a) @ (e - a)) / long ** 2 * round(long / 2.6); k = band(.0, .5, s % 1, .05); c.lay(c.all, pale, .95); c.lay(k, colour); c.col = c.col * (.92 + .12 * cloud(c.P, .5, 5, 2))[:, None]
    drop = lambda t: torn * 7 * np.clip(t * 1.6 - .6, 0, 1); rim_ = lambda o, h, k=0.: np.array([(*(a + (e - a) * t[0] + n * o * (1 - .5 * torn * t[0])), h - k * drop(t[0])) for t in cols])
    top, low_ = rim_(.1, high), rim_(out, low, 1); net = np.stack([top, (top + low_) / 2 - (0, 0, .25), low_]); b.add(sheet_up(net), cloth_, fine=1.1); hem = low_ - (0, 0, hang); b.add([grid(np.stack([low_, hem]), np.broadcast_to(V(*n, .2) / 1.02, (2, 9, 3)))], cloth_, fine=1.1)
    for t, side in ((0, -1), (1, 1)): q = np.array([top[-t], low_[-t], hem[-t], top[-t] - (0, 0, 1.2)]); b.add([face(q, V(*(unit(e - a) * side), 0))], cloth_, fine=1.)
    if not torn: b.rods([((*(a + (e - a) * t + n * (out - .2)), low - .1), (*(a + (e - a) * t), low - 2.6)) for t in (.02, .98)], .14, IRON, 4)

def cbcnvstr01(state):
    hurt, ruin, gone = state != 'whole', state in ('ruin', 'rubble'), state == 'rubble'; WALL, PALE, FOOT, ROOF, WINE, OCHRE = rgb(156, 140, 120), rgb(204, 194, 172), rgb(116, 102, 88), rgb(122, 100, 74), rgb(124, 48, 52), rgb(142, 108, 62)
    b = house('cbcnvstr01', state, plaster(WALL), dict(whole=dict(bright=1.05), damaged=dict(bright=1.04, dusty=.45), ruin=dict(bright=.8, dusty=.6), rubble=dict(bright=.94, dusty=.6))[state], 512, hidden=['DAMAGE BITS03', 'DAMAGE BITS04', 'DEBRIS01', 'OBJECT03', 'ASEUROCONV', 'SEUROCONV', 'AGUTTER 02', 'ARAIN GUTTER', 'GUTTER 02', 'GUTTER 03', 'RAIN GUTTER'] + ['ASPIN', 'ASPIN VENT', 'SPIN', 'SPIN VENT'] * ruin, keep=FORT + BAGS if state in ('whole', 'damaged') else [])
    x0, x1, y0, y1, top, H = -20.9, 24.7, -21.3, 24.3, 57.1, 45.6; plan = box(x0, x1, y0, y1)
    bites = dict(whole=[], damaged=[(x1, y0, 15, 38), (x0, y1, 8, 48)], ruin=[(x1, y0, 31, 15), (x0, y1, 19, 32), (x0, -2, 9, 44)], rubble=[(x1, y0, 40, 2), (x0, y1, 26, 7), (x0, -8, 13, 12), (6, y1, 12, 9)])[state]; up = top if not gone else 30.
    b.soot = dict(whole=[], damaged=[(x1 - 2, y0 + 2, 50, 15), (x1, y0 + 10, 36, 11), (8, y0, 40, 12), (12, -10, 57, 12), (-9, y0, 26, 9), (x1, 10, 24, 9), (2, 12, 57, 6), (x1 + 5, y0, 0, 10), (-8, y0 - 6, 1, 9)],
                  ruin=[(18, -14, 48, 22), (4, y0, 36, 16), (x1, 8, 34, 17), (0, 0, 57, 11), (-16, 18, 50, 15), (-10, y0, 24, 13), (x0, 2, 44, 14), (x1, 16, 14, 13), (x1 + 5, -14, 0, 16), (8, y0 - 7, 0, 15), (6, y1, 34, 14), (x0, -14, 20, 12)], rubble=[(0, 0, 8, 24), (14, -12, 4, 20), (-14, 12, 14, 15), (-14, -14, 16, 13), (16, 16, 18, 14)])[state]
    blast = Blast([], [(x, y, r, low, top) for x, y, r, low in bites])
    b.strips = [(box(-23.2, 26.8, -23.9, 26.7), 56.7, [(x, y, r + 3) for x, y, r in blast.at(56)])]
    # Walls: shop windows and doors below, on two floors wide windows with narrow ones beside them, above small square vents
    lit = lambda i, n: (i * 3 + n * 5) % 7 < 4
    def triple(on):                                                      # a wide window between two narrow ones, in one recess
        def fill(c, u, v):
            part = np.where(u < 2.9, 0, np.where(u > 9.5, 2, 1)); w = np.where(part == 1, 5.2, 2.); a = np.where(part == 0, u - .5, np.where(part == 1, u - 3.6, u - 9.9)); glass(c, np.clip(a, 0, w), v - .4, 5.2, 8.4, (1, 2), on, rgb(255, 214, 104)); frame = np.minimum(np.minimum(a, w - a), np.minimum(v - .4, 8.8 - v)); k = step(.12, -.05, frame); c.lay(k, PALE * .84); c.glow = c.glow * (1 - k)[:, None]; c.lies += k * .3
        return fill
    fills = {on: triple(on) for on in (True, False)}; wide = lambda side, at, low, on: opening(side, at, 12.4, low, low + 9.2, deep=.7, fill=fills[on], frame=.5)
    holes = [wide(i, at, low, lit(i, n * 2 + m) and not ruin) for i in range(4) for n, low in enumerate((20.2, 33.8)) for m, at in enumerate((12, 33.6))]
    vents = [opening(i, at, 2.4, 50.4, 53, deep=.5, frame=.4) for i in range(4) for at in (6.5, 11.6, 16.7, 29, 34.1, 39.2)]
    shop = [window(0, 12.4, 12.6, 1.8, 10.2, (3, 1), not ruin, frame=.6), window(0, 33.3, 12.6, 1.8, 10.2, (3, 1), not ruin, frame=.6), door(0, 22.8, 5, .2, 9.6, rgb(108, 66, 46)), window(1, 9.5, 9, 3.4, 9.8, (3, 1), False, frame=.6), door(1, 23, 6.4, .2, 9.8, rgb(120, 72, 46), 'double'), window(1, 36, 9, 3.4, 9.8, (3, 1), not ruin, frame=.6), door(2, 30, 8.4, .2, 9.4, rgb(110, 104, 96), 'roller'), window(2, 12, 5, 4, 9.4, (2, 1), False, frame=.6), window(3, 22.8, 12, 1.8, 10.2, (3, 1), not ruin, frame=.6), door(3, 7, 5, .2, 9.4, rgb(96, 72, 56))]
    def coat(c):
        plaster(WALL, 4)(c); c.lay(step(12.4, 11.8, c.z), FOOT); mid = (x0 + x1) / 2, (y0 + y1) / 2; off = np.where(np.abs(c.N[:, 0]) > .5, np.abs(c.y - mid[1]), np.abs(c.x - mid[0])); pil = np.maximum(band(-2, 2.1, off, .1), band(19.2, 24, off, .1)) * band(16, 47, c.z, .1); c.col = c.col * (1 + .1 * pil)[:, None]; c.col = c.col * (1 - .28 * (np.exp(-((off - 2.1) / .25) ** 2) + np.exp(-((off - 19.1) / .25) ** 2)) * band(16, 47, c.z, .1))[:, None]; streaks(c, 46.4, .34, rgb(84, 70, 54), 9); streaks(c, 11, .25, rgb(70, 60, 48), 5, 8); c.lay(.35 * step(.52, .7, cloud(c.P, .08, 12, 3)) * (c.z > 48), rgb(118, 100, 80))
    b.slab(box(x0 - .6, x1 + .6, y0 - .6, y1 + .6), .3, 3, concrete(rgb(150, 142, 128), (8, 8)), fine=.4)
    b.walls(plan, (.2, up), 1.2, shop + [q for q in holes + (vents if not gone else []) if q.high < up - 1], bites, paint=coat, inside=rgb(92, 78, 64), trim=PALE * .84, low=top - 1 if not hurt else None, fine=.72)
    edge = lambda c: (plaster(PALE, 6)(c), c.lay(.3 * step(.55, .7, cloud(c.P * V(1, 1, .2), .2, 4, 2)) * (np.abs(c.N[:, 2]) < .5), rgb(140, 120, 94)))
    for prof, h in (([(0, 0), (1.5, .9), (1.5, 5), (0, 5)], 11.3), ([(0, 0), (1.4, .7), (2.9, 1.9), (2.9, 3.1), (0, 3.1)], 45)): band_(b, plan, prof, edge, [h] if h < up else [], blast, mid=2, fine=.75)
    plates(b, box(x0 + 1, x1 - 1, y0 + 1, y1 - 1), [h for h in (16, 31) if h < up and not gone], blast, concrete(rgb(116, 100, 84), None), fine=.45) if hurt else None
    if not gone:
        falls = [(x, y, r, 50) for x, y, r in blast.at(56.5)]; worn = gravel(ROOF, (15, 11)); hole = dict(whole=[], damaged=[ragged(9, -7, (5.4, 4), 4, 15)], ruin=[ragged(2, 9, (8, 6), 6, 15)])[state]
        b.roof(plan, 57, 1.1, .8, 1.7, falls, hole, lambda c: (worn(c), c.lay(.4 * step(.5, .66, cloud(c.P, .06, 8, 3)), ROOF * .68), c.lay(.3 * step(.58, .7, cloud(c.P, .09, 18, 3)), rgb(168, 146, 112))), edge, 1.2, fine=.85)
        b.floor(bitten(box(x0 + 1.5, x1 - 1.5, y0 + 1.5, y1 - 1.5), [(x, y, r * 1.1) for x, y, r in blast.at(47)]), 47.5, rgb(42, 36, 32), fine=.25) if hole else None
        board = lambda c: (planks(rgb(92, 66, 52), 2.4)(c), c.lay(.8 * step(.55, .4, c.edge), rgb(150, 128, 98))); a0, a1 = (-15.2, 19) if not hurt else (-15.2, 4)
        if ruin: b.box((-7, 7), (-.9, .9), (-.2, 4.6), board, at=[put((-4, -27, .6), turned(('x', 72), ('z', 12)))], w=.2)
        else: b.box((a0, a1), (y0 + .1, y0 + 1.5), (56.8, 62), board, w=.2); b.rods([((x, y0 + 1.6, 60.6), (x, y0 + 5, 56.2)) for x in np.linspace(a0 + 2, a1 - 2, 4)], .2, IRON, 4)
        grey = metal(rgb(120, 120, 122)); machine(b, (11.4, 7.6, 57), (14, 6.2, 5.2), 2, 0, grey, 2.4) if not ruin else None; b.bar((11, -9.3, 57), (11, 4.6, 57), [(-1.8, -.2), (1.8, -.2), (1.8, 3.6), (-1.8, 3.6)], lambda c: (grey(c), joints(c, (3.4, c.a, 0), dark=.3, wide=.2)), .2) if not hurt else None
        b.round([(-.4, 2.3), (2.6, 1.9), (2.9, 1.9), (2.9, 0)], put((-7.9, -10.8, 57), UP), grey, 12, w=.1, fine=.8) if not ruin else None
        for x in (x0 - .9, x1 + .8): b.bar((x, y0 + .2, 54.5), (x, y1 - .2, 54.5), [(-.8, 0), (.8, 0), (.8, 1.6), (-.8, 1.6)], metal(rgb(134, 122, 104), rust=.3), .2, fine=.5) if not hurt or x < 0 and not ruin else None
        for x, y in ((x0 - .8, y1 - 2), (x1 + .7, y1 - 2)): b.pipe([(x, y, 55), (x, y, 1)], .5, metal(rgb(128, 116, 98), rust=.3), 6, False) if x > 0 or not hurt else None
    # Awnings, the plate that hangs out on the right, a lamp over the back door
    if not gone:
        awning(b, (-17.2, y0), (.2, y0), 7.7, 16.2, 12.4, OCHRE, torn=0 if not ruin else .7); awning(b, (3.8, y0), (21.2, y0), 7.7, 16.2, 12.4, WINE, torn=.8 if hurt else 0) if not ruin else None; awning(b, (x0, 9.1), (x0, -6.2), 7.6, 16.2, 12.4, WINE, torn=.6 if ruin else 0)
        if not ruin: b.box((x1 + 1, 31.2), (1.2, 1.8), (18, 23.1), lambda c: (c.lay(c.all, rgb(150, 126, 92), .7), c.lay(step(.7, .5, c.edge), rgb(84, 62, 48))), w=.1); b.rod((x1, 1.5, 23.6), (31, 1.5, 23.6), .22, IRON)
    if state == 'damaged': rubble(b, (x1 + 4, y0 + 1, .1), (8, 7), 2.2, 22, WALL, (1.1, 3), 2); b.bent([(x1 - 6, y0 + .6, 44), (x1 - .6, y0 + 8, 46)], 3, 4)
    if state == 'ruin': rubble(b, (x1, y0 + 3, .1), (13, 14), 5, 40, WALL, (1.2, 3.8), 3, 3); rubble(b, (x0 - 1, y1 - 2, .1), (6, 7), 2.4, 14, WALL, (1.1, 3), 6); b.bent([(x1 - 14, y0 + .6, 34), (x1 - .6, 2, 30), (x0 + 6, y1 - .6, 42)], 3, 4)
    if gone: rubble(b, (3, 0, .1), (23, 22), 10, 54, WALL, (1.4, 4.4), 3, 8); rubble(b, (x1 + 1, y0 + 2, .1), (10, 14), 4, 24, WALL, (1.2, 3.4), 5, 2); awning(b, (-16, -29), (-2, -27), 5, 2.4, .8, WINE, .2, .01)
    hull_ = box(x0 + .5, x1 - .5, y0 + .5, y1 - .5); b.casts(hull_ if not ruin else bitten(hull_, [(x1, y0, 20)]), (-1, top - .6 if not gone else 12)); gone or [b.casts(box(*q), (13, 14.5)) for q in ((-17, .2, -28.6, -21), (3.8, 21, -28.6, -21))[:2 if not ruin else 1]]
    return b

def make(name, state='whole'): return finished(cbcnvstr01, state)
