# China's supply truck: a heavy lorry on ten tyres, a round-nosed cab with one broad windscreen over four pale bars, a pipe on each side behind it, a long bed with high rails, and behind a bumper of two pale beams.
# CARGO01 is the load: the game shows it while he carries something, and hides it on his way back. TIRE01 to 06 roll.
from vehicles.dozer_parts import *

REPLACES, DAMAGED = 'nvssupplytk', 'nvssupplytk_d'
SAGE, CREAM, MOSS, DEEP = rgb(164, 176, 126), rgb(214, 218, 176), rgb(118, 134, 84), rgb(64, 74, 50)
EARTH, WOOD, SKY, SILVER = rgb(146, 122, 82), rgb(154, 138, 104), rgb(150, 166, 174), rgb(214, 216, 208)
CARD, TAPE, OLIVE, BRASS, FROST = rgb(196, 158, 124), rgb(232, 212, 178), rgb(178, 180, 138), rgb(232, 178, 84), rgb(172, 190, 194)
TYRES = {'TIRE01': (10.03, 6.03, 2.63), 'TIRE02': (10.03, -6.03, 2.63)}, {'TIRE03': (-6.28, 5.1, 2.63), 'TIRE04': (-6.28, -5.1, 2.63), 'TIRE05': (-12.34, 5.1, 2.63), 'TIRE06': (-12.34, -5.1, 2.63)}
GRIN = .62                                                               # how far the corners of his mouth are drawn up
# The load: from x, to x, from y, to y, how high, what it is, and by how many degrees it stands askew
LOAD = [(-16.5, -12.5, .15, 6.5, 12.1, 'chest', 0), (-16.5, -12.5, -6.5, -.15, 12.3, 'chest', 1), (-12.2, -8.6, 2.9, 6.5, 10.9, 'carton', 0), (-12.1, -8.9, -.5, 2.5, 11.8, 'brass', 3), (-12.2, -8.5, -3.6, -.8, 10.6, 'carton', 0), (-12.2, -8.5, -6.6, -3.9, 11.1, 'carton', -1),
        (-8.2, -4.1, -6.5, -2, 12.2, 'case', -2), (-8.2, -4.3, -1.7, 1.7, 10.7, 'carton', 0), (-8.1, -3.9, 2.1, 6.4, 12, 'bale', 2), (-3.7, .1, 3.5, 6.6, 10.5, 'carton', 1), (-3.5, 0, .1, 3.2, 11.4, 'brass', -2), (-3.9, .2, -3.1, -.2, 10.6, 'carton', 0), (-3.7, .2, -6.6, -3.4, 11.5, 'case', 1),
        (.6, 4, .9, 6.4, 12.2, 'bale', 0), (.5, 4, -2.6, .5, 10.9, 'carton', 0), (.5, 4, -6.6, -2.9, 11.5, 'chest', -1)]

