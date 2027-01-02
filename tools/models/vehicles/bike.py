# The GLA's combat bike: a bike for rough ground on knobbly tyres, its front mudguard high above the wheel, a bare frame round a finned engine, a small cream tank, a fleece on the seat, canvas bags beside the tank, two exhausts that run up behind, and on its tail, over the exhausts and round the grips the colour of its army.
# Who rides it is a model of his own (riders.py). What he brings lies on the bike: a bomb in yellow and black before the handlebar, two machine guns (bike_guns.py), a tube for rockets (bike_rocket.py).
from vehicles.bike_parts import *

REPLACES, DAMAGED = 'uvcombike, uvcombike_a1, uvcombike_a2', 'uvcombike_d, uvcombike_a1d, uvcombike_a2d'
FRONT, REAR = (9.02, 3.27), (-5.33, 3.36)          # the axles
HIDDEN = ['explosion', 'smoke', 'suicidebomb3']          # small boxes of the game's that mark where smoke rises: with us they would look out

# The bar goes where the fists of those who ride with this load pass, straight ahead and in the bends: how far ahead and how high it is at 1, 2, 3, 4 and 5 beside the middle. Behind it from where to where the grips are, and the share of its left and its right end (`hung`)
BARS = {'bomb': ([(6.16, 10.96), (5.22, 12.37), (5.18, 12.25), (5.20, 12.08), (5.19, 11.81)], (2.9, 4.85), (.82, 1)),
        'guns': ([(6.15, 11.08), (5.22, 12.82), (4.52, 12.35), (4.08, 12.00), (3.21, 11.34)], (2.9, 5.0), (.41, .63)),
        'rocket': ([(6.17, 10.92), (5.52, 11.78), (5.29, 11.59), (5.18, 11.49), (5.00, 11.42)], (2.5, 4.75), (1, 1)),
        'rocket, right': ([(6.17, 10.91), (5.57, 10.95), (5.24, 10.33), (5.03, 10.07), (4.85, 9.96)], (2.5, 4.75), (1, 1))}          # in a right bend he who rides with it sits lower by more than a unit, and his hands with him
BURNT = [((1.9, .4, 5.6), 2.7, (-1.5, .1, 9.8)), ((4.9, 1.0, 8.9), 1.25, (1.3, .5, 10.5))]          # out of the engine up to the front end of the seat, and back over the tank from where it was hit

