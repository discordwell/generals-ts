# The oil derrick that everybody fights for: a tower of steel, a deck with barrels, and a yellow pump that nods while somebody owns it. The game moves the pump, flies the flag and lights the fires; the lamps on the tower are its own as well.
#
# What of ours goes with what: OILDERRICK the beam with its horse's head (it rocks), HOUSECOLOR01 the army's colour on both its ends, CYLINDER02 and CYLINDER06 the upper and lower half of the two rods at its tail, HAMMERS the cranks with their weights (they turn all the way round), CABLE the rod that goes down
# into the well. All else stands still and hangs on the foot of the model.
from things.things import *
from things.supplies import drum

YELLOW, STEEL_, PALE, SLAB, GROUND, CASK = rgb(204, 174, 82), rgb(92, 97, 104), rgb(156, 160, 162), rgb(208, 198, 172), rgb(146, 138, 116), rgb(50, 94, 80)
MOVING = ('OILDERRICK', 'HOUSECOLOR01', 'CYLINDER02', 'CYLINDER06', 'HAMMERS', 'CABLE')
STATE = {'whole': dict(bend=0., way=0., quick=1.), 'damaged': dict(bend=16., way=-56., quick=.85), 'ruin': dict(bend=34., way=-60., quick=.3)}          # how far the tower leans at its top, where to, and how suddenly

class Tower:
    """Where the corners of the tower are: straight up, or bent over from the height of its second storey."""
    X, Y, LOW, HIGH = -11.15, 8.6, 2.6, 41.4
    def __init__(t, bend, way, quick):
        t.w = np.radians(way); t.path = [(0., 0., 0.)]; n, z0 = 60, 17.; step_ = (46 - z0) / n
        for i in range(n): a = np.radians(bend) * min(1, (i + .5) / n / quick); x, z, _ = t.path[-1]; t.path.append((x + np.sin(a) * step_, z + np.cos(a) * step_, a))
        t.z0, t.step = z0, step_
    def frame(t, z):
        """The plane of the tower at this height, as it is when it stands upright."""
        if z <= t.z0: return put((t.X, t.Y, z))
        i = min((z - t.z0) / t.step, len(t.path) - 1); k = min(int(i), len(t.path) - 2); x, up, a = np.array(t.path[k]) + (np.array(t.path[k + 1]) - t.path[k]) * (i - k); turn = about('z', np.degrees(t.w)) @ about('y', np.degrees(a)) @ about('z', -np.degrees(t.w)); return put((t.X + np.cos(t.w) * x, t.Y + np.sin(t.w) * x, t.z0 + up), turn)
    def half(t, z): return 8.1 + (3.7 - 8.1) * ((z - t.LOW) / (t.HIGH - t.LOW)) ** .88
    def at(t, z, a, b): return (t.frame(z) @ V(a * t.half(z), b * t.half(z), 0, 1))[:3]

def metal(colour, burnt=0., seed=1, rough=.55):
    def skin(c):
        c.lay(c.all, colour * (1 + .24 * (cloud(c.P, .3, seed, 2)[:, None] - .5))); worn(c, c.all, rgb(112, 78, 54), seed, .35, .22 + .3 * burnt, .2); c.rough[:] = rough
        if burnt: c.lay(burnt * step(.3, .62, cloud(c.P, .16, seed + 3, 3)), rgb(30, 28, 27))
    return skin

