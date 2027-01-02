# The control house of the space port: a long grey block with a brown roof and the army's colour below its edge, and beside both its ends a large dish on a banded tower, which looks straight up. In the ruin both dishes still sit on their necks, one tower leans towards the house; in the rubble that tower lies across the house with its dish on it.
from houses.works_parts import *

GREY, EARTH, TEAL_, MAROON, BOWL = rgb(160, 158, 152), rgb(88, 70, 53), rgb(74, 92, 94), rgb(84, 54, 52), rgb(150, 156, 166)
BLOCK, TOWERS = (-32.8, 21.8, -58.8, 58.8), [(-37.6, -84.6), (-37.6, 84)]
BURNS = {'whole': [], 'damaged': [(-4, -58, 26, 14), (-10, 20, 38, 15), (22, -20, 26, 13), (-16, -30, 38, 11), (-44, -96, 66, 14), (-30, 96, 66, 12), (-30, -84, 20, 11), (-33, 30, 14, 12)],
         'ruin': [(4, -56, 22, 18), (-8, 24, 30, 20), (-10, -28, 36, 18), (22, -10, 20, 16), (22, 40, 24, 16), (-33, 10, 20, 15), (-40, -88, 50, 22), (-34, 88, 30, 18), (-44, 92, 66, 18), (-20, -70, 0, 14)], 'rubble': [(-6, -36, 4, 22), (-6, 4, 4, 22), (-6, 40, 4, 20), (-38, -84, 5, 18), (-38, 84, 5, 18), (26, 10, 0, 13), (-34, -60, 0, 14)]}

def _to(d):
    """Turns what stands upright so that it lies along d"""
    z = unit(V(*d)); x = unit(np.cross(V(0, 1., .2), z)); M = np.eye(4); M[:3, :3] = np.stack([x, np.cross(z, x), z], 1); return M
def patched(c):
    """The bowl: twelve slices in three rings of plates, some paler, some darker"""
    q = np.hypot(c.b, c.c); a = np.arctan2(c.c, c.b) / np.pi * 8; i, k = np.floor(a), np.floor(q / 8.6); who = chances(5, i, k); c.lay(c.all, BOWL * .82, .6); c.col = c.col * (.72 + .56 * who)[:, None]; d = np.minimum(np.abs(a - np.round(a)) * np.pi / 8 * q, np.abs(q / 8.6 - np.round(q / 8.6)) * 8.6); c.col = c.col * (1 - .28 * step(.45, .15, d))[:, None]; blotch(c, 1.08, .88, .1, 4); c.lay(.35 * step(.56, .72, cloud(c.P, .12, 8, 3)), rgb(124, 100, 84)); c.lies -= .25
def bowl(b, x, y, M=None, hurt=0, cut=()):
    """Its dish, rim at 79.6, with the horn on three legs. M: how it leans; cut: (degrees from, to), what is torn out of it"""
    held = b.lean; M = np.eye(4) if M is None else M; b.on('body', lean=M @ put((x, y, 0))); r, z0, z1 = 29.4, 60.4, 79.2; prof = [(z0 + (z1 - z0) * (q / r) ** 1.7, q) for q in np.linspace(0, r, 7)]; inner, outer = lathe([(z, q) for z, q in prof][::-1], 28, 0), lathe([(z - 1.1, q) for z, q in prof[1:]] + [(z1 - .3, r + .5), (z1 + .5, r + .5), (z1 + .4, r - .1)], 28, .15)
    for sh in inner + outer:
        a = np.degrees(np.arctan2(sh.at[:, 2], sh.at[:, 1])) % 360; q = np.hypot(sh.at[:, 1], sh.at[:, 2])
        for u, v in cut: gone = ((a[sh.tri] - u) % 360 < v - u).all(1) & (q[sh.tri].max(1) > r * .5); sh.tri = sh.tri[~gone]
        if hurt: sh.at = sh.at + np.c_[-hurt * (q / r) ** 2 * np.maximum(np.sin(np.radians(a) * 2 + 1), 0), 0 * a, 0 * a]
    b.add(inner, patched, put((0, 0, 0), UP)); b.add(outer, around(sheet_metal(BOWL * .78, .35)), put((0, 0, 0), UP)); steel_ = sheet_metal(rgb(150, 152, 154), .2)
    if hurt < 3: bars(b, [((math.cos(t) * 17, math.sin(t) * 17, 66.5), (math.cos(t) * 2, math.sin(t) * 2, 100.5)) for t in np.radians((90, 210, 330))], 1.5, steel_); b.add(lathe([(98.6, 1.6), (99.4, 3), (105.6, 3), (107, 2), (107.6, 0)], 10, .2), steel_, put((0, 0, 0), UP)); b.add(lathe([(61, 3.4), (62.4, 3.2), (62.8, 0)], 12, .2), steel_, put((0, 0, 0), UP))
    b.cast.append([type(s)(s.at, s.normal, s.at[:, :2], s.tri) for s in lathe([(z0 - 1, 0), (z0, 5), (z1 - 6, r * .76), *([(z1 - .5, r - .6), (z1 - 1.5, r - 1.4)] if hurt < 2.5 else []), (z1 - 7, r * .7), (z0 + 1, 0)], 16, 0)]); [s.__dict__.update(at=(b.lean @ put((0, 0, 0), UP) @ np.c_[s.at, np.ones(len(s.at))].T).T[:, :3]) for s in b.cast[-1]]; b.on('body'); b.lean = held
