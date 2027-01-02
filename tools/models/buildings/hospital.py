# The hospital of the maps: two long pale blocks of eight storeys with balconies on their outer sides, between them a stepped tower with a canopy before its door, and low links from one to the other. A strip of the army's colour lies round what stands on each long roof.
from buildings.tech_parts import *

REPLACES = models('zbhospital') | {'rubble': ['zbhospital_r', 'zbhospital_rs']}
WHITE, BAND, ROOF, TOP = rgb(222, 222, 214), rgb(238, 237, 228), rgb(54, 50, 47), 57.4
NORTH, SOUTH = (-51.6, 21.6, 32.5, 57.2), (-51.6, 21.6, -57.2, -32.5); CORE, WINGS = (-17.8, 23., -12.9, 12.9), [(14.5, 24.4, -18, -8), (14.5, 24.4, 8, 18), (-18.5, -8.5, -18, -8), (-18.5, -8.5, 8, 18)]
# What each house has lost: (x, y, radius, height to which its wall is down)
HIT = {'whole': {}, 'damaged': dict(south=[(21.6, -57.2, 13, 36), (-20, -32.5, 5, 46)], north=[(21.6, 32.5, 8, 45)], core=[(24.4, -18, 9, 42)]),
       'ruin': dict(south=[(21.6, -55, 21, 20), (-34, -57.2, 12, 34)], north=[(21.6, 34, 15, 29)], core=[(23, -15, 15, 24)]),
       'rubble': dict(south=[(21.6, -50, 30, 8), (-12, -40, 18, 13), (-51, -57, 14, 17)], north=[(21.6, 40, 26, 9), (-16, 36, 16, 14)], core=[(23, -12, 18, 7), (20, 12, 15, 11)])}
# How far the long houses have come down: at their far end, where and how deep they are folded, at the end by the canopy
SAG = {('damaged', -1): (0., 2., 12., 2.), ('ruin', -1): (1., -8., 21., 5.), ('ruin', 1): (2., -22., 15., 3.)}
def soot(state): return [(x, y, z + 4, r * .95) for hits in HIT[state].values() for x, y, r, z in hits] + [(x, y, z * .55, r * .7) for hits in HIT[state].values() for x, y, r, z in hits] + {'whole': [], 'damaged': [(4, -45, 58, 13), (38, 4, 21, 9), (-30, 45, 58, 13), (-10, 6, 64, 9), (-36, -45, 58, 10), (-30, -58, 40, 9), (2, -58, 24, 9)], 'ruin': [(-10, -45, 58, 15), (36, 0, 21, 11), (-28, 46, 58, 15), (0, 0, 67, 11), (-40, -45, 58, 12), (-10, -58, 36, 11), (-40, -58, 20, 10), (21, 50, 20, 9), (-52, -45, 30, 9)], 'rubble': [(-30, -45, 26, 13), (-36, 46, 26, 13), (0, 0, 26, 13), (34, 0, 0, 14)]}[state]

def weathered(base, gap=None, seed=3): return lambda c: (concrete(base, gap, None, seed)(c), c.lay(.3 * step(.52, .7, cloud(c.P, .12, seed + 4, 3)), base * V(.84, .8, .74)))
# Where the game's red lights blink, by day too, and what carries those that would hang in the air
LAMPS = {'whole': [((-42.6, 44.9, 57.5), None), ((2.1, 45.1, 57.5), None), ((2.1, -44.6, 57.5), None), ((-4.1, -5.9, 71.), (-4.1, -5.9, 69.)), ((11.6, 6.9, 71.), (11.6, 6.9, 69.))],
         'damaged': [((-42.6, 44.9, 57.5), None), ((2.1, 45.1, 57.5), None), ((2.1, -44.6, 57.5), (4.4, -46.4, 50.5)), ((-4.1, -5.9, 71.), (-4.1, -5.9, 69.)), ((11.6, 6.9, 71.), (11.6, 6.9, 69.))],
         'ruin': [((2.1, 45.1, 54.3), None), ((20.7, 6.2, 65.), (14.6, 6.5, 56.8)), ((11., -2.9, 56.4), None)], 'rubble': []}

