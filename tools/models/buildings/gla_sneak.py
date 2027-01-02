# The GLA's sneak attack: a hatch of riveted steel that breaks out of the ground in the middle of an enemy's base. Earth bulges behind it and lies round it in a ring, with slabs of the broken ground in it; its frame looks up and ahead, its lid lies before it.
#   states: whole, damaged, ruin; start: the same as it comes up, in parts on the game's bones, each as it lies in the earth at the beginning
from buildings.gla_hole import *
from buildings import gla_hole

REPLACES = {'whole': ['ubsnatk_1', 'ubsnatk_s', 'ubsnatk_n', 'ubsnatk_ns'], 'damaged': ['ubsnatk_e', 'ubsnatk_es'], 'ruin': ['ubsnatk_r', 'ubsnatk_rs'], 'start': ['ubsnkatk_1anm', 'ubsnatk_sanm']}
Y0, Y1, MIDDLE = -15., 26., 5.5                                            # the frame, from side to side
BACK, FRONT = (-8.6, 17.6), (18.2, 2.)                                     # (x, height) of its upper and its lower sill
SLOPE = math.degrees(math.atan2(BACK[1] - FRONT[1], FRONT[0] - BACK[0])); LONG_ = math.dist(BACK, FRONT)
FACE = put((BACK[0], MIDDLE, BACK[1]), turned(('y', SLOPE)))                # the plane of its opening: X down to the front sill, Y to the left, Z out of it
STEEL, EARTH_ = rgb(112, 124, 122), rgb(134, 98, 68)
GONE = ['BOX25', 'BOX25B', 'LIGHT']
# How each part lies at the beginning, seen from where it stands in the end: a place, and how far it is turned about Y
RISE = {'DIRT': ((0, 0, -8.3), 0), 'BOX25': ((-7.4, 0, -26.2), 0), 'FRAME': ((-7.4, 0, -26.2), 0), 'BOX01': ((-26.9, 0, .7), 151.5), 'LID 02': ((26.1, 0, -34.8), 213.5)}


def edge_of(way, seed=5): q = np.c_[np.cos(np.ravel(way)), np.sin(np.ravel(way)), 0 * np.ravel(way)]; return 40. + 2.6 * (cloud(q * 2, .9, seed, 3) - .5) * 2 + 1.5 * (men.noise(q * 11, 1., 8) - .5) * 2
PIT = (-2.5, 5.)                                                            # the middle of what has fallen in
def crater(x, y):
    """The ruin: how far from the middle of the pit, 1 where the earth outside meets the map; its rings are torn, so each place is a little nearer or farther"""
    x, y = np.ravel(x).astype(float), np.ravel(y).astype(float); u, v = x - PIT[0], y - PIT[1]; way = np.arctan2(v, u); q = np.c_[np.cos(way), np.sin(way), 0 * way]; return np.hypot(u, v) / edge_of(way) + .055 * (cloud(q * 2.6, 1., 31, 3) - .5) * 2 + .05 * (cloud(np.c_[x, y, 0 * x], .14, 33, 3) - .5)
def streaks_(c, out, long, seed=5, much=.9):
    """Soot that a blast has thrown out of the mouth: thin tongues that run away from its middle, each of another length, and die away. out: how far each point is from the mouth, in units; long: how far the longest goes"""
    way = np.arctan2(c.y - PIT[1], c.x - PIT[0]); q = np.c_[np.cos(way), np.sin(way), 0 * way]; reach = long * (.38 + 1.1 * step(.36, .68, cloud(q * 3.1, 1., seed, 2))); thin = cloud(np.c_[q[:, :2] * 9., out * .05], 1., seed + 3, 3); grain = cloud(c.P, .9, seed + 7, 2); k = step(1., .15, out / reach + .7 * (thin - .5) + .35 * (grain - .5)) * step(.22, .46, thin + .6 * step(.5, .1, out / reach)); c.lay(much * k, ASH * (.5 + .7 * grain)[:, None]); c.lies -= .9 * k
