# The supply warehouse of two missions: a shed of grey and green sheets through which the lorries drive, with a lantern along its ridge and an open shaft on it, and beside it a yard of old concrete behind chain link where the goods lie (they are a model of their own: `store_goods` in things/supplies.py). A lamp on a tall post stands in three of its corners; their beams are the game's.
from buildings.tech_parts import *

REPLACES = {'whole': ['zbsupplywh', 'zbsupplywh_n'], 'damaged': ['zbsupplywh_d', 'zbsupplywh_dn'], 'ruin': ['zbsupplywh_e', 'zbsupplywh_en']}
HIDDEN = {'whole': ['LINE01'], 'damaged': ['LINE01'], 'ruin': ['LINE01', 'ROOFDOOR01', 'ROOFDOOR02']}
# The shed: its walls, the middle of its ridge, how far the roof reaches to each side of it, where the lantern begins; the gates in both long sides
X0, X1, Y0, Y1, RIDGE, EAVES, SHOULDER = -39.6, 13.2, -58.2, -9.2, -13.2, 19.6, 28.4
HALF, LANTERN, GATE = 26.9, 5., (-39.6, 21., 15.8)
SHEET, WALL, EARTHEN, POST, CREAM_ = rgb(86, 88, 89), rgb(84, 88, 82), rgb(206, 190, 176), rgb(74, 68, 62), rgb(222, 216, 194)
YARD = [(-41.4, -59.8), (16.8, -59.8), (16.8, -13.8), (50.8, -13.8), (50.8, 51.3), (-41.4, 51.3)]
# What it has suffered. lost: sheets of the roof that are gone, (side, row, number from the back); heaps: what has fallen; fire: where it has burnt, in its walls; sunk: how far the roof has come down at each corner and in the middle
LAMPS, TIP = ((-38.4, 49.3), (48.3, 49.3), (48.3, -10.8)), {'whole': None, 'damaged': [(34.3, 31., 34.)], 'ruin': [(46.5, 47.5, 9.), (22.5, 26.8, 15.4)]}
LOST = {'whole': (), 'damaged': ((1, 0, 2), (1, 1, 2), (1, 1, 3), (-1, 1, 1), (1, 0, 6)), 'ruin': ((1, 0, 1), (1, 1, 1), (1, 1, 2), (1, 0, 2), (1, 0, 5), (-1, 0, 0), (-1, 1, 0), (-1, 1, 4), (-1, 0, 5), (1, 1, 6))}
HEAPS = {'whole': (), 'damaged': ((28.5, -8, 6, 2.2), (7, 30, 5, 1.6)), 'ruin': ((28.5, -7.5, 9, 3.6), (5.3, 39, 10, 4.2), (14, -25, 7, 3.2), (-31, -53, 8, 4))}
FIRE = {'whole': [], 'damaged': [(13, -20, 14, 9), (-13, -9, 16, 8), (3, -58, 12, 7)], 'ruin': [(13, -24, 10, 13), (-8, -9, 12, 13), (3, -50, 14, 12), (-33, -54, 14, 11), (13, -52, 10, 8)]}
BITES = {'whole': [], 'damaged': [(13.2, -19, 4, 13)], 'ruin': [(13.2, -18, 8, 6), (-39.6, -55, 8, 7), (2, -9.2, 6, 9)]}

def rusty(tone, seed, pitch=2.1, deep=.3, rust=.5):
    """Old sheets with deep waves, washed out and here and there run with rust, each row nailed below the next."""
    def paint(c):
        c.lay(c.all, tone, .9); blotch(c, 1.12, .84, .1, seed); c.lay(rust * step(.54, .72, cloud(np.c_[c.t * .5, c.s * .1, c.t * 0], 1., seed + 2, 3)), rgb(128, 88, 64)); c.lay(.3 * step(.54, .72, cloud(c.P, .16, seed + 4, 3)), rgb(166, 170, 160)); c.col = c.col * (1 - deep + 2 * deep * ridges(c.t, pitch))[:, None]; joints(c, (9.4, c.s, 0), dark=.3, wide=.2); c.rough[:] = .75
    return paint
def wall_(c):
    """The walls; in the back gable a band of windows with pale posts and a pale sill."""
    rusty(WALL, 5, 2.4, .46, .3)(c); streaks(c, 19, .3, seed=6); c.lay(.4 * step(5, 1, c.z + 3 * (cloud(c.P, .3, 4, 2) - .5)) * (np.abs(c.N[:, 2]) < .5), rgb(118, 118, 106)); on = (c.N[:, 1] < -.7) * (c.y < Y0 + 1) * band(X0 + 3, X1 - 3, c.x, .1); post = step(.75, .55, np.abs(((c.x - X0 - 3) / 11.7 + .5) % 1 - .5) * 11.7); glass_ = on * band(8.4, 12.6, c.z, .08) * (1 - post)
    c.lay(on * band(5.4, 13.2, c.z, .08), CREAM_ * .82); c.lay(glass_, rgb(58, 62, 58)); c.lay(glass_ * step(.3, .2, np.abs((c.x / 2.34) % 1 - .5) * 2.34) * .6, rgb(112, 110, 100)); c.glow = c.glow + LAMP * (.5 * glass_ * (men.noise(np.c_[np.floor((c.x - X0 - 3) / 11.7), c.x * 0, c.x * 0] * 1., 1.3, 2) > .5))[:, None]