def make(hurt=False, load='bomb', pose={}, bend=''):
    skin, tin = worn(CREAM, PALE, TAN, .55), worn(ALU, ALU * 1.15, IRON * 1.2, .35, 5, .3); v = Bike(skin, pose); v.without += HIDDEN; v.look.update(side=.78, deep=.38, bright=1.02 if hurt else 1.08)
    (knots, grip, share), v.fires = BARS.get(load + bend, BARS['bomb']), BURNT if hurt else []; load and hung(share)
    def dark(c): c.lay(c.all, FRAME)
    def iron(c): c.lay(c.all, IRON); c.lay(.5 * step(.5, .7, cloud(c.P, .6, 4, 2)), RUST)
    def shiny(c): c.lay(c.all, ALU * .92, .4)

    v.on('TIRE00'); wheel(v, 'TIRE00', *REAR, 3.28, 1.62, -1)
    v.on('TIRE01'); wheel(v, 'TIRE01', *FRONT, 3.18, 1.3, 1)

    # The swinging arm with the chain, and the spring above it
    v.on('SHOCK'); a, b = (-.7, 5.25), REAR
    def arm(c): c.lay(c.all, ALU, .5); c.col = c.col * (1 - .4 * np.exp(-((c.b) / .05) ** 2))[:, None]
    for s in (1, -1): v.add(solid([[(0, -.17, -.3), (0, .17, -.3), (0, .17, .3), (0, -.17, .3)], [(5.1, -.15, -.2), (5.1, .15, -.2), (5.1, .15, .2), (5.1, -.15, .2)]], .06), arm, along((a[0], s * .78, a[1]), (b[0], s * 1.0, b[1])), fine=.8)
    def chain(c): c.lay(c.all, DARK * 1.3); c.lay(step(.1, .3, np.abs((c.X * 2.2) % 1 - .5)) * .8, IRON * 1.2); c.lies -= 1
    v.hull([(-5.5, 4.25), (-.4, 5.95), (-.5, 6.3), (-5.2, 5.0), (-6.0, 4.5)], (.98, 1.16), dark, w=.03); v.hull([(-5.4, 2.65), (-.7, 4.35), (-.7, 4.62), (-5.4, 2.95)], (1.02, 1.1), chain, w=0); v.round([(0, 1.0), (.17, 1.0), (.17, 0)], put((b[0], 1.0, b[1])) @ put(turn=LEFT), IRON * 1.1, 10, w=0)          # the chain on the left, under its guard
    v.round([(-.35, 0), (-.35, .3), (.35, .3), (.35, 0)], put((b[0], 0, b[1])) @ put(turn=LEFT) @ put(at=(1.2, 0, 0)), ALU, 6, w=0); v.round([(-.35, 0), (-.35, .3), (.35, .3), (.35, 0)], put((b[0], 0, b[1])) @ put(turn=LEFT) @ put(at=(-1.2, 0, 0)), ALU, 6, w=0)

    # Frame, engine, tank, seat
    v.on('CHASIS')
    v.tube([(5.5, .2, 9.7), (4.5, .5, 6.6), (3.55, .78, 4.15), (2.6, .85, 3.6), (-.9, .85, 3.65), (-1.6, .8, 5.0), (-1.5, .7, 8.1)], .17, dark, 4, both=True); v.tube([(-1.5, .7, 7.9), (-4.6, .62, 8.25), (-7.0, .5, 8.95)], .15, dark, 4, both=True); v.tube([(-1.5, .8, 5.3), (-4.8, .64, 8.15)], .13, dark, 4, both=True)
    v.hull([(-1.35, 4.3), (-.6, 3.75), (2.3, 3.75), (3.05, 4.5), (2.9, 5.5), (1.7, 6.0), (-.7, 6.0), (-1.5, 5.3)], .78, tin, w=.2)
    def cover(c): tin(c); q = np.hypot(c.b, c.c); c.col = c.col * (1.1 - .45 * np.exp(-((q - .62) / .07) ** 2))[:, None]; c.lay(step(.2, .14, np.abs(np.hypot(q - .8, ((np.arctan2(c.b, c.c) * 3 / np.pi + .5) % 1 - .5) * .8))), DARK * 1.5)
    v.round([(0, 1.02), (.5, .98), (.62, .8), (.62, 0)], [put((.1, .7, 4.85)) @ put(turn=LEFT)], cover, 12, w=0, both=True); v.round([(0, .78), (.4, .74), (.5, .6), (.5, 0)], [put((1.95, .7, 4.7)) @ put(turn=LEFT)], cover, 10, w=0, both=True)
    lean = put((1.55, 0, 5.8), about('y', 12))
    def fins(c): on = step(.3, .42, np.abs((c.c * 2.1) % 1 - .5) * 1.0); tin(c); c.lay((1 - on) * (np.abs(c.LN[:, 2]) < .7), IRON * .6); c.lies -= .6
    v.add(solid([[(.95, .95, 0), (-.95, .95, 0), (-.95, -.95, 0), (.95, -.95, 0)], [(1.0, 1.0, 1.7), (-1.0, 1.0, 1.7), (-1.0, -1.0, 1.7), (1.0, -1.0, 1.7)], [(.7, .7, 2.4), (-.7, .7, 2.4), (-.7, -.7, 2.4), (.7, -.7, 2.4)]], .08), fins, lean)
    v.box((-1.3, .3), (-.62, .62), (6.0, 8.3), dark, w=.12)          # the air filter
    burnt = lambda c: (c.lay(c.all, mix(RUST * 1.15, IRON, step(3.2, 1, c.X))), c.lay(step(.55, .7, cloud(c.P, .7, 4, 2)) * .5, IRON * 1.3))
    v.tube([(2.5, .5, 7.3), (3.5, .85, 6.6), (3.75, 1.1, 5.2), (3.0, 1.32, 4.2), (1.2, 1.5, 4.0), (-1.1, 1.45, 4.9), (-3.4, 1.15, 7.0)], .25, burnt, 4, both=True)
    def tank(c):
        skin(c); c.lay(band(8.62, 9.02, c.Z - .10 * (c.X - 3.5), .05) * (np.abs(c.Y) > .5), rgb(156, 112, 72)); d = np.hypot(c.X - 3.55, c.Y); c.lay(step(.48, .42, d) * (c.Z > 10), ALU * 1.1, .4); c.col = c.col * (1 - .4 * np.exp(-((d - .47) / .07) ** 2) * (c.Z > 10))[:, None]
    v.add(body([sect(1.2, 8.5, 9.75, .62), sect(1.9, 8.2, 10.15, .98), sect(3.3, 8.0, 10.72, 1.28, lean=.1), sect(4.7, 8.25, 10.85, 1.12, lean=.15), sect(5.5, 9.0, 10.7, .66, lean=.1)]), tank, fine=1.1)
    def fleece(c): c.lay(c.all, FLEECE, .95); n = cloud(c.P * V(1, 1, 1), 1.5, 12, 2); c.col = c.col * (.82 + .22 * n)[:, None]; c.lay(.5 * step(9.0, 8.55, c.Z), rgb(168, 152, 124)); c.bare = c.all * .5; c.lay(band(-3.8, -3.5, c.X, .08), rgb(156, 138, 112))
    v.add(body([sect(1.75, 8.75, 9.7, .5), sect(1.0, 8.55, 9.72, .72), sect(-.8, 8.3, 9.45, .92), sect(-2.9, 8.35, 9.5, 1.10), sect(-4.6, 8.45, 9.64, 1.24), sect(-5.4, 8.65, 9.6, 1.06)]), fleece)
    def number(c): skin(c); c.lay(.35 * step(.42, .36, np.hypot(c.X + 3.1, c.Z - 7.55)), TAN)
    v.hull([(-4.9, 8.35), (-4.3, 7.0), (-1.9, 6.75), (-1.35, 8.2), (-2.6, 8.55)], (.94, 1.1), number, w=.08, both=not hurt)          # a plate below the seat on each side
    v.add(solid([[(.9, .35, -.1), (-.5, .35, -.1), (-.5, -.35, -.1), (.9, -.35, -.1)], [(.9, .35, .1), (-.5, .35, .1), (-.5, -.35, .1), (.9, -.35, .1)]], .05), IRON, [put((-1.3, 2.0, 3.86))], both=True, fine=.5); v.tube([(-1.1, .8, 3.9), (-1.1, 1.7, 3.86)], .13, IRON, 4, both=True)          # where he has his feet
    # A bag on each side of the tank, where there is room for it
    M = lambda *more: put((3.75, 2.12, 7.05), turned(('x', -9), *more)); q = lambda y, g, z: [(1.62 - g, y, z[0]), (1.62 - g, y, z[1]), (-1.62 + g, y, z[1]), (-1.62 + g, y, z[0])]
    for s, at in (() if load == 'guns' else ((1, M(('y', 24), ('x', -14)) if hurt else M()), (-1, FLIP @ M()))):
        if not (s < 0 and load == 'rocket'): v.add(solid([q(-.72, 0, (-1.75, 1.65)), q(.36, .04, (-1.7, 1.55)), q(.8, .42, (-1.2, 1.1))], .2), lambda c: bag(c, CANVAS_BAG, rgb(184, 158, 104), at=.35), put((0, 0, -.9 if hurt and s > 0 else 0)) @ at)

    # Behind: the mudguard over the wheel, and the exhausts
    v.on('HOUSECOLOR03')
    tail = (hinged((-5.2, .9, 9.5), ('x', -9), ('y', 5)) if hurt else np.eye(4)) @ hinged((-5.2, 0, 9.5), ('y', 4))          # it rises from the seat
    def rear(c): skin(c); c.col = mix(c.col, PALE, .2); c.lay(.5 * step(9.45, 9.0, c.Z), TAN)
    v.add(body([sect(-4.3, 8.45, 9.4, 1.0, 12), sect(-5.2, 8.62, 9.66, 1.3, 12), sect(-6.5, 8.88, 9.76, 1.48, 12, 3.6), sect(-8.2, 9.14, 9.78, 1.5, 12, 3.6), sect(-8.72, 9.3, 9.72, 1.28, 12, 3)]), rear, tail, fine=.8)          # the tail, as broad as the wheel below it, grows out of the seat
    def plate(c): bright(.9)(c); c.spared = c.bare = c.all; c.lies -= .5; claw(c, c.X + 7.12, c.Y, 1.02, c.LN[:, 2] > .8)
    v.stack([(-5.72, .92), (-6.08, 1.28), (-8.12, 1.32), (-8.46, 1.0), (-8.46, -1.0), (-8.12, -1.32), (-6.08, -1.28), (-5.72, -.92)], [(9.6, .03), (9.83, 0)], plate, w=.07, at=tail, fine=2)          # on its end a field in the army's colour, and on that the sign
    def pipe(c): bright(1.18)(c); q = np.hypot(c.b, c.c); c.lay(step(3.96, 4.0, c.a) + step(1.5, 1.44, c.a), IRON * 1.1); c.lay((c.a > 3.9) * step(.3, .24, q), DARK * .6); c.bare = c.all
    one = along((-3.3, 1.18, 6.95), (-8.05, 1.5, 8.05)); v.round([(-.1, .24), (.5, .62), (4.1, .68), (4.2, .34), (3.9, 0)], [one, (hinged((-3.3, -1.18, 6.95), ('y', -19)) if hurt else np.eye(4)) @ FLIP @ one], pipe, 9, w=0)

    # What turns with the handlebar: the fork, the mudguard, the lamp
    v.on('HANDLEBAR'); low, high = V(9.05, .92, 3.1), V(6.15, .68, 10.5); long = np.linalg.norm(high - low)
    def leg(c): c.lay(c.all, ALU * .95, .5); on = band(long * .44, long * .68, c.a, .03); c.lay(on, FLEECE * .92); c.col = c.col * (1 - .45 * on * step(.2, .5, np.abs((c.a * 2.6) % 1 - .5) * 1.0))[:, None]; c.lay(step(long * .69, long * .72, c.a), ALU * 1.15, .35)
    v.round([(-.3, .22), (-.1, .36), (long * .43, .34), (long * .45, .46), (long * .66, .42), (long * .69, .26), (long, .26)], along(low, high), leg, 6, w=0, both=True)
    v.round([(-1.05, 0), (-1.05, .2), (1.05, .2), (1.05, 0)], put((FRONT[0], 0, FRONT[1])) @ put(turn=LEFT), ALU, 6, w=0)
    for z, x in ((8.55, 6.95), (10.35, 6.2)): v.box((x - .5, x + .42), (-.98, .98), (z - .16, z + .16), shiny, w=.07)
    path, wide = [(5.9, 7.75), (7.2, 8.25), (8.8, 8.3), (10.3, 7.85), (11.5, 7.05)], [.45, .8, .86, .72, .34]
    if hurt: path, wide = path[:3] + [(9.7, 8.55), (10.5, 9.3)], wide[:3] + [.9, .62]          # it has been hit, and its end stands up
    v.add(raised(strip(path, wide, .2), .2), skin, hinged((6.4, 0, 8), ('x', 9)) if hurt else None, fine=1.1)
    bar = lambda *y: [(x, q, z) for q, (x, z) in zip(y, through(knots, y))]; half = bar(grip[1] - .1, grip[0], 2.5, 2.0, 1.5, 1.1) if grip[0] > 2.6 else bar(grip[1] - .1, 3.4, grip[0], 2.0, 1.5, 1.1); v.tube(half + [(6.25, .6, 10.8), (6.25, -.6, 10.8)] + [(x, -y, z) for x, y, z in half[::-1]], .15, shiny, 5); brace = bar(1.7)[0]; v.tube([brace, (brace[0], -1.7, brace[2])], .13, rgb(112, 92, 68), 4)
    # The lamp in its plate, with a wire before it
    face = put((6.95, 0, 10.45), about('y', -12)); shape = [(1.05, -.8), (1.1, .6), (.6, 1.22), (-.6, 1.22), (-1.1, .6), (-1.05, -.8), (-.5, -1.3), (.5, -1.3)]
    def cowl(c):
        skin(c); q = np.hypot(c.b, c.c - .08); on = step(.5, .7, c.LN[:, 0]); c.lay(on * step(.9, .76, q), IRON * 1.2); c.lay(on * step(.74, .66, q), DARK * 1.5 if hurt else V(1.1, 1.09, 1.0), .2); hurt and c.lay(on * step(.74, .66, q) * (c.b + .6 * c.c > .25), V(.62, .64, .62), .2); c.col = c.col * (1 - .22 * on * step(.7, .5, q) * np.maximum(np.exp(-(c.b / .05) ** 2), np.exp(-((c.c - .08) / .05) ** 2)))[:, None]; c.lies -= on
    v.add(solid([[(0, y * .8, z * .8) for y, z in shape], [(.5, y, z) for y, z in shape]], .09), cowl, face)
    v.box((6.1, 7.1), (-.8, .8), (9.95, 10.9), dark, w=.08)          # what holds it
    v.tube([(5.6, .5, 11.6), (5.0, 1.1, 10.7), (5.5, .5, 9.4)], .09, DARK * 1.3, 3, both=True)          # cables

    # Plain grips: guards before the hands are flags on a stick where nobody sits on it
    v.on('HOUSECOLOR02'); y = np.linspace(*grip, 5); y = np.r_[y[0], y[0] + .09, y[0] + .18, y[1:4], y[4] - .16, y[4] - .07, y[4]]; v.tube(bar(*y), [.21, .25, .2, .2, .2, .2, .2, .25, .2], bright(1.15), 7, both=True)
    {'bomb': bomb, 'guns': guns, 'rocket': rocket}.get(load, lambda v, hurt: None)(v, hurt); return v


