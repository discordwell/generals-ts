# What lies round the hole where a building of the GLA has fallen: nine houses, a state each. Rooms that have sunk into the ground askew, torn down to their bricks, sheets and walls that lie where they fell, the pillars with the rings of their army, broken gold. Each keeps what its house was known by: the command center and the palace shards of their domes, the barracks its dome on a sunken house, the arms dealer his red door, the market its tower and its dish, the storm shells of its rockets, the stash half a dome and crates.
# In the middle the ground is free to some 18 units: there is the hole (gla_hole.py), out of which a worker comes to build it again. Nothing blocks his way, so all of it is scenery: low, calm, black with soot, and nothing larger than the game's.
#   room       four walls of clay that have sunk and lean, with what is left of their roof
#   wall_      a piece of a wall, of a roof or of an arcade that lies or leans: `outline` in its own plane
#   sheets_    a field of corrugated sheets that has come down in one piece
#   post       a pillar with its rings: it stands broken, or lies
#   field      splinters, bricks and bent sheets over a low mound: in the original a picture with holes lies there
from buildings.palace_parts import *
from buildings.barracks_gla import golden
from buildings.supply_gla_parts import sacks as full_sacks
from vehicles import kit as tank

REPLACES = {state: [f'ub{name}_r'] for state, name in dict(command='cmdhq', palace='palace', barracks='barracks', dealer='armdeal', market='blackmkt', stash='supply', storm='scudstrm', stinger='stingers', tunnel='undtunn').items()}
# What is half seen through in the game's and goes: its pictures of scrap, the cracked ground round the Stinger site
GONE = dict(command=['PLANE08'], palace=['PLANE08', 'PLANE09'], dealer=['OBJECT01'], market=['PLANE25', 'PLANE26'], storm=['PLANE04'], stinger=['OILTANK01'], tunnel=['PLANE04'])
RED, SHELL, POISON = rgb(136, 44, 32), rgb(196, 192, 176), rgb(74, 104, 48)
CLAYS = WALL * (.76, .78, .78), LIME * (.76, .78, .80), rgb(160, 144, 104)


def gold_(c): c.lay(c.all, GOLD * .74, .6); blotch(c, 1.5, .42, .2, 5); c.lay(.5 * step(.56, .7, cloud(c.L, .5, 8, 3)), rgb(70, 38, 14)); c.bare = c.all * .7; c.lies -= .45
def sooted(paint):
    """A dome that has come down: its gold is dull and black in folds"""
    def skin(c): paint(c); c.col = c.col * (.34 + .5 * step(.35, .65, cloud(c.P, .22, 31, 3)))[:, None]; c.lay(.8 * step(.52, .66, cloud(c.P, .4, 33, 3)), SOOT); c.bare = c.all * .8
    return skin
def dark_(c): c.lay(c.all, rgb(44, 35, 27) * (.6 + .9 * cloud(c.P, .6, 7, 2))[:, None]); c.lay(.5 * step(.62, .7, cloud(c.P, 1., 9, 2)), rgb(96, 80, 60)); c.lies -= .8; c.bare = c.all
def striped(turn):
    """An old awning, torn down: wide faded stripes, dust and holes of sparks"""
    def paint(c): t = c.x * math.cos(math.radians(turn)) + c.y * math.sin(math.radians(turn)); c.lay(c.all, CREAM * .86, .95); c.lay(.85 * step(.42, .5, np.abs((t / 4.2) % 1 - .5) * 2), BURNT * .86); blotch(c, 1.15, .7, .4, 6); c.lay(.8 * step(.6, .7, cloud(c.P, .5, 4, 3)), SOOT); c.bare = c.all * .5; c.lies -= .3
    return paint
def moved(M, points): return v_lean(M, np.asarray(points, float))
def lies(at, turn=0, *tilts): return put(at, turned(*tilts, ('z', turn)))

def room(b, at, size, high, turn=0, tilt=(0, 0), roof='tar', bites=(), slits=(0, 1, 2, 3), colour=0, band_=(), holes=(), seed=1, deep=5., arch=None):
    """at: its middle on the ground; size: along its own x and y; tilt: degrees about x and y; roof: tar, sheets or open; bites: (x, y, radius, height) in its own space; slits: sides with a window; band_: sides with a strip of the army's colour; arch: (side, wide, high) of a gate"""
    w, d = size; M = lies(at, turn, ('x', tilt[0]), ('y', tilt[1])); b.on('body', lean=M); plan = box(-w / 2, w / 2, -d / 2, d / 2); g = np.random.default_rng(seed); long = lambda s: np.linalg.norm(flatly(plan)[(s + 1) % 4] - flatly(plan)[s])
    gaps = [window(s, long(s) * g.uniform(.3, .7), 1.5, high - 5.6, high - 2.9, (1, 1), lit=False) for s in slits if arch is None or s != arch[0]]
    if arch: gaps.append(opening(arch[0], long(arch[0]) / 2, arch[1], 0., arch[2], arch=-arch[1] * .7, deep=None))
    clay_walls(b, plan, (-deep, high), 1.15, gaps, bites, paint=mud(CLAYS[colour], seed=seed, bare=.6), inside=mud(CLAYS[colour] * .5, seed=seed + 4), seed=seed)
    inner = shrink(plan, 1.)
    if roof == 'tar': b.add([panel(put((0, 0, high - 1.3)), bitten(inner, [q[:3] for q in bites if q[3] < high - 1.5], seed), [ragged(*h, seed) for h in holes])], packed(TARRED * .8, seed, .75), fine=.9); b.floor(inner, max(.6, high - 6.), dark_, fine=.4)
    else: b.floor(inner, 1. - at[2] * .8, dark_, fine=.5)
    if roof == 'sheets': lo, hi = high - .8, high + 1.8; tin(b, [(-w / 2 - .7, -d / 2 - .8, lo), (w / 2 + .7, -d / 2 - .8, lo), (w / 2 + .7, d / 2 + .8, hi), (-w / 2 - .7, d / 2 + .8, hi)], max(2, round(w / 6)), 2, seed=seed, rust=.75, gone=(seed % 3,), moved={2: put((0, 0, 0), turned(('z', 9), ('y', 4)))})
    for s in band_:
        p, q = flatly(plan)[s], flatly(plan)[(s + 1) % 4]; n = unit(V(q[1] - p[1], p[0] - q[0], 0)); e = unit(V(*(q - p), 0)); k = long(s); N = np.eye(4); N[:3, :3] = np.stack([e, n, np.cross(e, n)], 1); N[:3, 3] = (*p, high - 3.)
        sh = [grid(np.array([[V(x, .25, z) for x in np.linspace(.2, k - .2, 7)] for z in ((0, 2.5) if N[2, 2] > 0 else (0, -2.5))][::1 if N[2, 2] > 0 else 1]), np.broadcast_to(V(0., 1, 0), (2, 7, 3)))]; b.add(sh, sign, N, fine=.8)
    b.cast.append(solid([moved(M, [(x, y, z) for x, y in flatly(shrink(plan, .5))]) for z in (-1, min([high - 2.] + [max(2., q[3] - .6) for q in bites if q[2] > 4.5]))], 0)); b.on('body')
