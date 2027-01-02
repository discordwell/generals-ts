# What is painted on the ground of China's airfield: the plates on which jets roll, the star between the runways, the place for helicopters, what has burnt on them, and where snow and sand stay. airfield_china.py lays it.
from buildings.airfield_china_parts import *
from buildings.airfield_usa_plate import smeared, strewn

PLATE, RUNWAY, FLOOR, HELI, DISC = .8, 1.1, .2, .8, 1.2                   # heights: the plate, the runways, the ground of the small hangar, the place for helicopters
LANES = (9.05, -48.95); HALF = 17.35                                      # the middle of both runways, and half their width
MIDDLE = -19.95                                                           # between them
X = -13.6                                                                 # the middle of the small hangar
PAD = (46.75, 56.05)
CEMENT, ASHEN, WORN, EARTH = rgb(118, 112, 97), rgb(102, 100, 93), rgb(104, 97, 83), rgb(80, 66, 50)
NIGHTGREEN, OIL, CINDER = rgb(46, 52, 32), rgb(34, 31, 28), rgb(30, 27, 25)
LINE, CRISP = rgb(232, 176, 54), rgb(240, 236, 222)                       # the marks of a runway: an unbroken yellow line along its edges and thin white dashes are what one knows it by from above
STATE = ['whole']                                                         # of the building that is being painted

# ---------------------------------------------------------------- old concrete
# Joints that run along the runways, from the middle of each, and the long and short slabs between them: no two strips alike
STRIPS = {1: ((-17.4, -11.4, -3.1, 2.6, 11.9, 17.4), 21.), -1: ((-17.4, -9.2, -4.1, 4.4, 9.8, 17.4), 24.), 0: ((-11.8, -4.2, 5.4, 11.8), 17.)}
BLOCKS = {1: (-17.4, -8.3, -.6, 9.6, 17.4), -1: (-17.4, -10.1, .4, 8.1, 17.4), 0: (-11.8, -3.1, 4.3, 11.8)}         # the row of large ones before the gates, along Y
MENDED = [(22, 37, 2.6, 11.9, .74), (51, 61.5, -3.1, 2.6, .8), (-25, -14, 15, 26, .84), (13, 29, -58, -53, .78), (44, 60, -64, -58.1, 1.14), (-16, -7, -64, -52, .8), (62, 71, -44.5, -39.1, 1.12), (34, 41, 20.9, 26, .8)]      # where it has been mended: along X, along Y, how dark
DRIPS = [(-19.5, 10.6, 1.9), (-19.1, -50.2, 2.1), (-18.4, -19.2, 1.7), (-13.5, 43.3, 1.8), (-26, 8.4, 1.1), (-12.6, -47.6, 1.2), (-6, 61, 1.5)]      # oil, below the places of the jets: x, y, how wide
def slabs(x, u, strips, long, seed):
    """Concrete cast in strips along x, each parted across at places of its own. Out: how far the next joint is, a chance for each slab, one for each strip"""
    edges = np.array(strips); k = np.clip(np.searchsorted(edges, u) - 1., 0, len(edges) - 2); off = long * chance(k, seed=seed); g = np.floor((x - off) / long); near, cell = np.full(len(x), 99.), g - 1
    for i in (-1, 0, 1, 2): at = off + long * (g + i + .8 * (chance(g + i, k, seed=seed + 1) - .5)); near = np.minimum(near, np.abs(x - at)); cell = cell + (x > at)
    return np.minimum(near, np.abs(u[:, None] - edges).min(1)), chance(cell, k, seed=seed + 2), chance(k, seed=seed + 3)
def cast(c, u, on, kind, seed):
    """Its slabs: each strip and each slab of a tone of its own, tar in the joints, corners that have crumbled"""
    near, who, strip = slabs(c.x, u, *STRIPS[kind], seed); crumbled = near - .6 * step(.6, .8, cloud(c.P, .42, seed + 4, 2)); tone = mix(mix(CEMENT, ASHEN, .9 * step(.35, .75, strip)), WORN * .84, .8 * (who > .8)); c.col = mix(c.col, tone * (.84 + .22 * who + .12 * strip)[:, None], on)
    c.col = c.col * (1 - on * (.16 + .26 * strip) * np.exp(-(np.maximum(crumbled, 0) / .24) ** 2))[:, None]
