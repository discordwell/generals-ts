# China's airfield: a long low hall with three bays under a hollow roof of boards, on its flat top a house for the fans, a tank and a black sign with six golden signs; before it two runways of worn plates and between them a red star with wings; on its left a smaller hangar with a roof of boards and sheet, a place for helicopters, fuel tanks, and behind both the tower of brick with two hanging cloths.
# Its ground is painted by airfield_china_plate.py. The three gates are models of their own (airfield_china_gate.py). Jets roll and stand on all of it: plates lie exactly as high as the game's.
from buildings.airfield_china_plate import *

kinds = lambda name: {s: [f'{name}{k}{n}' for n in (('', '_s', '_n', '_ns') if not k else ('', 's', 'n', 'ns'))] for s, k in (('whole', ''), ('damaged', '_d'), ('ruin', '_e'))}
REPLACES = kinds('nbairfield')
BAYS, PILLARS = (8.9, -20.1, -48.6), (23.2, -5.6, -34.6, -62.55)          # of the hall, along Y
TOWER = (-57.8, 60.4)
BACK = [(-39.1, 24.9), (-66.5, 24.9), (-79.4, 9), (-79.4, -47), (-66.5, -63.8), (-39.1, -63.8)]                  # the walls of the hall, open in front
LOW, HIGH = [(-68.6, -70.8), (-34.2, -70.8), (-34.2, 32.8), (-68.6, 32.8), (-85.2, 11.5), (-85.2, -49.2)], [(-61.7, -51.5), (-39.6, -51.5), (-39.6, 13.7), (-61.7, 13.7), (-70.3, 3.3), (-70.3, -41.1)]

# ---------------------------------------------------------------- what it has suffered
# sag, lean: f(x, y), how far the roof of the hall and that of the small hangar have come down; holes, small: (x, y, radius) in them; walls, side: where walls are broken down, (x, y, radius, height). Jets still roll out below, so nothing hangs into a gate.
WOUNDS = {
    'whole': {},
    'damaged': dict(sag=lambda x, y: dent(x, y, -38, -66, 11, 10, 2.6) + dent(x, y, -64, 25, 10, 9, 2.4) + dent(x, y, -80, -26, 9, 12, 1.8), holes=[(-61, 25.5, 6.6), (-40, -64, 6.6), (-79, -27, 5.6)], walls=[(-50, -63.4, 5.5, 11)], lean=lambda x, y: dent(x, y, -5, 51, 9, 9, 2.2), small=[(-4, 50, 6), (-25.5, 66, 4)], side=[(2.6, 52, 4.4, 4.6)]),
    'ruin': dict(sag=lambda x, y: dent(x, y, -37, -67, 14, 13, 5.2) + dent(x, y, -62, 25, 14, 12, 6) + dent(x, y, -80, -30, 12, 18, 5) + dent(x, y, -57, -22, 11, 15, 5.5), holes=[(-61, 25, 10.5), (-42, -64, 10), (-79, -36, 8.5), (-80, -8, 5.5), (-36, 9, 5), (-35, -28, 3.6)], breaks=[(-35, -62, 4.6), (-79, -37, 4.6)], deck=[(-54, -25, (8.5, 10)), (-45, 7, (3.6, 3))], walls=[(-49, -63.4, 9, 6.5), (-78.8, -34, 9, 8), (-60, 24.5, 7, 9)],
                 lean=lambda x, y: dent(x, y, -3, 52, 12, 13, 6) + dent(x, y, -26, 66, 9, 9, 3.4), small=[(-2, 53, 9), (-24.5, 65, 7), (-24, 41, 4)], side=[(2.6, 51, 7.5, 2.6), (-29.6, 66, 6, 4)])}
# Where it has burnt: (x, y, z, radius)
BURNT = {'whole': [],
         'damaged': [(-61, 23, 21, 19), (-41, -62, 19, 16), (-77, -26, 20, 15), (-58.8, -20, 27, 13), (-50, -66, 7, 13), (-7, 51, 15, 16), (-25, 66, 15, 12), (4, 53, 4, 10), (-54, 58, 40, 13), (-62, 52, 20, 10), (-41, -20, 26, 10), (-46, 8, 24, 10), (-57, 30, 3, 13), (-36, 20, 20, 9)],
         'ruin': [(-61, 23, 17, 28), (-43, -62, 16, 22), (-77, -36, 17, 19), (-79, -10, 19, 17), (-56, -23, 20, 22), (-38, 6, 20, 14), (-38, -32, 20, 13), (-50, -66, 5, 19), (-5, 52, 11, 23), (-24, 64, 14, 19), (-20, 40, 15, 12), (4, 52, 3, 14), (-57, 60, 24, 17), (-40, 62, 10, 19), (-57, 50, 3, 17), (-60, 30, 4, 17), (7, 66, 3, 12)]}