def stone(c): weathered(WHITE, None, 6)(c); up = np.abs(c.N[:, 2]) < .5; joints(c, (7.2, np.where(up, c.z, 99.), 0), dark=.16, wide=.2); streaks(c, TOP, .2, seed=6); blotch(c, 1.05, .93, .05)
def long_wall(c):
    """Eight storeys: at both ends four windows in a row, along its sides pairs of wide ones"""
    stone(c); end = np.abs(c.N[:, 0]) > .7; m = c.col.copy(), c.glow.copy(), c.rough.copy(); storeys(c, c.y, c.z - .4, (0, 8), (5.9, 2.7), lit=.4, seed=2, off=2.4); a = c.col, c.glow, c.rough; c.col, c.glow, c.rough = m; out = np.abs(c.y) > 50; storeys(c, c.x, c.z - .4, (0, 8), (7.3, 5.2), (2.3, 5.3), lit=.48, seed=4, pair=True, off=.3, where=~out & (np.abs(c.N[:, 2]) < .5)); storeys(c, c.x, c.z - .4, (0, 8), (6.1, 5.3), (.3, 4.5), lit=.4, seed=5, pair=True, off=.2, where=out & (np.abs(c.N[:, 2]) < .5))
    c.col, c.glow, c.rough = np.where(end[:, None], a[0], c.col), np.where(end[:, None], a[1], c.glow), np.where(end, a[2], c.rough)
def tower_wall(c): stone(c); u = np.where(np.abs(c.N[:, 0]) > .7, c.y, c.x); storeys(c, u, c.z - 1.4, (1, 8), (5., 3.8), (2.2, 5.2), lit=.45, seed=8, pair=True, off=.4)
def link_wall(c): stone(c); storeys(c, c.y, c.z - .6, (0, 5), (4.6, 2.6), lit=.2, seed=9)
def roofing(c): weathered(ROOF, (9.4, 9.4), 9)(c); c.lay(.35 * step(.5, .68, cloud(c.P, .1, 31, 3)), ROOF * .66); frosted(c, .54, 2)
def lid(c):
    """What stands on a long roof: pale walls with small windows, a dark roof in a pale frame"""
    weathered(BAND * .95, (8.2, 8.2), 9)(c); top = (c.N[:, 2] > .8) * step(1.3, 1.6, c.edge); c.lay(top, ROOF * (.86 + .3 * cloud(c.P, .1, 41, 3))[:, None]); frosted(c, .54, 3); storeys(c, np.where(np.abs(c.N[:, 0]) > .7, c.y, c.x), c.z - TOP - .6, (0, 1), (4.4, 2.6), (.5, 2.), 9., lit=.0, ribbon=False)

def helipad(c):
    """On the tower: a white disc with a red heart in a red ring, for those who come by air"""
    weathered(BAND * .96, None, 9)(c); up = c.N[:, 2] > .8; x, y = c.x - 3.3, c.y - .4; r = np.hypot(x, y); c.lay(up * step(1., 1.3, c.edge), ROOF * 1.1); c.lay(up * step(7.5, 7.2, r), rgb(238, 234, 226)); c.bare = np.maximum(c.bare, .92 * up * step(7.9, 7.5, r)); red = rgb(200, 36, 32); c.lay(up * band(5.9, 7.1, r, .12), red); u, v = x / 3., y / 3. + .12; c.lay(up * step(.06, -.06, (u * u + v * v - 1) ** 3 - u * u * v ** 3) * (r < 5), red); c.lies -= up * 1.

def tumbled(wide, seed):
    """A piece of wall that lies on its back: one sees its rows of windows from above, broken and sooty"""
    def paint(c): weathered(WHITE * .96, None, seed)(c); up = np.abs(c.LN[:, 2]) > .7; storeys(c, c.a, c.b + 50.4, (0, 99), (7.3, 5.2), (2.3, 5.3), lit=0., seed=seed, where=up, pair=True); c.lay(.8 * step(.7, .3, c.edge) * up, BAND); charred(c, .5, seed)
    return paint

