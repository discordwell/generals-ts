# What works on farms, on building sites and on quays: tractor, digger, combine harvester, two fork-lifts, a crane with its bucket, a cart with a horse, an ox with a plough, a rickshaw.
from things.farm_beasts import *

BLUE, CREAM, ROOF = rgb(78, 128, 176), rgb(200, 192, 170), rgb(74, 66, 60)
YELLOW, TEAL, TOP = rgb(178, 132, 36), rgb(74, 102, 101), rgb(172, 172, 160)
TWO = [np.eye(4), FLIP]                  # the same on both sides of what may lean


def tractor(hurt=False):
    """A small old tractor: a long blue bonnet, a dark cab of glass under a dark lid with a pale hatch, two large wheels behind and two small ones ahead, which the game turns. Hit, its bonnet stands open over a burnt engine, the cab leans without its panes, and the left mudguard has come off ahead and sticks up over its wheel."""
    v = machine(bright=1.25 + .11 * hurt); v.on('DEFAULT01'); fire = burning([(1.9, -1.5, 7.6, 2.5), (-2.6, -2.4, 7.6, 1.9), (-6.4, 2.7, 12.1, 2.1)], ragged=1.3) if hurt else lambda paint: paint; blue, dark = fire(old(BLUE, seed=1)), fire(steel(rgb(62, 62, 60), .3, 4)); hood = cabin = None
    if hurt: hood = put((-1.2, 0, 7.6)) @ put(turn=turned(('y', -8), ('x', 4))) @ put((1.2, 0, -7.7)); cabin = put((-4.5, 0, 5.1)) @ put(turn=turned(('x', -5), ('y', 2))) @ np.diag([1, 1, .96, 1]) @ put((4.5, 0, -5.5))
    # What carries all: the engine, the gearbox, both axles
    v.hull([(-8.6, 2.9), (-7.6, 2), (8, 2), (8.9, 2.9), (8.9, 4.4), (-8.6, 4.8)], 1.25, dark); v.add(lathe([(0, .62), (6.4, .62)], 8), dark, put((-5.4, -3.2, 3.7), LEFT)); v.box((7, 8), (-2.5, 2.5), (1.6, 2.3), dark)
    v.box((1.5, 6.5), (-1.62, 1.62), (3.4, 4.9), lambda c: (dark(c), c.lay(.6 * band(.25, .75, c.x / 1.1 % 1, .1) * (np.abs(c.N[:, 1]) > .8), INSIDE)))
    # The bonnet: its edges slope above, slits at its sides, a cream line from nose to cab, and a dark face with two lamps
    low = 5.2 if hurt else 4.5; half = lambda x: 2.3 - .055 * (x + 1); roof = lambda x: 7.75 - .085 * (x + 1); sec = lambda x, k=0.: [(x, half(x) - k, low), (x, half(x) - k, roof(x) - .75 - k), (x, half(x) * .62, roof(x) - k), (x, -half(x) * .62, roof(x) - k), (x, -half(x) + k, roof(x) - .75 - k), (x, -half(x) + k, low)]
    def face(c, on): c.lay(on * (np.abs(c.y) < 1.45) * band(4.7, 6.5, c.z, .05), INSIDE); c.lay(on * (np.abs(c.y) < 1.35) * band(4.8, 6.4, c.z, .05) * band(.35, .8, c.z / .42 % 1, .12), IRON * 1.2)
    def bonnet(c):
        x, y, z = c.L.T; blue(c); wall = np.abs(c.LN[:, 1]) > .7; line = z - (roof(x) - 1.55); c.lay(wall * band(-.22, .22, line, .05) * (.35 if hurt else 1), CREAM); c.lay(wall * band(4.6, 7.4, x, .05) * band(-1.55, -.5, line, .05) * band(.2, .75, x / .62 % 1, .12), INSIDE); seam(c, x - 3.6, np.where(c.LN[:, 2] > .9, y, 9)); face(c, c.LN[:, 0] > .8) if not hurt else None
        on = c.LN[:, 2] > .6; c.lay(on * band(4.3, 6.2, x, .06) * step(.95, .85, np.abs(y)), INSIDE * 1.3); c.lay(on * band(4.5, 6., x, .06) * step(.78, .7, np.abs(y)) * band(.3, .8, x / .36 % 1, .15), IRON)
    if hurt:
        v.hull([(.5, 4.5), (8.1, 4.5), (8.1, 5.7), (6.4, 6.2), (.5, 6.9)], 1.45, lambda c: (c.lay(c.all, IRON * .75), seam(c, *(c.x - x for x in (2.2, 3.9, 5.6)), w=.22), c.lay(.7 * step(.5, .6, cloud(c.P, .5, 2, 2)), BROWN), c.lay(.6 * step(.5, .6, cloud(c.P, .4, 7, 2)), SOOT)))
        v.hull([(8, 4.3), (9, 4.3), (9, 6.5), (8, 6.3)], 1.8, lambda c: (blue(c), face(c, c.N[:, 0] > .8)))
    v.on('DEFAULT01', lean=hood); v.add(solid([sec(-1.2), sec(8.5), sec(9., .28)], .14), bonnet); v.on('DEFAULT01')
    lamp = lambda c: (c.lay(c.all, IRON * .8), c.lay(step(.3, .25, np.hypot(c.b, c.c)) * (c.LN[:, 0] > .8), INSIDE if hurt else rgb(232, 226, 200)))
    for y in (1.15, -1.15): v.round([(-.4, .28), (.05, .36), (.12, .3), (.12, 0)], put((9.02, y, 6.05)), lamp, 8, .04)
    v.box((8.6, 9.35), (-1.3, 1.3), (2.9, 4.3), lambda c: (dark(c), seam(c, c.y - .65, c.y, c.y + .65)))
    if hurt: v.on('DEFAULT01', lean=put((3.4, -2.4, 5.2)) @ put(turn=turned(('x', 24), ('y', 12))) @ put((-3.4, 2.4, -5.2)))
    v.tube([(3.4, -2.2, 5.2), (3.4, -2.65, 5.5), (3.4, -2.65, 10.3), (3.1, -2.65, 10.8)], [.2, .24, .24, .2], lambda c: (c.lay(c.all, IRON * .8), c.lay(.5 * step(.5, .65, cloud(c.P, .6, 3, 2)), BROWN)), 6); v.round([(6.2, .3), (6.4, .42), (8.6, .42), (8.8, .3)], put((3.4, -2.65, 0), UP), steel(IRON * .9, .6, 8), 8, .08)
    # The cab: glass between dark posts on a blue foot, a seat and a wheel in it, a brown-grey lid, rubbed along its edges, with a pale hatch
    lid = fire(old(ROOF, rgb(128, 118, 106), seed=12, rust=.3, fade=.16, rub=.8))
    v.on('DEFAULT01', lean=cabin); sill, eave = [(-.35, 2.35), (-8.3, 2.35), (-8.3, -2.35), (-.35, -2.35)], 12.15
    def cab(c):
        x, y, z = c.L.T; blue(c); q = (c.col.copy(), c.rough.copy()); lid(c); c.col = np.where((z > 7.25)[:, None], c.col, q[0]); front, side = np.abs(c.LN[:, 0]) > .7, np.abs(c.LN[:, 1]) > .7; ahead = c.LN[:, 0] > 0; lean = (z - 7) * .22
        who = side * sitter(x + 5.9, z, 7, 9.3, .7) + front * sitter(y, z, 7, 9.3, 1.1)
        for lo, hi in ((-4.35, -.75), (-7.75, -4.75)): pane(c, np.where(side, x + lean * (.9 if lo > -5 else 0), 99), z, (lo, hi, 7.3 if lo < -5 else 6.3, 11.75), who=who, broken=hurt)
        pane(c, np.where(front, y, 99), z, (-1.95, 1.95, np.where(ahead, 8, 7.4), 11.75), who=who) if not hurt else pane(c, np.where(front, y, 99), z, (-1.95, 1.95, 7.9, 11.75), broken=True)
        seam(c, np.where(side, x + lean + 4.55, 9)); c.lay(side * step(.2, .14, np.hypot(x + 4, (z - 6.9) * 1.5)), INSIDE)
    v.add(solid([[(x, y, 5.5) for x, y in sill], [(x, y, 7) for x, y in ((-.15, 2.5), (-8.6, 2.5), (-8.6, -2.5), (-.15, -2.5))], [(x, y, eave) for x, y in ((-1.3, 2.2), (-7.9, 2.2), (-7.9, -2.2), (-1.3, -2.2))]], .12), cab)
    v.stack([(-.7, 1.7), (-1.3, 2.5), (-8, 2.5), (-8.5, 2), (-8.5, -2), (-8, -2.5), (-1.3, -2.5), (-.7, -1.7)], [(eave - .1, 0), (12.55, 0), (12.95, .7)], lid, .1); v.box((-4.9, -3.1), (-.9, .9), (12.8, 13.08), fire(old(rgb(206, 200, 184), seed=5, rust=.15)), w=.08, top=.1, turn=turned(('z', 24)) if hurt else None); v.on('DEFAULT01')
    # Mudguards over the inner half of the large wheels, steps, and behind the arms that carry a plough
    arc = [(a, 4.35) for a in (150, 125, 98, 70, 45, 25)]; out = [(-5.4 + r * np.cos(np.radians(a)), 3.7 + r * np.sin(np.radians(a))) for a, r in arc]; inn = [(-5.4 + (r - .35) * np.cos(np.radians(a)), 3.7 + (r - .35) * np.sin(np.radians(a))) for a, r in arc[::-1]]; guard = fire(old(BLUE * .96, seed=21))
    for s in (1, -1): short = slice(None) if s < 0 or not hurt else slice(0, 5); v.hull(out[short] + inn[::-1][short][::-1], (2.3, 4.3), guard, .08, at=(np.eye(4) if s > 0 else FLIP) @ (put((-8.3, 2.75, 6.2)) @ put(turn=turned(('x', 28), ('y', -14), ('z', 16))) @ put((8.3, -2.3, -6.2)) if hurt and s > 0 else np.eye(4)))
    v.box((-1.6, -.2), (1.9, 3.2), (3.4, 3.6), dark, both=True, w=.05); v.box((-1.4, -.4), (1.9, 3.1), (4.8, 5), dark, both=True, w=.05)
    rods(v, [((-8, 1.5, 3), (-9.5, 1.7, 2.6)), ((-8, -1.5, 3), (-9.5, -1.7, 2.6)), ((-8.3, 0, 5), (-9.5, 0, 4.2)), ((-9.1, 1.6, 2.7), (-8.5, 1.5, 5.2)), ((-9.1, -1.6, 2.7), (-8.5, -1.5, 5.2))], .17, IRON)
    rim = old(CREAM * (.6 if hurt else 1), seed=31, rust=.5); tyre(v, [(-5.4, 4.85, 3.72), (-5.4, -4.85, 3.72)], 3.72, 3.9, rim, 13, .58, ['TIRE03', 'TIRE04'], .2); tyre(v, [(7.5, 3.4, 1.92), (7.5, -3.4, 1.92)], 1.9, 2, rim, 10, .58, ['TIRE01', 'TIRE02'], .2)
    return wheels_free(v)

