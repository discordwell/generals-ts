# The Troop crawler, China's carrier for eight men: a long boat of armour on eight large wheels, its nose a wedge, hatches on its roof, a ramp behind, and along both its sides a long tank in the army's colour.
from vehicles.kit import *
from vehicles.carriers_parts import *

REPLACES, DAMAGED = 'nvtcrawler', 'nvtcrawler_d'
WAIST, ROOF = 8.45, 12.
AXLES, WHEEL = (11.1, 3.9, -7.5, -14.7), 3.25
WHEELS = {**{k: (x, 6.85, 3.15) for k, x in zip(('WHEEL01', 'WHEEL02', 'WHEEL04', 'WHEEL03'), AXLES)}, **{k: (x, -6.85, 3.15) for k, x in zip(('WHEEL08', 'WHEEL07', 'WHEEL06', 'WHEEL05'), AXLES)}}
BOW = put((16.55, 0, 10.35), turned(('y', 18.9)))                       # the middle of the slanting plate over the nose: X down along it, Z off it
both_ways = lambda *left: [*left, *((x, -y) for x, y in left[::-1])]      # an outline from above, out of its left half

def make(hurt=False):
    v = begun(hurt, 'BOX01'); body(v, hurt); door(v, hurt); pipe(v, hurt); pod(v); eyes(v, hurt); tanks(v, hurt); wheels(v, hurt); return v

def begun(hurt, base):
    v = Carrier(main); v.look.update(side=.42, deep=.24, dusty=0, rim=.12, bright=.98); v.on(base)
    if hurt:                                                             # a shell has gone in through the men's left hatch and burnt inside, one has hit the bow, and on both sides others have gone through the armour, each with its smoke drawn up and back from it
        v.fires = [((-2, 2.2, 12.5), 2.5, (-1, .1, 0), 11), ((17.2, 2.4, 10.3), 2.3, (-1, .25, .3), 5.5), ((21, -3.4, 8.7), 1.2, (-1, -.1, .3), 3), ((-22, -3, 7), 1.8, (-.1, 0, 1), 5), ((-11, -3, 12.2), 1.7, (-1, 0, 0), 7),
                   ((2.2, 7.9, 9.4), 1.8, (-.75, -.35, .5), 8), ((-8.3, 7.6, 9.4), 1.9, (-.8, -.3, .45), 7), ((-2.4, 8.4, 5.4), 1.7, (-.1, 0, 1), 5), ((7.8, -7.4, 10), 1.7, (-.75, .35, .5), 8), ((-7.2, -7.7, 9.6), 1.7, (-.8, .3, .45), 7), ((-15, -8.2, 7.6), 1.6, (-.5, 0, 1), 5)]
        v.shots = [(21.3, -3.3, 8.7, 1.05, .3), (19.6, .2, 9.3, .34, .5), (20.3, .9, 9.05, .24, .5), (20.1, -.5, 9.1, .2, .5), (14.9, 6.5, 9.6, .8, .35), (18.4, 5.9, 7.2, .45, .5), (3.2, 7.75, 9.2, 1.15), (11.6, 7.3, 9.7, 1.), (7., 7.2, 10., .7), (-8.3, 7.5, 9.5, 1.1), (-16.5, 8.2, 8.9, .75), (13.2, 4.3, 11.45, .3, .5), (-2.5, 8.4, 5.2, 1.), (-.6, 8.4, 7.2, .5), (-14.8, 8.3, 7.9, .7), (-21, 5.2, 10.2, .9), (-21.2, 1.9, 8.9, .8), (-21.3, -3.4, 6.3, .9), (-21.4, 2.6, 4.4, .55),
                   (9., -7.3, 9.9, 1.15), (12.6, -7.6, 9.3, .7), (4.4, -7.7, 9.4, .85), (1.6, -6, 11.4, .6), (-5.7, -7.5, 9.5, 1.15), (-10.4, -7.9, 9.1, .7), (-1.2, -8.4, 5., .95), (-15, -8.2, 7.8, .8), (15.4, -6.3, 9.3, .7, .35), (8.2, .2, 12, .6), (-16.4, .3, 12, .75)]
        v.on(base, lean=put((0, 0, -.05), turned(('x', -1.4), ('y', .5))))
    return v

