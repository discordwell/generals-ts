# The two houses with a dome:
#   cbthouse17 (MogadishuHouse17)   a tall cube of pale stone with a dull lilac frieze round its top, a broad dome behind the edge, a slanting roof of old boards on two poles before its doors
#   cbtdome (MogadishuDome)         small and white, its four corners drawn up to points, the dome on a ring with eight sides, a striped awning over the door
from buildings.command_gla_parts import shell
from houses.arab_rubble import *

HOUSES = {
    'cbthouse17': dict(wall=rgb(174, 163, 126), brick=rgb(138, 120, 84), cope=rgb(182, 172, 132), dome=rgb(182, 174, 138), frieze=(rgb(88, 52, 54), rgb(200, 188, 174), rgb(150, 132, 128))),
    'cbtdome': dict(wall=rgb(198, 188, 158), brick=rgb(146, 124, 92), cope=rgb(206, 196, 164), dome=rgb(200, 190, 158)),
}
BIG, SMALL = box(-19, 19, -19, 19), box(-15, 15, -15.1, 14.9)
STATES = {          # gap: holes in the dome; below each of them soot has run down it, and the rest of it stays one calm grey. painted: no hole, only the black mark, as on the original's small dome
    ('cbthouse17', 'damaged'): dict(hurt=[(-19, 19, 7, 27), (8, -19, 6, 32)], gap=[(-5, -10.4, 45, 3.2), (9, 9, 45, 2.8)], scars=[(19, 7, 20, 4.6), (-8, 19, 22, 4.4)], soot=[(16, -16, 30, 9), (-17, 17, 34, 11), (8, -20, 26, 10), (-12, -20, 18, 8), (20, 7, 24, 11), (-8, 20, 26, 10), (-20, -8, 28, 9), (10, -17, 35, 8)], strewn=[(9, -22, (6, 4), 1.6, 10), (-21, 21, (6, 5), 2, 10)]),
    ('cbthouse17', 'ruin'): dict(hurt=[(19, -19, 12, 15), (-19, 19, 8, 24)], scars=[(-19, 2, 20, 5), (-8, -19, 22, 5), (6, 19, 26, 4.4)], soot=[(3, -4, 46, 20), (-7, 5, 45, 18), (17, -16, 28, 18), (-17, 17, 30, 14), (-17, -17, 34, 10), (-20, 2, 23, 12), (-8, -20, 25, 11), (6, 20, 29, 11), (19, 8, 24, 12)], strewn=[(22, -22, (9, 9), 4.2, 20), (-21, 21, (8, 7), 2.8, 13), (-22, 2, (3, 6), 1.6, 8)]),
    ('cbtdome', 'damaged'): dict(hurt=[(-15, -15.1, 6, 15.4), (15, 14.9, 5, 14)], gap=[(3., -6.4, 31, 1.5)], painted=True, scars=[(-15, 6, 14, 3.6)], soot=[(-13, -13, 18, 9), (13, 13, 20, 10), (4, -16, 15, 8), (-9, -16, 9, 7), (-16, 6, 16, 9), (15, -6, 15, 7)], strewn=[(-17, -17, (5, 4), 1.7, 10), (16.6, 16.6, (5, 4), 1.6, 8)]),
    ('cbtdome', 'ruin'): dict(hurt=[(15, -15.1, 9, 8), (-15, 14.9, 7, 11)], gap=[(6, -5, 29, 6.4), (-7, 4, 28.4, 4.2)], sunk=(2, (('x', 8), ('y', 8))), scars=[(-2, 14.9, 13, 3.6), (-15, -6, 13, 3.6)], soot=[(4, -3, 31, 13), (-6, 4, 30, 11), (13, -13, 17, 13), (-13, 13, 17, 11), (-14, -14, 19, 8), (0, 16, 15, 9), (-16, -6, 15, 8)], strewn=[(17, -17, (7, 7), 3, 16), (-17, 16.6, (6, 6), 2.2, 11)]),
}
GONE = {'cbthouse17': ((), (), ('PLANE04',), ()), 'cbtdome': (('CBTDOME', 'CBTDOME_N'), (), ('PLANE09',), ('PLANE09',))}