def block(b, plan, outer, hits, state):
    """One of the two long houses; outer: 1 or -1, the side with the balconies"""
    x0, x1, y0, y1 = plan; flat = state == 'rubble'; top = TOP if not flat else 27.; q = box(x0, x1, y0, y1); b.walls(q, (-2, top), 1.1, (), hits, paint=long_wall, inside=rgb(84, 75, 66)); far = y1 if outer > 0 else y0; cut = [h[:3] for h in hits]; gone = lambda x, z, more=0.: any(math.hypot(x - h[0], far - h[1]) < h[2] + more and z > h[3] - 3 for h in hits)
    slabs(b, box(x0 + .6, x1 - .6, y0 + .6, y1 - .6), hits, [z for z in np.arange(7.4, top - 4, 7.2 if state != 'ruin' else 14.4)], rgb(92, 82, 72), 1 if outer > 0 else 4)
    for i, z in enumerate(np.arange(5., 57, 7.2)):                       # balconies, each a band of white over a dark row of doors
        if z > top - 1: break
        runs_, start = [], x0
        for x in np.arange(x0, x1 + .1, 2.4):
            if gone(x, z): start < x - 4 and runs_.append((start, x - 1.5)); start = x + 2.4
        start < x1 - 4 and runs_.append((start, x1)); [b.box((a, e), sorted((far - outer * .3, far + outer * 1.6)), (z, z + 2.6), lambda c: (weathered(BAND, None, 5)(c), streaks(c, 60, .2)), w=.15 if state != 'ruin' else 0) for a, e in runs_]
    if flat: return
    b.roof(q, top - .3, 1., 1.1, .5, cut, [ragged(h[0] * .75, (y0 + y1) / 2, (6, 5), 3) for h in hits[1:2]], paint=roofing, edge=weathered(BAND, None, 4)); m = (y0 + y1) / 2; a, e = -49, 10.8
    if state != 'whole':
        for h in sorted(hits, key=lambda h: -h[2])[:1]: e = min(e, h[0] - math.sqrt(max(h[2] ** 2 - min(abs(h[1] - m) - 8, h[2]) ** 2, 0)) - 2) if h[0] > 0 else e
    b.on('HOUSECOLOR01'); b.walls(box(a, e, m - 9.6, m + 9.6), (top - .6, top + .35), 1.9, paint=army, low=top - .6, w=.1); b.on('body')
    b.box((a + 1.7, e - 1.9), (m - 7.8, m + 7.8), (top - .6, top + 3.4), lid, w=.25); [b.box((x - 2.4, x + 2.4), (m - 2, m + 2), (top + 3.2, top + 5), metal(rgb(150, 152, 148))) for x in (-38, -22) if x < e - 4]; b.fan((-8, m + 3, top + 3.4), 2, None, metal(rgb(150, 152, 148)), high=1.2) if e > -2 else None

