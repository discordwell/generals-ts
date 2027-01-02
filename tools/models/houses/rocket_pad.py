# The launch pads of the space port: a table of concrete whose back lies on the hill, on two legs in front, with stairs of steel at its side; on it the rocket in the arms of three towers.
# Each tower is what the game calls LADDER02 to 04: two smooth posts, nearly white, one lattice of dark steel between them and a third of both the round platforms; nothing else stands round the rocket, so that one sees its body and its red foot between the posts. A strut, GANTRY01 to 03, holds it. When the rocket starts all six tip outwards about their feet, and then ROCKET rises; flames and smoke hang on it in the game and come out below it.
# Two pads: the large one is red and white, that of the germs (`bio`) green and rusty and has the army's colour on four boxes. In the game's file of the large one the arms lie open and the rocket hangs 45 above the table: ours is built closed, as one sees it, and moved at the end (OPEN).
# `c`: the same table while it is still built, three towers in scaffolds and no rocket; that one can be hit, and its rubble is that of all of them.
from houses.rockets_parts import *
from buildings.warfactory_parts import skyward

MID = V(7.33, .32)                                                       # where the rocket stands
DECK = 49.5
# The three arms: which way they lie from the rocket, how far out the strut's foot reaches, half its width there, how high it reaches, and the names of its tower and its strut
ARMS = {4: (180, 33.4, 7.2, 87., 'LADDER04', 'GANTRY01'), 2: (57, 29.3, 5.6, 81.4, 'LADDER02', 'GANTRY02'), 3: (-57, 29.3, 5.6, 81.4, 'LADDER03', 'GANTRY03')}
FEET = {'LADDER02': (14.23, 11.9, 48.57), 'LADDER03': (14.63, -11.49, 48.57), 'LADDER04': (-6.29, .28, 48.57), 'GANTRY01': (-23.34, .28, 48.57), 'GANTRY02': (22.19, 23.27, 48.57), 'GANTRY03': (22.1, -22.16, 48.57), 'ROCKET': (7.33, .32, 49.47)}
OPEN = dict(GANTRY01=((0, -1, 0), 55.5), GANTRY02=((-.8192, .5736, 0), 50.5), GANTRY03=((.8192, .5736, 0), 51.), LADDER03=((.8192, .5736, 0), 42.), LADDER02=((-.8192, .5736, 0), 40.5), LADDER04=((0, -1, 0), 45.5))
POLE, RING = 13.75, ((105.9, 111.3), (139.3, 144.7))                     # how far from the rocket the tubes stand; the two platforms, from and to
arm = lambda k: put((*MID, 0), about('z', ARMS[k][0]))

def hull_paint(bio):
    """The rocket: grey sheet in rings with rows of rivets, dull where it has been touched, and its bands of colour"""
    grey, white, hot = (rgb(150, 146, 140), rgb(240, 234, 222), rgb(140, 184, 24)) if bio else (rgb(150, 149, 148), rgb(250, 244, 236), rgb(186, 30, 24))
    def paint(c):
        a = np.arctan2(c.P[:, 1] - MID[1], c.P[:, 0] - MID[0]); z = c.z; c.lay(c.all, grey, .45); ring = np.array([104, 111.5, 118, 131, 137.5, 145, 151.5, 163, 166.2]); k = np.searchsorted(ring, z)
        tone = np.array([1., .96, .72, 1, 1, .62, .9, 1, 1, 1])[k]; c.col = c.col * tone[:, None]; c.lay((k == 4) | (k == 7) | (k == 9), white); c.lay((k == 3) * (not bio) | (k == 8), hot)
        if bio: chevrons(c, (k == 3) | ((z > 145) & (z < 150)), hot, INK * .6, 6.4, a * 4.3 + z); sign = np.min([np.hypot(((a - t + np.pi) % (2 * np.pi) - np.pi) * 4.4, z - 157.2) for t in np.radians((20, 140, 260))], 0); u = np.min([np.where(np.abs((a - t + np.pi) % (2 * np.pi) - np.pi) < 1, (a - t + np.pi) % (2 * np.pi) - np.pi, 9.) for t in np.radians((20, 140, 260))], 0) * 4.4; c.lay(step(4.5, 4.2, sign), hot); c.lay(biohazard(u, z - 157.2, 4.), INK * .5)
        c.col = c.col * (1 + .16 * (chances(3, k, np.floor(a / (np.pi / 4)))- .5))[:, None]; blotch(c, 1.12, .82, .22, 4); d = np.abs(z[:, None] - ring).min(1); c.col = c.col * (1 - .5 * step(.35, .12, d) + .14 * band(.3, .6, d, .1))[:, None]
        joints(c, (np.pi / 4 * 4.3, a * 4.3, 0), dark=.28, wide=.14); run = cloud(np.c_[np.cos(a) * 3, np.sin(a) * 3, z * .03], 1., 8, 3); c.lay(.45 * step(.5, .68, run) * (k > 0), grey * (.5 if not bio else .62) * (V(1, 1, 1) if not bio else V(1.1, .9, .7))); c.lies -= .5
    return paint
def booster_paint(bio):
    """The six below: bare sheet, black from the fire low down, their foot in colour"""
    grey, foot = (rgb(190, 148, 112), rgb(132, 178, 24)) if bio else (rgb(214, 210, 204), rgb(214, 26, 20))
    def paint(c):
        h = c.z; c.lay(c.all, grey, .5); t = np.arctan2(c.c, c.b); k = np.searchsorted([58.2, 71, 84, 95], h); c.col = c.col * np.array([1, .90, 1, .94, 1.06])[k][:, None]; n = cloud(np.c_[np.cos(t) * 2.4, np.sin(t) * 2.4, h * .045], 1., 6, 3); c.lay((.5 if not bio else .75) * step(.44, .66, n) * step(98, 66, h), INK * (.8 if not bio else 1) * (V(1, 1, 1) if not bio else V(1.25, .92, .7)))
        if bio: c.lay(.6 * step(.48, .64, cloud(c.P, .25, 9, 3)) * step(103, 80, h), rgb(118, 72, 42))
        c.lay(h < 58.2, foot); c.col = c.col * (1 - .16 * (h < 58.2) * step(.46, .62, cloud(c.P, .3, 12, 3)))[:, None]; d = np.abs(h[:, None] - [58.2, 71, 84, 95]).min(1); c.col = c.col * (1 - .3 * step(.35, .12, d))[:, None]; joints(c, (np.pi * 3 / 3, t * 3, 0), dark=.2, wide=.14); c.lies -= .6
    return paint