def digger(state=0):
    """A yellow digger of the building sites: a wide shovel ahead on two arms, a cab of glass on legs of black, and behind it the long arm with its small bucket, folded up high. state 1: hit, 2: a wreck that has come apart. Its bonnet has broken off behind the grille and sagged to one side, the cab is crushed on the left, the shovel lies askew by itself, one of its arms sticks up beside it, and the long arm has fallen aside."""
    hurt = state > 0; dead = state == 2; v = machine(bright=1.02 if not dead else .96, snow=1 if not dead else .15); part = 'DEFAULT' if not hurt else 'CHASSIS'; fire = {0: lambda paint: paint, 1: burning([(4.5, 1, 11, 5), (-6, -3, 17, 4), (-9, 2, 7, 3.5)]), 2: burning([(1.5, 1, 7, 5.5), (-5, 1, 8, 7.5), (-14, -2, 9, 4), (15, 3, 1, 4), (8, 1.6, 4, 3.4)], 3, .95, 1.1)}[state]
    small = put((1.2, 0, 0)) @ np.diag([.83, .83, .83, 1]) if state == 1 else put((.5, 0, -1.7)) @ put(turn=turned(('y', 3), ('x', -5))) @ np.diag([.875, .86, .69, 1]) if dead else np.eye(4); on = lambda lean=np.eye(4): v.on(part, lean=small @ lean); on(); yellow, dark, glass = fire(old(YELLOW, rgb(206, 168, 78), seed=41) if not dead else old(rgb(128, 96, 30), rgb(146, 116, 60), .75, seed=41, dirt=.7)), fire(steel(rgb(58, 57, 54), .35, 42)), state == 0
    hip, knee, tip = (V(-10.9, 0, 6.3), V(-14.4, 0, 20.5), V(-16.9, 0, 12.9)) if not dead else (V(-10.6, 0, 5.6), V(-18.2, -2.2, 13.4), V(-19, -6.6, 5.4))
    # The body: a tub, the bonnet falling to the front with its dark face, wings beside the cab
    v.hull([(-10.8, 4.6), (-9.6, 2.9), (8.6, 2.9), (9.3, 4), (9.3, 5.4), (-10.8, 5.8)], 2.4, dark); roof = lambda x: 11.55 - .175 * x
    sec = lambda x, k=0.: [(x, 3.25 - k, 4.9), (x, 3.35 - k, roof(x) - 1 - k), (x, 2.5 - k, roof(x) - k), (x, -2.5 + k, roof(x) - k), (x, -3.35 + k, roof(x) - 1 - k), (x, -3.25 + k, 4.9)]
    def bonnet(c):
        yellow(c); up, wall, nose = c.LN[:, 2] > .8, np.abs(c.LN[:, 1]) > .7, c.LN[:, 0] > .8; c.lay(wall * band(3.2, 7.6, c.a, .06) * band(6.4, 8.3, c.c, .06) * band(.28, .78, c.a / .8 % 1, .1), INSIDE); d = np.maximum(np.abs(c.b) - 2.3, np.abs(c.c - 7.3) - 1.75); c.lay(nose * step(.06, -.06, d), INSIDE); c.lay(nose * step(-.15, -.25, d) * band(.3, .8, c.c / .62 % 1, .1), IRON * 1.3)
        q = np.maximum(np.abs(c.b) - 1.75, np.abs(c.a - 4.8) - 3.4); c.col = c.col * (1 - .4 * up * np.exp(-((q + .1) / .13) ** 2) + .1 * up * step(0, -.3, q))[:, None]; seam(c, np.where(up, c.a - .9, 9))
    if dead: v.hull([(-.6, 5), (8.4, 5), (8.2, 7.2), (-.6, 9.4)], 2.1, lambda c: (dark(c), seam(c, *(c.a - x for x in (1.2, 3, 4.8, 6.6)), w=.25), c.lay(.6 * c.all, SOOT))); on(put((.6, -.5, 6.2)) @ put(turn=turned(('x', 13), ('y', 11), ('z', -12))) @ put((0, 0, -7)))
    v.add(solid([sec(-.4), sec(8.9), sec(9.4, .25)], .16), bonnet)
    lamp = lambda c: (c.lay(c.all, IRON), c.lay(step(.44, .38, np.hypot(c.b, c.c)) * (c.LN[:, 0] > .8), rgb(232, 224, 190) if state == 0 else INSIDE)); v.round([(-.3, .45), (.1, .5), (.18, .42), (.18, 0)], put((9.35, 2.6, 9.4)), lamp, 8, .04, both=True)
    v.round([(0, .3), (2.6, .3), (2.7, .2)], put((2.6, -1.9, 10.6), UP), steel(IRON * .8, .7, 3), 8, .05)
    if dead: on()
    flank = fire(old(rgb(74, 88, 90), rgb(128, 142, 142), seed=46, rust=.5))
    def wing(c): flank(c); seam(c, np.where(np.abs(c.LN[:, 1]) > .7, c.a + 5.2, 9)); c.lay((np.abs(c.LN[:, 1]) > .8) * step(5.35, 5.2, np.hypot(c.a + 6.1, c.c - 4.8)), INSIDE)
    v.hull([(-10.7, 5.2), (.2, 5.2), (.2, 9.2), (-1.4, 11.3), (-10.3, 11.3), (-10.8, 9.6)], 5.1, wing, .2)
    # The cab: black posts and panes, and over it a yellow lid with lamps
    top = lambda x, y: 16.9 if not dead else 13.3 - .33 * y + .1 * (x + 5)          # crushed on its left
    if hurt and not dead: on(put((-5, 0, 11)) @ put(turn=turned(('x', 4))) @ put((5, 0, -11.2)))
    def cab(c):
        x, y, z = c.L.T; z = 11 + 5.9 * (z - 11) / (top(x, y) - 11); c.lay(c.all, rgb(48, 48, 46)); dark(c) if hurt else None; c.lay(.7 * dead * c.all, SOOT); side, front = np.abs(c.LN[:, 1]) > .7, np.abs(c.LN[:, 0]) > .7; lean = (z - 11) * .12; who = side * sitter(x + 6.9, z, 11, 14.1, .8) + front * sitter(y, z, 11, 14.1, 1.25)
        for lo, hi in ((-4.9, -.7), (-9.6, -5.5)): pane(c, np.where(side, x + lean * np.sign(x + 5.2), 99), z, (lo, hi, 11.5, 16.5), deep=rgb(74, 96, 104), who=who, broken=hurt)
        pane(c, np.where(front, y, 99), z, (-3.5, 3.5, 11.5, 16.5), deep=rgb(74, 96, 104), who=who, broken=hurt)
    v.add(solid([ring4((-10, -.3), 4.5, 11), [(x, y, top(x, y)) for x, y, _ in ring4((-9.5, -1), 3.95, 16.9)]], .15), cab, fine=1.1)
    if dead: on(put((-5.2, .2, 13.4)) @ put(turn=turned(('x', -19), ('y', -6), ('z', 7))) @ put((5, 0, -16.9)))
    lid = [(-.6, 3.1), (-1.5, 4.15), (-9, 4.15), (-9.7, 3.5), (-9.7, -3.5), (-9, -4.15), (-1.5, -4.15), (-.6, -3.1)]; v.stack(lid, [(16.7, .1), (17.05, 0), (17.35, .1), (17.55, .9)], yellow, .1)
    if state < 2: v.box((-.25, .25), (-.35, .35), (-.25, .3), lambda c: (c.lay(c.all, INSIDE), c.lay((np.abs(c.LN[:, 0]) > .8) * step(.3, .25, np.maximum(np.abs(c.b), np.abs(c.c))), rgb(226, 220, 196) if state == 0 else IRON)), at=[put((x, y, 16.75)) for x in (-.55, -9.75) for y in (2.9, -2.9)], w=.05)
    # The shovel ahead: two arms with a knee, cylinders under them, and the trough with its teeth
    drop = {0: np.eye(4), 1: put((11, 6.2, .4)) @ put(turn=turned(('x', -7))) @ put((-11, -6.2, -.3)), 2: put((13.5, .4, 4.9)) @ put(turn=turned(('y', 3), ('x', -8), ('z', 24))) @ np.diag([1, 1, 1.1, 1]) @ put((-12.4, 0, -1))}[state]; on()
    arm = [(-.6, 10.2), (.2, 11.1), (7.6, 9.7), (11.2, 4.6), (10.6, 3.9), (7.1, 8.5), (-.6, 9.7)]
    v.hull(arm, (3.55, 4.35), yellow, .12, at=TWO if not dead else [put((-.6, 3.95, 9.7)) @ put(turn=turned(('y', 7), ('z', 3))) @ put((.6, -3.95, -9.7)), put((11.4, -6.6, 3)) @ put(turn=turned(('y', -142), ('x', 12), ('z', 24))) @ put((.6, -4, -10))]); rods(v, [] if dead else [((1, 3.95, 7.6), (6, 3.95, 8.3)), ((6.6, 3.2, 8.6), (11.2, 3.2, 6))], .3, dark, 5, both=True); rods(v, [] if dead else [((6, 3.95, 8.3), (8.6, 3.95, 7.2))], .17, PALE_IRON if not hurt else IRON, both=True)
    on(drop); outer = [(10.5, 1.3), (11.6, .35), (17.5, .3), (17.5, .62), (12, .95), (11.2, 2), (12.9, 5.3), (12.5, 5.6)]; scoop = fire(steel(rgb(84, 66, 44) * (.62 if dead else 1), .7, 44))
    def trough(c): scoop(c); c.lay(step(16.2, 17.2, c.a) * (.2 if dead else .6), PALE_IRON * .8); c.lay(.5 * step(.6, .9, c.LN[:, 2]) * step(.45, .6, cloud(c.P, .35, 8, 2)), EARTH * .6); seam(c, *(np.where(c.LN[:, 0] < -.3, c.b - y, 9) for y in (-3, 0, 3)), w=.14, k=.4)
    v.hull(outer, 6.2, trough, .07); cheek = [(10.5, 1.3), (11.6, .35), (16.9, .3), (16.6, .9), (12.9, 5.3), (12.5, 5.6)]; v.hull(cheek, (6.1, 6.45), lambda c: (scoop(c), c.lay(.6 * np.exp(-(c.edge / .25) ** 2), YELLOW * (.5 if dead else .8))), .08, at=TWO)
    v.box((17.1, 17.75), (-.35, .35), (.22, .55), lambda c: (c.lay(c.all, IRON * .8), c.lay(step(17.3, 17.6, c.a), PALE_IRON)), at=[put((0, y, 0)) for y in (-5.4, -3.2, -1.1, 1.1, 3.2, 5.4)], w=.06)
    # The long arm behind: a post that swings, a boom that stands up, the second one that hangs from its top, and a bucket. Cylinders lie along both
    swung = put(hip) @ put(turn=turned(('x', 9), ('y', 4))) @ put(-hip) if state == 1 else np.eye(4); on(swung)
    v.hull([(-11.6, 3.6), (-9.9, 3.6), (-9.9, 8.6), (-11.6, 7.4)], 1.5, dark)
    def beam(a, b, h0, h1, wide): M = along(a, b); long = np.linalg.norm(V(*b) - V(*a)); s = lambda x, h, w: [(x, w, h), (x, -w, h), (x, -w, -h), (x, w, -h)]; v.add(solid([s(-.5, h0 * .7, wide), s(long * .45, h1, wide), s(long + .5, h0 * .6, wide)], .14), yellow, M)
    beam(hip, knee, .9, 1.4, 1.15); beam(knee + V(.5, 0, .2), tip, .8, 1, .85); v.add(lathe([(0, .6), (2.7, .6)], 8), dark, put(knee + V(0, -1.35, -.1), LEFT))
    if not dead: rods(v, [((-11.9, 0, 9), (-14.4, 0, 15.4))], .34, dark, 6); rods(v, [((-13.9, 0, 14.4), (-15.6, 0, 19.6))], .2, PALE_IRON, 5); rods(v, [((-15.9, 0, 19.3), (-17, 0, 15.5))], .3, dark, 5)
    if not dead: v.tube([(-10.3, 1.05, 8.5), (-12.6, 1.15, 14), (-13.6, 1.1, 18.5), (-15, .85, 18.6), (-15.9, .8, 15.5)], .13, INSIDE, 4)
    if dead: on(put(tip) @ put(turn=turned(('y', -24), ('x', -16), ('z', 38))) @ put((16.9, 0, -12.9)))
    claw = [(-17.4, 13.3), (-17.6, 11.2), (-16.6, 9.75), (-14.6, 9.7), (-13.1, 12.4), (-13.5, 12.6), (-14.9, 10.5), (-16.3, 10.5), (-17, 11.5), (-16.8, 13.3)]; v.hull(claw, 3.1, lambda c: (scoop(c), c.lay(.5 * np.exp(-(c.edge / .2) ** 2), PALE_IRON)), .06)
    v.hull([(-17.4, 13.3), (-17.6, 11.2), (-16.6, 9.75), (-14.6, 9.7), (-13.1, 12.4), (-15.5, 13.2)], (3, 3.3), lambda c: (scoop(c), c.lay(.6 * np.exp(-(c.edge / .25) ** 2), YELLOW * (.5 if dead else .8))), .07, at=TWO); v.box((-13.5, -12.9), (-.3, .3), (12.2, 12.6), PALE_IRON * (.5 if dead else 1), at=[put((0, y, 0)) for y in (-2.5, -.85, .85, 2.5)], w=.05)
    # Feet that it stands on while it digs, folded up, and the wheels, which the game turns
    on(); v.hull([(-11, 4), (-10.2, 4), (-10.2, 8.4), (-11, 8.4)], (2.7, 3.6), yellow, .1, both=True)
    v.add(lathe([(0, .6), (11, .6)], 8), dark, put((-6.1, -5.5, 4.8), LEFT)); v.add(lathe([(0, .5), (7, .5)], 8), dark, put((5.4, -3.5, 2.8), LEFT))
    hubs = fire(old(YELLOW * .92, seed=45, rust=.6)) if not dead else old(rgb(100, 76, 32), rust=.9, dirt=.9, rub=.2, seed=45)
    if state < 2: [tyre(v, [(-6.1, y, r + .02)], r, 3.1, hubs, 13, .55, [name], .2, pale=.78) for y, r, name in ((6.9, 4.78, 'TIRE03' if hurt else 'TIRE02'), (-6.9, 4.08 if hurt else 4.78, 'TIRE04' if hurt else 'TIRE03'))]; tyre(v, [(5.4, 4.36, 2.75), (5.4, -4.36, 2.75)], 2.72, 1.9, hubs, 11, .58, ['TIRE01', 'TIRE02' if hurt else 'TIRE04'], .2, pale=.78)
    else:
        on(); [v.add(lathe([(-1.2, r), (1.1, r), (1.2, r * .86), (.5, r * .8), (.5, r * .4), (1, r * .34), (1, 0)], 12, .06), hubs, [put((x, y, z), LEFT), FLIP @ put((x, y, z), LEFT)]) for x, y, z, r in ((-6.1, 6.4, 4.8, 2.7), (5.4, 4.2, 3.2, 1.7))]
    return wheels_free(v)