def blocks(c, u, on, kind, seed):
    """The row of large worn blocks before each gate: wide dark joints, a light edge above, corners worn round"""
    edges = np.array(BLOCKS[kind]); k = np.clip(np.searchsorted(edges, u) - 1., 0, len(edges) - 2); who = chance(k, seed=seed); end = -31 + 3.4 * (who - .5); d = np.minimum(np.abs(u[:, None] - edges).min(1), end - c.x) - .8 * step(.5, .8, cloud(c.P, .4, seed + 2, 2)); on = on * (c.x < end + .3)
    c.col = mix(c.col, mix(CEMENT, ASHEN, .5 * chance(k, seed=seed + 5)) * (.86 + .34 * chance(k, seed=seed + 1))[:, None] * (.9 + .2 * cloud(c.P, .3, seed, 3))[:, None], .9 * on); c.col = c.col * (1 + .2 * on * band(.45, 1.1, d, .2))[:, None] * (1 - .66 * on * np.exp(-(np.maximum(d, 0) / .32) ** 2))[:, None]

# ---------------------------------------------------------------- what it has suffered
# Few that have gone off, and no two alike: (x, y, how wide, where its soot is drawn out to, how long, seed). Soot drawn along: (path, how wide, how much, seed). On the place for helicopters: (x, y, half its width, half its depth, seed)
CRACKS = {'whole': [], 'damaged': [(42, -59, 6.9, 176, 2.7, 3), (-13, 19.2, 5.8, -4, 2.2, 8)], 'ruin': [(46, -58.8, 7.3, 176, 2.9, 3), (-19, -59, 6, 6, 2.4, 14), (34, 19.2, 6, 184, 2.9, 21)]}
SMEARS = {'whole': [], 'damaged': [([(82, 13), (16, 6)], 8, .8, 1), ([(-34, 4), (22, 10)], 7, .65, 2), ([(-38, -58), (12, -61)], 6, .75, 3), ([(30, -45), (-14, -44)], 7, .7, 4), ([(-34, -15), (12, -23)], 7, .7, 5), ([(82, -43), (52, -39)], 5, .6, 6)],
          'ruin': [([(84, 13), (34, 6)], 8, .75, 1), ([(-38, 3), (18, 12)], 8, .75, 2), ([(-40, -59), (10, -57)], 7, .7, 3), ([(20, -45), (-20, -43)], 7, .8, 4), ([(-38, -12), (-2, -26)], 7, .75, 5), ([(84, -43), (60, -38)], 5, .7, 6), ([(2, 40), (-30, 41)], 5, .6, 7)]}
TORN = {'whole': [], 'damaged': [(28, 77, 13, 6, 5), (59, 78, 19, 7, 9), (20, 58, 6, 9, 13)], 'ruin': [(28, 77, 15, 7, 5), (58, 78, 21, 8, 9), (76, 54, 5, 13, 13), (19, 52, 6, 14, 17), (58, 34, 17, 5, 21)]}
def sooted(c, k, near):
    """Grey soot that thins out, the concrete showing through it in streaks. k: how much; near: 1 where it is black"""
    c.col = c.col * (1 - k[:, None] * V(.74, .76, .77)); c.lay(.8 * near, CINDER); c.lies -= .75 * k + near