def ground(state):
    """f(x, y) -> how high the earth lies"""
    top = dict(whole=17.4, damaged=15.6, ruin=7.)[state]
    def high(x, y):
        x, y = np.asarray(x, float), np.asarray(y, float); P = np.c_[np.ravel(x), np.ravel(y), 0 * np.ravel(x)]; X, Y = P[:, 0], P[:, 1]; n, m = cloud(P, .12, 3, 3) - .5, cloud(P, .36, 6, 3) - .5
        cx, cy = np.clip(X, BACK[0], FRONT[0]), np.clip(Y, Y0, Y1); sill = np.interp(cx, (BACK[0], FRONT[0]), (top, 1.6)); off = np.hypot(X - cx, Y - cy) + 2.6 * n * step(2, 6, np.hypot(X - cx, Y - cy)); heap_ = sill * np.interp(off, (0, 2, 6, 11, 16, 20), (.92, .86, .52, .20, .05, 0)) - 8 * step(15, 20, off)
        r, way = np.hypot(X + 2, Y - 5), np.arctan2(Y - 5, X + 2); out = edge_of(way); k = r / out; wave = np.interp(k + .05 * n, (.50, .62, .72, .80, .90, .97, 1.04, 1.2), (.9, .9, 4.2, 4.4, 1.7, .5, -1.1, -6)); low = step(-22, -8, np.abs(Y - MIDDLE) - 40 * step(15, 21, X)); wave = np.where(X > 15, wave * (.12 + .88 * step(14, 18.5, np.abs(Y - MIDDLE))), wave)          # before the sill it has been trodden flat
        if state == 'ruin':          # it has fallen in: a torn rim far out, lower towards whoever plays, so that one looks over it, and inside of it the ground goes down in two steps to the black
            k = crater(X, Y); rim_ = 5.5 + 2.8 * (cloud(np.c_[np.cos(way) * 2.2, np.sin(way) * 2.2, 0 * way], 1., 41, 3) - .5) * 2 - 2.6 * step(.62, .74, cloud(np.c_[np.cos(way) * 4, np.sin(way) * 4, 0 * way], 1., 44, 2)); rim_ *= .79 - .23 * np.cos(way + np.pi / 4); low_ = np.interp(k, (.29, .35, .38, .46, .50, .59, .65, .78), (-1.6, .4, 1.9, 2.3, 3.5, 3.9, 5.0, 6.0)); z = np.where(k < .78, low_ * (1 + (rim_ / 6. - 1) * step(.5, .78, k)), np.interp(k, (.78, .82, .88, .94, .99, 1.05, 1.2), (1, .98, .56, .24, .06, -.18, -1.)) * rim_)
            return np.reshape(z + (1.9 * n + 1.9 * m) * step(1.04, .9, k) * step(.34, .42, k), np.shape(x))
        return np.reshape(np.maximum(heap_, wave) + (3.2 * n + 2.2 * m) * step(1.06, .9, k) * np.interp(off, (0, 3), (.3, 1)) * np.where((X > 16) & (np.abs(Y - MIDDLE) < 16), .2, 1), np.shape(x))
    return high
def steel(tone=STEEL, rust=.5, hurt=0., pitch=3.2):
    """Plates with rivets along their edges, rust out of the joints"""
    def paint(c):
        metal(tone, 4, .2)(c); c.col = c.col * (.78 + .44 * cloud(c.P, .35, 5, 3))[:, None]; c.lay(rust * step(.50, .64, cloud(c.P, .22, 8, 3) + .16 * np.exp(-(c.edge / .6) ** 2)), RUSTY * .75); long = np.where(np.abs(c.LN[:, 0]) > .6, c.b, np.where(np.ptp(c.a) > np.ptp(c.b), c.a, c.b)); near = np.abs(c.edge - .55); at = (long + pitch / 2) % pitch - pitch / 2; c.col = c.col * (1 - .35 * step(.5, .25, np.hypot(near, at)))[:, None]; c.lay(step(.24, .14, np.hypot(near, at)), tone * 1.35)
        if hurt: c.lay(hurt * step(.44, .56, cloud(c.P, .16, 9, 3)), ASH)
        c.lies -= .85; c.bare = c.all * .6
    return paint