# ---------------------------------------------------------------- the hull
def boat(c, hurt=False):
    """The upper hull: pale on the bow, green on the roof, and dark down the sides, as people know it. Hit, soot has run over all of the nose, and its front edge is scratched."""
    main(c); c.bare = step(WAIST, 7.9, c.z); up, bow, flank, stern = c.N[:, 2] > .97, (c.N[:, 0] > .28) * (np.abs(c.N[:, 1]) < .2) * (c.N[:, 2] > .8), (np.abs(c.N[:, 1]) > .45) * (c.N[:, 2] > .4) * (c.N[:, 0] < .2), (c.N[:, 0] < -.5) * (c.N[:, 2] > .3); y, s = np.abs(c.y), np.sign(c.y)
    k = c.P.copy(); c.lay(.85 * bow, mix(np.broadcast_to(BRIGHT, k.shape), GREEN * 1.2, step(.45, .62, cloud(k, .2, 31, 2)))); c.lay(.8 * flank, mix(np.broadcast_to(DEEP * .92, k.shape), GREEN * .98, band(4.1, 10.6, c.x, .05))); c.lay(.5 * flank * step(10.5, 10.7, c.x), PALE * .9); dusted(c, flank + 0., WAIST - .4, 10.2); edge = np.exp(-(c.edge / .34) ** 2); c.lay(.75 * edge * (up + bow) * step(.3, .5, cloud(k, .5, 32, 2)), CREAM)
    # The roof: a joint before the hatches and one behind them, two louvres over the engine, a plate at each side
    joint(c, c.x + 9., c.x - 2.9, on=up); [louvre(c, up, c.x, c.y, (-18.9, -9.7, q - 2.15, q + 2.15), 11, GREEN * .92) for q in (2.55, -2.55)]
    plate(c, up, rounded(c.x, c.y, (3.3, 5.6, 1., 4.5)), 1.1); [plate(c, up, np.hypot(c.x - 8.4, c.y - q) - 2.05, .8) for q in (2.65, -2.65)]
    # The bow: two slits for the driver, a louvre, a lid, and bolts along its edge
    a = (c.P - BOW[:3, 3]) @ BOW[:3, 0]; [hole(c, bow, rounded(a, c.y, (-4., -3.05, *q), .1)) for q in ((.95, 2.45), (2.85, 4.35))]; louvre(c, bow, a, c.y, (-1.9, 3.9, .7, 4.35), 8, GREEN * 1.05); plate(c, bow, rounded(a, c.y, (-4.5, -2.2, -4.2, -1.6), .4), 1.08); plate(c, bow, rounded(a, c.y, (2.35, 4.2, -4.25, -1.)), .88)
    # The sides: an armoured window, the upper half of the door, a vent, and panels below the tank
    joint(c, c.x - 4.1, c.x - 10.6, on=flank, wide=.2); louvre(c, flank, c.x, c.z, (-9.6, -6.5, 9.9, 11.5), 5, IRON * .8, (.3, .68)); plate(c, flank, rounded(c.x, c.z, (11.1, 12.6, 9.1, 10.9), .5), .8)
    joint(c, c.x + 5.9, on=flank); [plate(c, flank, rounded(c.x, c.z, (x, x + 3.2, 8.75, 9.6)), .55) for x in (-20, -16.3, -12.6)]
    # The stern: the upper half of the ramp, with a slit
    plate(c, stern, rounded(c.y, c.z, (-4.6, 4.6, 7, 11.5), .4), 1.12, .2); hole(c, stern, rounded(c.y, c.z, (-1.5, 1.5, 9.6, 10.15), .1)); c.col = c.col * (1 + .25 * stern)[:, None]; rivets(c, [(-20.6, q, 10.75) for q in (-4, 4)], .25)
    if hurt:
        nose = step(14.5, 19, c.x) * (c.N[:, 0] > .2); run = cloud(c.P * V(.28, 1.1, 1), .7, 35, 3); c.col = c.col * (1 - nose * (.1 + .55 * step(.42, .62, run)))[:, None]; front = np.exp(-((c.x - 22) / .4) ** 2) * (np.abs(c.y) < 5); c.col = c.col * (1 - .35 * front)[:, None]; c.lay(.85 * front * step(.38, .46, cloud(c.P * V(1, 1.3, 1), 1., 36, 2)), BLACK * 2.5); c.lay(.8 * front * step(.56, .62, cloud(c.P * V(.5, 1.6, 1), 1.2, 37, 2)), NAKED * .55)