def burst(c, x, y, r, turn=0., long=2., seed=1):
    """Where a shell has gone off: the broken slabs in its heart are pieces of their own (`shattered`), here is the dark ground below them, a grey ring of dust flung round it, and long soot, drawn out towards `turn` (degrees), that thins to nothing. Its edge is soft and has no lobes, or from above it is the shadow of a tree."""
    a = math.radians(turn); w, v = (c.x - x) * math.cos(a) + (c.y - y) * math.sin(a), (c.y - y) * math.cos(a) - (c.x - x) * math.sin(a); q = np.hypot(np.where(w > 0, w / long, w / 1.25), v) / r; round_ = np.hypot(w, v) / r
    n, hair, fine = cloud(c.P, .16, seed, 2) - .5, cloud(np.c_[w * .07, v * .8, 0 * w], 1., seed + 2, 3), cloud(c.P, .8, seed + 3, 3); k = np.clip(1.3 - .62 * (q + .5 * n), 0, 1) ** 1.35 * (.46 + .85 * step(.28, .72, hair)); sooted(c, .82 * np.clip(k, 0, 1), step(.72, .44, round_ + .5 * n + .3 * (fine - .5)) * (.72 + .5 * (1 - fine)))
    dust = np.exp(-((round_ + .5 * n - 1.02) / .2) ** 2) * (.25 + .75 * step(.35, .62, cloud(c.P, .5, seed + 5, 3))); c.lay(.5 * dust, rgb(168, 162, 150)); joint, who = splinters(c, 1.1, seed + 9); c.lay(.7 * (who > 1 - .09 * step(1.9, .9, round_ + n) * step(.4, .7, round_)) * step(.85, .45, joint), rgb(160, 153, 138))          # dust, and crumbs in it
def singed(c, spots, much=1.):
    """The place for helicopters where it has burnt along its edges: soot that is black at the edge and thins out inwards, grey dust before it, crumbs of concrete; its marks show through"""
    for x, y, w, h, seed in spots:
        n, fine = cloud(c.P * V(.7, .7, 1), .17, seed + 11, 3) - .5, cloud(c.P, .75, seed + 2, 3); q = np.hypot((c.x - x) / w, (c.y - y) / h) + .55 * n; k = np.clip(1.25 - .72 * q, 0, 1) ** 1.25 * (.5 + .75 * step(.25, .7, cloud(c.P * V(.35, 1, 1), .5, seed + 3, 3))); sooted(c, .86 * much * np.clip(k, 0, 1), .85 * much * step(.66, .25, q + .7 * (fine - .5)))
        c.lay(.34 * much * np.exp(-((q - 1.12) / .16) ** 2) * step(.3, .65, fine), rgb(164, 158, 148)); joint, who = splinters(c, 1.2, seed + 7); c.lay(.75 * much * (who > 1 - .05 * step(1.5, .7, q)) * step(.85, .45, joint), rgb(128, 122, 110))
def shattered(b, height):
    """The concrete in the heart of each burst: wedges of the plate that it has heaved up, flush with it outside and standing up towards the middle, so that their faces catch light; between them some are gone and it is dark. Lower than a jet's belly, and none where its wheels roll."""
    for x, y, r, turn, long, seed in CRACKS[b.state]:
        g = np.random.default_rng(seed); n = 9; at = np.sort((np.arange(n) + g.uniform(-.28, .28, n)) * 2 * math.pi / n); lost = set(g.permutation(n)[:2])
        for i, (a, e) in enumerate(zip(at, np.r_[at[1:], at[0] + 2 * math.pi])):
            if i in lost: continue
            mid, far, near = (a + e) / 2, r * g.uniform(.74, 1.04), r * g.uniform(.3, .56); gap = .22; M = put((x + 1.2 * far * math.cos(mid), y + far * math.sin(mid), height(x, y)), turned(('y', g.uniform(9, 21)), ('x', g.uniform(-5, 5)), ('z', math.degrees(mid))))          # X away from the middle, 0 at its outer edge
            half = lambda q, k: k * (q * math.tan((e - a) / 2 * .96) - gap); plan = [(near - far, half(near, -g.uniform(.7, 1))), (.0, half(far, -g.uniform(.8, 1))), (.35 * g.uniform(.2, 1), g.uniform(-.5, .5)), (.0, half(far, g.uniform(.8, 1))), (near - far, half(near, g.uniform(.7, 1))), (near - far - .5 * g.uniform(0, 1), 0)]; tone = g.uniform(.86, 1.14)
            def skin(c, tone=tone, seed=seed + i, deep=far - near): heavy(CEMENT * 1.2 * tone, None, None, seed)(c); up = c.LN[:, 2] > .6; c.col = c.col * (1 - .62 * ~up)[:, None]; c.lay(up * (.18 + .6 * step(-.45 * deep, -1.05 * deep, c.a + 1.6 * (cloud(c.P, .5, seed, 3) - .5))), SOOT); c.lies -= .85; c.bare = np.maximum(c.bare, .5)
            b.add(solid([np.c_[np.array(plan), np.full(6, z)] for z in (-.5, .14)], .1), skin, M, fine=1.3)
