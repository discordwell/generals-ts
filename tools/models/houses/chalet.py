# The chalets of the Alpine maps: a tall house in dark red half-timber with heavy posts, under a steep roof of grey shingles, a brick chimney, a wooden deck with stairs at one end, a small porch at the other, a terrace with an awning at its side.
# Made with the ridge along X and then turned: what is ahead here lies to the left in the game.
from houses.german_parts import *

TURN = put((0, 0, 0), turned(('z', 90))); H = (-46., 30.9, -15.6, 19.)
POST, BEAM, LIME, SHINGLE, BRICK, DECK, TEAL = rgb(62, 44, 36), rgb(110, 68, 54), rgb(246, 236, 226) * 1.08, rgb(101, 108, 110), rgb(150, 86, 62), rgb(196, 142, 72), rgb(74, 124, 118)
WOUNDS = {
    'whole': {}, 'damaged': dict(walls=[(30.9, -15.6, 5.5, 20)], roof={'L': [(-12, 49, 6.6, 4.4), (20, 44, 4.4, 3.)], 'R': [(14, 47, 6, 4.4), (-27, 51, 5, 3.4)], 'bites': [(32, -17, 38, 6)]}, sag=[(-48.5, 0), (-28, 4), (-8, 11), (8, 15), (32.7, 16)], burnt=[(-14, -14, 46, 12), (11, 16, 42, 11), (12, -25, 50, 10), (14, 30, 28, 11), (16, 17, 23, 8), (-18, 10, 26, 8), (0, -47, 26, 9)]),
    'ruin': dict(walls=[(30.9, -15.6, 8, 13), (-14, 19, 6, 18), (-46, 2, 6, 16)], roof={'L': [(-20, 35, 7.5, 5), (12, 36, 7, 4.4)], 'R': [(-8, 34.5, 8, 5), (20, 35, 6, 4)], 'bites': [(3, 1.5, 43, 8), (32, -17, 30, 9), (-48, 20, 30, 7)]}, sag=[(-48.5, 4), (-26, 6.5), (0, 9.5), (18, 7), (32.7, 9)], top=30.4, rise=(30., 43.), burnt=[(-10, -16, 34, 14), (4, 2, 36, 15), (14, 24, 30, 12), (16, -22, 24, 10), (-14, -40, 24, 11), (-20, 14, 22, 10), (0, -47, 22, 9), (-19, -10, 14, 8), (16, 6, 12, 8)])}

def shingles(snow=.55, hit=0.): snow = max(snow, .9 * WINTER[0]); return tiles_(SHINGLE, 2.3, 2.1, 31, .2, True, SHINGLE * .95, snow, hit)          # less snow lies on them than on tiles, in the original too
LONG, POSTS = (-41.5, -33., -19.6, -8., .4, 15.8, 24.6), (-45.6, -24.8, 7.6, 30.5)
def openings(lost=0.):
    g = np.random.default_rng(8); glass = casement(5., 4.4, 4, 2, bars=(.92, .88, .82)); dead = lambda: burnt_out(5., 4.4, 4, 2) if g.uniform() < lost else glass
    return [hole(0, 46 + x, 5., z, 4.4, dead(), .4) for x in LONG for z in (32.4, 21.6)] + [hole(2, 30.9 - x, 5., z, 4.4, dead(), .4) for x in LONG for z in (32.4, 21.6)] + [hole(2, 30.9 + 7.6, 5.4, 9.2, 8.4, leaf, .7)] + [hole(1, 15.6 + y, 5., z, 4.4, dead(), .4) for y in (-9.5, -2.2, 5., 12.4) for z in (32.4,)] + [hole(1, 15.6 + y, 5., 21.6, 4.4, dead(), .4) for y in (-9.5, 14.)] + [hole(1, 15.6 + 6.5, 4., 20., 8., leaf, .5)] + [hole(3, 19. - y, 5., z, 4.4, dead(), .4) for y in (-9.5, -2.2, 5., 12.4) for z in (32.4, 21.6)]
