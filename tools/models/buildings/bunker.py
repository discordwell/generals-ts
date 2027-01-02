# China's bunker: low and thick, five sides of leaning concrete on a foot of rough stone, slits all round under a heavy roof. With men in it sandbags lie round it and barrels look out of the slits.
from buildings.defense_china_parts import *

STATES = {'whole': ('', ''), 'damaged': ('d', ''), 'ruin': ('e', ''), 'manned': ('', 'g'), 'manned_damaged': ('d', 'g'), 'manned_ruin': ('e', 'g')}
REPLACES = {s: [f'nbbunker_{k}{n}{g}'.rstrip('_') for n in ('', 's', 'n', 'ns')] for s, (k, g) in STATES.items()}
GLIMMER = .55                                                            # how strongly the slits shine by night
SIDE = 2 * math.sin(math.radians(36))                                    # of five(1): how long it is
SILL, LINTEL, EAVES, TOP = 6.9, 9., 11.3, 14.9
BAG = rgb(184, 180, 146)
GAP = 4.7                                                                # half as wide as the entrance with its cheeks

def foot(b):
    def stones(c): rubble(rgb(172, 158, 128), (3, 1.7))(c); frost(c, 0, 1.1)
    def ledge(c): old(PALE_STONE * .78, (40, 4), 2.9)(c); frost(c, 1., 1.5); c.lay(.3 * (c.N[:, 2] > .9) * step(13.4, 11.6, apothem(c) + 1.2 * (cloud(c.P, .3, 8, 2) - .5)), STAIN); c.lies -= .22 * (c.N[:, 2] > .9) * step(.4, .65, cloud(c.P, .22, 9, 2))
    tier(b, 21, [(-3, 0), (1.1, .2)], 18.8, stones, w=.3); tier(b, 20, [(.9, 0), (2.9, 1.5)], 14.3, ledge, w=.3); skyward(b.pieces[-1].sheets, .62)
    b.hull([(14, -3), (21, -3), (21, 1.1), (19.3, 3.35), (14, 3.35)], 1.15, lambda c: (old(PALE_STONE * .86, None)(c), frost(c, 0, 1.6)), w=.35, at=[corner_at(i) for i in range(5)])

def house(b):
    def armour(c): plates()(c); side, way = beside(c); joints(c, (40, way, 0), dark=.5, wide=.14); dots(c, 1., way + 1.1, c.z - 5.6, 2.2, .2); slot_ = np.maximum(np.abs(way) - 1.7, np.abs(c.z - 4.2) - .4) + 9 * (side < 2); c.lay(step(.38, .28, slot_), SILVER * .8); c.lay(step(.06, -.06, slot_), DARK * .8)
    tier(b, 15.6, [(2.6, 0), (SILL - .7, 1.75 * .8)], 12.5, armour, w=.3)
    tier(b, 14.5, [(SILL - .9, 0), (SILL - .1, 0), (SILL, .5)], 11.7, rim_of(10.3, old(PALE_STONE * 1.06, None)), w=.2)
    long = 13.2 * SIDE; slits = [opening(i, long / 2 + s * 3.45, 5.3, SILL + .25, LINTEL - .1, deep=.2, fill=burnt_slit if b.hurt else dark_slit, frame=.3) for i in range(5) for s in (1, -1) if i]
    b.walls(five(13.2), (SILL - .3, LINTEL + .7), 1.8, slits, paint=old(PALE_STONE * .92), trim=metal(TANK_DEEP * .85))
    tier(b, 13.1, [(LINTEL - .1, .3), (LINTEL + .2, 0), (EAVES - .75, .75)], 11, rim_of(9, old(BUFF * 1.12, None, EAVES, stain=.45)), w=.25)
    low = .8 if b.hurt else .5; tier(b, 12.7, [(EAVES - low, .1), (EAVES - low + .2, 0), (EAVES + .05, 0), (EAVES + .2, .15)], 11, rim_of(9.1), w=.15); spare(b)