@functools.cache
def deepset(wide, high, light=True, frame='brown'):
    """A small window that is mostly shade, with one bar"""
    def fill(c, u, v): c.lay(c.all, rgb(48, 40, 34)); bar = np.maximum(step(.2, .1, np.abs(u - wide / 2)), step(.2, .1, np.abs(v - high * .45))); c.lay(.7 * bar, PAINTS[frame] * .7); c.lies -= 1; light and setattr(c, 'glow', c.glow + GLOW_ * (.9 * (1 - bar))[:, None])
    return fill
@functools.cache
def halfdoor(wide, high, light=True, colour=(.43, .33, .28)):
    """A door of two wings under a round window"""
    def fill(c, u, v):
        m = high - wide / 2 - .6; x = np.abs(u - wide / 2); c.lay(c.all, V(*colour), .8); blotch(c, 1.1, .88, .2, 4); top = (v > m + .4) * (np.hypot(x, v - high + wide / 2) < wide / 2 - .5); c.lay(top, rgb(46, 56, 62)); c.col = c.col * (1 - .45 * np.exp(-(x / .15) ** 2) * (v < m) - .4 * np.exp(-((v - m) / .2) ** 2) - .16 * (v < m) * np.exp(-((np.minimum(x % (wide / 4), wide / 4 - x % (wide / 4)) - .2) / .16) ** 2))[:, None]; c.lies -= 1; light and setattr(c, 'glow', c.glow + GLOW_ * (.9 * top)[:, None])
    return fill
def dome_(b, K, r, low, prof, gap, cols=14, seed=3, rough=.2, crease=.12):
    """prof: (share of its radius, height above its foot) from below to above. Old plaster with large stains and repairs, in broad soft facets, none quite as the next; gap: holes, as of `shell`"""
    coat = patched(plastered(K['dome'], None, 6, 0, K['brick'], 1.06, None, .2, .35), K['dome'], 5 if r > 12 else 9); top = low + prof[-1][1]
    def skin(c): coat(c); c.lay(.34 * step(5, 0, c.z - low + 2 * (cloud(c.P, .3, 4, 2) - .5)), K['dome'] * .5); streaks(c, low + prof[-1][1] * .9, .34, K['dome'] * .5, 7, 5); c.col = c.col * (.90 + .12 * step(low, top, c.z))[:, None]; c.lies -= 1.2          # no snow, as on the original's: half a cover on a round thing is polished metal
    if gap: shell(b, (0, 0), [(r * s, low + h) for s, h in prof], skin, K['wall'] * .07, gap, .9, cols + 2, 9, seed, broken=K['brick']); b.floor([(r * .96 * math.cos(q), r * .96 * math.sin(q)) for q in np.arange(14) * np.pi / 7], low + .12, gloom, fine=.3); return
    s, h = np.array([q for q in prof if q[0] < .9999] + [(1., max(h for s, h in prof if s > .9999))])[::-1].T if prof[0][0] > .9999 else np.array(prof).T; o = np.argsort(s); caved(b, (0, 0, low), r, lambda q: float(np.interp(q, s[o], h[o])), skin, (), cols, 6, seed, rough, crease=crease)
def smoky(b, since, foot, high, gap, **k):
    """The paint of the dome of a house that was hit, for its pieces from number `since` on: to be laid on them after `grimy`, whose clouds of soot would make a globe of it with continents"""
    return [(p, smoked(b.painter(p.paint), foot, high, gap, **k)) for p in b.pieces[since:]] if b.state == 'damaged' else []