def blasted(c):
    """A veil of soot over all of it, streaks that run along, and what has gone off"""
    state = STATE[0]
    if state == 'whole': return
    n = cloud(c.P * V(.4, 1, 1), .06, 41, 4); c.col = c.col * (1 - (.3 if state == 'damaged' else .34) * step(.46, .7, n))[:, None]; c.lies -= .2 * step(.5, .68, n)
    for path, wide, much, seed in SMEARS[state]: smeared(c, path, wide, much, seed)
    for q in CRACKS[state]: burst(c, *q)
def shredded(c, u, v):
    """How much of a sign on the ground is still there: torn off in rays when something has gone off beside it"""
    if STATE[0] == 'whole': return 1
    a, r = np.arctan2(v, u), np.hypot(u, v); n = .55 * cloud(np.c_[np.cos(a) * 3.2, np.sin(a) * 3.2, r * .12], 1., 33, 3) + .45 * cloud(c.P, .38, 12, 3); lost = .36 if STATE[0] == 'damaged' else .45; return step(lost - .03, lost + .04, n)

# ---------------------------------------------------------------- where snow and sand stay
def drifts(c):
    """Where the wind lays it, drawn along the runways. The concrete is a little paler and cooler there: a film of sand would make it as brown as the desert. To be called before anything is painted on the concrete"""
    drawn = step(.4, .66, cloud(c.P * V(.13, 1, 1), .17, 18, 2)); c.lay(.3 * drawn * (c.N[:, 2] > .8), rgb(156, 162, 162)); return drawn
def heaped(c, far, wide=5., seed=15):
    """Soft drifts against a wall, a kerb or an edge that is `far` away: thick there, gone after some `wide` units, here broad and there hardly any"""
    n = cloud(c.P, .055, seed, 2); return step(1., 0., far / (wide * (.25 + 1.5 * step(.34, .68, n))) + .3 * (cloud(c.P, .3, seed + 4, 2) - .5))
def frosted(c, drawn, tyres, marks=0., much=.62):
    """A thin even veil, longer drifts in it, both rubbed off where wheels run and thin on what is painted there"""
    return (.2 + .08 * cloud(c.P * V(.3, 1, 1), .5, 19, 3) + much * drawn * (.75 + .5 * cloud(c.P, .33, 23, 2))) * (1 - .75 * np.clip(tyres, 0, 1)) * (1 - .72 * np.clip(marks, 0, 1))