# ---------------------------------------------------------------- the ground
def ground(b):
    [b.slab(q, PLATE, 3, apron, fine=.75) for q in (area_(-40.5, 21.4, -69.8, -66.1), area_(-40.5, 21.4, 26.2, 29), [(-82.3, -69.8), (-40.5, -69.8), (-40.5, -62.5), (-66, -62.5), (-78, -47), (-82.3, -47)], area_(-82.3, -77.5, -47, 8.5), [(-82.3, 8.5), (-78, 8.5), (-66, 23.5), (-40.5, 23.5), (-40.5, 29), (-82.3, 29)])]; b.slab(area_(-40.4, 21.4, -31.7, -8.2), PLATE, 3, middle, fine=1.3)
    for y in LANES: b.slab(area_(-40.6, 82.5, y - HALF, y + HALF), RUNWAY, 3, apron, fine=1.3)
    b.floor([(-40.6, -62.5), (-40.6, 23.5), (-66, 23.5), (-78, 8), (-78, -46), (-66, -62.5)], PLATE + .05, hangarfloor, fine=.5)
    b.slab(area_(-34.6, 6.6, 28.7, 76.6), FLOOR, 3, smallground, fine=.8); b.floor(area_(-26, -1, 38, 70), FLOOR + .06, hangarfloor, fine=.5)
    b.slab(area_(PAD[0] - 31.4, PAD[0] + 31.4, PAD[1] - 25.3, PAD[1] + 25.3), HELI, 3, helipad); b.round([(HELI - .2, 13.6), (DISC - .1, 13.6), (DISC, 13.3), (DISC, 0)], put((*PAD, 0), UP), disc, 24, w=0)
    # Low walls along the runways, their pieces all alike, with piers between them
    long, piece = 12.3, lambda top: [(.85, -1), (.6, top), (-.6, top), (-.85, -1)]; left = [(8.65 + long * i, 25.3) for i in range(6)]; right = [(82.45 - long * (i + 1), -65.5) for i in range(9)]; short = put((-37, -65.5, 0)) @ np.diag([(82.45 - 9 * long + 37) / long, 1, 1, 1])
    gone = {'whole': (), 'damaged': (3, 10), 'ruin': (1, 3, 4, 8, 10, 12)}[b.state]; all_ = left + right; thrown = [put((x + 2, y + (1.7 if y > 0 else -1.6), .9), turned(('x', 70 * (-1) ** i), ('z', 6 * (-1) ** i))) for i, (x, y) in enumerate(all_) if i in gone[1:]]; left, right = ([q for i, q in enumerate(all_) if i not in gone and q in side] for side in (left, right))
    b.share(solid([[(x, y, z) for y, z in piece(3.9)] for x in (0, long)], .2), coping, [put((*q, 0)) for q in left + right] + [short] + thrown); b.share(solid([[(u, v, z) for u, v in area_(-.95, .95, -.95, .95)] for z in (-1, 4.2)], 0), coping, [put((x, y, 0)) for x, y in left[1:] + right[:-1]] + [put((x, y, 0)) for x, y in ((9.4, 25.3), (81.6, 25.3), (81.6, -65.5), (-36.2, -65.5))])
    lamp = lambda c: (c.lay(c.all, IRON), c.lay(1. * (c.a > .3), rgb(214, 48, 34)), c.__dict__.update(glow=c.glow + V(1, .14, .08) * (c.a > .3)[:, None], lies=c.lies - 1))
    b.round([(-.6, .9), (.25, .9), (.35, .65), (.8, .5), (1, 0)], [put((9, y, 3.9), UP) for y in (25.3, -65.5)] + [put((x, y, HELI), UP) for x, y in ((46.8, 78.1), (69.9, 55), (46.6, 31.8), (23.7, 54.9))], lamp, 6, w=0, fine=1.3)


# ---------------------------------------------------------------- the hall
def wall(c): rubble(rgb(176, 148, 106), (3.1, 1.9))(c); streaks(c, 18, .3, long=5)
def plastered(c): heavy(WALL_ * .8, (9, 6), 38, 5, .5)(c)
def brick(c): bricks(rgb(196, 166, 126), (2.6, 1.3))(c); blotch(c, 1.1, .82, .14, 6); streaks(c, 28 if c.z.max() > 22 else 17, .35, long=8)
def inside_(c): heavy(WALL_ * .36, (11, 7.6), None, 5)(c); c.lay((c.z < 7) * .7, rgb(84, 92, 66)); c.glow = c.glow + LAMP * (.3 * step(1, 14, c.z) * (STATE[0] == 'whole'))[:, None]; c.col = c.col * (1 if STATE[0] == 'whole' else .45)
def strip(c): army(c); c.col = c.col * 1.12
def away(c, *lines):
    """How far each point is from the nearest of these lines, from above"""
    q = c.P[:, :2]; out = np.full(len(q), 99.)
    for a, e in lines: a, e = V(*a), V(*e); t = np.clip((q - a) @ (e - a) / ((e - a) @ (e - a)), 0, 1); out = np.minimum(out, np.linalg.norm(q - a - t[:, None] * (e - a), axis=1))
    return out
def deck(c):
    """The flat top: dark, with drifts along its rim, the house of the fans and the sign, and a thin veil between them"""
    heavy(rgb(53, 52, 50), (6.6, 6.6), None, 5)(c); blotch(c, 1.1, .8, .12, 8, .8); box_ = area_(-65.6, -54, -38.3, -11); walls_ = [*zip(HIGH, HIGH[1:] + HIGH[:1]), *zip(box_, box_[1:] + box_[:1]), ((-41.4, -45.9), (-41.4, 7.8))]; strewn(c, np.maximum(.16 + .28 * step(.44, .68, cloud(c.P, .1, 5, 2)), .92 * heaped(c, away(c, *walls_) - .4, 5.5, 37))); c.bare = np.maximum(c.bare, .25)
