# The old house of stone in every town of the desert (MogadishuHouse01): two floors under a dark flat roof with a pale edge and three small hatches, brown plaster that has come off, tall windows with green shutters, a gutter down each long side. Poor, and lived in.
from houses.arab_rubble import *

PLAN, Z, ROOF, TOP, LEAN = box(-25, 25, -17.1, 19.7), (-2, 33.5), 32.4, 34.3, .35
WALL_, BRICK_, TAR = rgb(149, 131, 99), rgb(138, 102, 68), rgb(64, 60, 38)
LONG = [(-16.9, 5.4, 22, 29.8), (.5, 5.4, 22, 29.8), (17.3, 5.2, 22, 29.8), (-17.1, 6.4, 6.6, 14.2), (17.2, 5, 6.6, 14.2)]        # windows of the long sides: where along x, how wide, from, to
SHORT = [(9.7, 5.2, 22, 29.8), (-10.4, 5.2, 22, 29.8), (9.5, 5.6, 6.6, 17.2), (-10.5, 6.4, 6.6, 17.2)]
def at(side, x): return (x + 25, x + 17.1, 25 - x, 19.7 - x)[side]

# What is not solid in the game's models and goes all the same: bits painted on the ground, and its ruin, whose holes are painted
GONE = {'whole': (), 'damaged': ('DAMAGE BITS03',), 'ruin': ('DAMAGE BITS03', *(f'{a}OBJECT{i}' for a in ('', 'A') for i in ('01', '02', '04', '05', '06', '10', '11'))), 'rubble': ('DAMAGE BITS03', 'OBJECT11')}
# hurt: (x, y, radius, down to) where walls are broken; holes in the roof; soot; strewn: rubble before the foot.
STATES = {
    'whole': dict(hurt=[], holes=[], soot=[], strewn=[]),
    'damaged': dict(hurt=[(25, 19.7, 10, 21), (-9, -17.1, 6, 26), (-25, 5, 5, 28)], holes=[ragged(-7, 2, (8, 6.5), 4, 12), ragged(11, -9, (3.6, 3), 7, 9)], soot=[(-7, 2, 33, 19), (22, 15, 29, 17), (11, -9, 33, 10), (-9, -17, 28, 11), (18, -17.5, 14, 9), (-25, 4, 27, 12), (4, 20, 24, 11), (25, -10, 15, 9)],
                    strewn=[(25.5, 20.5, (7, 6), 3., 15), (-9, -20, (6.5, 3.4), 1.7, 10), (-27.5, 5, (3, 5.5), 1.5, 8)]),
    'ruin': dict(hurt=[(-25, 19.7, 14, 17), (25, 7, 7, 22), (-9, -17.1, 6, 26)], holes=[ragged(3, 2, (11, 7.5), 4, 14)], soot=[(2, 2, 32, 20), (19, 8, 26, 17), (-9, -17, 28, 13), (18, -17, 14, 12), (-25, -4, 22, 15), (-18, 14, 26, 15), (4, 20, 24, 13)],
                 strewn=[(-25, 21, (9, 8), 4.2, 22), (-9, -20.5, (7, 3.4), 2, 12), (28.5, 7, (4.6, 7), 2.4, 13)]),
}

