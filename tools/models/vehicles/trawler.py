# The fishing trawler: a blue hull high ahead and low behind, a white house in the bow, two tall poles, and on the working deck the great drum with its net between two slanting arms.
# Civilian: it wears no army's colour. Nothing of it moves in the game.
from vehicles.boats_parts import *

REPLACES, DAMAGED = 'cvtrowler', ['cvtrowler_d', 'cvtrowler_d1']
BLUE, NAVY, BOOT, DECK, WORN, WHITE, ROOF, BROWN, NET, ORANGE, HOLE, STEEL_ = rgb(52, 82, 104), rgb(32, 47, 60), rgb(120, 60, 46), rgb(106, 126, 128), rgb(132, 148, 146), rgb(206, 205, 198), rgb(168, 170, 168), rgb(112, 74, 46), rgb(66, 104, 86), rgb(222, 112, 46), rgb(20, 21, 22), rgb(112, 112, 108)
RIM = rgb(150, 152, 146)
RUSTY, FLAKED, TWINE, FADED = rgb(122, 68, 40), rgb(84, 56, 44), rgb(112, 88, 60), rgb(150, 96, 66)
PLAN = [(0, -27.9, 8.9), (1, -20, 9.6), (2, -10, 10.3), (3, 0, 10.7), (3.001, 0, 10.7), (4, 7, 10.3), (5, 13, 9.3), (6, 18, 7), (7, 22.4, 3.9), (8, 25, 1.6), (8.6, 26.4, 0)]