def body(v, hurt, ramped=True):
    # A dark tub between the wheels, over them the boat with its slanting sides, and down from that a nose, a column with a door on each side and the stern
    v.hull([(-20, 8), (-20, 3.2), (-19.4, 2.6), (13.4, 2.6), (14.4, 3.2), (14.4, 8)], 5.35, UNDER, fine=.25)
    v.add(plates([[(x, y, z) for x, y in both_ways(*q)] for z, q in ((7.5, [(-21.9, 8.15), (13.5, 8.3), (22, 4.75)]), (WAIST, [(-22.2, 8.4), (13.6, 8.5), (22.2, 4.85)]), (ROOF, [(-19.7, 5.3), (11.1, 5.25), (11.9, 4.7)]))], .28), lambda c: boat(c, hurt))
    if hurt: torn_grille(v)
    def nose(c): dark(c); c.col = c.col * 1.2; fore = (c.N[:, 0] > .4) * (np.abs(c.N[:, 1]) < .3); plate(c, fore, rounded(c.y, c.z, (-4.4, 4.4, 3.6, 7.1), .5), 1.12); plate(c, fore, rounded(c.y, c.z, (1.6, 3.9, 4.3, 5.9)), .8)
    v.add(solid([[(x, y, z) for x, y in both_ways(*q)] for z, q in ((2.7, [(14.7, 8), (15.1, 7.1)]), (8.1, [(14.3, 8.1), (22., 4.6)]))]), nose, fine=.7)
    M = along((-21.35, 0, 5.2), (-25, 0, 4.4)); roof(v, hurt)
    def tail(c):
        main(c); c.col = c.col * 1.3; on = c.N[:, 0] < -.6; c.lay(on * step(.2, .05, rounded(c.y, c.z, (-4.6, 4.6, 3.3, 9), .4)), BLACK); plate(c, on, rounded(c.y, c.z, (-7.6, -5.5, 3.3, 5.1)), .8); plate(c, on, rounded(c.y, c.z, (5.5, 7.6, 3.3, 5.1)), .8); rivets(c, [(-21.2, y, 5.6) for y in (-5.1, 5.1)], .25)
    def ramp(c): main(c); c.col = c.col * 1.35; on = c.LN[:, 0] > .7; plate(c, on, rounded(c.b, c.c, (-3.5, 3.5, -1.5, 1.6), .3), 1.15); 
    v.hull([(-21.9, 7.7), (-20.8, 2.7), (-18.5, 2.7), (-18.2, 5.2), (-17.2, 7.7)], 8.2, tail, fine=.8)
    if not ramped: return                                                # the infantry general's has a stern of his own before it
    def red(c): c.lay(c.all, DARK); q = np.hypot(c.b, c.c); c.lay(step(.72, .64, q), rgb(255, 92, 40) * 1.5); c.col = c.col * (1 + .5 * step(.35, .1, q))[:, None]; c.bare = c.all
    low = M @ put((0, 0, -2.1)); v.box((-.1, .22), (-4.4, 4.4), (0, 4.7), ramp, at=[low @ put((.1, 0, 0), turned(('y', 9), ('x', 3))) if hurt else low], w=.14)
    for s in (1, -1): v.round([(-.2, .85), (.22, .85), (.3, .7), (.3, 0)], M @ put((-.05, s * 6.5, 1.5)), red, cols=12)
    v.box((-.1, .32), (-3.2, 3.2), (-.3, .1), dark, at=[M @ put((0, 0, -2.2))], w=.08); v.handle((-21.75, 2.1, 6.3), (-21.45, 2.1, 5.1), (-.45, 0, .1), IRON, .12)