def strip(upto=None, edge=.35):
    """Paint of the army on steel: one plain bar, worn only along its edges. upto: what is hit has lost one end of it, from about this place on (along Y), where it is burnt and bare; the rest stays whole, or broken pieces of it look like letters"""
    def paint(c):
        sign(c); c.col = c.col * (.95 + .10 * cloud(c.P, .5, 4, 2))[:, None]; c.lay(.8 * step(.60, .68, cloud(c.L * V(.5, .3, 1), 1.1, 5, 3)) * np.exp(-(c.edge / edge) ** 2), STEEL * .8); c.bare = c.all * .8; c.lies -= 1
        if upto is not None: far = c.b - upto - .15 * c.c + 2.2 * (cloud(c.L * V(1, .8, 1), .55, 15, 3) - .5); gone = step(-.15, .25, far); c.col = c.col * (1 - .45 * step(-2.2, 0, far))[:, None]; c.team = c.team * (1 - gone); c.lay(gone, mix(STEEL * .55, ASH, step(.4, .6, cloud(c.P, .5, 9, 3))))
    return paint
def under(paint):
    """What looks at the ground in the end is seen while it swings over: it is painted as if it stood free"""
    def q(c): paint(c); c.free = .92 * (c.N[:, 2] < -.2)
    return q
def hole_(b, hurt, dark=1.):
    """What one sees in the opening: its sides of planks, steps that go down and are lost in the dark. In truth all of it lies above the ground, or the map would show"""
    a, e, x0, x1 = Y0 + 1.6, Y1 - 1.6, BACK[0] + 1.5, FRONT[0] - 1.2; face_ = lambda x: np.interp(x, (BACK[0], FRONT[0]), (BACK[1], FRONT[1])) - .6; deep = lambda c: np.clip((c.z - .5) / np.maximum(face_(c.x) - .5, .6), 0, 1); lit_ = lambda c: .012 + .46 * deep(c) ** 3.6
    def side(c): planks(rgb(150, 118, 80), 1.9, 7)(c); c.col = c.col * lit_(c)[:, None]; c.lies -= 2; c.bare = c.all
    for s, y in ((1, a), (-1, e)): b.add([face(np.array([(x0, y, .5), (x1, y, .5), (x1, y, face_(x1) + .3), (x0, y, face_(x0) + .3)])[::-s], V(0, s, 0))], side, fine=.7)
    b.add([face(np.array([(x0, a, .5), (x0, e, .5), (x0, e, face_(x0) + .3), (x0, a, face_(x0) + .3)]), V(1., 0, 0))], side, fine=.6)
    def steps_(c): u = (x1 - c.x) / (x1 - x0); i = np.floor(u * 9); q = (u * 9) % 1; light_ = np.clip(1 - u * 1.6, 0, 1) ** 2.4; c.lay(c.all, rgb(168, 128, 84), .95); c.col = c.col * (.8 + .4 * cloud(c.P, .5, 3, 2))[:, None] * ((.16 + .84 * step(.22, .34, q)) * light_ * .5 * dark)[:, None]; c.lies -= 2 * step(.1, .35, u) + .6; c.bare = c.all
    b.floor([(x0, a), (x1 + .8, a), (x1 + .8, e), (x0, e)], .9, steps_, fine=.8)
def girder(b, a, e, wide, high, paint, up=None, **k):
    """A hollow steel beam from a to e"""
    b.bar(a, e, [(-wide / 2, -high / 2), (wide / 2, -high / 2), (wide / 2, high / 2), (-wide / 2, high / 2)], paint, w=.28, **k)
