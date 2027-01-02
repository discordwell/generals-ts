# Two small houses of the old town that stand alone:
#   cbtsmlapt (MogadishuSmallApartment)   narrow and high, pale plaster over a foot of red tiles, another door on each side, arches with cloth shutters, a T of pipes for air on its roof
#   cbtarchse (MogadishuArchedHouse)      golden, open below with two great arches through which one sees its hall; on its roof a shed with a slanting roof of red tiles, and a chimney
from houses.arab_rubble import *
from houses.arab_domes import deepset

RED_, ROSE_ = rgb(108, 70, 62), rgb(156, 130, 112)
GOLD, GOLDEN_ROOF = rgb(188, 149, 82), rgb(168, 126, 66)
NARROW, ARCHED, SHED = box(-12.9, 12.9, -12.2, 13.7), box(-20.2, 20.2, -15.3, 15.3), box(3.4, 17.8, .1, 12.8)
STATES = {
    ('cbtsmlapt', 'damaged'): dict(hurt=[(12.9, 13.7, 7, 26), (-8, -12.2, 4, 30.4)], holes=[ragged(6.4, -6.4, (3.4, 3), 4, 10)], scars=[(-3, 13.7, 17, 4), (-12.9, -3, 16, 4)], soot=[(6, -6, 34, 8), (11, 11, 31, 11), (-8, -12, 31, 7), (4, -13, 22, 9), (-3, 15, 21, 9), (-14, -3, 20, 9), (9, -13, 9, 7)], strewn=[(14, 15, (6, 5), 2.2, 12), (-9, -14, (4, 3), 1.2, 7)]),
    ('cbtsmlapt', 'ruin'): dict(hurt=[(12.9, 13.7, 7, 25)], holes=[], scars=[(0, 13.7, 14, 4)], soot=[(6, -8, 30, 15), (-11, 12, 26, 12), (0, 15, 20, 10), (13, 4, 20, 13)], strewn=[(15, -4, (6, 8), 3.2, 14), (-14, 15, (7, 6), 2.8, 13)]),
    ('cbtarchse', 'damaged'): dict(hurt=[(-20.2, -15.3, 8, 15), (20.2, 15.3, 6, 18), (-4, 15.3, 4, 22)], holes=[ragged(-9, 1, (5, 4.4), 4, 10)], scars=[(20.2, -7, 18, 4), (-12, 15.3, 17, 4)], soot=[(-9, 1, 25, 12), (-17, -13, 22, 12), (18, 13, 24, 10), (20, -7, 20, 9), (-12, 16, 20, 9), (4, -14, 25, 8), (8, 5, 37, 6)], strewn=[(-21, -17, (7, 6), 2.6, 13), (21.5, 17, (5, 5), 1.8, 9)]),
    ('cbtarchse', 'ruin'): dict(hurt=[(-20.2, -15.3, 9, 13), (20.2, 15.3, 8, 15)], holes=[], scars=[(20.2, -7, 16, 4), (-4, 15.3, 20, 4)], soot=[(-6, 2, 25, 12), (-17, -13, 20, 14), (17, 13, 22, 12), (20, -7, 19, 10), (-4, 16, 21, 10), (0, -15, 16, 9), (12, -14, 22, 8)], strewn=[(-21.6, -17, (8, 8), 3.4, 17), (21.5, 17, (6, 6), 2.2, 11), (0, -18, (5, 4), 1.8, 9)]),
}
GONE = {'cbtsmlapt': ((), (), ('PLANE06',), ('PLANE10',)), 'cbtarchse': (('RAILINGS AND GR', 'CBTARCHSE', 'MESH01'), ('RAILINGS AND GR',), ('PLANE14', 'RAILINGS AND GR'), ('PLANE14',))}
one = lambda w, low, h, arch=0.: [Opening(0, 0., w, low, low + h, arch, None, 0., None)]
def prepare(house, state, paint):
    plain = {'held': 'whole', 'held_damaged': 'damaged'}.get(state, state); b = Home(house, paint, state, GONE[house][('whole', 'damaged', 'ruin', 'rubble').index(plain)]); H = STATES.get((house, b.state), {}); b.soot = H.get('soot', []); return b, H
def make(house, state='whole'): return (apartment if house == 'cbtsmlapt' else arched)(state)

@functools.cache
def shuttered_(wide, high, light=True):
    """One half of the great window: dark blue shutters of slats below a dark fan, and all of it lit by night"""
    def fill(c, u, v): louvres(c, u, v, wide, high * .7, PAINTS['teal'], 1); up = step(high * .68, high * .72, v); c.lay(up, rgb(28, 26, 26)); c.lies -= 1; light and setattr(c, 'glow', c.glow + GLOW_ * (1.05 * up + .8 * (1 - up) * (.45 + .55 * step(.2, .5, ridges(v, .95))))[:, None])
    return fill
