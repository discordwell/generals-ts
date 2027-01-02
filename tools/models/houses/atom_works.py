# The nuclear power station of the maps, in five pieces that stand side by side: cbnukea offices, a mast, tanks and thick ribbed ducts; cbnukeb and cbnuked two cooling towers each, on flat blocks, with a bridge of steel between them; cbnukec the office block with the mast; cbnukee two round halls.
# The game has one hurt model of each, which stands for hit, nearly lost and lost: so ours is torn in earnest. The red lamps of masts and towers stay the game's: the rims and the masts of ours reach to where they sit, also where they lean.
from houses.rockets_parts import *
from buildings.china_parts import pitted, wound

GREYWALL, MAUVE, FELT_, OCHRE_, GREENGLASS = rgb(154, 156, 147), rgb(138, 119, 112), rgb(82, 69, 56), rgb(164, 142, 100), (rgb(42, 92, 78), rgb(62, 122, 106), rgb(50, 104, 104), rgb(36, 74, 62))

# ---------------------------------------------------------------- the offices
def wall_paint(rows, top, seed=3):
    """Grey plates with a pale ledge below each row of windows, darker below, water that has run down"""
    plates = cast_wall(GREYWALL, 99, 11.5, top, seed, 1.2, .6)
    def paint(c):
        plates(c); z = c.z
        for lo, hi in rows: c.col = c.col * (1 + .30 * band(lo - 1., lo - .2, z, .1) - .34 * band(lo - 1.5, lo - 1., z, .1) - .16 * band(hi + .1, hi + .7, z, .1))[:, None]
        low = rows[0][0] - 1.6; c.col = c.col * (1 - .3 * step(low + .1, low - .1, z) + .34 * band(low - .5, low, z, .1))[:, None]
    return paint
def brown_roof(seed=5, along='x'):
    """Brown felt: its strips, old puddles, black where it meets the edge"""
    return patchy(felt(FELT_, seed, 9.5, along, .5, worn=.35), .58, seed + 20, rim_=2.4)
def ledge_(top, seed, gain=1.12, stain=.35):
    """The mauve edge of such a roof, with snow only here and there on it, or it would be a white frame"""
    return patchy(cast_wall(MAUVE, 99, 9, top, seed, gain, stain), .44, seed + 40, .07)
def office(b, q, top, rows, bays, over=2., deep=3.8, bites=(), holes=(), seed=0, glass_=GREENGLASS, low=True, along='x', share=.76, rim_=4., cellar=True):
    """A block with rows of green windows, a thick ledge round its roof. q: its walls, x from, to, y from, to; top: of the ledge. rows: (from, to) of each row of windows; bays: how many on a side along x and along y"""
    plan = rect(*q); wall = wall_paint(rows, top - deep, seed + 3); b.bites = list(bites); openings = []
    for s in range(4):
        n = bays[s % 2]; openings += storeys(b, plan, s, n, rows, share, lit=0, seed=seed, cols=3, rows=1, post=.55, stone=rgb(52, 62, 58), tones=glass_, deep=.55, margin=1.6)
        if cellar and rows[0][0] > 5: openings += [opening(s, at, 3.4 if (i + s + seed) % 3 else 5.6, 1.9 if (i + s + seed) % 3 else 1.2, rows[0][0] - 2.4, 0, .6, lights(3.4 if (i + s + seed) % 3 else 5.6, rows[0][0] - 4.3 if (i + s + seed) % 3 else rows[0][0] - 3.6, 2, 1, post=.5, stone=rgb(84, 80, 78), glass_=rgb(52, 54, 60))) for i, at in enumerate(spread(side_of(plan, s), max(2, int(side_of(plan, s) / 7.2)), 2)) if (i * 5 + s * 3 + seed) % 7 < (4 if not b.hurt else 2)]
    house(b, plan, (-2, top - deep + .4), 1.2, openings, bites, wall, masonry(GREYWALL * .55, 3, 6)); coping = ledge_(top, seed + 9); out = EDGE_(q, over)
    b.roof(out, top - 1.5, rim_, 1.5, deep - 1.5, bites, holes, brown_roof(seed + 5, along), coping); b.casts(EDGE_(q, over - .5), (top - deep, top - .6)); b.casts(EDGE_(q, -.1), (-1, top - deep + .2))
    if bites or holes: inside_of(b, plan, [r[0] - 1.6 for r in rows[1:]][::2] if bites else (top - deep - 6,), bites)
def hatches(b, x, y, z, turn=0):
    """What lies on such a roof: a pair of hatches, a grating over a shaft, a few hoods"""
    M = put((x, y, z), about('z', turn)); skin = sheet_metal(rgb(116, 104, 92), .5); b.share(solid([rect_(-2.2, 2.2, -1.5, 1.5, h) for h in (-.3, 1.3)], .2), skin, [M @ put((k, 0, 0)) for k in (-3, 3)])
rect_ = lambda x0, x1, y0, y1, z: [(x, y, z) for x, y in rect(x0, x1, y0, y1)]
def shaft_grating(b, x, y, z, wide, long):
    def skin(c): c.lay(c.all, rgb(52, 46, 42)); up = c.LN[:, 2] > .5; c.lay(up * (ridges(c.a, 1.5) > .62) * (c.edge > .3), rgb(112, 98, 84)); c.lay(step(.5, .35, c.edge) * up, rgb(120, 106, 92)); c.lies -= .4
    b.box((x - wide / 2, x + wide / 2), (y - long / 2, y + long / 2), (z - .3, z + .7), skin, w=.15)