def leaf(c, u, v): c.lay(c.all, BEAM * .9); c.col = c.col * (1 - .35 * step(.3, .15, np.abs(u - 2.)))[:, None]; c.lay(step(4.4, 4.7, v) * step(.3, .5, np.minimum(u, 4 - u)), rgb(80, 86, 94))
def storeys(long, rows, posts, half=17.3):
    """Three floors: below crosses and no windows, above a row of windows each between short posts, slanting beams below them"""
    out = [(0, z, long, z, .5) for z in (5., 10.3, 15.6, 18.6, 26.4, 29.4, 36.8)]; n = max(3, round(long / 6)); p = np.linspace(0, long, n + 1)
    for a, e in zip(p, p[1:]): m = (a + e) / 2; out += [(a, 5, m, 10.3, .38), (m, 10.3, e, 5, .38), (a, 15.6, m, 10.3, .38), (m, 10.3, e, 15.6, .38), (a, 5, a, 15.6, .4)]
    for z, (lo, hi) in ((21.6, (15.6, 26.4)), (32.4, (26.4, 36.8))):
        for a in rows.get(z, ()): out += [(a + k * 3., lo, a + k * 3., hi, .42) for k in (1, -1)] + [(a - 3, lo, a, lo + 3, .34), (a + 3, lo, a, lo + 3, .34), (a - 2.6, z + 2.6, a + 2.6, z + 2.6, .36)]
    return out
def walls_paint(rows):
    P = flatly(box(*H)); by = {}
    for q in rows: by.setdefault(q.side, {}).setdefault(round((q.low + q.high) / 2, 1), []).append(q.at)
    lime = stucco(LIME, seed=7); rough = fieldstone(rgb(158, 150, 138), 2.4, 5); base = framed(sides_of(box(*H), {i: storeys(np.linalg.norm(P[(i + 1) % 4] - P[i]), by.get(i, {}), ()) for i in range(4)}), lime, BEAM)
    def paint(c):
        base(c)
        if reveal(c): return
        u = np.where(np.abs(c.LN[:, 0]) > .5, c.b, c.a); m = step(4.6, 4.4, c.c); keep = c.col.copy(); rough(c, u, c.c); c.col = mix(keep, c.col, m); c.lay(band(4.4, 5.2, c.c, .1), POST)
    return paint
def gable(y0, y1, mid, z0, z1, inner=2.2):
    """The beams of the triangle, and a border where the roof stands over it"""
    def paint(c):
        stucco(LIME, seed=7)(c); w = (y1 - y0) / 2; q = [(y0, z0 + .4, y1, z0 + .4, .7)] + [(mid - w * (1 - t), z0 + (z1 - z0) * t, mid + w * (1 - t), z0 + (z1 - z0) * t, .45) for t in (.22, .52, .72)] + [(mid + k * a, z0, mid + k * a, z0 + (z1 - z0) * (1 - a / w), .45) for k in (1, -1) for a in (w * .2, w * .55)] + [(mid + k * w * .55, z0 + .4, mid + k * w * .2, z0 + (z1 - z0) * .22, .36) for k in (1, -1)] + [(mid + k * w, z0, mid, z1, .8) for k in (1, -1)] + [(mid + k * w * .5, z0 + (z1 - z0) * .22, mid + k * w * .2, z0 + (z1 - z0) * .5, .36) for k in (1, -1)]; timber(c, np.ones(len(c.b)), c.b, c.c, q, BEAM)
    return paint

def porch(b, tile, burnt=False):
    """The small house at one end"""
    lime, rough = stucco(LIME, seed=7), fieldstone(rgb(158, 150, 138), 2.4, 5)
    def side(c): lime(c); u = np.where(np.abs(c.LN[:, 0]) > .5, c.b, c.a); keep = c.col.copy(); rough(c, u, c.c); c.col = mix(keep, c.col, step(4.2, 4., c.c)); timber(c, np.ones(len(u)), u, c.c, [(-60, 4.4, 30, 4.4, .45), (-60, 10.9, 30, 10.9, .5), (-56., 4, -56., 11, .5), (-46.5, 4, -46.5, 11, .5), (-6.2, 4, -6.2, 11, .5), (10.6, 4, 10.6, 11, .5), (-56, 4.4, -47, 10.9, .4)], BEAM)
    b.walls([(-45.6, -6.7), (-56.4, -6.7), (-56.4, 11.), (-45.6, 11.)][::-1], (-3, 11.4), .8, [hole(1, 8.9, 5., 4.4, 8.4, leaf, .6)], closed=False, paint=side, fine=.8)
    for x, n in ((-56.3, V(-1., 0, 0)),): b.add([face(np.array([(x, 11.9, 11), (x, -7.5, 11), (x, 2.2, 22.9)]), n)], lambda c: (lime(c), timber(c, np.ones(len(c.b)), c.b, c.c, [(-7, 11.2, 11, 11.2, .5), (-3, 15, 7.5, 15, .4), (2.1, 11, 2.1, 22, .4), (-4, 11.2, 2, 15, .36), (8.5, 11.2, 2.2, 15, .36)], BEAM)), fine=.9)
    b.roofing((-58.4, -45.8), (-7.6, 12.), (11.3, 23.2), tile, kick=None, r=.5)