def rocket(b, bio=False):
    """Six boosters round the core, the slender upper stage with its fins, the white nose with the tower that would save a crew"""
    b.on('ROCKET'); at = put((*MID, 0), UP); skin = hull_paint(bio); metal_ = pale_steel(rgb(150, 150, 152), .1)
    b.round([(50, 3.4), (100, 3.7), (106, 4.25), (138, 4.25), (138.2, 3.9), (145, 3.9), (145.2, 4.5), (166.2, 4.5), (168.6, 3.9), (171.5, 2.5), (173.4, 1.25), (174.4, .5), (174.5, 0)], at, skin, 24, w=.15, fine=1.15)
    b.round([(174, .5), (182, .36), (182.4, .85), (184.4, .7), (184.8, .3), (191.4, .12), (191.5, 0)], at, metal_, 8, w=.08, fine=.7); places = []
    for t in range(6): x = put((*MID, 0), about('z', 60 * t)); places.append(x @ along((6.05, 0, 49.9), (4.0, 0, 104.4)))
    b.share(lathe([(0, 2.6), (0, 3.45), (8.2, 3.5), (8.6, 3.35), (30, 2.35), (46, 1.45), (52.5, .85), (54.4, 0)], 16, .15), booster_paint(bio), places, fine=1.15)
    b.share(lathe([(-.3, 0), (-.3, 2.5), (.1, 2.5)], 12, .1), DARK, places, fine=.4)
    fin = solid([[(3.6, y, 145.2), (6., y, 145.2), (5.7, y, 147.4), (4.4, y, 149.8), (3.6, y, 149.8)] for y in (-.9, .9)], .12); b.share(fin, (lambda c: (skin(c))) if bio else pale_steel(rgb(110, 110, 114), .1), [put((*MID, 0), about('z', 60 * t + 30)) for t in range(6)], fine=.8)
    hung(b, 'ROCKET', FEET['ROCKET'], solid([np.c_[MID[0] + r * np.cos(s := np.arange(12) * np.pi / 6), MID[1] + r * np.sin(s), 0 * s + z] for z, r in ((50.6, 8.7), (58, 8.7), (104, 4.1), (166, 4.2), (174, .4), (189, .15))], 0)); b.on('body')

def grating(base=rgb(74, 74, 74), pitch=1.5):
    """A floor of bars one sees through: the paint of it"""
    def paint(c): c.lay(c.all, base, .6); top = np.abs(c.LN[:, 2]) > .6; c.lay(top * step(.5, 1, c.edge) * (1 - np.maximum(ridges(c.a, pitch), ridges(c.b, pitch)) ** 3) * .85, DARK * .9); c.lies -= .45
    return paint
def sector(lo, hi, inner):
    """A third of a platform, seen from above, in the arm's own space: its outer edge at the tower, a round place cut out for the rocket"""
    d = lambda t, r: (r * math.cos(math.radians(t)), r * math.sin(math.radians(t))); return [d(lo, 10.4), (POLE, -4.6), (POLE, 4.6), d(hi, 10.4)] + [d(t, inner) for t in np.linspace(hi, lo, 9)]
SPAN = {4: (-61.3, 61.3), 2: (-56.8, 61.3), 3: (-61.3, 56.8)}
def platform(b, k, r, M=None, torn_=0):
    """A third of one of the round platforms: a floor of bars on a girder, with a rail. r: 0 the lower, 1 the upper. M: how it hangs. torn_: so many of its bars are gone. Out: the body for its shadow, in the space of the arm"""
    z0, z1 = RING[r]; held = b.lean; b.lean = held @ (np.eye(4) if M is None else M); dark = dark_steel(); plan = sector(*SPAN[k], 5.2 if not r else 5.7); b.stack(plan, [(z1 - .5, 0), (z1, 0)], grating(), w=.1); edge = [V(*plan[i]) for i in (3, 2, 1, 0)]; ends, rails = [], []
    for p, q in zip(edge, edge[1:]):
        n = 4 if abs(p[1] - q[1]) < 8 else 5; P = [(*(p + (q - p) * i / n), z0 + .3 if i % 2 else z1 - .6) for i in range(n + 1)]; ends += list(zip(P, P[1:])) + [((*p, z0 + .3), (*q, z0 + .3))]; rails += [((*p, z1 + 2.8), (*q, z1 + 2.8))] + [((*(p + (q - p) * i / 2), z0 + .3), (*(p + (q - p) * i / 2), z1 + 3)) for i in range(3)]
    inner = [V(*p) for p in plan[4:]]; rails += [((*p, z1 + 2.6), (*q, z1 + 2.6)) for p, q in zip(inner[::2], inner[2::2])] + [((*p, z1), (*p, z1 + 2.6)) for p in inner[::2]]
    bars(b, ends, .72, dark); bars(b, rails[torn_:], .36, dark); b.lean = held; body = solid([np.array([(*p, z) for p in [plan[0], plan[1], plan[2], plan[3], plan[-5]]]) for z in (z1 - 1, z1)], 0); return body if M is None else there(M, body)
def there(M, body): return [Sheet(move_to(M, h.at), h.normal @ M[:3, :3].T, h.flat, h.tri) for h in body]
def whitened(c):
    """The posts of a tower: one smooth pale field from the deck to the top, a little grime at the foot and nothing that divides it"""
    c.lay(c.all, rgb(238, 236, 231), .6); blotch(c, 1.03, .92, .05, 6); c.lay(.35 * step(8, 0, c.z - DECK + 4 * (cloud(c.P, .3, 5, 2) - .5)), rgb(150, 142, 132)); c.lies -= .5