def scoop(b, x, y, z, size=(9.4, 11, 9.6), turn=0):
    """A sloping hood of rusty sheet over a shaft, its high side open with slats in a light frame: two bright squares by which one knows this roof"""
    w, d, h = V(*size) / (2, 1, 1); M = put((x, y, z), about('z', turn)); P = [[(-w, 0, -.2), (w, 0, -.2), (w, 0, h), (-w, 0, h)], [(-w, -d, -.2), (w, -d, -.2), (w, -d, .5), (-w, -d, .5)]]
    def skin(c):
        slope = c.LN[:, 2] > .4; i, j = np.floor(c.a / 4.7), np.floor(c.b / 5.5); c.lay(c.all, rgb(152, 146, 136), .6); c.col = c.col * (1 + .24 * (chances(3, i, j) - .5))[:, None]; c.lay(.45 * step(.50, .68, cloud(c.P, .22, 5, 3)), rgb(132, 96, 70)); joints(c, (4.7, c.a, 0), (5.5, c.b, 0), dark=.35, wide=.2)
        front = c.LN[:, 1] > .6; e = np.minimum(w - np.abs(c.a), np.minimum(h - c.c, c.c)); c.lay(front, rgb(226, 226, 216), .6); c.lay(front * step(1.15, 1.3, e), DARK); c.lay(front * step(1.15, 1.3, e) * step(.5, .62, ridges(c.c, 1.75)), rgb(146, 146, 140)); c.lies -= front
    b.add(solid(P, .2), skin, M); b.cast.append([type(s)(move(M, s.at), s.normal @ M[:3, :3].T, s.flat, s.tri) for s in solid(P, 0)])

# ---------------------------------------------------------------- mast, tanks, ducts
def mast_(b, x, y, z, base=17.6, top=112.8, M=None):
    """The radio mast: four legs that draw nearer to each other, crossed bars from a third of its height on, a small platform above, two lamps (the game's) on arms"""
    b.painter = lambda p: p if callable(p) else (lambda c: c.lay(c.all, p))          # all its bars have one picture, so a fire near its foot would blacken it to the top
    b.on('body', lean=M); q = lambda h: [(x + sx * r, y + sy * r, h) for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1)) for r in [base / 2 + (1.7 - base / 2) * (h - z) / (top - 15.5 - z)]]; steel_ = pale_steel(rgb(172, 177, 179), .16); dark = pale_steel(rgb(138, 143, 145), .22); h0 = z + (top - z) * .19
    bars(b, list(zip(q(z - .5), q(top - 15.5))), 1.05, steel_); truss(b, q(h0), q(top - 15.5), 5, 0, .55, dark, cross=(0, 1, 2, 3), chord_=False); bars(b, [(q(h0)[i], q(h0)[(i + 1) % 4]) for i in range(4)], .9, steel_)
    b.box((x - 2.3, x + 2.3), (y - 2.3, y + 2.3), (top - 15.9, top - 15.1), sheet_metal(rgb(150, 152, 152), .2), w=.12); b.tube([(x + .8, y + .8, top - 15.2), (x + .8, y + .8, top - 9)], [.26, .14], dark, 5); [b.box((x + s * 1.4 - .3, x + s * 2.9 + .3), (y - .3, y + .3), (top - 20.2, top - 19.6), dark, w=.08) for s in (1, -1)]
    b.box((x - base / 2 - .8, x + base / 2 + .8), (y - base / 2 - .8, y + base / 2 + .8), (z - .6, z + .4), cast_wall(MAUVE * .9, 99, 9), w=.25) if M is None else None; L = b.lean; b.on('body'); b.cast.append(there_(L, solid([q(z + 1), q(top - 16)], 0))); del b.painter
def there_(M, body): return [Sheet(move(M, h.at), h.normal @ M[:3, :3].T, h.flat, h.tri) for h in body]
def drum(b, x, y, r, high, z=.5, cone=3., hurt=0, red=(.53, .8), turn=0, M=None, cols=24, lid=rgb(196, 202, 204)):
    """A white tank with a worn red band, rust that runs down its seams, a flat lid with a round hatch that sits off the middle. hurt: by how much it is crumpled"""
    b.on('body', lean=M); at = put((x, y, z), about('z', turn)) @ put((0, 0, 0), UP); base = plates(rgb(206, 201, 192), high / 5, high, .42, int(x) % 7 + 3)
    def side(c): base(c); u = c.s / high; n = cloud(np.c_[np.cos(c.t / r) * 2.6, np.sin(c.t / r) * 2.6, c.s * .16], 1., 5, 3); c.lay(band(red[0], red[1], u, .006) * (.3 + .55 * step(.3, .62, n)) * upright(c), rgb(168, 90, 84)); c.lay(.62 * step(.20, .0, u + .30 * (cloud(np.c_[np.cos(c.t / r) * 7, np.sin(c.t / r) * 7, c.s * .05], 1., 9, 2) - .5)) * upright(c), rgb(108, 72, 48))
    def top(c): lid_paint(lid * 1.25, r, .18, 5, 12)(c); q = np.hypot(c.b, c.c); c.col = c.col * (1 - .28 * band(r * .74, r * .82, q, .2) - .18 * band(r * .9, r, q, .2))[:, None]
    a = lathe([(-2, r)] + [(high * t, r) for t in (.25, .5, .75)] * bool(hurt) + [(high - 1, r), (high - 1, r + .45), (high, r + .45), (high, r - .5)], cols, .2); e = lathe([(high - .2, r - .4), (high + cone * .45, r * .55), (high + cone, .5), (high + cone, 0)], cols, 0)
    if hurt: 
        for sh in a + e: t = np.arctan2(sh.at[:, 2], sh.at[:, 1]); h = np.clip(sh.at[:, 0] / high, 0, 1); q = np.hypot(sh.at[:, 1], sh.at[:, 2]) / r; near = np.cos(t - 2.2); w = np.clip(near, 0, 1) ** 1.5 * np.sin(np.pi * np.clip(h * .62 + .05, 0, 1)) + .18 * np.sin(5 * t) * h; sh.at = np.c_[sh.at[:, 0] - hurt * 1.5 * h ** 4 * np.clip(.3 + near, 0, 1.3) * (.4 + .6 * q) - hurt * .5 * (q < .8) * (h > .9), sh.at[:, 1:] * (1 - hurt / r * w)[:, None]]
    b.add(a, around(side), at); b.add(e, patchy(top, .55, int(abs(x)) % 9 + 60, .09), at); k = r * .44; b.round([(high + cone * .35, k), (high + cone * .95 + .3, k), (high + cone * .95 + .3, k - .6), (high + cone * .95, 0)], at @ put((-hurt * .8, 0, -r * .28)), sheet_metal(rgb(118, 120, 124), .3), 16, w=.15); o = V(math.cos(1), math.sin(1)) * (r + .6); hurt or climb(b, (x + o[0], y + o[1], z), (x + o[0], y + o[1], z + high + .6), 2.2)
    L = b.lean; b.on('body'); casts_round(b, x, y, [(z - 1, r - .3), (z + high - .5, r - .3 - hurt * .4)]); b.cast[-1] = there_(L, b.cast[-1])