def deck(b, broken=False):
    """Two platforms on posts with boards across, stairs down to the ground, a railing round all of it"""
    wood = lambda c: (c.lay(c.all, DECK, .9), c.__setattr__('col', c.col * (.9 + .18 * dice(np.floor(c.a / 1.3), 0 * c.a, 5) - .25 * np.exp(-(((c.a / 1.3 + .5) % 1 - .5) * 1.3 / .14) ** 2))[:, None])); leg = DECK * .62
    b.box((30.8, 43.8), (-4.5, 19.2), (15., 15.8), wood, w=.12, fine=.8); b.box((31, 44.2), (-24.2, -13.4), (10., 10.8), wood, w=.12, fine=.8)
    for i in range(4): b.box((32, 43), (-6.7 - 2.3 * i, -4.3 - 2.3 * i), (14.1 - 1.1 * i - .7, 14.3 - 1.1 * i), wood, w=.1, fine=.7)
    for i in range(8): b.box((31. - 1.4 * (i + 1), 31.2 - 1.4 * i), (-23.8, -16.2), (9.4 - 1.25 * i - .6, 9.6 - 1.25 * i), wood, w=.1, fine=.7)
    for x, y, h in ((43.2, 18.4, 15.2), (43.2, 7, 15.2), (43.2, -4, 15.2), (43.4, -13.8, 10.2), (43.4, -23.6, 10.2), (32, -23.6, 10.2)): b.box((x - .55, x + .55), (y - .55, y + .55), (-3, h), leg, w=.12, fine=.5)
    b.balustrade([(31.5, 18.8, 15.7), (43.4, 18.8, 15.7), (43.4, -4.2, 15.7), (43.8, -13.6, 10.7), (43.8, -23.8, 10.7), (31, -23.8, 10.7), (19.8, -23.8, .6)], 4.4, boards=DECK, gap=7.)

def terrace(b, hurt=False):
    """Stone steps on three sides with a red carpet, above them a green awning on two posts"""
    rough = fieldstone(rgb(176, 170, 158), 2.2, 9)
    for i, (o, h) in enumerate(((0, 1.7), (1.5, 3.4), (3., 5.))): b.box((-22.6 + o, 8 - o), (18.8, 32 - o), (-2, h), lambda c: (rough(c), c.lay((c.N[:, 2] > .8) * step(5.2, 5., np.abs(c.a)) * (c.b > -99), rgb(150, 42, 40))), w=.2, fine=.8)
    if hurt: b.bar((-19, 22, 5.4), (3.4, 23.4, 6.6), [(-3.2, -.2), (3.2, -.2), (3.2, .25), (-3.2, .25)], TEAL * .8, w=.1); return
    awning(b, [(3.6, 25.6, 14.3), (-18.6, 25.6, 14.3), (-18.6, 18.7, 19.7), (3.6, 18.7, 19.7)]); b.rods([((x, 24., 4.8), (x, 24., 14.8)) for x in (-17.6, 2.6)], .38, POST, 6)
def awning(b, pts): b.slope(pts, lambda c: (c.lay(c.all, TEAL, .85), c.__setattr__('col', c.col * (.94 + .1 * ridges(c.a, 3.6))[:, None]), c.lay(step(.9, .7, c.b), rgb(226, 220, 204)), c.__setattr__('lies', c.lies + .5)), edges=(0, 1, 3), fine=1., thick=.5)