def combine():
    """A combine harvester: a broad reel over its table ahead, a cab of glass over that, a long box with a tank for the grain, behind that the rounded grey hood of its engine, and the pipe that lets it out, laid back along its left side."""
    v = machine(); v.on('CHASSIS'); skin, dark, tin = old(TEAL, rgb(112, 138, 134), seed=61, rust=.26), steel(rgb(60, 60, 57), .35, 62), old(TOP * .74, seed=63, rust=.2, fade=.06)
    def body(c):
        skin(c); wall = np.abs(c.N[:, 1]) > .8; c.lay(wall * band(-.3, .3, c.z - 8.3, .08) * .7, CREAM * .6); seam(c, *(np.where(wall & (c.z < 7.9), c.x - x, 9) for x in (-7.6, -3.4, 1.2)), np.where(wall, c.z - 7.8, 9)); q = np.maximum(np.abs(c.x + 5.5) - 1.5, np.abs(c.z - 5.6) - 1.3); c.lay(wall * step(.05, -.05, q), INSIDE); c.lay(wall * step(-.1, -.2, q) * band(.25, .8, c.z / .52 % 1, .1), IRON * 1.2)
        # its back: the dark mouth out of which the straw falls, under a pale lip, and two red lamps
        back = c.N[:, 0] < -.8; q = np.maximum(np.abs(c.y) - 2.7, np.abs(c.z - 4.1) - 1.3); c.lay(back * step(.05, -.05, q), rgb(24, 23, 21)); c.lay(back * step(-.1, -.3, q) * step(4, 2.9, c.z + 1.2 * (cloud(c.P, 1.1, 69, 2) - .5)), rgb(150, 124, 74)); c.lay(back * (np.abs(c.y) < 3) * band(5.42, 5.8, c.z, .04), TOP * .8); k = np.hypot(np.abs(c.y) - 3.25, c.z - 7.1); c.lay(back * step(.52, .46, k), TOP * .9); c.lay(back * step(.4, .34, k), rgb(164, 40, 32))
    v.hull([(-11.5, 6.4), (-11.5, 2.6), (-10.6, 1.4), (-1.5, 1.4), (5.6, 5.4), (5.6, 9.9), (-2, 9.9), (-10.2, 9.8), (-11.2, 9)], 3.95, body, .2)
    # Behind the tank the engine lies under a rounded hood of grey tin that falls off to the back, with slits at its sides and the exhaust; the tank in the middle is heaped with corn
    turn = np.radians(np.linspace(0, 180, 11)); arch = lambda x, k, high: [(x, 3.3 * k * np.sign(np.cos(t)) * abs(np.cos(t)) ** .55, 9.55 + high * np.sin(t) ** .7) for t in turn]
    def hood(c): tin(c); side = np.abs(c.N[:, 1]) > .55; seam(c, c.x + 4.9, c.x + 7.6, w=.11, k=.5); c.lay(side * band(-7.2, -5.3, c.x, .05) * band(9.95, 10.95, c.z, .05) * band(.25, .75, c.x / .48 % 1, .1), INSIDE); c.lay(.5 * step(10.1, 9.7, c.z + .5 * (cloud(c.P, 1, 70, 2) - .5)), BROWN)
    v.add(soft(np.array([arch(*q) for q in ((-2.2, 1, 2.25), (-5, 1, 2.3), (-8.2, 1, 2.2), (-9.5, .98, 1.95), (-10.4, .93, 1.35), (-10.9, .84, .6), (-11, .8, .1))])), hood); v.round([(0, .34), (2.2, .34), (2.4, .26)], put((-3.9, -1.9, 11.2), UP), dark, 8, .05)
    rim = [(5.4, 3.3), (-2.3, 3.3), (-2.3, -3.3), (5.4, -3.3)]; v.stack(rim, [(9.6, .5), (13.4, .1), (14.3, 0), (14.3, .25), (13.4, .45)], lambda c: (skin(c), seam(c, *(np.where(c.z < 13.5, (c.x if s else c.y) - x, 9) for s, x in ((1, 0), (1, 2.9), (0, 0))))), .1)
    g = np.linspace(0, 1, 7); corn = np.array([[(5.1 - 7.1 * a, 2.95 - 5.9 * b, 13.45 + 1.15 * np.sin(a * np.pi) * np.sin(b * np.pi) + .12 * np.sin(a * 17 + b * 9)) for b in g] for a in g]); v.add(soft(corn), lambda c: (c.lay(c.all, rgb(158, 130, 76)), c.lay(.6 * step(.42, .62, cloud(c.P, 1.1, 64, 2)), rgb(134, 106, 58))), fine=.8)
    # The cab: glass all round, a pale lid
    def cab(c):
        skin(c); side, front = np.abs(c.N[:, 1]) > .7, np.abs(c.N[:, 0]) > .7; who = side * sitter(c.x - 7.7, c.z, 7.9, 10.9, .7) + front * sitter(c.y, c.z, 7.9, 10.9, 1.1)
        pane(c, np.where(side, c.x - (c.z - 8) * .1, 99), c.z, (6.6, 11.4, 8.3, 12.8), who=who); pane(c, np.where(front & (c.N[:, 0] > 0), c.y, 99), c.z, (-3, 3, 7.9, 12.8), who=who)
    v.add(solid([ring4((5.7, 11.5), 3.3, 7), ring4((5.7, 12.25), 3.45, 13.1)], .16), cab, fine=1.1); v.stack([(12.55, 3.1), (12, 3.75), (5.9, 3.75), (5.5, 3.3), (5.5, -3.3), (5.9, -3.75), (12, -3.75), (12.55, -3.1)], [(12.95, .1), (13.3, 0), (13.65, .1), (13.9, .8)], tin, .1); v.box((6.8, 8.8), (-1, 1), (13.7, 14.15), tin, w=.1, top=.15)
    v.hull([(5.4, 5.6), (6.2, 4.6), (12.1, 6.4), (11.7, 7.3), (5.4, 7.3)], 3.3, dark); rods(v, [((6.3, 3.55, 7.2), (6.3, 3.55, 2.4)), ((7.6, 3.55, 7.2), (7.6, 3.55, 2.4))] + [((6.3, 3.55, z), (7.6, 3.55, z)) for z in (3, 4.2, 5.4, 6.6)], .08, CREAM * .6)
    # The pipe: out of the tank, over the edge and back, with its mouth hanging down
    pipe = old(rgb(92, 120, 118), rgb(136, 160, 154), seed=66, rust=.35); v.tube([(-1, 2.9, 10.2), (-1, 2.9, 12.3), (-2, 2.9, 12.9), (-8.5, 2.9, 13.35), (-16.2, 2.9, 13.95), (-17.3, 2.9, 13.7), (-17.6, 2.9, 12.2)], [.95, .95, .9, .82, .8, .78, .72], pipe, 9, fine=.9); v.box((-7.4, -6.9), (2.5, 3.3), (9.8, 12.6), dark, w=.06)
    # The table: a trough as wide as the whole machine, its knife ahead, two cheeks with a point each, and over it the reel of six boards
    v.hull([(9.4, 5.9), (9, 4.9), (12.2, 1.6), (12.9, 3.6), (11.6, 5.9)], 1.7, dark)
    tray = [(12, 4.1), (11.9, 1.3), (12.8, .45), (17.1, .3), (17.1, .55), (13.1, .95), (12.5, 1.8), (12.5, 4.1)]; v.hull(tray, 4.3, lambda c: (skin(c), c.lay(.5 * step(.5, .9, c.N[:, 2]) * (c.z < 3), PALE_IRON * .8)), .07)
    v.round([(-4.1, .55), (4.1, .55)], put((13.6, 0, 1.55), LEFT), lambda c: (c.lay(c.all, PALE_IRON * .75), c.lay(band(.3, .62, (c.a * np.sign(c.a) / 1.5 + np.arctan2(c.c, c.b) / 2 / np.pi) % 1, .1), IRON * .8)), 8, .05)
    cheek = [(11.9, 1.3), (12.8, .4), (16.6, .3), (18, .5), (16.4, 1.7), (13.6, 4.1), (12, 4.2)]; v.hull(cheek, (4.1, 4.5), lambda c: (skin(c), c.lay(.3 * np.exp(-(c.edge / .2) ** 2), CREAM * .7)), .08, both=True)
    hub_ = V(15.1, 0, 3.55); far = 1.75; board = rgb(82, 96, 88)
    for i in range(6): a = np.radians(60 * i + 12); p = hub_ + V(np.cos(a), 0, np.sin(a)) * far; v.box((-.1, .1), (-3.95, 3.95), (-.5, .5), old(board, rust=.1, rub=.2, seed=67), w=.04, at=[put(p, about('y', -np.degrees(a)))])
    for y in (-3.6, 0, 3.6): rods(v, [(hub_ + V(0, y, 0), hub_ + V(np.cos(a), 0, np.sin(a)) * far + V(0, y, 0)) for a in np.radians(60 * np.arange(6) + 12)], .1, rgb(80, 88, 80), 3)
    v.add(lathe([(0, .3), (8.3, .3)], 6), rgb(80, 88, 80), put(hub_ - V(0, 4.15, 0), LEFT)); v.hull([(11.9, 4.6), (12.1, 4), (15.4, 3.4), (15.4, 3.75)], (4, 4.25), skin, .06, both=True)
    # Large wheels ahead and small ones behind that steer, their dishes yellow
    dish = old(rgb(150, 138, 66), seed=68, rust=.6); v.add(lathe([(0, .7), (7, .7)], 8), dark, put((7.3, -3.5, 3.1), LEFT)); v.add(lathe([(0, .45), (6, .45)], 8), dark, put((-8, -3, 1.55), LEFT)); tyre(v, [(7.3, 3.5, 3.08), (7.3, -3.5, 3.08)], 3.06, 1.9, dish, 12, .56, deep=.2, pale=.72); tyre(v, [(-8, 3.1, 1.55), (-8, -3.1, 1.55)], 1.53, 1.4, dish, 10, .56, deep=.2, pale=.72)
    return v