def tower(v, t, burnt=0., floors=(2.6, 11.4, 19.4, 27., 34.4, 41.4), crown=True):
    dark, plate = metal(STEEL_, burnt, 2), metal(STEEL_ * 1.75, burnt, 3); corners = ((1, 1), (-1, 1), (-1, -1), (1, -1)); sides = list(zip(corners, corners[1:] + corners[:1])); pairs = list(zip(floors, floors[1:]))
    v.rods([(t.at(a, *q), t.at(b, *q)) for a, b in pairs for q in corners], .58, dark); v.rods([(t.at(z, *p), t.at(z, *q)) for z in floors[1:] for p, q in sides], .42, dark)
    v.rods([w for a, b in pairs for p, q in sides for w in ((t.at(a, *p), t.at(b, *q)), (t.at(a, *q), t.at(b, *p)))], .34, dark)
    def knot(a, b, p, q): low, high, other = t.at(a, *p), t.at(b, *q), t.at(a, *q); k = t.half(a) / (t.half(a) + t.half(b)); x = unit(other - low); n = unit(np.cross(x, high - low)); return put(low + (high - low) * k, np.stack([x, np.cross(n, x), n], 1))
    v.add(solid([[(x, y, z) for x, y in ((1.1, 0), (0, 1.1), (-1.1, 0), (0, -1.1))] for z in (-.34, .34)], .05), plate, [knot(a, b, p, q) for a, b in pairs for p, q in sides], fine=.8)
    z = list(range(3, 47, 11)) + [49.]; z = [q for q in z if floors[0] - 1 <= q <= (49. if crown else floors[-1])]; middle = lambda q: (t.frame(min(q, 46.)) @ V(0, 0, max(q - 46., 0), 1))[:3]; v.rods([(middle(a), middle(b)) for a, b in zip(z, z[1:])], .62, metal(PALE, burnt, 4), 6)
    if not crown: return
    M = t.frame(41.4); W = 4.55; local = lambda x, y, z: (M @ V(x, y, z, 1))[:3]; v.rods([(local(a * W, b * W, .3), local(a * W, b * W, 3.9)) for a, b in corners], .36, dark); v.rods([(local(a * W, b * W, k), local(c * W, d * W, k)) for (a, b), (c, d) in sides for k in (.2, 2.2, 3.9)], .36, dark)
    v.rods([w for (a, b), (c, d) in sides for w in ((local(a * W, b * W, .5), local(c * W, d * W, 3.8)), (local(c * W, d * W, .5), local(a * W, b * W, 3.8)))], .22, dark); v.round([(0, 1.3), (1.4, 1.3), (1.7, .8), (1.7, 0)], put(local(0, 0, 4.2), M[:3, :3] @ UP), metal(PALE, burnt, 6), 8, .1)

def deck(v, burnt=0., whole=True):
    """A deck of grating on legs, with a railing, stairs, and barrels on it."""
    dark = metal(STEEL_, burnt, 7); x0, x1, y0, y1, top, rail = -9., 15.9, -2.8, 20.1, 7.4, 12.6
    def grating(c): c.lay(c.all, rgb(126, 120, 110) * (1 + .3 * (cloud(c.P, .14, 4, 3)[:, None] - .5))); c.lay(.5 * step(.5, .68, cloud(c.P, .2, 14, 3)), rgb(128, 84, 56)); c.lay(.92 * np.minimum(step(.2, .3, np.abs((c.x / 2.1) % 1 - .5)), step(.2, .3, np.abs((c.y / 2.1) % 1 - .5))) * (c.N[:, 2] > .5), rgb(30, 29, 30)); c.lay((.25 + .5 * burnt) * step(.45, .65, cloud(c.P, .12, 8, 3)), rgb(40, 37, 35)); c.rough[:] = .7; c.lies -= 1
    v.add(block(x1 - x0, y1 - y0, .8, .15), grating, put(((x0 + x1) / 2, (y0 + y1) / 2, top - .8))); v.add(block(x1 - x0 - 1.8, y1 - y0 - 1.8, 6.4, .1), rgb(40, 40, 42), put(((x0 + x1) / 2, (y0 + y1) / 2, .5)), fine=.3)
    xs, ys = np.linspace(x0, x1, 5), np.linspace(y0, y1, 4); g = np.random.default_rng(3); off = lambda: 0 if whole else g.uniform(-.9, .9); posts = [(x, y) for y in (y0, y1) for x in xs] + [(x1, y) for y in (4.6, 11.5)]; gone = set() if whole else {2, 3, 11}
    v.rods([((x, y, .6), (x + off(), y + off(), rail)) for i, (x, y) in enumerate(posts) if i not in gone], .36, dark); bays = [((a, y), (b, y)) for y in (y0, y1) for a, b in zip(xs, xs[1:])] + [((x1, y0), (x1, 4.6)), ((x1, 11.5), (x1, y1))]; gone = set() if whole else {1, 2, 8}
    v.rods([((*a, z), (*b, z + off())) for i, (a, b) in enumerate(bays) for z in (10.1, rail) if i not in gone], .28, dark); v.rods([w for a, b in bays for w in (((*a, .8), (*b, top - .5)), ((*b, .8), (*a, top - .5)))], .28, dark)
    v.add(block(1.7, 6.9, .4, .08), metal(PALE, burnt, 9), [put((x, 8.05, z)) for x, z in ((17.1, 6.1), (18.4, 4.7), (19.7, 3.3), (21., 1.9))]); v.rods([((16., y, top - .3), (21.8, y, .8)) for y in (4.6, 11.5)], .34, dark); v.rods([w for y in (4.6, 11.5) for w in (((16., y, rail), (21.3, y, 6.6)), ((21.3, y, 6.6), (21.3, y, .9)))], .26, dark)
    cask = [(0, 1.95), (2.2, 1.95), (2.35, 2.12), (2.5, 1.95), (4.3, 1.95), (4.45, 2.12), (4.6, 1.95), (6.5, 1.95), (6.5, 1.75), (6.25, 1.7), (6.25, 0)]; kinds = [k * (1. if whole else .72) for k in (CASK, CASK * 1.12, mix(CASK, rgb(120, 84, 58), .35))]
    for i, (x, y, z) in enumerate(((1.4, 17., top), (5.6, 14.3, top), (.4, 5.2, top), (18.6, 1.4, .9), (-12.1, 19.1, .9))): M = put((x, y, z), UP) if whole or i not in (1, 3) else put((x - 1, y - 2, z + 1.95), turned(('z', 35 + 80 * i))); v.round(cask, M, drum(kinds[i % 3], kinds[i % 3] * 1.15, 6.5), 10, 0.)