def open_stair(b, x, y, s, z=21., n=11):
    """A light stair of steel that comes straight up to the tower, its steps free between two rails so that one sees the ground through them, and a landing that lies round a quarter of the tower and touches it. s: 1 or -1, to which side the landing goes"""
    at = lambda u, v, h: (x - u, y + s * v, h); steel_ = sheet_metal(rgb(112, 114, 112), .3); g = np.radians(np.linspace(8, 100, 6)); ring = lambda q: [(q * math.cos(t), q * math.sin(t)) for t in g]
    plan = np.array([at(u, v, 0)[:2] for u, v in [(17, -3.5), (17, .5), *ring(12.8), *ring(8.9)[::-1], (8.4, -3.5)]]); plan = plan if toolbox.turning(plan) > 0 else plan[::-1]
    def floor_(c): c.lay(c.all, rgb(150, 156, 150), .7); hole = (1 - np.maximum(ridges(c.x, 1.5), ridges(c.y, 1.5)) ** 2) * step(.3, .6, c.edge) * (c.N[:, 2] > .5); c.lay(.8 * hole, DARK * 1.1); c.lies -= .45 * hole
    M = put((0, 0, z)); b.add([panel(M, plan), panel(put((0, 0, z - .5)), plan, (), True), rim(M, plan, .5)], floor_)
    def tread(c): c.lay(c.all, rgb(146, 148, 144), .6); c.col = c.col * (.72 + .62 * (c.LN[:, 2] > .5) * (.62 + .38 * step(.3, .5, np.abs(c.b))))[:, None]; c.lies -= .3
    long = lambda t: 32.1 - 15.1 * t; bars(b, [(at(long(t), -3.3, z * t - .1), at(long(t), .3, z * t - .1)) for t in (np.arange(n) + .7) / n], 1.05, tread, .3)
    bars(b, [(at(32.1, v, -.6), at(17, v, z - .3)) for v in (-3.4, .4)], .35, steel_, .9)          # its two strings, the rails over them, the rail round the landing
    bars(b, [(at(long(t), v, z * t), at(long(t), v, z * t + 3)) for v in (-3.4, .4) for t in (.03, .5, 1)] + [(at(32.1, v, h), at(17, v, z + h)) for v in (-3.4, .4) for h in (3, 1.6)], .34, steel_)
    way = [(17, .4), (13, .4), *ring(12.6)[1:]]; bars(b, [(at(*q, z), at(*q, z + 3)) for q in way[1:]] + [(at(*q, z + h), at(*w, z + h)) for q, w in zip(way, way[1:]) for h in (3, 1.6)] + [(at(17, -3.4, z + h), at(9, -3.4, z + h)) for h in (3, 1.6)], .34, steel_)
    bars(b, [(at(16.6, v, -1), at(16.6, v, z - .4)) for v in (-3, 0)] + [(at(*ring(12)[3], -1), at(*ring(12)[3], z - .4))], .6, steel_)
def tower_(b, x, y, side, cut=None, M=None, stair=True):
    """Its foot: a round tower in two colours, the neck, and the stair to it (open_stair). side: 1 or -1, to which side its landing goes. M: how it leans or lies"""
    def rings(c): concrete(rgb(122, 117, 110) * (1 if M is None or stair else .74), None)(c); k = c.s / 7.3; c.lay(.85 * (k % 2 > 1.02), MAROON * (1.15 if M is None or stair else .9)); c.col = c.col * (1 - .3 * np.exp(-((np.abs(k - np.round(k)) * 7.3) / .3) ** 2))[:, None]; c.lay(.4 * step(.52, .7, cloud(np.c_[c.b * .3, c.c * .3, c.a * .05], 1., 5, 2)), rgb(92, 78, 66))
    if cut: torn(b, x, y, 0, cut, 9.4, .55, rgb(140, 120, 112), .7, 5, 20, lid=False); return
    held = b.lean; b.on('body', lean=M); b.add(lathe([(-2, 9.5), (7, 9.5), (7.3, 9), (29, 9), (29.3, 9.5), (36, 9.5), (43.4, 7.4), (43.7, 4.4), (43.7, 0)], 18, .2), around(rings), put((x, y, 0), UP)); b.add(lathe([(43, 4), (56, 3.6), (60.6, 5.4)], 12, .2), sheet_metal(rgb(132, 134, 138), .3), put((x, y, 0), UP)); casts_round(b, x, y, [(-1, 9), (36, 9), (44, 4), (60, 4)]); b.on('body'); b.lean = held; s = side
    if not stair: return
    open_stair(b, x, y, s)

