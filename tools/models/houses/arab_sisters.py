# The sisters of five low houses of the old town (arab_courts.py), which stand beside them in the same streets: the same walls, other colours, and two or three things of their own, so that no street has one house twice:
#   cbthouse11 (MogadishuHouse11)   as 06, but a red edge, a roof of grey earth, brown doors and reddish cloth in its arches
#   cbthouse05 (MogadishuHouse05)   as 10 turned round: blue doors, blue tiles at its foot, a brown roof
#   cbthouse09 (MogadishuHouse09)   as 04, but pale, red tiles on its pillars, brown doors
#   cbthouse12 (MogadishuHouse12)   as 07, but pale with a red edge, brown doors and roofs of grey earth
#   cbthouse03 (MogadishuHouse03)   as 08, but of brown sandstone and with a brown roof
import importlib.util
from houses import arab_courts as courts, arab_rubble
from houses.arab_courts import *

RED, ROSE, SAND_, GREY_EARTH = rgb(98, 66, 56), rgb(146, 122, 102), rgb(178, 153, 106), rgb(98, 95, 72)
def russet(c):
    """Tiles of two dull reds round the arches, with a dark line along them"""
    glazed_tiles(rgb(92, 50, 42), rgb(142, 110, 92), 2.4, 1.15)(c); c.lay(step(.75, .6, c.edge), rgb(40, 24, 22)); c.lay(.6 * band(.75, 1.15, c.edge, .06), rgb(160, 126, 104)); c.lies -= .6
def brown_(w, h, W, H, **k): return gate(w, h, W, H, 'brown', **k)
def arches(w, h, apart, W, H, n=2): return dict(arcade(w, h, apart, W, H, n), skin=russet, fill=lambda b: screen(w, h, (.50, .36, .28), False))
def pair_(light=True): return dict(twin(light), fill=lambda b: lattice(4.3, 8.4, light and b.state != 'ruin'))
@functools.cache
def in_sand(fill):
    """The same niche, and all in it of brown stone and old wood"""
    def tinted(c, u, v): fill(c, u, v); c.col = c.col * V(.86, .70, .52)
    return tinted
@functools.cache
def rosy(wide, high):
    """What closes the two arches of the low wing of the house 09: a lattice of red and cream tiles, warm as the gate beside it"""
    def fill(c, u, v):
        a, h = (np.abs((q / 2.4) % 1 - .5) * 2 for q in (u, v)); c.lay(c.all, rgb(206, 128, 104)); c.lay(.92 * step(.58, .38, np.abs(a + h - 1)), rgb(244, 214, 176)); c.lay(.9 * step(.36, .2, np.maximum(a, h)), rgb(140, 54, 44)); blotch(c, 1.06, .86, .2, 4); c.lay(.35 * step(high * .7, high, v), rgb(84, 48, 40)); c.lay(.7 * step(.7, .3, np.minimum(u, wide - u)), rgb(64, 38, 32)); c.lies -= 1
    return fill
LOBES = rgb(118, 54, 50), rgb(242, 232, 214), rgb(212, 172, 156)
def hood(b, places, wide, deep, drop=0.):
    """The small roof of scalloped tiles, pink and white, over a gate of the house 09"""
    def skin(c): c.t = c.a * 1.; over = np.abs(c.LN[:, 1]) > .7; lobed(*LOBES, 0., 3.2, 1.95, lambda c: np.where(over, c.c / deep, (c.b + 3.3) / 3.1) * 3.2)(c); c.lay(.5 * (c.LN[:, 1] < -.7), DARK)
    b.share(solid([[(x, y, o) for o, y in ((-.3, -.2), (deep, -.2), (deep, -3.3), (-.3, -3.3))] for x in (-wide / 2, wide / 2)], .15), skin, places, fine=1.3)
