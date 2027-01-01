# The junk: a dark wooden hull with a red rail, high behind and ahead, two huts with roofs of ribbed iron, and three sails of brown cloth, spread like fans by rods of bamboo.
# Civilian: it wears no army's colour. Nothing of it moves in the game.
from vehicles.boats_parts import *
from vehicles.torn import Torn, rags

REPLACES, DAMAGED = 'cvjunk', ['cvjunk_d', 'cvjunk_d1']
TAR, TIMBER, TEAK, RED, CLOTH, TAN, BAMBOO, POLE, IRON_, RUSTY, HOLE = rgb(74, 62, 54), rgb(116, 86, 58), rgb(150, 92, 54), rgb(190, 74, 66), rgb(196, 138, 124), rgb(222, 172, 152), rgb(112, 76, 58), rgb(142, 92, 82), rgb(112, 104, 92), rgb(112, 74, 50), rgb(20, 19, 18)
RAIL = [(0, -30.8, 8.4, 15.6), (1, -25, 9.5, 14.1), (2, -17, 10.9, 12.8), (3, -7, 11.9, 11.8), (4, 4, 12.3, 11.4), (5, 14, 11.5, 11.3), (6, 23, 8.9, 11.5), (7, 31, 5.4, 12), (8, 37, 2.3, 12.7), (9, 40.7, 0, 13.3)]
# The sails: where the mast stands, how far the sail is turned, and its edge in its own plane, (along, up), from the foot before the mast round its peak to the foot behind it
SAILS = dict(main=((10.4, 0), 14, [(2, 18), (2.3, 46), (-.6, 53.3), (-8.9, 68.6), (-25.2, 48.3), (-29.2, 20.7)], 60.3), fore=((31.9, 0), 15, [(3.6, 15.2), (3.8, 37), (-4, 52.4), (-16, 37), (-17.6, 15.4)], 50.4), aft=((-27.2, 0), 5, [(2.8, 18.4), (2.8, 34.4), (-2.6, 46), (-12.4, 33.8), (-13.2, 18.7)], 44))

class Junk(Torn, Ship): """A ship whose sails can have holes, since nothing of it wears the army's colour."""

