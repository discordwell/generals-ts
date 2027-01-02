# What stands at the edge of towns and works is made of, on top of works_parts.py: tanks that stand or lie, and how they look when they are hit. HOUSES says which program makes which of them, and in which states.
#
#   boiler      a tank that lies, its ends round; dent(P): where its skin has given way
#   drum        a tank that stands, in one or two steps, with a rim round each
#   stairway    stairs and landings of one iron ribbon along a path, with their rails; gone: pieces of it that have fallen down
#   ring_rail   a rail round a lid
#   gallery     a platform of grating that stands out from a tank, on struts
#   dents, pressed, creased       f(P, N) for `boiler` and `drum`: a skin that has been beaten in at some places; that is flat where something lay on it; that has buckled in one sharp crease
#   rubble, heaps   heaps of earth and pieces
#   puddle, spill      what has run out of a tank and soaks into the ground: a round one that lies free, and one that comes out from under a wall
#   sign_       a plain coloured field with a rim where the original has writing
# Paint: steel (the skin of a lying tank), courses (that of a standing one), rusty_lid, sooted (black where a fire was, in tongues that go up), veiled (a large pale tank all dirty, with a few soft dark hearts)
from houses.works_parts import *
from houses.oiltank import danger

SNOWY = 'yards_halls whole damaged ruin rubble snow snow_damaged snow_ruin snow_rubble'
HOUSES = {
    'pmgsstgtk01': 'yards_tanks whole damaged', 'pmgsstgtk02': 'yards_tanks whole damaged', 'pmwtrtwr': 'yards_tanks whole damaged', 'pmwtrsttk': 'yards_tanks whole damaged', 'pmoilsttk': 'yards_tanks whole damaged', 'cbtoiltnk2': 'yards_tanks', 'pmtoxictnk': 'yards_tanks',
    'pmbarijunk1': 'yards_junk whole', 'pmbarijunk2': 'yards_junk whole', 'pmchkpnt02': 'yards_small whole',
    'cbwfrwhrs2': SNOWY, 'cbhangar1': SNOWY, 'cbhangr02': SNOWY, 'cbhangr03': 'yards_halls', 'zbsupplywh': 'yards_depot whole damaged ruin', 'zbvalvstat': 'yards_valves whole',
}
ENDS = {'whole': '', 'damaged': '_d', 'ruin': '_e', 'rubble': '_r'}
IRONBLACK, CREAM, ORANGE, OLDBROWN = rgb(58, 56, 54), rgb(226, 214, 194), rgb(168, 92, 44), rgb(96, 66, 48)
iron = lambda base=IRONBLACK, rust=.35: sheet_metal(base, rust, gain=1.3)


# ---------------------------------------------------------------- shapes
def skinned(rows, cols, at, dent=None, lid=False):
    """A round skin about X: rows [(x, radius)], moved by `at` and then, in the world, by dent(P, N). cols: how many, or at which angles (`around_crease`). lid: one sees it from above, however deep it has fallen in"""
    a = np.arange(cols) * 2 * np.pi / cols - np.pi / 2 if np.ndim(cols) == 0 else np.asarray(cols); P = np.array([[(x, r * math.cos(t), r * math.sin(t)) for t in a] for x, r in rows]); P = P @ at[:3, :3].T + at[:3, 3]
    if dent is not None: out = P - P.mean(1, keepdims=True); P = P + dent(P, unit(np.where(np.linalg.norm(out, axis=-1, keepdims=True) < 1e-6, V(0, 0, 1e-3), out)))
    return soft(P, True) if not lid else sheet_up(np.concatenate([P, P[:, :1]], 1))
def dents(*places, rough=.0, seed=3):
    """places: (x, y, z, radius, how deep). rough: the whole skin is crumpled so much"""
    def f(P, N):
        deep = np.zeros(P.shape[:-1])
        for x, y, z, r, d in places: q = np.linalg.norm(P - V(x, y, z), axis=-1) / r; deep = deep + d * np.clip(1 - q * q, 0, 1) ** 1.3 - .16 * d * np.exp(-((q - 1.12) / .2) ** 2)
        if rough: deep = deep + rough * 2 * (cloud(P.reshape(-1, 3), .16, seed, 2).reshape(P.shape[:-1]) - .42)
        return -N * deep[..., None]
    return f