def walls_(b, H, top=TOP):
    lit_ = {(0, 0), (0, 3), (0, 4), (1, 0), (1, 1), (2, 1), (2, 3), (2, 4), (3, 0), (3, 1)}; holes, open_, bare = [], [], not b.hurt
    for side in range(4):
        for n, (x, w, low, high) in enumerate(LONG if side % 2 == 0 else SHORT):
            kind = (side * 3 + n) % 4; tall = high - low; on = (side, n) in lit_; closed = kind == 2 or side % 2 and low < 10
            q = opening(side, at(side, x), w, low, high, deep=.5 if closed else 1.1, frame=.55, fill=shut(w, tall, 'green', 2, on) if closed else glazed(w, tall, (2, 3), on) if bare else dark(w, tall, on and b.state == 'damaged')); holes.append(q); closed or n == 4 or open_.append(q)
    doors = [opening(s, at(s, .55), 6.2, 1.9, 13, deep=1.2, frame=.8, fill=leaf(6.2, 11.1, 'green')) for s in (0, 2)]
    Z = (-2, top - .8); coat = plastered(WALL_, top - 1.8, bare=1.2, brick=BRICK_, lime=.75); holes, doors, open_ = (left(PLAN, Z, q, H['hurt'], LEAN) for q in (holes, doors, open_))
    b.walls(PLAN, Z, 1.2, holes + doors, H['hurt'], lean=LEAN, low=ROOF if bare else 17 if top > ROOF else 0, w=.7, paint=torn(coat, H['hurt'], top, BRICK_) if H['hurt'] else coat, inside=within(plastered(WALL_ * .8, bare=.3, brick=BRICK_), ROOF - 2 * (b.state == 'ruin') if top > ROOF else -9), trim=SILL * .93)
    sills(b, PLAN, Z, holes, LEAN); wings(b, PLAN, Z, open_, 'green', LEAN, () if bare else (1, 3, 5))
    if top < ROOF: return
    for s in (0, 2): s == 0 and b.hurt or spout(b, PLAN, Z, s, at(s, -6.3), 33.9, LEAN)
def splay(b):
    """The roof hangs in the middle, and the walls that it has let go lean outwards"""
    T = table((-25, -9, 8, 25), (-17.1, -4, 8, 19.7), (-1, -3, -4, -1.5), (-2, -7.5, -8, -2), (-3, -7, -8, -2.5), (-4, -3, -2.5, -2)); w = lambda q: 0 if q < .5 else min((q - .5) / .5, 1.1)
    gives(b, (-25, -9, 8, 25), (-17.1, -4, 8, 19.7), (0, 11, 21, 32.4, 35), lambda x, y, z: (x / 25 * 1.6 * max(z, 0) / 33, (y - 1) / 19 * 2. * max(z, 0) / 33, T(x, y) * w(max(z, 0) / 32.4)), .4, 2)
def make(house, state='whole'):
    H = STATES.get(state); b = House(house, plastered(WALL_, seed=3, brick=BRICK_), state, GONE[state])
    if state == 'rubble': return fallen(b)
    b.soot = H['soot']
    strewn(b, H['strewn'], WALL_ * .9); b.casts(shrink(PLAN, .8), (0, 33))
    b.steps((.5, -19.7, 0), (.5, -17.2, 2), 8.6, 2, plaster(SILL * .9))
    walls_(b, H); roof_of(b, PLAN, ROOF, TOP, 1.2, H['hurt'], H['holes'], tarred(TAR, bare=.06))
    for i, (x, y) in enumerate(((-16, 11), (-5.7, 11), (17.3, -9.1))): i < 2 and b.hurt and state == 'ruin' or hatch(b, (x, y + 2.5 * (b.hurt and i < 2), ROOF), paint=IRON * .7, turn=(0, 2, -3)[i] + 14 * b.hurt * i)
    if not b.hurt: barrel(b, (19.5, 14.5, ROOF), 2.2, 3.2); washing(b, (6, 14.5, ROOF), (6, -11, ROOF), 3.7, [(3, 4.2, 2.7), (8.4, 3, 2.3), (12.6, 4.6, 2.8)], colours=(rgb(176, 168, 146), rgb(92, 104, 88), rgb(128, 92, 70)))
    else: low = [(x, y, r * .85) for x, y, r, h in H['hurt'] if h < 17]; M = put((0, 0, 17)); plan = bitten(shrink(PLAN, 1.4), low, 5); b.add([panel(M, plan)] + ([rim(M, plan, 1.)] if low else []), lambda c: (c.lay(c.all, WALL_ * .2), blotch(c, 1.2, .7, .15, 4), np.subtract(c.lies, .8, out=c.lies)))
    if b.hurt: b.floor(shrink(PLAN, 1.3), .4, WALL_ * .2, fine=.4)
    if state == 'ruin': pile(b, (1, 2, 17), (11, 9), 4.5, WALL_ * .4, 8, 14)
    if b.hurt: grimy(b, TOP, .5)
    if state == 'ruin': splay(b)
    return b