def rubble():
    """Nothing stands any more: walls and roofs lie across each other, low, and the tower's lid with the sign on top of them"""
    b = Building(weathered(WHITE), 'rubble', pages=2); b.look |= dict(bright=.96, side=.94, dusty=.3); g = np.random.default_rng(4); dark = lambda c: (stained(rgb(104, 94, 82), None, 6)(c), charred(c, .5, 9))
    for x, y, rx, ry, h in ((-14, -44, 33, 13, 6), (-16, 45, 33, 13, 6), (3, 0, 20, 16, 7), (36, 0, 12, 11, 2)): mound(b, (x, y, 0), (rx, ry), h, dark, seed=int(abs(x) + h)); b.chunks((x, y, .5), (rx, ry), 16, (1.6, 5.2), lambda c: (weathered(WHITE * .9)(c), charred(c, .3, 7)), high=h * .8, seed=int(abs(y)) + 3)
    def piece(x, y, z, a, d, roll, pitch, turn, paint, thick=.7, lip=0.):
        M = put((x, y, z), turned(('x', roll), ('y', pitch), ('z', turn))); b.box((-a, a), (-d, d), (-thick, thick), paint, at=[M], w=.3)
        if lip: [b.box(*q, (-thick, lip), lambda c: (weathered(BAND * .9)(c), charred(c, .44, 12)), at=[M], w=.25, fine=.6) for q in (((-a, a), (d - 1.1, d)), ((-a, a), (-d, -d + 1.1)), ((a - 1.1, a), (-d, d)))]
    roofs = lambda c: (roofing(c), charred(c, .4, 14))
    for side, k in ((-1, 0), (1, 3)):                                    # the two long houses: a roof in a pale frame that has come down askew, walls with windows that lie over and under it
        y = side * 45; piece(-26, y, 9.5, 25, 11, side * 15, 7, side * 5, roofs, lip=1.5); piece(6, y - side * 2, 7, 15, 10, -side * 12, 13, -side * 16, roofs, lip=1.5); piece(-30, y + side * 11, 6, 21, 8, side * 30, 3, side * 3, tumbled(50, 2 + k)); piece(1, y + side * 9, 4.5, 20, 7.2, side * 22, -5, -side * 9, tumbled(40, 3 + k)); piece(-8, y - side * 11, 5.5, 23, 7.2, -side * 26, -4, side * 7, tumbled(46, 4 + k)); piece(-46, y - side * 3, 8, 9, 7, 12, -24, 80 + side * 9, tumbled(20, 5 + k))
        b.rods([((g.uniform(-48, 16), y + g.uniform(-11, 11), g.uniform(3, 9)), (g.uniform(-48, 16), y + g.uniform(-11, 11), g.uniform(10, 17))) for _ in range(7)], .42, rgb(150, 142, 130), 4)
    piece(-9, 3, 9, 13, 8, 10, 14, 74, tumbled(26, 8)); piece(-1, -17, 7, 15, 7, -24, 6, 12, tumbled(30, 9)); piece(-3, 19, 7, 14, 7, 22, -8, -10, tumbled(30, 10)); piece(20, 12, 5.5, 11, 6.4, 8, 20, 48, tumbled(22, 11)); piece(21, -13, 5, 11, 6.4, -9, 17, -38, tumbled(22, 12)); piece(39, 1, 3, 13, 10, 5, 7, -14, lambda c: (weathered(rgb(150, 146, 138))(c), charred(c, .25, 15)), lip=.9); piece(30, 16, 1.5, 7, 5, 6, 4, 35, tumbled(14, 13))
    b.on('body', lean=put((8, -2, 16), turned(('x', 13), ('y', 15), ('z', -24))) @ put((-3.3, -.4, -69.2))); b.box((-7, 13.7), (-7.8, 8.7), (67, 69.2), helipad, w=.3, fine=1.6); b.on('body'); b.bent([(x, y, 8) for x, y in ((-40, -38), (-12, -50), (14, -40), (-38, 40), (4, 50), (10, 9), (-12, -8))], 4, 5.)
    finer(b, .9); [b.casts(q, (-1, h)) for q, h in ((box(-48, 16, -54, -36), 9), (box(-48, 16, 36, 54), 9), (box(-12, 24, -18, 18), 10))]; return b