def tubes(b, bend=0., top=150., seed=1, pale=1.):
    """The two pale posts of a tower. bend: how far each is thrown outwards above, after a fire. pale: how white their last coat is; 0: they have none yet"""
    g = np.random.default_rng(seed); first = len(b.pieces)
    if not bend: [b.tube([(POLE, v, DECK), (POLE, v, top)], .95 if pale else .8, (lambda c: (whitened(c), np.multiply(c.col, pale, out=c.col))) if pale else pale_steel(rgb(158, 156, 146), .4), 8, fine=.8) for v in (-4.3, 4.3)]; pale and skyward(b, first, .8); return          # upright they would be as dark as the lattice, where the original's shine
    for v in (-4.45, 4.45):
        mid = DECK + (top - DECK) * g.uniform(.5, .66); out = V(g.uniform(.3, 1), np.sign(v) * g.uniform(.2, 1), g.uniform(-.28, 0)) * bend; b.tube([(POLE, v, DECK), (POLE, v, mid), ((POLE + out[0] * .3), v + out[1] * .3, mid + (top - mid) * .55), (POLE + out[0], v + out[1], top + out[2])], .82, pale_steel(rgb(150, 146, 140), .7), 6, fine=.8)
def tower(b, k, bio=False, top=150.):
    """Two pale posts and between them one lattice of broad dark bars, with its third of both platforms"""
    A, name = arm(k), ARMS[k][4]; b.on(name, lean=A); dark = dark_steel(); tubes(b, top=top, pale=.86 if bio else 1.); x = POLE + .1; Z = np.linspace(DECK + .8, top - 1.6, 18); side = lambda i: 3.7 if i % 2 else -3.7
    flat_ = lambda p, q: put((V(*p) + V(*q)) / 2, np.stack([V(1., 0, 0), unit(V(*q) - V(*p)), np.cross(V(1., 0, 0), unit(V(*q) - V(*p)))], 1)); ends = [((x, side(i), a), (x, side(i + 1), e)) for i, (a, e) in enumerate(zip(Z, Z[1:]))]; long = math.dist(*ends[0])
    box_(b, (-.3, .3), (-long / 2, long / 2), (-.55, .55), dark, at=[flat_(*q) for q in ends], fine=.8); box_(b, (-.34, .34), (-3.7, 3.7), (-.5, .5), dark, at=[put((x, 0, z)) for z in Z[::2]], fine=.8)
    cast = [cast_box((POLE, v, DECK), (POLE, v, top - .6), 1.3) for v in (-4.3, 4.3)] + [cast_box((x, 0, DECK), (x, 0, top - 3), .5, 3.2)] + [platform(b, k, r) for r in (0, 1)]
    if k == 3: climb(b, (6.6, 2., RING[0][1]), (6.6, 2., RING[1][1] + 2), 2.6)
    if k == 4:                                                           # beside the first tower two ladders, up which people climb to the rocket
        b.on(name); [ladder_(b, s) for s in (1, -1)]
    hung(b, name, FEET[name], *[there(A, body) for body in cast]); b.on('body')
def ladder_(b, s, top=105.4):
    """A dark ladder from the deck to the lower platform, close to the rocket. s: on which side"""
    a, e = V(-.5, MID[1] + s * 8.3), V(2.9, MID[1] + s * 10.1); up = lambda p, z: (*p, z); coat = dark_steel(rgb(70, 68, 66), .3); bars(b, [(up(p, DECK), up(p, top)) for p in (a, e)], .5, coat); bars(b, [(up(a, z), up(e, z)) for z in np.arange(DECK + 2.6, top - 1, 3.2)], .42, coat)
def shaft(b, s, top=111., head=True):
    """A shaft with a ladder and, `head`, a cabin on it. s: on which side. Out: the body for its shadow"""
    pale_, dark = pale_steel(rgb(156, 154, 150), .4), dark_steel(); y0, y1 = MID[1] + s * 8.1, MID[1] + s * 10.3; q = lambda z: [(-.9, y0, z), (3.7, y0, z), (3.7, y1, z), (-.9, y1, z)]; truss(b, q(DECK), q(top), max(2, round((top - DECK) / 15)), .5, .34, dark, sides=(1, 3)); y = y1 - s * .5
    bars(b, [((x, y, DECK), (x, y, top)) for x in (.1, 2.7)], .6, pale_); bars(b, [((.1, y, z), (2.7, y, z)) for z in np.arange(DECK + 2.5, top - 1, 3.1)], .42, pale_)
    if head: b.box((-1.3, 4.1), (min(y0, y1) - .4, max(y0, y1) + .4), (top - .4, top + 4.3), sheet_metal(rgb(168, 156, 136), .3)); b.tube([(1.4, y0, top + 1.6), (3.5, MID[1] + s * 6.4, top + 1), (5.4, MID[1] + s * 4.2, top + 2.4)], .5, around_tube(rgb(150, 148, 140), 3), 6)
    return cast_box((1.4, (y0 + y1) / 2, DECK), (1.4, (y0 + y1) / 2, top + 4), 2.6)
def move_to(M, P): return P @ M[:3, :3].T + M[:3, 3]
def strut(b, k, still=False):
    """The sloping box of steel that holds a tower, its feet in two shoes. still: it is no part that moves"""
    _, far, w, top, _, name = ARMS[k]; A = arm(k); b.on('body' if still else name, lean=A); z0, u1, w1 = DECK + .9, 14.9, 3.9; s = (far - 14.4) / (top - 47.5); u0 = far - s * (z0 - 47.5); deep = 5.2; low_top = top - deep / s + 1.; coat = dark_steel()
    low, high = [(u0, w, z0), (u0, -w, z0), (u0 - deep, -w, z0), (u0 - deep, w, z0)], [(u1, w1, top), (u1, -w1, top), (u1, -w1, low_top), (u1, w1, low_top)]; truss(b, low, high, 4, .95, .6, coat, sides=(1, 3), hold=False); truss(b, low[:2] + low[2:], high, 5, .0, .66, dark_steel(rgb(158, 150, 142), .5), sides=(0,), cross=(0,), chord_=False)
    n = unit(np.cross(V(0, -1., 0), V(u1 - u0, 0, top - z0))); n = n if n[0] > 0 else -n; mid = lambda t: V(u0 + (u1 - u0) * t, 0, z0 + (top - z0) * t); gusset(b, [mid((i + .5) / 5) + n * .2 for i in range(5)], 1.7, n, dark_steel(rgb(172, 164, 156)))
    for v in (w, -w): b.box((u0 - deep - 1, u0 + 1), (v - 1, v + 1), (DECK - .2, z0 + .5), dark_steel(rgb(92, 88, 84)), w=.2)
    cast = [there(A, cast_box((u0 - deep / 2, v * w * .97, z0), (u1, v * w1 * .97, (top + low_top) / 2), .7, 3.4)) for v in (1, -1)] + [there(A, cast_box((u0 - deep / 2 - s * 14, 0, z0 + 14), (u0 - deep / 2 - s * 15.2, 0, z0 + 15.2), 9, 3.4))]; b.on('body'); still and b.cast.extend(cast) or still or hung(b, name, FEET[name], *cast)

