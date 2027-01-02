# The Bomb truck of the GLA: an old tipper with a full load of explosives. What lies in its bed says what it will do: BOMBLOAD01 drums, crates and dynamite, 02 poison under a tarpaulin, 03 steel bottles wired to a charge, 04 both, a great mine between bottles. To look like another vehicle the game draws that one in its place.
from vehicles.convoy_parts import *

REPLACES, DAMAGED = 'uvbmbtruk', 'uvbmbtruk_d'
CREAM, DUST, SIDE, GREEN = rgb(236, 220, 176), rgb(216, 182, 118), rgb(184, 152, 96), rgb(186, 188, 136)
RED, WOOD, STEEL_ = rgb(176, 40, 30), rgb(206, 176, 122), rgb(196, 200, 204)
MINE, WARM = rgb(204, 206, 118), rgb(210, 167, 110)
RIM, FLOOR = 12, 10.2                      # how high the walls of the bed end, and its load begins
WALL_, TAIL = lambda z: 6.4 + (z - 7.2) * .135, lambda z: -19.6 - (z - 7.2) * .19          # its walls lean outwards
DOOR, GLASS_ = lambda z: 5.25 - (z - 10) * .1, lambda z: 9 - (z - 10) * .34
paint_ = weathered(CREAM, SIDE, .6, 5)
# Where a fire has eaten the paint of the hit one (`scorched`): few and large, on the roof of the cab, the shield over it, both mudguards, the bonnet, the plough and the bed
BURNS = dict(top=[((6.9, -1.9), 3.6, 1.9, 80, 18), ((1.7, 4.4), 3.2, 1.9, 20, 5), ((4.9, -6), 1.9, 1.2, 50, 9), ((12, 3.8), 3.2, 1.6, -10, 3), ((10.9, 6), 2.6, 1.5, 30, 11), ((10.4, -6), 3.2, 1.9, 24, 9), ((-9.6, 6.9), 3, .9, 4, 4)], ahead=[((-3.5, 3.1), 4, 1.8, 8, 18), ((4.4, 2), 2.8, 1, -6, 5)],
             left=[((-6.4, 9.9), 4.6, 2.1, -12, 3), ((4.6, 6.7), 2.1, 1.7, 50, 6)], right=[((-10.8, 9.5), 5, 2.1, 10, 7), ((9, 7), 2.4, 1.2, -20, 3)], behind=[((2.4, 9.5), 3.6, 1.7, -10, 5)])


def make(hurt=False):
    v = Vehicle(paint_); v.burnt = (lambda p: scorched(p, BURNS, white=.7, dim=.96)) if hurt else lambda p: p
    if hurt: v.fires, v.singed = [(12.6, -3.2, 9.4, 3), (-3, -7, 10, 4), (-16.5, 7, 9.4, 3.4), (-11, -6.8, 10, 3.4)], .06
    v.on('CHASSIS'); under(v, hurt); bed(v, hurt); cab(v, hurt); nose(v, hurt); loads(v); colours(v, hurt)
    at = {f'TIRE0{2 * i + (1 if s > 0 else 2)}': (x, s * 6.75, 2.72) for i, x in enumerate((10.75, -7.35, -13.76)) for s in (1, -1)}; tyres(v, at, 2.9, 2.2, lugs=14, dish=rgb(206, 178, 128), skew={'TIRE02': 9, 'TIRE01': 3} if hurt else {}); return v


# ---------------------------------------------------------------- the lorry
def under(v, hurt):
    """A black frame, flat mudguards over the wheels behind, a step below each door."""
    v.hull([(-17.5, 6.7), (-16.5, 2.9), (15, 2.9), (15.6, 6.7)], 4.4, BLACK * .7, fine=.3); [v.box((-16.9, -4.3), (5.4, 7.85), (5.8, 6.1), v.burnt(paint_), w=0, at=[M]) for M in (np.eye(4), FLIP)]; v.box((-17.2, -16.95), (5.7, 7.8), (1.3, 5.9), rgb(40, 38, 35), both=True, w=0)
    v.box((-18.6, -17.3), (-6.9, 6.9), (3.6, 5), weathered(IRON, IRON * .8, .5, 8), w=.15, at=[hinge((-18, 6, 4.3), ('x', 5))] if hurt else None)
    def step_(c): weathered(IRON * 1.1, IRON * .8, .4, 9)(c); side = step(.5, .8, np.abs(c.LN[:, 1])); c.lay(side * step(.05, -.05, rounded(c.a, c.c, (2.5, 5.2, 2.75, 3.9), .1)), BLACK * .5); up = c.LN[:, 2] > .8; c.lay(up * step(.3, .2, np.abs(c.a % .8 - .4)), BLACK * 1.5)
    v.box((1.9, 5.7), (4.4, 7.3), (2.3, 4.5), lambda c: step_(own(c)), both=True, w=.1)
