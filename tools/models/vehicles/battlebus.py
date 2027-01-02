# The Battle bus of the GLA: a long old cross-country bus. Its windscreen is an armoured plate with a slit, its windows are broken so that those inside can shoot, and on its roof lies their baggage under a tarpaulin. Scrap brings plates along its sides (BUSUP01), then a plough with spikes (BUSUP02).
#
# When it is shot down it is not dead: the game throws it into the air, and where it comes down it stays as a bunker and its men go on shooting (battlebus_hulk.py). battlebus_hd.py is the same bus for the films of the campaign.
from vehicles.convoy_parts import *

REPLACES, DAMAGED = 'uvbattbus', 'uvbattbus_d'
CREAM, SUN, SIDE, LOW = rgb(208, 198, 156), rgb(198, 172, 114), rgb(190, 170, 110), rgb(108, 82, 56)
SHEET, FOOT = SIDE * 1.52, rgb(74, 56, 40)          # its side: pale right down to the foot, which alone is dark
STRAP = rgb(202, 116, 50)
BELT, ROOF = 9.7, 15.3                     # how high the windows begin, and the roof
Y = lambda z: 6.9 - (z - BELT) * .27       # walls and both ends lean inwards above the belt
AHEAD, BEHIND = lambda z: 8.1 - (z - BELT) * .42, lambda z: -20.3 + (z - BELT) * .24
WINDOWS = (-17.9, -11.7), (-10.5, -4.7), (-3.5, 1.4)
TAIL = lambda z: -20.3 + (BELT - z) * .094          # the rear below the belt
coat_ = weathered(CREAM, SHEET, .6, 3)
# Plates of other sheet iron that are welded to its left side and to its right: middle, half its length and height, tone, degrees
PLATES = {1: ((-15.7, 6.95, (2.75, 1.7), SUN * 1.45, 0), (-6.7, 8.3, (1.8, 1.05), PALE * 1.34, 5), (-1.7, 6.65, (3.55, 1.6), rgb(222, 224, 180) * 1.34, -7)), -1: ((-15.9, 7, (2.6, 1.65), rgb(222, 224, 180) * 1.34, -3), (-6.5, 8.2, (1.7, 1.1), SUN * 1.45, -6), (-2, 6.6, (3.3, 1.6), PALE * 1.3, 6))}
# Where a fire has eaten the paint (`scorched`): of the damaged one, and of the one shot down
BURNS = {0: {}, 1: dict(left=[((-3.2, 7.5), 3, 1.5, -12, 3), ((5.6, 8.2), 1.7, 1.1, 30, 8)], right=[((-16.3, 8), 3, 1.8, 24, 5), ((1.6, 6.3), 1.9, 1.2, -20, 9)], behind=[((3.9, 8), 2, 1.1, 15, 4)], top=[((13.2, 3.3), 2.1, 1.2, 20, 6)]),
         2: dict(left=[((-13.6, 8), 4.2, 1.9, 14, 3), ((-2.6, 7.6), 3.6, 1.5, -14, 5), ((5.4, 8.2), 2.2, 1.6, 40, 8), ((12.2, 7), 2.6, 1.4, -12, 4), ((-18.8, 13), 2.2, 1.4, 70, 6)], right=[((-16.8, 7.6), 3.4, 1.9, -24, 7), ((-4.2, 7.8), 4, 1.7, 12, 9), ((4.2, 9), 2.5, 1.6, 55, 11), ((12.2, 7), 2.6, 1.4, 4, 5)],
                 behind=[((-4.6, 9.8), 2.6, 1.7, 30, 4), ((3.1, 7.8), 2.2, 1.2, -20, 6)], top=[((-16.6, -3.9), 4, 2.1, 18, 5), ((-9, 4.5), 3.2, 1.3, -8, 9), ((12.6, .6), 3.4, 2.4, 30, 8)])}


# 2 January 2027, out of a stranger's second look ("Whose bus is that? I took it for a bus of the town"): a broad strip in the army's colour all round it below its windows, over the plates that scrap brings too, and below the slit of its windscreen.
def striped(paint, lo=8.3, hi=10.9, seed=91, on=lambda c: step(.35, .6, 1 - np.abs(c.LN[:, 2]))):
    """This paint, and over it the strip, from `lo` to `hi` up the walls: laid on by hand with a broad brush, worn, and rubbed through here and there. Joints, holes and bolts stay dark in it."""
    def skin(c):
        paint(c); way = np.where(np.abs(c.LN[:, 1]) > .5, c.a, c.b); k = on(c) * band(lo, hi, c.c + .1 * np.sin(way * .6 + seed) + .22 * (cloud(c.P, .8, seed, 2) - .5), .07)
        k = k * step(.06, .16, c.col.mean(1)) * (1 - .85 * step(.66, .74, cloud(c.P * V(.8, .8, 1.4), .8, seed + 2, 3))); c.lay(k, ARMY, team=True); c.col = c.col * (1 + k * (.94 + .24 * cloud(c.P * V(.6, .6, 1), .5, seed + 4, 2) - 1))[:, None]
    return skin


def make(hurt=False, high=False):
    v = Vehicle(coat_)
    if hurt: v.fires, v.singed = [(3.6, 1.6, 15.5, 3.9), (13.4, 3.4, 9.6, 3), (-16.5, -6.6, 8, 3.8), (-3, 6.8, 7.4, 2.4)], .22
    bus(v, int(hurt), np.eye(4)); baggage(v, hurt, high); colours(v, hurt)
    at = {'TIRE01': (8.64, 5.75, 2.78), 'TIRE02': (-9.25, 5.75, 2.78), 'TIRE03': (-9.25, -5.75, 2.78), 'TIRE04': (8.64, -5.75, 2.78)}; tyres(v, at, 2.95, 2.3, 18, lugs=14, skew={'TIRE04': 8} if hurt else {})
    if high: fenders(v)
    else: scrap(v, hurt, np.eye(4), int(hurt))
    v.without = ['OBJECT01']; return v


