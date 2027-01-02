# The shop of the German maps (cbgshop): a narrow house of red boards over a blue ground floor, a curved gable with a round window and stone edges on both streets, and between them a grey-green slate roof.
# It is made with its ridge along X and then turned: what is its left here looks backwards in the game.
from houses.german_parts import *

H, TURN = (-18.8, 18.8, -16., 16.), put((0, 0, 0), turned(('z', 90)))
RED, BLUE, PALE_, SLATE_ = rgb(110, 57, 45), rgb(108, 140, 153), rgb(192, 186, 177), rgb(62, 72, 70)
EDGE_ = [(16.7, 29.5), (16.3, 31.4), (14.6, 32.8), (11.4, 33.9), (8.4, 35.6), (6.3, 38.2), (4.6, 41.6), (2.9, 43.9), (0, 44.3)]              # of its gables, half of it
# As cottage.py has them
WOUNDS = {
    'whole': {}, 'damaged': dict(walls=[(18.8, -16, 5., 20)], roof={'L': [(-7, 36.5, 5.2, 3.4)], 'R': [(1.5, 33.8, 4.6, 3.)], 'bites': [(17, -16.7, 29.5, 5)]}, sag=[(-17.6, 0), (-7, 1.6), (2, 3.4), (9, 2.6), (17.6, 0)], burnt=[(-8, -6, 37, 11), (12, 3, 34, 9), (16, 18, 26, 9), (0, -19, 24, 8), (-16, 12, 24, 8), (12, -18, 10, 7)]),
    'ruin': dict(walls=[(18.8, -16, 6.5, 17), (-7, 16, 4.5, 20)], roof={'L': [(-10, 34, 5.5, 4), (8, 36, 5, 3.2)], 'R': [(-11, 34, 5, 3.6), (8, 33.5, 5, 3.)], 'bites': [(-1, 0, 42.2, 6.5), (17, -16.7, 29.5, 7)]}, sag=[(-17.6, 0), (-9, 4), (0, 7.5), (8, 5.), (17.6, .5)], burnt=[(-4, 3, 38, 14), (14, 16, 24, 12), (-14, -6, 32, 11), (8, -19, 20, 11), (-16, 5, 18, 10), (16, -10, 22, 11), (2, 18, 10, 9), (-8, -18, 8, 9)])}

def openings(lost=0.):
    g = np.random.default_rng(6); glass, tall, dead = casement(3., 4.4, 2, 3), casement(6.4, 6.8, 4, 2, bars=(.70, .76, .76)), lambda w, h, q: burnt_out(w, h) if g.uniform() < lost else q
    def shop(c, u, v): tall(c, u, v); c.glow = c.glow * 1.25          # the one light on the ground floor that is never out
    gables = [hole(s, 16 + y, 3., z, 4.4, dead(3., 4.4, glass), .45, frame=.5) for s in (1, 3) for y in (-12.2, -6.1, 0, 6.1, 12.2) for z in (24.3, 15.3)] + [hole(s, 16 + y, 6.4, 4.9, 6.8, dead(6.4, 6.8, shop), .6, frame=.5) for s in (1, 3) for y in (-9.6, 9.6)] + [hole(s, 16., 4.6, 4.6, 9., door_, 1., arch=2.3, frame=.7) for s in (1, 3)]
    return gables + [hole(0, 18.8 + x, 3., z, 4.4, dead(3., 4.4, glass), .45, frame=.5) for x, z in ((-12, 24.3), (-4.8, 24.3), (-12.3, 15.3), (5.4, 15.3), (1., 4.8), (8.4, 4.8))] + [hole(2, 18.8 - x, 3., z, 4.4, dead(3., 4.4, glass), .45, frame=.5) for x, z in ((-12, 24.3), (-4.8, 24.3), (4.8, 24.3), (-12.3, 15.3), (5.4, 15.3), (-8.4, 4.8))]