def ribbed(rust=.5, pitch=2.1, seed=3):
    """A duct of ribbed sheet: some ribs zinc, some red with rust, dark between them"""
    def paint(c):
        k = np.floor(c.a / pitch); who = chances(seed, k, k * 0 + 3); tones = np.array([rgb(134, 124, 112), rgb(126, 92, 70), rgb(118, 108, 98), rgb(138, 104, 80)]); c.lay(c.all, tones[np.minimum(who * 4, 3).astype(int)], .7); blotch(c, 1.1, .82, .2, seed); u = c.a / pitch % 1; c.col = c.col * (1.14 - .74 * step(.26, .0, np.minimum(u, 1 - u)))[:, None]; c.lies -= .2
    return paint
def duct_(b, a, e, r, flat=.86, saddles=True, seed=3, cut=None):
    """A thick ribbed duct from a to e (x, y, z), round, a little flattened, in collars, on blocks of concrete. cut: (from, to) the share of its length that is torn out"""
    a, e = V(*a), V(*e); d = e - a; long = np.linalg.norm(d); M0 = along(a, e)
    for i, (u, v) in enumerate([(0, 1)] if cut is None else [(0, cut[0]), (cut[1], 1)]):
        n = max(2, round((v - u) * long / 19)); M = put(a + d * u, M0[:3, :3]) @ np.diag([1, 1, flat, 1.]); L = (v - u) * long; b.add(lathe([(0, r), (L, r)] if cut is None else [(0, r)] + [(L * t, r * (1 - (.22 if (t > .8) == (i == 0) and t not in (0,) else 0) * (t in (1,)))) for t in (.5, .8, 1)], 14, 0), lambda c, s=seed + i: (ribbed(seed=s)(c)), M, fine=.9)
        b.share(lathe([(-.55, r), (-.55, r * 1.1), (.55, r * 1.1), (.55, r)], 11, 0), sheet_metal(rgb(118, 110, 102), .6), [M @ put((L * k / n, 0, 0)) for k in range(n + 1)], fine=.6); b.cast.append(cast_box(a + d * u, a + d * v, r * 1.7, r * 1.4))
        if saddles and a[2] - r * flat > .6: box_(b, (-1.1, 1.1), (-r * .6, r * .6), (-1, a[2] - r * flat * .7), cast_wall(CEMENT * .85), at=[put((*(a + d * (u + (v - u) * (k + .5) / n))[:2], 0), np.stack([V(*unit(d)[:2], 0), V(-unit(d)[1], unit(d)[0], 0), up_], 1)) for k in range(0, n, 2)], fine=.6)
        if cut: b.add(lathe([(0, r * .9), (.1, 0)], 14, 0), DARK * .6, M @ put((L if i == 0 else 0, 0, 0)), fine=.3)
def bridge(b, a, e, wide, high, bays, M=None, seed=1, floor=True):
    """The bridge of steel: a box of bars with a walk in it and a yellow cable that winds along. a, e: the middle of its floor at both ends"""
    b.on('body', lean=M); F = along(a, e); long = math.dist(a, e); q = lambda x: [v_(F, (x, s * wide / 2, h)) for s, h in ((1, 0), (-1, 0), (-1, high), (1, high))]; truss(b, q(0), q(long), bays, 1., .6, pale_steel(rgb(132, 134, 132), .7, long=50), cross=(1, 3), sides=(1, 3)); truss(b, q(0), q(long), bays, 0, .55, pale_steel(rgb(112, 114, 112), .7), sides=(2,), chord_=False)
    if floor:
        def skin(c): c.lay(c.all, rgb(92, 88, 84), .7); c.lay((c.LN[:, 2] > .5) * (ridges(c.a, 2.4) > .7), rgb(58, 54, 52)); c.lies -= .3
        b.box((0, long), (-wide * .32, wide * .32), (.1, .6), skin, at=[F], w=.1, fine=.8)
    for h, s, col in ((high * .5, wide * .42, rgb(206, 164, 74)), (high * .96, 0, rgb(196, 150, 66))): hose(b, [v_(F, (long * i / bays, s + (1.5 * math.sin(i * 1.9) if h > high * .9 else .0), h + (1.9 * math.sin(i * 1.7) if h < high * .9 else .6))) for i in range(0, bays + 1)], .3, around_tube(col * .82, 3), 4, 2)
    L = b.lean; b.on('body'); b.cast += [there_(L, cast_box(v_(F, (0, 0, h)), v_(F, (long, 0, h)), wide * .9, .8)) for h in (.6, high - .5)]
    for s in (1, -1): b.cast.append(there_(L, cast_box(v_(F, (0, s * wide / 2, high / 2)), v_(F, (long, s * wide / 2, high / 2)), .5, high * .45)))