def own(c):
    """Paint for a box: a, b and c are places on the vehicle again, as if it stood on the left."""
    c.a, c.b, c.c = c.x, np.abs(c.y), c.z; return c

def bed(v, hurt):
    """The bed: walls of thick sheet with ribs, a rim of bare iron, a gate behind, and ahead a shield that reaches out over the cab."""
    wall = weathered(CREAM, SIDE, .6, 12); iron = weathered(rgb(206, 200, 186), IRON, .4, 13); sheet = weathered(CREAM, WARM, .6, 12); at = [-18 + 2.45 * i for i in range(7)]
    def side(s):
        def paint(c):
            """Brown sheet, darker behind each rib, rust that has run down from the rim, and along its foot the paint worn off."""
            sheet(c); out = step(.4, .8, c.LN[:, 1]); c.col = c.col * (1 + .5 * out)[:, None]; d = rounded(c.a, c.c, (-2, -.5, 8.6, 11.2), .2); c.lay(.5 * out * step(.5, .66, cloud(c.P * V(.9, 1, .14), .7, 14 + s, 3)), rgb(146, 96, 58)); c.lay(step(.4, .8, -c.LN[:, 1]) * .6, rgb(104, 78, 52))
            for x in at: c.col = c.col * (1 - .2 * out * step(.9, .2, x - .2 - c.a) * (c.a < x))[:, None]
            c.lay(.7 * out * step(8.2, 7.5, c.c + 1.1 * (cloud(c.P * V(1, 1, .3), .6, 15 + s, 2) - .5)), rgb(226, 196, 138)); seam(c, out, d, .1, .6); slots(c, out * step(-.2, -.3, d), c.a + 1.25, c.c - 9.9, (.55, .95), 3); hurt and s > 0 and shots(c, [(-14.6, 6.8, 9.8), (-12.4, 6.7, 8.7), (-9.7, 6.8, 10.3)], .5)
        return paint
    def rib(c):
        """Bent out of the same sheet: light on the side towards the sun, and no edge that shines."""
        sheet(c); x = np.round((c.a + 18) / 2.45) * 2.45 - 18; c.col = c.col * (.84 + .14 * np.clip((c.a - x) / .28, -1, 1))[:, None] * np.where(c.LN[:, 1] > .5, 1, .55)[:, None]; c.lay(.5 * step(.5, .64, cloud(c.P * V(.6, 1, .2), .8, 16, 3)), rgb(146, 96, 58)); c.bare = c.all
    for s, M in ((1, np.eye(4)), (-1, FLIP)):
        v.add(raised(leaf([(-20.45, RIM - .1), (0, RIM - .1), (0, 7.2), (-19.6, 7.2)], WALL_, 0, .45), .3, lambda n: n[:, 1] > .5), v.burnt(side(s)), M)
        for x in at: v.add(raised(leaf([(x - .28, 11.8), (x + .28, 11.8), (x + .28, 7.3), (x - .28, 7.3)], WALL_, .22, .36, w=0), .3, lambda n: n[:, 1] > .5), v.burnt(rib), M)
        v.box((-20.6, -2.9), (6.45, 7.25), (RIM - .25, RIM + .1), iron, at=[M], w=.1)
        v.add(solid([[(x, y, z) for x, z in ((-3.1, RIM - .2), (.1, 15.5), (.5, 15.5), (.3, RIM - .2))] for y in (6.5, 7.02)], .1), v.burnt(wall), M)
    def gate(c): wall(c); back = step(.4, .8, -c.LN[:, 0]); d = rounded(c.b, c.c, (-3.6, 3.6, 9.1, 10.6), .3); c.col = c.col * (1 + .35 * back)[:, None]; seam(c, back, d, .12, .6); c.lay(back * step(-.1, -.3, d) * .5, IRON); [seam(c, back, np.abs(c.b) - y, .12, .6) for y in (4.6, 6.2)]; c.lay(back * .6 * step(.48, .64, cloud(c.P * V(1, 1, .2), .7, 17, 3)), rgb(112, 80, 48))
    open_ = put((.35, 0, 0)) @ hinge((-19.7, -5, 7.3), ('y', -5), ('x', 4)) if hurt else np.eye(4); v.add(leaf([(-6.9, RIM - .1), (6.9, RIM - .1), (6.3, 7.2), (-6.3, 7.2)], TAIL, 0, .5, '-x'), v.burnt(gate), open_); v.box((-20.75, -19.9), (-7.1, 7.1), (RIM - .3, RIM + .1), iron, at=[open_], w=.1)
    v.box((-19.4, -.2), (-6.3, 6.3), (8.6, 9.3), rgb(74, 56, 38), w=0, fine=.5); v.box((-.5, .2), (-7, 7), (7.3, 15.4), lambda c: (wall(c), c.lay(step(.5, .8, -c.LN[:, 0]) * .45, rgb(128, 118, 96)), seam(c, step(.5, .8, -c.LN[:, 0]), rounded(c.y, c.z, (-3.2, 3.2, 11.4, 14.6), .4), .12, .55)), w=.1)
    lean = hinge((.2, 0, 15.5), ('x', -2.5), ('y', 3)) if hurt else np.eye(4)
    def shield(c):
        weathered(rgb(232, 226, 196), SIDE, .7, 19)(c); up = c.LN[:, 2] > .7
        for x in (1.5, 4.9): c.lay(up * step(.22, .14, np.hypot(c.a - x, (c.b + 20) % 2.3 - 1.15)) * (np.abs(c.b) < 6.9), BLACK)
        c.bare = c.all * .8
    v.add(solid([[(.1, y, 15.4), (.1, y, 15.75), (5.25, y, 15.85), (5.25, y, 15.6)] for y in (-7.3, 7.3)], .08), v.burnt(shield), lean); v.hurt_shield = lean