def small_lift():
    """A yellow fork-lift of a yard: four small wheels, a heavy tail, a seat under a roof of bars, two rails ahead of it and the fork on them."""
    v = machine(); v.on('CHASSIS'); skin, dark = old(rgb(198, 146, 38), rgb(222, 180, 88), seed=71, rust=.45), steel(rgb(62, 66, 68), .35, 72); blue = old(rgb(72, 92, 102), rgb(130, 150, 156), seed=73, rust=.5)
    def body(c):
        skin(c); wall = np.abs(c.N[:, 1]) > .8; seam(c, np.where(wall, c.z - 4.3, 9), np.where(wall & (c.z < 4.3), c.x + 1.3, 9)); c.lay(wall * band(-3.1, -2., c.x, .05) * band(2.9, 4, c.z, .05) * band(.25, .8, c.z / .3 % 1, .12), INSIDE); back = c.N[:, 0] < -.8; c.lay(back * step(.34, .28, np.hypot(np.abs(c.y) - 2.1, c.z - 3.4)), rgb(168, 44, 34)); c.lay(back * (np.abs(c.y) < 1.3) * band(2.3, 4.3, c.z, .05) * band(.25, .75, c.y / .5 % 1, .1), INSIDE)
    v.hull([(-5.9, 4.4), (-5.9, 2.2), (-5.2, 1.5), (3.2, 1.5), (3.4, 2), (3.4, 3.6), (-.2, 3.8), (-.5, 4.7), (-5.2, 5)], 3.25, body, .2)
    v.hull([(-4.9, 4.8), (-.9, 4.6), (-1, 6.5), (-4.6, 6.7)], 2.5, skin, .2); v.add(solid([[(3.3, y, 3.5), (3.3, y, 6.1), (2.5, y, 6.4), (1.9, y, 3.6)] for y in (-2.9, 2.9)], .14), lambda c: (skin(c), c.lay((c.N[:, 2] > .5) * step(1.2, 1.1, np.abs(c.y)), INSIDE)))
    seat = lambda c: (c.lay(c.all, rgb(50, 48, 46)), seam(c, c.c - .1, k=.3)); v.box((-3.9, -1.9), (-1.15, 1.15), (6.5, 7), seat, w=.15); v.add(solid([[(x, y, z) for x, z in ((-3.9, 6.9), (-3.3, 6.9), (-3.8, 9.3), (-4.3, 9.3))] for y in (-1.1, 1.1)], .14), seat)
    v.add(soft(kit.men.pipe([(1.35 + .35 * np.cos(a), .95 * np.sin(a), 7.35 + .85 * np.cos(a)) for a in np.linspace(0, 2 * np.pi, 11)], np.full(11, .13), 4, up=(1, .1, 0)), True), INSIDE, fine=.5); rods(v, [((2.3, 0, 6), (1.35, 0, 7.35))], .12, IRON)
    v.round([(0, .5), (.2, .74), (3, .74), (3.2, .5), (3.2, 0)], put((-5.0, -1.7, 5.65), LEFT), old(rgb(150, 156, 156), seed=75, rust=.3), 10, .08)          # the bottle with its gas lies on the tail
    # The roof over the seat: four legs, and bars that one sees the seat through
    roof = [(-4.9, 2.45), (2.1, 2.45)]; legs = [((-5.1, 2.9, 4.8), (-4.6, 2.35, 11.7)), ((2.9, 2.9, 5.6), (1.9, 2.35, 11.7)), ((-5.05, 2.75, 7.6), (2.35, 2.6, 8.9))]
    rods(v, legs[:2], .24, dark, both=True); v.hull([(-5, 11.5), (2.2, 11.5), (2.2, 11.95), (-5, 11.95)], (2.1, 2.6), skin, .1, both=True)
    for x in np.linspace(-4.7, 1.9, 7): v.box((x - .42, x + .42), (-2.3, 2.3), (11.55, 12.05), skin, w=.09)
    rods(v, [((-4.85, y, 6.6), (-4.6, y * .9, 11.6)) for y in (-1.5, -.5, .5, 1.5)], .11, dark)
    # The mast: two rails outside and two that run in them, a ram with its chains, and the plate that carries both prongs
    v.hull([(3.6, 1.4), (4.6, 1.4), (4.6, 10.3), (3.6, 10.3)], (2.05, 2.75), blue, .1, both=True); v.hull([(4.4, 2.5), (5.05, 2.5), (5.05, 11.4), (4.4, 11.4)], (1.7, 2.5), steel(rgb(158, 152, 136), .35, 74), .1, both=True); v.box((3.7, 4.5), (-2.1, 2.1), (9.6, 10.2), blue, w=.1); v.box((4.2, 4.9), (-1.9, 1.9), (10.7, 11.3), blue, w=.08); v.box((3.7, 4.5), (-2.1, 2.1), (1.6, 2.4), blue, w=.1)
    rods(v, [((4.15, 0, 1.8), (4.15, 0, 7.6))], .36, dark, 7); rods(v, [((4.15, 0, 7.5), (4.15, 0, 11.2))], .22, PALE_IRON, 6); rods(v, [((4.55, y, 3.6), (4.45, y, 11.1)) for y in (.75, -.75)], .1, INSIDE, 3)
    v.box((4.95, 5.3), (-2.9, 2.9), (3.2, 3.9), dark, w=.08); v.box((4.95, 5.3), (-2.9, 2.9), (5.1, 5.7), dark, w=.08); rods(v, [((5.1, y, 5.6), (5.1, y, 8.6)) for y in (-2.75, -.9, .9, 2.75)] + [((5.1, -2.85, 8.55), (5.1, 2.85, 8.55))], .14, dark)
    fork = [(5.2, 5.6), (5.2, 2.95), (5.4, 2.7), (10.35, 2.85), (10.35, 2.97), (5.8, 3.2), (5.6, 3.5), (5.55, 5.6)]; v.hull(fork, (1.75, 2.6), lambda c: (steel(rgb(132, 128, 118), .5, 76)(c), c.lay(.5 * step(6, 10, c.x), PALE_IRON * 1.1)), .05, both=True)
    hubs = old(rgb(176, 138, 62), seed=77, rust=.6)
    v.add(lathe([(0, .4), (6, .4)], 6), dark, [put((x, -3, 1.72), LEFT) for x in (-4.1, 1.5)]); smooth_tyre(v, [(-4.1, 3.85, 1.72), (1.5, 3.85, 1.72)], 1.7, 1.25, hubs)
    return v