def burnt_slit(c, u, v): c.lay(c.all, DARK * .5); c.lies -= 1
def dark_slit(c, u, v):
    """By night one dim and dirty yellow streak runs along under the roof, over both slits of a side, and dies away to its ends."""
    burnt_slit(c, u, v); way = beside(c)[1]; c.glow = c.glow + rgb(226, 208, 96) * (GLIMMER * np.exp(-((v - 1.) / .75) ** 2) * np.exp(-((way - 1.9) / 4.2) ** 2) * (.5 + cloud(np.c_[way, 0 * way, 0 * way], .8, 6, 2)))[:, None]

LOW = 11.95
FIELDS = .80, 1.16, .94, .76, 1.06                                       # how bright each field of the roof is, from the one over the door on round to the left
def roof(b):
    """Five sheets of dark steel that meet in a point: rain has run down each of them, no two are alike, and a black gap parts them from the strip of colour."""
    n, rows = (5, 3) if b.hurt else (7, 5); deep = LOW * math.cos(math.radians(36))
    def steel_(c, i):
        d = deep - c.a; run = cloud(np.c_[c.b * .75 + 9 * i, c.a * .07, c.a * 0], 1., 3, 3); c.lay(c.all, ROOF_STEEL * FIELDS[i], .55); c.col = c.col * (1 + .34 * step(.5, .72, run) - .3 * step(.48, .3, run))[:, None]; c.lay(.3 * step(.56, .76, cloud(np.c_[c.b * .5, c.a * .12, c.a * 0 + i], 1., 8, 2)), rgb(112, 96, 82)); c.lay(.28 * step(5.5, .5, c.a + 5 * (cloud(c.P, .35, 4, 2) - .5)), SILVER)
        dots(c, 1., c.b + 1., d - 1.5, 2., .22, SILVER * .9); c.lay(.9 * step(.95, .75, d), DARK * .6); ridge = (c.a * math.tan(math.radians(36)) - np.abs(c.b)) * .81; c.lay(.36 * step(.3, .12, ridge), SILVER * .8); joints(c, (40, ridge, .5), dark=.4, wide=.12); tongue = step(.36, .66, .62 * cloud(np.c_[np.arctan2(c.b, c.a + .1) * 5 + 9 * i, c.a * .1, c.a * 0], 1.1, 4, 2) + .62 * step(9.5, 1, c.a) - .06); c.lies -= .66 - .74 * tongue + .3 * step(1.2, .9, d); c.col = c.col * (1 + (V(.94, 1., 1.07) - 1) * tongue[:, None])          # in winter a white peak from which snow runs down; where it will lie the steel is a little cooler, since the desert lays its sand there
        if b.hurt: char(c, .17 + .42 * step(4, .5, d) * step(1.2, 3.5, np.abs(c.b)), 11 + i, .4)
    for i in range(5):
        s = np.linspace(-1, 1, n)[None]; v = np.linspace(0, 1, rows)[:, None]; r = LOW * (1 - v * .995); apo = r * math.cos(math.radians(36)); net = np.stack([apo + 0 * s, s * r * SIDE / 2, EAVES + .1 + (TOP + .55 - EAVES) * v ** 1.06 + 0 * s], -1); b.add(sheet_up(net), lambda c, i=i: steel_(c, i), turnabout(72 * i), fine=1.1)