# ---------------------------------------------------------------- the cooling towers
PROFILE = [(16.2, 42.5), (24, 39.6), (32, 36.6), (42, 33.4), (54, 30.6), (66, 28.5), (78, 27.0), (90, 25.9), (101, 25.3), (111.4, 25.0)]
def tower_paint(x, y, sign, hurt):
    """Ochre concrete: pale and ribbed above, browner below; a belt of old stains, water from the rim, green at the foot, the faded sign of radiation"""
    def paint(c):
        a = np.arctan2(c.y - y, c.x - x); z = c.z; r = np.hypot(c.y - y, c.x - x); up = step(20, 96, z); c.lay(c.all, mix(rgb(130, 121, 91), rgb(176, 173, 150), up), .92); ring = np.floor((z - 16) / 4.7); c.col = c.col * (1 + .06 * (chances(3, ring, ring * 0) - .5))[:, None]; joints(c, (4.7, z, 16), dark=.06, wide=.24); blotch(c, 1.08, .88, .05, 7)
        rib = ridges(a * 96 / (2 * np.pi) * 1., 1.); c.col = c.col * (1 - .26 * (1 - rib) ** 2 * step(64, 88, z) - .03 * (1 - rib) ** 2)[:, None]; way = np.c_[np.cos(a) * 3, np.sin(a) * 3, z * .012]; n, m = cloud(way * V(3, 3, 1), 1., 5, 3), cloud(way, 1., 11, 3)
        c.lay(.66 * step(.46, .66, n) * step(44, 110, z + 26 * (m - .5)), rgb(126, 108, 76)); belt = band(84.5, 95.5, z + 1.2 * (cloud(c.P, .3, 4, 2) - .5), .5) * step(.36, .5, cloud(np.c_[np.cos(a) * 2, np.sin(a) * 2, 0 * a], 1., 21, 3)); c.lay(.62 * belt, rgb(116, 92, 50)); c.lay(.5 * step(.5, .68, cloud(way * V(2.5, 2.5, 1) + 7, 1., 13, 3)) * step(46, 18, z), rgb(106, 92, 62)); c.lay(.45 * step(24, 17, z + 4 * (m - .5)), rgb(86, 78, 58)); c.lay(.5 * band(108.6, 112, z, .3), rgb(150, 138, 112)); pitted(c, .6)
        for d in sign: u = ((a - math.radians(d) + np.pi) % (2 * np.pi) - np.pi) * 26.5; w = np.maximum(trefoil_(u, z - 87.4, 7.4), band(7.9, 9.1, np.hypot(u, z - 87.4), .25)) * (np.abs(u) < 12); c.lay(.72 * w * step(.28, .5, cloud(c.P, .4, 17, 3)), rgb(124, 96, 52)); c.lay(.35 * step(8, 7.7, np.hypot(u, z - 87.4)) * (1 - w), rgb(214, 204, 166))
        c.col = c.col * (1 + .1 * upright(c))[:, None]
    return paint
def throat(x, y):
    """Inside: a pale lip where the sun falls on it, and black from a man's height below it on. One looks into a deep hole, and that is what one sees first of a tower"""
    def paint(c): a = np.arctan2(c.y - y, c.x - x); c.lay(c.all, rgb(128, 120, 98), .95); c.lay(.6 * step(.44, .66, cloud(np.c_[np.cos(a) * 8, np.sin(a) * 8, c.z * .02], 1., 5, 3)), rgb(84, 78, 62)); c.lay(step(111.2, 107.2, c.z + 1.4 * (cloud(np.c_[np.cos(a) * 5, np.sin(a) * 5, 0 * a], 1., 9, 3) - .5)), rgb(9, 9, 8), 1.); c.lies -= 1
    return paint
def mouth(b, tower_, p, out):
    """Where a pipe goes into a tower: a square plate of rusty steel on its wall, and in it a round black opening wider than the pipe. p: a place on the axis of the pipe; out: the way it comes from"""
    c_, q, d = V(*tower_), V(*p[:2]), unit(V(*out)[:2]); r = float(np.interp(p[2], *zip(*PROFILE))); k = (q - c_) @ d; q = q + d * (math.sqrt(r * r - ((q - c_) @ (q - c_) - k * k)) - k); n = unit(V(*(q - c_) / r, .32)); x = unit(np.cross(up_, n)); M = put((*q, p[2]), np.stack([x, np.cross(n, x), n], 1))
    def skin(c): u = np.hypot(c.a, c.b); e = 7.4 - np.maximum(np.abs(c.a), np.abs(c.b)); c.lay(c.all, rgb(138, 118, 104), .8); blotch(c, 1.15, .72, .2, 4); c.lay(.7 * step(.5, .64, cloud(c.P, .32, 6, 3)), rgb(104, 66, 46)); c.lay(.5 * step(1.5, .2, e), rgb(70, 60, 54)); c.lay(.6 * step(6.6, 5.2, u), rgb(52, 44, 40)); c.lay(step(5.3, 5., u), rgb(8, 8, 8), 1.); c.lies -= 1
    box_(b, (-7.4, 7.4), (-7.4, 7.4), (-2.2, 1.), skin, at=[M], fine=1.1)
def cooling_tower(b, x, y, sign, turn=0, broken=None):
    """broken: (where its rim is torn, in degrees, how wide, down to what height) for each tear. At the four sides with the lamps the rim stands"""
    skin = tower_paint(x, y, sign, b.hurt); top = None; cols = 44
    if broken:
        g = np.random.default_rng(int(abs(x) + abs(y))); rough = np.repeat(g.uniform(-1, 1, 30), 2) + g.uniform(-.6, .6, 60)
        def top(a):
            t = np.degrees(a) % 360; h = np.full(len(t), 111.4)
            for at, wide, low in broken: d = np.abs((t - at + 180) % 360 - 180) / wide; h = np.minimum(h, low + (111.4 - low) * step(.35, 1.02, d) ** .8)
            return np.minimum(h + 2.6 * np.interp(t, np.arange(60) * 6, rough) * (h < 110.8), 111.4)
        cols = 66
    shell(b, (x, y, 0), PROFILE, 1.5, skin, throat(x, y), top, cols, None if not broken else concrete(rgb(190, 178, 148), None)); low = PROFILE[0]
    ring = lambda t, r, z: (x + r * math.cos(t), y + r * math.sin(t), z); b.round([(15.2, 44.2), (17, 43.8), (17, 42), (15.4, 41.6)], put((x, y, 0), UP), cast_wall(MAUVE * .95, 99, 8), 40, w=.3)
    b.floor([ring(t, 31.6, 0)[:2] for t in np.radians(np.arange(0, 360, 18))], 44, lambda c: (c.lay(c.all, rgb(9, 9, 8), 1.), np.subtract(c.lies, 2, out=c.lies)), fine=.3)
    china.casts_tower(b, x, y, [(z, r) for z, r in PROFILE], top, much=.96, thick=.5, n=20)
    if broken: g = np.random.default_rng(5); b.bent([ring(math.radians(at + w * .5 * k), float(np.interp(low_ + 4, *zip(*PROFILE))) - .7, low_ + (111 - low_) * .32) for at, w, low_ in broken for k in (-1, -.2, .7)], 3, 6, 5, RUST * .7)