def wall_(b, M, outline, thick=1.3, colour=0, seed=1, paint=None, cast=True):
    """outline: (x, z) in its own plane, against the clock; M says where it lies"""
    P = [(V(x, s * thick / 2, z)) for s in (-1, 1) for x, z in outline]; n = len(outline); body = solid([P[:n], P[n:]], .12); b.add(body, paint or mud(CLAYS[colour], seed=seed, bare=.9), M, fine=.9)
    if cast: b.cast.append(solid([moved(M, P[:n]), moved(M, P[n:])], 0))
def torn_top(long, high, seed, n=7, rough=.45):
    """A wall's outline that is broken along its top"""
    g = np.random.default_rng(seed); x = np.linspace(long / 2, -long / 2, n); return [(-long / 2, 0), (long / 2, 0)] + [(q, high * (1 - rough * g.uniform(0, 1) ** 1.5)) for q in x]
def sheets_(b, M, long, wide, cols, rows, seed=1, sag=0., gone=()):
    """Along its own x, y; its middle at 0"""
    c = [moved(M, [q])[0] for q in ((-wide / 2, -long / 2, 0), (wide / 2, -long / 2, 0), (wide / 2, long / 2, 0), (-wide / 2, long / 2, 0))]; tin(b, c, cols, rows, seed=seed, rust=.8, gone=gone, moved={1: put((0, 0, 0), turned(('z', 7), ('x', 5)))}, sag=(lambda x, y: sag * np.exp(-((x - M[0, 3]) ** 2 + (y - M[1, 3]) ** 2) / 60)) if sag else None); torn_cast(b, [c])
def post(b, at, high, turn=None, r=2.1, tilt=84, rings=((.36, 1.9), (.76, 1.9))):
    """turn: it lies towards that side (degrees), or None: it stands, broken off"""
    R = turned(('y', tilt if turn is not None else 4), ('z', turn or 0)); M = put((at[0], at[1], at[2] + (r * .8 if turn is not None else 0)), R); pillar(b, M[:3, 3], high, r, rings, mud(LIME * .8, seed=5, bare=.5), mud(LIME * .86, seed=6, bare=.2) if turn is not None else BRICK * .9, lean=R); b.cast.append(solid([moved(M, [(x, y, z) for x, y in ((-r * .7, -r * .7), (r * .7, -r * .7), (r * .7, r * .7), (-r * .7, r * .7))]) for z in (0, high * .95)], 0))