# ---------------------------------------------------------------- its body
def bus(v, hurt, lean):
    """hurt: 0 whole, 1 damaged, 2 shot down. Everything in its own space, so that paint stays where it belongs when it leans."""
    on = lambda part='CHASSIS', **k: v.on(part, lean=lean, **k); on(set=('b0', 'b1', 'b2')); fallen = hurt == 2; burnt = lambda p, dim=1.: scorched(p, BURNS[hurt], lean, dim=dim)
    for y in (4.8, -4.8): v.round([(.9, 0), (.9, .34), (0, .36), (0, .48), (2, .48), (2, 0)], put((-20.9, y, 3.95)), lambda c: (c.lay(c.all, IRON), c.lay(step(.6, 0, c.a), BLACK)), 8, w=0)
    on(); black = lambda c: c.lay(c.all, BLACK * .5, .95)
    v.hull([(-19.4, 2.9), (14.8, 2.9), (14.8, 8.3), (9, 9.5), (-19.4, 9.6)], 4.75, black, fine=.3)

    # Walls below the belt, with the cuts for the wheels; ahead of the door they draw in
    for s, M in ((1, np.eye(4)), (-1, FLIP)):
        main = [(-20.3, BELT), (8.6, BELT + .1), (8.6, 6.3), *arch(8.64, 2.95, 3.3, 6.3)[3:], *arch(-9.25, 2.95, 3.3, 6.3), (-19.7, 3.3)]; v.hull(main, (4.7, 6.9), burnt(wall(s, hurt)), at=M, w=.12); v.hull([(-20.28, 8.05), (8.6, 8.05), (8.6, BELT + .1), (-20.3, BELT)], (6.7, 6.94), burnt(striped(wall(s, hurt))), at=M, w=.04)          # the strip is a skin of its own, so that the wall below it may have any paint
        fore = [(8.6, 9.95), (15.4, 9.15), (15.4, 4.2), (15, 3.3), *arch(8.64, 2.95, 3.3, 6.3)[:3], (8.6, 6.3)]; v.add(solid([[(x, 4.2, z) for x, z in fore], [(x, 6.9 - (x - 8.6) * .2, z) for x, z in fore]], .12), burnt(wall(s, hurt)), M); strip_ = [(8.6, 9.95), (15.38, 9.15), (15.38, 8.05), (8.6, 8.05)]; v.add(solid([[(x, 6.9 - (x - 8.6) * .2 + k, z) for x, z in strip_] for k in (-.2, .04)], .04), burnt(striped(wall(s, hurt))), M)
        for i, (x, z, half, tone, turn) in enumerate(PLATES[s]):
            hang = hinge((-half[0] + .3, 0, half[1] - .3), ('y', 24), ('z', -4)) if hurt and i == 2 and s > 0 else np.eye(4); v.box((-half[0], half[0]), (-.12, .1), (-half[1], half[1]), burnt(riveted(half, tone, 10 * i + s, i == 0)), w=0, at=[M @ put((x, 7, z), about('y', turn)) @ hang])
        v.box((8.35, 8.75), (6.85, 8.1), (9.3, 11.9), lambda c: (c.lay(c.all, rgb(150, 138, 106)), c.lay(step(.5, .8, -c.LN[:, 0]) * step(.15, .3, c.edge), IRON * 1.3, .3)), turn=turned(('y', -6)), w=0, at=[M @ hinge((8.5, 6.9, 9.3), ('x', -9), ('z', 62)) if hurt and s < 0 else M])

    def shell(c):
        """Old paint; but inside it is dark, for through its windows one sees the back of the wall across. Shot down, each window has a pale torn edge, by which one knows it from afar."""
        coat_(c)
        if fallen:
            d = np.min([rounded(c.a, c.c, (lo, hi, 11, 14.7), .2) for lo, hi in (*WINDOWS, (2.8, 6.4))] if abs(c.LN[:, 1]).mean() > .5 else [rounded(c.b, c.c, (-5.6, 5.6, 11, 14.6), .2)], 0); c.lay(.9 * step(.5, .25, d) * step(.36, .5, cloud(c.P, .6, 86, 2)), PALE * 1.1)
        c.lay(np.maximum(step(-.4, -.8, c.LN[:, 1]) * (np.abs(c.LN[:, 0]) < .5), step(.4, .8, c.LN[:, 0]) * (c.a < -15)), BLACK * .7)
    shell = burnt(striped(shell))
    # Above the belt: what one sees through the windows, and before it sill, posts and the rail below the roof
    room = lambda z, g: [(AHEAD(z) - .4, Y(z) - g, z), (BEHIND(z) + .5, Y(z) - g, z), (BEHIND(z) + .5, g - Y(z), z), (AHEAD(z) - .4, g - Y(z), z)]; v.add(solid([room(BELT - .2, 1.7), room(ROOF - .1, 1.7)], 0), lambda c: c.lay(c.all, rgb(34, 29, 24), .95), fine=.4); v.add(leaf([(-6.4, BELT), (6.4, BELT), (5, ROOF - .1), (-5, ROOF - .1)], lambda z: BEHIND(z) + .8, 0, .2, '-x', 0), lambda c: c.lay(c.all, BLACK * .4, .95), fine=.3); glass(v, hurt); crew(v, hurt)          # the last: behind the rear window it is dark from side to side
    posts = [[(a, z) for a, z in ((x0, 10.9), (x1, 10.9), (x1, 14.8), (x0, 14.8))] for x0, x1 in ((-11.8, -10.4), (-4.8, -3.4), (1.3, 2.9))]
    for s, M in ((1, np.eye(4)), (-1, FLIP)):
        for o in [[(BEHIND(z), z) for z in (BELT, ROOF)][::1] + [(-17.9, ROOF), (-18, 11), (-18, BELT)], [(-18.1, BELT), (7.95, BELT + .1), (7.65, 11), (-18.1, 11)], [(-18, 14.65), (5.95, 14.65), (5.7, ROOF), (-18, ROOF)], [(7.6, 10.9), (8, 10), (AHEAD(14.8), 14.8), (5.1, 14.8), (6.75, 10.9)], *posts]: v.add(leaf(o, Y), shell, M)
    doors(v, hurt, burnt)
    for o in ([(-6.7, BELT), (6.7, BELT), (6.4, 11), (-6.4, 11)], [(-5.6, 14.5), (5.6, 14.5), (5.3, ROOF), (-5.3, ROOF)], [(6.75, BELT), (5.35, ROOF), (4.6, ROOF), (5.6, BELT)], [(-6.75, BELT), (-5.35, ROOF), (-4.6, ROOF), (-5.6, BELT)]): v.add(leaf(o, BEHIND, axis='-x'), shell)
    old = 1.05 if fallen else 1.28
    def armoured(c):
        """In place of the windscreen a plate of steel, with a slit that has thick green glass."""
        weathered(CREAM * old, CREAM * old, 0, 23)(c); on_ = step(.3, .6, c.LN[:, 0]); c.lay(on_ * .8 * step(3.1, 4.6, np.abs(c.b) + 2.6 * (cloud(c.L, .55, 25, 2) - .5)) * step(5.6, 4.9, np.abs(c.b)), rgb(206, 150, 74)); d = rounded(c.b, c.c, (-3.3, 3.3, 11.9, 13.5), .2); seam(c, on_, rounded(c.b, c.c, (-5.4 + (c.c - 10) * .2, 5.4 - (c.c - 10) * .2, 10.3, 14.9), .1), .1, .6); c.lay(on_ * band(-.02, .5, d, .08) * .6, LOW); c.lay(on_ * step(.05, -.05, d), BLACK * .6, .9)
        c.lay(on_ * step(-.22, -.32, d), rgb(84, 104, 90) * 1.3, .3); hurt and star(c, on_ * step(-.1, -.3, d), c.b - 1.4, c.c - 12.8, .55, 4)
        for y in (-4.6, 4.6):
            for z in (10.9, 14.4): r = np.hypot(c.b - y * (1 - (z - 10) * .035), c.c - z); c.lay(on_ * step(.36, .28, r), BLACK); c.lay(on_ * step(.2, .12, r), IRON)
        if hurt: shots(c, [(AHEAD(14) + .15, -2.6, 14), (AHEAD(11.3) + .15, .8, 11.3), (AHEAD(11) + .15, 3.9, 11)], .42)
    v.add(raised(leaf([(-6.3, 10), (6.3, 10), (5.1, 15.1), (-5.1, 15.1)], AHEAD, .25, .6, 'x', .12), .45, lambda n: n[:, 0] > .6), dull(armoured)); v.add(raised(leaf([(-6.3, 10), (6.3, 10), (5.86, 11.85), (-5.86, 11.85)], AHEAD, .31, .2, 'x', .03), .45, lambda n: n[:, 0] > .6), dull(striped(armoured, 9.9, 11.6, 95, lambda c: step(.1, .3, c.LN[:, 0])))); v.add(leaf([(-3.6, 13.5), (3.6, 13.5), (3.5, 13.95), (-3.5, 13.95)], AHEAD, .7, .5, 'x', 0), dull(weathered(CREAM, SIDE, .3, 24)))
    roof_(v, hurt, burnt); bonnet(v, hurt, burnt); front(v, hurt)
    checker = lambda c: (tread_plate(c, c.b, np.where(np.abs(c.LN[:, 2]) > .6, c.a, c.c), .72, rgb(206, 206, 204) * (1 if fallen else 1.2), rgb(92, 92, 92)), c.lay(.5 * step(.5, .66, cloud(c.P, .5, 31, 2)), RUST))
    sunk = hinge((-20.4, 7, 4.8), ('x', 4)) if hurt else np.eye(4); v.box((-20.75, -20.1), (-7.1, 7.1), (4, 5.7), checker, w=.12, at=[sunk]); v.box((-20.86, -20.6), (-1.55, 1.55), (4.3, 5.35), lambda c: (c.lay(c.all, rgb(206, 208, 204) * 1.3), c.lay(step(.16, .08, c.edge), BLACK), c.lay(.5 * step(.5, .66, cloud(c.P, .8, 32, 2)), RUST)), w=0, at=[sunk])
    along_ = [(15.7, -7.1), (17, -5.4), (18.3, -2.4), (18.3, 2.4), (17, 5.4), (15.7, 7.1)]; bent = [(0, 0), (-.7, -.5), (-.8, 0), (0, 0), (0, 0), (0, 0)] if hurt else [(0, 0)] * 6
    v.add(solid([[(x + dx - q, y, z + dz) for q, z in ((.45, 3), (0, 3), (0, 5), (.45, 5))] for (x, y), (dx, dz) in zip(along_, bent)], .08), lambda c: (checker(c), np.multiply(c.col, 1 + .9 * step(.3, .6, c.LN[:, 0])[:, None], out=c.col)), hinge((15.5, 0, 4), ('x', -6), ('y', 9)) if fallen else None)
    v.box((15.2, 17.2), (4.4, 5.2), (3.6, 4.3), IRON * .7, both=True, w=0)