def block_(b, q, top, c_, seed=1, bites=()):
    """The flat house a tower stands on: grey walls with low windows, a field of mossy concrete inside a mauve edge, and a round edge about the tower"""
    plan = rect(*q); wall = wall_paint([(5.2, 11)], 99, seed); b.bites = list(bites); openings = []
    for s in range(4):
        for i, at in enumerate(spread(side_of(plan, s), 11, 4)):
            w = (i * 7 + s * 5 + seed * 3) % 6
            if w in (0, 3): openings.append(opening(s, at, 7, 3.5, 11.4, 0, .6, lights(7, 7.9, 2, 1, post=.8, stone=rgb(106, 104, 102), glass_=rgb(50, 54, 62))))
            elif w == 1: openings.append(opening(s, at, 6.6, 8.4, 11.4, 0, .5, lights(6.6, 3, 2, 1, post=.7, stone=rgb(106, 104, 102), glass_=rgb(50, 54, 62))))
    house(b, plan, (-2, 13.2), 1.2, openings, bites, wall, masonry(GREYWALL * .55, 3, 6)); x, y = c_
    def moss(c): slabs(rgb(98, 92, 80), (13, 13), (q[0], q[2]), 4, 1.)(c); n = cloud(c.P, .07, 6, 4); c.lay(.75 * step(.38, .58, n), rgb(62, 60, 38)); c.lay(.7 * step(.54, .7, cloud(c.P, .09, 9, 4)), rgb(84, 56, 46)); far = np.hypot(c.x - x, c.y - y); c.lay(.5 * step(4, 0, c.edge), rgb(52, 50, 40)); c.lay(.5 * step(54, 49, far), rgb(52, 50, 40))
    b.roof(EDGE_(q, 1.), 14.2, 4.6, 1.9, 1.5, bites, (), patchy(moss, .55, seed + 20, rim_=2.), ledge_(None, seed + 6)); b.round([(14, 49.6), (15.7, 49.4), (15.7, 45.2), (14.2, 45)], put((x, y, 0), UP), patchy(cast_wall(MAUVE * .95, 99, 10), .5, seed + 30, .07), 44, w=.3); b.casts(EDGE_(q, -.1), (-1, 14)); bites and inside_of(b, plan, (), bites)

RUINED = {'cbnukea': [(10, 62, 35, 18), (-28, -36, 35, 13), (30, -84, 33, 12), (-20, 80, 30, 15), (45, 50, 44, 11), (22, -5, 20, 12), (-10, -47, 15, 12)], 'cbnukec': [(8, -14, 35, 18), (-14, 5, 35, 12), (34, -38, 22, 15), (-38, -20, 20, 12), (-12, 38, 20, 11), (38, 8, 30, 12)],
          'towers': [], 'cbnukee': [(28, -14, 36, 14), (-30, 12, 36, 12), (62, -24, 20, 13), (-40, -34, 20, 12), (-66, 2, 20, 9), (6, 0, 12, 12)]}
def finish_(b, names): b.replaces = names; return b
def offices(state):
    b = start_('cbnukea', state); h = b.hurt; four, two = [(6.4, 10.6), (12.6, 17), (19, 23.4), (25.4, 29.8)], [(10.6, 18.4), (21.2, 29.2)]; top = 35.1
    office(b, (-27, 26, 28, 101), top, four, (4, 5), seed=1, along='x', bites=[(26, 101, 13, 17)] if h else (), holes=[ragged(-4, 82, (9, 11), 3, 13)] if h else ()); office(b, (-36, 36, -46, 7), top, four, (5, 4), seed=2, along='y', bites=[(-36, -46, 13, 14)] if h else (), holes=[ragged(14, -26, (12, 8), 5, 14)] if h else ())
    office(b, (12.5, 48, 34, 71.5), 48.7, [(10.4, 17.2), (19.6, 26.4), (28.8, 35.6), (38, 44.4)], (3, 3), 1.5, 2.3, seed=3, rim_=2.6, bites=[(48, 34, 12, 27)] if h else ()); office(b, (14, 49.5, -108, -59), top, two, (3, 4), 1.7, seed=4, rim_=3., bites=[(49.5, -108, 11, 13)] if h else ()); office(b, (-54.6, -35.4, 73.4, 100.4), 20.6, [(6.4, 10.4), (12.6, 16.6)], (2, 3), 1.3, 2.2, seed=5, rim_=2.2, cellar=False)
    scoop(b, 19.5, 67, 47.3, turn=0); scoop(b, 33.5, 67, 47.3) if not h else None; hatches(b, 4, 84 if not h else 62, 33.6, 90); hatches(b, -18, -15, 33.6); hatches(b, 22, -79, 33.6); hatches(b, -40, 84, 19.2); shaft_grating(b, 16, -5, 33.6, 15, 6) if not h else None; shaft_grating(b, 41, -70, 33.6, 7, 6); shaft_grating(b, 41, 43, 47.2, 6, 9) if not h else None; shaft_grating(b, -50, 79, 19.2, 5, 4); h or cowls(b, [(-30, -30, 33.6), (-30, -36, 33.6), (30, 20 - 30, 33.6), (-20, 94, 33.6), (30, -96, 33.6)], .9, 2.6)
    mast_(b, -15.9, 43.4, 34.9, M=None if not h else put((-15.9, 43.4, 26.7), turned(('y', 4.5), ('x', -5.7))) @ put((15.9, -43.4, -34.9))); box_(b, (-25.5, -6.5), (34, 53), (33.4, 34.4), cast_wall(MAUVE * .9, 99, 9)) if h else None
    drum(b, -30.6, -69.6, 16.6, 37.4, .5, 3.4, 4.6 if h else 0); drum(b, 10.8, 21.4, 7.9, 37, .7, 2.6, 2.4 if h else 0)
    duct_(b, (41, -60, 11.2), (41, 33, 11.2), 5.9, .86, seed=3, cut=(.56, .68) if h else None); duct_(b, (-40.3, -57, 11.6), (-40.3, 73.6, 11.6), 3.9, .88, seed=5); duct_(b, (-21, 6.5, 6.8), (-21, 28.5, 6.8), 3.9, .88, False, 7)
    if h: ruins(b, [((52, -112, 0), (12, 11), 6, 16), ((-38, -49, 0), (12, 10), 6, 16), ((30, 104, 0), (11, 10), 5, 14), ((52, 31, 0), (9, 9), 5, 12), ((42, -4, 0), (9, 8), 3, 10)], rect(-40, 50, -108, 102), 18)
    return b