def ground(v, burnt=0., pole=True):
    """A slab of concrete with a pale kerb and large plates, oil round the well, a pole for the flag."""
    def plates(c):
        c.lay(c.all, GROUND * (1 + .5 * (cloud(c.P, .11, 2, 3)[:, None] - .5))); pump = (c.y < -4.2); d = np.minimum(np.abs((c.x + 3.6) % 7.2 - 3.6), np.abs((c.y + 4.2 + 2.7) % 5.4 - 2.7)); c.lay(.6 * step(.26, .08, d) * pump, rgb(96, 88, 74)); c.col = c.col * (1 + .1 * (chance(np.floor((c.x + 3.6) / 7.2), np.floor((c.y + 1.5) / 5.4)) - .5) * pump)[:, None]; rim = np.minimum(22.9 - np.abs(c.x), 22. - np.abs(c.y)); c.lay(step(1.75, 1.6, rim), SLAB * (1 + .2 * (cloud(c.P, .5, 6, 2)[:, None] - .5))); c.lay(.5 * np.exp(-((rim - 1.9) / .25) ** 2), rgb(84, 76, 64))
        for x, y, r, k in ((15.5, -13., 5.2, .75), (-12.5, -13.5, 6., .6), (2., -9., 3.4, .5), (18., 3., 3., .45)): c.lay(k * step(1.15, .55, np.hypot((c.x - x) / r, (c.y - y) / r) + .9 * (cloud(c.P, .3, 12, 3) - .5)), rgb(50, 45, 39)); c.rough = c.rough
        if burnt: c.lay(burnt * step(.3, .6, cloud(c.P, .07, 15, 3) + .1), rgb(38, 35, 33))
        rim = np.minimum(22.9 - np.abs(c.x), 22. - np.abs(c.y)); work = np.minimum.reduce([np.hypot((c.x - x) / r, (c.y - y) / r) for x, y, r in ((15.5, -13., 7.5), (-10., -13.5, 9.), (2., -13., 8.), (20., 8., 7.))])          # snow lies along the rim and where nobody goes, and nowhere near the pump and the stairs
        c.lies = np.maximum(.12, .85 * step(.3, .9, 1.1 * step(.7, 1.5, work) * (.6 + .4 * step(11, 2, rim)) + 1.1 * (cloud(c.P, .09, 21, 3) - .5)) * (1 - .8 * burnt)) - 1; c.rough[:] = .85
    v.add(block(45.8, 44., .9, .3), plates)
    if pole: v.round([(0, .8), (1.2, .8), (1.3, .45), (30., .36), (30., 0)], put((18.5, 16.8, .8), UP), metal(rgb(196, 190, 176), burnt * .7, 11), 7, 0., fine=.7)