def door_(c, u, v): a = np.abs(u - 2.3); c.lay(c.all, rgb(56, 78, 104), .6); c.col = c.col * (1 - .5 * np.exp(-(a / .13) ** 2) - .25 * step(.35, .6, np.abs(a - 1.15)) * (v < 6))[:, None]; c.lay(step(6.3, 6.6, v), rgb(62, 66, 74))
def boards(c, u=None, v=None):
    """Red boards with pale bands between the floors, blue ones on the ground floor with pale corner stones"""
    u = np.where(np.abs(c.LN[:, 0]) > .5, c.b, c.a) if u is None else u; v = c.c if v is None else v; low = v < 10.1; c.lay(c.all, RED, .9); c.lay(low * 1., BLUE); row = np.floor(v / 1.25); piece = np.floor(u / 7. + .37 * row); c.col = c.col * (.86 + .26 * dice(row, piece, 2))[:, None]; d = np.abs((v / 1.25 + .5) % 1 - .5) * 1.25; c.col = c.col * (1 - .30 * np.exp(-(d / .17) ** 2) + .08 * np.exp(-((d - .4) / .15) ** 2))[:, None]
    c.lay(np.maximum(band(9.7, 10.7, v, .1), band(19.2, 20.1, v, .1)), PALE_); c.col = c.col * (1 - .25 * np.maximum(band(9.2, 9.7, v, .12), band(18.7, 19.2, v, .12)))[:, None]; far = np.where(np.abs(c.LN[:, 0]) > .5, 16 - np.abs(u), 18.8 - np.abs(u)); q = np.floor(v / 1.5); c.lay(low * step(.1, -.1, far - 1.3 - .7 * (q % 2)) * (1 - .3 * np.exp(-(((v / 1.5 + .5) % 1 - .5) / .1) ** 2)), PALE_ * .95)
    if reveal(c): c.lay(c.all, PALE_ * .7)
def gable_face(c):
    """Boards, a pale edge of stone with a roll at each foot, a round window"""
    boards(c, c.b, c.c); flat = np.abs(c.LN[:, 0]) > .8; E = ashlar(PALE_ * .96, (2., 1.6), 5, .1); keep = c.col.copy(); E(c, c.b, c.a); c.col = mix(keep, c.col, (~flat) * 1.); line = np.array([(-y, z) for y, z in EDGE_] + EDGE_[-2::-1]); q = np.c_[c.b, c.c]; d = np.full(len(q), 99.)
    for a, e in zip(line, line[1:]): t = np.clip(((q - a) @ (e - a)) / ((e - a) @ (e - a)), 0, 1)[:, None]; d = np.minimum(d, np.linalg.norm(q - a - t * (e - a), axis=1))
    c.lay(flat * step(1.35, 1.2, d), PALE_ * .96); c.col = c.col * (1 - .22 * flat * band(1.3, 1.8, d, .12))[:, None]; c.lay(flat * band(29.4, 30.4, c.c, .1), PALE_); roll = np.hypot(np.abs(c.b) - 13.6, c.c - 31.6); c.lay(flat * step(1.8, 1.65, roll), PALE_ * .96); c.col = c.col * (1 - .4 * flat * np.exp(-((roll - 1.) / .18) ** 2))[:, None]
    r = np.hypot(c.b, c.c - 39.6); c.lay(flat * step(2.5, 2.3, r), PALE_); c.lay(flat * step(1.75, 1.6, r), rgb(74, 80, 92)); c.lay(flat * step(1.7, 1.6, r) * step(.3, .16, np.minimum(np.abs(c.b), np.abs(c.c - 39.6))), PALE_)
def slate(snow=1., hit=0.): return tiles_(SLATE_, 2.1, 1.9, 21, .15, True, SLATE_ * 1.15, snow, hit)