def cab(v, hurt):
    """The cab, its windows open, and him who drives it."""
    lower = v.burnt(weathered(CREAM, SIDE, .6, 23))
    def side(s):
        sheet = weathered(CREAM, SIDE, .6, 23)
        def paint(c):
            sheet(c); out = step(.5, .8, c.LN[:, 1]); d = rounded(c.a, c.c, (2.6, 7.4, 4.9, 9.7), .5); seam(c, out, d, .11, .65); c.lay(out * step(.05, -.05, rounded(c.a, c.c, (3, 4.3, 8.5, 8.9), .1)), BLACK); c.lay(.45 * out * step(-.1, -.4, d), IRON * .9); hurt and s > 0 and shots(c, [(4.2, 5.6, 7.4), (5.9, 5.5, 6.6)], .5)
        return paint
    v.hull([(2.3, 9.4), (8.2, 9.4), (6.9, 13.9), (2.3, 13.9)], 3.6, rgb(30, 26, 22), w=0, fine=.3); v.box((2, 8.8), (-5, 5), (9.3, 9.9), rgb(46, 40, 32), w=0, fine=.3)
    for s, M in ((1, np.eye(4)), (-1, FLIP)):
        v.add(leaf([(1.8, 10.1), (8.9, 10.1), (8.9, 7.6), (7.3, 6.4), (6.2, 4.5), (1.8, 4.5)], DOOR, 0, .9), v.burnt(side(s)), M)
        for o in ([(1.8, 10), (2.9, 10), (2.9, 13.4), (1.8, 13.4)], [(1.8, 13.1), (7.9, 13.1), (7.5, 14.1), (1.8, 14.1)], [(7.5, 10), (8.95, 10), (7.85, 13.3), (6.9, 13.3)]): v.add(leaf(o, DOOR, 0, .4), lower, M)
        v.add(leaf([(5.35, 10), (5.65, 10), (5.4, 13.2), (5.1, 13.2)], DOOR, -.1, .2, w=0), BLACK * 1.4, M)
        if not (hurt and s < 0): v.box((6.3, 6.65), (5.75, 7.15), (10.2, 12.8), lambda c: (c.lay(c.all, IRON * 1.9), c.lay(step(.5, .8, -c.LN[:, 0]) * step(.15, .3, c.edge), rgb(150, 164, 170), .2)), at=[M], w=.05); v.box((6.4, 6.6), (5, 5.9), (11.2, 11.5), IRON * .6, at=[M], w=0)
    for o in ([(-4.9, 13.1), (4.9, 13.1), (4.75, 14.1), (-4.75, 14.1)], [(-5.15, 9.9), (5.15, 9.9), (5.1, 10.6), (-5.1, 10.6)]): v.add(leaf(o, GLASS_, 0, .4, 'x'), lower)
    def pane_(c):
        c.lay(c.all, rgb(54, 62, 60), .15); c.lay(band(-.8, .8, c.b + .7 * (c.c - 12) - 2.2, .3) * .4, rgb(126, 138, 136)); c.lies -= 1; c.bare = c.all
    if hurt: splinters(v, -4.6, 4.6, 10.55, 13.15, GLASS_, 'x', (0, 2), 4, deep=1.1)
    else: v.add(leaf([(-4.7, 10.5), (4.7, 10.5), (4.6, 13.2), (-4.6, 13.2)], GLASS_, -.15, .1, 'x', 0), pane_)
    for y in (-2.1, 2.1): v.tube([(8.95, y - .9, 10.7), (8.35, y + 1, 12.1)], .09, BLACK, 4)
    man(v, put((5.1, 3.75, 12.1), about('z', 20)), rgb(104, 112, 72), rgb(196, 178, 140)); v.round([(-.07, .85), (.07, .85), (.07, .68), (-.07, .68), (-.07, .85)], put((7, 3.5, 11), turned(('y', -28))), BLACK, 10, w=0)
    def top(c): weathered(CREAM * 1.05, SIDE, .9, 27)(c); up = c.LN[:, 2] > .7; [c.lay(up * step(.24, .16, np.hypot(c.a - x, (c.b + 20) % 2.5 - 1.25)) * (np.abs(c.b) < 4.9), BLACK) for x in (6.7,)]; c.bare = c.all * .8
    v.add(solid([[(1.7, y, 14), (1.7, y, 14.45), (7.4, y, 14.3), (8.8, y, 13.65), (8.8, y, 13.4), (7.4, y, 13.95)] for y in (-5.25, 5.25)], .08), v.burnt(top), hinge((2, 5, 14.2), ('x', 3)) if hurt else None)