CHEEK = [(9.5, -3), (19.3, -3), (19.3, .8), (14.6, 9.6), (9.5, 9.6)]
DOOR = put((17.6, 0, .5), np.array([(8.4, 0, -4.1), (0, 9.347, 0), (4.1, 0, 8.4)]) / 9.347)          # X out of the slope between the cheeks, Y to the left, Z up along it, from the middle of the sill
# What the door has suffered: pieces broken off its frame, (x, y, z, radius); how far the left wing is pushed in (degrees) and hangs, how far the other one; how black it is
KNOCKS = {'damaged': dict(chips=[(14.5, 4.6, 9.4, 1.5), (17.7, 4.7, 3.8, 1.), (16.1, -4.7, 7., .9), (14.9, 1.6, 9.9, .9)], wings=((-15, 2.5), (3, 0)), burnt=.3), 'ruin': dict(chips=[(14.4, 4.5, 9.2, 2.3), (17.9, 4.7, 3.4, 1.5), (15.8, -4.7, 7.6, 1.5), (14.9, .8, 10, 1.4)], wings=((-24, 5), (6, -2)), burnt=.42)}
def entrance(b, form='whole'):
    hurt = KNOCKS.get(form); frame = old(BUFF * 1.06, None, 9.6)
    def sooty(paint, k=0.): return paint if not hurt else lambda c: (paint(c), char(c, k + hurt['burnt'] * .35 + .34 * step(6.5, .5, c.z) + .3 * step(1, 5, c.y) * step(4, 9, c.z) + .2 * np.exp(-((np.abs(c.y) - 3.3) / .5) ** 2), 13, .24, .5))
    def leaf(c, k, up):
        """One of two wings of pale steel, as people know them. k: how far from the middle, up: along the slope"""
        plates(SILVER * (.97 if not hurt else .68), .4 if not hurt else .7, 9)(c); c.lay(step(.2, .1, k) * (not hurt), DARK); e = np.minimum(np.minimum(k - .1, 3.3 - k), np.minimum(up % 4.4, 4.4 - up % 4.4)); c.col = c.col * (1 - .4 * band(.42, .62, e, .06))[:, None]; c.lay(step(.34, .24, np.hypot(k - .75, (up - 4.4) * .6)), DARK * 1.3)
        if not hurt: return
        for x, y, r in ((1.9, 6.6, 1.1), (1.2, 2.6, 1.3), (2.4, 4.3, .8)): q = np.hypot(k - x, up - y) / r; c.col = c.col * (1 - .5 * step(1, .3, q) + .35 * band(.95, 1.25, q + .2 * np.cos(3 * up), .1))[:, None]          # dents: dark inside, their rim catches light
        char(c, hurt['burnt'] * .7 + .46 * step(7, .5, up) + .2 * step(2.2, 3.3, k), 17, .3, .6); peppered(c, c.b, up, .75, .8, size=(.1, .3))
    first = len(b.pieces)
    for s in (1, -1): b.hull(CHEEK, tuple(sorted((s * 3.3, s * GAP))), sooty(frame), w=.3)
    b.box((9.8, 14.9), (-3.5, 3.5), (8.5, 10), sooty(old(BUFF * 1.06, None)), w=.3)
    if not hurt: b.hull([(9.5, -1), (17.6, -1), (17.6, .5), (13.5, 8.9), (9.5, 8.9)], 3.35, lambda c: leaf(c, np.abs(c.y), (c.P[:, 2] - .4) * 1.11), w=.1)
    else:
        tear(b, first, hurt['chips'], .55); edge_iron(b, first, hurt['chips'], 2, .9, seed=5); inner = [(9.9, -2), (18.8, -2), (18.8, .7), (14.3, 9.2), (9.9, 9.2)]; [b.hull(inner, tuple(sorted((s * 3.6, s * (GAP - .35)))), rough, w=.1) for s in (1, -1)]; b.box((10.1, 14.5), (-3.3, 3.3), (8.8, 9.65), rough, w=.1)
        b.hull([(9.5, -1), (15.2, -1), (15.2, .5), (11.1, 8.9), (9.5, 8.9)], 3.35, gloom, w=.1)
        for s, (turn, hang) in zip((1, -1), hurt['wings']): b.box((-.35, 0), tuple(sorted((s * .08, s * 3.24))), (.05, 9.3), lambda c, s=s: leaf(c, 1.66 + s * c.b, c.c + 4.68), at=[DOOR @ put((0, s * 3.3, 0), turned(('z', turn * s), ('x', hang), ('y', -abs(hang) * .8))) @ put((0, -s * 3.3, 0))], w=.08)
    b.box((16, 19), (-3.4, 3.4), (-3, .35), sooty(old(PALE_STONE * .95), .2)); worn_star(b, put((14.98, 0, 9.2), turned(('x', {'whole': 0, 'damaged': 9, 'ruin': -26}[form]))), 1.2, burnt={'whole': 0, 'damaged': .3, 'ruin': .42}[form])