# ---------------------------------------------------------------- what he brings
LEMON = rgb(230, 213, 16)
def bomb(v, hurt):
    """A long case of explosives before the handlebar, in yellow and black, which the game shows while the terrorist rides."""
    v.on('BOMBBIKE')
    def stripes(c):
        k = (c.b - (c.c - c.a) * .8 + .55) / 3.0; c.lay(c.all, LEMON); c.lay(np.maximum(step(.245, .255, np.abs(k % 1 - .5)), step(2.52, 2.55, np.abs(c.b))), rgb(10, 10, 9)); c.bare = c.all; c.lies -= .5          # cut sharp, and each end closed by a black band that goes round it
    v.box((8.2, 10.05), (-2.8, 2.8), (11.05, 13.35), stripes, w=.14, fine=2)
    v.tube([(6.1, 1.3, 11.7), (7.2, 1.5, 11.3), (8.3, 1.5, 11.15)], .16, FRAME, 4, both=True)

def guns(v, hurt):
    """Two machine guns beside the tank, each with its box of cartridges below and the belt that runs up from it."""
    v.on('MACHINEGUNS'); olive = worn(rgb(96, 92, 62), rgb(122, 116, 82), rgb(74, 72, 50), .3, 9)
    def can(c): olive(c); c.lay(band(.95, 1.12, c.c, .03), DARK * 1.3); c.lay((np.abs(c.a) < .5) * band(-.3, .25, c.c, .04) * (np.abs(c.LN[:, 1]) > .7), rgb(214, 186, 92))
    def receiver(c): c.lay(c.all, IRON * .62, .6); c.lay(step(.6, .9, c.LN[:, 2]) * .7, IRON * .95); gaps(c, c.a - .5)
    def belt_(c): c.lay(c.all, rgb(150, 118, 62), .5); c.lay(step(.2, .3, np.abs((c.Z * 2.6) % 1 - .5)), IRON * .7); c.bare = c.all
    def jacket(c): c.lay(c.all, ALU * 1.08, .45); n = c.a / .78; d = np.hypot((n % 1 - .5) * .78, ((np.arctan2(c.b, c.c) * 2 / np.pi + .5 * (np.floor(n) % 2)) % 1 - .5) * .62); c.lay(step(.24, .15, d) * (c.a > .5) * (c.a < 4.2), DARK * 1.4); c.lay(step(4.35, 4.45, c.a), IRON * .8); c.bare = c.all
    for s in (1, -1):
        y, end = 2.35 * s, 10.28; drop = put((2.6, y, 9.67), turned(('x', 9))) @ put(-V(2.6, y, 9.67)) if hurt and s > 0 else np.eye(4)
        v.box((2.35, 5.15), (y - .78, y + .78), (6.1, 8.75), can, w=.14, at=[drop]); v.box((2.5, 5.5), (y - .42, y + .42), (9.15, 10.3), receiver, w=.1, at=[drop])
        v.box((3.0, 4.3), (y + .44 * s - .16, y + .44 * s + .16), (8.5, 9.75), belt_, w=.05, at=[drop]); v.round([(0, .34), (4.2, .34), (4.3, .22), (end - 5.45, .22), (end - 5.45, .12), (end - 5.9, 0)], drop @ put((5.45, y, 9.67)), jacket, 9, w=0)
        v.tube([(4.6, .9 * s, 8.9), (4.6, y, 9.4)], .15, FRAME, 4)