def make(state='whole'):
    if state == 'rubble': return rubble()
    hurt, ruin, flat = state != 'whole', state in ('ruin', 'rubble'), state == 'rubble'; b = Building(weathered(WHITE), state, pages=2); b.soot = soot(state); b.look |= {'whole': dict(bright=1., side=.95), 'damaged': dict(bright=1.02, side=.95, dusty=.3), 'ruin': dict(bright=.97, side=.9, dusty=.5), 'rubble': dict(bright=.92, side=.9, dusty=.5)}[state]; hit = HIT[state]; s, n, k = (hit.get(w, []) for w in ('south', 'north', 'core'))
    for plan, outer, hits in ((SOUTH, -1, s), (NORTH, 1, n)):            # a long house that is hit sags in its middle, with its balconies, its strip of colour and what stands on it
        since = b.now(); block(b, plan, outer, hits, state); fold = SAG.get((state, outer))
        if fold: x0, x1, y0, y1 = plan; (a, x, deep, e) = fold; b.pieces[since[0]:] = [p for p in b.pieces[since[0]:] if p.sheets]; b.sink(since, folded([(x0 - 3, y0 - 3, a), (x0 - 3, y1 + 3, a), (x, y0 - 3, deep), (x + 4, y1 + 3, deep * .7), (x1 + 3, y0 - 3, e), (x1 + 3, y1 + 3, e)], [(0, 2, 1), (1, 2, 3), (2, 4, 3), (3, 4, 5)]), 9 if state == 'damaged' else 5, TOP - .8)
    high = 60.2 if not flat else 24.
    # The links, and the tower: a core with four corners that stand out, two steps on its top
    for y0, y1, e0, e1 in ((12.5, 33, 13, 24.4), (-33, -12.5, -24.4, -13)):
        b.walls(box(-7.1, 13.4, y0, y1), (-2, 36.4 if not flat else 14), 1, paint=link_wall); b.roof(box(-7.1, 13.4, y0, y1), 36. if not flat else 13.6, .8, .9, .4, paint=roofing, edge=weathered(BAND, None, 4))
        flat or b.box((-5, 10.4), (e0, e1), (35.8, 43.6), lambda c: (stone(c), storeys(c, np.where(np.abs(c.N[:, 0]) > .7, c.y, c.x), c.z - 36, (0, 1), (4., 2.4), lit=.2)))
    since = b.now(); core = box(*CORE); b.walls(core, (-2, high), 1, (), k, paint=tower_wall, inside=rgb(122, 112, 98)); slabs(b, box(CORE[0] + .6, CORE[1] - .6, CORE[2] + .6, CORE[3] - .6), k, np.arange(8.4, high - 4, 7.2 if state != 'ruin' else 14.4), stained(OLD * .94, None), 2)
    for i, (x0, x1, y0, y1) in enumerate(WINGS):
        q = box(x0, x1, y0, y1); mine = [h for h in k if math.hypot((x0 + x1) / 2 - h[0], (y0 + y1) / 2 - h[1]) < h[2] + 5]; t = (61.4 if not flat else [12, 16, 27, 24][i]); b.walls(q, (-2, t), 1, (), mine, paint=tower_wall, inside=rgb(122, 112, 98)); slabs(b, box(x0 + .5, x1 - .5, y0 + .5, y1 - .5), mine, np.arange(8.4, t - 4, 7.2 if state != 'ruin' else 14.4), stained(OLD * .94, None), i)
        if not (ruin and mine): b.roof(q, t - .3, .8, .9, .4, [h[:3] for h in mine], paint=roofing, edge=weathered(BAND, None, 4))
    if not flat:
        b.roof(core, high - .3, .9, 1., .5, [h[:3] for h in k], paint=roofing, edge=weathered(BAND, None, 4)); tip = state == 'ruin'; b.on('body', lean=put((3, 0, 60), turned(('x', 13), ('y', 9))) @ put((-3, 0, -61.5)) if tip else None)
        b.box((-12.6, 18.2), (-9.8, 10.2), (59.6, 67.), lambda c: (stone(c), storeys(c, np.where(np.abs(c.N[:, 0]) > .7, c.y, c.x), c.z - 60.4, (0, 1), (3.4, 2.9), (1.8, 4.8), lit=.3, ribbon=True)), w=.3); b.box((-7, 13.7), (-7.8, 8.7), (66.6, 69.2), helipad, w=.3, fine=1.6); b.vent((-10, -6.5, 67), (3, 3.4, 2), 0, metal(rgb(150, 152, 148))); b.on('body')
    if state == 'ruin':                                                  # the tower has broken and tips over towards the canopy, with the sign on it
        b.pieces[since[0]:] = [p for p in b.pieces[since[0]:] if p.sheets]; b.sink(since, folded([(-20, -22, -4.), (-20, 22, -7.), (30, -22, 21.), (30, 22, 15.)], [(0, 2, 1), (1, 2, 3)]), 18, 60)
    # A pale fin up the front, the canopy on its four pillars, the lit door below it
    flat or b.box((22.8, 24.), (-.9, .9), (21, 60 if state == 'whole' else 52), weathered(BAND, None, 4)); door_ = lambda c: (c.lay(c.all, rgb(60, 78, 84)), joints(c, (3.1, c.y, 0), dark=-.9, wide=.2), c.lay(step(.5, .2, c.edge), BAND), c.__dict__.update(glow=c.glow + LAMP * (.8 * (c.edge > .6) * (not ruin))[:, None])); flat or b.box((22.6, 23.5), (-6.2, 6.2), (.2, 9.6), door_, w=.1)
    roof_ = lambda c: (weathered(rgb(150, 146, 138), (7, 8.1), 5)(c), c.lay(.9 * step(1.5, 1.2, c.edge) * (c.N[:, 2] > .8), BAND), frosted(c, .6), c.lay(.9 * (c.N[:, 2] > .8) * np.maximum.reduce([step(.15, -.15, np.maximum(np.abs(c.x - x) - 2.2, np.abs(c.y - y) - 1.6)) for x, y in ((31, 6.4), (31, -6.4), (43, 6.4), (43, -6.4))]), rgb(70, 92, 100))); pillars = [(48.7, 9.6), (48.7, -9.6), (27.4, 9.6), (27.4, -9.6)]
    b.on('body', lean={'whole': None, 'damaged': put((23.5, 0, 20), turned(('y', 5), ('x', 9))) @ put((-23.5, 0, -20)), 'ruin': put((24, 1, 16), turned(('y', 27), ('x', 11))) @ put((-23.5, 0, -20)), 'rubble': put((28, 2, 4), turned(('y', 8), ('x', -7))) @ put((-23.5, 0, -20))}[state]); b.box((23.5, 51.5), (-12.2, 12.2), (19.9, 21.8), roof_, w=.3); b.on('body')
    for i, (x, y) in enumerate(pillars):
        if state == 'whole' or state == 'damaged' and i != 1: b.box((x - 1.3, x + 1.3), (y - 1.3, y + 1.3), (-2, 20.2 if not hurt else [19.2, 0, 20, 18.6][i]), weathered(BAND, None, 4))
        else: b.box((x - 1.3, x + 1.3), (y - 1.3, y + 1.3), (-2, [5, 2.4, 9, 7][i]), weathered(BAND, None, 4), top=.3)
    flat or b.tube([(18, 54.9, 57), (18, 54.9, 83.4)], .34, rgb(134, 134, 128), 6)
    for at, foot in LAMPS[state]: red_lamp(b, at, foot)
    # What has fallen, before each place that is broken
    if hurt:
        for i, (x, y, r, z) in enumerate(h for w in (s, n, k) for h in w):
            u = V(x - 1, y * .9); u = u / max(np.linalg.norm(u), 1); at = (min(x + 3, 30.), y + math.copysign(3, y), 0); mound(b, at, (r * .62, r * .55), r * (.3 if not flat else .36), weathered(WHITE * .74, None, 5), seed=i + 2); b.chunks(at, (r * .95, r * .9), 5 + int(r * .45), (1.4, 4.6), weathered(WHITE * .88, None), high=r * .22, seed=i + 5); b.bent([(x - math.copysign(r * .5, x), y - math.copysign(1., y), z + 1)], 3)
        ruin and b.chunks((38, 0, 0), (15, 14), 14, (1.2, 3.8), weathered(WHITE * .88, None), high=1, seed=30)
    if flat:
        for x, y, t, g in ((-20, -44, 24, 14), (-26, 45, -20, 16), (0, 2, 12, -18)): b.on('body', lean=put((x, y, 15), turned(('x', g), ('y', t * .7), ('z', t)))); b.box((-15, 15), (-9, 9), (-.7, .7), roofing, w=.3); b.on('body')
        mound(b, (-16, -44, 0), (24, 12), 13, rgb(140, 133, 118), seed=21); mound(b, (-22, 45, 0), (26, 12), 13, rgb(140, 133, 118), seed=22); mound(b, (4, 0, 0), (19, 15), 12, rgb(140, 133, 118), seed=23); [b.chunks((x, y, 2), (20, 13), 13, (1.6, 5.), weathered(WHITE * .85, None), high=11, seed=40 + i) for i, (x, y) in enumerate(((-10, -44), (-14, 45), (6, 0)))]
    hurt and sooted(b, .2 if not ruin else .33, 5, dark=ruin)
    if state == 'ruin': write = men.webp; men.webp = lambda a, q=90: write(a, min(q, 78))          # soot is hard to press together: this file has to stay below 700 KB
    finer(b, .8 if not hurt else .62)
    t = {'rubble': 20}.get(state, 57); [b.casts(box(p[0] + .7, (p[1] - .7) if not hurt else p[1] - max([h[2] for h in hs if h[0] > 0] + [1]) * .7, p[2] + .7, p[3] - .7), (-1, t)) for p, hs in ((NORTH, n), (SOUTH, s))]; b.casts(box(-17, 22, -12, 12), (-1, 60 if not flat else 16)); flat or b.casts(box(-12, 17.6, -9.2, 9.6), (58, 66)); b.casts(box(-6.4, 12.7, -33, 33), (-1, 35.6 if not flat else 12)); hurt or b.casts(box(24, 51, -11.7, 11.7), (20, 21.4)); [b.casts(box(x0 + .5, x1 - .5, y0 + .5, y1 - .5), (-1, 61 if not flat else 11)) for i, (x0, x1, y0, y1) in enumerate(WINGS) if not (ruin and i < 2)]; return b