# ---------------------------------------------------------------- the ground and its marks
def apron(c):
    """Old concrete in strips, a row of large blocks before the gates; yellow and white that has been driven over, long ways of wheels, oil where jets stand"""
    x, y = c.x, c.y; near_ = y > MIDDLE; lane = np.where(near_, y - LANES[0], y - LANES[1]); way = np.abs(lane) < HALF + .2; flat = c.N[:, 2] > .8; c.lay(c.all, CEMENT * .9, .9)
    for kind, on in ((1, near_), (-1, ~near_)): cast(c, np.clip(lane, -17.3, 17.3), 1. * on * flat, kind, 5 + kind); blocks(c, lane, on * way * flat * 1., kind, 15 + 3 * kind)
    for x0, x1, y0, y1, k in MENDED: d = np.minimum(np.minimum(x - x0, x1 - x), np.minimum(y - y0, y1 - y)) + .8 * (cloud(c.P, .4, 19, 2) - .5); on = flat * step(-.1, .1, d); c.col = c.col * (1 - (1 - k) * on - .3 * flat * np.exp(-(d / .28) ** 2))[:, None]
    blotch(c, 1.08, .84, .07, 6, .8); hair = cloud(c.P * V(.04, 1, 1), .75, 12, 3); c.lay(.34 * flat * step(.56, .74, hair), WORN * .6); c.lay(.24 * flat * step(.46, .3, hair), rgb(182, 172, 146))                           # grit that wheels and wind have drawn along
    drawn = drifts(c); run = way * (x > 8); tyres = way * (wheels(lane, 3.3, 1.3) * (.5 * step(-34, -22, x) + .5 * step(2, 18, x)) + .35 * step(6, 26, x) * (np.exp(-((lane + 11.2) / 1.) ** 2) + np.exp(-((lane - 11.4) / .8) ** 2))); c.lay(.52 * np.clip(tyres, 0, 1) * (.42 + .58 * step(.34, .6, cloud(c.P * V(.05, 1, 1), .9, 13, 3))) * (.7 + .3 * step(.3, .6, cloud(c.P * V(.2, 1, 1), .12, 14, 2))), TYRE)
    oiled(c, flat); rim_ = np.minimum(np.where(way, HALF - np.abs(lane), 99), np.where(way, 82.5 - x, 99)); bitten = flat * step(.9, .2, rim_ + 2.6 * (cloud(c.P, .3, 21, 3) - .36)); c.lay(.3 * flat * band(.02, .5, rim_, .1), rgb(196, 188, 166))           # the kerb catches light, or the plates would run into the desert; here and there it has crumbled
    worn = (.8 + .2 * step(.62, .42, cloud(c.P, .15, 5, 3))) * flat * way; edge = (.5 + .5 * step(.66, .56, cloud(c.P * V(.4, 0, 0) + V(0, 5, 0) * near_[:, None], .11, 31, 2))) * band(16, 16.85, np.abs(lane), .08) * (x > -28); marks = worn * edge; c.lay(marks, LINE)
    for q in ((-.2, 8.2), (73.6, 82)):
        for i in (0, 1): on = worn * band(q[0], q[1], x, .1) * (np.abs(y - LANES[i]) < 16); slanted(c, q, (LANES[i] - 15.9, LANES[i] + 15.9), 4.4, LINE, worn * .95); marks = np.maximum(marks, .8 * on)
    for on, colour in ((band(-.45, .45, lane, .08) * band(-30, -4.5, x, .1), LINE), (band(-2.4, 2.4, lane, .1) * band(-5.3, -4.3, x, .1), LINE), (run * band(7.95, 8.75, np.abs(lane), .08) * dashed(x, 14.2, 6.3, 9.2) * (x < 72.5), CRISP)): c.lay(worn * on, colour); marks = np.maximum(marks, worn * on)
    c.lay(.7 * bitten, EARTH * .9); wall_ = np.where(way, np.minimum(np.where(x > 8, np.abs(y - 25.3), 99), np.abs(y + 65.5)), 99); beside = np.minimum(wall_ + .6, rim_ + 1.3); strewn(c, np.where(way, np.maximum(frosted(c, drawn, 1.2 * tyres, marks) * step(-38, -30, x), .95 * heaped(c, beside) * (1 - .55 * marks)), .62)); blasted(c)
def oiled(c, on):
    for i, (x, y, r) in enumerate(DRIPS): q = np.hypot((c.x - x) / 2.4, c.y - y) / r + 1.3 * (cloud(c.P, .5, 51 + i, 3) - .5); c.lay(.5 * on * step(1.1, .3, q), OIL); c.lay(.3 * on * step(2., .7, q), OIL); c.lies -= .5 * on * step(1, .6, q)