def big_lift():
    """A lift for the containers of a harbour: a long pale machine with red wheels and a cab of glass on its back, and far ahead of it a mast of two black rails, as high as a house, on which a white frame hangs that grips a container from above."""
    v = machine(); body, dark = old(rgb(156, 155, 147), rgb(194, 193, 184), seed=81, rust=.26, dirt=.4), steel(rgb(56, 58, 58), .3, 82); black = old(rgb(42, 43, 45), rgb(96, 99, 99), seed=83, rust=.3); striped = lambda c, on, d, wide=1.1: (c.lay(on, rgb(190, 148, 44)), c.lay(on * band(.25, .75, d / (2 * wide) % 1, .06), INSIDE))
    v.on('CHASSIS')
    def tail(c): body(c); striped(c, (c.N[:, 0] < -.7) * band(2.6, 4.2, c.z, .06), c.y + c.z); wall = np.abs(c.N[:, 1]) > .8; c.lay(wall * band(-10.6, -7.8, c.x, .06) * band(4.6, 7, c.z, .06) * band(.25, .78, c.z / .6 % 1, .1), INSIDE); seam(c, np.where(c.N[:, 2] > .8, np.maximum(np.abs(c.x + 11) - 3.2, np.abs(c.y) - 3.6), 9), w=.16)
    v.hull([(-15.6, 7.2), (-15.6, 3.2), (-14.8, 2.4), (-6.6, 2.4), (-6.6, 7.8), (-7, 8.15), (-15, 8.15)], 5.2, tail, .25); v.grille((-13, -9), (-2.6, 2.6), 8.3, 7, dark)
    def flank(c): body(c); wall = np.abs(c.N[:, 1]) > .8; seam(c, *(np.where(wall, c.x - x, 9) for x in (-3.4, 1.6, 6.6))); q = np.maximum(np.abs(c.x - 4.2) - 1.7, np.abs(c.z - 4.7) - 1.2); c.lay(wall * step(.05, -.05, q), INSIDE); c.lay(wall * step(-.1, -.2, q) * band(.3, .8, c.x / .62 % 1, .1), IRON); c.lay(wall * band(2.3, 2.9, c.z, .05), rgb(150, 44, 36))
    v.hull([(-6.8, 2.2), (12, 2.2), (12, 6), (11.2, 7), (-6.8, 7.1)], 4.1, flank, .2); v.hull([(-6.6, 6.9), (1.4, 6.9), (.9, 9.5), (-6.5, 9.5)], 3.1, lambda c: (body(c), c.lay((c.N[:, 1] * np.sign(c.y) > .8) * band(.3, .7, c.x / .9 % 1, .08) * band(7.5, 9, c.z, .06) * (np.abs(c.x + .8) < 1.6), INSIDE)), .18)
    v.hull([(11, 1.4), (19.2, 1.4), (19.2, 6.4), (18, 7.4), (11, 7.4)], 2.9, lambda c: (body(c), c.lay((c.N[:, 0] > .5) * (c.z < 6.2), rgb(54, 84, 118)), c.lay(.5 * (c.N[:, 0] > .5) * step(.5, .65, cloud(c.P, .5, 89, 2)), BROWN)), .2); v.hull([(11.4, 7), (12.4, 7.5), (18, 7.5), (18.9, 6.6), (18.9, 6.95), (18.2, 7.85), (12.2, 7.85), (11.4, 7.35)], (2.7, 5.45), body, .08, both=True)
    v.box((2.4, 10.4), (1.1, 3.6), (7, 7.55), dark, both=True, w=.1); v.round([(-2.4, .85), (-2.2, 1), (2.2, 1), (2.4, .85)], put((5, 4.9, 3.9)), old(rgb(120, 62, 50), seed=86, rust=.4), 10, .1, both=True)          # where one walks, and its tanks
    rods(v, [((x, y, 7.4), (x, y, 9.9)) for x in (2.6, 6.4, 10.2) for y in (3.5,)] + [((2.6, 3.5, 9.8), (10.2, 3.5, 9.8)), ((2.6, 3.5, 8.6), (10.2, 3.5, 8.6))], .12, rgb(190, 152, 56), both=True)
    # The cab
    v.on('WINDOW'); pale_ = old(rgb(196, 196, 188), seed=90, rust=.15)
    def cab(c):
        pale_(c); side, front = np.abs(c.N[:, 1]) > .7, np.abs(c.N[:, 0]) > .7; who = side * sitter(c.x + 4.1, c.z, 10.4, 13.2, .7) + front * sitter(c.y, c.z, 10.4, 13.2, 1.1); t = (c.z - 9.5) / 6.3
        pane(c, np.where(side, (c.x + 3.15) / (1 - .17 * t), 99), c.z, (-2.3, 2.3, 10.5, 14.9), who=who); pane(c, np.where(front, c.y / (1 - .2 * t), 99), c.z, (-2.3, 2.3, 10.5, 14.9), who=who)
    v.add(solid([ring4((-6.2, -.1), 3.05, 9.5), ring4((-5.65, -.75), 2.5, 15.6)], .16), cab, fine=1.1); v.stack([(-.5, 2.7), (-5.9, 2.7), (-5.9, -2.7), (-.5, -2.7)], [(15.45, .1), (15.75, 0), (16.05, .5)], old(rgb(70, 76, 82), rgb(130, 138, 140), seed=85, rust=.2), .1); v.round([(0, .4), (.45, .36), (.55, 0)], put((-4.9, 1.6, 15.9), UP), rgb(214, 128, 40), 8, .05)
    v.on('CHASSIS'); hubs = old(rgb(158, 52, 42), seed=87, rust=.5); v.add(lathe([(0, .8), (9.4, .8)], 8), dark, put((15.2, -4.7, 3.4), LEFT)); smooth_tyre(v, [(15.2, 4.3, 3.35)], 3.3, 2.3, hubs, 16); smooth_tyre(v, [(-11, 4.2, 2.05)], 2.0, 1.7, hubs, 12)
    # The mast: outer rails, inner ones higher up, braces between them, two rams, and the two long struts that hold it
    def pole(x, y, z, paint, w=.12): v.hull([(x[0], z[0]), (x[1], z[0]), (x[1], z[1]), (x[0], z[1])], y, paint, w, both=True)
    v.on('OBJECT01'); mast = old(rgb(36, 37, 39), rgb(84, 86, 86), seed=83, rust=.2, fade=.06); pole((19.25, 20.65), (2.65, 3.65), (7.7, 39.1), mast); pole((19.5, 20.5), (2.1, 2.65), (9, 38.6), steel(rgb(82, 84, 82), .3, 84)); v.box((19.2, 20.7), (-3.65, 3.65), (39, 40.2), mast, w=.12)
    for z, high in ((7.8, 1.1), (13.6, 1.1), (19, 1.1), (24.4, 1.1), (29.8, 1.1), (34.6, .9), (36.9, .9)): v.box((19.4, 20.4), (-2.75, 2.75), (z, z + high), mast, w=.1)
    for z, n in ((8.8, 13.7), (25.4, 29.9), (30.8, 34.7)): rods(v, [((19.85, -2.5, z), (19.85, 2.5, n)), ((20.1, 2.5, z), (20.1, -2.5, n))], .27, mast)
    rods(v, [((19, 1.5, 7.9), (19, 1.5, 25))], .34, dark, 6, both=True); rods(v, [((19, 1.5, 24.8), (19, 1.5, 39.4))], .2, PALE_IRON, 5, both=True); rods(v, [((20.7, .8, 23), (20.6, .8, 39.4))], .16, INSIDE, 3, both=True)
    rods(v, [((.5, 1.6, 9.2), (11, 1.6, 14.6))], .5, body, 7, both=True); rods(v, [((10.8, 1.6, 14.5), (19.5, 2.3, 18.8))], .3, PALE_IRON, 6, both=True)
    # What slides on it: a carriage, its arm, and the frame with a claw at each corner
    white = old(rgb(206, 206, 198), rgb(228, 228, 220), seed=88, rust=.16); v.box((20.6, 21.6), (-3.6, 3.6), (21.8, 29.6), black, w=.14); v.hull([(21.4, 27.3), (33, 27.5), (33, 28.5), (21.4, 29.2)], (1.1, 2.2), black, .12, both=True); v.box((26.1, 28), (-2.3, 2.3), (27, 28.9), dark, w=.15); v.box((32.2, 33.1), (-2.1, 2.1), (27.55, 28.4), black, w=.1)
    v.round([(0, .9), (2.6, .9)], put((27.05, 0, 24.5), UP), dark, 10, .1); rods(v, [((x, y, 27.6), (x, y * 1.6, 24.2)) for x in (24, 30.1) for y in (1.6, -1.6)], .17, PALE_IRON)
    v.box((25, 29.1), (-5.8, 5.8), (23.2, 24.5), white, w=.18)
    def frame(c):
        white(c); striped(c, (np.abs(c.y) > 7.5) * (np.abs(c.N[:, 2]) < .5), c.x + c.y); up = c.N[:, 2] > .8; q = np.maximum(np.abs(c.x - 27.05) - 3.6, np.abs(np.abs(c.y) - 4.3) - 2.4); c.lay(up * step(.1, -.1, q), IRON * 1.1); c.lay(up * step(-.35, -.55, q) * band(.16, .86, (c.y + 20) / 1.25 % 1, .1), rgb(176, 176, 168))
    v.add(solid([ring4((21.9, 32.2), 8.7, 21.3), ring4((21.9, 32.2), 8.7, 22.9)], .2), frame, fine=1.2)
    v.box((25.4, 28.7), (-6.1, 6.1), (22.6, 23.4), white, w=.1); rods(v, [((x, y, 21.5), (x, y, 20.8)) for x in (22.4, 31.7) for y in (8.1, -8.1)], .3, dark, 5)
    return v