def make(state):
    b = Works(masonry(GREY), state, 1024, BURNS[state]); b.look |= dict(dusty=.25, bright=b.look['bright'] * {'damaged': .95, 'ruin': .78}.get(state, 1.)); breaks(3, 6.4, GREY); hurt, ruin = b.hurt, b.ruin; wall, inside, roof, coping, pipe_ = masonry(GREY, 4.4, 8, 34, 4, .12, 1.15), masonry(GREY * .5, 4, 8), felt(EARTH, 6, 10, 'y', .3, bare_=0.), masonry(rgb(128, 128, 126), 12, 12, seed=8), around_tube(rgb(140, 138, 132)); p = rect(*BLOCK)
    if b.down:
        stumps(b, p, (5, 22), paint=wall, inside=inside, gone=[(-20, -58.8, 16), (21.8, 10, 9), (-32.8, -30, 12), (0, 58.8, 8)], seed=4, gap=16, lean=10, windows=(8.5, 4, [(6.5, 13)])); inside_of(b, p); heaps(b, rgb(168, 146, 118), ((2, -40, .5), (18, 17), 12, 16), ((0, 2, .5), (21, 22), 15, 22), ((-8, 36, .5), (20, 21), 13, 18), ((26, 10, 0), (8, 14), 5, 14), ((-38, -18, 0), (7, 12), 4.5, 12), ((-2, 63, 0), (12, 6), 4, 10), ((4, -63, 0), (12, 6), 4, 10), earth=rgb(158, 110, 66))
        plate(b, rect(-12, 12, -13, 13), put((-8, 12, 17), turned(('x', 14), ('y', -14), ('z', 20))), 1.2, roof, [ragged(2, 2, 4, 3)], [(12, 13, 8), (-12, -13, 6)]); plate(b, rect(-11, 11, -9, 9), put((2, -26, 16), turned(('x', -16), ('y', 12), ('z', -24))), 1.2, roof, (), [(11, -9, 7)], seed=5)
        # The near tower has come down across the house and its dish stands on edge among the rubble; of the further one a stump is left, and its dish lies crumpled before it
        lies = put((-40, -89, 6)) @ _to((.30, .915, .27)) @ put((37.6, 84.6, 0)); tower_(b, *TOWERS[0], -1, M=lies, stair=False); tower_(b, *TOWERS[1], 1, 15)
        bowl(b, *TOWERS[0], lies @ put((*TOWERS[0], 58), turned(('x', 27), ('y', 5))) @ put((-TOWERS[0][0], -TOWERS[0][1], -58)), 2.4, [(60, 100), (232, 262)]); bowl(b, 0, 0, put((-42, 90, 4.5), turned(('x', 158), ('y', 14))) @ put((0, 0, -72)), 9, [(20, 120), (200, 250)]); grate(b, (-69, -78), (-48, -92), 3.6, 1, 10); grate(b, (-66, 104), (-44, 96), 3.6, 1, 12); [b.rod(a, e, .8, rgb(122, 122, 122), 5) for a, e in (((-62, 72, 1), (-44, 66, 8)), ((26, -30, 1), (36, -10, 3)))]; strewn(b, [(-62, -98), (24, -60), (24, 60), (-62, 108)], 34, 13, (GREY, BOWL * .7, rgb(120, 92, 70)), 5); b.casts(EDGE_(BLOCK, -1), (-1, 9)); return b
    b.bites = bites = [] if not hurt else [(4, -58.8, 9, 26), (-32.8, 34, 7, 28)] if not ruin else [(10, -58.8, 17, 15), (21.8, -14, 15, 18), (-32.8, 20, 16, 16), (21.8, 52, 11, 20)]
    k = dict(cols=2, rows=2, post=.8, stone=GREY * .9, glass_=TEAL_, share=.52, hollow=ruin); rows = [(6.5, 14.5), (20.5, 29.5)]
    house(b, p, (-1, 35.4), 1.3, storeys(b, p, 1, 8, rows, lit=0, skip=lambda i, j: i == 3, **k) + storeys(b, p, 3, 8, rows, lit=0, seed=2, skip=lambda i, j: i == 3, **k) + storeys(b, p, 0, 3, rows[1:], lit=0, **k) + [door(0, 27.3, 18, 0, 14, rgb(132, 132, 126), 'roller', frame=.9)] + storeys(b, p, 2, 3, rows, lit=0, seed=1, **k) + [door(1, 46, 6, 18, 28, rgb(96, 100, 98), frame=.5), door(3, 46, 6, 18, 28, rgb(96, 100, 98), frame=.5)], bites, wall, inside)
    for s, n in ((1, 4), (3, 4)): piers(b, p, s, [1.2 + (side_of(p, s) - 2.4) * i / n for i in range(n + 1)], 2.2, .5, (-1, 34.6), wall)
    holes = [] if not hurt else [ragged(-8, 22, (8, 9), 4, 13)] + [ragged(-8, -28, (9, 9), 5, 13)] * ruin; b.roof(EDGE_(BLOCK, .9), 36.4, 1.9, 2.2, .6, bites, holes, roof, coping); hurt and (b.floor(EDGE_(BLOCK, -1.4), 28, rgb(44, 38, 34), fine=.3), b.rods([((-31, y, 34), (20, y, 34)) for y in (18, 26)], .5, rgb(70, 54, 42))); ruin and inside_of(b, p, (17,), [(x, y, r + 3, h) for x, y, r, h in bites]); b.casts(EDGE_(BLOCK, .3), (-1, 38.4 if not ruin else 33))
    # The army's colour: a band below the coping, where the wall still stands
    army_band(b, EDGE_(BLOCK, .5), 35.9, 4.6, .55, bites)
    # Boxes, hoods and pipes on the roof, landings with stairs on both long sides
    boxes_ = [(-2.5, -36), (-8, 37.5), (-8, 13)]; [box_vent(b, (x, y, 36.4), (7, 6, 4), 0, sheet_metal(rgb(140, 138, 132), .2)) for x, y in boxes_[:1 if ruin else 3]]; hood(b, [put((x, y, 36.4)) for x, y in ((-23.5, -48.5), (10.5, 37.5), (5.5, 49.5))[1 if hurt else 0:]], (7, 7, 3.2), sheet_metal(rgb(140, 138, 132), .2)); cowls(b, [(4.5, -16.5, 36.4), (10.5, -16.5, 36.4)], .9, 2.6)
    if not ruin: [b.tube([(x0, y, 38.4), (x1, y, 38.4), (x1, y, 33)], .5, pipe_, 5) for x0, x1, y in ((1, 22.6, -36), (-11.5, -33.6, 37.5), (-11.5, -33.6, 12.5))]
    for x, s, y0, y1 in ((25.6, 1, -39, -4), (-36.6, -1, 2, 37)): (ruin and s > 0) or (grate(b, (x, y0), (x, y1), 5, 18), grate(b, (x + s * 1.2, y0 + 12), (x + s * 1.2, y0 + 30), 2.6, 0, 18, both=False), bars(b, [((x + s * 2, y, -1), (x + s * 2, y, 18)) for y in (y0 + 1, (y0 + y1) / 2, y1 - 1)], .7))
    for i, ((x, y), s) in enumerate(zip(TOWERS, (-1, 1))):
        if not ruin: tower_(b, x, y, s); bowl(b, x, y, None if not hurt else put((x, y, 60), turned(('x', 9 * s), ('y', -7))) @ put((-x, -y, -60)), 0 if not hurt else 2, () if not hurt else [(60, 100)]); continue
        # Both dishes stay on their necks: the near tower leans towards the house and its dish hangs over further, the other one is torn
        if i == 0: M = put((x, y, -2), turned(('y', 13), ('x', -3))) @ put((-x, -y, 2)); tower_(b, x, y, s, M=M); bowl(b, x, y, M @ put((x, y, 57), turned(('y', 15), ('x', -7))) @ put((-x, -y, -57)), 2.9, [(10, 42), (150, 170)])
        else: tower_(b, x, y, s); bowl(b, x, y, put((x, y, 57), turned(('x', 10), ('y', -6))) @ put((-x, -y, -57)), 2.4, [(200, 236)])
    if hurt: strewn(b, [(-52, -96), (22, -59), (22, 59), (-52, 96)], 14 if not ruin else 30, 11, (GREY, BOWL * .7, rgb(120, 92, 70)), 5); heaps(b, GREY, ((4, -64, 0), (9, 4.5), 2.8, 12), ((-37, 36, 0), (4, 8), 2.2, 9), *([((12, -65, 0), (14, 8), 6, 18), ((27, -14, 0), (8, 14), 5.5, 18), ((-39, 20, 0), (8, 13), 5, 14), ((27, 50, 0), (7, 9), 4, 10), ((-12, 24, 18), (9, 10), 5, 10)] if ruin else [])); b.bent([(2, -58, 30), (8, -58, 30)] if not ruin else [(-2, -58, 24), (22, -24, 26), (22, -4, 24), (-33, 10, 26)], 2, 4)
    return b

KINDS = kinds(cbbaikgrnd=make)
