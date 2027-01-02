# The crane beside the plate on which vehicles are mended: a green post on a wheel that runs in a track, an open cab of bars under a low lid in the army's colour, a long yellow arm, and on its cable a block with two claws. In the game it stands still (_a1), or rides up and down and lets its hook run along the arm while a vehicle is built (_a2).
# In both its cable hangs another way before it moves, so each state is made twice: `whole` and `whole_rides`, and so on.
from buildings.warfactory_china_parts import *

REPLACES = {s + w: [f'nbwarfact_a{n}{k}'] for s, k in (('whole', ''), ('damaged', 'd'), ('ruin', 'e')) for w, n in (('', 1), ('_rides', 2))}
POLE, ARM_ = rgb(116, 142, 84), rgb(208, 172, 58)
MID, TOP = (48.5, 23.7), (33, 24.2, 21.8)                                # the axis of its cab; where the cable leaves the arm

def paint_(base, rust): return lambda c: (steel(base, rust)(c), blotch(c, 1.1, .86, .2, 7))
def post_(b):
    k = b.state; rust = .35 + .3 * b.hurt; green = paint_(POLE, rust); dark = steel(rgb(92, 94, 92), rust); b.on('MESH07'); b.box((47.5, 50), (22.5, 25), (1.2, 20.2), green, w=.3); b.box((47.1, 50.1), (21.9, 25.6), (18.9, 20.2), dark, w=.25)
    for s in (1, -1): b.add(solid([[(x, 23.75 + s * y, z) for y, z in ((1, 12.4), (1, 9), (3.2, 1.9), (3.2, 1.05), (5.2, 1.05), (5.2, 1.9))] for x in (47.6, 49.9)], .2), green)
    b.box((47.4, 50.1), (18.9, 28.8), (1.05, 2.1), dark, w=.2); arm(b, green, dark, rust)
def arm(b, green, dark, rust):
    """One plain yellow beam, worn, with a black end."""
    def yellow(c): paint_(ARM_, rust)(c); c.lay(.6 * step(.56, .7, cloud(c.P * V(.45, 1, 1), .5, 11, 3)), rgb(124, 92, 44)); c.lay(.5 * step(.6, .72, cloud(c.P * V(.3, 1, 1), .35, 14, 3)), DARK * 1.6); joints(c, (8.6, c.x, 2.2), dark=.3, wide=.25); c.lies -= .5
    b.add(solid([[(x, y, z) for y, z in ((22.95, lo), (25.1, lo), (25.1, 23.9), (22.95, 23.9))] for x, lo in ((46.2, 21.8), (21.4, 21.8), (20.2, 22.5))], .16), yellow); b.box((19.5, 20.5), (22.8, 25.25), (22.4, 24.05), lambda c: c.lay(c.all, rgb(40, 38, 36)), w=.12)
    if b.state != 'ruin': b.bar((47.9, 24, 12.6), (40, 24, 22), [(-.7, -.6), (.7, -.6), (.7, .6), (-.7, .6)], dark)
    else: b.bar((47.9, 23.4, 13.6), (37.9, 21.6, 17.4), [(-.7, -.6), (.7, -.6), (.7, .6), (-.7, .6)], dark)      # torn off above
def cab(b):
    """An open cab: a floor, posts and slanting bars, and one sees through it."""
    b.on('MESH10'); x, y = (45.75, 51.55), (21.35, 26.25); bare = lambda c: (steel(rgb(236, 232, 214), .5 + .3 * b.hurt)(c), np.subtract(c.lies, .7, out=c.lies)); up, side_ = (20.2, 24.9), [((x[0], y[0]), (x[1], y[0])), ((x[1], y[0]), (x[1], y[1])), ((x[1], y[1]), (x[0], y[1])), ((x[0], y[1]), (x[0], y[0]))]; b.box((x[0] - .1, x[1] + .1), (y[0] - .1, y[1] + .1), (19.9, 20.4), paint_(POLE * .8, .4), w=.12)
    sticks(b, [((*a, up[0]), (*a, up[1])) for a, _ in side_] + [((*a, h), (*e, h)) for a, e in side_ for h in (24.7,)], .27, bare); sticks(b, [(((a[0] + (e[0] - a[0]) * t), a[1] + (e[1] - a[1]) * t, up[0] + .2), (a[0] + (e[0] - a[0]) * q, a[1] + (e[1] - a[1]) * q, up[1] - .2)) for a, e in side_ for t, q in ((.5, .04), (.5, .96))], .2, bare)
    b.box((47.4, 50), (22.6, 25.1), (20.4, 23.2), lambda c: (paint_(POLE * .55, .5)(c), np.subtract(c.lies, 1, out=c.lies)), w=.2)