def shaded(b, places, wide=5.8, out=3.1, drop=2.7):
    """The little awnings of the house 09, yellow and green, over the small windows beside its gates. places: matrices, the middle of the upper edge at the wall"""
    def cloth(c): t = c.a / 1.9 % 1; c.lay(c.all, rgb(226, 166, 50), .95); c.lay(band(.28, .72, t, .05), rgb(64, 116, 44)); blotch(c, 1.05, .85, .4, 4); c.lay(.6 * (c.LN[:, 1] < -.5), DARK)
    b.share(solid([[(x, y, o) for o, y in ((-.1, 0), (out, -drop), (out, -drop - .7), (out - .25, -drop - .6), (-.1, -.3))] for x in (-wide / 2, wide / 2)], .06), cloth, places, fine=1.2)
def blue_step(b, x, y):
    """The step of patterned tiles before the blue gate of the house 05: blue and white, each in a frame of cream"""
    def paint(c):
        u, v = ((((q - o) / 5.33) % 1 - .5) * 5.33 for q, o in ((c.x, x[0]), (c.y, y[0]))); a, h = np.abs(u), np.abs(v); m = np.maximum(a, h); c.lay(c.all, rgb(206, 188, 142)); c.lay(step(2.32, 2.2, m), rgb(104, 122, 158)); r_ = np.hypot(a, h); star = step(.34, .2, np.abs(r_ - 1.35 - .45 * np.cos(4 * np.arctan2(h, a)))); c.lay(.85 * star * (m < 2.2), rgb(206, 208, 200)); c.lay(.85 * step(.62, .5, r_), rgb(206, 208, 200)); c.lay(.6 * step(.55, .42, np.hypot(a - 1.75, h - 1.75)), rgb(62, 78, 118)); blotch(c, 1.05, .86, .2, 4); c.lay(.34 * step(.5, .7, cloud(c.P, .12, 3, 3)), EARTH * .9); c.col = c.col * .66; c.lies += .1
    b.slab(box(*x, *y), .5, 1.5, paint, w=.15, fine=1.15)