def stand(v, burnt=0.):
    """What the pump stands on: two girders, its gear, the legs under the beam, and the head of the well."""
    dark, grey, gear = metal(STEEL_, burnt, 21), metal(YELLOW * .92, burnt, 22), metal(YELLOW * .8, burnt, 23); M = lambda *p: put(p)
    v.add(block(31., 1.3, 1., .1), dark, [M(-2.6, y, .8) for y in (-17.2, -10.5)]); v.add(block(7.4, 6.4, 3.2, .3), metal(rgb(150, 140, 120), burnt, 24), M(-13.3, -13.8, .8)); v.add(block(6.6, 4.6, 2.9, .4, .3), gear, M(-13.3, -13.8, 4.)); v.add(block(4.6, 3.6, 1.3, .4, .3), gear, M(-13.3, -13.8, 6.9)); v.round([(0, .5), (8.6, .5)], put((-13.8, -18.1, 7.6), LEFT), grey, 8, 0.)
    v.round([(0, 0), (0, 1.25), (3.2, 1.25), (3.2, 0)], put((-20.3, -12.3, 2.6)), metal(rgb(86, 104, 102), burnt, 25), 9, .15); v.add(block(3.4, 2.2, 1.4, .1), dark, M(-18.7, -12.3, .8))
    top = (.3, -13.8, 15.6); legs = [((-5.9, -19.3, 1.), (-.9, -15.4, 15.6)), ((-5.9, -8.3, 1.), (-.9, -12.2, 15.6)), ((7., -16.2, 1.), (1.2, -15., 15.6)), ((7., -11.4, 1.), (1.2, -12.6, 15.6))]; v.rods(legs, .78, grey); v.rods([((-4.2, -17.9, 6.), (-4.2, -9.7, 6.)), ((5., -15.9, 6.), (5., -11.8, 6.)), ((-4.2, -17.9, 6.), (5., -15.9, 6.)), ((-4.2, -9.7, 6.), (5., -11.8, 6.))], .4, grey)
    v.add(block(4.9, 5., 1.6, .3), metal(YELLOW, burnt, 26), M(.4, -13.8, 15.2)); v.round([(0, 0), (0, 1.15), (1.3, 1.15), (1.3, .8), (8.3, .8), (8.3, 1.15), (9.6, 1.15), (9.6, 0)], put((.4, -18.6, 17.5), LEFT), metal(YELLOW * .8, burnt, 27), 10, .1)
    v.add(block(6.4, 6.4, 1.8, .25), metal(YELLOW, burnt, 28), M(15.9, -13.7, .8)); v.round([(0, 1.9), (.5, 1.9), (.6, 1.2), (1.3, 1.2), (1.4, 1.7), (1.8, 1.7), (1.8, 0)], put((16.5, -13.9, 2.6), UP), metal(rgb(96, 104, 98), burnt, 29), 10, .1); v.rods([((16.5, -12.6, 2.3), (16.5, -6.4, 2.3)), ((16.5, -6.4, 2.3), (12.4, -2.4, 2.3))], .5, metal(rgb(112, 120, 110), burnt, 30), 7)
    v.round([(0, 1.), (.25, 1.), (.25, 0)], put((16.5, -9.4, 3.9), UP), rgb(150, 52, 40) * (1 - .6 * burnt), 9, .05); v.rods([((16.5, -9.4, 2.4), (16.5, -9.4, 3.9))], .25, dark)