def sheet_(base=rgb(164, 164, 158), rust=.2): return steel(base, rust)
def board(c):
    """The sign on the roof: a black board with six golden signs in one beat, each by itself. No writing: a star in a ring, three chevrons, a rhomb, and the same the other way round."""
    u, v = c.y + 19.05, c.z - 26.4; on = 1. * (np.abs(c.LN[:, 0]) > .7); c.lay(c.all, rgb(25, 23, 22), .9); blotch(c, 1.3, .8, .2, 4); c.lay(.8 * on * step(.5, .35, np.minimum(26.85 - np.abs(u), 2.75 - np.abs(v))), rgb(86, 64, 32)); gold = rgb(232, 184, 76)
    for k in range(6):
        x = (u + 22.4 - 8.96 * k) * (1 if k < 3 else -1); q, kind = np.hypot(x, v), min(k, 5 - k); near_ = np.abs(x) < 4.2
        if kind == 0: mark = np.maximum(band(1.86, 2.46, q, .1), step(.1, -.1, star(x, v, 1.7)))
        elif kind == 1: w = (x + 3.1 + np.abs(v) * .8) % 2.1; mark = band(.0, 1.3, w, .1) * (np.abs(x + .15 + np.abs(v) * .8) < 3.1) * step(2.35, 2.2, np.abs(v))
        else: d = np.abs(x) / 1.35 + np.abs(v); mark = np.maximum(band(1.55, 2.45, d, .1), step(.95, .8, d))
        c.lay(.95 * on * near_ * mark, gold)
    c.lies = 0 * c.lies; c.bare = np.maximum(c.bare, {'whole': .55, 'damaged': .8, 'ruin': .85}[STATE[0]] * on)

def hall(b):
    w = WOUNDS[b.state]; bites = w.get('walls', ()); b.walls(BACK, (-2.5, 7), 2.2, closed=False, lean=.9, paint=wall, bites=[(x, y, r_ * .7, h - 5) for x, y, r_, h in bites if h < 9]); up = [(-39.1, 24), (-66.1, 24), (-78.4, 8.7), (-78.4, -46.7), (-66.1, -62.9), (-39.1, -62.9)]
    lights = [lamplit(i, t, 3.6, 10.5, 14, (3, 1), False) for i, at in ((0, (8, 19)), (2, (9, 20, 35, 46)), (4, (7, 18.5))) for t in at]; b.walls(up, (6.4, 19.6), 1.4, lights, bites, closed=False, paint=brick, inside=inside_, low=PLATE)
    b.walls([(-38.9, 24.3), (-66.3, 24.3), (-78.7, 8.8), (-78.7, -46.8), (-66.3, -63.2), (-38.9, -63.2)], (16.8, 18.4), .8, closed=False, paint=lacquer(), bites=[(x, y, r_ * 1.2, 12) for x, y, r_, h in bites])
    b.share(solid([[(u, v, z) for u, v in ((-1.3, 0), (1.3, 0), (1.3, 1 + w), (-1.3, 1 + w))] for z, w in ((-2, 1.9), (9, .7), (12.5, 0))], .25), heavy(rgb(168, 156, 128), None), [put((*p, 0), turned(('z', t))) for p, t in (((-44, -63), 180), ((-58, -63), 180), ((-78.6, -33), 90), ((-78.6, -19), 90), ((-78.6, -5), 90), ((-44, 24), 0), ((-58, 24), 0)) if all(math.dist(p, q[:2]) > q[2] * .9 for q in bites)])
    # In front: four pillars, a red beam above the gates
    def pillar(c): heavy(rgb(198, 190, 166), None, None, 6)(c); streaks(c, 18, .3); warning(c, 1. * (c.z < 3.6) * (np.abs(c.N[:, 2]) < .5)); c.lay(band(3.5, 4, c.z, .05), IRON)
    b.share(solid([[(u, v, z) for u, v in area_(-1.55, 1.55, -1.1, 1.1)] for z in (.4, 20)], .25), pillar, [put((-38.65, y, 0)) for y in PILLARS]); b.box((-38.4, -37.4), (PILLARS[-1], PILLARS[0]), (18.3, 19.6), lacquer())
    for y in BAYS: b.round([(-.5, .5), (0, .75), (.25, .75), (.4, 0)], [put((-37.3, y + s * 1.2, 18.9)) for s in (1,)], lambda c: (c.lay(c.all, IRON), c.lay(1. * (c.a > .2), rgb(240, 210, 120)), c.__dict__.update(glow=c.glow + LAMP * (c.a > .2)[:, None])), 8, w=0)
    o = Hipped(LOW, 20, HIGH, 23.4, 1.25, .55, w.get('sag')); roofed(b, o, [(0, -.8), (.1, .25), (-.95, .36), (-1.0, .1)], strip, [(.5, .05), (.45, .75), (-.5, .75), (-.5, -.6)], holes=w.get('holes', ()), paint=charred(3) if b.hurt else None); floor_ = [tuple(q) for q in np.array(HIGH) * .995]; b.floor(floor_, 23.1, deck, [ragged(x, y, r_, 4 + k, 13) for k, (x, y, r_) in enumerate(w.get('deck', ()))]); first = len(b.pieces) - 1; b.hurt and b.floor([tuple(q) for q in np.array(HIGH) * .99], 13.5, lambda c: (c.lay(c.all, DARK * .8), np.subtract(c.lies, 1, out=c.lies)), fine=.25); b.hurt and broken(b, first, lambda p: w['sag'](p[:, 0], p[:, 1]) * (p[:, 2] > 20), fine=11, rough=3)