def wall(s, hurt):
    """Pale old sheet with a strip of chrome over a dark line, and only its foot brown. Round each plate that is welded on a black joint, out of which rust has run. The door has its joint."""
    paint_ = weathered(CREAM, SHEET, .6, 6 + s)
    def paint(c):
        paint_(c); side = step(.5, .8, c.LN[:, 1]); c.lay(.4 * side * step(.5, .66, cloud(c.P * V(.9, 1, .15), .7, 40 + s, 3)), mix(SHEET, LOW, .65)); c.lay(side * step(5.1, 4.5, c.c + 1.1 * (cloud(c.P * V(1, 1, .3), .6, 42 + s, 2) - .5)) * .92, FOOT); c.lay(side * band(7.42, 7.9, c.c, .05) * .9, IRON * 1.5, .4); c.lay(side * band(7.12, 7.42, c.c, .04), BLACK)
        for x in (2.1, 8.2): seam(c, side, c.a - x, .15, .8)
        c.lay(side * step(.05, -.05, rounded(c.a, c.c, (2.7, 3.9, 8.3, 8.65), .1)), BLACK)
        for x in (8.64, -9.25): c.lay(side * step(4, 3.75, np.hypot(c.a - x, (c.c - 2.75) * 1.02)) * .85, BLACK)
        for i, (x, z, half, _, turn) in enumerate(PLATES[s]):
            q = np.c_[c.a - x, 0 * c.a, c.c - z] @ about('y', turn); a, b = np.abs(q[:, 0]) - half[0], np.abs(q[:, 2]) - half[1]; d = np.hypot(np.maximum(a, 0), np.maximum(b, 0)); c.lay(.85 * side * step(.15, -.2, a) * (q[:, 2] < 0) * step(2.3, .3, d) * step(.42, .58, cloud(c.P * V(1.3, 1, .12), .8, 44 + i, 2)), rgb(150, 88, 44)); c.lay(side * step(.42, .3, d), BLACK * .5)
        hurt and shots(c, [(-11.4, 6.9, 8.8), (-9.9, 6.9, 7.9), (-8, 6.9, 9), (4.6, 6.9, 6.1), (6, 6.9, 7.1)] if s > 0 else [(-12.6, 6.9, 8.6), (-5.9, 6.9, 8.9), (.3, 6.9, 8.8), (4.4, 6.9, 8.7)], .4)
    return paint
