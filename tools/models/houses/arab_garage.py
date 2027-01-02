# The two garages of the towns of the desert: squat, of rough blocks, a dark roof behind a pale edge with a cooler and a taller shaft joined by a pipe, a gate that rolls up on both long sides, a barred window at each end.
#   cbmogdis05 (MogadishuGarage02)   greenish grey, its gate of grey sheet
#   cbmogdis02 (MogadishuGarage)     brown grey, its gate once painted blue, tyres and drums on its roof
from houses.arab_parts import *

PLAN, ROOF, TOP = box(-21, 21, -18.5, 17.9), 26., 28.5
HOUSES = {
    'cbmogdis05': dict(wall=rgb(116, 120, 92), brick=rgb(122, 116, 88), gate=rgb(112, 114, 108), roof=rgb(55, 60, 53), cope=rgb(166, 158, 128)),
    'cbmogdis02': dict(wall=rgb(136, 116, 94), brick=rgb(132, 100, 74), gate=rgb(92, 104, 108), roof=rgb(57, 59, 55), cope=rgb(172, 154, 124)),
}
STATES = {
    'whole': dict(),
    'damaged': dict(hurt=[(21, -18.5, 8, 15), (-21, 17.9, 7, 18), (-8, -18.5, 4, 22)], holes=[ragged(1, 7, (6, 5), 4, 11)], scars=[(-21, -8, 20, 4.6), (14, 17.9, 15, 4.4)], soot=[(1, 7, 27, 14), (18, -15, 24, 14), (-18, 15, 25, 12), (-21, -8, 23, 11), (14, 19, 18, 10), (-8, -19, 25, 9), (12, -6, 27, 7)], strewn=[(23, -20.5, (7, 6), 2.8, 15), (-22.5, 20, (6, 5), 2, 11), (-8, -20.5, (4, 2.6), 1.2, 7)]),
    'ruin': dict(hurt=[(21, -18.5, 12, 8), (-21, 17.9, 9, 14), (21, 9, 5, 22)], open_=True, scars=[], soot=[(0, 0, 20, 30), (18, -14, 18, 15), (-16, 16, 20, 14), (-21, -10, 20, 11), (2, 18, 22, 12), (0, -18, 24, 11)], strewn=[(23.5, -17, (8, 9), 3.8, 20), (-17, 20.5, (9, 5), 2.8, 15), (-23.5, -12, (4, 6), 1.8, 9)]),
    ('cbmogdis05', 'ruin'): dict(leans=True, hurt=[(-21, 17.9, 9, 13), (21, 6, 5, 22)], holes=[ragged(-2, 5, (6.4, 4.6), 4, 12)], scars=[(21, -10, 17, 4), (-21, -9, 18, 4.4)], soot=[(-2, 5, 27, 14), (16, -14, 24, 13), (-18, 15, 22, 13), (-21, -8, 22, 11), (12, 18, 22, 10), (0, -18, 25, 10)], strewn=[(-23, 19.5, (8, 6), 3, 16), (24, 2, (4.4, 8), 2.2, 11), (-6, -21, (8, 3), 1.6, 9)]),
    'rubble': dict(top=20, hurt=[(21, -18.5, 33, 2.5), (-10, 17.9, 12, 5), (-21, -18.5, 8, 6)], strewn=[(3, -3, (16, 13), 6.4, 36), (18, -18, (9, 8), 3, 18), (-9, 19, (9, 5), 2.2, 11)], soot=[(2, -2, 6, 20), (-17, 10, 14, 12), (16, 14, 12, 11)]),
}
GONE = {'whole': (), 'damaged': ('DAMAGE BITS03',), 'ruin': ('DAMAGE BITS03', 'DAMAGE BITS04', 'BUILDING', 'INSIDE', 'A INSIDE', 'ROOF', 'A ROOF', 'WINDOW', 'WINDOWS', 'A WINDOWS', 'DOOR1', 'DOOR2', 'DOOR03', '1'), 'rubble': ('DAMAGE BITS03', 'DAMAGE BITS04', 'BUILDING', 'INSIDE')}

