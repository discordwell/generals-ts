# The two garages of the towns of the desert: squat, of rough blocks, a dark roof behind a pale edge with a cooler and a taller shaft joined by a pipe, a gate that rolls up on both long sides, a barred window at each end.
#   cbmogdis05 (MogadishuGarage02)   greenish grey, its gate of grey sheet
#   cbmogdis02 (MogadishuGarage)     brown grey, its gate paler still, tyres and drums on its roof
from houses.arab_rubble import *

PLAN, ROOF, TOP = box(-21, 21, -18.5, 17.9), 26., 28.5
HOUSES = {
    'cbmogdis05': dict(wall=rgb(116, 120, 92), brick=rgb(122, 116, 88), gate=rgb(180, 184, 170), roof=rgb(55, 60, 53), cope=rgb(166, 158, 128)),
    'cbmogdis02': dict(wall=rgb(136, 116, 94), brick=rgb(132, 100, 74), gate=rgb(178, 182, 180), roof=rgb(57, 59, 55), cope=rgb(172, 154, 124)),
}
STATES = {
    'whole': dict(),
    'damaged': dict(hurt=[(21, -18.5, 8, 15), (-21, 17.9, 7, 18), (-8, -18.5, 4, 22)], holes=[ragged(1, 7, (6, 5), 4, 11)], scars=[(-21, -8, 20, 4.6), (14, 17.9, 15, 4.4)], soot=[(1, 7, 27, 14), (18, -15, 24, 14), (-18, 15, 25, 12), (-21, -8, 23, 11), (14, 19, 18, 10), (-8, -19, 25, 9), (12, -6, 27, 7)], strewn=[(23, -20.5, (7, 6), 2.8, 15), (-22.5, 20, (6, 5), 2, 11), (-8, -20.5, (4, 2.6), 1.2, 7)]),
    'ruin': dict(hurt=[(21, -18.5, 12, 8), (-21, 17.9, 9, 14), (21, 9, 5, 22)], scars=[], soot=[(0, 0, 15, 20), (18, -14, 16, 10), (-16, 16, 21, 10), (-21, -10, 21, 8), (2, 18, 23, 8), (0, -18, 26, 7)], strewn=[(23.5, -17, (8, 9), 3.8, 20), (-17, 20.5, (9, 5), 2.8, 15), (-23.5, -12, (4, 6), 1.8, 9)]),
    ('cbmogdis05', 'ruin'): dict(leans=True, hurt=[(-21, 17.9, 9, 13), (21, 6, 7, 17), (-15, -18.5, 5, 22)], scars=[(21, -10, 17, 4), (-21, -9, 18, 4.4)], soot=[(-2, 5, 20, 26), (2, -19, 12, 12), (20, -18, 20, 13), (16, -14, 24, 13), (-18, 15, 22, 13), (-21, -8, 22, 11), (12, 18, 22, 10), (0, -18, 25, 10)], strewn=[(-23, 19.5, (8, 6), 3, 16), (24, 2, (4.4, 8), 2.2, 11), (-6, -21, (8, 3), 1.6, 9)]),
}
GONE = {'whole': (), 'damaged': ('DAMAGE BITS03',), 'ruin': ('DAMAGE BITS03', 'DAMAGE BITS04', 'BUILDING', 'INSIDE', 'A INSIDE', 'ROOF', 'A ROOF', 'WINDOW', 'WINDOWS', 'A WINDOWS', 'DOOR1', 'DOOR2', 'DOOR03', '1'), 'rubble': ('DAMAGE BITS03', 'DAMAGE BITS04', 'BUILDING', 'INSIDE')}

def blocks_(base, brick, top, seed=4):
    """Rough blocks in courses, of unlike grey, here and there with what is left of plaster"""
    def paint(c):
        up = np.abs(c.N[:, 2]) < .6; row = np.floor(c.s / 2.6); q = np.c_[np.floor(c.t / 4.6 + .5 * (row % 2)), row, row * 0]; c.lay(c.all, base, .95); blotch(c, 1.1, .84, .08, seed, .8); c.col = c.col * (1 + up * (.24 * men.noise(q * 1., 1.37, seed) - .12))[:, None]; c.lay(.55 * up * (men.noise(q * 1., 1.91, seed + 3) > .84), brick); joints(c, (2.6, c.s, 0), (4.6, c.t + 2.3 * (row % 2), 0), dark=.18, wide=.24)
        c.lay(.55 * up * step(.62, .70, cloud(c.P * V(1, 1, 1.5), .08, seed + 6, 3)), mix(base, rgb(206, 196, 168), .4)); c.lay(.4 * up * step(6, .5, c.z + 3 * (cloud(c.P, .25, seed + 8, 2) - .5)), base * .5); streaks(c, top, .4, base * .45, 8, seed); c.col = c.col * (1 + .22 * up)[:, None]
    return paint