def lean_to(b, at, paint, post, size=(10.2, 11.4, 4.1), high=15.8):
    """A roof of boards that slopes away from the wall, on two poles that stand aslant. at: a matrix, X along the wall, Y up, Z out of it"""
    w, out, drop = size; p = lambda x, o, h: V(x, h, o)
    def boards_(c): planks(paint, 1.7, 5, False)(c); blotch(c, 1.15, .8, .2, 6); c.col = c.col * (1 - .3 * np.exp(-((((c.a + w / 2) / 1.7 + .5) % 1 - .5) * 1.7 / .12) ** 2))[:, None]
    b.add(solid([[(x, high - (drop * o / out) - t, o) for o, t in ((0, 0), (out, 0), (out, .6), (0, .6))] for x in (-w / 2, w / 2)], .1), boards_, at, fine=1.)
    for x in (-3.6, 3.8): b.rods([tuple((at @ np.r_[q, 1])[:3] for q in (p(x, 5.4, -.3), p(x, 9.6, high - drop * 9.6 / out - .5)))], .32, post, 4)
def make(house, state='whole'):
    return (tall if house == 'cbthouse17' else low)(house, state)
def prepare(house, state, paint):
    plain = {'held': 'whole', 'held_damaged': 'damaged'}.get(state, state); b = Home(house, paint, state, GONE[house][('whole', 'damaged', 'ruin', 'rubble').index(plain)]); H = STATES.get((house, b.state), {}); b.soot = H.get('soot', []); return b, H