def field(b, x, y, r, high=2.6, n=26, seed=1, iron=3, colour=WALL * .72):
    """A low mound of what was a wall, black at its heart, with splinters all about"""
    rx, ry = np.broadcast_to(r, 2); g = np.random.default_rng(seed); rubble(b, (x, y, -.2), (rx * .72, ry * .72), high, n // 2, seed, colour, (1.2, 3.), .75); litter(b, (x, y, .05), (rx * 1.25, ry * 1.25), n, (.9, 2.3), seed=seed + 7)
    if iron: scraps(b, [(x + rx * g.uniform(-.9, .9), y + ry * g.uniform(-.9, .9), high * .35, g.uniform(0, 360), g.uniform(4, 7.5), g.uniform(2.6, 4.2)) for _ in range(iron)], seed, burnt=.7)
def timbers(b, beams, r=.55, seed=3): snapped(b, beams, r, TIMBER * .8, seed)
def shards_(b, *places):
    """Of a golden dome: (x, y, z, turn, tilt, how large)"""
    for i, (x, y, z, turn, tilt, r) in enumerate(places): dome_shard(b, lies((x, y, z), turn, ('y', tilt)), r, 62 + 9 * (i % 3), (10, 64), gold_, BRICK * .4, 4 + i, .6)
def yard_wall(b, path, high=7.5, bites=(), thick=2.1, seed=2):
    worn(b, path, (-3, high), thick, closed=False, bites=bites, paint=mud(LIME * (.96, .94, .9), seed=seed + 3, bare=.7), seed=seed, fine=.8)
    for a, e in zip(path, path[1:]): a, e = V(*a), V(*e); n = unit(V(a[1] - e[1], e[0] - a[0])); b.cast.append(solid([[(*q, z) for q in (a + n * 1.6, a + n * .3, e + n * .3, e + n * 1.6)] for z in (-1, high * .6)], 0))
def leaning_cloth(b, x, y, wide, long, top, turn, paint, seed=3, holes=()):
    """A cloth that hangs over a beam, both its ends on the ground"""
    u, v = np.meshgrid(np.linspace(-1, 1, 9), np.linspace(-1, 1, 6), indexing='ij'); z = top * (1 - np.abs(u) ** 1.25) * (1 - .12 * v) + .5 * cloud(np.c_[u.ravel() * 3, v.ravel() * 3, 0 * u.ravel()], 1., seed, 2).reshape(u.shape); rag(b, moved(lies((x, y, .25), turn), np.stack([u * wide / 2, v * long / 2, z], -1).reshape(-1, 3)).reshape(9, 6, 3), paint, holes)


def command(b):
    b.soot = [(33, 36, 4, 10), (-30, -40, 4, 11), (40, -38, 2, 9), (-16, 26, 4, 13), (-44, 12, 2, 7), (12, 30, 1, 10)]
    wall_(b, lies((-21, 20, -1), 29, ('x', -38)), torn_top(52, 17, 3, 11, .38), 1.5, 2, 3); wall_(b, lies((-44, 21, -1.5), 112, ('x', 12)), torn_top(17, 13, 5, 6, .6), 1.4, 2, 6); timbers(b, [((-44, 34, .5), (-38, 17, 10)), ((-27, 38, .5), (-24, 25, 11)), ((-14, 41, .5), (-9, 31, 10)), ((-2, 46, .5), (1, 36, 8))], 1.)
    field(b, -22, 36, (17, 7), 3., 24, 2); field(b, 14, 30, (13, 11), 3.2, 30, 5); field(b, -3, -34, (16, 10), 3., 32, 8, 4)
    room(b, (33, 39, -4), (20, 18), 12.5, -12, (9, -9), bites=[(8, -9, 6, 5)], colour=2, seed=3, holes=[(-3, 2, 3)]); room(b, (-33, -40, -4.5), (18, 20), 13, 15, (-15, 10), bites=[(9, 10, 6, 4)], colour=2, seed=6); room(b, (38, -40, -3.5), (18, 18), 11.5, -16, (9, 12), 'open', [(-9, -2, 7, 3), (3, 9, 5, 5)], colour=2, seed=9)
    leaning_cloth(b, -32, -6, 15, 13, 6.5, 24, dyed(SPICE), 3, [(-35, -4, 3, 2.6)]); timbers(b, [((-45, -26, .6), (-25, -9, 7.5)), ((-37, -14, .8), (-20, -19, 2.5)), ((20, -18, 1), (46, -23, 2)), ((36, -8, 6), (49, -31, .6)), ((13, -36, .8), (27, -46, 1.2)), ((20, 46, 1), (25, 38, 5))], .75)
    post(b, (46, 26, 0), 15, -75); post(b, (55, -17, -1), 7.5, None, rings=((.45, 2.1), (.86, 1.6))); shards_(b, (21, 21, 3.2, 200, -24, 10.5), (-12, -25, 3, 70, 12, 11), (16, -29, 3, -40, -28, 9), (2, 42, 3, 120, 20, 8))
    boxes(b, [(-16, 6.5, 0, 12), (35, -14, 0, 40)], (4.4, 3.6, 3.4)); jar(b, (24, -21, 0), 3.6); drums(b, [lies((26, 10, 1.7), 30, ('z', 20))], OLIVE)
def palace(b):
    b.soot = [(-10, 36, 6, 11), (-27, 8, 2, 8), (30, 38, 5, 10), (18, 24, 1, 11), (-18, -32, 1, 12), (24, -38, 3, 9), (-36, -20, 3, 9), (30, -52, 3, 8)]
    yard_wall(b, [(-35.5, 47), (-35.5, 16)], 7, [(-36, 30, 5, 2.5), (-36, 17, 5, .5)]); yard_wall(b, [(-35.5, 11), (-35.5, -38)], 7.5, [(-36, 9, 6, 1), (-36, -14, 8, 2), (-36, -36, 7, 0)], seed=4); yard_wall(b, [(37, 49), (19, 49)], 9, [(20, 49, 6, 2)], seed=5); yard_wall(b, [(-9, -52.5), (37.5, -52.5), (37.5, -27)], 7, [(-8, -52, 8, 1), (17, -52, 6, 2), (37.5, -42, 6, 2)], seed=6)
    room(b, (-11, 34, -4.5), (24, 23), 17, 4, (9, -8), bites=[(-12, -11, 9, 5), (11, 11, 6, 9)], colour=1, band_=(0, 1, 2), seed=4, holes=[(3, -2, 4.5)]); room(b, (30, 40, -2), (13, 15), 14, 2, (0, 0), 'open', [(-7, -6, 11, 1), (6, -8, 7, 5)], colour=1, seed=8, slits=(0, 2))
    arcade = [(-10, 0), (-8.4, 0), (-8.4, 5), (-6.6, 7.2), (-4.8, 5), (-4.8, 0), (-3., 0), (-3., 5), (-1.2, 7.2), (.6, 5), (.6, 0), (2.4, 0), (2.4, 5), (4.2, 7.2), (6, 5), (6, 0), (8, 0), (8.6, 7), (6, 10), (-1, 9.4), (-6, 10.4), (-10, 9)]
    stone_ = lambda c: (mud(CLAYS[1], seed=12, bare=.3)(c), c.lay(.8 * band(8., 9.1, c.c, .1), TEAL * 1.4))
    for M in (lies((-10, -10, 1.2), 28, ('x', 76)), lies((-16, 14, 1.), 30, ('x', 82)), lies((-24, -20, .4), 118, ('x', 24))): flat_arcade(b, M, arcade, stone_)
    field(b, 19, 24, (13, 12), 3.2, 30, 3, 3, LIME * .74); field(b, -19, -33, (12, 12), 2.8, 30, 6, 3, LIME * .74); field(b, 31, -44, (6, 8), 2.4, 16, 9, 1, LIME * .74)
    M = lies((22, -37, 1.6), 20, ('x', 13), ('y', -9)); b.on('body', lean=M); shell(b, (0, 0), over(7.6, 8.4, 0., 9), sooted(beaten((0, 0), 0, 8.4, 40, 5)), rgb(40, 28, 20), [(5, -5, 4., 5.), (-5, 5, 3.5, 3.6)], .6, 20, 7); b.on('body'); needle(b, (0, 0, 8.1), 4., .8, M); b.cast.append(solid([moved(M, [(5.6 * math.cos(t) * k, 5.6 * math.sin(t) * k, z) for t in np.arange(8) * np.pi / 4]) for z, k in ((-1, 1), (6.5, .4))], 0))
    shards_(b, (10, 33, 3.6, 30, -20, 13), (-25, -38, 3.4, 190, 18, 13), (28, 13, 2.4, -60, -30, 9), (8, -33, 2.4, 250, 14, 9)); leaning_cloth(b, 9, -45, 11, 9, 5, -20, striped(-20), 5, [(7, -44, 3, 2.)])
    wall_(b, lies((27, -17, .6), 12, ('x', 88)), [(-8, 0), (9, 1), (8.4, 15), (1, 11)], 1., 1, 5, lambda c: (flags(c, 1., 3.1, rgb(150, 112, 88)), c.lay(.9 * step(1.6, 1.2, np.abs(c.L[:, 2] - 3)), TEAL * 1.5)), False); timbers(b, [((15, 7, .8), (27, 5, 3)), ((27, 4, 3.4), (26, -6, .6)), ((-4, 20, 8), (4, 12, .5)), ((26, 47, 8), (22, 33, .6))], .6)
    post(b, (-35.5, 48.5, -2), 17, None); post(b, (37, -25, -2), 15, None); post(b, (-35.5, -53, -2), 8, None); post(b, (31, 17, 0), 14, -36); post(b, (-31, -54, 0), 14, 6)
def flat_arcade(b, M, outline, paint):
    """Three pointed arches in one piece of wall: two faces and the edge between them, since `solid` takes no outline that bends inwards"""
    o = flatly(outline)
    for y, back in ((-.6, False), (.6, True)): b.add([panel(put((0, y, 0), turned(('x', 90))), o, (), back)], paint, M)
    turn = 1 if turning(o) > 0 else -1
    for i in range(len(o)): p, q = o[i], o[(i + 1) % len(o)]; n = unit(V(q[1] - p[1], 0, p[0] - q[0])) * turn; P = np.array([(p[0], -.6, p[1]), (q[0], -.6, q[1]), (q[0], .6, q[1]), (p[0], .6, p[1])]); P = P if area(P - P[0]) @ n > 0 else P[::-1]; b.add([face(P, n)], BRICK * .8, M, fine=.6)
    torn_cast(b, [moved(M, [(-9, 0, 8), (7, 0, 8), (7, 0, 10), (-9, 0, 9)])], None, .8)
def barracks(b):
    b.soot = [(-16, -8, 5, 10), (-22, 20, 4, 7), (-15, 36, 3, 9), (21, -28, 4, 9), (-35, -12, 3, 9), (10, 42, 3, 9), (-18, -30, 1, 8)]
    yard_wall(b, [(33.5, 33), (33.5, 42), (-35.5, 42), (-35.5, -38.5), (33.5, -38.5), (33.5, -30)], 8, [(33, 33, 5, 2), (12, 42, 6, 3.5), (-35.5, -14, 7, 2.5), (4, -38.5, 7, 1.5), (33, -30, 4, 2)])
    room(b, (-21.5, 1, -2.5), (21, 24), 10.5, 1, (0, 3), bites=[(10, -12, 7, 3), (11, 11, 4, 6)], colour=0, seed=3); room(b, (-24, 20, -2.5), (9, 13), 9, 2, (-4, 2), bites=[(4, 6, 4, 4)], colour=0, seed=5); M = lies((-22, 2, 7.2), 8, ('x', 5), ('y', -8)); b.on('body', lean=M); golden(b, (0, 0, 0), 8.2, [(6, -5, 3, 3.)]); b.on('body'); b.cast.append(solid([moved(M, [(5. * math.cos(t) * k - 1, 5. * math.sin(t) * k + 1, z) for t in np.arange(6) * np.pi / 3]) for z, k in ((-1, 1), (3.5, .4))], 0))
    room(b, (-22.5, 35, -2), (20, 11), 8, 0, (-5, 0), 'sheets', [(10, -5, 6, 2)], colour=1, seed=4); room(b, (21, -26, -2.5), (14, 17), 10, -2, (7, 6), 'sheets', [(-7, 8, 6, 3)], colour=1, seed=7); sheets_(b, lies((-4, 34, 2.4), 2, ('x', 13)), 11, 13, 2, 2, 4, 1.); sheets_(b, lies((-18.5, -29, 1.5), 84, ('y', 8)), 21, 8, 2, 3, 6)
    timbers(b, [((36, 40, .6), (41, 27, .9)), ((19, 24, .6), (31, 19, .9)), ((-7, 8.5, .8), (9, 14, .6)), ((-4, 16, .5), (5, 15.5, 2)), ((7, -4, .6), (14, -8, .8)), ((27.5, -12, .6), (29, -5, 1.4)), ((-6, -28, .5), (-2, -20, 2.5)), ((22, -38, .6), (30, -30, 8.5))], .55)
    boxes(b, [(25, 33, 0, 12), (26, 30.5, 3.4, 30), (22, -10, 0, 44), (-31, -14, 0, 20)], (3.8, 3.2, 3.3)); long_box(b, (10.5, 14, 0), (14.5, 18.5, 0), paint=OLIVE * 1.05); b.on('body', lean=lies((-15, -20, 0), 35, ('x', 9))); b.box((-3.4, 3.4), (-3.2, 3.2), (0, 4.5), metal(RUSTY * .9, 4, .6)); b.on('body')
    field(b, -4, 20, (7, 6), 1.6, 26, 3, 1); field(b, -7, -12, (5, 6), 2., 20, 6, 1); tyres(b, (29, 8, 0), 1); tyres(b, (30.5, 11.5, 1.2), 1, lean=turned(('y', 62))); litter(b, (8, -22, 0), (9, 9), 14, seed=9)
def dealer(b):
    b.soot = [(-26, -24, 6, 13), (-36, -4, 4, 9), (2, -30, 4, 9), (14, 44, 3, 10), (-6, 46, 1, 11), (22, -16, 1, 11), (27, -38, 3, 7)]
    clay_walls(b, [(-38, 5), (-37, -32), (11, -28)], (-4, 16), 1.5, [window(0, 24, 2., 7, 10, (1, 1), lit=False), window(1, 22, 2., 6, 9, (1, 1), lit=False)], [(-38, 6, 17, .6), (12, -28, 24, .6)], closed=False, paint=mud(CLAYS[0], seed=3, bare=.6), inside=mud(CLAYS[0] * .55, seed=8), seed=4); b.cast += [solid([[(-37, -15, z), (-36.6, -31, z), (-36, -31, z), (-36.3, -15, z)] for z in (-1, 9)], 0), solid([[(-36, -31.4, z), (-20, -30.1, z), (-20, -29.6, z), (-36, -30.8, z)] for z in (-1, 8)], 0)]
    wall_(b, lies((-21, -14, 5.5), 36, ('x', 70)), [(-15, -10), (15, -8), (9, 3), (-3, 8), (-11, 12)], 1., 0, 5, packed(TARRED * .8, 6, .7), False); timbers(b, [((-34, -8, 10), (-16, -4, .6)), ((-29, -27, 12), (-12, -12, .8)), ((-12, -25, 9), (-2, -13, .6))], .7)
    room(b, (10.5, 42, -3), (15, 17), 9.5, 2, (-9, 8), 'sheets', [(-7, -8, 6, 2)], colour=1, seed=5); room(b, (27, -40, -3), (14, 15), 9, -9, (13, -9), 'open', [(7, 7, 6, 2), (-7, -2, 5, 4)], colour=2, seed=9); sheets_(b, lies((23, 23, 2.2), -38, ('x', 5), ('y', -7)), 31, 8.5, 1, 4, 4)
    door_ = lambda c: (c.lay(c.all, RED, .9), blotch(c, 1.25, .65, .3, 4), joints(c, (2.1, c.a, 0), dark=.4, wide=.16), c.lay(.9 * step(.4, .25, np.abs(np.abs(c.c) - 4.4)), IRON * .7), c.lay(.5 * step(.56, .66, cloud(c.P, .4, 3, 3)), SOOT))
    for M in (lies((-6, -20, 1.4), 24, ('x', 80)), lies((6, -24, 3.6), -40, ('x', 52))): b.box((-7, 7), (-.35, .35), (-6, 6), door_, at=[M])
    field(b, -6, 46, (14, 13), 2.8, 30, 4); field(b, 19, -15, (12, 11), 2.6, 30, 7, 4); scrap(b, (30, 9, 0), 6, 3, 5); b.rods([((24, 4, .8), (33, 14, 1.4)), ((28, 2, 1.8), (31, 16, 1)), ((24, 12, .8), (36, 6, 2.2)), ((30, 18, .6), (30, 10, 3.6))], .5, metal(RUSTY, 5, .6), 6)
    for i, (x, y, t) in enumerate(((31, 20, 25), (35, 16, -18))): M = lies((x, y, .9), t, ('y', 90)); b.round([(0, .8), (5.4, .8), (5.5, .55), (7, .5), (8.6, 0)], M @ put((0, 0, 0), UP), metal(OLIVE * 1.1, 3 + i, .3), 8, w=.06); plain_box(b, (-.06, .06), (-1.7, 1.7), (-.2, 1.6), OLIVE * .8, [M])
    boxes(b, [(33, 25, 0, 10), (26.5, 7, 0, 32), (12, 28, 0, 4)], (4.4, 4, 3.6)); drums(b, [(-9, -39, 0), (-5.6, -38.4, 0), lies((-3, -42, 1.7), 0, ('z', 70))], RUSTY); tyres(b, (-12, -42, 0), 2); post(b, (36, 52, 0), 13, -96); post(b, (36.5, -52.5, -2), 9, None, rings=((.5, 2.1), (.88, 1.7)))
def market(b):
    b.soot = [(0, 28, 6, 9), (24, 14, 5, 9), (-26, -26, 8, 10), (-22, 20, 1, 12), (18, -18, 1, 13), (-24, 6, 2, 7)]
    room(b, (0, 28, -5), (15, 16), 15, 2, (-14, 6), 'open', [(-7, -8, 9, 5), (7, 8, 5, 8)], colour=0, seed=3); room(b, (23, 16, -3.5), (18, 20), 10.5, 4, (8, -9), 'sheets', [(-9, -10, 7, 2)], colour=1, seed=6); room(b, (-25, -28, -2), (14, 16), 16, -3, (2, 3), 'open', [(7, 8, 7, 7), (-7, 2, 4, 10)], colour=0, seed=8, slits=(0, 2), arch=(1, 6., 9.))
    M = lies((1, 41, 3.4), 24, ('x', -52)); b.on('body', lean=M); shell(b, (0, 0), over(7.2, 7.6, 0., 9), sooted(beaten((0, 0), 0, 7.6, 60, 9)), rgb(36, 26, 18), [(4, -5, 3, 5.2), (-3, 2, 7, 3.4)], .6, 18, 7); b.on('body'); needle(b, (0, 0, 7.4), 4., .8, M)
    sheets_(b, lies((-24.5, -5, 6.2), 1, ('x', -24)), 29, 12, 2, 4, 5, 1.6, (5,)); timbers(b, [((-29.5, -12, .5), (-29.5, -10, 8.4)), ((-19, -12, .5), (-19.5, -10.5, 8)), ((-30, 4, .4), (-18, 7, 1.6))], .5)
    for M, l, h, s in ((lies((-19, 26, .8), -48, ('x', 70)), 13, 5, 3), (lies((-17, 18, .8), 14, ('x', 78)), 15, 5, 5), (lies((-28, 11, .8), 8, ('x', 66)), 20, 5.5, 7)): wall_(b, M, torn_top(l, h, s, 6), 1.4, 0, s)
    b.walls([(24.3 + 2.2 * math.cos(t), 21 + 2.2 * math.sin(t)) for t in np.arange(4) * np.pi / 2], (4, 14.5), .7, lean=.25, paint=mud(CLAYS[1], seed=4)); field(b, -20, 18, (14, 12), 2.8, 34, 5, 3); field(b, 18, -19, (15, 13), 2.6, 36, 8, 5)
    b.dish((13, -12, 2.6), 5.2, 130, 12, paint=metal(SHELL, 3, .35)); b.rods([((-4, 2, .4), (16, 7, .6)), ((6, -1, .5), (15, -9, 2)), ((9, -24, .4), (22, -31, 1.4))], .28, metal(IRON * 1.2, 4, .5), 5)
    tube = lambda c: (c.lay(c.all, rgb(96, 84, 70)), c.lay((c.LN[:, 0] > .7) * step(.3, .6, np.minimum(1.5 - np.abs(c.b), 1.2 - np.abs(c.c))), rgb(22, 26, 30)))
    for x, y, t in ((8, -27, 40), (12.5, -30, 75), (24, -12, 10)): b.on('body', lean=lies((x, y, 1.2), t, ('y', 12))); b.box((-1.3, 1.3), (-1.7, 1.7), (-1.3, 1.3), tube, w=.15); b.on('body')
    boxes(b, [(-17, -3, 0, 14), (-16.5, -7.5, 0, 50), (1.5, 16, 0, 30), (29, -22, 0, 20)], (3.6, 3.2, 3.)); leaning_cloth(b, 25, -27, 10, 8, 3.6, 30, striped(30), 6)
def storm(b):
    b.soot = [(-54, 42, 4, 10), (56, 42, 10, 12), (2, 42, 4, 10), (-24, 20, 1, 9), (14, 25, 1, 10), (-10, -22, 1, 10), (40, -16, 1, 11), (0, 52, 4, 9), (-33, -33, 1, 9), (25, -43, 1, 9)]
    yard_wall(b, [(66, 1), (66, 52.5), (-64, 52.5), (-64, 6)], 8, [(66, 2, 7, 1), (28, 52, 8, 2), (-22, 52, 7, 3), (-64, 22, 8, 2), (-64, 6, 5, 1)], 2.2)
    room(b, (-55, 42, -2), (16, 15), 11, 2, (-4, 6), 'open', [(8, -8, 8, 2), (-4, -7, 5, 5)], colour=0, seed=4); room(b, (57, 43.5, -2), (15, 15), 24, -2, (3, 3), 'open', [(-8, -8, 15, 4), (8, -6, 6, 14)], colour=0, seed=6, slits=(1, 2)); room(b, (1, 43, -3.5), (17, 14), 9.5, 3, (11, -8), 'sheets', [(-8, -7, 6, 2)], colour=1, seed=8)
    boxes(b, [(14, 45, 0, 24), (-9, 35, 0, 48), (-13, 31, 0, 10)], (5, 4.4, 4)); green = lambda c: (metal(POISON, 4, .3)(c), c.lay(.6 * step(.5, .62, cloud(c.P, .3, 6, 3)), SOOT)); pale = lambda c: (metal(SHELL, 5, .25)(c), c.lay(.8 * step(.48, .6, cloud(c.P, .28, 9, 3)), SOOT), c.lay(.6 * step(.62, .7, cloud(c.P, .5, 3, 2)), RUSTY))
    def curved(x, y, z, turn, tilt, long, r, paint, wide=150, seed=1):
        """A piece of a tank or of a rocket's hull, torn open"""
        g = np.random.default_rng(seed); u = np.linspace(0, 1, 5); a = np.radians(np.linspace(-wide / 2, wide / 2, 9)); net = np.array([[((k - .5) * long * (1 + g.uniform(-.14, .14)), r * math.sin(t), r * (1 - math.cos(t))) for t in a] for k in u]); b.add(sheet_up(net), paint, lies((x, y, z), turn, ('y', tilt)), fine=.9)
    for i, q in enumerate(((-26, 24, .3, 34, 6, 12, 5.4, green, 130), (-30, 2, .3, -14, 5, 11, 4, pale, 120), (13, 25, .3, 62, -6, 13, 5.6, green, 140), (26, 22, .4, 20, 9, 9, 3, pale, 170), (34, 25, .3, -40, 5, 9, 3, pale, 150), (51, -3, .3, 70, -6, 11, 4, pale, 120), (34, -22, .3, 4, 3, 21, 4.6, pale, 110), (14, -25, .3, -12, 7, 9, 3.4, green, 150), (19, -10, .4, 40, 12, 9, 3, pale, 140), (-22, 16, 1.4, -50, 24, 8, 3, pale, 150), (2, -23, .4, 24, 10, 8, 3.2, pale, 160))): curved(*q, seed=i)
    nose = lambda c: (sign(c), c.lay(.55 * step(.5, .62, cloud(c.P, .35, 7, 3)), SOOT))
    for x, y, t, tip in ((-8, -12, 205, 8), (-33, 11, 120, 4), (26, -31, -35, 6)): M = lies((x, y, 2.1), t, ('y', 90 - tip)); b.round([(0, 2.3), (3.2, 2.1), (6.4, 1.3), (9.2, 0)], M @ put((0, 0, 0), UP), nose, 10, w=.1); b.round([(-5, 2.35), (0, 2.35)], M @ put((0, 0, 0), UP), pale, 10, w=.05); torn_cast(b, [moved(M, [(0, 0, -4), (0, 0, 8)])], None, 1.6)
    for x, y, t, k in ((-24, -6, 15, 20), (25, 13, 80, 64), (-17, 10, -40, 50)): wall_(b, lies((x, y, .3), t, ('x', k)), [(-3.4, 0), (3.4, 0), (1.2, 4.6), (-1.8, 4.6)], .3, 0, 3, nose, False)
    b.rods([((-52, -12, .4), (-25, -9.5, .6)), ((38, 4, .5), (47, -19, .8)), ((50, -19, .6), (59, 11, 2.2)), ((46, 24, 4), (52, 36, .5)), ((-61, 29, 5), (-54, 16, .5))], .4, metal(IRON * 1.3, 4, .5), 5); timbers(b, [((16, 32, 6), (19, 12, .6)), ((-10, 47, 7), (-14, 38, .5)), ((44, 50, 10), (52, 35, 1))], .6)
    for x, y, r, s in ((-32, 27, 10, 3), (11, 27, 10, 5), (43, 22, 11, 7), (-9, -24, 11, 9), (-33, -35, 9, 11), (26, -43, 10, 13), (-20, 48, 7, 15)): field(b, x, y, r, 1.9, 22, s, 2)
    post(b, (-64, .5, 0), 15, 2); post(b, (65.5, -5, -2), 9, None, rings=((.5, 2.1), (.88, 1.7)))
def arc_(x, y, r, a, e, n=7): return [(x + r * math.cos(t), y + r * math.sin(t)) for t in np.radians(np.linspace(a, e, n))]
def stinger(b):
    b.soot = [(14, 20, 1, 9), (-20, 10, 1, 8), (12, -20, 1, 8), (-10, -16, 0, 7)]; earth = lambda c: (c.lay(c.all, EARTH * (1.0, .9, .74), .95), blotch(c, 1.15, .78, .3, 4), c.lay(.5 * step(.5, .66, cloud(c.P, .5, 6, 3)), BROKEN * .8))
    for (x, y), r, h, s in (((4, 23), (13, 5), 3.4, 1), ((18, 15), (6, 9), 3., 2), ((-24, 4), (5, 13), 3.2, 3), ((-17, 17), (7, 6), 2.6, 4), ((13, -21), (10, 5), 3., 5), ((-17, -17), (6, 6), 2.2, 6)): b.heap((x, y, -.3), r, h, earth, s, 14, fine=.8)
    for a, e, rows in ((112, 62, 3), (52, 24, 2), (146, 196, 3), (202, 232, 2), (-84, -52, 3), (-44, -28, 1)): bags(b, arc_(0, 0, 21.5, a, e, 5 if abs(a - e) > 30 else 3)[::-1], rows, 1.3, rake=1.6)
    b.sandbag([lies((x, y, .2), t, ('x', k)) for x, y, t, k in ((8, 17, 20, 6), (-13, 21, 70, -9), (-24, -9, 130, 8), (22, -2, 10, 5), (24, 1, 70, -7), (-3, -24, 40, 4), (6, -17, 100, -6), (-19, 2, 50, 9), (17, 5, 160, 3))])
    strip = lambda c: (sign(c), c.lay(.45 * step(.52, .66, cloud(c.P, .3, 7, 3)), SOOT)); g = np.random.default_rng(4)
    for a, e, r, z0, z1 in ((118, 78, 17.6, .7, .5), (72, 28, 17.8, 1.4, .5), (24, -34, 17.2, .5, 1.5), (-40, -72, 16.6, .6, 1.8)):          # the rim of their net, in the army's colour: it has come down in four pieces
        p = arc_(0, 0, r, a, e, 8); rows = np.array([[(x * k, y * k, z0 + (z1 - z0) * i / 7 + .35 * math.sin(i * 1.7) + h) for i, (x, y) in enumerate(p)] for k, h in ((1.03, 0), (1., 1.5), (.97, 1.6))]); b.add(sheet_up(rows), strip, fine=.9); b.add([Sheet(q.at, -q.normal, q.flat, q.tri[:, ::-1]) for q in sheet_up(rows)], strip, fine=.4)
    net = lambda c: (c.lay(c.all, rgb(104, 110, 62) * (.5 + .9 * cloud(c.P, .8, 3, 2))[:, None]), c.lay(.7 * step(.52, .6, cloud(c.P, .45, 5, 3)), rgb(142, 126, 78)), c.lay(.6 * step(.6, .7, cloud(c.P, .5, 9, 2)), SOOT)); leaning_cloth(b, 20, 20, 14, 10, 3.6, 48, net, 4, [(20, 20, 3, 2.4)]); leaning_cloth(b, -21, -10, 9, 10, 3., 20, net, 6)
    timbers(b, [((-15, 12.5, 0), (-21.5, 14, 16)), ((-22, 13, .8), (-9, 11.8, .9)), ((-11, -15, .6), (-7, -16.5, 1.3)), ((8, -12, .5), (21, -19, 3.4))], .42); b.cast.append(solid([[(x - .4, y - .4, z), (x + .4, y - .4, z), (x + .4, y + .4, z), (x - .4, y + .4, z)] for x, y, z in ((-15, 12.5, 0), (-21, 14, 15))], 0))
    for x, y, t in ((-12, 23, 20), (15, -14, 115)): b.round([(-3.6, .6), (3.4, .6), (3.6, .8), (4.4, .8), (4.4, .5)], lies((x, y, 1.), t, ('y', 84)) @ put((0, 0, 0), UP), metal(OLIVE, 3, .3), 8, w=.05)
    boxes(b, [(-25.5, -20, 0, 30), (23, 9, .5, 66)], (4, 3, 2.6)); litter(b, (0, 0, .1), 25, 46, (.8, 2.), (EARTH * .8, BROKEN, CHAR), seed=5)
def stash(b):
    b.soot = [(20, 26, 8, 10), (19, -14, 2, 7), (-16, -32, 2, 8), (-30, 12, 3, 9), (4, 42, 3, 9), (0, -14, 0, 9), (30, 36, 6, 7)]
    yard_wall(b, [(31.5, 42), (-30, 42), (-30, -26)], 8.5, [(31, 42, 5, 3), (-6, 42, 7, 2.5), (-30, 20, 7, 3), (-30, -26, 9, .5)]); room(b, (18.5, 28.5, -1.5), (22, 20), 18, 2, (-3, 3), 'tar', [(-11, -9, 7, 7), (11, 9, 5, 12)], colour=0, seed=3, slits=(0, 1, 2)); M = lies((18.5, 30, 16), 10, ('x', 10), ('y', 7)); b.on('body', lean=M); gaps = [(3, -8, 3, 7.4), (-6, -6, 3, 5.), (5, -3, 9, 5.)]; shell(b, (0, 0), over(8.4, 9.4, 0., 9), sooted(beaten((0, 0), 0, 9.4, 60, 7)), rgb(46, 32, 22), gaps, .7, 22, 8)
    hoop(b, (0, 0, 0), [(-1.2, 8.2), (-1.2, 9.2), (-.4, 9.8), (.5, 9.5), (.8, 8.3)], sign, [(3, -9, 0, 6.)], 26, .1); b.on('body'); b.cast.append(solid([moved(M, [(4. * math.cos(t) * k - 1.5, 4. * math.sin(t) * k + 2.5, z) for t in np.arange(8) * np.pi / 4]) for z, k in ((-1, 1), (5, .5))], 0))
    room(b, (18, -14.5, -2.5), (12, 12), 7, 8, (8, -7), 'open', [(-6, -6, 7, 1.5), (6, 2, 4, 3)], colour=2, seed=7, slits=()); clay_walls(b, [(-26.5, -27), (-26.5, -40.5), (-12, -40.5)], (-3, 9), 1.2, (), [(-26.5, -27, 9, 1), (-12, -40, 8, 1)], closed=False, paint=mud(CLAYS[1], seed=6, bare=.7), inside=mud(CLAYS[1] * .6, seed=7), seed=7)
    slab_ = lambda c: (flags(c, 1., 4.2, STONE * .95), c.lay(.6 * step(.5, .64, cloud(c.P, .2, 8, 3)), SOOT))
    for x, y, t, o in ((-16, -34, 3, [(-10, -8), (9, -8.5), (11, 3), (5, 8), (-10, 8)]), (25.5, 1, -4, [(-6, -9), (7, -10), (7.5, 9), (-6.5, 6)]), (5, -16, 4, [(-10, -5), (11, -6), (12, 5.5), (-11, 4)])): wall_(b, lies((x, y, .35), t, ('x', 90), ('y', 2)), [(p, -q) for p, q in o][::-1], .7, 1, 4, slab_, False)
    timbers(b, [((-10, 11, .8), (-4, 14.5, 2)), ((-4, 14.5, 2), (14, 14.2, 1)), ((34, 5, .5), (49, -1, .8)), ((39, -28, .6), (44, -13, .8)), ((-20, 33, 1), (-4, 36, 4.5)), ((-14, 6, 4), (-22, 1, 1)), ((-14, -5, 2), (-22, -1, 1))], .6)
    crates = lambda *q: [b.crate((x, y, z), s, t, p, fine=.8) for x, y, z, t, s, p in q]; zinc = rgb(112, 142, 128); crates((-25, 35.5, -.5, 14, (8, 8, 7), OLIVE * 1.1), (-1, 33, 0, 52, (8, 8, 7.4), OLIVE), (29.5, 11.5, 0, 28, (6.6, 6.6, 6), zinc), (33.5, -27, 0, 34, (6.4, 6.4, 5.6), WOOD), (-3.5, -27, 0, 62, (7, 7, 5.6), WOOD * .92), (-21, -36, .6, 12, (4.6, 4.6, 4.2), zinc), (-22, 1, 1.2, 20, (6.4, 6.4, 4.6), IRON * 1.1))
    drums(b, [lies((34, 31.5, 1.8), 0, ('z', -32)), (-15, 24, 0), (-17.5, 21, 0)], zinc, 1.9, 5.6); full_sacks(b, [], [(4, -24, 0, 20), (8, -25, 0, 64), (6, -24, 1.1, 40), (-9, 20, 0, 10), (28, -6, .7, 50), (13, 7.5, 0, 80)]); wall_(b, lies((-16, 24.5, .5), 76, ('x', 62)), [(-6, 0), (6, 0), (4.4, 7), (-5, 6)], .5, 0, 3, planks(rgb(134, 104, 72), 1.2)); post(b, (25, -29, 0), 15, -47)
    field(b, 2, -17, (9, 6), 1.4, 18, 4, 1); field(b, -13, -18, (6, 6), 2., 20, 6, 2); field(b, 32, 22, (6, 9), 2.2, 20, 8, 2); litter(b, (-20, 12, 0), (8, 10), 16, seed=3)
def tunnel(b):
    b.soot = [(14, 15, 0, 7), (-18, 8, 0, 8), (12, -17, 0, 7), (-4, -20, 0, 6)]; b.look['side'] = 1.
    for a, e, rows in ((102, 72, 2), (54, 24, 2), (-64, -38, 2), (150, 166, 1)): bags(b, arc_(0, 0, 18.5, a, e, 3)[::-1], rows, 0., rake=1.6)
    b.sandbag([lies((x, y, .1), t, ('x', k)) for x, y, t, k in ((7, 21, 30, 5), (21, 3, 80, -6), (19, -8, 20, 7), (3, -21, 110, -4), (-9, 20, 60, 6), (-20, -12, 15, 3), (9, -13, 70, 5))]); boxes(b, [(-17.5, 12, 0, 8), (-22.5, 7, 0, 24), (-24, 3.6, -.3, 60), (-15.5, -5, 0, 36)], (3.4, 3.2, 2.9), rgb(176, 158, 130))
    timbers(b, [((-22, -14, .5), (-10, -19, 1.1)), ((17, 9, .5), (25, -3, 1)), ((-6, 24, .5), (5, 25.5, .9))], .5); scraps(b, [(20, -14, .1, 30, 7, 3.6), (-13, -15, .1, 110, 6.4, 3.4), (-2, 22, .1, 15, 6, 3.2), (23, 11, .1, 70, 5.4, 3.)], 3)
    for x, y, r, s in ((16, 17, 6, 2), (-20, 9, 6, 4), (13, -18, 6, 6), (-9, -19, 6, 8), (-2, 20, 5, 10), (22, -3, 5, 12)): rubble(b, (x, y, -.3), r * .62, 1.1, 6, s, EARTH * .74, (.9, 1.9), .6); litter(b, (x, y, .05), r * 1.3, 13, (.8, 1.9), seed=s + 20)


def make(state='command'):
    b = Building(mud(CLAYS[0]), 'ruin', hidden=GONE.get(state, [])); b.look |= dict(dusty=.25); tank.SIZE = 768; globals()[state](b); sooty(b, .62, 1.1); b.quality = (80, 72); return b