def make(hurt=False):
    rail_, bump_, gate_, nose_, upper_, lower_, pipe_ = [np.eye(4)] * 6 + [None]; v = Machine(coat(SAGE, CREAM, MOSS * 1.15, .15)); v.loads = ('CARGO01',)
    if hurt:                                                             # a shell has gone into the cab from the left; the fuel has burnt under the bed on that side; the rail there is broken, the bumpers hang, the gate behind is torn loose
        v.hits = [(11.2, 2.6, 14.2, 3.2, (-1, .6, -.1), 1.7), (2.6, 7, 4.6, 2.9, (-1, .1, .5), 2.2), (-11, -7.1, 8.8, 2.8, (-1, 0, .3), 1.9), (17, 1.9, 4.6, 2.3, (0, 1, .2), 1.5), (-2, -1.5, 8.4, 3.4, (-1, .5, 0), 1.8)]
        v.shots = [(10.6, 3.4, 14.2, .75), (-7.6, 7.3, 8.6, .8), (-3.2, -7.3, 9, .55), (8.6, 6.2, 8, .5)]; v.smoke = .2
        rail_ = hinged((-6.2, 7.1, 12.7), ('y', 9), ('z', -1)); bump_ = hinged((16, 5, 4.6), ('x', 7)); gate_ = hinged((-17, -6.8, 7), ('x', 5)); pipe_ = turned(('y', -13), ('x', -9)); nose_ = put((.08, 0, 0)) @ hinged((16, -3.4, 9), ('x', -5)); upper_ = hinged((-16.9, 5.6, 3.7), ('x', 3)); lower_ = hinged((-16.9, 4.8, 2.4), ('x', 7.5))
    plain_ = v.coat
    def main(c): plain_(c); worn(c, CREAM * 1.1, .55, .35, (.7, 1, 1), 8)
    side = coat(MOSS, SAGE * .95, MOSS * .8)
    def wall(c): side(c); worn(c, SAGE * 1.15, .5, .35, (1, 1, .5), 12)
    black = coat(DARK * 1.1, DARK * 1.5, DARK * .8)
    up = lambda c, k=.85: step(k, k + .08, c.N[:, 2])

    # ---- ten tyres
    def dish(c): q = np.hypot(c.b, c.c); c.lay(c.all, CREAM * 2.3); c.lay(step(1.05, .95, q), EARTH * 2.1); c.lay(step(.66, .58, q), CREAM * 2.4)
    tyres(v, TYRES[0], 2.58, 2.3, dish, lugs=13, high=.24, deep=.3, cols=14, pale=rgb(158, 142, 108), rim=.58, skew={'TIRE01': -7} if hurt else {})
    tyres(v, TYRES[1], 2.58, 4.2, dish, lugs=13, high=.24, deep=.55, cols=14, pale=rgb(158, 142, 108) * 1.5, rim=.58, twin=.3)

    # ---- the frame, and what hangs on it: guards over the wheels, a locker on each side, the bar with the lamps behind
    v.on('NVSSUPPLYTK')
    v.hull([(-16.2, 6.9), (-16.2, 4.6), (-15, 3), (13, 3), (15.2, 4), (15.2, 6.9)], 2.6, black, fine=.5)
    for x, y in ((10.03, 5.2), (-6.28, 3.4), (-12.34, 3.4)): v.round([(-y, .6), (y, .6)], put((x, 0, 2.63), LEFT), DARK, cols=8, w=0, fine=.3)
    def guard(c): wall(c); c.col = c.col * 1.25; c.bare = c.all
    v.box((-15.9, -3), (-5.6, 5.6), (6, 6.3), black, w=.05, fine=.4)                                     # a flat guard high under the bed: the tyres stand free as far as that
    def locker(c): main(c); flat = step(.7, .9, np.abs(c.N[:, 1])); c.lay(flat * .5, MOSS * 1.5); d = rounded(c.x, c.z, (-1.9, .7, 3.1, 6.1), .25); joint(c, d, on=flat, wide=.15); t = (c.z - 3.3) / 2.6 * 4; on = flat * step(.05, -.05, rounded(c.x, c.z, (-1.2, .5, 3.3, 5.9), .15)); c.lay(on, DARK * .5); c.lay(on * band(.3, .85, t % 1, .07), SILVER * 1.5); c.lies -= on
    v.box((-2.25, 1.05), (4.4, 7.15), (2.6, 6.7), locker, both=True, w=.12)
    def tail(c):
        wall(c); rear = step(.7, .9, -c.N[:, 0]); c.lay(rear, MOSS * 1.5)
        for s in (1, -1): k = rear * step(.05, -.05, rounded(c.y, c.z, (s * 5.6 - .9, s * 5.6 + .9, 5.2, 6), .15)); c.lay(k, rgb(214, 36, 22) * 1.9); c.lay(k * step(.1, -.02, np.abs(c.y - s * 5.6) - .2), rgb(250, 170, 60) * 1.8); c.spared = k
        c.lay(rear * step(.05, -.05, rounded(c.y, c.z, (-1.5, 1.5, 5, 6), .2)), DARK)
    v.box((-16.75, -15.9), (-7.05, 7.05), (4.6, 7.08), tail, w=.12)
    def twin(c): c.lay(c.all, camo(c, rgb(176, 180, 150) * 1.1, CREAM * 1.15, SAGE, .5, 27)); worn(c, CREAM * 1.35, .7, .4, (1, .5, 1), 28); joint(c, np.abs(c.b) - 3.4, wide=.14, deep=.5)          # two pale beams that stand off and close him behind, lit as if they looked up a little, since one sees them on the side away from the sun
    for z, M in ((3.72, upper_), (2.36, lower_)): v.add(skyward(solid([[(-17.28, y, z - .5), (-17.28, y, z + .5), (-16.8, y, z + .5), (-16.8, y, z - .5)] for y in (-6.4, 6.4)], .12), .35), twin, M)
    for y in (-3.4, 3.4): v.box((-16.9, -15.2), (y - .35, y + .35), (2, 5), black, w=.06, fine=.5)

    # ---- the bed: boards between walls of pressed steel, a wall behind the cab
    boards = lambda c: (c.lay(c.all, WOOD), planks_(c, c.x, 1.2))
    v.box((-17, 4.6), (-6.9, 6.9), (7.1, 8.4), boards, w=.05)
    def plank(c):                                                       # outside: fields between ribs, a pale one and dark ones, as the game's has
        main(c); flat = step(.7, .9, np.abs(c.N[:, 1])); out = flat * (np.abs(c.y) > 7); c.lay(flat * .6, MOSS * 1.7); ribs = np.min([np.abs(c.x - x) for x in (-13.5, -9.9, -6.3, -2.7, .9)], 0); d = np.maximum(.75 - ribs, np.abs(c.z - 8.75) - 1.15)
        c.col = c.col * (1 + .3 * out * step(.5, .3, ribs) - .55 * out * np.exp(-((d - .02) / .13) ** 2))[:, None]; c.lay(out * step(-.05, -.2, d) * .3, DEEP); c.lay(flat * (1 - out / np.maximum(flat, 1e-6)) * .5, DEEP * 1.3); c.col = c.col * (1 + .4 * out)[:, None]
    for s in (1, -1): v.hull([(-17.1, 6.9), (-17.1, 10.4), (4.6, 10.4), (4.6, 6.9)], (6.85, 7.25) if s > 0 else (-7.25, -6.85), plank, w=.1)
    def gate(c): main(c); rear = step(.7, .9, -c.N[:, 0]); c.lay(rear * .6, MOSS * 1.75); d = rounded(np.abs(c.b), c.c + 8.65, (.5, 6.2, 7.5, 9.8), .25); joint(c, d, on=rear, wide=.17); c.lay(rear * step(-.05, -.2, d) * .3, DEEP)
    v.box((-17.2, -16.8), (-6.85, 6.85), (6.95, 10.35), gate, w=.1, at=[gate_])
    def head(c): black(c); slots(c, step(.7, .9, c.N[:, 0]), c.y, c.z, (-5.5, 5.5, 9, 12.4), 8, .3, .8); c.lay(up(c) * .8, MOSS * 1.2); c.lay(step(.7, .9, -c.N[:, 0]) * .6, DEEP * 1.3)
    v.box((4.3, 4.85), (-6.9, 6.9), (7, 12.2), head, w=.1)
    def case(c): c.lay(c.all, camo(c, rgb(176, 152, 112), rgb(200, 178, 136), rgb(146, 122, 86), .5, 21)); worn(c, CREAM, .5, .5, seed=22); wide = step(.7, .9, np.abs(c.LN[:, 0])); c.lay(wide * step(.3, .2, np.hypot(c.b, c.c - .45)), DARK * .6); joint(c, c.c - .85, on=1 - up(c), wide=.12, deep=.45); c.col = c.col * (1 + .3 * wide)[:, None]
    v.box((-.5, .5), (-1.3, 1.3), (-1.2, 1.2), case, at=[put((4.6, y, 11.95)) for y in (-5.4, -2.7, 0, 2.7, 5.4)], w=.12)

    # ---- the cab
    nose = lambda y: 10.75 - 1.25 * step(1.75, 3.5, y)                       # how high the nose reaches, so far from the middle
    plan = lambda z, b, a, h, k=1.1, n=1.5: [(b, h, z), (a - k, h, z), (a, h - n, z), (a, n - h, z), (a - k, -h, z), (b, -h, z)]
    def cab(c):
        plain_(c); c.lay(.28 * step(.46, .6, cloud(c.P, .35, 15, 2)), CREAM); c.lay(.55 * np.exp(-(c.edge / .5) ** 2), MOSS * .95); c.lay(.35 * np.exp(-(c.edge / .9) ** 2) * step(.5, .62, cloud(c.P, .7, 16, 2)), EARTH); c.bare = c.all * .7; ahead, beside, behind = step(.62, .8, c.N[:, 0]), step(.72, .88, np.abs(c.N[:, 1])), step(.7, .9, -c.N[:, 0]); corner = step(.35, .5, c.N[:, 0]) * step(.35, .5, np.abs(c.N[:, 1])) * (1 - ahead) * (1 - beside); c.lay((beside + .6 * corner) * .45, MOSS * 1.5); c.lay(behind * .7, MOSS * 1.1); c.col = c.col * (1 + .28 * ahead + .1 * corner)[:, None]
        if hurt:                                                         # the fire has come out of the windscreen on his left and gone down over the front
            g = .055 * c.y + 2 * (cloud(c.P * V(1, 1, .3), .8, 71, 3) - .5) + .3 * np.exp(-((c.z - 9) / 1.6) ** 2) - .1 * step(4.6, 5.4, c.y); c.lay(ahead * step(0, .18, g) * .8, RUST * 1.15); c.lay(ahead * step(.18, .4, g) * .92, CHAR * 1.8)
        # the windscreen: one broad pane, into whose lower edge the nose rises; two pale blinds under the roof, a wiper on each side
        y_ = np.abs(c.y); d = np.maximum(rounded(c.y, c.z, (-4.5, 4.5, 8.9, 13.15), .7), nose(y_) - c.z); high = (c.z - 9.4) / 3.9; c.lay(ahead * step(.34, .24, d), DARK * .8); pane(c, ahead, d, high, SKY * 1.75)
        glare = np.exp(-(c.y / 2.6) ** 2) * step(.1, .9, high); c.lay(ahead * step(0, -.12, d) * (.25 if hurt else .6) * glare, rgb(240, 243, 242) * 1.9)
        if hurt: broken(c, ahead, np.maximum(d, -2.3 - c.y + .5 * (c.z - 11)), c.y - .9, c.z - 11.2, 5, .9); c.lay(ahead * step(0, -.1, d) * step(.45, .6, cloud(c.P, .7, 73, 2)) * .6, CHAR * 2)          # of the glass a torn corner is left
        for s in (1, -1):
            if not hurt: e = rounded(c.y, c.z, (s * 1.75 - .95, s * 1.75 + .95, 12.42, 12.72), .08); c.lay(ahead * step(.2, .12, e), DARK * .6); c.lay(ahead * step(.02, -.05, e), SILVER * 2.2)
            if not (hurt and s > 0): q = np.c_[c.y - (-3.9 if s < 0 else .7), c.z - (9.75 if s < 0 else 11)]; w_ = unit(V(2, 1.3) if s < 0 else V(3, .5)); t = np.clip(q @ w_, 0, 2.5); c.lay(ahead * step(.11, .05, np.linalg.norm(q - t[:, None] * w_, axis=1)) * .8, DARK * .5)
        # below it he grins: a black mouth, its corners drawn up, with three bent bars and a short one under the nose; a lamp at each end
        bow = c.z - GRIN * (np.minimum(y_, 3.7) / 3.7) ** 2; lip = 9.2 - .5 * step(1.8, 3.4, y_); mouth = np.max([y_ - 3.68, c.z - lip, 5.72 - bow], 0); inside = ahead * step(.05, -.05, mouth); c.lay(ahead * step(.5, .1, mouth) * .35, MOSS * .7); c.lay(inside, DARK * .3); c.lies -= inside; c.spared = .6 * inside          # burnt or not, he grins
        sooty_ = .26 + .5 * step(-.16, .24, .1 * c.y + .5 * (cloud(c.P, .6, 72, 2) - .5)) if hurt else 0 * c.y; bar_ = lambda on, tone: c.lay(on, mix(SILVER * np.reshape(tone, (-1, 1)), rgb(88, 76, 64), sooty_))
        for at, sag, dent, end in ((7.52, 0, 0, 1.3), (6.8, .45, .3, 9), (6.08, .18, 0, 9)):          # hit: the uppermost has broken off, the one below it is dented and has come down on his left
            if hurt: k = bow - at + sag * step(.6, 3.2, c.y) + dent * np.exp(-((c.y + 1.5) / .55) ** 2); ends = step(end + .1, end, c.y + .8 * (c.z - 7.5))
            else: k, ends = bow - at, 1
            bar_(ahead * step(3.56, 3.5, y_) * step(.25, .18, np.abs(k)) * ends, 3.1 - 1.3 * step(-.08, -.24, k))
        bar_(ahead * step(.03, -.05, np.maximum(y_ - 1.95 + .6 * (c.z - 8.1), np.abs(c.z - 8.4) - .26)), np.full(len(c.P), 3.3))
        for s in (1, -1):
            e = rounded(c.y, c.z, (s * 4.35 - .46, s * 4.35 + .46, 6.3, 7.75), .12); dead = hurt and s > 0; c.lay(ahead * step(.26, .18, e), DARK * .4); c.lay(ahead * step(.03, -.05, e), DARK * .3 if dead else rgb(150, 138, 96) if hurt else mix(rgb(255, 206, 40) * 2.2, V(3, 3, 2.9), step(6.68, 6.84, c.z))); k = ahead * step(.2, .1, e); c.spared = np.maximum(getattr(c, 'spared', 0), k * (not dead)); c.bare = np.maximum(c.bare, k)
        # the doors: a window cut lower ahead, a seam, a grip, and a small orange lamp before it
        sill = 9.9 - .9 * step(10.8, 11.9, c.x); e = np.maximum(rounded(c.x, c.z, (8.1, 13.15 - .22 * (c.z - 9.5), 8.6, 13), .4), sill - c.z); c.lay(beside * step(.32, .22, e), DEEP * .8); pane(c, beside, e, (c.z - 9) / 4, SKY * 1.35); joint(c, rounded(c.x, c.z, (7.6, 13.5, 6.3, 13.35), .4), on=beside, wide=.14)
        if hurt: broken(c, beside * (c.y > 0), e, c.x - 10.5, c.z - 11.3, 8, .45)
        c.lay(beside * step(.05, -.05, rounded(c.x, c.z, (8.1, 9.1, 8.5, 8.8), .08)), SILVER * 1.4); c.lay(beside * step(.05, -.05, rounded(c.x, c.z, (14, 14.6, 7.3, 7.9), .1)), rgb(250, 160, 50) * 1.8)
        # its roof: a pale field with a dark joint round it
        top = up(c, .88); e = rounded(c.x, c.y, (7.9, 12.3, -3.7, 3.7), .7); c.lay(top * step(.05, -.05, e) * .5, CREAM * 1.1); joint(c, e, on=top, wide=.16, deep=.6)
        if hurt: chipped(c, v.hits)
    v.add(solid([plan(5.7, 7, 16, 6.15), plan(8.9, 7, 15.75, 6.2), plan(13.1, 7, 14.5, 5.85), plan(13.95, 7.25, 13.7, 5.2, 1, 1.4), plan(14.35, 8, 12.6, 3.9, .9, 1.2)], .16), cab)
    def back(c):                                                         # behind it a box up to the roof, as green as that, with a row of dark slots that one sees over the boards
        plain_(c); rear = step(.5, .7, -c.LN[:, 0]); c.lay(.45 * np.exp(-(c.edge / .4) ** 2), CREAM * 1.1); c.col = c.col * (1 + .9 * rear)[:, None]; slots(c, rear, c.y, c.z, (-3.4, 3.4, 12.1, 13.35), 5, .46, .3)
        if hurt: chipped(c, v.hits)
    v.add(skyward(solid([[(x, -4, 9), (x, -4, 13.1 + k), (x, -3.3, 13.8 + k), (x, 3.3, 13.8 + k), (x, 4, 13.1 + k), (x, 4, 9)] for x, k in ((6.35, 0), (7.6, .18))], .12), .2), back)
    def snout(c):                                                        # the nose stands off from the cab: its upper edge pale, darker down to the mouth, a badge of chrome in the middle
        plain_(c); c.lay(.6 * step(.45, .1, c.edge) * step(.2, .8, c.N[:, 2]), CREAM * 1.3); ahead = step(.6, .8, c.N[:, 0]); way = nose(np.abs(c.y)) - c.c; c.lay(ahead * .55, MOSS * 1.3); c.lay(ahead * step(9.7, 9.1, c.c) * .45, MOSS * .9); c.lay(ahead * step(.42, .2, way) * .7, CREAM * 1.2); c.col = c.col * (1 + .6 * ahead)[:, None]; c.bare = c.all * .6
        e = np.maximum(np.abs(c.y), np.abs(c.c - 9.85)); c.lay(ahead * step(.46, .38, e), DARK * .5); c.lay(ahead * step(.3, .24, e), SILVER * (1 if hurt else 2.6))
        if hurt: g = .13 * (c.P[:, 1] - .2) + .7 * (cloud(c.P, .6, 74, 3) - .5); c.lay(step(-.05, .12, g) * .7, RUST * 1.1); c.lay(step(.08, .24, g) * .95, CHAR * 1.6)
    v.hull([(-3.7, 8.7), (-3.4, 8.72), (-1.8, 9.2), (1.8, 9.2), (3.4, 8.72), (3.7, 8.7), (3.5, 9.5), (1.75, 10.75), (-1.75, 10.75), (-3.5, 9.5)], (-.1, 1), snout, at=[nose_ @ put((15.75, 0, 8.7), turned(('z', 90), ('y', -11))) @ put((0, 0, -8.7))], w=.12)
    for y in (-3, 0, 3): v.box((13.05, 13.6), (y - .32, y + .32), (13.8, 14.22), lambda c: (c.lay(c.all, rgb(255, 176, 56) * 1.4), np.maximum(c.bare, 1, out=c.bare)), w=.08, fine=.8)          # lamps on the roof's edge
    v.add(arch([(7.15, 3.2), (7.4, 4.6), (8.3, 5.55), (9.4, 5.9), (10.7, 5.9), (11.8, 5.55), (12.7, 4.6), (12.95, 3.2)], [(7.45, 3.2), (7.7, 4.45), (8.5, 5.25), (9.5, 5.6), (10.6, 5.6), (11.6, 5.25), (12.4, 4.45), (12.7, 3.2)], (4.5, 6.35)), guard, both=True); v.box((7.35, 12.75), (4.3, 4.7), (2.9, 5.7), DARK, both=True, w=0, fine=.2); v.hull([(12.8, 5.9), (12.8, 2.9), (15.6, 2.9), (15.9, 5.9)], 6.1, black)
    def bumper(c):
        main(c); c.lay(c.all * .6, CREAM * 1.05); c.col = c.col * (1 + .35 * step(.5, .8, c.N[:, 0]))[:, None]; ahead = step(.5, .8, c.N[:, 0]); c.lay(ahead * step(2.35, 2.25, np.abs(c.y)) * .8, rgb(150, 164, 160) * 1.3); joint(c, np.abs(c.y) - 2.4, on=1., wide=.17)
        for s in (1, -1): c.lay(ahead * step(.05, -.05, rounded(c.y, c.z, (s * 5 - .5, s * 5 + .5, 4.3, 4.95), .12)), rgb(255, 232, 150) * 1.6)
    v.add(solid([[(15.3, 7.15, z), (16.5, 7.15, z), (17.25, 5.6, z), (17.25, -5.6, z), (16.5, -7.15, z), (15.3, -7.15, z)] for z in (3.75, 5.5)], .14), bumper, bump_)
    def mirror(c):                                                       # white above, where the sky lies in it, grey below, in a thin dark rim
        u, w = c.b - c.b.min(), c.c - c.c.min(); c.lay(c.all, mix(rgb(172, 180, 186) * 1.1, V(3, 3, 3), step(.05, .75, w / 2.75 - .25 * u + .25)), .5); edge = np.minimum(np.minimum(u, u.max() - u), np.minimum(w, w.max() - w)); c.lay(step(.13, .07, edge) * .8, DARK * 1.5); c.edge = np.full(len(c.P), 9.); c.bare = c.all; c.lies -= 1
    for s in (1, -1):                                                    # two plates that stand off from the cab on two arms
        M = put((13.45, s * 6.1, 0), about('z', s * 6)) @ (hinged((0, s * .9, 11.2), ('x', -24), ('z', 10)) if hurt and s > 0 else np.eye(4)); lo, hi = sorted((s * .25, s * 1.8))
        v.leaf([(0, lo, 9.8), (0, hi, 9.8), (0, lo, 12.55), (0, hi, 12.55)], mirror, M, fine=1.2)
        for z in (10.4, 11.95): v.box((-.2, -.04), tuple(sorted((-s * .5, s * .55))), (z - .14, z + .14), rgb(176, 178, 170) * 1.5, at=[M], w=0, fine=.5)
    # a pipe on each side behind the cab, in a jacket with holes
    for s in (1, -1): chimney(v, (5.9, s * 5.5, 5.4), .62, 8.9 if hurt and s > 0 else 10.15, pipe_ if s > 0 else None, .45 * hurt, 12, 1.7, (3, 7.5)); v.box((5.2, 7.1), (s * 5.5 - .3, s * 5.5 + .3), (6.6, 7.2), DARK, w=.05, fine=.5)

    # ---- the army's colour: the rails along the bed, and a tank for the fuel on each side
    v.on('HOUSECOLOR01')
    def rail(c): livery(.2)(c); c.col = c.col * (1 + .65 * step(.7, .9, np.abs(c.N[:, 1])))[:, None]; joint(c, *(c.a + c.cut - x for x in (-9.9, -2.7)), wide=.15, deep=.5)
    def beam(a, b, y, M):
        m = (a + b) / 2; v.box((a, b), (y - .32, y + .32), (12, 13.4), lambda c: (setattr(c, 'cut', m), rail(c)), at=[M], w=.1); v.box((a, b), (y - .2, y + .2), (10.65, 11.5), lambda c: (setattr(c, 'cut', m), rail(c)), at=[M], w=.08)
    def post(x, y, M, top=12.1): v.box((x - .55, x + .55), (y - .27, y + .27), (9.9, top), rail_post, at=[M], w=.06)
    def rail_post(c): livery(.2)(c); c.col = c.col * 1.6
    if hurt: beam(-17.1, -6, 7.05, np.eye(4)); beam(-6.1, 3.2, 7.05, rail_); beam(-17.1, 4, -7.05, np.eye(4))
    else: beam(-17.1, 4, 7.05, np.eye(4)); beam(-17.1, 4, -7.05, np.eye(4))
    for x in (-15.3, -6.3, 2.2):
        for s in (1, -1): post(x, s * 7.05, np.eye(4), 11 if hurt and s > 0 and x > 0 else 12.1)
    v.on('HOUSECOLOR02')
    def tank(c):
        livery(.2)(c); c.col = c.col * (1.08 + .5 * step(.5, -.3, c.N[:, 2]))[:, None]
        for t in (.9, 2.4, 3.9): c.lay(band(t - .14, t + .14, c.a, .04) * (np.abs(c.LN[:, 0]) < .5), DARK)
        joint(c, c.a - 1.65, c.a - 3.15, wide=.1, deep=.3)
    v.round([(0, 0), (0, 1.25), (.2, 1.48), (4.6, 1.48), (4.8, 1.25), (4.8, 0)], put((1.4, 5.7, 2.9)), tank, both=True, cols=14, w=.1)

    # ---- the load
    v.on('CARGO01')
    for i, (x0, x1, y0, y1, z, kind, askew) in enumerate(LOAD):
        a, b = x1 - x0, y1 - y0; M = put(((x0 + x1) / 2, (y0 + y1) / 2, 0), about('z', askew)); v.box((-a / 2, a / 2), (-b / 2, b / 2), (8.4, z), goods(kind, a, b, z, i), at=[M], w=.12, fine=.9)
    return v