# ---------------------------------------------------------------- the table
def deck_paint(b, bio):
    plates = slabs(rgb(122, 108, 92), (11.6, 11.6), (1.5, .3), 5, .8)
    def paint(c):
        plates(c); edge = 35 - np.maximum(np.abs(c.x), np.abs(c.y)); kerb = step(4.5, 4.2, edge); c.lay(kerb, rgb(160, 145, 128), .9); c.col = c.col * (1 - .12 * kerb * step(.5, .68, cloud(c.P, .25, 7, 3)))[:, None]; t = np.where(np.abs(c.x) > np.abs(c.y), c.y, c.x); d = np.abs((t + 5.8) % 11.6 - 5.8); c.col = c.col * (1 - .4 * kerb * step(.25, .08, d) - .55 * step(.4, .12, np.abs(edge - 4.5)))[:, None]
        q = np.hypot(c.x - MID[0], c.y - MID[1]); a = np.arctan2(c.y - MID[1], c.x - MID[0]); rays = cloud(np.c_[np.cos(a) * 4, np.sin(a) * 4, q * .03], 1., 9, 3); hot = step(26 + 24 * (rays - .5), 7, q) * (1 - .55 * kerb); c.lay(.85 * hot, rgb(44, 40, 38)); c.lies -= .9 * hot
    return paint
LEG = 27.3, 9.1                                                          # the middle of a leg, and how wide it is
def table(b, bio=False, cabinets=True, rails=True, stairs=True, bites=()):
    brick_ = slab_side(); cut = lambda p, less=0: bitten(p, [(x, y, r - less) for x, y, r in bites], 5) if bites else p; b.stack(cut(rect(-32.6, 32.6, -32.6, 32.6)), [(38.8, 0), (47.8, 0)], brick_, w=.3 if not bites else 0, fine=.7); b.stack(cut(rect(-35, 35, -35, 35), 1.2), [(47.5, 0), (DECK, 0)], deck_paint(b, bio), w=.35 if not bites else 0, fine=1.2); b.casts(rect(-34.4, 34.4, -34.4, 34.4) if not bites else rect(-31, 31, -31, 31), (39.5, 49)); m, w = LEG
    for s in (1, -1): leg(b, s)
    steel_ = pale_steel(rgb(140, 140, 142), .5)                           # brackets between the legs and the table
    for s in (1, -1):
        for a, e, c_ in (((m, s * (m - w / 2), 38.6), (m, s * (m - w / 2 - 12.5), 38.6), (m, s * (m - w / 2), 30.4)), ((m - w / 2, s * m, 38.6), (m - w / 2 - 12.5, s * m, 38.6), (m - w / 2, s * m, 30.4))): bars(b, [(a, e), (c_, V(*c_) + (V(*e) - V(*a)) * .72), (V(*c_) + (V(*e) - V(*a)) * .72, e), (a, c_), (c_, V(*a) + (V(*e) - V(*a)) * .55), (V(*a) + (V(*e) - V(*a)) * .55, V(*c_) + (V(*e) - V(*a)) * .72)], .75, steel_)
    b.round([(DECK - .2, 11.6), (DECK + 1.1, 11.2), (DECK + 1.1, 9.9), (DECK + .1, 9.7)], put((*MID, 0), UP), dark_steel(rgb(96, 92, 88)), 24, w=.2)
    for t in range(6): M = put((*MID, 0), about('z', 60 * t + 30)); b.box((7.4, 11.4), (-.9, .9), (DECK, DECK + 1.3), dark_steel(rgb(120, 112, 102)), at=[M], w=.2)
    if cabinets: boxes(b, *(() if cabinets is True else [cabinets]))
    if rails: rail_(b, [(-34.2, -34.2, DECK), (34.2, -34.2, DECK), (34.2, 34.2, DECK), (16.3, 34.2, DECK)]); rail_(b, [(9.7, 34.2, DECK), (-34.2, 34.2, DECK)])
    if stairs: staircase(b)
def slab_side():
    """The side of the table: old bricks between the slab and the beams"""
    def paint(c): bricks(rgb(112, 92, 82), (3.4, 1.5), 4)(c); c.lay(.4 * step(.5, .7, cloud(c.P, .2, 6, 3)), rgb(66, 58, 54)); streaks(c, 47.6, .5, rgb(60, 54, 50), 8, 4); c.col = c.col * (1 + .25 * upright(c))[:, None]; c.lay(c.N[:, 2] < -.5, rgb(50, 46, 44))
    return paint
def leg(b, s, cut=None):
    m, w = LEG; wall = cast_wall(CEMENT * .92, 6.4, 12, 38, 6, stain=.7); h = w / 2
    b.stack(rect(m - h, m + h, s * m - h, s * m + h), [(-4, 0), (38.9, 0)], wall, w=.5, fine=.8); b.stack(rect(m - h - 1.2, m + h + 1.2, s * m - h - 1.2, s * m + h + 1.2), [(-4, 0), (2.2, 0), (2.9, .7)], wall, w=.3, fine=.6); b.casts(rect(m - h + .2, m + h - .2, s * m - h + .2, s * m + h - .2), (-2, 41))