def riveted(half, tone, seed, framed=False):
    """A plate with its black joint, a light edge and a bolt at each corner. framed: with a second sheet let into it."""
    coat = weathered(tone, tone * .95, .5, seed)
    def paint(c):
        coat(c); side = step(.5, .8, np.abs(c.LN[:, 1])); d = np.maximum(np.abs(c.a) - half[0], np.abs(c.c) - half[1]); c.lay(.7 * side * band(-.4, -.1, d, .08), PALE * 1.3); c.lay(side * step(-.1, -.02, d), BLACK); c.col = c.col * (1 - .5 * step(.5, .8, c.LN[:, 2]))[:, None]; framed and (c.lay(side * step(-.6, -.7, d) * .6, OCHRE * .95), seam(c, side, d + .65, .14, .85))
        r = np.hypot(np.abs(c.a) - half[0] + .45, np.abs(c.c) - half[1] + .45); c.lay(side * step(.36, .28, r), BLACK); c.lay(side * step(.2, .12, r), IRON * 1.3); c.bare = c.all
    return paint
def doors(v, hurt, burnt):
    """Behind it has two doors: a dark joint between them, a pale and a dark stripe pressed into the sheet, two hinges on each, a handle, and on the right one a plate that is riveted on askew. Shot down, the left one has dropped and hangs ajar from its lower hinge."""
    def door(s):
        coat = weathered(CREAM, SHEET * 1.2, .6, 26 + s)
        def paint(c):
            coat(c); back = step(.5, .8, -c.LN[:, 0]); c.lay(back * .5 * step(7, 6.6, c.c), LOW * 1.3); c.lay(back * step(5.6, 5, c.c + cloud(c.P, .6, 28, 2) - .5) * .9, FOOT); c.lay(.45 * back * step(.5, .64, cloud(c.P * V(1, 1, .16), .7, 29 + s, 3)), rgb(150, 92, 50))
            c.lay(back * band(8.95, 9.2, c.c, .05), BLACK); c.lay(back * band(7.95, 8.75, c.c, .08) * .8, PALE * 1.45); c.lay(back * band(7.1, 7.4, c.c, .04), BLACK); c.lay(back * band(7.42, 7.85, c.c, .05) * .9, IRON * 1.5, .4); c.lay(back * step(.05, -.05, rounded(np.abs(c.b), c.c, (.55, 1.5, 8.15, 8.5), .1)), BLACK); c.lay(back * step(.34, .2, np.abs(c.b)), BLACK)
            hurt and shots(c, [(-20.3, 1.9, 8.7), (-20.2, 3.2, 6.6)] if s > 0 else [(-20.3, -5.7, 8.8)], .4)
        return paint
    for s in (1, -1):
        M = hinge((-20.3, s * 6.5, 6.4), ('x', 5), ('z', -9)) if hurt == 2 and s > 0 else np.eye(4); v.add(leaf([(s * .17, 9.5), (s * 6.72, 9.5), (s * 6.78, 5.75), (s * .17, 5.75)], TAIL, .12, .5, '-x'), burnt(striped(door(s))), M)
        v.box((-20.66, -20.2), (-.24, .24), (-.45, .45), IRON * .6, w=0, at=[M @ put((0, s * 6.3, z)) for z in (8.7, 6.5)])
    v.add(leaf([(-6.8, 5.6), (6.8, 5.6), (6.8, 3.4), (-6.8, 3.4)], TAIL, .05, .45, '-x'), weathered(FOOT, FOOT, .3, 27))
    v.box((-1.95, 1.95), (-.1, .12), (-.95, .95), burnt(riveted((1.95, .95), rgb(222, 224, 180) * 1.15, 37)), w=0, at=[put((TAIL(7.4) - .2, -3.5, 7.45), turned(('y', 27), ('z', 90)))])
def glass(v, hurt):
    """What is left of its panes. Only the doors ahead have theirs, until it is hit."""
    for s, M in ((1, np.eye(4)), (-1, FLIP)):
        for i, (lo, hi) in enumerate(WINDOWS): splinters(v, lo, hi, 11, 14.7, Y, corners=((1, 3), (0, 2), (0, 3), (2, 0), (1, 2), (3, 1))[i + (3 if s < 0 else 0)], seed=10 + i + 3 * s, M=M)
        if not hurt or hurt == 1 and s > 0: v.add(leaf([(2.8, 10.9), (7.7, 10.9), (5.9, 14.8), (2.8, 14.8)], Y, -.14, .1, w=0), lambda c: (c.lay(c.all, rgb(44, 58, 60), .2), c.lay(band(-.5, .5, c.a + .8 * c.c - 16, .2) * .35, rgb(130, 150, 150)), np.subtract(c.lies, 1, out=c.lies)), M)
        else: splinters(v, 2.9, 6.2, 11, 14.7, Y, corners=(0,), seed=20, M=M)
    splinters(v, -5.4, 5.4, 11, 14.7, BEHIND, '-x', (1, 3), 21, deep=1.2)