def again(house, **new): return dict(courts.HOUSES[house], like=house, **new)
def turned_in(house, block, **new): return dict(courts.HOUSES[house]['blocks'][block], **new)
HOUSES = {
    'cbthouse11': again('cbthouse06', wall=PALE_ * 1.2, tiles=(RED, ROSE), blocks=[turned_in('cbthouse06', 0, tar=GREY_EARTH, open=[
        (0, -18.5, 1.5, pair_()), (2, 12.5, 0, arches(14, 14.4, 17, 36, 18.6)), (4, 0, 0, brown_(10.6, 13.6, 17, 18.6)), (4, -17, 6.4, grated()), (4, 16.4, 6.4, grated()), (4, 25.4, 9.3, four()), (3, 2, 0, blind(13, 15, 19, 18.6)), (5, 0, 0, brown_(10.6, 13.6, 17, 18.6)), (5, 13.4, 6.4, grated()), (5, -13.4, 6.4, grated(False))])]),
    'cbthouse05': dict(like='cbthouse05', wall=SANDY * 1.06, bare=.45, brick=rgb(150, 110, 74), blocks=[dict(plan=CUBE(-22.4, 22.2, -13.4, 26.9), roof=35.5, top=39.5, tar=rgb(122, 92, 54), foot=8, open=[
        (0, 4.5, 0, gate(11.4, 15.6, 17, 20.2)), (0, 5, 20.8, great()), (0, -14.4, 8.8, great()), (0, -14.6, 28.4, four()), (1, 6.5, 0, gate(8.6, 14.6, 14, 18.8)), (1, -3.8, 25.2, four()), (1, 16.3, 25.2, four()),
        (2, 0, 0, gate(12.4, 18, 20.4, 24)), (2, 15.3, 17.6, great()), (2, -15.1, 17.6, great()), (2, 15.3, 11, four()), (2, -15.1, 11, four()), (3, 6.5, 0, gate(8.6, 14.6, 14, 18.8)), (3, 16.6, 25.2, four()), (3, -3.6, 25.2, four())])]),
    'cbthouse09': again('cbthouse04', wall=PALE_ * 1.32, tiles=(RED * 1.06, ROSE * 1.06), blocks=[
        turned_in('cbthouse04', 0, tar=GREY_EARTH, open=[(s, x, low, K) for s, x, low, K in courts.HOUSES['cbthouse04']['blocks'][0]['open'] if K.get('size') != (14.2, 21.4)] + [(s, -13.5, 0, brown_(10, 17.6, 14.2, 21.4, fan=.62, cut=(rgb(96, 70, 62), rgb(196, 178, 160), rgb(138, 104, 92)))) for s in (0, 2)]), turned_in('cbthouse04', 1, tar=GREY_EARTH, open=[(s, x, low, dict(K, skin=plastered(PALE_ * 1.28, seed=9, bare=.2, gain=1.15), deep=.4, fill=lambda b: sunny(rosy(11, 12.6), 1.5)) if len(K['holes']) == 2 else K) for s, x, low, K in courts.HOUSES['cbthouse04']['blocks'][1]['open']])]),
    'cbthouse12': again('cbthouse07', wall=PALE_ * 1.17, tiles=(RED, ROSE), blocks=[
        turned_in('cbthouse07', 0, tar=GREY_EARTH, open=[(0, -23, 0, brown_(10.6, 13.6, 17, 18.6)), (0, -7.4, 6.4, grated()), (0, 2.8, 9.3, four()), (0, -38.6, 6.4, grated()), (0, -48.6, 9.3, four()), (2, -3.6, 1.5, pair_()), (4, -35, 0, arches(14, 14.4, 17, 37, 18.6)), (5, -9, 0, blind(13, 15, 19, 18.6))]),
        turned_in('cbthouse07', 1, tar=GREY_EARTH * 1.06, open=[(0, 31, 0, brown_(12.4, 18, 20.4, 24)), (0, 15.8, 17.6, great()), (0, 46.2, 17.6, great()), (0, 15.8, 11, four()), (0, 46.2, 11, four()), (1, -6, 0, brown_(8.6, 12.6, 13, 16.6)), (1, -15.4, 21.6, four()), (1, 3.4, 21.6, four()), (2, 31, 0, brown_(11.4, 15, 17, 19.6)), (2, 30, 20.6, great()), (2, 45.6, 9, great()), (2, 45.4, 26, four(False)), (3, -18, 26, four())])]),
    'cbthouse03': again('cbthouse08', wall=SAND_, brick=rgb(150, 124, 86), blocks=[turned_in('cbthouse08', 0, tar=rgb(116, 90, 56), open=[(s, x, low, dict(K, one=SAND_ * .9, two=SAND_ * 1.06, fill=lambda b, f=K['fill']: in_sand(f(b)))) for s, x, low, K in courts.HOUSES['cbthouse08']['blocks'][0]['open']])]),
}
HURT = {('cbthouse05', state): value for state, value in {
    'damaged': dict(hurt=[(0, 22.2, -13.4, 8, 26), (0, -22.4, 26.9, 7, 33), (0, -22.4, 2, 4, 35)], holes=[(0, R(-2, 6, (8, 6.6), 4, 12))], scars=[(-8, 26.9, 28, 4.6), (-22.4, 14, 17, 5), (12, -13.4, 26, 4.6)], soot=[(-2, 6, 36, 17), (19, -11, 33, 14), (-19, 24, 35, 13), (-8, 28, 31, 11), (-23, 14, 20, 12), (12, -14, 27, 10), (-22, 2, 36, 9), (-8, -14, 13, 8), (-18, -14, 34, 8)], strewn=[(24, -15.5, (7, 6), 2.6, 15), (-24, 28.6, (6, 6), 2.2, 12)]),
    'ruin': dict(hurt=[(0, -22.4, 26.9, 12, 20), (0, 22.2, -4, 6, 30)], holes=[(0, R(0, 7, (8.4, 6.6), 7, 14))], scars=[(-12, 26.9, 15, 5), (11, -13.4, 30, 3.6), (22.2, 14, 20, 4.6)], soot=[(0, 7, 35, 20), (-18, -9, 30, 20), (17, 23, 30, 18), (-12, 28, 20, 12), (11, -14, 34, 12), (23, 10, 24, 12), (-4, -14, 14, 10), (22, -4, 34, 11)], strewn=[(-25, 28, (9, 8), 3.8, 20), (-24, -14, (7, 8), 2.6, 14), (25, -4, (4, 7), 1.8, 9)]),
}.items()}
# Where these are hit, and the houses that they are like somewhere else: two in one street may not have one broken corner twice. The same words as in arab_courts.py; what is not said stays as with the other
HIT = {
    'cbthouse12': dict(hurt=[(1, 46, 14.2, 6, 34), (1, 53, -10, 5, 35.5), (0, -54, 8.2, 8, 19.2), (0, -18, -25.8, 5, 21)], scars=[(-44, -25.8, 16, 4.2), (53, 6, 15, 5), (-26, 8.2, 20, 4)], soot=[(27, -9, 36, 15), (51, -10, 35, 12), (46, 13, 36, 11), (-37, -10, 22, 14), (-51, 6, 20, 12), (30, 15, 30, 10), (-44, -27, 17, 9), (-18, -26, 22, 9), (54, 6, 18, 11), (46, -27, 33, 8), (15, -27, 15, 8), (-26, 8, 22, 9)], strewn=[(-56, 10, (6, 6), 2.2, 13), (-18, -28, (5, 3), 1.2, 7), (54.6, -10, (4, 5), 1.4, 8)]),
    'cbthouse11': dict(hurt=[(0, -30.8, 19.2, 7, 17.2), (0, 22, -13.6, 6, 20), (0, 30.8, 6, 5, 19.4)], scars=[(-14, 19.2, 18, 4.), (-30.8, 10, 14, 3.6)], soot=[(14, 3, 22, 17), (-27, 16, 21, 12), (22, -13, 23, 11), (-16, 8, 22, 9), (-14, 20, 20, 10), (-31, 10, 17, 9), (30, 6, 22, 10), (-22, -20, 17, 9), (6, -14, 12, 8)], strewn=[(-32, 21, (6, 6), 2.2, 13), (22, -15.8, (5, 3), 1.2, 7)]),
    'cbthouse09': dict(hurt=[(0, -36, -20, 7, 19), (0, 9, 20, 6, 22), (1, 39.7, 9.8, 7, 13.6)]),
    'cbthouse03': dict(hurt=[(0, -56, 39.8, 10, 23.4), (0, 31.6, -36, 8, 23.4), (0, 55.4, 14, 7, 25), (0, -33, -14, 6, 25)]),
}
YIELDS = {'cbthouse05': dict(xs=(-22.4, -8, 8, 22.2), ys=(-13.4, 0, 14, 26.9), rows=((-3, -2, -3.5, -4.5), (-3.5, -7, -7.5, -5), (-6, -8.5, -8, -4), (-8, -7, -4, -3)), high=(0, 10, 22, 35.5, 40), to=36., aside=lambda x, y, h: (-1.8 * h + 2.6 * hump(h) * (x < -18), -2.6 * hump(h) * (y < -10) * (abs(x) < 10) + 1.4 * h))}
def blue_cube(b, K, H, ruin):
    """The house 05, what stands on it and before it"""
    blue_step(b, (-16.4, 15.58), (-26.6, -13.6)); ruin or b.hurt or courts.bench(b, (-10, 17.4, 35.5)); b.hurt or barrel(b, (17.4, 21.4, 35.5), 2.3, 3.5, ZINC * .82)