def boxes(b, which=((-14.6, 16.8), (-14.6, 24.3), (-14.6, -16.8), (-14.6, -24.3))):
    """Switch boxes on the table, and the red and blue hoses from them to the rocket"""
    def skin(c):
        sheet_metal(rgb(112, 124, 110), .35)(c); front = np.abs(c.LN[:, 0]) > .6; c.lay(front * step(.2, .06, np.abs(np.abs(c.b) - .0)), DARK); c.lay(front * (np.abs(c.b) > .5) * (np.abs(c.b) < 1.4) * band(.6, 2.2, c.c, .1) * (.3 + .6 * ridges(c.c, .55)), DARK); c.lay(front * step(.35, .2, np.hypot(np.abs(c.b) - .45, c.c + .2)), rgb(210, 190, 90))
    b.share(solid([rect_(-3.2, 3.2, -1.75, 1.75, z) for z in (0, 6.6)], .2) + solid([rect_(-3.5, 3.5, -2.05, 2.05, z) for z in (6.6, 7.1)], .12), skin, [put((x, y, DECK)) for x, y in which], fine=1.3); b.share(solid([rect_(-3.7, 3.7, -2.2, 2.2, z) for z in (0, .7)], .1), CEMENT * .7, [put((x, y, DECK)) for x, y in which], fine=.5); [b.casts(rect(x - 3, x + 3, y - 1.6, y + 1.6), (DECK - .5, DECK + 6.4)) for x, y in which]
    for i, col in enumerate((rgb(158, 30, 30), rgb(34, 52, 150))):
        o = .55 if i else -.55
        for s in (1, -1):
            for path in ([(-11.3, 23.9 + o), (-7, 23.8 - o), (-2, 27 + o), (3.2, 24.2 + o), (4.4, 19.5), (2, 15.2), (4.4 + o, 10.8)], [(-11.3, 16.4 + o), (-9.5, 12 - o), (-5, 11.4 + o), (-.5, 14.2 + o), (3.2, 12.9 + o), (5.4 - o, 9.9)]): hose(b, [(x, s * y, DECK + .4) for x, y in path], .42, around_tube(col, 3), 4, 2)
rect_ = lambda x0, x1, y0, y1, z: [(x, y, z) for x, y in rect(x0, x1, y0, y1)]
def staircase(b):
    """Two flights with a landing between them, as people climb to the rocket"""
    steel_, frame = dark_steel(rgb(104, 104, 104)), pale_steel(rgb(150, 150, 150)); treads(b, (13, 52.8, 25), (13, 35.2, DECK), 5, 15, steel_); treads(b, (29, 76, .2), (29, 57.6, 25), 5, 15, steel_); b.box((10.4, 31.7), (52.8, 57.6), (24.5, 25), grating(), w=.1); rail_(b, [(15.6, 53, 25), (31.5, 53, 25), (31.5, 57.4, 25)], 3.4, 5.5, steel_, .3, 0); rail_(b, [(26.4, 57.4, 25), (10.6, 57.4, 25), (10.6, 53, 25)], 3.4, 5.5, steel_, .3, 0)
    bars(b, [((x, y, -2), (x, y, 24.5)) for x in (11, 31.2) for y in (53.3, 57.1)] + [((11, 53.3, 2), (11, 57.1, 23)), ((31.2, 57.1, 2), (31.2, 53.3, 23)), ((11, 57.1, 13), (31.2, 57.1, 13))], .7, frame); b.box((26.2, 31.8), (74.6, 78), (-2, .5), CEMENT * .8, w=.2); b.cast += [cast_box((13, 35.5, 48), (13, 52.8, 24.6), 4.4, .6), cast_box((29, 57.6, 24.6), (29, 75.6, .6), 4.4, .6), cast_box((10.6, 55.2, 24.6), (31.4, 55.2, 24.6), 4.4, .6)] + [cast_box((x, 57, 0), (x, 57, 24), .7) for x in (11, 31.2)]

# ---------------------------------------------------------------- the table that is still built, and what is left of it
FIRES = {'whole': [], 'damaged': [(-22, -23, 50, 13), (21, 5, 50, 12), (-23, 29, 50, 14), (9, -7, 100, 14), (30, -33, 46, 9)], 'ruin': [(-23, -23, 50, 16), (21, 5, 50, 17), (-23, 26, 48, 17), (9, -7, 97, 17), (26, -26, 40, 15), (0, 0, 50, 15), (15, 15, 108, 12), (-8, 2, 118, 12)], 'rubble': [(0, 0, 8, 17), (22, 20, 8, 12), (-20, 26, 2, 12), (18, -26, 8, 13), (-22, -18, 4, 11)]}
SETS = {4: ((-12.2, -.2), (-6, 6), 136.), 2: ((8.7, 20.6), (6.2, 18.1), 114.5), 3: ((8.7, 20.6), (-17.8, -5.9), 125.5)}          # the scaffolds round the three towers: x, y, how high
THROWN = {'whole': {4: [(0, 0)], 2: [(0, 0)], 3: [(0, 0)]},               # how each length of them leans: degrees about Y and X, one on the other
          'damaged': {4: [(0, 0), (-4, 3), (-7, -5)], 2: [(0, 0), (3, -3), (9, -7)], 3: [(0, 0), (2, 5), (5, 11)]},
          'ruin': {4: [(-3, 2), (-9, 7), (-16, -9)], 2: [(5, -4), (11, -9), (27, -16)], 3: [(3, 5), (9, 15), (22, 24)]}}
def set_up(b, k):
    """The scaffold round a tower, in lengths that lean one on the other, and the tubes of the tower in it"""
    (x0, x1), (y0, y1), top = SETS[k]; way = THROWN[b.state][k]; cuts = np.linspace(DECK, top - (8 if b.state == 'ruin' else 0), len(way) + 1); M = np.eye(4); gone = {'whole': 0, 'damaged': .06, 'ruin': .16}[b.state]; mid = (x0 + x1) / 2, (y0 + y1) / 2
    for i, ((ry, rx), a, e) in enumerate(zip(way, cuts, cuts[1:])): M = M @ put((*mid, a), turned(('y', ry), ('x', rx))) @ put((-mid[0], -mid[1], -a)); n = round((e - a) / 5.4); scaffold(b, (x0, x1), (y0, y1), (a, e), (6, 6, (e - a) / n), decks=[j for j in range(1, n + 1) if (j + i) % 4 == 2 or j == n], M=M, seed=k + i, gone=gone); c_ = solid([move_to(M, np.array([(*p, z) for p in rect(x0 + 3, x1 - 3, y0 + 3, y1 - 3)])) for z in (a, e)], 0); b.cast.append(c_)
    b.on('body', lean=arm(k)); tubes(b, {'whole': 0, 'damaged': 15, 'ruin': 24}[b.state], 150, k, 0); b.on('body'); return M