def crew(v, hurt):
    """Those who ride in it, in the dark behind the windows, some with a rifle over the sill."""
    for i, (x, s, gun, scarf) in enumerate(((-15.6, 1, 1, rgb(196, 178, 140)), (-7.2, 1, 0, rgb(168, 136, 84)), (-1.6, 1, 1, rgb(88, 92, 66)), (-13.2, -1, 0, rgb(88, 92, 66)), (-8.2, -1, 1, rgb(196, 178, 140)), (-.4, -1, 1, rgb(150, 132, 96)), (4.3, 1, 0, rgb(150, 132, 96)))[:7 - 3 * (hurt == 2)]):
        z = 12.35 + .15 * (i % 3); man(v, put((x, s * (Y(12) - 1.15), z), about('z', 90 * s)), (rgb(128, 112, 80), rgb(96, 98, 74), rgb(112, 86, 62))[i % 3], scarf, V(x + .9, s * 7.75, z - 1) if gun else None)

def roof_(v, hurt, burnt):
    """Sheets of unlike iron riveted together, and two louvres for air."""
    def paint(c): weathered(CREAM, SIDE, .8, 31)(c); up = step(.7, .9, c.LN[:, 2]); seam(c, up, c.a + 18, .09, .4); hurt == 2 and c.lay(up * .55 * step(-2, -7, c.a) * step(.36, .6, cloud(c.P * V(.5, 1, 1), .35, 33, 3)), rgb(196, 140, 72)); hurt == 2 and shots(c, [(-13 + 1.15 * k, 4.3 - 1.05 * k, ROOF) for k in range(8)], .5); blown(c, hurt)
    v.stack([(5.75, 5.35), (-18.95, 5.35), (-18.95, -5.35), (5.75, -5.35)], [(14.9, 0), (ROOF + .12, 0)], burnt(paint, .73 if hurt == 2 else 1), w=.2)
    for i, (x, y, tone) in enumerate((((-5.3, -2.6), (.2, 5.2), OLIVE), ((-5.3, -3.4), (-5.2, .05), SUN), ((-2.45, 3.1), (3.2, 5.25), CREAM), ((-3.25, 1.6), (-5.2, -3.1), PALE), ((3.25, 5.6), (-.9, 5.2), SUN), ((1.75, 5.6), (-5.2, -1.05), OLIVE))):
        def rivets_(c, x=x, y=y): edge = np.minimum(np.abs(np.abs(c.a) - (x[1] - x[0]) / 2 + .3), np.abs(np.abs(c.b) - (y[1] - y[0]) / 2 + .3)); t = np.where(np.abs(np.abs(c.a) - (x[1] - x[0]) / 2 + .3) < np.abs(np.abs(c.b) - (y[1] - y[0]) / 2 + .3), c.b, c.a); c.lay((c.LN[:, 2] > .8) * step(.17, .09, np.hypot(edge, ((t / 1.1) % 1 - .5) * 1.1)), BLACK * 1.6); blown(c, hurt, sum(x) / 2, sum(y) / 2)
        lid(v, x, y, ROOF + .1, tone * (.73 if hurt == 2 else 1), 110 + i, .1, marks=False, more=rivets_, wall=SIDE)
    for i, x in enumerate((-1.95, 1)[:1 if hurt == 2 else 2]):
        def louvre(c): weathered(PALE, IRON * .8, .3, 35 + i)(c); up = c.LN[:, 2] > .8; slots(c, up, c.b, c.a, (2.2, .68), 9); seam(c, up, rounded(c.b, c.a, (-2.35, 2.35, -.82, .82), .1), .08, .5)
        v.box((-1.05, 1.05), (-2.7, 2.7), (0, .38), louvre, w=.1, at=[put((-4.7, .5, ROOF + .2), turned(('z', -11), ('x', 3))) if hurt == 2 else put((x + 1, 0, ROOF + .08), turned(('z', 9), ('x', -4)) if hurt and i else None)])
    if hurt: torn_roof(v, hurt)
def bare_(c): c.lay(c.all, rgb(188, 172, 142)); c.lay(.5 * step(.5, .65, cloud(c.P, .9, 8, 2)), RUST); c.spared = c.all * .85; c.bare = c.all
HOLES = {1: ((4, 2), 2.7, 1.6, 74, 3), 2: ((1.5, -.4), 4.5, 2.7, 28, 18)}          # `rag`: of the damaged one, and of the one shot down
def blown(c, hurt, x=0, y=0):
    """A shell has gone through the roof, over the joints of its sheets: a large torn hole, quite black, whose arms run out into the paint. Round it that is blown off down to the pale iron, and no soot hides its edge. It is painted, so that it lies in the roof and no thing on it. x, y: the middle of the sheet that is painted."""
    if not hurt: return
    d = rag(c.a + x, c.b + y, *HOLES[hurt]) + 9 * (c.LN[:, 2] < .7); c.lay(.6 * step(1.5, .3, d) * step(.4, .58, cloud(c.P, .6, 91, 2)), rgb(140, 88, 46)); c.lay(.85 * step(.5, .2, d) * step(.4, .54, cloud(c.P, .7, 92, 2)), PALE); c.lay(step(.07, -.05, d), BLACK * .2, .95); c.lies -= step(.1, 0, d); c.spared = np.maximum(getattr(c, 'spared', 0), step(2, .7, d)); c.bare = np.maximum(c.bare, step(.5, .2, d))