@functools.cache
def portal(wide, high, colour='brown', light=True):
    """A door of two wings below a round window in an arch"""
    def fill(c, u, v):
        m, x = high - wide / 2 - .3, np.abs(u - wide / 2); leaf(wide, high, colour, 2)(c, u, v); top = (v > m + .5) * (np.hypot(x, v - high + wide / 2) < wide / 2 - .45); c.lay(v > m, PAINTS[colour] * .55); c.lay(top , rgb(44, 54, 60)); c.lay(top * step(.12, .05, np.abs((u / wide * 3) % 1 - .5) * wide / 3), PAINTS[colour] * .6)
        if light: c.glow = c.glow + GLOW_ * (.9 * top)[:, None]
    return fill
@functools.cache
def bright(wide, high, light=True):
    """Four panes between thin bars: by night two small lit squares side by side, the first that one sees of this house from the front"""
    def fill(c, u, v):
        bar = np.maximum(step(.3, .18, np.minimum(np.abs(u - wide / 2), np.abs(v - high * .55))), step(.22, .1, np.minimum(np.minimum(u, wide - u), np.minimum(v, high - v)))); c.lay(c.all, rgb(40, 42, 42)); c.lay(.35 * step(2.2, 0, np.abs(u * .8 + v - high)), rgb(112, 120, 118)); c.lay(bar, PAINTS['pale'] * .85); c.lies -= 1; light and setattr(c, 'glow', c.glow + V(1., .92, .10) * (1.2 * (1 - .5 * bar))[:, None])
    return fill
def duct(b, a, e, wide=2.3, high=2.2, colour=rgb(196, 184, 146)):
    """A square pipe of sheet for air that lies on the roof"""
    a, e = V(*a), V(*e); M = along(a, e); l = np.linalg.norm(e - a); b.box((0, l), (-wide / 2, wide / 2), (0, high), lambda c: (metal(colour, 5, .2)(c), np.multiply(c.col, (1 - .3 * np.exp(-((((c.a + l / 2) / 3.1) % 1 - .5) * 3.1 / .12) ** 2))[:, None], out=c.col)), at=[M], w=.15)
def ducts(b, z, colour=rgb(196, 184, 146), since=None):
    """The T of pipes on the roof by which one knows this house from above: one along the back with its end bent down to the roof, one from its middle to the front, bent down too. It stays when the house is hit"""
    duct(b, (-6.6, 7.6, z), (5.2, 7.6, z), colour=colour); duct(b, (4.6, 7.9, z + .1), (9., 4.6, z - 1.5), colour=colour); duct(b, (-1.2, 6.5, z), (-1.2, -2.8, z), colour=colour); duct(b, (-1.2, -2.5, z + .1), (-1.2, -6.4, z - 1.5), colour=colour)
def torn_duct(b, a, e, colour, seed=1, wide=2.5, high=2.3):
    """A piece of them in the ruin: an open square tube of pale sheet, torn aslant at both ends, black inside"""
    a, e = V(*a), V(*e); M = along(a, e); l = np.linalg.norm(e - a); g = np.random.default_rng(seed); w, h = wide / 2, high / 2; ring = [(-w, -h), (w, -h), (w, h), (-w, h)]; cut = [g.uniform(0, 1.8, 4), l - g.uniform(0, 1.8, 4)]
    for i in range(4):
        j = (i + 1) % 4; q = np.array([(cut[0][i], *ring[i]), (cut[0][j], *ring[j]), (cut[1][j], *ring[j]), (cut[1][i], *ring[i])]); n = V(0, *unit(V(ring[i][0] + ring[j][0], ring[i][1] + ring[j][1]))); b.add([face(q if np.cross(q[1] - q[0], q[2] - q[0]) @ n > 0 else q[::-1], n)], metal(colour, 5, .1), M, fine=1.1); b.add([face(q if np.cross(q[1] - q[0], q[2] - q[0]) @ n < 0 else q[::-1], -n)], rgb(34, 30, 27), M, fine=.4)