def make(hurt=False):
    def timber(c): c.lay(c.all, TIMBER); rows = np.floor(c.z / 1.2); c.col *= (.88 + .24 * men.noise(np.c_[rows, np.floor((c.t + 6 * rows) / 11), rows * 0] + .5, 1.3, 6))[:, None]; dark(c, .35, c.wall * line(every(c.z, 1.2), .1)); c.lay(.35 * step(.5, .68, cloud(c.P, .25, 5, 3)), TAR)
    v = Junk(timber, hurt=hurt, reach=5.); v.on('CHASSIS'); s = np.r_[0:9.1:.5]; top = curve(RAIL, s); x = top[:, 0]
    if hurt: v.lip, v.smoke, v.burns, v.wounds = None, .55, [(4, 0, 14, 8, 1.5), (20, 3, 11, 6, 1.4), (-18, -3, 17.5, 6, 1.5), (-6, 12, 7, 6, 1.7), (14, -11, 7, 6, 1.8)], [(3.5, 1, 15, 2.1), (21, 2.5, 10.3, 2), (-18, -3, 17.4, 1.9), (-5, 12, 6.8, 2.1), (14, -11, 6.6, 2.4), (-14, 9, 13.5, 1.4)]
    v.without = ['MODELPANEL4VIEW', 'WINDOWS']          # the game's plates with its windows: ours are painted
    # ---- the hull: planks that run from end to end, a red rail, two red strakes below it; an eye on each side of the bow
    keel = np.c_[np.where(x > 0, x * .78, x * .6), top[:, 1] * .5, np.full(len(s), 1.)]; bend = np.c_[x * .93 - .2, top[:, 1] * .9, top[:, 2] * .55 + .4]
    def side(c):
        h = c.z - np.interp(c.x, x, top[:, 2]); c.lay(c.all, mix(np.broadcast_to(TIMBER * 1.3, c.col.shape), TAR * 1.5, step(-7.5, -3.5, h))); rows = np.floor(h / 1.15); c.col *= (.86 + .28 * men.noise(np.c_[rows, np.floor((c.x + 6 * rows) / 13), rows * 0] + .5, 1.3, 6))[:, None]; dark(c, .38, line(every(h, 1.15), .1)); c.lay(step(2.6, 1.6, c.z + cloud(c.P, .3, 7, 2)) * .6, rgb(92, 98, 72))
        for a, b in ((-.9, 0), (-2.6, -2.1), (-4.3, -3.95)): c.lay(band(a, b, h, .05), RED * 1.35)
        d = np.hypot((c.x - 33.4) * .8, c.z - 9.6 - (c.x - 33.4) * .08); c.lay(step(1.35, 1.25, d), rgb(236, 226, 200) * 1.3); c.lay(step(.66, .56, d), HOLE)
    v.add(shell([keel, bend, top], False), side, both=True, keep=True); v.add([face(np.array([(-30.8, 8.4, 15.6), (-28.9, 7.6, 9), (-18.5, 4.2, 1), (-18.5, -4.2, 1), (-28.9, -7.6, 9), (-30.8, -8.4, 15.6)]), unit(V(-1., 0, -.5)))], lambda c: (c.lay(c.all, TAR * 1.5), dark(c, .35, line(every(c.z, 1.2), .1)), c.lay(step(14.7, 14.8, c.z) + band(12.4, 12.9, c.z, .05), RED * 1.3)), keep=True)
    stem(v, [keel, bend, top], .42, .2, lambda c: (c.lay(c.all, TAR * 1.35), dark(c, .25, step(.5, .66, cloud(c.P * V(1, 1, .4), .5, 5, 2))), c.lay(step(12, 12.1, c.z), RED * 1.2)), head=.55)
    edge, inner = rail(top, .75, 2.1, bend); v.add([edge], RED * 1.05, both=True, fine=.9); v.add([inner], lambda c: (c.lay(c.all, TAR * 1.5), dark(c, .4, line(every(c.x, 4), .2))), both=True, fine=.6); v.box((-30.8, -30.1), (-8.4, 8.4), (14.7, 15.65), RED * 1.05, w=.1); v.box((-30.4, -29.9), (-8, 8), (12.8, 15), TAR * 1.5, w=0, fine=.6)
    def planks(c): c.lay(c.all, mix(TEAK, TIMBER, step(.38, .64, cloud(c.P * V(.3, 1, 1), .14, 4, 3)))); rows = np.floor(c.y / 1.3); c.col *= (.84 + .32 * men.noise(np.c_[rows, np.floor((c.x + 7 * rows) / 12), rows * 0] + .5, 1.3, 9))[:, None]; dark(c, .4, line(every(c.y, 1.3, .65), .1)); dark(c, .4, step(2.4, .7, np.interp(c.x, x, top[:, 1]) - np.abs(c.y)))
    v.add(deck(lower(top, bend, 1.9), 0, (-30.2, 40.5), None, 3), planks)
    for a in (-20, -2, 9.5, 22): w = float(np.interp(a, x, top[:, 1])); z = float(np.interp(a, x, top[:, 2])); v.box((a - .45, a + .45), (w - .7, w + .06), (z - 1, z + .55), RED, w=.1, both=True)          # heads of the ribs stand through the rail
    v.hull([(-26.6, 3), (-22.4, 3), (-22.4, 9.6), (-26.2, 9.6)], .35, TIMBER * .9, w=.1)                  # the rudder
    # ---- two huts of planks, each with a curved roof of ribbed iron
    def ribbed(c): c.lay(c.all, mix(IRON_, RUSTY, step(.46, .66, cloud(c.P * V(1, .35, 1), .22, 4, 3)))); c.col *= (.66 + .5 * (.5 + .5 * np.cos(c.x * 2 * np.pi / 1.55)))[:, None]; dark(c, .4, line(np.abs(c.y) - .5, .1) * (np.abs(c.x + 10) < 40))
    def hut(c): timber(c); c.lay(c.wall * .35, rgb(150, 142, 126)); m = c.wall * (np.abs(c.N[:, 1]) > .7); q = np.maximum(every(c.x, 5.6, 1.4) - 1.1, np.abs(c.z - 13.6) - .75); c.lay(m * step(.3, .2, q), RED); k = m * step(.05, -.05, q); c.lay(k, WINDOW); c.glow += k[:, None] * LAMPLIGHT; door(c, 0, 10.3, 2.4, 4, RED * .9, on=np.abs(c.N[:, 0]) > .7)
    for a, b, w, low, high in ((-26, -10.4, 8.2, 15.4, 17.4), (-10.8, 6.6, 9, 13.6, 15.2)):
        v.box((a + .3, b - .5), (-w + .6, w - .6), (9.4, low), hut, w=.16); ys = np.linspace(-w - .3, w + .3, 7); arc = np.array([[(q, y, low - .35 + (high - low + .35) * (1 - (y / (w + .3)) ** 2)) for y in ys] for q in (a - .5, b + .3)]); v.add(soft(arc), ribbed, fine=1.1); v.add(solid([np.r_[arc[i] - V(0, 0, .12), arc[i, ::-1] - V(0, 0, .6)] for i in (0, 1)], 0), RUSTY * .8, fine=.5)
    # ---- masts and sails
    for name, (mast, turn, outline, high) in SAILS.items():
        foot = 10 if name != 'aft' else 12; gone = hurt and name == 'fore'; M = put((*mast, 0), turned(('z', turn))); r_ = .95 if name == 'main' else .75; tip = hinged((mast[0], 0, 17), ('x', -12), ('y', 6)) if hurt and name == 'aft' else np.eye(4)
        def spar(c): c.lay(c.all, mix(POLE, POLE * .75, step(.4, .6, cloud(c.P, .2, 3, 2)))); c.lay(step(.34, .26, every(c.a, 9, 4)) * .9, rgb(214, 196, 150))
        if gone:          # broken above the deck, it lies out over the bow, and what the fire has left of its sail still stands on it, leaning to the right
            v.round([(0, r_), (3, r_ * .95), (3.6, r_ * .3), (3, 0)], put((mast[0], 0, foot), UP), POLE, 8, w=0); long = math.dist(*FALLEN); v.round([(-1, .15), (.4, r_ * .6), (1.4, r_), (long - .1, r_ * .6), (long, 0)], along(*FALLEN), spar, 8, w=0, fine=.7); d = unit(V(*FALLEN[1]) - V(*FALLEN[0])); back = unit(V(0, -.98, -.2) - V(0, -.98, -.2) @ d * d); sail(v, put(FALLEN[0], np.stack([-back, np.cross(d, -back), d], 1)) @ put((0, 0, -15.4)), outline, name, hurt, 31.4); continue
        v.round([(0, r_), (high - foot - 1, r_ * .6), (high - foot, r_ * .5), (high - foot, 0)], tip @ put((mast[0], 0, foot), UP), spar, 8, w=0, fine=.7); sail(v, tip @ M, outline, name, hurt)
    # ---- what lies on the deck: jars, a coil, baskets, a lantern behind, the anchor at the bow
    for a, y in ((11.6, 7.4), (13.5, 7), (12.4, 5.2)): v.round([(0, .7), (1, 1.05), (1.9, .8), (2.2, .5), (2.2, 0)], put((a, y, 9.4), UP), rgb(150, 98, 62), 9, w=0, fine=.8)
    v.round([(0, 1.9), (.9, 1.7), (.9, .7), (.4, .6), (.4, 0)], put((17.6, -5.4, 9.4), UP), lambda c: (c.lay(c.all, rgb(196, 170, 118)), dark(c, .4, line(every(np.hypot(c.b, c.c) + c.a, .5), .1))), 11, w=0); v.box((22.4, 25.4), (-4.9, -2.4), (9.5, 11.4), lambda c: (c.lay(c.all, rgb(184, 150, 96)), dark(c, .3, line(every(c.c, .7), .1)), c.lay(c.roof * step(.25, .35, c.edge), rgb(122, 150, 96))), w=.16)
    v.round([(-.7, 0), (-.55, .55), (0, .8), (.55, .55), (.7, 0)], put((-30, 0, 17), UP), lambda c: (c.lay(c.all, rgb(255, 92, 60)), np.add(c.glow, rgb(255, 120, 60), out=c.glow), dark(c, .4, step(.5, .6, np.abs(c.a)))), 8, w=0, fine=1.3); v.box((-30.5, -29.6), (-.15, .15), (15.3, 16.3), TAR, w=0, fine=.5)
    v.box((36.2, 37), (-3.3, 3.3), (12.9, 13.6), TIMBER, w=.1)
    return v