def pressed(*faces, rough=.0, seed=3, lip=.0):
    """For `boiler` and `drum`: a skin that something flat has beaten in, so that it has a level face there with an edge round it, as thick sheet has and rubber has not. faces: (x, y, z, and which way the face looks: x, y, z): what lies beyond that plane is pushed back onto it"""
    def f(P, N):
        D = np.zeros(P.shape)
        for x, y, z, *n in faces: n = unit(V(*n)); beyond = (P + D - V(x, y, z)) @ n; D = D - (np.maximum(beyond, 0) * (1 - lip))[..., None] * n
        return D - N * (rough * 2 * (cloud((P + D).reshape(-1, 3), .2, seed, 2).reshape(P.shape[:-1]) - .5))[..., None]
    return f
def around_crease(at, n=22, sharp=1.4):
    """The angles of n columns of a standing round skin (put(.., UP)), with three close together at `at` (degrees, 0 along x): the bottom of a crease stays sharp there"""
    a = np.radians(at) + np.r_[-np.radians(sharp), 0, np.radians(sharp), np.linspace(0, 2 * np.pi, n - 1)[1:-1]]; x, y = np.cos(a), np.sin(a); u = UP[:3, :3].T @ np.stack([x, y, 0 * x]); return np.sort(np.arctan2(u[2], u[1]) % (2 * np.pi))
def creased(at, wide, deep, x=0., y=0.):
    """A skin that stands on a round foot and has buckled in one sharp crease from top to bottom: at, wide: degrees; deep: (height, how far in) from below to above. Both its sides are level from the crease to the round, as bent sheet is"""
    h, d = zip(*deep)
    def f(P, N):
        u, v = P[..., 0] - x, P[..., 1] - y; r = np.hypot(u, v); off = np.abs((np.degrees(np.arctan2(v, u)) - at + 180) % 360 - 180); R, w, t = max(r.max(), 1e-6), math.radians(wide), np.radians(np.minimum(off, wide)); low = R - np.interp(P[..., 2], h, d); k = r * (1 - low * np.sin(w) / (R * np.sin(t) + low * np.sin(w - t))) * (off < wide); return -np.stack([u, v, 0 * u], -1) / np.maximum(r, 1e-6)[..., None] * k[..., None]
    return f
def boiler(b, a, e, r, paint, dent=None, cols=24, dome=2.4, lean=None):
    """From a to e, the ends of its domes"""
    long = math.dist(a, e); mid = np.linspace(dome, long - dome, 13 if dent is not None else 2); rows = [(0, .02), (.12 * dome, r * .5), (.42 * dome, r * .84)] + [(x, r) for x in mid] + [(long - .42 * dome, r * .84), (long - .12 * dome, r * .5), (long, .02)]; M = along(a, e)
    held = b.lean; b.on('body', lean=lean); skin = lambda c: (c.__dict__.update(lie=(lambda q: (q[:, 0], q[:, 1], q[:, 2]))((c.P - b_lean[:3, 3] - b_lean[:3, :3] @ M[:3, 3]) @ (b_lean[:3, :3] @ M[:3, :3]))), paint(c)); b_lean = b.lean
    b.add(skinned(rows, cols, M, dent), skin); t = np.arange(10) * np.pi / 5; ring = lambda x, q: (np.c_[0 * t + x, q * np.cos(t), q * np.sin(t)]) @ M[:3, :3].T + M[:3, 3]
    k = 1 if dent is None else .84; body = np.array([ring(.6, r * .6 * k), ring(dome, r * .9 * k)] + [ring(long * q, r * .9 * k) for q in (.3, .5, .7)] * (dent is not None) + [ring(long - dome, r * .9 * k), ring(long - .6, r * .6 * k)])
    if dent is not None: out = body - body.mean(1, keepdims=True); body = body + dent(body, unit(out))
    b.cast.append([Sheet(v_lean(b.lean, sh.at), sh.normal @ b.lean[:3, :3].T, sh.flat, sh.tri) for sh in solid(list(body), 0)]); b.lean = held