def pump(v, burnt=0., names=True):
    """What moves. names: each part under the name of the game's; not in the ruin, where all lies still."""
    on = (lambda n: v.on(n)) if names else (lambda n: None); gold = metal(YELLOW, burnt, 31); tilt = put((.4, -13.8, 18.9), turned(('y', 11.)))
    def girder(c): gold(c); c.col = c.col * (1 - .35 * band(-.62, .62, c.c, .12) * (np.abs(c.LN[:, 1]) > .5))[:, None]
    on('OILDERRICK'); v.add(solid([[(x, y, z) for y, z in ((1.25, -1.25), (1.25, 1.25), (-1.25, 1.25), (-1.25, -1.25))] for x in (-12.6, 0, 13.)], .22), girder, tilt); v.add(block(5.4, 3.5, 1.1, .2), gold, tilt @ put((0, 0, -2.)))
    head = [(11.4, 20.9), (11.5, 15.4), (12.6, 12.2), (14.3, 10.3), (15.3, 10.2), (16.2, 12.6), (16.6, 15.6), (16.5, 18.6), (15.8, 21.), (13.4, 21.5)]
    def horse(c): gold(c); side = np.abs(c.N[:, 1]) > .7; c.col = c.col * (1 - .3 * side * np.exp(-((c.edge - .75) / .16) ** 2))[:, None]
    v.hull(head, (-15.45, -12.15), horse, .25); v.add(block(2.5, 7.4, 2.4, .35), gold, tilt @ put((-13.4, 0, -2.6))); v.add(block(2.2, 2.4, 2., .25), gold, tilt @ put((-12.9, 0, -1.2)))
    on('HOUSECOLOR01'); team = lambda c: (c.lay(c.all, rgb(236, 236, 232), team=True), c.__setattr__('rough', np.full(len(c.a), .6)))
    v.hull([(11.1, 20.6), (11.2, 18.7), (16.75, 18.7), (16.05, 21.15), (13.5, 21.75), (11.1, 21.2)], (-15.65, -11.95), team, .2); v.add(block(5.6, 2.9, 1., .2), team, tilt @ put((-11.1, 0, 1.15))); v.add(block(3.4, .2, 1.4, .05), team, [tilt @ put((-7.2, y, -.7)) for y in (1.33, -1.33)])
    grey = metal(PALE * 1.06, burnt, 33); on('CYLINDER02'); v.rods([((-13.65, y, 15.4), (-13.65, y, 20.)) for y in (-16.85, -10.4)], .5, grey, 8); on('CYLINDER06'); v.round([(0, 0), (0, .8), (9., .68), (9., 0)], [put((-13.7, y, 10.2), UP) for y in (-16.85, -10.4)], metal(rgb(128, 136, 140), burnt, 34), 8, .08)
    on('HAMMERS'); weight = [(-17.7, 9.5), (-16.9, 11.2), (-15.4, 12.05), (-12.2, 12.05), (-10.7, 11.2), (-9.8, 9.5), (-10.3, 8.5), (-12.55, 8.7), (-12.7, 5.3), (-13.3, 4.9), (-14.2, 4.9), (-14.8, 5.3), (-14.95, 8.7), (-17.2, 8.5)]
    for y in ((-19.15, -17.75), (-9.6, -8.2)): v.hull(weight, y, horse, .2)
    on('CABLE'); v.rods([((16.55, y, 18.), (16.6, y, 8.3)) for y in (-14.35, -13.45)], .17, rgb(70, 70, 72), 4); v.add(block(1.1, 1.9, .7, .1), grey, put((16.6, -13.9, 7.7))); v.rods([((16.6, -13.9, 7.8), (16.6, -13.9, -6.))], .32, grey, 6)

GONE = ['solid', 'BOX13', 'BOX75', 'INNERTOWER', 'TOWER', 'NIGHTFLOOR']          # of the game's: all that is solid, and its walls of painted lattice, which are not
# Where the game's four red lights blink on the crown of the tower: the corner to which each belongs, and its place
LIGHTS = {'whole': [((1, -1), (-6.5, 4.3, 45.5)), ((-1, -1), (-15.7, 4.3, 45.5)), ((1, 1), (-6.5, 13.4, 45.5)), ((-1, 1), (-15.7, 13.4, 45.5))], 'damaged': [((1, -1), (-5., 1., 43.2)), ((-1, -1), (-14.1, .8, 44.7)), ((1, 1), (-4.6, 9.4, 45.2)), ((-1, 1), (-13.8, 9.3, 46.9))], 'ruin': [((1, -1), (-.4, -6.9, 38.8)), ((-1, -1), (-9.1, -7.4, 42.2)), ((1, 1), (.5, .7, 43.9)), ((-1, 1), (-6.9, 0, 46.9))]}
def lights(v, state, t):
    M = t.frame(41.4)
    for (a, b), at in LIGHTS[state]:
        corner = (M @ V(a * 4.55, b * 4.55, 3.9, 1))[:3]; red_lamp(v, at, M[:3, :3], .5, .4)
        if np.linalg.norm(corner - at) > .6: v.rods([(corner, V(*at) - M[:3, 2] * .3)], .24, rgb(62, 64, 68))