GONE = {'cbthouse11': ('OBJECT04,PLANE01', 'OBJECT02,PLANE01', '06,06_DBRIS,OBJECT01', 'BOX02,CYLINDER01,OBJECT01,OBJECT04'), 'cbthouse05': ('PLANE01', 'PLANE01', 'PLANE01', 'OBJECT02,PLANE01'), 'cbthouse09': ('HOUSE09,HOUSE09_2,OBJECT02,OBJECT01,09', 'OBJECT01,OBJECT02', 'MESH01,PLANE01,PLANE02', 'CYLINDER03,MESH01,OBJECT01,OBJECT08,PLANE02'),
        'cbthouse12': ('OBJECT01,OBJECT02,PLANE01,WALL', 'OBJECT01,PLANE01,WALL', 'OBJECT01,PLANE01,PLANE03,WALL', 'OBJECT10,OBJECT14,PLANE04'), 'cbthouse03': ('OBJECT08', 'DAMAGE BITS03,OBJECT08', 'DAMAGE BITS03,DBRIS', 'PLANE07')}
def left_05(b, k, tar, edge, burnt_, heap, tones):
    """One corner still stands as high as it was, with its windows and a blue gate; its front falls off aslant, and the other blue gate lies back on the heap"""
    F = [((-20, 20), (-11, 25))]; on = mound(b, F, [(2, 8, 19, 16, 6), (-10, -2, 12, 11, 5)], heap(4), seed=6)
    shard(b, at_wall((-22.4, 26.9), (-22.4, -13.4), 4, 0, .4), [(0, 13), (3, 18), (8, 25), (14, 29.5), (22, 31), (30, 33.5), (40.3, 34)], [(20.4, 0, gate(8.6, 14.6, 14, 18.8)), (30.5, 24, four())], **k, seed=3)
    shard(b, at_wall((-22.4, -13.4), (-1, -13.4), -5, 0, .4), [(0, 33), (5, 31), (12.6, 27), (15, 20), (18, 12), (21.4, 6)], [(8, 8.6, great())], **k, seed=5)
    n = len(b.pieces); shard(b, at_wall((-3.6, -14.8), (15.4, -12), -48, -5, .3), [(0, 12), (2, 18), (7, 23), (13, 24), (17, 20), (19.2, 13)], [(9.4, 0, gate(11.4, 15.6, 17, 20.2))], **k, foot=-.6, seed=6, rough=.7); toned(b, n, .68); all_burnt(b, .26, 8, n)
    tile = glazed_tiles(rgb(70, 72, 88), rgb(188, 180, 166), 2.2); b.walls([(22.2, 8), (22.2, 26.9), (8, 26.9)], (-1, 8), 1.2, closed=False, bites=[(22.2, 8, 9, 2.5), (8, 26.9, 6, 4)], paint=tile, low=-1); b.walls([(-22.9, -4), (-22.9, -13.9), (-9, -13.9)], (-1, 8), .6, closed=False, bites=[(-22.9, -4, 4, 2), (-9, -13.9, 4, 3)], paint=tile, low=-1)
    slabs(b, on, [(4, 12, 24, 15, 22, 9, -11, 1.8, 2), (-10, 18, 14, 11, -38, -12, 9, 1.4, 4), (14, 2, 12, 9, 60, 10, 12, 1.2, 5)], tar, k['brick'] * .8); beams(b, on, [(-14, 24, .8, 2, 30, .8), (20, 10, .6, 12, -4, 2.2), (-4, 2, 1.4, 8, 8, 3)], edge, (3., 3.4)); blue_step(b, (-16.4, 15.58), (-26.6, -15.9))
    sticks(b, on, [(-6, 20, -1, -9, 24, 15), (14, 8, -1, 18, 14, 9), (4, 4, 0, 12, 0, 8)]); stones(b, on, F, tones, 22, seed=7); b.soot = [(2, 10, 6, 13), (-20, 20, 18, 9), (-14, -14, 26, 8)]