def torn_grille(v):
    """The louvre on the bow, where a shell has gone in: a large hole, and over it what is left of the slats, torn off and bent up."""
    M = BOW @ put((.9, 2.5, .02)); pit(v, M, [(1.9, -.7), (1.5, .9), (.3, 1.25), (-.9, 1.5), (-1.9, .6), (-1.5, -.9), (-.2, -1.5), (1., -1.3)], ((0, .8, 35), (3, .9, 50), (5, .7, 30)))
    def slat(c): c.lay(c.all, GREEN * 1.05); c.lay(step(.9, .3, c.b), BLACK * 3); c.lay(.7 * step(.1, .04, c.edge), NAKED * .6); c.spared, c.bare = .8, c.all
    for a, side, long, up, skew in ((-1.25, 1, 1.9, 24, 8), (-.45, 1, 1.3, 42, -12), (.35, 1, 2.3, 16, 5), (1.15, 1, 1.1, 50, 16), (-.8, -1, 1.2, 38, -8), (.1, -1, 1.6, 20, 6)): v.add(sheet([(-.22, 0), (.22, 0), (.22, long * .85), (-.12, long)]), slat, M @ put((a, side * 1.8, .08), turned(('x', up), ('z', 90 + side * 90 + skew))))

SIDE = lambda x, z: put((x, 8.5 - (z - WAIST) * .9, z), np.stack([V(1, 0, 0), unit(V(0, -.9, 1)), unit(V(0, 1, .9))], 1))          # on the slanting side: X ahead, Y up along it, Z off it
def framed(c, on, wide=.42, rim=GREEN * 1.5, inner=DEEP * 1.25):
    """A plate in a broad pale frame: between the two a black joint, wide enough to be seen from where one plays."""
    c.lay(on, inner); c.lay(on * step(wide + .05, wide - .05, c.edge), rim); c.col = c.col * (1 - .85 * on * band(wide, wide + .2, c.edge, .06))[:, None]; c.bare = np.maximum(c.bare, on)
def port(v, x, z, half, high):
    """The armoured window in the slanting side: a deep square frame, in it a black opening under a thick lid, and below it the two steel hinges on which it opens."""
    def skin(c): main(c); up = c.LN[:, 2] > .9; framed(c, up); hole(c, up, rounded(c.a, c.b, (.95 - half, half - .95, -high * .48, high * .3), .1), .14); c.lay(up * step(.06, -.04, rounded(c.a, c.b, (1. - half, half - 1., -high * .48 - .3, -high * .48 - .08), .08)), PALE * 1.2); dusted(c, up + 0., WAIST + .2, 10.2, .4)
    def steel(c): c.lay(c.all, IRON * 1.25); c.lay(step(.5, .6, np.abs(c.a) / .55), IRON * .5)
    v.stack([(-half, -high), (half, -high), (half, high - .45), (half - .45, high), (.45 - half, high), (-half, high - .45)], [(-.1, 0), (.3, 0)], skin, w=.06, at=SIDE(x, z), both=True)
    v.hull([(high * .12, .28), (high * .55, .28), (high * .55, .46), (high * .16, .72)], half - .8, lambda c: (main(c), c.lay(.6 * c.all, PALE), setattr(c, 'bare', c.all)), at=SIDE(x, z) @ put(turn=about('z', 90)), both=True, w=.08)
    v.box((-.55, .55), (-.24, .24), (-.1, .38), steel, at=[SIDE(x + q, z) @ put((0, -high, 0)) for q in (.6 - half, half - .6)], both=True, w=.08)