PROFILE = [(1.0, 0), (1.0, .8), (.985, 2.4), (.95, 4.3), (.89, 6.0), (.80, 7.6), (.68, 9.1), (.52, 10.4), (.34, 11.4), (.16, 12.0), (0, 12.35)]
BROAD = [(1.0, 0), (1.0, 4.7), (.985, 5.6), (.94, 7.4), (.86, 9.1), (.75, 10.9), (.62, 12.3), (.47, 13.5), (.31, 14.5), (.15, 15.2), (0, 15.6)]          # that of the great house: broad and flat, it fills the roof
def tall(house, state):
    K = HOUSES[house]; stones = lambda top: coursed(K['wall'], 2., 4., 6, .13, .35, .45, top, light=rgb(198, 188, 146)); b, H = prepare(house, state, stones(30)); hurt, bare = H.get('hurt', []), not b.hurt; heaps(b, H.get('strewn', []), K['wall'] * .78); ROOF, TOP, SKY = 34.8, 38., 30.6; fr = lobed(*K['frieze'], SKY, TOP - .8, 3.9)
    def coat(c): stones(SKY)(c); m = step(SKY - .1, SKY + .1, c.z); held = c.col.copy(); fr(c); c.col = held * (1 - m)[:, None] + c.col * m[:, None]; c.lay(.45 * step(10, 2, c.z + 5 * (cloud(c.P, .12, 4, 2) - .5)) * (np.abs(c.N[:, 2]) < .6), K['wall'] * .52)
    gap = H.get('gap', ())
    if b.state == 'rubble': return fallen_tall(b, K, coat)
    on = b.state != 'ruin'; z = (-2, TOP - .7); holes = [opening(s, 19 + x, 2.5, 6, 12, 1.25, .8, deepset(2.5, 6, on), .0) for s in range(4) for x in (-12, 12)]; doors = [opening(s, 19, 8.2, .1, 13.4, 4.1, 1.5, halfdoor(8.2, 13.3, on) if s in (0, 1) else leaf(8.2, 13.3, 'brown', 2), 0.) for s in range(4)]
    holes, doors = left(BIG, z, holes, hurt), spared(b, BIG, z, doors, hurt); deep = ROOF if bare else 20; b.walls(BIG, z, 1.5, holes + doors, hurt, low=deep, w=.6, paint=torn(coat, hurt, TOP, K['brick'], H.get('scars', [])) if b.hurt else coat, inside=within(plastered(K['wall'] * .6, bare=.4), ROOF), sharp=1.3)
    surround(b, [spot(BIG, z, q.side, 19, 0) for q in doors], 11.2, 15.6, [Opening(0, 0., 8.2, .1, 13.4, 4.1, None, 0., None)], rgb(132, 106, 92), rgb(160, 138, 118), out=.5, edge=1.)
    tar = tarred(rgb(98, 92, 68), 6, (13, 2), bare=0.); roof_of(b, BIG, ROOF, TOP, 1.6, hurt, [], tar, K['cope'])
    if on:
        n = len(b.pieces); dome_(b, K, 15.6, ROOF, BROAD, gap); ringed(b, 15.75, ROOF - .2, 5., K, gap)
        smoke = smoky(b, n, ROOF, ROOF + 15.6, gap, much=.62)
    else:          # it has fallen in: a black wreck of broad folds that comes to a point, and pieces of its skin that stand up from it
        skin = patched(plastered(K['dome'], None, 6, 0, K['brick'], 1.06), K['dome']); caved(b, (0, 0, ROOF), 15.2, lambda s: 11. * (1 - s) ** .9 + .4, burnt(lambda c: (skin(c), c.lay(.95 * step(1.1, .6, np.hypot(c.x - 5, c.y + 8) / 7 + .8 * (cloud(c.P, .25, 3, 2) - .5)), rgb(14, 12, 11)), np.multiply(c.col, 1.25, out=c.col)), .34, 4, .12), ((5, -8, 8, 5), (-9, -3, 6, 2.2), (4, 9, 6, 2.)), 9, 4, 5, 1., (-2.4, 2.6), .9); ringed(b, 15.3, ROOF - .2, 1.6, K, ((0, 0, ROOF, 30),), 9)
        for x, y, t, l in ((9, -12, 40, 7), (-11, -9, -50, 6), (12, 5, 110, 5.4)): shard(b, at_wall((x - l / 2 * math.cos(math.radians(t)), y - l / 2 * math.sin(math.radians(t))), (x + l / 2 * math.cos(math.radians(t)), y + l / 2 * math.sin(math.radians(t))), -24, 0, -ROOF), [(0, 2), (l * .4, 7.4), (l * .7, 5), (l, 1.6)], (), burnt(skin, .5, 6), K['brick'], 1., -1., int(abs(t)), cast=False)
    if b.hurt: b.floor(bitten(shrink(BIG, 1.4), reach(hurt, deep, TOP, .9), 5), deep, gloom, fine=.4)
    wood = rgb(104, 64, 34); [lean_to(b, spot(BIG, (0, 30), s, 19, 0), wood, rgb(156, 108, 78)) for s in (0, 2)]
    if b.held: nailed(b, BIG, z, doors, bites=hurt, most=9, colour=rgb(118, 94, 60)); manned(b, [(-20.4, -5.6, -20.4, -20.4, -5.6, -20.4), (-20.4, 5.6, -20.4, 20.4, -5.6, 20.4), (5.6, 20.4, 20.4, 20.4, 20.4, 5.6), (20.4, -5.6, 20.4, -20.4, 5.6, -20.4)], 5)
    b.casts(shrink(BIG, 1), (0, 36.5)); b.casts([(11.4 * math.cos(a), 11.4 * math.sin(a)) for a in np.arange(8) * np.pi / 4 + .39], (36, 46 if on else 42)); b.hurt and grimy(b, lambda P: np.where(P[:, 2] > TOP, TOP + 12, TOP), (.20 if b.state == 'damaged' else .30) if on else .36); on or all_burnt(b, .34, 9)
    for p, paint in smoke if on else (): p.paint = paint
    if b.state == 'ruin': yields(b, (-19, -7, 7, 19), (-19, -7, 7, 19), ((-1.5, -2.5, -4, -3.5), (-2, -3, -4, -3.6), (-3.6, -3.6, -3.4, -3), (-6, -4.5, -3.4, -2.4)), (0, 12, 34.8, 39, 51), 34.8, lambda x, y, h: (2.2 * h * (x < 0) - 2.2 * h * (x > 0) + 1.6 * hump(h) * (x > 10), -2.4 * hump(h) * (y < -10) + 1.2 * h))
    return b