def make(hurt=False):
    def white(c): c.lay(c.all, mix(np.broadcast_to(WHITE, c.col.shape), ROOF, c.roof)); c.lay(.4 * step(.48, .66, cloud(c.P, .2, 3, 3)) * c.roof, WHITE); c.lay(.5 * c.roof * step(.52, .7, cloud(c.P, .26, 28, 3)), rgb(142, 122, 100)); rain(c, c.z.max() if len(c.z) else 0, rgb(134, 84, 52), .62, 4.5, wide=.9); dark(c, .22, step(.45, .7, cloud(c.P, .16, 18, 3))); c.lay(.4 * np.exp(-(c.edge / .5) ** 2) * step(.5, .66, cloud(c.P, .4, 8, 2)), rgb(140, 84, 48))
    v = Ship(white, hurt=hurt, reach=4.); v.on('CHASSIS'); s = np.r_[0, 1, 2, 3, 3.001, 4:8.1:.5, 8.6]; way = curve(PLAN, s)
    if hurt: v.smoke, v.burns, v.wounds = .16, [(11, 0, 17, 6, 1.5), (-4, 2, 9.6, 6, 1.5), (-20, 2, 11, 5, 1.3), (-8, 10, 6, 5, 1.8), (9, -10, 8, 5, 1.7)], [(-5, 2.5, 9.5, 2), (12.4, -1, 18.6, 1.3), (-9, 10.3, 5.5, 1.7), (8, -10, 8, 1.8), (-22, -4, 9.5, 1.4), (4, -4.9, 13.6, 1.2)]
    ahead = s > 3.0005; f = np.clip(way[:, 0], 0, 27) / 26.4; rim = np.where(ahead, 13.1 + .5 * f, 9.9); top = np.c_[way, rim]; low = lambda x: np.where(x > 2, 2 + (x - 2) * .6, x)
    keel, bend = np.c_[low(way[:, 0]), way[:, 1] * (.74 - .25 * f), np.full(len(s), -1.3)], np.c_[way[:, 0] * .45 + low(way[:, 0]) * .55, way[:, 1] * (.97 - .18 * f), np.full(len(s), 4.2)]
    def side(c):          # blue that the sea has eaten: what is left of it is dark, and rust comes through along the rubbing strips, below the drains and at the seams
        c.lay(c.all, mix(np.broadcast_to(NAVY * 1.45, c.col.shape), BLUE * 1.15, step(2, 9, c.z) * step(.35, .65, cloud(c.P * V(.5, 1, 1), .16, 2, 3)))); c.lay(.7 * step(.56, .66, cloud(c.P * V(.45, 1, 1), .3, 5, 3)), BLUE * 1.75); c.lay(step(1.3, 1, c.z + 1.2 * (cloud(c.P, .3, 6, 2) - .5)), BOOT * 1.1); h = c.z - 3.4 * step(4, 30, c.x); wear_ = cloud(c.P * V(.55, 1, 1), .34, 15, 3)
        c.lay(band(6.9, 7.7, h, .06) * (.3 + .6 * step(.58, .44, wear_)), rgb(138, 142, 138)); dark(c, .34, sum(line(c.x - x, .16) for x in (-16, -6, 0, 10, 18)) + line(h - 6.75, .14))
        rust = np.maximum(.95 * np.exp(-((h - 6.5) / 1.3) ** 2), np.exp(-((c.z - np.interp(c.x, [-.3, .3], [9.5, 12.9])) / 1.1) ** 2)) + .55 * np.max([np.exp(-((c.x - x) / .9) ** 2) for x in (-16, -6, 0, 10, 18)], 0) + .8 * step(3.4, .6, c.z); k = step(.64, .9, wear_ * 1.1 + .3 * rust); c.lay(.85 * k, mix(np.broadcast_to(RUSTY * 1.02, c.col.shape), FLAKED, step(.4, .62, cloud(c.P, .6, 25, 2))))
        for x in (-24, -19, -11, -3, 5, 14): d = np.abs(c.x - x + .5 * (cloud(np.c_[c.z * .5, 0 * c.z + x, 0 * c.z], 1, 8, 2) - .5)); z = 9.3 if x < 0 else 9.9; c.lay(.8 * step(1.1, .15, d * (1 + .12 * (z - c.z))) * step(z - 6.5, z - .5, c.z) * (c.z < z), RUSTY * 1.15); c.lay(step(.62, .5, np.hypot((c.x - x) * .7, c.z - z)), HOLE)          # drains
    flare = bend * .5 + top * .5 - V(.4, .25, 0) * f[:, None] ** 2
    for a, b in ((0, 4), (4, len(s))): v.add(shell([keel[a:b], bend[a:b], flare[a:b], top[a:b]], False), side, both=True, keep=True)
    stem(v, [keel, bend, flare, top], .32, .16, lambda c: (side(c), dark(c, .12, c.all)), head=.1)
    v.add([face(np.array([(-27.9, 8.9, 9.9), (-27.9, 8.6, 4.2), (-27.9, 6.6, -1.3), (-27.9, -6.6, -1.3), (-27.9, -8.6, 4.2), (-27.9, -8.9, 9.9)]), V(-1., 0, 0))], side, keep=True)
    for a, b, deep, colour in ((0, 4, .6, RIM), (4, len(s), (rim[4:] - 9.35)[:, None], RIM)): edge, inner = rail(top[a:b], .55, deep, bend[a:b]); v.add([edge], lambda c, k=colour: (c.lay(c.all, k), c.lay(.75 * step(.48, .6, cloud(c.P, .3, 12, 3)), RUSTY)), both=True, fine=.9); v.add([inner], lambda c: (c.lay(c.all, BLUE * 1.5), dark(c, .35, line(every(c.x, 3.2), .18)), dark(c, .3, step(10.6, 9.6, c.z))), both=True, fine=.7)
    v.add(strut([((-.02, 10.3, 3.9), (-.02, 10.62, 9.8))], .2, 4), side, both=True, keep=True); v.box((-.35, .25), (9.4, 10.7), (9.3, 13.3), RIM * .8, w=.1, both=True); v.box((-27.9, -27.3), (-8.9, 8.9), (9, 9.95), RIM, w=0)
    def planks(c):
        c.lay(c.all, mix(DECK * .9, WORN * .98, step(.38, .62, cloud(c.P * V(.5, 1, 1), .14, 4, 3)))); dark(c, .2, line(every(c.y, 6.2, 3.1), .14)); dark(c, .34, line(c.x + 17.2, .22) + line(c.x + .6, .25) + line(c.x + 9, .16)); c.lay(.5 * step(.54, .7, cloud(c.P, .24, 23, 4)), rgb(118, 80, 58)); dark(c, .4, step(.52, .68, cloud(c.P * V(.6, 1, 1), .2, 33, 3)))
        oil = np.hypot((c.x + 18.6) * .8, c.y) / 5.2 + .9 * (cloud(c.P * V(.5, 1, 1), .35, 43, 3) - .5); dark(c, .55, step(1.25, .55, oil)); c.lay(.45 * band(.85, 1.3, oil, .15) * step(.45, .6, cloud(c.P, .5, 44, 2)), RUSTY)          # grease, water and rust round the drum; rim_ = np.interp(c.x, way[:, 0], way[:, 1]) - np.abs(c.y); dark(c, .45, step(1.8, .5, rim_))
        q = np.maximum(np.abs(c.x + 5.6) - 3, np.abs(c.y) - 2.7); c.lay(.5 * step(.1, -.1, q), BROWN); dark(c, .5, line(q, .18)); dark(c, .4, step(.1, -.1, q) * line(every(c.y, 1.35), .1))
    v.add(deck(inwards(lower(top, flare, top[:, 2:] - 9.45), .35) + V(0, 0, .45), .45, (-27.6, 26.3), None, 3), planks)
    # ---- the house in the bow: its front is a wedge, over it a low box with panes all round
    nose = lambda x0, x1, x2, w, z: [(x1, -w, z), (x2, 0, z), (x1, w, z), (x0, w, z), (x0, -w, z)]
    def walls(c):
        white(c); scuttles(c, 13.6, 4.7, .72, rgb(120, 124, 122), at=7.2, on=np.abs(c.N[:, 1]) > .8); scuttles(c, 13.6, 3.6, .6, rgb(120, 124, 122), at=-4.5, on=c.N[:, 0] > .3); door(c, 0, 9.7, 2.2, 5, BROWN * 1.2, on=c.N[:, 0] < -.8); c.lay(step(10.7, 10.5, c.z) * c.wall, NAVY * 1.5)
    v.add(solid([nose(4.1, 16.4, 20, 4.5, 9.2), nose(4.1, 16.4, 19.8, 4.4, 16)], .16), walls); v.add(solid([nose(3, 16.9, 21, 5.3, 15.7), nose(3, 16.9, 21, 5.3, 16.3), nose(3.5, 16.5, 20.3, 4.8, 16.55)], .1), white)
    def panes(c): white(c); m = c.wall; b = np.maximum(16.95 - c.z, c.z - 18.1); d = np.where(np.abs(c.N[:, 1]) > .7, every(c.x, 1.75, .1), every(c.y, 1.75, .87)) - .17; k = m * step(.03, -.04, b) * step(-.04, .04, d); c.lay(k, mix(WINDOW * .8, WINDOW * 3, step(16.9, 18.1, c.z) ** 2)); c.glow += k[:, None] * LAMPLIGHT; c.rough = np.where(k > .5, .25, c.rough)
    tilt = hinged((9, 0, 16.5), ('x', 7), ('y', 3)) if hurt else None; v.box((8.6, 15.5), (-3.5, 3.5), (16.4, 18.5), panes, w=.12, at=tilt); v.box((8.1, 16.1), (-3.9, 3.9), (18.3, 18.75), ROOF * 1.05, w=.12, at=tilt)
    # ---- two poles with their stays, and booms along the deck
    def pole(c): c.lay(c.all, mix(np.broadcast_to(BROWN * .8, c.col.shape), STEEL_, step(.4, .6, cloud(c.P, .2, 3, 2)))); c.lay(band(26.6, 27.6, c.a, .05), WHITE)
    for y, turn in ((6.4, None), (-6.4, ('y', -68) if hurt else None)): M = put((4.6, y, 9.4), UP) if turn is None else hinged((4.6, y, 12.6), turn, ('z', 16)) @ put((4.6, y, 9.4), UP); v.round([(0, .7), (1.2, .55), (28.4, .3), (28.5, 0)], M, pole, 7, w=0, fine=.6); v.round([(21.3, .3), (21.5, .62), (22.2, .62), (22.4, .3)], M, STEEL_ * .7, 7, w=0, fine=.6)
    if not hurt: v.add(strut([((4.6, 6.4, 31.5), (4.6, -6.4, 31.5))], .2, 4), STEEL_ * .8, fine=.5); v.add(strut([((4.6, s_ * 6.4, 31), (-15.9, s_ * 2.9, 21.9)) for s_ in (1, -1)], .1, 3), HOLE * 2, fine=.4)
    # ---- the drum with the net, and its arms
    lean = hinged((-19.4, 0, 9.5), ('x', 17), ('z', 12)) if hurt else np.eye(4); M = lean @ put((-19.4, -2.2, 12.9), LEFT)
    def net(c): q = np.arctan2(c.b, c.c) * 3; c.lay(c.all, mix(TWINE * .8, TWINE * .42, step(.35, .65, cloud(np.c_[c.a * 1.6, np.cos(q / 3) * 4, np.sin(q / 3) * 4], .4, 3, 3)))); dark(c, .35, line(every(c.a + .3 * np.sin(q), .75), .14)); c.lay(step(.34, .2, np.hypot(every(c.a, 1.4, .4), every(q, 2.1))) * .7, FADED)
    v.round([(.5, 2.6), (1.4, 2.95), (3, 2.95), (3.9, 2.6)], M, net, 14, w=0, fine=1.3)
    def disc(c): q, a = np.hypot(c.b, c.c), np.arctan2(c.b, c.c); c.lay(c.all, BROWN * .82); c.lay(.6 * step(.45, .62, cloud(c.P, .5, 3, 2)), HOLE * 2); c.lay(.5 * step(.56, .68, cloud(c.P, .6, 13, 2)), RUSTY * 1.2); dark(c, .8, step(.28, .36, every(a, math.pi / 4) * q * .6) * band(1, 2.5, q, .1)); dark(c, .4, line(q - 3.1, .14)); c.lay(step(.75, .65, q), STEEL_)
    v.round([(0, 0), (0, 3.4), (.5, 3.4), (.5, 2.4)], M, disc, 14, w=.1); v.round([(0, 0), (0, 3.4), (.5, 3.4), (.5, 2.4)], lean @ put((-19.4, 2.2, 12.9), turned(('z', -90))), disc, 14, w=.1)
    for s_ in (1, -1): v.add(solid([[(-19.6 + .36 * (z - 9.2) + d, s_ * 2.75 + e, z) for d, e in ((-g, -.3), (g, -.3), (g, .3), (-g, .3))] for z, g in ((9.2, 1.1), (13, .75), (22.2, .4))], .12), lambda c: (c.lay(c.all, rgb(116, 108, 88)), c.lay(.75 * step(.46, .6, cloud(c.P, .35, 7, 3)), RUSTY * .9), c.lay(step(20.6, 20.8, c.z), HOLE * 2)), lean if s_ > 0 or not hurt else hinged((-19.6, -2.7, 9.3), ('y', -50)))
    if not hurt: v.add(strut([((-15.1, 2.75, 21.6), (-15.1, -2.75, 21.6))], .25, 4), STEEL_, fine=.5)
    # ---- what a catch needs: boxes, a heap of net, floats, a winch
    def crate(c): c.lay(c.all, np.where(c.c[:, None] > -.1, rgb(118, 98, 70), rgb(84, 104, 112))); dark(c, .35, line(every(c.c, .8), .1)); c.lay(c.roof * step(.2, .3, c.edge), rgb(196, 206, 206)); dark(c, .3, c.roof * step(.5, .6, cloud(c.P, 1.2, 3, 2)))
    v.box((-15, -11), (-8.2, -5.6), (9.4, 10.9), crate, w=.14); v.box((-14.4, -12.2), (-8, -5.8), (10.8, 12.2), crate, w=.14, turn=turned(('z', 9)))
    a = np.linspace(0, 2 * np.pi, 13)[:-1]; heap = np.array([np.c_[-23.2 + r_ * 2.9 * np.cos(a) * (1 + .2 * np.sin(3 * a + 1)), 5.2 + r_ * 2.1 * np.sin(a) * (1 + .18 * np.cos(2 * a)), z + .28 * np.sin(4 * a + 5 * r_)] for r_, z in ((1.08, 9.3), (.96, 9.75), (.72, 10.25), (.42, 10.5), (.1, 10.55))])
    def netting(c): c.lay(c.all, mix(TWINE, TWINE * .5, step(.35, .62, cloud(c.P * V(1, 1.3, 1.5), .7, 5, 3)))); u, w = c.x + .5 * np.sin(c.y * 1.7), c.y + .5 * np.sin(c.x * 1.3); dark(c, .4, line(every(u + w, .62), .1) + line(every(u - w, .62), .1)); c.lay(.7 * step(.3, .22, np.hypot(every(u, 1.9), every(w, 2.3, .6))), FADED * .9)
    v.add(soft(heap, True), netting, fine=1.3)          # a net thrown down in a heap
    for x, y in ((-10.8, 7.4), (-12.6, 8.1)): v.round([(-.65, 0), (-.5, .45), (0, .72), (.5, .45), (.65, 0)], put((x, y - .6, 10), UP), lambda c: (c.lay(c.all, FADED), dark(c, .4, step(.45, .65, cloud(c.P, .9, 3, 2)))), 8, w=0, fine=.8)
    v.round([(-2.2, 0), (-2.2, 1), (-1.9, 1), (-1.9, .6), (1.9, .6), (1.9, 1), (2.2, 1), (2.2, 0)], put((.8, 0, 10.8), LEFT), STEEL_, 10, w=0); v.box((-.1, 1.7), (-1.5, 1.5), (9.3, 10.2), NAVY, w=.12)
    bollards(v, [(-26, 7.3, 9.45), (-2.6, 9, 9.45), (17.9, 4.3, 9.45)], .36, 1.1, HOLE * 2.5, both=True)
    return v