def torn_roof(v, hurt):
    """Along the left side of the hole a few tongues of bare iron are bent up. Anything pale inside it would make a face of it."""
    (x, y), long, _, turn, _ = HOLES[hurt]; mid = V(x, y) + long * .44 * V(np.cos(np.radians(turn)), np.sin(np.radians(turn))); far = np.linspace(.2, 5, 97)
    def rim(t): way = V(np.cos(np.radians(t)), np.sin(np.radians(t))); q = mid + far[:, None] * way; return mid + way * far[np.argmax(rag(*q.T, *HOLES[hurt]) > 0)]
    for t, wide, out, high in ((38, 17, .6, .4), (72, 20, .9, .6), (118, 15, .5, .3)):
        a, b, tip = rim(t), rim(t + wide), (rim(t) + rim(t + wide)) / 2 + out * (1 if hurt > 1 else .6) * V(np.cos(np.radians(t)), np.sin(np.radians(t))); z = ROOF + .2; a, b, tip = V(*a, z), V(*b, z), V(*tip, z + high); v.add(solid([[a - V(0, 0, .05), b - V(0, 0, .05), tip - V(0, 0, .05)], [a + V(0, 0, .05), b + V(0, 0, .05), tip]], 0), bare_)

def bonnet(v, hurt, burnt):
    """The bonnet, with a louvred plate on it, and behind it a strip with five slots for air."""
    def cowl(c): coat_(c); up = c.LN[:, 2] > .7; c.lay(up * step(.05, -.05, rounded(c.a, (c.b + 12.5) % 2.5 - 1.25, (8.75, 9.65, -1, 1), .1)) * (np.abs(c.b) < 6.2), BLACK * .6); seam(c, up, c.a - 9.95, .08, .6)
    v.add(solid([[(9.95, y, z) for y, z in ((6.5, 9), (6.5, 10.05), (-6.5, 10.05), (-6.5, 9))], [(8, y, z) for y, z in ((6.75, 9), (6.75, 10.25), (-6.75, 10.25), (-6.75, 9))]], .12), cowl); top = [(10, 5.75, 10.1), (15.45, 4.65, 9.25), (15.45, -4.65, 9.25), (10, -5.75, 10.1)]; M = hinge((10, 0, 10), *((('y', -38), ('x', 4)) if hurt == 2 else (('y', -5), ('z', 2)) if hurt else (('y', 0),)))
    for side in (1, -1): v.add(solid([[(10, side * 6.55, z), (15.45, side * 5.5, z - .85), (15.45, side * 4.4, z - .85), (10, side * 5.4, z)] for z in (9, 9.98)], 0), burnt(coat_))
    if hurt: v.box((10.2, 15.2), (-4.5, 4.5), (8, 8.9), lambda c: (c.lay(c.all, BLACK * .9), c.lay(step(.5, .62, cloud(c.P, .7, 44, 2)) * .5, IRON * .6)), w=0); hurt == 2 and [v.box(x, y, (8.7, 9.3), IRON * .45, w=.15) for x, y in (((10.9, 14.2), (-1.6, 1.6)), ((11.5, 13), (2.4, 4)))]
    def paint(c, field=False):
        weathered(SUN * 1.04, SIDE, .8, 41)(c); up = c.LN[:, 2] > .7; t = (c.a - 10) / 5.45
        for s in (1, -1): c.lay(up * step(.2, .1, np.abs(c.b - s * (4.7 - 2.6 * (1 - t)))) * .8, CREAM * 1.08); seam(c, up, c.b - s * (4.45 - 2.6 * (1 - t)), .09, .45)
        d = rounded(c.a, c.b, (11.3, 14.3, -2.7, 2.7), .15); seam(c, up, d, .1, .6); field and c.lay(up * step(-.05, -.15, d) * (1 - .8 * step(.62, .72, cloud(c.P, .8, 97, 3))), ARMY, team=True); slots(c, up * step(-.2, -.3, d), c.b, c.a - 12.8, (1.7, .85), 5); [c.lay(up * step(.2, .12, np.hypot(c.a - x, np.abs(c.b) - 2.25)), BLACK) for x in (11.8, 13.8)]
    v.add(solid([top, [(x, y, z - .35) for x, y, z in top]], .12), burnt(paint), M)
    plate = [(x, y, 10.1 - (x - 10) * .156) for x, y in ((11.15, 2.85), (14.45, 2.85), (14.45, -2.85), (11.15, -2.85))]; v.add(solid([[(x, y, z + k) for x, y, z in plate] for k in (.05, -.1)], .02), burnt(lambda c: paint(c, True)), M, fine=1.4)          # the field in the army's colour is a plate of its own, so that the bonnet may have any paint
def front(v, hurt):
    """Two lamps behind bars of chrome, and before them the spare wheel, leaning on the bumper."""
    def grille(c): coat_(c); ahead = step(.5, .8, c.LN[:, 0]); c.lay(ahead * step(.05, -.05, rounded(c.b, c.c + 6.25, (-5.1, 5.1, 6.5, 8.8), .2)), BLACK * .8); c.lay(ahead * (np.abs(c.b) < 3.2) * band(.3, .75, (c.c / .72) % 1, .1) * band(.4, 2.4, c.c, .05), IRON * 1.35)
    v.box((14.9, 15.5), (-5.4, 5.4), (3.4, 9.1), grille, w=.1)
    for s in (1, -1): lamp(v, put((15.55, s * 4.15, 7.65)), (.78, .78), 'dead' if hurt and (s < 0 or hurt == 2) else 'lit')
    spare(v, put((16.9, 0, 7.55), turned(('y', -13))) if hurt < 2 else put((17, .2, 5), turned(('y', 12), ('z', 7))), 2.95, 2.1, 18, lugs=14, bars=.62)