def ringed(b, r, z, high, K, gap, cols=14):
    """The upright foot of the great dome, with the same ornament in its upper part"""
    a = (np.arange(cols) + .5) * 2 * np.pi / cols; net = np.array([[(r * math.cos(t), r * math.sin(t), h) for t in a] for h in (z, z + high)]); coat = patched(plastered(K['dome'], None, 6, 0, K['brick'], 1.06), K['dome']); band_ = lobed(*K['frieze'], z + high - 2.3, z + high, 2.5)
    def skin(c): coat(c); held = c.col.copy(); c.t = np.arctan2(c.L[:, 1], c.L[:, 0]) * r; band_(c); m = step(z + high - 2.4, z + high - 2.2, c.z)[:, None] * (high > 3); c.col = held * (1 - m) + c.col * m; c.lay(.4 * step(3, 0, c.z - z), K['dome'] * .45); gap and c.lay(np.max([step(q[3] * 1.3, q[3], np.linalg.norm(c.L - V(*q[:3]), axis=1)) for q in gap], 0), DARK * .6)
    b.add(soft(net, True), skin, fine=.9)
def low(house, state):
    K = HOUSES[house]; plain_ = plastered(K['wall'], 18, 7, .4, K['brick'], 1.18, 6.5, .3, .5); b, H = prepare(house, state, plain_); hurt, bare = H.get('hurt', []), not b.hurt; heaps(b, H.get('strewn', []), K['wall'] * .78); RING, TOP = 18.8, 22.7; stones = patched(coursed(K['wall'], 2.3, 4.8, 5, .12, .95, .6, 20, 1.18, seam=.13, hide=.40), K['wall'], 6, .8)
    coat = lambda c: (stones(c), c.lay(.42 * step(7, 2, c.z + 4 * (cloud(c.P, .16, 4, 2) - .5)) * (np.abs(c.N[:, 2]) < .6), K['wall'] * .54))
    if b.state == 'rubble': return fallen_low(b, K, coat)
    on = b.state != 'ruin'; z = (-2, RING); w = lambda s, x, k=True: opening(s, 15 + x, 3, 8.4, 12.6, 0., .7, deepset(3, 4.2, on and k), .0); holes = [w(0, -5.4), w(0, 5.4), w(1, -8.8), w(1, 8.2, False), w(2, -9), w(2, 0, False), w(2, 9), w(3, 8.6), w(3, -8.8, False)]
    doors = [opening(1, 15.2, 5.8, .1, 13.2, 0., 1.6, dark(5.8, 13.1, on), .0), opening(3, 15, 6.2, .1, 13.4, 0., .9, leaf(6.2, 13.3, 'ochre', 1, .6 if on else 0.), .5)]; holes, doors = left(SMALL, z, holes, hurt), spared(b, SMALL, z, doors, hurt); deep = RING - .6 if bare else 9
    skin = torn(coat, hurt, RING + 4, K['brick'], H.get('scars', [])) if b.hurt else coat; b.walls(SMALL, z, 1.3, holes + doors, hurt, low=deep, w=.4, paint=skin, inside=within(plastered(K['wall'] * .6, bare=.4), 99), sharp=1.4)
    sills(b, SMALL, z, holes, 0, K['cope'], .5, .6, .6); crown(b, K, hurt, RING, skin)
    since = len(b.pieces); P8 = [(13.4 * math.cos(a), 13.4 * math.sin(a)) for a in np.arange(8) * np.pi / 4 + np.pi / 8]; b.walls(P8, (RING - 2, TOP), 1.2, [opening(i, 5.13, 1.7, 20.1, 21.9, 0., .5, dark(1.7, 1.8, True), 0.) for i in (1, 3, 5, 7)] if on else [], [], paint=coat, w=.35, low=RING + 1); b.floor(shrink(P8, .9), TOP - .15, plastered(K['cope'] * .92, None, 5, .2, K['brick'], 1.))
    dome_(b, K, 10.9, TOP - .2, [(1.0, 0)] + [(s, h) for s, h in PROFILE[1:]], () if H.get('painted') else H.get('gap', ()), 12, 5, .30, .2); smoke = smoky(b, since, TOP - 2, TOP + 12, H.get('gap', ()), much=.16, grey=.15, spread=2.4)
    if H.get('sunk'): deep_, t = H['sunk']; moved(b, since, put((0, 0, -deep_)) @ put((0, 0, TOP), turned(*t)) @ put((0, 0, -TOP)))
    awning_(b, K, torn_=b.hurt)
    if b.hurt: b.floor(bitten(shrink(SMALL, 1.3), reach(hurt, deep, RING + 4, .9), 5), deep, gloom, fine=.4)
    if b.held: nailed(b, SMALL, z, holes[::2], bites=hurt, colour=rgb(118, 94, 60)); manned(b, [(-16.4, 13.6, -16.4, 3.8), (-16.4, -3.8, -16.4, -13.8), (16.4, -13.8, 16.4, -3.8), (16.4, 4.6, 16.4, 13.6)], 3)
    b.casts(shrink(SMALL, .8), (0, 18.4)); b.casts([(9.4 * math.cos(a), 9.4 * math.sin(a)) for a in np.arange(8) * np.pi / 4 + .39], (18, 31 if on else 27)); b.hurt and grimy(b, lambda P: np.where(P[:, 2] > 23, 35., 20.), .5 if on else .58)
    for p, paint in smoke: p.paint = paint
    if b.state == 'ruin': yields(b, (-15, -5, 5, 15), (-15.1, -5, 5, 14.9), ((-2, -3, -4.5, -3.5), (-3, -3, -4, -4), (-4, -3, -2.5, -2.5), (-5, -3.5, -2, -1)), (0, 9, 18.8, 23, 35), 18.8, lambda x, y, h: (1.8 * min(h, 1.5), -2. * hump(h) * (y < -8) + .8 * h), lambda x, y, z: ((z - 18.8) * .14, 0, -(z - 18.8) * (.30 if x > 0 else .10)))
    return b