def collar(b):
    """The scaffold round three sides of the table, and that round its legs"""
    ruin, hurt = b.state == 'ruin', b.hurt; lie = lambda x, y, z, *t: put((x, y, z), turned(*t)) @ put((-x, -y, -z)); y_ = lambda s: (23.2, 37.2) if s > 0 else (-37.2, -23.2)
    runs_ = [((-37.4, -12.6), y_(1), None), ((-12.4, 12.4), y_(1), None), ((12.6, 37.4), y_(1), None), ((-37.4, -12.6), y_(-1), None), ((-12.4, 12.4), y_(-1), None), ((12.6, 37.4), y_(-1), None), ((23.2, 37.2), (-7.6, 7.6), None)]
    if hurt and not ruin: runs_[0] = (*runs_[0][:2], lie(-25, 30, DECK, ('x', -9), ('y', 5))); runs_[4] = (*runs_[4][:2], lie(0, -30, DECK, ('x', 8), ('z', 4))); runs_[6] = (*runs_[6][:2], lie(36, 0, DECK, ('y', 9)))
    if ruin: runs_ = [((-12.4, 12.4), y_(1), lie(0, 37, DECK, ('x', -13), ('y', 6))), ((12.6, 37.4), y_(1), lie(25, 30, DECK, ('y', 4))), ((-37.4, -23), y_(-1), lie(-30, -30, DECK, ('x', 7))), ((23.2, 37.2), (-7.6, 7.6), lie(36, 0, DECK, ('y', 15))), ((-9, 9), y_(-1), lie(0, -36, DECK - 6, ('x', 24), ('z', 8)))]
    for i, (x, y, M) in enumerate(runs_):
        scaffold(b, x, y, (DECK, 59.4), (7.4, 7, 5), decks=(2,) if i in (1, 3) else (1,) if i in (2, 6) else (), M=M, seed=i, gone=.05 * hurt + .08 * ruin); W = np.eye(4) if M is None else M; b.cast.append(solid([move_to(W, np.array([(*p, z) for p in rect(x[0] + 1, x[1] - 1, y[0] + 1, y[1] - 1)])) for z in (58.6, 59.4)], 0))
    out = [((x, s * 37.2, 44.4), (x, s * 37.2, DECK)) for s in (1, -1) for x in np.linspace(-37, 37, 11)] + [((37.2, y, 44.4), (37.2, y, DECK)) for y in np.linspace(-29.6, 29.6, 9)] + [((-38, s * 37.2, 44.8), (38, s * 37.2, 44.8)) for s in (1, -1)] + [((37.2, -38, 44.8), (37.2, 38, 44.8))]; g = np.random.default_rng(3); bars(b, [q for q in out if g.uniform() > .25 * hurt + .3 * ruin], .5, scaffold_paint()); m, w = LEG; h = 7.5
    for s in (1, -1):
        x, y = (m - h, m + h), (s * m - h, s * m + h)
        if not hurt: scaffold(b, x, y, (-.5, 44.4), (7.5, 7.5, 7.4), decks=(3, 5), seed=s + 2)
        elif not ruin or s > 0: M = lie(m, s * m, 15, ('x', 5 * s), ('y', 4)); scaffold(b, x, y, (-.5, 15), (7.5, 7.5, 7.4), seed=s + 2, decks=(2,)); scaffold(b, x, y, (15, 29.6), (7.5, 7.5, 7.4), M=M, seed=s + 4, gone=.1, decks=(1,)); scaffold(b, x, y, (29.6, 44.4), (7.5, 7.5, 7.4), M=M @ lie(m, s * m, 30, ('y', -7)), seed=s + 5, gone=.15)
        else: scaffold(b, x, y, (-.5, 15), (7.5, 7.5, 7.4), seed=1, gone=.1); scaffold(b, x, y, (0, 15), (7.5, 7.5, 7.4), M=put((3, -4, 12.6), turned(('x', 14), ('y', 10), ('z', 9))) @ put((0, 0, 0)), seed=6, gone=.15)
def broken_stairs(b, rubble_=False):
    """The stairs have come down: the lower flight lies aside, the upper one stands on its landing"""
    steel_ = dark_steel(rgb(104, 100, 96), .9)
    if not rubble_: treads(b, (12.5, 51, 17), (13, 35.6, 41), 5, 11, steel_)
    b.on('body', lean=put((14, 55, 16.6), turned(('x', -19), ('y', 17)))); b.box((-9, 9), (-2.4, 2.4), (-.3, .2), grating(), w=.1); rail_(b, [(-9, 2.3, 0), (9, 2.3, 0)], 3.4, 5.5, steel_, .3, 0); b.on('body'); treads(b, (26, 77, .3), (8, 62, 5), 5, 14, steel_); treads(b, (24, 45, .4), (11, 52, 15), 5, 10, steel_); bars(b, [((6, 55, -1), (6.5, 55, 16)), ((22, 57, -1), (21, 56, 20)), ((20, 48, .5), (33, 60, 1.2)), ((11, 52, -1), (11.4, 53, 15))], .7, pale_steel(rgb(130, 124, 116), .9)); b.cast += [cast_box((26, 77, .5), (8, 62, 5), 4, .5), cast_box((6, 54, 13), (22, 56, 19), 4, .5)]