def door(v, hurt):
    """Between the wheels the men's door, from the step up into the slanting side: two plates in one frame, a window, a handle, and a steel step at its foot; before it a locker."""
    def low(c):
        main(c); on = np.abs(c.LN[:, 1]) > .7; framed(c, on, inner=DEEP * 1.5, rim=GREEN * 1.75); c.lay(on * step(.06, -.06, rounded(c.x, c.z, (-.95, -.2, 4.5, 6.1), .15)), BLACK); c.lay(on * step(.05, -.05, rounded(c.x, c.z, (-.75, -.4, 4.8, 5.8), .1)), PALE * 2); dusted(c, on + 0., 3.2, 6.6)
    v.hull([(-5.3, 8.5), (1.4, 8.5), (.45, 2.7), (-4.35, 2.7)], (5.3, 8.46), low, both=True, w=.1, fine=.9)
    def high(c): main(c); up = c.LN[:, 2] > .9; framed(c, up); hole(c, up, rounded(c.a, c.b, (-1.35, 1.35, -.42, .3), .1), .14); c.lay(up * step(.06, -.04, rounded(c.a, c.b, (-1.3, 1.3, -.72, -.5), .08)), PALE * 1.2)
    v.stack([(-3.2, -1.), (3.2, -1.), (2.3, 1.1), (-2.3, 1.1)], [(-.1, 0), (.22, .02)], high, at=SIDE(-1.95, 9.3), both=True, w=.06)
    v.box((-3.8, -.1), (7.3, 8.5), (2.3, 2.66), lambda c: (c.lay(c.all, IRON * 1.3), c.lay((c.LN[:, 2] > .9) * band(.3, .7, c.a * 1.6 % 1, .1), IRON * .5)), both=True, w=.08, fine=.7); locker(v)
def locker(v):
    def skin(c): main(c); c.lay(.8 * c.all, PALE * 1.05); up = c.LN[:, 2] > .9; plate(c, up, rounded(c.a, c.b, (-1, 1, .3, 1.5), .1), 1.1, .14); c.lay(up * step(.24, .16, np.abs(np.abs(c.a) - .55)), IRON * .5)
    v.box((-.95, .95), (-.85, .85), (-.1, .42), skin, at=[SIDE(2.9, 9.7)], both=True, w=.1)

def pipe(v, hurt):
    """Out of the louvre a pipe goes back along the side below the tank, in three clasps: bare steel, rusty where it is hot, black at its mouth."""
    def skin(c): way = np.clip((-5.8 - c.x) / 12, 0, 1); c.lay(c.all, mix(IRON * 1.35, rgb(150, 104, 66), (.25 + .75 * step(.35, .9, way)) * step(.38, .6, cloud(c.P * V(.5, 1, 1), .7, 44, 2)))); c.lay(c.x < -17.6, BLACK); c.lay(np.max([step(.26, .18, np.abs(c.x - q)) for q in (-7.3, -11.4, -15.6)], 0), IRON * .45)
    path = [(-5.6, 7.55, 9.25), (-6.1, 7.95, 9.3), (-9, 8., 9.28), (-13, 8., 9.28), (-17, 8., 9.25), (-17.9, 8.15, 9.1)]
    v.tube(path, .3, skin, 7, both=True, fine=.8)

