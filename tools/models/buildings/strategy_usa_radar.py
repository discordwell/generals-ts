# The plan to search and destroy: on the roof of the block behind America's strategy center a radar that turns, the tallest aerials and two dishes that look about. strategy_usa_mast.py has the same while it comes up out of the roof.
from buildings.strategy_usa import *

REPLACES = {'whole': ['abstrategy_a3']}
WIDE, LOOK_ = (.977, -.215, 0), (-.147, -.627, .765)                      # of the radar at rest: along its width, and where it looks
# Where the game's bones lie at rest: place, X, Z. Everything is made round its bone, so that both files have the same.
BONES = {'BOX02': ((-33.65, -17.81, 29.74), WIDE, LOOK_), 'RADARPEICE04': ((-33.65, -17.81, 29.74), WIDE, LOOK_), 'RADAR PEICE03': ((-33.65, -17.81, 29.74), WIDE, LOOK_), 'RADAR PEICE02': ((-26.91, -20.71, 31.33), WIDE, LOOK_), 'RADAR PEICE01': ((-41.04, -17.67, 31.33), WIDE, LOOK_),
         'CYLINDER07': ((-28.33, 6.05, 34.03), (-.83, .56, 0), (.56, .83, 0)), 'CYLINDER01': ((-36.24, 2.39, 36.27), (1, 0, 0), (0, -1, 0))}
DISHES = (('CYLINDER07', 5.5), ('CYLINDER01', 4.2))
PALE, MESH = rgb(214, 212, 202), rgb(60, 66, 68)
case = lambda c: (metal(rgb(188, 176, 146))(c), joints(c, (5.2, c.t, 0), dark=.28, wide=.22), streaks(c, 24, .2))

def frame(at, x, z): x, z = unit(V(*x)), unit(V(*z)); return put(at, np.stack([x, np.cross(z, x), z], 1))
def bowl(b, M, r):
    """A dish that looks along the Z of M, with ribs behind it and its feed on three legs"""
    M = M @ put((0, 0, 0), np.array([[0, 0, 1.], [0, 1, 0], [-1, 0, 0]]).T); M = M if (M[:3, 0] @ M[:3, 0]) else M; s = np.linspace(0, 1, 6); deep = .34; face_ = [(deep * r * t * t, r * t) for t in s]
    b.round([(x + .05, q) for x, q in face_[::-1]], M, lambda c: (metal(PALE)(c), joints(c, (np.pi / 6, np.arctan2(c.c, c.b), 0), dark=.2, wide=.03), joints(c, (r / 3, np.hypot(c.b, c.c), 0), dark=.2, wide=.14), np.subtract(c.lies, .8, out=c.lies)), 22, w=0)
    b.round([(-.7, 0), (-.7, 1), (0, 1.1)] + [(x - .2, q) for x, q in face_[2:]] + [(deep * r + .1, r)], M, metal(rgb(150, 154, 150)), 22, w=0); tip = move(M, V(r * .85, 0, 0)[None])[0]
    for a in np.radians((90, 210, 330)): b.rod(move(M, V(deep * r * .6, r * .78 * math.cos(a), r * .78 * math.sin(a))[None])[0], tip, .17, MESH, 4)
    b.round([(r * .75, .25), (r * .8, .55), (r * 1.02, .55), (r * 1.1, .2)], M, MESH, 8, w=.08, fine=.6)
def wing(b, M, x0, x1, off=(0, 0), half=3.05):
    """A piece of the curved radar, from x0 to x1 along its width; off: where its bone lies on it"""
    xs = np.linspace(x0, x1, 5); up = lambda x: .0389 * x * x; lay_ = lambda y, s: np.array([(x - off[0], y, up(x) - off[1] + s) for x in xs]); n = np.array([unit(V(-2 * .0389 * x, 0, 1)) for x in xs])
    def net(c, back=False): u = np.abs(c.LN[:, 2]) > .3; c.lay(c.all, MESH * (.8 if back else 1)); x = c.a + off[0]; g = np.maximum(step(.3, .2, np.abs((x + .9) % 1.8 - .9)), step(.3, .2, np.abs((c.b + .76) % 1.52 - .76))); c.lay(g, PALE * (.8 if back else 1)); c.lies -= 1
    for s in (1, -1): b.add([grid(np.stack([lay_(-half, .1 * s), lay_(half, .1 * s)]), np.stack([n * s, n * s]))], lambda c, s=s: net(c, s < 0), M)
    edge = metal(PALE * .95); [b.tube(move(M, lay_(y, 0)), .26, edge, 5) for y in (-half, half)]; [b.rod(move(M, V(x - off[0], -half, up(x) - off[1])[None])[0], move(M, V(x - off[0], half, up(x) - off[1])[None])[0], .26, edge, 5) for x in (x0, x1)]; b.tube(move(M, lay_(0, -.4)), .24, MESH, 5)