def ruins(b, list_, plan, n): heaps(b, GREYWALL * .95, *list_); strewn(b, plan, n, 15, (GREYWALL * .8, MAUVE * .7, FELT_ * .8), 5)
def start_(name, state, points=1024, hidden=()):
    who = RUINED.get(name, []); b = site(Works(masonry(GREYWALL), {'fortified': 'whole', 'fortified-damaged': 'damaged'}.get(state, state), points, who if 'damaged' in state else []), [], ('TANKSBUILDINGST', 'COOLINGTOWERTRA', 'MESH01', 'SMOKES02', 'SMOKES01', *hidden)); b.look |= dict(dusty=.22); b.look['bright'] = {'towers': .90, 'cbnukee': .92, 'cbnukea': .99}.get(name, b.look['bright']) if b.hurt else b.look['bright']; breaks(3, 6.4, GREYWALL); b.written = (52, 46) if b.hurt and name == 'cbnukea' else (82, 72) if not b.hurt else (70, 62); return b
def admin(state):
    b = start_('cbnukec', state); h = b.hurt
    office(b, (-36, 36, -38, 13.6), 35, [(6.4, 10.6), (12.6, 17), (19, 23.4), (25.4, 29.8)], (5, 4), seed=3, bites=[(36, -38, 15, 13), (-36, -38, 9, 21)] if h else (), holes=[ragged(8, -14, (12, 9), 4, 14)] if h else ()); office(b, (-26.6, -2.6, 15.8, 38), 24.9, [(7, 12.4), (15, 20.4)], (4, 3), 1.6, 2.7, seed=6, rim_=2.4)
    mast_(b, -16.9, -.9, 34.1, 17.6, 112.7, None if not h else put((-6.8, 3.6, 29.4), np.stack([unit(V(.745, .523, .425)), np.cross(unit(V(-.395, -.17, .902)), unit(V(.745, .523, .425))), unit(V(-.395, -.17, .902))], 1)) @ put((16.9, .8, -34.1))); h and box_(b, (-26.4, -7.4), (-10.4, 8.6), (33.3, 34.3), cast_wall(MAUVE * .9, 99, 9))
    for x in (11.5, 29.5): scoop(b, x, -34, 33.5, turn=180) if not h else scoop(b, x - 6, -30, 32.6, turn=168) if x < 20 else None
    hatches(b, 18, -17, 33.5) if not h else hatches(b, 24, 6, 33.5); shaft_grating(b, -18, -26, 33.5, 15, 7); hatches(b, -21, 25, 23.4); shaft_grating(b, -9, 31.6, 23.4, 6, 4); cowls(b, [(27, 3, 33.5), (27, 8, 33.5), (-31, -33, 33.5), (2, 9, 33.5)], .9, 2.6)
    if h: ruins(b, [((40, -42, 0), (12, 11), 6.5, 18), ((-40, -41, 0), (9, 8), 4, 12), ((6, -41, 0), (12, 6), 3, 10)], rect(-37, 37, -39, 38), 34)
    return b
