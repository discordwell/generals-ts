# America's particle cannon: a round plate with a thick ring on it, over the shaft out of which the cannon rises; through the ring go five round emitters, capped in the army's colour, whose points look at the middle. Behind it the long block with two large dishes, and the tall tower with its head wider than its foot.
# What closes the shaft and the cannon itself move, and are a file of their own, as they are a model of their own in the game: particle_cannon_gun.py.
from buildings.barracks_usa import WALL, FOOT, SILVER, WELL, box
from buildings.kit import *
from buildings.warfactory_parts import broken
from buildings.particle_cannon_hit import Rim, apart, bare_iron, calibre, cave, domed, frosted, indoors, scrap, struck, stubs, within

REPLACES = {s: [f'absdilink_{k}{n}'.rstrip('_') for n in ('', 's', 'n', 'ns')] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e'))}
HIDDEN = {'whole': 'FENCE01', 'damaged': 'OBJECT02 ABSDILINK', 'ruin': 'OBJECT01 ABSDILINK'}   # beside all that is solid: the wire; by night and in snow the broken walls are not solid either
PLATE = [(-3, 32), (-.1, 32), (1.9, 30.5)]                              # the edge of the round plate from below: (height, radius). So steep that snow lies on half of it and hardly any sand, or nobody would see in the desert where the plate ends
MID, PORTS = 24.64, (180, 108, 36, -36, -108)                             # the middle of the ring along X; where its emitters stand, in degrees to the left of ahead
PALE, GREY, IRONED, YELLOW, BEAM, GROUND = rgb(226, 216, 190), rgb(128, 128, 122), rgb(78, 80, 80), rgb(214, 172, 74), rgb(150, 226, 240), rgb(158, 146, 124)
around = lambda turn, r=0., z=0., *more: put((MID, 0, 0), about('z', turn)) @ put((r, 0, z), turned(*more) if more else None)   # X looks away from the middle
circle = lambda r, n=40, x=MID, y=0.: [(x + r * math.cos(a), y + r * math.sin(a)) for a in np.arange(n) * 2 * np.pi / n]


# What it has suffered. notches, bent: of the ring, see `Rim`; tower: where the steel is torn open, (x, y, z, radius); dishes: the same at the edge of a dish, (which, where round it in degrees, radius); lean: how the tower stands, degrees about Y and X; roof: holes in the roof of the block, (x, y, (radius along x, along y)); bites: where its walls are broken down; stand: where both dishes are and where they look (up, to the left).
# aerials: (x, y) of the foot, and where it ends: a lamp of the game's hangs there by night at the first of them, as it does at the tip of what the front dish listens with while that still stands (its look in the hit one comes from there).
SUFFERED = {
    'whole': dict(notches=[], bent=[], tower=[], dishes=[], lean=(0, 0), roof=[], bites=[], stand=[((-45.6, 14.6, 16.9), (65, 0)), ((-24.6, 14.6, 16.9), (65, 0))], aerials=[(-29, -19.6, (-29, -19.6, 60.8)), (-29, -13.2, (-29, -13.2, 59.8)), (-24, -17, (-24, -17, 57))]),
    'damaged': dict(notches=[(-3, 11, 4.6), (150, 6, 8.2)], bent=[(-170, .2, 0), (-126, .9, .3), (-90, .2, -.3), (-54, .3, 0), (-18, 1.7, .8), (12, 2.3, .9), (54, .4, -.2), (90, .2, 0), (140, 1.1, .5)], tower=[(-17.9, -22.6, 26.6, 4.1), (-20.5, -11, 43, 4.)], dishes=[(1, 20, 4.2)], lean=(-1.5, 1.5), roof=[(-34.5, 11, (5.6, 4.4))], bites=[(-14.2, 28.7, 7, 7.5)], stand=[((-45.6, 14.6, 16.9), (65, 0)), ((-24.6, 14.6, 16.9), (56.5, 37))],
                    aerials=[(-29.4, -17.6, (-32.5, -15.9, 59.4)), (-29, -12, (-27.5, -6.5, 55.5)), (-24, -17, (-20.5, -16, 53))]),
    'ruin': dict(notches=[(-75, 24, 2.8), (151, 12, 4.8), (16, 7, 7.)], bent=[(-180, .5, 0), (-140, 1., .4), (-108, 2., .7), (-99, 4.2, 1.9), (-50, 3.8, 1.7), (-34, 1.2, .2), (-14, .5, -.5), (8, 2.9, 1.1), (28, 2.3, .9), (54, .4, -.4), (96, 1.3, -.6), (126, .6, .2), (160, 1.8, .7)], tower=[(-16.5, -7.6, 36.5, 6.8), (-28, -19, 43, 4.2)], dishes=[(1, 100, 4.6), (0, 30, 5.5)], lean=(5, -4.5), roof=[(-29, 14.5, (10.5, 8.5)), (-46.5, 20.5, (5.5, 5))], bites=[(-14.2, 28.7, 11, 3), (-22, 3.7, 8, 5), (-55.2, 3.7, 7, 7)], stand=[((-48.5, 15, 14), (28, 160)), ((-5.5, 17.5, 4), (52, -62))],
                 aerials=[(-29, -17, (-26.8, -11.3, 60.2)), (-29, -12.6, (-31.5, -6, 54))])}
# Where it burns, (x, y, z, radius): at what is torn, and little else, so that clean steel lies between
FIRES = {'whole': [],
         'damaged': [(45.5, -4, 4, 4.5), (33, -20.5, 2.4, 3.), (14, -19, 5, 4.), (4.5, -9, 6, 4.), (41, 13.5, 6, 4.2), (18, 17, 6, 5), (33, 14, 7, 3.6), (-18, -22.5, 27, 4.), (-20.5, -11, 43, 3.8), (-22, -21, 6, 3.4), (-20.5, -14, 13, 2.4), (-34.5, 10.5, 13, 5.6), (-14.6, 26.5, 8, 4.4), (-14, 8, 4, 3.2), (-31, 3.6, 4, 3.6), (-47, 3.6, 7, 3.2), (-20, 21, 23, 4.6), (-46, 11, 19, 4.4), (-13, -8, 2, 4.6), (22, -28, 2, 4)],
         'ruin': [(43.6, -6, 4.4, 5.4), (36, 16, 6, 5.6), (11, -17, 4, 5.6), (6, 4, 7, 5.4), (21, 17, 7, 5.6), (31, 15, 8, 4), (38, -18, 2.6, 3.6), (-17.5, -8.5, 35, 6.6), (-28, -19, 43, 5.6), (-31, -24.5, 34, 4.), (-20, -23, 30, 4.4), (-22, -21, 12, 5.4), (-20.5, -14, 4, 4.6), (-29, 14, 12, 7.), (-46, 20, 13, 5.), (-15, 26, 6, 5), (-14, 11, 5, 3.4), (-22, 4, 7, 4.2), (-50, 4, 8, 4.4), (-5, 20, 6, 4.8), (-9, 11, 7, 3.4), (-16, -6, 1, 6.4), (28, -29, 2, 5), (-2, 9, 1.6, 4)]}


# ---------------------------------------------------------------- paint
def ring_at(c): return np.hypot(c.x - MID, c.y), np.degrees(np.arctan2(c.y, c.x - MID))
def off(a, b): return np.abs((a - b + 180) % 360 - 180)                   # so many degrees apart
def slats(c, on, way, pitch=1.1): c.lay(on * (.45 + .5 * step(.35, .65, ridges(way, pitch))), DARK * 1.2); c.lies -= .6 * on
def skirt(c, ring_=True, worn=0.):
    """The plate below the ring: worn concrete in ten pieces, a field of white stripes where nothing may stand. worn: how much soot has been trodden into it"""
    concrete(GROUND, None, seed=6)(c); r, a = ring_at(c); flat = c.N[:, 2] > .8; joints(c, (18, a, 9), dark=.24, wide=.35)
    d = np.maximum(np.abs(r - 27.6) - 1.9, (off(a, -46) - 20) * .49); c.lay(.95 * flat * step(.15, -.1, d) * np.maximum(step(-.45, -.3, d), step(.45, .6, ridges(a * .5 + r * .8, 2.3))), rgb(236, 234, 222)); c.lay(.45 * flat * step(3.6, 0, r - 24.4), FOOT * .5); below = flat * step(24.2, 23.6, r) * ring_; c.lay(.9 * below, DARK); dirt = worn * flat * step(.42, .6, cloud(c.P, .17, 27, 4) + .09 * step(29.5, 25, r)); c.lay(.72 * dirt, rgb(58, 50, 42)); c.lies -= .2 * worn * flat + .5 * dirt; rim_ = step(30.3, 30.6, r); c.col = c.col * (1 - rim_[:, None] * V(.2, .17, .16)); c.lies += .9 * rim_ * (c.N[:, 2] > .4) - below
def banked(paint):
    """The edge of the plate after the fire: soot has blackened it, but snow lies on it all round, or it is a dark tyre on white ground"""
    return lambda c: (paint(c), setattr(c, 'lies', np.maximum(c.lies, .95 * step(30., 30.5, ring_at(c)[0]) * (c.N[:, 2] > .4))))
def silver(c, seams=None):
    """Bare steel, a little cool; seams: (so many units, the place, where one lies)"""
    metal(SILVER * (1.0, 1.0, 1.01))(c); seams and joints(c, seams, dark=.34, wide=.24)
def wall_of(c):
    """The ring: silver steel in ten plates, darker towards its foot; inside it is dark"""
    r, a = ring_at(c); inner = (r < 16.7) * (c.N[:, 2] < .4); silver(c); c.col = c.col * (.96, .98, 1.02) * (.5 + .36 * step(2, 9.8, c.z))[:, None]; c.lay(.55 * inner, GREY * .8); c.lay(inner * band(4.4, 8.6, c.z) * (.15 + .45 * step(.3, .6, ridges(a * .285, 1.28))), DARK * 1.3); c.glow = c.glow + BEAM * (.2 * inner * band(3., 3.7, c.z, .15))[:, None]; lit_by(c, (7.4, -13.2, 5.6), 5.4)
def lit_by(c, at, r, much=.3): c.glow = c.glow + LAMP * (much * (c.N[:, 2] > .3) * np.exp(-((c.P - at) ** 2).sum(1) / (.5 * r * r)))[:, None]      # by night: a patch where one of the game's search lights ends; its own lies below our skin
def walls_(c):
    """The block: upright boards of unlike tone, down which the rain of years has run from the roof, darker at the foot"""
    n = np.floor(c.t / 2.45); c.lay(c.all, rgb(246, 238, 220), .9); c.col = c.col * (.94 + .17 * men.noise(np.c_[n, n * 0, n * 0] * 1., 1.7, 5))[:, None]; joints(c, (2.45, c.t, 0), dark=.24, wide=.14); up = np.abs(c.N[:, 2]) < .5
    run = cloud(np.c_[c.t * 1.15, c.z * .05, c.t * 0], 1., 8, 3); c.lay(.5 * up * step(.47, .7, run) * step(1, 13.6, c.z + 5 * run), rgb(126, 108, 84)); c.lay(.45 * up * step(5.5, .6, c.z + 3 * (run - .5)), FOOT * .62); c.lay(.3 * up * step(.6, .4, run) * band(4, 13, c.z, 2), rgb(244, 234, 206))
def burnt_walls(ruin):
    """The same after the fire. Towards the back, where nobody has aimed, it has burnt from within: soot out of the windows up to the roof, boards gone and the bricks bare"""
    gone = lambda c: cloud(c.P * V(1, 1, 1.5), .15, 33, 4)
    def paint(c):
        walls_(c); back = step(-1.2, -.9, np.maximum(c.y - 28.7, -55.2 - c.x)); bare = gone(c) + .05 * (c.z < 6)
        within(c, back * step(.0, .03, bare - (.525 if ruin else .60)), bricks(rgb(146, 92, 70), (2.5, 1.05)), lambda c: np.multiply(c.col, (.62 + .5 * cloud(c.P, .5, 5, 2))[:, None], out=c.col)); c.lay(.5 * back * np.exp(-((bare - (.525 if ruin else .60)) / .012) ** 2), rgb(196, 184, 160))
        within(c, back, lambda c: scorch(c, 7 if ruin else 5, [(x, y, 7, 3.1 if k in BLOWN[ruin] else 2.) for k, (x, y) in enumerate(PANES)], 1.05 if ruin else .95, 9, 14.5))
    return paint
PANES, BLOWN = [(-20.6, 28.7), (-34.7, 28.7), (-48.8, 28.7), (-55.2, 22.7), (-55.2, 9.7)], ((1, 3), (0, 2, 3))      # the windows at the back, and those out of which it has burnt, hit and in ruins
def blown(c, u, v): c.lay(c.all, DARK * .5); c.lay(step(.34, .2, np.abs(v - .4 - .22 * u)) * (u < 3.4) + step(.3, .18, np.abs(u - 3.9 + .12 * v)) * (v > 1.6), rgb(108, 104, 98)); c.lies -= 1      # two slats still hang in it
def panel_(c):
    """The machine panel on the wall towards the ring: grey-green sheet with two grilles and a few screws, oil run down below the blowers"""
    metal(rgb(150, 160, 138))(c); u, v = c.y, c.z; on = c.N[:, 0] > .7; side = np.minimum(np.minimum(u - 6.1, 22.9 - u), np.minimum(v - 1.3, 12.5 - v)); c.col = c.col * (1 - .3 * on * np.exp(-((side - .55) / .16) ** 2) - .26 * on * np.exp(-((u - 13.3) / .15) ** 2))[:, None]
    for z in (9.3, 5.9): d = np.maximum(np.abs(u - 9.7) - 1.7, np.abs(v - z) - 1.25); c.lay(on * step(.45, .3, d), rgb(184, 190, 170)); c.lay(on * step(.05, -.08, d) * (.72 + .28 * step(.4, .6, ridges(v - z, .85))), rgb(38, 42, 44))
    run = cloud(np.c_[u * 1.3, v * .09, u * 0], 1., 12, 3); c.lay(.42 * on * step(.46, .64, run) * step(12, 2, v), rgb(84, 86, 72)); c.lay(.35 * on * step(3.4, 1.2, v), FOOT * .5)
def tower_wall(c):
    """Below poured concrete, stained and streaked, above steel with upright ribs"""
    c.lay(c.all, rgb(238, 228, 208), .9); blotch(c, 1.07, .86, .09, 8); up = np.abs(c.N[:, 2]) < .5; run = cloud(np.c_[c.t * 1.05, c.z * .045, c.t * 0], 1., 15, 3); c.lay(.55 * up * step(.46, .68, run) * step(-2, 20, c.z + 6 * run), rgb(118, 102, 78)); joints(c, (6.6, c.s, 1.5), dark=.2, wide=.2); c.lay(.4 * step(6, 1, c.z + 3 * (run - .5)), FOOT * .6); c.lay(.5 * band(20, 26.5, c.z, .8), rgb(138, 116, 92))
    old = c.col.copy(); silver(c); joints(c, (1.9, c.t, .95), dark=.34, wide=.24); c.col = c.col * 1.19; c.col = mix(old, c.col, step(26.3, 26.6, c.z))
def plate_(c):
    """The large pale plate on the tower's side towards the ring, its edge dark, rain run down it"""
    c.lay(c.all, rgb(214, 218, 192), .9); blotch(c, 1.05, .88, .13, 4); run = cloud(np.c_[c.t * 1.2, c.z * .05, c.t * 0], 1., 21, 3); c.lay(.4 * step(.5, .7, run), rgb(128, 128, 100)); c.edge = c.edge * 0 + 9; side = np.minimum(c.y + 21., 21.3 - c.z); c.lay(.7 * step(.75, .4, side + .5 * (cloud(c.P, .8, 3, 2) - .5)), rgb(84, 80, 66)); joints(c, (6.7, c.z, 1.1), dark=.13, wide=.14); c.lay(.35 * step(5, 1.4, c.z), FOOT * .6)
def pane_(c): glass(c, c.t + 9.1, c.z - 31.7, 4.55, 2.7, (1, 1), True, rgb(236, 240, 226) * 1.15); c.col = mix(c.col, rgb(150, 164, 152), .5)
def pane_alone(c): glass(c, c.a + 1.9, c.c + 1.45, 3.8, 2.9, (1, 1), True, rgb(236, 240, 226) * 1.15); c.col = mix(c.col, rgb(150, 164, 152), .5)
def cap(c): silver(c, (4.55, c.t, .1)); c.col = c.col * (.9 + .05 * step(40, 44, c.z))[:, None]
def trim_(c): concrete(PALE * 1.03, None)(c)
def sooty_trim(c): trim_(c); back = step(-.9, -.3, np.maximum(c.y - 28.7, -55.2 - c.x)) * (c.z < 12.4); c.lay(back * step(.34, .6, cloud(c.P, .5, 23, 3) + .2 * (c.z > 8)), SOOT * 1.3)      # the frames of its windows at the back are black, and their paint hangs off
def singed(c): trim_(c); q = cloud(c.P, .2, 27, 4); c.col = c.col * (1 - .4 * step(.42, .56, q))[:, None]; c.lay(.85 * step(.53, .64, q), SOOT * 1.2)      # the edge of its roof and the posts at its corners
def boards_within(c): planks(rgb(120, 110, 94), 1.8, 5, False)(c); blotch(c, 1.1, .6, .2, 12)
def littered(c):
    """The floor of a room that has burnt: black, with a few grey splinters"""
    joint, who = splinters(c, 2.3, 41); c.lay(c.all, rgb(62, 56, 50)); blotch(c, 1.3, .6, .2, 9); c.lay(.7 * (who > .82) * step(.8, .3, joint), rgb(132, 122, 108))
def steel(c): metal(GREY)(c)
def bright_steel(c): silver(c); c.col = c.col * (.79, .81, .84)
def dark_steel(c): metal(IRONED)(c)
def lamp(c): dark_steel(c); on = c.LN[:, 0] > .8; c.lay(on, rgb(230, 226, 200)); c.glow = c.glow + LAMP * on[:, None]
def louvre(c, u, v): c.lay(c.all, GREY * .9); c.lay(.35 + .55 * step(.35, .65, ridges(v, 1.15)), DARK * 1.2); c.lies -= 1
def yard(c):
    """The plates that carry block and tower, with worn yellow lines where one walks"""
    concrete(GROUND * .9, (8.2, 8.2), seed=6)(c); flat = c.N[:, 2] > .8; worn = 1 - .55 * step(.45, .7, cloud(c.P, .35, 9, 2))
    tower = np.maximum(np.abs(c.x + 26.2) - 11.1, np.abs(c.y + 15.1) - 9.8); way = np.maximum(np.abs(c.x + 13.2) - 5.9, np.abs(c.y - 3.4) - 3.6)
    c.lay(.8 * flat * worn * band(-1.1, 0, tower, .12), YELLOW); c.lay(.85 * flat * worn * step(.1, -.1, way) * step(.42, .5, np.abs(((c.x + c.y) / 3.6) % 1 - .5) * 2), YELLOW)
def bank_(c): concrete(GROUND * .74, None, seed=6)(c); c.lies += .45 * (c.N[:, 2] > .4)      # earth against the edge, on which the map's sand and snow lie as on the ground
def deck(c):
    """The roof of the block: dark felt in large plates, greyer where it has been mended; sand and snow only in drifts along its rim, or it would be as pale as the yard"""
    c.lay(c.all, rgb(104, 92, 79), .85); patch = chance(np.floor((c.x + 2) / 9.6), np.floor((c.y + 1) / 7.3), seed=4); c.col = c.col * (.8 + .42 * patch)[:, None]; joints(c, (9.6, c.x, -2), (7.3, c.y, -1), dark=.3, wide=.22); blotch(c, 1.16, .84, .1, 6); edge = np.minimum(np.minimum(c.x + 53.6, -15.8 - c.x), np.minimum(c.y - 5.3, 27.1 - c.y)); drifted(c, edge, 2.6); c.lay(.35 * step(1.3, 0, edge), DARK); lit_by(c, (-40.4, 14.3, 13), 9.)
def drifted(c, edge, wide=3., open_=.1, seed=5): c.lies += np.clip(open_ + .9 * step(wide, .2, edge + wide * 1.1 * (cloud(c.P, .22, seed, 3) - .5)) + .5 * step(.6, .74, cloud(c.P, .13, seed + 2, 3)), 0, 1) - 1
def beam_(c): metal(rgb(136, 118, 98))(c); joints(c, (7.9, c.x, 1), dark=.3, wide=.25); c.lies -= .75
def lid(c):
    """A hatch: a broad frame, a dark grille with a cross in it"""
    metal(rgb(146, 126, 102))(c); d = np.maximum(np.abs(c.a) / c.a.max(), np.abs(c.b) / c.b.max()); on = (c.LN[:, 2] > .8) * step(.68, .62, d); c.lay(on, rgb(44, 40, 36)); u, v = c.a / c.a.max(), c.b / c.b.max(); c.lay(on * step(.1, .05, np.minimum(np.abs(u - v), np.abs(u + v))), rgb(120, 108, 92)); c.lies -= .8
def bowl(c):
    """Silver plates in two rows, each a little lighter or darker than the next"""
    metal(rgb(222, 222, 216))(c); q = np.hypot(c.b, c.c); a = np.degrees(np.arctan2(c.c, c.b)) % 360; outer = q > 5.9; n = np.where(outer, np.floor((a + 15) / 30), 20 + np.floor(a / 45)); c.col = c.col * (.93 + .12 * men.noise(np.c_[n, n * 0, n * 0], 1.37, 5))[:, None]; joints(c, (np.where(outer, 30, 45), a, np.where(outer, 15, 0)), dark=.2, wide=1.); joints(c, (40, q, 5.9), dark=.25, wide=.16); c.lay(.8 * step(2.3, 2.1, q), GREY * .7)
def behind(c): metal(rgb(158, 158, 152))(c); joints(c, (30, np.degrees(np.arctan2(c.c, c.b)), 15), dark=.3, wide=1.4)
def shaft_floor(c):
    """It lies level with the ground and is painted as deep as it seems: rings that grow darker towards the middle"""
    r, _ = ring_at(c); c.lay(c.all, rgb(74, 78, 82)); c.col = c.col * (.03 + .97 * step(7, 20, r) ** 2)[:, None]; [c.lay(k * np.exp(-((r - x) / .25) ** 2), rgb(150, 156, 160)) for x, k in ((15.4, .4), (13.2, .2), (11.6, .1))]; c.lies -= 1; c.glow = c.glow + BEAM * (.7 * np.exp(-((r - 15.4) / .5) ** 2) + .25 * np.exp(-((r - 13.2) / .5) ** 2))[:, None]


def shots(ruin):
    """Where shells have gone through, of unlike size and none upon another: on the ring, on the tower, on the walls of the block"""
    g = np.random.default_rng(5 if ruin else 2); out = []; n = 44 if ruin else 36
    for k, t, r in zip(g.uniform(-180, 180, n), g.uniform(.1, .86, n), calibre(g, n)): a, q, z = math.radians(k), 24.2 - 5.2 * t, 3.3 + 6.6 * t; min(off(k, p) for p in PORTS) > 11 and out.append((MID + q * math.cos(a), q * math.sin(a), z, r))
    for k, u, z, r in zip(range(26), g.uniform(-1, 1, 26), g.choice([8, 12, 16, 29, 30, 36.5, 42], 26) + g.uniform(-2, 2, 26), calibre(g, 26)): h, w = (5.9, 4.6) if z < 21 else (8.9, 7.4); h *= -1 if k % 4 > 1 else 1; out.append((-26.4 + u * w, -16.2 + h, z, r) if k % 2 else (-26.4 + h, -16.2 + u * w, z, r))
    out += [(-38.5, 28.7, 4.4, 1.5), (-55.2, 15.8, 9.6, 1.25)] + [(-27, 28.7, 9.4, 1.5)] * ruin      # large ones at the back
    for many, spot in ((9, lambda u: (-53 + 37 * u, 3.7)), (4, lambda u: (-13.6, 6.5 + 16 * u)), (13, lambda u: (-53 + 37 * u, 28.7)), (7, lambda u: (-55.2, 5.5 + 21 * u))): out += [(*spot(u), z, r) for u, z, r in zip(g.uniform(0, 1, many), g.uniform(3, 12, many), calibre(g, many)) if min(math.dist((*spot(u), z), (*p, 9.2)) for p in PANES) > 3.4 + r]
    return apart(out)


# ---------------------------------------------------------------- pieces
def coil(c):
    """Bare steel with dark grooves down to a dull point of glass. It is blue only when the cannon charges, and that the game draws: blue before says that it is about to fire"""
    metal(rgb(158, 158, 154))(c); c.lay(step(.1, -.1, c.a - 8.9), GREY); c.lay(.85 * step(.45, .75, ridges(c.a - 9.35, 1.1)) * (c.a > 8.9) * (c.a < 13), rgb(44, 42, 44)); c.lay(.7 * step(12.9, 13.2, c.a), rgb(112, 130, 134)); c.lies -= step(8.8, 9, c.a)
def port(b, turn, M=None):
    """One of the five emitters: capped in the army's colour outside, it goes through the ring, and its coils grow narrower to the point that looks at the middle"""
    M = around(turn, 24.7, 6.2, ('z', 180)) if M is None else M
    b.add(lathe([(0, 0), (.15, 1.25), (.6, 2.), (1.6, 2.4)], 14), army, M, fine=1.3); b.round([(1.5, 2.3), (1.5, 2.8), (2.7, 2.8), (2.7, 2.3), (7, 2.3)], M, steel, 14, w=.15)
    b.round([(7.8, 2.4), (8.8, 2.4), (9., 1.75), (9.7, 2.1), (10.1, 1.5), (10.8, 1.75), (11.2, 1.1), (11.6, 1.1)], M, coil, 12, w=0)
    b.round([(11.6, 1.1), (12.1, .9), (13.4, .2), (13.5, 0)], M, coil, 8, w=0)
    b.box((1.7, 6), (-1.5, 1.5), (-4.6, -1), dark_steel, at=[M], w=.25)

def dish(b, at, lean=(65, 0), feed=True):
    """One of the two large dishes: a deep bowl that looks ahead and up, and before it, on three arms, what it listens with"""
    M = put(at, turned(('y', -lean[0]), ('z', lean[1]))); R = 9.6; s = np.linspace(0, 1, 7); b.round([(6. * t * t + .06, R * t) for t in s[::-1]], M, bowl, 26, w=0); b.round([(-.7, 0), (-.6, 1.5), (-.2, 2.2)] + [(6. * t * t - .35, R * t) for t in s[2:-1]] + [(5.9, R + .05), (6.1, R)], M, behind, 26, w=.1, fine=.7)
    if feed: q = lambda x, r, a: move(M, V(x, r * math.cos(a), r * math.sin(a))[None])[0]; b.rods([(q(4.2, R * .82, a), q(12., .3, a)) for a in np.radians((90, 210, 330))], .3, dark_steel, 5); b.round([(10.4, 0), (10.5, .8), (11.5, .85), (11.95, .4), (11.95, 0)], M, dark_steel, 8, w=.1)

def blower(b, M, r):
    """One of the two large dark fans in the machine panel: a drum that stands out of a dark square plate, blades and a hub in it. With pale rings on the pale panel the two were the figure 8 from where one plays"""
    b.box((-.3, .28), (-2.9, 2.9), (-2.45, 2.45), metal(rgb(58, 62, 58)), at=[M], w=.15)
    b.round([(0, r + .55), (.55, r + .5), (.55, r - .1), (-.35, r - .3), (-.35, 0)], M, lambda c: (metal(rgb(66, 70, 65))(c), c.lay(step(r, r - .25, np.hypot(c.b, c.c)), rgb(26, 28, 28))), 20, w=.15)
    b.share(solid([[(x, y, z) for y, z in ((-.2, .5), (.42 * r, r * .9), (.02 * r, r * .97), (-.42, .5))] for x in (-.2, .12)], .05), metal(rgb(104, 110, 100)), [M @ put(turn=about('x', k * 72 + 20)) for k in range(5)], fine=.8); b.round([(-.2, .85), (.35, .8), (.5, .45), (.5, 0)], M, metal(rgb(112, 116, 106)), 10, w=.08)
LAMPS = (-76, 104, -167.6, 13.6, 42.3, 73.6, -14.7, -43.7, -107.4, -140.1, 166.8, 134.9)      # where the red lamps stand on the plate, that the game lights by night, in degrees round the ring
DEAD = {'whole': (), 'damaged': (-76, -167.6, 134.9), 'ruin': (-76, 104, -167.6, -14.7, -43.7, -107.4, 134.9)}     # those that it does not light any more in the hit models
def beads(b, state):
    """Small dark red glasses, each in a grey socket; where the lamp is out it is broken, and some have gone with their socket"""
    at = lambda who: [around(a, 28.1, 0) @ put(turn=UP) for a in who]; socket = lambda c: (c.lay(c.all, rgb(92, 90, 84)), c.lay(step(.62, .5, np.hypot(c.b, c.c)) * (c.a > 1.9), DARK * .5), setattr(c, 'lies', c.lies - 1))      # all of it below 2.05: there hangs the light of the game's, and what stands higher swallows it
    b.share(lathe([(1.6, .95), (1.99, .9), (2.02, .6), (1.94, .5), (1.94, 0)], 8, 0), socket, at([a for a in LAMPS if a not in DEAD[state][::3]]), fine=.9)
    b.share(lathe([(1.85, .5), (1.99, .42), (2.04, 0)], 7, 0), lambda c: (c.lay(c.all, rgb(92, 22, 20), .3), c.lay(.5 * step(.25, .1, np.hypot(c.b - .15, c.c - .12)), rgb(196, 96, 84)), setattr(c, 'lies', c.lies - 1)), at([a for a in LAMPS if a not in DEAD[state]]), fine=1.2)
def fallen(b, rim, n, seed, far=(25.5, 29.6)):
    """What has been blown out of the ring lies before the gap: bent pieces of its skin and splinters"""
    g = np.random.default_rng(seed); bright = lambda c: (silver(c), np.multiply(c.col, .8, out=c.col))
    for i, (m, half, low) in enumerate(rim.notches[:1]):
        for k in range(n): a, r = m + g.uniform(-.9, .9) * half, g.uniform(*far); scrap(b, put(rim.place(a, r, 2.2 + 1.2 * (k == 0)), turned(('z', g.uniform(0, 180)), ('x', g.uniform(-16, 16)), ('y', g.uniform(8, 24)), ('z', a))), ((7.6, 5.2), (5.4, 3.6), (4.2, 3.), (3.4, 2.4))[k % 4], bright, bare_iron, seed + k, .07)
        b.litter((*rim.place(m, sum(far) / 2, 1.9)[:2], 1.95), (6, 5), 12 + 8 * n, (.8, 2.2), (SILVER * .8, IRONED, SILVER * .55), seed)
def tower(b):
    """Its head stands out over its foot; the strip of the army's colour runs round where the roof begins"""
    plan = box(-35.5, -17.3, -24.5, -7.9); cx, cy = -26.4, -16.2
    b.stack(plan, [(1, 3.3), (21.5, 3.3), (26.6, 0), (31.8, 0)], tower_wall); b.box((-20.9, -20.25), (-21., -11.4), (1.2, 21.3), plate_, w=.2); b.stack(plan, [(34.3, 0), (38.1, 0)], tower_wall); b.stack(plan, [(39.3, 0), (39.8, 0), (44.8, 3.3)], cap); b.stack(plan, [(38.1, -.3), (39.4, -.3)], army, w=.2)
    if b.state != 'damaged': b.stack(plan, [(31.6, 1.3), (34.5, 1.3)], pane_, w=.1)
    else: b.share(solid([[(x, y, z) for x, z in ((-1.9, -1.45), (1.9, -1.45), (1.9, 1.45), (-1.9, 1.45))] for y in (-.3, .05)], 0), pane_alone, [put((cx, cy, 33.05), about('z', s)) @ put((x, -y, 0)) for s, y, xs in ((0, 7.05, (-5.95, -2, 2, 5.95)), (180, 7.05, (-5.95, -2, 2, 5.95)), (90, 7.85, (-5.3, -1.75, 1.75, 5.3)), (-90, 7.85, (-5.3, -1.75, 1.75, 5.3))) for x in xs])      # one by one, so that only those go out that the shell has reached
    b.share(solid([[(x, y, z) for x, z in ((-.35, 31.5), (.35, 31.5), (.35, 34.6), (-.35, 34.6))] for y in (-.5, .3)], .12), bright_steel, [put((cx, cy, 0), about('z', s)) @ put((x, -y, 0)) for s, y, xs in ((0, 7.3, (-7.9, -4, 0, 4, 7.9)), (180, 7.3, (-7.9, -4, 0, 4, 7.9)), (90, 8.1, (-7.1, -3.5, 0, 3.5, 7.1)), (-90, 8.1, (-7.1, -3.5, 0, 3.5, 7.1))) for x in xs])
    b.box((-20.6, -19.6), (-18.8, -15.8), (17.6, 19.4), dark_steel, w=.2)
    b.box((-4.3, 4.3), (-4, 4), (-.6, .5), lid, at=[put((-26.4, -16.2, 45.2))], w=.25)

def ring(b, rim):
    """The ring over the shaft: whole as one body, hit as two skins with what carried them between"""
    state = b.state; UPRIGHT = put((MID, 0, 0), UP); rib = [(25, 1.6), (25, 3.4), (19.2, 10.5), (18.5, 11), (16.5, 11), (16.5, 9), (20, 2)]; post = lambda a, q: solid([[(x, y, z) for x, z in q] for y in (-.5, .5)], .2)
    if state == 'whole': b.round([(1.7, 24.5), (3.1, 24.5), (9.9, 18.9), (10.8, 18.2), (10.8, 16.9), (10.2, 16.3), (2.4, 16.3)], UPRIGHT, wall_of, 40); b.share(post(0, rib), bright_steel, [around(a) for a in range(18, 378, 36)])
    else:
        rim.skin(b, [(24.5, 1.7), (24.5, 3.1), (22.6, 5.4), (20.7, 7.7), (18.9, 9.9)], wall_of, back=cave); rim.skin(b, [(16.3, 2.4), (16.3, 6.2), (16.3, 10.2)], wall_of, 1, True, back=bare_iron); rim.crown(b, [(18.9, 9.9), (18.2, 10.8), (16.9, 10.8), (16.3, 10.2)], wall_of); rim.bars(b, [(24.5, 1.9), (24.5, 3.1), (18.9, 9.9), (17.8, 10.6)], bare_iron)
        for a in range(18, 378, 36):
            if not rim.near(a, 1.02): q = move(np.linalg.inv(around(a)), rim.place(a, V(*[x for x, _ in rib]), V(*[z for _, z in rib]))); b.add(post(a, q[:, [0, 2]]), bright_steel, around(a))
    for a in PORTS:
        if state == 'whole': port(b, a); continue
        q = move(np.linalg.inv(around(a)), rim.place(a, V(24.7), V(6.2)))[0]; port(b, a, around(a, q[0], q[2], ('y', -3.5 * (6.2 - q[2])), ('z', 180)))
    at = np.arange(-180, 180.1, 9); [b.tube(np.array([(MID + 25.3 * math.cos(a), 25.3 * math.sin(a), 2.4) for a in np.radians(q)]), .6, dark_steel, 6, fine=.6) for q in (p[~rim.near(p, .9)] for p in np.split(at, np.nonzero(rim.near(at, .9))[0])) if len(q) > 1]
    for x, y in ((35.39, -13.77), (8.15, -.71), (31.7, 14.47)):          # by night the game's search lights begin here; in the ruin the first has gone
        if state == 'ruin' and y < -5: continue
        a = math.degrees(math.atan2(y, x - MID)); M = put(rim.place(a, math.hypot(x - MID, y), 10.8), about('z', a)); b.box((-.5, .5), (-.5, .5), (0, .5), dark_steel, at=[M], w=.1); b.box((-.6, .8), (-.8, .8), (.4, 1.6), lamp, at=[M], w=.15)

def block(b, had):
    """The long block that the dishes stand on: in the wall towards the ring a machine panel with two dark blowers, its roof dark with beams and hatches"""
    hurt, ruin = b.hurt, b.state == 'ruin'; plan = box(-55.2, -14.2, 3.7, 28.7); louvres = [opening(s, at, 5, 7.2, 11.2, fill=blown if hurt and k in BLOWN[ruin] else louvre, frame=.5) for k, (s, at) in enumerate(((2, 6.4), (2, 20.5), (2, 34.6), (3, 6), (3, 19)))]; away = lambda x, y, more: any(abs(x - q[0]) < q[2][0] * more and abs(y - q[1]) < q[2][1] * more for q in had['roof'])
    b.walls(plan, (-.5, 13.4), 1.2, louvres, had['bites'], paint=burnt_walls(ruin) if hurt else None, trim=sooty_trim if hurt else trim_, inside=indoors(boards_within) if hurt else rgb(92, 86, 74)); b.roof(plan, 12.9, 1.3, 1.6, 1., had['bites'], [ragged(x, y, r, i + 3, 13) for i, (x, y, r) in enumerate(had['roof'])], lambda c: (deck(c), c.lay(.5 * hurt * np.exp(-(c.edge / .4) ** 2), WALL * .9)), singed if hurt else trim_)
    b.box((-14.5, -13.6), (6.1, 22.9), (1.3, 12.5), panel_, w=.25); [blower(b, put((-13.65, 18.1, z)), 2.25) for z in (9.5, 4.3)[:2 - ruin]]
    if hurt:                                                             # inside: a dark floor, the beams of the roof, what fell down
        b.floor(box(-54, -15.4, 4.9, 27.5), 1.5, indoors(littered)); b.share(solid([[(x, y, z) for x, z in ((-.5, 11), (.5, 11), (.5, 12.2), (-.5, 12.2))] for y in (4.6, 27.8)], .15), IRONED * 1.2, [put((x, 0, 0)) for x in np.linspace(-51, -18, 8) if not any(abs(x - h[0]) < h[2][0] * .5 for h in had['roof'])])
        for i, (x, y, (r, q)) in enumerate(had['roof']): b.heap((x, y, 1.3), (r * .95, q * 1.1), 5 if ruin else 3, indoors(littered, .55), seed=i); b.chunks((x, y, 1.6), (r * .9, q), 12, (1.4, 3.4), indoors(concrete(WELL * 1.2, None), .5), high=4, seed=i)
        for i, (x, y, (r, q)) in enumerate(had['roof']):                 # one beam goes across the hole, broken: both ends hang into the room
            rafter = lambda c: (indoors(metal(rgb(150, 128, 104)), .85)(c), np.multiply(c.col, (.45 + .55 * step(6, 12, c.z))[:, None], out=c.col)); [b.bar((x + .12 * r, y + s * q * 1.25, 12), (x + .12 * r + .5 * s, y + s * q * far, low), [(-.5, -1.3), (.5, -1.3), (.5, 0), (-.5, 0)], rafter) for s, far, low in ((-1, -.1, 9.4), (1, .34, 7.2))]; b.bar((x - r * 1.1, y + .3 * q, 11.9), (x - r * .1, y + .1 * q, 10.2), [(-.35, -.8), (.35, -.8), (.35, 0), (-.35, 0)], rafter)
    post = solid([[(x, -.5, z) for x, z in ((-.9, -.5), (.9, -.5), (.9, 12), (-.9, 12))], [(x, .4, z) for x, z in ((-.9, -.5), (.9, -.5), (.9, 12.4), (-.9, 12.4))]]); b.share(post, singed if hurt else trim_, [put((x, y, 0), about('z', t)) for y, t in ((3.7, 0), (28.7, 180)) for x in (-54.2, -15.2) if not any(math.dist((x, y), q[:2]) < q[2] for q in had['bites'])])
    for y in (7.6, 11., 18.4, 22.4, 25.6):                               # beams along the roof, broken off where it has come down
        u = np.arange(-53.6, -15.4, 1.); q = [x for x in u if not away(x, y, 1.) and not any(math.dist((x, y), h[:2]) < h[2] + 1 for h in had['bites'])]
        for run in np.split(np.array(q), np.nonzero(np.diff(q) > 1.5)[0] + 1): len(run) > 3 and b.box((run[0], run[-1] + .6), (y - .45, y + .45), (12.6, 13.55), beam_, w=.15)
    for x, y, a, e in ((-34.5, 14.8, 4.6, 3.6), (-18.6, 9.2, 3.2, 2.6), (-51.6, 24, 2.8, 2.6)): away(x, y, 1.) or any(math.dist((x, y), h[:2]) < h[2] + 2 for h in had['bites']) or b.box((-a / 2, a / 2), (-e / 2, e / 2), (-.4, 1.), lid, at=[put((x, y, 12.9))], w=.2)
    if not hurt: b.vent((-36, 24, 12.9), (3.4, 2.6, 2.), 0, steel); b.pipe([(-31.4, 20.4, 13.7), (-18, 20.4, 13.7), (-18, 26.6, 13.7)], .45, steel)
    for i, (x, (at, look)) in enumerate(zip((-45.6, -24.6), had['stand'])):
        b.round([(0, 2.4), (.9, 2.4), (1.2, 1.4), (3.6, 1.2)], put((x, 14.6, 12.9), UP), steel, 14) if not ruin else None; b.box((-1.3, 1.3), (-1.7, 1.7), (-1, .9), dark_steel, at=[put((at[0], at[1], at[2] - .3), turned(('y', 40 - look[0]), ('z', look[1])))]); first = len(b.pieces); dish(b, at, look)
        edge = [(*move(put(at, turned(('y', -look[0]), ('z', look[1]))), V(5., 8.6 * math.cos(math.radians(a)), 8.6 * math.sin(math.radians(a)))[None])[0], r) for k, a, r in had['dishes'] if k == i]
        if edge: broken(b, first, None, edge, rough=3.4, rim=.45)

def mast_tower(b, had):
    """The tower, which leans when it has been hit; through its torn places one sees into a dark room"""
    lean = put((-26.4, -16.2, 0), turned(('y', had['lean'][0]), ('x', had['lean'][1]))) @ put((26.4, 16.2, -.4 * b.hurt)); b.on('body', lean=lean); first = len(b.pieces); tower(b)
    if b.hurt:
        broken(b, first, None, had['tower'], rough=2.6); room = box(-35.5, -17.3, -24.5, -7.9); b.stack(room, [(23.4, 4.6), (27.2, 2.2), (38.6, 2.2), (43.4, 5.)], cave, fine=.5); b.share(solid([[(x, y, z) for x, y in ((-.4, -.4), (.4, -.4), (.4, .4), (-.4, .4))] for z in (26.8, 39.2)], .1), bare_iron, [put((x, y, 0)) for x in (-34.2, -18.6) for y in (-23.2, -9.2)])
        for i, (x, y, z, r) in enumerate(had['tower']): d = V(x + 26.4, y + 16.2); out = V(1, 0, .15) if abs(d[0]) / 9.1 > abs(d[1]) / 8.3 else V(0, np.sign(d[1]), .15); stubs(b, (x, y, z), out if z < 39 else (d[0], d[1], 9), r * .95, 7, bare_iron, i + 3)
    back = np.linalg.inv(lean)
    for i, (x, y, end) in enumerate(had['aerials']):
        tip = move(back, V(*end)[None])[0]; foot = V(x, y, 45); k = foot + (tip - foot) * .5 + V(*(tip - foot)[:2] * -.3, 0) * (b.hurt and i > 0); b.round([(0, .9), (1.2, .9), (1.8, .4)], put((x, y, 45.1), UP), dark_steel, 8, w=.1); b.tube([foot, k], [.42, .36], rgb(112, 112, 108), 6, fine=.5); b.tube([k, tip], [.34, .2], rgb(112, 112, 108), 5, fine=.5)
    b.ladder((-32.4, -13.2, 1.3), (-32.4, -13.2, 21), 1.8, rgb(150, 148, 138))
    for x, y, t in ((-18.24, -12.48, 0), (-22.06, -8.67, 90))[:0 if b.state == 'ruin' else 2]: b.box((-.2, 1.5), (-.8, .8), (-.8, .8), lamp, at=[put((x, y, 24.7), turned(('y', 35), ('z', t)))], w=.15)
    b.on('body')

def make(state='whole'):
    hurt, ruin, had = state != 'whole', state == 'ruin', SUFFERED[state]; b = Building(walls_, state, HIDDEN[state].split(), pages=2); b.soot = [(x, y, z, 2. * r) for x, y, z, r in FIRES[state]]; b.look |= {'whole': dict(bright=.96), 'damaged': dict(bright=1.02, dusty=.2), 'ruin': dict(bright=1., dusty=.2)}[state]; b.quality = (80, 74) if ruin else (88, 80); UPRIGHT = put((MID, 0, 0), UP); rim = Rim((MID, 0), had['notches'], had['bent'])
    # The ground: one plate each for ring, block and tower, and the way between them
    plate = len(b.pieces); b.round(PLATE + [(1.9, 16.5)], UPRIGHT, lambda c: (skirt(c, worn={'whole': 0., 'damaged': .5, 'ruin': .85}[state]), np.multiply(c.col, {'whole': 1, 'damaged': .84, 'ruin': .72}[state], out=c.col)), 40, fine=.8); b.floor(circle(24, 30), .72, shaft_floor)      # above the steps of the map, .625 high: lower, its sand and its snow come through
    plates = b.pieces[plate:-1]; hurt and domed(plates, (MID, 0))
    for plan, high in ((box(-56.7, -12.7, 2.8, 29.6), 1.3), (box(-38.6, -13.8, -26.2, -3.9), 1.3), (box(-43.3, -38.5, -14.3, -4.9), .9), (box(-21, 2, -15.5, 18.5), .95)): b.slab(plan, high, 3, yard, bank=.9, earth=bank_, fine=.8)
    first = len(b.pieces); ring(b, rim); since = len(b.pieces); around_ = b.pieces[first:since]; hurt and fallen(b, rim, 6 if ruin else 2, 5)
    if ruin:                                                             # its steel has gone dull
        for p in b.pieces[:since]: p.paint = (lambda c, paint=p.paint: (paint(c), np.multiply(c.col, (1 - .22 * (1 - c.team))[:, None], out=c.col)))if p.paint in (wall_of, bright_steel) else p.paint
    # On the plate: gratings, two fans, a cabinet, a pipe, and lamps along its edge
    b.share(solid([[(-1.5, -2.9, z), (1.5, -2.9, z), (1.5, 2.9, z), (-1.5, 2.9, z)] for z in (1.5, 2.3)], .2), lambda c: (steel(c), slats(c, (c.LN[:, 2] > .8) * step(.1, -.1, np.maximum(np.abs(c.a) - 1.1, np.abs(c.b) - 2.5)), c.b, 1.2)), [around(a, 28.6) for a in (0, 90, 180, -90)])
    for name, x, y in (('FAN04', 35.81, 23.39), ('FAN01', 41.15, 19.91)): b.box((-2.8, 2.8), (-2.8, 2.8), (1.5, 3.8), steel, at=[put((x, y, 0), about('z', -33))]); b.fan((x, y, 3.63), 2.3, name, steel)
    b.box((-2, 2), (-2.3, 2.3), (1.5, 4.4), lambda c: (steel(c), joints(c, (2.1, c.b, 0), dark=.3)), at=[around(127, 28)]); b.pipe([(31, -19.3, 7), (32.2, -23, 7), (33.3, -26.4, 1.6)] if not ruin else [(33.6, -25.6, 1.2), (33, -24.4, 4.6), (34.9, -24.9, 6.2)], .95, dark_steel)
    beads(b, state)
    # Two ducts from the ring to block and tower; in the ruin one of them lies broken
    for y, x in ((11.7, 3.6), (-8.2, 2.6)):
        duct = [(-1.6, 0), (1.6, 0), (1.6, 2.2), (.9, 3.2), (-.9, 3.2), (-1.6, 2.2)]
        for a, e in [((-14.5, y, .8), (x, y, .8))] if not (hurt and y < 0) else [((-14.5, y, .8), (-9.5, y, .2)), ((-6.5, y - 1, -.6), (x, y, .8))]: b.bar(a, e, duct, dark_steel)
        b.share(solid([[(x_, q * 1.2, z * 1.1) for q, z in duct] for x_ in (-.5, .5)], .2), metal(rgb(150, 148, 138)), [put((u, y, .8)) for u in ((-12.6, -8.2, -3.8) if not (hurt and y < 0) else (-12.6, -2))])
    block(b, had); mast_tower(b, had); b.pipe([(-32, -18.4, 5), (-44.6, -18.4, 5), (-44.6, -18.4, -1)], 1., dark_steel); wire_ = lambda *path: b.fence([(*p, 0) for p in path], 12.4, 9, rgb(168, 170, 166))
    if not hurt: wire_((-55, 3.2), (-55, -27), (-12.2, -27), (-12.2, -16.2))
    else:
        wire_((-55, 3.2), (-55, -27), (-34, -27)) if ruin else wire_((-55, 3.2), (-55, -27), (-12.2, -27))
        for at, turn, tilt, long in (((-12, -21.6), 90, 84 if ruin else 32, 10.8),) + (((-22.5, -27), 0, 58, 21),) * ruin: b.on('body', lean=put((*at, .3), turned(('x', tilt), ('z', turn)))); wire_((-long / 2, 0), (long / 2, 0)); b.on('body')
        # What has fallen: pale pieces of the walls, silver ones of the ring and the tower
        pale, bright = plaster(WALL * .95), lambda c: (silver(c), np.multiply(c.col, .9, out=c.col)); rubble = [((-12, 31, .8), (6, 4), 1.8, 16, pale), ((-15, -8, 1), (4, 4), .9, 8, bright)] + [((-21, .5, 1), (7, 3.5), 2., 18, pale), ((-14, -5, 1), (7, 5), 2.2, 18, bright), ((-56, 2, 0), (4, 4), 1.4, 10, pale), ((4, -14, 1.5), (9, 6), .0, 12, pale)] * ruin
        for i, (at, r, high, n, paint) in enumerate(rubble): high and b.heap(at, r, high, rgb(132, 122, 100), seed=i); b.chunks(at, r, n // 3, (1.7, 3.2), paint, high=high, seed=i + 9); b.litter((*at[:2], at[2] + .3 * high), r, n * 2 // 3, (1., 2.3), (WALL * .7, IRONED, WALL * .45) if paint is pale else (SILVER * .7, IRONED, SILVER * .5), i + 50)
        for k in range(26 if ruin else 14): a, q = k * 2.4, 33.5 + 3 * ((k * .618) % 1); x, y = (MID + q * math.cos(a), q * math.sin(a)) if k % 2 else (-33 + .78 * q * math.cos(a), .95 * q * math.sin(a)); -12 < x < 0 or b.litter((x, y, .15), 2.5, 1 + k % 2, (1.5, 3.2), (SILVER * .75,) if k % 3 else (WALL * .8,), k + 20, thick=.5)
        b.bent([(-15, 24, 9), (-20, 28.5, 9), (-28, 8, 12.5)] + [(-31, 23, 12), (-24, 5, 8)] * ruin, 2); struck(b, FIRES[state], shots(ruin), spare=(pane_alone,)); frosted([p for p in around_ if p.part == 'body'])
        for p in plates: p.paint = banked(p.paint)
    b.wiring = dict(thick=.07, colour=rgb(176, 166, 150) if not hurt else rgb(140, 130, 116)); upright(b); b.soot = []; shade(b, had, rim); return b

def upright(b):
    """The wire of a fence looks outwards: the toolbox lets it look up, and sand and snow lay on it"""
    for i, (part, at, _, uv) in enumerate(b.wires): q = at.reshape(-1, 2, 2, 3); d = unit(q[:, 0, 1] - q[:, 0, 0]); n = np.cross(d, V(0, 0, 1)); n = n * np.sign((n * (q.mean((1, 2)) + (33, 15, 0))).sum(1))[:, None]; b.wires[i] = (part, at, np.broadcast_to(unit(n + (0, 0, .2))[:, None, None], q.shape).reshape(at.shape), uv)

def shade(b, had, rim):
    """The simple bodies that throw the shadow. The ring is hollow, so that its edge lies across the leaves, and low where it is torn"""
    ruin = b.state == 'ruin'; a = np.arange(-180, 181, 10.); h = np.minimum(rim.left(a), 10.4); h[-1] = h[0]; side = lambda r, z: rim.place(a, r, z); loop = np.stack([side(24., 1. + 0 * h), side(24.1 - .76 * np.maximum(h - 3.1, 0), h - .3), side(16.9 + 0 * h, h - .3), side(16.9 + 0 * h, 1. + 0 * h), side(24., 1. + 0 * h)]); d = np.gradient(loop, axis=0); b.cast.append([grid(loop[i:i + 2], np.broadcast_to(n, loop[i:i + 2].shape)) for i, n in enumerate((np.stack([np.cos(np.radians(a)), np.sin(np.radians(a)), .6 + 0 * a], -1), np.stack([0 * a, 0 * a, 1 + 0 * a], -1), -np.stack([np.cos(np.radians(a)), np.sin(np.radians(a)), 0 * a], -1), np.stack([0 * a, 0 * a, -1 + 0 * a], -1)))])
    b.casts(box(-54.8, -14.6, 4.1, 28.3), (-1, 12 if ruin else 13.8)); [b.casts(box(*p), z) for p, z in (((-31.8, -21, -20.8, -11.6), (-1, 24)), ((-35, -17.8, -24, -8.4), (25.5, 40)), ((-32, -21, -21, -11.4), (40, 44.5)))]
    for at, look in had['stand']: M = put(at, turned(('y', -look[0]), ('z', look[1]))); b.cast.append(solid([move(M, np.array([(h, r * math.cos(a), r * math.sin(a)) for a in np.arange(10) * np.pi / 5])) for h, r in ((.5, 1.5), (5.6, 9.2))], 0))
    for x, y, end in had['aerials']: b.cast.append(solid([[(x + q, y + w, 44) for q, w in ((-.3, -.2), (.3, -.2), (0, .35))], [(end[0] + q, end[1] + w, end[2] - 1) for q, w in ((-.3, -.2), (.3, -.2), (0, .35))]], 0))