def pipes(b):
    M = side_at(1)
    if not b.hurt: [b.pipe([(12, s, 6), (16.4, s, 6), (16.4, s, -1)], .95, steel(), 9, at=M) for s in (1.5, -1.5)]; return
    def sooty(seed): return lambda c: (steel(STEEL_ * .95)(c), char(c, .2, seed, .35), setattr(c, 'bare', c.all * .7))          # knocked over each other, so that from where one plays they cross: one still hangs on the wall and lies with its open end on the foot, the other has come off and leans over it, and its stump is left
    burst(b, [(12, 1.7, 6), (14.4, .9, 6.4), (15.5, -2.2, 4.4), (17.4, -5.2, 1.6)], .95, sooty(3), at=M); burst(b, [(18.2, 2.2, -1), (18.1, 1.7, 1.6), (17.7, -1.5, 4.7), (17.2, -4.8, 7.3)], .95, sooty(8), at=M); burst(b, [(12, -1.5, 6), (13.2, -1.5, 6.05), (14, -1.6, 5.9)], .95, sooty(5), at=M)

def bags(b, apart=()):
    """Two walls of sandbags round it, closed but for the door and the pipes. apart: (x, y, radius) where they have been blown away."""
    def on_side(r, i, a): return tuple((turnabout(72 * i) @ (r * math.cos(math.radians(36)), a, 0, 1))[:2])
    for r, z, rows, thick in ((21.7, -.2, 3, 2.7), (17.2, 2.8, 2, 2.3)):
        c = five(r)
        for path in ([on_side(r, 0, GAP + .2), c[1], on_side(r, 1, -2.9)], [on_side(r, 1, 2.9), c[2], c[3], c[4], c[0], on_side(r, 0, -GAP - .2)]): bag_wall(b, path, rows, z, thick=thick, paint=BAG, seed=int(r), sag=[(x, y, q * 1.15, rows * 1.3 - .25) for x, y, q in apart])

def barrels(b):
    """What looks out of the slits: on each side a machine gun and a rifle"""
    for i in range(1, 5):
        M = side_at(i); at = lambda x, y, z: tuple((M @ (x, y, z, 1))[:3])
        for y, r, far in ((-3.9, .34, 14), (3., .24, 13.3)): b.rod(at(10.2, y, 8.15), at(far, y - .25, 7.75), r, IRON * .55, 6)
        b.rod(at(13.3, -4.1, 7.83), at(14, -4.15, 7.75), .46, IRON * .5, 6)

def shadow(b, manned):
    """The simple body whose shadow it throws. Broken open it has none: then its own walls throw it, and the sun falls in."""
    b.cast.append(solid([np.c_[np.array(five(r)), np.full(5, float(z))] for z, r in ((-1, 21.8 if manned else 20), (2.6, 21.8 if manned else 18.6), (2.9, 14.6), (6.4, 13.3), (11, 12.3), (11.2, 11.4), (TOP, 1.4))], 0)); b.casts(area_(9.5, 15, -4.4, 4.4), (-1, 9.3))