def nose(v, hurt):
    """The bonnet over a cooler with five broad slats, round mudguards each with a lamp, two upright exhausts, and ahead a plough with two rows of holes."""
    body = lambda x, y, lo, hi, g: [(x, y, lo), (x, y, hi - .9), (x, y - g, hi), (x, g - y, hi), (x, -y, hi - .9), (x, -y, lo)]; skin = weathered(CREAM, SIDE, .8, 33)
    def bonnet(c): skin(c); up = step(.5, .8, c.LN[:, 2]); [c.lay(up * step(.05, -.05, rounded(c.a, c.b, (9.5, 10, y - .45, y + .45), .1)), BLACK) for y in (-3, -1.8, -.6, .6, 1.8, 3)]; seam(c, up, np.abs(c.b) - 3.1 + .16 * (c.a - 10), .1, .5); side = step(.5, .8, np.abs(c.LN[:, 1])); slots(c, side, c.a - 12.6, c.c - 7.9, (1.5, .55), 5)
    v.add(solid([body(8.8, 4.7, 5, 10.35, 1), body(15.6, 3.7, 4.6, 9.65, .8)], .16), v.burnt(bonnet))
    def grille(c): skin(c); ahead = step(.5, .8, c.LN[:, 0]); c.col = c.col * (1 + .4 * ahead)[:, None]; d = rounded(c.b, c.c, (-2.75, 2.75, 5, 9), .2); c.lay(ahead * step(.06, -.06, d), BLACK * .5); c.lay(ahead * step(-.05, -.15, d) * band(.25, .75, (c.c / .82) % 1, .1), CREAM * 1.45)
    v.add(solid([body(15.5, 3.5, 4.3, 9.55, .5), body(16, 3.4, 4.3, 9.45, .5)], .12), v.burnt(grille)); v.box((15.6, 16.5), (-5.6, 5.6), (3.7, 5), weathered(IRON, IRON * .8, .5, 35), w=.15)
    for s, M, tone in ((1, np.eye(4), DUST * .9), (-1, FLIP, GREEN)):
        bent_ = M @ hinge((8, 5, 7.6), ('y', 7), ('x', 9)) if hurt and s < 0 else M; v.add(guard((10.75, 3.7), 4.35, (4, 7.55), 2, 150, .35), v.burnt(weathered(tone, tone * .85, .6, 37 + s)), bent_)
        v.add(solid([[(7.15, y, 5.6), (7.5, y, 6.1), (5.5, y, 4.5), (5.3, y, 4.2)] for y in (4.4, 7.5)], .08), v.burnt(weathered(tone, tone * .85, .6, 41 + s)), M)
        v.hull([(6.5, 5.5), (8, 7.6), (13.6, 7.6), (15, 4)], (3.5, 4.3), BLACK * .7, at=M, fine=.3)
        v.box((13.5, 14.75), (5.3, 6.9), (6.6, 7.95), weathered(CREAM, SIDE, .4, 43), at=[bent_], w=.12); lamp(v, bent_ @ put((14.8, 6.1, 7.25)), (.6, .48), 'dead' if hurt and s < 0 else 'lit', False)
        def pipe(c, s=s): c.lay(c.all, rgb(206, 190, 166), .5); c.lay(.8 * step(.42, .6, cloud(c.P, .6, 45 + s, 2)) * step(3.2, .5, c.a), RUST); c.lay(step(2.6, 3.5, c.a + .5 * cloud(c.P, .8, 46, 2)), BLACK); c.lay(step(.44, .36, np.hypot(c.b, c.c)) * (c.a > 2), BLACK * .3); c.lies -= 1
        v.round([(-.2, .62), (3.5, .62), (3.5, .44), (2.9, .4), (2.9, 0)], M @ put((11.1, 4.85, 8), turned(('y', -90), ('x', -20), ('y', -14)) if hurt and s > 0 else UP), pipe, 10, w=.05)
    def plough(c):
        weathered(rgb(240, 232, 212), rgb(206, 194, 168), .6, 47)(c); ahead = step(.3, .6, np.abs(c.LN[:, 0])); u = np.abs(c.b); c.col = c.col * (1 + .5 * ahead)[:, None]; c.lay(ahead * .7 * step(3, 2, c.c + 1.2 * (cloud(c.P, .5, 48, 2) - .5)), rgb(138, 92, 52))
        for k in range(4):
            for z in (3.25, 4.95): r = np.hypot(u - .95 - 1.6 * k, c.c - z + .05); c.lay(ahead * step(.62, .48, r) * .7, rgb(150, 110, 66)); c.lay(ahead * step(.44, .34, r), BLACK * .3, .95)
    twist = hinge((16.5, 5, 4.5), ('x', -5), ('z', -5)) if hurt else np.eye(4);
    if hurt: [wedge(v, (18.5, 6.75), 20.55, 1.9, 6.15, .85, v.burnt(plough), M @ twist, False) for M in (np.eye(4), FLIP)]          # burnt on one side more than on the other
    else: wedge(v, (18.5, 6.75), 20.55, 1.9, 6.15, .85, plough)
    arm = weathered(IRON * 1.05, IRON * .8, .5, 49)
    for s in (1, -1): v.hull([(15.5, 4.3), (15.5, 5.5), (18.1, 5.1), (18.2, 3.9)], (5, 5.8) if s > 0 else (-5.8, -5), arm, at=twist, w=.1)
    v.box((17, 17.4), (-5.2, 5.2), (4.4, 4.8), arm, at=[twist], w=0)