@functools.cache
def roller(wide, high, name, light=True, hit=False):
    """A gate that rolls up, the pale field by which one knows a garage: slats, a dark gap at its foot through which light comes by night, a little rust from below. hit: black from the fire, a corner of it torn in"""
    def fill(c, u, v):
        metal(HOUSES[name]['gate'], 4, .12)(c); blotch(c, 1.05, .86, .16, 11, .8); c.col = c.col * (.92 + .13 * ridges(v, 1.5))[:, None]; c.lay(.34 * step(3.6, 0, v + 3 * (cloud(np.c_[u, v, u * 0], .3, 7, 2) - .5)), RUSTY * .7); gap = step(1.1, .8, v); c.lay(gap, DARK * .5); c.lay(.34 * step(high - 1.8, high - .3, v), DARK); c.lay(step(.5, .3, np.minimum(u, wide - u)), IRON * .6); c.lies -= 1; light and setattr(c, 'glow', c.glow + GLOW_ * (.8 * gap)[:, None])
        if hit: n = cloud(np.c_[u, v, u * 0], .22, 9, 3); c.col = c.col * (1 - .42 * step(.36, .66, n + .02 * (v - 8)))[:, None]; c.lay(step(-.2, .2, u * .9 + v - high * 1.34 + 3.4 * (n - .5)), DARK * .5); c.lay(step(.1, -.2, np.maximum(np.abs(u - 4.6 - .5 * np.sin(v)) - 1.1, np.abs(v - 4.6) - 1.6) + 1.6 * (n - .5)), DARK * .5)
    return fill
@functools.cache
def barred(wide, high, light=True):
    def fill(c, u, v): glass(c, u, v, wide, high, (4, 1), light, GLOW_); c.lay(.35 * (c.glow.sum(1) > 0), rgb(40, 66, 44)); bar = np.maximum(step(.22, .12, np.abs((u / (wide / 7)) % 1 - .5) * wide / 7), step(.25, .15, np.abs(v - high * .5))); c.lay(.8 * bar, IRON * .5); c.glow = c.glow * (1 - bar)[:, None]
    return fill
def shaft(b, at, lean=None, paint=PALE_SHEET):
    """The taller one: a box with slats and a pointed lid of sheet"""
    M = (np.eye(4) if lean is None else lean) @ put(at); coat = metal(paint, 6, .3); b.box((-2.6, 2.6), (-2.6, 2.6), (-.4, 4), lambda c: (coat(c), c.lay(.75 * band(1.2, 3.4, c.c + 1.8, .1) * step(2.3, 2.1, np.where(np.abs(c.LN[:, 0]) > .5, np.abs(c.b), np.abs(c.a))) * (.3 + .5 * ridges(c.c, 1.1)) * (np.abs(c.LN[:, 2]) < .5), DARK)), at=[M], w=.15); b.add(solid([[(s * x, s * y, z) for x, y in ((-3.3, -3.3), (3.3, -3.3), (3.3, 3.3), (-3.3, 3.3))] for z, s in ((4, 1), (4.3, 1), (6.3, .12))], .1), coat, M)
def body(b, K, H, house):
    top, hurt, bare = TOP, H.get('hurt', []), not b.hurt; z = (-2, top - .6); coat = blocks_(K['wall'], K['brick'], top - 1); dim = b.state in ('whole', 'damaged')
    gates = [opening(0, 23, 16, .1, 18, 0., 1.2, roller(16, 17.9, house, dim, b.state == 'ruin'), .7), opening(2, 19, 16, .1, 18, 0., 1.2, roller(16, 17.9, house, dim, b.state == 'ruin'), .7)]; holes = [opening(s, a, 10.6, 9, 18, 0., 1., barred(10.6, 9, dim and (s == 1 or bare)) if bare or b.state == 'damaged' else dark(10.6, 9), .5) for s, a in ((1, 18.2), (3, 18.2))] + [opening(s, a, 4.4, 9, 13.6, 0., .7, glazed(4.4, 4.6, (2, 1), False, 'grey'), .5) for s, a in ((0, 7), (2, 35))]
    gates, holes = spared(b, PLAN, z, gates, hurt), left(PLAN, z, holes, hurt); b.walls(PLAN, z, 1.4, gates + holes, hurt, low=ROOF if bare else 15 if b.state == 'damaged' else .5, w=.6, paint=torn(coat, hurt, top, K['brick'], H.get('scars', [])) if b.hurt else coat, inside=within(blocks_(K['wall'] * .62, K['brick'] * .7, 30), ROOF), trim=SILL * .85, sharp=1.1); sills(b, PLAN, z, holes)