def fallen(bowl, deep, corner, peak):
    """How the roof comes down, for `give_way`: into a bowl whose lowest place is `bowl`, by `deep`; by `corner` at the corner ahead on the left, by `peak` in its middle. Its rim bends but stays one."""
    at = lambda r, a, d: (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)), d); k = math.cos(math.radians(36)); round_ = [(1, 36, corner), (k, 72, corner * .3), (1, 108, 0), (1, 180, 0), (1, 252, 0), (1, 324, 0), (k, 0, corner * .15)]
    P = [at(0, 0, peak)] + [at(r * q, a, d) for r in (14.3, 11.6) for q, a, d in round_] + [(*bowl, deep), at(5.2, 108, peak + .5), at(5.2, 324, peak + .5)]
    return P, [t for i in range(7) for t in ((1 + i, 1 + (i + 1) % 7, 8 + (i + 1) % 7), (1 + i, 8 + (i + 1) % 7, 8 + i))] + [(15, 8, 9), (15, 9, 16), (15, 16, 0), (15, 0, 17), (15, 17, 14), (15, 14, 8), (9, 10, 16), (16, 10, 11), (16, 11, 0), (0, 11, 12), (0, 12, 17), (17, 12, 13), (17, 13, 14)]

def cone(q):
    """How high the whole roof is over places (x, y)."""
    return EAVES + .1 + (TOP + .55 - EAVES) * np.clip(1 - np.max([q @ (math.cos(t), math.sin(t)) for t in np.radians(72 * np.arange(5))], 0) / (LOW * math.cos(math.radians(36))), 0, 1) ** 1.06

# What it has suffered: how its roof has fallen in, and how deep below it the black rubble lies; where its skin is torn open, (x, y, z, radius), the first one in the bottom of the bowl; corners of the foot that are broken off; where it has burnt
WOUNDS = {'whole': dict(look=dict(bright=.87)), 'damaged': dict(fall=((6.2, 4.5), 3.2, 1.3, 0), deep=1.9, holes=[(6.2, 4.5, 9.6, 2.9), (11.9, 8.6, 5.6, 2.9), (-4.2, -12, 7.6, 2)], foot=[(16.5, 12, 1.8, 4.2)], soot=[(7, 5, 11, 6), (12, 9, 7, 7), (-4, -11, 10, 5), (3, 17, 3, 3.5), (-14, 6, 4, 6), (14, -3, 5, 4)], look=dict(bright=.97)),
          'ruin': dict(fall=((5, 3.6), 8, 3.6, 1), deep=2.1, holes=[(5.2, 3.8, 5.6, 5.4), (11.6, 8.4, 4.6, 3.9), (-4.2, -12, 7.4, 2.8), (2.4, 3.6, 8.6, 3.9), (4.6, -.6, 8.4, 2.9)], foot=[(16.5, 12, 1.8, 5.6), (-6, -18, 1.8, 4.6), (-19, 0, 2.2, 3.2)], soot=[(6, 4.5, 6, 7), (12, 9, 6, 8), (-4, -11, 9, 8), (3, 17, 3, 4), (-14, 6, 4, 8), (14, -6, 5, 6), (-9, 3, 12, 4)], look=dict(bright=.98))}