# ---------------------------------------------------------------- its army's colour
def colours(v, hurt):
    """A strip across the shield over the cab, a field on the bonnet with two barbed claws round a stone that its crew has put there with a stencil, and a tank for fuel on each side."""
    v.on('HOUSECOLOR01'); flat = dull(painted(51, 1.0)); v.add(solid([[(2.15, y, 15.7), (2.15, y, 15.93), (4.5, y, 15.95), (4.5, y, 15.7)] for y in (-6.8, 6.8)], 0), flat, v.hurt_shield)
    talon = [(-.2, -2.25), (-1.25, -1.65), (-2.1, -1.25), (-1.75, -.7), (-2.3, .75), (-1.8, .35), (-1.5, 2.25), (-1.15, .6), (-.8, -.3), (-.2, -.85)]; claw = talon, [(-x, y) for x, y in talon], [(0, 1.1), (.42, .05), (0, -.55), (-.42, .05)]
    def field(c): flat(c); k = np.min([outline(c.b, 12.65 - c.a, P) for P in claw], 0); c.lay((c.LN[:, 2] > .7) * step(.07, -.05, k + .16 * (cloud(c.P, 1.3, 52, 2) - .5)) * .94, BLACK * .8, .9)          # its points towards the windscreen: one reads it from ahead
    line = lambda x: 10.35 - (x - 8.8) * .103 + .14
    v.add(solid([[(x, y * w_, line(x) - d) for y, d in ((1, 0), (-1, 0), (-1, .2), (1, .2))] for x, w_ in ((10.2, 2.6), (15.3, 2.35))], 0), field, hinge((10.3, 0, 10.2), ('y', -3), ('z', 4)) if hurt else None)
    def tank(c): painted(55, 1.15)(c); [seam(c, c.all, c.a - x, .12, .55) for x in (.35, 1.45, 2.5, 3.5, 4.5)]; c.col = c.col * (1 - .35 * step(.5, .8, np.abs(c.LN[:, 0])))[:, None]
    v.round([(0, 0), (0, 1.6), (.12, 1.72), (4.72, 1.72), (4.85, 1.6), (4.85, 0)], put((-3.75, 5.45, 4.05)), tank, 14, w=0, both=True)


# ---------------------------------------------------------------- its load
def light_(v):
    """A red lamp on the fuse, which one sees from afar."""
    v.box((-9, -7), (-1, 1), (12.55, 12.95), lambda c: (c.lay(c.all, rgb(120, 14, 10)), c.lay(step(.9, .2, np.hypot(c.x + 8, c.y)) * (c.LN[:, 2] > .8), V(2.2, .5, .36), .3), np.maximum(c.bare, 1, out=c.bare)), w=.1)