def roof(v, hurt):
    """What stands on it: the men's two hatches on their raised frame, the driver's and the leader's round lids, and his sight."""
    def frame(c): pale(c); c.col = c.col * .92; up = c.N[:, 2] > .9; c.lay(up * step(.5, .1, c.edge) * .4, CREAM); joint(c, np.maximum(np.abs(c.x + 2.8) - 4.35, np.abs(c.y) - 4.35), on=up)
    v.box((-8.1, 2.4), (-5, 5), (11.9, 12.42), frame, w=.25)
    port(v, 7.3, 10.15, 2.5, 1.6)
    def leaf(c):
        main(c); up = c.LN[:, 2] > .9; c.lay(.35 * up, PALE); plate(c, up, rounded(c.a, np.abs(c.b), (-3.1, 3.1, -2, 1.35), .3), 1.12); [plate(c, up, rounded(c.a, c.b, (x - .55, x + .55, -2, -1.35), .1), .6, .1) for x in (-2.5, 2.5)]; c.lay(.3 * up * step(.3, .05, c.edge), CREAM)
    left = put((-2.8, 2.1, 12.35)); v.box((-4.2, 4.2), (-1.95, 1.95), (0, .36), leaf, at=[put((-2.8, -2.1, 12.35), about('z', 180))] + [left] * (not hurt), w=.25)
    if hurt:                                                             # its lid lies behind it, on the louvre
        pit(v, left @ put((0, 0, .06)), [(4, -1.2), (3.5, 1.1), (1.6, 1.75), (-.9, 1.5), (-3.4, 1.8), (-4.1, .2), (-3.1, -1.5), (-.6, -1.75), (2, -1.5)], ((1, 1.1, 50), (3, 1.3, 35), (5, .9, 70), (7, 1., 25)))
        v.box((-4.2, 4.2), (-1.95, 1.95), (0, .36), leaf, at=[put((-13.4, 2.7, 12.7), turned(('x', -5), ('y', 4), ('z', 17)))], w=.25)
    [v.tube([(-4.3, y, 12.7), (-4.3, y, 13.05), (-1.3, y, 13.05), (-1.3, y, 12.7)], .11, CREAM * .8, 4) for y in ((-.9,) if hurt else (.9, -.9))]
    def lid(c):
        q, way = np.hypot(c.b, c.c), np.arctan2(c.b, c.c); pale(c); c.col = c.col * (1 - .6 * np.exp(-((q - 1.28) / .12) ** 2))[:, None]; c.lay(band(1.45, 1.8, q, .05) * step(.3, .2, np.abs(np.sin(way * 2)) * q), DARK)
    for y in (2.65, -2.65): v.round([(-.1, 1.8), (.34, 1.8), (.34, 1.25), (.5, 1.15), (.5, 0)], put((8.4, y, ROOF), UP), lid, 16)
    def sight(c): main(c); c.lay(.5 * (c.N[:, 2] > .9), PALE)
    v.hull([(3.1, 11.9), (5.9, 11.9), (5.6, 13.55), (3.5, 13.55)], (-3.9, -1.3), sight)
    def panes(c): c.lay(c.all, BLACK); d = np.minimum(rounded(c.b, c.c, (-1.08, -.1, -.45, .45), .1), rounded(c.b, c.c, (.1, 1.08, -.45, .45), .1)); k = (c.LN[:, 0] > .8) * step(.03, -.03, d); c.lay(k, V(1, 1, 1.02) * (1.5 + 1.2 * step(.4, -.4, c.b + c.c))[:, None], .3); c.bare = c.all; c.lies -= 1
    v.box((-.1, .16), (-1.2, 1.2), (-.58, .58), panes, w=.05, at=[put((5.78, -2.6, 12.72), about('y', -12))], fine=1.5)

def pod(v):
    """The little turret at the left, under a pale round lid, from which one looks out to all sides."""
    def skin(c): main(c); wall = np.abs(c.N[:, 2]) < .5; c.col = c.col * (1 + .5 * wall)[:, None]; [c.lay(wall * step(.62, .54, np.linalg.norm(c.P - V(*p), axis=1)), BLACK) for p in ((1.2, 6.2, 12.), (-1, 7.5, 12.))]; rivets(c, [(-2.1, 7, 12.6), (.2, 7.4, 12.6)], .2)
    v.stack([(1.35, 4.9), (1.35, 6.9), (0, 7.7), (-2, 7.7), (-3.35, 6.6), (-3.35, 4.9)], [(10, 0), (12.7, 0), (13.05, .3)], skin, w=.2)
    def crown(c): q = np.hypot(c.b, c.c); c.lay(c.all, mix(np.broadcast_to(rgb(240, 242, 222) * 1.25, c.P.shape), PALE * 1.1, step(.5, 1.75, q))); c.col = c.col * (1 - .55 * np.exp(-((q - 1.32) / .1) ** 2))[:, None]
    v.round([(-.05, 1.85), (.16, 1.85), (.36, 1.3), (.42, 0)], put((-1, 6., 13.05), UP), crown, 16)

def eyes(v, hurt):
    """His headlamps, each in a housing on the slanting corner of the bow."""
    for s in (1, -1): M = put((17.2, s * 6.2, 9.5), turned(('y', -12), ('z', s * 8))); v.box((-1.3, .1), (-.72, .72), (-.9, .66), main, at=[M], w=.14, top=.1); lamp(v, [M @ put((.06, 0, -.02))], .6, lit=s < 0 or not hurt)