def frame(b, hurt=0., bend=0.):
    """Two sides, a sill below and one above, corner plates with large bolts"""
    coat = steel(STEEL * 1.28, .35, hurt); p = lambda x, y, z=0.: move(FACE, V(x, y, z)[None])[0]; h = (Y1 - Y0) / 2 - 1.5
    for s in (1, -1): girder(b, p(-1.2, s * h, -.4), p(LONG_ + .6, s * h, -.4 - (bend if s > 0 else 0)), 3., 3.2, coat); girder(b, p(.5, s * (h - 1.9), -1.), p(LONG_ - .5, s * (h - 1.9), -1.), .9, 1.6, steel(STEEL * .7, .8, hurt))
    girder(b, p(LONG_, -h - 1.5, -.3), p(LONG_, h + 1.5, -.3 - bend), 3.2, 2.8, coat); girder(b, p(.2, -h - 1.5, .2), p(.2, h + 1.5, .2 - .6 * bend), 3.4, 3.4, coat)
    for x in (.4, LONG_ - .2):
        for s in (1, -1): b.box((-2.5, 2.5), (-2.3, 2.3), (1.2, 1.75), steel(STEEL * 1.45, .25, hurt, 9), at=[FACE @ put((x, s * h, -(bend if s > 0 else 0) * (1 if x > 5 else .6)))], w=.14); b.round([(0, .5), (.45, .5), (.45, 0)], [FACE @ put((x + i, s * h + j, 1.7 - (bend if s > 0 else 0) * (1 if x > 5 else .6)), UP) for i in (-1.5, 1.5) for j in (-1.4, 1.4)], IRON * 1.1, 6, w=.1, fine=.7)
def board(b, M, hurt=0., sides=(-1, 1), upto=None):
    """The plate that stands up over the opening, with the army's strip on it. M: the middle of its lower edge; Y along it, Z up it, it looks along X"""
    coat = under(steel(STEEL * 1.38, .4, .7 * hurt)); b.box((-.5, .5), (-15.4, 15.4), (-.4, 7.4), coat, at=[M], w=.2); b.box((.45, .95), (-10.6, 10.6), (2.7, 6.3), under(strip(upto)), at=[M], w=.15, fine=1.2); b.box((-.6, .75), (-10.6, 10.6), (7.35, 7.8), under(strip(upto)), at=[M], w=.1)
    for y in sides: b.hull([(-3.6, -.2), (0, -.2), (0, 5.6)], (y * 9 - .3, y * 9 + .3), steel(STEEL * .8, .7, hurt), w=.1, at=M)
Y_LID, LID_ = 15.4, 20.7                                                      # half its width; how far its plates go, before the army's strip across its end
def inner_side(hurt):
    """The side that lies open to the sky once it has swung over: bare plates with a seam between them, rivets along each"""
    def paint(c):
        steel(STEEL * .92, .45, hurt, 4.2)(c); top = np.abs(c.LN[:, 2]) > .5; i, j = np.floor(c.a / 10.3), np.floor((c.b + Y_LID) / 10.27); c.col = c.col * (1 + top * (.26 * chances(5, i, j) - .13))[:, None]; u, v = np.abs((c.a + 5.15) % 10.3 - 5.15), np.abs((c.b + Y_LID + 5.13) % 10.27 - 5.13); c.col = c.col * (1 - .5 * top * np.exp(-(np.minimum(u, v) / .18) ** 2))[:, None]
        for near, at in ((u, c.b), (v, c.a)): d = np.hypot(np.abs(near - .8), (at + 1.03) % 2.06 - 1.03); c.col = c.col * (1 - .35 * top * step(.5, .25, d))[:, None]; c.lay(.8 * top * step(.26, .14, d), STEEL * 1.25)
        c.lay(.45 * top * step(.52, .68, cloud(c.L * V(1, .35, 1), .22, 29, 3)), RUSTY * .6)
    return paint
