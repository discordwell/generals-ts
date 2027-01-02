# America's dozer: a loader on four large tyres, a broad cabin of plates with three panes ahead of a flat deck, and a bucket that two bent arms hold up high before it.
# While it builds the game swings ARMS, with the cross beam HOUSECOLOR03 on them, about the joint below the cabin, and the BUCKET about its hinge at the end of the arms. TIRE01 to 04 roll.
from vehicles.dozer_parts import *
from vehicles.crusader_parts import badge

REPLACES, DAMAGED = ['avconstdoz_a', 'avconstdoz'], ['avconstdoz_ad', 'avconstdoz_d']
SAND, PALE, STONE, WALL = rgb(177, 168, 146), rgb(208, 201, 181), rgb(140, 132, 110), rgb(116, 109, 91)
EARTH, DISH, SKY, WORN = rgb(140, 112, 78), rgb(150, 118, 78), rgb(150, 166, 172), rgb(170, 164, 148)
FRONT = .7                                                             # so much brighter is the front of the cabin painted than it should look, since it stands in shade
LIFT, HINGE = (2.6, 0, 5.1), (11.6, 0, 11.7)                            # where the arms turn, and the bucket on them
TYRES = {'TIRE01': (-1.58, 7.15, 3.35), 'TIRE02': (-1.58, -7.15, 3.35), 'TIRE03': (-14.49, 7.15, 3.35), 'TIRE04': (-14.49, -7.15, 3.35)}

def swung(arms, bucket):
    """How the game holds arms and bucket: lowered by so many degrees about their joints."""
    A = put(LIFT, about('y', arms)) @ put(-V(*LIFT)); return {'ARMS': A, 'HOUSECOLOR03': A, 'BUCKET': A @ put(HINGE, about('y', bucket)) @ put(-V(*HINGE))}
def upright(x, y, z, s): return put((x, y, z), np.array([(-s, 0, 0), (0, 0, 1), (0, s, 0)], float).T)          # a place on a side wall: Y up along it, Z out of it

