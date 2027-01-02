# Two bunkers of one shape: cbnukebunk, where something radiant lies, with a red sign on yellow, and cbchembunk, where something poisonous lies, with a black sign on green, and a ledge in the colour of whoever holds it.
# A thick shell of white concrete, cast, pitted, flaked and green with grime at its edges: a level roof, slopes before and behind, a lower wing with the small door, a wide blue gate with a yellow foot, two open drums in a niche, black inside, into which pipes hang.
# Hit, one long jagged tear runs across its roof behind the sign and a shorter one before it, soot lies broad and soft round them (`rip`, `scarred`), its edge is broken and a drum lies before it; nearly lost, the tears are wider, the roof has come down along the long one, and the gate hangs out. The sign stays whole and clean: by it one knows the house.
# Lost, its front is gone: an open tub full of rubble between what stands of its walls, behind it still the wing and the back slope, black, and across the tub leans the piece of the roof with the sign (`fallen_in`).
from houses.rockets_parts import *

WHITED_, GATE, GATEFOOT, DEEP = rgb(196, 195, 182), rgb(104, 168, 172), rgb(196, 148, 44), 2.2
TOP, LEAN_Y, WING = 24.7, (18.3, 33.7), (-25, -3, 39.7, 18.5)
BURNS = {'whole': [], 'damaged': [(26, -22, 12, 8), (-4, -24, 4, 9)], 'ruin': [(26, -14, 10, 11), (-12, -29, 9, 10), (-25, -4, 9, 10), (-10, 38, 9, 9)], 'rubble': [(-21, -12, 8, 10), (-12, 30, 15, 13), (12, 27, 8, 12), (18, -8, 7, 9), (-4, -20, 5, 8), (25, 24, 8, 9)]}
WHITE_ROOF = {'whole': .52, 'damaged': .46, 'ruin': .42, 'rubble': .30}        # how much of a roof is white in winter; the rest shows through
def rip(path, wide, seed=1, teeth=.8):
    """The outline of a long tear along a line (x, y): wide in its middle, narrow at its ends, with teeth on both sides"""
    g = np.random.default_rng(seed); P = np.array(path, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = max(7, int(t[-1] / 1.9)); u = (np.arange(n) + np.r_[0, g.uniform(-.3, .3, n - 2), 0]) / (n - 1) * t[-1]; q = np.stack([np.interp(u, t, P[:, k]) for k in (0, 1)], -1); d = unit(np.gradient(q, axis=0)); o = np.c_[-d[:, 1], d[:, 0]]; q = q + o * (wide * .30 * np.convolve(g.uniform(-1, 1, n + 2), (.3, .4, .3), 'valid') * (np.arange(n) % (n - 1) > 0))[:, None]; env = .12 + .88 * np.sin(np.pi * np.clip(u / t[-1], .02, .98)) ** .7
    sides = [q + o * s * (wide / 2 * env * (g.uniform(.25, 1.05, n) + teeth * (g.uniform(0, 1, n) < .26) * g.uniform(.8, 3., n)))[:, None] for s in (1, -1)]; return np.r_[sides[0], sides[1][::-1]]
def lips(b, M, loop, paint, seed=1, much=.12, size=(1.8, 3.4)):
    """The concrete that has been bent up along a tear: splinters that stand out over it"""
    g = np.random.default_rng(seed); q = flatly(loop); mid = q.mean(0); out = []
    for a, e in zip(q, np.roll(q, -1, 0)):
        if g.uniform() > much: continue
        w = g.uniform(*size); d = unit(e - a); n = V(-d[1], d[0]); m = (a + e) / 2; tip = m + n * w * .5 + d * g.uniform(-1, 1); up = w * g.uniform(.15, .4); T = np.array([(*(m - d * w * .5 - n * .25), .03), (*(m + d * w * .5 - n * .25), .03), (*tip, up)]); N = unit(np.cross(T[1] - T[0], T[2] - T[0])); N = N if N[2] > 0 else -N; out.append(face(T @ M[:3, :3].T + M[:3, 3], M[:3, :3] @ N))
    out and b.add(out, paint, fine=.9)
def scarred(c, scars, much=.5):
    """Round each tear: black in its teeth, and soot that lies broad and soft and ends nowhere sharply; here and there the skin of the concrete has come off along its edge. Out: how black each point is"""
    if not scars: return 0 * c.x
    d = np.full(len(c.x), 99.)
    for P, w in scars:
        for a, e in zip(P, P[1:]): v = e - a; t = np.clip(((c.P - a) @ v) / max(v @ v, 1e-6), 0, 1); d = np.minimum(d, np.linalg.norm(c.P - a - t[:, None] * v, axis=1) - w * .42)
    n, fine_ = cloud(c.P, .075, 41, 3) - .5, cloud(c.P, .55, 43, 3) - .5; soft = step(17, .5, d + 15 * n + 2 * fine_); core = step(1.5, .2, d + 3 * n + 9 * fine_)
    c.col = c.col * (1 - soft[:, None] * much * V(1, 1.02, 1.02)); c.lay(.90 * core, rgb(23, 22, 22)); c.lay(.42 * band(1.2, 2.6, d + 3 * n + 9 * fine_, .5) * step(.54, .62, cloud(c.P, .34, 47, 2)), rgb(150, 146, 136)); return np.maximum(soft, core)

def stained(up=False, sign=None, chem=False, seed=4, top=TOP, scars=(), white=.5, soot=.5):
    """Concrete cast in one piece, old: pits, pale patches where its skin has flaked off, green grime along its edges, short dark runs below the roof, damp at the foot; no long streak and no direction, or it is a shed of boards. up: it lies level. sign: what is painted on it, f(c) -> (its square, its figure). scars: (places along a tear, its width). white: how much of it is so in winter; soot: how dark it is round the tears"""
    def paint(c):
        c.lay(c.all, WHITED_ * (.97 if up else .98), .93); blotch(c, 1.08, .84, .05, seed); blotch(c, 1.07, .90, .24, seed + 9); q = c.t if not up else c.x; s = c.s if not up else c.y
        grey = .6 * cloud(c.P, .13, seed + 1, 4) + .4 * cloud(c.P, .5, seed + 2, 3); c.lay(.45 * step(.48, .70, grey), rgb(138, 136, 120)); skin_ = .6 * cloud(c.P, .24, seed + 5, 4) + .4 * cloud(c.P, 1.1, seed + 6, 2); c.col = c.col * (1 - .10 * band(.530, .562, skin_, .012))[:, None]; c.lay(.46 * step(.556, .588, skin_), rgb(206, 204, 190))
        joints(c, (16.6, q, 8.3), dark=.14, wide=.2); up or joints(c, (8.2, c.z, 0), dark=.10, wide=.2); pits = cloud(c.P, 1.15, seed + 7, 2); c.lay(.52 * step(.62, .71, pits) * step(.32, .6, cloud(c.P, .09, seed + 11, 2)), rgb(104, 88, 64)); c.lay(.34 * step(.64, .72, cloud(c.P, .62, seed + 13, 2)), rgb(142, 108, 72))
        if not up: run = cloud(np.c_[c.t * .7, c.z * .11, c.t * 0 + seed], 1., seed + 3, 3); c.lay(.72 * step(.47, .64, run) * step(-1, 1, top - c.z) * np.exp(-np.maximum(top - c.z, 0) / 13), rgb(108, 96, 76)); low = c.z + 4 * (cloud(c.P, .22, seed + 3, 3) - .5); c.lay(.72 * step(9, 2, low), rgb(104, 101, 88)); c.col = c.col * 1.06
        else: run = cloud(np.c_[c.x * .7, c.y * .11, c.x * 0 + seed], 1., seed + 3, 3); c.lay(.70 * step(.46, .64, run) * np.exp(-c.edge / 6.5), rgb(106, 92, 70))
        moss = c.edge + 5 * (cloud(c.P, .30, seed + 8, 3) - .5); c.lay(.60 * step(3.4, .2, moss), rgb(104, 110, 82)); c.lay(.5 * step(1.5, .1, moss), rgb(66, 68, 50))
        sear = scarred(c, scars, soot); snow = None
        if up: patchy(lambda c: None, white + .16 * chem, seed + 27, rim_=2.2)(c); snow = c.left * (1 - step(.3, .85, sear))
        if sign: field, mark = sign(c); wear = step(.16, .34, cloud(c.P, .5, 9, 3)); c.lay(field * (.55 + .45 * wear), rgb(238, 206, 34) if not chem else rgb(196, 222, 84), .7); c.lay(mark * (.5 + .5 * wear), rgb(196, 30, 54) if not chem else rgb(24, 24, 22), .7); c.lies -= field * (.62 + .3 * wear); c.signed = .9 * field, c.col.copy(); snow = snow if snow is None else snow * (1 - .96 * field)
        if snow is not None: c.left = snow
    return paint
def plate_sign(u, v, size, chem):
    """The sign in the plane (u, v) round its middle: its square field and its figure"""
    d = np.maximum(np.abs(u), np.abs(v)); field = step(size, size - .12, d)
    if chem: return field, field * np.maximum(step(size * .93, size * .88, np.hypot(u, v)) * (1 - biohazard(u, v, size * .80)), 0)
    return field, field * np.maximum(trefoil_(u, v, size * .84), band(size * .95, size * 1.2, d, .04) * .0)
def torn_(b, M, tears):
    """Tears (path, width, seed) in the plane M: their outlines. What lies round them knows where they are (`b.scars`), and splinters stand up along them"""
    out = []
    for path, wide, seed in tears: q = rip(path, wide, seed); b.scars.append((v_all(M, path), wide)); lips(b, M, q, lambda c: (c.lay(c.all, WHITED_ * .5, .95), blotch(c, 1.2, .6, .4, 3), np.subtract(c.lies, 1, out=c.lies)), seed); out.append(q)
    return out
v_all = lambda M, path: np.array([v_(M, (*p, 0)) for p in path])
def face_(b, corners, paint, tears=(), deep=DEEP, seed=1):
    """One side of the shell, its corners (x, y, z) against the clock as one looks at it; tears: (path, width, seed) in its own plane, from its first corner, x along its first side"""
    P = np.array(corners, float); x = unit(P[1] - P[0]); n = unit(np.cross(P[1] - P[0], P[-1] - P[0])); M = put(P[0], np.stack([x, np.cross(n, x), n], 1)); q = (P - P[0]) @ M[:3, :2]; loops = torn_(b, M, tears)
    b.add([panel(M, q, loops)], paint); loops and b.add([rim(M, h, deep, False) for h in loops], rgb(50, 46, 43), fine=.5); return M
def slab_(b, corners, thick, paint, edge=None, tears=(), over=.7, bites=()):
    """The roof: a plate that stands out a little over the walls, `corners` its upper side. bites: (x, y, radius) in its own plane, from its first corner, where its edge is broken off"""
    P = np.array(corners, float); n = unit(np.cross(P[1] - P[0], P[-1] - P[0])); x = unit(P[1] - P[0]); M = put(P[0], np.stack([x, np.cross(n, x), n], 1)); q = inset(np.c_[(P - P[0]) @ M[:3, :2], 0 * P[:, 0]], V(0, 0, 1.), -over, False)[:, :2]; loops = torn_(b, M, tears); e = .3
    if bites: q = bitten(q, bites, 5); b.add([panel(M, q, loops)], paint); b.add([rim(M, q, thick)], concrete(rgb(118, 112, 100), None), fine=.7); loops and b.add([rim(M, h, thick + .8, False) for h in loops], rgb(50, 46, 43), fine=.5); return M
    inner = inset(np.c_[q, 0 * q[:, 0]], V(0, 0, 1.), e, False)[:, :2]; b.add([panel(M, inner, loops)], paint); k = len(q); ring = np.array([[move(M, np.array([(*p, z)]))[0] for p in np.r_[w, w[:1]]] for w, z in ((inner, 0), (q, -e), (q, -thick))]); no = np.zeros_like(ring)
    for i in range(k): d = unit(q[(i + 1) % k] - q[i]); o = M[:3, :3] @ V(d[1], -d[0], 0); cut = ring[:, i:i + 2]; b.add([grid(np.array(cut), np.array([[unit(o + n)] * 2, [unit(o + .3 * n)] * 2, [o] * 2]), ((), ()))], edge if edge is not None else paint, fine=.8)
    loops and b.add([rim(M, h, thick + .8, False) for h in loops], rgb(50, 46, 43), fine=.5); return M

def barrel_paint(c):
    """A drum with a pale reddish belly under old green and brown paint, two pairs of hoops low down, green slime that has run over its rim; inside it is black"""
    c.lay(c.all, rgb(186, 156, 144), .7); h = c.a; t = np.arctan2(c.c, c.b); ring = np.c_[np.cos(t) * 2.6, np.sin(t) * 2.6, h * .30]; n = cloud(ring, 1., 7, 3); c.lay(.85 * step(.52, .57, n), rgb(104, 98, 70)); c.lay(.7 * step(.60, .64, cloud(ring * 1.7, 1., 12, 2)), rgb(206, 198, 166)); c.lay(.6 * step(.50, .68, cloud(ring, 1., 5, 3)) * step(8, 2, h), rgb(98, 74, 58))
    for k in (4.6, 7.9): c.lay(band(k - .3, k + .3, h, .08), rgb(214, 204, 192)); c.col = c.col * (1 - .35 * band(k + .35, k + .9, h, .08))[:, None]
    drip = 16.2 - 9 * np.maximum(cloud(np.c_[np.cos(t) * 3.4, np.sin(t) * 3.4, t * 0], 1., 15, 2) - .38, 0) * 2.4; slime = step(-.5, .7, h - drip); c.lay(.85 * slime * step(.34, .44, cloud(ring * 1.5, 1., 18, 3)), rgb(84, 100, 54)); c.lay(.65 * slime * step(.52, .60, cloud(ring * 2, 1., 17, 2)), rgb(150, 168, 104)); c.lay(.6 * slime * step(.55, .62, cloud(ring * 1.8, 1., 23, 2)), rgb(60, 52, 40)); within_ = (np.hypot(c.b, c.c) < 4.66) * (h > 5); c.lay(within_, rgb(10, 11, 9), .9); c.lies -= .4 + within_
def cask(b, M, dent=0):
    a = lathe([(0, 0), (0, 4.9), (.5, 5.2), (1.2, 4.95), (6.7, 4.95), (7.2, 5.25), (7.8, 4.95), (13., 4.95), (13.5, 5.25), (14.1, 4.95), (18.6, 4.95), (19.1, 5.2), (19.6, 5.0), (19.6, 4.62), (19.0, 4.5), (13.4, 4.4), (13.2, 0)], 20, .1)
    if dent:
        for sh in a: t = np.arctan2(sh.at[:, 2], sh.at[:, 1]); sh.at = sh.at * np.c_[np.ones(len(t)), *[1 - dent * np.clip(np.cos(t - .8), 0, 1) ** 2 * np.exp(-((sh.at[:, 0] - 11) / 6) ** 2)] * 2]
    b.add(a, barrel_paint, M); q = np.array([(x, 4.6 * math.cos(t), 4.6 * math.sin(t)) for x in (.3, 19) for t in np.arange(10) * np.pi / 5]).reshape(2, 10, 3); b.cast.append(solid(q @ M[:3, :3].T + M[:3, 3], 0))

LAMPS = [False]                                                          # only the game's bunker with the poison has a look of its own by night
def lamp_on(c, u, v, r, to):
    """By night the light of a lamp above the middle of a door: a cone that widens downwards"""
    if LAMPS[0]: c.glow = c.glow + to * (step(1., .2, np.hypot(u / (r * .55 + .55 * np.abs(v)), np.maximum(v, 0) / (r * 1.5))) * (v > -.5))[:, None]
def lit_(paint, chem):
    def skin(c): LAMPS[0] = chem; paint(c); LAMPS[0] = False
    return skin
def gate_paint(c, wide=25., high=16.):
    v, u = c.b, c.a; c.lay(c.all, GATE, .6); c.col = c.col * (.84 + .26 * ridges(v, 1.45))[:, None]; blotch(c, 1.1, .84, .14, 5); c.lay(.5 * step(.6, .74, cloud(c.P * V(1, 1, .4), .3, 6, 3)), rgb(88, 110, 106)); c.lay(v < 3.6, GATEFOOT); c.lay((v < 3.6) * .6 * step(.5, .64, cloud(c.P, .35, 8, 3)), rgb(122, 92, 46)); c.col = c.col * (1 - .5 * band(3.5, 3.9, v, .08) - .3 * step(1.2, 0, high - v) - .25 * step(.8, 0, np.minimum(u, wide - u)))[:, None]; lamp_on(c, u - wide / 2, high - v, 7.5, rgb(190, 232, 240) * 1.); c.lies -= .8
def door_paint(c, wide=8.4, high=13.6):
    v, u = c.b, c.a; c.lay(c.all, rgb(150, 152, 152), .6); e = np.minimum(np.minimum(u, wide - u), np.minimum(v, high - v)); c.col = c.col * (1 - .4 * band(.8, 1.1, e, .08) + .12 * band(1.1, 1.5, e, .08))[:, None]; c.lay(.5 * step(.5, .66, cloud(c.P * V(1, 1, .4), .3, 6, 3)), rgb(104, 98, 92)); c.lay(step(.5, .3, np.hypot(u - 1.6, v - 6.4)), DARK); lamp_on(c, u - wide / 2, high - v, 3.6, rgb(210, 232, 236) * .8); c.lies -= .8

def fallen_in(b, chem):
    """Lost: no front any more, an open tub full of rubble. Of its walls stand the two at the sides, the back slope and the wing, black from the fire; its gate hangs torn in what is left of its frame. The piece of the roof with the sign has come down on the back slope and looks over it to the side with the door; its front edge stands up, so that from the other side too one sees what it was. Before it lie both drums and the pipes"""
    white = WHITE_ROOF['rubble']; inner = lambda c: (stained(seed=9)(c), np.multiply(c.col, .62, out=c.col)); scars = [(np.array([(-22, 27, 16), (-14, 24, 16.4), (-9, 29, 15), (-4, 26, 15.4)], float), 3.), (np.array([(-2, 24, 11), (8, 22, 13), (14, 27, 8), (23, 24, 10)], float), 3.)]; E_sign, W_sign = (lambda c: (lambda f: (f[0] * (c.N[:, 0] > .5), f[1] * (c.N[:, 0] > .5)))(plate_sign(c.y - 17.2, c.z - 10.2, 3., chem))), (lambda c: (lambda f: (f[0] * (c.N[:, 0] < -.5), f[1] * (c.N[:, 0] < -.5)))(plate_sign(-c.y + 33, c.z - 8.4, 2.8, chem)))
    wall = stained(seed=4, top=15, scars=scars); core = dict(thick=2.4, inside=inner, rough=1.1); dust = WHITED_ * .84; b.floor([(-24, -32), (24, -32), (24, 32), (-3.6, 32), (-3.6, 38.6), (-24, 38.6)], .8, chunks(dust * .8), fine=.8)
    slab(b, (-25, 39.7), (-25, 17), (12.6, 13, 13.6, 15, 16), 4, seed=3, paint=stained(seed=4, top=15, sign=W_sign, chem=chem, scars=scars), **core); slab(b, (-25, 16.6), (-25, -31), (15, 11, 12, 8.5, 9, 5, 5.5, 3, 1.6), 9, seed=4, paint=wall, **core)
    slab(b, (25, -31), (25, -13), (1.6, 3.5, 3, 7, 10.5), -5, seed=6, paint=wall, **core); slab(b, (25, 12.9), (25, 32.5), (15.6, 16.4, 13, 9, 4, 1.6), 3, seed=7, paint=stained(seed=5, top=15, sign=E_sign, chem=chem, scars=scars), **core); slab(b, (-3, 39.7), (-25, 39.7), (12.4, 12.6, 12.8, 12.8, 12.6), 5, [(10.9, 7.6, .5, 9.5)], seed=8, paint=wall, **core); slab(b, (-3.2, 18.6), (-3.2, 39.5), (16, 15, 14, 12.6), 3, seed=9, paint=wall, **core)
    # The back slope, and the roof of the wing, which has sunk a little
    under = concrete(rgb(112, 104, 94), None); S_ = put((25, 33.4, -.4), (lambda x, n: np.stack([x, np.cross(n, x), n], 1))(V(-1., 0, 0), unit(V(0, 16.6, 15.2)))); plate(b, rect(0, 27.6, 0, 22.4), S_, 2.2, wall, [rip([(4, 9), (10, 12), (14, 9), (20, 13)], 3.4, 5)], [(27.6, 22.4, 4.5), (13, 22.4, 3.2), (0, 0, 4.2), (2, 22.4, 3)], under, seed=5)
    W_ = put((-14.1, 29.4, 14.9), turned(('x', -9.5), ('y', 2.5))); wing = [(-11.4, -11), (11.4, -11), (11.4, 11.2), (-11.4, 11.2)]; tear = rip([(-8, -2), (-1, -5), (4, 0), (10, -3)], 3.4, 9); plate(b, wing, W_, 1.9, stained(True, None, chem, 7, 99, scars, white), [tear], [(-11.4, -11, 4.6), (4, -11, 3), (11.4, 11.2, 3.4)], under, seed=6); lips(b, W_, tear, WHITED_ * .5, 4)
    # What lies in the tub
    hills(b, dust, ((1, -9, .4), (25, 23), 7.4, 34), ((-9, 11, .4), (14, 9), 7.5, 12), ((14, 10, .4), (11, 9), 6, 10), ((3, -31, 0), (21, 7), 3.2, 14), ((31, -4, 0), (8, 15), 3.4, 12), ((-31, 6, 0), (7, 15), 3, 12), ((15, 37, 0), (12, 6), 2.6, 10), size=(1.4, 4.2)); b.casts([(-17, -24), (19, -24), (19, 18), (-19, 18)], (-1, 3.6))
    litter(b, (1, -14, .8), (23, 18), 30, (1.8, 4.2), (GATE * .92, rgb(178, 142, 130), rgb(112, 120, 76), GATEFOOT * .9), 7, 5); litter(b, (0, -14, .9), (24, 18), 44, (2, 5.2), (WHITED_ * 1.1, WHITED_ * .86, WHITED_ * .5), 7, 8, thick=.7)
    R_ = put((-1, 2.6, 17.6), turned(('z', 3), ('y', -7), ('x', -12))); field_ = [(-20.5, -13.4), (20.5, -13.4), (20.5, 14.5), (-20.5, 14.5)]; tears = [rip([(6, 6.4), (11, 4.6), (15.4, 5.4)], 3., 7)]; sign_ = lambda c: plate_sign(c.b + 2.4, -(c.a - 2.6), 5.2, chem); cracks = [(np.array([(-13, 1, 15), (-5, 8, 16), (8, 9, 17.5), (17, 8, 18)], float), 2.6), (np.array([(-14, -8, 18), (-5, -10, 19.4)], float), 1.4)]
    plate(b, field_, R_, 2., stained(True, sign_, chem, 4, 99, cracks, white), tears, [(-20.5, 14.5, 16.5), (20.5, 14.5, 5), (-9, -13.4, 4.4), (14, -13.4, 3.2), (20.5, -4, 3)], under, seed=3); lips(b, R_, tears[0], WHITED_ * .55, 5)
    for i, (at, u, w, turn, bites) in enumerate((((-15, -11, 7.4), 7, 8, (('x', 9), ('y', 33), ('z', -14)), [(7, 8, 5), (-7, -8, 5.5)]), ((17, -19, 5.4), 6.5, 6, (('x', 21), ('y', -26), ('z', 24)), [(6.5, -6, 4.4), (-6.5, 6, 4)]))): plate(b, rect(-u, u, -w, w), put(at, turned(*turn)), 1.9, stained(True, None, chem, i + 5, 99, (), white), (), bites, under, seed=i + 4)
    # Gate, drums, pipes
    M = put((25.6, -12.6, -.4), turned(('y', 20), ('x', -3))) @ put((0, 0, 0), np.stack([V(0, 1., 0), V(0, 0, 1.), V(1., 0, 0)], 1)); q = bitten([(0, 0), (25.2, 0), (25.2, 14), (0, 14)], [(3, 14, 7), (17, 14, 4.5), (25.2, 9, 3)], 3); b.add([panel(np.eye(4), q), rim(np.eye(4), q, .5)], gate_paint, M, fine=1.1); b.add([panel(put((0, 0, -.5)), q, (), True)], GATE * .6, M, fine=.5)
    for M, dent in ((put((-5, -25, 4.6), turned(('y', -12), ('z', -64))), .25), (put((9.5, -15, 2.4), turned(('y', -58), ('z', -36))), .2)): cask(b, M, dent)
    zinc = pale_steel(rgb(176, 178, 180), .5, long=50); b.tube([(-15, 5, 6), (-13.6, 7.4, 22), (-13.2, 8, 23.4)], 2.1, zinc, 10, fine=.8); b.pipe([(13, -27, 5), (8, -18, 12.5)], .95, zinc, 9); b.pipe([(-24, 11, 3), (-30, 12, 3.2), (-36, 13.5, .8)], .95, zinc, 9); b.pipe([(-33, 5.5, 5.6), (-32.6, 5.9, -1)], .95, zinc, 9); b.pipe([(-8, -41, .9), (6, -39.5, .9)], .95, zinc, 9)
    b.bent([(-25, -12, 8), (25, 18, 14), (-19, 2, 15), (18, -11, 20), (18, -12, 7)], 4, 5.5, 7); strewn(b, [(-25, -34), (25, -34), (25, 34), (-3, 40), (-25, 40)], 54, 17, (dust, WHITED_ * .55, rgb(92, 84, 76)), 5)

def bunker(state, chem, ledge=True):
    b = site(Works(stained(), state, 1024, BURNS[state]), [], ('PLANE02', 'DEBRIS01', *[f'DAMAGE BITS0{i}' for i in range(1, 9)], 'RUBBLE_PILE', 'DOOR1', 'OBJECT01', 'BOX01', 'ROOF'), 1024); b.look |= dict(dusty=.2); b.grime = .75 if not b.down else .55; b.look['bright'] *= {'damaged': 1.06, 'rubble': 1.10}.get(b.state, 1.); h, ruin = b.hurt, b.ruin
    if b.down: fallen_in(b, chem); return b
    b.scars = []; white = WHITE_ROOF[state]; stained_ = functools.partial(stained, chem=chem, scars=b.scars, white=white, soot=.52 if ruin else .40); wall, since = stained_(seed=4), b.now(); y0, y1 = LEAN_Y
    # Roof: its level field, and the wing that slopes down to the small door
    main = lambda c: plate_sign(c.y, -c.x, 5.2, chem); worse = 1.45 if ruin else 1.; edge_ = {'whole': (), 'damaged': [(33, -.7, 3.6), (50.7, 29, 4.4), (-.7, 9, 3.4), (16, -.7, 2.2)], 'ruin': [(34, -.7, 5), (50.7, 29, 6), (-.7, 9, 4.6), (14, -.7, 3), (50.7, 4, 3.4), (-.7, 27, 4.2)]}[state]
    long_ = [(5.8, 20.6), (13, 25.4), (25, 26.8), (35, 27.8), (43, 30.6)] if ruin else [(8, 20.4), (15, 25.6), (26, 26.6), (35, 28.2), (43, 32.4)]; short = [(7, 12.4), (16, 9), (26, 7.8), (37, 5.4)] if ruin else [(12, 11.4), (19, 7.6), (25, 5.2)]
    slab_(b, [(-25, -y0, TOP), (25, -y0, TOP), (25, y0, TOP), (-25, y0, TOP)], 1.7, stained_(True, main, seed=4), wall, [(long_, 5. if h and not ruin else 6., 3), (short, 3. * worse, 8)] if h else (), bites=edge_); wx0, wx1, wy, wz = WING; slab_(b, [(wx0, y0 + .7, TOP - .2), (wx1, y0 + .7, TOP - .2), (wx1, wy, wz), (wx0, wy, wz)], 1.7, stained_(True, None, seed=7), wall, [([(3.4, 14.6), (11, 13), (19, 13.6)], 3. * worse, 4)] if h else (), over=.68, bites=[(-.7, 15, 3.2), (16, 22, 3)] if h else ())
    # Slopes: behind it the whole length, before it on both sides of the niche with the drums
    nx0, nx1, ny = -7.6, 20.9, -23.6; nz = TOP - (TOP - 2) * (-y0 - ny) / (y1 - y0)
    face_(b, [(25, y1, 2), (wx1, y1, 2), (wx1, y0, TOP), (25, y0, TOP)], wall, [([(7.5, 20), (13, 14.4), (18, 8.4)], 3. * worse, 2)] if h else ()); face_(b, [(25, y1, -2), (wx1, y1, -2), (wx1, y1, 2), (25, y1, 2)], wall)
    for a, e in ((-25, nx0), (nx1, 25)): face_(b, [(a, -y1, 2), (e, -y1, 2), (e, -y0, TOP), (a, -y0, TOP)], wall, [([(2.6, 19), (9, 17.6), (14.8, 14.6)], 3. * worse, 6)] if h and a < 0 else ()); face_(b, [(a, -y1, -2), (e, -y1, -2), (e, -y1, 2), (a, -y1, 2)], wall)
    face_(b, [(nx0, ny, nz), (nx1, ny, nz), (nx1, -y0, TOP), (nx0, -y0, TOP)], wall); face_(b, [(nx0, ny, -2), (nx1, ny, -2), (nx1, ny, nz), (nx0, ny, nz)], stained_(seed=9)); [b.add([face(np.array([(x, -y1, -2), (x, -y1, 2), (x, ny, nz), (x, ny, -2)])[::s], V(s, 0, 0))], stained_(seed=9)) for x, s in ((nx0, 1), (nx1, -1))]
    # The side with the gate, the one behind it with the pipes, the wing
    side = [(-y1, -2), (y1, -2), (y1, 2), (y0, TOP), (-y0, TOP), (-y1, 2)]; gate = [(-12.6, -2), (12.6, -2), (12.6, 16), (-12.6, 16)]; E_ = put((25, 0, 0), np.stack([V(0, 1., 0), V(0, 0, 1.), V(1., 0, 0)], 1)); sign_ = lambda c: (lambda f: (f[0] * (c.N[:, 0] > .5), f[1] * (c.N[:, 0] > .5)))(plate_sign(c.y - 17.1, c.z - 13.3, 3., chem))
    plan_ = flatly(side); b.add([panel(E_, [(-y1, -2), (-12.6, -2), (-12.6, 16), (12.6, 16), (12.6, -2), *side[1:]], torn_(b, E_, [([(-28.6, 5.4), (-25, 9.6), (-21.6, 8.2), (-16.4, 13.6)], 2.6 * worse, 8)] if h else ()))], stained_(sign=sign_, seed=5))
    if not ruin: b.add([panel(np.eye(4), [(0, -2), (25.2, -2), (25.2, 16), (0, 16)])], lit_(gate_paint, chem), E_ @ put((-12.6, 0, -1.7)), fine=1.1)
    b.add([rim(E_, [(-12.6, -2), (12.6, -2), (12.6, 16), (-12.6, 16)], 2.4, False)], concrete(rgb(128, 122, 112), None), fine=.7); b.box((25.2, 27), (-5, 5), (17.6, 18.9), sheet_metal(rgb(120, 118, 114), .4), w=.2); b.box((25.4, 26.8), (-4.4, 4.4), (17.3, 17.7), lambda c: (c.lay(c.all, rgb(236, 226, 196)), np.add(c.glow, rgb(255, 240, 205) * .9 * chem, out=c.glow)), w=.1, fine=1.2)
    for y in (-13.5, 13.5): box_(b, (25, 25.7), (y - .9, y + .9), (-2, 17), concrete(rgb(150, 145, 136), None), fine=.8)
    box_(b, (25, 25.7), (-14.4, 14.4), (16, 17.2), concrete(rgb(150, 145, 136), None), fine=.8)
    back = np.array([(-25, y, z) for y, z in [(-y1, -2), (-y1, 2), (-y0, TOP), (y0, TOP), (wy, wz), (wy, -2)]], float); W_ = put((-25, 0, 0), np.stack([V(0, -1., 0), V(0, 0, 1.), V(-1., 0, 0)], 1)); b.add([panel(W_, np.c_[-back[::-1][:, 1], back[::-1][:, 2]], torn_(b, W_, [([(-17, 19.4), (-5, 17), (8, 12.6)], 3. * worse, 11)] if h else ()))], stained_(sign=lambda c: (lambda f: (f[0] * (c.N[:, 0] < -.5), f[1] * (c.N[:, 0] < -.5)))(plate_sign(-c.y + 34, c.z - 13.6, 2.9, chem)), seed=6))
    N_ = put((0, wy, 0), np.stack([V(-1., 0, 0), V(0, 0, 1.), V(0, 1., 0)], 1)); dx0, dx1 = 9.6, 18.2
    b.add([panel(N_, [(-wx1, -2), (dx0, -2), (dx0, 13.8), (dx1, 13.8), (dx1, -2), (-wx0, -2), (-wx0, wz), (-wx1, wz)])], stained_(seed=8)); b.add([rim(N_, [(dx0, -2), (dx1, -2), (dx1, 13.8), (dx0, 13.8)], 1.5, False)], concrete(rgb(128, 122, 112), None), fine=.7); b.add([panel(np.eye(4), [(0, -2), (dx1 - dx0, -2), (dx1 - dx0, 13.8), (0, 13.8)])], lit_(lambda c: door_paint(c, dx1 - dx0, 13.8), chem), N_ @ put((dx0, 0, -1.3)), fine=1.1)
    b.box((-15.6, -12.2), (wy + .1, wy + 1.4), (14.8, 15.9), sheet_metal(rgb(120, 118, 114), .4), w=.15); b.add([face(np.array([(wx1, y1, 2), (wx1, wy, -2), (wx1, wy, wz), (wx1, y0, TOP)]), V(1., 0, 0))], stained_(seed=8)); b.add([face(np.array([(wx1, y1, -2), (wx1, wy, -2), (wx1, y1, 2)]), V(1., 0, 0))], stained_(seed=8))
    dark_ = unsnowed(lambda c: c.lay(c.all, rgb(20, 18, 17), .95), 2)          # in winter too one looks into a black hole
    if h: b.floor([(-24, -32), (24, -32), (24, 32), (-3.6, 32), (-3.6, 38.6), (-24, 38.6)], 1.4, dark_, fine=.3); b.add([panel(put((0, 0, TOP - 7)), [(-24.4, -17.6), (24.4, -17.6), (24.4, 17.6), (-24.4, 17.6)])], dark_, fine=.3); b.add([panel(put((0, 0, 11.5)), [(-24.4, 18.6), (-3.6, 18.6), (-3.6, 38.8), (-24.4, 38.8)])], dark_, fine=.3); [b.add([face((P := np.array([(*a, TOP - 7.2), (*e, TOP - 7.2), (*e, TOP - 1.5), (*a, TOP - 1.5)], float)), V(*n, 0))], dark_, fine=.3) for a, e, n in (((-24.3, 18), (-24.3, -18), (1, 0)), ((24.3, -18), (24.3, 18), (-1, 0)), ((-24.3, -18), (24.3, -18), (0, 1)), ((24.3, 18), (-24.3, 18), (0, -1)))]
    b.casts([(-24.6, -y0), (24.6, -y0), (24.6, y0), (-24.6, y0)], (-1, TOP - .6)); [b.cast.append(solid([np.array([(x, y, z) for y, z in q]) for x in (x0, x1)], 0)) for q, x0, x1 in (([(-y1 + .5, -1), (-y0, -1), (-y0, TOP - .7), (-y1 + .5, 2)], -24.6, nx0), ([(-y1 + .5, -1), (-y0, -1), (-y0, TOP - .7), (-y1 + .5, 2)], nx1, 24.6), ([(ny + .3, -1), (-y0, -1), (-y0, TOP - .7), (ny + .3, nz)], nx0, nx1), ([(y0, -1), (y1 - .5, -1), (y1 - .5, 2), (y0, TOP - .7)], wx1, 24.6), ([(y0, -1), (wy - .4, -1), (wy - .4, wz - .7), (y0, TOP - .7)], wx0 + .4, wx1 - .2))]
    # Who holds the poison is seen by a ledge in his colour below the roof. It is as grey and as dirty as the concrete: whose it is colours it, and where nobody holds it, it is concrete like the rest. By night and in snow the game has none, and neither have we (the states `plain`): by night all that has the colour of an army shines a little, and nobody's is white. Hit, pieces of it are gone and others hang
    if chem and ledge:
        coat_, g = stained_(seed=4), np.random.default_rng(3)
        def colour(c): coat_(c); c.col = (c.col @ V(.3, .59, .11))[:, None] * V(.98, .98, .96); c.team = c.all * 1.; c.lies -= .6
        b.on('HOUSECOLOR')
        for (ax, ay, az), (ex, ey, ez) in zip(line := [(-25, 41.2 - 1.5, 17.1), (-25, 18.6, 22.9), (-25, -18.9, 22.9), (25, -18.9, 22.9), (25, 20, 22.9), (-3, 20, 22.9), (-3, 39.7, 17.1), (-25, 39.7, 17.1)], line[1:]):
            d = unit(V(ex - ax, ey - ay, 0)); o = V(d[1], -d[0], 0) * 2.1; o = o if (V((ax + ex) / 2, (ay + ey) / 2, 0) - V(-8, 3, 0)) @ o > 0 else -o; d3 = V(ex - ax, ey - ay, ez - az); a, e = V(ax, ay, az) - d * 1.5, V(ex, ey, ez) + d * 1.5
            if (ax, ay) == (25, 20): e = V(ex, ey, ez) + d * .1
            if (ax, ay) == (-3, 20): a = V(ax, ay, az)
            cuts = np.r_[0, np.sort(g.uniform(.04, .96, round(np.linalg.norm(d3) / 5)))] if h else np.zeros(1); cuts = np.r_[cuts, 1]
            for u, v in zip(cuts, cuts[1:]):
                if h and g.uniform() < (.2 if not ruin else .28): continue
                hang = g.uniform(0, 1.3, 2) * (g.uniform() < .5) * h; p, q = a + (e - a) * u, a + (e - a) * v; P = np.array([p, q, q + o - up_ * (.7 + hang[1]), p + o - up_ * (.7 + hang[0])]); n = unit(np.cross(P[1] - P[0], P[2] - P[1])); P = P if n[2] > 0 else P[::-1]; b.add([face(P, n * np.sign(n[2]))], colour); b.add([face(np.array([p + o - up_ * (2.4 + hang[0]), q + o - up_ * (2.4 + hang[1]), q + o - up_ * (.7 + hang[1]), p + o - up_ * (.7 + hang[0])]), unit(o) + up_ * .7)], colour)
        b.on('body')
    # How it comes down: along lines, a fold across the field; what stands on it goes along
    if ruin: del b.cast[since[1]:]; b.casts([(-24, -24), (24, -24), (24, 24), (-4, 24), (-4, 36), (-24, 36)], (-1, 15))
    if ruin:          # the roof has broken along its long tear; what lies before it has tipped in one piece, with the sign
        down = folded([(-29, -36, 4.5), (29, -36, 4.5), (-29, 8, 7.5), (-9, 10, 12), (11, 10, 12), (29, 8, 6.5), (-29, 42, 4.6), (-2, 42, 8.4), (29, 42, 7.6)], [(0, 1, 4), (0, 4, 3), (0, 3, 2), (1, 5, 4), (2, 3, 6), (3, 7, 6), (3, 4, 7), (4, 8, 7), (4, 5, 8)]); b.sink(since, down, 1.5, TOP)
        for i, (P, w) in enumerate(b.scars): b.scars[i] = P - np.c_[0 * P[:, :2], down[0](P)[0] * np.clip((P[:, 2] - 1.5) / (TOP - 1.5), 0, 1)], w
    # Gate, drums, pipes
    zinc = pale_steel(rgb(176, 178, 180), .5, long=50); 
    if ruin: M = put((26, -12.6, .6), turned(('y', 62))) @ put((0, 0, 0), np.stack([V(0, 1., 0), V(0, 0, 1.), V(1., 0, 0)], 1)); q = bitten([(0, 0), (25.2, 0), (25.2, 15), (0, 15)], [(25, 15, 4)]); b.add([panel(np.eye(4), q), panel(put((0, 0, -.5)), q, (), True), rim(np.eye(4), q, .5)], gate_paint, M, fine=1.1); b.add([panel(E_ @ put((-12.6, 0, -3)), [(0, -2), (25.2, -2), (25.2, 9), (0, 9)])], rgb(30, 28, 26), fine=.3)
    places = [(-1.3, -29.5), (14, -29.5)]
    for i, (x, y) in enumerate(places):
        up = not h or (i == 0 and not ruin); M = put((x, y, 0), UP) if up else (put((15, -24, 3.6), turned(('y', -9), ('z', -74))) if i else put((-3, -23, 4.5), turned(('y', -14), ('z', -38)))) @ put((0, 0, 1)); cask(b, M, .25 if not up else 0)
        if up: b.pipe([(x, y, 15), (x, y, 22.9), (x, -16.5, 22.9)] if not h else [(x + .8, y + 1, 15), (x, y, 22.4), (x, -25.5, 21.4)], .95, zinc, 9, flanges=True)
        else: b.pipe([(x - 15, y - 12.5, 2), (x - 3, y - 11.5, .9)], .95, zinc, 9) if i == 1 else None
    if not h: b.pipe([(4, -29.5, 10.2), (8.8, -29.5, 10.2)], .8, zinc, 8, flanges=False); b.pipe([(7, -29.5, 10.2), (7, -23.5, 10.2)], .8, zinc, 8)
    for y in (5.5, 11.2): b.pipe([(-24.8, y, 5), (-32.6, y, 5), (-32.6, y, -1)] if not h or y > 6 else [(-33, y, 5.6), (-32.6, y + .4, -1)], .95, zinc, 9) if not (ruin and y > 6) else b.pipe([(-24, y, 4), (-30, y + 1, 3.4), (-36, y + 2.5, .8)], .95, zinc, 9); b.round([(-.5, 2.1), (1.2, 1.6), (1.5, 1)], put((-32.6, y, 0), UP), zinc, 8, w=.1)
    if h:
        dust = WHITED_ * .8; list_ = {'damaged': [((16, 31, 0), (9, 7), 3, 10), ((29, -22, 0), (7, 8), 3, 10), ((-29, 17, 0), (6, 7), 2.4, 8), ((-14, -33, 0), (8, 5), 2.4, 8)], 'ruin': [((16, 33, 0), (12, 8), 4.5, 14), ((31, -20, 0), (8, 11), 4, 12), ((-30, 14, 0), (8, 11), 3.5, 12), ((-15, -34, 0), (11, 7), 4, 12), ((-10, 43, 0), (9, 6), 3, 8)]}[state]; hills(b, dust, *list_, snow=.5); strewn(b, [(-25, -34), (25, -34), (25, 34), (-3, 40), (-25, 40)], 26 if not ruin else 44, 17, (dust, WHITED_ * .55, rgb(92, 84, 76)), 5)
        low_ = 10 * ruin; b.bent([(5, 9, TOP - low_), (14, 8, TOP - low_ * .9), (-8, 9, TOP - low_), (-14, 34, 19 - low_ * .6), (12, 27, 12 - low_ * .5)], 4, 5.5, 7)
    return b
def kind(name, chem):
    def make(state):
        plain, state = state.startswith('plain'), state.removeprefix('plain').removeprefix('-') or 'whole'; b = bunker(state, chem, not plain); k = {'whole': '', 'damaged': 'd', 'ruin': 'e', 'rubble': 'r'}[state]; looks = ('',) if not chem else ('n', 's', 'sn') if plain else ('', 'n', 's', 'sn') if b.down else ('',); b.replaces = ['_'.join(filter(None, (name, k + w))) for w in looks]; return b
    return make
KINDS = dict(cbnukebunk=kind('cbnukebunk', False), cbchembunk=kind('cbchembunk', True))