def drum(b, x, y, steps, wall, lid, cols=28, rim_=.7, dent=None, cone=.8, sink=0.):
    """steps: (radius, height) from below to above, two for one with a narrower upper part. The lid lies a little below its rim; sink: how far it has fallen in"""
    z0, rows = -1.5, []
    M = put((x, y, 0), UP)
    for i, (r, z) in enumerate(steps):
        n = 2 if dent is None else 7; side = [(h, r) for h in np.linspace(z0, z, n)]
        if dent is None: b.add(lathe(side + [(z, r - rim_)] + [(z - 1.3, r - rim_)], cols, .18), around(wall), M)
        else: b.add(skinned(side, cols, M, dent), around_(wall, x, y)); b.add(skinned([(z, r + .02), (z + .05, r - rim_ * .5), (z - .1, r - rim_), (z - 1.3, r - rim_)], cols, M, dent), around_(wall, x, y), fine=.6)
        if i < len(steps) - 1: inner = steps[i + 1][0]; b.add(lathe([(z - 1.2, r - rim_ + .05), (z - 1.2, inner - .05)], cols, 0), lid, M, fine=.6); z0 = z - 1.3
        casts_round(b, x, y, [(-1 if i == 0 else z0, r - .4), (z - .5, r - .4)])
    r, z = steps[-1]; rows = [(z - 1.2, r - rim_ + .05), (z - 1.2 + cone * .5, r * .5), (z - 1.2 + cone, .02)]
    if sink: q = np.linspace(1, 0, 7); rows = [(z - 1.2 - sink * (1 - k ** 2.4), max((r - rim_) * k + .05, .02)) for k in q]
    b.add(skinned(rows, cols, M, (lambda P, N: V(0, 0, 1) * (-sink * .35 * np.clip(np.sin(3 * np.arctan2(P[..., 1] - y, P[..., 0] - x) + 1) * .6 + .3, 0, 1) * step(0, r * .5, r - np.hypot(P[..., 0] - x, P[..., 1] - y)))[..., None]) if sink else None, True), lid)
def around_(paint, x, y):
    def skin(c): r = np.hypot(c.x - x, c.y - y); c.t, c.s = np.arctan2(c.y - y, c.x - x) * r.mean(), c.z; paint(c)
    return skin

def ribbon(P, wide):
    """Both edges of a strip along a path of (x, y, z), its corners mitred"""
    P = np.array(P, float); d = unit(np.diff(P[:, :2], axis=0)); n = np.c_[-d[:, 1], d[:, 0]]; m = [n[0]] + [(u + v) / max(1 + u @ v, .45) for u, v in zip(n, n[1:])] + [n[-1]]; off = np.c_[np.array(m), 0 * P[:, 0]] * wide / 2; return P + off, P - off
def stairway(b, path, wide=5.6, high=4., paint=None, gone=(), step_=1.25, t=.38, open_=(), M=None):
    """path: the middle of its floor, from above to below or the other way; level pieces are landings. gone: numbers of pieces that are not there. open_: pieces without a rail on (number, side 0 left or 1 right)"""
    coat = iron() if paint is None else paint; L, R = ribbon(path, wide); held = b.lean; b.on('body', lean=M); floor, edges, bars_ = [], [], []; top = up_ * .25; down = up_ * .75
    for i in range(len(path) - 1):
        if i in gone: continue
        l0, l1, r0, r1 = L[i], L[i + 1], R[i], R[i + 1]; n = unit(np.cross(r1 - r0, l0 - r0)); n = n * np.sign(n[2]); q = lambda *p: np.array(p); long = np.linalg.norm(l1 - l0 + r1 - r0) / 2; flat = abs(l1[2] - l0[2]) < .5
        def tread(c, a=(l0 + r0) / 2, d=unit((l1 + r1 - l0 - r0) / 2), flat=flat):
            coat(c); u = (c.P - v_lean(b_lean, a[None])[0]) @ (b_lean[:3, :3] @ d); k = ridges(u, step_ if not flat else 1.5); c.lay(.72 * (k ** (1.4 if not flat else .8)) * (1 if not flat else .6), DARK * .5); c.lay(.35 * (1 - k) ** 3, rgb(150, 146, 140)); c.lies -= .4 if flat else .75
        b_lean = b.lean; b.add([face(q(l0, r0, r1, l1), n)], tread, fine=1.4)
        for s, (p0, p1) in enumerate(((l0, l1), (r0, r1))):
            o = unit(np.cross(p1 - p0, up_)) * (-1 if s == 0 else 1); edges += [face(q(p0 - down, p1 - down, p1 + top, p0 + top), o), face(q(p0 - down, p1 - down, p1 + top, p0 + top), -o)]
            if (i, s) in open_: continue
            m = max(1, round(np.linalg.norm(p1 - p0) / 5.)); bars_ += [(p0 + (p1 - p0) * k / m, p0 + (p1 - p0) * k / m + up_ * high) for k in range(m + (i == len(path) - 2 or i + 1 in gone))] + [(p0 + up_ * h, p1 + up_ * h) for h in (high, high * .52)]
    if edges: b.add(edges, coat, fine=.7)
    bars(b, bars_, t, coat); b.on('body'); b.lean = held