def make(hurt=False):
    tip, sag, tail, cab_ = [np.eye(4)] * 4; v = Machine(coat(SAND, PALE, STONE * 1.1, .12)); v.poses = [swung(46, 0), swung(25, 15), swung(5, -60)]
    if hurt:                                                             # the engine has burnt beside its pipes, one of which is broken; the deck hangs on the right behind, the bucket is askew and has lost two teeth, the right front wheel stands crooked
        v.hits = [(-12.4, -2.7, 11.9, 3, (-1, -.3, .2), 1.8), (-2.4, 2, 16, 2.8, (-.6, 1, -.5), 1.6), (-14.6, -6.6, 8.3, 2.9, (-.5, -1, -.3), 1.5), (13.9, 2.4, 11, 3.6, (.4, 1, .3), 1.7), (16.9, -4.2, 6.8, 2.6, (-.7, .2, 1), 1.9), (-7.8, 8.6, 5.6, 1.8, (-.4, 0, 1), 1.5)]
        v.shots = [(-12.35, -1.5, 11.95, .72), (-2, 3, 16, .7), (-11.6, -3.9, 9.9, .6), (13.05, -2.9, 9.5, .62)]; v.smoke = .14
        tip = put((0, 0, -.5)) @ hinged((11.6, 0, 11.7), ('x', 6)); sag = hinged((-10.4, -4, 8.1), ('x', 5), ('y', -2.6)); tail = hinged((-20, 6, 3.7), ('x', 7)); cab_ = hinged((-4, 0, 7.8), ('x', 1.5), ('y', 1.5))
    plain_ = v.coat
    def main(c): plain_(c); worn(c, PALE * 1.12, .6, .32, (.7, 1, 1), 8)
    side = coat(STONE, SAND, WALL * 1.1)
    def wall(c): side(c); worn(c, SAND, .45, .3, (1, 1, .5), 12)
    up = lambda c, k=.85: step(k, k + .08, c.N[:, 2])

    # ---- four large tyres
    def dish(c): c.lay(c.all, DISH * 2.2); q = np.hypot(c.b, c.c); c.lay(band(1.55, 2.1, q, .05), PALE * 2.5)
    tyres(v, TYRES, 3.35, 5.7, dish, skew={'TIRE02': 5} if hurt else {}, pale=rgb(190, 170, 128), deep=.6, rim=.62)

    # ---- what carries all: a dark frame between the wheels, a guard below the bow with two lamps, a bumper of tread plate behind
    v.on('CHASSIS')
    dark = coat(WALL * .62, WALL * .75, WALL * .5)
    def frame(c): dark(c); s = step(.7, .9, np.abs(c.N[:, 1])); c.lay(s * step(5.5, 5.7, c.z), WALL * 1.3); slots(c, s, c.x, c.z, (-17.6, .2, 6.1, 7.3), 14, .5, .6)
    v.hull([(-18.3, 8), (-18.3, 5.6), (-17, 2.9), (1, 2.9), (1.4, 7.9)], 3.9, frame, fine=.7)
    v.round([(-4.2, .8), (4.2, .8)], put((-1.58, 0, 3.35), LEFT), DARK, cols=8, w=0, fine=.3); v.round([(-4.2, .8), (4.2, .8)], put((-14.49, 0, 3.35), LEFT), DARK, cols=8, w=0, fine=.3)
    def guard(c): main(c); joint(c, c.x - 2.9, on=step(.3, .5, c.N[:, 2]), wide=.16); rivets(c, [(3.5, y, 4.9) for y in (-2.1, 2.1)] + [(6.1, y, 4.25) for y in (-2.1, 2.1)], .24); c.lay(.5 * step(5.6, 7.4, c.x), EARTH)
    v.hull([(.2, 7.6), (1.1, 7.4), (2.8, 5.05), (6.7, 4.1), (7.35, 2.6), (7.1, 2), (1.5, 3.3), (.2, 3.3)], 2.65, guard)
    for s in (1, -1): glow(v, [put((7.15, s * 1.6, 3.25), turned(('y', -22)))], .48, 'dead' if hurt and s < 0 else 'lit', .5)
    def mesh(c): i, j = np.floor(c.b / .5), np.floor(c.c / .5); c.lay(c.all, rgb(72, 72, 70)); c.col = c.col * (1 + .8 * step(.34, .2, np.maximum(np.abs(c.b / .5 - i - .5), np.abs(c.c / .5 - j - .5))))[:, None]
    v.box((-20.3, -19.7), (-7.6, 7.6), (2.7, 4.75), mesh, at=[tail], w=.08, fine=1.2); v.box((-19.9, -17), (-.35, .35), (3.2, 4.2), dark, at=[put((0, y, 0)) for y in (-3, 3)])
    # the toolbox between the wheels, which is a step as well, with the badge
    step_ = [(-10.9, 7.9), (-9.3, 5), (-9.1, 2), (-6.5, 2), (-6.3, 5), (-5.1, 7.9)]
    def chest(c): main(c); c.col = c.col * 1.4; joint(c, c.z - 4.5, on=np.abs(c.N[:, 1]), wide=.16)
    if hurt:                                                             # with the plate its lid has gone: a black hollow between three walls, two struts bent across it, and the rest of the plate's frame
        def shell(c): chest(c); inside = step(.3, .5, np.where(np.abs(c.N[:, 1]) > .7, -c.N[:, 1], -c.N[:, 0] * np.sign(c.x + 8))); c.lay(inside, CHAR * 1.3); c.lay(step(.16, .05, c.edge) * step(.4, .7, c.N[:, 2]) * step(.42, .5, cloud(c.P, 1, 58, 2)) * .8, BARE * .9)
        v.hull(step_, (4.6, 8.55), chest, at=FLIP); v.hull(step_, (8.25, 8.55), shell, w=.06); v.hull([(-9.35, 5.5), (-9.15, 4.9), (-9.05, 2.1), (-6.55, 2.1), (-6.45, 4.9), (-6.35, 5.5)], (4.6, 8.3), lambda c: (c.lay(c.all, CHAR), np.subtract(c.lies, 1, out=c.lies)), w=.03, fine=.4)
        for wall_ in ([(-6.3, 5), (-5.1, 7.9), (-5.45, 7.9), (-6.65, 5)], [(-10.9, 7.9), (-9.3, 5), (-8.95, 5), (-10.55, 7.9)]): v.hull(wall_, (4.6, 8.3), shell, w=.05)
        bent_ = lambda c: (c.lay(c.all, STEEL * 1.35), c.lay(step(.45, .6, cloud(c.P, .9, 59, 2)) * .85, CHAR * 2), c.lay(step(.6, .7, cloud(c.P, 1.2, 60, 2)) * .7, BARE))
        for path, r in (([(-9.9, 4.5, 7.6), (-9, 6.2, 7.1), (-8.2, 8.2, 7.4)], .15), ([(-7.2, 4.5, 7.7), (-7.1, 6.1, 7.9), (-6.2, 8.1, 7)], .15), ([(-10.5, 8.42, 8.1), (-9.1, 8.5, 8.3), (-7.5, 8.25, 7.95), (-6.5, 7.7, 7.2), (-6.3, 7.3, 6.7)], .19)): v.tube(path, r, bent_, 4, fine=.9)
    else: v.hull(step_, (4.6, 8.55), chest, both=True)
    [badge(v, upright(-7.8, s * 8.58, 6.15, s), 2.5, 2.7, .6) for s in (1, -1)]

    # ---- the deck, a plate on each side: a pale border round dark tread plate with stripes along its edge
    def deck(c):
        main(c); top = up(c); d = np.maximum(np.abs(c.a + 11.7) - 5.75, np.abs(c.b - 5.85) - 2.05); on = top * step(.05, -.05, d); i, j = np.floor(c.a / .55), np.floor(c.b / .55)
        c.col = c.col * (1 - .5 * top * band(-.02, .2, d, .05))[:, None]; c.lay(on, rgb(74, 74, 70)); c.col = c.col * (1 + .55 * on * step(.36, .2, np.maximum(np.abs(c.a / .55 - i - .5), np.abs(c.b / .55 - j - .5))))[:, None]; striped(c, on * step(6.1, 6.18, c.b), c.a - c.b, 1.05, .98)
    PLATE = [(-18.25, 7.85), (-18.25, 8.35), (-5.15, 8.35), (-5.15, 7.85)]
    if hurt:                                                             # ahead on the left it has been torn off, as far as the wheel
        def rest(c): deck(c); c.lay((c.a > -11) * step(8.5, 8.3, c.b) * step(3.4, 3.6, c.b) * step(.34, .16, c.edge), BARE * 1.1); c.bare = np.maximum(c.bare, c.a > -11)
        v.stack([(-18.25, 3.3), (-18.25, 8.6), (-10.9, 8.6), (-10.1, 7.5), (-10.5, 6.9), (-9.1, 6), (-9.5, 5.2), (-8, 4.3), (-8.2, 3.3)], [(7.85, 0), (8.35, 0)], rest, w=.06); v.hull(PLATE, (3.3, 8.6), deck, w=.1, at=sag @ FLIP)
    else: v.hull(PLATE, (3.3, 8.6), deck, w=.1, both=True)
    v.add(solid([[(-5.6, 7.4, z), (-5.6, 8.5, z), (-3.2, 5, z), (-3.2, 4, z)] for z in (7.85, 8.3)], .08), main, FLIP if hurt else None, both=not hurt)                             # stays from the deck to the cabin

    # ---- the engine: a long hood with its vent behind, slots along both sides, two pipes
    def hood(c):
        main(c); top, beside = up(c), step(.7, .9, np.abs(c.N[:, 1])); c.lay(beside * .7, STONE * 1.05); slots(c, beside, c.x, c.z, (-14, -10.1, 9.4, 10.6), 6, .5, .6); joint(c, c.x + 14.75, on=1., wide=.17); joint(c, c.z - 11.2, on=beside, wide=.12, deep=.5)
        d = np.abs(np.abs(c.y - 1.3) * .96 + c.x + 12.35) - .46; k = step(.07, -.05, d) * step(1.9, 1.8, np.abs(c.y - 1.3)) * top; c.lay(top * step(.34, .1, d) * step(2.15, 1.95, np.abs(c.y - 1.3)) * .55, rgb(96, 74, 48)); c.lay(k, rgb(255, 255, 250) * 1.15); c.spared = k          # its tip clear of the housing ahead, which would hide it from where one plays
        for x in (-13.35, -11.25): c.lay(.75 * top * step(1.1, .4, np.hypot(c.x - x, c.y + 2.2)), rgb(70, 52, 38))
    v.add(solid([[(x, -3.9, 8.3), (x, -3.9, t - .5), (x, -3.5, t), (x, 3.5, t), (x, 3.9, t - .5), (x, 3.9, 8.3)] for x, t in ((-14.75, 11.95), (-9.2, 11.95))], .12), hood)
    def vent(c):
        main(c); top = step(.75, .9, c.N[:, 2]); rear = step(.6, .8, -c.N[:, 0]); beside = step(.7, .9, np.abs(c.N[:, 1])); c.lay(beside * .7, STONE * 1.05); c.lay(beside * step(.05, -.05, rounded(c.x, c.z, (-18.9, -15.6, 9.2, 10.6), .2)), DARK * .5); slots(c, rear, c.y, c.z, (-3.1, 3.1, 8.9, 10), 7, .5, .8)
        on = top * step(.05, -.05, rounded(c.x, c.y, (-18.4, -16, -2.8, 2.8), .15)); t = (c.y + 2.8) / 5.6 * 5; c.lay(on, DARK * .5); c.lay(on * band(.28, .8, t % 1, .07) * band(-18.1, -16.3, c.x, .05), PALE * 1.15); c.lies -= on
    v.add(solid([[(x, -w_, 8.45), (x, -w_, t - .4), (x, .4 - w_, t), (x, w_ - .4, t), (x, w_, t - .4), (x, w_, 8.45)] for x, t, w_ in ((-19.65, 10.95, 3.4), (-14.75, 11.7, 3.75))], .12), vent)
    for s in (1, -1): v.box((-.1, .1), (-.5, .5), (-.3, .3), lambda c: (c.lay(c.all, DARK), c.lay(step(.08, .14, c.edge), rgb(214, 36, 22) * 1.9)), at=[put((-18.35, s * 7.4, 7.9 + .2))], w=.04)
    chimney(v, (-13.35, -2.2, 11.9), .42, 2.9, None, .3 * hurt, 10); chimney(v, (-11.25, -2.2, 11.9), .42, 2.2 if hurt else 4.1, turned(('y', 24), ('x', -18)) if hurt else None, hurt, 10)

    # ---- the cabin: a broad box of plates, three panes ahead, a dark window in each door, a vent in its roof
    def cabin(c):
        main(c); ahead, behind, beside = (step(.6, .85, q) for q in (c.N[:, 0], -c.N[:, 0], np.abs(c.N[:, 1]))); c.lay(beside * .75, STONE * 1.15); c.lay(.5 * ahead, PALE); c.col = c.col * (1 + FRONT * ahead)[:, None]
        for k, y in enumerate((-3.05, 0, 3.05)):                         # the three panes by which one knows it: pale and a little green below, where the ground lies in them, darker under the roof, each in a narrow light frame
            d = rounded(c.y, c.z, (y - 1.2, y + 1.2, 12.25, 14.9), .25); c.lay(ahead * band(.1, .32, d, .05), PALE * 2.1); c.lay(ahead * step(.14, .06, d), DARK * .7); c.lay(ahead * step(.02, -.05, d), mix(rgb(212, 234, 212) * 1.85, rgb(100, 116, 84) * 1.1, step(.34, .9, (c.z - 12.25) / 2.65)), .35); c.lies -= ahead * step(.4, .3, d); c.bare = np.maximum(c.bare, ahead * step(.4, .3, d))
            if hurt and k != 1: broken(c, ahead, np.maximum(d, 12.9 + .5 * (c.y - y) - c.z) if k else d, c.y - y, c.z - 13.5, 3 + k, .38)          # of the third the lower half is left
        slots(c, ahead, c.y, c.z, (-3.9, -.5, 10.5, 11.3), 5, .5); slots(c, ahead, c.y, c.z, (.5, 3.9, 10.5, 11.3), 5, .5); joint(c, c.z - 9.9, on=ahead, wide=.15)
        for s in (1, -1): k = ahead * step(.05, -.05, rounded(c.y, c.z, (s * 3.9 - .6, s * 3.9 + .6, 8.7, 9.3), .12)); c.lay(k, rgb(255, 206, 60) * 2.2); c.spared = k
        c.lay(beside * step(.3, .22, rounded(c.x, c.z, (-3.35, -.85, 11.95, 14.8), .2)), PALE * 1.2); pane(c, beside, rounded(c.x, c.z, (-3.35, -.85, 11.95, 14.8), .2), (c.z - 11.9) / 2.9, SKY * .9); joint(c, rounded(c.x, c.z, (-3.6, -.6, 8.3, 11.4), .25), on=beside, wide=.13); rivets(c, [(x, s * 4.86, z) for x in (-3.1, -1.1) for z in (8.9, 10.8) for s in (1, -1)], .2)
    v.add(solid([[(-4, -4.86, z), (x, -4.86, z), (x, 4.86, z), (-4, 4.86, z)] for z, x in ((7.8, 0), (11.6, 0), (15.3, -.35))], .12), cabin, cab_)
    def roof(c):
        main(c); c.col = c.col * 1.05; top = up(c); on = top * step(.05, -.05, rounded(c.x, c.y, (-3.15, -1, -3.3, 3.3), .15)); t = (c.y + 3.3) / 6.6 * 6; c.lay(on, DARK * .45); c.lay(on * band(.28, .78, t % 1, .07) * band(-2.9, -1.25, c.x, .05), PALE * 1.2); c.lies -= on; joint(c, np.abs(c.y) - 3.75, on=top, wide=.12, deep=.4)
    v.stack([(-.26, 4.95), (-4.1, 4.95), (-4.1, -4.95), (-.26, -4.95)], [(15.2, .12), (15.35, 0), (15.9, 0), (16, .1)], roof, w=.08, at=cab_)          # it ends where the wall does: reaching over, it would lay its shadow on all of the front

    # ---- the army's colour: the housing behind the cabin, a locker on each side of the engine, the cross beam between the arms
    v.on('HOUSECOLOR01')
    def housing(c): livery(.2)(c); top = up(c); joint(c, c.x + 7.2, on=top, wide=.15, deep=.55); joint(c, rounded(c.x, c.y, (-6.4, -4.6, -1.5, 1.5), .2), on=top, wide=.13, deep=.5); slots(c, step(.7, .9, np.abs(c.N[:, 1])), c.x, c.z, (-8.7, -4.9, 9.6, 11.6), 5, .5)
    v.hull([(-10.2, 8.35), (-10.2, 13.2), (-9.8, 13.5), (-4.05, 14.3), (-4.05, 8.35)], 3.6, housing, w=.12)
    v.on('HOUSECOLOR02')
    def locker(c): livery(.2)(c); joint(c, c.x + 14.2, on=1., wide=.15, deep=.55); joint(c, c.z - 9.25, on=step(.7, .9, np.abs(c.N[:, 1])), wide=.13, deep=.5); c.lay(step(.05, -.05, rounded(np.abs(c.x + 14.2), c.z, (1.2, 1.8, 8.9, 9.1), .05)) * step(.7, .9, np.abs(c.N[:, 1])), DARK)
    for M in (np.eye(4), sag @ FLIP): v.box((-17.3, -11.1), (3.95, 6), (8.3, 9.85), locker, at=[M], w=.1)
    v.on('HOUSECOLOR03')
    def beam(c): livery(.2)(c); k = np.maximum(np.abs(c.b) - 1.5, 0); c.lay(step(.34, .26, np.hypot(k, c.a)) * step(.7, .9, c.LN[:, 2]) * .75, DARK * 1.5)
    v.box((-1.35, 1.35), (-2.95, 2.95), (-.3, .3), beam, at=[put((5.75, 0, 12.55), turned(('y', 42)))], w=.1)

    # ---- the arms: each a bent box of steel with stripes on its leg, a cylinder along it, and a rod in the middle that tips the bucket
    v.on('ARMS')
    ARM = [(1.75, 4.5), (2.3, 4.1), (3.3, 4.6), (6.9, 12.2), (11.7, 11.05), (11.75, 12.35), (7.1, 13.75), (4.9, 14), (4.35, 13.4)]
    def arm(c):
        main(c); flat = step(.7, .9, np.abs(c.N[:, 1])); c.col = c.col * (1 + .3 * flat)[:, None]; q = V(2.9, 5.1); w = unit(V(5.3, 12.6) - q); along_, off = (c.x - q[0]) * w[0] + (c.z - q[1]) * w[1], (c.x - q[0]) * w[1] - (c.z - q[1]) * w[0]
        striped(c, flat * step(.05, -.05, np.maximum(np.abs(off - .12) - .5, np.abs(along_ - 4.1) - 3)), along_ + off, .72, 1.45); joint(c, np.where(along_ > 7.4, c.x - 7.3, 9), on=flat, wide=.14)
    v.hull(ARM, (2.95, 3.7), arm, both=True, w=.1)
    v.round([(-.45, .75), (.5, .75), (.55, 0)], put((2.6, 3.4, 5.1), LEFT), WALL, both=True, cols=10); v.round([(-.45, .62), (.5, .62), (.55, 0)], put((11.5, 3.4, 11.7), LEFT), WALL, both=True, cols=10)
    a, b = V(3.1, 2.3, 5.3), V(5.3, 2.3, 11.9); M, long = along(a, b), np.linalg.norm(b - a); v.round([(0, 0), (0, .5), (4.2, .5), (4.25, 0)], M, wall, both=True, cols=10, w=.05); v.round([(4, .28), (long, .28), (long, 0)], M, lambda c: c.lay(c.all, rgb(214, 216, 212), .3), both=True, cols=8, w=0)
    a, b = V(6, 0, 12.2), V(11.4, 0, 11.75); M, long = along(a, b), np.linalg.norm(b - a); v.round([(0, 0), (0, .6), (2.9, .6), (2.95, 0)], M, main, cols=12, w=.05); v.round([(2.8, .33), (long, .33), (long, 0)], M, lambda c: c.lay(c.all, rgb(214, 216, 212), .3), cols=8, w=0)

    # ---- the bucket: a hollow of bent steel between two cheeks, a lip on top, a cutting edge with five teeth
    v.on('BUCKET', lean=tip)
    curve = [(16, 15.4), (12.95, 13.6), (14.55, 8.15), (18.4, 6.45)]          # a hood, a back and a floor, folded twice
    def sheet(c):                                                        # its back pale metal with sharp scratches, the floor brown and worn by what it has carried
        plain_(c); hollow, rear = step(.05, .25, c.LN[:, 0]), step(.05, .25, -c.LN[:, 0]); floor = hollow * step(8.19, 8.11, c.c); hood = hollow * step(.3, .6, -c.LN[:, 2]); back = hollow - floor - hood; run = cloud(c.L * V(1, 1.2, .12), .8, 53, 2); c.col = c.col * (1 + .2 * rear + .35 * hood)[:, None]
        c.lay(back * .9, mix(WORN * 1.42, EARTH * 1.5, .6 * step(.56, .68, run) + .3 * step(9.4, 8.2, c.c)) * (1 + .5 * step(10.5, 13.6, c.c))[:, None]); c.lay(floor * .9, mix(EARTH * 1.05, WORN * .9, step(15.2, 18, c.a + 2.4 * (run - .5))))
        scored(c, back, c.b, c.c, 8.3, 13, 24, 91, light=.25, deep=.25); scored(c, floor, c.b, -c.a, -18.4, -13.8, 26, 93, light=.4, deep=.3)
        for z in (8.15, 13.6): c.col = c.col * (1 - .55 * hollow * np.exp(-((c.c - z - .14) / .1) ** 2))[:, None]
        c.lay(.65 * hollow * np.exp(-((c.c - 8.08) / .09) ** 2), WORN * 1.5)
        c.lay(rear * step(.2, .1, np.abs(np.abs(c.b) - 2)) * .6, DARK); c.bare = c.all
    v.add(bent([(11.65, 13.9), (15.9, 15.75), *curve, (18.5, 6.2), (16, 6.2), (11.65, 10.5)], (-5.75, 5.75), .1, 34), sheet)
    cheek_ = [(11.65, 13.9), (15.85, 15.85), (16.35, 15.3), (18.75, 6.4), (18.6, 6.15), (16, 6.15), (11.65, 10.5)]; side_ = [(12.4, 13.5), (15.6, 15), (17.7, 7), (16.3, 7), (12.4, 10.8)]
    def cheek(c):
        plain_(c); flat = step(.7, .9, np.abs(c.LN[:, 1])); c.bare = c.all; c.lay((1 - flat) * .85, STONE * .9); p = np.array(side_, float); d = unit(np.roll(p, -1, 0) - p); q = np.max([-(c.a - x) * b_ + (c.c - z) * a_ for (x, z), (a_, b_) in zip(p, d)], 0); c.col = c.col * (1 + .3 * flat)[:, None]; joint(c, q, on=flat, wide=.16); c.lay(flat * step(.05, -.05, q) * .4, STONE * 1.3)
    v.hull(cheek_, (5.65, 6.05), cheek, both=True, w=.1)
    v.hull([(14.9, 15.25), (16.3, 15.1), (16.45, 15.4), (15.95, 15.88), (15.4, 15.65)], 5.8, lambda c: (plain_(c), c.lay(c.all * .7, STONE), np.maximum(c.bare, 1, out=c.bare)))
    v.hull([(15.8, 6.6), (17.6, 6.75), (18.95, 6.35), (18.95, 6.15), (15.8, 6.1)], 5.85, lambda c: (c.lay(c.all, STEEL * 1.5), c.lay(.5 * step(.45, .6, cloud(c.P, .6, 54, 2)), EARTH)), w=.05)
    def tooth(c): c.lay(c.all, mix(EARTH * 1.15, rgb(176, 158, 124), step(17.4, 18.8, c.a + .8 * (cloud(c.P, .8, 55, 2) - .5)))); c.lay(step(19.1, 19.9, c.a) * .7, rgb(226, 218, 196))
    v.add(solid([[(x, -s, lo), (x, s, lo), (x, s * .8, hi), (x, -s * .8, hi)] for x, s, lo, hi in ((17.5, .8, 6.12, 6.8), (18.6, .78, 6.12, 6.78), (20.55, .2, 6.2, 6.36))], .05), tooth, at=[put((0, y, 0)) for y in ((-4.9, 0, 4.9) if hurt else (-4.9, -2.45, 0, 2.45, 4.9))])
    def rib(c): wall(c); c.col = c.col * 1.35; c.bare = c.all
    v.box((11.3, 12), (-.35, .35), (10.9, 13.3), rib, at=[put((0, y, 0)) for y in (-3.95, 3.95, -2.75, 2.75)]); v.box((11.5, 12), (-5.6, 5.6), (13, 13.7), rib)
    return v

def various(hurt=False): from vehicles import brought; return brought.dozer(make(hurt), hurt)