def apartment(state):
    wall, brick, ROOF, TOP = rgb(194, 184, 146), rgb(148, 118, 88), 33.1, 35.2; coat = lambda top: plastered(wall, top, 9, .28, brick, 1.2, None, .36, .4); b, H = prepare('cbtsmlapt', state, coat(TOP - 1))
    if state == 'rubble': return narrow_heap(b, coat(TOP - 1), wall, brick)
    hurt, bare, on = H.get('hurt', []), not b.hurt, b.state in ('whole', 'damaged'); heaps(b, H.get('strewn', []), wall * .8); top = TOP; tar = tarred(rgb(112, 104, 78), 7, (9, 1), bare=0.); P = NARROW; z = (-2, TOP - .7)
    X, Y, X_, Y_ = lambda x: x + 12.9, lambda y: y + 12.2, lambda x: 12.9 - x, lambda y: 13.7 - y; w = lambda s, a, wide, low, high, arch, f, deep=.8, frame=0.: opening(s, a, wide, low, low + high, arch, deep, f if bare else smashed(wide, high, on, 'brown' if arch else 'pale', int(a) + s, arch=arch), frame)
    small = lambda s, a, low, k=True: w(s, a, 4.2, low, 3.2, 0., bright(4.2, 3.2, on and k), .25, .3)          # they lie nearly in the wall, as the original's that are only painted there: in a match one looks along the side walls, and of a deep window one sees its reveal and nothing else
    holes = [small(0, X(-6.4), 23.4), small(0, X(6.4), 23.4), *(small(3, Y_(y), 7.6, k) for y, k in ((8.2, True), (.2, False), (-7.6, True))), *(w(3, Y_(y), 3.8, 20.4, 7.2, 1.9, lattice(3.8, 7.2, on and k), .25) for y, k in ((7, True), (-5, True))), *(w(1, Y(y), 3.5, 18, 7, 1.75, shuttered_(3.5, 7, on), .15) for y in (-2, 2.2)),
             *(w(2, X_(x), 2.5, 20, 5.6, 1.25, lattice(2.5, 5.6, on and k), .3) for x, k in ((7.6, True), (0, False), (-7.6, True))), *(w(2, X_(x), 2.2, 29.4, 2., 0., glazed(2.2, 2, (2, 1), on and k), .5) for x, k in ((7.6, False), (0, True), (-7.6, True)))]
    doors = [(opening(0, X(0), 7.4, .1, 12.6, 3.7, 1.4, leaf(7.4, 12.5, 'brown', 2)), 11, 15.4), (opening(1, Y(-6.6), 7.2, .1, 10.4, 3.6, 1.1, leaf(7.2, 10.3, 'red', 1)), 0, 0), (opening(2, X_(0), 9.8, .1, 15.6, 4.9, 1.6, portal(9.8, 15.5, 'red', on)), 13.6, 18.4)]
    holes = left(P, z, holes, hurt); spared(b, P, z, [q[0] for q in doors], hurt); gates = [q for q in doors if left(P, z, [q[0]], hurt)]; deep = ROOF if bare else 1 if b.state != 'damaged' else 19
    b.walls(P, z, 1.5, holes + [q[0] for q in gates], hurt, low=min(deep, top - .3), w=.5, paint=torn(coat(top - 1), hurt, top, brick, H.get('scars', [])) if b.hurt else coat(top - 1), inside=within(plastered(wall * .62, bare=.5), ROOF) if on else plastered(wall * 1.2, bare=.3, brick=brick), sharp=1.3)
    for q, W, T in gates: W and surround(b, [spot(P, z, q.side, q.at, 0)], W, T, one(q.wide, .1, q.high - .1, q.arch), TERRA * 1.05, rgb(172, 146, 120), out=.5, edge=1.2)
    framed = [q for q in ((1, Y(.1), 16.2, 11.4, 11), ) if left(P, z, [opening(q[0], q[1], q[3], q[2], q[2] + q[4])], hurt)]; [surround(b, [spot(P, z, s, a, low)], W, T, [Opening(0, d, 3.5, 1.8, 8.8, 1.75, None, 0., None) for d in (-2.1, 2.1)], TERRA, rgb(176, 148, 122), out=.2, edge=1.5) for s, a, low, W, T in framed]
    foot_(b, P, 4.5, .4, [(q.side, q.at - (W or q.wide) / 2, q.at + (W or q.wide) / 2) for q, W, T in gates], hurt, top, glazed_tiles(RED_, ROSE_))
    sills(b, P, z, [q for q in holes if q.wide < 3.45 and q.side != 1], 0, SILL, .4, .6, .6)
    if b.state == 'ruin':           # its walls stand, black all over, and the charred roof hangs in them at a slant
        gone = [(x, y, r * 1.02) for x, y, r, h in hurt]; [worn(b, q, (TOP - .9, TOP), 1.9, 0, .35, 0, False, (), .2, 9., .7, aged(rgb(150, 140, 110)), low=TOP - 1.2, seed=5) for q in toolbox.runs(shrink(P, -.2), gone)]; b.floor(shrink(P, 1.4), 1, gloom, fine=.4)
        q = np.r_[[(-11.4, -6), (-11, 12.4), (11, 12), (11.4, -3)], jagged([(11.4, -3), (7, -9), (3, -5), (-2, -13), (-6, -7.5), (-11.4, -6)], 4, 1.4)[1:-1]]; M = put((0, .6, 21.5), turned(('y', 19), ('x', 27))); char = burnt(lambda c: (tar(c), c.lay(c.LN[:, 2] < .5, brick * .3), np.multiply(c.col, 1.15, out=c.col)), .66, 15, .10); b.add([panel(M, q), rim(M, q, 1.)], char); b.add([panel(M @ put((0, 0, -1)), q, (), True)], SOOT, fine=.3)
        b.rods([(tuple((M @ (x, -9 - l, .5, 1))[:3]), tuple((M @ (x, 3, -1.5, 1))[:3])) for x, l in ((-8, .5), (-4, 2.6), (4.4, 2.2), (8.6, 1))], .5, rgb(40, 32, 26), 5); b.rods([((-8, 9, 24), (-10.6, 10.6, 37)), ((4, -6, 16), (8, -9, 30))], .45, rgb(40, 32, 26), 5)
        b.casts(shrink(P, .8), (0, 24)); all_burnt(b, .42, 12, size=.07); grimy(b, TOP, .46); n = len(b.pieces); pale = rgb(214, 204, 172)          # what was the T stands up out of it, broken in three
        torn_duct(b, (-2.6, 1.4, 21.6), (-7.4, 8., 33.5), pale, 1); torn_duct(b, (-7.8, 7.6, 32.6), (.6, 10.4, 35.2), pale, 2); torn_duct(b, (-1.4, 2.8, 23.4), (3.6, 7.4, 29.6), pale, 3); torn_duct(b, (-10.6, 3, 24), (-9.6, 4, 32.5), pale, 4, 1.9, 1.6); all_burnt(b, .36, 21, n, .30); yields(b, (-12.9, -4, 4, 12.9), (-12.2, -3, 5, 13.7), ((-.5, -1.5, -1, -2.5), (-1, -2, -2, -4), (-1, -1.5, -2, -3), (-.3, -1, -1.5, -.5)), (0, 12, 24, 36), 35, lambda x, y, h: (3.6 * h * (1.1 if x > 0 else .25), 1.6 * hump(h) * (y > 8))); return b
    roof_of(b, P, ROOF, TOP, 1.9, hurt, H.get('holes', []), burnt(tarred(rgb(186, 170, 126), 7, (9, 1), bare=0.), .40, 12, .10) if b.hurt else tar, rgb(200, 190, 152))
    n = len(b.pieces); ducts(b, ROOF); pipes = (n, len(b.pieces)); cooler(b, (-8, 7.6, ROOF), (2.9, 5, 2.9)); boxes_(b, [spot(P, z, 0, X(6.6), 24.8, 0, .1)], (3.8, 2.1, 1.5), rgb(150, 142, 118)) if bare else None
    if bare: barrel(b, (7.4, -6.4, ROOF), 1.9, 3.2, ZINC * .82); b.held or mat(b, (-7, -5.4, ROOF), (3.4, 5.6), 8, rgb(88, 92, 104))
    if b.hurt: b.floor(bitten(shrink(P, 1.3), reach(hurt, deep, TOP, .9), 5), deep, gloom, fine=.4)
    if b.held: nailed(b, P, z, [q[0] for q in gates], bites=hurt, most=10, colour=rgb(118, 94, 60)); manned(b, [(-11.4, -13.8, -4.6, -13.8), (4.6, -13.8, 11.8, -13.8), (14.4, -1, 14.4, 13), (-12.4, 15.2, -7, 15.2), (7, 15.2, 12.4, 15.2), (-14.4, 13, -14.4, -12)], 3)
    b.casts(shrink(P, .8), (0, 34)); b.hurt and grimy(b, TOP, .32, .9)
    if b.hurt:
        for p in b.pieces[slice(*pipes)]: p.paint = burnt(metal(rgb(214, 204, 172), 5, .1), .42, 21, .30)
    return b