to_ = lambda M, p: tuple((M @ (*p, 1))[:3])
moved = lambda at, to, *turns: put(to, turned(*turns)) @ put(-V(*at))         # `at` goes to `to`, and all is turned about that place
def ontop(b):
    """What stands on the flat top: the house of the fans, a tank in a frame, pipes, the sign with the wings"""
    w, k = WOUNDS[b.state], b.state; sag = w.get('sag', lambda x, y: 0 * x); low = lambda x, y: float(sag(np.array([x]), np.array([y]))[0]); x, y = (-65.6, -54), (-38.3, -11); grey = sheet_(rgb(118, 118, 112)); mid = (-59.8, -24.6, 23.4)
    b.on('body', lean={'whole': np.eye(4), 'damaged': moved(mid, (-59.6, -24.6, 22.6), ('x', -5), ('y', 6)), 'ruin': moved(mid, (-57.6, -25.5, 20.6), ('x', -9), ('y', 13), ('z', 7))}[k]); first = len(b.pieces); b.box((x[0] - .5, x[1] + .5), (y[0] - .5, y[1] + .5), (22.8, 24), heavy(rgb(150, 142, 122), None))
    def house(c):
        """A block of steel: cool and dark, its top darkest, all light on its front"""
        front, top = step(.5, .8, c.LN[:, 0]), step(.5, .8, c.LN[:, 2]); v = c.b + mid[1] - .05; sheet_(rgb(98, 102, 104), .25)(c); c.col = mix(c.col, c.col * .62, top); c.lay(.9 * front, rgb(196, 198, 192)); joints(c, (5.45, v, y[0]), dark=.34, wide=.16); c.lay(front * band(-1.2, .9, c.c, .08) * step(.5, .3, np.abs((v - y[0]) % 5.45 - 2.72) - 1.9) * (.5 + .45 * ridges(c.c, .56)), DARK)
        streaks(c, 28, .3, rgb(96, 74, 56), 3); strewn(c, .26 + .6 * top * step(3.2, .4, c.a + 5.8 + 2.4 * (cloud(c.P, .3, 5, 2) - .5))); near = b.hurt * step(-34, -24, c.y + 7 * (cloud(c.P, .25, 8, 3) - .5)) if k != 'ruin' else step(-42, -30, c.y + 9 * (cloud(c.P, .25, 8, 3) - .5)); c.lay(.86 * near * (.5 + .5 * step(.3, .6, cloud(c.P * V(1, 1, .4), .5, 9, 3))), SOOT); c.bare = np.maximum(c.bare, .9 * front * b.hurt * (1 - near)); c.lies -= near
    def grille(c): c.lay(c.all, rgb(44, 47, 49), .8); c.col = c.col * (.8 + .5 * (c.LN[:, 0] > .3))[:, None]; c.lies -= .9
    b.box(x, y, (23.4, 28.1), house, w=.12); steel_ = steel(rgb(104, 106, 102)); torn_ = {'whole': (), 'damaged': [(*to_(b.lean, (-58.8, -18.5, 28.2)), 3.6)], 'ruin': [(*to_(b.lean, (-57, -17, 28)), 5), (*to_(b.lean, (-64, -35, 27.5)), 3.4)]}[k]
    u0, u1, v0, v1 = -64.5, -55.1, -37.2, -20.4; b.floor(area_(u0, u1, v0, v1), 28.14, grille, fine=.4); [b.box(*q, (28, 28.75), sheet_(rgb(84, 88, 90), .2), w=.1) for q in (((u0 - .1, u0 + .5), (v0, v1)), ((u1 - .5, u1 + .1), (v0, v1)), ((u0, u1), (v0 - .1, v0 + .5)), ((u0, u1), (v1 - .5, v1 + .1)), ((u0, u1), ((v0 + v1) / 2 - .25, (v0 + v1) / 2 + .25)))]
    slat = solid([[(q, v, z) for v, z in ((-.42, 0), (.3, .5), (.3, .62), (-.42, .12))] for q in (u0 + .4, u1 - .4)], 0); b.share(slat, grille, [put((0, v, 28.1)) for v in np.linspace(v0 + 1.1, v1 - .9, 15)], fine=.5)                # slats that lean: a dark grille with a fine beat from above
    torn_ and broken(b, first, None, torn_, rough=2.4)
    if not b.hurt: b.box((-62.6, -57), (-18, -13.2), (28, 28.9), lambda c: (sheet_(rgb(84, 88, 90), .25)(c), c.lay((c.N[:, 2] > .8) * band(.5, 4.3, c.y + 18, .1) * (.35 + .5 * ridges(c.y, .96)) * (np.abs(c.x + 59.8) < 2.2), DARK), np.subtract(c.lies, .5, out=c.lies)), w=.1)
    b.on('body', lean={'whole': np.eye(4), 'damaged': moved((-54.7, 3.8, 23), (-54.7, 3.8, 23 - low(-54.7, 3.8)), ('x', 8)), 'ruin': moved((-54.7, 3.8, 23), (-49.5, 2, 22.4 - low(-49.5, 2)), ('y', 74), ('z', 20))}[k]); green = steel(rgb(112, 124, 84), .3)
    b.round([(0, 0), (0, 2), (.3, 2.15), (2.9, 2.15), (3.3, 1.2), (3.3, 0)], put((-54.7, 3.8, 23.6), UP), green, 14, w=0); q = area_(-57.3, -52.1, 1.2, 6.4); bars(b, [((*p, 23), (*p, 27)) for p in q] + [((*p, 26.9), (*e, 26.9)) for p, e in zip(q, q[1:] + q[:1])] + [((*p, 23.4), (*e, 26.8)) for p, e in zip(q, q[1:] + q[:1])], .22, steel_, 4); b.on('body')
    path = [(-54, -14.2, 24.9), (-46.8, -14.2, 24.9), (-46.8, 3.8, 24.9), (-52.5, 3.8, 24.9)]; pipe_ = steel(rgb(140, 138, 130)); b.pipe(path, .6, pipe_) if not b.hurt else [snapped(b, [(u, v, h - low(u, v)) for u, v, h in q_], .6, pipe_) for q_ in ([(-52, -13, 25), (-46.8, -11, 24.6), (-46.8, -4, 24.6)], [(-46.5, -1, 24.2), (-44, 5, 24.1)])]
    b.box((-48.6, -45), (-9.6, -1.4), (23 - low(-46.8, -5), 24.3 - low(-46.8, -5)), steel(rgb(112, 118, 92), .3)); [b.round([(-.2, 1.7), (.7, 1.7), (.9, 1.3), (.9, 0)], put((u, v, 23.2 - low(u, v)), UP), lambda c: (c.lay(c.all, IRON * 1.1), c.lay(1. * (np.hypot(c.b, c.c) < 1.15), DARK)), 12, w=.08) for u, v in ((-46, 9.6), (-50.6, 9.6), (-46, -44.5))[:3 if k != 'ruin' else 1]]
    # The sign: hit, it stands askew across the roof as the original's, in one piece; in ruins it also leans back, and one end hangs over the eaves
    v0, v1 = -45.9, 7.8; askew = lambda y_, back, at: put(at, np.stack([V(*y_[1]), V(*y_[0]), np.cross(V(*y_[1]), V(*y_[0]))], 1) @ turned(('y', back))) @ put((40.6, 19.05, -26.4)); way = unit(V(-6.6, 53.2, 4.2)); ahead = unit(np.cross(way, (0, 0, 1.)))
    for M in [{'whole': np.eye(4), 'damaged': askew((way, ahead), -12, (-40.3, -19, 26.6)), 'ruin': askew((way, ahead), -30, (-40.1, -19.4, 25.8))}[k]]:
        b.on('body', lean=M); b.add(solid([[(-40.25, v, h) for v, h in ((v0, 23.7), (v1, 23.7), (v1, 29.1), (v0, 29.1))], [(-40.95, v, h) for v, h in ((v0, 23.7), (v1, 23.7), (v1, 29.1), (v0, 29.1))]], .12), own(board), fine=1.5); at = [v for v in np.linspace(-44, 6, 6) if v0 < v < v1]; bars(b, [((-41.1, v, 23), (-41.1, v, 28.8)) for v in at] + [((-41.1, v, 27.6), (-44, v, 23)) for v in at], .26, steel_, 4)
    b.on('body')


