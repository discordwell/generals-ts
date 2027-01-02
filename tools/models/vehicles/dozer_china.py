# China's dozer: a tracked bulldozer, its drive wheel high up behind, with a broad blade folded once across, a tall cabin with a star on its roof, and two lamps on top of the cylinders that lift the blade.
# While it builds the game swings ARMS about the joint at the bonnet, and the BUCKET on them about its hinge.
from vehicles.dozer_parts import *

REPLACES, DAMAGED = ['nvconstdoz_a', 'nvconstdoz'], ['nvconstdoz_ad', 'nvconstdoz_d']
SAGE, CREAM, MOSS, FRAME = rgb(170, 178, 132), rgb(207, 211, 171), rgb(126, 138, 89), rgb(70, 82, 58)
EARTH, WORN, SKY = rgb(150, 128, 88), rgb(206, 200, 176), rgb(146, 164, 174)
RUSTY, METAL = rgb(140, 110, 70), rgb(170, 166, 134)
FOLD, TEAR = 7.5, 8.8                                                        # how high the blade is folded: above it the sheet leans back, below it runs forward to the cutting edge; and how far down it is torn when it has been hit
ROLLERS, IDLERS, DRIVE, TRACK = (-14.6, -11.2, -7.8, -4.4, -1, 2), ((4.9, 2.02, 1.55), (-17.65, 2.15, 1.72)), (-10.9, 5.95, 1.74), (5, 8.4)
HINGE, LIFT = (11.1, 0, 7.4), (3.2, 0, 10.1)                            # of the blade, and of the arms at the bonnet

def swung(arms, blade):
    """How the game holds arms and blade: turned by so many degrees about their joints, up if more than 0."""
    A = put(LIFT, about('y', -arms)) @ put(-V(*LIFT)); return {'ARMS': A, 'BUCKET': A @ put(HINGE, about('y', -blade)) @ put(-V(*HINGE))}