FALLEN = (31, -1, 13.2), (49.6, 1.6, 20.8)          # the foremast of the hit one: from where to where
def sail(v, M, outline, name, hurt, left=None):
    """A sail in the plane X and Z of M, its mast at 0: cloth in strips between rods of bamboo that open like a fan towards its back. The wind fills it to the left. hurt: torn between its rods and burnt. left: above which height nothing of it is left."""
    o = np.array(outline, float); n = 7
    def along_(path, t): path = np.array(path, float); long = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]; return np.stack([np.interp(np.asarray(t) * long[-1], long, path[:, i]) for i in (0, 1)], -1)
    luff, leech = [o[0], o[1], *([o[2]] if len(o) == 6 else []), o[-3]], [o[-1], o[-2], o[-3]]; t = np.linspace(0, 1, n * 2 + 1); a, b = along_(luff, t), along_(leech, t); cols = np.linspace(0, 1, 6); span = abs(o[:, 0]).max()
    def place_(k, u): p = a[k] + (b[k] - a[k]) * u; w = np.linalg.norm(b[k] - a[k]); belly = .07 * w * math.sin(math.pi * u) * (1 if k % 2 else .8) + (.35 if k % 2 else 0) * (0 < u < 1); return V(p[0], 1.0 + belly, p[1])
    rows = [k for k in range(len(t)) if left is None or min(a[k][1], b[k][1]) < left + 3]; net = np.array([[place_(k, u) for u in cols] for k in rows]); normal = men.normals(net, False); normal = normal * np.sign(normal[..., 1].mean())
    def rod(k):          # how high the rod k is, whole or between two, at a place along it
        i, f = int(k), k % 1; p, q = ((w[2 * i] + (w[2 * i + 2] - w[2 * i]) * f if f else w[2 * i]) for w in (a, b)); return lambda x: p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0])
    def cloth_(c):
        c.lay(c.all, mix(np.broadcast_to(CLOTH * 1.12, c.col.shape), TAN * 1.08, step(.35, .7, cloud(c.L * V(.5, 1, 1.4), .12, 3, 3)))); dark(c, .22, step(.52, .7, cloud(c.L * V(.4, 1, 1), .2, 13, 3))); dark(c, .16, line(every(c.a, span / 5.5), .14)); dark(c, .25, step(1.1, .2, c.edge) * .8)
        k = np.floor(c.L[:, 0] / 5.3) * 7.3 + np.floor(c.L[:, 2] / 7.1) * 3.1; c.lay((men.noise(np.c_[k, k * 0, k * 0] + .5, 1.7, 5) > .8) * .4, rgb(168, 112, 88))
        if hurt: c.lay(.45 * step(.58, .74, cloud(c.L * V(1, 1, .6), .13, 31, 3)), SOOT * 1.5); c.col *= 1.12 if left is None else np.where(c.N[:, 2:] > 0, .95, 1.7); c.spared = c.all * .85
        c.rough = c.all * .95
    if hurt: v.sooted = 1.9 if left is None else 1.1; v.cuts = [rags(x, rod(k), rod(f), wide, seed, long) for x, k, f, wide, seed, long in TORN[name]] + ([] if left is None else [lambda c: left - c.c + 6 * (cloud(np.c_[c.a * .32, 0 * c.a, 0 * c.a], 1, 41, 2) - .5) + 2.6 * (cloud(np.c_[c.a * 1.3, 0 * c.a, 0 * c.a], 1, 42, 2) - .5)])
    for s_, P in ((1, net), (-1, net - V(0, .16, 0))): sh = grid(P, normal * s_); far = sh.flat.max(0); sh.edge = lambda q, far=far: np.minimum(q, far - q).min(1); v.add([sh], cloth_, M, keep=True)
    v.cuts = (); rods = [[place_(k, u) + V(.5 * (1 - 2 * u), -.25, 0) for u in (0, .5, 1)] for k in range(0, len(t) - 2, 2) if left is None or max(a[k][1], b[k][1]) < left]
    for s_ in (.35, -.25): v.add(strut([(p + V(0, s_, 0), q + V(0, s_, 0)) for r in rods for p, q in zip(r, r[1:])], .3 if name == 'main' else .25, 3), BAMBOO * 1.2, M, fine=.45)
    for path in (luff, leech) if left is None else ([luff[0], (luff[0][0], left - 4)], [leech[0], (leech[0][0] + .2, left - 7)]): q = [V(x, .9, z) for x, z in path]; v.add(strut(list(zip(q, q[1:])), .26, 3), BAMBOO, M, fine=.4)

# Where the sails are torn: (how far behind the mast, below which rod, down to where (2.6: between the rods 2 and 3), half as wide as, number, how long its strips are)
TORN = dict(main=[(-12.5, 3, 1.45, 4.6, 2, 4.2), (-4.2, 5, 4.25, 2.7, 3, 2.6), (-25.5, 4, 2.9, 4.2, 4, 3), (-20, 1.0, .45, 1.9, 6, 1)], aft=[(-5.2, 4, 2.6, 2.6, 5, 3), (-11.5, 2, 1.1, 2.4, 7, 2)], fore=[(-6.5, 2, 1.1, 2.6, 8, 2.6), (-15, 3, 2.2, 2.6, 9, 3)])