def twin(one, two, qs, sides, span, pipe, hut, tank, ducts, names):
    """Two cooling towers on their blocks, the bridge and the bright pipe between them, a small house, a tank"""
    def make(state):
        b = start_('towers', state); h = b.hurt; b.fires = b.soot = b.soot if not h else [(*one, 100, 14), (*two, 100, 12), (qs[0][0], qs[0][2], 14, 15), (*[(u + v) / 2 for u, v in zip(one, two)], 20, 12), (tank[0], tank[1], 30, 10), (two[0] + 30, two[1] + 30, 15, 13), (one[0] - 30, one[1] + 26, 15, 12)]
        if h: b.fires = [*b.fires, *[(x + r_ * math.cos(t), y + r_ * math.sin(t), z, r) for x, y in (one, two) for a, z, r in ((20, 88, 11), (95, 52, 10), (160, 96, 12), (215, 40, 13), (300, 74, 10)) for t, r_ in [(math.radians(a + 31 * (x > one[0] or y > one[1])), float(np.interp(z, *zip(*PROFILE))))]]]          # where it was struck, soot on the wall of a tower
        across = sides[0]; tears = ([(across + 45, 34, 88), (across + 218, 26, 99)], [(across + 138, 30, 93), (across - 42, 22, 101)]) if h else (None, None)
        for c_, q, s, t in zip((one, two), qs, (1, 2), tears): block_(b, q, 16.1, c_, s, [(q[0], q[2], 15, 4)] if h and s == 1 else [(q[1], q[3], 12, 5)] if h else ()); cooling_tower(b, *c_, sides, 0, t)
        (a, e), wide, high = span; mid = (V(*a) + V(*e)) / 2; tip_ = put(mid, turned(('y' if abs(a[1] - e[1]) < 1 else 'x', 5.5), ('x' if abs(a[1] - e[1]) < 1 else 'y', 4))) @ put(-mid) if h else None; bridge(b, a, e, wide, high, 14, tip_)
        p, q_ = pipe; shine = pale_steel(rgb(150, 156, 162), .4, long=40); cols = 16; d = V(*q_) - V(*p); long = np.linalg.norm(d); F = along(p, q_)
        if not h: b.add(lathe([(0, 3.5), (long, 3.5)], cols, 0), around(shine), F, fine=.8); b.cast.append(cast_box(p, q_, 6, 6))
        else:                                                            # it is torn in the middle: one half has come down at its end
            for s, (u, v) in ((1, (p, V(*p) + d * .42 - up_ * 22)), (-1, (q_, V(*q_) - d * .50 - up_ * 3))): G = along(u, v); L = math.dist(u, v); b.add(lathe([(0, 3.5), (L * .8, 3.5), (L, 3.)], cols, 0), around(shine), G, fine=.8); b.add(lathe([(0, 3.), (.1, 0)], cols, 0), DARK * .6, G @ put((L, 0, 0)), fine=.3); b.cast.append(cast_box(u, v, 6, 6))
        n = round(long / 21); b.share(lathe([(-.5, 3.5), (-.5, 4.1), (.5, 4.1), (.5, 3.5)], 12, 0), sheet_metal(rgb(124, 126, 128), .5), [F @ put((long * k / n, 0, 0)) for k in range(n + 1) if not h or k < 2 or k > n - 3], fine=.6)
        for tower_, end, s in ((one, p, 1), (two, q_, -1)): mouth(b, tower_, end, d * s)
        office(b, hut, 20.6, [(6.6, 10.6), (12.6, 16.6)], (2, 2) if hut[1] - hut[0] < 24 else (3, 2), 1.2, 2.2, seed=6, rim_=2.2, cellar=False, bites=[(hut[1], hut[2], 8, 8)] if h else ()); drum(b, *tank[:4], .3, 3.2, 3.6 if h else 0); [duct_(b, *d_) for d_ in ducts]
        if h: ruins(b, [((qs[0][0] - 2, qs[0][2] - 2, 0), (12, 11), 5.5, 15), ((qs[1][1] + 2, qs[1][3] + 2, 0), (11, 10), 5, 14), ((*(V(*one) + V(math.cos(math.radians(across + 45)), math.sin(math.radians(across + 45))) * 47), 14), (9, 9), 4, 12), ((hut[1], hut[2], 0), (8, 7), 4, 10)], rect(qs[0][0], qs[1][1], qs[0][2], qs[1][3]), 44)
        b.replaces = names[state]; return b
    return make