def ring_rail(b, x, y, r, z, high=4., start=0., end=360., paint=None, t=.38, n=24, toe=.7, gone=()):
    """Posts, two rails and a plate at their feet; start, end: degrees"""
    coat = iron() if paint is None else paint; whole = end - start > 359; k = max(3, round(n * (end - start) / 360)); a = np.radians(np.linspace(start, end, k + 1)); p = [V(x + r * math.cos(q), y + r * math.sin(q), z) for q in a]; rows = [(u, v) for i, (u, v) in enumerate(zip(p, p[1:])) if i not in gone]
    bars(b, [(u, u + up_ * high) for u, _ in rows[::2]] + ([] if whole else [(p[-1], p[-1] + up_ * high)]) + [(u + up_ * h, v + up_ * h) for u, v in rows for h in (high, high * .55)], t, coat)
    if toe: q = np.array(p); out = np.c_[np.cos(a), np.sin(a), 0 * a]; [b.add([grid(np.stack([q + o * .08 * out, q + up_ * toe + o * .08 * out]), np.stack([o * out] * 2))], coat, fine=.5) for o in (1, -1)]
def gallery(b, x, y, r0, r1, z, start, end, high=4., paint=None, rail=True, lean=None, n=5):
    """A sector of grating between two radii, start and end in degrees, its outer side with a rail"""
    coat = iron() if paint is None else paint; a = np.radians(np.linspace(start, end, n)); ring = lambda r: np.c_[x + r * np.cos(a), y + r * np.sin(a)]; plan = np.r_[ring(r1), ring(r0)[::-1]]; held = b.lean; b.on('body', lean=lean)
    def grate_(c): coat(c); u, v = (c.L[:, 0] - x), (c.L[:, 1] - y); k = np.maximum(ridges(np.hypot(u, v), 1.7), .0) ** .8; c.lay(.62 * k, DARK * .5); c.lay(.30 * (1 - k) ** 2, rgb(150, 146, 140)); c.lies -= .45
    b.add([panel(put((0, 0, z)), plan)], grate_, fine=1.3); b.add([rim(put((0, 0, z + .2)), plan, 1.2), panel(put((0, 0, z - 1.)), plan, (), True)], coat, fine=.6)
    if rail: q = [(*p, z) for p in np.r_[ring(r0)[:1], ring(r1), ring(r0)[-1:]]]; guard(b, q, high, 5., coat, .38)
    bars(b, [((*ring(r1 - 1)[i], z - .8), (x + (r0 - .3) * math.cos(a[i]), y + (r0 - .3) * math.sin(a[i]), z - (r1 - r0) * .9)) for i in (0, n // 2, n - 1)], .8, coat); b.on('body'); b.lean = held
def puddle(b, at, r, colour, seed=3, z=.3, glow=None, dark=.5, n=30):
    """What has run out and soaks into the ground: a round soft outline, darkest and wet in the middle, only damp earth at its rim, where the sand of the map lies over it. r: one number or (along x, along y). It shines a little by night where glow says so"""
    g = np.random.default_rng(seed); a = np.arange(n) * 2 * np.pi / n; w = np.broadcast_to(r, 2); ph, m = g.uniform(0, 6, 3), V(*at); far = lambda t: .86 + .10 * np.sin(2 * t + ph[0]) + .07 * np.sin(3 * t + ph[1]) + .04 * np.sin(5 * t + ph[2])
    def wet(c):
        u, v = (c.x - m[0]) / w[0], (c.y - m[1]) / w[1]; q = np.hypot(u, v) / far(np.arctan2(v, u)) + .30 * (cloud(c.P, .16, seed, 3) - .5); damp = mix(rgb(118, 82, 50), colour, .2); c.lay(c.all, damp * .8); c.lay(.8 * step(.92, .45, q), colour * (dark + .25)); c.lay(step(.66, .15, q), colour * dark); c.rough = np.where(q < .6, .3, .9); c.lies[:] = .36 * step(.55, .92, q) * (q > .5) - .6 * (q < .5); c.bare = c.all * (q < .7)
        if glow is not None: c.glow = c.glow + glow * (.25 + .75 * step(.9, .4, q))[:, None]
    b.add([panel(put((0, 0, z)), np.c_[m[0] + w[0] * far(a) * np.cos(a), m[1] + w[1] * far(a) * np.sin(a)])], wet, fine=.8)
def spill(b, x, y, r, start, end, far, colour, seed=3, z=.28, n=34):
    """What runs out from under the wall of a standing tank: it touches the foot all along (start to end, in degrees), reaches out in unlike tongues, `far` at most, and is wet and dark where it comes from"""
    g = np.random.default_rng(seed); t = np.linspace(0, 1, n); a = np.radians(start + (end - start) * t); ph = g.uniform(0, 6, 3); tongue = np.clip(.46 + .34 * np.sin(8 * t + ph[0]) + .20 * np.sin(15 * t + ph[1]) + .05 * np.sin(31 * t + ph[2]), .10, 1) * np.sin(np.pi * np.clip(t, .01, .99)) ** .5; out = r + far * tongue; c_, s_ = np.cos(a), np.sin(a)
    def wet(c):
        u, v = c.x - x, c.y - y; here = np.interp(np.arctan2(v, u) - a[0] - 2 * np.pi * np.floor((np.arctan2(v, u) - a[0] + .05) / (2 * np.pi)), a - a[0], out); q = np.clip((np.hypot(u, v) - r) / np.maximum(here - r, .5), 0, 1) + .34 * (cloud(c.P, .3, seed, 3) - .5); c.lay(c.all, mix(rgb(112, 82, 54), colour, .45) * .8); c.lay(step(.96, .62, q), colour * .62); c.rough = np.where(q < .7, .28, .9); c.lies[:] = .30 * step(.7, 1., q) - .5 * (q < .6); c.bare = c.all * (q < .8)
    b.add([panel(put((0, 0, z)), np.r_[np.c_[x + out * c_, y + out * s_], np.c_[x + (r - 1.2) * c_, y + (r - 1.2) * s_][::-1]])], wet, fine=.9)
def little_lies(b, much=.74):
    """Hardly any sand or snow stays on all that b has, as on the original"""
    for p in b.pieces: p.paint = lambda c, f=p.paint: (f(c), c.lies.__isub__(much))
def snowed(b, seed=4, bare=0., spots=.035, walls=0., thin=1.):
    """Snow painted on all that b has, as its original has it: soft and white, thinner here and there, none where it has burnt, a drift at the foot of walls. What the map lays would lie on large dark roofs in hard small patches. bare: how much of a roof has none, in soft places `spots` small; walls: how much has been blown against them; thin: how white it is at most. A paint may say c.dry, 0 to 1, what shows through (the bars of a truss), and c.drift, what has stuck to it however steep it is"""
    def white(c, f):
        c.dry, c.drift = c.all * 0., c.all * 0.; f(c); up = step(.44, .88, c.N[:, 2]); side = step(.5, .2, np.abs(c.N[:, 2])); wide, fine, mid = cloud(c.P, .035, seed, 3), cloud(c.P, .16, seed + 3, 3), cloud(c.P, spots, seed + 7, 4); cover = up * step(.24 + bare, .52 + bare * .9, (mid if bare else wide) * .75 + fine * .25 + .10) * np.clip(1.12 + 1.1 * np.minimum(c.lies, 0), 0, 1) * .94
        foot = .8 * (1 - up) * step(2.6, .6, c.z + 2.4 * (fine - .5)) * (c.z > -.5)
        if walls: blown = cloud(c.P, .075, seed + 11, 3); foot = np.maximum(foot, side * (c.z > -.5) * np.maximum(.94 * step(8.5 * walls, 3.5 * walls, c.z + 11 * (blown - .5) + 3 * (fine - .5)), .80 * walls * step(.60, .70, .75 * blown + .25 * fine + .10 * step(26, 6, c.z)))); c.col = c.col * (1 - .16 * walls * side * step(20, 4, c.z + 8 * (fine - .5)))[:, None]
        cover = np.maximum(np.maximum(cover, foot), c.drift * .96) * (1 - c.dry) * thin; c.lay(np.clip(cover, 0, 1), np.array(rgb(232, 235, 243)) * (.90 + .16 * cloud(c.P, .09, seed + 5, 2))[:, None] * (.84 + .16 * (1 - up))[:, None]); c.glow = c.glow * (1 - cover)[:, None]; c.lies[:] = -1
    for p in b.pieces: p.paint = lambda c, f=p.paint: white(c, f)
def rubble(b, at, r, high, colour=STONE, n=12, seed=1, earth=BROWN_EARTH, burnt=.3, size=(1.3, 3.8)):
    """As of industry_parts.py, its earth finer: seen from where one plays that one was cobbles"""
    def skin(c): c.lay(c.all, earth, .95); blotch(c, 1.3, .62, .22, seed); joint, who = cells(c, 1.15, seed, .3); c.col = c.col * (.80 + .36 * who)[:, None]; c.lay(.55 * (who > .74), colour * (.55 + .35 * who)[:, None]); c.lay(.9 * (chances(seed + 3, np.floor(c.x / 1.1), np.floor(c.y / 1.1)) > .80) * step(.42, .58, cloud(c.P, .12, seed + 8, 2)), colour * 1.2); c.col = c.col * (1 - .25 * joint)[:, None]; c.lay(burnt * step(.40, .62, cloud(c.P, .15, seed + 4, 3)), toolbox.SOOT * 1.6); c.bare = c.all * .6; c.lies -= .3
    mound(b, at, r, high, skin, seed); litter(b, at, r, math.ceil(n * .8), size, (colour * .9, colour * .68, mix(colour, SOOT, .6)), high * .85, seed + 3)
def heaps(b, colour, *list_, **k): [rubble(b, at, r, high, colour, n, i + 1, **k) for i, (at, r, high, n) in enumerate(list_)]
def sign_(b, at, turn, wide, high, colour, edge=rgb(222, 218, 206), pitch=0.):
    """A plate that looks turn degrees to the left"""
    def paint(c): e = np.minimum(wide / 2 - np.abs(c.b), high / 2 - np.abs(c.c)); c.lay(c.all, edge); c.lay(step(.25, .4, e), colour); blotch(c, 1.08, .88, .3, 4); c.lies -= 1
    gla.plain_box(b, (-.2, .2), (-wide / 2, wide / 2), (-high / 2, high / 2), paint, [put(at, turned(('y', -pitch), ('z', turn)))], fine=1.2)


# ---------------------------------------------------------------- paint
def sooted(c, fires, seed=5, much=1.):
    """fires: (x, y, z, radius, how far up it has gone). Black at its root, a ragged grey veil above; between them the paint stays pale"""
    n, run, fog = cloud(c.P, .15, seed, 4), cloud(c.P * V(1, 1, .3), .4, seed + 3, 3), cloud(c.P * V(1, 1, .7), .09, seed + 8, 3); k = np.zeros(len(c.P))
    for x, y, z, r, rise in fires: up = c.z - z; d = np.hypot(np.hypot(c.x - x, c.y - y), np.where(up > 0, up * r / (r + rise), up)) / r; k = np.maximum(k, np.clip(1.30 - .78 * d, 0, 1))
    k = np.maximum(k, .30 * step(.42, .64, fog)) if fires else k; k = np.clip(k + .75 * (n - .5) + .45 * (run - .5), 0, 1) * (k > 0) * much; film, core = step(.05, .80, k), step(.50, 1.05, k); c.col = c.col * (1 - film[:, None] * V(.52, .55, .57)); c.lay(.88 * core, toolbox.SOOT * (.9 + 1.2 * cloud(c.P, .6, seed + 6, 2))[:, None]); c.lies -= .9 * film; c.glow = c.glow * (1 - core)[:, None]; return k
def veiled(c, hearts, seed=5, veil=.5, foot=11., top=None):
    """What a fire beside it leaves on a large pale tank: one dirty veil over all of it, thicker from the foot up, and in it a few soft hearts, none like the other, that run into each other. hearts: (x, y, z, along x, along y, up, how black)"""
    warp = np.stack([cloud(c.P, .07, seed + i, 3) for i in (11, 12, 13)], 1) - .5; p = c.P + warp * (15, 15, 11); fog, fine, run = cloud(c.P * V(1, 1, .5), .05, seed, 3), cloud(c.P * V(1, 1, .55), .24, seed + 3, 4), cloud(c.P * V(1, 1, .12), .33, seed + 6, 3); side = step(.8, .4, np.abs(c.N[:, 2])); k = veil + 1.5 * (fog - .5) + .85 * (fine - .5) + .55 * side * (run - .5)
    for x, y, z, rx, ry, rz, much in hearts: k = k + much * np.exp(-1.1 * (((p[:, 0] - x) / rx) ** 2 + ((p[:, 1] - y) / ry) ** 2 + ((p[:, 2] - z) / rz) ** 2))
    k = k + .62 * side * step(foot, -1, c.z + 7 * (run - .5)); film, core = np.clip(k, 0, 1.15), step(.78, 1.40, k); c.col = c.col * (1 - np.clip(film, 0, 1)[:, None] * V(.56, .595, .62)); c.lay(.90 * core, toolbox.SOOT * (1.5 + 1.2 * cloud(c.P, .6, seed + 9, 2))[:, None]); c.lies -= .9 * film; c.glow = c.glow * (1 - core)[:, None]
def smoked(paint, hearts, **k): return (lambda c: (paint(c), veiled(c, hearts, **k))) if len(hearts) else paint
def burnt(paint, fires, **k): return lambda c: (paint(c), sooted(c, fires, **k))
def steel(base, r, long, seed=3, seams=7.5, rust=.8, colour=ORANGE, stripe=None, grime=rgb(92, 84, 66), ends=True, low=.55):
    """The skin of a tank that lies. c.lie: along it, across, up from its middle. stripe: (from, to, lower, upper, colour) on both flanks"""
    def paint(c):
        u, v, w = c.lie; up = w / r; round_ = np.arctan2(w, np.abs(v)) * r; c.lay(c.all, base, .6); blotch(c, 1.05, .93, .07, seed)
        for x in np.arange(seams, long - 2, seams): c.col = c.col * (1 - .17 * np.exp(-((u - x) / .22) ** 2))[:, None]
        c.col = c.col * (1 - .13 * np.exp(-((w - r * .97) / .1) ** 2) * (np.abs(v) < .3 * r))[:, None]
        if stripe: x0, x1, z0, z1, tone = stripe; old = .92 - .5 * step(.52, .7, cloud(c.P, .5, seed + 8, 3)); c.lay(old * band(x0, x1, u, .25) * band(z0, z1, w, .2), tone)
        if ends:
            for x in (2.5, long - 2.5): near = np.exp(-((u - x) / .34) ** 2); c.col = c.col * (1 - .20 * near)[:, None]; dot = np.hypot(u - x - (1.3 if x < long / 2 else -1.3), (np.arctan2(w, v) * r + 1) % 2.3 - 1.15); c.lay(.55 * step(.5, .25, dot), grime * .55)
        run, where, fine = cloud(np.c_[u * .62, v * .1 + 0 * u, w * .09], 1., seed + 2, 3), cloud(np.c_[u * .085, v * .04, 0 * u], 1., seed + 9, 2), cloud(c.P, .8, seed + 4, 2); side = step(.9, .35, up); k = rust * side * step(.36, .56, where) * (.55 + .9 * (fine - .2))
        c.lay(np.clip(.85 * k * step(.34, .68, run), 0, 1), colour * 1.1); c.lay(np.clip(1.2 * k * step(.48, .74, run + .10 * (.2 - up)), 0, 1), colour * .62); c.lay(np.clip(.45 * rust * step(.58, .78, run) * side, 0, 1), colour)
        c.lay(low * step(.25, -.75, up + .5 * (run - .5)), grime); c.col = c.col * (1.10 - .28 * np.clip(c.N[:, 2], 0, 1) - .24 * step(-.05, -.75, up))[:, None]; c.lies -= .72
    return paint
def courses(base=CREAM, seams=(), high=30., rust=.7, seed=3, colour=rgb(150, 98, 62), gain=1.12, foot=.35, dark=.5):
    """The wall of a tank that stands: pale plates, a dark seam at each of these heights, rust that runs down from its rim. c.t round it, c.s the height"""
    def paint(c):
        up = upright(c); c.lay(c.all, base, .7); blotch(c, 1.05, .93, .06, seed); [c.lay(dark * band(z - .32, z + .32, c.s, .12) * up, base * .36) for z in seams]; joints(c, (high * .42, c.t + high * .2 * (np.floor(c.s / 9) % 2), 0), dark=.10, wide=.22)
        for z in (high, *seams): n = cloud(np.c_[c.t * .30, c.s * .03, 0 * c.t + z], 1., seed + 2, 2); below = z - c.s; c.lay(rust * up * step(.46, .74, n) * (.6 + .8 * cloud(c.P, .9, seed + 6, 2)) * np.exp(-np.maximum(below, 0) / (high * .22)) * (below > -.3) * (1 if z == high else .5), colour)
        c.lay(foot * step(high * .18, 0, c.s + 4 * (cloud(c.P, .25, seed + 5, 2) - .5)) * up, rgb(96, 84, 66)); c.col = c.col * (1 + (gain - 1) * up - .24 * step(.5, .9, c.N[:, 2]))[:, None]; c.lies -= .6
    return paint
def rusty_lid(base=CREAM, r=20., at=(0, 0), rust=.5, seed=5, ribs=12, colour=rgb(150, 104, 64), tone=.78):
    """Seen from above: plates like slices of a cake, brown specks, rust that has run from the middle and stands at the rim"""
    def paint(c):
        x, y = c.x - at[0], c.y - at[1]; q = np.hypot(x, y); a = np.arctan2(y, x) / (2 * np.pi) * ribs; c.lay(c.all, base * tone, .8); blotch(c, 1.06, .92, .07, seed); d = np.abs(a - np.round(a)) * 2 * np.pi / ribs * q; c.col = c.col * (1 - .14 * np.exp(-(d / .25) ** 2) * (q > 2) - .10 * np.exp(-((q - r * .55) / .25) ** 2))[:, None]
        ray, fine = cloud(np.c_[np.cos(a * 2 * np.pi / ribs) * 5, np.sin(a * 2 * np.pi / ribs) * 5, q * .03], 1., seed + 1, 3), cloud(c.P, .7, seed + 4, 2); c.lay(rust * .9 * step(.48, .78, ray) * (.5 + fine) * step(r * 1.1, r * .2, q), colour); c.lay(rust * .7 * step(.56, .78, cloud(c.P, .26, seed + 2, 3)), colour); c.lay(rust * .6 * step(r - 3.5, r - .6, q + 3 * (ray - .5)) * (.4 + fine), colour * .9); c.lay(.5 * step(2.2, 1., q), colour * .5); c.lies -= .72
    return paint