def make(house, state='whole'):
    K, H = HOUSES[house], STATES.get((house, state), STATES.get(state)); b = House(house, blocks_(K['wall'], K['brick'], TOP), state, GONE[state])
    if state == 'rubble': return fallen(b, K, house)
    b.soot = H.get('soot', []); strewn(b, H.get('strewn', []), mix(K['wall'], rgb(128, 118, 98), .6) * .9); hurt = H.get('hurt', []); tar = tarred(K['roof'], 6, (10.5, 1), K['roof'] * 1.4, .28); body(b, K, H, house)
    roof_ = lambda holes, **k: roof_of(b, PLAN, ROOF, TOP, 1.5, hurt, holes, tar, K['cope'], **k)
    if state == 'ruin':          # the roof has come down inside, its edge stands: in two pieces at the brown one; at the green one in one, and black as all within its walls
        black = H.get('leans'); z, edge = 11.5 if black else 12.5, aged(K['cope'] * (.8 if black else 1)); gone = [(x, y, r * 1.02) for x, y, r, h in hurt]; [worn(b, q, (TOP - .9, TOP), 1.9, 0, .35, 0, False, (), .25, 9., .7, edge, low=TOP - 1.2, seed=5) for q in toolbox.runs(shrink(PLAN, -.2), gone)]
        b.floor(shrink(PLAN, 1.4), .5, lambda c: (c.lay(c.all, K['wall'] * (.12 if black else .3)), blotch(c, 1.2, .7, .2, 4)), fine=.5); sooty = lambda c: (tarred(K['roof'] * .34, 6, (10.5, 1), K['roof'] * .8, .28)(c), c.lay(.5 * step(.60, .68, cloud(c.P, .2, 12, 3)), mix(K['wall'], rgb(150, 146, 134), .6) * .7))
        for (x, y, h, l, w, *t), s in ((((1, -1, z + 2, 37, 33, ('x', 7), ('y', -5)), 4),) if black else (((-7, 2, z + 1, 25, 32, ('x', 4), ('y', 9)), 3), ((10, 4, z - 2, 18, 27, ('x', -7), ('y', -12), ('z', 8)), 5))): o = np.r_[[(0, 0), (l, 0)], jagged([(0, w), (l * .3, w * .9), (l * .6, w * .96), (l * .84, w * .7), (l, w * .5)], s, 1.4)[::-1]] - (l / 2, w / 2) if black else ragged(0, 0, (l / 2, w / 2), s, 12, .2); M = put((x, y, h), turned(*t)); b.add([panel(np.eye(4), o, [ragged(6, 3, (6, 5), 3, 11)] if black else []), rim(np.eye(4), o, 1.)], lambda c: ((sooty if black else tar)(c), c.lay(np.abs(c.LN[:, 2]) < .5, K['brick'] * (.3 if black else .7))), M)
        dull = PALE_SHEET * .34
        if black: shaft(b, (0, 0, 0), put((-4, -5, z + 2.6), turned(('x', 22), ('y', -15), ('z', 24))), dull); b.pipe([(-2, -3, z + 7), (3, -1, z + 7.6), (8, 3, z + 13)], .6, dull, 6, False); b.rods([((-14, -12, z - 3), (-9, -15, z + 8)), ((10, 9, z - 2), (15, 14, z + 9)), ((-12, 8, z), (-3, 13, z + 5))], .5, TIMBER * .3, 5); pile(b, (7, 9, z + 2), (9, 7), 4, K['wall'] * .2, 5, 12)
        else: cooler(b, (0, 0, 0), (7, 7, 4.2), lean=put((-9, 3, z + 1), turned(('x', 8), ('y', 12), ('z', 20)))); b.rods([((-14, -12, z - 3), (-5, -15, z + 9)), ((4, 10, z - 2), (12, 15, z + 8)), ((13, -6, z - 5), (19, -12, z + 5)), ((-3, -4, z), (4, -12, z + 7))], .5, TIMBER * .7, 5); pile(b, (2, -6, z - 4), (11, 8), 4.6, K['wall'] * .5, 5, 14)
    else:
        roof_of(b, PLAN, ROOF, TOP, 1.5, hurt, H.get('holes', []), tar, K['cope']); b.hurt or cooler(b, (-8.5, .5, ROOF), (7, 7, 4.4), paint=PALE_SHEET, fan=.56); shaft(b, (12, 1, ROOF)); b.pipe([(-5, .5, ROOF + 2.6), (1, .5, ROOF + 2.6), (4, .5, ROOF + 4), (9.6, .5, ROOF + 4)] if not b.hurt else [(4, -2, ROOF + 1), (6, .5, ROOF + 4), (9.6, .5, ROOF + 4)], .6, PALE_SHEET, 6, False)
        for s, at, to in ((0, 18.6, 34), (2, 23.4, 8)): b.hurt and s == 0 or spout(b, PLAN, (-2, TOP), s, at, 27.4, to=to, colour=ZINC * .92)
        if b.hurt: b.floor(bitten(shrink(PLAN, 1.4), reach(hurt, 15, TOP, .9), 5), 15, lambda c: (c.lay(c.all, rgb(30, 26, 21)), np.subtract(c.lies, 1, out=c.lies)), fine=.4)
        elif house == 'cbmogdis02': tyres(b, (-15.6, -12.4, ROOF), 2); tyres(b, (-10, -13.4, ROOF), 1); drums(b, [(15.6, -12.8, ROOF), (11.6, -13.6, ROOF)], rgb(128, 84, 56), 1.5, 3.3)
        else: barrel(b, (16.4, 13.4, ROOF), 2.1, 3.2, ZINC * .85)
    b.casts(shrink(PLAN, .8), (0, 27 if state != 'ruin' else 20)); b.hurt and grimy(b, TOP, .5 if state == 'damaged' or H.get('leans') else .3)
    if H.get('leans'):          # it has gone down at the back, and its front leans after it
        T = table((-21, -6, 7, 21), (-18.5, -4, 7, 17.9), (-4, -3, -2, -1), (-6, -7.5, -5.5, -2.5), (-7.5, -9, -7, -3.5), (-9.5, -7.5, -6, -3.5)); gives(b, (-21, -6, 7, 21), (-18.5, -4, 7, 17.9), (0, 9, 18.5, 26, 29), lambda x, y, z: (-2.4 * max(z, 0) / 26, 1.8 * max(z, 0) / 26 - 1.6 * math.sin(math.pi * min(max(z, 0) / 26, 1)) * (y < -10), T(x, y) * min(max(z, 0) / 26, 1.1)), .4, 2)
    elif state == 'ruin':          # its walls stand, pushed outwards by the roof that fell in between them
        T = table((-21, -4, 8, 21), (-18.5, 0, 17.9), (-1, -3, -2, -1), (-3, 0, 0, -2.5), (-2, -3.5, -2, -.5)); gives(b, (-21, -4, 8, 21), (-18.5, 0, 17.9), (0, 10, 19, 28.5), lambda x, y, z: (x / 21 * 2.2 * (abs(x) > 20) * max(z, 0) / 28, y / 18 * 2. * (abs(y) > 17) * max(z, 0) / 28, T(x, y) * max(z, 0) / 28), .5, 3)
    return b