def heaped(c):
    """What lies between the drums and crates, painted: bundles of dynamite and boxes, one over the other at all angles, each with its shadow on those below, so that no floor is seen."""
    g = np.random.default_rng(12); c.lay(c.all, rgb(40, 26, 20), .9)
    for k in range(110):
        x, y, t = -19.2 + 19 * ((k * .618 + .1) % 1), g.uniform(-6, 6), np.radians(g.choice([0, 90, 20, 70, -15, 110]) + g.uniform(-9, 9)); a, b = (c.a - x) * np.cos(t) + (c.b - y) * np.sin(t), (c.b - y) * np.cos(t) - (c.a - x) * np.sin(t); red = k % 3 > 0; half = (1., .3 * g.integers(3, 6)) if red else (g.uniform(.6, 1.1), g.uniform(.5, .9))
        d = np.maximum(np.abs(a) - half[0], np.abs(b) - half[1]); c.col = c.col * (1 - .6 * step(.4, .0, d))[:, None]; on = step(.04, -.04, d)
        if red: q = (b / .6 + half[1] / .6) % 1 * 2 - 1; c.lay(on, RED * 1.7); c.lay(on * step(.2, .12, np.abs(a)), rgb(236, 210, 170)); c.col = c.col * (1 - on * .75 * q ** 2)[:, None]
        else: c.lay(on, WOOD * g.uniform(.85, 1.25)); seam(c, on, (b / .6 % 1 - .5) * .6, .07, .5); c.col = c.col * (1 + on * .25 * (cloud(c.L * V(1, 1, 0), 1, k, 2) - .5))[:, None]
    c.bare = c.all