def fallen(b):
    """Its front still stands up to the sills of the upper floor, with its green door and its windows, and one corner behind it; between them lies all the rest"""
    k = dict(coat=plastered(WALL_ * 1.14, None, 3, 1.2, BRICK_, 1.2, 6, .4, .75), brick=BRICK_, inside=plastered(WALL_ * 1.02, None, 9, .9, BRICK_, 1.1, 8, .3, .2)); F = [((-24, 24), (-16, 19))]; on = mound(b, F, [(9, 4, 20, 16, 8.4), (-12, 0, 16, 15, 5.6)], spoil(WALL_ * 1.4, BRICK_ * 1.2, 8), level=1.8, over=5., rough=1.5, seed=8); W = lambda w, low, high, kind=0: pane_of(w, high - low, shut(w, high - low, 'green') if kind else dark(w, high - low), frame=.55)
    shard(b, at_wall((-25, -17.1), (25, -17.1), -4, -1), [(0, 15), (5, 17.5), (12, 16), (16, 17), (23, 15.4), (29, 17.6), (35, 16.5), (42, 15.4), (46, 12), (50, 7)], [(7.9, 6.6, W(6.4, 6.6, 14.2)), (42.2, 6.6, W(5, 6.6, 14.2, 1)), (25.5, 1.9, pane_of(6.2, 11.1, leaf(6.2, 11.1, 'green'), frame=.8))], **k, seed=3)
    shard(b, at_wall((-25, 19.7), (-25, -17.1), 4, 0), [(0, 23), (4, 21.6), (9, 18), (14, 19), (20, 12), (26, 10), (31, 14), (36.8, 17)], [(9.2, 6.6, W(5.6, 6.6, 14.6))], **k, seed=4); shard(b, at_wall((25, 19.7), (-25, 19.7), 3, 1), [(0, 5), (5, 8), (11, 15.6), (20, 15), (27, 11), (34, 9), (40, 15.4), (50, 21)], [(8, 6.6, W(5, 6.6, 14.2)), (42, 6.6, W(6.4, 6.6, 14.2))], **k, seed=5); shard(b, at_wall((25, -17.1), (25, 19.7), 8, 0), [(0, 8), (5, 11), (10, 5), (20, 3), (30, 4), (36.8, 7)], (), **k, seed=6)
    slabs(b, on, [(-9, 4, 21, 15, 14, 12, 9, 1.6, 3), (13, 5, 17, 13, -26, -10, 12, 1.8, 5)], tarred(TAR, bare=.1), BRICK_ * .8); beams(b, on, [(-20, -8, 1, -4, 2, 2), (2, -12, 1, 14, 4, 2.4), (-2, 15, 1.4, 18, 14, 2)], aged(COPE), (2.4, 2.6)); hatch(b, (-8, 3, on(-8, 3) + 2), paint=IRON * .7, turn=30)
    for x, y, t, a in ((6, -7, 30, 10), (-14, -9, -50, 16), (20, 0, 80, -14)): b.box((-1.4, 1.4), (-3.9, 3.9), (0, .4), lambda c: louvres(c, c.a + 1.4, c.b + 3.9, 2.8, 7.8, PAINTS['green'], 1), at=[put((x, y, on(x, y) + .8), turned(('x', a), ('z', t)))], w=.1)
    sticks(b, on, [(-16, -6, -1, -8, 4, 11), (-2, -8, -1, 4, 4, 9), (12, -3, -1, 18, 8, 7), (4, 10, -1, 11, 16, 9)]); stones(b, on, F, (WALL_ * .9, BRICK_ * .7, WALL_ * .6), 26, seed=7, spread=7.); b.steps((.5, -19.7, 0), (.5, -17.2, 2), 8.6, 2, plaster(SILL * .8)); b.casts(box(-16, 20, -10, 14), (0, 5))
    b.soot = [(8, 2, 8, 19), (-20, 14, 16, 15), (-16, -18, 18, 11), (20, -18, 14, 10), (2, -18, 20, 8)]; grimy(b, 20, .3); return b