@seasons
def make(house, state):
    if state == 'rubble': return fallen()
    w = WOUNDS[state]; hurt, ruin = state != 'whole', state == 'ruin'; tile = slate(1., {'damaged': .5, 'ruin': .7}.get(state, 0.)); b = House('cbgshop', state, boards, {'damaged': 'DEBRIS01', 'ruin': 'A SIGN01,CBGSHOP,DEBRIS01,DEBRIS02,SIGN01'}.get(state, ''), 'SNDBG04,SNDBG1', soot=w.get('burnt', ()), bright=.95); b.on('body', lean=TURN); bites = w.get('walls', ())
    b.walls(box(*H), (-3, 29.8), 1., openings({'damaged': .3, 'ruin': .7}.get(state, 0.)), bites, paint=boards, trim=PALE_, fine=.85, **(dict(low=99) if not hurt else dict(inside=gloom)))
    b.box((-18.9, 18.9), (-16.7, -15.6), (28.6, 29.6), PALE_, w=.15, fine=.5) if not hurt else b.box((-18.9, 8 if ruin else 11), (-16.7, -15.6), (28.6, 29.6), PALE_, w=.15, fine=.5); ruin or b.box((-18.9, 18.9), (15.6, 16.7), (28.6, 29.6), PALE_, w=.15, fine=.5)
    since = b.now(); at = b.roofing((-17.5, 17.5), (-16.7, 16.7), (29.5, 42.2), tile, kick=None, wounds=w.get('roof', {}), r=.55, alike=False)
    # The two gables, each a plate with curved stone edges, and the windows in them
    for s in (1, -1):
        line = [(y, z) for y, z in EDGE_] + [(-y, z) for y, z in EDGE_[-2::-1]]
        if ruin and s > 0: line = line[:9] + [(-2.9, 43.9), (-4.2, 40.2), (-7.1, 38.1), (-7.8, 34.9), (-10.9, 33.6), (-12.2, 29.5)]          # one of its shoulders has come down
        b.add(solid([[(x, y, z) for y, z in line] for x in ((17.35, 19.8) if s > 0 else (-19.8, -17.35))], .22), gable_face, fine=1.05)
        for y in (-6.4, 0., 6.4):
            if ruin and s > 0 and y < -4: continue
            M = put((s * 19.8, y, 33.2), turned(('z', 0 if s > 0 else 180))) @ put((.22, 0, 0), np.array([(0, 0, 1), (1, 0, 0), (0, 1, 0)], float)); q = [(-1.6, -1.9), (1.6, -1.9), (1.6, 1.9), (-1.6, 1.9)]; paint = casement(3.2, 3.8, 2, 2) if not ruin else burnt_out(3.2, 3.8, 2, 2); b.share([panel(np.eye(4), q), rim(np.eye(4), q, .25)], lambda c: paint(c, c.a + 1.6, c.b + 1.9), [M], fine=1.7)
    face_ = lambda c: (c.lay(c.all, RED * .9)); hoods = [(5., 'R')] * (not hurt) + [(-11., 'L')] * (not ruin); hoods and b.shed([at(x, 33., k) for x, k in hoods], 7.2, 32.9, 36.1, .25, at.slant, tile, face_, (6.3, 34.5, 2.6, casement(6.3, 2.6, 4, 2)), over=.5, out=.6)
    bricks_ = ashlar(rgb(178, 168, 152), (2.2, 1.3), 5, .2); b.stack_of((10.8, 14.9), (3., 8.6), (32, 44.2 if not ruin else 40), bricks_)
    for x, y, h in ((-10.2, -10.4, 5.2), (-13.5, -10.4, 4.), (5.6, 11.8, 4.4), (2.9, 11.4, 3.6)): ruin and x > 0 or b.flue((x, y, 42.2 - abs(y) / at.slant), h, .85)
    sign(b)
    if hurt: b.sag(since, w['sag'], 29.5, 42.2); b.rooms(box(*H), .4, 10., 19.6)
    if hurt:
        tiles = slate(.5, .5); tiles.base = SLATE_ * .8; wood = lambda c: c.lay(c.all, RED * .8); b.strewn((-34, 35), (-35, 32), [H], 124 if ruin else 80, seed=9); b.litter((18.5, -16.5, 0), (6, 6), 12, wood, tiles, 2., seed=2, beams=4)
        if ruin: b.litter((-5, 17, 0), (8, 5), 10, wood, tiles, 1.6, seed=9, beams=4); b.litter((-20, -3, 0), (4, 8), 7, wood, tiles, 1.2, seed=8, slabs=1, beams=3)
    b.casts(box(-18.4, 18.4, -15.6, 15.6), (-1, 29)); b.casts_body([[(x, 16.3, 29), (x, 0, 41.8 - d), (x, -16.3, 29)] for x, d in w.get('sag', ((-17.4, 0), (17.4, 0)))]); [b.casts_body([[(x, y, z) for y, z in ((16.3, 29), (14, 32.6), (6, 38), (2.7, 43.6), (-2.7, 43.6), (-6, 38), (-14, 32.6), (-16.3, 29))] for x in q]) for q in ((17.6, 19.5), (-19.5, -17.6))]; b.casts(box(11, 14.7, 3.2, 8.4), (33, 43.5 - 4 * ruin)); return b