def tanks(v, hurt, y=6.42, z=10.55, R=1.34):
    """Along both sides a tank in two clasps on its shelf, and on the bow a box: all in the army's colour."""
    hull, lean = v.part, v.lean; v.on('HOUSECOLOR', lean=lean)
    def drum(c): army(c); round_ = np.abs(c.LN[:, 0]) < .9; [c.lay(round_ * step(.28, .2, np.abs(c.a - x)), IRON * .5) for x in (2.2, 7.6)]; [plate(c, round_, np.abs(c.a - x) - .28, 1, .1, .4) for x in (2.2, 7.6)]; c.col = c.col * (1.12 + .2 * step(.9, .3, c.N[:, 2]))[:, None]; c.lay(step(10.3, 10.45, c.a), IRON * .5); hurt and licked(c, V(3.9, R * .62, R * .78))
    for s in (1, -1): v.round([(0, 0), (.05, .95), (.35, R), (8.9, R), (10.75, .3), (10.75, 0)], put((-20, s * y, z), turned(('y', 7), ('z', -5)) if hurt and s < 0 else None), drum, 14)          # one has come out of its clasp in front
    def box(c): army(c); up = c.LN[:, 2] > .9; plate(c, up, rounded(c.a, c.b, (-1.1, 1.1, -1.2, 1.2), .2), 1.05, .18, .4, .1)
    def struck_(c):
        box(c); smoke = step(.35, .75, .5 + .22 * c.b - .12 * c.a + 1.3 * (cloud(c.L * V(.35, 1, 1), .8, 38, 3) - .5)); c.col = c.col * (1 - .72 * smoke)[:, None]; way = cloud(c.L * V(.5, 1.6, 1), 1.1, 39, 2); c.lay(.8 * step(.3, .1, c.edge) * step(.5, .58, way), NAKED * .6); c.lay(step(.07, .03, np.abs(c.a + .5 * c.b + .5)) * (np.abs(c.b + .5) < 1.1), NAKED * .6); c.bare = np.maximum(c.bare, smoke)
    v.box((-1.95, 1.95), (-2, 2), (-.2, .75), struck_ if hurt else box, at=[BOW @ put((.1, -2.35, 0), turned(('z', 4), ('x', -5)) if hurt else None)], w=.2); v.on(hull, lean=lean)

def wheels(v, hurt=False, lugs=13):
    v.on(v.part)                                                         # they stand on the ground, however the hull leans
    def dish(c, q, way):
        c.lay(c.all, GREEN * 1.5); c.lay(band(.84, .97, q, .03), PALE * 1.9); hole_ = np.hypot((q - .62) * 1.95, ((way * 3 / np.pi + .5) % 1 - .5) * np.pi / 3 * q * 1.95); c.lay(step(.34, .26, hole_), BLACK); c.col = c.col * (1 - .6 * np.exp(-((q - .38) / .06) ** 2) + .3 * step(.3, .2, q))[:, None]
    def charred(c, q, way): dish(c, q, way); c.lay(.9 * step(.3, .52, cloud(c.L, .9, 51, 2)) * c.all, BLACK * 2); c.lay(.7 * band(.8, .97, q, .03), rgb(150, 92, 52))
    def sooty_(c, q, way): dish(c, q, way); c.col = c.col * (1 - .6 * step(.35, .62, cloud(c.L * V(.3, 1, 1), .5, 52, 2)))[:, None]
    if not hurt: return tyres(v, WHEELS, WHEEL, 2.7, dish, lugs)
    burnt = ('WHEEL02', 'WHEEL06'); tyres(v, {k: q for k, q in WHEELS.items() if k not in burnt}, WHEEL, 2.7, sooty_, lugs); tyres(v, {k: WHEELS[k] for k in burnt}, WHEEL, 2.7, charred, lugs)

def various(hurt=False): from vehicles import china_mended, finds, ideas_china; v = make(hurt); china_mended.troopcrawler(v); ideas_china.troopcrawler(v, hurt); return finds.dealt(v)