def narrow_heap(b, coat, wall, brick):
    """Its foot of red tiles with the red door still stands round it, higher towards the back; in it lie the burnt roof and the pipes, and three black pieces of its upper walls stand up"""
    tile = glazed_tiles(RED_, ROSE_); k = dict(coat=as_wall(lambda c: (coat(c), (lambda held: (tile(c), setattr(c, 'col', held + (c.col - held) * step(8.6, 8.4, c.z)[:, None])))(c.col.copy()))), brick=brick, inside=as_wall(plastered(wall * .8, bare=.4, brick=brick))); F = [((-11, 11), (-10, 12))]; on = mound(b, F, [(0, 1, 14, 14, 7.6)], spoil(wall * .7, brick, 3), level=1.4, over=3., seed=4); tar = tarred(rgb(112, 104, 78), 7, (9, 1), bare=0.); door = lambda w, h, f: dict(holes=[Opening(0, 0., w, .1, h, w / 2, None, 0., None)], fill=lambda b: f, size=None, deep=1.2)
    shard(b, at_wall((-13, -12.4), (12.9, -12.2), -4, -1, 3.6), [(0, 13.4), (5, 11.6), (8, 14), (17, 14.6), (21, 11.4), (25.9, 12.6)], [(12.9, 0, door(7.4, 12.6, leaf(7.4, 12.5, 'red', 2)))], **k, seed=4)
    shard(b, at_wall((12.9, -12.2), (12.9, 13.7), 5, 0, 3.6), [(0, 12.4), (6, 15), (10, 21.6), (14, 22.6), (17, 15), (22, 12), (25.9, 8)], [(5.6, 0, door(7.2, 10.4, leaf(7.2, 10.3, 'red', 1)))], **k, seed=5); shard(b, at_wall((12.9, 13.7), (-12.9, 13.7), 4, 0, 3.6), [(0, 8), (6, 11), (12, 9), (18, 12), (25.8, 9)], (), **k, seed=6)
    shard(b, at_wall((-12.9, 13.7), (-13, -12.4), 3, 0, 3.6), [(0, 9), (6, 13), (12, 20), (16, 18.6), (20, 13), (26.1, 12.6)], (), **k, seed=7); black = dict(k, coat=burnt(as_wall(coat), .85, 9), inside=burnt(as_wall(plastered(wall * .8, bare=.4, brick=brick)), .6, 8))
    for (x, y), t, l, h, d in (((-3.6, 2), 24, 5.6, 12.4, -7), ((4.4, -1.4), -18, 6, 12.6, 8), ((8, 6), 66, 5, 8, -10)): q = np.radians(t); u = V(np.cos(q), np.sin(q)) * l / 2; shard(b, at_wall(V(x, y) - u, V(x, y) + u, d, 0, -on(x, y)), [(0, h * .5), (l * .3, h), (l * .62, h * .92), (l, h * .4)], (), **black, foot=-4, seed=int(l * 10), cast=False)
    slabs(b, on, [(-3, 5, 15, 12, 20, 13, -9, 1.4, 2), (5, -7, 12, 8, -24, -12, 8, 1.2, 4)], tar, brick * .6); duct(b, (-9, -4, on(-9, -4) + 1), (-1, -8, on(-1, -8) + 2)); sticks(b, on, [(-8, 6, 0, -10, 9, 11), (2, 8, 0, 6, 11, 10), (8, -4, 0, 10, -9, 8)], .45, rgb(40, 32, 26)); all_burnt(b, .24, 10); b.soot = [(2, 2, 9, 9)]; grimy(b, 14, .22)
    stones(b, lambda x, y: on(x, y) if abs(x) < 13 and abs(y) < 13 else 0., [((-13, 13), (-12, 14))], (wall, brick, wall * .6), 8, (1.4, 3.4), seed=6, small=14, spread=6., scrap=10.); return b

