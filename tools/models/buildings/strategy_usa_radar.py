# The plan to search and destroy: on the roof of the block behind America's strategy center a radar that turns, the tallest aerials and two dishes that look about. strategy_usa_mast.py has the same while it comes up out of the roof.
from buildings.strategy_usa import *

REPLACES = {'whole': ['abstrategy_a3']}
WIDE, LOOK_ = (.977, -.215, 0), (-.147, -.627, .765)                      # of the radar at rest: along its width, and where it looks
# Where the game's bones lie at rest: place, X, Z. Everything is made round its bone, so that both files have the same.
BONES = {'BOX02': ((-33.65, -17.81, 29.74), WIDE, LOOK_), 'RADARPEICE04': ((-33.65, -17.81, 29.74), WIDE, LOOK_), 'RADAR PEICE03': ((-33.65, -17.81, 29.74), WIDE, LOOK_), 'RADAR PEICE02': ((-26.91, -20.71, 31.33), WIDE, LOOK_), 'RADAR PEICE01': ((-41.04, -17.67, 31.33), WIDE, LOOK_),
         'CYLINDER07': ((-28.33, 6.05, 34.03), (-.83, .56, 0), (.56, .83, 0)), 'CYLINDER01': ((-36.24, 2.39, 36.27), (1, 0, 0), (0, -1, 0))}
DISHES = (('CYLINDER07', (5.9, 1.9)), ('CYLINDER01', (4.5, 1.3)))          # how wide and how deep each is when it stands open
PALE, MESH, BARS, LID_ = rgb(214, 212, 202), rgb(60, 66, 68), rgb(142, 134, 114), rgb(128, 122, 104)
def case(c):
    """The box below the radar: walls as those of the house, on its dark lid a field of slats and two hatches"""
    concrete(RAW * .96, (5.2, 50), 23.6, 6, .5)(c); top = c.N[:, 2] > .8; c.lay(1. * top, LID_); masked(c, top, lambda c: (blotch(c, 1.1, .8, .3, 8, .8), joints(c, (5.3, c.y, -28.2), dark=.16, wide=.2))); field = np.maximum(np.abs(c.x + 34.2) - 3.4, np.abs(c.y + 24.6) - 1.9); c.lay(top * step(.3, .1, field) * (1 - .55 * step(.0, -.2, field) * step(.45, .7, ridges(c.y, .95))), DARK * 1.2)
    for y in (-15.6, -10.2): d = np.maximum(np.abs(c.x + 29.1) - .6, np.abs(c.y - y) - 1.7); c.lay(top * step(.35, .2, d), LID_ * 1.3); c.lay(top * step(.1, -.05, d), rgb(44, 58, 60))
    veil(c, .5, 5, top)