@seasons
def make(house, state):
    if state == 'rubble': return fallen()
    w = WOUNDS[state]; hurt, ruin = state != 'whole', state == 'ruin'; tile = shingles(hit={'damaged': .16, 'ruin': .3}.get(state, 0.)); top = w.get('top', 37.6); rows = [q for q in openings({'damaged': .35, 'ruin': .85}.get(state, 0.)) if q.high < top - .5]; b = House(house, state, stucco(LIME), {'whole': 'STAIRS', 'damaged': 'DEBRIS01,STAIRS', 'ruin': 'CBECHALET01,DEBRIS01,PLANE01,PLANE02,STAIRS'}[state], 'SNDBG03', soot=w.get('burnt', ()), points=640, bright=.99); b.char *= .68 if not ruin else .55; b.on('body', lean=TURN); bites = w.get('walls', ())
    b.walls(box(*H), (-3, top), 1., rows, bites, paint=walls_paint(rows), fine=.95, **(dict(low=99) if not hurt else dict(inside=gloom)))
    heavy = lambda c: (c.lay(c.all, POST), c.lay(.35 * cloud(c.P, .5, 3, 2), POST * 1.5)); stands = lambda x, y, h: all(math.hypot(x - q[0], y - q[1]) > q[2] * 1.05 for q in bites)
    for y, out in ((H[2], -.45), (H[3], .45)):
        for x in POSTS: stands(x, y, 30) and b.box((x - .9, x + .9), sorted((y - out, y + out)), (4.6, top - .4), heavy, w=.14, fine=.5)
        for z in (15.4, 26.6):
            for a, e in zip(POSTS, POSTS[1:]): z < top and all(stands(x, y, z) for x in np.linspace(a, e, 7)) and b.box((a, e), sorted((y - out, y + out * .8)), (z - .5, z + .5), heavy, w=.12, fine=.5)
    brick_ = bricks(BRICK, (2.2, 1.1)); deck(b, ruin); terrace(b, ruin); porch(b, tile)
    eave, high = w.get('rise', (37.3, 65.4)); since = b.now(); b.roofing((-48.3, 32.5), (-17.6, 20.7), (eave, high), tile, kick=None, wounds=w.get('roof', {}), r=.6, fine=1.1, alike=False); beams = gable(-15.6, 19., 1.55, eave, high - 2)          # in the ruin it lies nearly flat on the lower floors
    for x, n in ((30.8, V(1., 0, 0)), (-45.9, V(-1., 0, 0))):
        b.add([face(np.array([(x, -17, eave), (x, 20, eave), (x, 1.55, high - 1)])[::1 if n[0] > 0 else -1], n)], beams, fine=.9)
        for y, z, a, h in ((-4.4, 46.6, 3., 4.), (7.5, 46.6, 3., 4.), (1.5, 54.8, 3.6, 3.6)) if not ruin else (): M = put((x + n[0] * .22, y, z), np.array([(0, 0, n[0]), (n[0], 0, 0), (0, 1, 0)], float)); q = [(-a / 2, -h / 2), (a / 2, -h / 2), (a / 2, h / 2), (-a / 2, h / 2)]; b.share([panel(np.eye(4), q), rim(np.eye(4), q, .25)], (lambda g, a, h: lambda c: g(c, c.a + a / 2, c.b + h / 2))((burnt_out if hurt else casement)(a, h, 2, 2) if z < 50 else lambda c, u, v: (c.lay(c.all, BEAM * 1.1), c.__setattr__('col', c.col * (1 - .3 * np.exp(-(((u / 1.2 + .5) % 1 - .5) / .12) ** 2))[:, None])), a, h), [M], fine=1.5)
        for s, y in ((1, 20.6), (-1, -17.5)): b.bar((x + n[0] * 1.4, y, eave - .3), (x + n[0] * 1.4, 1.55, high - .4), [(-.3, -1.1), (.3, -1.1), (.3, .2), (-.3, .2)], POST, w=0, fine=.5)
    if hurt: b.sag(since, w['sag'], eave, high)
    b.stack_of((15.8, 21.), (-7.6, -2.5), (48, 69 if not hurt else 60) if not ruin else (20, 41), brick_); ruin or awning(b, [(36., 1.2, 23.4), (36., 13.8, 23.4), (31, 13., 27.8), (31, 2., 27.8)])
    if hurt:
        tiles = shingles(.4, .2); tiles.base = SHINGLE * .8; lime = stucco(LIME * .75); b.rooms(box(*H), 5., 15.6, 26.4, less=1.6); b.strewn((-60, 52), (-44, 40), [H, (30, 44, -24, 20), (-57, -45, -7, 11), (-23, 8, 18, 32)], 156 if ruin else 105, seed=13); b.litter((31, -14, 0), (5, 6), 10, lime, tiles, 1.8, seed=2, beams=5); b.litter((-34, -17, 0), (8, 4), 8, lime, tiles, 1.2, seed=5, beams=3)
        if ruin: b.litter((-14, 20, 0), (8, 4), 9, lime, tiles, 1.6, seed=9, beams=4); b.litter((-47, -11, 0), (5, 6), 9, lime, tiles, 1.6, seed=12, beams=4)
    b.casts(box(H[0] + .4, H[1] - .4, H[2] + .4, H[3] - .4), (-1, top - .6)); b.casts(box(-56, -46, -6.3, 10.6), (-1, 15)); b.casts(box(-22, 7.4, 19, 29), (-1, 4.6)); b.casts(box(31.4, 43.4, -4, 18.6), (14.8, 15.6)); b.casts(box(16, 20.8, -7.4, -2.7), (50, 68 - 9 * hurt) if not ruin else (30, 40)); b.casts_body([[(x, 20, eave), (x, 1.55, high - .8 - d), (x, -17, eave)] for x, d in w.get('sag', ((-48, 0), (32.2, 0)))]); return b