# ---------------------------------------------------------------- the house with the two arches
ARCHES = [(-7.4, 10), (7, 10)]
def arched(state):
    brick, ROOF, TOP = rgb(150, 104, 62), 24., 26.9; GOLD, GOLDEN_ROOF = (globals()[q] if state != 'ruin' else w for q, w in (('GOLD', rgb(150, 132, 92)), ('GOLDEN_ROOF', rgb(146, 130, 82)))); coat = lambda top: plastered(GOLD, top, 11, .3, brick, 1.18, None, .3, .35); b, H = prepare('cbtarchse', state, coat(TOP - 1))
    if state == 'rubble': return arched_heap(b, coat(TOP - 1), brick)
    hurt, bare, on = H.get('hurt', []), not b.hurt, b.state in ('whole', 'damaged'); heaps(b, H.get('strewn', []), GOLD * .8); top = TOP; P = ARCHED; z = (-2, TOP - .7); tar = tarred(GOLDEN_ROOF, 6, (12, 1), GOLDEN_ROOF * 1.15, 0.); tile = glazed_tiles(rgb(72, 76, 96), rgb(128, 110, 92)); hale = lambda top: plastered(GOLD, top, 11, 0, brick, 1.18, None, .3, .35)          # on so small a wall one patch of bricks is an eye
    X, Y, X_, Y_ = lambda x: x + 20.2, lambda y: y + 15.3, lambda x: 20.2 - x, lambda y: 15.3 - y; f = lambda wide, high, k=True: smashed(wide, high, on and k) if b.hurt else deepset(wide, high, on and k)
    great = [opening(0, X(x), w, .1, 18.2, -5.2, None) for x, w in ARCHES]; holes = [opening(1, Y(y), 2.8, 10, 15, 0., .06, f(2.8, 5, k), 0.) for y, k in ((-7.6, True), (6.2, True))] + [opening(3, Y_(y), 3, 9.6, 14.8, 0., .06, f(3, 5.2, k), 0.) for y, k in ((7.3, True), (-5.2, False))] + [opening(2, X_(x), 3.6, 6, 12, 1.8, .7, panes_(3.6, 6, 'teal', on and k), 0.) for x, k in ((14, True), (-14, True))]; door_ = [opening(2, X_(0), 8, .1, 16, -4, 1.1, leaf(8, 15.9, 'teal', 2), 0.)]
    great, holes, door_ = spared(b, P, z, great, hurt), left(P, z, holes, hurt), spared(b, P, z, door_, hurt); deep = ROOF - 1 if bare else ROOF - 1 if b.state == 'damaged' else 1
    b.walls(P, z, 2.2, great + holes + door_, hurt, low=.4, w=.5, paint=torn(coat(top - 1), hurt, top, brick, H.get('scars', [])) if b.hurt else coat(top - 1), inside=hall, sharp=1.3)
    b.floor(shrink(P, 2), .35, hall, fine=.9)
    stone = aged(mix(GOLD, rgb(226, 196, 140), .55))
    # round columns before the piers, in pairs, that carry the mouldings round the arches and the frame over them
    free = lambda x, r=.8: all(np.hypot(x - q[0], -15.3 - q[1]) > q[2] * r for q in hurt); posts = [x for x in (-14.9, -13.35, -1.05, .55, 13.05, 14.6) if free(x) and (on or x != .55)]; b.share(tank.lathe([(-1, 1.), (.5, 1.), (.9, .74), (12., .66), (12.3, .98), (13.3, 1.08), (13.3, 0)], 8, .1), stone, [put((x, -15.9, 0), UP) for x in posts], fine=.8)
    for (x, w) in ARCHES:
        if not left(P, z, [opening(0, X(x), w + 2, 1, 20)], hurt): continue
        ring = toolbox.o_loop(opening(0, 0, w, 0, 18.1, -5.2), 1)[2:]; c0 = V(0, 12.9); M = spot(P, z, 0, X(x), 0)
        for off, r_, out in ((.55, .55, .25), (1.75, .36, .2)): q = np.array([c0 + (p - c0) * (1 + off / (w / 2)) for p in ring]); b.share(toolbox.soft(men.pipe([(*p, out) for p in q], [r_] * len(q), 5, up=(0, 0, 1)), True), stone, [M], fine=.8)
    if on: standing(b, [spot(P, z, 0, X(0), 20.6)], (-16.2, 16.2), (0, 1.1), (-.2, .8), stone, .2); [free(x) and standing(b, [spot(P, z, 0, X(x), 0)], (-.5, .5), (-1, 20.7), (-.2, .6), stone, .15) for x in (-16.2, 16.2)]
    carved = [spot(P, z, 2, X_(x), 13.4) for x in (14, -14) if left(P, z, [opening(2, X_(x), 7, 13, 24)], hurt)]; standing(b, carved, (-3, 3), (0, 10.2), (-.2, .45), scrolls, .12, fine=1.1) if carved else None
    for s, ys in ((1, (-7.6, 6.2)),): fr = [spot(P, z, s, Y(y), 7) for y in ys if left(P, z, [opening(s, Y(y), 9, 6.4, 19)], hurt)]; fr and surround(b, fr, 9.4, 12.4, one(2.8, 3, 5), rgb(112, 92, 90), rgb(190, 176, 160), GOLD * 1.02, .1, 2.)
    if door_: surround(b, [spot(P, z, 2, X_(0), 0)], 14, 19.4, one(8, .1, 15.9, -4), rgb(168, 124, 68), rgb(206, 168, 104), GOLD * 1.05, .5, 1.4)
    foot_(b, P, 3, .4, [(q.side, q.at - q.wide / 2 - 1.8, q.at + q.wide / 2 + 1.8) for q in great + door_], hurt, top, tile)
    roof_ = lambda holes: roof_of(b, P, ROOF, TOP, 2.1, hurt, holes, tar, rgb(200, 160, 94) if on else rgb(128, 112, 78)); dim = lambda c: c.lay(c.all, GOLD * .22)
    roof_(H.get('holes', [])); b.add([panel(put((0, 0, ROOF - 1.2)) @ np.diag([1, -1, -1, 1.]), [(x, -y) for x, y in shrink(P, 2)][::-1])], dim, fine=.3); shed(b, hale, on, bare_=[(12, 5, 37, 4)] + ([(7, 10, 37, 4), (14, 11, 36, 3)] if not on else []) if b.hurt else (), tone=None if on else rgb(96, 62, 44))
    chimney_(b, (-16, 9.4, ROOF - .1))
    if bare: drums(b, [(-16.4, -9.6, ROOF)], rgb(128, 84, 56), 1.5, 3.1, True); b.held or washing(b, (-13.4, -6, ROOF), (.6, 7, ROOF), 4.2, [(2, 3.8, 3), (7, 2.8, 2.6), (11, 4, 3.2)], seed=10)
    if b.held: nailed(b, P, z, great, bites=hurt, most=12, colour=rgb(138, 126, 104)); b.breastwork([(-1.6, 9.4), (-12., 5.4), (-12.4, -10.2)], 4, ROOF, 1.62, 3.4, 4.7, .3, rgb(198, 182, 140)); manned(b, [(-12.4, -13.6, -2.8, -13.6), (2.2, -13.6, 11.8, -13.6)], 3)
    b.casts([(x, y) for x, y in box(-19, 19, -3, 14.4)], (0, 25)); b.casts(box(-19, 19, -14.4, -3), (19, 25)); b.casts(box(4, 17.2, .8, 12.2), (23, 35)); b.hurt and grimy(b, lambda P: np.where(P[:, 2] > 27.2, 37., TOP), .58 if on else .44); on or all_burnt(b, .36, 9, size=.07)
    if b.state == 'ruin': yields(b, (-20.2, -8, 3, 10, 20.2), (-15.3, -5, 5, 15.3), ((-4, -3, -2, -3, -5), (-5, -7, -5, -4, -4), (-4, -7, -6, -4.5, -3), (-3, -4, -4, -4, -6)), (0, 8, 18, 24, 27, 38), 24, lambda x, y, h: (-1.8 * min(h, 1.3), -1.6 * hump(h) * (y < -10) * (abs(x) > 3)), lambda x, y, z: ((z - 24) * .14, -(z - 24) * .10, 0))
    return b