def frame(at, x, z): x, z = unit(V(*x)), unit(V(*z)); return put(at, np.stack([x, np.cross(z, x), z], 1))
def bowl(b, M, shape, folds=0):
    """A dish that looks along the Z of M, its feed on three legs. shape: how wide and how deep. folds: it is not open yet: a cone of cloth in so many pleats round its pole, as a shut umbrella"""
    r, deep = shape; M = M @ put((0, 0, 0), np.array([[0, 0, 1.], [0, 1, 0], [-1, 0, 0]]).T); back = metal(rgb(150, 150, 140))
    if folds:
        shut = r < 2; a = np.arange(4 * folds) * 2 * np.pi / (4 * folds); wide = lambda t: .42 + (r - .42) * t ** (1. if shut else .8); pleat = .2 if shut else .07; ring = lambda t: [(deep * t, k * math.cos(q), k * math.sin(q)) for q in a for k in (wide(t) * (1 + pleat * min(1, 2 * t) * math.cos(folds * q)),)]; net = np.array([ring(t) for t in np.linspace(0, 1, 4)])
        def cloth_(c, k=1.): metal(PALE * .84 * k)(c); q = np.cos(folds * np.arctan2(c.c, c.b)); c.col = c.col * (.8 + .24 * q)[:, None] * (1 - .25 * step(.6, 1., c.a / deep))[:, None]; c.lies -= 1
        b.add(soft(net, True), cloth_, M); b.round([(-.8, 0), (-.8, .4), (0, .48), (.3, .5)], M, back, 8, w=0); b.round([(deep - .2 if shut else 0, .2), (deep + .9, .16), (deep + .9, 0)], M, MESH, 6, w=0, fine=.6)
        if not shut: inner = soft(net, True)[0]; inner.normal = -inner.normal; inner.tri = inner.tri[:, ::-1]; b.add([inner], lambda c: cloth_(c, .6), M)
        return
    face_ = [(deep * t * t, r * t) for t in np.linspace(0, 1, 6)]
    b.round([(x + .05, q) for x, q in face_[::-1]], M, lambda c: (metal(PALE)(c), joints(c, (np.pi / 6, np.arctan2(c.c, c.b), 0), dark=.2, wide=.03), joints(c, (r / 3, np.hypot(c.b, c.c), 0), dark=.2, wide=.14), np.subtract(c.lies, .8, out=c.lies)), 22, w=0)
    b.round([(-.7, 0), (-.7, 1), (0, 1.1)] + [(x - .2, q) for x, q in face_[2:]] + [(deep + .1, r)], M, back, 22, w=0); tip = move(M, V(r * .85, 0, 0)[None])[0]
    for a in np.radians((90, 210, 330)): b.rod(move(M, V(deep * .6, r * .78 * math.cos(a), r * .78 * math.sin(a))[None])[0], tip, .17, MESH, 4)
    b.round([(r * .75, .25), (r * .8, .55), (r * 1.02, .55), (r * 1.1, .2)], M, MESH, 8, w=.08, fine=.6)
def closed(b, M, shape, folds):
    """What closes the pleats below, seen when the cone has turned"""
    r, deep = shape; a = np.arange(4 * folds) * 2 * np.pi / (4 * folds); rim_ = [(r * (1 + .2 * math.cos(folds * q)) * math.cos(q), r * (1 + .2 * math.cos(folds * q)) * math.sin(q)) for q in a]; b.add([panel(M @ put((0, 0, deep - .15)), rim_)], lambda c: (c.lay(c.all, MESH * .8), np.subtract(c.lies, 1, out=c.lies)), fine=.6)
def wing(b, M, x0, x1, off=(0, 0), bars=()):
    """A piece of the curved radar, from x0 to x1 along its width: an open lattice of thick round bars, four long ones and across them those at `bars`; it is widest in its middle, and tapers to both ends. off: where its bone lies on it"""
    up = lambda x: .0389 * x * x; half = lambda x: 3.48 * (1 - .39 * np.abs(x / 9.5) ** 1.8); at = lambda x, k, s=0.: (x - off[0], k * half(x), up(x) - off[1] + s); xs = np.linspace(x0, x1, 4)
    def steel(c): metal(BARS)(c); blotch(c, 1.12, .76, .35, 5, .8); c.lies -= 1
    for k in (-1, -.34, .34, 1): b.tube(move(M, np.array([at(x, k) for x in xs])), .46 if abs(k) == 1 else .4, steel, 6)
    for x, r in bars: b.tube(move(M, np.array([at(x, -1, -.1), at(x, 1, -.1)])), r, steel, 6)