def outer_side(c):
    """The side that bursts out of the dust: the sign of the diggers in a great red disc, in a ring of pale steel"""
    u, v = c.a - 10.4, c.b; r = np.hypot(u, v); steel(STEEL, .4)(c); q = diggers(-v / 1.12, -u / 1.12) * 1.12 + .3 * (cloud(c.L, .7, 3, 2) - .5); worn_ = .72 + .28 * step(.30, .44, cloud(c.L * V(1, 1, 0), .6, 12, 3)); c.lay(step(.2, -.2, r - 9.9), rgb(206, 196, 172)); c.lay(step(.15, -.15, r - 8.9) * worn_, rgb(196, 44, 30)); c.lay(step(.15, -.15, r - 8.9) * step(.15, -.15, q), DARK * .7); c.col = c.col * (1 - .5 * np.exp(-((r - 9.9) / .2) ** 2))[:, None]; c.free = c.all * .95
def lid(b, M, hurt=0., cut=None, upto=None, hinges=True, end=True):
    """The lid as it lies before the opening: plates in a frame of steel, two long hinges over them, the army's strip across its end. Its other side has the sign. cut: its outline where it is torn; M: the middle of its hinge"""
    y = Y_LID; plan = cut or [(0, -y), (LID_, -y), (LID_, y), (0, y)]; frame_ = under(steel(STEEL * 1.3, .35, hurt)); b.stack(plan, [(-.5, 0), (.55, 0)], under(inner_side(hurt)), at=[M], w=.2, fine=1.1); b.add([panel(put((0, 0, -.53)), plan, back=True)], outer_side, M, fine=.9)
    def end_(c): strip(upto)(c); below = c.LN[:, 2] < -.3; c.col = np.where(below[:, None], STEEL * .9, c.col); c.team = c.team * ~below          # the side with the sign has no colour but that
    if end: b.box((LID_ - .1, 25), (-y, y), (-.5, .9), under(end_), at=[M], w=.25, fine=1.1)
    for s in (1, -1) if not cut else (): b.box((0, LID_), tuple(sorted((s * (y - 1.3), s * y))), (-.5, .95), frame_, at=[M], w=.15)
    if not cut: b.box((LID_ - 1.4, LID_), (-y + 1.3, y - 1.3), (.4, .95), frame_, at=[M], w=.12)
    for s in (-8.6, 8.6) if hinges else ():
        b.stack([(-.4, s - 1.25), (9, s - 1.1), (15.4, s - .6), (16.2, s), (15.4, s + .6), (9, s + 1.1), (-.4, s + 1.25)], [(.5, 0), (1., 0)], under(lambda c: (c.lay(c.all, IRON * .5, .6), np.subtract(c.lies, .8, out=c.lies))), at=[M], w=.1)
        b.round([(0, .55), (.35, .5), (.5, 0)], [M @ put((x, s, 1.), UP) for x in (2., 6.5, 11, 14.6)], IRON * 1.15, 6, w=0, fine=.7); b.round([(-1.9, 0), (-1.9, .95), (1.9, .95), (1.9, 0)], M @ put((-.6, s, .5), np.stack([V(0, 1., 0), V(-1., 0, 0), V(0, 0, 1.)], 1)), IRON, 8, w=.12)
    b.tube([move(M, V(*q)[None])[0] for q in ((17.6, -2.4, .9), (17.6, -2.4, 1.9), (17.6, 2.4, 1.9), (17.6, 2.4, .9))], .3, IRON * 1.1, 5)