def hall(c):
    """The hall behind the arches: blue black, a little light on its walls, and on the floor the sun that falls in through the arches, no farther than it does at noon"""
    tiles_ = glazed_tiles(rgb(40, 42, 54), rgb(58, 56, 66), 4.4); tiles_(c); up = np.abs(c.N[:, 2]) < .6; c.lay(.5 * c.all, rgb(24, 26, 34)); c.lay(.4 * up * step(9, 14, c.z) * step(.3, .14, np.abs((c.t / 3.4) % 1 - .5)), rgb(70, 60, 52)); d = c.y + 15.3; lit = np.max([step(w / 2 + .3, w / 2 - .5, np.abs(c.x - x + d * .75)) for x, w in ARCHES], 0) * step(6.2, 4.4, d + .8 * np.sin(c.x * .9)) * ~up; c.lay(.85 * lit, rgb(150, 126, 92)); c.lay(.35 * ~up * step(5, 2, d) * (1 - lit), rgb(74, 66, 60)); c.lies -= 1; above = step(24.1, 24.4, c.z)[:, None]; c.col = c.col * (1 - above) + GOLD * .74 * above
def arched_heap(b, coat, brick):
    """The back wall with its blue gate still stands askew, highest at one corner, and of the front one of the two great arches; between them lie the golden roof, the red tiles of its shed and the blue shutters"""
    k = dict(coat=as_wall(coat), brick=brick, inside=as_wall(plastered(GOLD * .7, bare=.5, brick=brick))); F = [((-18, 18), (-13, 13))]; on = mound(b, F, [(-3, 2, 17, 13, 8), (10, 4, 13, 11, 8.6)], spoil(GOLD * .9, brick, 3), level=1.4, seed=5); tar = tarred(GOLDEN_ROOF, 6, (12, 1), GOLDEN_ROOF * 1.15, 0.); win = lambda: pane_of(2.8, 5, lattice(2.8, 5, False), frame=.6)
    shard(b, at_wall((20.2, 15.2), (-20.2, 15.4), 4, 0, .6), [(0, 25.6), (4, 26.9), (9, 24), (16, 21.6), (26, 20.4), (31, 16), (36, 13.6), (40.4, 8)], [(20.2, 0, dict(holes=[Opening(0, 0., 8, .1, 16, -4, None, 0., None)], fill=lambda b: leaf(8, 15.9, 'teal', 2), size=(14, 19.4), deep=1.1, one=rgb(168, 124, 68), two=rgb(206, 168, 104), edge=1.4))], **k, seed=5)
    shard(b, at_wall((20.2, -15.3), (20.2, 15.2), 5, 0, .4), [(0, 17), (6, 15.6), (12, 12), (18, 15), (24, 21), (30.5, 26)], [(7.7, 7, win()), (21.5, 10, win())], **k, seed=6); shard(b, at_wall((-20.2, 15.4), (-20.6, -14), 9, 0, .6), [(0, 9), (7, 11.6), (14, 8), (21, 9), (29.4, 3)], (), **k, seed=7)
    M = at_wall((-3.4, -15.3), (20.2, -15.3), -4, 0, 4.4); shard(b, M, [(0, 5), (1.6, 14), (3.4, 20.6), (9, 23), (16, 21.4), (19, 22.6), (23.6, 21.4)], [(10.4, 0, hole_of(10, 18.1, 0., -5.2))], **k, seed=8); stone = aged(mix(GOLD, rgb(226, 196, 140), .55)); b.share(tank.lathe([(1, 1.), (4.6, 1.), (5., .74), (12., .66), (12.3, .98), (13.3, 1.08), (13.3, 0)], 8, .1), stone, [M @ put((x, 0, .7), turned(('z', 90))) for x in (2.6, 4.2, 16.6, 18.2)], fine=.8)
    ring = toolbox.o_loop(Opening(0, 0., 10, 0, 18.1, -5.2, None, 0., None), 1)[2:]; c0 = V(0, 12.9); q = np.array([c0 + (p - c0) * 1.12 for p in ring]); b.share(toolbox.soft(men.pipe([(*p, .25) for p in q], [.55] * len(q), 5, up=(0, 0, 1)), True), stone, [M @ put((10.4, 0, 0))], fine=.8)
    slabs(b, on, [(-6, 0, 20, 14, 12, 8, -9, 1.6, 2), (4, 8, 15, 10, -24, -12, 8, 1.6, 4), (-13, -8, 11, 9, 50, 12, 10, 1.2, 5)], tar, brick * .8); shed(b, None, True, M=put((13, 1, on(13, 1) + 2.4), turned(('x', 8), ('y', -4), ('z', -24))) @ put((-10.6, -6.4, -36.6)), only_roof=True, bare_=[(12, 5, 37, 3.4)]); beams(b, on, [(-18, -18, .7, -5, -19.6, .8), (-2, -4, 1.6, 8, -10, 1.2)], aged(GOLD * .95), (2.2, 2.6))
    for x, y, t, l in ((-8, 9, 20, 9), (2, -5, -30, 8), (16, -7, 60, 7)): b.box((-2, 2), (-l / 2, l / 2), (0, .4), lambda c, l=l: louvres(c, c.a + 2, c.b + l / 2, 4, l, PAINTS['teal'], 1), at=[put((x, y, on(x, y) + 1.7), turned(('z', t), ('x', 14), ('y', -10)))], w=.08)
    sticks(b, on, [(-12, 4, 0, -15, 8, 11), (6, -6, 0, 9, -11, 10), (-2, 10, 0, 3, 13, 9)], .45); all_burnt(b, .36, 9, size=.075); b.soot = [(0, 2, 9, 9), (18, 12, 20, 8)]; grimy(b, 22, .45); stones(b, lambda x, y: on(x, y) if abs(x) < 19 and abs(y) < 14 else 0., [((-20, 20), (-15, 15))], (GOLD, brick, GOLD * .62), 10, (1.5, 3.6), seed=6, small=16, spread=7., scrap=12.); return b