def fallen(b, K, house):
    """One wall still stands behind the heap, another leans in over it, and the gate by which one knows a garage is there, off its rails"""
    wall, brick = K['wall'], K['brick']; k = dict(coat=blocks_(wall * (.84 if house == 'cbmogdis02' else .7), brick, 24), brick=brick, inside=blocks_(wall * .5, brick * .6, 30)); tar = tarred(K['roof'], 6, (10.5, 1), K['roof'] * 1.4, .28); F = [((-20, 20), (-17, 17))]; on = mound(b, F, [(2, 0, 19, 17, 10.4), (-10, 6, 13, 12, 7.5), (12, -9, 12, 11, 7)], spoil(mix(wall, V(.55, .52, .48), .4) * (1 if house == 'cbmogdis02' else .6), brick * (1 if house == 'cbmogdis02' else .6), 2), level=2., over=6., rough=1.7, seed=2); bars, small = pane_of(10.6, 9, barred(10.6, 9, False), frame=.5), pane_of(4.4, 4.6, dark(4.4, 4.6), frame=.5)
    dull = .62 if house == 'cbmogdis02' else .36; sheet = lambda M, w=15., h=16.6: b.add(solid([[(x, y, z + (.9 * math.sin(y * .5) if abs(x) > 1 else 0)) for x, y in ((-w / 2, 0), (w / 2, 0), (w / 2, h * .5), (w / 2 - 1.5, h), (-w / 2, h), (-w / 2 + .6, h * .5))] for z in (-.4, 0)], .1), lambda c: roller(16, 17.9, house, False)(c, c.a + 8, c.b + .9), M, fine=1.2)
    if house == 'cbmogdis02':
        shard(b, at_wall((21, 17.9), (-21, 17.9), 2, .6), [(0, 24), (5, 26.4), (14, 25.6), (22, 27), (31, 24.4), (37, 25.4), (42, 20)], [(19, 0, hole_of(16, 18, frame=.7)), (35, 9, small)], **k, seed=3); shard(b, at_wall((21, -18.5), (21, 17.9), -38, 0), [(0, 9), (4, 17), (9, 23), (17, 25.6), (26, 24.6), (32, 26), (36.6, 22)], [(18.2, 9, bars)], **k, seed=4)
        shard(b, at_wall((-21, 17.9), (-21, -18.5), 6, 0), [(0, 20), (4, 15), (9, 11), (17, 7), (26, 8), (32, 11), (36.4, 13)], (), **k, seed=5); shard(b, at_wall((-21, -18.5), (-5, -18.5), 3, -2), [(0, 13), (4, 15), (9, 12), (13, 7), (16, 4)], (), **k, seed=6); sheet(at_wall((-8, -25), (12, -23), -62) @ put((9, 0, 0)))
        slabs(b, on, [(-6, 2, 20, 16, 22, 11, 14, 1.8, 3), (9, -4, 17, 13, -30, -12, 9, 1.8, 5)], tar, brick * .7); tyres(b, (-15, -23, 0), 1); drums(b, [(15, -22, .2)], rgb(128, 84, 56), 1.5, 3.3); V_ = (-2, 4), (7, 9)
    else:
        shard(b, at_wall((-21, -18.5), (21, -18.5), -3, .8), [(0, 22), (5, 24), (10, 20), (14, 20.4), (24, 21), (32, 19.6), (36, 14), (42, 9)], [(23, 0, pane_of(16, 18, roller(16, 17.9, house, False), frame=.7, deep=1.2)), (7, 9, small)], **k, seed=3); shard(b, at_wall((-21, 17.9), (-21, -18.5), 4, 0), [(0, 22), (5, 23.6), (11, 17), (16, 9), (23, 8), (29, 15), (36.4, 22)], (), **k, seed=4)
        shard(b, at_wall((21, 17.9), (-21, 17.9), 7, 0), [(0, 23), (6, 21), (11, 13), (18, 7), (27, 6), (33, 12), (38, 19), (42, 22)], (), **k, seed=5); shard(b, at_wall((21, -18.5), (21, 17.9), 6, 0), [(0, 8), (6, 6), (13, 9), (20, 16), (27, 21), (36.4, 23)], (), **k, seed=6)
        slabs(b, on, [(4, 4, 24, 20, 8, 7, -10, 1.8, 3), (-9, -4, 17, 14, 50, -9, 11, 1.8, 5)], tarred(K['roof'] * .5, 6, (10.5, 1), K['roof'], .28), brick * .5); V_ = (-6, 2), (6, 7)
    for (x, y), what in zip(V_, (0, 1)): M = put((x, y, on(x, y) + 2), turned(('x', 20), ('y', -14), ('z', 30))); cooler(b, (0, 0, 0), (7, 7, 4.4), paint=PALE_SHEET * dull, lean=M, fan=.56) if what == 0 else shaft(b, (0, 0, 0), M, PALE_SHEET * dull)
    sticks(b, on, [(-12, -6, -1, -5, 5, 9), (6, 6, -1, 13, 13, 9), (0, -10, -1, 6, -17, 8), (-14, 8, -1, -10, 14, 9)]); beams(b, on, [(-16, -10, 1, -1, -13, 1.6), (4, 12, 1, 17, 6, 2.6)], aged(K['cope'] * .9), (2.4, 2.6)); stones(b, on, F, (wall * .9, brick * .7, wall * .55), 26, (1.8, 4.4), seed=5, small=20, spread=8.); b.casts(box(-14, 15, -12, 13), (0, 5))
    b.soot = [(0, 0, 9, 22), (-18, 14, 16, 13), (18, 8, 18, 13), (-12, -18, 14, 10), (4, 18, 22, 10)] + ([(14, -18, 18, 10), (0, 0, 20, 26)] if house == 'cbmogdis05' else []); grimy(b, 24, .55); return b