def rocket(v, hurt):
    """A case for rockets on the right, its open end ahead, the nose of a rocket in it; half of it has the army's colour."""
    lean = put((4.25, -3.55, 5.35), turned(('x', -24), *((('y', 9), ('z', -5)) if hurt else ()))); wall = worn(rgb(196, 192, 182), rgb(214, 210, 200), rgb(150, 146, 136), .4, 7)
    def case(c): wall(c); c.lay(band(-2.75, -2.5, c.a, .03) + band(2.9, 3.1, c.a, .03), IRON * .8); front = step(3.4, 3.5, c.a) * (c.LN[:, 0] > .7); c.lay(front * step(1.02, .96, np.maximum(np.abs(c.b), np.abs(c.c))), DARK * .6); c.lies -= front
    half = 1.28; section = lambda x, h: [(x, h, h * .6), (x, h * .6, h), (x, -h * .6, h), (x, -h, h * .6), (x, -h, -h * .6), (x, -h * .6, -h), (x, h * .6, -h), (x, h, -h * .6)]
    v.on('BOX08'); v.add(solid([section(-3.6, half * .86), section(-3.3, half), section(3.62, half)], .08), case, lean)
    def nose(c): c.lay(c.all, rgb(176, 50, 38), .5); c.lay(step(.5, .55, c.a) * step(.75, .7, c.a), FLEECE); c.bare = c.all
    v.round([(0, .78), (.2, .7), (.6, .36), (.78, 0)], lean @ put((3.3, 0, 0)), nose, 9, w=0)
    v.tube([(3.2, -.6, 5.2), (3.2, -2.6, 5.6)], .2, FRAME, 4); v.tube([(1.3, -.8, 5.0), (1.3, -2.5, 5.2)], .2, FRAME, 4)
    v.on('HOUSECOLOR01'); k = half + .05
    v.add(raised(solid([[(x, k, .2), (x, k, .64 * k), (x, .64 * k, k), (x, -.64 * k, k), (x, -k, .64 * k), (x, -k, -.62 * k), (x, -k * .9, -.6 * k), (x, k * .9, .2)] for x in (.5, 2.6)], 0), .25), bright(1.15), lean)

def various(hurt=False, load='bomb', bend=''):
    from vehicles import finds, gla_mended, ideas_gla2, rank_finds
    v = rank_finds.bike(make(hurt, load, bend=bend), hurt); gla_mended.bike(v); ideas_gla2.bike(v, hurt); return finds.dealt(v)