PLUMES = [((1., 4.4), (11.1, 8.6), 2., 1.2), ((1.4, 2.9), (11.4, 5.5), 2.1, 1.), ((1.8, 1.3), (10.9, 2.5), 2.1, .8), ((1.8, -.3), (9.9, -.3), 2., .6), ((1.6, -1.8), (8.4, -2.9), 1.8, .4), ((1.2, -3.2), (6.4, -5.2), 1.5, .2)]
def winged(c, on, u, v):
    """The star between the runways: red in a black outline, and from behind it a wing sweeps out on each side, white with dark edges, its feathers lying over each other and torn at their ends, as wide as the bay. PLUMES: where each feather begins and ends, half its width, how far it bends up. u to the right, v up as one looks at the hall"""
    frayed = 1.9 * (cloud(np.c_[u, v, 0 * u], .62, 61, 3) - .5)
    for s in (1, -1):
        for k, (a, e, h, bow) in reversed([*enumerate(PLUMES)]):
            a, e = V(*a), V(*e) + V(.1, -.5) * (s < 0) * (1 - 2 * (k % 2)); d, long = unit(e - a), math.dist(a, e); p = np.c_[u * s, v] - a; t, across = (p @ d) / long, p @ V(-d[1], d[0]) - bow * (t_ := np.clip((p @ d) / long, 0, 1)) ** 2 + bow * .5; w = h * (.55 + .45 * step(0, .45, t)) * np.clip(1 - t + .09 * across / h, 0, 1) ** .66; off = np.where(t > -.02, np.maximum(np.abs(across) - w + frayed * np.clip(t, 0, 1), (t - .99) * long), 9)
            c.lay(on * step(.1, -.1, off - .5 - .75 * np.clip(t, 0, 1) * (across < 0)), rgb(24, 21, 20)); c.lay(on * step(.05, -.15, off), rgb(236, 230, 214)); c.lay(.5 * on * step(-.1, -.3, off) * step(.5, .15, t + .5 * frayed), rgb(92, 86, 80)); c.lay(.75 * on * step(-.15, -.3, off) * step(.22, .08, np.abs(across + .1 * h)) * band(.35, .86, t, .05), rgb(64, 58, 54))
    d = star(u, v, 7.2); c.lay(on * step(.85, .65, d), rgb(20, 18, 17)); c.lay(on * step(.1, -.1, d), rgb(212, 32, 24))
def middle(c):
    """Between the runways: darker, a red star with torn wings that the jets roll beside, an orange border"""
    flat = c.N[:, 2] > .8; u, v = c.y - MIDDLE, 4.6 - c.x; c.lay(c.all, CEMENT * .78, .9); cast(c, u, flat * 1., 0, 9); c.lay(.45 * flat, rgb(104, 96, 80)); blocks(c, u, flat * 1., 0, 27); blotch(c, 1.07, .86, .07, 9); hair = cloud(c.P * V(.05, 1, 1), .7, 16, 3); c.lay(.35 * flat * step(.56, .74, hair), WORN * .55)
    drawn = drifts(c); worn = (.84 + .16 * step(.62, .42, cloud(c.P, .2, 8, 3))) * flat; c.lay(worn * band(-.45, .45, u, .08) * band(-30, -8, c.x, .1), LINE); left = shredded(c, u, v); winged(c, worn * left, u, v)
    for k, colour in ((band(16.8, 18, c.x, .1), rgb(222, 122, 34)), (band(18, 18.9, c.x, .1), LINE)): c.lay(worn * k, colour)
    oiled(c, flat); off = np.hypot(u / 1.1, v); marked = np.maximum(step(12, 9, off), band(16.6, 19.1, c.x, .2)); strewn(c, np.maximum(frosted(c, drawn, wheels(u) * .6, marked, .42), .7 * heaped(c, 21.4 - c.x, 4.) * (c.x > 19.2)) * step(-30, -20, c.x)); blasted(c)