def crane(state=0):
    """A crane as it stands over a building site: a foot of concrete, a riveted post, a platform with five corners and a rail, on it a yellow mast with its winch, and the long arm of yellow bars, from whose end a bucket of concrete hangs. state 1: hit, the platform tips, its rim is broken open ahead on the right, where one looks at it from, and its rail hangs there, long tears run down the post, and a part of the arm is burnt and has lost bars; 2: burnt out. Its post leans, the platform has burst at two places and lost most of its rail, the mast lies back and the arm has come down."""
    # snow: dust that the map lays on makes what is burnt pale and clean
    hurt = state > 0; v = machine(512, side=.76, bright=1.04, rim=.05, snow=(.45, .35, .12)[state]); part = 'CHASSIS'; v.on(part); fire = {0: lambda paint: paint, 1: burning([(9, -8, 52, 4.5), (-2, 9, 49, 4), (5, -4, 8, 7), (1, 2.5, 62, 5), (-27, 0, 60, 8.5), (-50, 0, 69, 5)], 9), 2: burning([(3, 11, 47, 10), (2, 0, 7, 11), (-7, -1, 60, 13), (-30, 4, 20, 14)], 9, .9, 1.)}[state]; ruin = state == 2
    gold = rgb(188, 152, 34) * (1 if state < 2 else .62); yellow, dark, post = fire(old(gold, rgb(212, 180, 74), seed=91, rust=.35)), fire(steel(rgb(62, 64, 64), .3, 92)), fire(old(*((rgb(114, 126, 132), rgb(150, 162, 166)), (rgb(174, 186, 191), rgb(206, 215, 217)), (rgb(164, 161, 152), rgb(198, 194, 184)))[state], seed=93, rust=.35, dirt=(.6, .35, .6)[state])); rust = fire(old(*((rgb(118, 92, 72), rgb(156, 130, 106)), (rgb(158, 143, 124), rgb(196, 184, 166)), (rgb(124, 112, 98), rgb(168, 156, 138)))[state], seed=94, rust=.5, dirt=.6))
    turn = lambda p, *t, by=(0, 0, 0), k=(1, 1, 1): put(V(*p) + V(*by)) @ put(turn=turned(*t)) @ np.diag([*k, 1]) @ put(-V(*p)); go = lambda M, p: (M @ np.r_[V(*p), 1])[:3]
    stand = [np.eye(4), turn((1.8, 0, 9), ('x', 1.5), ('y', -2)), turn((1.8, 0, 9), ('x', -9), ('y', 3))][state]; deck = [np.eye(4), stand @ turn((1.8, 0, 46), ('z', 7), ('x', 6), ('y', 4), by=(1.6, 2.7, -.8)), stand @ turn((1.8, 0, 46), ('x', 29), ('y', -16), by=(1, 0, -6))][state]; mast = [np.eye(4), deck @ turn((0, 0, 53), ('x', 3), ('y', -6)), deck @ turn((0, 0, 53), ('x', 9), ('y', -7))][state]
    # The foot and the post
    def stone_(c): c.lay(c.all, rgb(114, 102, 89) * (1, .85, .45)[state]); c.lay(c.N[:, 2] > .5, rgb(124, 113, 99) * (1, .85, .4)[state]); c.lies -= (0, .3, 1)[state]; c.col = c.col * (1 + .2 * (cloud(c.P, .3, 95, 3)[:, None] - .5)); c.lay(.45 * step(.75, .4, np.abs(c.N[:, 2])) * step(.5, .7, cloud(c.P * V(1, 1, .2), .5, 96, 2)), BROWN * .8); seam(c, np.where(np.abs(c.N[:, 2]) < .5, c.z - 6.9, 9), w=.14, k=.3); c.rough[:] = .95; c.lay(c.all * (0, .6, .8)[state] * step(.42, .62, cloud(c.P, .24, 97, 3) + .25 * step(7.5, 9, c.z) + .12 * ruin), SOOT)
    v.add(solid([[(x, y, z) for x, y in ((9.7 - g, 8.7 - g), (-6 + g, 8.7 - g), (-6 + g, -8.7 + g), (9.7 - g, -8.7 + g))] for z, g in ((0, 0), (7.6, 0), (9, .9))], .3), fire(stone_)); v.box((-3.4, 7), (-5.2, 5.2), (8.8, 9.7), dark, w=.2)
    v.on(part, lean=stand)
    def shaft(c):
        post(c); flat = np.abs(c.N[:, 2]) < .5; u = np.where(np.abs(c.LN[:, 0]) > .7, c.b, c.a - 1.8); q = np.abs(u); seam(c, np.where(flat, q - 2.7, 9), w=.16); k = np.hypot(q - 3.35, (c.c / 1.5 % 1 - .5) * 1.5); c.col = c.col * (1 + flat * (.35 * step(.34, .2, k) - .3 * band(.34, .5, k, .1)))[:, None]; seam(c, *(np.where(flat, c.c - z, 9) for z in (18.3, 27.6, 36.9)), w=.16)
        if hurt:                                                         # each side has tears of its own
            for k, way, holes in ((0, 1, [(-1.3, 33, 2, 10), (2.3, 22, 1.2, 6)]), (1, -1, [(.9, 34, 2.3, 10.5), (-2.3, 25, 1.1, 5.5)]), (0, -1, [(1.1, 35, 2, 8.5), (-1.9, 20, 1.3, 5.5)]), (1, 1, [(-.7, 31, 2.2, 11), (2.4, 39, 1, 4)])): torn(c, u, c.c, 1. * (c.LN[:, k] * way > .7), holes, .75 if ruin else .4)
    half = lambda z: [(5.8, 4, z), (-2.2, 4, z), (-2.2, 0, z), (5.8, 0, z)]; v.add(solid([half(9.4), half(46)], .3), shaft, TWO, fine=.9) if not hurt else v.add(solid([[(5.8, 4, z), (-2.2, 4, z), (-2.2, -4, z), (5.8, -4, z)] for z in (9.4, 46)], .3), shaft, fine=.6); v.hull([(-3, 41), (6.6, 41), (8.6, 45.8), (-5, 45.8)], 3.2, dark, .15); v.hull([(-1.4, 42), (5, 42), (5, 45.6), (-1.4, 45.6)], 7, dark, .15)
    rods(v, [((6.3, y, 9.6), (6.3, y, 46)) for y in (-.8, .8)], .16, dark); rods(v, [((6.3, -.8, z), (6.3, .8, z)) for z in np.arange(11, (45.5, 27, 45.5)[state], 3.4 if hurt else 2.3)], .12, dark, 3)
    # The platform: a girder all round, a floor of worn plates, a yellow kerb and a rail
    plan = lambda k: [(-11.2 * k, 8.1 * k), (4.8 * k, 13.4 * k), (14.5 * k, 0), (4.8 * k, -13.4 * k), (-11.2 * k, -8.1 * k)]; v.on(part, lean=deck)
    def girder(c):
        rust(c); flat = np.abs(c.LN[:, 2]) < .5; way = np.hypot(c.a - c.a.min(), c.b - c.b.min()); c.lay(flat * .8 * (np.abs(c.c - 51.3) < .7), rgb(140, 122, 104)); seam(c, np.where(flat, c.c - 50.5, 9), np.where(flat, c.c - 46.9, 9), w=.2); t = (np.arctan2(c.b, c.a) * 7 / np.pi) % 1; c.lay(flat * band(.42, .58, t, .03) * .8, IRON)
        if hurt: torn(c, c.c + .25 * way, way, 1. * flat, [(49.5, 7.5, 1.3, 3.2), (52.3, 20, 1.1, 2.6)] + [(53.4, 27, 1.4, 3), (56, 38, 1.2, 2.6)] * (not ruin)); c.lay(.88 * (not ruin) * step(.53, .6, cloud(c.P, .24, 106, 3)), SOOT); c.lay(.9 * ruin * step(.35, .6, cloud(c.P, .3, 98, 2)), SOOT)
    bitten = [(-11.2, 8.1), (-3.6, 10.6), (-2.6, 8.2), (-.9, 9.3), (.6, 7.7), (1.4, 12.3), (4.8, 13.4), (14.5, 0), (12.9, -2.2), (10.6, -1.9), (10.9, -4.2), (8.1, -4), (8.6, -6.6), (6.2, -6.9), (6.6, -9.4), (3.9, -9), (3.6, -11.2), (1.3, -10.3), (.4, -12), (-11.2, -8.1)]
    burst = [(-11.2, 8.1), (-5.4, 10), (-4.6, 7.1), (-2.3, 8.4), (-.6, 5.9), (.9, 9.2), (1.9, 8.2), (2.6, 12.7), (4.8, 13.4), (9.3, 7.2), (14.5, 0), (11.4, -4.3), (8.2, -3.6), (8.8, -6.3), (5.9, -7.2), (7.2, -10.1), (4.8, -13.4), (.6, -12), (-.3, -8.8), (-2, -9.7), (-3.6, -6.6), (-4.9, -8.8), (-6.4, -9.7), (-11.2, -8.1)]
    if not hurt: v.stack(plan(1)[:3] + [(-11.2, 0)], [(45.8, .4), (46.4, 0), (51.9, 0), (52.1, .2)], girder, .2, at=TWO)
    else: v.add(solid([[(x, y, z) for x, y in (burst if ruin else bitten)] for z in (46.2, 51.9)], .15)[:2], girder)          # without a lid: the floor lies there
    def floor(c): rust(c); c.col = c.col * (1.04 + .1 * (chance(np.floor(c.a / 4.1), np.floor(c.b / 4.1)) - .5))[:, None]; seam(c, (c.a / 4.1 % 1 - .5) * 4.1, (c.b / 4.1 % 1 - .5) * 4.1, w=.13, k=.45)
    if not hurt: v.stack(plan(.95), [(51.9, 0), (52.35, 0)], floor, .05)
    else:
        def charred(c): floor(c); near = np.min([np.hypot(c.a - x, c.b - y) for x, y in (((-1.6, 8.6), (9.4, -6.2), (-2.4, -8.6), (2, -2)) if ruin else ((-.6, 9.6), (8.6, -7.4)))], 0) + 4 * (cloud(c.P, .5, 99, 2) - .5); c.lay(.72 * step(.3, .52, cloud(c.P, .3, 104, 3)) if ruin else .85 * step(.52, .6, cloud(c.P, .24, 104, 3)), SOOT); c.lay(step(8, 3.5, near) if ruin else step(5, 3.4, near), SOOT * .8); c.lay(.8 * band(.05, .3, c.edge, .1) * step(6, 3, near), BARE)
        def plate(c): rust(c); c.lay(.85 * step(.35, .6, cloud(c.P, .4, 100, 2)), SOOT); c.lay(.9 * step(.45, .1, c.edge) * step(.35, .55, cloud(c.P, .5, 101, 2)), BARE)
        v.add([face(np.array([(x * .985, y * .985, 52.05) for x, y in (burst if ruin else bitten)[::-1]]), V(0, 0, 1))], charred)          # against the clock, else `face` lays triangles across the gaps
        flap = lambda long, a, b: [[(0, a, 0), (0, -a, 0), (0, -a, .3), (0, a, .3)], [(long * .55, a * .9, .5), (long * .55, -a, .5), (long * .55, -a, .75), (long * .55, a * .9, .75)], [(long, b, 1.9), (long * .86, -b * .4, 1.6), (long * .86, -b * .4, 1.8), (long, b, 2.1)]]
        for x, y, way_, up, long, a, b in ((11, -2.6, -20, 52, 5, 1.7, 1.1), (8.2, -5.4, -50, 66, 5.8, 1.8, .9), (5.2, -8.4, -64, 46, 5.4, 1.6, 1.1), (-.8, 8.6, 96, 56, 4.6, 1.6, 1)) if not ruin else ((-4.4, 7.2, 100, 62, 5.6, 1.9, 1.2), (-.3, 6.2, 76, 48, 6.6, 1.7, .9), (2.2, 9, 150, 70, 4.6, 1.5, 1.1), (8, -3.9, -42, 58, 6.2, 2.1, 1.3), (6.1, -7.6, -20, 74, 4.8, 1.6, .8), (-1.4, -8.6, -84, 64, 5.2, 1.7, 1), (-4.6, -7.4, -130, 40, 5, 1.6, .9)): v.add(solid(flap(long, a, b), .05), plate, put((x, y, 51.9), turned(('y', -up), ('z', way_))))
    kerb = plan(.93); edge = [(V(*a), V(*b)) for a, b in zip(kerb, kerb[1:] + kerb[:1])]
    net = lambda c: (c.lay(c.all, rgb(44, 46, 47)), c.lay(.5 * band(.36, .64, (c.a + c.c) / .9 % 1, .12), IRON * 1.25), c.lay(.5 * band(.36, .64, (c.a - c.c) / .9 % 1, .12), IRON * 1.25)); iron = lambda c: (dark(c), c.lay(.6 * ruin * step(.4, .6, cloud(c.P, .3, 102, 2)), BARE * .8))
    def fence(long, n, M, bays=None, bent=0.):
        """A rail of n bays, and the netting under it: over all of it, or only in `bays`. bent: how far its upper bar has been pushed out in the middle."""
        post = lambda k: (long * k / n, -bent * np.sin(np.pi * k / n), 6.2 - .35 * abs(bent) * np.sin(np.pi * k / n)); rods(v, [((long * k / n, 0, 0), post(k)) for k in range(n + 1 if bays is not None else n)], .2, iron, at=M); rods(v, [(post(k), post(k + 1)) for k in range(n)] if bent else [((0, 0, 6.2), (long, 0, 6.2))], .3, iron, at=M); rods(v, [((0, 0, 3.6), (long, 0, 3.6))], .13, iron, at=M)
        for k in [None] if bays is None else bays: v.box((.3, long - .3) if k is None else (long * k / n + .2, long * (k + 1) / n - .2), (-.06, .06), (1, 3.5), net, at=[M], w=.02)
    for i, (a, b) in enumerate(edge):
        way = unit(b - a); long = np.linalg.norm(b - a); M = put((*a, 52.3)) @ put(turn=np.stack([np.r_[way, 0], V(-way[1], way[0], 0), V(0, 0, 1)], 1)); M = M @ put(turn=turned(('x', [0, -16, 18, 14, 0][i] * hurt)))
        if hurt and not ruin:                                            # ahead on the left it leans out; on the right, where the rim is broken, two lengths hang down and a stump stands; the rest of the kerb is black
            sooty = lambda c: (yellow(c), c.lay(.9 * step(.36, .54, cloud(c.P, .3, 107, 2)), SOOT)); [v.box((long * a, long * b), (-.25, .25), (0, 1.1), sooty, at=[M], w=.12) for a, b in {0: ((0, .4), (.8, 1)), 1: ((0, 1),), 2: (), 3: ((.42, 1),), 4: ((0, 1),)}[i]]
            if i == 0: fence(long * .36, 2, M, (0, 1), .7); fence(long * .2, 1, M @ put((long * .8, 0, 0)) @ put(turn=turned(('x', -24))), (0,), .5)
            if i == 1: fence(long, 4, M, (0, 2), -1.5)
            if i == 2: fence(long * .42, 2, M @ put((long * .1, -.3, -.4)) @ put(turn=turned(('y', 14), ('x', 122))), (1,), 1.1); fence(long * .26, 1, M @ put((long * .74, .6, -1.4)) @ put(turn=turned(('y', -24), ('x', 96))), (0,), .6)
            if i == 3: fence(long * .5, 2, M @ put((long * .5, 0, 0)) @ put(turn=turned(('x', 34))), (0,), -1.2)
            continue
        if ruin:                                                         # one length of the rail still stands, one hangs down from the edge, one lies below
            if i != 1: v.box((0, long * (.38, 0, .5, .24, 1)[i]), (-.25, .25), (0, 1.1), lambda c: (yellow(c), c.lay(.85 * step(.34, .56, cloud(c.P, .35, 105, 2)), SOOT)), at=[M], w=.12)
            if i == 1: fence(long * .5, 2, M @ put((long * .42, 0, 0)) @ put(turn=turned(('x', 22))), (1,), -1.6)
            if i == 3: fence(long * .4, 2, M @ put((long * .56, -.6, 0)) @ put(turn=turned(('y', 9), ('x', 128))), (1,), .9)
            continue
        v.box((0, long), (-.25, .25), (0, 1.1), yellow, at=[M], w=.12)
        fence(long, round(long / 4), M)
    # The winch: a grey house with a round end, a drum with its rope, and the driver's cab of glass beside the mast
    if ruin: v.on(part, lean=deck @ turn((3.4, 0, 52.3), ('z', -24), ('y', -19), ('x', 8), by=(1.5, 2.2, .2)))
    grey = fire(old(rgb(126, 132, 134) * (1, 1, .5)[state], rgb(168, 174, 174) * (1, 1, .62)[state], seed=97, rust=.35)); v.hull([(3.4, 52.3), (8.8, 52.3), (8.8, 57), (7.4, 59), (3.4, 59)], 2.4, lambda c: (grey(c), c.lay((np.abs(c.LN[:, 1]) > .8) * band(5, 7.8, c.a, .05) * band(53.8, 57.4, c.c, .05) * band(.25, .8, c.c / .7 % 1, .1), INSIDE)), .2)
    v.round([(-2.6, 2.1), (-2.2, 2.1), (-2.2, 1.45), (2.2, 1.45), (2.2, 2.1), (2.6, 2.1)], put((6, 0, 61), LEFT), lambda c: (dark(c), c.lay((np.hypot(c.b, c.c) < 1.7) * band(.2, .8, c.a / .45 % 1, .15), PALE_IRON * .8)), 12, .06); v.hull([(4.6, 58.8), (7.4, 58.8), (6.4, 62)], (2.5, 2.9), grey, .1, at=TWO)
    if ruin: v.on(part, lean=deck @ turn((-6, 4.6, 52.3), ('x', -17), ('y', -12), k=(1, 1.05, .72)))
    def glasshouse(c): yellow(c); side = np.abs(c.LN[:, 1]) > .7; front = c.LN[:, 0] < -.7; pane(c, np.where(side, c.a, 99), c.c, (-8.3, -4.4, 55, 58.5), broken=hurt); pane(c, np.where(front, c.b, 99), c.c, (3.1, 6.1, 54.4, 58.5), broken=hurt)
    v.add(solid([[(-3.8, 6.6, z), (x, 6.6, z), (x, 2.6, z), (-3.8, 2.6, z)] for z, x in ((52.3, -8.3), (54, -9), (59, -8.6))], .18), glasshouse); v.box((-9, -3.5), (2.4, 6.8), (58.9, 59.5), grey, w=.15)
    # The mast: a yellow box, cut aslant at its top, with fields let into its sides, and a thinner one behind it
    v.on(part, lean=mast)
    def board(c):
        yellow(c); side, face_ = np.abs(c.LN[:, 1]) > .8, np.abs(c.LN[:, 0]) > .8; q = np.maximum(np.where(side, np.abs(c.a) - 1.9, np.abs(c.b) - 1.8), np.abs((c.c - 52.3) / 9.2 % 1 - .5) * 9.2 - 4); on = (side | face_) * (c.c < 79.8); c.col = c.col * (1 - on * (.16 * step(0, -.2, q) + .4 * np.exp(-((q + .1) / .18) ** 2)))[:, None]
        if hurt: torn(c, np.where(side, c.a, c.b), c.c, 1. * (side | face_), [(.3, 65, .9, 4.5), (-.7, 74.5, .7, 2.6)])
    v.add(solid([[(2.6, 2.5, 52.3), (-2.7, 2.5, 52.3), (-2.7, -2.5, 52.3), (2.6, -2.5, 52.3)], [(2.6, 2.5, 84.3), (-2.7, 2.5, 79.6), (-2.7, -2.5, 79.6), (2.6, -2.5, 84.3)]], .22), board)
    v.hull([(2.5, 59), (5.4, 59), (4.6, 81.6), (2.5, 81.6)], 1.4, yellow, .15); v.round([(-.5, 1.3), (.5, 1.3)], put((-2.3, 0, 80.9), LEFT), dark, 12, .06); v.hull([(-3, 80.8), (-1, 80.8), (-1.4, 82.3), (-2.8, 82.3)], (.6, .9), grey, .06, at=TWO)
    # The arm of bars, and the ropes: two hold it, and one runs down to the hook
    v.on(part); foot_ = go(deck, (-10, 0, 53.6)); end = [V(-62.6, 0, 82.6), V(-62.4, 0, 74.4), V(-55.5, 1.2, 1.6)][state]; long, cross = truss(foot_, end, (1.9, 1.35), 11); x = unit(end - foot_)
    bars = lambda c: (yellow(c), np.multiply(c.col, .8, out=c.col)); rods(v, long, .4, bars, fine=.6); rods(v, [q for i, q in enumerate(cross) if i % 4 != 3 or state == 0 or state == 1 and not 11 < i < 24], .27, bars, (4, 3, 4)[state], groups=(1, 11, 4)[state]); y = V(0, 1, 0); z = np.cross(x, y); posts = []
    for i in range(12): t = i / 11; h = 1.9 - .55 * t; p = foot_ + (end - foot_) * t; posts += [(p + (y * a + z * b) * h, p + (y * c_ + z * d) * h) for a, b, c_, d in ((1, 1, -1, 1), (1, -1, -1, -1))]
    rods(v, posts, .25, bars, (4, 3, 4)[state], groups=(1, 6, 4)[state]); head = along(foot_, end); v.hull([(-1.2, -1.6), (1.6, -1.2), (2.2, 0), (1.6, 1.2), (-1.2, 1.6)], (1.1, 1.5), yellow, .12, at=[put(end) @ put(turn=head[:3, :3]) @ M for M in TWO]); wheel_ = end + x * 1.1; v.round([(-.45, 1.5), (-.2, 1.2), (.2, 1.2), (.45, 1.5)], put(wheel_, LEFT), dark, 12, 0.)
    v.hull([(-11.6, 52.2), (-8.8, 52.2), (-8.8, 55), (-10.4, 55)], (2, 2.6), dark, .12, at=[deck @ M for M in TWO]); crown = go(mast, (-2.2, 0, 81.9)); hold = end - x * 1.5 + z * (1.3 if z[2] > 0 else -1.3)
    stay, line = rgb(160, 128, 90), rgb(158, 162, 162); wire = lambda c: (c.lay(c.all, line * .8), np.subtract(c.lies, 1, out=c.lies))
    if not ruin: rope(v, crown + V(.4, 0, -.2), hold, .46, stay, .5)
    else: v.tube([crown, crown + V(-3, -1, -10), crown + V(-4, -1.5, -24), crown + V(-3, -1, -36)], .4, lambda c: (c.lay(c.all, stay * .5), np.subtract(c.lies, 1, out=c.lies)), 5, fine=.4)
    hang_ = [V(-63.6, 0, 0), V(-63.4, 0, -8.6), None][state]
    def bucket(M, wires=True):
        """The ball over the hook, the hook's yoke, and the bucket: a ring of bars, a drum full of concrete, a funnel and its mouth."""
        can = fire(old(rgb(150, 142, 108), rgb(192, 186, 150), seed=98, rust=.5)) if state < 2 else burning([(-38, -21, 4, 4.5)], 9)(old(rgb(104, 92, 66), seed=98, rust=.7)); v.on(part, lean=M)
        v.round([(-1.3, .7), (-.7, 1.5), (.7, 1.5), (1.3, .7)], put((0, 0, 66.9), LEFT), lambda c: (c.lay(c.all, rgb(66, 78, 88)), c.lay(step(.55, .45, np.hypot(c.b, c.c)), PALE_IRON)), 10, .08); v.round([(54.6, .5), (55, .95), (56.6, .95), (57, .45)], put((0, 0, 0), UP), old(rgb(146, 78, 42), seed=99), 8, .1)
        v.add(lathe([(44.4, .9), (45.4, 1), (48, 3), (51.9, 3.1), (52.2, 3.25), (52.5, 3.1), (52.3, 2.8), (51.6, 2.7), (51.7, 0)], 11, 0.), lambda c: (can(c), seam(c, np.where(c.a < 51.5, c.a - 48.1, 9), w=.2), c.lay((np.hypot(c.b, c.c) < 2.72) * (c.a > 51), rgb(132, 130, 124)), c.lay(band(49.2, 50.6, c.a, .1) * (np.hypot(c.b, c.c) > 2.9), rgb(190, 150, 50) * (1 if state < 2 else .6))), put((0, 0, 0), UP))
        v.on('BUCKET TRANSP' if state == 0 else part, lean=M); rods(v, [((0, 0, 54.8), (2.95 * np.cos(a), 2.95 * np.sin(a), 52.2)) for a in np.radians((45, 135, 225, 315))], .2, IRON); v.on(part, lean=M)
        if wires: rope(v, (0, 0, 68), (0, 0, wheel_[2] - M[2, 3]), .5, line); rope(v, (0, 0, 56.8), (0, 0, 65.6), .5, line)
    if state < 2: bucket(put(hang_))
    else:
        flat = put((-37.5, -23, 3.2)) @ put(turn=turned(('y', 84), ('z', 35))) @ put((0, 0, -49)); bucket(flat, False); b0 = go(flat, (0, 0, 57)); b1 = go(flat, (0, 0, 66)); v.on(part); v.tube([b0, (b0 + b1) / 2 - V(0, 0, 1), b1], .36, wire, 5, fine=.4); v.tube([b1, b1 + V(-3, 4, -1), wheel_ + V(2, -6, -.8), wheel_ + V(-.3, 0, .3)], .36, wire, 5, fine=.4)
        v.on('CRANE_CHUNKS'); M = put((-19.5, 15.5, .6)) @ put(turn=turned(('x', 97), ('y', -4), ('z', 42))); fence(12, 3, M, (1,), 1.7); v.box((0, 8.4), (-.25, .25), (-.3, .8), yellow, at=[M], w=.12)
    square = lambda h, z: [(h, h, z), (-h, h, z), (-h, -h, z), (h, -h, z)]; beam = lambda a, b, h: simple([[(x_, *q[:2]) for q in square(h, 0)] for x_ in (0, float(np.linalg.norm(b - a)))], along(a, b)); five = lambda z: [(*p, z) for p in (plan(.97) if state != 1 else [(-10.8, -7.8), (-10.8, 7.8), (-2.6, 7.8), (.6, 7.4), (4.7, 12), (13.6, 0), (7.9, -3.8), (3.7, -8.8), (.2, -11.4)])]
    v.cast = simple([ring4((-5.8, 9.5), 8.5, 0), ring4((-5.8, 9.5), 8.5, 8.8)]) + simple([ring4((-2, 5.6), 3.8, 8), ring4((-2, 5.6), 3.8, 47)], stand) + simple([five(46), five(52)], deck) + simple([ring4((-2.5, 2.5), 2.3, 52), ring4((-2.5, 2.5), 2.3, 81)], mast) + simple([ring4((3.6, 8), 2.3, 52), ring4((3.6, 8), 2.3, 61)], deck) + beam(foot_, end + x, 1.25)
    if state < 2: v.cast += simple([[(2.6 * np.cos(q), 2.6 * np.sin(q), z) for q in np.radians(np.arange(0, 360, 60))] for z in (48, 52)], put(hang_)) + beam(hang_ + V(0, 0, 52), V(hang_[0], 0, end[2]), .22)
    else: v.cast += simple([[(2.6 * np.cos(q), 2.6 * np.sin(q), z) for q in np.radians(np.arange(0, 360, 60))] for z in (48, 52)], flat)
    v.after = lambda path: casts(path, v.cast); return v

ALL = {'cvtractor': tractor, 'cvtractor_d': lambda: tractor(True), 'cvbackhoe': digger, 'cvbackhoe_d': lambda: digger(1), 'cvbackhoe_d1': lambda: digger(2), 'cvcombine': combine, 'cvfklt': small_lift, 'cvcargobm': big_lift, 'cvcstcrn': crane, 'cvcstcrn_d': lambda: crane(1), 'cvcstcrn_d1': lambda: crane(2), 'cvhrse_skn': horse_cart, 'cvoxpl_skn': ox_plough, 'cvrksh_skn': rickshaw}