def blocks_(base, brick, top, seed=4):
    """Rough blocks in courses, of unlike grey, here and there with what is left of plaster"""
    def paint(c):
        up = np.abs(c.N[:, 2]) < .6; row = np.floor(c.s / 2.6); q = np.c_[np.floor(c.t / 4.6 + .5 * (row % 2)), row, row * 0]; c.lay(c.all, base, .95); blotch(c, 1.1, .84, .08, seed, .8); c.col = c.col * (1 + up * (.24 * men.noise(q * 1., 1.37, seed) - .12))[:, None]; c.lay(.55 * up * (men.noise(q * 1., 1.91, seed + 3) > .84), brick); joints(c, (2.6, c.s, 0), (4.6, c.t + 2.3 * (row % 2), 0), dark=.18, wide=.24)
        c.lay(.55 * up * step(.62, .70, cloud(c.P * V(1, 1, 1.5), .08, seed + 6, 3)), mix(base, rgb(206, 196, 168), .4)); c.lay(.4 * up * step(6, .5, c.z + 3 * (cloud(c.P, .25, seed + 8, 2) - .5)), base * .5); streaks(c, top, .4, base * .45, 8, seed); c.col = c.col * (1 + .22 * up)[:, None]
    return paint
@functools.cache
def roller(wide, high, name, light=True):
    """A gate that rolls up: slats, a dark gap at its foot through which light comes by night, rust from below"""
    def fill(c, u, v):
        metal(HOUSES[name]['gate'], 4, .3)(c); c.col = c.col * (.86 + .22 * ridges(v, 1.5))[:, None]; c.lay(.45 * step(4.5, 0, v + 3 * (cloud(np.c_[u, v, u * 0], .3, 7, 2) - .5)), RUSTY * .7); gap = step(1.1, .8, v); c.lay(gap, DARK * .5); c.lay(.5 * step(high - 2.2, high - .4, v), DARK); c.lay(step(.5, .3, np.minimum(u, wide - u)), IRON * .6); c.lies -= 1; light and setattr(c, 'glow', c.glow + GLOW_ * (.8 * gap)[:, None])
    return fill
@functools.cache
def barred(wide, high, light=True):
    def fill(c, u, v): glass(c, u, v, wide, high, (4, 1), light, GLOW_); c.lay(.35 * (c.glow.sum(1) > 0), rgb(40, 66, 44)); bar = np.maximum(step(.22, .12, np.abs((u / (wide / 7)) % 1 - .5) * wide / 7), step(.25, .15, np.abs(v - high * .5))); c.lay(.8 * bar, IRON * .5); c.glow = c.glow * (1 - bar)[:, None]
    return fill
def shaft(b, at, lean=None):
    """The taller one: a box with slats and a pointed lid of sheet"""
    M = (np.eye(4) if lean is None else lean) @ put(at); coat = metal(PALE_SHEET, 6, .3); b.box((-2.6, 2.6), (-2.6, 2.6), (-.4, 4), lambda c: (coat(c), c.lay(.75 * band(1.2, 3.4, c.c + 1.8, .1) * step(2.3, 2.1, np.where(np.abs(c.LN[:, 0]) > .5, np.abs(c.b), np.abs(c.a))) * (.3 + .5 * ridges(c.c, 1.1)) * (np.abs(c.LN[:, 2]) < .5), DARK)), at=[M], w=.15); b.add(solid([[(s * x, s * y, z) for x, y in ((-3.3, -3.3), (3.3, -3.3), (3.3, 3.3), (-3.3, 3.3))] for z, s in ((4, 1), (4.3, 1), (6.3, .12))], .1), coat, M)