def loads(v):
    def drum(tone, seed, rust):
        """A drum with an old lid: a ring pressed into it, rust that eats in from its rim, and one bung close to the edge. Two bungs are the eyes of a face."""
        def paint(c):
            weathered(tone, tone * .7, .3, seed)(c); lid_ = step(.5, .8, c.LN[:, 0]); r = np.hypot(c.b, c.c); c.lay(rust * lid_ * step(.42, .6, cloud(c.L * V(0, 1, 1), .55, seed + 1, 3) + .12 * (r - .9)), rgb(122, 66, 36)); c.col = c.col * (1 - .3 * lid_ * step(1.25, 1.42, r))[:, None]
            c.lay(.5 * lid_ * band(.74, .9, r, .06), BLACK); c.lay(.4 * lid_ * band(.92, 1.06, r, .06), PALE); q = np.hypot(c.b - 1.12, c.c); c.lay(lid_ * band(.15, .27, q, .05) * .9, BLACK); c.lay(.5 * lid_ * step(.16, .1, q), IRON); c.bare = c.all * .7
        return paint
    def crate(c): c.lay(c.all, WOOD); t = np.where(np.abs(c.LN[:, 2]) > .6, c.b, c.c); c.col = c.col * (.86 + .24 * cloud(c.L * V(.3, 1.4, 1.4), .8, 63, 2))[:, None]; seam(c, c.all, (t / .85 % 1 - .5) * .85, .07, .55); c.lay(step(.3, .2, c.edge) * .5, rgb(150, 116, 72)); c.bare = c.all * .6
    v.on('BOMBLOAD01', set='t1'); heap = lambda x, y: 10.8 + .75 * (1 - abs(y / 6.3) ** 3) * (1 - abs((x + 9.6) / 9.6) ** 6); v.add(soft([[(x, y, heap(x, y)) for y in np.linspace(-6.25, 6.25, 7)] for x in np.linspace(-19.3, -.3, 9)]), heaped)
    for tone, seed, rust, which in ((rgb(206, 196, 170), 61, .8, ((-17.4, 4.35, 12.1, 20, 3), (-13.8, -4.3, 12.2, 200, -5), (-5.6, -4.7, 11.9, 110, 4))), (rgb(190, 140, 84), 63, .6, ((-13.9, 4.5, 12.3, 250, 0), (-2.3, -4.4, 12.2, 60, 6))), (rgb(160, 164, 140), 65, .85, ((-17.3, -4.4, 12.3, 320, 4), (-2.3, 4.5, 12.2, 150, -6)))):
        v.round([(-2, 1.75), (-.15, 1.75), (0, 1.6), (0, 1.5), (-.15, 1.4), (-.15, 0)], [put((x, y, z), turned(('y', -90), ('z', turn), ('x', tip))) for x, y, z, turn, tip in which], drum(tone, seed, rust), 12, w=0)
    for at, size, turn in (((-12.3, .8, 12.3), (4.7, 3, 2.2), 0), ((-3.7, .6, 11.9), (4.6, 2.9, 1.9), -12), ((-9.7, -3.2, 11.6), (2.2, 3.4, 1.8), 4), ((-8, 3.9, 11.8), (3.2, 2.4, 1.6), 24), ((-16.9, 0, 11.4), (2.2, 2.6, 1.5), -8), ((-10.9, 5.3, 11.5), (1.5, 1.5, 1.6), 9), ((-5.4, 5.5, 11.6), (1.7, 1.3, 1.5), -4), ((-15.4, -5.6, 11.5), (1.2, 1.3, 1.5), 12), ((-6.5, -2, 11.5), (1.6, 1.5, 1.4), 30), ((-10.8, -1.2, 11.5), (1.4, 1, 1.5), 3), ((-15.7, 1.9, 11.7), (1.9, 1.3, 1.5), 82), ((-1.9, 1.9, 11.7), (1.7, 1.2, 1.5), -20), ((-2, -1.6, 11.6), (1.5, 2, 1.4), 8)): x, y, z = size; v.box((-x / 2, x / 2), (-y / 2, y / 2), (-z / 2, z / 2), crate, at=[put(at, about('z', turn))], w=0)
    sticks = [put((0, q * .62, h * .5)) for q, h in ((-1, 0), (1, 0), (-.5, 1), (.5, 1))]; where = [put((x, y, z), turned(('y', p), ('z', t))) for x, y, z, t, p in ((-10.6, 3.5, 11.8, 90, 0), (-7.9, 5.6, 11.6, 0, 0), (-13.1, -1.6, 11.9, 40, 0), (-7.6, 1.8, 12, 62, 8), (-4, -.9, 11.9, 78, 0), (-18.4, 1.9, 11.7, 90, 0), (-10.6, -5.4, 11.6, 8, 0), (-4.9, 3.1, 11.6, 8, 0), (-4.2, -2.4, 11.6, 3, 0), (-15.3, 2.2, 11.6, 90, 0), (-8.9, -5.5, 11.9, 20, 28), (-15.6, -1.6, 11.6, 96, 14))]
    v.round([(-1, 0), (-1, .32), (1, .32), (1, 0)], [W @ S for W in where for S in sticks], lambda c: (c.lay(c.all, RED * 1.4), c.lay(step(.2, .12, np.abs(c.a)), rgb(222, 196, 150)), c.lay(step(.9, .96, np.abs(c.a)), rgb(150, 90, 60))), 5, w=0, fine=.8); light_(v)

    def bottle(c): c.lay(c.all, STEEL_, .35); c.col = c.col * (.84 + .3 * cloud(c.P * V(.4, 1, 1), .5, 66, 3))[:, None]; c.lay(.5 * step(.56, .7, cloud(c.P, .6, 67, 2)), RUST); [c.lay(band(x - .1, x + .1, c.a, .04) * .6, BLACK) for x in (.9, 3.5, 5.7, 8.2)]; c.lay(band(4.35, 4.85, c.a, .06) * .8, BLACK)
    flask = lambda long: [(0, 0), (.1, .85), (.35, 1.12), (long - .6, 1.12), (long - .15, .7), (long, 0)]; across = (-4.9, -2.45, 0, 2.45, 4.9)
    v.on('BOMBLOAD03', set='t3'); dark = lambda c: c.lay(c.all, rgb(50, 42, 34)); v.box((-19.2, 0), (-6.2, 6.2), (9.4, FLOOR), dark, w=0, fine=.3); v.round(flask(9.3), [put((x, y, 11.3)) for x in (-19.2, -9.7) for y in across], bottle, 8, w=0)
    beam = lambda c: (c.lay(c.all, rgb(214, 200, 176)), c.lay(.6 * step(.5, .65, cloud(c.P * V(1, .4, 1), .6, 68, 2)), rgb(150, 116, 78)), [c.lay(step(.2, .12, np.hypot(c.a, np.abs(c.b) - y)) * (c.LN[:, 2] > .8), BLACK) for y in (1.5, 4.5)])
    for x in (-15, -4.6): v.box((-.55, .55), (-6.2, 6.2), (-.2, .3), beam, at=[put((x, 0, 12.4))], w=0)
    def device(c): r = np.hypot(c.b, c.c); c.lay(c.all, rgb(236, 226, 196)); seam(c, c.LN[:, 0] > .8, r - 1.15, .12, .7); c.lay((c.LN[:, 0] > .8) * step(.75, .65, r), DUST); [c.lay(step(.2, .12, np.hypot(c.b - 1.5 * np.cos(q), c.c - 1.5 * np.sin(q))) * (c.LN[:, 0] > .8), BLACK) for q in np.arange(6) * np.pi / 3]
    v.round([(-.8, 1.9), (.35, 1.9), (.5, 1.75), (.5, 0)], put((-10.9, 0, 12.3), UP), device, 14, w=0); light_(v)
    for y0, s in ((1.6, 1), (-1.6, -1)):
        for x, far in ((-12.4, 2.6), (-10.9, 3.2), (-9.3, 2.4)): v.tube([(x, y0, 12.55), (x + .5 * s, y0 + s * far * .5, 12.75), (x - .5, y0 + s * far, 12.5), (x - .3, y0 + s * (far + .7), 12.2)], .13, rgb(244, 242, 232), 4, fine=.4)

    # Poison: a tarpaulin with a sign on it, and its glow below the edge
    v.on('BOMBLOAD02', set='t2'); glow = V(.45, 1.5, .2); v.box((-19.2, 0), (-6.3, 6.3), (9.4, 10.6), lambda c: (c.lay(c.all, rgb(30, 40, 20)), c.lay(c.LN[:, 2] * step(.35, .6, cloud(c.P, .5, 71, 2)), glow), np.maximum(c.bare, 1, out=c.bare)), w=0, fine=.4)
    g = np.random.default_rng(4); X, Y_ = np.linspace(-18.6, -.8, 12), np.linspace(-5.9, 5.9, 9); hump = lambda x, y: 10.7 + 1.75 * (1 - abs(y / 5.9) ** 3.5) * (1 - abs((x + 9.7) / 8.9) ** 5) + .22 * np.cos(x * .9 + 1) * np.cos(y * .8); net = [[(x, y + (.45 * np.sin(x * 1.7) if abs(y) > 5.8 else 0), hump(x, y) + g.uniform(-.1, .1)) for y in Y_] for x in X]
    def tarp_(c):
        """Faded green canvas with folds, and round the lamp the sign for poison, put on with a broad brush: three horned crescents on a thin ring, which is the same from wherever one looks."""
        c.lay(c.all, rgb(222, 232, 162)); c.col = c.col * (.76 + .5 * cloud(c.P * V(.7, .7, 1), .55, 72, 3))[:, None]; c.lay(.35 * step(.5, .66, cloud(c.P, .4, 73, 2)), rgb(150, 156, 92)); x, y = c.a + 8, c.b; r = np.hypot(x, y); c.lay(.6 * step(5.6, 2, r), rgb(246, 246, 196))
        horn = lambda t, far: np.hypot(x - far * np.cos(t), y - far * np.sin(t)); moons = np.min([np.maximum(horn(t, 2.5) - 2.5, 1.85 - horn(t, 3.3)) for t in np.radians((90, 210, 330))], 0); wander = .3 * (cloud(c.P, .9, 74, 2) - .5)
        c.lay(step(.1, -.08, np.abs(r - 3.2) - .2 + wander) * .85, rgb(96, 52, 34), .9); c.lay(step(.1, -.1, np.maximum(moons, 1.5 - r) + wander) * .94, rgb(40, 24, 20), .9); c.bare = c.all          # one thin ring, whole, and the crescents lie on it: cut into pieces it has eyes
        c.lay(step(.5, .1, np.minimum(5.9 - np.abs(c.b), 8.9 - np.abs(c.a + 9.7)) - .2 * np.sin(c.a * 3)) * .6, glow * .7)
    v.add(soft(net), tarp_); light_(v)

    # Both: a mine as large as the bed is wide, and bottles before and behind it
    v.on('BOMBLOAD04', set='t4'); v.box((-19.2, 0), (-6.2, 6.2), (9.4, FLOOR), dark, w=0, fine=.3); v.round(flask(3.7), [put((x, y, 11.3)) for x in (-19.2, -4.1) for y in across], bottle, 8, w=0); [v.box((-.5, .5), (-6.2, 6.2), (-.2, .3), beam, at=[put((x, 0, 12.35))], w=0) for x in (-15.9, -4)]
    def shell(c): weathered(MINE, MINE * .75, .5, 76)(c); side = 1 - step(.5, .8, c.LN[:, 2]); t = np.where(np.abs(c.LN[:, 0]) > .5, c.b, c.a); c.lay(side * step(.34, .24, np.abs((t + .35 * c.c) / 1.6 % 1 - .5)) * band(-.1, 1.1, c.c - 11.9, .2), BLACK)
    v.stack([(-5.2, 5.5), (-15.1, 5.5), (-15.1, -5.5), (-5.2, -5.5)], [(9.8, 0), (13.45, .35)], shell, w=.18)
    def cover(c): r = np.hypot(c.b, c.c); weathered(MINE * 1.1, MINE * .7, .7, 77)(c); up = c.LN[:, 0] > .8; [seam(c, up, r - q, .12, .6) for q in (3.1, 4.1)]; seam(c, up, c.b, .12, .6); [c.lay(up * step(.28, .2, np.hypot(c.b - 3.6 * np.cos(q), c.c - 3.6 * np.sin(q))), BLACK) for q in (np.arange(8) + .5) * np.pi / 4]; c.bare = c.all * .8
    v.round([(-.1, 4.5), (.28, 4.5), (.28, 0)], put((-10.15, 0, 13.45), UP), cover, 20, w=0); v.box((-13, -11.4), (-.8, .8), (13.6, 13.85), BLACK * .6, w=0); v.box((-9, -7), (-1, 1), (13.65, 14), lambda c: (c.lay(c.all, rgb(120, 14, 10)), c.lay(step(.9, .2, np.hypot(c.x + 8, c.y)) * (c.LN[:, 2] > .8), V(2.2, .5, .36), .3), np.maximum(c.bare, 1, out=c.bare)), w=.1)

def various(hurt=False): from vehicles import finds, gla_mended, ideas_gla2; v = make(hurt); gla_mended.bombtruck(v); ideas_gla2.bombtruck(v, hurt); return finds.dealt(v)