def make(hurt=False):
    roof_, beam_, pipe_ = [np.eye(4)] * 2 + [None]; side = coat(MOSS, SAGE, MOSS * .85); v = Machine(coat(SAGE, CREAM, MOSS * 1.1, .13)); v.poses = [swung(15, 30), swung(-16, -28), swung(5, 35)]; v.look['steel'] = rgb(118, 104, 82), rgb(226, 214, 180), rgb(18, 16, 14)
    if hurt:                                                             # the engine has burnt out of its left side, a shell has gone into the deck behind on the right; the blade is torn from its upper edge half way down, the right beam has come loose
        v.hits = [(.4, 3, 9.6, 3.6, (-1, .2, .6), 2.1), (-12.8, -5.6, 11.9, 3.5, (-.5, -1, -.2), 1.7), (-5.8, 5.6, 9.9, 2.1, (-1, .3, .2), 2), (13, -1.5, 10.2, 2.7, (.2, 1, -.5), 1.7), (11.2, -3.9, 10, 2.3, (-.2, -1, -.9), 1.5), (16, 6.5, 3.5, 2.2, (-.6, 0, 1), 1.6), (-10.9, -1.7, 17.3, 2.1, (-1, -.4, -1), 1.7), (10, 9.8, 4, 1.5, (-1, 0, 0), 1)]
        v.shots = [(-12.4, -4.7, 11.95, .95), (1.4, 3.02, 9.3, .75), (-16.7, 3.2, 10.6, .6), (-5.6, 5.2, 9.95, .6), (14.4, 4.9, 5.1, .75)]; v.smoke = .2
        roof_ = hinged((-11.6, 2.6, 16.5), ('x', 4), ('y', 2.5)); beam_ = hinged((-11.5, -9.7, 3.6), ('y', 3.2), ('z', -.6)); pipe_ = turned(('y', -16), ('x', 12))
    plain_ = v.coat
    def main(c): plain_(c); worn(c, WORN * 1.1, .6, .4, (.7, 1, 1), 8)
    def wall(c): side(c); worn(c, SAGE * 1.1, .5, .35, (1, 1, .5), 12)
    up = lambda c, k=.8: step(k, k + .1, c.N[:, 2])

    # ---- between and beside the tracks
    v.on('CHASSIS')
    v.hull([(-16.9, 8.9), (-16.3, 2.3), (-15, 1.4), (5.8, 1.4), (7.3, 2.8), (6.9, 4), (3.2, 4.7), (-3.4, 8.3), (-4, 8.9)], 4.85, lambda c: (wall(c), back(c)))
    def back(c):                                                         # behind: a door, two hooks and a lamp at each corner
        on = step(.7, .9, -c.N[:, 0]); c.lay(on, MOSS * 1.25); joint(c, rounded(c.y, c.z, (-2, 2, 2.9, 7.1), .3), on=on, wide=.2); c.lay(on * step(.05, -.05, rounded(c.y, c.z, (1.1, 1.5, 4.6, 5.5), .1)), DARK)
        for s in (1, -1): c.lay(on * step(.05, -.05, rounded(c.y, c.z, (s * 3.4 - .6, s * 3.4 + .6, 6, 7), .15)), DARK * .6)
    v.wheel([(x, 6.7, 1.5) for x in ROLLERS], 1.06, 2.7, rgb(150, 132, 104), tyre=.16, cols=10, deep=.2)
    for x, z, r in IDLERS: v.wheel([(x, 6.7, z)], r, 2.6, rgb(224, 206, 170) * 1.9, tyre=.22, cols=14, deep=.4)
    v.cog((DRIVE[0], 6.7, DRIVE[1]), DRIVE[2], 2.6, teeth=11, paint=rgb(224, 206, 170) * 2.1, deep=.3)
    v.wheel([(-3.5, 6.9, 4.55)], .62, 2, CREAM, tyre=.2, cols=10)
    v.track(('TREADSL01', 'TREADSR01'), [(x, 1.5, 1.06) for x in ROLLERS] + [*IDLERS, DRIVE], TRACK, pattern='bars')
    def frame(c):
        wall(c); c.col = c.col * 1.5; joint(c, *(c.x - x for x in (-12.9, -7.9, -2.9)), on=np.abs(c.N[:, 1]), wide=.2); rivets(c, [(x + s * .8, y * 8.55, 2.45 + k * .5) for x in (-12.9, -7.9, -2.9) for s in (1, -1) for k in (1, -1) for y in (1, -1)], .2)
    v.hull([(-18.3, 2.5), (-17.4, 1.6), (4.6, 1.6), (5.5, 2.2), (4.9, 3.2), (-17.2, 3.25)], (7.2, 8.55), frame, both=True)
    v.hull([(-14.2, 3), (-7.2, 3), (-9.9, 5.4), (-12, 5.4)], (6, 7.4), wall, both=True, w=.2)                                            # it carries the drive wheel

    # ---- the beams beside the tracks that push the blade, joined ahead of them
    def beam(c): main(c); c.lay(.5 * step(.5, .64, cloud(c.P * V(.5, 1, 1), .6, 31, 2)), EARTH); rivets(c, [(x, s * 10.2, z) for x in (-12.5, 7.3) for z in (3.2, 4.2) for s in (1, -1)], .24); c.lay(step(.16, .08, np.hypot(c.x - 7.3, np.abs(c.y) - 9.7)), DARK)
    BEAM = [(-13.1, 3), (-12.7, 2.55), (7.6, 2.55), (8.05, 3), (8.05, 4.4), (7.7, 4.75), (-12.7, 4.75), (-13.1, 4.4)]; v.hull(BEAM, (9.15, 10.2), beam); v.hull(BEAM, (-10.2, -9.15), beam, at=beam_)
    v.round([(-1, .85), (.9, .85), (.95, 0)], put((-11.5, 8.6, 3.6), LEFT), MOSS, both=True, cols=10)
    for y in ((3, 9.3), (-4.6, -3) if hurt else (-9.3, -3)): v.box((7.1, 7.95), y, (2.75, 4.1), lambda c: (wall(c), worn(c, SAGE, .5, .5)))

    # ---- the body behind: a deck with a lid on each side of the cabin, the stripes round it
    def deck(c):
        main(c); top, stand = up(c, .9), step(.5, .3, c.N[:, 2]); c.lay(stand, MOSS * 1.1); way = np.where(np.abs(c.N[:, 0]) > .6, c.y, c.x * np.sign(c.y + 1e-9)); on = stand * band(10.25, 11.45, c.z, .04) * step(.1, .25, c.edge)
        striped(c, on, way + c.z, .95, 1.5); joint(c, c.z - 10.1, on=stand, wide=.16)
        for s in (1, -1): sunk_(c, top, (-15.1, -9.5), (s * 4.95 - 1.65, s * 4.95 + 1.65)); joint(c, np.maximum(np.abs(c.y - s * 4.95) - .0, np.abs(c.x + 12.3) - 2.6), on=top, wide=.15, deep=.5)
    v.stack([(-8.7, 7), (-16.7, 7), (-16.7, -7), (-8.7, -7)], [(8.45, .7), (9, 0), (11.8, .12), (11.95, .25)], deck, w=.1)
    v.box((-.12, .12), (-.75, .75), (-.36, .36), lambda c: (c.lay(c.all, CREAM * 1.6), c.lay(step(.1, .18, c.edge), rgb(214, 36, 22) * 1.9)), at=[put((-16.72, s * 5.9, 9.5)) for s in (1, -1)], w=.05, fine=1.3)
    # boxes before it with louvred lids
    def chest(c): main(c); top = up(c, .9); sunk_(c, top, (-7.7, -4.3), (np.sign(c.y) * 5 - 1.45, np.sign(c.y) * 5 + 1.45)); slots(c, top, c.x, np.abs(c.y) - 5, (-7.6, -4.4, -1.15, 1.15), 4, .4); c.lay(step(.5, .3, c.N[:, 2]) * .75, MOSS)
    v.box((-8.75, -3.4), (2.9, 7), (8.15, 9.95), chest, both=True, w=.1)

    # ---- the bonnet, and the guard before the radiator
    nose = lambda z: 4 + (11.45 - z) * .37; section = [(-3, 4), (-3, 10.6), (-2.3, 11.45), (2.3, 11.45), (3, 10.6), (3, 4)]
    def hood(c):
        main(c); stand = step(.5, .3, c.N[:, 2]); c.lay(stand * .6, MOSS * 1.1); slots(c, stand, c.x, c.z, (-2.7, 2.9, 8.6, 10.3), 6, .5)
        striped(c, stand * step(.05, -.05, rounded(c.x, c.z, (-.6, 5.4, 6.3, 7.8), .1)), c.x * np.sign(c.y) + c.z, 1.05, 1.7); joint(c, c.z - 8.1, on=stand * (c.x > -3))
    v.add(solid([[(-3.9, y, z) for y, z in section], [(nose(z) + .1, y, z) for y, z in section]]), hood)
    guard_ = [(-3.35, 2.5), (-3.35, 10.4), (-2.5, 11.35), (2.5, 11.35), (3.35, 10.4), (3.35, 2.5)]
    lean = np.degrees(np.arctan(.37)); G = lambda y, t: put((nose(7.2) + 1.02, y, 7.2), turned(('y', -lean))) @ put((t, 0, 0))
    def guard(c):                                                        # a narrow dark slot, a light frame round it
        main(c); ahead = step(.6, .8, c.N[:, 0]); c.col = c.col * (1.05 + .4 * ahead)[:, None]; d = np.maximum(np.abs(c.y) - 1.5, np.abs(c.z - 6.85) - 3.15); c.lay(ahead * step(.62, .52, d), CREAM * 1.9); joint(c, d - .66, on=ahead, wide=.16, deep=.5); c.lay(.5 * step(5, 3, c.z), EARTH)
    v.add(solid([[(nose(z) + d, y, z) for y, z in guard_] for d in (0, 1)]), guard)
    v.box((-.1, .05), (-1.5, 1.5), (-3.75, 2.95), lambda c: (c.lay(c.all, DARK * .3), np.subtract(c.lies, 1, out=c.lies)), at=[G(0, 0)], w=.02, fine=.6)
    def bar(c): c.lay(c.all, mix(rgb(178, 142, 92), rgb(208, 204, 188), step(1.25, .5, np.abs(c.b + .2)))); c.lay(step(.3, -.6, c.LN[:, 2]), DARK); c.bare = c.all * .7
    v.hull([(.02, -.2), (.2, -.12), (.2, .1), (.02, .22)], 1.3, bar, at=[G(0, 0) @ put((0, 0, z)) for z in np.linspace(-3.2, 2.45, 7)], w=.05, fine=.9)

    # ---- the cabin: dark posts, large panes, a pale roof that reaches over them
    def cabin(c):
        c.lay(c.all, FRAME); worn(c, MOSS * 1.2, .5, .1, seed=4); ahead, behind, beside = (step(.6, .85, q) for q in (c.N[:, 0], -c.N[:, 0], np.abs(c.N[:, 1]))); tilt = (c.z - 9) * .12
        wind = rounded(c.y, c.z, (-1.98, 1.98, 11.95, 15.3), .14); c.lay(ahead * step(.3, .24, wind), rgb(236, 242, 232) * 2.6); c.lay(ahead * step(0, -.06, wind), mix(rgb(112, 142, 168) * 1.95, rgb(158, 190, 214) * 2.25, step(.1, .95, (c.z - 11.95) / 3.35 + .25 * step(.2, 1.6, c.y + (c.z - 13.6) * .5))), .35)          # pale glass in a white frame, and dark all round it
        if hurt: broken(c, ahead, np.maximum(wind, -1.3 - c.y - .5 * (c.z - 13.6)), c.y - .5, c.z - 14, 5, .5); broken(c, beside * (c.y > 0), rounded(c.x, c.z, (-8.35, -4.35, 12.75, 16), .3), c.x + 6.3, c.z - 14.4, 8, .42)
        pane(c, behind, rounded(c.y, c.z, (-2.1, 2.1, 12.4, 16), .3), (c.z - 12.3) / 3.7, frame=FRAME * 1.6, glass=SKY * 1.45)
        for a, b, lo, hi in ((-8.35, -4.35, 12.75, 16), (-11.4 + 0, -9.15, 12.75, 16), (-8.35, -4.35, 9.7, 12.1)): pane(c, beside, rounded(c.x - tilt * 0, c.z, (a, b, lo, hi), .3), (c.z - lo) / (hi - lo), frame=FRAME * 1.6, glass=SKY * 1.45)
        joint(c, rounded(c.x, c.z, (-8.8, -3.95, 9.2, 16.4), .3), on=beside, wide=.14); c.lay(beside * step(.05, -.05, rounded(c.x, c.z, (-8.1, -7.2, 12.3, 12.52), .05)), STEEL * 2)
    v.add(solid([[(a, y, z), (b, y, z), (b, -y, z), (a, -y, z)] for a, b, y, z in ((-12.5, -3.5, 2.95, 8.6), (-12.35, -3.55, 2.95, 11.6), (-11.75, -3.95, 2.55, 16.5))], .2), cabin)
    v.round([(-.2, .5), (.28, .5), (.34, .44), (.34, 0)], put((-3.85, 0, 15.95)), DARK * .9, cols=12, w=.05, fine=.8); glow(v, [put((-3.56, 0, 15.95), turned(('y', -14)))], .43)          # the lamp out of which the game's light falls
    def roof(c): main(c); c.col = c.col * 1.04; top = up(c, .9); red_star(c, c.y, -(c.x + 6.1), 1.95, top); slots(c, top, c.x, c.y, (-11, -8.9, -.9, .9), 3, .42); joint(c, rounded(c.x, c.y, (-11.55, -3.75, -2.35, 2.35), .5), on=top, wide=.13, deep=.35)
    v.stack([(-3.35, 2.4), (-3.75, 2.8), (-11.65, 2.8), (-12, 2.4), (-12, -2.4), (-11.65, -2.8), (-3.75, -2.8), (-3.35, -2.4)], [(16.35, .2), (16.5, 0), (17.18, 0), (17.3, .12)], roof, w=.08, at=roof_)
    chimney(v, (-.9, -1.15, 11.3), .78, 3.3 if hurt else 3.6, pipe_, .5 * hurt)

    # ---- the army's colour: a field on the bonnet, a lid behind the cabin, a sleeve round both beams
    v.on('HOUSECOLOR01')
    def field(c): livery()(c); joint(c, *(c.x - x for x in (-2.2, 1.9)), on=up(c, .9), wide=.14, deep=.5); c.lay(step(1.15, 1.05, np.hypot(c.x + .9, c.y + 1.15)), DARK)
    v.stack([(3.55, 1.6), (-3.55, 2.45), (-3.55, -2.45), (3.55, -1.6)], [(11.35, 0), (11.58, 0), (11.66, .1)], field, w=.05)
    v.stack([(-12.6, 2.75), (-15.9, 2.75), (-15.9, -2.75), (-12.6, -2.75)], [(11.8, 0), (12.02, 0), (12.1, .1)], lambda c: (livery()(c), joint(c, rounded(c.x, c.y, (-15.2, -13.3, -1.5, 1.5), .3), on=up(c, .9), wide=.14, deep=.5)), w=.05)
    ring = [(9, 2.9), (9, 4.65), (9.3, 5), (10.3, 5), (10.6, 4.65), (10.6, 2.9), (10.25, 2.45), (9.35, 2.45)]
    def sleeve(c): livery()(c); joint(c, *(c.x - x for x in (-6.85, -4, -1.15, 1.7)), wide=.2, deep=.6)
    v.add(solid([[(x, y, z) for y, z in ring] for x in (-9.75, 4.75)], .12), sleeve, [np.eye(4), beam_ @ FLIP])

    # ---- arms: a joint at the bonnet, a bar across to the cylinder that lifts the blade, its rod down to the blade, a lamp on its top
    v.on('ARMS')
    a, b = V(6.15, 4.75, 14.6), V(10.55, 4.75, 6.9); M = along(a, b); long = np.linalg.norm(b - a)
    def tube(c): c.lay(c.all, camo(c, rgb(226, 224, 204) * 1.22, rgb(240, 238, 224) * 1.22, CREAM * 1.1, .3, 7)); worn(c, CREAM * 1.5, .3, .25, seed=14); [c.lay(band(t - .28, t + .28, c.a, .04), MOSS * .8) for t in (.5, 5.2)]
    v.round([(.05, 0), (.05, .8), (.25, .88), (5.4, .88), (5.6, .7), (5.6, 0)], M, tube, both=True, cols=14, w=.06)
    v.round([(5.5, .46), (long - .5, .46), (long - .5, 0)], M, lambda c: c.lay(c.all, rgb(206, 208, 204), .3), both=True, cols=10, w=0)
    v.round([(0, .7), (1.5, .7), (1.55, 0)], put((10.5, 4, 6.95), LEFT), wall, both=True, cols=10)
    for S, state in ((np.eye(4), 'dead' if hurt else 'lit'), (FLIP, 'lit')): glow(v, [S @ M @ put((-.02, 0, 0), about('z', 180))], .86, state)
    v.add(solid([[(3, 2.9, 9.35), (3, 2.9, 10.9), (4.3, 2.9, 10.9), (4.3, 2.9, 9.35)], [(7.6, 4.2, 10.4), (7.6, 4.2, 11.7), (8.9, 4.2, 11.7), (8.9, 4.2, 10.4)]]), lambda c: (main(c), rivets(c, [(3.8, 3.3, 10.9)])), both=True)
    v.add(solid([[(3, 3.1, 8.9), (3, 3.1, 9.7), (3, 3.8, 9.7), (3, 3.8, 8.9)], [(10.9, 3.2, 6.8), (10.9, 3.2, 7.8), (10.9, 3.9, 7.8), (10.9, 3.9, 6.8)]]), wall, both=True)

    # ---- the blade: a sheet of steel folded once, between two cheeks, a lip on top, a cutting edge with five teeth below, ribs behind
    v.on('BUCKET')
    front = lambda z: 12.6 + (z - FOLD) * .257; rear_ = lambda z: 11.15 + max(z - 10.7, 0) * 1.195
    def sheet(c):                                                        # rust and the rest of the green above the fold, below it metal that the earth has worn pale, with scratches down to the cutting edge; green behind
        plain_(c); hollow, rear = step(.1, .3, c.N[:, 0]), step(.1, .3, -c.N[:, 0]); high = step(FOLD - .03, FOLD + .03, c.c); upper, lower = hollow * high, hollow * (1 - high); near = 1 - step(0, 1.6, np.abs(c.c - FOLD))
        c.col = c.col * (1 + .45 * rear * (.45 + .55 * step(.6, .2, c.N[:, 2])) + 1.5 * upper)[:, None]; c.lay(.3 * step(.3, .6, c.N[:, 2]) * rear, WORN * .75)
        run = cloud(c.L * V(1, 1.2, .1), .8, 53, 2); patch = .6 * cloud(c.L * V(1, .7, .4), .5, 51, 3) + .4 * run + .1 * near
        c.lay(upper * step(.38, .47, patch) * .9, mix(RUSTY * 3.8, RUSTY * 2.6, step(.4, .6, run))); c.lay(upper * step(.61, .64, patch) * .6, METAL * 2.4)          # rusty where the paint has gone, and bare where it goes on rubbing
        c.lay(lower * .92, mix(METAL * .7, RUSTY * .84, .9 * step(.3, .75, run + .05 * (c.c - 5)))); c.lay(lower * step(3.9, 3.1, c.c + 1.6 * (run - .5)) * .7, METAL * 1.08)
        scored(c, lower, c.b, c.c, 2.4, 7, 30, 91, light=.24, deep=.25); scored(c, upper, c.b, c.c, 7.6, 12, 16, 92, light=.25, deep=.3)
        c.col = c.col * (1 - .6 * hollow * np.exp(-((c.c - FOLD - .17) / .1) ** 2))[:, None]; c.lay(.7 * hollow * np.exp(-((c.c - FOLD + .1) / .1) ** 2), METAL * 1.2)          # the fold: a dark line, and a worn bright one below it
        if hurt: c.edge = np.where(np.abs(c.c - TEAR) < .3, 9., c.edge); c.spared = .3 * lower          # where its two halves meet there is no edge
        c.bare = hollow
    def cheek(c): plain_(c); c.bare = c.all; flat = step(.7, .9, np.abs(c.N[:, 1])); c.lay((1 - flat) * .7, MOSS * .9); q = within_(c, CHEEK); c.lay(flat * step(-.75, -.85, q), MOSS * 1.15); joint(c, q + .8, on=flat, wide=.16); rivets(c, [(x, s * 9.5, z) for x, z in ((11.5, 10.5), (13.9, 12), (16.1, 2.9), (11.6, 5.1)) for s in (1, -1)], .2)
    def edge(c): c.lay(c.all, STEEL * 1.5); c.lay(.5 * step(.45, .6, cloud(c.P, .6, 54, 2)), EARTH); rivets(c, [(15.9, y, 2.65) for y in np.arange(-8.6, 9, 1.72)], .2)
    def tooth(c): edge(c); c.lay(step(16.9, 18.1, c.a + .8 * (cloud(c.P, .8, 55, 2) - .5)), rgb(206, 204, 180)); c.lay(step(18.6, 19.4, c.a) * .7, rgb(240, 238, 222))          # only the point is bright: with the blade lowered it is in the ground, and the root has to look like the edge
    def rib(c): wall(c); c.col = c.col * 1.45; c.bare = c.all
    lip = lambda y, at: v.hull([(13.3, 12.15), (14.3, 12.3), (14.45, 12.55), (14.2, 12.8), (13.5, 12.8)], y, lambda c: (main(c), c.lay(c.all * .6, MOSS), np.maximum(c.bare, 1, out=c.bare)), at=at)
    below = [(front(FOLD), FOLD), (16.4, 2.5), (16.4, 2.25), (13.7, 2.25), (11.15, 4.8)]; ribs, teeth, edges = [(-8.9, 8.9, np.eye(4))], [(y, 0) for y in (-7.4, -3.7, 0, 3.7, 7.4)], [(-9.2, 9.2)]
    if hurt:                                                             # a shell has torn it from the upper edge half way down; what lies to the right of the tear is bent back a little, and below it the sheet holds together
        seamless(v, solid([[(x, y, z) for x, z in [(11.15, TEAR), (front(TEAR), TEAR), *below]] for y in (-9.2, 9.2)], .1), sheet); v.box((11.24, front(TEAR) - .1), (-9.1, 9.1), (TEAR - .3, TEAR + .25), sheet, w=.02); ribs = [(-2.9, 8.9, np.eye(4)), (-8.9, -4.4, hinged((11.15, -9.2, 9.6), ('z', 3)))]; teeth = [(-7.4, 0), (0, 5), (3.7, 0), (7.4, -9)]; edges = [(-9.2, -5.1), (-2.7, 9.2)]
        LEFT_ = (TEAR, -3.3), (9.3, -2.8), (9.7, -3.2), (10.3, -2.4), (10.7, -2.7), (11.4, -1.9), (12, -2.3), (12.75, -1.5); RIGHT_ = (TEAR, -3.4), (9.4, -4.1), (9.9, -3.6), (10.7, -4.4), (11.2, -3.9), (11.9, -4.8), (12.3, -4.3), (12.75, -4.7)
        for outer, tear, back_ in ((9.2, LEFT_, .4), (-9.2, RIGHT_, -1.1)):
            def torn_(c, tear=tear):                                     # black inside, and bare along both of its edges, over whatever the fire has left
                sheet(c); z, y = np.array(tear).T; d = np.abs(c.y - np.interp(c.z, z, y)); inner = step(.45, .6, np.abs(c.N[:, 1])) * (d < .6); rim = np.where(inner > .5, c.edge, 9); c.edge = np.maximum(c.edge, 9. * (inner < .5)); ragged = .1 + .34 * step(.45, .65, cloud(c.P, 1.1, 56, 2))
                def after(): c.lay((1 - inner) * step(ragged, ragged * .6, d) * .95, METAL * (1.6 + .5 * step(.1, .3, c.N[:, 0]))[:, None]); c.lay(inner, CHAR); c.lay(inner * step(.16, .06, rim), METAL * 1.5)
                c.after = after
            bow = lambda z, y: back_ * (z - TEAR) / (12.75 - TEAR) * (y - outer) / ((-4.9 if outer < 0 else -1.5) - outer); seamless(v, solid([[(front(z), outer, z), (front(z) + bow(z, y), y, z), (rear_(z) + bow(z, y), y, z), (rear_(z), outer, z)] for z, y in tear], .06), torn_)
        lip((-1.6, 9.3), hinged((13.9, 9.2, 12.5), ('z', 2.7))); lip((-9.3, -4.8), hinged((13.9, -9.2, 12.5), ('z', 14)))
    else: v.hull([(rear_(12.75), 12.75), (front(12.75), 12.75), *below, (11.15, 10.7)], 9.2, sheet, w=.1); lip((-9.3, 9.3), None)
    for y in edges: v.hull([(13.9, 2.55), (15.6, 2.7), (17.1, 2.3), (17.1, 2.15), (13.9, 2.1)], y, edge, w=.05)
    v.add(solid([[(x, -s, lo), (x, s, lo), (x, s * .8, hi), (x, -s * .8, hi)] for x, s, lo, hi in ((16, .95, 2.1, 2.5), (17.1, .92, 2.1, 2.5), (19.75, .2, 2.14, 2.3))], .05), tooth, at=[hinged((16, y, 2.3), ('z', a)) @ put((0, y, 0)) for y, a in teeth])
    v.box((10.95, 11.6), (-8.9, 8.9), (5.15, 6.05), rib); [v.box((10.95, 11.6), (y0, y1), (9.15, 10.05), rib, at=[A]) for y0, y1, A in ribs]
    v.box((10.82, 11.7), (-.45, .45), (5, 10.4), rib, at=[put((0, y, 0)) for y in ((0, 7) if hurt else (-7, 0, 7))])
    v.hull(CHEEK, (9.1, 9.5), cheek, w=.1, both=True)
    v.box((10.4, 11.5), (-.3, .3), (-.85, .85), wall, at=[put((0, s * y, 7.2)) for y in (3.95, 5.6) for s in (1, -1)])
    return v