def crown(b, K, hurt, z, paint):
    """The roof round the ring, and the four corners of the walls drawn up to points"""
    b.floor(bitten(shrink(SMALL, 1.2), [(x, y, r * .9) for x, y, r, h in hurt if h < z], 2), z - .1, plastered(K['cope'] * .86, None, 5, .2, K['brick'], 1.)); up = lambda a, c, t: unit(np.cross(V(*c) - V(*a), V(*t) - V(*a)))
    for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
        x, y, w = 15 * sx, 15 * sy - .1, 6.4
        if any(np.hypot(x - q[0], y - q[1]) < q[2] * .9 for q in hurt): continue
        C, A, B, T = V(x, y, z - .2), V(x - w * sx, y, z), V(x, y - w * sy, z), V(x, y, z + 4.1); I = V(x - 3 * sx, y - 3 * sy, z); mid = (C + A + B + T) / 4
        for ring in ((C, A, T), (B, C, T), (A, I, T), (I, B, T)): n = up(*ring); n = n if n @ (ring[0] - mid) > 0 else -n; b.add([face(np.array(ring if up(*ring) @ n > 0 else ring[::-1]), n)], paint, fine=1.)
def awning_(b, K, torn_=False):
    """Cloth in bright yellow and green over the door, a few stripes of orange; torn where it has burnt"""
    a = (14.9, -4.8, 17.4); cloth = stripes(a, (0, 1), 1.25, rgb(232, 200, 52), rgb(92, 138, 46))
    def worn_(c): cloth(c); c.lay(.8 * band(.26, .44, (c.L[:, 1] + 4.8) / 3.75 % 1, .03), rgb(214, 128, 62)); blotch(c, 1.06, .88, .3, 5); torn_ and c.lay(step(.60, .66, cloud(c.P, .5, 8, 2)), DARK); c.lies -= .6
    awning(b, a, (14.9, 5.4, 17.4), (6, 0), 3.4, worn_, 2, .3, .5, .9, 12, 4, pole=.22)