def planks_(c, across, wide):
    """Boards, each of its own tone, with dark gaps between them and worn pale along their middle."""
    n = np.floor(across / wide); t = across / wide - n; tone = np.random.default_rng(5).uniform(.84, 1.14, 64)[(n.astype(int) + 32) % 64]
    c.col = c.col * (tone * (.9 + .2 * cloud(c.P * V(1.5, .25, 1), .8, 5, 2)) * (1 - .65 * np.exp(-(np.minimum(t, 1 - t) * wide / .13) ** 2)))[:, None]; c.rough = c.all * .95
def goods(kind, a, b, z, seed):
    """The paint of a piece of the load, a along, b across, its top at z: a `carton` with tape, a `chest` of boards in a frame, a `brass`-coloured box in two halves, a steel `case` with a let-in lid, a `bale` in canvas with two straps."""
    def paint(c):
        u, w = c.LN[:, 2] > .9, c.c + (c.c.max() + c.c.min()) * -.5; top = 1. * u; along_, over = np.where(u | (np.abs(c.LN[:, 1]) > .7), c.a, c.b), np.where(u, c.b, w); half = np.where(u | (np.abs(c.LN[:, 1]) > .7), a / 2, b / 2), np.where(u, b / 2, (z - 8.4) / 2); d = np.maximum(np.abs(along_) - half[0], np.abs(over) - half[1]); tone = 1 + .16 * (((seed * .618) % 1) - .5)
        c.lay(c.all, {'carton': CARD, 'chest': OLIVE, 'brass': BRASS, 'case': FROST, 'bale': SAGE * 1.1}[kind] * tone); c.col = c.col * (.9 + .2 * cloud(c.L * V(.7, .7, 1), .5, seed, 2))[:, None]
        if kind == 'carton': c.lay(.8 * step(.3, .24, np.abs(c.b if b < a else c.a)) * (np.abs(c.LN[:, 2] if u.any() else 0) >= 0), TAPE * 1.1)
        if kind == 'brass': joint(c, c.a, wide=.16); c.lay(top * step(.42, .36, np.abs(np.abs(c.b) - b * .28)) * .25, BRASS * 1.25)
        if kind == 'chest': inner = step(-.55, -.65, d); c.lay(inner * .35, MOSS * 1.1); joint(c, d + .6, wide=.17, deep=.6); c.lay(top * band(.1, .5, d + .6, .08) * .4, CREAM * 1.1)
        if kind == 'case': inner = d + .75; joint(c, inner, wide=.15, deep=.45); c.lay(top * step(-.1, -.25, inner) * .5, rgb(214, 226, 228)); c.lay((1 - top) * step(.25, .18, np.abs(np.abs(along_) - half[0] * .5)) * .6, rgb(120, 138, 144))
        if kind == 'bale':
            for s in (c.a, c.b): c.lay(step(.42, .36, np.abs(s)) * .9, DEEP * 1.2); c.col = c.col * (1 - .3 * np.exp(-((np.abs(s) - .5) / .12) ** 2))[:, None]
        c.col = c.col * (1 - .25 * (1 - top) * step(1., 0, c.z - 8.4))[:, None]; c.rough, c.bare = c.all * .95, c.all
    return paint

def various(hurt=False): from vehicles import china_mended, finds; v = make(hurt); china_mended.supplytruck(v); return finds.dealt(v)