CHEEK = [(11.1, 10.85), (13.75, 12.8), (14.3, 12.5), (17, 2.35), (16.9, 2.2), (13.6, 2.2), (11.1, 4.75)]
def seamless(v, sheets, paint):
    """One of the halves of which the torn sheet is made: without the cut edges where they meet, which would glitter as a row of dots."""
    for sh in sheets: sh.tri = sh.tri[(np.abs(sh.at[sh.tri][..., 2] - TEAR) > .15).any(1)]
    v.add([sh for sh in sheets if len(sh.tri)], paint)
def within_(c, corners):
    """How far a place at the side lies outside of an outline (x, z) that goes clockwise."""
    p = np.array(corners, float); d = unit(np.roll(p, -1, 0) - p); return np.max([-(c.x - x) * b + (c.z - z) * a for (x, z), (a, b) in zip(p, d)], 0)
def sunk_(c, on, x, y, tone=.9):
    """A lid let into a plate that looks up: a dark joint all round, a pale one outside of it."""
    d = rounded(c.x, c.y, (*x, *y), .3); c.lay(.5 * on * band(.12, .5, d, .1), CREAM * 1.1); c.col = c.col * np.where(on > 0, (1 + (tone - 1) * step(.05, -.05, d)) * (1 - .66 * on * step(.2, .06, np.abs(d + .06))), 1)[:, None]

def various(hurt=False): from vehicles import china_mended, finds, ideas; v = make(hurt); china_mended.dozer_china(v); ideas.sunflower(v); return finds.dealt(v)