def fallen_tall(b, K, coat):
    """The front with the red frieze lies back on the heap, behind it the back wall with its gate still stands askew, and between them lies the dome, dented like a hat"""
    k = dict(coat=as_wall(coat, 13.6), brick=K['brick'], inside=as_wall(plastered(K['wall'] * .6, bare=.5, brick=K['brick']))); low_ = dict(k, coat=as_wall(coat)); F = [((-14, 16), (-17, 13))]; on = mound(b, F, [(1, -3, 17, 15, 8.5)], spoil(K['wall'] * .85, K['brick'], 3), level=1.4, seed=5)
    shard(b, at_wall((-16.4, -24), (19, -23.4), -38, -1.5, .2), [(0, 13), (3, 19), (8, 23.6), (20, 24.2), (28, 23), (35.4, 24.2)], [(5.6, 4.4, pane_of(2.5, 5, deepset(2.5, 5, False)))], **k, foot=-1, seed=5)
    shard(b, at_wall((18.6, 11), (-16.6, 14), 9, 1.5, 1.6), [(0, 4), (6, 7.4), (12, 12), (17, 17), (27, 18.6), (33, 15), (35, 11)], [(21.6, 0, dict(holes=[Opening(0, 0., 8.2, .1, 13.4, 4.1, None, 0., None)], fill=lambda b: leaf(8.2, 13.3, 'brown', 2), size=(11.2, 15.6), deep=1.4, one=rgb(132, 106, 92), two=rgb(160, 138, 118), edge=1.))], **low_, seed=6)
    shard(b, at_wall((18.6, -22.4), (18.2, 11), -7, 0, .4), [(0, 1), (5, 7), (11, 14.6), (15, 17), (19, 12), (26, 8), (33, 5)], (), **low_, seed=7); shard(b, at_wall((-16.6, 13.6), (-16.4, -23), -8, 0, .4), [(0, 14), (7, 15), (14, 11), (21, 17.4), (26, 14), (32, 6), (36.4, .8)], (), **low_, seed=8)
    skin = patched(plastered(K['dome'], None, 6, 0, K['brick'], 1.06), K['dome']); caved(b, (1, 1.6, 7), 13.4, lambda s: 8.6 * (1 - s ** 2.4) + .2, skin, ((3, -2, 7, 5.6), (-6, 4, 6, 2.2)), 10, 4, 7, .9, (-3, 1), .8)
    wood = rgb(104, 64, 34); boards_ = lambda c: (planks(wood, 1.7, 5, False)(c), blotch(c, 1.15, .7, .2, 6)); [b.box((-5, 5), (-5.6, 5.6), (0, .6), boards_, at=[put(at, turned(*t))], w=.1) for at, t in (((2, -27, 3), (('z', 8), ('x', 24))), ((3, 21, 3.4), (('z', -12), ('x', -22))))]
    sticks(b, on, [(-8, -2, 4, -11, 4, 13), (11, 6, 3, 15, 10, 10)]); all_burnt(b, .50, 11); b.soot = [(4, 2, 9, 6)]; grimy(b, 18, .34); stones(b, lambda x, y: on(x, y) if abs(x) < 17 and abs(y) < 16 else 0., [((-18, 19), (-22, 15))], (K['wall'] * .95, K['brick'], K['wall'] * .6), 6, (1.5, 3.8), seed=5, small=18, spread=7., scrap=11.); return b