# ---------------------------------------------------------------- the small hangar, the tower, the tanks
def gable(c):
    """Dark boards in a red frame"""
    c.lay(c.all, rgb(92, 66, 46), .85); u = np.abs(c.a - X); joints(c, (1.9, c.a, X), dark=.4, wide=.2); c.lay(1. * (c.c < 13.7), RED); top = 17.1 - 4.1 * np.clip((u - 5) / 12.4, 0, 1); c.lay(1. * (c.c > top - 1), RED); c.lay(1. * (np.abs(u - 5) < .45), RED)
def tinny(c): waved(rgb(104, 104, 100), 1.9, rust=.45)(c); strewn(c, .1 + .7 * step(.44, .6, cloud(np.c_[c.t, c.s * .3, 0 * c.t], .25, 5, 3)))
def small(b):
    w, k = WOUNDS[b.state], b.state; lean, bites, ruin = w.get('lean', lambda x, y: 0 * x), w.get('side', ()), k == 'ruin'; low = lambda x, y: float(lean(np.array([x]), np.array([y]))[0]); sink = lambda p: lean(p[:, 0], p[:, 1]); far = lambda x, y, q=1.: all(math.dist((x, y), h[:2]) > h[2] * q for h in bites)
    path = [(2.6, 37.9), (2.6, 72.1), (X * 2 - 2.6, 72.1), (X * 2 - 2.6, 37.9)]; b.walls(path, (-2, 7.2), 3.3, closed=False, lean=.5, paint=wall, inside=inside_, bites=bites); cap = [(2.4, 37.6), (2.4, 72), (X * 2 - 2.4, 72), (X * 2 - 2.4, 37.6)]; b.walls(cap, (7, 7.7), 3.3, closed=False, paint=heavy(rgb(186, 172, 140), None), bites=[(x, y, r * 1.1, 2) for x, y, r, _ in bites])
    [post(b, X + s * 14.4, y, (7.6, 12.9 - low(X + s * 14.4, y)), .75, foot=False) for s in (1, -1) for y in (39.6, 47, 55, 63, 70.4) if far(X + s * 14.4, y)]; b.box((X - 13.5, X + 13.5), (70, 71), (7.4, 12.6 - 1.8 * b.hurt), lambda c: (c.lay(c.all, rgb(92, 66, 46)), joints(c, (2.4, c.x, 0), dark=.4, wide=.2)), fine=.6)
    for y in (36.6, 72.4): b.on('body', lean=moved((X, y, 12.4), (X, y, 12.4 - 1.5 * low(X, y)), ('y', {'whole': 0, 'damaged': 1, 'ruin': 4 if y < 50 else -3}[k]))); b.add(solid([[(X + u, v, z) for u, z in ((-15, 12.4), (15, 12.4), (15, 13.1), (5.4, 16.6), (-5.4, 16.6), (-15, 13.1))] for v in (y, y + .9)], .15), gable, fine=.9)
    b.on('body'); first = len(b.pieces); [b.box((X + s * 14.4 - .5, X + s * 14.4 + .5), (36.4, 73.2), (12, 12.9), lacquer()) for s in (1, -1)]; b.hurt and broken(b, first, sink, [(x, y, 12, r * .8) for x, y, r, _ in bites], 8, 3)
    o = Hipped([(X - 17.1, 35.9), (X + 17.1, 35.9), (X + 17.1, 73.9), (X - 17.1, 73.9)], 13, [(X - 4.8, 35.9), (X + 4.8, 35.9), (X + 4.8, 73.9), (X - 4.8, 73.9)], 17, 1.3, .7, w.get('lean')); roofed(b, o, [(0, -.8), (.1, .2), (-.7, .35), (-.7, 0)], EDGE_, None, .5, 7, (1, 3), holes=w.get('small', ()), paint=charred(7, OLDWOOD * 1.22) if b.hurt else None)
    b.hurt and b.add(sheet_up([[(u, v, 14.9 - float(lean(np.array([u]), np.array([v]))[0])) for v in np.linspace(37.4, 72, 7)] for u in (X - 6.4, X, X + 6.4)]), lambda c: (c.lay(c.all, DARK * .45), np.subtract(c.lies, 2, out=c.lies)), fine=.3);          # dark below the sheet: on a slope the ground stands higher than the floor
    first = len(b.pieces); b.box((X - 4.9, X + 4.9), (36.2, 73.6), (16.4, 17.7), lambda c: (steel(rgb(70, 62, 54))(c), np.subtract(c.lies, 1, out=c.lies)), w=.1, fine=.6); arched(b, (35.4, 74.4), [(X + 6.3 * t, 17.5 + .95 * math.cos(t * math.pi / 2)) for t in np.linspace(-1, 1, 7)], tinny, edge=steel(rgb(84, 82, 78)), deep=.55); b.hurt and broken(b, first, sink, [(x, y, 17 - low(x, y), r) for x, y, r in w['small']], 10, 3)
    b.on('body', lean={'whole': np.eye(4), 'damaged': moved((X - 4, 36.2, 19.9), (X - 4, 36.2, 19.3), ('y', -11)), 'ruin': moved((X, 36.2, 19.9), (-8, 30.5, .9), ('x', -74), ('z', 24))}[k]); banner(b, on_wall((X, 36.2, 19.9), (0, -1)), 8, 3.4, .25 * b.hurt); b.on('body')
    ruin or bars(b, [((X + s * 3, 36.6, 17.6), (X + s * 3, 36.6, 21.4)) for s in (1, -1)] + [((X + s * 3, 36.7, 21), (X + s * 3, 39.5, 18)) for s in (1, -1)], .22, IRON, 4)