def sign(b):
    """Two plain boards on an iron arm over the corner of the street"""
    b.rod((-19.5, -3.1, 13.4), (-25.6, -3.1, 13.4), .2, IRON, 4)
    for x, z, a, h, colour, edge in ((-22.6, 11., 2.4, 1.7, rgb(214, 208, 192), rgb(70, 96, 70)), (-23.6, 7.7, 1.5, 1.2, rgb(70, 96, 70), rgb(206, 186, 112))): b.box((x - a, x + a), (-3.3, -2.9), (z - h, z + h), lambda c, colour=colour, edge=edge: (c.lay(c.all, edge), c.lay(step(.35, .5, c.edge), colour)), w=.06, fine=1.2)

def fallen():
    """The blue ground floor, and in it the slate roof, as it came down; a corner with a window still stands, and the curved gable leans on the heap"""
    bites = [(18.8, -16, 9, 3), (2, 16, 7, 4), (-18.8, 12, 6, 6)]; b = House('cbgshop', 'rubble', boards, 'DEBRIS01,DEBRIS02,PLANE01,ROOF', soot=[(-6, 4, 12, 13), (8, -8, 12, 12), (4, 14, 7, 10), (-14, -12, 7, 9), (16, 4, 8, 9), (-16, 12, 10, 8)]); b.on('body', lean=TURN); tile = slate(.8, .6); wood = lambda c: c.lay(c.all, RED * .8)
    b.walls(box(*H), (-3, 11.5), 1., openings(1.), bites, paint=boards, trim=PALE_, inside=gloom, fine=.85); b.rooms(box(*H), .4); up = [(-18.8, 2), (-18.8, -16), (-4, -16)]; b.walls(up, (11.2, 21.5), 1.5, [hole(0, 8, 3., 15.3, 4.4, burnt_out(3., 4.4), .45, frame=.5), hole(1, 6.4, 3., 15.3, 4.4, burnt_out(3., 4.4), .45, frame=.5)], [(-18.8, 2, 8, 12), (-4, -16, 7, 12)], closed=False, paint=boards, trim=PALE_, inside=gloom, fine=.85)
    b.heap((0, 0, 0), (17, 14), 10, lambda c: b.broken(c, tile), seed=4, n=14, fine=.8); since = b.now(); b.roofing((-15.5, 15.5), (-13, 13), (8.4, 20.5), tile, (7, 5), None, {'L': [(-5, 13, 4.5, 3.4)], 'R': [(5, 14, 5, 3.4)], 'bites': [(8, 0, 20.5, 5)]}, r=.55); b.sag(since, [(-15.6, 0), (-6, 2.5), (3, 7), (15.6, 4)], 8.4, 20.5)
    b.add(solid([[(x, y, z) for y, z in EDGE_[3:] + [(-y, z) for y, z in EDGE_[-2:4:-1]]] for x in (17.35, 19.8)], .22), gable_face, put((15, -5, 13.2), turned(('y', 62), ('z', 16))) @ put((-18.5, 0, -38)), fine=1.)
    for i, (at, r) in enumerate((((18, -15, 0), (7, 7)), ((-18, 11, 0), (6, 7)), ((2, 16, 0), (8, 5)))): b.litter(at, r, 9, wood, tile, 1.5, seed=20 + i, beams=3)
    b.strewn((-34, 35), (-35, 32), [H], 124, seed=10); b.casts(box(-18.4, 18.4, -15.6, 15.6), (-1, 8)); b.casts_body([[(x, 12, 8), (x, 0, h), (x, -12, 8)] for x, h in ((-9, 17), (3, 12), (10, 13))]); return b