def sheeted(i):
    """One sheet of the roof: some are newer than others. Snow lies on it in a soft cover, sand as a film."""
    tone = SHEET * (V(1.1, 1.12, 1.1), V(.92, .98, 1.04), V(1.02, .94, .84), V(1., 1., .96))[i % 4]
    return lambda c: (rusty(tone, 3 + i % 4, 1.9, .24)(c), frosted(c, .68, i % 4))
def ground(c):
    """Concrete cast in large fields, trodden and stained, with the way of the lorries to the gate."""
    stained(EARTHEN, (15.3, 13.1), 4)(c); n = np.c_[np.floor(c.x / 15.3), np.floor(c.y / 13.1), c.x * 0]; c.col = c.col * (.88 + .24 * men.noise(n * 1., 1.37, 5))[:, None]; flat = c.N[:, 2] > .8; lane = band(-46, -33, c.y, 3) * (c.x > 10); c.lay(.35 * lane * flat * step(.3, .6, cloud(c.P * V(.2, 1, 1), .35, 8, 3)), rgb(96, 84, 72)); c.lay(.3 * flat * step(.5, .7, cloud(c.P, .07, 15, 3)), rgb(122, 98, 78)); frosted(c, .64); c.lies -= .35 * lane
    return flat
def yard(state):
    def paint(c): flat = ground(c); [scorched(c, [(x, y, r * 1.7, r * 1.5)], .8) for x, y, r, _ in HEAPS[state] if y > -14]
    return paint
def pitch(s, row, k, hurt):
    """Where the sheet number k of a row lies on that side of the roof, as a matrix: along the ridge, down the slope, up. Of a hit one the sheets beside a gap have slipped."""
    slope = math.atan2(SHOULDER - EAVES + .4, HALF - LANTERN); wide = (HALF - LANTERN) / math.cos(slope) / 2; d = V(s * math.cos(slope), 0, -math.sin(slope)); y = V(0, 1, 0); n = unit(np.cross(d, y)) * (1 if np.cross(d, y)[2] > 0 else -1); M = np.eye(4); long = (Y1 - Y0 + 2.4) / 7
    M[:3, :3] = np.stack([d, np.cross(n, d), n], 1); M[:3, 3] = V(RIDGE + s * LANTERN, Y0 - 1.2 + long * (k + .5), SHOULDER + .3) + d * (wide * (row + .5)) + n * (.14 * ((k + row) % 2) + .22 * (1 - row)); return M, wide, long