def fuel(b):
    """Lying tanks: one where the hangar's side looks at the helicopters, two behind the hall"""
    k = b.state
    def skin(c): steel(rgb(120, 134, 84), .35)(c); c.lay(band(.44, .56, c.a / c.a.max(), .01), rgb(176, 48, 36)); streaks(c, 5, .35, rgb(70, 62, 48), 3)
    form = lambda long, r: [(0, 0), (.12, r * .55), (.5, r * .88), (1.1, r), (long - 1.1, r), (long - .5, r * .88), (long - .12, r * .55), (long, 0)]; stone = heavy(rgb(168, 160, 138), None)
    b.on('body', lean=np.eye(4) if k != 'ruin' else moved((6.6, 65.2, 3), (7.4, 64.6, 2.4), ('x', -11), ('z', 17))); first = len(b.pieces); b.round(form(8.1, 2.35), along((6.6, 61.2, 3), (6.6, 69.3, 3)), skin, 16, w=0); k == 'ruin' and broken(b, first, None, [(8.4, 63, 3.6, 2.2)], 7, 1.7); b.on('body')
    b.round(form(18.6, 2.05), [along((-62, y, 3), (-43.4, y, 3)) for y in (27.2, 31.2)], skin, 10, w=0); b.box((4.3, 8.9), (-.5, .5), (-.5, 1.7), stone, at=[put((0, y, 0)) for y in (63, 67.5)]); b.box((-.5, .5), (25.2, 33), (-.5, 1.8), stone, at=[put((x, 0, 0)) for x in (-58, -47.5)])
    if k != 'ruin': b.round([(0, .7), (.5, .7), (.5, 0)], put((6.6, 65.2, 5.2), UP), IRON, 8, w=.08); b.pipe([(6.6, 62.6, 5), (6.6, 62.6, 5.6), (3, 62.6, 5.6), (3, 62.6, 3)], .32, steel(rgb(150, 60, 44)))