# In what each of them differs from the house that it is like, where the programs of that one say it by name
NEW = {'cbthouse11': dict(EDGING=glazed_tiles(RED, ROSE, 2.2), turquoise=russet), 'cbthouse12': dict(EDGING=glazed_tiles(RED, ROSE, 2.2), turquoise=russet), 'cbthouse09': dict(canopy_=hood, glazed_tiles=lambda one=RED * 1.06, two=ROSE * 1.06, pitch=2.6, gain=1.15: glazed_tiles(one, two, pitch, gain)), 'cbthouse03': {}, 'cbthouse05': {}}
def once_more(module): spec = importlib.util.spec_from_file_location(module.__name__ + '_once_more', module.__file__); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
def own(house):
    """arab_courts.py once more, for this house alone, with its colours in place of those of the house that it is like"""
    m, heap = once_more(courts), once_more(arab_rubble); heap.RING = RED * .8; m.shard = heap.shard if house != 'cbthouse05' else m.shard; K = HOUSES[house]; like = K['like']; m.HOUSES[house] = K; m.GONE[house] = dict(zip(('whole', 'damaged', 'ruin', 'rubble'), (q.split(',') for q in GONE[house]))); m.STATES.update(HURT if house == like else {(house, s): dict(courts.STATES[(like, s)], **(HIT.get(house, {}) if s == 'damaged' else {})) for s in ('damaged', 'ruin')}); m.GIVES.update(YIELDS); m.SPECIAL['cbthouse05'] = blue_cube; m.LEFT[house] = left_05 if house == like else m.LEFT[like]; m.__dict__.update(NEW[house])
    if house in ('cbthouse11', 'cbthouse12', 'cbthouse09'): m.gate = lambda w, h, W, H, colour='brown', **k: gate(w, h, W, H, 'brown', **k)
    if house == 'cbthouse03': m.bays = lambda *a, **k: (lambda q: dict(q, one=SAND_ * .9, two=SAND_ * 1.06, fill=lambda b: in_sand(q['fill'](b))))(bays(*a, **k))
    if house == 'cbthouse09':
        like_04 = m.SPECIAL['cbthouse04']; m.SPECIAL['cbthouse04'] = lambda b, K, H, ruin: (like_04(b, K, H, ruin), ruin or shaded(b, [put((x, y, 14.1), turned(('z', t)) @ about('x', 90)) for x, y, t in ((-31, -20, 0), (3.6, -20, 0), (3.6, 20, 180), (-31, 20, 180)) if all(np.hypot(x - q[1], y - q[2]) > q[3] for q in H.get('hurt', []))]))
    return m