# ---------------------------------------------------------------- what lies on its roof, and its army's colour
def baggage(v, hurt, high):
    """Under an old net their spare wheel, with a rusty dish and no bright ring, which would be an eye, a box and a bundle. Its cords are knotted by hand: no two run alike, they sag between the knots, and at the edge they end in loops that are hooked to the roof. The game draws it as a part of its own."""
    v.on('PLANE01'); wheel, r = (-9.1, .55), 2.75; x, y = np.linspace(-17.3, -5.6, 14), np.linspace(-3.75, 3.75, 11); far = lambda a, b: np.hypot(a - wheel[0], b - wheel[1])
    def high_(a, b): return .1 + 1.35 * step(3.9, 2.5, far(a, b)) * (1 - .25 * step(1.5, .6, far(a, b))) + 1.1 * step(2.9, 1.5, np.maximum(np.abs(a + 14.4), np.abs(b + .7) - .6)) * step(0, .6, far(a, b) - 2.6)
    net = [[(a, b, ROOF + .15 + float(high_(a, b)) * (abs(b) < 3.7) * (-17.2 < a < -5.7)) for b in y] for a in x]
    def paint(c):
        a, b = c.a, c.b; c.lay(c.all, rgb(44, 36, 28), .9); c.lay(.7 * step(.5, .66, cloud(c.P, .6, 5, 2)), rgb(24, 20, 17)); box = np.maximum(np.abs(a + 14.5) - 1.5, np.abs(b + .9) - 2); c.lay(step(.05, -.05, box), rgb(196, 168, 116)); seam(c, step(.05, -.05, box), np.abs(b + .9) - .7, .1, .6); seam(c, c.all, box, .14, .8)
        sack = np.hypot((a + 12.3) / 1.1, (b - 2.3) / 1.2) - 1; c.lay(step(.05, -.05, sack), rgb(128, 116, 78)); seam(c, c.all, sack, .14, .7); q, way = far(a, b), np.arctan2(b - wheel[1], a - wheel[0]) / (2 * np.pi)
        c.col = c.col * (1 - .6 * step(r + .6, r, q))[:, None]; c.lay(step(r + .03, r - .03, q), rgb(70, 67, 61), .9); c.lay(step(r + .03, r - .03, q) * step(.2, .3, np.abs(way * 14 % 1 - .5)) * step(r * .78, r * .84, q), rgb(104, 98, 86)); rusty = cloud(c.P, .9, 6, 2); c.lay(step(r * .62, r * .56, q), rgb(112, 74, 46), .8); c.lay(.8 * band(r * .46, r * .58, q, .05) * step(.48, .6, rusty), rgb(160, 112, 70), .8)
        c.lay(.7 * band(r * .2, r * .3, q, .06), rgb(58, 42, 30)); c.lay(step(r * .15, r * .11, q), rgb(136, 96, 62))
        rim = np.minimum(3.3 - np.abs(b), 4.85 - np.abs(a + 11.45)); roof = weathered(CREAM, SIDE, .8, 31); under = c.col.copy(); roof(c); c.col = mix(c.col, under, step(-.12, .0, rim)); c.col = c.col * (1 - .45 * step(-.5, 0, rim) * (rim < 0))[:, None]
        cord = lambda p, t, k: .5 * np.sin(t * .8 + 2.1 * k) + .22 * np.sin(t * 2.1 + 1.3 * k * k) ; on, shade = np.zeros((2, len(a)))
        for p, t, at, ends in ((a, b, (-15.6, -13.6, -11.4, -9, -7.2), 3.35), (b, a + 11.45, (-2.3, -.5, 1.2, 2.5), 4.9)):
            for k, m in enumerate(at): off = np.abs(p - m - .62 * cord(p, t, k + (ends > 4) * 3)); wide = .16 + .05 * np.sin(t * 1.7 + k); inside = np.abs(t) < ends; on = np.maximum(on, inside * step(wide + .05, wide - .05, off)); shade = np.maximum(shade, inside * step(wide + .3, wide, off))
        u = (b / 1.5 + .5) % 1 - .5; loop = np.abs(np.hypot(u * 2.1, rim / .72) - .92); on = np.max([on, step(.17, .1, np.abs(rim)), (rim < 0) * step(.3, .14, loop)], 0)          # loops, by which it is hooked to the roof
        c.col = c.col * (1 - .5 * shade * (1 - on))[:, None]; c.lay(on, STRAP); c.col = c.col * (1 + .5 * on * (cloud(c.P, 1.1, 9, 2) - .5))[:, None]; c.bare = c.all
        if hurt: gash(c, c.all, a, b, (-15.9, 2.9), (-12.4, .2), .42)
    v.add(raised(soft(net), .25, lambda n: n[:, 2] > .1), paint)
def colours(v, hurt):
    """The rails on the roof and the edges of the bonnet."""
    v.on('HOUSECOLOR01')
    for s, M in ((1, np.eye(4)), (-1, FLIP)):
        bow = [(-18, 0), (-12, 0), (-5.4, 0), (-2, .1), (2.5, 1.1)] if hurt and s < 0 else [(-18, 0), (2.5, 0)]
        def rail(c): painted(50 + s, .95)(c); [seam(c, c.all, c.a - x, .11, .55) for x in (-14.6, -11.2, -7.8, -4.4, -1)]
        v.add(raised(solid([[(x, y, z + up) for y, z in ((3.5, ROOF + .1), (3.5, ROOF + .6), (4.45, ROOF + .6), (4.7, ROOF + .1))] for x, up in bow], 0), .5), rail, M)
        top, far = [(8.7, 10.3), (10, 10.16), (15.5, 9.3)], lambda x: 6.95 - (x - 8.6) * .2; low = [(15.5, 8.05), (8.7, 8.5)]
        v.add(raised(solid([[(x, far(x) - .62, z) for x, z in top] + [(x, far(x) - .1, z) for x, z in low], [(x, far(x) + .1, z - .06) for x, z in top] + [(x, far(x) + .1, z) for x, z in low]], 0), .6, lambda n: n[:, 2] > .5), dull(painted(54 + s, 1.05)), M)