def fallen():
    """The steep roof has sunk to the ground and still shows its half-timbered gable; beside it brown rubble with a beam and a piece of the awning, the steps with the red carpet, the deck half down"""
    b = House('cbchalet', 'rubble', stucco(LIME), 'DEBRIS01', soot=[(-10, -26, 20, 12), (2, 0, 16, 13), (-6, 18, 12, 12), (14, -24, 8, 9), (12, 24, 8, 10), (-18, 24, 6, 8), (4, -47, 14, 7)], points=640); b.on('body', lean=TURN); rows = openings(1.); tile = shingles(.5, .3); lime = stucco(LIME * .7)
    b.walls([(30.9, -14), (30.9, 19), (6, 19)], (-3, 17.), 1., [q._replace(side=0, at=q.at - 1.6) for q in rows if q.side == 1 and q.high < 16], [(30.9, -14, 9, 5), (6, 19, 13, 3), (30.9, 8, 5, 12)], closed=False, paint=walls_paint(rows), inside=gloom, fine=.95); b.walls([(-20, -15.6), (30.9, -15.6)], (-3, 9.), 1., (), [(-20, -15.6, 12, 1), (10, -15.6, 11, 2)], closed=False, paint=walls_paint(rows), inside=gloom, fine=.95)
    b.heap((14, 2, 0), (17, 15), 13, lambda c: b.broken(c, tile), seed=3, n=15, fine=.8); b.heap((-6, -17, 0), (21, 10.5), 13, lambda c: b.broken(c, tile), seed=8, n=16, fine=.9); since = b.now(); y0, y1, mid = -14., 20.2, 3.1
    b.roofing((-48.3, 22), (y0, y1), (1.6, 31), tile, kick=None, wounds={'R': [(-12, 17, 6.5, 5)], 'L': [(-22, 14, 6, 4.4), (4, 18, 7, 5)], 'bites': [(12, mid, 31, 9), (22, y1, 2, 9), (22, y0, 2, 8)]}, r=.6, fine=1.1); b.add([face(np.array([(-46, y1 - .8, 1.6), (-46, y0 + .8, 1.6), (-46, mid, 30)]), V(-1., 0, 0))], gable(y0 + 2, y1 - 2, mid, 2., 28.6), fine=.9); [b.bar((-47.6, y, 1.6), (-47.6, mid, 30.6), [(-.3, -1.1), (.3, -1.1), (.3, .2), (-.3, .2)], POST, w=0, fine=.5) for y in (y0, y1)]; b.sag(since, [(-48.4, 0), (-30, 3.5), (-8, 11), (8, 15), (22.2, 15)], 1.6, 31)
    wood = lambda c: c.lay(c.all, DECK * .8); b.add(solid([[(x, y, z) for x, y in ((-6, -10), (6, -10), (6, 9), (-6, 9))] for z in (-.4, .4)], .1), wood, put((36.5, 8, 6.6), turned(('y', 34), ('z', 6)))); [b.box((x - .55, x + .55), (y - .55, y + .55), (-3, h), DECK * .6, w=.12, fine=.5) for x, y, h in ((43.2, 18.4, 8), (43.2, 7, 5), (43.2, -23.6, 9))]; terrace(b, True)
    b.bar((-16, -19, 3), (2, -14, 19), [(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)], DECK * .8, w=.1, fine=.6); b.bar((-2, -20, 9.6), (9, -15, 13), [(-3, -.2), (3, -.2), (3, .25), (-3, .25)], TEAL * .8, w=.1, fine=.8); b.litter((-4, -17, 9), (17, 8), 11, lime, tile, 2.4, (1.4, 3.4), 11, 7, 1); b.litter((15, 3, 10), (13, 11), 10, lime, tile, 2.4, (1.4, 3.4), 12, 7, 2)
    for i, (at, r) in enumerate((((28, -17, 0), (8, 6)), ((-50, 2, 0), (4, 11)), ((38, -12, 0), (6, 8)))): b.litter(at, r, 9, lime, tile, 1.5, seed=20 + i, beams=4)
    b.strewn((-60, 52), (-44, 40), [H, (-23, 8, 18, 32)], 162, seed=14); b.stack_of((15.8, 21.), (-7.6, -2.5), (0, 16), bricks(BRICK, (2.2, 1.1))); b.casts(box(-20, H[1] - .4, H[2] + .4, H[3] - .4), (-1, 6)); b.casts_body([[(x, y1 - 1, 1.6), (x, mid, h), (x, y0 + 1, 1.6)] for x, h in ((-47, 29.5), (-30, 26), (-8, 18), (8, 14), (18, 13))]); return b