def build(b, dishes):
    """dishes: (part, radius, its bone)"""
    deep = b.on; iron, pale = metal(MESH * 1.25), metal(PALE)
    # Two plinths that come up out of the roof
    deep('ANTENNA ARRAY01'); silver_ = lambda c: (metal(SILVER * 1.15)(c), joints(c, (4.1, c.t, 1), dark=.45, wide=.24), c.lay(step(22.9, 22.7, c.z), WALL * .95), c.lay(band(22.7, 23, c.z, .06) * .6, DARK)); b.stack(box(-41.3, -21.4, -4.1, 11.3), [(17.2, 0), (22.9, 0), (24.4, .25), (25.6, .9), (26.4, 1.8), (26.9, 3.1)], silver_, w=.15); b.box((-37.9, -24.8), (-.6, 7.8), (26.6, 27), iron, w=.15)
    deep('RADAR BLOCK'); b.box((-39.4, -27.2), (-28.2, -7.2), (18.6, 23.1), case); b.box((-38.7, -27.9), (-27.5, -7.9), (22.9, 23.4), metal(DARKSTEEL * 1.5), w=.15); b.box((-37.6, -29), (-26.8, -22.6), (23.2, 23.6), lambda c: (metal(CASE * .7)(c), c.lay((c.N[:, 2] > .8) * step(.2, .35, c.edge) * (.3 + .6 * ridges(c.y, 1.05)), DARK)), w=.12); b.box((-37.4, -29.2), (-12.6, -8.8), (23.2, 23.55), metal(CASE * .6), w=.12); b.round([(0, 2.1), (.8, 2.1), (1.4, 1.2)], put((-33.7, -17.65, 23.2), UP), iron, 14, w=.15)
    deep('RADAR POLE'); b.round([(0, .8), (7.3, .7), (7.3, 1.15), (8.3, 1.15), (8.3, 0)], put((-33.7, -17.65, 21.95), UP), iron, 12, w=.12)
    # The radar: four wings, and the horn before them
    for part, x0, x1, off in (('RADARPEICE04', .15, 5.2, (0, 0)), ('RADAR PEICE03', -5.1, -.15, (0, 0)), ('RADAR PEICE02', 5.2, 9.5, (7.24, 2.04)), ('RADAR PEICE01', -9.5, -5.2, (-7.24, 2.04))): b.on(part); wing(b, frame(*BONES[part]), x0, x1, off)
    b.on('BOX02'); M = frame(*BONES['BOX02']); b.box((-.9, .9), (-.9, .9), (-.9, .2), iron, at=[M], w=.2); b.tube(move(M, np.array([(0, -2.6, .3), (0, -1.7, 3.5), (0, -.3, 6.1)])), .3, pale, 6); b.add(solid([[(x * q, y * q, z) for x, y in ((-1, -.7), (1, -.7), (1, .7), (-1, .7))] for z, q in ((4.7, 1.15), (6.4, .55))][::1], .12), pale, M)
    # The aerials on their platform, a cabinet, two short ones; what holds the dishes
    deep('BOXES'); b.box((-31, -25.8), (-.6, 3.9), (31.4, 33.4), iron); b.box((-29.7, -27.1), (.5, 2.8), (26.8, 31.5), iron, w=.15); cooler(b, (-37.2, -32), (.9, 7.2), (26.8, 30.2)); b.rods([((-29.2, 5, 26.8), (-29, 5.1, 33.8)), ((-36.2, 3.6, 30), (-36.2, 3.6, 36.2))], .55, pale, 8)
    for part, x, y, z, r in (('ANTENNA02', -28.95, .4, 50.6, .42), ('ANTENNA03', -29.65, 3.15, 66.7, .5), ('ANTENNA01', -26.7, 2, 58.7, .4)): deep(part); b.tube([(x, y, 19), (x, y, 34 + .3 * (z - 34)), (x, y, z)], [r, r * .85, r * .55], pale, 6); b.round([(0, r * 1.6), (.8, r * 1.6)], put((x, y, 34 + .45 * (z - 34)), UP), MESH, 8, w=.08, fine=.5)
    deep('ANTENNA04'); b.rods([((-36.7, 5.3, 19), (-36.7, 5.3, 44)), ((-34.9, 3.8, 19), (-34.9, 3.8, 42.5))], .34, pale, 6); b.box((-37.4, -33.9), (3, 6), (32.4, 33.7), metal(CASE), w=.18)
    for part, r, bone in dishes: b.on(part); bowl(b, frame(*bone), r)
    b.on('body')

def make(state='whole'):
    b = Building(case, state, pages=1); b.look |= dict(dusty=0); build(b, [(part, r, BONES[part]) for part, r in DISHES]); return b