# Where soldiers nail boards: 0 new orange ones, before the windows and doors of the low houses, 1 old planks crosswise, before the gates and great windows of the high ones
NAILED = {'cbthouse11': lambda wide, K, i: 0 if 5 < wide < 13 else None, 'cbthouse12': lambda wide, K, i: (0 if 4.4 < wide < 13 and K.get('size') else None) if i == 0 else 1 if K.get('size') else None, 'cbthouse05': lambda wide, K, i: 1 if K.get('size') else None, 'cbthouse09': lambda wide, K, i: 1 if 9 < wide < 13 and i == 0 else None}
def make(house, state='whole'):
    plain = {'held': 'whole', 'held_damaged': 'damaged'}.get(state, state); m = own(house)
    if state != plain or house == 'cbthouse03': m.roof_of = functools.partial(roof_of, shut=True)
    if plain == 'rubble' and house != 'cbthouse05':          # theirs are heaps of pale stone
        m.spoil = lambda wall, brick, seed=1, dark=.5, size=1.: spoil(wall * 1.3, mix(brick, wall * 1.2, .7), seed, dark * .8, size); m.grimy = lambda b, top, much, *a: grimy(b, top, much * .5, *a)
    if plain == 'ruin' and house in ('cbthouse11', 'cbthouse05'): m.grimy = lambda b, top, much, *a: grimy(b, top, much * .45, .8)
    b = m.make(house, plain)
    b.replaces = names(house, state)
    if state != plain: nailed_up(b, HOUSES[house], m.STATES[(house, 'damaged')]['hurt'] if plain == 'damaged' else [], NAILED[house])
    return b