def body(b, K, H, house):
    top, hurt, bare = H.get('top', TOP), H.get('hurt', []), not b.hurt; z = (-2, top - (.6 if top == TOP else 0)); coat = blocks_(K['wall'], K['brick'], top - 1); dim = b.state in ('whole', 'damaged')
    gates = [opening(0, 23, 16, .1, 18, 0., 1.2, roller(16, 17.9, house, dim), .7), opening(2, 19, 16, .1, 18, 0., 1.2, roller(16, 17.9, house, dim), .7)]; holes = [opening(s, a, 10.6, 9, 18, 0., 1., barred(10.6, 9, dim and (s == 1 or bare)) if bare or b.state == 'damaged' else dark(10.6, 9), .5) for s, a in ((1, 18.2), (3, 18.2))] + [opening(s, a, 4.4, 9, 13.6, 0., .7, glazed(4.4, 4.6, (2, 1), False, 'grey'), .5) for s, a in ((0, 7), (2, 35))]
    gates, holes = left(PLAN, z, gates, hurt), left(PLAN, z, holes, hurt); b.walls(PLAN, z, 1.4, gates + holes, hurt, low=ROOF if bare else 15 if b.state == 'damaged' else .5, w=.6, paint=torn(coat, hurt, top, K['brick'], H.get('scars', [])) if b.hurt else coat, inside=within(blocks_(K['wall'] * .62, K['brick'] * .7, 30), ROOF if b.state != 'rubble' else -9), trim=SILL * .85, sharp=1.1); sills(b, PLAN, z, holes)
def make(house, state='whole'):
    K, H = HOUSES[house], STATES[(house, state) if (house, state) in STATES else state]; b = House(house, blocks_(K['wall'], K['brick'], TOP), state, GONE[state]); b.soot = H.get('soot', []); strewn(b, H.get('strewn', []), mix(K['wall'], rgb(128, 118, 98), .6) * .9); hurt = H.get('hurt', []); tar = tarred(K['roof'], 6, (10.5, 1), K['roof'] * 1.4, .28); body(b, K, H, house)
    if state == 'rubble': return fallen(b, K, tar, house)
    roof_ = lambda holes, **k: roof_of(b, PLAN, ROOF, TOP, 1.5, hurt, holes, tar, K['cope'], **k)
    if state == 'ruin' and not H.get('leans'):          # the roof has come down inside, in two pieces; its edge stands
        z = 12.5; edge = aged(K['cope']); gone = [(x, y, r * 1.02) for x, y, r, h in hurt]; [worn(b, q, (TOP - .9, TOP), 1.9, 0, .35, 0, False, (), .25, 9., .7, edge, low=TOP - 1.2, seed=5) for q in toolbox.runs(shrink(PLAN, -.2), gone)]
        b.floor(shrink(PLAN, 1.4), .5, lambda c: (c.lay(c.all, K['wall'] * .3), blotch(c, 1.2, .7, .2, 4)), fine=.5)
        for (x, y, h, l, w, *t), s in (((-7, 2, z + 1, 25, 32, ('x', 4), ('y', 9)), 3), ((10, 4, z - 2, 18, 27, ('x', -7), ('y', -12), ('z', 8)), 5)): o = ragged(0, 0, (l / 2, w / 2), s, 12, .2); b.add(solid([np.c_[o, np.full(len(o), q)] for q in (-1., 0)], .12), lambda c: (tar(c), c.lay(c.LN[:, 2] < .5, K['brick'] * .7)), put((x, y, h), turned(*t)))
        cooler(b, (0, 0, 0), (7, 7, 4.2), lean=put((-9, 3, z + 1), turned(('x', 8), ('y', 12), ('z', 20)))); b.rods([((-14, -12, z - 3), (-5, -15, z + 9)), ((4, 10, z - 2), (12, 15, z + 8)), ((13, -6, z - 5), (19, -12, z + 5)), ((-3, -4, z), (4, -12, z + 7))], .5, TIMBER * .7, 5); pile(b, (2, -6, z - 4), (11, 8), 4.6, K['wall'] * .5, 5, 14)
    else:
        roof_(H.get('holes', [])); b.hurt or cooler(b, (-8.5, .5, ROOF), (7, 7, 4.4), paint=PALE_SHEET, fan=.56); shaft(b, (12, 1, ROOF)); b.pipe([(-5, .5, ROOF + 2.6), (1, .5, ROOF + 2.6), (4, .5, ROOF + 4), (9.6, .5, ROOF + 4)] if not b.hurt else [(4, -2, ROOF + 1), (6, .5, ROOF + 4), (9.6, .5, ROOF + 4)], .6, PALE_SHEET, 6, False)
        for s, at, to in ((0, 18.6, 34), (2, 23.4, 8)): b.hurt and s == 0 or spout(b, PLAN, (-2, TOP), s, at, 27.4, to=to, colour=ZINC * .92)
        if b.hurt: b.floor(bitten(shrink(PLAN, 1.4), reach(hurt, 15, TOP, .9), 5), 15, lambda c: (c.lay(c.all, rgb(30, 26, 21)), np.subtract(c.lies, 1, out=c.lies)), fine=.4)
        elif house == 'cbmogdis02': tyres(b, (-15.6, -12.4, ROOF), 2); tyres(b, (-10, -13.4, ROOF), 1); drums(b, [(15.6, -12.8, ROOF), (11.6, -13.6, ROOF)], rgb(128, 84, 56), 1.5, 3.3)
        else: barrel(b, (16.4, 13.4, ROOF), 2.1, 3.2, ZINC * .85)
    b.casts(shrink(PLAN, .8), (0, 27 if state != 'ruin' or H.get('leans') else 20)); b.hurt and grimy(b, TOP, .5)
    if H.get('leans'):          # it has gone down at the back, and its front leans after it
        T = table((-21, -6, 7, 21), (-18.5, -4, 7, 17.9), (-4, -3, -2, -1), (-6, -7.5, -5.5, -2.5), (-7.5, -9, -7, -3.5), (-9.5, -7.5, -6, -3.5)); gives(b, (-21, -6, 7, 21), (-18.5, -4, 7, 17.9), (0, 9, 18.5, 26, 29), lambda x, y, z: (-2.4 * max(z, 0) / 26, 1.8 * max(z, 0) / 26 - 1.6 * math.sin(math.pi * min(max(z, 0) / 26, 1)) * (y < -10), T(x, y) * min(max(z, 0) / 26, 1.1)), .4, 2)
    elif state == 'ruin':          # its walls stand, pushed outwards by the roof that fell in between them
        T = table((-21, -4, 8, 21), (-18.5, 0, 17.9), (-1, -3, -2, -1), (-3, 0, 0, -2.5), (-2, -3.5, -2, -.5)); gives(b, (-21, -4, 8, 21), (-18.5, 0, 17.9), (0, 10, 19, 28.5), lambda x, y, z: (x / 21 * 2.2 * (abs(x) > 20) * max(z, 0) / 28, y / 18 * 2. * (abs(y) > 17) * max(z, 0) / 28, T(x, y) * max(z, 0) / 28), .5, 3)
    return b