# ---------------------------------------------------------------- what scrap brings
def scrap(v, hurt, lean, state=0):
    """Plates of thick steel along its sides with a slit in each, and a plough with holes and spikes."""
    v.on('BUSUP01', lean=lean, set=('b1', 'b2')); low = 3.3; burnt = lambda p: scorched(p, BURNS[state], lean, dim=.78 if state == 2 else 1)
    for s, M in ((1, np.eye(4)), (-1, FLIP)):
        def rear(c, s=s): weathered(OLIVE * 1.05, rgb(188, 184, 130), .6, 60 + s)(c); side = step(.5, .8, c.LN[:, 1]); [(c.lay(side * step(.5, .42, r), BLACK), c.lay(side * step(.36, .28, r), PALE * 1.3)) for r in (np.hypot(c.a - x, c.c - z) for x, z in ((-18.8, 8.6), (-7.3, 8.6), (-18.6, 4.2), (-13.5, 8.6)))]; seam(c, side, c.a + 13 - .1 * c.c, .09, .5)
        def fore(c, s=s):
            weathered(SUN, rgb(200, 178, 116), .6, 63 + s)(c); side = step(.5, .8, c.LN[:, 1]); d = rounded(c.a, c.c, (-3.2, 4.3, 4.5, 8.3), .3); c.lay(side * step(.05, -.05, d) * .7, rgb(150, 92, 48)); seam(c, side, d, .13, .8); q = rounded(c.a, c.c, (-1.9, 3, 5.6, 7.4), .15); c.lay(side * step(.05, -.05, q), BLACK * .3, .95)
            for x, z in ((-5.1, 8.7), (-5.1, 4.1), (5.3, 8.7), (4.4, 4.1)): r = np.hypot(c.a - x, c.c - z); c.lay(side * step(.48, .4, r), BLACK); c.lay(side * step(.34, .26, r), PALE * 1.3)
        drop = hinge((-19.5, 7.6, 9.4), ('y', 4 if s > 0 else 2)) if hurt else np.eye(4)
        v.hull([(-20.2, 9.6), (-6.25, 9.6), (-6.25, 6.3), *arch(-9.25, 2.95, low, 6.3)[2:], (-19.9, low)], (7.1, 8.1), burnt(striped(rear, 7.5, 9.9)), at=M @ drop, w=.14); v.hull([(-6.05, 9.6), (6.9, 9.6), (5.5, 6.4), (5.1, low), (-5.75, low), (-5.9, 5), (-6.05, 6)], (7.1, 8.15), burnt(striped(fore, 7.5, 9.9)), at=M, w=.14)
    fallen = lean[2, 3] != 0; v.on('BUSUP02', lean=np.eye(4) if fallen else lean, set='b2'); twist = put((1.4, -.3, -5.5)) @ hinge((18, -8, 3.85), ('y', -13), ('x', 8), ('z', 7)) if fallen else put((-1, 0, .5)) @ hinge((15.5, 0, 5), ('x', 4), ('z', 2)) if hurt else np.eye(4)
    bent_ = {1: hinge((20.6, 0, 7), ('z', -15), ('y', 9)) if fallen else np.eye(4), -1: np.eye(4)}; lost = {(2.75, 9.3, 1), (7.5, 4.6, 1), (7.5, 9.3, -1)} if fallen else set()          # shot down it has dropped to the ground, one half bent, some spikes gone
    old = .58 if fallen else 1
    def plough(c):
        weathered(rgb(244, 232, 188) * old, rgb(206, 188, 134) * old, .6, 67)(c); face_ = step(.4, .7, np.abs(c.LN[:, 0])); u, z = np.abs(c.b), c.c
        seam(c, face_, u, .2, .7); c.lay(face_ * .5 * step(1.8, 0, u), LOW)
        for y in (1.6, 3.95, 6.3):
            for h in (5.5, 8.4):
                r = np.hypot((u - y) * 1.05, z - h - .1); fallen and c.lay(face_ * .85 * step(.75, .3, np.abs(u - y)) * (z < h) * step(h - 2.9, h - .8, z) * step(.3, .46, cloud(c.P * V(1, 1.4, .15), .8, 72, 2)), rgb(116, 62, 30)); c.lay(face_ * step(.95, .8, r) * (.75 * step(-.5, .4, h + .1 - z) * step(.36, .5, cloud(c.P, .8, 73, 2)) if fallen else .8), PALE * 1.1 if fallen else rgb(176, 124, 66)); c.lay(face_ * step(.72, .62, r), BLACK * .3, .95)
        if fallen: c.spared = np.maximum(getattr(c, 'spared', 0), np.maximum(.8 * c.all, face_ * 1.))
    for s in (1, -1): wedge(v, (17.4, 8.2), 20.6, 3.85, 10.15, .65, plough, twist @ bent_[s] @ (np.eye(4) if s > 0 else FLIP), False)
    for y, x in ((2.75, 18.45), (7.5, 16.6)):
        for z in (4.6, 9.3): v.round([(-.3, 0), (-.3, .55), (20.9 - x - (.35 if z > 6 else 0), .03)], [twist @ bent_[s] @ put((x + (1 if z < 6 else .45), s * y, z)) for s in (1, -1) if (y, z, s) not in lost], dull(weathered(PALE, PALE * .9, .2, 69)), 5, w=0)
    v.box((15.4, 17.4), (4.2, 4.9), (6, 6.8), IRON * .6, both=True, w=0)
def fenders(v):
    """Mudguards of bent sheet iron over its wheels, which only the bus of the films has."""
    for part, x in (('OBJECT02', 8.64), ('OBJECT03', -9.25)): v.on(part); v.add(guard((x, 2.78), 3.45, (6.6, 7.95), 8, 172), weathered(SUN, SUN * .8, .6, 71), both=True)

def various(hurt=False, high=False): from vehicles import finds, gla_mended, ideas_gla2, rank_finds; v = rank_finds.battlebus(make(hurt, high), hurt); gla_mended.battlebus(v); ideas_gla2.battlebus(v, hurt); return finds.dealt(v)