def unfinished(names, bio=False):
    def make(state):
        b = site(Works(masonry(CEMENT), state, 1024, FIRES[state]), names[state], {'whole': ('OBJECT17', 'BOX13', 'PLANE02', 'BOX02'), 'damaged': ('OBJECT17', 'BOX13', 'PLANE07', 'LINE02', 'LINE01', 'OBJECT03'), 'ruin': ('OBJECT17', 'BOX13', 'PLANE16', 'PLANE01', 'RAILING'), 'rubble': ('OBJECT17', 'BOX13', 'PLANE02', 'PLANE16', 'PLANE01', 'RAILING')}[state]); ruin = b.state == 'ruin'; b.look['bright'] = dict(whole=.97, damaged=1.04, ruin=.98).get(b.state, b.look['bright']); b.written = dict(whole=(78, 68), damaged=(62, 54), ruin=(64, 56), rubble=(62, 56))[state]
        if b.down: fallen(b, bio); return b
        table(b, bio, ((-14.6, 16.8), (-14.6, -16.8)) if not ruin else ((-14.6, 16.8),), not ruin, not ruin, ((34, -34, 13), (-35, 30, 10), (35, 6, 6)) if ruin else ()); collar(b); tops = {k: set_up(b, k) for k in SETS}
        for k in ARMS:
            if not (ruin and k == 3): strut(b, k, True)
        if b.hurt:                                                       # the platforms were up already: they sit askew on what is left of the towers
            shaft(b, 1, 111, not ruin); shaft(b, -1, 111 if not ruin else 84, not ruin); g = np.random.default_rng(4)
            for r in (0, 1):
                tip = {'damaged': ((0, 0, 0), (5, 21, 131)), 'ruin': ((-7, 5, RING[0][0] - 3), (-15, 27, 116))}[state][r]; T = put((*MID, tip[2] or RING[r][0]), turned(('x', tip[0]), ('y', tip[1]))) @ put((-MID[0], -MID[1], -RING[r][0]))
                for k in ARMS:
                    if not (ruin and (k, r) in ((2, 0), (3, 1))): b.on('body', lean=T @ arm(k)); b.cast.append(there(T @ arm(k), platform(b, k, r, None, 3 if not ruin else 6))); b.on('body')
        if ruin: broken_stairs(b); heaps(b, CEMENT * .8, ((36, -36, 0), (13, 11), 5, 14), ((-30, 32, 0), (11, 11), 3.5, 10), ((38, 8, 0), (8, 10), 3, 8), ((-4, -12, DECK), (9, 7), 2.4, 8)); strewn(b, rect(-20, 40, -36, 50), 34, 18, (CEMENT * .8, INK, SILVER_ * .5), 4); b.bent([(28, -28, 47), (33, -20, 47), (-28, 33, 47)], 3, 7)
        elif b.hurt: strewn(b, rect(-20, 40, -36, 50), 16, 16, (CEMENT * .8, INK, SILVER_ * .5), 4)
        if bio: panel_of_colour(b)
        return b
    return make
def fallen(b, bio):
    """All of it has come down: the stumps of both legs, a heap with plates of the table on it, the scaffolds in pieces, a strut across"""
    steel_ = dark_steel(rgb(92, 84, 78), .9); m, w = LEG; wall = cast_wall(CEMENT * .92, 6.4, 12, 38, 6, stain=.7); h = w / 2
    for s, top in ((1, 36), (-1, 33)): b.stack(rect(m - h, m + h, s * m - h, s * m + h), [(-4, 0), (top - 5, 0)], wall, w=.4, fine=.8); house(b, rect(m - h, m + h, s * m - h, s * m + h), (top - 6, top), 1.6, (), [(m + 4, s * m - 3, 6, top - 5)], wall, concrete(rgb(70, 62, 56), None)); b.casts(rect(m - h + .3, m + h - .3, s * m - h + .3, s * m + h - .3), (-2, top - 1))
    b.grime = .6; heaps(b, CEMENT * 1.1, ((4, 2, 0), (26, 27), 13, 24), ((24, 20, 0), (15, 16), 11, 14), ((22, -23, 0), (15, 13), 12, 14), ((-15, -14, 0), (13, 15), 7, 12), ((-13, 24, 0), (13, 11), 6, 10), ((34, 0, 0), (9, 18), 5, 10), burnt=.12, earth=rgb(140, 130, 118)); under = CEMENT * .55
    for i, (x, y, z, rx, ry, rz, a, c) in enumerate(((-7, -8, 13, 15, -19, 12, 15, 13), (14, 13, 15, -21, 12, 40, 13, 12), (2, 27, 9, -24, 8, -14, 14, 9), (16, -14, 17, 30, 16, 75, 11, 10), (-24, 8, 8, 9, -25, 60, 11, 12))): plate(b, rect(-a, a, -c, c), put((x, y, z), turned(('x', rx), ('y', ry), ('z', rz))), 2., slabs(rgb(138, 126, 110), (11, 11), (i, i), i, .8), (), [(a, c, c * .8), (-a, -c * .6, c * .55)], under, seed=i)
    for i, (x, y, z, rx, ry, rz, u) in enumerate(((27, -27, 21, 9, 7, 10, 15), (27, 27, 21, -12, 8, 5, 15), (-6, 0, 11, 24, 12, 30, 14), (14, 12, 11, -18, 20, 10, 14), (-14, -30, 2, 12, 9, 25, 15), (-12, 26, 3, -14, -16, 40, 14), (-22, -24, 1, 22, 5, 12, 13), (29, 14, 5, -10, 24, 35, 14), (14, 29, 5, 26, -8, 5, 14), (30, -14, 4, 6, -20, 20, 14))): scaffold(b, (-u / 2, u / 2), (-u / 2, u / 2), (0, u * .8), (u / 2, u / 2, u * .4), decks=(2,) if i % 2 else (), M=put((x, y, z), turned(('x', rx), ('y', ry), ('z', rz))) @ put((0, 0, -u * .3)), seed=i, gone=.15)
    for a, e, w1, w2 in (((-24, 20, 12), (-10, -18, 21), 7, 5), ((30, -22, 24), (8, -14, 9), 6, 4)): M = along(a, e); long = math.dist(a, e); q = lambda x, w, d: [v_(M, (x, *p)) for p in ((w / 2, d), (-w / 2, d), (-w / 2, -d), (w / 2, -d))]; truss(b, q(0, w1, 2.4), q(long, w2, 1.6), 4, .9, .5, steel_, cross=(0,)); b.cast.append(cast_box(a, e, w1 * .6, 2))
    b.tube([(10, -8, 8), (14, -6, 28), (17, -7, 45)], .8, pale_steel(rgb(126, 120, 114), .9), 6); b.tube([(2, 10, 8), (-4, 16, 22), (-16, 19, 27)], .8, pale_steel(rgb(126, 120, 114), .9), 6); b.tube([(16, -4, 12), (28, 2, 13), (40, 10, 1)], .8, pale_steel(rgb(126, 120, 114), .9), 6); broken_stairs(b, True); strewn(b, rect(-26, 36, -32, 46), 40, 15, (CEMENT * .8, INK, SILVER_ * .5), 4); b.bent([(27, -27, 33), (28, 28, 36), (-7, -8, 15), (15, 13, 17)], 4, 8)