def striped(c): on = np.floor(c.c / 4.2) % 2; c.lay(c.all, mix(rgb(186, 44, 34), rgb(214, 206, 190), on), .6)
def tower(b):
    """Hit, its room sits aslant and both masts hang over; in ruins only the shaft stands, and the room lies beside it against the small hangar"""
    x, y = TOWER; k, ruin = b.state, b.state == 'ruin'; stone, pale = wall, heavy(rgb(190, 176, 144), None); b.stack(five(x, y, 9.8), [(-2.5, 0), (8, .6)], stone); b.stack(five(x, y, 9.35), [(7.7, 0), (8.6, 0)], pale)
    if not ruin: b.stack(five(x, y, 8.95), [(8, 0), (27, .85)], brick); b.stack(five(x, y, 9.9), [(26.2, 1.5), (27.8, .1), (28.7, .1)], pale)
    else: b.walls(five(x, y, 8.95), (8, 27.6), 1.9, lean=.9, paint=brick, inside=heavy(CONCRETE_ * .3, None), bites=[(x + 7, y - 4, 8, 17.5), (x - 7, y + 4, 5, 23)]); b.floor(five(x, y, 7.2), 15, DARK); b.bent([(x + 4.3, y - 5.9, 17.2), (x + 6.4, y - 1.2, 18), (x + .6, y - 6, 19)], 4, 3)
    M = {'whole': np.eye(4), 'damaged': moved((x, y, 28.6), (x + .9, y - .5, 28.3), ('y', 9), ('x', 4)), 'ruin': moved((x, y, 28.6), (-46.6, 62.2, 7.4), ('z', 20), ('y', 66), ('z', 6))}[k]; b.on('body', lean=M)
    wide = 2 * 9.75 * math.sin(math.pi / 5); cab = own(plastered); first = len(b.pieces); b.walls(five(x, y, 9.75), (28.6, 38.9), 1, [lamplit(i, wide / 2, 7.2, 32.2, 35.6, (3, 1), False) for i in range(5)], paint=cab, inside=DARK, trim=rgb(150, 128, 96)); ruin and b.stack(five(x, y, 9.7), [(28.4, 0), (28.8, 0)], DARK * 2)
    b.walls(five(x, y, 9.95), (30, 31), .4, paint=lacquer()); b.walls(five(x, y, 9.95), (37.5, 38.9), .5, paint=lacquer()); bars(b, [((*p, 28.6), (*p, 38.8)) for p in five(x, y, 9.9)], .5, lacquer(), 7)
    o = Hipped(five(x, y, 14.3), 39, five(x, y, 1.3), 42.9, 1.3, .6, {'whole': None, 'damaged': lambda u, v: dent(u, v, x + 1, y - 7, 6, 6, 1.6), 'ruin': lambda u, v: dent(u, v, x + 7, y - 7, 9, 9, 3)}[k]); roofed(b, o, [(0, -.65), (.1, .25), (-.85, .36), (-.9, .1)], strip, None, .45, 5, rows=5, paint=charred(5) if b.hurt else None, holes={'whole': (), 'damaged': [(x + 2, y - 7, 3.8)], 'ruin': [(x + 6, y - 7, 5), (x - 8, y + 2, 3.6)]}[k]); b.round([(-.6, 1.6), (.4, 1.5), (.8, .9), (.8, 0)], put((x, y, 42.7), UP), GOLD * .7, 10, w=.1); b.on('body')
    for (u, v), z, r, tip in (((-59.1, 59.3), 72.4, .55, (-49.1, 59.4, 69.2)), ((-55.5, 59.3), 57.9, .45, (-49, 59.4, 54.3))):
        a = V(*to_(M, (u, v, 41.5))); e = V(u, v, z) if k == 'whole' else V(*tip) if k == 'damaged' else V(*to_(M, (u + .5, v - 1, 41 + (z - 41) * .45))); m = (a + e) / 2 + (0, 0, 2.2 * b.hurt); F = along(a, e); long = math.dist(a, e); local = lambda p: tuple((np.linalg.inv(F) @ (*p, 1))[:3]); b.add(soft(men.pipe([(0, 0, 0), local(m), (long, 0, 0)], [r, r * .8, r * .55], 6, up=(.01, .02, 1), close=(True, True)), True), lambda c: (c.__dict__.update(c=c.a), striped(c)), F, fine=.8)
    if ruin: b.tube([(-28, 44, 15.5), (-24, 58, 16.4), (-20.5, 70, 15.2)], [.5, .42, .3], rgb(150, 60, 48), 6, fine=.8)
def cloths(b):
    """Two long cloths on a bar before the tower: green, China's sign on them; the game's bones wave them. In ruins one of them is left, torn off below"""
    k, ruin = b.state, b.state == 'ruin'; dark = steel(rgb(86, 84, 78)); b.tube([(-57.7, 45.1, -1), (-57.7, 45.1, 14), (-57.7, 45.1, 27.8)], [.62, .55, .45], dark, 7); b.tube([(-66.9, 45.1, 26.8), (-48.5, 45.1, 26.8)] if not ruin else [(-60.5, 45.2, 24.4), (-57.7, 45.1, 26.7), (-48.5, 45.1, 26.8)], .45, dark, 6); b.rods([((-57.7, 45.1, 23.5), (-57.7 + s * 4.6, 45.1, 26.7)) for s in ((1, -1) if not ruin else (1,))], .22, dark)
    b.round([(-.5, 0), (-.3, .7), (.4, .7), (.8, 0)], [put((u, 45.1, v), UP) for u, v in ((-57.7, 28.2), (-66.9, 26.8), (-48.5, 26.8)) if u > -60 or not ruin], GOLD * .8, 8, w=0); end = 16.2 if not ruin else 10.6
    def cloth(c): c.lay(c.all, rgb(60, 74, 42), .9); d = np.minimum(3.8 - np.abs(c.t), np.minimum(c.s, end - c.s + 3 * ruin)); c.lay(band(.35, .9, d, .06), GOLD * .9); wheel(c, c.t, 7.6 - c.s, 3.3, ring=rgb(240, 196, 48), middle=rgb(20, 19, 18), sign=rgb(250, 212, 70), n=16); b.hurt and c.lay(.9 * step(end - 5, end - 1, c.s + 5 * (cloud(c.P, .3, 4, 2) - .5)), SOOT); c.lies -= 1
    AT = 45.21 if k != 'damaged' else 45.26; one, two = {'BANNERB01': (-53, AT, 26.42), 'BANNERB02': (-53, 44.3, 21.1), 'BANNERB03': (-53, 42.4, 16.1), None: (-53, 40.6, 11)}, {'BANNERB04': (-62.72, AT, 26.42), 'BANNERB05': (-62.7, 44.9, 21), 'BANNERB06': (-62.7, 44.8, 15.7), None: (-62.7, 45.8, 10.4)}
    if k == 'whole': hanging(b, one, 7.6, (1, 0), cloth); hanging(b, two, 7.6, (1, 0), cloth)
    elif k == 'damaged': [hanging(b, {n: p for n, p in q.items() if n in (None, first)}, 7.6, (1, 0), cloth) for q, first in ((one, 'BANNERB01'), (two, 'BANNERB04'))]         # by night the lower bones of this one lie elsewhere, so both hang on the upper ones
    else: hanging(b, {'BANNERB01': (-53, 45.2, 26.4), 'BANNERB02': (-53, 44.3, 21.1), None: (-53, 42.6, 16)}, 7.6, (1, 0), cloth)
