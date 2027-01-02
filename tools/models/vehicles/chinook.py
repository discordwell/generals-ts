# The Chinook, America's carrier of supplies and men: a long body with round shoulders and a hard wedge of a nose, a low tower over the cockpit and a tall one at the tail, each with a rotor of three blades, an engine to each side of the tail, flat slanted skirts low on the sides, four fat wheels.
from vehicles.heli_parts import *
from vehicles.crusader_parts import rivets

REPLACES, DAMAGED = 'avchinook', 'avchinook_d'
FORE, AFT = (11.13, .06, 13.75), (-18.67, .06, 15.95)        # where the rotors turn
RIBS = (12.3, 6.2, .2, -6.2, -13.2)                          # seams round the body
LIP, SAND, PANE, WHITISH = rgb(128, 136, 124), rgb(188, 178, 132), rgb(196, 216, 226), rgb(236, 240, 228)

def make(hurt=False, air=False):
    """air: that of the air force general, a fifth larger, with armour and guns at its sides."""
    main = coat(GREEN, LIGHT, DEEP, .1); v = Craft(main, .5, *((1.2, 1.1) if air else ()), ring=FORE[:2]); v.look.update(side=.62)
    wall = lambda c, a=.6: step(a, a + .12, np.abs(c.N[:, 1])); roof = lambda c: step(.25, .45, c.N[:, 2])

    def sheet(c): main(c); faded(c, LIGHT * 1.12, .4); c.col = c.col * (.92 - .13 * step(.75, .97, c.N[:, 2]))[:, None]
    def sooted(c, much=1.):
        """A shell has torn the tower open, the engines have burnt, and more shells have gone through the sides: the wind has drawn the soot back along the body. Between them the green stays. much: less on the pale armour, which shows it more."""
        if not hurt: return
        def fire():
            c.col = c.col * (1 - .3 * much)
            for at, long, wide, side in (((-15.4, -1.4, 12.6), 8, 1.7, None), ((-15.4, 1.4, 12.6), 8, 1.7, None), ((6.6, 3, 8.4), 13, 2.5, (0, .8, .6)), ((-4, 3.3, 5.8), 13, 2.4, (0, 1, .2)), ((-6, -3.1, 7.8), 12, 2.7, (0, -.8, .6)), ((7, -3.3, 6.2), 13, 2.4, (0, -1, .2)),
                                         ((-3, 1.2, 9.3), 11, 2.3, (0, .2, 1)), ((17.4, 1.3, 5.8), 6, 1.8, (.2, .5, .6)), ((12.6, 1.5, 11), 8, 1.8, (0, 1, 0)), ((12.6, -1.5, 11), 8, 1.8, (0, -1, 0))): smoke(c, at, long, wide, .95 * much, side=side)
            # The rear has burnt in tongues, and the green shows between them
            k = step(-11, -16, c.x) * step(.56, .7, cloud(c.P * V(.3, .9, .7), .5, 83, 3) + .1 * step(11, 5, c.z)) * (1 - getattr(c, 'spared', 0)) * much ** 2; c.lay(.72 * k, mix(np.broadcast_to(CHAR * 1.6, c.col.shape), SOOT * 1.6, step(.4, .75, cloud(c.P * V(.1, .8, .8), .7, 84, 2)))); c.bare = np.maximum(c.bare, k * .8)
        clean(c, fire)
    def door(c, on):
        """The ramp, over the back of the body and the foot of the tower: a dark field with a pale frame, two pale ribs, and its hinge below."""
        y = np.abs(c.y); d = np.max([y - 1.72, c.z - 10.1, c.x + 15.9, np.where(c.N[:, 0] < -.9, 6.12 - c.z, -9)], 0)
        if hurt: c.lay(on * step(.05, -.05, d), CHAR); c.lay(on * band(.02, .24, d, .05), NAKED * .8); return
        c.lay(on * step(.05, -.05, d), DEEP * .8); c.lay(on * step(.05, -.05, d) * band(-.11, .11, y - .6, .05), LIP * 1.5); c.lay(on * band(.0, .34, d, .05), LIP * 1.75); joints(c, 9 * (1 - on) + np.where(c.x < -19, c.z - 6.9, 9), 9 * (1 - on) + d - .45, wide=.08)
    def body(c):
        sheet(c); up, side = roof(c), wall(c); y = np.abs(c.y)
        c.lay(step(-.1, -.5, c.N[:, 2]) * .6, DEEP * .8)                # below it is darker
        joints(c, *[c.x - x for x in RIBS], np.where(c.x < 12.6, y - 1.55, 9) + 9 * (1 - up), np.where(side > .5, c.z - 5.9, 9)); tones(c, RIBS, np.where(c.z < 5.9, 0, np.where(up > .5, 2 + (y < 1.55), 1)) + 4 * (c.y > 0)); c.lay(step(1.5, 1.4, y) * up * step(12, 11.6, c.x) * step(-13.3, -12.9, c.x) * .55, DEEP * .9)                        # one walks on the roof
        d = np.abs(outside(c.x - 8.9, c.z - 6.1, 1.35, 2.3)); c.col = c.col * (1 - .5 * np.exp(-(d / .1) ** 2) * side)[:, None]
        # The bird on the shoulder, seen from above and from the side
        down = np.where(c.z < 7.7, 10.05 - c.z, np.where(y < 1.9, y - 1.9, 1.5 * np.arctan2(y - 1.9, c.z - 7.7))); c.lay(step(.06, -.06, wings(c.x + 2.8, 1.15 - down)) * step(.02, .08, c.N[:, 2]), CREAM * 1.3)
        # Before the tail a band in the army's colour goes over roof and shoulders
        c.lay(band(-10.8, -9.75, c.x, .05) * step(7.5, 7.6, c.z), ARMY, team=True)
        # The ramp at the back
        back = step(-.25, -.4, c.N[:, 0]) * step(-15.4, -15.7, c.x) * step(9.5, 9, c.z); door(c, back)
        if hurt:
            torn(c, (5.4, 3.1, 8), (0, .8, .6), [(-3, -.1), (-1.8, 1.2), (-.2, .7), (.9, 1.5), (2.8, .4), (2, -1), (.5, -.7), (-.9, -1.5)], seed=8); torn(c, (-7.4, -3.1, 7.8), (0, -.8, .6), [(-2.7, .5), (-.7, 1.5), (.7, .9), (2.4, .4), (1.2, -1.3), (-.3, -.7), (-1.5, -1.2)], seed=3); torn(c, (-4.6, 1.7, 9.2), (0, .25, 1), [(-1.9, .2), (-.8, .9), (.4, .6), (1.8, .8), (1.3, -.5), (.1, -.9), (-1, -.5)], seed=4, raw=1.3, skin=GREASE * 1.25, shreds=1);
        if hurt: torn(c, (-5.2, 3.4, 5.9), (0, 1, .1), [(-2.2, .3), (-1, 1.1), (.6, .7), (1.9, 1.1), (2.4, -.2), (.9, -.9), (-.9, -.6)], seed=31, raw=1.2, skin=GREASE * 1.25, shreds=1); torn(c, (5.4, -3.4, 6.3), (0, -1, .1), [(-2.3, -.2), (-1, .9), (.5, .6), (1.9, 1), (2.1, -.4), (.4, -1), (-1.2, -.7)], seed=33, raw=1.2, skin=GREASE * 1.25, shreds=1); torn(c, (11.6, -3.3, 5.2), (0, -1, 0), [(-1, .2), (0, .8), (1, .2), (.2, -.8)], ribs=.9, seed=35, raw=1, skin=GREASE * 1.25, shreds=1)
        sooted(c)
    rows = [(-22.3, 2.2, 5.7, 9, 1.1, .3), (-21.3, 2.5, 4.7, 9.1, 1.2, .4), (-18.6, 2.95, 3.5, 9.2, 1.4, .6), (-15.2, 3.3, 2.15, 9.2, 1.5, .7), (-10, 3.4, 2.1, 9.2, 1.5, .7), (-3, 3.4, 2.1, 9.2, 1.5, .7), (4, 3.4, 2.1, 9.2, 1.5, .7), (11, 3.4, 2.1, 9.2, 1.5, .7),
            (12.8, 3.37, 2.1, 9.18, 1.4, .8)]
    v.on('CHASSIS'); v.add(long_body(rows), body)
    def glint(c):
        """A round window: a dark ring, below in the pane the bright sky that it mirrors."""
        q = np.hypot(c.b, c.c); c.lay(c.all, DEEP * .85); c.lay(.4 * step(-.1, -.5, c.c) * step(.5, .6, q), LIGHT); on = step(.57, .53, q); c.lay(on, GLOOM * .8); low = on * band(-.45, .02, c.c + .22 * np.abs(c.b), .12); c.lay(low, PANE * (.4 if hurt else 1.2)); c.rough = np.where(on > .5, .5, c.rough); c.bare = c.all; sooted(c, .6)
    porthole(v, [(x, 3.4, 7.05) for x in ((-10, -1.3, 8.9) if hurt else (-10, -5.6, -1.3, 3, 8.9))], .54, glint)

    # The nose, a hard wedge: two slanted cheeks, and before them the front with a brow, a narrow row of bright panes, and a slanted plate with pale stripes
    def cheek(c):
        sheet(c); side = step(.3, .45, np.abs(c.N[:, 1])); joints(c, np.where(side > .5, c.z - 5.55, 9) + 9 * (c.x < 14.2)); c.lay(step(-.1, -.5, c.N[:, 2]) * .6, DEEP * .8)
        for o, low, high in (([(14, 6.2), (13.75, 7.45), (14.3, 7.45), (15.35, 6.2)], 6.1, 7.6), ([(14.75, 3.7), (14.6, 5.15), (16, 5.15), (16.9, 3.7)], 3.5, 5.3)): d = figure(o, c.x, c.z); window(c, side * step(.05, -.05, d), side * step(.3, .2, d), low, high); c.lay(side * step(.02, -.1, d) * band(-.1, .32, c.z - low - .35 - .5 * (c.x - o[0][0]), .1), PANE * (.5 if hurt else 1.05))
        sooted(c)
    ring_ = lambda z, *q: [(x, s * y, z) for s, r in ((1, q), (-1, q[::-1])) for x, y in r]
    v.add(solid([ring_(2.2, (12.3, 2.55), (14.7, 2.5), (15.8, 1.75)), ring_(3, (12.3, 3.44), (14.8, 3.42), (17.2, 1.95)), ring_(5.2, (12.3, 3.44), (14.3, 3.42), (17.6, 2)), ring_(7.75, (12.3, 3.44), (13.4, 3.42), (14.82, 2.1)), ring_(9.02, (12.3, 2.45), (13.1, 2.42), (13.5, 2))], .2), cheek)
    def front(c):
        sheet(c); y = np.abs(c.y); up, ahead = c.N[:, 2], c.N[:, 0]; screen = step(.2, .3, up) * step(6.85, 6.95, c.z) * step(.2, .4, ahead); plate = step(.5, .6, up) * step(15.7, 15.8, c.x)
        d = np.max([7.12 - c.z, c.z - 8.42, y - 2.1], 0); post = np.min([y, np.abs(y - 1.06)], 0) - .12; on = screen * step(.05, -.05, d) * step(-.04, .04, post); c.lay(screen, DEEP * .75); c.lay(.6 * screen * band(.02, .2, d, .07), LIGHT * 1.1)
        t = np.clip((c.z - 7.12) / 1.3, 0, 1); which = np.digitize(c.y, (-1.06, 0, 1.06)); share = np.array((.42, 1., .5, .88))[which]; c.lay(on, mix(np.broadcast_to(GLOOM, c.col.shape), PANE * 1.3, share * step(1, .3, t + .18 * np.sin(c.y * 3)))); c.rough = np.where(on > .5, .45, c.rough); c.bare = np.maximum(c.bare, on)
        for k in (.42, 1.12, 1.72): c.lay(.6 * plate * band(k - .1, k + .1, y, .12) * band(16, 18.1, c.x, .15), LIGHT * 1.45)          # the stripes
        joints(c, np.where(plate > .5, c.x - 17.1, 9), wide=.08); c.lay(step(.8, .9, ahead) * step(.3, .22, np.abs(np.abs(c.y) - 1.25)) * step(.2, .12, np.abs(c.z - 4.15)), CREAM * 1.5); c.lay(step(-.1, -.5, up) * .6, DEEP * .8)
        if hurt: torn(c, (17, .9, 5.9), (.6, 0, .8), [(-1, .2), (-.3, .9), (.5, .5), (.9, -.2), (.2, -.9), (-.6, -.5)], ribs=.8, seed=14, raw=1.1, skin=GREASE * 1.25, shreds=1); cracks(c, on * step(1.06, 1.2, c.y), c.y, c.z, 1.6, 7.7, 1.2); gone = on * (which == 1); c.lay(gone * step(.5, .65, cloud(np.c_[c.y, c.z, c.y * 0], 1.4, 7, 2) + .3), CHAR * .6); c.rough = np.where(gone > .5, 1, c.rough)
        sooted(c)
    v.hull([(13.3, 9), (13.85, 9.08), (15.75, 6.9), (18.35, 4.9), (18.15, 3.4), (16, 2.4), (13.3, 2.3)], [2.2, 2.25, 2.3, 2.05, 2, 2.2, 2.3], front, w=.2)
    v.hull([(12.5, 9.5), (14.3, 9.22), (14.62, 8.76), (14.2, 8.55), (12.5, 8.8)], [2.3, 2.42, 2.42, 2.35, 2.35], lambda c: (sheet(c), c.lay(.5 * step(.5, .8, c.N[:, 2]), LIGHT * 1.05), c.lay(step(-.2, -.5, c.N[:, 2]), DEEP * .4), sooted(c)), w=.18)          # the brow
    if hurt:                                                             # the ramp has fallen open and hangs askew
        def ramp(c): c.lay(c.all, DEEP * .8); c.lay(.8 * step(.35, .6, cloud(c.P, .4, 45, 2)), CHAR * 1.6); c.col = c.col * (1 - .35 * np.exp(-((c.a * 1.1 % 1 - .5) / .16) ** 2))[:, None]; c.lay(np.exp(-(c.edge / .2) ** 2) * .6, GREASE)
        v.box((-7, 0), (-2.2, 2.2), (-.15, .15), ramp, at=[put((-15.4, 0, 2.5), turned(('x', 9), ('y', 8), ('z', 3)))])

    v.box((-22.42, -22.1), (-1.95, 1.95), (5.62, 5.92), LIP * (.5 if hurt else 1.5), w=.05)          # the lower edge of the door, on which it turns
    for y in (-1.3, 0, 1.3): v.round([(-.24, .17), (.24, .17)], put((-22.2, y, 5.6), LEFT), STEEL * .8, 8, w=.04, fine=.5)

    # The tower over the cockpit, the tall one at the tail with a star on each side, and the shaft between them along the roof
    def fore(c):
        sheet(c); side = wall(c); joints(c, c.z - 10.9, np.where(side > .5, c.x - 11.2, 9)); c.lay(step(.9, .97, c.N[:, 2]) * .6, LIGHT); front = step(.5, .7, c.N[:, 0]); d = np.maximum(np.abs(c.y) - .75, np.abs(c.z - 11.6) - .45); c.lay(front * step(.05, -.05, d), DARK); c.lay(front * band(.02, .18, d, .05), LIP); mark = step(.05, -.05, star(c.x - 10.3, c.z - 11.3, .85)) * side; c.lay(mark * (.5 if hurt else 1), CREAM * 1.6); c.spared = mark * .5; sooted(c)
    v.add(tower([(8.9, 6.9, 14.2, 1.75, 1.4, .6), (10.4, 7.1, 14, 1.6, 1.3, .6), (12.5, 7.4, 13.4, 1.35, 1.1, .6)]), fore)
    FOOT = [(8, -22.4, -11.2, 2.2, 1.9, .5), (10.5, -22.45, -11.9, 1.85, 1.6, .5), (12.5, -22.4, -12.7, 1.5, 1.3, .5), (14, -22.2, -13.6, 1.25, 1.1, .5)]; crown = lambda x: 1.1 - .25 * np.abs(x + 17.3)
    def tail(c):
        sheet(c); side = wall(c); y = np.abs(c.y); joints(c, np.where(side > .5, c.x + 20.9, 9), np.where(side > .5, c.x + 14, 9), np.where(c.x < -14, c.z - 10.3, 9) + 9 * (c.N[:, 0] < -.7))
        behind = step(-.7, -.85, c.N[:, 0]); c.lay(step(.9, .97, c.N[:, 2]) * .6, LIGHT); c.lay(.5 * step(-20.5, -22.2, c.x) * band(8.8, 11, c.z, .6) * (1 - behind), SOOT); rim = outside(c.x + 17.6, c.z - 12.5, 2.65, 1.3, .5)
        if hurt: c.lay(side * band(-.3, .55, rim - .7 * (cloud(c.P, 1.1, 51, 2) - .5), .1), GREASE * 1.15); c.lay(side * band(-.3, .14, rim - .4 * (cloud(c.P, 1.4, 52, 2) - .5), .06), NAKED * 1.25); c.spared = side * band(-.4, .6, rim, .1); c.lay(step(.05, -.05, rim) * (1 - side), CHAR * 1.6)
        if hurt: torn(c, (-22.3, .75, 12.2), (-.93, .36, .02), [(-.9, .3), (-.3, 1.3), (.5, .7), (.9, -.3), (.2, -1.2), (-.6, -.7)], ribs=.7, seed=71, raw=1.1, skin=GREASE * 1.3, lip=.9, shreds=1); torn(c, (-14.9, .5, 15), (.15, .25, .95), [(-1.4, .1), (-.4, .8), (.7, .5), (1.5, .1), (.6, -.7), (-.6, -.6)], ribs=.7, seed=73, raw=1.1, skin=GREASE * 1.3, lip=.9, shreds=1)
        sooted(c); door(c, behind); c.lay(behind * band(-.08, .08, y - .6, .05) * band(10.4, 13.7, c.z, .1) * (.35 if hurt else .75), LIP * 1.15)
    if not hurt:
        v.add(tower(FOOT, crown), tail)
        # Two broad chevrons that point ahead, high on the tower, as large and as bright as what one knows there. No number, and no bars that look like one: nothing is written on our vehicles
        for s in (1, -1):
            M = put((0, s * 1.555, 13.02), turned(('x', 90 if s < 0 else -90), ('x', s * 6.4)))
            for x in (-15.05, -17.1): decal(v, [(x, 0), (x - 1.15, 1.22), (x - 2.2, 1.22), (x - 1.05, 0), (x - 2.2, -1.22), (x - 1.15, -1.22)], M, lambda c: (c.lay(c.all, WHITISH * 1.05), c.lay(.16 * step(.4, .6, cloud(c.P, .8, 15, 2)), LIGHT)), .6, fine=1.2)
    else:
        # Hit, it is open: one looks through a great hole on each side at the gearbox, the frames and the pipes; the sheet metal stands out round it, bare and bright, and round that it is still green
        def cut(z, x0=None, x1=None): r = [np.interp(z, [q[0] for q in FOOT], [q[k] for q in FOOT]) for k in range(1, 6)]; return (z, r[0] if x0 is None else x0, r[1] if x1 is None else x1, r[2], r[3] if x1 is None else .12, r[4] if x0 is None else .12)
        for part in ([FOOT[0], FOOT[1], cut(11.3)], [cut(z, x0=-15.1) for z in (11.1, 12.5, 14)], [cut(z, x1=-20.1) for z in (11.1, 12.5, 14)]): v.add(tower(part), tail)
        v.add(tower([cut(13.75), FOOT[3]], crown), tail)
        v.box((-20.6, -14.6), (-.62, .62), (11, 14.2), lambda c: (c.lay(c.all, CHAR), c.lay(.35 * band(.35, .65, cloud(c.P, 1.2, 3, 2), .05), GREASE)), w=.05)
        bright = lambda c: (c.lay(c.all, NAKED * 1.2), joints(c, (c.a * 1.6 % 1 - .5) / 1.6, wide=.12, deep=.6), c.lay(.6 * step(-.2, -.8, c.N[:, 2]), CHAR))
        v.round([(0, .2), (.1, .5), (1.5, .5), (1.7, .34), (2.7, .34), (2.8, 0)], put((-19.2, .82, 12), turned(('y', -7))), bright, 10, w=.05, both=True); v.round([(0, 0), (0, .42), (.5, .42), (.55, .22), (.9, .2)], put((-16.4, .75, 12.8), LEFT), lambda c: (c.lay(c.all, STEEL * 2), c.lay(step(.3, .2, np.hypot(c.b, c.c)), CHAR)), 10, w=.04, both=True)
        v.tube([(-19.9, .95, 13.5), (-18.6, 1.1, 13.1), (-17.4, 1.05, 13.4), (-15.4, .95, 13.1)], .14, NAKED * 1.25, both=True); v.tube([(-17, .9, 11.5), (-16.3, 1.2, 11.9), (-15.3, 1, 11.7)], .11, rgb(170, 112, 62), both=True)
        for x, lean in ((-18.9, 8), (-16.9, -14)): v.box((-.11, .11), (-.1, .1), (-1.3, 1.3), NAKED * 1.1, at=[put((x, 1.28, 12.5), turned(('y', lean), ('x', 7)))], w=.03, both=True, fine=.7)
        def tongue(c): out = step(-.3, .3, c.LN[:, 1]); c.lay(c.all, mix(np.broadcast_to(NAKED * 1.35, c.col.shape), STEEL * 1.2, step(.4, .62, cloud(c.P, 1.3, 43, 2)))); c.lay(.7 * step(.45, .0, c.c) * (c.LN[:, 2] > -.5), STEEL * .5); c.lay(out * step(.3, .5, cloud(c.P, .9, 41, 2)), GREEN * .75)
        for s in (1, -1):
            for x, z, wide, long, turn, bend, curl in ((-19.5, 11.3, 1.5, 1.3, 20, 35, 45), (-17.9, 11.25, 1.9, 1, -12, 75, 40), (-15.9, 11.3, 1.6, 1.5, -8, 40, 50), (-15.05, 12.4, 1.7, 1.3, -80, 48, 35), (-20.2, 12.6, 1.6, 1.2, 96, 55, 30), (-19.2, 13.8, 1.7, 1.1, 158, 40, 45), (-17.4, 13.85, 1.6, .9, 178, 70, 30), (-15.7, 13.8, 1.5, 1.2, 205, 50, 40)):
                petal(v, (np.eye(4) if s > 0 else FLIP) @ put((x + (.5 if s < 0 else 0), 1.72 - (z - 11.3) * .16, z)), wide, long, turn + (9 if s < 0 else 0), bend * (1 if s > 0 else 1.15), tongue, curl=curl, fine=.8)
    def shaft(c): sheet(c); c.lay(c.all * .5, LIGHT); joints(c, (c.x + 2.5) % 5 - 2.5); sooted(c)
    v.add(long_body([(-12.5, .75, 9, 9.6, .25, .1), (7.5, .75, 9, 9.6, .25, .1)]), shaft)

    # Flat slanted skirts low on both sides, which grow out of the hull and carry the wheels: a stripe along their upper edge and a flat slanted corner in front have the army's colour
    def skirt(c):
        sheet(c); up, ahead = c.N[:, 2], c.N[:, 0]; side = step(.75, .85, np.abs(c.N[:, 1])); face_ = side * step(3.15, 3.25, c.z); joints(c, *[np.where(side + step(.3, .5, up) > .4, c.x - x, 9) for x in (5.6, 1, -4.5, -10)], np.where(side > .5, c.z - 3.1, 9)); tones(c, (-10, -4.5, 1, 5.6), c.y > 0, .06); c.lay(step(-.3, -.6, up) * .6, DEEP * .8); c.lay(step(3.1, 3., c.z) * .35, DEEP)
        for x, z in ((-12.4, 4.4), (-7, 4.3), (-1.8, 4.5), (3.4, 4.35), (7.6, 4.4)): d = np.abs(outside(c.x - x, c.z - z, .46, .4, .1)); c.lay(face_ * step(.03, -.03, outside(c.x - x, c.z - z, .46, .4, .1)), DEEP * .85); c.lay(face_ * band(.0, .12, d, .04) * step(0, .1, c.z - z + .2), LIGHT * .98)          # flaps
        for x in (-9.6, -2.9, 6.2): c.lay(face_ * step(.04, -.02, np.maximum(np.abs(c.x - x) - .5, np.abs(c.z - 5) - .08)), LIP * 1.2)
        c.lay(band(5.66, 5.93, c.z, .03) * step(.35, .5, up) * step(-14.9, -14.8, c.x), ARMY, team=True); c.lay(step(.4, .5, ahead) * step(3.5, 3.56, c.z), ARMY, team=True)
        if hurt: torn(c, (-1, 4.5, 4.5), (0, .9, .4), [(-2.2, .1), (-.7, .8), (.8, .4), (2.2, .6), (1.3, -.7), (-.5, -.8)], ribs=.9, seed=41, raw=1.1, lip=1); torn(c, (4.6, -4.5, 4.5), (0, -.9, .4), [(-1.9, .1), (-.6, .8), (.8, .3), (2, .5), (1.2, -.8), (-.5, -.7)], ribs=.9, seed=43, raw=1.1, lip=1)
        sooted(c)
    def across(x, lean): return [(x - lean * (y - 3.2), y, z) for y, z in ((3.1, 6.05), (3.42, 6.05), (3.82, 5.72), (4.97, 3.1), (4.97, 2.5), (4.5, 2.2), (3.1, 2.2))]
    for s in (1, -1) if hurt else (1,): v.add(solid([[(x, s * y, z) for x, y, z in across(x, lean)] for x, lean in ((-15.6, -.5), (10.7, .95))], .09), skirt, both=not hurt)          # hit, each side has a picture of its own
    for x in (4.3, -15.2): gear(v, (x, 4.1, .95), 1.02, 1.1, (x + .3, 3.8, 2.7), both=True, leg=.26, paint=STEEL * 1.3)

    # An engine to each side of the tail: its housing in the army's colour, a round dark screen before its mouth, a grey pipe behind
    def housing(c, burnt=False):
        sheet(c); c.lay(band(-18.6, -15.1 if hurt else -15.7, c.x, .05), ARMY, team=True); joints(c, c.x + 17.4, c.x + 16.1, wide=.12); c.lay(step(-14.3, -14.2, c.x), LIP); c.lay(step(.9, .84, np.hypot(np.abs(c.y) - 3.6, c.z - 9.9)) * step(.8, .9, c.N[:, 0]), CHAR); burnt and c.lay(step(-15.85, -15.75, c.x + .25 * (cloud(c.P, 1.5, 6, 1) - .5)) * step(.5, .3, c.N[:, 0]), NAKED * 1.1); burnt and c.lay(step(.5, .7, c.N[:, 0]) * step(.16, .24, 1.35 - np.hypot(np.abs(c.y) - 3.6, c.z - 9.87)), CHAR); sooted(c)
    def arm(c): sheet(c); joints(c, c.x + 16.4, wide=.09); c.lay(.5 * step(.8, .95, c.N[:, 2]), LIGHT); c.lay(.5 * step(.5, .8, c.N[:, 0]), LIGHT * 1.05); sooted(c)
    for s in (1, -1):          # a thick arm holds it on the tower and on the shoulder of the body
        v.add(solid([np.array([(x + (.5 if z < 9 else 0) * (x > -16) * -1, s * y, z) for y, z in ((1.1, 11.25), (2.5, 11.05), (3.1, 10.4), (3.3, 8.6), (3.15, 7.6), (1.1, 7.6))]) for x in (-18.5, -14.35)], .14), arm)
        burnt = hurt and s < 0; v.on('HOUSECOLOR01')
        pod = [(-18.9, 1.0, 8.95, 10.85, .9, .9), (-18.3, 1.38, 8.55, 11.2, .9, .9)] + ([(-15.7, 1.38, 8.55, 11.2, .9, .9)] if burnt else [(-15.1, 1.38, 8.55, 11.2, .9, .9), (-14.2, 1.12, 8.8, 11, 1.05, 1.05), (-13.9, 1.05, 8.87, 10.93, 1, 1)])
        v.add(long_body(pod, side=[3.6 * s] * len(pod), mid=False), lambda c, burnt=burnt: housing(c, burnt))
        v.on('CHASSIS')
        if burnt: v.round([(-.2, 0), (-.1, .7), (.8, .85), (.9, .6), (1.8, .6), (1.9, .8), (3.38, .8), (3.46, 0)], put((-17.3, 3.6 * s, 9.9)), lambda c: (c.lay(c.all, STEEL * .55), c.lay(np.exp(-(c.edge / .2) ** 2) * .6, GREASE * 1.2)))          # its front housing is gone, and one sees the engine
    def pipe(c): c.lay(c.all, STEEL * (.7 if hurt else 1.2)); c.lay(step(.9, .2, c.a) * .7, SOOT); c.lay(step(.6, .52, np.hypot(c.b, c.c)), CHAR)
    v.round([(.5, 0), (.5, .5), (0, .6), (0, .78), (2.2, .92), (2.3, 0)], put((-21, 3.6, 9.9)), pipe, both=True)
    v.round([(0, .72), (.35, .6), (.6, .3), (.65, 0)], put((-13.9, 3.6, 9.9)), rgb(44, 46, 44), both=True, cols=12)

    if air:                                                              # at each side an armoured box with slits, from which the men inside shoot, and two hoops over the roof that hold them
        v.on('BUNKER01')
        def plate(c):
            c.lay(c.all, camo(c, SAND, SAND * 1.16, SAND * .84, .14, 7, .8)); c.lay(.5 * np.exp(-(c.edge / .3) ** 2), SAND * 1.3); out = step(.8, .95, np.abs(c.N[:, 1])); d = np.min([np.maximum(np.abs(c.x - x) - 2.5, np.abs(c.z - 4.9) - .5) for x in (-6.9, -.4)], 0)
            c.lay(out * step(.05, -.05, d), CHAR); c.rough = np.where(out * (d < 0) > .5, 1, c.rough); c.lay(out * band(.06, .34, d, .06), SAND * 1.45); joints(c, np.where(np.abs(c.N[:, 1]) < .99, c.x + 3.65, 9)); rivets(c, [(x, y * 4.72, 7.18) for x in (-9.6, -6.6, -.8, 2.3) for y in (1, -1)], .3)
            if hurt: torn(c, (-.6, 4.9, 6.9), (0, .8, .6), [(-2.3, .2), (-1.1, 1), (.3, .6), (1.7, 1.1), (1.9, -.3), (.6, -1.1), (-.9, -.7)], seed=61, raw=1.4, skin=STEEL * 1.3, lip=1); torn(c, (-6, -4.9, 6.9), (0, -.8, .6), [(-2.1, -.1), (-1, .9), (.5, .7), (2, .9), (1.5, -.6), (.2, -1), (-1.2, -.8)], seed=63, raw=1.4, skin=STEEL * 1.3, lip=1); smoke(c, (-1, 4.9, 6.6), 9, 2.5, .95); smoke(c, (-5.6, -4.9, 6.6), 6, 2.5, .95)
            sooted(c, .55)
        for s in (1, -1):
            at = put() if not (hurt and s < 0) else put((0, .3, 0)) @ hinged((-9, -4.4, 7), ('y', -3.5), ('x', -4))
            v.add(solid([np.array([(x, s * y, z) for y, z in ((3.1, 7.5), (4.4, 7.5), (5.35, 6.2), (5.35, 3.2), (4.6, 2.1), (3.1, 2.1))]) for x in (-10.3, 3)], .2), plate, at=at)
            for x in (-8.4, -1.9): v.round([(0, 0), (0, .36), (1.3, .36), (1.35, .24), (2.9, .24), (2.9, 0)], at @ along((x, 5 * s, 4.95), (x + 2.8, 5.62 * s, 4.85)), lambda c: (c.lay(c.all, rgb(140, 142, 134)), c.lay(step(1.55, 1.5, c.a), rgb(48, 48, 46)), c.lay(step(2.65, 2.7, c.a), CHAR)), cols=8, w=0)
        def hoop(c): c.lay(c.all, SAND * 1.08); w = np.arctan2(c.z - 6.9, np.abs(c.y)) * 8 / np.pi; d = np.hypot((w % 1 - .5) * 1.5, c.x + 8.3 if c.x.mean() < -4 else c.x - 1); c.lay(step(.25, .18, d) * step(.45, .7, np.abs(c.N[:, 1:]).max(1)), CHAR); c.lay(.4 * np.exp(-(c.edge / .2) ** 2), SAND * 1.35); sooted(c, .55)
        for x in (-8.3, 1): v.add(arch(x, 3.95, 9.62, 6.9, .42, .95, 14, 2.9), hoop); v.box((x - .8, x + .8), (3.85, 4.75), (7.3, 7.72), hoop, w=.1, both=True)          # two round hoops lie close over the back; their feet stand on the boxes

    # The rotors: a broad green cap like a lid, which stands on a dark collar on its tower. Beside it the roots of the blades, and from there on the game's blur; on a hit one they are snapped off unlike, which one sees when it lies dead and nothing turns any more
    def root(c, far): c.lay(c.all, BLADE * .82); c.lay(step(-.4, -.25, c.b - far + .3 * (cloud(c.L, 2.5, 5, 1) - .5)) * hurt, NAKED * .7)
    def cap(c):
        sheet(c); q, a = np.hypot(c.b, c.c), np.arctan2(c.c, c.b) * 3 / np.pi; c.lay(c.all * .45, DEEP); c.lay(step(.95, .7, q) * step(.3, .4, c.a) * .5, LIGHT); joints(c, q - 1.05, wide=.09); d = np.hypot(((a + .5) % 1 - .5) * np.pi / 3 * q, q - 1.36); c.lay(step(.17, .1, d) * step(.2, .3, c.N @ up), DARK); c.lay(step(.02, -.1, c.a), STEEL * .5)
        if hurt: c.col = c.col * .8; c.lay(.8 * step(.5, .68, cloud(c.P, .5, 91, 2)), CHAR * 1.5)
    v.on('CHASSIS')
    for (x, y, z), low in ((FORE, 12.35), (AFT, 14.3)): v.round([(low, .95), (low + .25, .95), (low + .35, .74), (z - .3, .68)], put((x, y, 0), UP), lambda c, z=z: (c.lay(c.all, STEEL * .62), joints(c, c.a - z + .75)), 10, w=.04)
    for part, at, way, lean in (('PROPELLER01', V(*FORE) + V(.065, .015, 0) * air, 1, 5), ('PROPELLER02', AFT, -1, 0)):
        M = put(at, turned(('y', lean))); up = M[:3, 2]; v.on(part, turns=True); head(v, M, [(-.42, 0), (-.42, 1.15), (-.25, 1.55), (.06, 1.62), (.3, 1.1), (.44, .55), (.46, 0)], 3, (5.9, 3.2, 4.4) if hurt else 4.6, 1.15, 0, way, root, cap)
    return v

def various(hurt=False): from vehicles import brought; return brought.chinook(make(hurt), hurt)