def fallen_low(b, K, coat):
    """Low broken walls, in them the ring, askew, with the dome sunk into it like a bowl; one of the four points at its corners still stands, and the striped cloth lies before the door"""
    k = dict(coat=as_wall(coat), brick=K['brick'], inside=as_wall(plastered(K['wall'] * .6, bare=.5, brick=K['brick']))); F = [((-13, 13), (-13, 13))]; on = mound(b, F, [(-1, -1, 15, 15, 7.4)], spoil(K['wall'] * .85, K['brick'], 3), level=1.2, over=3., seed=6); hole = lambda x: (x, 8.4, pane_of(3, 4.2, dark(3, 4.2)))
    shard(b, at_wall((-15.2, -15.3), (15, -15.1), -5, -1, 5), [(0, 11), (4, 13.6), (13, 14.6), (21, 13.4), (26, 14), (30.2, 11)], [hole(9.6), hole(20.4)], **k, seed=4); shard(b, at_wall((15, -15.1), (15, 15), -4, 0, 5), [(0, 11), (6, 12.4), (12, 9), (18, 9.4), (25, 12), (30, 9)], (), **k, seed=5)
    shard(b, at_wall((15, 15), (-15, 15), 4, 0, 5), [(0, 9), (7, 11), (14, 9), (22, 11), (27, 15), (30, 18)], [hole(6)], **k, seed=6); shard(b, at_wall((-15, 15), (-15.2, -15.3), 2, 0, 5), [(0, 18.2), (2.4, 14.6), (8, 13.4), (16, 14.4), (24, 12), (30.3, 11)], [hole(23)], **k, seed=7)
    n = len(b.pieces); P8 = [(12.4 * math.cos(a), 12.4 * math.sin(a)) for a in np.arange(8) * np.pi / 4 + np.pi / 8]; b.walls(P8, (-3, 3.4), 1.2, [], [(12.4, 3, 6, -1)], paint=coat, w=.35, low=-1, inside=K['wall'] * .5); skin = patched(plastered(K['dome'], None, 6, 0, K['brick'], 1.06), K['dome'], 9); caved(b, (0, 0, 2.), 11.4, lambda s: 2.2 - 1.2 * s, skin, ((1, 0, 9.5, 4.2), (-5, 5, 4, -2.2), (6, -6, 4, -1.4)), 10, 4, 8, .7, (0, 0), .8); moved(b, n, put((-1, -1.4, 9), turned(('y', 12), ('x', 7))))
    a = (19, -3, 1.4); cloth = stripes(a, (.3, 1), 1.25, rgb(232, 200, 52), rgb(92, 138, 46)); g = np.random.default_rng(4); net = np.array([[(17 + 9 * u + 1.5 * v, -5 + 10 * v - 2 * u, max(.5, 2.6 - 2.4 * u) + g.uniform(-.3, .6)) for v in np.linspace(0, 1, 7)] for u in np.linspace(0, 1, 5)]); b.add(sheet_up(net), lambda c: (cloth(c), c.lay(step(.66, .72, cloud(c.P, .4, 8, 2)), DARK), blotch(c, 1., .7, .2, 4)))
    sticks(b, on, [(-8, 4, 0, -11, 9, 11), (8, 8, 0, 12, 12, 9), (16, -6, 0, 22, -9, .6)], .4); all_burnt(b, .30, 7); b.soot = [(4, 2, 9, 8), (-13, -12, 6, 8)]; grimy(b, 12, .4); stones(b, lambda x, y: on(x, y) if abs(x) < 15 and abs(y) < 15 else 0., [((-15, 15), (-15, 15))], (K['wall'], K['brick'], K['wall'] * .62), 6, (1.3, 3.2), seed=5, small=16, spread=7., scrap=10.); return b