def painted(c):
    """A box in the army's colour: clean, with a seam round each face"""
    army(c); c.col = c.col * 1.2; q = np.sort(np.abs(c.L) / np.maximum(np.abs(c.L).max(0), .1), axis=1)[:, 1]; c.col = c.col * (1 - .35 * band(.80, .87, q, .02))[:, None]; c.lies -= .5
def panel_of_colour(b):
    """The army's colour on the unfinished pad of the germs: one box at the rail, and when it is hit, with its platforms up, four more that hang on the towers"""
    def cabin(at, x, y, z, *turns): b.on('HOUSECOLOR', lean=put(at, turned(*turns))); b.box((-x, x), (-y, y), (0, z), painted, w=.35, fine=1.2)
    cabin((29.9, -14.6, DECK), 1.7, 4., 6.3); low = 15 if b.ruin else 0
    if b.hurt: cabin((11, 9.5, 133.5 - low), 4.3, 3.7, 7, ('x', 8), ('y', 21)); cabin((15.3, 15.6 + .1 * low, 88.8 + .5 * low), 2.3, 2.3, 9.4, ('z', 55), ('x', 6)); cabin((15.6, -12.4, 107.2), 2.3, 2.3, 9.4, ('z', -55), ('y', 7)); cabin((-8.4, .3, 114.6), 1.4, 2.9, 9.4, ('y', -5))
    b.on('body')

def pad(names, bio=False, opened=False):
    def make(state):
        b = site(Works(masonry(CEMENT), state, 1024), names, ('LADDER01', 'OBJECT03')); b.written = (76, 66); table(b, bio); rocket(b, bio)
        for k in ARMS: tower(b, k, bio); strut(b, k)
        if bio: colours(b)
        if opened: b.pose = {n: turn_about(FEET[n], *q) for n, q in OPEN.items()} | dict(ROCKET=put((0, .18, 44.94)))
        return b
    return make
def colours(b):
    """Boxes in the army's colour where the other pad has none: a cabin on the upper platform, one on each tower, and a box at the rail"""
    def cabin(name, M, x, y, z): b.on(name, lean=M); b.box((-x, x), (-y, y), z, painted, w=.35, fine=1.2); b.on('body')
    cabin('HOUSECOLOR01', put((29.9, -14.6, 0)), 1.7, 4., (DECK, DECK + 6.3)); cabin('HOUSECOLOR04', arm(4) @ put((17.6, 0, 0)), 1.2, 3.3, (129.6, 140)); cabin('HOUSECOLOR03', arm(3) @ put((17.6, 0, 0)), 1.2, 3.3, (110, 120.4)); cabin('HOUSECOLOR02', arm(2) @ put((17.6, 0, 0)), 1.2, 3.3, (88, 98.4)); cabin('HOUSECOLOR02', arm(2) @ put((8.8, 2.2, 0)), 2.6, 3.6, (RING[1][1] + .1, 148.6))
of = lambda name: {s: [name + k] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'), ('rubble', 'r'))}
def nozzles(b):
    """The engines under it, four to each booster and to the core, which only a film shows"""
    bell = lathe([(0, .45), (.9, .6), (2.4, 1.15), (3.3, 1.35), (3.2, 1.15), (1, .4), (1, 0)], 10, 0); places = [put((*MID, 0), about('z', 60 * t)) @ put((r + x, y, 50.2), about('y', 90)) for t, r in [(t, 6.05) for t in range(6)] for x, y in ((1.45, 0), (-1.45, 0), (0, 1.45), (0, -1.45))] + [put((*MID, 0)) @ put((x, y, 50.2), about('y', 90)) for x, y in ((1.3, 0), (-1.3, 0))]
    b.on('ROCKET'); b.share(bell, lambda c: (c.lay(c.all, rgb(96, 84, 74), .4), c.lay(c.LN[:, 0] > .3, DARK * .6), blotch(c, 1.2, .7, .6, 3)), places, fine=1.2); b.on('body')
# Where the rocket lies at rest in the films: its foot, and the three ways of its own space
FLIGHT = dict(cine_biak01=((-134.976, 88.41, 68.047), (.1703, 0, -.9854), (.9854, 0, .1703), (0, -1, 0)), cine_biak02=((416.553, 97.653, 247.314), (0, -.9848, -.1736), (.9848, -.0302, .1711), (-.1737, -.171, .9698)), cine_biak03=((.003, 6316.196, 1892.4), (1, 0, 0), (0, -.2588, .9659), (0, -.9659, -.2588)))
def alone(name, keep=()):
    """The rocket of the film, which flies by itself. Its axis and its foot are those of the game's bone at rest: FLIGHT"""
    def make(state):
        b = site(Works(masonry(CEMENT), state, 1024), [name], ()); b.keep = list(keep); rocket(b); nozzles(b); at, x, y, z = FLIGHT[name]; b.pose = dict(ROCKET=put(at, np.stack([V(*x), V(*y), V(*z)], 1)) @ put(-V(*FEET['ROCKET']))); return b
    return make
KINDS = dict(cine_biak01=alone('cine_biak01', ['PLANE01']), cine_biak02=alone('cine_biak02', ['PLANE01']), cine_biak03=alone('cine_biak03'), cbbaikrock_c=unfinished(of('cbbaikrock_c')), cbbiorock_c=unfinished(of('cbbiorock_c'), True), cbbaikrock_a1=pad(['cbbaikrock_a1'], opened=True), cine_biak=pad(['cine_biak']), cbbiorock_a1=pad(['cbbiorock_a1'], True))