def fallen(b, K, tar, house):
    b.floor(shrink(PLAN, 1.3), .35, lambda c: (c.lay(c.all, K['wall'] * .6), blotch(c, 1.2, .7, .2, 4)), fine=.4)
    for (x, y, h, l, w, *t), s in (((0, 2, 7.4, 22, 19, ('x', 11), ('y', -12), ('z', 15)), 3), ((8, -10, 4.4, 15, 14, ('x', -13), ('y', 9), ('z', -25)), 5)): o = ragged(0, 0, (l / 2, w / 2), s, 11, .25); b.add(solid([np.c_[o, np.full(len(o), q)] for q in (-1., 0)], .12), lambda c: (tar(c), c.lay(c.LN[:, 2] < .5, K['brick'] * .7)), put((x, y, h), turned(*t)))
    b.box((-7.4, 7.4), (-7.5, 7.5), (0, .4), lambda c: roller(14.8, 15, house, False)(c, c.a + 7.4, c.b + 7.5), at=[put((9, -20, 1.8), turned(('x', 13), ('y', 6), ('z', 12)))], w=.1, fine=.8); shaft(b, (0, 0, 0), put((3, 4, 7.4), turned(('x', 24), ('y', -14), ('z', 30))))
    b.rods([((-10, -4, 2), (-3, 3, 12)), ((6, 6, 4), (14, 12, 11)), ((-2, -10, 2), (4, -16, 9)), ((-14, 6, 2), (-9, 12, 10))], .5, TIMBER * .7, 5); b.casts(box(-10, 12, -9, 10), (0, 5)); return b