def wreck(b, form, skin, deep):
    """What lies in the hole of the roof, on the black rubble (`bed`): beams across each other, sheets, broken slabs, each with a light edge, and the skin of the roof is folded back at the edge. They lie across the way one looks, or they would stand upright on the screen. skin(points): how high the broken roof is, deep: how far below it the rubble lies"""
    at = lambda x, y, up=0.: (x, y, max(float(skin(np.array([[x, y]], float))[0]) - deep, 3.) + up); beam = lambda a, e, *size: girder(b, at(*a), at(*e), *size)
    def sheet(x, y, up, turn, size, seed): torn_plate(b, put(at(x, y, up), turned(('x', turn[0]), ('y', turn[1]), ('z', turn[2]))), *size, 55, seed=seed)
    (x0, y0, _, r), = WOUNDS[form]['holes'][:1]
    for k, (a, far, long) in enumerate(((118, .84, 2.6), (160, .86, 2.1), (-62, .86, 2.3), (-20, .8, 1.8)) if form == 'ruin' else ((125, .84, 1.8), (-75, .84, 1.7), (200, .8, 1.5))): u = V(math.cos(math.radians(a)), math.sin(math.radians(a)), 0); p = V(x0, y0, 0) + u * r * far; q = np.array([p, p + u * .5]); z = skin(q[:, :2]); flap(b, (p[0], p[1], z[0] + .05), (0, 0, 1), (u[0], u[1], (z[1] - z[0]) * 2), long, long * .85, 75, 30, seed=k + 2)
    if form == 'ruin':
        beam((8.9, .2, 1.1), (1.4, 5.4, .4)); beam((6.6, 2.6, .5), (3.6, 8.4, .6), .8, .65); beam((9.8, 4.4, .3), (6, 7.8, 1.3), .8, .65)
        sheet(6.6, 5.6, 1.1, (18, -24, 120), (4, 2.7), 6); sheet(3.8, 2, .8, (-20, -30, 60), (3.8, 2.4), 3); sheet(8.4, 1.2, .9, (26, 12, 150), (3.4, 2.4), 8); torn_plate(b, put((11.6, 9.6, 3.6), turned(('x', 14), ('y', 28), ('z', 100))), 3.8, 2.6, 55, seed=11)
        pale = old(PALE_STONE * 1.05); [debris(b, at(x, y, .1), s, n, (.9, 2.4), pale, high=.8, seed=i) for i, (x, y, s, n) in enumerate(((6.4, 4.2, 2.6, 13), (3.4, 5.6, 1.8, 7), (7.6, .6, 1.8, 7)))]; debris(b, (11.4, 8.4, 3.), 3, 10, (1.2, 2.8), old(), high=1., seed=6)
    else:
        beam((8.6, 2, .7), (3.9, 6, .3), .8, .65); sheet(6.6, 5.2, .7, (16, -20, 125), (3, 2), 3); debris(b, at(6, 4.4, .1), 2.2, 9, (.8, 1.9), old(PALE_STONE * 1.05), high=.6, seed=4); debris(b, (11.6, 8.5, 3.), 2, 7, (1, 2.2), old(), high=.8, seed=6)

def make(state='whole'):
    form, manned = {'': 'whole', 'd': 'damaged', 'e': 'ruin'}[STATES[state][0]], bool(STATES[state][1]); w = WOUNDS[form]; b = Building(old(), form, {'whole': (), 'damaged': ['PLANE04'], 'ruin': ['PLANE05']}[form]); b.soot = w.get('soot', []); b.look |= w.get('look', {})
    foot(b); house(b); roof(b)
    if not b.hurt: entrance(b); pipes(b); shadow(b, manned)
    else:
        holes, low = w['holes'], w['foot']; give_way(b, 0, *fallen(*w['fall']), 5, EAVES); tear(b, 0, holes + low, 1.7 if form == 'ruin' else 1.4); edge_iron(b, 0, holes + low, 4 if form == 'ruin' else 3, 1.5)
        entrance(b, form); scorched(b); pipes(b); fell = folded(*fallen(*w['fall']))[0]; skin = lambda q: cone(q) - fell(q)[0]; bed(b, 11.1, skin, w['deep']); core(b, 20, [(19, 1, -1), (17.6, 1.9, -1)], low); wreck(b, form, skin, w['deep']); spill(b, low, (.9, 2.4)); spill(b, [(x * 1.25, y * 1.25, 3, r * .7) for x, y, z, r in holes[2:3]], (.8, 2.), .6)
        b.litter((0, 0, .05), 30, 64 if form == 'ruin' else 38, (1., 3.4), (PALE_STONE * .85, ROOF_STEEL * .7, SOOT * 1.5, rgb(104, 84, 64)), seed=21, flat=10, free=lambda x, y: math.hypot(x, y) < 20)
    if manned:
        first = len(b.pieces); barrels(b)
        for p in b.pieces[first:]: p.places = [M for M in p.places if all(math.hypot(M[0, 3] - x, M[1, 3] - y) > r * .95 for x, y, _, r in w.get('holes', []))]
        b.pieces[first:] = [p for p in b.pieces[first:] if p.places]; bags(b, [(x, y, r) for x, y, _, r in w.get('foot', [])])
        if b.hurt: b.cast.clear()                                         # its own walls throw the shadow, and the sun falls in
    return b