def derrick(state):
    def make():
        burnt = {'whole': 0., 'damaged': .5, 'ruin': .78}[state]; v = Thing(size=1024, army=True, moving=MOVING, side=.66, deep=.34, rim=.12, bright=1.02); foot = 'body'; v.on(foot); v.keep = ['LAMP POST']
        v.replaces = ['zboderrick' + {'whole': '', 'damaged': '_d', 'ruin': '_e'}[state] + k for k in (('', '_n', '_s', '_ns') if state == 'whole' else ('', 'n', 's', 'ns'))]; v.without = GONE; whole = state == 'whole'
        ground(v, burnt); v.add(block(14.6, 14.6, 1.9, .3), metal(rgb(132, 126, 112), burnt, 12), put((-11.1, 8.6, .8))); t = Tower(**STATE[state]); tower(v, t, burnt); lights(v, state, t); deck(v, burnt, whole); stand(v, burnt); pump(v, burnt * .55); return v
    return make

def heap():
    """What is left: the tower broken in two and lying across the deck, the pump on its side, all of it burnt."""
    v = Thing(size=1024, army=True, side=.66, deep=.34, rim=.1, bright=.96); foot = 'body'; v.replaces, v.without = ['zboderrick_r', 'zboderrick_rs'], GONE; t = Tower(0., 0., 1.); b = .85
    v.on(foot); ground(v, .9, False); v.rods([((18.5, 16.8, .8), (18.3, 16.5, 5.)), ((18.6, 15., 6.1), (3., 3., 8.6))], .42, metal(rgb(120, 116, 108), b, 11), 7); v.on(foot, lean=put((-9, 7, .6), turned(('x', 9), ('y', -7))) @ put((9, -7, -2.6))); tower(v, t, b, (2.6, 11.4), False)
    lying = lambda x, y, z, low, *turns: put((x, y, z), turned(*turns)) @ put((-t.X, -t.Y, -low)); v.on(foot, lean=lying(-13., 9., 8.6, 19.4, ('y', 99), ('z', -64))); tower(v, t, b, (19.4, 27., 34.4), False); v.on(foot, lean=lying(9.5, -12., 4.8, 34.4, ('y', 92), ('x', 14), ('z', -18))); tower(v, t, b, (34.4, 41.4), False)
    v.on(foot, lean=put((3.4, 8.6, -2.9), turned(('y', 6), ('x', -5))) @ put((-3.4, -8.6, 0))); deck(v, b, False); v.on(foot, lean=put((-1.5, -15.5, 3.2), turned(('x', 82), ('y', 5), ('z', 9))) @ put((0, 13.8, -18.9))); pump(v, .55, False); v.on(foot)
    gold = metal(YELLOW * .8, .5, 23); v.add(block(7.4, 6.4, 3.2, .3), gold, put((-13.3, -13.8, .8), turned(('x', 3)))); v.add(block(6.6, 4.6, 3.4, .4, .3), gold, put((-13.5, -14., 3.9), turned(('x', 8), ('y', -5)))); v.add(block(6.4, 6.4, 1.8, .25), metal(YELLOW, .4, 28), put((15.9, -13.7, .8))); v.rods([((-5.9, -19.3, 1.), (-1.9, -16.4, 9.)), ((7., -11.4, 1.), (4., -12., 7.5))], .78, gold)
    g = np.random.default_rng(5); [v.add(stone(*g.uniform(1.4, 3., 2), g.uniform(1.2, 2.2), i, 5), metal(rgb(104, 94, 80), .5, 40 + i), put((g.uniform(-20, 20), g.uniform(-19, -3), .8), turned(('z', g.uniform(0, 360)))), fine=.6) for i in range(9)]; return v

ALL = {'zboderrick': derrick('whole'), 'zboderrick_d': derrick('damaged'), 'zboderrick_e': derrick('ruin'), 'zboderrick_r': heap}