def halls(state):
    """Two round halls with olive rims and pale lids, a bridge before them, a small house behind"""
    b = start_('cbnukee', state); h = b.hurt; r, top = 33.5, 36.1
    for i, x in enumerate((41.5, -28.5)):
        y = -.5; hit = h and i == 0; at = put((x, y, 0), UP); dent = (lambda a: top - 9 * step(52, 12, np.abs((np.degrees(a) + 62 + 180) % 360 - 180)) ** .7) if hit else (lambda a: top - 5 * step(34, 8, np.abs((np.degrees(a) - 140 + 180) % 360 - 180))) if h else None
        def wall(c, x=x, i=i):
            a = np.arctan2(c.y - y, c.x - x); z = c.z; c.lay(c.all, mix(rgb(138, 122, 83), rgb(186, 177, 142), step(2, 34, z)), .9); rib = ridges(a * 150 / (2 * np.pi), 1.); c.col = c.col * (1 - .3 * (1 - rib) ** 2 * step(20, 29, z) - .06 * (1 - rib))[:, None]; joints(c, (5.2, z, 0), dark=.12, wide=.24); way = np.c_[np.cos(a) * 6, np.sin(a) * 6, z * .03]; c.lay(.7 * step(.46, .66, cloud(way, 1., 5, 3)) * step(0, 32, z), rgb(122, 108, 72)); c.lay(.65 * band(25, 29, z + cloud(c.P, .3, 4, 2) - .5, .4) * step(.4, .52, cloud(way * .4, 1., 9, 3)), rgb(104, 84, 44)); c.lay(.5 * step(7, 0, z + 5 * (cloud(c.P, .2, 8, 2) - .5)), rgb(88, 80, 52))
            for d in (-62, 30): u = ((a - math.radians(d) + np.pi) % (2 * np.pi) - np.pi) * r; w = np.maximum(trefoil_(u / 1.5, z - 26.2, 3.5), band(3.7, 4.3, np.hypot(u / 1.5, z - 26.2), .2)) * (np.abs(u) < 9); c.lay(.75 * w, rgb(118, 92, 48)); c.lay(.4 * step(3.8, 3.6, np.hypot(u / 1.5, z - 26.2)) * (1 - w), rgb(208, 198, 158))
            c.col = c.col * 1.12
        shell(b, (x, y, 0), [(-1, r), (12, r), (24, r), (top, r)], 1.4, wall, concrete(rgb(96, 88, 68), None), dent, 48 if not h else 60, concrete(rgb(150, 138, 96), None))
        def lid(c, x=x):
            dx, dy = c.a, c.b; q, a = np.hypot(dx, dy), np.arctan2(dy, dx); k = np.searchsorted([16, 23.4, 26.6, 29.4], q); c.lay(c.all, np.array([rgb(158, 147, 114), rgb(151, 140, 107), rgb(98, 89, 64), rgb(102, 102, 100), rgb(134, 123, 76)])[k], .9); n = np.array([10, 16, 28, 20, 24.])[k]; u = a / (2 * np.pi) * n; d = np.abs(u - np.round(u)) * 2 * np.pi * q / n; c.col = c.col * (1 + .07 * (chances(4, np.floor(u), k) - .5))[:, None] * (1 - .2 * step(.3, .12, d))[:, None]; e = np.abs(q[:, None] - [16, 23.4, 26.6, 29.4]).min(1); c.col = c.col * (1 - .45 * step(.4, .15, e))[:, None]; c.lay(.55 * step(.5, .7, cloud(c.P, .09, 6, 4)), rgb(116, 100, 62)); blotch(c, 1.1, .84, .2, 9); c.lay(.5 * step(.55, .7, cloud(np.c_[np.cos(a) * 9, np.sin(a) * 9, q * .03], 1., 3, 2)) * (q > 12), rgb(122, 104, 66))
        M = put((x, y, top - 1.9)) if not hit else put((x + 2, y - 3, top - 5.4), turned(('x', 9), ('y', 5))); t = np.arange(48) * 2 * np.pi / 48; rings = [(31.8, 0), (26.6, .3), (23.4, .35), (10, 1.5)]; net = np.array([[(q * math.cos(a), q * math.sin(a), z) for a in t] for q, z in rings]); hole = h and not hit
        lid_ = patchy(lid, .56, 44 + 3 * i, bare=lambda c: .94 * step(20.5, 25, np.hypot(c.a, c.b) + 5 * (cloud(c.P, .16, 3, 2) - .5)));          # its rings stay bare, or in winter it is a white disc
        b.add(soft(net, True), lid_, M); b.add([panel(put((0, 0, 1.5)), net[-1][:, :2])], lid_, M); b.round([(1.2, 9.6), (2.6, 9.4), (3.2, 8.4), (3.5, 4.4), (4.6, 4.2), (4.9, 3.2), (4.9, 0)], M @ put((0, 9, .1), UP), patchy(sheet_metal(rgb(118, 120, 122), .3), .5, 51 + i, .2), 24, w=.2)
        b.share(solid([rect_(-1.1, 1.1, -1.1, 1.1, z) for z in (0, 1.5)], .15), sheet_metal(rgb(122, 118, 108), .4), [M @ put((20 * math.cos(a), 20 * math.sin(a), .5)) for a in np.radians((200, 250, 300, 350))]); casts_round(b, x, y, [(-1, r - .4), (top - 2 if not h else top - 9, r - .4)], 24)
    b.bites = []; bridge(b, (-42, -28.6, 17.8), (58, -28.6, 17.8), 12.4, 12.6, 14, None if not h else put((8, -28.6, 17.8), turned(('y', 6), ('x', -5))) @ put((-8, 28.6, -17.8))); legs = [(-38, 1), (-14, 1), (10, 1), (34, 1), (54, 1)]
    bars(b, [((x, -28.6 + s * 5.6, -1), (x, -28.6 + s * 5.6, 17.9 if not h else 16.4 - x * .1)) for x, _ in legs for s in (1, -1)], .95, pale_steel(rgb(128, 128, 126), .7)); office(b, (-73.6, -59, -12, 16), 20.6, [(6.4, 10.4), (12.6, 16.6)], (2, 3), 1.3, 2.2, seed=5, rim_=2.2, cellar=False, bites=[(-73.6, -12, 9, 8)] if h else ()); hatches(b, -68, -6 if not h else 9, 19.2); shaft_grating(b, -70, 9 if not h else 1, 19.2, 5, 4)
    if h: ruins(b, [((66, -28, 0), (11, 9), 5, 14), ((-75, -14, 0), (8, 8), 4, 11), ((22, -38, 0), (13, 7), 4, 12), ((-50, 30, 0), (9, 8), 3.5, 10)], rect(-62, 75, -34, 33), 36)
    return b

def states(name, forts=False, base=None):
    w = lambda *k: [name + q for q in k]; d = {'whole': w('', '_s'), 'damaged': w('_d', '_ds')}
    if forts: d |= {'fortified': w('_g', '_sg'), 'fortified-damaged': w('_dg', '_dsg')}
    return d
def held(name, program, forts=False):
    def make(state):
        ip.FORT[0] = state.startswith('fortified')
        try: b = program(state)
        finally: ip.FORT[0] = False
        b.replaces = states(name, forts)[state]
        if state == 'fortified-damaged': b.bites, q, cut = [], *dict(cbnukea=((-36, 36, -46, 7), [(-36, -46, 13, 14)]), cbnukec=((-36, 36, -38, 13.6), [(36, -38, 15, 13), (-36, -38, 9, 21)]))[name]; army_band(b, EDGE_(q, .4), 31.1, 1.4, 3.2, [(x - math.copysign(.4, -x), y - .4, r, h) for x, y, r, h in cut])          # where a corner is gone the game's plate would hang in the air: a ledge of our own
        if state.startswith('fortified'): b.keep = [q for q in FORTS if not (b.hurt and q in ('HOUSECOLOR', 'HOUSECOLOR01'))]
        return b
    return make
from houses import industry_parts as ip
KINDS = dict(cbnukea=held('cbnukea', offices, True), cbnukec=held('cbnukec', admin, True), cbnukee=held('cbnukee', halls),
    cbnuked=twin((-88.1, 6.2), (99.3, 7), ((-141, -36.4, -46.6, 61), (46.4, 151.8, -46.6, 61)), (0, 180), (((-58, 10.4, 45.8), (70, 10.4, 45.8)), 12.6, 12.6), ((-57, -1.5, 38.8), (70, -1.5, 38.8)), (-8, 12, -16.6, 10.6), (39.4, -55, 12.9, 49.2), [((-36, 5, 10.1), (46, 5, 10.1), 2.9, .9, True, 4)], states('cbnuked')),
    cbnukeb=twin((1.5, -93), (1.5, 94), ((-54, 54, -147, -41), (-54, 54, 41, 146)), (-90, 90), (((-2.4, -63, 48.8), (-2.4, 65, 48.8)), 12.4, 12.8), ((5.8, -62, 39), (5.8, 64, 39)), (-44.4, -17, -7, 12.8), (39.5, 32, 8.3, 37.2), [((-38.8, -41, 9.9), (-38.8, 41, 9.9), 2.9, .9, True, 4), ((26, -41, 6.8), (26, 41, 6.8), 3.9, .88, False, 6)], states('cbnukeb')))