def cap(b):
    """A low lid with six flat faces in the army's colour, worn and dirty."""
    M = np.eye(4) if not b.hurt else put((49.4, 24.7, 25.5), turned(('x', -10), ('y', 5))) @ put((-48.5, -23.7, -25.5)); b.on('HOUSECOLOR03', lean=M)
    def lid(c):
        army(c); a = np.arctan2(c.b - MID[1], c.a - MID[0]) / (np.pi / 3); k = np.floor(a); top = c.LN[:, 2] > .4; q = np.hypot(c.a - MID[0], c.b - MID[1]); c.col = c.col * (.84 + .3 * dice(k[:, None], 4))[:, None]; worn = step(.42, .74, cloud(c.L, .42, 6, 3)); c.col = mix(c.col, c.col * V(.6, .58, .55), .75 * worn); c.col = c.col * (1 - .16 * top * np.exp(-((np.abs(a - np.round(a)) * q) / .22) ** 2))[:, None]
        rust = .7 * step(.7, .78, cloud(c.L, .7, 9, 3)); c.lay(rust, rgb(104, 84, 66)); c.col = c.col * (1 - .3 * step(.8, 0, c.edge) * top)[:, None]; c.lies -= .4
    b.stack([(MID[0] + 4.95 * math.cos(t), MID[1] + 4.95 * math.sin(t)) for t in np.arange(6) * np.pi / 3], [(24.75, .12), (25.25, 0), (26.95, 3.7)], lid, w=.1)
def wheel(b):
    b.on('GEAR01', lean=np.eye(4) if b.state != 'ruin' else put((50.9, 25.3, 3.4), turned(('y', 13), ('x', 7))) @ put((-50.9, -25.3, -3.4)))
    def skin(c): q = np.hypot(c.b, c.c); steel(rgb(112, 112, 108), .5)(c); c.lay(band(.9, 1.75, q, .08) * step(.35, .5, np.abs(((np.arctan2(c.c, c.b) / (np.pi / 3)) % 1) - .5) * 2), DARK * 1.2)
    b.round([(0, 0), (0, 2.45), (.5, 2.45), (.5, 2.1), (1.3, 2.1), (1.3, 2.45), (1.75, 2.45), (1.75, 1.8), (1.5, 1.7), (1.5, .8), (1.85, .7), (1.85, 0)], put((50.1, 25.3, 3.4)), skin, 16, w=.08)
def hook(b, tilt):
    """Everything on the cable hangs in one line, `tilt` degrees off the plumb."""
    x, y, z = TOP; M = put(TOP, turned(('x', tilt))) @ put(-V(*TOP)); ring = steel(rgb(188, 190, 186), .25 + .3 * b.hurt)
    b.on('CABLE01', lean=M); b.rods([((x + d, y, z), (x + d, y, 15)) for d in (-.45, .45)], .2, IRON * .8, 5)
    b.on('HOUSECOLOR02', lean=M); b.stack(oblong((x - 1.65, x + 1.65), (y - 1.3, y + 1.3), (.7, .6)), [(12.3, .5), (13, 0), (14.3, 0), (15.1, .6)], army, w=.2)
    for part, s in (('HOOK01', 1), ('HOOK02', -1)): b.on(part, lean=M); b.tube([(x + s * d, y, h) for d, h in ((.9, 13.2), (2.4, 12.5), (3.35, 11.2), (3.4, 9.9), (2.5, 8.5), (1.7, 8.2))], [.5, .62, .62, .55, .42, .2], ring, 7, fine=.8)
def make(state='whole'):
    kind, rides = state.split('_')[0], 'rides' in state; b = Building(steel(), kind); b.soot = {'whole': [], 'damaged': [(51, 22, 26, 3), (34, 24, 23, 6), (48, 20, 2, 5)], 'ruin': [(51, 22, 25.5, 4), (30, 24, 23, 9), (48, 22, 4, 9), (42, 24, 22, 4)]}[kind]
    b.look |= dict(bright={'whole': 1.05, 'damaged': .88, 'ruin': .8}[kind], side=.92, dusty=.2); post_(b); cab(b); cap(b); wheel(b); hook(b, -7.8 if not rides else 2.9); return b