def scrolls(c):
    """Carved stone: leaves and rings that from afar are one soft pattern"""
    x, y = np.abs(c.a), c.b + 5.1; c.lay(c.all, mix(GOLD, rgb(216, 180, 116), .4), .9); d = np.minimum.reduce([np.abs(np.hypot(x - 1.5, (y % 3.4) - 1.7) - 1.0), np.abs(x - .25), np.abs(np.hypot(x, y - 8.6) - 1.1)]); c.lay(.55 * step(.32, .16, d), GOLD * .46)
def shed(b, coat, on, M=None, only_roof=False, bare_=(), tone=None):
    """The shed on the roof, its door towards -X, its roof of tiles that slopes to +X"""
    M = np.eye(4) if M is None else M; x0, x1, y0, y1 = 3.4, 17.8, .1, 12.8; lowest, high, deep = 24, 38.3, 35.6; side = lambda y, n: (V(x0, y, lowest), V(x1, y, lowest), V(x1, y, deep - .5), V(x0, y, high - .5))
    if not only_roof:
        skin = coat(high - 1); [b.add([face(np.array(ring if s > 0 else ring[::-1]), n)], skin, M, fine=.9) for ring, n, s in ((side(y0, 0), V(0, -1, 0), 1), (side(y1, 0), V(0, 1, 0), -1), ((V(x1, y0, lowest), V(x1, y1, lowest), V(x1, y1, deep - .5), V(x1, y0, deep - .5)), V(1, 0, 0), 1))]
        F = M @ put((x0, (y0 + y1) / 2, lowest), np.stack([V(0, -1, 0), up_, V(-1, 0, 0)], 1)); w, h = (y1 - y0) / 2, high - .5 - lowest; o = [(-w, 0), (w, 0), (w, h), (-w, h)]; hole = flatly([(-1, 0), (2.2, 0), (2.2, 8), (-1, 8)]); b.add([panel(F, o, [hole])] + [rim(F, hole, .6, False)], skin, fine=.9); b.add([panel(F @ put((0, 0, -.6)), hole)], lambda c: leaf(3.2, 8, 'brown', 1)(c, c.a + 1.6, c.b + 4), fine=1.2)
    a, e = V(x0 - .5, 0, high + .1), V(x1 + .6, 0, deep - .1); d = unit(e - a); l = np.linalg.norm(e - a); R = np.stack([V(0, 1, 0), -d, np.cross(V(0, 1, 0), -d)], 1); T = M @ put((e[0], (y0 + y1) / 2, e[2]), R); w = (y1 - y0) / 2 + .5; o = [(-w, 0), (w, 0), (w, l), (-w, l)]; centre = lambda q: (M @ np.r_[q[:3], 1])[:3]
    b.add([panel(T, o), rim(T, o, .8)], tiled(rgb(138, 76, 46) if tone is None else tone, 1.9, 2.3, [(*centre(q), q[3]) for q in bare_]), fine=1.15)
def chimney_(b, at):
    """A square chimney of zinc, open above"""
    x, y, z = at; b.walls(box(x - 1.3, x + 1.3, y - 2.6, y + 2.6), (z, z + 5.6), .45, paint=metal(ZINC * 1.02, 5, .3), inside=DARK * .6, w=.12, low=z + 3.4); b.floor(box(x - 1, x + 1, y - 2.2, y + 2.2), z + 3.6, DARK * .5, fine=.3)