def build(b, dishes):
    """dishes: (part, how wide and how deep, its bone, in how many pleats it is still folded; below 0: only what closes the cone)"""
    deep = b.on; iron, pale = lambda c: (metal(MESH * 1.15)(c), np.subtract(c.lies, .8, out=c.lies)), metal(PALE)
    # Two plinths that come up out of the roof
    deep('ANTENNA ARRAY01')
    def silver_(c): metal(SILVER * V(.9, .95, 1.02))(c); joints(c, (4.1, c.t, 1), dark=.45, wide=.24); c.lay(step(23.3, 23.1, c.z), RAW * .96); streaks(c, 23.2, .5); top = c.N[:, 2] > .9; c.lay(1. * top, RIB); c.lay(top * step(.7, .9, c.edge), rgb(92, 82, 64)); veil(c, .66, 6)
    b.stack(box(-41.3, -21.4, -4.1, 11.3), [(17.2, 0), (23.3, 0), (23.7, .12), (26.9, 2.75)], silver_, w=.15); b.box((-37.9, -24.8), (-.6, 7.8), (26.6, 27), lambda c: (iron(c), np.subtract(c.lies, .7, out=c.lies)), w=.15)
    deep('RADAR BLOCK'); b.box((-39.4, -27.2), (-28.2, -7.2), (18.6, 23.4), case, w=.15); b.round([(0, 1.5), (.5, 1.5), (.9, 1.)], put((-33.7, -17.65, 23.2), UP), iron, 12, w=.15)
    deep('RADAR POLE'); b.round([(0, .8), (7.3, .7), (7.3, 1.15), (8.3, 1.15), (8.3, 0)], put((-33.7, -17.65, 21.95), UP), iron, 12, w=.12)
    # The radar: four wings, and the horn before them
    for part, x0, x1, off, bars in (('RADARPEICE04', 0, 5.1, (0, 0), ((.0, .62), (3.1, .58))), ('RADAR PEICE03', -5.1, 0, (0, 0), ((-3.1, .58),)), ('RADAR PEICE02', 5.1, 9.3, (7.24, 2.04), ((6.2, .58), (9.2, .62))), ('RADAR PEICE01', -9.3, -5.1, (-7.24, 2.04), ((-6.2, .58), (-9.2, .62)))): b.on(part); wing(b, frame(*BONES[part]), x0, x1, off, bars)
    # The horn: a pale wedge that comes to a point before them
    b.on('BOX02'); M = frame(*BONES['BOX02']); b.box((-.9, .9), (-.9, .9), (-.9, .3), iron, at=[M], w=.2); b.add(solid([[(x * q, y * q - lift, z) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, q, lift in ((.3, 1.1, 0), (3.7, .46, -.1), (7.3, .17, -.2))], .1), lambda c: (metal(rgb(206, 200, 180))(c), np.subtract(c.lies, 1, out=c.lies)), M)
    # The aerials on their platform, a cabinet, two short ones; what holds the dishes
    deep('BOXES'); b.box((-31, -25.8), (-.6, 3.9), (31.4, 33.4), iron); b.box((-29.7, -27.1), (.5, 2.8), (26.8, 31.5), iron, w=.15); cooler(b, (-37.2, -32), (.9, 7.2), (26.8, 30.2)); b.rod((-29.2, 5, 26.8), (-29, 5.1, 33.8), .5, pale, 8)
    for part, x, y, z, r in (('ANTENNA02', -28.95, .4, 50.6, .42), ('ANTENNA03', -29.65, 3.15, 66.7, .5), ('ANTENNA01', -26.7, 2, 58.7, .4)): deep(part); b.tube([(x, y, 19), (x, y, 34 + .3 * (z - 34)), (x, y, z)], [r, r * .85, r * .55], pale, 6); b.round([(0, r * 1.6), (.8, r * 1.6)], put((x, y, 34 + .45 * (z - 34)), UP), MESH, 8, w=.08, fine=.5)
    deep('ANTENNA04'); b.rods([((-36.7, 5.3, 19), (-36.7, 5.3, 44)), ((-34.9, 3.8, 19), (-34.9, 3.8, 42.5))], .34, pale, 6); b.rod((-36.24, 3.3, 33), (-36.24, 3.3, 36.6), .45, pale, 7); b.box((-37.4, -33.9), (3, 6), (32.4, 33.7), metal(CASE), w=.18)
    for part, shape, bone, folds in dishes:
        b.on(part); (bowl if folds >= 0 else closed)(b, frame(*bone), shape, abs(folds))
    b.on('body')

def make(state='whole'):
    b = Building(case, state, pages=1); b.look |= dict(dusty=0); build(b, [(part, shape, BONES[part], 0) for part, shape in DISHES]); return b