def helipad(c):
    """A border of dark red and white, a faint yellow circle; the dark disc is a piece of its own"""
    heavy(CEMENT * (.7 if STATE[0] == 'whole' else .64), None, None, 8)(c); flat = c.N[:, 2] > .8; cast_ = slabs(c.y, c.x - PAD[0], (-31.5, -17, -5.4, 8.8, 20, 31.5), 19., 31); c.col = c.col * (.92 + .16 * cast_[1])[:, None] * (1 - .3 * flat * np.exp(-(cast_[0] / .24) ** 2))[:, None]; blotch(c, 1.1, .84, .06, 5)
    x, y = np.abs(c.x - PAD[0]), np.abs(c.y - PAD[1]); rim_ = np.maximum(x - 31.4, y - 25.3); worn = (.74 + .24 * step(.62, .42, cloud(c.P, .16, 9, 3))) * flat; side = band(-4.9, -1.5, rim_, .1); red = step(.3, .4, np.abs((c.x + c.y * np.where(x - 31.4 > y - 25.3, 1, -1)) / 4.4 % 1 - .5) * 2)
    c.lay(.95 * side * flat, rgb(138, 104, 92)); c.lay(worn * side * red, rgb(88, 24, 22)); c.lay(worn * (band(-6, -5, rim_, .1) + band(-1.4, -.4, rim_, .1)), rgb(206, 192, 176)); u, v = c.x - PAD[0], c.y - PAD[1]; r = np.hypot(u, v); c.lay(.62 * worn * np.maximum(band(15.7, 16.5, r, .1), band(-.5, .5, np.minimum(np.abs(u), np.abs(v)), .1) * band(16.4, 19.4, r, .1)), YELLOW)
    soft_ = cloud(c.P, .07, 15, 4) - .5; c.lay(.25 * flat * step(0, .2, soft_), rgb(146, 150, 150)); strewn(c, np.maximum(.3 + .5 * step(-.08, .15, soft_ + .2 * (cloud(c.P, .3, 17, 2) - .5)), .9 * heaped(c, -rim_, 9., 25)) * (1 - .3 * worn * side)); blasted(c)
    singed(c, TORN[STATE[0]])
def disc(c):
    """The strongest sign of the base from above: a broad dark ring, a thick toothed wreath of gold round black, a golden star. By night it glows a little: blue light alone makes gold grey"""
    c.lay(c.all, NIGHTGREEN, .92); blotch(c, 1.14, .84, .14, 4); u, v = c.y - PAD[1], PAD[0] - c.x; on = c.N[:, 2] > .8; c.lay(.4 * on * band(12.5, 13., np.hypot(u, v), .1), rgb(150, 132, 60)); toothed(c, u, v, 10.4, on); gold = on * step(.10, .25, c.col[:, 0] - c.col[:, 2]); c.col = mix(c.col, c.col * 0 + rgb(186, 166, 30), .6 * gold); c.glow = c.glow + gold[:, None] * rgb(150, 138, 10) * .4; strewn(c, .06 + .26 * step(.5, .74, cloud(c.P * V(.4, 1, 1), .16, 6, 2))); blasted(c); singed(c, TORN[STATE[0]] + ([(PAD[0] + 11, PAD[1] - 8, 6, 5, 31)] if STATE[0] == 'ruin' else []), .8)
def hangarfloor(c): heavy(CEMENT * (.62 if STATE[0] == 'whole' else .3), (9, 9), None, 7)(c); c.lay(.4 * step(.5, .7, cloud(c.P, .16, 3, 2)), SOOT); c.lies -= 1; c.glow = c.glow + LAMP * .1 * (STATE[0] == 'whole')
def smallground(c):
    heavy(CEMENT * .95, None, None, 6)(c); near, who, strip = slabs(c.x, c.y, (28, 36.8, 46, 58, 67, 77), 12., 41); flat = c.N[:, 2] > .8; c.col = c.col * (.9 + .2 * who)[:, None] * (1 - .34 * flat * np.exp(-(near / .25) ** 2))[:, None]; blotch(c, 1.08, .84, .08, 9, .8); slanted(c, (X - 15.6, X + 15.6), (30, 36.6), 5.2, k=.8 * flat * (.7 + .3 * step(.6, .4, cloud(c.P, .2, 9, 2)))); oiled(c, flat)
    inside = (np.abs(c.x - X) < 15.6) * (c.y > 36); strewn(c, np.where(inside, 0, np.maximum(.22 + .42 * step(.42, .68, cloud(c.P, .09, 4, 2)), .8 * heaped(c, np.minimum(c.x + 34.6, 6.6 - c.x), 3.)))); blasted(c)
def coping(c): heavy(rgb(140, 130, 106), None, None, 7)(c); streaks(c, 4, .4, long=2); c.col = c.col * (1 - .2 * step(3, 0, c.z))[:, None]