def make(state='whole'):
    hurt, ruin = state != 'whole', state == 'ruin'; skin = wall_ if not ruin else lambda c: (wall_(c), c.__dict__.update(glow=c.glow * 0)); b = Building(skin, state, HIDDEN[state], pages=2); b.soot = FIRE[state]; b.look |= {'whole': {}, 'damaged': dict(bright=.94, dusty=.35), 'ruin': dict(bright=.88, dusty=.4)}[state]; b.wiring = dict(colour=rgb(150, 150, 146)); dark = lambda c: (c.lay(c.all, rgb(46, 40, 36)), np.subtract(c.lies, 1, out=c.lies))
    b.stack(YARD, [(-3, 0), (.3, 0)], yard(state), w=.1)
    # The shed: a tunnel for the lorries with two open gates, walls with gables
    at, wide, high = GATE; gates = [opening(1, at - Y0, wide, .3, high, fill=None, deep=None, frame=1.7), opening(3, Y1 - at, wide, .3, high, fill=None, deep=None, frame=1.7)]; small = [door(2, 15, 5, .3, 10.5, rgb(88, 92, 90), frame=.6), window(2, 31, 6.4, 8, 12.4, (3, 1), frame=.5)]
    since = b.now(); b.walls(box(X0, X1, Y0, Y1), (-2, EAVES), 1., gates + small, BITES[state], trim=metal(CREAM_, rust=.2), inside=lambda c: (rusty(CREAM_ * .7, 9)(c), np.subtract(c.lies, 1, out=c.lies), c.__dict__.update(glow=c.glow + LAMP * (.3 * step(16, 4, c.z) * (not ruin))[:, None])))
    gable = [(X0, EAVES - .2), (X1, EAVES - .2), (RIDGE + LANTERN, SHOULDER), (RIDGE - LANTERN, SHOULDER)]
    for y in ((Y0, Y0 + 1), (Y1 - 1, Y1)): b.hull(gable, y, skin, w=.1)
    b.floor(box(X0 + 1, X1 - 1, Y0 + 1, Y1 - 1), .5, lambda c: (concrete(EARTHEN * .8, (12, 12))(c), c.lay(.5 * band(at - 6, at + 6, c.y, 2) * step(.3, .6, cloud(c.P * V(.2, 1, 1), .4, 7, 3)), rgb(70, 62, 54)), np.subtract(c.lies, .8, out=c.lies), c.__dict__.update(glow=c.glow + LAMP * (.34 * band(at - 13, at + 13, c.y, 6) * (not ruin))[:, None])))
    for y in np.linspace(Y0 + 7, Y1 - 7, 6): b.rods([((RIDGE + s * (HALF - 1.6), y, EAVES - .8), (RIDGE + s * LANTERN, y, SHOULDER - .7)) for s in (1, -1)] + [((X0 + 1, y, EAVES - 1.2), (X1 - 1, y, EAVES - 1.2))], .32, IRON * .8, 4, fine=.5)
    if hurt: b.floor(box(X0 + 1, X1 - 1, Y0 + 1, Y1 - 1), EAVES - 2.6, dark, fine=.3)
    # Its roof, sheet by sheet; some have gone when it is hit
    groups = {}
    for s in (1, -1):
        for row in (0, 1):
            for k in range(7):
                if (s, row, k) in LOST[state]: continue
                M, w_, l_ = pitch(s, row, k, hurt); near = hurt and any(a == s and abs(r - row) + abs(q - k) == 1 for a, r, q in LOST[state]); M = M @ put((.5 * near, 0, .25 * near), turned(('z', 4 * near * (-1) ** k), ('x', 2.5 * near))); groups.setdefault((k * 3 + row * 2 + (s > 0)) % 4, []).append(M)
    for i, places in groups.items(): b.box((-w_ / 2 - .5, w_ / 2 + .5), (-l_ / 2 - .2, l_ / 2 + .2), (-.16, .16), sheeted(i), at=places, w=.08)
    # The lantern along the ridge, with its glass, and the open shaft on it
    def panes_(c): skin(c); v = c.z - SHOULDER; on = (np.abs(c.N[:, 0]) > .7) * band(1.6, 4.5, v, .1); bar = step(.22, .12, np.abs((c.y / 3.4) % 1 - .5) * 3.4); c.lay(on * (1 - bar), rgb(52, 62, 66)); c.lay(on * bar, POST); c.glow = c.glow + LAMP * (.55 * on * (1 - bar) * (cloud(np.c_[np.floor(c.y / 3.4), c.y * 0, c.y * 0] * 1., 1.3, 3, 1) > .4) * (not hurt))[:, None]
    b.box((RIDGE - LANTERN, RIDGE + LANTERN), (Y0 + .6, Y1 - .6), (SHOULDER - 1, 34), panes_, w=.1); lid = lambda c: (rusty(SHEET * .95, 8)(c), frosted(c, .7, 3)); b.bar((RIDGE, Y0 - .6, 0), (RIDGE, Y1 + .6, 0), [(-6.2, 33.6), (6.2, 33.6), (6.2, 34.1), (0, 36.2), (-6.2, 34.1)], lid)
    shaft = lambda c: (rusty(WALL * 1.04, 12, 2.4, .46, .3)(c), streaks(c, 38, .3, seed=8)); b.walls(box(-21, -5.2, -48.3, -30.2), (26.5, 38.2 if not ruin else 36.5), 1.2, bites=[(-5.2, -32, 6, 31), (-21, -46, 5, 33)] if ruin else [], paint=shaft, inside=metal(rgb(150, 144, 130), rust=.3), trim=CREAM_); ruin or b.walls(box(-21.4, -4.8, -48.7, -29.8), (37.7, 38.6), 1.9, paint=metal(CREAM_, rust=.2), w=.1); b.floor(box(-20, -6, -47.3, -31.2), 31.5, lambda c: (c.lay(c.all, rgb(96, 90, 82)), blotch(c, 1.3, .6, .3)), fine=.5); b.rods([((-20, y, 35.4), (-6.2, y, 35.4)) for y in (-43.5, -39.2, -35)], .4, IRON, 4)
    if ruin: [b.box((-8.2, 8.2), (-3.6, 3.6), (-.3, .3), lid, at=[put((x, -39.2, z), turned(('z', 90), ('y', t)))], w=.1) for x, z, t in ((-16.8, 35.6, 58), (-8.6, 33.6, -36))]
    # What stands on it: two stacks, the aerial; the porch over the side door
    for x, y, z in ((-16.2, -20, 40.8), (-10.3, -52.6, 40.8)): b.chimney((x, y, 33.6), z - 33.6, .8, .75, metal(IRON * 1.2, rust=.5), 9)
    b.tube([(-13.1, -10.9, 33), (-13.1, -10.9, 51.6)], .32, POST, 5) if not ruin else b.tube([(-13.1, -10.9, 30), (-12.6, -11.4, 41), (-7, -15, 45.5)], .32, POST, 5)
    if ruin: b.sink(since, folded([(X0, Y0, 6.), (X0, Y1, 2.), (X1, Y0, 3.5), (X1, Y1, 7.5), (RIDGE, -26, 9.5)], [(0, 2, 4), (2, 3, 4), (3, 1, 4), (1, 0, 4)]), 9, 27)
    elif hurt: b.sink(since, folded([(X0, Y0, .4), (X0, Y1, .6), (X1, Y0, 1.), (X1, Y1, 2.8), (RIDGE, -30, 3.)], [(0, 2, 4), (2, 3, 4), (3, 1, 4), (1, 0, 4)]), 9, 27)
    b.on('body', lean=put((0, 0, -1.2), turned(('x', 5))) @ put((0, -.8, 0)) if hurt else None); b.hull([(-28.6, 13.9), (.2, 13.9), (.2, 14.5), (-28.6, 14.5)], (-9.4, -4.8), lid, w=.08); b.rods([((x, -5.2, .3), (x, -5.2, 14)) for x in (-28, -14, -.4)], .32, POST, 4); b.on('body')
    # The yard: chain link on posts, a tall lamp in three corners
    way = [(14, -10.8), (48.6, -10.8), (48.6, 49.3), (-38.6, 49.3), (-38.6, -9)]
    if not hurt: b.fence([(*p, .3) for p in way], 13., 8.7, POST, .3)
    else: [b.crumpled([p, q], 13., POST, 8.7, .3, seed=i + 3, least=.72 if not ruin else .35, swing=.35 if not ruin else .7, most=2.4, gone=gone) for i, (p, q, gone) in enumerate(zip(way, way[1:], ((2,), (), (5,), ()) if not ruin else ((1, 2), (4,), (3, 4, 5), (1,))))]
    for x, y in LAMPS:                                                   # the one in the far corner leans when it is hit, its light still at its end, and lies across the goods in the ruin
        b.box((x - 1., x + 1.), (y - 1., y + 1.), (0, 2.2), stained(POST * 1.6, None), top=.2); tip = TIP[state] if y > 0 and x > 0 else None; path = [(x, y, 2), (x, y, 38.4)] if tip is None else [(x, y, 2), *tip]; b.rods(list(zip(path, path[1:])), .62, metal(POST, 4, .5), 6); to = math.degrees(math.atan2(19 - y, 5 - x)); top = V(*path[-1])
        flood(b, top + V(.9 * math.cos(math.radians(to)), .9 * math.sin(math.radians(to)), -1.6 if tip is None else -.9), to)
    for i, (x, y, r, h) in enumerate(HEAPS[state]): mound(b, (x, y, .2), (r * .8, r * .62), h, rusty(WALL * .7, 4), seed=i + 2); b.chunks((x, y, .3), (r * 1.1, r), 8 + int(r), (1., 3.2), stained(EARTHEN * .8, None), seed=i + 7); b.add(both_sides([[(x - 3 + 6 * u, y - 2.4 + 5 * v, h * .7 + .9 * math.sin(3 * u + i) + 2.2 * v * (i % 2)) for v in (0, .5, 1)] for u in (0, .33, .66, 1)]), sheeted(i + 1))
    hurt and sooted(b, .16 if not ruin else .3, 6)
    b.casts(box(X0 + .6, X1 - .6, Y0 + .6, -51), (-1, EAVES - 1.5 * hurt)); b.casts(box(X0 + .6, X1 - .6, -28.5, Y1 - .6), (-1, (EAVES - 1.5 * hurt) if not ruin else 13)); low = 0 if not hurt else 3. if not ruin else 8.; b.cast.append(solid([[(x, y, z - low) for x, z in ((X0 + .6, 16.6), (X1 - .6, 16.6), (X1 - .6, EAVES - .6), (RIDGE + LANTERN, SHOULDER - .8), (RIDGE - LANTERN, SHOULDER - .8), (X0 + .6, EAVES - .6))] for y in (Y1 - .6, Y0 + .6)], 0)); b.casts(box(RIDGE - 4.4, RIDGE + 4.4, Y0 + 1, Y1 - 1), (26 - low, 34.6 - low)); b.casts(box(-20.4, -5.8, -47.7, -30.8), (27 - low, 37.6 - low))
    for x, y in LAMPS if not hurt else LAMPS[::2]: b.casts(box(x - .5, x + .5, y - .5, y + .5), (1, 38))
    return b