def litter(b):
    """What has come down: inside the hall behind the jets, along its walls, round the foot of the tower. Nothing where jets roll."""
    ruin = b.state == 'ruin'; brick_, grey, wood = plaster(rgb(140, 106, 78)), plaster(rgb(132, 122, 102)), planks(rgb(86, 62, 44))
    heaps = [((-50, -67.5, .6), (7, 2.6), 1.8, 9, brick_), ((-72, 20, .6), (4, 5), 1.6, 7, brick_), ((5, 52, .1), (1.8, 5), 1.5, 7, grey)] + ([((-50, -68, .6), (11, 3.4), 2.8, 12, brick_), ((-80.5, -34, .6), (2.6, 9), 2.6, 10, brick_), ((-60, 27.5, .6), (8, 3), 2.4, 9, grey), ((-70, -24, .8), (5, 9), 3, 12, grey), ((4.6, 51, .1), (2.6, 7), 2.4, 11, grey), ((-49, 54, -.2), (5, 4), 2.4, 12, brick_), ((-66, 58, -.2), (3, 6), 1.8, 7, brick_), ((-33, 66, 0), (2.4, 6), 2, 8, grey)] if ruin else [((-51, 53, -.2), (3.4, 2.4), .9, 6, brick_)])
    for i, (at, r, high, n, skin) in enumerate(heaps): b.heap(at, r, high, rgb(104, 92, 74), seed=i + 3, n=10, fine=.7); debris(b, at, r, n, (1.2, 3), skin, i + 9, high)
    g = np.random.default_rng(6); spots = [(-46, -67.5), (-56, -68), (-75, 22), (7.5, 50), (8, 55)] + [(-38, -68.3), (-82, -28), (-82, -40), (8, 45), (-45, 50), (-41, 48), (-37, 45), (-62, 29), (-54, 67.5)] * ruin; bars(b, [((u, v, .9), (u + g.uniform(-3, 3), v + g.uniform(-1.4, 1.4), g.uniform(1, 2.4))) for u, v in spots], .34, wood, 4)

def make(state='whole'):
    STATE[0] = state; b = Building(plastered, state, [], pages=2); b.quality = (82, 74) if state == 'whole' else (78, 70); b.soot = BURNT[state]; ruin = state == 'ruin'; b.look |= {'whole': dict(bright=.95), 'damaged': dict(bright=.92, dusty=.45), 'ruin': dict(bright=.88, dusty=.5)}[state]
    ground(b); b.hurt and shattered(b, lambda x, y: RUNWAY); hall(b); ontop(b); small(b); fuel(b); tower(b); cloths(b); b.hurt and (litter(b), melted(b, .9, {'damaged': .62, 'ruin': .6}[state])); laid(b); less = {'whole': 0, 'damaged': 2, 'ruin': 5}[state]
    b.casts([(-65, -62), (-39.5, -62), (-39.5, 23.5), (-65, 23.5), (-77, 8), (-77, -46)], (-1, 19 - less)); b.casts([(-68, -69), (-36, -69), (-36, 31), (-68, 31), (-83.5, 11), (-83.5, -48.5)], (19.3 - less, 20 - less)); b.casts(area_(-65, -54.6, -37.6, -11.6), (12, 27 - less)); ruin or b.casts(area_(-40.8, -40.4, -45.5, 7.4), (21, 29 - .6 * less))
    b.casts(area_(X - 15, X + 15, 38.5, 71.5), (-1, 7 - .4 * less)); b.casts([(X - 16.4, 36.4), (X + 16.4, 36.4), (X + 16.4, 73.4), (X - 16.4, 73.4)], (12 - .8 * less, 13.2 - .8 * less)); b.casts(area_(X - 5, X + 5, 36.4, 73.4), (12 - .8 * less, 17.4 - .8 * less)); b.casts(five(*TOWER, 7.8), (-1, 28 - 2 * less))
    if ruin: b.casts(area_(-45, -34, 52, 70), (-1, 10))
    else: b.casts(five(*TOWER, 9.2), (28 - less, 38.6)); b.casts(five(TOWER[0] + less, TOWER[1], 13), (38.6, 39.3))
    return b