def slabs(b, high, groups, seed=3):
    """Pieces of the ground that it has broken, as dark as the earth in which they stick: in a few groups, a large one and smaller ones beside it, half sunk in. groups: (degrees, how many)"""
    g = np.random.default_rng(seed); places = [[], []]
    for way, n in groups:
        for i in range(n):
            w = math.radians(way + (g.uniform(6, 14) * (i + 1) // 2 * (-1) ** i if i else 0)); s = g.uniform(7.5, 9.5) if i == 0 else g.uniform(2.2, 5.6); r = float(edge_of(w)[0]) * g.uniform(.66, .92); x, y = -2 + r * math.cos(w), 5 + r * math.sin(w); M = put((x, y, float(high(x, y)) - .10 * s), turned(('y', g.uniform(-34, 20)), ('x', g.uniform(-26, 26)), ('z', math.degrees(w) + g.uniform(-40, 40)))); M[:3, :3] = M[:3, :3] * (s * .8, s * g.uniform(.6, 1.3), g.uniform(.8, 1.5)); places[i % 2].append(M)
    for i, q in enumerate(places): o = np.array([[(-.5, -.5), (.5, -.34), (.34, .30), (-.22, .5)], [(-.42, -.5), (.18, -.44), (.55, .1), (-.5, .46)]][i]); b.add(solid([np.c_[o * k, np.full(4, z)] for z, k in ((-1.2, .8), (.8, 1))], .14), lambda c, i=i: (c.lay(c.all, EARTH_ * .80, .95), np.multiply(c.col, (.56 + .66 * cloud(c.P, .6, 4 + i, 3))[:, None], out=c.col), np.subtract(c.lies, .2, out=c.lies)), q, fine=1.1)
def casts_frame(b, top, less=0., board_=None):
    """The shadow of what stands up: the wedge below the opening, and the board over it"""
    p = [(BACK[0] + .8, -1), (FRONT[0] - .8, -1), (FRONT[0] - .8, FRONT[1] - .6), (BACK[0] + .8, top)]; b.cast.append(solid([[(x, y, z) for x, z in p] for y in (Y0 + .8 + less, Y1 - .8 - less)], 0))
    if board_ is not None: b.cast.append(solid([move(board_, np.array([(-.3, y, z) for y, z in ((-15, -1), (15, -1), (15, 7.2), (-15, 7.2))]) + (x, 0, 0)) for x in (0, .5)], 0))

def broken_frame(b, burn):
    """The ruin: its left upper corner still stands on a post over the black pit, with half of the sill and the army's board hanging from it; the rest has come down across the pit"""
    coat = steel(STEEL * 1.3, .4, .35 * burn); charred = steel(STEEL, .5, .8 * burn); beam = lambda a, e, w=3.6, h=3.6, paint=coat: girder(b, a, e, w, h, paint); y = Y1 - 1.5; corner = (-8.2, y, 18.4)
    beam((19.5, y + .6, 2.2), corner); beam((-9.6, y + 1.2, 0), (-8.4, y, 18.), 3.4, 3.4); beam((-8.2, y + 1.4, 18.9), (-10.4, 7.5, 15.2), 3.4, 3.4); beam((-22, y + 4.5, 2.4), (-9.4, y + 1, 15.5), 1.6, 1.6, charred)
    beam((19, y + 2, 1.9), (20.2, -3.5, 2.6), 3.2, 2.8); beam((21.5, -9.5, 2.4), (14, 9, 12.8), 2.4, 2.4, charred); beam((15, -13.5, 2.6), (-14, -8.5, 5.2), 3., 3.2, charred); beam((-20, -7, 7.6), (-3, 6, 3.), 2., 2.2, charred)
    b.box((-2.5, 2.5), (-2.3, 2.3), (1.3, 1.85), steel(STEEL * 1.12, .35, .4 * burn, 9), at=[put((-8., y, 18.7), turned(('y', SLOPE)))], w=.14); b.round([(0, .5), (.45, .5), (.45, 0)], [put((-8., y, 18.7), turned(('y', SLOPE))) @ put((i, j, 1.8), UP) for i in (-1.5, 1.5) for j in (-1.4, 1.4)], IRON * 1.1, 6, w=.1, fine=.7)
    M = put((-10.6, 9.4, 9.6), turned(('y', -24), ('x', 31), ('z', 7))); board(b, M, .4 * burn, (-1,), 8.)
    [b.box((-7, 7), (-1.1, 1.1), (-.4, .4), planks(ASH * 2.2, 1.), at=[put((x, y_, z), turned(('y', k), ('z', w)))], w=.1) for x, y_, z, k, w in ((3, -4, 3.4, 18, 52), (8, 17, 3.2, -16, 112))]
    lid(b, put((31.5, 29.5, 2.2), turned(('y', 4), ('x', -3), ('z', -42))), .55 * burn, [(0, -15.4), (20.7, -15.4), (20.7, 8.2), (18.2, 10.6), (16.6, 12.2), (15.8, 15.4), (0, 15.4)], end=False)
    b.box((-2.2, 2.2), (-8.5, 8.5), (-.4, .9), strip(4.5), at=[put((39.5, -5.5, 1.9), turned(('x', 5), ('y', -4), ('z', 14)))], w=.25, fine=1.1)
    b.stack([(-4.2, -13), (3.6, -14), (4.2, -3), (2.6, 2), (4.4, 7), (3.8, 14), (-3.9, 13)], [(-.4, 0), (.4, 0)], inner_side(.7 * burn), at=[put((-36.5, 1, 3.9), turned(('y', -17), ('x', 4), ('z', -12)))], w=.15)
    b.cast += [q for a, e in (((19, y, 1.5), (-7.6, y, 18.)), ((-9.4, y + 1, 0), (-8.2, y, 18.)), ((-8.4, y, 18.4), (-10.2, 8, 15.)), ((21, -8.5, 2.4), (14.2, 8.5, 12.4))) for q in [solid([move(along(a, e), np.array([(x, u, v) for u, v in ((-1.2, -1.2), (1.2, -1.2), (1.2, 1.2), (-1.2, 1.2))])) for x in (0, math.dist(a, e))], 0)]]
    b.cast.append(solid([move(M, np.array([(x, y_, z) for y_, z in ((-15, -.2), (15, -.2), (15, 7.2), (-15, 7.2))])) for x in (-.3, .2)], 0))
def make(state='whole'):
    kind = 'whole' if state == 'start' else state; b = Building(soil(), state, hidden=GONE); tank.SIZE = 1024; lighter_pictures(76); b.hurt = kind != 'whole'; b.look |= dict(dusty=.12, deep=.40, bright=1.); on = (lambda part: b.on(part)) if state == 'start' else (lambda part: b.on('body')); high = ground(kind); burn = dict(whole=0., damaged=.8, ruin=.95)[kind]
    far = lambda c: np.hypot(c.x + 2, c.y - 5) / edge_of(np.arctan2(c.y - 5, c.x + 2))
    def more(c):
        k = far(c)
        if kind == 'ruin':          # lighter on the rim, darker from step to step, black in the middle
            q = crater(c.x, c.y); c.col = .90 * c.col * (1 - .34 * step(.86, .98, q) + .52 * band(.72, .84, q, .05) - .14 * step(.72, .66, q) - .20 * step(.52, .44, q) - .34 * (band(.46, .50, q, .02) + band(.59, .65, q, .02)) * step(.8, .95, 1 - .2 * c.N[:, 2]) - .22 * step(.9, .6, c.N[:, 2]))[:, None]; fresh(c, .9, k); streaks_(c, np.maximum(q - .36, 0) * 40, 30., much=.8); deep = step(.43, .35, q + .05 * (cloud(c.P, .4, 13, 2) - .5)); c.col = c.col * (1 - deep)[:, None]; c.lies -= 2 * step(.48, .42, q); c.bare = np.maximum(c.bare, .5 * step(.9, .7, q)); return
        c.col = c.col * (1 - .30 * step(.60, .50, k) * step(3, 1, c.z) - .30 * step(.86, 1.02, k) + .40 * band(.66, .86, k, .05) * step(2.2, 4.6, c.z) - .34 * band(.44, .66, k, .05) * step(3.4, 1.4, c.z) - .22 * step(.9, .6, c.N[:, 2]))[:, None]; fresh(c, .9, k)
        if kind == 'damaged': streaks_(c, np.hypot(np.maximum(np.maximum(BACK[0] - c.x, c.x - FRONT[0]), 0), np.maximum(np.maximum(Y0 - c.y, c.y - Y1), 0)), 22., 9, .9)
    earth_ = soil(EARTH_, 4, .34, .9, more=more); inner = (-33., 21., -26., 37.); window_ = (BACK[0] - .6, FRONT[0] + .4, Y0 + .6, Y1 - .6)
    on('DIRT'); earth(b, high, (-46, 42), (-38, 47), 3. if kind != 'ruin' else 2.6, (-30, 18, -23, 34) if kind != 'ruin' else None, earth_, -1., fine=.55 if kind != 'ruin' else .66); b.mound = np.array([(x, y, float(high(x, y))) for x in np.arange(-46, 43, 2.) for y in np.arange(-38, 48, 2.)]); lumps(b, edge_of, 60, (.9, 3.), (.55, 1.03) if kind != 'ruin' else (.72, 1.03), 4, EARTH_ * 1.05, (-2, 5)); slabs(b, high, ((212, 4), (118, 3), (292, 3)))
    if kind != 'ruin': on('BOX25'); earth(b, lambda x, y: high(x, y) - .35 * (np.maximum(np.maximum(-30 - x, x - 18), np.maximum(-23 - y, y - 34)) > 0), inner[:2], inner[2:], 2.7, window_, earth_, -9., fine=.7)
    if kind != 'ruin':
        on('FRAME'); hole_(b, burn, 1. if kind == 'whole' else .7); frame(b, burn, 0. if kind == 'whole' else 2.2); on('BOX01'); M = put((-8., MIDDLE, 17.2), turned(('y', -38))) if kind == 'whole' else put((-7.4, MIDDLE, 15.9), turned(('y', -30), ('x', 9), ('z', 5))); board(b, M, burn, upto=None if kind == 'whole' else 7.)
        on('LID 02'); lid(b, put((17.4, MIDDLE, .9), turned(('y', -1))), burn, upto=None if kind == 'whole' else 9.); casts_frame(b, *((16.4, 0) if kind == 'whole' else (14., .6)), M)
    else: b.floor([(PIT[0] + 17.5 * math.cos(t), PIT[1] + 17.5 * math.sin(t)) for t in np.linspace(0, 2 * np.pi, 17)[:-1]], 1.3, lambda c: (c.lay(c.all, rgb(7, 6, 5)), np.subtract(c.lies, 3, out=c.lies), setattr(c, 'bare', c.all)), fine=.2); broken_frame(b, burn); rubble(b, (-16, -2, 2.2), (6, 5), 2.4, 10, 3, EARTH_ * .55, (1.6, 3.6), .9)
    b.on('body'); b.rise_ways, b.turned = (RISE, ('LID 02', 'BOX01')) if state == 'start' else ({}, ())
    if state == 'start': b.cast = []                                      # what moves throws its own shadow
    else: b.casts([(x, y) for x, y in ((-24, -6), (-17, -14), (14, -14), (14, 25), (-17, 25), (-24, 17))], (-1, 5) if kind != 'ruin' else (-1, .6))
    return b

drop = tank.drop_hidden
def careful(b, sky):
    """The lid swings over while it opens, and then one sees its other side too, which lies on the ground in the end"""
    held = [p for p in b.pieces if p.part in getattr(b, 'turned', ())]; b.pieces = [p for p in b.pieces if p not in held]; drop(b, sky); b.pieces += held
tank.drop_hidden = careful
settle = toolbox.finish
def finish(b, grey=False):
    """The parts of `start` are painted as they stand in the end, and laid into the earth afterwards"""
    made = settle(b, grey)
    for parts, _ in made:
        for part, rows in parts.items():
            if part in getattr(b, 'rise_ways', {}): at, turn = b.rise_ways[part]; M = put(at, about('y', turn)); rows[0], rows[1] = v_lean(M, rows[0]), rows[1] @ M[:3, :3].T
    return made
toolbox.finish = finish
shaded = toolbox.light
toolbox.light = lambda b, c, a: shaded(b, c, np.maximum(a, getattr(c, 'free', 0.)))
